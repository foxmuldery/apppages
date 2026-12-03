import { DurableObject } from 'cloudflare:workers';

/**
 * apppages 的 Cloudflare Pages Git 构建未触发，整站手动部署又被
 * 32MB 安装包挡住（单文件 25MB 限制）。这个 Worker 负责：
 * 1. 直连代理 Shorebird 热更新（/api/v1/patches/{check,events,cdn/...}），
 *    省去 worker -> apppages.pages.dev -> Pages Function 二次跳板：
 *    - cdn/.../dlc.vmcode：Edge 不可变长缓存 + Range 断点续传
 *    - check：按完整请求体 SHA-256 做 15s 短 TTL Edge 微缓存（严禁跨 current_patch_number 串台）
 *    - events：直连上游，永不缓存
 * 2. 其他路径从 apppages.pages.dev 取同路径内容，把 HTML 中的旧卡片域名
 *    替换为新域名；其他内容原样流式返回。
 */
const ALLOWED_APP_ID = '441919ad-1e51-4b10-bc7e-6b0437df4912';
const UPSTREAM_ORIGIN = 'https://api.shorebird.dev';
const UPSTREAM_CDN_PREFIX = `https://cdn.shorebird.cloud/api/v1/patches/${ALLOWED_APP_ID}/`;
const PUBLIC_CDN_PREFIX = `https://apps.foxlaoy.com/api/v1/patches/cdn/${ALLOWED_APP_ID}/`;
// Fast China-direct immutable CDN mirror (Fastly, ~1.1 MB/s vs Cloudflare Free ~12 KB/s).
// Integrity: Shorebird's updater verifies patch SHA-256 hash (plus optional RSA signing signature
// configured on the release per Shorebird self-managed signing docs). Fastly is only selected after
// a cached Edge 1-byte Range probe confirms HTTP 206 and the exact uncompressed artifact size.
const FAST_CHINA_MIRRORS = {
  'android/aarch64/854802/dlc.vmcode': {
    bytes: 2578441,
    sha256: '65a8207a92b7e4dd90129de06d9fa5bb7141501f4fd06bfe4a03efdba3650e35',
    candidates: [
      {
        name: 'fastly',
        url: 'https://fastly.jsdelivr.net/gh/foxmuldery/starcardhomepage@shorebird-854802/dlc.vmcode',
      },
    ],
  },
  'android/aarch64/854961/dlc.vmcode': {
    bytes: 2662730,
    sha256: 'ed23d475dc54dca5c26293b3ccbf8eb80eafdcd08ce883581d895e03f5f3a4ae',
    candidates: [
      {
        name: 'fastly',
        url: 'https://fastly.jsdelivr.net/gh/foxmuldery/starcardhomepage@shorebird-854961/dlc.vmcode',
      },
    ],
  },
  'android/aarch64/855039/dlc.vmcode': {
    bytes: 2660092,
    sha256: '139eb67ed039efc59dd5e39f705ad6e3bdfacfcd336d1787b3dabadfb86400a4',
    candidates: [
      {
        name: 'fastly',
        url: 'https://fastly.jsdelivr.net/gh/foxmuldery/starcardhomepage@shorebird-855039/dlc.vmcode',
      },
    ],
  },
  'android/aarch64/855171/dlc.vmcode': {
    bytes: 2674982,
    sha256: '0b18a0ec5d6a0090426538c9ad10b0ed74b0ac5aa11471df9aa62bfa9a57ee2a',
    candidates: [
      {
        name: 'fastly',
        url: 'https://fastly.jsdelivr.net/gh/foxmuldery/starcardhomepage@shorebird-855171/dlc.vmcode',
      },
    ],
  },
  'android/aarch64/870650/dlc.vmcode': {
    bytes: 1360226,
    sha256: 'b8138817b12740b53347f1e3d4eeb7981582790092d8c6bd0f86bc8f2c6ee786',
    candidates: [
      {
        name: 'fastly',
        url: 'https://fastly.jsdelivr.net/gh/foxmuldery/starcardhomepage@shorebird-870650/dlc.vmcode',
      },
    ],
  },
  'android/aarch64/871739/dlc.vmcode': {
    bytes: 1930832,
    sha256: '73d7f959736c67d6830bc47407a037d93e769c1baaa11cd8e050307a7330abbe',
    candidates: [
      {
        name: 'fastly',
        url: 'https://fastly.jsdelivr.net/gh/foxmuldery/starcardhomepage@shorebird-871739/dlc.vmcode',
      },
    ],
  },
  'android/aarch64/871958/dlc.vmcode': {
    bytes: 1923490,
    sha256: 'b982f7bc3dede3232e6a7cebd526ae2f28b5365e99dd560b7f8940a854d650dd',
    candidates: [
      {
        name: 'fastly',
        url: 'https://fastly.jsdelivr.net/gh/foxmuldery/starcardhomepage@shorebird-871958/dlc.vmcode',
      },
    ],
  },
  'android/aarch64/872019/dlc.vmcode': {
    bytes: 1913548,
    sha256: '4f449c47a4061fb4aff2a84af5c0e444f81be3739b8c463dd2aff13784fea7f0',
    candidates: [
      {
        name: 'fastly',
        url: 'https://fastly.jsdelivr.net/gh/foxmuldery/starcardhomepage@shorebird-872019/dlc.vmcode',
      },
    ],
  },
  'android/aarch64/872124/dlc.vmcode': {
    bytes: 1924340,
    sha256: '0efebdc8d968e1e3fc48d280ec53af2caad8e406a3f5b319de25c327bb4275bd',
    candidates: [
      {
        name: 'fastly',
        url: 'https://fastly.jsdelivr.net/gh/foxmuldery/starcardhomepage@shorebird-872124/dlc.vmcode',
      },
    ],
  },
};
const PATCH_CHECK_CACHE_TTL_SECONDS = 15;
const MIRROR_PROBE_TIMEOUT_MS = 1500;
const MIRROR_PROBE_OK_TTL_SECONDS = 60;
const MIRROR_PROBE_FAIL_TTL_SECONDS = 15;
// The client can spend 90s downloading, 30s confirming, then retry on its
// 15-minute foreground check. Keep the alternate route available through that retry.
const CDN_RETRY_WINDOW_SECONDS = 20 * 60;
const CDN_RETRY_STATE_TIMEOUT_MS = 250;
const CLIENT_ID_RE = /^[A-Za-z0-9_-]{1,128}$/;
const ROUTE_TOKEN_RE = /^[a-f0-9]{64}$/;
const ROUTE_TOKEN_PARAM = 'route_token';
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

async function sha256Hex(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

async function buildPatchCheckCacheKey(
  origin,
  parsed,
  rawBody,
  mirrorDisabled = false,
) {
  if (!parsed || typeof parsed !== 'object') return null;
  const {
    app_id,
    channel,
    release_version,
    platform,
    arch,
    current_patch_number,
    patch_number,
  } = parsed;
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
  // Shorebird sends current_patch_number. Keep missing / null / 0 distinct and
  // recognize the older patch_number spelling as a separate legacy semantic.
  const patchField = Object.hasOwn(parsed, 'current_patch_number')
    ? 'current_patch_number'
    : Object.hasOwn(parsed, 'patch_number')
      ? 'patch_number'
      : 'missing';
  if (patchField !== 'missing') {
    const patchValue =
      patchField === 'current_patch_number' ? current_patch_number : patch_number;
    if (
      patchValue !== null &&
      (!Number.isInteger(patchValue) || patchValue < 0)
    ) {
      return null;
    }
  }
  // Hash every request field so unknown upstream semantics and client_id cannot
  // collide; raw identifiers never appear in Cache API URLs.
  const bodyHash = await sha256Hex(rawBody);
  const params = new URLSearchParams({
    body: bodyHash,
    mirror: mirrorDisabled ? 'off' : 'on',
  });
  return new Request(`${origin}/__edge_patch_check_v5?${params.toString()}`, {
    method: 'GET',
  });
}

async function deriveRouteToken(clientId, rel) {
  if (typeof clientId !== 'string' || !CLIENT_ID_RE.test(clientId)) return null;
  // Bind this opaque token to the artifact so clients are not correlated across releases.
  return sha256Hex(`${clientId}\n${rel}`);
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

async function claimOriginOnlyWindow(env, rel, routeToken) {
  const namespace = env?.CDN_RETRY_STATE;
  if (
    !namespace ||
    typeof namespace.idFromName !== 'function' ||
    typeof namespace.get !== 'function'
  ) {
    return { originOnly: true, reason: 'state-unavailable' };
  }

  let timer = null;
  let controller = null;
  try {
    const stateName = await sha256Hex(`${rel}\n${routeToken}`);
    const id = namespace.idFromName(stateName);
    const stub = namespace.get(id);
    const init = { method: 'POST' };
    if (typeof AbortController !== 'undefined') {
      controller = new AbortController();
      init.signal = controller.signal;
    }

    const claimPromise = (async () => {
      const response = await stub.fetch('https://cdn-retry-state/claim', init);
      if (!response.ok) throw new Error(`Retry state returned ${response.status}`);
      const result = await response.json();
      if (result?.mode === 'mirror') return { originOnly: false, reason: 'first-attempt' };
      if (result?.mode === 'origin') return { originOnly: true, reason: 'retry-window' };
      throw new Error('Retry state returned an invalid decision');
    })();

    const timeoutPromise = new Promise((_, reject) => {
      timer = setTimeout(() => {
        controller?.abort();
        reject(new Error('Retry state timed out'));
      }, CDN_RETRY_STATE_TIMEOUT_MS);
    });
    return await Promise.race([claimPromise, timeoutPromise]);
  } catch (_) {
    return { originOnly: true, reason: 'state-unavailable' };
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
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

  const rawRouteToken = url.searchParams.get(ROUTE_TOKEN_PARAM);
  const routeToken =
    rawRouteToken && ROUTE_TOKEN_RE.test(rawRouteToken) ? rawRouteToken : null;
  // Checkpoints count artifact bytes. Fastly can instead range over its HTTP
  // gzip stream when the updater follows a redirect with compression enabled.
  if (request.headers.has('range')) {
    return {
      redirectUrl: null,
      routeLabel: routeToken ? 'range-direct-proxy' : 'range-direct-proxy-no-token',
      attempt: 0,
    };
  }
  if (!routeToken) {
    return { redirectUrl: null, routeLabel: 'direct-proxy-no-token', attempt: 0 };
  }

  const state = await claimOriginOnlyWindow(env, rel, routeToken);
  if (state.originOnly) {
    return {
      redirectUrl: null,
      routeLabel: state.reason === 'retry-window'
        ? 'direct-proxy-retry'
        : 'direct-proxy-state-unavailable',
      attempt: state.reason === 'retry-window' ? 1 : 0,
    };
  }

  for (const candidate of entry.candidates) {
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
        attempt: 0,
      };
    }
  }

  return {
    redirectUrl: null,
    routeLabel: 'direct-proxy-fallback',
    attempt: 0,
  };
}

export class CdnRetryState extends DurableObject {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method !== 'POST' || url.pathname !== '/claim') {
      return new Response('Not found', { status: 404 });
    }

    let mode;
    let expiresAt;
    try {
      await this.ctx.storage.transaction(async (txn) => {
        const now = Date.now();
        const currentUntil = await txn.get('originOnlyUntil');
        if (Number.isFinite(currentUntil) && currentUntil > now) {
          mode = 'origin';
          expiresAt = currentUntil;
          return;
        }

        mode = 'mirror';
        expiresAt = now + CDN_RETRY_WINDOW_SECONDS * 1000;
        await txn.put('originOnlyUntil', expiresAt);
      });

      if (mode === 'mirror') await this.ctx.storage.setAlarm(expiresAt);
      return Response.json({ mode });
    } catch (_) {
      return new Response('Retry state unavailable', { status: 503 });
    }
  }

  async alarm() {
    let nextAlarm = null;
    await this.ctx.storage.transaction(async (txn) => {
      const expiresAt = await txn.get('originOnlyUntil');
      if (!Number.isFinite(expiresAt)) {
        return;
      }
      if (expiresAt <= Date.now()) {
        await txn.delete('originOnlyUntil');
        return;
      }
      nextAlarm = expiresAt;
    });

    // The firing alarm is already cleared by the platform. Never delete an
    // alarm here: a concurrent claim may have just scheduled a newer expiry.
    if (nextAlarm !== null) await this.ctx.storage.setAlarm(nextAlarm);
  }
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
  const canonicalUrl = `${url.origin}${url.pathname}?representation=identity-v1`;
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
    if (cached && (!reqRange || cached.status === 206)) {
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
  fwdHeaders.set('accept-encoding', 'identity');
  if (reqRange) fwdHeaders.set('range', reqRange);

  const res = await fetch(cdnUrl, {
    method: 'GET',
    headers: fwdHeaders,
    cf: {
      cacheEverything: true,
      cacheTtl: 31536000,
    },
  });

  const encoding = res.headers.get('content-encoding');
  if (res.ok && encoding && encoding.toLowerCase() !== 'identity') {
    res.body?.cancel().catch(() => {});
    return jsonResponse({ error: 'Upstream patch representation is encoded' }, 502);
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
  outHeaders.set(
    'accept-ranges',
    res.headers.get('accept-ranges') || 'bytes',
  );
  outHeaders.set(
    'cache-control',
    res.ok ? 'public, max-age=31536000, immutable, no-transform' : 'no-store',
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
      ? await buildPatchCheckCacheKey(url.origin, parsed, rawBody, mirrorDisabled)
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
        const routeToken = FAST_CHINA_MIRRORS[rel]
          ? await deriveRouteToken(parsed?.client_id, rel)
          : null;
        // Always hand clients the stable gateway URL (/api/v1/patches/cdn/...).
        // A per-client, per-artifact opaque token isolates retries without exposing client_id.
        // The complete request body is hashed for check-cache isolation across client IDs.
        payload.patch.download_url =
          PUBLIC_CDN_PREFIX +
          rel +
          (routeToken
            ? `?${ROUTE_TOKEN_PARAM}=${encodeURIComponent(routeToken)}`
            : '');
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
