/**
 * Host router for the dedicated FLASH MEMO domain: https://flashmemo.foxlaoy.com
 *
 * The product site lives in /flashmemo/ inside this Pages project (and stays reachable at
 * https://apps.foxlaoy.com/flashmemo/). For the dedicated host we serve that folder at the
 * domain root:  /            -> /flashmemo/
 *               /privacy.html-> /flashmemo/privacy.html
 *               /version.json-> dynamic OTA feed (functions/flashmemo/version.json.js)
 * /api/* is passed through untouched (same Pages Functions, e.g. /api/feedback).
 *
 * Every other host (apps.foxlaoy.com, *.pages.dev, ...) is returned to normal routing at once.
 * Owner-only tools stay private: they are NOT exposed on the dedicated host.
 */
import { onRequestGet as versionFeed } from './flashmemo/version.json.js';

const FM_HOST = 'flashmemo.foxlaoy.com';

const PUBLIC_RE = /^\/(index\.html|privacy(\.html)?|terms(\.html)?|refund(\.html)?|styles\.css|app\.js|version\.json|assets\/.+)?$/i;
const PRIVATE_RE = /^\/(lexicon-studio|cards-review|pro-matrix|version-internal)(\.html|\.json|\/|$)|^\/cards-review-data\.json$/i;

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  if (url.hostname.toLowerCase() !== FM_HOST) return context.next();

  const path = url.pathname;
  if (path.startsWith('/api/')) return context.next();
  if (path === '/flashmemo' || path.startsWith('/flashmemo/')) {
    // keep one canonical, shorter URL on the dedicated host
    url.pathname = path.replace(/^\/flashmemo/, '') || '/';
    return Response.redirect(url.toString(), 301);
  }
  // Only the public site is served here; anything else is a real 404 (no SPA fallback to the portfolio index).
  if (PRIVATE_RE.test(path) || !PUBLIC_RE.test(path)) return new Response('Not found', { status: 404 });

  if (path === '/version.json') {
    return versionFeed({ ...context, request });
  }

  const target = new URL(request.url);
  target.pathname = '/flashmemo' + (path === '/' ? '/' : path);
  if (!env || !env.ASSETS) return context.next();
  const res = await env.ASSETS.fetch(new Request(target.toString(), request));
  if (path.startsWith('/assets/') && (res.headers.get('content-type') || '').includes('text/html')) {
    return new Response('Not found', { status: 404 });
  }
  // never let Pages bounce us back to the /flashmemo/ prefix
  if (res.status >= 300 && res.status < 400) {
    const loc = res.headers.get('location');
    if (loc) {
      const l = new URL(loc, target);
      l.hostname = FM_HOST;
      l.pathname = l.pathname.replace(/^\/flashmemo/, '') || '/';
      return Response.redirect(l.toString(), res.status);
    }
  }
  return res;
}
