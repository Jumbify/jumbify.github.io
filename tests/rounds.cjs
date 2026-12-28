const { chromium } = require("playwright");
const { host, finished } = require("./lobby.cjs");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch();
  try {
    const errors = [];
    async function page(width) {
      const p = await browser.newPage({
        viewport: { width, height: width === 1280 ? 720 : 740 },
      });
      p.setDefaultTimeout(10000);
      p.on("pageerror", (e) => errors.push(e.message));
      return p;
    }
    const tv = await page(1280);
    const phones = await Promise.all([320, 360, 390].map(page));
    const url = process.argv[2] + "/partygames";
    for (const [mode, rounds] of Object.entries({
      pinpoint: 6,
      likely: 2,
      meld: 6,
      bluff: 5,
      punch: 3,
    })) {
      await tv.goto(url);
      await tv.click('[data-rules="' + mode + '"]');
      await tv.click("#roundHelp button");
      await host(tv, mode);
      await tv.waitForSelector("#qr canvas");
      if (mode === "pinpoint") {
        await tv.getByRole("button", {name:"Friends",exact:true}).click();
        await tv.waitForSelector('.pin-options button[aria-pressed=true]:text("Friends")');
        await tv.getByText("2 turns each", {exact:true}).click();
        await tv.waitForSelector('.pin-options button[aria-pressed=true]:text("2 turns each")');
        await phones[0].emulateMedia({ reducedMotion: "reduce" });
      }
      if (mode === "likely") {
        assert.equal(await tv.locator(".packlist button").count(), 6);
        for (const button of await tv.locator(".packlist button").all())
          assert(await button.locator(".pack-description").innerText());
        await tv.getByText("Custom", { exact: true }).click();
        await tv.fill("#prompts textarea", "become a DJ\npaint <something>");
        await tv.click("#prompts button:first-of-type");
        await tv.waitForSelector(
          ".packlist button:last-child[aria-pressed=true]",
        );
      }
      for (const [i, p] of phones.entries()) {
        await p.goto(tv.url());
        await p.fill("#name", "Fox" + i);
        await p.click("#join button");
        await p.waitForSelector("#room .person");
      }
      await tv.click("#start");
      await tv.click("#skipTutorial");
      await tv.waitForSelector(".round");
      for (const p of [tv, ...phones]) {
        await p.waitForSelector(".round");
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      }

      for (let round = 1; round <= rounds; round++) {
        if (mode === "pinpoint") {
          const guide = phones[(round - 1) % phones.length];
          await tv.waitForSelector('[data-phase="write"]');
          await guide.waitForSelector("#clueReady");
          const target = await guide.innerText(".pin-scale output b");
          assert.equal(await tv.locator(".pin-scale output").count(), 0);
          for (const screen of [tv, ...phones]) {
            await screen.waitForSelector('[data-phase="write"] .pin-timers');
            assert.match(await screen.innerText(".pin-timers [aria-current=step]"), /^Clue/);
            assert.match(await screen.innerText(".pin-timers"), /Waiting/);
          }
          assert.match(await guide.innerText(".round h2"), /what gets a score of/);
          await guide.click("#clueReady");
          const [a, b] = phones.filter(p => p !== guide);
          for (const screen of [tv, ...phones]) {
            await screen.waitForSelector('[data-phase="vote"] .pin-timers');
            assert.match(await screen.innerText(".pin-timers [aria-current=step]"), /^Guess/);
            assert.match(await screen.innerText(".pin-timers"), /Done/);
          }
          await tv.waitForSelector(".roster");
          assert.equal(await tv.locator(".roster span").count(), 2);
          assert.equal(await tv.locator(".roster .done").count(), 0);
          if (round === 1) {
            await b.fill("#dial", "99");
            await b.click('[data-step="1"]');
            assert.equal(await b.innerText("#lockPin"), "Lock in 100");
            assert(await b.isDisabled('[data-step="1"]'));
            await b.fill("#dial", "1");
            await b.click('[data-step="-1"]');
            assert.equal(await b.inputValue("#dial"), "0");
            assert(await b.isDisabled('[data-step="-1"]'));
            // Every number answers to the arrow keys.
            await b.focus("#dial");
            for (let n = 1; n <= 100; n++) {
              await b.keyboard.press("ArrowRight");
              assert.equal(await b.innerText("#lockPin"), "Lock in " + n);
            }
            // Turning the board: each number can be reached, neither end jumps
            // across the gap, and the page stays still.
            const { x, y, width } = await b.locator(".pin-dial").boundingBox();
            const point = (n, r = 0.42) => {
              const a = ((n * 2.7 - 135) * Math.PI) / 180;
              return [x + width / 2 + Math.sin(a) * width * r, y + width / 2 - Math.cos(a) * width * r];
            };
            await b.mouse.move(...point(20));
            await b.mouse.down();
            for (let n = 20; n <= 100; n++) {
              await b.mouse.move(...point(n));
              assert.equal(await b.inputValue("#dial"), String(n));
            }
            for (const n of [108, 116, -10, 5]) await b.mouse.move(...point(n));
            assert.equal(await b.inputValue("#dial"), "100");
            await b.mouse.up();
            await b.mouse.move(...point(50));
            assert.equal(await b.inputValue("#dial"), "100");
            await b.mouse.click(x + width / 2, y + width / 2);
            assert.equal(await b.inputValue("#dial"), "100", "the middle has no direction");
            await b.mouse.click(...point(0));
            assert.equal(await b.inputValue("#dial"), "0");
            assert.equal(await b.evaluate(() => scrollY), 0);
            assert.equal(await b.locator(".pin-dial").evaluate((d) => getComputedStyle(d).touchAction), "none");
          }
          await b.fill("#dial", String(parseInt(target)));
          await a.fill("#dial", "0");
          await a.click("#lockPin");
          await b.waitForSelector(".progress:text('1 / 2')");
          assert.equal(await b.inputValue("#dial"), String(parseInt(target)));
          await a.waitForSelector(".round h2:text('locked in')");
          await b.click("#lockPin");
          await tv.waitForSelector('[data-phase="report"]');
          assert.equal(await tv.isVisible(".pin-scale output"), false);
          assert.equal(await tv.isVisible(".standings"), false);
          assert.equal(await tv.isVisible(".pin-best"), false);
          assert.match(await b.locator(".pin-you").textContent(), /\+3.*Bullseye/);
          await phones[0].waitForSelector(".gain");
          assert.equal(await phones[0].locator(".pin-stage").count(), 1);
          await tv.waitForSelector(".pin-scale output");
          assert.equal(await tv.innerText(".pin-scale output b"), target);
          await tv.waitForSelector(".gain");
          await tv.waitForSelector('.gain:text("+3")');
          await tv.waitForSelector(".pin-highlight:text('Bullseye')");
          assert.equal(await tv.locator("#next").count(), 0);
          if (round < rounds) {
            for (const screen of [tv, ...phones]) await screen.waitForSelector(".pin-next #clock");
            const next = phones[round % phones.length];
            assert.match(await next.innerText(".pin-next"), /You give the next clue/);
            if (round === 1) await tv.reload();
          } else {
            assert.equal(await tv.locator(".pin-next").count(), 0);
          }
          continue;
        }
        if (mode !== "likely") {
          for (const [i, p] of phones.entries()) {
            await p.waitForSelector(".round input");
            if (mode === "punch" && i === 0 && round === 1) {
              await p.locator(".round input").first().fill("Draft only");
              await p.locator(".round input").last().focus();
              await p.waitForTimeout(500);
              await p.reload();
              assert.equal(
                await p.locator(".round input").first().inputValue(),
                "Draft only",
              );
            }
            for (const input of await p.locator(".round input").all())
              await input.fill(mode === "meld" ? "Fork!" : "Joke <" + i + ">");
            await p.click(".round form button");
            if (i === 0 && round === 1) {
              await p.waitForSelector(".round form", { state: "detached" });
              await p.reload();
              await p.waitForSelector(".round");
              assert.equal(await p.locator(".round input").count(), 0);
            }
          }
        }
        if (mode === "punch" && round < 3) {
          for (let j = 0; j < 3; j++) {
            await tv.waitForSelector('[data-phase="vote"]');
            await Promise.any(
              phones.map((p) => p.waitForSelector(".picks button")),
            );
            const voter = await Promise.all(
              phones.map((p) => p.locator(".picks button").count()),
            );
            const index = voter.findIndex((n) => n > 0);
            await phones[index].locator(".picks button").first().click();
            await tv.waitForSelector('[data-phase="revealPair"]');
            assert.equal(await tv.locator(".punch-card").count(), 2);
            // Who won, who wrote it and even a tie wait for the spotlight.
            assert.equal(await tv.innerText(".punch-card.won .punch-by"), "");
            assert.equal(await tv.isVisible(".note"), false);
            await tv.waitForSelector(".note", { state: "visible" });
            assert.match(await tv.innerText(".note"), new RegExp("Matchup " + (j + 1) + " of 3"));
            assert.doesNotMatch(await tv.innerText(".note"), /You chose/);
            await phones[index].waitForSelector('[data-phase="revealPair"]');
            await phones[index].waitForSelector(".note", { state: "visible" });
            assert.match(await phones[index].innerText(".note"), /You chose A/);
            assert.match(await tv.innerText(".punch-card.won"), /1 vote/);
          }
        } else if (mode !== "meld") {
          for (const [i, p] of phones.entries()) {
            if (mode === "bluff")
              assert.match(await p.innerText(".picks button:disabled"), /Your bluff/);
            await p.locator(".picks button:enabled").first().click();
            if (mode === "likely" && i === 0) {
              await p.waitForSelector(".likely-sealed");
              assert.equal(await p.locator(".picks").count(), 0);
            }
          }
        }
        await tv.waitForSelector('[data-phase="report"]');
        if (mode === "likely") {
          for (const screen of [tv, ...phones]) {
            await screen.waitForSelector(".award strong", { state: "visible" });
            assert.match(await screen.innerText(".award"), /Fox0.*People’s Choice/s);
            assert.doesNotMatch(await screen.innerText("#room"), /[0-9] votes?/);
          }
        }
        if (mode === "meld") {
          // The answer and the bonus wait for the blobs to fuse.
          assert.deepEqual(await tv.evaluate(() => [".meld-answer", ".note"].map(
            (s) => getComputedStyle(document.querySelector(s)).opacity)), ["0", "0"]);
          assert.equal(await tv.locator(".blobs i").count(), 3);
          assert.match(await tv.innerText("#room"), /Everyone matched/);
          assert.match(await phones[0].innerText(".meld-you"), round === 6 ? /\+6/ : /\+3/);
        }
        if (mode === "bluff") {
          // Blank until the bluffs are out, and last for screen readers too.
          assert.equal(await tv.isVisible(".bb-truth .bb-face"), false);
          assert.equal(await tv.locator(".answers > div:last-child.bb-truth").count(), 1);
          await tv.waitForSelector(".bb-truth .bb-face", { state: "visible" });
          assert.match(await tv.innerText(".bb-truth"), /The truth/);
        }
        if (round < rounds) await tv.click("#next");
      }
      await finished(tv, mode);
      await tv.click("#again");
      await tv.waitForSelector("#qr canvas");
      console.log(mode, "passed");
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
