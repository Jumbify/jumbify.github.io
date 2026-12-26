import { since } from "./motion.js";

// Replaces the round content for Most Likely. The TV roster stays inside
// because renderRound swaps it in place as votes arrive.
export function enhanceLikely(g, content, escape) {
  if (g.mode !== "likely") return content;
  // An empty sash waits for whoever the room picks.
  if (g.host && g.phase === "vote")
    return content + '<div class="sash sash-blank" aria-hidden="true"></div>';
  if (g.host || !g.choices) return content;
  // Never show the pick: the next person on the couch can see this phone.
  if (g.locked)
    return `<svg class="likely-sealed" style="${since("sealed")}" viewBox="0 0 240 170" aria-hidden="true">
      <g stroke="#7d1547" stroke-width="5" stroke-linejoin="round">
        <path d="M12 42H228V158H12Z" fill="#fff3f9"/>
        <path d="M14 156 96 92M226 156 144 92" fill="none"/>
        <path class="likely-flap" d="M12 42H228L120 118Z" fill="#ffd3e7"/>
        <g class="likely-seal"><path d="M104 104 96 150 112 141 120 152 128 141 144 150 136 104Z" fill="#e0307e"/>
        <path d="M120 66l7 7 10-2 4 9 9 4-1 10 6 8-6 8 1 10-9 4-4 9-10-2-7 7-7-7-10 2-4-9-9-4 1-10-6-8 6-8-1-10 9-4 4-9 10 2Z" fill="#ffd84d"/>
        <path d="M120 86l5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2Z" fill="#fff" stroke-width="3.5"/></g>
      </g></svg>`;
  return (
    '<div class="picks" role="group" aria-label="Choose a person">' +
    g.choices
      .map(
        (name, i) =>
          `<button data-index="${i}"><span>${escape(name)}</span>${i === g.me ? " <em>You</em>" : ""}</button>`,
      )
      .join("") +
    "</div>"
  );
}

// A shared award arrives as one string. Split it on whole player names, since
// a name can contain an ampersand too.
export function honored(outcome, names) {
  if (!outcome) return [];
  for (const name of names) {
    if (outcome === name) return [name];
    if (!outcome.startsWith(name + " & ")) continue;
    const rest = honored(outcome.slice(name.length + 3), names.filter((n) => n !== name));
    if (rest) return [name, ...rest];
  }
  return null;
}

// A sash for each pick, then the title they won.
export function likelyAward(g, escape) {
  const names = honored(g.outcome, g.players.map((p) => p.name)) ?? [g.outcome];
  return `<div class="award" style="--sashes:${names.length}">
    <div class="sashes">${names
      .map((name, i) => `<b class="outcome sash" style="--i:${i}">${escape(name)}</b>`)
      .join("")}</div>
    <strong>${escape(g.award || "")}</strong></div>`;
}
