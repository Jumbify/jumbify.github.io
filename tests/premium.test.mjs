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
const { Access, browser, account, paid, networkKey } = await import(
  "../premium.mjs"
);
const { default: worker } = await import("../party.mjs");
hook.deregister();

function fixture() {
  const objects = new Map();
  const env = {
    STRIPE_SECRET_KEY: "rk_test_fixture",
    STRIPE_WEBHOOK_SECRET: "whsec_fixture",
    PARTY_PRICE_ID: "price_fixture",
    ACCESS: {
      idFromName: (name) => name,
      getByName(name) {
        if (!objects.has(name)) {
          const db = new Map();
          let pending = Promise.resolve();
          objects.set(
            name,
            new Access(
              {
                blockConcurrencyWhile: (f) => {
                  pending = pending.then(f);
                  return pending;
                },
                storage: {
                  setAlarm: (at) => db.set("alarm", at),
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
  assert.equal((await user.use("a", "wifi")).remaining, 2);
  assert.equal((await user.use("a", "wifi")).remaining, 2);
  assert.equal((await user.use("b", "wifi")).remaining, 1);
  assert.equal((await user.use("c", "wifi")).remaining, 0);
  assert.equal(await user.use("d", "wifi"), null);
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

test("only the edge IP sets the quota, grouping IPv6 privacy addresses by /64", () => {
  const env = fixture();
  const key = (ip) =>
    networkKey(
      post("create", {
        "CF-Connecting-IP": ip,
        "X-Forwarded-For": "192.0.2.123",
      }),
      env,
    );
  assert.equal(
    networkKey(post("create", { "X-Forwarded-For": "192.0.2.123" }), env),
    null,
  );
  assert.equal(key("2001:db8::f"), key("2001:0db8:0:0:abcd:1:2:3"));
  assert.notEqual(key("2001:db8::f"), key("2001:db8:0:1::f"));
  assert.notEqual(key("192.0.2.1"), key("192.0.2.2"));
});

test("the sixth simultaneous start wins and denied browsers retain their plays", async () => {
  const env = fixture();
  const hosts = Array.from({ length: 9 }, (_, i) => account(env, String(i)));
  const starts = await Promise.all(
    hosts.map((host, i) => host.use("match" + i, "wifi")),
  );
  const denied = starts.filter((result) => result.network.blocked);
  assert.equal(denied.length, 3);
  assert(denied.every((result) => result.remaining === 3));
  const last = hosts[starts.findIndex((result) => result.network.blocked)];
  assert.equal((await last.status()).remaining, 3);
  assert.equal((await last.use("retry", "other")).remaining, 2);
  assert.deepEqual(await last.use("missing", null), { unavailable: true });
  assert.equal((await last.status()).remaining, 2);
});

test("one start rolls off at exactly 24 hours without resetting browser limits", async (t) => {
  const env = fixture();
  const day = 86400000;
  const start = Date.now();
  let now = start;
  t.mock.method(Date, "now", () => now);
  const first = account(env, "a"),
    second = account(env, "b"),
    third = account(env, "c");
  for (const host of [first, second]) {
    for (let i = 0; i < 3; i++) {
      await host.use(String(now), "wifi");
      now += 60000;
    }
  }
  const ledger = env.ACCESS.getByName("quota:wifi");
  assert.equal((await ledger.windowStatus(String(start))).blocked, false);
  now = start + day - 1;
  const result = await third.use("seven", "wifi");
  assert.equal(result.network.retryAt, start + day);
  assert.equal(result.remaining, 3);
  now++;
  assert.equal(await first.use("four", "wifi"), null);
  assert.equal((await third.use("seven", "wifi")).remaining, 2);
  assert.equal(
    (await third.use("eight", "wifi")).network.retryAt,
    start + day + 60000,
  );
  await ledger.alarm();
  assert.equal((await ledger.windowStatus()).left, 0);
  now += day;
  await ledger.alarm();
  assert.equal((await ledger.windowStatus()).left, 6);
  assert.equal((await third.status()).remaining, 2);
});
