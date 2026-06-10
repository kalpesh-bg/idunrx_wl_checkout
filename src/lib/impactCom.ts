// impact.com UTT integration — Program 52708 | Account 7283073

export const IMPACT_PROGRAM_ID = "52708";
export const IMPACT_EVENT_INITIAL_PURCHASE = 74027;
export const IMPACT_EVENT_APPROVED_PURCHASE = 74028;
export const IMPACT_EVENT_RECURRING_SUBSCRIPTION = 74029;

const CLICK_ID_COOKIE = "im_ref";
const PROFILE_ID_COOKIE = "impact_custom_profile_id";
export const IMPACT_ORDER_CONTEXT_KEY = "idunrx_impact_order_context";
const COOKIE_DAYS = 30;
const UTT_WAIT_MS = 8000;

export type ImpactLineProduct = {
  product_price?: number | string;
  product_sku?: string;
  sku?: string;
  product_id?: number | string;
  product_name?: string;
  category?: string;
  product_category?: string;
  quantity?: number | string;
};

export type ImpactConversionInput = {
  orderId: string | number;
  total?: number | string;
  coupon?: string;
  email?: string;
  customerId?: string;
  customerStatus?: string;
  products?: ImpactLineProduct[];
  discountPercent?: string | number | null;
  discountAmount?: string | number | null;
  clickId?: string | null;
  eventId?: number;
};

const isProductionHost = () => {
  const host = window.location.hostname;
  return (
    host === "idunrx.com" ||
    host.endsWith(".idunrx.com") ||
    host === "checkout.medberri.com" ||
    host.endsWith(".medberri.com")
  );
};

const shouldVerifySiteDefinition = () => isProductionHost();

export const waitForImpactUtt = (timeoutMs = UTT_WAIT_MS) =>
  new Promise<boolean>((resolve) => {
    if (window.__impactUttReady) {
      resolve(true);
      return;
    }
    if (window.__impactUttError) {
      console.error(
        "[impact.com] UTT blocked or failed. Allow utt.impactcdn.com + idunrx.pxf.io",
      );
      resolve(false);
      return;
    }

    const started = Date.now();
    const tick = () => {
      if (window.__impactUttReady) {
        resolve(true);
        return;
      }
      if (window.__impactUttError || Date.now() - started >= timeoutMs) {
        if (!window.__impactUttError) {
          console.warn("[impact.com] UTT load timed out.");
        }
        resolve(false);
        return;
      }
      setTimeout(tick, 50);
    };
    tick();
  });

const callIre = (...args: unknown[]) => {
  if (typeof window.ire !== "function") {
    console.warn("[impact.com] window.ire missing — UTT snippet not loaded:", args[0]);
    return false;
  }
  window.ire(...args);
  return true;
};

const getCookieValue = (name: string) => {
  const match = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
  return match ? decodeURIComponent(match[2]) : null;
};

const setCookie = (name: string, value: string, days = COOKIE_DAYS) => {
  const expires = new Date();
  expires.setDate(expires.getDate() + days);
  document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires.toUTCString()}; path=/; SameSite=Lax`;
};

const createUuid = () => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

export const sha1Email = async (email: string) => {
  if (!email?.trim()) return "";
  const normalized = email.trim().toLowerCase();
  const data = new TextEncoder().encode(normalized);
  const hashBuffer = await crypto.subtle.digest("SHA-1", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
};

export const getOrCreateCustomProfileId = () => {
  let profileId = getCookieValue(PROFILE_ID_COOKIE);
  if (!profileId) {
    profileId = createUuid();
    setCookie(PROFILE_ID_COOKIE, profileId);
  }
  return profileId;
};

/** Reads im_ref, irclickid, or ir_ref from URL (common impact link variants). */
export const captureImpactClickId = () => {
  const params = new URLSearchParams(window.location.search);
  const clickId =
    params.get("im_ref") ||
    params.get("irclickid") ||
    params.get("ir_ref") ||
    getCookieValue(CLICK_ID_COOKIE);

  if (clickId) {
    setCookie(CLICK_ID_COOKIE, clickId);
    console.log("[impact.com] click id captured:", clickId);
    return clickId;
  }
  return null;
};

export const getImpactClickId = () => getCookieValue(CLICK_ID_COOKIE);

let lastIdentifySignature = "";

export const identifyImpactUser = async ({
  customerEmail = "",
}: {
  customerEmail?: string;
} = {}) => {
  try {
    const uttReady = await waitForImpactUtt();
    if (!uttReady) return;

    const customProfileId = getOrCreateCustomProfileId();
    const hashedEmail =
      customerEmail?.trim() ? await sha1Email(customerEmail) : "";
    const signature = `${hashedEmail}|${customProfileId}`;

    if (signature === lastIdentifySignature) return;
    lastIdentifySignature = signature;

    callIre("identify", {
      customerId: "",
      customerEmail: hashedEmail,
      customProfileId,
    });

    console.log("[impact.com] identify → ire()", {
      customProfileId,
      hasEmailHash: Boolean(hashedEmail),
      host: window.location.hostname,
    });
  } catch (err) {
    console.error("[impact.com] identify error:", err);
  }
};

const buildLineItems = (products: ImpactLineProduct[] = []) =>
  products.map((product) => {
    const price = parseFloat(String(product.product_price ?? 0)) || 0;
    const qty = parseInt(String(product.quantity ?? 1), 10) || 1;
    return {
      subTotal: parseFloat((price * qty).toFixed(2)),
      category: product.category || product.product_category || "Product",
      sku: String(
        product.product_sku || product.sku || product.product_id || "unknown",
      ),
      quantity: qty,
      name: product.product_name || "",
    };
  });

const calcOrderDiscount = (
  subtotal: number,
  discountPercent?: string | number | null,
  discountAmount?: string | number | null,
) => {
  if (discountPercent && String(discountPercent) !== "0.00") {
    return parseFloat(
      ((subtotal * parseFloat(String(discountPercent))) / 100).toFixed(2),
    );
  }
  if (discountAmount) {
    return parseFloat(parseFloat(String(discountAmount)).toFixed(2));
  }
  return 0;
};

export const saveImpactOrderContext = (context: ImpactConversionInput) => {
  try {
    sessionStorage.setItem(IMPACT_ORDER_CONTEXT_KEY, JSON.stringify(context));
  } catch {
    /* ignore */
  }
};

export const loadImpactOrderContext = (): ImpactConversionInput | null => {
  try {
    const raw = sessionStorage.getItem(IMPACT_ORDER_CONTEXT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ImpactConversionInput;
  } catch {
    return null;
  }
};

export const trackImpactConversion = async (orderData: ImpactConversionInput) => {
  try {
    const uttReady = await waitForImpactUtt();
    if (!uttReady) return;

    const {
      orderId,
      total,
      coupon,
      email,
      customerStatus = "New",
      products = [],
      discountPercent,
      discountAmount,
      clickId,
      eventId = IMPACT_EVENT_INITIAL_PURCHASE,
    } = orderData;

    const customProfileId = getOrCreateCustomProfileId();
    const customerEmail = email ? await sha1Email(email) : "";
    const storedClickId = clickId || getImpactClickId();

    const subtotal = products.reduce((sum, p) => {
      const price = parseFloat(String(p.product_price ?? 0)) || 0;
      const qty = parseInt(String(p.quantity ?? 1), 10) || 1;
      return sum + price * qty;
    }, 0);

    const orderDiscount = calcOrderDiscount(
      subtotal || parseFloat(String(total ?? 0)) || 0,
      discountPercent,
      discountAmount,
    );

    const items = buildLineItems(products);

    const normalizedOrderId =
      orderId != null &&
      orderId !== "" &&
      String(orderId) !== "undefined" &&
      String(orderId) !== "null"
        ? String(orderId)
        : "";

    if (!normalizedOrderId) {
      console.error("[impact.com] trackConversion skipped — orderId missing");
      return;
    }

    const payload = {
      orderId: normalizedOrderId,
      customProfileId,
      customerId: normalizedOrderId,
      customerEmail,
      customerStatus,
      currencyCode: "USD",
      orderPromoCode: coupon || "",
      orderDiscount,
      ...(storedClickId ? { clickId: storedClickId } : {}),
      ...(items.length > 0
        ? { items }
        : {
            items: [
              {
                subTotal: parseFloat(parseFloat(String(total ?? 0)).toFixed(2)) || 0,
                category: "Product",
                sku: normalizedOrderId,
                quantity: 1,
                name: "Order",
              },
            ],
          }),
    };

    const verifySite = shouldVerifySiteDefinition();
    const fired = callIre("trackConversion", eventId, payload, {
      verifySiteDefinitionMatch: verifySite,
    });

    if (fired) {
      console.log("[impact.com] trackConversion sent", {
        eventId,
        orderId: normalizedOrderId,
        customerId: normalizedOrderId,
        verifySiteDefinitionMatch: verifySite,
      });
    }
  } catch (err) {
    console.error("[impact.com] trackConversion error:", err);
  }
};
