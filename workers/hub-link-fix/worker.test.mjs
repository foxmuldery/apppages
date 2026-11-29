import assert from 'node:assert/strict';
import test from 'node:test';
import worker from './worker.js';

const APP_ID = '441919ad-1e51-4b10-bc7e-6b0437df4912';
const UPSTREAM_DL = `https://cdn.shorebird.cloud/api/v1/patches/${APP_ID}/android/aarch64/854802/dlc.vmcode`;
const STABLE_CDN_DL = `https://apps.foxlaoy.com/api/v1/patches/cdn/${APP_ID}/android/aarch64/854802/dlc.vmcode`;
const FASTLY_DL =
  'https://fastly.jsdelivr.net/gh/foxmuldery/starcardhomepage@shorebird-854802/dlc.vmcode';
const SECONDARY_DL =
  'https://cdn.jsdelivr.net/gh/foxmuldery/starcardhomepage@shorebird-854802/dlc.vmcode';

function createMemoryCache() {
  const store = new Map();
  return {
    store,
    async match(req) {
      const key = typeof req === 'string' ? req : req.url;
      const entry = store.get(key);
      return entry ? entry.clone() : undefined;
    },
    async put(req, res) {
      const key = typeof req === 'string' ? req : req.url;
      store.set(key, res.clone());
    },
  };
}

function makeCheckReq(body) {
  return new Request('https://apps.foxlaoy.com/api/v1/patches/check', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function makeCdnReq(url = STABLE_CDN_DL, headers = { 'cf-connecting-ip': '203.0.113.10' }) {
  return new Request(url, { method: 'GET', headers });
}

function makeCtx() {
  const pending = [];
  return {
    waitUntil(p) {
      pending.push(p);
    },
    async flush() {
      await Promise.all(pending);
    },
  };
}

function makeUpstreamCheckResponse(downloadUrl = UPSTREAM_DL, number = 2) {
  return new Response(
    JSON.stringify({
      patch_available: true,
      patch: {
        number,
        download_url: downloadUrl,
        hash: '6e5c18a827842f091f80ca95253d34f1b74c62862e55f4b511f8a538a6ac4463',
      },
      rolled_back_patch_numbers: [],
    }),
    {
      status: 200,
      headers: { 'content-type': 'application/json' },
    },
  );
}

function makeUpstreamBinaryResponse() {
  return new Response('PATCH_BINARY_STREAM', {
    status: 200,
    headers: {
      'content-type': 'application/octet-stream',
      'content-length': '19',
      'accept-ranges': 'bytes',
    },
  });
}

function isRangeProbe(init) {
  return init?.method === 'GET' && init?.headers?.range === 'bytes=0-0';
}

function makeHealthyRangeProbeResponse() {
  return new Response('x', {
    status: 206,
    headers: {
      'content-range': 'bytes 0-0/2578441',
      'content-length': '1',
    },
  });
}

test('/check always returns stable gateway URL (never pins mirror in check cache)', async () => {
  globalThis.caches = { default: createMemoryCache() };
  globalThis.fetch = async (url) => {
    if (String(url).startsWith('https://api.shorebird.dev/')) {
      return makeUpstreamCheckResponse();
    }
    throw new Error(`Unexpected fetch during /check: ${url}`);
  };

  const body = {
    app_id: APP_ID,
    channel: 'stable',
    release_version: '1.0.0+4145',
    platform: 'android',
    arch: 'aarch64',
    patch_number: 0,
  };
  const ctx1 = makeCtx();
  const res1 = await worker.fetch(makeCheckReq(body), {}, ctx1);
  await ctx1.flush();
  const data1 = await res1.json();
  assert.equal(res1.status, 200);
  assert.equal(res1.headers.get('x-patch-check-cache'), 'MISS');
  assert.equal(res1.headers.get('x-patch-mirror-status'), 'stable-cdn-gateway');
  assert.equal(data1.patch.download_url, STABLE_CDN_DL);

  const ctx2 = makeCtx();
  const res2 = await worker.fetch(makeCheckReq(body), {}, ctx2);
  await ctx2.flush();
  const data2 = await res2.json();
  assert.equal(res2.headers.get('x-patch-check-cache'), 'HIT');
  assert.equal(data2.patch.download_url, STABLE_CDN_DL);
});

test('GPT R2 exact failure chain: 1-byte probe 206 -> Fastly real download 503 -> retry rotates to jsDelivr CDN -> 503 -> retry streams direct Worker proxy', async () => {
  globalThis.caches = { default: createMemoryCache() };
  let originBinaryDownloads = 0;
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s.startsWith('https://api.shorebird.dev/')) {
      return makeUpstreamCheckResponse();
    }
    // Both 1-byte Range probes succeed (simulating probe=206 while real download fails 503!)
    if ((s === FASTLY_DL || s === SECONDARY_DL) && isRangeProbe(init)) {
      return makeHealthyRangeProbeResponse();
    }
    if (s === UPSTREAM_DL) {
      originBinaryDownloads++;
      return makeUpstreamBinaryResponse();
    }
    throw new Error(`Unexpected fetch: ${s}`);
  };

  const checkPayload = {
    app_id: APP_ID,
    channel: 'stable',
    release_version: '1.0.0+4145',
    platform: 'android',
    arch: 'aarch64',
    patch_number: 0,
  };

  // Initial /check (MISS)
  const ctxCheck1 = makeCtx();
  const check1 = await worker.fetch(makeCheckReq(checkPayload), {}, ctxCheck1);
  await ctxCheck1.flush();
  const dlUrl = (await check1.json()).patch.download_url;
  assert.equal(dlUrl, STABLE_CDN_DL);

  // Attempt 0: GET stable URL -> 302 to Fastly (Cache-Control: no-store)
  const ctx0 = makeCtx();
  const r0 = await worker.fetch(makeCdnReq(dlUrl), {}, ctx0);
  await ctx0.flush();
  assert.equal(r0.status, 302);
  assert.equal(r0.headers.get('location'), FASTLY_DL);
  assert.equal(r0.headers.get('cache-control'), 'no-store');
  assert.equal(r0.headers.get('x-patch-mirror-route'), 'fastly-302');
  assert.equal(r0.headers.get('x-patch-mirror-attempt'), '0');

  // Suppose client follows 302 to Fastly and gets 503 during actual download, then re-checks!
  // Re-check hits /check cache (HIT) -> still returns stable gateway URL.
  const ctxCheck2 = makeCtx();
  const check2 = await worker.fetch(makeCheckReq(checkPayload), {}, ctxCheck2);
  await ctxCheck2.flush();
  assert.equal(check2.headers.get('x-patch-check-cache'), 'HIT');
  const dlUrl2 = (await check2.json()).patch.download_url;
  assert.equal(dlUrl2, STABLE_CDN_DL);

  // Attempt 1 (same client retries, even with Range resume header): automatically skips Fastly -> 302 to jsDelivr CDN!
  const ctx1 = makeCtx();
  const r1 = await worker.fetch(
    makeCdnReq(dlUrl2, { 'cf-connecting-ip': '203.0.113.10', range: 'bytes=1024-' }),
    {},
    ctx1,
  );
  await ctx1.flush();
  assert.equal(r1.status, 302);
  assert.equal(r1.headers.get('location'), SECONDARY_DL);
  assert.equal(r1.headers.get('cache-control'), 'no-store');
  assert.equal(r1.headers.get('x-patch-mirror-route'), 'jsdelivr-cdn-302');
  assert.equal(r1.headers.get('x-patch-mirror-attempt'), '1');

  // Suppose jsDelivr CDN ALSO returns 503 during actual download -> Attempt 2 streams directly from Worker proxy!
  const ctx2 = makeCtx();
  const r2 = await worker.fetch(makeCdnReq(dlUrl2), {}, ctx2);
  await ctx2.flush();
  assert.equal(r2.status, 200);
  assert.equal(r2.headers.get('x-patch-mirror-route'), 'direct-proxy-fallback');
  assert.equal(r2.headers.get('x-patch-mirror-attempt'), '2');
  assert.equal(await r2.text(), 'PATCH_BINARY_STREAM');
  assert.equal(originBinaryDownloads, 1);
});

test('Attempt 0 Fastly probe 503 -> immediately redirects to healthy jsDelivr CDN secondary mirror', async () => {
  globalThis.caches = { default: createMemoryCache() };
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s === FASTLY_DL && isRangeProbe(init)) return new Response(null, { status: 503 });
    if (s === SECONDARY_DL && isRangeProbe(init)) return makeHealthyRangeProbeResponse();
    throw new Error(`Unexpected fetch: ${s}`);
  };

  const ctx = makeCtx();
  const res = await worker.fetch(makeCdnReq(), {}, ctx);
  await ctx.flush();
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), SECONDARY_DL);
  assert.equal(res.headers.get('x-patch-mirror-route'), 'jsdelivr-cdn-302');
});

test('Attempt 0 both probes fail (503 + timeout) -> immediately streams direct Worker proxy', async () => {
  globalThis.caches = { default: createMemoryCache() };
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s === FASTLY_DL && isRangeProbe(init)) return new Response(null, { status: 503 });
    if (s === SECONDARY_DL && isRangeProbe(init)) throw new Error('AbortError: timeout');
    if (s === UPSTREAM_DL) return makeUpstreamBinaryResponse();
    throw new Error(`Unexpected fetch: ${s}`);
  };

  const ctx = makeCtx();
  const res = await worker.fetch(makeCdnReq(), {}, ctx);
  await ctx.flush();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-patch-mirror-route'), 'direct-proxy-fallback');
  assert.equal(await res.text(), 'PATCH_BINARY_STREAM');
});

test('Wrong Content-Range or HTTP 200 (no Range) rejects mirror and falls back to proxy', async () => {
  globalThis.caches = { default: createMemoryCache() };
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s === FASTLY_DL && isRangeProbe(init)) {
      return new Response('x', { status: 206, headers: { 'content-range': 'bytes 0-0/12345' } });
    }
    if (s === SECONDARY_DL && isRangeProbe(init)) {
      return new Response('full-body', { status: 200 });
    }
    if (s === UPSTREAM_DL) return makeUpstreamBinaryResponse();
    throw new Error(`Unexpected fetch: ${s}`);
  };

  const ctx = makeCtx();
  const res = await worker.fetch(makeCdnReq(), {}, ctx);
  await ctx.flush();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-patch-mirror-route'), 'direct-proxy-fallback');
});

test('DISABLE_FAST_MIRROR=1 takes effect immediately (0s) without probing mirrors', async () => {
  globalThis.caches = { default: createMemoryCache() };
  globalThis.fetch = async (url) => {
    if (String(url) === UPSTREAM_DL) return makeUpstreamBinaryResponse();
    throw new Error(`Mirror should not be probed when disabled: ${url}`);
  };

  const ctx = makeCtx();
  const res = await worker.fetch(makeCdnReq(), { DISABLE_FAST_MIRROR: '1' }, ctx);
  await ctx.flush();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-patch-mirror-route'), 'disabled-by-env');
  assert.equal(await res.text(), 'PATCH_BINARY_STREAM');
});

test('Cache key strictly separates missing, null, 0, 2, and different release_version', async () => {
  globalThis.caches = { default: createMemoryCache() };
  globalThis.fetch = async (url) => {
    if (String(url).startsWith('https://api.shorebird.dev/')) {
      return makeUpstreamCheckResponse();
    }
    throw new Error(`Unexpected fetch: ${url}`);
  };

  const payloads = [
    { app_id: APP_ID, channel: 'stable', release_version: '1.0.0+4145', platform: 'android', arch: 'aarch64' },
    { app_id: APP_ID, channel: 'stable', release_version: '1.0.0+4145', platform: 'android', arch: 'aarch64', patch_number: null },
    { app_id: APP_ID, channel: 'stable', release_version: '1.0.0+4145', platform: 'android', arch: 'aarch64', patch_number: 0 },
    { app_id: APP_ID, channel: 'stable', release_version: '1.0.0+4145', platform: 'android', arch: 'aarch64', patch_number: 2 },
    { app_id: APP_ID, channel: 'stable', release_version: '1.0.0+4146', platform: 'android', arch: 'aarch64', patch_number: 2 },
  ];

  for (const p of payloads) {
    const ctx = makeCtx();
    const res = await worker.fetch(makeCheckReq(p), {}, ctx);
    await ctx.flush();
    assert.equal(res.headers.get('x-patch-check-cache'), 'MISS');
  }

  const ctxHit = makeCtx();
  const resHit = await worker.fetch(makeCheckReq(payloads[0]), {}, ctxHit);
  await ctxHit.flush();
  assert.equal(resHit.headers.get('x-patch-check-cache'), 'HIT');
});
