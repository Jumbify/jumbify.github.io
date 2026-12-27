// Both choices after a match must be on screen and pressable.
exports.finished = async (page, name) => {
  await page.waitForSelector("#another");
  if (process.env.SHOTS) {
    await page.waitForTimeout(6500);
    await page.screenshot({ path: process.env.SHOTS + "/end-" + name + ".png" });
  }
  for (const button of ["#again, #reset", "#another"])
    await page.click(button, { trial: true });
  const [wide, tall] = await page.evaluate(() => {
    const { scrollWidth, scrollHeight } = document.documentElement;
    return [scrollWidth - innerWidth, document.body.matches(".shared") ? scrollHeight - innerHeight : 0];
  });
  if (wide > 0 || tall > 0) throw Error(name + " final screen overflows: " + [wide, tall]);
};

// Opens a room already set up for one game, so a game's own checks can skip
// the lobby. tests/shared-party.cjs covers the real way in.
exports.host = async (page, game, name = "") => {
  const url = await page.evaluate(async ([game, name]) => {
    const query = new URLSearchParams({ game });
    if (name) query.set("phonesOnly", "1");
    const response = await fetch("/party/create?" + query, { method: "POST" });
    const { code, token } = await response.json();
    sessionStorage.setItem("party-" + code, JSON.stringify({ token, name }));
    return location.origin + "/partygames?room=" + code;
  }, [game, name]);
  await page.goto(url);
  await page.waitForSelector("#start");
};
