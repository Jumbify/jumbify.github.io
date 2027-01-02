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
    await owner.waitForSelector('[data-phase="ballot"]');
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
    await owner.click(".cc-seats summary");
    owner.once("dialog", d => d.accept());
    await owner.click('[data-release="2"]');
    await guests[1].waitForSelector("#join");
    await guests[1].goto(url);
    await guests[1].fill("#name", "Bo");
    await guests[1].click("#join button");
    for (const p of [owner, ...guests]) await p.getByText("Approve", { exact: true }).click();
    const officer = [owner, ...guests][chair];
    await officer.click(".cc-private summary");
    officer.once("dialog", d => d.dismiss());
    await officer.locator("[data-order]").first().click();
    assert.equal(await officer.locator("[data-order]").count(), 3);
    await guests.find(p => p !== officer).reload();
    await officer.waitForSelector(".cc-private[open]");
    assert.equal(await officer.locator("[data-order]").count(), 3);
  } finally {
    await browser.close();
  }
})();
