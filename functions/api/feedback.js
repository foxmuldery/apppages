// Cloudflare Pages Function: Anonymous Feedback & Feature Wish Mailbox
// Route: POST https://apps.foxlaoy.com/api/feedback
// Delivers user feedback directly to the developer's Telegram via encrypted Pages Secrets:
//   - FEEDBACK_TG_BOT_TOKEN
//   - FEEDBACK_TG_CHAT_ID
// Zero credentials stored in source code or logs.

const TYPE_LABELS = {
  bug: '🐛 Bug 反馈',
  wish: '💡 功能许愿',
  praise: '✨ 体验建议',
};

const MAX_BODY_BYTES = 16 * 1024;
const MIN_MESSAGE_LEN = 2;
const MAX_MESSAGE_LEN = 1500;
const MAX_CONTACT_LEN = 120;
const MAX_META_LEN = 48;
const MAX_TYPE_LEN = 24;
const MAX_HONEYPOT_LEN = 256;
const MAX_PAYLOAD_KEYS = 12;

const DEFAULT_IP_RATE_LIMIT = 5;
const DEFAULT_GLOBAL_RATE_LIMIT = 60;
const DEFAULT_RATE_WINDOW_SEC = 600; // 10 minutes
const MAX_TRACKED_IPS = 2048;
const TELEGRAM_TIMEOUT_MS = 10_000;

const ipSlidingWindows = new Map();
const globalWindowTimestamps = [];
const textEncoder = new TextEncoder();

function parsePositiveIntEnv(val, fallback, minVal, maxVal) {
  if (val === undefined || val === null || val === '') return fallback;
  const n = Number(val);
  if (!Number.isInteger(n) || n < minVal || n > maxVal) return fallback;
  return n;
}

function hashKeyHex(input) {
  // Deterministic 64-bit split FNV-1a hex digest for safe, PII-free rate-limit keys
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x01000193) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

function getClientIp(request) {
  const cfIp = request.headers.get('cf-connecting-ip');
  if (cfIp && cfIp.trim()) return cfIp.trim().slice(0, 128);
  const xff = request.headers.get('x-forwarded-for');
  if (xff && xff.trim()) {
    const first = xff.split(',')[0].trim();
    if (first) return first.slice(0, 128);
  }
  const realIp = request.headers.get('x-real-ip');
  if (realIp && realIp.trim()) return realIp.trim().slice(0, 128);
  return 'unknown';
}

function emitCostGuardrailLog(event, meta) {
  // Observable structured warning for Logpush / Tail Workers; never logs user text or PII
  try {
    console.warn(
      JSON.stringify({
        scope: 'feedback_cost_guardrail',
        event,
        ts: new Date().toISOString(),
        ...meta,
      }),
    );
  } catch (_) {}
}

function pruneWindow(timestamps, cutoff) {
  let dropCount = 0;
  while (dropCount < timestamps.length && timestamps[dropCount] <= cutoff) {
    dropCount++;
  }
  if (dropCount > 0) timestamps.splice(0, dropCount);
}

function pruneIpMap(cutoff) {
  for (const [key, timestamps] of ipSlidingWindows.entries()) {
    pruneWindow(timestamps, cutoff);
    if (timestamps.length === 0) {
      ipSlidingWindows.delete(key);
    }
  }
  while (ipSlidingWindows.size >= MAX_TRACKED_IPS) {
    const oldestKey = ipSlidingWindows.keys().next().value;
    if (oldestKey === undefined) break;
    ipSlidingWindows.delete(oldestKey);
  }
}

async function checkAndConsumeRateLimit(request, env, waitUntil) {
  const ipLimit = parsePositiveIntEnv(
    env?.FEEDBACK_RATE_LIMIT_MAX,
    DEFAULT_IP_RATE_LIMIT,
    1,
    100,
  );
  const globalLimit = parsePositiveIntEnv(
    env?.FEEDBACK_GLOBAL_LIMIT_MAX,
    DEFAULT_GLOBAL_RATE_LIMIT,
    5,
    5000,
  );
  const windowSec = parsePositiveIntEnv(
    env?.FEEDBACK_RATE_LIMIT_WINDOW_SEC,
    DEFAULT_RATE_WINDOW_SEC,
    10,
    86400,
  );
  const windowMs = windowSec * 1000;
  const now = Date.now();
  const cutoff = now - windowMs;

  // 1. Per-isolate global cost guardrail
  pruneWindow(globalWindowTimestamps, cutoff);
  if (globalWindowTimestamps.length >= globalLimit) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((globalWindowTimestamps[0] + windowMs - now) / 1000),
    );
    emitCostGuardrailLog('global_budget_exceeded', {
      count: globalWindowTimestamps.length,
      limit: globalLimit,
      window_sec: windowSec,
      retry_after_sec: retryAfterSec,
    });
    return {
      allowed: false,
      retryAfterSec,
      limit: ipLimit,
      remaining: 0,
      scope: 'global',
    };
  }

  // 2. Per-IP sliding window (+ best-effort CF Cache API bucket across isolate restarts)
  const ipHash = hashKeyHex(getClientIp(request));
  let ipTimestamps = ipSlidingWindows.get(ipHash);
  if (ipTimestamps) {
    pruneWindow(ipTimestamps, cutoff);
    if (ipTimestamps.length === 0) {
      ipSlidingWindows.delete(ipHash);
      ipTimestamps = undefined;
    }
  }

  const inMemCount = ipTimestamps ? ipTimestamps.length : 0;
  const cache = typeof caches !== 'undefined' ? caches?.default ?? null : null;
  const bucketId = Math.floor(now / windowMs);
  const cacheKey = cache
    ? new Request(
        `https://feedback-ratelimit.internal/v1/ip/${ipHash}/${bucketId}`,
        { method: 'GET' },
      )
    : null;

  let cachedCount = 0;
  let cachedResetAt = (bucketId + 1) * windowMs;
  if (cache && cacheKey) {
    try {
      const cachedRes = await cache.match(cacheKey);
      if (cachedRes) {
        const data = await cachedRes.json().catch(() => null);
        if (data && Number.isInteger(data.count) && data.count > 0) {
          cachedCount = data.count;
          if (typeof data.resetAt === 'number' && data.resetAt > now) {
            cachedResetAt = data.resetAt;
          }
        }
      }
    } catch (_) {}
  }

  const effectiveCount = Math.max(inMemCount, cachedCount);
  if (effectiveCount >= ipLimit) {
    const oldestMemTs =
      ipTimestamps && ipTimestamps.length > 0 ? ipTimestamps[0] : null;
    const resetTarget =
      inMemCount >= ipLimit && oldestMemTs !== null
        ? oldestMemTs + windowMs
        : cachedResetAt;
    const retryAfterSec = Math.max(1, Math.ceil((resetTarget - now) / 1000));
    emitCostGuardrailLog('ip_rate_limited', {
      ip_hash: ipHash.slice(0, 8),
      count: effectiveCount,
      limit: ipLimit,
      window_sec: windowSec,
      retry_after_sec: retryAfterSec,
    });
    return {
      allowed: false,
      retryAfterSec,
      limit: ipLimit,
      remaining: 0,
      scope: 'ip',
    };
  }

  // Record accepted request in sliding windows
  if (!ipTimestamps) {
    if (ipSlidingWindows.size >= MAX_TRACKED_IPS) {
      pruneIpMap(cutoff);
    }
    ipTimestamps = [];
    ipSlidingWindows.set(ipHash, ipTimestamps);
  }
  ipTimestamps.push(now);
  globalWindowTimestamps.push(now);

  if (globalWindowTimestamps.length === Math.ceil(globalLimit * 0.8)) {
    emitCostGuardrailLog('global_budget_warning', {
      count: globalWindowTimestamps.length,
      limit: globalLimit,
      window_sec: windowSec,
    });
  }

  const nextCount = effectiveCount + 1;
  if (cache && cacheKey) {
    const ttlSec = Math.max(1, Math.ceil((cachedResetAt - now) / 1000));
    const cacheEntry = new Response(
      JSON.stringify({ count: nextCount, resetAt: cachedResetAt }),
      {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': `public, max-age=${ttlSec}`,
        },
      },
    );
    const putPromise = Promise.resolve(cache.put(cacheKey, cacheEntry)).catch(
      () => {},
    );
    if (typeof waitUntil === 'function') {
      waitUntil(putPromise);
    } else {
      await putPromise;
    }
  }

  return {
    allowed: true,
    retryAfterSec: 0,
    limit: ipLimit,
    remaining: Math.max(0, ipLimit - nextCount),
    scope: 'ok',
  };
}

async function readBoundedUtf8Body(request, maxBytes) {
  const clHeader = request.headers.get('content-length');
  if (typeof clHeader === 'string') {
    const trimmed = clHeader.trim();
    if (/^\d+$/.test(trimmed) && Number(trimmed) > maxBytes) {
      try {
        await request.body?.cancel?.();
      } catch (_) {}
      return { ok: false, reason: 'too_large', byteLength: Number(trimmed) };
    }
  }

  if (request.body && typeof request.body.getReader === 'function') {
    const reader = request.body.getReader();
    const chunks = [];
    let totalBytes = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        const bytes =
          value instanceof Uint8Array
            ? value
            : new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
        totalBytes += bytes.byteLength;
        if (totalBytes > maxBytes) {
          try {
            await reader.cancel();
          } catch (_) {}
          return { ok: false, reason: 'too_large', byteLength: totalBytes };
        }
        chunks.push(bytes);
      }
    } catch (_) {
      try {
        await reader.cancel();
      } catch (_) {}
      return { ok: false, reason: 'read_error', byteLength: totalBytes };
    }

    const merged = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }

    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(merged);
      const encodedLen = textEncoder.encode(text).byteLength;
      if (encodedLen > maxBytes) {
        return { ok: false, reason: 'too_large', byteLength: encodedLen };
      }
      return { ok: true, text, byteLength: encodedLen };
    } catch (_) {
      return { ok: false, reason: 'invalid_utf8', byteLength: totalBytes };
    }
  }

  try {
    const rawText = await request.text();
    const byteLength = textEncoder.encode(rawText).byteLength;
    if (byteLength > maxBytes) {
      return { ok: false, reason: 'too_large', byteLength };
    }
    return { ok: true, text: rawText, byteLength };
  } catch (_) {
    return { ok: false, reason: 'read_error', byteLength: 0 };
  }
}

function isAllowedOrigin(origin) {
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'apps.foxlaoy.com' ||
      host === 'flashmemo.foxlaoy.com' ||
      host === 'apppages.pages.dev' ||
      host.endsWith('.apppages.pages.dev') ||
      host === 'localhost' ||
      host === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

function corsHeaders(request) {
  const origin = request.headers.get('origin') || '';
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    vary: 'Origin',
  };
  if (origin && isAllowedOrigin(origin)) {
    headers['access-control-allow-origin'] = origin;
    headers['access-control-allow-methods'] = 'POST, OPTIONS';
    headers['access-control-allow-headers'] = 'Content-Type';
    headers['access-control-expose-headers'] =
      'Retry-After, X-RateLimit-Limit, X-RateLimit-Remaining';
    headers['access-control-max-age'] = '86400';
  }
  return headers;
}

function jsonResponse(request, status, payload, extraHeaders = {}) {
  const headers = { ...corsHeaders(request), ...extraHeaders };
  return new Response(JSON.stringify(payload), {
    status,
    headers,
  });
}

function formatBeijingTime(date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const get = (t) => parts.find((p) => p.type === t)?.value || '00';
    return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}:${get('second')} (北京时间)`;
  } catch {
    return date.toISOString();
  }
}

function validateOptionalText(raw, maxLen, fieldLabel) {
  if (raw === undefined || raw === null) {
    return { ok: true, value: '' };
  }
  if (typeof raw !== 'string') {
    return { ok: false, error: `${fieldLabel}格式无效` };
  }
  const normalized = raw.replace(/\r\n?/g, '\n').trim();
  if (normalized.length > maxLen) {
    return { ok: false, error: `${fieldLabel}请控制在 ${maxLen} 字以内` };
  }
  return { ok: true, value: normalized };
}

export async function onRequest(context) {
  const { request, env, waitUntil } = context;

  if (request.method === 'OPTIONS') {
    const origin = request.headers.get('origin') || '';
    if (origin && !isAllowedOrigin(origin)) {
      return new Response(null, { status: 403 });
    }
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  }

  if (request.method !== 'POST') {
    return jsonResponse(request, 405, { ok: false, error: '仅支持 POST 请求' });
  }

  const origin = request.headers.get('origin') || '';
  if (origin && !isAllowedOrigin(origin)) {
    return jsonResponse(request, 403, { ok: false, error: '非法来源请求' });
  }

  // 1. Early Content-Length check before buffering or allocating work
  const declaredLength = request.headers.get('content-length');
  if (typeof declaredLength === 'string') {
    const trimmedLen = declaredLength.trim();
    if (/^\d+$/.test(trimmedLen) && Number(trimmedLen) > MAX_BODY_BYTES) {
      try {
        await request.body?.cancel?.();
      } catch (_) {}
      emitCostGuardrailLog('payload_too_large_header', {
        declared_bytes: Number(trimmedLen),
        limit_bytes: MAX_BODY_BYTES,
      });
      return jsonResponse(request, 413, {
        ok: false,
        error: '请求内容体积超出限制，请精简后再试',
      });
    }
  }

  // 2. Per-IP sliding window & global cost guardrail
  const rate = await checkAndConsumeRateLimit(request, env, waitUntil);
  const rateHeaders = {
    'x-ratelimit-limit': String(rate.limit),
    'x-ratelimit-remaining': String(rate.remaining),
  };
  if (!rate.allowed) {
    return jsonResponse(
      request,
      429,
      {
        ok: false,
        error: '提交过于频繁，请稍后再试',
      },
      {
        ...rateHeaders,
        'retry-after': String(rate.retryAfterSec),
      },
    );
  }

  // 3. Streamed UTF-8 byte-bounded body read (catches chunked / multi-byte UTF-8 payloads)
  const bodyRead = await readBoundedUtf8Body(request, MAX_BODY_BYTES);
  if (!bodyRead.ok) {
    if (bodyRead.reason === 'too_large') {
      emitCostGuardrailLog('payload_too_large_stream', {
        bytes: bodyRead.byteLength,
        limit_bytes: MAX_BODY_BYTES,
      });
      return jsonResponse(
        request,
        413,
        { ok: false, error: '请求内容体积超出限制，请精简后再试' },
        rateHeaders,
      );
    }
    if (bodyRead.reason === 'invalid_utf8') {
      return jsonResponse(
        request,
        400,
        { ok: false, error: '请求编码需为有效 UTF-8' },
        rateHeaders,
      );
    }
    return jsonResponse(
      request,
      400,
      { ok: false, error: '请求体读取失败' },
      rateHeaders,
    );
  }

  const rawBody = bodyRead.text;
  if (!rawBody || !rawBody.trim()) {
    return jsonResponse(
      request,
      400,
      { ok: false, error: '请求内容为空' },
      rateHeaders,
    );
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse(
      request,
      400,
      { ok: false, error: '请求格式需为 JSON' },
      rateHeaders,
    );
  }

  if (
    !payload ||
    typeof payload !== 'object' ||
    Array.isArray(payload) ||
    Object.keys(payload).length > MAX_PAYLOAD_KEYS
  ) {
    return jsonResponse(
      request,
      400,
      { ok: false, error: '无效的提交格式' },
      rateHeaders,
    );
  }

  // Honeypot anti-spam trap: silently accept bot submissions without forwarding to Telegram.
  const honeypotCheck = validateOptionalText(
    payload.website,
    MAX_HONEYPOT_LEN,
    '隐藏字段',
  );
  if (!honeypotCheck.ok) {
    return jsonResponse(
      request,
      400,
      { ok: false, error: '无效的提交格式' },
      rateHeaders,
    );
  }
  if (honeypotCheck.value.length > 0) {
    return jsonResponse(request, 200, { ok: true }, rateHeaders);
  }

  if (typeof payload.message !== 'string') {
    return jsonResponse(
      request,
      400,
      { ok: false, error: '请填写有效的反馈内容' },
      rateHeaders,
    );
  }
  const rawMessage = payload.message.replace(/\r\n?/g, '\n').trim();
  if (rawMessage.length < MIN_MESSAGE_LEN) {
    return jsonResponse(
      request,
      400,
      { ok: false, error: '请至少填写 2 个字的反馈内容' },
      rateHeaders,
    );
  }
  if (rawMessage.length > MAX_MESSAGE_LEN) {
    return jsonResponse(
      request,
      400,
      { ok: false, error: `反馈内容请控制在 ${MAX_MESSAGE_LEN} 字以内` },
      rateHeaders,
    );
  }

  const appCheck = validateOptionalText(payload.app, MAX_META_LEN, '应用名称');
  if (!appCheck.ok) {
    return jsonResponse(
      request,
      400,
      { ok: false, error: appCheck.error },
      rateHeaders,
    );
  }
  const typeCheck = validateOptionalText(
    payload.type,
    MAX_TYPE_LEN,
    '反馈类型',
  );
  if (!typeCheck.ok) {
    return jsonResponse(
      request,
      400,
      { ok: false, error: typeCheck.error },
      rateHeaders,
    );
  }
  const platformCheck = validateOptionalText(
    payload.platform,
    MAX_META_LEN,
    '使用设备',
  );
  if (!platformCheck.ok) {
    return jsonResponse(
      request,
      400,
      { ok: false, error: platformCheck.error },
      rateHeaders,
    );
  }
  const contactCheck = validateOptionalText(
    payload.contact,
    MAX_CONTACT_LEN,
    '联系方式',
  );
  if (!contactCheck.ok) {
    return jsonResponse(
      request,
      400,
      { ok: false, error: contactCheck.error },
      rateHeaders,
    );
  }

  const appName = appCheck.value || '留声闪记';
  const rawType = (typeCheck.value || 'praise').toLowerCase();
  const typeLabel = TYPE_LABELS[rawType] || TYPE_LABELS.praise;
  const platform = platformCheck.value || '未指定';
  const contact = contactCheck.value;

  const botToken =
    typeof env?.FEEDBACK_TG_BOT_TOKEN === 'string'
      ? env.FEEDBACK_TG_BOT_TOKEN.trim()
      : '';
  const chatId =
    typeof env?.FEEDBACK_TG_CHAT_ID === 'string'
      ? env.FEEDBACK_TG_CHAT_ID.trim()
      : '';
  if (!botToken || !chatId) {
    return jsonResponse(
      request,
      503,
      { ok: false, error: '信箱服务暂未就绪，请稍后再试' },
      rateHeaders,
    );
  }

  const lines = [
    `📮【${appName} · 官网匿名信箱】`,
    `类型：${typeLabel}`,
    `平台：${platform}`,
    `时间：${formatBeijingTime()}`,
    '──────────',
    rawMessage,
  ];
  if (contact) {
    lines.push('──────────');
    lines.push(`联系方式：${contact}`);
  }

  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), TELEGRAM_TIMEOUT_MS)
    : null;

  try {
    const tgResp = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json; charset=utf-8' },
        body: JSON.stringify({
          chat_id: chatId,
          text: lines.join('\n'),
          disable_web_page_preview: true,
        }),
        signal: controller?.signal,
      },
    );
    if (!tgResp.ok) {
      return jsonResponse(
        request,
        502,
        { ok: false, error: '投递失败，请稍后重试' },
        rateHeaders,
      );
    }
    const tgData = await tgResp.json().catch(() => null);
    if (!tgData || tgData.ok !== true) {
      return jsonResponse(
        request,
        502,
        { ok: false, error: '投递失败，请稍后重试' },
        rateHeaders,
      );
    }
    return jsonResponse(request, 200, { ok: true }, rateHeaders);
  } catch {
    return jsonResponse(
      request,
      502,
      { ok: false, error: '网络投递异常，请稍后重试' },
      rateHeaders,
    );
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }
}
