// Use the same equivalences when accepting guesses and rejecting obvious clues.
const aliases = new Map([
  ["cookies", "cookie"],
  ["movies", "movie"],
  ["brownies", "brownie"],
  ["zombies", "zombie"],
  ["smoothies", "smoothie"],
  ["selfies", "selfie"],
  ["puppies", "puppy"],
  ["buses", "bus"],
  ["tomatoes", "tomato"],
  ["potatoes", "potato"],
  ["heroes", "hero"],
  ["doughnut", "donut"],
  ["aeroplane", "airplane"],
  ["grey", "gray"],
  ["colour", "color"],
  ["theatre", "theater"],
  ["mice", "mouse"],
  ["geese", "goose"],
  ["teeth", "tooth"],
  ["feet", "foot"],
  ["children", "child"],
  ["wolves", "wolf"],
  ["knives", "knife"],
  ["leaves", "leaf"],
]);
function singular(w) {
  if (aliases.has(w)) return aliases.get(w);
  if (/[^aeiou]ies$/.test(w) && w.length > 4) return w.slice(0, -3) + "y";
  if (/(ches|shes|xes|sses|zzes)$/.test(w)) return w.slice(0, -2);
  if (
    w.length > 3 &&
    w.endsWith("s") &&
    !/(ss|us|is|ous|news|gas|bus|series|species)$/.test(w)
  )
    return w.slice(0, -1);
  return w;
}
export function wordKey(text) {
  const words = text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\p{M}/gu, "")
    .replace(/['’]/g, "")
    .split(/[\p{P}\s]+/u)
    .filter(Boolean);
  const tokens = words.filter((w) => !["the", "an", "a"].includes(w));
  return (tokens.length ? tokens : words)
    .map((w) => aliases.get(singular(w)) ?? singular(w))
    .join("");
}
