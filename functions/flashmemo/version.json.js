/**
 * Dynamic Public Beta OTA Feed Proxy for /flashmemo/version.json
 *
 * Reads the verified public-only Android beta manifest from
 * https://fm-release.foxlaoy.com/v1/android/version.json (which strictly filters
 * out draft and prerelease GitHub Releases), with automatic fail-safe fallback
 * to the static flashmemo/version.json asset if upstream is unreachable.
 *
 * Note: /flashmemo/version-internal.json is NOT handled here and stays strictly
 * isolated for owner internal testing.
 */
export async function onRequestGet(context) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const resp = await fetch('https://fm-release.foxlaoy.com/v1/android/version.json', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (resp.ok) {
      const data = await resp.json();
      if (
        data &&
        data.channel === 'beta' &&
        typeof data.buildNumber === 'number' &&
        data.buildNumber > 0 &&
        typeof data.apkUrl === 'string' &&
        data.apkUrl.startsWith('https://github.com/foxmuldery/starcardhomepage/releases/download/') &&
        typeof data.sha256 === 'string' &&
        /^[0-9a-f]{64}$/i.test(data.sha256)
      ) {
        return new Response(JSON.stringify(data, null, 2), {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Access-Control-Allow-Origin': '*',
            'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
            'X-Release-Source': 'fm-release-live',
            'X-Robots-Tag': 'noindex, nofollow',
          },
        });
      }
    }
  } catch (_) {
    // Fall through to static fallback asset
  } finally {
    clearTimeout(timer);
  }
  const fallback = await context.next();
  const headers = new Headers(fallback.headers);
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  return new Response(fallback.body, {
    status: fallback.status,
    statusText: fallback.statusText,
    headers,
  });
}
