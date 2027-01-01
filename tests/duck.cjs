// Plays Odd Duck the way people do: watch the TV, steer from the phones.
const { chromium } = require("playwright");
const { host, finished } = require("./lobby.cjs");
const assert = require("node:assert/strict");
const shots = process.env.SHOTS;

// A device without WebGL 2, which gets the flat pool.
function plain() {
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    return kind === "webgl2" ? null : get.call(this, kind, ...rest);
  };
}

// Keeps the socket, so later rounds can be skipped with a report.
function tap() {
  const Socket = window.WebSocket;
  window.WebSocket = class extends Socket {
    constructor(url) {
      super(url);
      window.socket = this;
    }
  };
}
// Each phone's map shows that player's own duck, and nobody else's.
const own = (phone) => phone.getAttribute(".od-ask [data-own]", "data-duck");
async function pick(phone, id) {
  await phone.locator(`.od-ask [data-duck="${id}"] circle`).click({ force: true });
  await phone.click("#accuse:enabled");
}
const visible = (page, all) =>
  page.evaluate((all) => all.filter((s) => {
    const r = document.querySelector(s).getBoundingClientRect();
    return r.top < 0 || r.bottom > innerHeight + 1 || r.left < -1 || r.right > innerWidth + 1 || r.width < 20;
  }), all);

async function stick(phone, x, y) {
  const box = await phone.locator("#stick").boundingBox();
  const at = [box.x + box.width * (0.5 + 0.42 * x), box.y + box.height * (0.5 + 0.42 * y)];
  if (!phone.held) {
    await phone.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await phone.mouse.down();
    phone.held = true;
  }
  await phone.mouse.move(...at);
}
async function release(phone) {
  if (phone.held) await phone.mouse.up();
  phone.held = false;
}

(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=" + (process.platform === "darwin" ? "metal" : "swiftshader"), "--enable-gpu", "--ignore-gpu-blocklist"] });
  const errors = [];
  try {
    const open = async (viewport, extra = {}) => {
      const page = await browser.newPage({ viewport, ...extra });
      page.setDefaultTimeout(15000);
      page.on("pageerror", (e) => errors.push(e.message));
      return page;
    };
    const shot = async (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
    const tv = await open({ width: 1280, height: 720 });
    await tv.addInitScript(tap);
    const phones = [
      await open({ width: 390, height: 780 }, { hasTouch: true }),
      await open({ width: 320, height: 568 }, { hasTouch: true }),
      await open({ width: 667, height: 375 }, { hasTouch: true }),
    ];
    const [a, b, c] = phones;
    await b.addInitScript(() => (window.RTCPeerConnection = undefined));
    await tv.goto(process.argv[2] + "/partygames/odd-duck");
    await host(tv, "duck");
    for (const [i, name] of ["Berry", "Sky", "W".repeat(16)].entries()) {
      await phones[i].goto(tv.url());
      await phones[i].fill("#name", name);
      await phones[i].click("#join button");
      await phones[i].waitForSelector("#room .person");
    }
    await tv.waitForSelector(".person:nth-child(3)");
    await tv.waitForTimeout(500);
    await shot(tv, "lobby");
    await tv.click("#start");
    await tv.click("#skipTutorial");

    // Round 1, played through: swim, freeze, guess, reveal.
    await tv.waitForSelector(".od-stage .od-view");
    await Promise.all(phones.map((p) => p.waitForSelector('.od-phone[data-stage="0"]')));
    await a.waitForFunction(() => /You start in the (top|bottom) (left|right)/.test(document.querySelector(".od-phone > p").textContent));
    for (const p of phones) assert.deepEqual(await visible(p, [".od-task", "#stick", ".od-phone > p"]), [], "controls are cut off");
    const spare = await tv.evaluate(() => [
      document.documentElement.scrollWidth - innerWidth,
      document.documentElement.scrollHeight - innerHeight,
    ]);
    assert(spare[0] <= 0 && spare[1] <= 0, "TV scrolls: " + spare);
    await a.waitForSelector('.od-phone[data-stage="1"]');
    assert((await tv.locator(".od-wanted li").count()) >= 1);
    for (const p of phones) {
      const task = await p.innerText(".od-task p");
      assert((await tv.locator(".od-wanted li", { hasText: task }).count()) === 1, "the TV lists " + task);
    }
    // Spinning is a task anyone can do without watching, so try it on them all.
    for (let i = 0; i < 40; i++) for (const p of phones) await stick(p, Math.cos(i * 0.9), Math.sin(i * 0.9));
    await shot(tv, "swim");
    for (const [i, p] of phones.entries()) await shot(p, "phone" + i);
    for (const p of phones) await release(p);
    await Promise.all(phones.map((p) => p.waitForSelector(".od-ask:not([hidden]) svg", { timeout: 40000 })));
    await tv.waitForTimeout(300);
    await shot(tv, "freeze");
    for (const [i, p] of phones.entries()) {
      await shot(p, "ask" + i);
      assert.deepEqual(await visible(p, [".od-ask h2", ".od-ask svg", "#accuse", "#skip", ".od-stakes"]), [], "the map is cut off");
      assert(await p.isDisabled("#accuse"));
    }
    const ids = await Promise.all(phones.map(own));
    assert.equal(new Set(ids).size, 3);
    const other = await a.evaluate((ids) => [...document.querySelectorAll("[data-duck]")].map((g) => g.dataset.duck).find((id) => !ids.includes(id)), ids);
    await pick(a, ids[1]);
    await shot(a, "picked");
    await tv.getByText("1 of 3 ready").waitFor();
    // A reload keeps the guess it already made.
    await a.reload();
    await a.waitForSelector(".od-ask .od-locked");
    assert.match(await a.innerText("#accuse"), new RegExp("You picked " + (+ids[1] + 1) + "$"));
    await pick(c, other);
    await b.click("#skip");
    await tv.waitForSelector(".od-call:not(:empty)");
    await tv.waitForTimeout(850);
    await shot(tv, "accuse");
    await tv.waitForTimeout(1300);
    await shot(tv, "verdict");
    await tv.waitForSelector(".od-names .out");
    assert.match(await tv.innerText(".od-names .out"), /Sky/);
    await tv.waitForTimeout(700);
    await shot(tv, "found");
    assert.equal(await tv.locator(".od-call").first().innerText(), "+2");
    await b.waitForSelector(".od-found");
    console.log("Freeze, guess and reveal");

    // Found players still get a guess at the next freeze.
    await Promise.all(phones.map((p) => p.waitForSelector('.od-phone[data-stage="1"]')));
    await tv.waitForTimeout(1200);
    await shot(b, "phone-found");
    await b.waitForSelector(".od-ask:not([hidden]) svg", { timeout: 40000 });
    assert.equal(await b.locator("[data-who]").count(), 1);
    await pick(b, ids[0]);
    for (const p of [a, c]) await p.click("#skip");
    await tv.waitForFunction(() => document.querySelectorAll(".od-names .out").length === 2);
    for (const p of phones) await p.waitForSelector(".od-ask:not([hidden]) svg", { timeout: 40000 });
    for (const p of phones) await p.click("#skip");
    await tv.waitForTimeout(3600);
    await shot(tv, "reveal");
    await tv.waitForSelector(".od-results");
    const story = await tv.innerText(".od-story");
    assert.match(story, /Berry found Sky/);
    assert.match(story, /Sky found Berry/);
    assert.match(await c.innerText(".od-story"), /Nobody found you: \+2/);
    assert.match(await c.innerText(".od-story"), /1 wrong guess: −1/);
    await tv.waitForTimeout(2200);
    await shot(tv, "results");
    for (const [i, p] of phones.entries()) await shot(p, "results" + i);
    for (const p of phones) assert(await p.evaluate(() => [...document.querySelectorAll(".standings b")].every((b) => b.getBoundingClientRect().right <= innerWidth)), "a score is off screen");
    console.log("Round finished");

    // Skip to the end. The room still checks and scores every report.
    await tv.evaluate(() => {
      socket.addEventListener("message", (e) => {
        const { turn, phase } = JSON.parse(e.data);
        if (phase) window.turn = turn;
      });
    });
    for (let round = 2; round <= 3; round++) {
      await tv.waitForSelector(".od-stage .od-view");
      assert.match(await tv.innerText(".od-stage small"), new RegExp(`Round ${round} of 3`));
      await tv.evaluate(() => socket.send(JSON.stringify({ type: "finish", tasks: [0, 3, 0], hits: [[], [0, 2], []], wrong: [0, 0, 0], turn: window.turn })));
      await tv.waitForSelector(".od-results");
      assert.match(await tv.innerText(".od-results h2"), round < 3 ? /Sky had the best round!/ : /Sky wins!/);
    }
    await tv.waitForTimeout(1600);
    await finished(tv, "duck");
    await shot(tv, "final");
    await shot(b, "phone-final");
    for (const [width, height] of [[1920, 1080], [3840, 2160], [1024, 768]]) {
      await tv.setViewportSize({ width, height });
      assert(await tv.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth), "final overflows at " + width);
    }
    await tv.click("#reset");
    await tv.waitForSelector("#start");
    await Promise.all([tv, ...phones].map((p) => p.close()));
    console.log("Match finished");

    // Phones only, upright and sideways, with the pool on every phone.
    const owner = await open({ width: 390, height: 780 }, { hasTouch: true });
    const guest = await open({ width: 667, height: 375 }, { hasTouch: true });
    const small = await open({ width: 320, height: 568 }, { hasTouch: true });
    await owner.goto(process.argv[2] + "/partygames/odd-duck");
    await host(owner, "duck", "Berry");
    for (const [p, name] of [[guest, "Sky"], [small, "Lou"]]) {
      await p.goto(owner.url());
      await p.fill("#name", name);
      await p.click("#join button");
      await p.waitForSelector("#room .person");
    }
    await owner.waitForSelector(".person:nth-child(3)");
    await owner.click("#start");
    await owner.click("#skipTutorial");
    for (const p of [owner, guest, small]) {
      await p.waitForSelector('.od-handheld[data-stage="1"]');
      if (shots) await shot(p, "small" + [owner, guest, small].indexOf(p));
      const cut = await p.evaluate(() =>
        [".od-handheld .od-view", ".od-task", "#stick", ".od-phone > p"].filter((s) => {
          const r = document.querySelector(s).getBoundingClientRect();
          return r.top < 0 || r.bottom > innerHeight + 1 || r.left < -1 || r.right > innerWidth + 1 || r.width < 40;
        }),
      );
      assert.deepEqual(cut, [], "handheld controls are cut off");
      assert.match(await p.innerText(".od-phone > p"), /Look (top|bottom) (left|right).*Wiggle/);
    }
    // Every phone draws its own 3D pool, and it keeps moving.
    for (const p of [owner, guest, small]) {
      const pool = p.locator("canvas.od-water");
      await pool.waitFor();
      const one = await p.locator(".od-view").screenshot();
      await p.waitForTimeout(300);
      const two = await p.locator(".od-view").screenshot();
      assert(one.length > 40000, "the pool is blank");
      assert(!one.equals(two), "the pool is still");
    }
    for (const p of [owner, guest, small]) await p.waitForSelector(".od-ask:not([hidden]) svg", { timeout: 40000 });
    await shot(guest, "handheld-ask");
    for (const p of [owner, guest, small]) assert.deepEqual(await visible(p, [".od-ask svg", "#accuse", ".od-stakes"]), []);
    const target = await own(guest);
    await pick(owner, target);
    await pick(small, target);
    await guest.click("#skip");
    await guest.waitForSelector(".od-found");
    await owner.waitForTimeout(700);
    await shot(owner, "handheld0");
    await shot(guest, "handheld1");
    await shot(small, "handheld2");
    owner.once("dialog", (d) => d.accept());
    await owner.click("#reset");
    await owner.waitForSelector("#start");

    // Losing the graphics card mid-round rebuilds the 3D pool.
    const screen = await open({ width: 1920, height: 1080 });
    await screen.goto(process.argv[2] + "/partygames/odd-duck");
    await host(screen, "duck");
    for (const [i, p] of [owner, guest].entries()) {
      await p.goto(screen.url());
      await p.fill("#name", "Player " + i);
      await p.click("#join button");
      await p.waitForSelector("#room .person");
    }
    await screen.waitForSelector(".person:nth-child(2)");
    // Both phones have seen the tutorial, so the round starts right away.
    await screen.click("#start");
    await screen.waitForSelector(".od-stage canvas.od-water");
    await screen.waitForTimeout(7000);
    await shot(screen, "tv3d");
    const [first, second] = [owner, guest];
    for (const p of [first, second]) await p.waitForSelector(".od-ask:not([hidden]) svg", { timeout: 40000 });
    await shot(screen, "tv3d-freeze");
    await pick(first, await own(second));
    await second.click("#skip");
    await screen.waitForTimeout(1500);
    await shot(screen, "tv3d-accuse");
    await screen.waitForSelector(".od-names .out");
    await screen.waitForTimeout(350);
    await shot(screen, "tv3d-found");
    await second.waitForSelector('.od-phone[data-stage="1"]');
    const flat = () => screen.evaluate(() => document.querySelector(".od-view canvas").getContext("2d").getImageData(1040, 9, 1, 1).data[3]);
    assert.equal(await flat(), 0);
    await screen.evaluate(() => document.querySelector(".od-water").getContext("webgl2").getExtension("WEBGL_lose_context").loseContext());
    await screen.waitForTimeout(1500);
    assert.equal(await flat(), 0);
    assert.equal(await screen.locator("canvas.od-water").count(), 1, "the 3D pool comes back");
    await shot(screen, "tv3d-again");
    // Only a browser with no WebGL 2 sees the flat pool.
    await screen.addInitScript(plain);
    await screen.reload();
    await screen.waitForSelector(".od-names .out");
    await screen.waitForSelector(".od-stage .od-view");
    await screen.waitForTimeout(500);
    assert.equal(await screen.locator("canvas.od-water").count(), 0);
    assert.equal(await flat(), 255);
    assert.deepEqual(errors, []);
    console.log("Odd Duck passed");
  } finally {
    await browser.close();
  }
})();
