import { DurableObject } from "cloudflare:workers";
import Stripe from "stripe";

const product = "party-lifetime-v1";
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
export function enabled(env) {
  return !!(
    env?.STRIPE_SECRET_KEY &&
    env.STRIPE_WEBHOOK_SECRET &&
    /^price_[a-zA-Z0-9]+$/.test(env.PARTY_PRICE_ID)
  );
}
export async function browser(req) {
  const id = req.headers
    .get("cookie")
    ?.match(/(?:^|; *)__Host-party=([^;]+)/)?.[1];
  if (!uuid.test(id)) return null;
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(id),
  );
  return Array.from(new Uint8Array(hash), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
export function account(env, id) {
  return env.ACCESS.getByName("browser:" + id);
}
function stripe(env) {
  return new Stripe(env.STRIPE_SECRET_KEY, {
    httpClient: Stripe.createFetchHttpClient(),
  });
}
function valid(env, session) {
  return (
    session.metadata?.product === product &&
    session.mode === "payment" &&
    session.managed_payments?.enabled &&
    session.currency === "usd" &&
    session.amount_subtotal === 799 &&
    session.livemode === /^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY)
  );
}
export function paid(env, session) {
  return !!(
    valid(env, session) &&
    session.status === "complete" &&
    session.payment_status === "paid" &&
    session.payment_intent &&
    session.amount_total >= 799 &&
    session.automatic_tax?.status === "complete"
  );
}

const day = 24 * 60 * 60 * 1000;

// Use only the edge-provided address. IPv6 privacy addresses on one /64
// share a budget. Never persist the address in a room or send it to clients.
export function networkKey(req, env) {
  let ip = req.headers.get("CF-Connecting-IP");
  if (!ip) return null;
  if (ip.includes(":")) {
    const [head, tail] = ip.split("::");
    const left = head ? head.split(":") : [];
    const right = tail ? tail.split(":") : [];
    const groups = [
      ...left,
      ...Array(8 - left.length - right.length).fill("0"),
      ...right,
    ];
    ip = groups
      .slice(0, 4)
      .map((part) => parseInt(part, 16).toString(16))
      .join(":");
  }
  return env.ACCESS.idFromName("network:" + ip).toString();
}

export async function networkStatus(env, key) {
  return key ? env.ACCESS.getByName("quota:" + key).windowStatus() : null;
}

// Separate browser, private restore code and payment records. A refund
// invalidates all restored copies, even when events arrive out of order.
export class Access extends DurableObject {
  // One serialized ledger per network. Replaying the same room match
  // after an interrupted browser write must not reserve another slot.
  async windowStatus(match) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const now = Date.now();
      const starts = ((await this.ctx.storage.get("starts")) ?? []).filter(
        (entry) => entry.at > now - day,
      );
      const fresh = match && !starts.some((entry) => entry.match === match);
      const blocked = !!fresh && starts.length >= 6;
      if (fresh && !blocked) {
        starts.push({ match, at: now });
        await this.ctx.storage.put("starts", starts);
        await this.ctx.storage.setAlarm(now + day);
      }
      return {
        blocked,
        left: 6 - starts.length,
        retryAt: starts.length >= 6 ? starts[0].at + day : null,
      };
    });
  }
  async alarm() {
    const starts = await this.ctx.storage.get("starts");
    if (!starts?.length) return;
    const expires = starts.at(-1).at + day;
    if (expires > Date.now()) await this.ctx.storage.setAlarm(expires);
    else await this.ctx.storage.delete("starts");
  }
  async use(match, key) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const games = (await this.ctx.storage.get("games")) ?? [];
      if (games.includes(match)) return { remaining: 3 - games.length };
      if (games.length >= 3) return null;
      if (!key) return { unavailable: true };
      const network = await this.env.ACCESS.getByName(
        "quota:" + key,
      ).windowStatus(match);
      if (!network.blocked) {
        games.push(match);
        await this.ctx.storage.put("games", games);
      }
      return { remaining: 3 - games.length, network };
    });
  }
  async bind(intent) {
    await this.ctx.storage.put("intent", intent);
  }
  async revoke() {
    await this.ctx.storage.put("revoked", true);
  }
  async active() {
    return !(await this.ctx.storage.get("revoked"));
  }
  async licensed() {
    const intent = await this.ctx.storage.get("intent");
    return !!intent && this.env.ACCESS.getByName("payment:" + intent).active();
  }
  async restore(code) {
    if (
      !uuid.test(code) ||
      !(await this.env.ACCESS.getByName("code:" + code).licensed())
    )
      return false;
    await this.ctx.storage.put("license", code);
    return true;
  }
  async status() {
    const code = await this.ctx.storage.get("license");
    const premium =
      !!code && (await this.env.ACCESS.getByName("code:" + code).licensed());
    const games = await this.ctx.storage.get("games");
    return {
      remaining: 3 - (games?.length ?? 0),
      premium,
      code: premium ? code : null,
    };
  }
  async fulfill(session) {
    if (!paid(this.env, session)) return false;
    const order = await this.ctx.storage.get("order");
    if (order?.id !== session.id) return false;
    await this.env.ACCESS.getByName("code:" + order.code).bind(
      session.payment_intent,
    );
    await this.ctx.storage.put({
      license: order.code,
      order: { ...order, paid: true },
    });
    return true;
  }
  async failed(sessionId) {
    const order = await this.ctx.storage.get("order");
    if (order?.id === sessionId && !order.paid)
      await this.ctx.storage.delete("order");
  }
  async checkout(id, back) {
    return this.ctx.blockConcurrencyWhile(async () => {
      try {
        if ((await this.status()).premium) return { refresh: true };
        const api = stripe(this.env).checkout.sessions;
        const order = await this.ctx.storage.get("order");
        if (order && !order.paid) {
          const previous = await api.retrieve(order.id);
          if (previous.status === "open") return { url: previous.url };
          if (previous.status === "complete") {
            if (await this.fulfill(previous)) return { refresh: true };
            return { error: "Payment pending. Check again before paying." };
          }
        }
        const suffix = Array.from(
          crypto.getRandomValues(new Uint8Array(8)),
          (n) => String.fromCharCode(97 + (n % 26)),
        ).join("");
        const session = await api.create({
          mode: "payment",
          managed_payments: { enabled: true },
          integration_identifier: "party_games_" + suffix,
          line_items: [{ price: this.env.PARTY_PRICE_ID, quantity: 1 }],
          metadata: { product, buyer: id },
          success_url: back + "&paid=1",
          cancel_url: back,
        });
        if (
          !valid(this.env, session) ||
          new URL(session.url).origin !== "https://checkout.stripe.com"
        )
          throw Error("Invalid checkout");
        await this.ctx.storage.put("order", {
          id: session.id,
          code: crypto.randomUUID(),
        });
        return { url: session.url };
      } catch {
        return { error: "Checkout unavailable. Please try again later." };
      }
    });
  }
  async confirm() {
    const order = await this.ctx.storage.get("order");
    if (order && !order.paid)
      await this.fulfill(
        await stripe(this.env).checkout.sessions.retrieve(order.id),
      );
    return this.status();
  }
}

export async function webhook(req, env) {
  let event;
  try {
    event = await stripe(env).webhooks.constructEventAsync(
      await req.text(),
      req.headers.get("stripe-signature"),
      env.STRIPE_WEBHOOK_SECRET,
      undefined,
      Stripe.createSubtleCryptoProvider(),
    );
  } catch {
    return new Response(null, { status: 400 });
  }
  const data = event.data.object;
  if (event.livemode !== /^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY))
    return new Response(null, { status: 400 });
  if (
    [
      "checkout.session.completed",
      "checkout.session.async_payment_succeeded",
    ].includes(event.type) &&
    paid(env, data) &&
    /^[a-f0-9]{64}$/.test(data.metadata.buyer)
  ) {
    await account(env, data.metadata.buyer).fulfill(data);
  } else if (
    event.type === "checkout.session.async_payment_failed" &&
    valid(env, data) &&
    /^[a-f0-9]{64}$/.test(data.metadata.buyer)
  ) {
    await account(env, data.metadata.buyer).failed(data.id);
  } else if (
    ((event.type === "charge.refunded" && data.refunded) ||
      event.type === "charge.dispute.created") &&
    data.payment_intent
  ) {
    await env.ACCESS.getByName("payment:" + data.payment_intent).revoke();
  }
  return new Response(null, { status: 204 });
}

export async function accessRequest(req, env) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  const json = (data) => Response.json(data, { headers });
  if (!enabled(env)) return json({ disabled: true });
  const withNetwork = async (status) => {
    if (!status.premium && status.remaining)
      status.network = await networkStatus(env, networkKey(req, env));
    return json(status);
  };
  const id = await browser(req);
  if (!id) {
    headers.set(
      "Set-Cookie",
      "__Host-party=" +
        crypto.randomUUID() +
        "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=34560000",
    );
    return withNetwork({ remaining: 3 });
  }
  const user = account(env, id);
  const { origin, searchParams } = new URL(req.url);
  switch (searchParams.get("action")) {
    case "buy": {
      const room = searchParams.get("room");
      const back =
        origin +
        "/partygames?checkout=1" +
        (/^[A-Z2-9]{5}$/.test(room) ? "&room=" + room : "");
      return json(await user.checkout(id, back));
    }
    case "restore": {
      const code = (await req.text()).trim().toLowerCase();
      if (!(await user.restore(code)))
        return json({ error: "That restore code is invalid or inactive." });
      return withNetwork(await user.status());
    }
    case "confirm":
      return withNetwork(await user.confirm());
    default:
      return withNetwork(await user.status());
  }
}
