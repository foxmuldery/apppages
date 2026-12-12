const creemCheckoutUrl = "https://www.creem.io/product/prod_63ZDBmUkABnQARvK53ngKm";
const PROMO_CODE = /^[A-Za-z0-9_-]{2,40}$/;
const REDEEM_URL = "https://license.foxlaoy.com/api/v1/redeem";
const CHECKOUT_ID = /^ch_[A-Za-z0-9_-]{6,77}$/;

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
  const order = document.getElementById("purchase-order");
  const email = document.getElementById("purchase-email");
  const lookup = document.getElementById("purchase-lookup");
  const status = document.getElementById("purchase-status");
  const result = document.getElementById("purchase-result");
  const code = document.getElementById("purchase-code");
  const copy = document.getElementById("purchase-copy");
  let currentRequest;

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

  async function redeem(credentials) {
    if (currentRequest) return;
    const request = new AbortController();
    currentRequest = request;
    lookup.disabled = true;
    result.hidden = true;
    code.textContent = "";
    showStatus("buyLooking");
    const timeout = window.setTimeout(() => request.abort(), 16000);

    try {
      const attempts = credentials.checkout_id ? 4 : 1;
      for (let attempt = 0; attempt < attempts && !request.signal.aborted; attempt++) {
        const response = await fetch(REDEEM_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ app_id: "liusheng", ...credentials }),
          cache: "no-store",
          signal: request.signal,
        });
        if (currentRequest !== request) return;
        if (response.status === 202) {
          showStatus("buyPending");
          if (attempt + 1 < attempts) await new Promise((resolve) => setTimeout(resolve, 2000));
          continue;
        }
        if ([400, 403, 404, 410].includes(response.status)) {
          showStatus(response.status === 410 ? "buyRefunded" : "buyNotFound");
          return;
        }
        if (!response.ok) throw new Error("Redemption failed");

        const data = await response.json();
        if (currentRequest !== request) return;
        if (data.ok !== true || data.order?.app_id !== "liusheng" ||
            typeof data.order.code !== "string" || !data.order.code.trim()) {
          throw new Error("Invalid activation response");
        }
        code.textContent = data.order.code;
        result.hidden = false;
        showStatus("buyFound");
        return;
      }
    } catch {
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
    redeem({ order_id: order.value.trim(), email: email.value.trim() });
  });

  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      showStatus("buyCopied");
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      showStatus("buyCopyManual");
    }
  });

  dialog.addEventListener("close", () => {
    currentRequest?.abort();
    currentRequest = undefined;
    lookup.disabled = false;
    result.hidden = true;
    code.textContent = "";
    showStatus();
  });

  function openFromLink() {
    const url = new URL(window.location.href);
    const checkoutId = url.searchParams.get("checkout_id") || "";
    const hasCheckoutId = CHECKOUT_ID.test(checkoutId);
    const hash = url.hash.toLowerCase();
    const modal = (url.searchParams.get("modal") || "").toLowerCase();
    const isRedeemLink = hash === "#redeem" || hash === "#recover" || modal === "redeem";
    const isPurchaseLink = hash === "#purchase" || hash === "#buy" || modal === "buy";
    if (!isRedeemLink && !isPurchaseLink && !hasCheckoutId) return;
    if (!dialog.open) dialog.showModal();
    if (isRedeemLink || hasCheckoutId) {
      details.open = true;
      details.querySelector("summary").focus();
    }
    if (hasCheckoutId) {
      for (const key of ["checkout_id", "order_id", "customer_id", "subscription_id", "product_id", "request_id", "signature"]) {
        url.searchParams.delete(key);
      }
      url.hash = "#redeem";
      window.history.replaceState(window.history.state, "", url);
      redeem({ checkout_id: checkoutId });
    }
  }

  window.addEventListener("hashchange", openFromLink);
  openFromLink();
}
