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

// Notes where each picture lands on the pool, which is all a viewer can see.
function watch() {
  const draw = CanvasRenderingContext2D.prototype.drawImage;
  window.seen = {};
  CanvasRenderingContext2D.prototype.drawImage = function (image, ...rest) {
    if (image.src?.startsWith("data:")) {
      const { e, f } = this.getTransform();
      (window.seen[image.src] ??= []).push([e / 2, f / 2, performance.now()]);
      if (window.seen[image.src].length > 200) window.seen[image.src].splice(0, 100);
    }
    return draw.call(this, image, ...rest);
  };
  const Socket = window.WebSocket;
  window.WebSocket = class extends Socket {
    constructor(url) {
      super(url);
      window.socket = this;
    }
  };
}
// Where the five toys are now. Each has its own picture, drawn once a frame.
const toysOn = (page) =>
  page.evaluate(() => {
    const now = Math.max(...Object.values(seen).flat().map((p) => p[2]));
    return Object.values(seen)
      .map((all) => all.filter((p) => now - p[2] < 8))
      .filter((all) => all.length === 1)
      .map(([[x, y]]) => [x, y]);
  });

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
    await tv.addInitScript(plain);
    await tv.addInitScript(watch);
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

    // Round 1: one phone swims into a corner to be sure where it is, then
    // steers to every toy by dead reckoning.
    await tv.waitForSelector(".od-stage .od-view");
    await Promise.all(phones.map((p) => p.waitForSelector('.od-phone[data-stage="0"]')));
    await a.waitForFunction(() => /You start in the (top|bottom) (left|right)/.test(document.querySelector(".od-phone > p").textContent));
    const corner = await a.innerText(".od-phone > p");
    for (const p of phones) {
      const cut = await p.evaluate(() =>
        [".od-toys", "#stick", "#dash", ".od-phone > p"].filter((s) => {
          const r = document.querySelector(s).getBoundingClientRect();
          return r.top < 0 || r.bottom > innerHeight + 1 || r.left < -1 || r.right > innerWidth + 1;
        }),
      );
      assert.deepEqual(cut, [], "controls are cut off");
      assert(await p.isDisabled("#dash"));
    }
    const spare = await tv.evaluate(() => [
      document.documentElement.scrollWidth - innerWidth,
      document.documentElement.scrollHeight - innerHeight,
    ]);
    assert(spare[0] <= 0 && spare[1] <= 0, "TV scrolls: " + spare);
    // Nothing on the TV gives a player's color away.
    assert.equal(await tv.locator(".od-names .out").count(), 0);
    await a.waitForSelector('.od-phone[data-stage="1"]');
    await tv.waitForTimeout(400);
    await shot(tv, "find");
    const right = /right/.test(corner), low = /bottom/.test(corner);
    await stick(a, right ? 1 : -1, 0);
    await a.waitForSelector('.od-phone[data-stage="2"]');
    await a.waitForTimeout(1500);
    await shot(tv, "go");
    for (const [i, p] of phones.entries()) await shot(p, "phone" + i);
    await stick(a, 0, low ? 1 : -1);
    await a.waitForTimeout(7000);
    await stick(a, right ? 1 : -1, 0);
    await a.waitForTimeout(1500);
    let [x, y] = [right ? 1006 : 34, low ? 766 : 34];
    let left = await toysOn(tv);
    assert.equal(left.length, 5);
    while (left.length && !(await tv.locator(".od-results").count())) {
      left.sort((p, q) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(q[0] - x, q[1] - y));
      const [tx, ty] = left.shift();
      const far = Math.hypot(tx - x, ty - y);
      await stick(a, (tx - x) / far, (ty - y) / far);
      await a.waitForTimeout((far / 74) * 1000);
      [x, y] = [tx, ty];
      if (left.length === 2) {
        assert((await a.locator(".od-toys .found").count()) >= 3);
        await tv.getByText(/Someone has found [3-4] of 5 toys/).waitFor();
        await shot(tv, "toys");
        await shot(a, "phone-toys");
      }
    }
    await tv.waitForTimeout(700);
    await shot(tv, "reveal");
    await tv.waitForSelector(".od-results");
    await release(a);
    assert.match(await tv.innerText(".od-results h2"), /Berry found every toy!/);
    assert.match(await a.innerText(".od-results h2"), /You found every toy!/);
    await tv.waitForTimeout(2200);
    assert.match(await tv.innerText(".standings .lead"), /Berry\s*\+2\s*2/);
    await shot(tv, "results");
    for (const [i, p] of phones.entries()) await shot(p, "results" + i);
    console.log("Round won with every toy");

    // Round 2: two phones head for the same corner. One dunks until the
    // other is out, then the dunked one throws bread.
    await tv.waitForSelector(".od-stage .od-view");
    await a.waitForSelector('.od-phone[data-stage="1"]');
    for (const p of [a, b]) await stick(p, -1, 0);
    await a.waitForTimeout(14500);
    for (const p of [a, b]) await stick(p, 0, -1);
    await a.waitForTimeout(11500);
    for (let i = 0; i < 3 && (await a.getAttribute(".od-phone", "data-stage")) !== "3"; i++) {
      await b.waitForSelector("#dash:enabled");
      await b.tap("#dash");
      if (!i) await tv.waitForTimeout(150), await shot(tv, "dunk");
      await b.waitForTimeout(1300);
    }
    await a.waitForSelector('.od-phone[data-stage="3"]');
    await tv.waitForSelector(".od-names .out");
    assert.match(await tv.innerText(".od-names .out"), /Berry/);
    await stick(a, 1, 0.6);
    await a.waitForTimeout(900);
    await release(a);
    await a.click("#dash");
    assert(await a.isDisabled("#dash"));
    await tv.waitForTimeout(2300);
    await shot(tv, "bread");
    await shot(a, "phone-out");
    console.log("Dunk and bread");

    // A reloaded phone gets its own progress back.
    await a.reload();
    await a.waitForSelector('.od-phone[data-stage="3"]');

    // Skip to the end. The room still checks and scores every report.
    const report = (how, winner, out) =>
      tv.evaluate(([how, winner, out]) => {
        const turn = window.turn;
        socket.send(JSON.stringify({ type: "finish", how, winner, out, turn }));
      }, [how, winner, out]);
    await tv.evaluate(() => {
      socket.addEventListener("message", (e) => {
        const { turn, phase } = JSON.parse(e.data);
        if (phase) window.turn = turn;
      });
    });
    await tv.evaluate(() => (window.turn = Number(document.body.dataset.scene.match(/\d+$/)[0].slice(1))));
    await report("last", 1, [1, -1, 1]);
    await tv.waitForSelector(".od-results");
    assert.match(await tv.innerText(".od-story"), /Sky dunked Berry and W+/);
    assert.equal((await a.innerText(".od-story")).trim(), "Sky dunked you");
    for (let round = 3; round <= 5; round++) {
      await tv.waitForSelector(".od-stage .od-view");
      assert.match(await tv.innerText(".od-stage small"), new RegExp(`Round ${round} of 5`));
      await report("time", -1, [-1, -1, -1]);
      await tv.waitForSelector(".od-results");
      assert.match(await tv.innerText(".od-results h2"), round < 5 ? /Time’s up!/ : /Sky wins!/);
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
        [".od-handheld .od-view", ".od-toys", "#stick", "#dash", ".od-phone > p"].filter((s) => {
          const r = document.querySelector(s).getBoundingClientRect();
          return r.top < 0 || r.bottom > innerHeight + 1 || r.left < -1 || r.right > innerWidth + 1 || r.width < 40;
        }),
      );
      assert.deepEqual(cut, [], "handheld controls are cut off");
      assert.match(await p.innerText(".od-phone > p"), /You started in the/);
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
    await guest.waitForSelector('.od-handheld[data-stage="2"]');
    await owner.waitForTimeout(1500);
    await shot(owner, "handheld0");
    await shot(guest, "handheld1");
    await shot(small, "handheld2");
    owner.once("dialog", (d) => d.accept());
    await owner.click("#reset");
    await owner.waitForSelector("#start");

    // Losing the graphics card mid-round falls back to the flat pool.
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
    const flat = () => screen.evaluate(() => document.querySelector(".od-view canvas").getContext("2d").getImageData(9, 9, 1, 1).data[3]);
    assert.equal(await flat(), 0);
    await screen.evaluate(() => document.querySelector(".od-water").getContext("webgl2").getExtension("WEBGL_lose_context").loseContext());
    await screen.waitForTimeout(400);
    assert.equal(await flat(), 255, "no flat pool after losing WebGL");
    assert.deepEqual(errors, []);
    console.log("Odd Duck passed");
  } finally {
    await browser.close();
  }
})();
