// Cloudflare Pages Function: Anonymous Feedback & Feature Wish Mailbox
// Route: POST https://apps.foxlaoy.com/api/feedback
// Delivers user feedback directly to the developer's Telegram via encrypted Pages Secrets:
//   - FEEDBACK_TG_BOT_TOKEN
//   - FEEDBACK_TG_CHAT_ID
// Zero credentials stored in source code or logs.

const TYPE_LABELS = {
  bug: '🐛 Bug 反馈',
  wish: '💡 功能许愿',
  praise: '✨ 体验建议',
};

const MAX_BODY_BYTES = 16 * 1024;
const MIN_MESSAGE_LEN = 2;
const MAX_MESSAGE_LEN = 1500;
const MAX_CONTACT_LEN = 120;
const MAX_META_LEN = 48;

function isAllowedOrigin(origin) {
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'apps.foxlaoy.com' ||
      host === 'apppages.pages.dev' ||
      host.endsWith('.apppages.pages.dev') ||
      host === 'localhost' ||
      host === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

function corsHeaders(request) {
  const origin = request.headers.get('origin') || '';
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    vary: 'Origin',
  };
  if (origin && isAllowedOrigin(origin)) {
    headers['access-control-allow-origin'] = origin;
    headers['access-control-allow-methods'] = 'POST, OPTIONS';
    headers['access-control-allow-headers'] = 'Content-Type';
    headers['access-control-max-age'] = '86400';
  }
  return headers;
}

function jsonResponse(request, status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: corsHeaders(request),
  });
}

function formatBeijingTime(date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const get = (t) => parts.find((p) => p.type === t)?.value || '00';
    return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}:${get('second')} (北京时间)`;
  } catch {
    return date.toISOString();
  }
}

function cleanText(raw, maxLen) {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\r\n?/g, '\n').trim().slice(0, maxLen);
}

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === 'OPTIONS') {
    const origin = request.headers.get('origin') || '';
    if (origin && !isAllowedOrigin(origin)) {
      return new Response(null, { status: 403 });
    }
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  }

  if (request.method !== 'POST') {
    return jsonResponse(request, 405, { ok: false, error: '仅支持 POST 请求' });
  }

  const origin = request.headers.get('origin') || '';
  if (origin && !isAllowedOrigin(origin)) {
    return jsonResponse(request, 403, { ok: false, error: '非法来源请求' });
  }

  let rawBody = '';
  try {
    rawBody = await request.text();
  } catch {
    return jsonResponse(request, 400, { ok: false, error: '请求体读取失败' });
  }

  if (!rawBody || rawBody.length > MAX_BODY_BYTES) {
    return jsonResponse(request, 400, { ok: false, error: '请求内容为空或超出限制' });
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse(request, 400, { ok: false, error: '请求格式需为 JSON' });
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return jsonResponse(request, 400, { ok: false, error: '无效的提交格式' });
  }

  // Honeypot anti-spam trap: silently accept bot submissions without forwarding to Telegram.
  if (typeof payload.website === 'string' && payload.website.trim().length > 0) {
    return jsonResponse(request, 200, { ok: true });
  }

  const rawMessage = typeof payload.message === 'string' ? payload.message.replace(/\r\n?/g, '\n').trim() : '';
  if (rawMessage.length < MIN_MESSAGE_LEN) {
    return jsonResponse(request, 400, { ok: false, error: '请至少填写 2 个字的反馈内容' });
  }
  if (rawMessage.length > MAX_MESSAGE_LEN) {
    return jsonResponse(request, 400, { ok: false, error: `反馈内容请控制在 ${MAX_MESSAGE_LEN} 字以内` });
  }

  const appName = cleanText(payload.app, MAX_META_LEN) || '留声闪记';
  const rawType = typeof payload.type === 'string' ? payload.type.trim().toLowerCase() : 'praise';
  const typeLabel = TYPE_LABELS[rawType] || TYPE_LABELS.praise;
  const platform = cleanText(payload.platform, MAX_META_LEN) || '未指定';
  const contact = cleanText(payload.contact, MAX_CONTACT_LEN);

  const botToken = typeof env?.FEEDBACK_TG_BOT_TOKEN === 'string' ? env.FEEDBACK_TG_BOT_TOKEN.trim() : '';
  const chatId = typeof env?.FEEDBACK_TG_CHAT_ID === 'string' ? env.FEEDBACK_TG_CHAT_ID.trim() : '';
  if (!botToken || !chatId) {
    return jsonResponse(request, 500, { ok: false, error: '信箱服务暂未就绪，请稍后再试' });
  }

  const lines = [
    `📮【${appName} · 官网匿名信箱】`,
    `类型：${typeLabel}`,
    `平台：${platform}`,
    `时间：${formatBeijingTime()}`,
    '──────────',
    rawMessage,
  ];
  if (contact) {
    lines.push('──────────');
    lines.push(`联系方式：${contact}`);
  }

  try {
    const tgResp = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        chat_id: chatId,
        text: lines.join('\n'),
        disable_web_page_preview: true,
      }),
    });
    if (!tgResp.ok) {
      return jsonResponse(request, 500, { ok: false, error: '投递失败，请稍后重试' });
    }
    const tgData = await tgResp.json().catch(() => null);
    if (!tgData || tgData.ok !== true) {
      return jsonResponse(request, 500, { ok: false, error: '投递失败，请稍后重试' });
    }
    return jsonResponse(request, 200, { ok: true });
  } catch {
    return jsonResponse(request, 500, { ok: false, error: '网络投递异常，请稍后重试' });
  }
}
