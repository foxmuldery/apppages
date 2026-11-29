/**
 * apppages 的 Cloudflare Pages Git 构建未触发，整站手动部署又被
 * 32MB 安装包挡住（单文件 25MB 限制）。这个 Worker 负责：
 * 1. 直连代理 Shorebird 热更新（/api/v1/patches/{check,events,cdn/...}），
 *    省去 worker -> apppages.pages.dev -> Pages Function 二次跳板：
 *    - cdn/.../dlc.vmcode：Edge 不可变长缓存 + Range 断点续传
 *    - check：按 (app_id, channel, release_version, platform, arch, patch_number)
 *      做 45s 短 TTL Edge 微缓存（严禁跨 patch_number 串台，仅缓存 HTTP 200）
 *    - events：直连上游，永不缓存
 * 2. 其他路径从 apppages.pages.dev 取同路径内容，把 HTML 中的旧卡片域名
 *    替换为新域名；其他内容原样流式返回。
 */
const ALLOWED_APP_ID = '441919ad-1e51-4b10-bc7e-6b0437df4912';
const UPSTREAM_ORIGIN = 'https://api.shorebird.dev';
const UPSTREAM_CDN_PREFIX = `https://cdn.shorebird.cloud/api/v1/patches/${ALLOWED_APP_ID}/`;
const PUBLIC_CDN_PREFIX = `https://apps.foxlaoy.com/api/v1/patches/cdn/${ALLOWED_APP_ID}/`;
// Fast China-direct immutable CDN mirrors (Fastly / jsDelivr CDN, ~1.1 MB/s vs Cloudflare Free ~12 KB/s).
// Integrity: Shorebird's updater verifies patch SHA-256 hash (plus optional RSA signing signature
// configured on the release per Shorebird self-managed signing docs). Each mirror entry records the
// upstream-verified exact byte size & SHA-256 and is ONLY served after a cached Edge HEAD probe
// confirms HTTP 200 + exact Content-Length + Range support; any 503/timeout/mismatch automatically
// falls back to the next healthy mirror or PUBLIC_CDN_PREFIX (direct Worker proxy).
const FAST_CHINA_MIRRORS = {
  'android/aarch64/854802/dlc.vmcode': {
    bytes: 2578441,
    sha256: '65a8207a92b7e4dd90129de06d9fa5bb7141501f4fd06bfe4a03efdba3650e35',
    candidates: [
      {
        name: 'fastly',
        url: 'https://fastly.jsdelivr.net/gh/foxmuldery/starcardhomepage@shorebird-854802/dlc.vmcode',
      },
      {
        name: 'jsdelivr-cdn',
        url: 'https://cdn.jsdelivr.net/gh/foxmuldery/starcardhomepage@shorebird-854802/dlc.vmcode',
      },
    ],
  },
};
const PATCH_CHECK_CACHE_TTL_SECONDS = 15;
const MIRROR_PROBE_TIMEOUT_MS = 1500;
const MIRROR_PROBE_OK_TTL_SECONDS = 60;
const MIRROR_PROBE_FAIL_TTL_SECONDS = 15;
const CDN_RETRY_WINDOW_SECONDS = 120;
const IMMUTABLE_PATCH_CDN_RE =
  /^\/api\/v1\/patches\/cdn\/(441919ad-1e51-4b10-bc7e-6b0437df4912\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+\/dlc\.vmcode)$/;

function jsonResponse(body, status, extraHeaders = {}) {
  const headers = new Headers({
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-patch-proxy-hop': 'direct-worker',
  });
  for (const [k, v] of Object.entries(extraHeaders)) {
    headers.set(k, v);
  }
  return new Response(JSON.stringify(body), { status, headers });
}

function buildPatchCheckCacheKey(origin, parsed, mirrorDisabled = false) {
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
  // Keep missing / null / 0 strictly distinct to preserve exact upstream semantics.
  let normalizedPatchNumber;
  if (patch_number === undefined) {
    normalizedPatchNumber = 'missing';
  } else if (patch_number === null) {
    normalizedPatchNumber = 'null';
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
    mirror: mirrorDisabled ? 'off' : 'on',
  });
  return new Request(`${origin}/__edge_patch_check_v4?${params.toString()}`, {
    method: 'GET',
  });
}

async function probeMirrorCandidate(origin, candidateUrl, expectedBytes, cache, ctx) {
  const probeKey = new Request(
    `${origin}/__edge_mirror_probe_v2?url=${encodeURIComponent(candidateUrl)}&bytes=${expectedBytes}`,
    { method: 'GET' },
  );
  if (cache) {
    const cachedProbe = await cache.match(probeKey);
    if (cachedProbe) {
      const verdict = (await cachedProbe.text()).trim();
      return verdict === 'ok';
    }
  }

  let healthy = false;
  let controller = null;
  let timer = null;
  try {
    // 1-byte Range probe proves both HTTP 206 resumability and exact uncompressed total byte length
    // without being affected by Cloudflare Workers auto Accept-Encoding compression on HEAD.
    const init = {
      method: 'GET',
      headers: {
        range: 'bytes=0-0',
        'accept-encoding': 'identity',
        'user-agent': 'Mozilla/5.0 (compatible; FlashMemoPatchProbe/1.0)',
      },
    };
    if (typeof AbortController !== 'undefined') {
      controller = new AbortController();
      timer = setTimeout(() => controller.abort(), MIRROR_PROBE_TIMEOUT_MS);
      init.signal = controller.signal;
    }
    const res = await fetch(candidateUrl, init);
    const cr = (res.headers.get('content-range') || '').trim();
    const expectedCr = `bytes 0-0/${expectedBytes}`;
    healthy = res.status === 206 && cr === expectedCr;
    try {
      await res.body?.cancel?.();
    } catch (_) {}
  } catch (_) {
    healthy = false;
  } finally {
    if (timer !== null) clearTimeout(timer);
  }

  if (cache) {
    const ttl = healthy
      ? MIRROR_PROBE_OK_TTL_SECONDS
      : MIRROR_PROBE_FAIL_TTL_SECONDS;
    const putPromise = Promise.resolve(
      cache.put(
        probeKey,
        new Response(healthy ? 'ok' : 'fail', {
          status: 200,
          headers: {
            'content-type': 'text/plain; charset=utf-8',
            'cache-control': `public, max-age=${ttl}`,
          },
        }),
      ),
    ).catch(() => {});
    if (ctx && typeof ctx.waitUntil === 'function') {
      ctx.waitUntil(putPromise);
    } else {
      await putPromise;
    }
  }

  return healthy;
}

async function resolveCdnMirrorRedirect(request, url, rel, env, cache, ctx) {
  if (env?.DISABLE_FAST_MIRROR === '1') {
    return { redirectUrl: null, routeLabel: 'disabled-by-env', attempt: 0 };
  }
  if (request.method !== 'GET' || url.searchParams.get('route') === 'proxy') {
    return { redirectUrl: null, routeLabel: 'direct-proxy', attempt: 0 };
  }
  const entry = FAST_CHINA_MIRRORS[rel];
  if (!entry || !Array.isArray(entry.candidates) || entry.candidates.length === 0) {
    return { redirectUrl: null, routeLabel: 'direct-proxy-unmapped', attempt: 0 };
  }

  const clientIp =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'anon';
  const retryKey = new Request(
    `${url.origin}/__edge_cdn_retry_v1?rel=${encodeURIComponent(rel)}&client=${encodeURIComponent(clientIp)}`,
    { method: 'GET' },
  );

  let attempt = 0;
  if (cache) {
    try {
      const prev = await cache.match(retryKey);
      if (prev) {
        const parsedAttempt = Number.parseInt((await prev.text()).trim(), 10);
        if (Number.isSafeInteger(parsedAttempt) && parsedAttempt >= 0) {
          attempt = parsedAttempt;
        }
      }
    } catch (_) {}
    try {
      await cache.put(
        retryKey,
        new Response(String(attempt + 1), {
          status: 200,
          headers: {
            'content-type': 'text/plain; charset=utf-8',
            'cache-control': `public, max-age=${CDN_RETRY_WINDOW_SECONDS}`,
          },
        }),
      );
    } catch (_) {}
  }

  const totalRoutes = entry.candidates.length + 1; // mirrors + direct proxy
  const startSlot = attempt % totalRoutes;

  if (startSlot < entry.candidates.length) {
    for (let i = startSlot; i < entry.candidates.length; i++) {
      const candidate = entry.candidates[i];
      const ok = await probeMirrorCandidate(
        url.origin,
        candidate.url,
        entry.bytes,
        cache,
        ctx,
      );
      if (ok) {
        return {
          redirectUrl: candidate.url,
          routeLabel: `${candidate.name}-302`,
          attempt,
        };
      }
    }
  }

  // Either this retry slot explicitly rotated to direct proxy (after mirror downloads failed)
  // or all remaining mirror candidates failed live 1-byte Range probe.
  return {
    redirectUrl: null,
    routeLabel: 'direct-proxy-fallback',
    attempt,
  };
}

async function handlePatchCdn(request, url, env, ctx) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  const match = IMMUTABLE_PATCH_CDN_RE.exec(url.pathname);
  if (!match) {
    return jsonResponse({ error: 'Forbidden patch path' }, 403);
  }

  const relPath = match[1];
  const rel = relPath.startsWith(`${ALLOWED_APP_ID}/`)
    ? relPath.slice(`${ALLOWED_APP_ID}/`.length)
    : relPath;
  const reqRange = request.headers.get('range');
  const canonicalUrl = `${url.origin}${url.pathname}`;
  const cache = typeof caches !== 'undefined' ? caches.default : null;

  const route = await resolveCdnMirrorRedirect(
    request,
    url,
    rel,
    env,
    cache,
    ctx,
  );
  if (route.redirectUrl) {
    return new Response(null, {
      status: 302,
      headers: {
        location: route.redirectUrl,
        'cache-control': 'no-store',
        'x-patch-proxy-hop': 'direct-worker',
        'x-patch-mirror-route': route.routeLabel,
        'x-patch-mirror-attempt': String(route.attempt),
      },
    });
  }

  const cacheKey = new Request(canonicalUrl, { method: 'GET' });
  const matchReq = reqRange
    ? new Request(canonicalUrl, {
        method: 'GET',
        headers: { range: reqRange },
      })
    : cacheKey;

  if (cache) {
    const cached = await cache.match(matchReq);
    if (cached) {
      const hitHeaders = new Headers(cached.headers);
      hitHeaders.set('cf-cache-status', 'HIT');
      hitHeaders.set('x-patch-edge-cache', 'HIT');
      hitHeaders.set('x-patch-proxy-hop', 'direct-worker');
      hitHeaders.set('x-patch-mirror-route', route.routeLabel);
      hitHeaders.set('x-patch-mirror-attempt', String(route.attempt));
      return new Response(request.method === 'HEAD' ? null : cached.body, {
        status: cached.status,
        headers: hitHeaders,
      });
    }
  }

  const cdnUrl = `https://cdn.shorebird.cloud/api/v1/patches/${relPath}`;
  const fwdHeaders = new Headers();
  fwdHeaders.set(
    'user-agent',
    request.headers.get('user-agent') || 'shorebird-proxy/1.0',
  );
  if (reqRange) fwdHeaders.set('range', reqRange);

  const res = await fetch(cdnUrl, {
    method: 'GET',
    headers: fwdHeaders,
    cf: {
      cacheEverything: true,
      cacheTtl: 31536000,
    },
  });

  const outHeaders = new Headers();
  outHeaders.set(
    'content-type',
    res.headers.get('content-type') || 'application/octet-stream',
  );
  const cl = res.headers.get('content-length');
  if (cl) outHeaders.set('content-length', cl);
  const cr = res.headers.get('content-range');
  if (cr) outHeaders.set('content-range', cr);
  outHeaders.set(
    'accept-ranges',
    res.headers.get('accept-ranges') || 'bytes',
  );
  outHeaders.set(
    'cache-control',
    res.ok ? 'public, max-age=31536000, immutable' : 'no-store',
  );
  outHeaders.set('cf-cache-status', 'MISS');
  outHeaders.set('x-patch-edge-cache', 'MISS');
  outHeaders.set('x-patch-proxy-hop', 'direct-worker');
  outHeaders.set('x-patch-mirror-route', route.routeLabel);
  outHeaders.set('x-patch-mirror-attempt', String(route.attempt));

  if (
    cache &&
    request.method === 'GET' &&
    !reqRange &&
    res.status === 200 &&
    res.body
  ) {
    const [clientBody, cacheBody] = res.body.tee();
    const cacheHeaders = new Headers(outHeaders);
    cacheHeaders.delete('cf-cache-status');
    cacheHeaders.delete('x-patch-edge-cache');
    cacheHeaders.delete('x-patch-proxy-hop');
    cacheHeaders.delete('x-patch-mirror-route');
    cacheHeaders.delete('x-patch-mirror-attempt');
    const putPromise = Promise.resolve(
      cache.put(
        cacheKey,
        new Response(cacheBody, {
          status: 200,
          headers: cacheHeaders,
        }),
      ),
    ).catch(() => {});
    if (ctx && typeof ctx.waitUntil === 'function') {
      ctx.waitUntil(putPromise);
    } else {
      await putPromise;
    }
    return new Response(clientBody, {
      status: 200,
      headers: outHeaders,
    });
  }

  if (request.method === 'HEAD') {
    res.body?.cancel();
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

async function handlePatchApi(request, url, subpath, env, ctx) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let rawBody = '';
  let parsed = null;
  try {
    rawBody = await request.text();
    parsed = JSON.parse(rawBody);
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

  const mirrorDisabled = env?.DISABLE_FAST_MIRROR === '1';
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const cacheKey =
    cache && subpath === 'check'
      ? buildPatchCheckCacheKey(url.origin, parsed, mirrorDisabled)
      : null;

  if (cache && cacheKey) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      const hitHeaders = new Headers({
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'x-patch-check-cache': 'HIT',
        'x-patch-proxy-hop': 'direct-worker',
      });
      const cachedMirrorStatus = cached.headers.get('x-patch-mirror-status');
      if (cachedMirrorStatus) {
        hitHeaders.set('x-patch-mirror-status', cachedMirrorStatus);
      }
      return new Response(cached.body, {
        status: 200,
        headers: hitHeaders,
      });
    }
  }

  const upstreamUrl = `${UPSTREAM_ORIGIN}/api/v1/patches/${subpath}`;
  const forwardHeaders = new Headers();
  forwardHeaders.set('content-type', 'application/json');
  forwardHeaders.set('accept', 'application/json');
  const ua = request.headers.get('user-agent');
  if (ua) forwardHeaders.set('user-agent', ua);

  const upstreamRes = await fetch(upstreamUrl, {
    method: 'POST',
    headers: forwardHeaders,
    body: rawBody,
  });

  const resHeaders = new Headers();
  const ct = upstreamRes.headers.get('content-type');
  if (ct) resHeaders.set('content-type', ct);
  resHeaders.set('cache-control', 'no-store');
  resHeaders.set('x-patch-proxy-hop', 'direct-worker');

  if (subpath === 'check' && upstreamRes.status === 200) {
    try {
      const payload = await upstreamRes.json();
      let mirrorStatus = 'none';
      const dl = payload?.patch?.download_url;
      if (typeof dl === 'string' && dl.startsWith(UPSTREAM_CDN_PREFIX)) {
        const rel = dl.slice(UPSTREAM_CDN_PREFIX.length);
        // Always hand clients the stable gateway URL (/api/v1/patches/cdn/...).
        // Mirror selection & retry-time failover happen on GET /cdn/... with Cache-Control: no-store
        // so /check cache hits never pin a failing mirror and kill-switches take effect in 0s.
        payload.patch.download_url = PUBLIC_CDN_PREFIX + rel;
        mirrorStatus = 'stable-cdn-gateway';
      }
      const serialized = JSON.stringify(payload);
      resHeaders.set('content-type', 'application/json; charset=utf-8');
      resHeaders.set('x-patch-mirror-status', mirrorStatus);
      resHeaders.set('x-patch-check-cache', cacheKey ? 'MISS' : 'BYPASS');

      if (cache && cacheKey) {
        const cacheEntry = new Response(serialized, {
          status: 200,
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': `public, max-age=${PATCH_CHECK_CACHE_TTL_SECONDS}`,
            'x-patch-mirror-status': mirrorStatus,
          },
        });
        const putPromise = Promise.resolve(
          cache.put(cacheKey, cacheEntry),
        ).catch(() => {});
        if (ctx && typeof ctx.waitUntil === 'function') {
          ctx.waitUntil(putPromise);
        } else {
          await putPromise;
        }
      }

      return new Response(serialized, {
        status: 200,
        headers: resHeaders,
      });
    } catch (_) {
      // Fallback below if upstream returned non-JSON
    }
  }

  if (subpath === 'check') {
    resHeaders.set('x-patch-check-cache', 'BYPASS');
  }

  return new Response(upstreamRes.body, {
    status: upstreamRes.status,
    headers: resHeaders,
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/v1/patches/')) {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204 });
      }
      const subpath = url.pathname.slice('/api/v1/patches/'.length);
      if (subpath.startsWith('cdn/')) {
        return handlePatchCdn(request, url, env, ctx);
      }
      if (subpath === 'check' || subpath === 'events') {
        return handlePatchApi(request, url, subpath, env, ctx);
      }
      return jsonResponse({ error: 'Not found' }, 404);
    }

    const originUrl = 'https://apppages.pages.dev' + url.pathname + url.search;
    const init = { method: request.method, headers: request.headers };
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      init.body = request.body;
    }
    const res = await fetch(originUrl, init);
    const type = res.headers.get('content-type') || '';
    if (request.method === 'HEAD' || !type.includes('text/html')) return res;

    let html = await res.text();
    html = html.split('https://cards.laoyuanyingshi.com').join('https://cards.foxlaoy.com');

    const headers = new Headers(res.headers);
    headers.set('content-type', 'text/html; charset=utf-8');
    headers.set('cache-control', 'public, max-age=300');
    headers.delete('content-length');
    headers.delete('content-encoding');
    headers.delete('etag');
    return new Response(html, { status: res.status, headers });
  }
};
