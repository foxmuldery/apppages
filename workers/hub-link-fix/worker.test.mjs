import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { registerHooks } from 'node:module';
import test from 'node:test';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'cloudflare:workers') {
      const durableObjectShim = `export class DurableObject {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }
}`;
      return {
        url: `data:text/javascript,${encodeURIComponent(durableObjectShim)}`,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const { default: worker, CdnRetryState } = await import('./worker.js');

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

function createMemoryDurableObjectStorage() {
  const values = new Map();
  let alarmAt = null;
  let transactionTail = Promise.resolve();
  const storage = {
    async get(key) {
      return values.get(key);
    },
    async put(key, value) {
      values.set(key, value);
    },
    async delete(key) {
      return values.delete(key);
    },
    async setAlarm(when) {
      alarmAt = Number(when);
    },
    async deleteAlarm() {
      alarmAt = null;
    },
    async transaction(callback) {
      let release;
      const previous = transactionTail;
      transactionTail = new Promise((resolve) => {
        release = resolve;
      });
      await previous;
      const transaction = {
        get: async (key) => values.get(key),
        put: async (key, value) => values.set(key, value),
        delete: async (key) => values.delete(key),
      };
      try {
        return await callback(transaction);
      } finally {
        release();
      }
    },
  };
  return { storage, values, get alarmAt() { return alarmAt; } };
}

function createMemoryDurableObjectNamespace() {
  const objects = new Map();
  return {
    objects,
    idFromName(name) {
      return name;
    },
    get(id) {
      let instance = objects.get(id);
      if (!instance) {
        const state = createMemoryDurableObjectStorage();
        instance = { state, durableObject: new CdnRetryState(state, {}) };
        objects.set(id, instance);
      }
      return {
        fetch(url, init) {
          return instance.durableObject.fetch(new Request(url, init));
        },
      };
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
  const env = { CDN_RETRY_STATE: createMemoryDurableObjectNamespace() };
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
  const r0 = await worker.fetch(makeCdnReq(dlA), env, ctx0);
  await ctx0.flush();
  assert.equal(r0.status, 302);
  assert.equal(r0.headers.get('location'), FASTLY_DL);
  assert.equal(r0.headers.get('cache-control'), 'no-store');
  assert.equal(r0.headers.get('x-patch-mirror-route'), 'fastly-302');
  assert.equal(r0.headers.get('x-patch-mirror-attempt'), '0');
  const ctx1 = makeCtx();
  const r1 = await worker.fetch(makeCdnReq(dlB), env, ctx1);
  await ctx1.flush();
  assert.equal(r1.status, 302);
  assert.equal(r1.headers.get('location'), FASTLY_DL);
  assert.equal(r1.headers.get('cache-control'), 'no-store');
  assert.equal(r1.headers.get('x-patch-mirror-route'), 'fastly-302');
  assert.equal(r1.headers.get('x-patch-mirror-attempt'), '0');

  // Client A stays on origin while client B's independent token keeps its mirror route.
  const ctx2 = makeCtx();
  const r2 = await worker.fetch(makeCdnReq(dlA), env, ctx2);
  await ctx2.flush();
  assert.equal(r2.status, 200);
  assert.equal(r2.headers.get('x-patch-mirror-route'), 'direct-proxy-retry');
  assert.equal(r2.headers.get('x-patch-mirror-attempt'), '1');
  assert.equal(await r2.text(), 'PATCH_BINARY_STREAM');
  assert.equal(originBinaryDownloads, 1);

  const cacheKeys = [...globalThis.caches.default.store.keys()];
  assert(cacheKeys.every((key) => !key.includes(clientA) && !key.includes(clientB)));
  assert(cacheKeys.every((key) => !key.includes('203.0.113.10')));
});

test('Fastly probe failure goes directly to Worker proxy without probing Cloudflare jsDelivr', async () => {
  globalThis.caches = { default: createMemoryCache() };
  const env = { CDN_RETRY_STATE: createMemoryDurableObjectNamespace() };
  const downloadUrl = `${STABLE_CDN_DL}?route_token=${'a'.repeat(64)}`;
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s === FASTLY_DL && isRangeProbe(init)) return new Response(null, { status: 503 });
    if (s === UPSTREAM_DL) return makeUpstreamBinaryResponse();
    throw new Error(`Unexpected fetch: ${s}`);
  };

  const ctx = makeCtx();
  const res = await worker.fetch(makeCdnReq(downloadUrl), env, ctx);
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
  assert.equal(res.headers.get('x-patch-mirror-route'), 'range-direct-proxy-no-token');
  assert.equal(await res.text(), 'PATCH_BINARY_STREAM');
});

test('retry claim follows the client across edge caches and full/range transfers', async () => {
  const env = { CDN_RETRY_STATE: createMemoryDurableObjectNamespace() };
  let mirrorProbes = 0;
  let originCalls = 0;
  let proxiedRange;
  globalThis.fetch = async (url, init) => {
    const target = String(url);
    if (target === FASTLY_DL && isRangeProbe(init)) {
      mirrorProbes++;
      return makeHealthyRangeProbeResponse();
    }
    if (target === UPSTREAM_DL) {
      originCalls++;
      proxiedRange = new Headers(init.headers).get('range');
      if (proxiedRange) {
        return new Response('abc', {
          status: 206,
          headers: {
            'content-range': 'bytes 1024-1026/2578441',
            'content-length': '3',
          },
        });
      }
      return makeUpstreamBinaryResponse();
    }
    throw new Error(`Unexpected fetch: ${target}`);
  };

  const downloadUrl = `${STABLE_CDN_DL}?route_token=${'a'.repeat(64)}`;
  globalThis.caches = { default: createMemoryCache() };
  const firstCtx = makeCtx();
  const initial = await worker.fetch(makeCdnReq(downloadUrl), env, firstCtx);
  await firstCtx.flush();
  assert.equal(initial.status, 302);
  assert.equal(initial.headers.get('x-patch-mirror-route'), 'fastly-302');

  // A second edge has an empty Cache API but shares the Durable Object namespace.
  globalThis.caches = { default: createMemoryCache() };
  const rangeCtx = makeCtx();
  const rangeRetry = await worker.fetch(
    makeCdnReq(downloadUrl, { range: 'bytes=1024-1026' }),
    env,
    rangeCtx,
  );
  await rangeCtx.flush();
  assert.equal(rangeRetry.status, 206);
  assert.equal(rangeRetry.headers.get('x-patch-mirror-route'), 'range-direct-proxy');
  assert.equal(rangeRetry.headers.get('content-range'), 'bytes 1024-1026/2578441');
  assert.equal(proxiedRange, 'bytes=1024-1026');

  const fullCtx = makeCtx();
  const fullRetry = await worker.fetch(makeCdnReq(downloadUrl), env, fullCtx);
  await fullCtx.flush();
  assert.equal(fullRetry.status, 200);
  assert.equal(fullRetry.headers.get('x-patch-mirror-route'), 'direct-proxy-retry');
  assert.equal(mirrorProbes, 1);
  assert.equal(originCalls, 2);
});

const { onRequest: pagesPatch } = await import('../../functions/api/v1/patches/[[path]].js');
for (const [surface, serve] of [
  ['Worker', (request, env, ctx) => worker.fetch(request, env, ctx)],
  ['Pages', (request, env, ctx) => pagesPatch({
    request, env, waitUntil: ctx.waitUntil,
    params: { path: ['cdn', APP_ID, 'android', 'aarch64', '854802', 'dlc.vmcode'] },
  })],
]) {
  test(`${surface} resumes original bytes for a gzip-capable client at a new edge`, async () => {
    const bytes = Uint8Array.of(0x28, 0xb5, 0x2f, 0xfd, 10, 20, 30, 40);
    const url = `${STABLE_CDN_DL}?route_token=${'4'.repeat(64)}`;
    const env = { CDN_RETRY_STATE: createMemoryDurableObjectNamespace() };
    const output = [];
    for (const [start, end] of [[0, 3], [4, 7]]) {
      globalThis.caches = { default: createMemoryCache() };
      globalThis.fetch = async (target, init) => {
        assert.equal(String(target), UPSTREAM_DL);
        const headers = new Headers(init.headers);
        assert.equal(headers.get('accept-encoding'), 'identity');
        assert.equal(headers.get('range'), `bytes=${start}-${end}`);
        return new Response(bytes.slice(start, end + 1), {
          status: 206,
          headers: { 'content-range': `bytes ${start}-${end}/8`, 'content-length': '4' },
        });
      };
      const ctx = makeCtx();
      const response = await serve(makeCdnReq(url, {
        range: `bytes=${start}-${end}`, 'accept-encoding': 'gzip',
      }), env, ctx);
      await ctx.flush();
      assert.equal(response.status, 206);
      assert.equal(response.headers.get('content-encoding'), null);
      assert.equal(response.headers.get('content-range'), `bytes ${start}-${end}/8`);
      assert.match(response.headers.get('cache-control'), /no-transform/);
      output.push(...new Uint8Array(await response.arrayBuffer()));
    }
    assert.deepEqual(Uint8Array.from(output), bytes);
  });

  test(`${surface} rejects an encoded upstream range without caching its bytes`, async () => {
    const cache = createMemoryCache();
    globalThis.caches = { default: cache };
    globalThis.fetch = async () => new Response('encoded', {
      status: 206, headers: { 'content-encoding': 'gzip', 'content-range': 'bytes 4-10/30' },
    });
    const ctx = makeCtx();
    const response = await serve(makeCdnReq(STABLE_CDN_DL, { range: 'bytes=4-10' }), {}, ctx);
    await ctx.flush();
    assert.equal(response.status, 502);
    assert.equal(cache.store.size, 0);
  });
}

test('retry state is isolated by artifact even when a token is reused', async () => {
  globalThis.caches = { default: createMemoryCache() };
  const env = { CDN_RETRY_STATE: createMemoryDurableObjectNamespace() };
  const token = '7'.repeat(64);
  const patch2Url = `${STABLE_CDN_DL}?route_token=${token}`;
  const patch5Url = `${STABLE_CDN_DL.replace('854802', '855171')}?route_token=${token}`;
  const patch5Fastly = 'https://fastly.jsdelivr.net/gh/foxmuldery/starcardhomepage@shorebird-855171/dlc.vmcode';
  globalThis.fetch = async (url, init) => {
    const target = String(url);
    if (isRangeProbe(init) && target === FASTLY_DL) return makeHealthyRangeProbeResponse();
    if (isRangeProbe(init) && target === patch5Fastly) {
      return new Response('x', {
        status: 206,
        headers: {
          'content-range': 'bytes 0-0/2674982',
          'content-length': '1',
        },
      });
    }
    throw new Error(`Unexpected fetch: ${target}`);
  };

  for (const [downloadUrl, expectedFastly] of [
    [patch2Url, FASTLY_DL],
    [patch5Url, patch5Fastly],
  ]) {
    const ctx = makeCtx();
    const response = await worker.fetch(makeCdnReq(downloadUrl), env, ctx);
    await ctx.flush();
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), expectedFastly);
  }
  assert.equal(env.CDN_RETRY_STATE.objects.size, 2);
});

test('missing or slow retry-state binding fails closed to origin', async () => {
  globalThis.caches = { default: createMemoryCache() };
  let mirrorProbes = 0;
  globalThis.fetch = async (url, init) => {
    if (String(url) === FASTLY_DL && isRangeProbe(init)) {
      mirrorProbes++;
      return makeHealthyRangeProbeResponse();
    }
    if (String(url) === UPSTREAM_DL) return makeUpstreamBinaryResponse();
    throw new Error(`Unexpected fetch: ${url}`);
  };

  const tokenlessCtx = makeCtx();
  const tokenless = await worker.fetch(makeCdnReq(), {}, tokenlessCtx);
  await tokenlessCtx.flush();
  assert.equal(tokenless.status, 200);
  assert.equal(tokenless.headers.get('x-patch-mirror-route'), 'direct-proxy-no-token');

  const downloadUrl = `${STABLE_CDN_DL}?route_token=${'d'.repeat(64)}`;
  const missingBindingCtx = makeCtx();
  const missingBinding = await worker.fetch(makeCdnReq(downloadUrl), {}, missingBindingCtx);
  await missingBindingCtx.flush();
  assert.equal(missingBinding.status, 200);
  assert.equal(missingBinding.headers.get('x-patch-mirror-route'), 'direct-proxy-state-unavailable');

  const slowNamespace = {
    idFromName: (name) => name,
    get: () => ({
      fetch: (_url, init) => new Promise((_, reject) => {
        init.signal.addEventListener('abort', () => reject(new Error('aborted')));
      }),
    }),
  };
  const slowCtx = makeCtx();
  const slowBinding = await worker.fetch(
    makeCdnReq(downloadUrl),
    { CDN_RETRY_STATE: slowNamespace },
    slowCtx,
  );
  await slowCtx.flush();
  assert.equal(slowBinding.status, 200);
  assert.equal(slowBinding.headers.get('x-patch-mirror-route'), 'direct-proxy-state-unavailable');
  assert.equal(mirrorProbes, 0);
});

test('Durable Object claim is atomic for concurrent requests sharing a token', async () => {
  const namespace = createMemoryDurableObjectNamespace();
  const stub = namespace.get(namespace.idFromName('shared-token-and-artifact'));
  const [first, second] = await Promise.all([
    stub.fetch('https://cdn-retry-state/claim', { method: 'POST' }),
    stub.fetch('https://cdn-retry-state/claim', { method: 'POST' }),
  ]);
  const modes = [await first.json(), await second.json()].map((result) => result.mode).sort();
  assert.deepEqual(modes, ['mirror', 'origin']);
});

test('Durable Object alarm removes expired retry state', async (t) => {
  const startedAt = 1_800_000_000_000;
  const mockClock = t.mock.method(Date, 'now', () => startedAt);
  const state = createMemoryDurableObjectStorage();
  const retryState = new CdnRetryState(state, {});
  const claim = () => retryState.fetch(new Request('https://cdn-retry-state/claim', {
    method: 'POST',
  }));

  assert.deepEqual(await (await claim()).json(), { mode: 'mirror' });
  const expiration = startedAt + 20 * 60 * 1000;
  assert.equal(state.alarmAt, expiration);

  mockClock.mock.mockImplementation(() => expiration);
  await retryState.alarm();
  assert.equal(state.values.size, 0);
  assert.deepEqual(await (await claim()).json(), { mode: 'mirror' });
});

test('same client can reach the fallback after a download timeout and delayed recheck', async () => {
  const realDateNow = Date.now;
  let now = 1_800_000_000_000;
  Date.now = () => now;
  try {
    globalThis.caches = { default: createMemoryCache(() => now) };
    const env = { CDN_RETRY_STATE: createMemoryDurableObjectNamespace() };
    globalThis.fetch = async (url, init) => {
      const target = String(url);
      if (target === FASTLY_DL && isRangeProbe(init)) return makeHealthyRangeProbeResponse();
      if (target === UPSTREAM_DL) return makeUpstreamBinaryResponse();
      throw new Error(`Unexpected fetch: ${target}`);
    };

    const downloadUrl = `${STABLE_CDN_DL}?route_token=${'a'.repeat(64)}`;
    async function download() {
      const ctx = makeCtx();
      const response = await worker.fetch(makeCdnReq(downloadUrl), env, ctx);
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

    now += 2 * 60 * 1000;
    const afterWindow = await download();
    assert.equal(afterWindow.status, 302);
    assert.equal(afterWindow.headers.get('x-patch-mirror-route'), 'fastly-302');
  } finally {
    Date.now = realDateNow;
  }
});

test('Wrong Content-Range rejects Fastly and falls back to proxy', async () => {
  globalThis.caches = { default: createMemoryCache() };
  const env = { CDN_RETRY_STATE: createMemoryDurableObjectNamespace() };
  const downloadUrl = `${STABLE_CDN_DL}?route_token=${'e'.repeat(64)}`;
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s === FASTLY_DL && isRangeProbe(init)) {
      return new Response('x', { status: 206, headers: { 'content-range': 'bytes 0-0/12345' } });
    }
    if (s === UPSTREAM_DL) return makeUpstreamBinaryResponse();
    throw new Error(`Unexpected fetch: ${s}`);
  };

  const ctx = makeCtx();
  const res = await worker.fetch(makeCdnReq(downloadUrl), env, ctx);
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

test('healthy Fastly remains the initial route for a tokened client', async () => {
  globalThis.caches = { default: createMemoryCache() };
  const env = { CDN_RETRY_STATE: createMemoryDurableObjectNamespace() };
  const downloadUrl = `${STABLE_CDN_DL}?route_token=${'f'.repeat(64)}`;
  globalThis.fetch = async (url, init) => {
    if (String(url) === FASTLY_DL && isRangeProbe(init)) {
      return makeHealthyRangeProbeResponse();
    }
    throw new Error(`Unexpected fetch: ${url}`);
  };

  const ctx = makeCtx();
  const res = await worker.fetch(makeCdnReq(downloadUrl), env, ctx);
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
  { number: 1, id: '870650', bytes: 1360226 },
  { number: 2, id: '871739', bytes: 1930832 },
  { number: 3, id: '871958', bytes: 1923490 },
  { number: 4, id: '872019', bytes: 1913548 },
  { number: 5, id: '872124', bytes: 1924340 },
]) {
  test(`Patch #${patch.number} uses its verified Fastly mirror mapping`, async () => {
    const gatewayUrl = `https://apps.foxlaoy.com/api/v1/patches/cdn/${APP_ID}/android/aarch64/${patch.id}/dlc.vmcode?route_token=${String(patch.number).repeat(64)}`;
    const fastlyUrl = `https://fastly.jsdelivr.net/gh/foxmuldery/starcardhomepage@shorebird-${patch.id}/dlc.vmcode`;
    globalThis.caches = { default: createMemoryCache() };
    const env = { CDN_RETRY_STATE: createMemoryDurableObjectNamespace() };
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
    const res = await worker.fetch(makeCdnReq(gatewayUrl), env, ctx);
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
