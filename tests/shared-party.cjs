// The way in: start a lobby, choose a mode, gather, browse, then play.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const mobile = { width: 360, height: 800 };
  async function open(viewport) {
    const page = await browser.newPage({ viewport });
    page.on("pageerror", e => errors.push(e.message));
    page.setDefaultTimeout(5000);
    return page;
  }
  const wide = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  try {
    const hub = process.argv[2] + "/partygames";
    // Filter the main page by type.
    const filter = await open(mobile);
    await filter.goto(hub);
    for (const [label, count] of [["Action", 4], ["Social", 9], ["All", 13]]) {
      const button = filter.locator("#types button", { hasText: label });
      assert.equal(await button.innerText(), label + " (" + count + ")");
      await button.click();
      assert.equal(await filter.locator("article:visible").count(), count);
      assert.equal(await button.getAttribute("aria-pressed"), "true");
      assert(await wide(filter));
    }

    // A card starts the same lobby with its game lined up. Cancelling forgets it.
    const solo = await open({ width: 1280, height: 720 });
    await solo.goto(hub);
    await solo.click('[data-game="meld"] [data-first]');
    assert.match(await solo.innerText("#setupTitle"), /Mind Meld/);
    await solo.click("#online");
    await solo.click("#cancelHost");
    assert.match(await solo.innerText("#setupTitle"), /Mind Meld/);
    assert(await solo.isVisible("#ways"));
    await solo.click("#closeSetup");
    await solo.click("#party");
    assert.equal(await solo.innerText("#setupTitle"), "Where are you playing?");
    await solo.click("#closeSetup");
    await solo.click('[data-game="meld"] [data-first]');
    await solo.click("#tvHost");
    await solo.waitForSelector(".gather #qr canvas");
    for (const name of ["Ann", "Bo", "Cy"]) {
      if (name === "Cy") {
        await solo.getByText("You need 1 more player to start Mind Meld.").waitFor();
        assert(await solo.isDisabled("#browseGames"));
        assert(await solo.isVisible("#allGames"));
      }
      const page = await open(mobile);
      await page.goto(solo.url());
      await page.fill("#name", name);
      await page.click("#join button");
      await page.getByText("First up: Mind Meld").waitFor();
    }
    await solo.waitForSelector("#browseGames:enabled");
    assert.match(await solo.innerText("#browseGames"), /Play Mind Meld/);
    assert(await solo.isVisible("#allGames"));
    await solo.click("#browseGames");
    await solo.waitForSelector("#start");
    assert(new URL(solo.url()).pathname.endsWith("/mind-meld"));

    for (const mode of ["tv", "phonesOnly", "online"]) {
      const phones = mode !== "tv";
      const online = mode === "online";
      const host = await open(mode === "phonesOnly" ? mobile : { width: 1280, height: 720 });
      const guest = await open(mobile);
      const names = ["Casey", "Christopher Wu 1"];
      await host.goto(hub);
      for (const [width, height] of [[320, 568], [568, 320], [1024, 768]]) {
        await guest.setViewportSize({ width, height });
        await guest.goto(hub);
        for (const id of ["#party", "#join"]) {
          const box = await guest.locator(id).boundingBox();
          assert(box.y + box.height <= height, id + " fits at width " + width);
        }
        assert(await wide(guest));
        await guest.click("#party");
        assert(await guest.locator("#setup").evaluate(d => d.scrollWidth <= d.clientWidth));
        await guest.click("#closeSetup");
      }
      await guest.setViewportSize(mobile);
      await guest.fill("#code", "ab2cd");
      assert.equal(await guest.inputValue("#code"), "AB2CD");
      await host.click("#party");
      if (mode === "phonesOnly") {
        // A phone that picks TV is told where to go first.
        await host.click("#tvHost");
        assert(await host.isVisible("#tvHere"));
        await host.click("#backToWays");
        assert(await host.isVisible("#ways"));
        await host.click("#closeSetup");
        await host.click("#party");
      }
      if (phones) {
        await host.click("#" + mode);
        assert.equal((await host.innerText("#hostForm")).includes("Discord"), online);
        await host.fill("#hostName", "Taylor");
        await host.click("#hostForm button");
      } else await host.click("#tvHost");
      await host.waitForSelector(online ? ".gather #invite" : ".gather #qr canvas");
      if (online) assert.match(await host.innerText(".gather"), /Play online/);
      assert(await host.isDisabled("#browseGames"));
      assert.equal(await host.locator("#gameChoices").count(), 0);
      const invite = host.url();
      await guest.goto(invite);
      await guest.waitForSelector("#name:focus");
      assert(await guest.isHidden("#partyHost"));
      assert(await guest.isHidden("#library"));
      assert.equal(await guest.inputValue("#code"), new URL(invite).searchParams.get("room"));
      const guests = [guest, await open(mobile)];
      await guests[1].goto(invite);
      for (const [i, page] of guests.entries()) {
        await page.fill("#name", names[i]);
        await page.click("#join button");
        await page.waitForSelector(".gather .person");
        assert.equal(await page.innerText(".guest-code b"), new URL(invite).searchParams.get("room"));
        assert.equal(await page.locator("#browseGames").count(), 0);
      }
      assert.match(await guest.innerText(".crew"), /Casey \(you\)/);
      await host.waitForSelector("#browseGames:enabled");
      await host.focus("#browseGames");
      await host.reload();
      await host.waitForSelector("#browseGames:enabled");
      assert(await wide(host));

      // Every screen moves to the games together. Votes show up for everyone.
      await host.click("#browseGames");
      for (const page of [host, ...guests]) {
        await page.waitForSelector(".browse");
        assert.equal(await page.locator("#gameChoices button").count(), 13);
        for (const selector of ["#library article", "#gameChoices button"]) {
          const ids = await page.locator(selector).evaluateAll(cards =>
            cards.map(card => card.dataset.game || card.dataset.pick));
          assert.deepEqual(ids.slice(0, 3), ["create", "pinpoint", "duck"]);
        }
        for (const card of await page.locator("#gameChoices button").all()) {
          const id = await card.getAttribute("data-pick");
          const expected = ["pinpoint", "create", "duck"].includes(id) ? [] : ["Alpha"];
          assert.deepEqual(await card.locator("b .alpha-tag").allTextContents(), expected, id);
        }
        assert(await wide(page));
      }
      // Filtering is personal, and a vote never undoes it.
      await host.click('#roomTypes [data-type="action"]');
      assert.equal(await host.locator("#gameChoices button:visible").count(), 4);
      assert.equal(await guest.locator("#gameChoices button:visible").count(), 13);
      await guest.click('[data-pick="knockout"]');
      await host.locator('[data-pick="knockout"]').getByText("1 vote").waitFor();
      assert.equal(await host.locator("#gameChoices button:visible").count(), 4);
      await host.click('#roomTypes [data-type=""]');
      await host.focus('[data-pick="likely"]');
      for (const page of guests) await page.click('[data-pick="likely"]');
      await host.getByText("2 votes").waitFor();
      assert(await host.isVisible('[data-pick="likely"]:focus'));
      await guest.waitForSelector('[data-pick="likely"][aria-pressed=true]');
      await guest.click('[data-pick="likely"]');
      await host.getByText("1 vote", { exact: true }).waitFor();
      assert(await host.isVisible(".browse"));
      await host.click("#gather");
      await guest.waitForSelector(".gather");
      await host.click("#browseGames");
      await host.reload();
      await host.waitForSelector(".browse");

      for (const id of ["likely", "knockout", "short-fuse", "create"]) {
        await host.click('[data-pick="' + id + '"]');
        await host.waitForSelector("#start");
        await guest.waitForURL(host.url());
        assert.equal(await guest.locator("#changeGame").count(), 0);
        if (online) assert.match(await host.innerText(".phone-invite"), /Online/);
        assert.equal(await host.locator(".crew .person").count(), phones ? 3 : 2);
        assert(await wide(host));
        await host.click("#changeGame");
        await guest.waitForURL(invite);
        await host.waitForSelector(".browse");
        assert.deepEqual(errors, []);
      }

      // The TV keeps every game, or a full room, on one screen.
      if (!phones) {
        for (let i = 2; i < 16; i++) {
          const page = await open(mobile);
          await page.goto(invite);
          await page.fill("#name", "W".repeat(14) + String(i).padStart(2, 0));
          await page.click("#join button");
          await page.waitForSelector("#room .browse");
          if (i % 2) await page.click('[data-pick="likely"]');
        }
        const fits = async label => {
          for (const [width, height] of [[1280, 720], [1366, 768], [1920, 1080], [3840, 2160]]) {
            await host.setViewportSize({ width, height });
            const spare = await host.evaluate(() => innerHeight - document.documentElement.scrollHeight);
            assert(spare >= 0 && await wide(host), `${label} overflows at ${width}: ${spare}`);
          }
          await host.setViewportSize({ width: 1280, height: 720 });
        };
        await host.waitForSelector('[data-pick="knockout"]:disabled');
        await fits("Games");
        await host.click("#gather");
        await host.waitForSelector(".gather .person:nth-child(16)");
        await fits("Full lobby");
      }
      for (const context of browser.contexts()) await context.close();
      console.log(mode, "passed");
    }
  } finally {
    await browser.close();
  }
})();
