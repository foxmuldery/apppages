/**
 * Cloudflare Pages Functions Middleware for Flash Memo Private Internal Tools
 * Strictly guards:
 *   - /flashmemo/lexicon-studio(.html)
 *   - /flashmemo/cards-review(.html)
 *   - /flashmemo/cards-review-data.json & /flashmemo/cards-review/*
 * And returns explicit 404 for removed /flashmemo/pro-matrix(.html).
 *
 * All other routes under /flashmemo/* pass straight through untouched.
 */

const COOKIE_NAME = 'fm_lexicon_auth';
const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days
const DEFAULT_STUDIO_PATH = '/flashmemo/lexicon-studio.html';
const enc = new TextEncoder();

function normalizePath(pathname) {
  return pathname.replace(/\/+$/, '').toLowerCase();
}

function isProtectedPath(pathname) {
  const p = normalizePath(pathname);
  return (
    p === '/flashmemo/lexicon-studio.html' ||
    p === '/flashmemo/lexicon-studio' ||
    p === '/flashmemo/cards-review.html' ||
    p === '/flashmemo/cards-review' ||
    p === '/flashmemo/cards-review-data.json' ||
    p.startsWith('/flashmemo/cards-review/')
  );
}

function isJsonAssetPath(pathname) {
  return normalizePath(pathname).endsWith('.json');
}

function resolveSafeRedirect(pathname, explicitRedirect) {
  const candidate = normalizePath(explicitRedirect || pathname);
  if (candidate === '/flashmemo/cards-review.html' || candidate === '/flashmemo/cards-review') {
    return '/flashmemo/cards-review.html';
  }
  if (candidate === '/flashmemo/lexicon-studio.html' || candidate === '/flashmemo/lexicon-studio') {
    return '/flashmemo/lexicon-studio.html';
  }
  return DEFAULT_STUDIO_PATH;
}

async function hmacSha256Bytes(secret, message) {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return new Uint8Array(sig);
}

function bytesToHex(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex) {
  if (typeof hex !== 'string' || hex.length !== 64 || !/^[0-9a-f]{64}$/i.test(hex)) {
    return null;
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualBytes(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function constantTimeVerifyPasscode(submitted, expected, hmacKey) {
  if (typeof submitted !== 'string' || typeof expected !== 'string' || !expected) {
    return false;
  }
  const [digestA, digestB] = await Promise.all([
    hmacSha256Bytes(hmacKey, 'passcode:' + submitted),
    hmacSha256Bytes(hmacKey, 'passcode:' + expected),
  ]);
  return timingSafeEqualBytes(digestA, digestB);
}

async function signSessionToken(cookieSecret) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
  const sigBytes = await hmacSha256Bytes(cookieSecret, 'fm_lexicon_v1:' + exp);
  return `${exp}.${bytesToHex(sigBytes)}`;
}

async function verifySessionToken(token, cookieSecret) {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [expStr, sigHex] = parts;
  if (!/^\d+$/.test(expStr)) return false;

  const exp = Number(expStr);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(exp) || exp <= now || exp > now + SESSION_MAX_AGE + 86400) {
    return false;
  }

  const providedBytes = hexToBytes(sigHex);
  if (!providedBytes) return false;

  const expectedBytes = await hmacSha256Bytes(cookieSecret, 'fm_lexicon_v1:' + expStr);
  return timingSafeEqualBytes(providedBytes, expectedBytes);
}

function readCookie(cookieHeader, name) {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx === -1) continue;
    const key = pair.slice(0, eqIdx).trim();
    if (key === name) {
      return pair.slice(eqIdx + 1).trim();
    }
  }
  return null;
}

function buildCookieHeader(value, maxAge) {
  return `${COOKIE_NAME}=${value}; HttpOnly; Secure; SameSite=Lax; Path=/flashmemo; Max-Age=${maxAge}`;
}

function renderLoginGateHtml(targetPath, errorMessage = '', infoMessage = '') {
  const isCards = targetPath === '/flashmemo/cards-review.html';
  const studioLabel = isCards ? 'SHARE CARD REVIEW GALLERY' : 'PRIVATE STUDIO';
  const errorBlock = errorMessage
    ? `<div class="err-box" role="alert"><span class="err-dot"></span><span>${errorMessage}</span></div>`
    : infoMessage
      ? `<div class="info-box" role="status"><span class="info-dot"></span><span>${infoMessage}</span></div>`
      : '';

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="robots" content="noindex, nofollow" />
  <title>FLASH MEMO · 访问验证</title>
  <style>
    :root {
      --bg: #efede8;
      --surface: #f8f6f2;
      --surface-elev: #ffffff;
      --border: #d2cdc2;
      --border-strong: #bdb6a8;
      --ink: #1d1c1a;
      --ink-2: #5d5952;
      --ink-3: #858077;
      --orange: #e8501e;
      --orange-hover: #d34314;
      --orange-soft: rgba(232, 80, 30, 0.13);
      --danger: #c63628;
      --danger-soft: rgba(198, 54, 40, 0.11);
      --mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
      --sans: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", sans-serif;
    }
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    body {
      margin: 0;
      min-height: 100dvh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px 14px;
      background: var(--bg);
      color: var(--ink);
      font-family: var(--sans);
      -webkit-font-smoothing: antialiased;
    }
    .gate {
      width: 100%;
      max-width: 420px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 24px 22px 22px;
      box-shadow: 0 1px 0 rgba(255, 255, 255, 0.9), 0 14px 36px rgba(29, 28, 26, 0.08);
    }
    .brand-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 18px;
      gap: 8px;
    }
    .brand-tag {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-family: var(--mono);
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.07em;
      color: var(--ink-2);
      text-transform: uppercase;
    }
    .led {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--orange);
      box-shadow: 0 0 8px rgba(232, 80, 30, 0.55);
      flex-shrink: 0;
    }
    .lock-chip {
      font-family: var(--mono);
      font-size: 10px;
      font-weight: 700;
      color: var(--ink-3);
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 999px;
      padding: 3px 9px;
      white-space: nowrap;
    }
    h1 {
      margin: 0 0 6px;
      font-size: 20px;
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    .sub {
      margin: 0 0 18px;
      font-size: 13px;
      color: var(--ink-2);
      line-height: 1.5;
    }
    .err-box {
      display: flex;
      align-items: center;
      gap: 8px;
      background: var(--danger-soft);
      border: 1px solid rgba(198, 54, 40, 0.3);
      color: var(--danger);
      border-radius: 10px;
      padding: 9px 12px;
      font-size: 12.5px;
      font-weight: 700;
      margin-bottom: 14px;
    }
    .err-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--danger);
      flex-shrink: 0;
    }
    .info-box {
      display: flex;
      align-items: center;
      gap: 8px;
      background: rgba(44, 110, 73, 0.12);
      border: 1px solid rgba(44, 110, 73, 0.3);
      color: #2c6e49;
      border-radius: 10px;
      padding: 9px 12px;
      font-size: 12.5px;
      font-weight: 700;
      margin-bottom: 14px;
    }
    .info-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #2c6e49;
      flex-shrink: 0;
    }
    label {
      display: block;
      font-family: var(--mono);
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.04em;
      color: var(--ink-2);
      margin-bottom: 6px;
      text-transform: uppercase;
    }
    .input-wrap {
      position: relative;
      margin-bottom: 14px;
    }
    input[type="password"], input[type="text"] {
      width: 100%;
      appearance: none;
      border: 1px solid var(--border-strong);
      border-radius: 12px;
      padding: 12px 44px 12px 13px;
      font-family: var(--mono);
      font-size: 15px;
      font-weight: 600;
      letter-spacing: 0.04em;
      background: var(--surface-elev);
      color: var(--ink);
      outline: none;
      transition: border-color 0.14s ease, box-shadow 0.14s ease;
    }
    input:focus {
      border-color: var(--orange);
      box-shadow: 0 0 0 3px var(--orange-soft);
    }
    .eye-btn {
      position: absolute;
      right: 8px;
      top: 50%;
      transform: translateY(-50%);
      border: 1px solid var(--border);
      background: var(--bg);
      color: var(--ink-2);
      border-radius: 8px;
      padding: 4px 8px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
    }
    .submit-btn {
      width: 100%;
      appearance: none;
      border: none;
      border-radius: 12px;
      padding: 12px 16px;
      background: var(--orange);
      color: #fff;
      font-size: 14px;
      font-weight: 800;
      cursor: pointer;
      box-shadow: 0 4px 14px rgba(232, 80, 30, 0.28);
      transition: background 0.14s ease, transform 0.1s ease;
    }
    .submit-btn:hover { background: var(--orange-hover); }
    .submit-btn:active { transform: scale(0.985); }
    .foot-note {
      margin-top: 14px;
      padding-top: 12px;
      border-top: 1px solid rgba(210, 205, 194, 0.7);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 11.5px;
      color: var(--ink-3);
    }
    .foot-mono { font-family: var(--mono); font-size: 10.5px; }
  </style>
</head>
<body>
  <main class="gate">
    <div class="brand-row">
      <span class="brand-tag"><span class="led"></span>FLASH MEMO · ${studioLabel}</span>
      <span class="lock-chip">AUTH GATE</span>
    </div>
    <h1>请输入访问口令</h1>
    <p class="sub">此内部工作台仅限团队成员访问。验证通过后将在本机保持 30 天免登录（词库后台与卡片选款画廊互通），可随时点击右上角「锁定 / 退出」。</p>
    ${errorBlock}
    <form method="POST" action="${targetPath}">
      <input type="hidden" name="redirect" value="${targetPath}" />
      <label for="passcode">ACCESS PASSCODE</label>
      <div class="input-wrap">
        <input
          id="passcode"
          name="passcode"
          type="password"
          autocomplete="current-password"
          placeholder="FM-XXXX-XXXX-XXXX"
          required
          autofocus
        />
        <button type="button" class="eye-btn" id="toggle-vis">显示</button>
      </div>
      <button type="submit" class="submit-btn">解锁进入工作台</button>
    </form>
    <div class="foot-note">
      <span>一次解锁 · 全套内部工具互通</span>
      <span class="foot-mono">SERVER-SIDE HMAC</span>
    </div>
  </main>
  <script>
    (function () {
      var btn = document.getElementById('toggle-vis');
      var inp = document.getElementById('passcode');
      if (!btn || !inp) return;
      btn.addEventListener('click', function () {
        var isPwd = inp.type === 'password';
        inp.type = isPwd ? 'text' : 'password';
        btn.textContent = isPwd ? '隐藏' : '显示';
        inp.focus();
      });
    })();
  </script>
</body>
</html>`;
}

function gateResponse(status, targetPath, errorMessage = '', extraHeaders = {}, infoMessage = '') {
  return new Response(renderLoginGateHtml(targetPath, errorMessage, infoMessage), {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'private, no-store, no-cache, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
      'Vary': 'Cookie',
      'X-Robots-Tag': 'noindex, nofollow',
      ...extraHeaders,
    },
  });
}

function renderAuthSuccessHtml(targetPath) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="robots" content="noindex, nofollow" />
  <meta http-equiv="refresh" content="0;url=${targetPath}" />
  <title>正在进入工作台…</title>
  <style>
    body { margin:0; min-height:100dvh; display:flex; align-items:center; justify-content:center; background:#efede8; color:#1d1c1a; font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif; font-size:14px; font-weight:700; }
  </style>
</head>
<body>
  <p>验证通过，正在进入内部工作台…</p>
  <script>window.location.replace(${JSON.stringify(targetPath)});</script>
</body>
</html>`;
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const normalizedPath = normalizePath(url.pathname);

  if (normalizedPath === '/flashmemo/pro-matrix.html' || normalizedPath === '/flashmemo/pro-matrix') {
    return new Response('404 Not Found', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }

  if (!isProtectedPath(url.pathname)) {
    return context.next();
  }

  const passcodeSecret = env && typeof env.LEXICON_STUDIO_PASSCODE === 'string' ? env.LEXICON_STUDIO_PASSCODE.trim() : '';
  const cookieSecret = env && typeof env.LEXICON_STUDIO_COOKIE_SECRET === 'string' ? env.LEXICON_STUDIO_COOKIE_SECRET.trim() : '';
  const defaultTarget = resolveSafeRedirect(url.pathname, '');

  // Fail-closed if server secrets are missing
  if (!passcodeSecret || !cookieSecret) {
    if (isJsonAssetPath(url.pathname)) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store' },
      });
    }
    return gateResponse(401, defaultTarget, '服务端密钥尚未配置，已拒绝访问');
  }

  if (request.method === 'POST') {
    let action = '';
    let submitted = '';
    let redirectParam = '';
    const ct = (request.headers.get('content-type') || '').toLowerCase();
    try {
      if (ct.includes('application/x-www-form-urlencoded') || ct.includes('multipart/form-data')) {
        const fd = await request.formData();
        action = String(fd.get('action') || '').trim();
        submitted = String(fd.get('passcode') || '').trim();
        redirectParam = String(fd.get('redirect') || '').trim();
      } else if (ct.includes('application/json')) {
        const body = await request.json();
        action = String(body.action || '').trim();
        submitted = String(body.passcode || '').trim();
        redirectParam = String(body.redirect || '').trim();
      } else {
        const text = await request.text();
        const params = new URLSearchParams(text);
        action = String(params.get('action') || '').trim();
        submitted = String(params.get('passcode') || '').trim();
        redirectParam = String(params.get('redirect') || '').trim();
      }
    } catch (_) {
      return gateResponse(401, defaultTarget, '请求格式无效，请重试');
    }

    const targetPath = resolveSafeRedirect(url.pathname, redirectParam);

    if (action === 'logout') {
      return gateResponse(
        401,
        targetPath,
        '',
        { 'Set-Cookie': buildCookieHeader('', 0) },
        '已安全锁定并退出当前设备登录'
      );
    }

    const ok = await constantTimeVerifyPasscode(submitted, passcodeSecret, cookieSecret);
    if (!ok) {
      return gateResponse(401, targetPath, '密码错误，请重试');
    }

    const token = await signSessionToken(cookieSecret);
    // Proxy-safe 200 + Set-Cookie + instant redirect (works identically behind apps.foxlaoy.com proxy & pages.dev)
    return new Response(renderAuthSuccessHtml(targetPath), {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Set-Cookie': buildCookieHeader(token, SESSION_MAX_AGE),
        'Cache-Control': 'private, no-store, no-cache, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
        'Vary': 'Cookie',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }

  // GET / HEAD: verify signed session cookie before calling context.next()
  const cookieToken = readCookie(request.headers.get('cookie'), COOKIE_NAME);
  const valid = await verifySessionToken(cookieToken, cookieSecret);
  if (!valid) {
    if (isJsonAssetPath(url.pathname)) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'private, no-store, no-cache, must-revalidate',
          'Pragma': 'no-cache',
          'Vary': 'Cookie',
          'X-Robots-Tag': 'noindex, nofollow',
        },
      });
    }
    if (request.method === 'HEAD') {
      return new Response(null, {
        status: 401,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'private, no-store, no-cache, must-revalidate',
          'Pragma': 'no-cache',
          'Vary': 'Cookie',
          'X-Robots-Tag': 'noindex, nofollow',
        },
      });
    }
    return gateResponse(401, defaultTarget);
  }

  const upstream = await context.next();
  const headers = new Headers(upstream.headers);
  headers.set('Cache-Control', 'private, no-store, no-cache, must-revalidate');
  headers.set('Pragma', 'no-cache');
  headers.set('Expires', '0');
  headers.set('Vary', 'Cookie');
  headers.set('X-Robots-Tag', 'noindex, nofollow');

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers,
  });
}
