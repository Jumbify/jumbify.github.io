// The shared motion kit: ties, redraws, reloads and full rooms must always end
// on the true standings, and nothing may show Pinpoint's target early.
const { chromium } = require("playwright");
const { host } = require("./lobby.cjs");
const assert = require("node:assert/strict");
const base = process.argv[2] + "/partygames";
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const open = async (width, height) => {
    const page = await browser.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(15000);
    page.on("pageerror", (e) => errors.push(e.message));
    return page;
  };
  try {
    const page = await open(1280, 720);
    await page.goto(base);
    await page.evaluate(async () => {
      const motion = await import("/assets/party/motion.js");
      const { standings } = await import("/assets/party/rounds.js");
      document.querySelector("#home").hidden = true;
      const room = document.querySelector("#room");
      room.hidden = false;
      const players = (scores) => scores.map((score, i) => ({ name: "P" + i, score }));
      // One server message: a scene, its scores and a full redraw.
      window.show = (scene, scores) => {
        const all = players(scores);
        motion.scene(scene, all, scene === "lobby");
        if (!scene.startsWith("report")) return;
        room.innerHTML = `<div class="panel">${standings(all, String)}</div>`;
        motion.settle(room);
        motion.tally(room.querySelector(".standings"), all, motion.gains(all));
      };
      window.leave = motion.leave;
      window.read = () => [...room.querySelectorAll(".standings > div")].map((row) => ({
        rank: row.querySelector("i").textContent,
        name: row.querySelector("span").textContent,
        total: row.querySelector("b").textContent,
        top: row.getBoundingClientRect().top,
        moving: row.getAnimations().some((a) => a.id === "rerank" && a.playState === "running"),
      }));
    });
    const read = () => page.evaluate(() => window.read());
    const settled = async (expected) => {
      await page.waitForTimeout(1250);
      const rows = await read();
      assert.deepEqual(rows.map((r) => [r.rank, r.name, r.total].join(" ")), expected);
      const tops = rows.map((r) => r.top);
      assert.deepEqual(tops, [...tops].sort((a, b) => a - b), "rows rest in order");
      assert(!rows.some((r) => r.moving));
    };

    // From a tie to a new order, starting on the old scores and ranks.
    await page.evaluate(() => { show("lobby", [0, 0, 0]); show("write1", [0, 0, 0]); show("report1", [1, 1, 3]); });
    let rows = await read();
    assert.deepEqual(rows.map((r) => r.total), ["0", "0", "0"]);
    assert.deepEqual(rows.map((r) => r.rank), ["1", "1", "1"]);
    assert(rows[0].top > rows[2].top, "the leader starts in their old row");
    await settled(["1 P2 3", "2 P0 1", "2 P1 1"]);
    // Into a tie. The next round counts from the last standings.
    await page.evaluate(() => { show("write2", [1, 1, 3]); show("report2", [3, 1, 3]); });
    assert.equal(await page.locator(".gain").count(), 1);
    await settled(["1 P0 3", "1 P2 3", "3 P1 1"]);

    // Redraws every 60 ms carry on instead of starting over.
    await page.evaluate(() => { show("write3", [3, 1, 3]); show("report3", [3, 9, 4]); });
    for (let i = 0; i < 10; i++) {
      await page.waitForTimeout(60);
      await page.evaluate(() => show("report3", [3, 9, 4]));
    }
    assert(Number((await read()).find((r) => r.name === "P1").total) > 7, "the count kept its place");
    await settled(["1 P1 9", "2 P2 4", "3 P0 3"]);
    // Leaving mid-count and landing on another result.
    await page.evaluate(() => { show("write4", [3, 9, 4]); show("report4", [20, 9, 4]); show("write5", [20, 9, 4]); show("report5", [20, 30, 4]); });
    await settled(["1 P1 30", "2 P0 20", "3 P2 4"]);
    // A reload opens on the result.
    await page.evaluate(() => { leave(); show("report5", [20, 30, 4]); });
    rows = await read();
    assert.deepEqual(rows.map((r) => r.total), ["30", "20", "4"]);
    assert.equal(await page.locator(".gain, .tally").count(), 0);
    console.log("Ranks, ties, redraws and reloads passed");

    for (const size of [12, 16]) {
      const scores = Array.from({ length: size }, (_, i) => (i * 7) % size);
      await page.evaluate((n) => { leave(); show("lobby", Array(n).fill(0)); show("write", Array(n).fill(0)); }, size);
      const slow = await page.evaluate(async (scores) => {
        show("report", scores);
        // Longest gap between frames while every row counts and moves.
        let last, worst = 0;
        const end = performance.now() + 1200;
        while (performance.now() < end) {
          const now = await new Promise(requestAnimationFrame);
          if (last) worst = Math.max(worst, now - last);
          last = now;
        }
        return worst;
      }, scores);
      await settled(scores.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0])
        .map(([s, i]) => `${1 + scores.filter((n) => n > s).length} P${i} ${s}`));
      console.log(size + " players passed, longest frame " + Math.round(slow) + " ms");
    }

    // A real reveal, reloaded before its band opens.
    const tv = await open(1280, 720);
    await tv.goto(base);
    await host(tv, "pinpoint");
    await tv.waitForSelector("#qr canvas");
    const phones = [];
    for (const name of ["Maya", "Jordan", "Theo"]) {
      const phone = await open(390, 844);
      await phone.goto(tv.url());
      await phone.fill("#name", name);
      await phone.click("#join button");
      await phone.waitForSelector("#room .person");
      phones.push(phone);
    }
    await tv.click("#start");
    await tv.click("#skipTutorial");
    await phones[0].click("#clueReady");
    // How lit up the rings around the board are.
    const heat = () => tv.evaluate(() => {
      const { display, opacity } = getComputedStyle(document.querySelector(".pin-dial"), "::after");
      return display === "none" ? 0 : Number(opacity);
    });
    assert.equal(await heat(), 0);
    const target = await phones[0].locator(".pin-scale output b").innerText();
    for (const phone of phones.slice(1)) {
      await phone.waitForSelector("#dial");
      await phone.fill("#dial", target);
      await phone.click("#lockPin");
    }
    await tv.waitForSelector(".pin-stage");
    assert.equal(await heat(), 0, "the rings must not announce a bullseye");
    await tv.reload();
    await tv.waitForSelector(".pin-stage");
    const secrets = [".pin-zones", ".pin-needle", ".pin-best", "output.pin-hub", ".pin-highlight", ".side"];
    // From the first guess until the needle stops, on the TV and on phones.
    for (const screen of [tv, ...phones]) {
      const early = await screen.evaluate((secrets) => {
        const stage = document.querySelector(".pin-stage");
        const land = parseFloat(stage.style.getPropertyValue("--land"));
        const elapsed = parseFloat(stage.style.getPropertyValue("--elapsed"));
        const all = document.getAnimations().filter((a) => stage.contains(a.effect.target));
        const times = all.map((a) => a.currentTime);
        all.forEach((a) => a.pause());
        const at = (ms) => {
          all.forEach((a) => (a.currentTime = ms - elapsed));
          return secrets.filter((s) => getComputedStyle(document.querySelector(s)).visibility !== "hidden");
        };
        const seen = [600, land - 1801, land - 20, land + 800].map(at);
        const text = (at(land - 20), document.querySelector("#room").innerText);
        all.forEach((a, i) => { a.currentTime = times[i]; a.play(); });
        return { seen, text };
      }, secrets);
      assert.deepEqual(early.seen.slice(0, 3), [[], [], [".pin-needle"]]);
      assert.deepEqual(early.seen[3], secrets);
      assert.doesNotMatch(early.text, /Target|Bullseye|away|\+\d|Closest:/);
    }
    await tv.waitForFunction(() => getComputedStyle(document.querySelector(".side")).visibility === "visible");
    await tv.waitForTimeout(1300);
    assert.equal(await heat(), 1, "a bullseye lights the rings");
    const totals = await tv.locator(".standings b").allTextContents();
    await tv.reload();
    await tv.waitForSelector(".pin-stage");
    assert.deepEqual(await tv.locator(".standings b").allTextContents(), totals);
    assert(await tv.isVisible("output.pin-hub"));
    console.log("Reload during a reveal passed");

    // Bluff Bowl: scores hold until the truth is out, and a reload skips ahead.
    const board = await open(1280, 720);
    await board.goto(base);
    await host(board, "bluff");
    await board.waitForSelector("#qr canvas");
    for (const [i, phone] of phones.entries()) {
      await phone.goto(board.url());
      await phone.fill("#name", "Fox" + i);
      await phone.click("#join button");
      await phone.waitForSelector("#room .person");
    }
    await board.click("#start");
    await board.click("#skipTutorial");
    for (const [i, phone] of phones.entries()) {
      await phone.fill(".round input", "Wrong " + i);
      await phone.click(".round form button");
    }
    for (const phone of phones)
      await phone.locator('.picks button:enabled:has-text("WRONG")').first().click();
    await board.waitForSelector(".bb-truth", { state: "attached" });
    assert.equal(await board.isVisible(".bb-truth .bb-face"), false);
    assert.deepEqual(await board.locator(".standings b").allTextContents(), ["0", "0", "0"]);
    assert.equal(await phones[0].isVisible(".bb-yours"), false);
    await board.waitForSelector(".bb-truth .bb-face", { state: "visible" });
    await board.waitForFunction(() =>
      [...document.querySelectorAll(".standings b")].reduce((sum, b) => sum + Number(b.textContent), 0) === 3);
    await phones[0].waitForSelector(".bb-yours", { state: "visible" });
    await board.reload();
    await board.waitForSelector(".bb-truth .bb-face", { state: "visible", timeout: 1000 });
    assert.equal(await board.locator(".wipe").count(), 0);
    console.log("Bluff Bowl reveal order passed");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
