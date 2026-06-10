// YOURCOACH_CHECKOUT a7f3c2e1-9b4d-4f8a-b6c2-1d8e5f0a3c7b
// WL checkout also sells anti-aging (sermorelin, NAD, etc.) — register is GLP-1 WL only.

export const YOURCOACH_REGISTER_URL =
  "https://panel.whitelabelmd.com/idunrx/api/yourcoach/register";

export const YOURCOACH_PRODUCT_BY_ID: Record<
  number,
  { sku: string; product_category: string }
> = {
  260: { sku: "Semaginj-CR1-1W", product_category: "Weight Loss" },
  261: { sku: "SG-MAINT-S3-A-3W", product_category: "Weight Loss" },
  262: { sku: "Semaginj-CR1-6M-6W", product_category: "Weight Loss" },
  263: { sku: "Semaginj-CR1-12M-12W", product_category: "Weight Loss" },
  264: { sku: "TIRZ-CR1-11W", product_category: "Weight Loss" },
  265: { sku: "TZ-MAINT-S2-A-13W", product_category: "Weight Loss" },
  266: { sku: "TIRZ-2.5MG-30-6B-16W", product_category: "Weight Loss" },
  267: { sku: "TIRZ-2.5MG-30-12B-112W", product_category: "Weight Loss" },
};

export const YOURCOACH_EXTERNAL_OFFER_BY_PRODUCT_ID: Record<number, string> = {
  260: "idunrx_sub_1m",
  261: "idunrx_sub_3m",
  262: "idunrx_sub_6m",
  263: "idunrx_sub_12m",
  264: "idunrx_sub_1m",
  265: "idunrx_sub_3m",
  266: "idunrx_sub_6m",
  267: "idunrx_sub_12m",
};

export function getYourCoachExternalOfferId(
  productId: number | string,
): string {
  const pid = Number(productId);
  return YOURCOACH_EXTERNAL_OFFER_BY_PRODUCT_ID[pid] || "";
}

export function isYourCoachCoachingMedication(medicationType: string): boolean {
  return medicationType === "semaglutide" || medicationType === "tirzepatide";
}

export type CreateOrderResult = {
  status?: number;
  user_id?: number | string;
  order_id?: string | number;
  message?: string;
};

export type YourCoachRegisterForm = {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  state_name: string;
  zip_code: string;
  date_of_birth?: string;
  gender?: string;
};

type ApiProduct = {
  sku?: string;
  category_name?: string;
  product_category?: string;
};

export function formatDateOfBirthForYourCoach(): string {
  return "1990-01-01";
}

export function normalizeGenderForYourCoach(gender?: string): string {
  const g = (gender || "").trim().toLowerCase();
  if (!g) return "na";
  if (g === "male" || g === "m") return "male";
  if (g === "female" || g === "f") return "female";
  return g;
}

export function getYourCoachProductMeta(
  productId: number | string,
  apiProduct?: ApiProduct | null,
  medicationType?: string,
): { sku: string; product_category: string } | null {
  const pid = Number(productId);
  const mapped = YOURCOACH_PRODUCT_BY_ID[pid];
  const sku =
    (apiProduct?.sku && String(apiProduct.sku).trim()) ||
    mapped?.sku ||
    "";
  let product_category =
    (apiProduct?.category_name && String(apiProduct.category_name).trim()) ||
    (apiProduct?.product_category &&
      String(apiProduct.product_category).trim()) ||
    mapped?.product_category ||
    "";

  if (
    !product_category &&
    medicationType &&
    isYourCoachCoachingMedication(medicationType)
  ) {
    product_category = "Weight Loss";
  }

  if (!sku || !product_category) return null;
  return { sku, product_category };
}

export function parseCreateOrderResult(data: unknown): CreateOrderResult | null {
  if (!data) return null;
  if (Array.isArray(data)) {
    const first = data[0];
    return first && typeof first === "object"
      ? (first as CreateOrderResult)
      : null;
  }
  if (typeof data === "object") return data as CreateOrderResult;
  return null;
}

function isRegisterResponseSuccess(
  ok: boolean,
  data: Record<string, unknown>,
): boolean {
  if (ok && data.success === true) return true;
  const msg = String(data.message || "").toLowerCase();
  return msg.includes("already registered");
}

export async function registerYourCoachAfterOrder(
  orderResult: CreateOrderResult | null | undefined,
  form: YourCoachRegisterForm,
  productId: number | string,
  apiProduct?: ApiProduct | null,
  options?: { medicationType?: string },
): Promise<
  | { skipped: true; reason: string }
  | { success: true; data: unknown }
  | { success: false; error: unknown }
> {
  if (orderResult?.status !== 1 || orderResult?.user_id == null) {
    return { skipped: true, reason: "order_not_success" };
  }

  const medicationType = options?.medicationType ?? "";
  if (!isYourCoachCoachingMedication(medicationType)) {
    return { skipped: true, reason: "not_coaching_medication" };
  }

  const pid = Number(productId);
  const product = getYourCoachProductMeta(pid, apiProduct, medicationType);
  if (!product) {
    return { skipped: true, reason: "missing_sku_or_category" };
  }

  const externalOfferId = getYourCoachExternalOfferId(pid);

  const body = {
    member_id: String(orderResult.user_id),
    first_name: form.first_name,
    last_name: form.last_name,
    email: form.email,
    phone: form.phone,
    state: form.state_name,
    zipcode: form.zip_code,
    date_of_birth: form.date_of_birth || "1990-01-01",
    gender: normalizeGenderForYourCoach(form.gender),
    sku: product.sku,
    product_category: product.product_category,
    ...(externalOfferId ? { external_offer_id: externalOfferId } : {}),
    order_id:
      orderResult.order_id != null ? String(orderResult.order_id) : undefined,
  };

  try {
    const res = await fetch(YOURCOACH_REGISTER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = (await res.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    if (!isRegisterResponseSuccess(res.ok, data)) {
      console.error("[YourCoach register]", res.status, data);
      return { success: false, error: data };
    }

    console.log("[YourCoach register] success", {
      member_id: body.member_id,
      order_id: body.order_id,
      sku: body.sku,
      external_offer_id: externalOfferId,
    });
    return { success: true, data };
  } catch (err) {
    console.error("[YourCoach register] failed", err);
    return { success: false, error: err };
  }
}
