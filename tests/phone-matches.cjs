const { chromium } = require("playwright");
const { host, finished } = require("./lobby.cjs");
const assert = require("node:assert/strict");

// Drive the visible controls. Observe server views to identify private roles
// and synchronize clients without hard-coding the deal or phase durations.
async function match(browser, game) {
  const errors = [];
  const count = game === "create" ? 2 : game === "short-fuse" ? 3 : 4;
  const phones = [];
  const all = (fn) => Promise.all(phones.map(fn));
  const phase = (name) => all(p => p.waitForSelector('body[data-phase="' + name + '"]'));
  const views = () => all(p => p.evaluate(() => window.view));
  try {
    for (let i = 0; i < count; i++) {
      const p = await browser.newPage({ viewport: { width: i ? 390 : 320, height: 680 }, hasTouch: true });
      phones.push(p);
      p.setDefaultTimeout(16000);
      p.on("pageerror", e => errors.push(e.message));
      await p.addInitScript(() => {
        window.WebSocket = class extends WebSocket {
          constructor(url) {
            super(url);
            this.addEventListener("message", e => {
              const view = JSON.parse(e.data);
              if (view.phase) window.view = view;
            });
          }
        };
      });
      if (!i) {
        await p.goto(process.argv[2] + "/partygames");
        await host(p, game, "Player0");
        await p.waitForSelector("#invite");
      } else {
        await p.goto(phones[0].url());
        await p.fill("#name", "Player" + i);
        await p.click("#join button");
        await p.waitForSelector("#room .person");
      }
    }
    const [owner, ...others] = phones;
    const finish = ["create", "short-fuse", "signal", "pinpoint", "meld"].includes(game) ? "#another" : "#reset";
    await owner.click("#start");
    await owner.click("#skipTutorial");
    if (game === "create") {
      for (const [i, artist] of phones.entries()) {
        const guesser = phones[1 - i];
        await phase("pick");
        await artist.click("#options button");
        await phase("draw");
        const states = await views();
        assert(!states[1 - i].word);
        await artist.click("#heard");
        await phase("judge");
        await artist.getByRole("button", { name: "Keep drawing" }).click();
        await phase("draw");
        await guesser.fill("#guess input", states[i].word);
        await guesser.click("#guess button");
        await phase("reveal");
      }
      await phase("final");
      await finished(owner, "phone-" + game);
      await owner.click(finish);
    } else if (game === "short-fuse") {
      await phase("lit");
      const states = await views();
      const holder = states.findIndex(v => v.task);
      const p = phones[holder];
      for (const i of states[holder].task.answer)
        await p.locator(".sf-grid button").nth(i).tap();
      await p.click(".sf-pass button");
      await p.waitForSelector(".sf-seats");
      assert(await p.isVisible(".sf[data-tempo]"));
      await Promise.all(others.map(q => q.close()));
      await owner.waitForSelector('body[data-phase="survivor"] #reset', { timeout: 23000 });
      await finished(owner, "phone-" + game);
      await owner.click(finish);
    } else {
      for (let round = 1; ; round++) {
        assert(round <= 8);
        if (game === "signal") {
          await phase("clues");
          const states = await views();
          assert.equal(states.filter(v => v.options).length, 1);
          await all(async p => {
            await p.fill("#transmit input", "Testclue");
            await p.click("#transmit button");
          });
          await phase("vote");
          await all(p => p.click(".secret summary"));
          await all(p => p.click(".ballot button"));
        } else if (game === "agent") {
          await phase("write");
          const states = await views();
          assert.equal(states.filter(v => v.secret).length, 2);
          const guide = phones[states.findIndex(v => v.role === "Handler")];
          await guide.click('[data-reply="Yes"]');
          await owner.waitForSelector(".tape span");
          await guide.click('[data-reply="solved"]');
        } else if (game === "pinpoint") {
          await phase("write");
          const guide = phones[(round - 1) % count];
          await guide.click("#clueReady");
          await phase("vote");
          await all(p => p !== guide && p.click("#lockPin"));
        } else if (game !== "likely") {
          await phase("write");
          await all(async (p, i) => {
            for (const input of await p.locator(".round input").all())
              await input.fill(game === "meld" ? "fork" : "Test response " + i);
            await p.click(".round form button");
          });
        }
        if (["agent", "likely", "bluff", "punch"].includes(game)) {
          for (let i = 0; i < (game === "punch" && round < 3 ? count : 1); i++) {
            await phase("vote");
            const states = await views();
            await all((p, seat) => !states[seat].locked && p.click(".picks button:enabled"));
            if (game === "punch" && round < 3) await phase("revealPair");
          }
        }
        await phase("report");
        const states = await views();
        for (const v of states) assert.deepEqual(v.players, states[0].players);
        if (round === states[0].rounds) break;
        if (game !== "pinpoint") await owner.click("#next");
      }
      await owner.reload();
      await phase("report");
      for (const p of others) assert.equal(await p.locator("#again").count(), 0);
      await finished(owner, "phone-" + game);
      await owner.click(finish === "#another" ? finish : "#again");
    }
    // Either set up a rematch or take everyone straight back to the games.
    await owner.waitForSelector(finish === "#another" ? ".browse" : "#start");
    assert((await owner.evaluate(() => view.players)).every(p => p.score === 0));
    assert.deepEqual(errors, []);
    console.log(game, "completed and reset");
  } finally {
    await all(p => p.close());
  }
}

(async () => {
  const browser = await chromium.launch();
  try {
    const selected = process.argv.slice(3);
    for (const game of selected.length ? selected : ["create", "signal", "agent", "likely", "bluff", "meld", "pinpoint", "punch", "short-fuse"])
      await match(browser, game);
  } finally {
    await browser.close();
  }
})();
