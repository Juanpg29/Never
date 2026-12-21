// node --test   (Stripe simulado: no hace llamadas reales)
import test from "node:test";
import assert from "node:assert/strict";
import worker from "../public/_worker.js";

const TEST = { STRIPE_SECRET_KEY: "sk_test_x", STRIPE_PUBLISHABLE_KEY: "pk_test_x" };
const LIVE = { STRIPE_SECRET_KEY: "rk_live_x", STRIPE_PUBLISHABLE_KEY: "pk_live_x" };
let calls = [], reply;
globalThis.fetch = async (url, init) => {
  calls.push({ url, init, form: new URLSearchParams(init.body) });
  return new Response(JSON.stringify(reply.body), { status: reply.status ?? 200 });
};
console.error = () => {};
const post = (body, env = TEST, origin = "https://b.test") => {
  calls = []; reply = { body: { id: "cs_test_1", client_secret: "cs_secret" } };
  return worker.fetch(new Request("https://b.test/api/checkout", {
    method: "POST", headers: { Origin: origin }, body: JSON.stringify(body) }), env);
};
const order = (id, r) => { calls = []; reply = r; return worker.fetch(new Request("https://b.test/api/order?id=" + id), TEST); };

test("crea la sesión con lo acordado", async () => {
  const res = await post({ quantity: 3, lang: "es" });
  assert.deepEqual(await res.json(), { id: "cs_test_1", clientSecret: "cs_secret", publishableKey: "pk_test_x" });
  const f = Object.fromEntries(calls[0].form);
  assert.equal(f.ui_mode, "embedded_page");
  assert.equal(f["line_items[0][quantity]"], "3");
  assert.equal(f["line_items[0][adjustable_quantity][maximum]"], "5");
  assert.equal(f["line_items[0][price_data][unit_amount]"], "3297");
  assert.equal(f["shipping_address_collection[allowed_countries][0]"], "US");
  assert.equal(f["shipping_address_collection[allowed_countries][1]"], "PR");
  assert.equal(f["shipping_options[0][shipping_rate_data][fixed_amount][amount]"], "499");
  assert.equal(f["shipping_options[0][shipping_rate_data][tax_code]"], "txcd_92010001");
  assert.equal(f["phone_number_collection[enabled]"], "true");
  assert.equal(f["automatic_tax[enabled]"], "true");
  assert.equal(f["branding_settings[display_name]"], "BrilloYa");
});
test("con claves live usa el precio live", async () => {
  await post({ quantity: 1 }, LIVE);
  assert.equal(calls[0].form.get("line_items[0][price]"), "price_1UpDeWAu3bs8kwP5FO3XzcyW");
  assert.equal(calls[0].form.has("line_items[0][price_data][unit_amount]"), false);
});
test("rechaza cantidades fuera de 1 a 5", async () => {
  for (const quantity of [0, 6, 1.5, "2", -1, null]) {
    assert.equal((await post({ quantity })).status, 400);
    assert.equal(calls.length, 0);
  }
});
test("rechaza otro origen y claves mezcladas o ausentes", async () => {
  assert.equal((await post({ quantity: 1 }, TEST, "https://otro.test")).status, 403);
  assert.equal((await post({ quantity: 1 }, { ...TEST, STRIPE_PUBLISHABLE_KEY: "pk_live_x" })).status, 500);
  assert.equal((await post({ quantity: 1 }, {})).status, 500);
  assert.equal(calls.length, 0);
});
test("la orden no expone datos personales ni ventas de otra tienda", async () => {
  const body = { metadata: { store: "brilloya" }, status: "complete", payment_status: "paid", amount_subtotal: 6594,
    amount_total: 7093, total_details: { amount_shipping: 499, amount_tax: 0 }, line_items: { data: [{ quantity: 2 }] },
    customer_details: { email: "a@b.c" } };
  assert.deepEqual(await (await order("cs_test_1", { body })).json(),
    { status: "complete", paid: true, quantity: 2, subtotal: 6594, shipping: 499, tax: 0, total: 7093 });
  assert.equal((await order("cs_test_1", { body: { ...body, metadata: {} } })).status, 404);
  assert.equal((await order("../customers", { body })).status, 400);
  assert.equal(calls.length, 0);
});
test("un error de Stripe no se filtra al cliente", async () => {
  const res = await order("cs_test_1", { status: 401, body: { error: { type: "auth", message: "sk_test_x" } } });
  assert.equal(res.status, 502);
  assert.deepEqual(await res.json(), { error: "stripe" });
});
