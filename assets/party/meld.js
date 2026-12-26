// Mind Meld screens. Everything here comes from the view the server already
// sent, so nothing about an answer can appear before the round is over.
let revealed;

const orbs = '<div class="meld-orbs" aria-hidden="true"><i></i><i></i></div>';

function yours(g, groups, escape) {
  const at = groups.findIndex(({ seats }) => seats.includes(g.me));
  const gain = at < 0 ? 0 : groups[at].gain;
  let text = "No answer from you this round.";
  if (at >= 0) {
    const others = groups[at].seats.filter((i) => i !== g.me).map((i) => g.players[i].name);
    const last = others.at(-1);
    text = !others.length
      ? `Nobody else said “${escape(g.rows[at][0])}”.`
      : "You melded with " +
        (others.length > 3
          ? others.length + " others!"
          : escape(others.length > 1 ? others.slice(0, -1).join(", ") + " & " + last : last) + "!");
  }
  return `<p class="meld-you${gain ? " hit" : ""}"><b>+${gain}</b><span>${text}</span></p>`;
}

function results(g, content, escape) {
  const groups = g.rows.map(([, , group]) => group);
  if (!groups.length) return g.host ? content : yours(g, groups, escape);
  // Unfamiliar rows keep the standard layout instead of guessing at names.
  if (groups.some((group) => !group)) return content;
  // Reconnects redraw the results. Only animate them the first time.
  const fresh = revealed !== g.turn;
  revealed = g.turn;
  const cards = groups.map(({ seats, gain }, i) => {
    const top = g.highlight?.includes(i);
    const badge = !top ? "" : gain === seats.length ? "Full meld" : "Top meld";
    const kind = [top && "winning", seats.length < 2 && "solo"];
    // Smallest groups land first and the biggest meld lands last.
    const delay = Math.round(((groups.length - 1 - i) / groups.length) * 900);
    return `<div class="${kind.filter(Boolean).join(" ")}" style="--delay:${delay}ms">
      ${badge ? `<small class="meld-badge">${badge}</small>` : ""}
      <p class="meld-answer"><b>${escape(g.rows[i][0])}</b> <em>+${gain}</em></p>
      <ul role="list">${seats
        .map((seat) => `<li>${escape(g.players[seat].name)}${seat === g.me ? " (you)" : ""}</li>`)
        .join("")}</ul>
    </div>`;
  });
  return `${g.host ? "" : yours(g, groups, escape)}<div class="answers meld-results${fresh ? " fresh" : ""}">${cards.join("")}</div>`;
}

// Returns the HTML to show in place of the standard round content.
export function enhanceMeld(g, content, escape) {
  if (g.mode !== "meld") return content;
  if (g.phase === "report") return g.rows ? results(g, content, escape) : content;
  if (g.phase !== "write") return content;
  if (g.host) return orbs + content;
  if (g.locked) return `<div class="meld-sent">${orbs}</div>`;
  return (
    content.replace("<input ", '<input enterkeyhint="done" aria-describedby="meldHint" ') +
    '<p id="meldHint">Out of time? Whatever you’ve typed still counts.</p>'
  );
}
