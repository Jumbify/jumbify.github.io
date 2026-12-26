// Bluff Bowl markup. Works only from the view each screen already receives,
// so it cannot show the TV or another phone anything new.
const tip = (id) =>
  `<p class="bb-tip"${id ? ` id="${id}"` : ""}><b>Know the real answer?</b> Write it to score 2 points.</p>`;
const count = (n, word) => n + " " + word + (n === 1 ? "" : "s");

function choices(g, escape) {
  const canVote = !g.host && !g.locked;
  const items = g.choices.map((choice, i) => {
    const own = !g.host && g.disabled?.includes(i);
    const label =
      `<b>${String.fromCharCode(65 + i)}</b><span>${escape(choice)}</span>` +
      (own ? '<em class="bb-tag">Your bluff</em>' : "");
    return canVote
      ? `<button data-index="${i}"${own ? " disabled" : ""}>${label}</button>`
      : `<div>${label}</div>`;
  });
  return `<div class="picks" role="group" aria-label="Answers">${items.join("")}</div>`;
}

function results(g, escape) {
  let you = "";
  const cards = g.rows.map(([text, detail, resultData], i) => {
    const truth = g.highlight?.includes(i);
    const answer = `<b>${escape(text)}</b>`;
    if (!resultData) return `<div${truth ? ' class="winning"' : ""}>${answer}<span>${escape(detail)}</span></div>`;
    const { authors, count: n, picked } = resultData;
    const fooled = resultData.fooled.join(", ");
    if (truth && picked)
      you += '<p class="bb-you">You found the truth! <b>+2</b></p>';
    if (truth)
      return `<div class="winning bb-truth"><em class="bb-tag">✓ Truth</em>${answer}<span>${n ? `Found by ${count(n, "player")} · +2 each` : "Nobody found it"}</span></div>`;
    const house = !authors.length;
    const who = house ? "House bluff" : authors.map((id) => g.players[id].name).join(", ");
    const own = authors.includes(g.me);
    if (own)
      you += n
        ? `<p class="bb-you">Your bluff fooled ${count(n, "player")} <b>+${n}</b></p>`
        : '<p class="bb-you">Nobody fell for your bluff this time.</p>';
    if (picked)
      you += `<p class="bb-you">You fell for ${house ? "a house bluff" : "a bluff by " + escape(who)}.</p>`;
    const result = fooled
      ? `Fooled ${n}: ${escape(fooled)}`
      : n
        ? "Fooled " + count(n, "player")
        : "Fooled nobody";
    return `<div class="${own ? "bb-mine" : ""}" style="--i:${Math.min(i, 6)}">${answer}<span>${own ? "<strong>Your bluff</strong> · " : ""}${escape(who)} · ${result}${n && !house ? ` <em class="bb-points">+${n}</em>` : ""}</span></div>`;
  });
  return `${you}<div class="answers">${cards.join("")}</div>`;
}

// Returns the HTML that replaces `content` in renderRound().
export function enhanceBluff(g, content, escape) {
  if (g.mode !== "bluff") return content;
  if (g.phase === "report" && g.rows) return results(g, escape);
  if (g.phase === "vote" && g.choices) return choices(g, escape);
  if (g.phase !== "write") return content;
  if (g.host) return content + tip();
  return content
    .replace("<input ", '<input aria-describedby="bb-tip" enterkeyhint="send" ')
    .replace("</form>", "</form>" + tip("bb-tip"));
}
