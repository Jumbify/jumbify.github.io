export const slideMs = 6000;
export const tutorialMs = 3 * slideMs;

export function gameId(g) {
  return g.fuse
    ? "short-fuse"
    : g.arcade
      ? "knockout"
      : g.signal
        ? "signal"
        : g.mode || "create";
}
