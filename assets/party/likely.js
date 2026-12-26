let revealed;

// Replaces the round content for Most Likely. The TV roster passes through
// untouched because renderRound swaps it in place as votes arrive.
export function enhanceLikely(g, content, escape) {
  if (g.mode !== "likely") return content;
  if (g.phase === "report") {
    // Reconnects redraw this screen. Only animate the first reveal.
    const key = g.turn + g.prompt;
    if (key === revealed) return content;
    revealed = key;
    return content + '<i class="likely-fresh" hidden></i>';
  }
  if (g.host || !g.choices) return content;
  // Never show the pick: the next person on the couch can see this phone.
  if (g.locked)
    return '<div class="likely-sealed" aria-hidden="true"><span>?</span></div>';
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
