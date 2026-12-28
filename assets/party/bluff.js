// Bluff Bowl markup. Works only from the view each screen already receives,
// so it cannot show the TV or another phone anything new.
const tip = (round, id) =>
  `<p class="bb-tip"${id ? ` id="${id}"` : ""}><b>Know the real answer?</b> Write it to score ${round === 5 ? 4 : 2} points.</p>`;
const count = (n, word) => n + " " + word + (n === 1 ? "" : "s");

// Between screens the whole scoreboard flips. The shared wipe goes away
// by itself, so this only fills it.
function board() {
  const wipe = document.querySelector(".wipe");
  if (!wipe || wipe.children.length) return;
  wipe.innerHTML = [..."     BLUFFBOWL     "]
    .map((letter, i) => `<i style="--d:${(i % 5) + Math.floor(i / 5)}">${letter}</i>`)
    .join("");
}

function choices(g, escape) {
  const canVote = !g.host && !g.locked;
  const items = g.choices.map((choice, i) => {
    const own = !g.host && g.disabled?.includes(i);
    const label =
      `<b>${String.fromCharCode(65 + i)}</b><span>${escape(choice)}</span>` +
      (own ? '<em class="bb-tag">Your bluff</em>' : "");
    return canVote
      ? `<button data-index="${i}"${own ? " disabled" : ""}>${label}</button>`
      : `<div style="--i:${i}">${label}</div>`;
  });
  return `<div class="picks" role="group" aria-label="Answers">${items.join("")}</div>`;
}

function results(g, escape) {
  // Every tile starts blank. Bluffs turn over one by one, the most successful
  // last, and then the truth. Full rooms go faster.
  const bluffs = g.rows.length - 1;
  const step = Math.min(480, 3000 / bluffs);
  const truthAt = Math.round(1150 + bluffs * step);
  document.body.style.setProperty("--truth", truthAt + "ms");
  // Scores may only move once the truth is out.
  g.tallyAt = truthAt + 650;
  let you = "";
  const cards = g.rows.map(([text, detail, resultData], i) => {
    const truth = g.highlight?.includes(i);
    const answer = `<b>${escape(text)}</b>`;
    const tile = (kind, at, body) =>
      `<div class="${kind}" style="--at:${Math.round(at)}ms"><div class="bb-face">${body}</div></div>`;
    const turn = 700 + (bluffs - i) * step;
    if (!resultData)
      return tile(truth ? "winning bb-truth" : "", truth ? truthAt : turn, `${answer}<span>${escape(detail)}</span>`);
    const stake = g.round === 5 ? 2 : 1;
    const { authors, count: n, picked } = resultData;
    // A long list of names would push a full room off the TV.
    const fooled = n > 5 ? "" : resultData.fooled.join(", ");
    if (truth && picked)
      you += `<p class="bb-you">You found the truth! <b>+${2 * stake}</b></p>`;
    if (truth)
      return tile("winning bb-truth", truthAt, `<em class="bb-tag">The truth</em>${answer}<span>${n ? `Found by ${count(n, "player")} · +${2 * stake} each` : "Nobody found it"}</span>`);
    const house = !authors.length;
    const who = house ? "House bluff" : authors.map((id) => g.players[id].name).join(", ");
    const own = authors.includes(g.me);
    if (own)
      you += n
        ? `<p class="bb-you">Your bluff fooled ${count(n, "player")} <b>+${n * stake}</b></p>`
        : '<p class="bb-you">Nobody fell for your bluff this time.</p>';
    if (picked)
      you += `<p class="bb-you">You fell for ${house ? "a house bluff" : "a bluff by " + escape(who)}.</p>`;
    const result = fooled
      ? `Fooled ${n}: ${escape(fooled)}`
      : n
        ? "Fooled " + count(n, "player")
        : "Fooled nobody";
    return tile(own ? "bb-mine" : "", turn, `${answer}<span>${own ? "<strong>Your bluff</strong> · " : ""}${escape(who)} · ${result}</span>${n && !house ? `<em class="bb-points">+${n * stake}</em>` : ""}`);
  });
  // The truth is last here too, so nothing reads it out before its turn.
  return `${you ? `<div class="bb-yours">${you}</div>` : ""}<div class="answers">${cards.reverse().join("")}</div>`;
}

// Returns the HTML that replaces `content` in renderRound().
export function enhanceBluff(g, content, escape) {
  if (g.mode !== "bluff") return content;
  board();
  if (g.phase === "report" && g.rows) return results(g, escape);
  if (g.phase === "vote" && g.choices) return choices(g, escape);
  if (g.phase !== "write") return content;
  if (g.host) return content + tip(g.round);
  if (g.locked) return content + '<div class="bb-ready" aria-hidden="true"></div>';
  return content
    .replace("<input ", '<input aria-describedby="bb-tip" enterkeyhint="send" ')
    .replace("</form>", "</form>" + tip(g.round, "bb-tip"));
}
