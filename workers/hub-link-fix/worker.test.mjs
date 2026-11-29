import assert from 'node:assert/strict';
import test from 'node:test';
import worker from './worker.js';

const APP_ID = '441919ad-1e51-4b10-bc7e-6b0437df4912';
const UPSTREAM_DL = `https://cdn.shorebird.cloud/api/v1/patches/${APP_ID}/android/aarch64/854802/dlc.vmcode`;
const PROXY_DL = `https://apps.foxlaoy.com/api/v1/patches/cdn/${APP_ID}/android/aarch64/854802/dlc.vmcode`;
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

function makeUpstreamResponse(downloadUrl = UPSTREAM_DL, number = 2) {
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

test('Fastly healthy (206 bytes 0-0/2578441) -> returns Fastly URL and caches MISS then HIT', async () => {
  const mem = createMemoryCache();
  globalThis.caches = { default: mem };
  let probeCalls = 0;
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s.startsWith('https://api.shorebird.dev/')) {
      return makeUpstreamResponse();
    }
    if (s === FASTLY_DL && isRangeProbe(init)) {
      probeCalls++;
      return makeHealthyRangeProbeResponse();
    }
    throw new Error(`Unexpected fetch: ${s}`);
  };

  const ctx1 = makeCtx();
  const res1 = await worker.fetch(
    makeCheckReq({
      app_id: APP_ID,
      channel: 'stable',
      release_version: '1.0.0+4145',
      platform: 'android',
      arch: 'aarch64',
      patch_number: 0,
    }),
    {},
    ctx1,
  );
  await ctx1.flush();
  const data1 = await res1.json();
  assert.equal(res1.status, 200);
  assert.equal(res1.headers.get('x-patch-mirror-status'), 'fastly-ok');
  assert.equal(res1.headers.get('x-patch-check-cache'), 'MISS');
  assert.equal(data1.patch.download_url, FASTLY_DL);
  assert.equal(probeCalls, 1);

  const ctx2 = makeCtx();
  const res2 = await worker.fetch(
    makeCheckReq({
      app_id: APP_ID,
      channel: 'stable',
      release_version: '1.0.0+4145',
      platform: 'android',
      arch: 'aarch64',
      patch_number: 0,
    }),
    {},
    ctx2,
  );
  await ctx2.flush();
  assert.equal(res2.headers.get('x-patch-check-cache'), 'HIT');
  assert.equal(res2.headers.get('x-patch-mirror-status'), 'fastly-ok');
  assert.equal(probeCalls, 1);
});

test('Fastly 503 -> automatically fails over to healthy jsDelivr CDN secondary mirror', async () => {
  globalThis.caches = { default: createMemoryCache() };
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s.startsWith('https://api.shorebird.dev/')) return makeUpstreamResponse();
    if (s === FASTLY_DL && isRangeProbe(init)) {
      return new Response(null, { status: 503 });
    }
    if (s === SECONDARY_DL && isRangeProbe(init)) {
      return makeHealthyRangeProbeResponse();
    }
    throw new Error(`Unexpected fetch: ${s}`);
  };

  const ctx = makeCtx();
  const res = await worker.fetch(
    makeCheckReq({
      app_id: APP_ID,
      channel: 'stable',
      release_version: '1.0.0+4145',
      platform: 'android',
      arch: 'aarch64',
      patch_number: 0,
    }),
    {},
    ctx,
  );
  await ctx.flush();
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-patch-mirror-status'), 'jsdelivr-cdn-ok');
  assert.equal(data.patch.download_url, SECONDARY_DL);
});

test('Fastly 503 + secondary timeout -> automatically falls back to direct Worker proxy & bypasses check cache', async () => {
  globalThis.caches = { default: createMemoryCache() };
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s.startsWith('https://api.shorebird.dev/')) return makeUpstreamResponse();
    if (s === FASTLY_DL && isRangeProbe(init)) {
      return new Response(null, { status: 503 });
    }
    if (s === SECONDARY_DL && isRangeProbe(init)) {
      throw new Error('AbortError: timeout');
    }
    throw new Error(`Unexpected fetch: ${s}`);
  };

  const ctx = makeCtx();
  const res = await worker.fetch(
    makeCheckReq({
      app_id: APP_ID,
      channel: 'stable',
      release_version: '1.0.0+4145',
      platform: 'android',
      arch: 'aarch64',
      patch_number: 0,
    }),
    {},
    ctx,
  );
  await ctx.flush();
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-patch-mirror-status'), 'fallback-proxy');
  assert.equal(res.headers.get('x-patch-check-cache'), 'BYPASS');
  assert.equal(data.patch.download_url, PROXY_DL);
});

test('Wrong Content-Range or HTTP 200 (no Range support) rejects mirror and falls back to proxy', async () => {
  globalThis.caches = { default: createMemoryCache() };
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s.startsWith('https://api.shorebird.dev/')) return makeUpstreamResponse();
    if (s === FASTLY_DL && isRangeProbe(init)) {
      return new Response('x', {
        status: 206,
        headers: { 'content-range': 'bytes 0-0/12345' },
      });
    }
    if (s === SECONDARY_DL && isRangeProbe(init)) {
      return new Response('full-body', { status: 200 });
    }
    throw new Error(`Unexpected fetch: ${s}`);
  };

  const ctx = makeCtx();
  const res = await worker.fetch(
    makeCheckReq({
      app_id: APP_ID,
      channel: 'stable',
      release_version: '1.0.0+4145',
      platform: 'android',
      arch: 'aarch64',
      patch_number: 0,
    }),
    {},
    ctx,
  );
  await ctx.flush();
  const data = await res.json();
  assert.equal(res.headers.get('x-patch-mirror-status'), 'fallback-proxy');
  assert.equal(data.patch.download_url, PROXY_DL);
});

test('DISABLE_FAST_MIRROR=1 kill switch immediately forces proxy without probing mirrors', async () => {
  globalThis.caches = { default: createMemoryCache() };
  globalThis.fetch = async (url) => {
    const s = String(url);
    if (s.startsWith('https://api.shorebird.dev/')) return makeUpstreamResponse();
    throw new Error(`Mirror should not be probed when disabled: ${s}`);
  };

  const ctx = makeCtx();
  const res = await worker.fetch(
    makeCheckReq({
      app_id: APP_ID,
      channel: 'stable',
      release_version: '1.0.0+4145',
      platform: 'android',
      arch: 'aarch64',
      patch_number: 0,
    }),
    { DISABLE_FAST_MIRROR: '1' },
    ctx,
  );
  await ctx.flush();
  const data = await res.json();
  assert.equal(res.headers.get('x-patch-mirror-status'), 'disabled-by-env');
  assert.equal(data.patch.download_url, PROXY_DL);
});

test('Cache key strictly separates missing, null, 0, 2, and different release_version', async () => {
  globalThis.caches = { default: createMemoryCache() };
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s.startsWith('https://api.shorebird.dev/')) return makeUpstreamResponse();
    if (isRangeProbe(init)) {
      return makeHealthyRangeProbeResponse();
    }
    throw new Error(`Unexpected fetch: ${s}`);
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
