const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext();
    let owner = await context.newPage();
    await owner.goto(process.argv[2] + "/partygames/corporate-coup");
    const url = await owner.evaluate(async () => {
      const response = await fetch("/party/create?game=coup&online=1", { method: "POST" });
      const { code, token } = await response.json();
      sessionStorage.setItem("party-" + code, JSON.stringify({ token, name: "Jo" }));
      return location.origin + "/partygames/corporate-coup?room=" + code;
    });
    await owner.goto(url);
    await owner.waitForSelector("#start");
    const guests = [];
    for (const name of ["Ari", "Bo", "Cam", "Dee"]) {
      const p = await browser.newPage({ viewport: { width: 320, height: 568 } });
      await p.goto(url);
      await p.fill("#name", name);
      await p.click("#join button");
      await p.waitForSelector(".crew .person");
      guests.push(p);
    }
    await owner.click("#start");
    await owner.click("#skipTutorial");
    const pages = [owner, ...guests];
    for (const p of pages) await p.waitForSelector(".cc-role");
    const chair = (await Promise.all(pages.map(p => p.locator("[data-order]").count()))).indexOf(4);
    await pages[chair].locator("[data-order]").first().click();
    await pages[chair].click("[data-confirm]");
    await owner.waitForSelector('[data-phase="ballot"]');
    for (const [width, height] of [[1440, 900], [1280, 720], [844, 390]]) {
      await owner.setViewportSize({ width, height });
      const box = await owner.locator('[data-order="true"]').boundingBox();
      assert(box.y + box.height <= height, "Approve fits at " + width);
      assert(await owner.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await owner.click('[data-order="false"]');
    await owner.getByText(/You voted Reject/i).first().waitFor();
    assert.equal(await guests[0].locator("[data-change-vote]").count(), 0);
    const role = await owner.locator(".cc-role strong").textContent();
    await guests[0].click(".cc-role summary");
    await owner.close();
    await guests[0].getByText(/Offline · Jo/).waitFor();
    owner = await context.newPage();
    await owner.goto(url);
    await owner.waitForSelector("#reset", { state: "attached", timeout: 8000 });
    assert.equal(await owner.locator(".cc-role strong").textContent(), role);
    await guests[0].locator(".cc-offline").waitFor({ state: "hidden" });
    assert(await guests[0].locator(".cc-role").evaluate(e => e.open));
    await owner.getByText(/You voted Reject/i).first().waitFor();
    await owner.click("[data-change-vote]");
    await owner.click('[data-order="true"]');
    await owner.getByText(/You voted Approve/i).first().waitFor();
    await owner.click(".cc-seats summary");
    owner.once("dialog", d => d.accept());
    await owner.click('[data-release="2"]');
    await guests[1].waitForSelector("#join");
    await guests[1].goto(url);
    await guests[1].fill("#name", "Bo");
    await guests[1].click("#join button");
    await owner.click("#help");
    for (const p of guests) await p.click('[data-order="true"]');
    await owner.waitForSelector(".cc-reveal");
    const status = owner.locator("#roundHelp[open] .cc-live");
    await status.filter({ hasText: "Approved, 5 to 0" }).waitFor({ state: "attached" });
    assert.equal(await status.evaluate(e => !!e.closest("[inert]")), false);
    await owner.waitForSelector(".cc-reveal", { state: "hidden" });
    await status.filter({ hasText: "Reviewing resolutions" }).waitFor({ state: "attached" });
    await owner.click("#roundHelp button");
    const officer = [owner, ...guests][chair];
    await officer.click(".cc-private summary");
    await officer.locator("[data-order]").first().click();
    await officer.waitForSelector("[data-confirm]");
    await guests.find(p => p !== officer).reload();
    await officer.waitForSelector(".cc-private[open]");
    await officer.waitForSelector("[data-confirm]");
    const reader = guests.find(p => p !== officer);
    await reader.click("[data-history]");
    await officer.click("[data-confirm]");
    await reader.waitForSelector('[data-phase="enact"]');
    assert(await reader.isVisible(".cc-history[open]"));
    await reader.locator(".cc-history .cc-live").filter({ hasText: "Deciding the outcome" })
      .waitFor({ state: "attached" });
    assert.equal(await officer.locator(".cc-private[open]").count(), 0);
  } finally {
    await browser.close();
  }
})();
