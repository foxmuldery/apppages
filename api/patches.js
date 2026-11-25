/**
 * Vercel Asia Edge Function (hkg1 / hnd1 / sin1) for Shorebird OTA Proxy.
 *
 * Zero-ICP, zero-server China-friendly accelerator for `apps.foxlaoy.com`:
 * - POST /api/v1/patches/check  -> app_id-locked, 30s warm-isolate micro-cache keyed by
 *                                  (app_id, channel, release_version, platform, arch, patch_number),
 *                                  rewrites cdn.shorebird.cloud download_url -> public origin.
 * - POST /api/v1/patches/events -> app_id-locked direct pass-through (never cached).
 * - GET/HEAD /api/v1/patches/cdn/<app_id>/<platform>/<arch>/<patch_id>/dlc.vmcode
 *                               -> immutable 1-year Vercel Edge CDN cache + Range pass-through.
 */

export const config = {
  runtime: 'edge',
  regions: ['hkg1', 'hnd1', 'sin1'],
};

const ALLOWED_APP_ID = '441919ad-1e51-4b10-bc7e-6b0437df4912';
const UPSTREAM_ORIGIN = 'https://api.shorebird.dev';
const UPSTREAM_CDN_PREFIX = `https://cdn.shorebird.cloud/api/v1/patches/${ALLOWED_APP_ID}/`;
const IMMUTABLE_PATCH_CDN_RE =
  /^cdn\/(441919ad-1e51-4b10-bc7e-6b0437df4912\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+\/dlc\.vmcode)$/;

const PATCH_CHECK_CACHE_TTL_MS = 30_000;
const PATCH_CHECK_CACHE_MAX_ENTRIES = 256;
const MAX_API_REQUEST_BYTES = 64 * 1024;
const MAX_UPSTREAM_JSON_BYTES = 256 * 1024;
const CONDITIONAL_OR_RANGE_HEADERS = [
  'range',
  'if-range',
  'if-none-match',
  'if-modified-since',
  'if-match',
  'if-unmodified-since',
];
const checkCache = new Map();

function setNoStoreHeaders(headers, cacheControl = 'no-store') {
  headers.set('cache-control', cacheControl);
  headers.set('cdn-cache-control', 'no-store');
  headers.set('vercel-cdn-cache-control', 'no-store');
}

function jsonResponse(body, status, extraHeaders = {}) {
  const headers = new Headers({
    'content-type': 'application/json; charset=utf-8',
    'x-patch-proxy-hop': 'vercel-edge',
  });
  setNoStoreHeaders(headers, 'no-store');
  for (const [k, v] of Object.entries(extraHeaders)) {
    headers.set(k, v);
  }
  return new Response(JSON.stringify(body), { status, headers });
}

function parsePositiveContentLength(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[1-9]\d*$/.test(trimmed)) return null;
  const num = Number(trimmed);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

function hasConditionalOrRangeHeaders(headers) {
  return CONDITIONAL_OR_RANGE_HEADERS.some((name) => Boolean(headers.get(name)));
}

async function readBoundedUtf8(msg, maxBytes) {
  const clHeader = msg.headers?.get?.('content-length');
  if (typeof clHeader === 'string') {
    const trimmed = clHeader.trim();
    if (/^\d+$/.test(trimmed) && Number(trimmed) > maxBytes) {
      try {
        await msg.body?.cancel?.();
      } catch (_) {}
      return { ok: false, reason: 'too_large' };
    }
  }

  if (msg.body && typeof msg.body.getReader === 'function') {
    const reader = msg.body.getReader();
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
          return { ok: false, reason: 'too_large' };
        }
        chunks.push(bytes);
      }
    } catch (_) {
      try {
        await reader.cancel();
      } catch (_) {}
      return { ok: false, reason: 'read_error' };
    }

    const merged = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(merged);
      return { ok: true, text, byteLength: totalBytes };
    } catch (_) {
      return { ok: false, reason: 'invalid_utf8' };
    }
  }

  try {
    const buf = await msg.arrayBuffer();
    if (buf.byteLength > maxBytes) {
      return { ok: false, reason: 'too_large' };
    }
    const text = new TextDecoder('utf-8', { fatal: true }).decode(
      new Uint8Array(buf),
    );
    return { ok: true, text, byteLength: buf.byteLength };
  } catch (_) {
    return { ok: false, reason: 'read_error' };
  }
}

function buildPatchCheckCacheKey(origin, parsed) {
  if (!parsed || typeof parsed !== 'object') return null;
  const { app_id, channel, release_version, platform, arch, patch_number } =
    parsed;
  if (
    app_id !== ALLOWED_APP_ID ||
    typeof channel !== 'string' ||
    !channel ||
    typeof release_version !== 'string' ||
    !release_version ||
    typeof platform !== 'string' ||
    !platform ||
    typeof arch !== 'string' ||
    !arch
  ) {
    return null;
  }
  let normalizedPatchNumber;
  if (patch_number === undefined || patch_number === null) {
    normalizedPatchNumber = '0';
  } else if (Number.isInteger(patch_number) && patch_number >= 0) {
    normalizedPatchNumber = String(patch_number);
  } else {
    return null;
  }
  return `${origin}|${app_id}|${channel}|${release_version}|${platform}|${arch}|${normalizedPatchNumber}`;
}

function readCheckCache(key) {
  if (!key) return null;
  const entry = checkCache.get(key);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    checkCache.delete(key);
    return null;
  }
  return entry.serialized;
}

function writeCheckCache(key, serialized) {
  if (!key) return;
  if (checkCache.size >= PATCH_CHECK_CACHE_MAX_ENTRIES) {
    const oldestKey = checkCache.keys().next().value;
    if (oldestKey !== undefined) checkCache.delete(oldestKey);
  }
  checkCache.set(key, {
    serialized,
    expiresAt: Date.now() + PATCH_CHECK_CACHE_TTL_MS,
  });
}

function extractSubpath(url) {
  const qPath = url.searchParams.get('__subpath');
  if (qPath) return qPath.replace(/^\/+/, '');
  const prefix = '/api/v1/patches/';
  if (url.pathname.startsWith(prefix)) {
    return url.pathname.slice(prefix.length).replace(/^\/+/, '');
  }
  return '';
}

async function handlePatchCdn(request, subpath) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  const match = IMMUTABLE_PATCH_CDN_RE.exec(subpath);
  if (!match) {
    return jsonResponse({ error: 'Forbidden patch path' }, 403);
  }

  const relPath = match[1];
  const isConditionalOrRange = hasConditionalOrRangeHeaders(request.headers);
  const cdnUrl = `https://cdn.shorebird.cloud/api/v1/patches/${relPath}`;

  const fwdHeaders = new Headers();
  fwdHeaders.set(
    'user-agent',
    request.headers.get('user-agent') || 'shorebird-vercel-edge/1.0',
  );
  for (const name of CONDITIONAL_OR_RANGE_HEADERS) {
    const val = request.headers.get(name);
    if (val) fwdHeaders.set(name, val);
  }

  let res;
  try {
    res = await fetch(cdnUrl, {
      method: request.method === 'HEAD' ? 'HEAD' : 'GET',
      headers: fwdHeaders,
    });
  } catch (_) {
    return jsonResponse({ error: 'Upstream patch CDN unreachable' }, 502);
  }

  if (res.status >= 500) {
    try {
      await res.body?.cancel?.();
    } catch (_) {}
    return jsonResponse(
      { error: 'Upstream patch CDN error', upstream_status: res.status },
      502,
    );
  }

  if (res.status >= 400) {
    try {
      await res.body?.cancel?.();
    } catch (_) {}
    const extra = {};
    const cr = res.headers.get('content-range');
    if (cr) extra['content-range'] = cr;
    return jsonResponse(
      { error: 'Upstream patch artifact error', upstream_status: res.status },
      res.status,
      extra,
    );
  }

  const outHeaders = new Headers();
  outHeaders.set(
    'content-type',
    res.headers.get('content-type') || 'application/octet-stream',
  );
  const cl = res.headers.get('content-length');
  if (cl) outHeaders.set('content-length', cl);
  const cr = res.headers.get('content-range');
  if (cr) outHeaders.set('content-range', cr);
  const etag = res.headers.get('etag');
  if (etag) outHeaders.set('etag', etag);
  const lastModified = res.headers.get('last-modified');
  if (lastModified) outHeaders.set('last-modified', lastModified);
  outHeaders.set(
    'accept-ranges',
    res.headers.get('accept-ranges') || 'bytes',
  );
  outHeaders.set('x-patch-proxy-hop', 'vercel-edge');

  const expectedLength = parsePositiveContentLength(cl);
  const isConfirmedComplete200 =
    request.method === 'GET' &&
    !isConditionalOrRange &&
    res.status === 200 &&
    !cr &&
    expectedLength !== null;

  if (isConfirmedComplete200) {
    outHeaders.set(
      'cache-control',
      'public, max-age=31536000, s-maxage=31536000, immutable',
    );
    outHeaders.set(
      'cdn-cache-control',
      'public, max-age=31536000, immutable',
    );
    outHeaders.set(
      'vercel-cdn-cache-control',
      'public, max-age=31536000, immutable',
    );
  } else {
    setNoStoreHeaders(
      outHeaders,
      res.status === 206 || res.status === 304 || isConditionalOrRange
        ? 'private, no-store'
        : 'no-store',
    );
  }

  const bodylessStatus =
    request.method === 'HEAD' || res.status === 204 || res.status === 304;
  if (bodylessStatus) {
    try {
      await res.body?.cancel?.();
    } catch (_) {}
    return new Response(null, {
      status: res.status,
      headers: outHeaders,
    });
  }

  return new Response(res.body, {
    status: res.status,
    headers: outHeaders,
  });
}

async function handlePatchApi(request, url, subpath) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const reqRead = await readBoundedUtf8(request, MAX_API_REQUEST_BYTES);
  if (!reqRead.ok) {
    if (reqRead.reason === 'too_large') {
      return jsonResponse({ error: 'Request payload too large' }, 413);
    }
    return jsonResponse({ error: 'Invalid request body' }, 400);
  }

  const rawBody = reqRead.text;
  let parsed = null;
  try {
    parsed = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return jsonResponse({ error: 'Invalid JSON payload' }, 400);
    }
    const appId =
      subpath === 'check'
        ? parsed?.app_id
        : (parsed?.event?.app_id ?? parsed?.app_id);
    if (appId !== ALLOWED_APP_ID) {
      return jsonResponse({ error: 'Forbidden app_id' }, 403);
    }
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400);
  }

  const cacheKey =
    subpath === 'check' ? buildPatchCheckCacheKey(url.origin, parsed) : null;

  if (cacheKey) {
    const cached = readCheckCache(cacheKey);
    if (cached !== null) {
      const hitHeaders = new Headers({
        'content-type': 'application/json; charset=utf-8',
        'x-patch-check-cache': 'HIT',
        'x-patch-proxy-hop': 'vercel-edge',
      });
      setNoStoreHeaders(hitHeaders, 'no-store');
      return new Response(cached, {
        status: 200,
        headers: hitHeaders,
      });
    }
  }

  const upstreamUrl = `${UPSTREAM_ORIGIN}/api/v1/patches/${subpath}`;
  const forwardHeaders = new Headers({
    'content-type': 'application/json',
    accept: 'application/json',
  });
  const ua = request.headers.get('user-agent');
  if (ua) forwardHeaders.set('user-agent', ua);

  let upstreamRes;
  try {
    upstreamRes = await fetch(upstreamUrl, {
      method: 'POST',
      headers: forwardHeaders,
      body: rawBody,
    });
  } catch (_) {
    return jsonResponse(
      { error: 'Upstream patch service unreachable' },
      502,
      subpath === 'check' ? { 'x-patch-check-cache': 'BYPASS' } : {},
    );
  }

  // Non-OK upstream response: drain/cancel body once, return controlled JSON with no-store
  if (!upstreamRes.ok) {
    try {
      await upstreamRes.body?.cancel?.();
    } catch (_) {}
    const outStatus =
      upstreamRes.status >= 400 && upstreamRes.status < 500
        ? upstreamRes.status
        : 502;
    const extra = {};
    if (subpath === 'check') extra['x-patch-check-cache'] = 'BYPASS';
    const retryAfter = upstreamRes.headers.get('retry-after');
    if (outStatus === 429 && retryAfter) extra['retry-after'] = retryAfter;
    return jsonResponse(
      {
        error: 'Upstream patch service error',
        upstream_status: upstreamRes.status,
      },
      outStatus,
      extra,
    );
  }

  if (subpath === 'check') {
    if (upstreamRes.status !== 200) {
      try {
        await upstreamRes.body?.cancel?.();
      } catch (_) {}
      return jsonResponse(
        {
          error: 'Unexpected upstream patch check status',
          upstream_status: upstreamRes.status,
        },
        502,
        { 'x-patch-check-cache': 'BYPASS' },
      );
    }

    // Read upstream response body AT MOST ONCE into a bounded UTF-8 buffer
    const upstreamRead = await readBoundedUtf8(
      upstreamRes,
      MAX_UPSTREAM_JSON_BYTES,
    );
    if (!upstreamRead.ok) {
      return jsonResponse(
        { error: 'Upstream patch check response invalid or too large' },
        502,
        { 'x-patch-check-cache': 'BYPASS' },
      );
    }

    let payload;
    try {
      payload = JSON.parse(upstreamRead.text);
    } catch (_) {
      return jsonResponse(
        { error: 'Invalid upstream patch check JSON' },
        502,
        { 'x-patch-check-cache': 'BYPASS' },
      );
    }

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return jsonResponse(
        { error: 'Malformed upstream patch check payload' },
        502,
        { 'x-patch-check-cache': 'BYPASS' },
      );
    }

    const dl = payload?.patch?.download_url;
    const publicCdnPrefix = `${url.origin}/api/v1/patches/cdn/${ALLOWED_APP_ID}/`;
    if (typeof dl === 'string' && dl.startsWith(UPSTREAM_CDN_PREFIX)) {
      payload.patch.download_url =
        publicCdnPrefix + dl.slice(UPSTREAM_CDN_PREFIX.length);
    }
    const serialized = JSON.stringify(payload);
    const resHeaders = new Headers({
      'content-type': 'application/json; charset=utf-8',
      'x-patch-check-cache': cacheKey ? 'MISS' : 'BYPASS',
      'x-patch-proxy-hop': 'vercel-edge',
    });
    setNoStoreHeaders(resHeaders, 'no-store');
    if (cacheKey) writeCheckCache(cacheKey, serialized);
    return new Response(serialized, {
      status: 200,
      headers: resHeaders,
    });
  }

  // subpath === 'events' (2xx)
  if (upstreamRes.status === 204) {
    try {
      await upstreamRes.body?.cancel?.();
    } catch (_) {}
    const resHeaders = new Headers({ 'x-patch-proxy-hop': 'vercel-edge' });
    setNoStoreHeaders(resHeaders, 'no-store');
    return new Response(null, { status: 204, headers: resHeaders });
  }

  const eventsRead = await readBoundedUtf8(
    upstreamRes,
    MAX_UPSTREAM_JSON_BYTES,
  );
  if (!eventsRead.ok) {
    return jsonResponse(
      { error: 'Upstream events response invalid or too large' },
      502,
    );
  }
  const trimmed = eventsRead.text.trim();
  if (!trimmed) {
    const resHeaders = new Headers({ 'x-patch-proxy-hop': 'vercel-edge' });
    setNoStoreHeaders(resHeaders, 'no-store');
    return new Response(null, {
      status: upstreamRes.status,
      headers: resHeaders,
    });
  }
  try {
    const parsedEvents = JSON.parse(trimmed);
    const resHeaders = new Headers({
      'content-type': 'application/json; charset=utf-8',
      'x-patch-proxy-hop': 'vercel-edge',
    });
    setNoStoreHeaders(resHeaders, 'no-store');
    return new Response(JSON.stringify(parsedEvents), {
      status: upstreamRes.status,
      headers: resHeaders,
    });
  } catch (_) {
    return jsonResponse({ error: 'Invalid upstream events JSON' }, 502);
  }
}

export default async function handler(request) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }
  const url = new URL(request.url);
  const subpath = extractSubpath(url);

  if (subpath.startsWith('cdn/')) {
    return handlePatchCdn(request, subpath);
  }
  if (subpath === 'check' || subpath === 'events') {
    return handlePatchApi(request, url, subpath);
  }
  return jsonResponse({ error: 'Not found' }, 404);
}

export const GET = handler;
export const POST = handler;
export const HEAD = handler;
export const OPTIONS = handler;
