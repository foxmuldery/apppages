const creemCheckoutUrl = "https://www.creem.io/product/prod_63ZDBmUkABnQARvK53ngKm";
const PROMO_CODE = /^[A-Za-z0-9_-]{2,40}$/;
const REDEEM_URL = "https://license.foxlaoy.com/api/v1/redeem";
const CHECKOUT_ID = /^ch_[A-Za-z0-9_-]{4,80}$/;
const ORDER_ID = /^ord_[A-Za-z0-9_-]{4,80}$/;
const HEX_SIG = /^[0-9a-f]{64}$/i;

const REVEAL_COPY = {
  "zh-CN": {
    btnReveal: "查看我的激活码（仅可查看一次）",
    btnRetry: "重新获取激活码",
    armed: "付款已返回，请点击下方按钮领取本次激活码（10 分钟内有效，仅可查看一次；同时已发往您的下单邮箱）。",
    foundOnce: "请立即复制并保存激活码（此付款页仅可查看一次，2 分钟后自动隐藏；在官网 Android 版「设置 → Pro」输入）。",
    expired: "付款页一次性领码链接无效、已查看或已超过 10 分钟，请查收下单邮箱或在上方填写订单号与邮箱补发。",
    emailSent: "如信息匹配且订单有效，激活码已重新发往原下单邮箱，请检查收件箱和垃圾邮件。",
  },
  "zh-TW": {
    btnReveal: "查看我的啟用碼（僅可查看一次）",
    btnRetry: "重新取得啟用碼",
    armed: "付款已返回，請點擊下方按鈕領取本次啟用碼（10 分鐘內有效，僅可查看一次；同時已寄往您的購買信箱）。",
    foundOnce: "請立即複製並保存啟用碼（此付款頁僅可查看一次，2 分鐘後自動隱藏；在官網 Android 版「設定 → Pro」輸入）。",
    expired: "付款頁一次性領碼連結無效、已查看或已超過 10 分鐘，請查收購買信箱或在上方填寫訂單編號與信箱補寄。",
    emailSent: "如資料相符且訂單有效，啟用碼已重新寄往原購買信箱，請檢查收件匣與垃圾郵件。",
  },
  en: {
    btnReveal: "Reveal License Key (One-Time)",
    btnRetry: "Retry License Key",
    armed: "Payment received. Tap below to reveal your license key once (valid for 10 minutes; a copy is also emailed to your checkout address).",
    foundOnce: "Copy and save your key now (one-time view; hides automatically in 2 minutes). Enter it under Settings → Pro.",
    expired: "This one-time payment link is invalid, already viewed, or expired (>10 min). Check your checkout inbox or resend below.",
    emailSent: "If the order and email match, your license key has been resent to your checkout inbox.",
  },
  ja: {
    btnReveal: "ライセンスキーを表示（1回限り）",
    btnRetry: "ライセンスキーを再取得",
    armed: "決済が完了しました。下のボタンから1回限りでキーを表示できます（10分間有効・購入メールにも送信済み）。",
    foundOnce: "今すぐコピーして保存してください（1回限り表示・2分後に自動非表示）。Android版の「設定 → Pro」で入力してください。",
    expired: "この1回限りリンクは無効・表示済み・または10分を過ぎています。購入メールをご確認いただくか、上から再送してください。",
    emailSent: "注文番号とメールアドレスが一致した場合、購入時のメールにライセンスキーを再送しました。",
  },
  ko: {
    btnReveal: "활성화 코드 보기 (1회 한정)",
    btnRetry: "활성화 코드 다시 확인",
    armed: "결제가 완료되었습니다. 아래 버튼을 눌러 코드를 1회 확인하세요 (10분 유효 · 구매 이메일로도 발송됨).",
    foundOnce: "지금 바로 복사해 보관하세요 (1회 한정 표시 · 2분 후 자동 숨김). Android 앱 ‘설정 → Pro’에서 입력하세요.",
    expired: "일회용 링크가 유효하지 않거나 이미 확인했거나 10분이 지났습니다. 구매 이메일을 확인하거나 위에서 재발송하세요.",
    emailSent: "주문 번호와 이메일이 일치하면 원래 구매 이메일로 활성화 코드를 재발송했습니다.",
  },
};

function getRevealCopy() {
  const raw = String(document.documentElement.dataset.lang || document.documentElement.lang || "en");
  if (REVEAL_COPY[raw]) return REVEAL_COPY[raw];
  const lower = raw.toLowerCase();
  if (lower.startsWith("zh-tw") || lower.startsWith("zh-hk") || lower.includes("hant")) return REVEAL_COPY["zh-TW"];
  if (lower.startsWith("zh")) return REVEAL_COPY["zh-CN"];
  if (lower.startsWith("ja")) return REVEAL_COPY.ja;
  if (lower.startsWith("ko")) return REVEAL_COPY.ko;
  return REVEAL_COPY.en;
}

function resolvePromoCode() {
  const params = new URLSearchParams(window.location.search);
  return [params.get("discount_code"), params.get("promo")]
    .find((code) => code !== null && PROMO_CODE.test(code));
}

export function initPurchase(getCopy) {
  const dialog = document.getElementById("purchase-modal");
  const checkout = document.getElementById("purchase-checkout");
  const details = document.getElementById("purchase-redeem");
  const form = document.getElementById("purchase-redeem-form");
  const fieldRow = form ? form.querySelector(".field-row") : null;
  const order = document.getElementById("purchase-order");
  const email = document.getElementById("purchase-email");
  const lookup = document.getElementById("purchase-lookup");
  const status = document.getElementById("purchase-status");
  const result = document.getElementById("purchase-result");
  const code = document.getElementById("purchase-code");
  const copy = document.getElementById("purchase-copy");
  let currentRequest;
  let signedRedirectQuery = "";
  let signedRedirectRef = "";
  let hideCodeTimer = null;

  function updateCheckoutUrl() {
    const url = new URL(creemCheckoutUrl);
    const discountCode = resolvePromoCode();
    if (discountCode) url.searchParams.set("discount_code", discountCode);
    checkout.href = url.href;
  }

  updateCheckoutUrl();
  checkout.addEventListener("click", updateCheckoutUrl);

  const showStatus = (key) => {
    status.textContent = key ? getCopy()[key] : "";
  };

  function syncRevealUi() {
    const armed = Boolean(signedRedirectQuery);
    if (fieldRow) fieldRow.hidden = armed;
    if (order) order.required = !armed;
    if (email) email.required = !armed;
    if (lookup) {
      lookup.textContent = armed ? getRevealCopy().btnReveal : (getCopy().buyLookup || "查询激活码");
    }
  }

  function clearSensitiveDisplay() {
    if (hideCodeTimer !== null) {
      window.clearTimeout(hideCodeTimer);
      hideCodeTimer = null;
    }
    if (currentRequest) currentRequest.abort();
    currentRequest = undefined;
    signedRedirectQuery = "";
    signedRedirectRef = "";
    lookup.disabled = false;
    result.hidden = true;
    code.textContent = "";
    showStatus();
    syncRevealUi();
  }

  async function redeem(credentials) {
    if (currentRequest) return;
    const isSignedReveal = Boolean(credentials.redirect_query);
    const request = new AbortController();
    currentRequest = request;
    lookup.disabled = true;
    result.hidden = true;
    code.textContent = "";
    showStatus("buyLooking");
    const timeout = window.setTimeout(() => request.abort(), 16000);

    try {
      const response = await fetch(REDEEM_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
        redirect: "error",
        body: JSON.stringify({ app_id: "liusheng", ...credentials }),
        signal: request.signal,
      });
      if (currentRequest !== request) return;
      const data = await response.json().catch(() => null);
      if (currentRequest !== request) return;

      if (isSignedReveal && response.status === 200 && data && data.ok === true &&
          data.order && data.order.app_id === "liusheng" && typeof data.order.code === "string" && data.order.code.trim()) {
        signedRedirectQuery = "";
        signedRedirectRef = "";
        code.textContent = data.order.code;
        result.hidden = false;
        status.textContent = getRevealCopy().foundOnce;
        syncRevealUi();
        if (hideCodeTimer !== null) window.clearTimeout(hideCodeTimer);
        hideCodeTimer = window.setTimeout(clearSensitiveDisplay, 120000);
        return;
      }

      if (isSignedReveal && response.status === 202 && data && data.pending) {
        status.textContent = data.message || getCopy().buyPending;
        lookup.textContent = getRevealCopy().btnRetry;
        return;
      }

      if (!isSignedReveal && response.status === 202) {
        status.textContent = (data && data.message) || getRevealCopy().emailSent;
        return;
      }

      if (isSignedReveal && [400, 403, 404, 410].includes(response.status)) {
        signedRedirectQuery = "";
        if (signedRedirectRef && order) order.value = signedRedirectRef;
        signedRedirectRef = "";
        syncRevealUi();
        status.textContent = (data && data.error) || getRevealCopy().expired;
        return;
      }

      if ([400, 403, 404, 410].includes(response.status)) {
        status.textContent = (data && data.error) || getCopy()[response.status === 410 ? "buyRefunded" : "buyNotFound"];
        return;
      }

      throw new Error("Redemption failed");
    } catch (_) {
      if (currentRequest === request) showStatus("buyError");
    } finally {
      window.clearTimeout(timeout);
      if (currentRequest === request) {
        currentRequest = undefined;
        lookup.disabled = false;
      }
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (signedRedirectQuery) {
      redeem({ redirect_query: signedRedirectQuery });
      return;
    }
    const ref = order.value.trim();
    const mail = email.value.trim();
    redeem({
      email: mail,
      [ref.startsWith("ch_") ? "checkout_id" : "order_id"]: ref,
    });
  });

  copy.addEventListener("click", async () => {
    if (!code.textContent) return;
    try {
      await navigator.clipboard.writeText(code.textContent);
      showStatus("buyCopied");
    } catch (_) {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      showStatus("buyCopyManual");
    }
  });

  dialog.addEventListener("close", clearSensitiveDisplay);
  window.addEventListener("pagehide", clearSensitiveDisplay);

  function openFromLink() {
    const url = new URL(window.location.href);
    const rawSearch = (url.search || "").replace(/^\?/, "");
    const checkoutId = (url.searchParams.get("checkout_id") || "").trim();
    const orderId = (url.searchParams.get("order_id") || "").trim();
    const sig = (url.searchParams.get("signature") || "").trim();
    const hasCreemRef = CHECKOUT_ID.test(checkoutId) || ORDER_ID.test(orderId);
    const hasSignedRedirect = HEX_SIG.test(sig) && hasCreemRef;
    const hash = url.hash.toLowerCase();
    const modal = (url.searchParams.get("modal") || "").toLowerCase();
    const isRedeemLink = hash === "#redeem" || hash === "#recover" || modal === "redeem";
    const isPurchaseLink = hash === "#purchase" || hash === "#buy" || modal === "buy";
    if (!isRedeemLink && !isPurchaseLink && !hasCreemRef) return;
    if (!dialog.open) dialog.showModal();
    if (isRedeemLink || hasCreemRef) {
      details.open = true;
      details.querySelector("summary").focus();
    }
    if (hasCreemRef) {
      if (hasSignedRedirect) {
        signedRedirectQuery = rawSearch;
        signedRedirectRef = orderId || checkoutId;
        status.textContent = getRevealCopy().armed;
      } else if (order) {
        order.value = orderId || checkoutId;
        showStatus("buyPending");
      }
      for (const key of ["checkout_id", "order_id", "customer_id", "subscription_id", "product_id", "request_id", "signature"]) {
        url.searchParams.delete(key);
      }
      url.hash = "#redeem";
      window.history.replaceState(window.history.state, "", url);
      syncRevealUi();
    }
  }

  window.addEventListener("hashchange", openFromLink);
  openFromLink();
}
