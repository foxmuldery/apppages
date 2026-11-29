import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import worker from './worker.js';

const APP_ID = '441919ad-1e51-4b10-bc7e-6b0437df4912';
const UPSTREAM_DL = `https://cdn.shorebird.cloud/api/v1/patches/${APP_ID}/android/aarch64/854802/dlc.vmcode`;
const STABLE_CDN_DL = `https://apps.foxlaoy.com/api/v1/patches/cdn/${APP_ID}/android/aarch64/854802/dlc.vmcode`;
const FASTLY_DL =
  'https://fastly.jsdelivr.net/gh/foxmuldery/starcardhomepage@shorebird-854802/dlc.vmcode';

function createMemoryCache(now = Date.now) {
  const store = new Map();
  return {
    store,
    async match(req) {
      const key = typeof req === 'string' ? req : req.url;
      const cached = store.get(key);
      if (cached && cached.expiresAt > now()) return cached.response.clone();
      store.delete(key);
    },
    async put(req, res) {
      const key = typeof req === 'string' ? req : req.url;
      const maxAge = res.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1];
      const expiresAt = maxAge === undefined ? Infinity : now() + Number(maxAge) * 1000;
      store.set(key, { response: res.clone(), expiresAt });
    },
    async delete(req) {
      const key = typeof req === 'string' ? req : req.url;
      return store.delete(key);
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

test('/check returns a stable gateway URL with a per-client opaque token', async () => {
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
    current_patch_number: 0,
    client_id: 'client-device-a',
  };
  const ctx1 = makeCtx();
  const res1 = await worker.fetch(makeCheckReq(body), {}, ctx1);
  await ctx1.flush();
  const data1 = await res1.json();
  const downloadUrl1 = data1.patch.download_url;
  assert.equal(res1.status, 200);
  assert.equal(res1.headers.get('x-patch-check-cache'), 'MISS');
  assert.equal(res1.headers.get('x-patch-mirror-status'), 'stable-cdn-gateway');
  const stableUrl1 = new URL(downloadUrl1);
  assert.equal(
    `${stableUrl1.origin}${stableUrl1.pathname}`,
    STABLE_CDN_DL,
  );
  const token1 = stableUrl1.searchParams.get('route_token');
  assert.match(token1, /^[a-f0-9]{64}$/);
  assert.equal(downloadUrl1.includes(body.client_id), false);

  const ctx2 = makeCtx();
  const res2 = await worker.fetch(makeCheckReq(body), {}, ctx2);
  await ctx2.flush();
  const data2 = await res2.json();
  assert.equal(res2.headers.get('x-patch-check-cache'), 'HIT');
  assert.equal(data2.patch.download_url, downloadUrl1);
});

test('retry state is scoped by client_id and artifact, not shared NAT IP', async () => {
  globalThis.caches = { default: createMemoryCache() };
  let originBinaryDownloads = 0;
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s.startsWith('https://api.shorebird.dev/')) {
      return makeUpstreamCheckResponse();
    }
    if (s === FASTLY_DL && isRangeProbe(init)) {
      return makeHealthyRangeProbeResponse();
    }
    if (s === UPSTREAM_DL) {
      originBinaryDownloads++;
      return makeUpstreamBinaryResponse();
    }
    throw new Error(`Unexpected fetch: ${s}${new URL(s).search}`);
  };

  const baseCheckPayload = {
    app_id: APP_ID,
    channel: 'stable',
    release_version: '1.0.0+4145',
    platform: 'android',
    arch: 'aarch64',
    current_patch_number: 0,
  };

  async function downloadUrlFor(clientId) {
    const ctx = makeCtx();
    const res = await worker.fetch(
      makeCheckReq({ ...baseCheckPayload, client_id: clientId }),
      {},
      ctx,
    );
    await ctx.flush();
    const data = await res.json();
    assert.equal(res.status, 200);
    return data.patch.download_url;
  }

  const clientA = 'client-device-a';
  const clientB = 'client-device-b';
  const dlA = await downloadUrlFor(clientA);
  const dlB = await downloadUrlFor(clientB);
  const tokenA = new URL(dlA).searchParams.get('route_token');
  const tokenB = new URL(dlB).searchParams.get('route_token');
  assert.match(tokenA, /^[a-f0-9]{64}$/);
  assert.match(tokenB, /^[a-f0-9]{64}$/);
  assert.equal(
    tokenA,
    createHash('sha256')
      .update(`${clientA}\nandroid/aarch64/854802/dlc.vmcode`)
      .digest('hex'),
  );
  assert.notEqual(tokenA, tokenB);

  // Same public IP, independent clients both receive their initial Fastly route.
  const ctx0 = makeCtx();
  const r0 = await worker.fetch(makeCdnReq(dlA), {}, ctx0);
  await ctx0.flush();
  assert.equal(r0.status, 302);
  assert.equal(r0.headers.get('location'), FASTLY_DL);
  assert.equal(r0.headers.get('cache-control'), 'no-store');
  assert.equal(r0.headers.get('x-patch-mirror-route'), 'fastly-302');
  assert.equal(r0.headers.get('x-patch-mirror-attempt'), '0');
  const ctx1 = makeCtx();
  const r1 = await worker.fetch(makeCdnReq(dlB), {}, ctx1);
  await ctx1.flush();
  assert.equal(r1.status, 302);
  assert.equal(r1.headers.get('location'), FASTLY_DL);
  assert.equal(r1.headers.get('cache-control'), 'no-store');
  assert.equal(r1.headers.get('x-patch-mirror-route'), 'fastly-302');
  assert.equal(r1.headers.get('x-patch-mirror-attempt'), '0');

  // A full retry from client A is isolated and goes to proxy.
  const ctx2 = makeCtx();
  const r2 = await worker.fetch(makeCdnReq(dlA), {}, ctx2);
  await ctx2.flush();
  assert.equal(r2.status, 200);
  assert.equal(r2.headers.get('x-patch-mirror-route'), 'direct-proxy-retry');
  assert.equal(r2.headers.get('x-patch-mirror-attempt'), '1');
  assert.equal(await r2.text(), 'PATCH_BINARY_STREAM');
  assert.equal(originBinaryDownloads, 1);

  const cacheKeys = [...globalThis.caches.default.store.keys()];
  assert(cacheKeys.some((key) => key.includes('__edge_cdn_retry_v3')));
  assert(cacheKeys.every((key) => !key.includes(clientA) && !key.includes(clientB)));
  assert(cacheKeys.every((key) => !key.includes('203.0.113.10')));
});

test('Fastly probe failure goes directly to Worker proxy without probing Cloudflare jsDelivr', async () => {
  globalThis.caches = { default: createMemoryCache() };
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s === FASTLY_DL && isRangeProbe(init)) return new Response(null, { status: 503 });
    if (s === UPSTREAM_DL) return makeUpstreamBinaryResponse();
    throw new Error(`Unexpected fetch: ${s}`);
  };

  const ctx = makeCtx();
  const res = await worker.fetch(makeCdnReq(), {}, ctx);
  await ctx.flush();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-patch-mirror-route'), 'direct-proxy-fallback');
});

test('Range request without a client token goes directly to Worker proxy', async () => {
  globalThis.caches = { default: createMemoryCache() };
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s === UPSTREAM_DL) return makeUpstreamBinaryResponse();
    throw new Error(`Unexpected fetch: ${s}`);
  };

  const ctx = makeCtx();
  const res = await worker.fetch(
    makeCdnReq(STABLE_CDN_DL, { range: 'bytes=1024-' }),
    {},
    ctx,
  );
  await ctx.flush();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-patch-mirror-route'), 'range-direct-proxy');
  assert.equal(await res.text(), 'PATCH_BINARY_STREAM');
});

test('Tokened single-range resume tries Fastly independently, then origin, then Fastly', async () => {
  globalThis.caches = { default: createMemoryCache() };
  let proxiedRange;
  globalThis.fetch = async (url, init) => {
    const target = String(url);
    if (target === FASTLY_DL && isRangeProbe(init)) {
      return makeHealthyRangeProbeResponse();
    }
    if (target === UPSTREAM_DL) {
      proxiedRange = new Headers(init.headers).get('range');
      return new Response('abc', {
        status: 206,
        headers: {
          'content-range': 'bytes 1024-1026/2578441',
          'content-length': '3',
        },
      });
    }
    throw new Error(`Unexpected fetch: ${target}`);
  };

  const downloadUrl = `${STABLE_CDN_DL}?route_token=${'a'.repeat(64)}`;
  async function request(headers) {
    const ctx = makeCtx();
    const response = await worker.fetch(makeCdnReq(downloadUrl, headers), {}, ctx);
    await ctx.flush();
    return response;
  }

  const initial = await request({});
  assert.equal(initial.headers.get('x-patch-mirror-route'), 'fastly-302');

  const rangeHeaders = { range: 'bytes=1024-1026' };
  const resume = await request(rangeHeaders);
  assert.equal(resume.status, 302);
  assert.equal(resume.headers.get('location'), FASTLY_DL);
  assert.equal(resume.headers.get('x-patch-mirror-route'), 'fastly-range-302');

  const retry = await request(rangeHeaders);
  assert.equal(retry.status, 206);
  assert.equal(retry.headers.get('x-patch-mirror-route'), 'direct-proxy-retry');
  assert.equal(retry.headers.get('content-range'), 'bytes 1024-1026/2578441');
  assert.equal(proxiedRange, 'bytes=1024-1026');
  assert.equal(await retry.text(), 'abc');

  const later = await request(rangeHeaders);
  assert.equal(later.headers.get('x-patch-mirror-route'), 'fastly-range-302');
});

test('same client can reach the fallback after a download timeout and delayed recheck', async () => {
  let now = 0;
  globalThis.caches = { default: createMemoryCache(() => now) };
  globalThis.fetch = async (url, init) => {
    const target = String(url);
    if (target === FASTLY_DL && isRangeProbe(init)) return makeHealthyRangeProbeResponse();
    if (target === UPSTREAM_DL) return makeUpstreamBinaryResponse();
    throw new Error(`Unexpected fetch: ${target}`);
  };

  const downloadUrl = `${STABLE_CDN_DL}?route_token=${'a'.repeat(64)}`;
  async function download() {
    const ctx = makeCtx();
    const response = await worker.fetch(makeCdnReq(downloadUrl), {}, ctx);
    await ctx.flush();
    return response;
  }

  const first = await download();
  assert.equal(first.status, 302);
  assert.equal(first.headers.get('location'), FASTLY_DL);

  now += (18 * 60 + 30) * 1000;
  const retry = await download();
  assert.equal(retry.status, 200);
  assert.equal(retry.headers.get('x-patch-mirror-route'), 'direct-proxy-retry');
  assert.equal(await retry.text(), 'PATCH_BINARY_STREAM');
});

test('Wrong Content-Range rejects Fastly and falls back to proxy', async () => {
  globalThis.caches = { default: createMemoryCache() };
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s === FASTLY_DL && isRangeProbe(init)) {
      return new Response('x', { status: 206, headers: { 'content-range': 'bytes 0-0/12345' } });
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

test('healthy Fastly remains the initial route without a client token', async () => {
  globalThis.caches = { default: createMemoryCache() };
  globalThis.fetch = async (url, init) => {
    if (String(url) === FASTLY_DL && isRangeProbe(init)) {
      return makeHealthyRangeProbeResponse();
    }
    throw new Error(`Unexpected fetch: ${url}`);
  };

  const ctx = makeCtx();
  const res = await worker.fetch(makeCdnReq(), {}, ctx);
  await ctx.flush();
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), FASTLY_DL);
  assert.equal(res.headers.get('x-patch-mirror-route'), 'fastly-302');
  assert.equal(res.headers.get('x-patch-mirror-attempt'), '0');
});

for (const patch of [
  { number: 3, id: '854961', bytes: 2662730 },
  { number: 4, id: '855039', bytes: 2660092 },
  { number: 5, id: '855171', bytes: 2674982 },
]) {
  test(`Patch #${patch.number} uses its verified Fastly mirror mapping`, async () => {
    const gatewayUrl = `https://apps.foxlaoy.com/api/v1/patches/cdn/${APP_ID}/android/aarch64/${patch.id}/dlc.vmcode`;
    const fastlyUrl = `https://fastly.jsdelivr.net/gh/foxmuldery/starcardhomepage@shorebird-${patch.id}/dlc.vmcode`;
    globalThis.caches = { default: createMemoryCache() };
    globalThis.fetch = async (url, init) => {
      assert.equal(String(url), fastlyUrl);
      assert.equal(init?.headers?.range, 'bytes=0-0');
      return new Response('x', {
        status: 206,
        headers: {
          'content-range': `bytes 0-0/${patch.bytes}`,
          'content-length': '1',
        },
      });
    };

    const ctx = makeCtx();
    const res = await worker.fetch(makeCdnReq(gatewayUrl), {}, ctx);
    await ctx.flush();
    assert.equal(res.status, 302);
    assert.equal(res.headers.get('location'), fastlyUrl);
    assert.equal(res.headers.get('x-patch-mirror-route'), 'fastly-302');
  });
}

test('check cache uses current_patch_number and isolates client and unknown fields', async () => {
  globalThis.caches = { default: createMemoryCache() };
  globalThis.fetch = async (url) => {
    if (String(url).startsWith('https://api.shorebird.dev/')) {
      return makeUpstreamCheckResponse();
    }
    throw new Error(`Unexpected fetch: ${url}`);
  };

  const payloads = [
    { app_id: APP_ID, channel: 'stable', release_version: '1.0.0+4145', platform: 'android', arch: 'aarch64' },
    { app_id: APP_ID, channel: 'stable', release_version: '1.0.0+4145', platform: 'android', arch: 'aarch64', current_patch_number: null },
    { app_id: APP_ID, channel: 'stable', release_version: '1.0.0+4145', platform: 'android', arch: 'aarch64', current_patch_number: 0 },
    { app_id: APP_ID, channel: 'stable', release_version: '1.0.0+4145', platform: 'android', arch: 'aarch64', current_patch_number: 2 },
    { app_id: APP_ID, channel: 'stable', release_version: '1.0.0+4146', platform: 'android', arch: 'aarch64', current_patch_number: 2 },
    { app_id: APP_ID, channel: 'stable', release_version: '1.0.0+4145', platform: 'android', arch: 'aarch64', current_patch_number: 0, client_id: 'client-a' },
    { app_id: APP_ID, channel: 'stable', release_version: '1.0.0+4145', platform: 'android', arch: 'aarch64', current_patch_number: 0, client_id: 'client-b' },
    { app_id: APP_ID, channel: 'stable', release_version: '1.0.0+4145', platform: 'android', arch: 'aarch64', current_patch_number: 0, client_id: 'client-a', updater_version: 'another-version' },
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
