// Backend de BrilloYa (Cloudflare Pages, modo avanzado).
// Variables, por entorno (Preview = prueba, Production = live):
//   STRIPE_SECRET_KEY       secreto   sk_... o rk_...
//   STRIPE_PUBLISHABLE_KEY  variable  pk_...
//   STRIPE_PRICE_ID         opcional  sustituye el precio de abajo

const API = "https://api.stripe.com/v1";
const API_VERSION = "2026-12-16.endive";
const LIVE_PRICE = "price_1UpDeWAu3bs8kwP5FO3XzcyW"; // $32.97
const MAX_QTY = 5;
const STORE = "brilloya"; // marca las sesiones de esta tienda; la cuenta de Stripe tiene otras ventas

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    try {
      if (url.pathname === "/api/checkout") {
        if (request.method !== "POST") return json({ error: "method" }, 405);
        return await createSession(request, env, url);
      }
      if (url.pathname === "/api/order") {
        if (request.method !== "GET") return json({ error: "method" }, 405);
        return await getOrder(env, url);
      }
      return json({ error: "not_found" }, 404);
    } catch (e) {
      // El detalle va al log de Cloudflare; al cliente solo un código.
      console.error(e.message);
      return json({ error: e.code || "server" }, e.status || 500);
    }
  },
};

async function createSession(request, env, url) {
  if (request.headers.get("Origin") !== url.origin) return json({ error: "origin" }, 403);
  const keys = readKeys(env);
  const body = await request.json().catch(() => null);
  const quantity = body?.quantity;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) {
    return json({ error: "quantity" }, 400);
  }
  const en = body.lang === "en";

  const session = await stripe(keys, "POST", "/checkout/sessions", {
    ui_mode: "embedded_page",
    mode: "payment",
    // Sin métodos que manden al cliente a otra página.
    redirect_on_completion: "never",
    locale: en ? "en" : "es-419",
    line_items: [{
      ...priceFor(env, keys),
      quantity,
      adjustable_quantity: { enabled: true, minimum: 1, maximum: MAX_QTY },
    }],
    shipping_address_collection: { allowed_countries: ["US", "PR"] },
    shipping_options: [{
      shipping_rate_data: {
        type: "fixed_amount",
        display_name: en ? "Shipping" : "Envío",
        fixed_amount: { amount: 499, currency: "usd" },
        tax_behavior: "exclusive",
        tax_code: "txcd_92010001",
      },
    }],
    phone_number_collection: { enabled: true },
    automatic_tax: { enabled: true },
    branding_settings: { display_name: "BrilloYa" },
    metadata: { store: STORE },
    payment_intent_data: { metadata: { store: STORE } },
  });

  return json({
    id: session.id,
    clientSecret: session.client_secret,
    publishableKey: keys.publishable,
  });
}

async function getOrder(env, url) {
  const id = url.searchParams.get("id") || "";
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(id)) return json({ error: "id" }, 400);
  const s = await stripe(readKeys(env), "GET", `/checkout/sessions/${id}?expand[]=line_items`);
  if (s.metadata?.store !== STORE) return json({ error: "not_found" }, 404);
  // Solo lo que muestra la confirmación: nada de correo, teléfono ni dirección.
  return json({
    status: s.status,
    paid: s.payment_status === "paid",
    quantity: s.line_items?.data?.[0]?.quantity ?? null,
    subtotal: s.amount_subtotal,
    shipping: s.total_details?.amount_shipping ?? 0,
    tax: s.total_details?.amount_tax ?? 0,
    total: s.amount_total,
  });
}

// Con claves de prueba el precio live no existe, así que se usa uno equivalente en línea.
function priceFor(env, keys) {
  if (env.STRIPE_PRICE_ID) return { price: env.STRIPE_PRICE_ID };
  if (keys.mode === "live") return { price: LIVE_PRICE };
  return {
    price_data: {
      currency: "usd",
      unit_amount: 3297,
      tax_behavior: "exclusive",
      product_data: { name: "BrilloYa – Cepillo giratorio eléctrico", tax_code: "txcd_99999999" },
    },
  };
}

function readKeys(env) {
  const secret = (env.STRIPE_SECRET_KEY || "").trim();
  const publishable = (env.STRIPE_PUBLISHABLE_KEY || "").trim();
  const mode = secret.match(/^(?:sk|rk)_(test|live)_/)?.[1];
  if (!mode || !publishable.startsWith(`pk_${mode}_`)) {
    throw fail("config", 500, "Faltan las claves de Stripe, o una es de prueba y la otra live");
  }
  return { secret, publishable, mode };
}

async function stripe(keys, method, path, params) {
  const res = await fetch(API + path, {
    method,
    headers: {
      Authorization: `Bearer ${keys.secret}`,
      "Stripe-Version": API_VERSION,
      ...(params && { "Content-Type": "application/x-www-form-urlencoded" }),
    },
    body: params && encode(params).toString(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = data.error || {};
    if (res.status === 404) throw fail("not_found", 404, "Sesión no encontrada");
    throw fail("stripe", 502, `Stripe ${res.status} ${e.type || ""} ${e.code || ""} ${e.param || ""}`);
  }
  return data;
}

// { a: { b: [1] } } -> a[b][0]=1
function encode(value, key = "", out = new URLSearchParams()) {
  if (value !== null && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) encode(v, key ? `${key}[${k}]` : k, out);
  } else if (value !== undefined) {
    out.append(key, String(value));
  }
  return out;
}

function fail(code, status, message) {
  return Object.assign(new Error(message), { code, status });
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
