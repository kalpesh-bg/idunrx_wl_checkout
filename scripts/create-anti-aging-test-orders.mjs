/**
 * Creates one test order per anti-aging product (excludes semaglutide, tirzepatide, sermorelin).
 * Usage: node scripts/create-anti-aging-test-orders.mjs
 */

import axios from "axios";

const BASE = "https://panel.whitelabelmd.com/idunrx/api";

/** Products to test — sermorelin excluded per request */
const PRODUCTS = [
  { key: "b12", apiName: "b12" },
  { key: "metformin", apiName: "Metformin" },
  { key: "glutathione", apiName: "Glutathione" },
  { key: "sirolimus", apiName: "Sirolimus" },
  { key: "nad-nasal", apiName: "NAD Nasal" },
  { key: "nad-injection", apiName: "NAD Injection" },
  { key: "pt-141", apiName: "PT-141" },
  { key: "ldn", apiName: "LDN" },
];

const DUMMY = {
  firstName: "Test",
  lastName: "AntiAging",
  email: "test.antiaging+orders@example.com",
  phone: "5555550100",
  address: "123 Test Street",
  city: "Los Angeles",
  state: "CA",
  zip: "90001",
  cardHolder: "Test AntiAging",
  cardNo: "1444444444444440",
  exMonth: "12",
  exYear: "30",
  cvc: "123",
  startUrl: "https://checkout.medberri.com/wl_checkout/?product=test-script",
};

function parsePrice(raw) {
  const n = parseFloat(String(raw ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function pickMonthlyProduct(products) {
  if (!products?.length) return null;
  const byMonth = (name) => {
    const m = String(name).match(/\b1\s*month\b/i);
    return !!m;
  };
  const monthly = products.find((p) => byMonth(p.product_name));
  if (monthly) return monthly;
  const sorted = [...products].sort(
    (a, b) => parsePrice(a.price) - parsePrice(b.price),
  );
  return sorted[0] ?? null;
}

function parseCreateOrderResponse(data) {
  let v = data;
  for (let i = 0; i < 3; i++) {
    if (typeof v !== "string") break;
    const s = v.trim();
    if (!s.startsWith("{") && !s.startsWith("[")) break;
    try {
      v = JSON.parse(s);
    } catch {
      break;
    }
  }
  const row = Array.isArray(v) ? v[0] : v;
  if (!row || typeof row !== "object") return null;
  return {
    status: Number(row.status),
    order_id: row.order_id != null ? String(row.order_id) : undefined,
    message: row.message != null ? String(row.message) : undefined,
  };
}

async function fetchProducts(apiName) {
  const url = `${BASE}/get_anti_aging/${encodeURIComponent(apiName)}`;
  const res = await axios.get(url, { timeout: 30000 });
  if (Number(res.data?.status) !== 1 || !Array.isArray(res.data?.data)) {
    throw new Error(res.data?.message || "Failed to load products");
  }
  return res.data.data;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function createOrder(product, label) {
  const price = parsePrice(product.price);
  const form = new FormData();
  form.append("billingSameAsShipping", "YES");
  form.append("email", DUMMY.email);
  form.append("first_name", DUMMY.firstName);
  form.append("last_name", DUMMY.lastName);
  form.append("phone", DUMMY.phone);
  form.append("address", DUMMY.address);
  form.append("city_name", DUMMY.city);
  form.append("state_name", DUMMY.state);
  form.append("zip_code", DUMMY.zip);
  form.append("card_type", "visa");
  form.append("card_no", DUMMY.cardNo);
  form.append("ex_month", DUMMY.exMonth);
  form.append("ex_year", DUMMY.exYear);
  form.append("cvv_no", DUMMY.cvc);
  form.append("card_holder_name", DUMMY.cardHolder);
  form.append("start_url", DUMMY.startUrl);
  form.append("contact_details_id", "");
  form.append("promo_codes", "");
  form.append("campaign_id", "");
  form.append("product_id[]", String(product.product_id));
  form.append("product_price[]", String(price));
  form.append("original_price[]", String(price));
  form.append("gateway_id[]", "1");
  form.append("billing_model_id[]", "3");
  form.append("promoCodes[]", "0");
  form.append("qty[]", "1");

  const res = await axios.post(`${BASE}/createOrder_test`, form, {
    timeout: 60000,
    maxBodyLength: Infinity,
  });

  const parsed = parseCreateOrderResponse(res.data);
  return { label, product, parsed, raw: res.data };
}

async function main() {
  console.log("Creating test orders for anti-aging products...\n");
  const results = [];

  for (const { key, apiName } of PRODUCTS) {
    const label = `${key} (${apiName})`;
    try {
      const catalog = await fetchProducts(apiName);
      const product = pickMonthlyProduct(catalog);
      if (!product) {
        results.push({ key, apiName, ok: false, error: "No product found in catalog" });
        console.log(`✗ ${label}: no products`);
        continue;
      }

      let parsed;
      let raw;
      for (let attempt = 1; attempt <= 3; attempt++) {
        ({ parsed, raw } = await createOrder(product, label));
        if (parsed?.status === 1 && parsed.order_id) break;
        if (attempt < 3) await sleep(2000);
      }

      if (parsed?.status === 1 && parsed.order_id) {
        results.push({
          key,
          apiName,
          ok: true,
          order_id: parsed.order_id,
          product_id: product.product_id,
          product_name: product.product_name,
          price: product.price,
          sku: product.sku,
        });
        console.log(`✓ ${label}`);
        console.log(`  order_id: ${parsed.order_id}`);
        console.log(`  product: ${product.product_name} ($${product.price})\n`);
      } else {
        results.push({
          key,
          apiName,
          ok: false,
          error: parsed?.message || "Order failed",
          product_id: product.product_id,
          product_name: product.product_name,
          raw,
        });
        console.log(`✗ ${label}: ${parsed?.message || "failed"}`);
        console.log(`  raw: ${JSON.stringify(raw).slice(0, 200)}\n`);
      }
    } catch (err) {
      const msg = err.response?.data
        ? JSON.stringify(err.response.data).slice(0, 300)
        : err.message;
      results.push({ key, apiName, ok: false, error: msg });
      console.log(`✗ ${label}: ${msg}\n`);
    }

    await sleep(1500);
  }

  console.log("\n========== SUMMARY ==========\n");
  const successes = results.filter((r) => r.ok);
  const failures = results.filter((r) => !r.ok);

  if (successes.length) {
    console.log("Order IDs to share with dev:\n");
    for (const r of successes) {
      console.log(`${r.key.padEnd(16)} order_id=${r.order_id}  (${r.product_name})`);
    }
  }

  if (failures.length) {
    console.log("\nFailed:\n");
    for (const r of failures) {
      console.log(`${r.key.padEnd(16)} ${r.error}`);
    }
  }

  console.log(`\n${successes.length}/${results.length} orders created.`);
  process.exit(failures.length ? 1 : 0);
}

main();
