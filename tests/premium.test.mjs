import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import Stripe from "stripe";

const hook = registerHooks({
  resolve(id, context, next) {
    return id === "cloudflare:workers"
      ? {
          shortCircuit: true,
          url: "data:text/javascript,export class DurableObject {constructor(ctx,env){this.ctx=ctx;this.env=env}}",
        }
      : next(id, context);
  },
});
const { Access, browser, account, paid } = await import("../premium.mjs");
const { default: worker } = await import("../party.mjs");
hook.deregister();

function fixture() {
  const objects = new Map();
  const env = {
    STRIPE_SECRET_KEY: "rk_test_fixture",
    STRIPE_WEBHOOK_SECRET: "whsec_fixture",
    PARTY_PRICE_ID: "price_fixture",
    ACCESS: {
      getByName(name) {
        if (!objects.has(name)) {
          const db = new Map();
          objects.set(
            name,
            new Access(
              {
                blockConcurrencyWhile: (f) => f(),
                storage: {
                  get: (k) => db.get(k),
                  delete: (k) => db.delete(k),
                  put: (k, v) =>
                    typeof k === "string"
                      ? db.set(k, v)
                      : Object.entries(k).forEach(([key, value]) =>
                          db.set(key, value),
                        ),
                },
              },
              env,
            ),
          );
        }
        return objects.get(name);
      },
    },
  };
  return env;
}
const origin = "https://jumbify.com";
const post = (path, headers, body) =>
  new Request(origin + "/party/" + path, {
    method: "POST",
    headers: { origin, ...headers },
    body,
  });

test("trial belongs to the host browser across rooms and retries", async () => {
  const env = fixture();
  const response = await worker.fetch(post("access"), env);
  const cookie = response.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/);
  const user = account(env, await browser(post("access", { cookie })));
  assert.equal(await user.use("a"), 2);
  assert.equal(await user.use("a"), 2);
  assert.equal(await user.use("b"), 1);
  assert.equal(await user.use("c"), 0);
  assert.equal(await user.use("d"), null);
  assert.equal((await account(env, "guest").status()).remaining, 3);
  assert.equal(
    (
      await worker.fetch(
        post("access", { origin: "https://other.example" }),
        env,
      )
    ).status,
    403,
  );
  assert.deepEqual(await (await worker.fetch(post("access"), {})).json(), {
    disabled: true,
  });
});

const session = {
  id: "cs_test_example",
  mode: "payment",
  currency: "usd",
  livemode: false,
  amount_subtotal: 799,
  amount_total: 850,
  status: "complete",
  payment_status: "paid",
  payment_intent: "pi_example",
  managed_payments: { enabled: true },
  automatic_tax: { status: "complete" },
  metadata: { product: "party-lifetime-v1", buyer: "a".repeat(64) },
};
test("reject unpaid, mismatched, wrong-price and wrong-mode payments", async () => {
  const env = fixture();
  assert(paid(env, session));
  for (const diff of [
    { payment_status: "unpaid" },
    { livemode: true },
    { amount_subtotal: 798 },
    { metadata: {} },
    { currency: "eur" },
    { status: "open" },
    { automatic_tax: null },
    { payment_intent: null },
  ])
    assert.equal(paid(env, { ...session, ...diff }), false);
  const user = account(env, session.metadata.buyer);
  assert.equal(await user.fulfill(session), false);
  assert.equal(await user.restore(crypto.randomUUID()), false);
});

test("Checkout creates the configured offer and signed fulfillment restores and revokes across devices", async (t) => {
  const env = fixture();
  const user = account(env, session.metadata.buyer);
  let params;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    params = new URLSearchParams(options.body);
    return Response.json({
      ...session,
      status: "open",
      payment_status: "unpaid",
      url: "https://checkout.stripe.com/c/pay/example",
    });
  });
  const result = await user.checkout(
    session.metadata.buyer,
    origin + "/partygames?checkout=1",
  );
  assert.equal(result.url, "https://checkout.stripe.com/c/pay/example");
  assert.equal(params.get("line_items[0][price]"), env.PARTY_PRICE_ID);
  assert.equal(params.get("mode"), "payment");
  const event = async (type, object, secret = env.STRIPE_WEBHOOK_SECRET) => {
    const payload = JSON.stringify({ type, livemode: false, data: { object } });
    const signature = Stripe.webhooks.generateTestHeaderString({
      payload,
      secret,
    });
    return (
      await worker.fetch(
        post("webhook", { "stripe-signature": signature }, payload),
        env,
      )
    ).status;
  };
  assert.equal(
    await event("checkout.session.completed", session, "wrong"),
    400,
  );
  assert.equal((await user.status()).premium, false);
  assert.equal(await event("checkout.session.completed", session), 204);
  const { code } = await user.status();
  assert(code);
  const guest = account(env, "second-device");
  assert(await guest.restore(code));
  assert((await guest.status()).premium);
  await event("charge.refunded", {
    payment_intent: session.payment_intent,
    refunded: true,
  });
  await event("checkout.session.async_payment_succeeded", session);
  assert.equal((await guest.status()).premium, false);
  assert.equal((await user.status()).premium, false);
  assert.equal(await guest.restore(code), false);
});
