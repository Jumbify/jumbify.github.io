// Signal Lost with a full room, long names and long clues: every TV screen
// fits, and the words, clues and clock stay big enough to read from a couch.
const { chromium } = require("playwright");
const { host } = require("./lobby.cjs");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const open = async (viewport) => {
    const page = await browser.newPage({ viewport });
    page.setDefaultTimeout(15000);
    page.on("pageerror", (e) => errors.push(e.message));
    return page;
  };
  // Text height as a share of the screen's height, in percent.
  async function reads(tv, label, sizes) {
    for (const [width, height] of [[1280, 720], [1920, 1080], [3840, 2160]]) {
      await tv.setViewportSize({ width, height });
      await tv.waitForTimeout(150);
      const page = await tv.evaluate((selectors) => ({
        over: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight],
        cut: [...document.querySelectorAll(".frequencies div, .readout span, .facts b")]
          .filter((n) => n.scrollWidth > n.clientWidth + 1 && n.clientWidth).map((n) => n.textContent),
        type: selectors.map((s) => (parseFloat(getComputedStyle(document.querySelector(s)).fontSize) / innerHeight) * 100),
      }), Object.keys(sizes));
      assert(page.over.every((n) => n <= 0), `${label} overflows ${width}: ${page.over}`);
      assert.deepEqual(page.cut, [], `${label} cuts off words at ${width}`);
      Object.entries(sizes).forEach(([name, least], i) =>
        assert(page.type[i] >= least, `${label}: ${name} is only ${page.type[i].toFixed(1)}% at ${width}`));
    }
    console.log(label, "reads", ...Object.keys(sizes));
  }
  try {
    const tv = await open({ width: 1280, height: 720 });
    await tv.goto(process.argv[2] + "/partygames");
    await host(tv, "signal");
    await tv.waitForSelector("#qr canvas");
    const phones = [];
    for (let i = 0; i < 10; i++) {
      const phone = await open([{ width: 320, height: 568 }, { width: 740, height: 340 }, { width: 390, height: 780 }][i % 3]);
      await phone.goto(tv.url());
      await phone.fill("#name", i ? "Christopher Wo " + i : "W".repeat(16));
      await phone.click("#join button");
      await phone.waitForSelector("#room .person");
      phones.push(phone);
    }
    const narrow = async (label) => {
      for (const phone of phones.slice(0, 3))
        assert(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), label + " scrolls sideways on a phone");
    };
    await tv.click("#start");
    await tv.click("#skipTutorial");
    await tv.waitForSelector(".frequencies");
    await reads(tv, "Word board", { ".frequencies div": 5.5, "#clock": 7, ".now": 3 });
    await narrow("Clue screen");
    // Nine players lock in, one line each. The clock takes the last clue.
    for (const [i, phone] of phones.entries()) {
      await phone.fill("#transmit input", i ? "Extraterrestrially" : "Tide");
      await phone.click("#transmit button");
      if (i < 9) await tv.waitForFunction((n) => document.querySelectorAll(".scope .live").length === n, i + 1);
    }
    await tv.waitForSelector(".debate");
    await reads(tv, "Clues", { ".readout span": 4.5, ".readout b": 2.4, ".debate .frequencies div": 3, "#clock": 6, ".now": 2.8 });
    await narrow("Clue list");
    for (const phone of phones) await phone.click(".secret summary");
    await narrow("Ballot");
    for (const phone of phones) await phone.locator(".ballot button").first().click();
    await tv.waitForSelector(".report");
    await tv.click(".hijack");
    await reads(tv, "Results", { ".standings div": 3, ".verdict h3": 5, ".facts b": 4 });
    await narrow("Results");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
