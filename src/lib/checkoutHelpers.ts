import productCatalog from "@/assets/products.json";

/** Extract supply length in months from Whitelabel API product_name, e.g. "… - 12  months supply". */
function getSupplyMonthsFromProductName(productName: string): number | null {
  const m = String(productName || "").match(/-\s*(\d+)\s*months?\s+supply/i);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) ? n : null;
}

function planTypeToMonths(planType: string): 1 | 3 | 6 | 12 | null {
  switch (planType) {
    case "monthly":
      return 1;
    case "3-month":
      return 3;
    case "6-month":
      return 6;
    case "12-month":
      return 12;
    default:
      return null;
  }
}

/** Product lookup by plan — medberri / Whitelabel catalog uses product_name + SKUs like CR1 / MAINT-S3 / *-6M / *-12M. */
export function getProductByPlanFromList(
  medicationProducts: any[],
  planType: string,
): any | null {
  if (!medicationProducts?.length) return null;

  const targetMonths = planTypeToMonths(planType);
  if (targetMonths === null) return null;

  const byName = medicationProducts.find((p) => {
    const months = getSupplyMonthsFromProductName(p.product_name || "");
    return months === targetMonths;
  });
  if (byName) return byName;

  const product = medicationProducts.find((p) => {
    const sku = String(p.sku || "").toLowerCase();

    switch (planType) {
      case "monthly":
        return (
          (sku.includes("cr1") &&
            !sku.includes("6m") &&
            !sku.includes("12m") &&
            !sku.includes("maint")) ||
          (sku.includes("1m") &&
            !sku.includes("3m") &&
            !sku.includes("6m") &&
            !sku.includes("12m"))
        );
      case "3-month":
        return (
          (sku.includes("maint") &&
            (sku.includes("s3") || sku.includes("s2"))) ||
          (sku.includes("3m") && !sku.includes("6m") && !sku.includes("12m"))
        );
      case "6-month":
        return (
          (sku.includes("6m") || sku.includes("6b")) &&
          !sku.includes("12m") &&
          !sku.includes("12b")
        );
      case "12-month":
        return sku.includes("12m") || sku.includes("12b");
      default:
        return false;
    }
  });

  return product || null;
}

const STATE_NAME_TO_CODE: Record<string, string> = {
  Alabama: "AL",
  Alaska: "AK",
  Arizona: "AZ",
  Arkansas: "AR",
  California: "CA",
  Colorado: "CO",
  Connecticut: "CT",
  Delaware: "DE",
  Florida: "FL",
  Georgia: "GA",
  Hawaii: "HI",
  Idaho: "ID",
  Illinois: "IL",
  Indiana: "IN",
  Iowa: "IA",
  Kansas: "KS",
  Kentucky: "KY",
  Louisiana: "LA",
  Maine: "ME",
  Maryland: "MD",
  Massachusetts: "MA",
  Michigan: "MI",
  Minnesota: "MN",
  Mississippi: "MS",
  Missouri: "MO",
  Montana: "MT",
  Nebraska: "NE",
  Nevada: "NV",
  "New Hampshire": "NH",
  "New Jersey": "NJ",
  "New Mexico": "NM",
  "New York": "NY",
  "North Carolina": "NC",
  "North Dakota": "ND",
  Ohio: "OH",
  Oklahoma: "OK",
  Oregon: "OR",
  Pennsylvania: "PA",
  "Rhode Island": "RI",
  "South Carolina": "SC",
  "South Dakota": "SD",
  Tennessee: "TN",
  Texas: "TX",
  Utah: "UT",
  Vermont: "VT",
  Virginia: "VA",
  Washington: "WA",
  "West Virginia": "WV",
  Wisconsin: "WI",
  Wyoming: "WY",
};

/** Normalize questionnaire state (full name or 2-letter) to USPS code. */
export function normalizeStateCode(stateName: string): string {
  if (!stateName) return "";
  const t = stateName.trim();
  if (t.length === 2) return t.toUpperCase();
  return STATE_NAME_TO_CODE[t] || t;
}

/** Human-readable state for legacy onboarding URLs, e.g. "California (CA)". */
export function formatStateForOnboardingQuery(stateInput: string): string {
  const code = normalizeStateCode(stateInput);
  if (!code) return "";
  const pair = Object.entries(STATE_NAME_TO_CODE).find(([, c]) => c === code);
  const name = pair?.[0] ?? (stateInput.trim() || code);
  return `${name} (${code})`;
}

export function formatPriceValue(price: number | string): string {
  const numPrice = typeof price === "string" ? parseFloat(price) : price;
  if (Number.isNaN(numPrice)) return "0";
  return numPrice.toFixed(2).replace(/\.00$/, "").replace(/\.0$/, "");
}

/** Marketing “total savings vs monthly” (USD), fixed by medication and plan length. */
export function getMarketingTotalSavingsUsd(
  medicationType: "semaglutide" | "tirzepatide",
  planType: string,
): number {
  if (planType === "monthly") return 0;
  const sema: Record<string, number> = {
    "3-month": 198,
    "6-month": 545,
    "12-month": 1289,
  };
  const tirz: Record<string, number> = {
    "3-month": 198,
    "6-month": 645,
    "12-month": 1689,
  };
  const table = medicationType === "semaglutide" ? sema : tirz;
  return table[planType] ?? 0;
}

/** Whole-dollar display for savings callouts (e.g. 1289 → "1,289"). */
export function formatSavingsUsdDisplay(amount: number): string {
  return Math.max(0, Math.round(amount)).toLocaleString("en-US");
}

export function planMonths(planType: string): number {
  switch (planType) {
    case "monthly":
      return 1;
    case "3-month":
      return 3;
    case "6-month":
      return 6;
    case "12-month":
      return 12;
    default:
      return 1;
  }
}

/** Normalize API/catalog price strings like "$1,349.00" or "1349" */
export function parseProductPrice(raw: unknown): number {
  if (raw == null || raw === "") return 0;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  const cleaned = String(raw).replace(/[^0-9.]/g, "");
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

/** medberri v2 catalog: match product rows by plan (API-driven prices). */
export function getProductByPlanmedberri(
  medicationProducts: any[],
  planType: string,
): any | null {
  if (!medicationProducts?.length) return null;

  /* Prefer explicit "- N month(s) supply" in product_name (avoids mistaking …-CR1-V12 monthly SKUs for 12-month). */
  const targetMonths = planTypeToMonths(planType);
  if (targetMonths != null && targetMonths !== 1) {
    const byName = medicationProducts.find((p) => {
      const months = getSupplyMonthsFromProductName(p.product_name || "");
      return months === targetMonths;
    });
    if (byName) return byName;
  }

  const norm = (s: string) => String(s || "").toLowerCase();
  const matches = (p: any, fn: (name: string, sku: string) => boolean) =>
    fn(norm(p.product_name), norm(p.sku));

  switch (planType) {
    case "12-month":
      return (
        medicationProducts.find((p) =>
          matches(p, (name, sku) => {
            if (name.includes("3 month") || name.includes("6 month")) return false;
            return (
              /\b12\s*month\b/.test(name) ||
              name.includes("12-month") ||
              name.includes("12 month") ||
              name.includes("1 year") ||
              sku.includes("12m") ||
              sku.includes("12b") ||
              sku.includes("-12-")
            );
          }),
        ) || null
      );
    case "6-month":
      return (
        medicationProducts.find((p) =>
          matches(p, (name, sku) => {
            if (name.includes("12 month") || name.includes("1 year")) return false;
            return (
              name.includes("6 month") ||
              sku.includes("6m") ||
              sku.includes("6b") ||
              sku.includes("-6-")
            );
          }),
        ) || null
      );
    case "3-month":
      return (
        medicationProducts.find((p) =>
          matches(p, (name, sku) => {
            if (
              name.includes("6 month") ||
              name.includes("12 month") ||
              name.includes("1 year")
            )
              return false;
            return (
              name.includes("3 month") ||
              /(?:^|-)3m(?:-|$)/.test(sku) ||
              (sku.includes("maint") && sku.includes("s3"))
            );
          }),
        ) || null
      );
    case "monthly": {
      let product =
        medicationProducts.find((p) =>
          matches(p, (name) => /\b1\s*month\b/.test(name) || /\bone\s*month\b/.test(name)),
        ) || null;
      if (!product) {
        product =
          medicationProducts.find((p) =>
            matches(p, (name, sku) => {
              const isMulti =
                name.includes("3 month") ||
                name.includes("6 month") ||
                name.includes("12 month") ||
                name.includes("1 year");
              if (isMulti) return false;
              return (
                sku.includes("cr1") ||
                sku.includes("-cr1") ||
                name.includes("monthly") ||
                (name.includes("month") &&
                  !name.includes("3") &&
                  !name.includes("6") &&
                  !name.includes("12"))
              );
            }),
          ) || null;
      }
      return product;
    }
    default:
      return null;
  }
}

export function getCatalogSavingsVsMonthly(
  medicationProducts: any[],
  planType: string,
): number | null {
  if (planType === "monthly") return null;
  const prepaid = getProductByPlanmedberri(medicationProducts, planType);
  const monthly = getProductByPlanmedberri(medicationProducts, "monthly");
  if (!prepaid || !monthly) return null;
  const months = planMonths(planType);
  const baseline = parseProductPrice(monthly.price) * months;
  const diff = baseline - parseProductPrice(prepaid.price);
  return diff > 0 ? diff : null;
}

export function createOrderCardType(cardNoDigits: string): string {
  const d = cardNoDigits.replace(/\D/g, "");
  if (d.startsWith("4")) return "visa";
  if (d.startsWith("5")) return "mastercard";
  if (d.startsWith("6")) return "discover";
  if (d.startsWith("3")) return "american express";
  return "visa";
}

export function unwrapJsonValue(data: unknown): unknown {
  let v: unknown = data;
  for (let i = 0; i < 3; i++) {
    if (typeof v !== "string") break;
    const s = v.trim();
    if (!s || (!s.startsWith("[") && !s.startsWith("{"))) break;
    try {
      v = JSON.parse(s) as unknown;
    } catch {
      break;
    }
  }
  return v;
}

/** impact.com line-item category for WL checkout (GLP-1 + anti-aging catalog). */
export function getProductCategoryForTracking(
  medicationType: string,
  product?: {
    category_name?: string;
    product_category?: string;
  } | null,
): string {
  const fromApi =
    product?.category_name?.trim() || product?.product_category?.trim();
  if (fromApi) return fromApi;
  if (medicationType === "semaglutide" || medicationType === "tirzepatide") {
    return "Weight Loss";
  }
  const catalog = productCatalog[medicationType as keyof typeof productCatalog] as
    | { name?: string }
    | undefined;
  return catalog?.name || "Product";
}

export function parseCreateOrderResponse(data: unknown): {
  status: number;
  order_id?: string;
  message?: string;
} | null {
  const unwrapped = unwrapJsonValue(data);
  let row: unknown = unwrapped;
  if (Array.isArray(unwrapped)) row = unwrapped[0];
  if (!row || typeof row !== "object") return null;
  const o = row as Record<string, unknown>;
  const status = Number(o.status);
  if (!Number.isFinite(status)) return null;
  const order_id =
    o.order_id !== undefined && o.order_id !== null ? String(o.order_id) : undefined;
  const message =
    o.message !== undefined && o.message !== null ? String(o.message) : undefined;
  return { status, order_id, message };
}
