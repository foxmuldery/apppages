// Cloudflare Pages Function: Shorebird Patch Proxy for Flash Memo (留声闪记)
// Allows Mainland China clients (without VPN) to check, download, & report Shorebird patches
// via https://apps.foxlaoy.com/api/v1/patches/{check,events,cdn/...}
// Strictly locked to Flash Memo's app_id so this endpoint cannot be abused as an open proxy.

const ALLOWED_APP_ID = '441919ad-1e51-4b10-bc7e-6b0437df4912';
const UPSTREAM_ORIGIN = 'https://api.shorebird.dev';
const UPSTREAM_CDN_PREFIX = `https://cdn.shorebird.cloud/api/v1/patches/${ALLOWED_APP_ID}/`;
const PUBLIC_CDN_PREFIX = `https://apps.foxlaoy.com/api/v1/patches/cdn/${ALLOWED_APP_ID}/`;
// China-direct Fastly CDN mirrors (immutable orphan git tags in foxmuldery/starcardhomepage).
// Shorebird's Rust updater cryptographically verifies hash + hash_signature before activating any byte.
// Measured on Mainland China direct Wi-Fi (no VPN): 1.13 MB/s (~2.3s for 2.58 MB) vs 12.7 KB/s on CF Free.
const FAST_CHINA_MIRRORS = {
  'android/aarch64/854802/dlc.vmcode':
    'https://fastly.jsdelivr.net/gh/foxmuldery/starcardhomepage@shorebird-854802/dlc.vmcode',
};
const PATCH_CHECK_CACHE_TTL_SECONDS = 45;
const MAX_API_REQUEST_BYTES = 64 * 1024;
const MAX_UPSTREAM_JSON_BYTES = 256 * 1024;
const SAFE_SEGMENT_RE = /^[a-zA-Z0-9._-]+$/;
const CONDITIONAL_OR_RANGE_HEADERS = [
  'range',
  'if-range',
  'if-none-match',
  'if-modified-since',
  'if-match',
  'if-unmodified-since',
];

function jsonResponse(body, status, extraHeaders = {}) {
  const headers = new Headers({
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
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

function createExactLengthStream(sourceBody, expectedLength) {
  if (typeof TransformStream === 'undefined') return sourceBody;
  let received = 0;
  const verifier = new TransformStream({
    transform(chunk, controller) {
      const len = chunk?.byteLength ?? 0;
      received += len;
      if (received > expectedLength) {
        controller.error(new Error('Upstream body exceeded Content-Length'));
        return;
      }
      controller.enqueue(chunk);
    },
    flush(controller) {
      if (received !== expectedLength) {
        controller.error(new Error('Upstream body truncated before Content-Length'));
      }
    },
  });
  return sourceBody.pipeThrough(verifier);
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
  const params = new URLSearchParams({
    app_id,
    channel,
    release_version,
    platform,
    arch,
    patch_number: normalizedPatchNumber,
  });
  return new Request(`${origin}/__edge_patch_check_v2?${params.toString()}`, {
    method: 'GET',
  });
}

export async function onRequest(context) {
  const { request, params } = context;
  const segments = Array.isArray(params.path)
    ? params.path
    : params.path
      ? [params.path]
      : [];
  const subpath = segments.join('/');

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  // 1. China-direct binary stream proxy for dlc.vmcode artifacts (strictly locked to ALLOWED_APP_ID)
  if (segments[0] === 'cdn') {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return jsonResponse({ error: 'Method not allowed' }, 405);
    }
    const appIdSeg = segments[1];
    const fileSeg = segments[segments.length - 1];
    if (
      segments.length < 5 ||
      appIdSeg !== ALLOWED_APP_ID ||
      fileSeg !== 'dlc.vmcode' ||
      segments.some(
        (s) => !s || s === '.' || s === '..' || !SAFE_SEGMENT_RE.test(s),
      )
    ) {
      return jsonResponse({ error: 'Forbidden patch path' }, 403);
    }

    const isConditionalOrRange = hasConditionalOrRangeHeaders(request.headers);
    const url = new URL(request.url);
    const canonicalUrl = `${url.origin}${url.pathname}`;
    const cache = typeof caches !== 'undefined' ? caches.default : null;
    const cacheKey = new Request(canonicalUrl, { method: 'GET' });

    // Only serve from edge cache for unconditional full GET requests
    if (cache && !isConditionalOrRange && request.method === 'GET') {
      const cached = await cache.match(cacheKey);
      if (cached && cached.status === 200) {
        const hitHeaders = new Headers(cached.headers);
        hitHeaders.set('cf-cache-status', 'HIT');
        hitHeaders.set('x-patch-edge-cache', 'HIT');
        return new Response(cached.body, {
          status: 200,
          headers: hitHeaders,
        });
      }
    }

    const relPath = segments.slice(1).join('/');
    const cdnUrl = `https://cdn.shorebird.cloud/api/v1/patches/${relPath}`;
    const cdnHeaders = new Headers();
    cdnHeaders.set(
      'user-agent',
      request.headers.get('user-agent') || 'shorebird-proxy/1.0',
    );
    for (const name of CONDITIONAL_OR_RANGE_HEADERS) {
      const val = request.headers.get(name);
      if (val) cdnHeaders.set(name, val);
    }

    let cdnRes;
    try {
      cdnRes = await fetch(cdnUrl, {
        method: request.method === 'HEAD' ? 'HEAD' : 'GET',
        headers: cdnHeaders,
        cf: isConditionalOrRange
          ? { cacheTtl: 0 }
          : {
              cacheEverything: true,
              cacheTtl: 31536000,
            },
      });
    } catch (_) {
      return jsonResponse({ error: 'Upstream patch CDN unreachable' }, 502);
    }

    if (cdnRes.status >= 500) {
      try {
        await cdnRes.body?.cancel?.();
      } catch (_) {}
      return jsonResponse(
        { error: 'Upstream patch CDN error', upstream_status: cdnRes.status },
        502,
      );
    }

    if (cdnRes.status >= 400) {
      try {
        await cdnRes.body?.cancel?.();
      } catch (_) {}
      const extra = {};
      const cr = cdnRes.headers.get('content-range');
      if (cr) extra['content-range'] = cr;
      return jsonResponse(
        {
          error: 'Upstream patch artifact error',
          upstream_status: cdnRes.status,
        },
        cdnRes.status,
        extra,
      );
    }

    const outHeaders = new Headers();
    outHeaders.set(
      'content-type',
      cdnRes.headers.get('content-type') || 'application/octet-stream',
    );
    const cl = cdnRes.headers.get('content-length');
    if (cl) outHeaders.set('content-length', cl);
    const cr = cdnRes.headers.get('content-range');
    if (cr) outHeaders.set('content-range', cr);
    const etag = cdnRes.headers.get('etag');
    if (etag) outHeaders.set('etag', etag);
    const lastModified = cdnRes.headers.get('last-modified');
    if (lastModified) outHeaders.set('last-modified', lastModified);
    outHeaders.set(
      'accept-ranges',
      cdnRes.headers.get('accept-ranges') || 'bytes',
    );

    const expectedLength = parsePositiveContentLength(cl);
    const isConfirmedComplete200 =
      request.method === 'GET' &&
      !isConditionalOrRange &&
      cdnRes.status === 200 &&
      !cr &&
      expectedLength !== null;

    if (isConfirmedComplete200) {
      outHeaders.set('cache-control', 'public, max-age=31536000, immutable');
      outHeaders.set('x-patch-edge-cache', 'MISS');
    } else {
      outHeaders.set(
        'cache-control',
        cdnRes.status === 206 || cdnRes.status === 304 || isConditionalOrRange
          ? 'private, no-store'
          : 'no-store',
      );
      outHeaders.set('x-patch-edge-cache', 'BYPASS');
    }

    if (cache && isConfirmedComplete200 && cdnRes.body) {
      const [clientBody, cacheBody] = cdnRes.body.tee();
      const verifiedCacheBody = createExactLengthStream(
        cacheBody,
        expectedLength,
      );
      const cacheHeaders = new Headers(outHeaders);
      cacheHeaders.delete('x-patch-edge-cache');
      const cacheEntry = new Response(verifiedCacheBody, {
        status: 200,
        headers: cacheHeaders,
      });
      const putPromise = Promise.resolve(
        cache.put(cacheKey, cacheEntry),
      ).catch(() => {});
      if (typeof context.waitUntil === 'function') {
        context.waitUntil(putPromise);
      } else {
        await putPromise;
      }
      return new Response(clientBody, {
        status: 200,
        headers: outHeaders,
      });
    }

    const bodylessStatus =
      request.method === 'HEAD' ||
      cdnRes.status === 204 ||
      cdnRes.status === 304;
    if (bodylessStatus) {
      try {
        await cdnRes.body?.cancel?.();
      } catch (_) {}
      return new Response(null, {
        status: cdnRes.status,
        headers: outHeaders,
      });
    }

    return new Response(cdnRes.body, {
      status: cdnRes.status,
      headers: outHeaders,
    });
  }

  // 2. Only allow the two runtime updater endpoints used by Shorebird's Rust engine
  if (subpath !== 'check' && subpath !== 'events') {
    return jsonResponse({ error: 'Not found' }, 404);
  }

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

  const reqUrl = new URL(request.url);
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const cacheKey =
    cache && subpath === 'check'
      ? buildPatchCheckCacheKey(reqUrl.origin, parsed)
      : null;

  if (cache && cacheKey) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      return new Response(cached.body, {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'no-store',
          'x-patch-check-cache': 'HIT',
        },
      });
    }
  }

  const upstreamUrl = `${UPSTREAM_ORIGIN}/api/v1/patches/${subpath}`;
  const forwardHeaders = new Headers();
  forwardHeaders.set('content-type', 'application/json');
  forwardHeaders.set('accept', 'application/json');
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

  // Non-OK upstream response: cancel body once, return controlled JSON error with no-store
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

  // Rewrite cdn.shorebird.cloud download_url -> apps.foxlaoy.com/api/v1/patches/cdn/...
  // so Mainland China clients never stall on SNI-throttled *.shorebird.cloud!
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
    if (typeof dl === 'string' && dl.startsWith(UPSTREAM_CDN_PREFIX)) {
      const rel = dl.slice(UPSTREAM_CDN_PREFIX.length);
      payload.patch.download_url =
        FAST_CHINA_MIRRORS[rel] || `${PUBLIC_CDN_PREFIX}${rel}`;
    }
    const serialized = JSON.stringify(payload);
    const resHeaders = new Headers({
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-patch-check-cache': cacheKey ? 'MISS' : 'BYPASS',
    });
    if (cache && cacheKey) {
      const cacheEntry = new Response(serialized, {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': `public, max-age=${PATCH_CHECK_CACHE_TTL_SECONDS}`,
        },
      });
      const putPromise = Promise.resolve(
        cache.put(cacheKey, cacheEntry),
      ).catch(() => {});
      if (typeof context.waitUntil === 'function') {
        context.waitUntil(putPromise);
      } else {
        await putPromise;
      }
    }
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
    return new Response(null, {
      status: 204,
      headers: { 'cache-control': 'no-store' },
    });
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
    return new Response(null, {
      status: upstreamRes.status,
      headers: { 'cache-control': 'no-store' },
    });
  }
  try {
    const parsedEvents = JSON.parse(trimmed);
    return new Response(JSON.stringify(parsedEvents), {
      status: upstreamRes.status,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      },
    });
  } catch (_) {
    return jsonResponse({ error: 'Invalid upstream events JSON' }, 502);
  }
}
