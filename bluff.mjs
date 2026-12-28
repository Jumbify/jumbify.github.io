import { duration } from "./pace.mjs";
import { extraCards } from "./trivia-extra.mjs";
// Each card contains a question, the answer, two house bluffs and optional answer aliases.
const cards = [
  ...extraCards,
  // https://www.smithsonianmag.com/smart-news/scientists-have-solved-mystery-how-wombats-poop-cubes-180976898/
  [
    "Which Australian marsupial leaves cube-shaped droppings?",
    "Wombat",
    "Wallaby",
    "Quokka",
    "Wombats",
  ],
  // https://nationalzoo.si.edu/animals/news/why-are-flamingos-pink-and-other-flamingo-facts
  [
    "What family of pigments gives flamingos their pink feathers?",
    "Carotenoids",
    "Flavonoids",
    "Betalains",
    "Carotenoid",
  ],
  // https://australian.museum/learn/animals/mammals/platypus/
  [
    "Where on a male platypus would you find its venomous spurs?",
    "Ankles",
    "Bill",
    "Tail",
    "Hind legs",
    "Hind leg",
    "Back leg",
    "Legs",
    "Ankle",
    "Rear ankles",
    "Back legs",
    "Hind ankles",
    "Feet",
    "Hind feet",
  ],
  // https://www.nhm.ac.uk/discover/octopuses-keep-surprising-us-here-are-eight-examples-how.html
  [
    "What metal helps an octopus carry oxygen in its blue blood?",
    "Copper",
    "Zinc",
    "Cobalt",
    "Cu",
  ],
  // https://www.smithsonianmag.com/smart-news/longest-running-web-cam-goes-offline-month-180972946/
  [
    "What did the first webcam keep an eye on in Cambridge’s Trojan Room?",
    "Coffee pot",
    "Printer",
    "Doorway",
    "Coffee",
    "Coffee machine",
    "Coffee maker",
    "Pot of coffee",
  ],
  // https://www.usgs.gov/volcanoes/crater-lake
  [
    "Which volcano collapsed to form the basin of Oregon’s Crater Lake?",
    "Mount Mazama",
    "Mount Hood",
    "Mount Shasta",
    "Mazama",
    "Mt Mazama",
  ],
  // https://www.nasa.gov/missions/apollo/apollo-14/apollo-14-demonstrated-spaceflight-challenges-are-solvable/
  [
    "Which sport did Alan Shepard try on the Moon in 1971?",
    "Golf",
    "Bowling",
    "Baseball",
  ],
  // https://www.olympics.com/ioc/news/new-sports-take-a-bow
  [
    "Which rope-pulling team event last featured at the Olympics in 1920?",
    "Tug of war",
    "Bell racing",
    "Anchor haul",
    "Tug o war",
  ],
  // https://science.nasa.gov/venus/venus-facts/
  [
    "Which planet takes about 243 Earth days to spin around once?",
    "Venus",
    "Mercury",
    "Neptune",
  ],
  // https://www.guinnessworldrecords.com/world-records/tallest-dog-%28ever%29
  [
    "What breed was Zeus, the Michigan dog that stood 44 inches tall at the shoulder?",
    "Great Dane",
    "Irish wolfhound",
    "Saint Bernard",
  ],
  // https://www.guinnessworldrecords.com/world-records/67619-longest-attack-of-hiccups
  [
    "What was Charles Osborne trying to weigh when his 68-year case of hiccups started?",
    "Hog",
    "Pumpkin",
    "Sack of flour",
    "Pig",
    "Swine",
    "Boar",
  ],
  // https://www.smithsonianmag.com/science-nature/from-gunpowder-to-teeth-whitener-the-science-behind-historic-uses-of-urine-442390/
  [
    "Which bodily fluid did ancient Roman laundries collect to clean clothes?",
    "Urine",
    "Sweat",
    "Saliva",
    "Pee",
  ],
  // https://www.smithsonianmag.com/blogs/national-museum-of-natural-history/2019/11/18/check-out-monopoly-board-you-wish-you-had-kid/
  [
    "Which classic board game evolved from Elizabeth Magie’s The Landlord’s Game?",
    "Monopoly",
    "Clue",
    "Risk",
  ],
  // https://www.smithsonianmag.com/smart-news/why-were-medieval-knights-always-fighting-snails-1728888/
  [
    "What shelled mollusk often duels knights in the margins of medieval manuscripts?",
    "Snail",
    "Clam",
    "Oyster",
    "Snails",
    "Giant snail",
  ],
  // https://www.smithsonianmag.com/arts-culture/brief-but-global-history-ketchup-180969725/
  [
    "In E. Smith’s The Compleat Housewife, what fish forms the base of a ketchup recipe?",
    "Anchovies",
    "Herring",
    "Sardines",
    "Anchovy",
  ],
  // https://www.smithsonianmag.com/blogs/american-womens-history-initiative/2019/07/11/women-apollo/
  [
    "Which underwear brand is linked to the company that sewed Apollo spacesuits?",
    "Playtex",
    "Hanes",
    "Jockey",
  ],
  // https://www.smithsonianmag.com/innovation/accidental-invention-bubble-wrap-180971325/
  [
    "What kind of home decor were the inventors of Bubble Wrap trying to make?",
    "Wallpaper",
    "Curtains",
    "Carpet",
    "Textured wallpaper",
    "Wall covering",
  ],
  // https://science.nasa.gov/solar-system/10-things-dust-in-the-wind-on-mars-and-well-beyond/
  [
    "What explosive powder did Apollo astronauts compare the smell of Moon dust to?",
    "Gunpowder",
    "Flash powder",
    "Blasting flour",
    "Spent gunpowder",
    "Burnt gunpowder",
    "Black powder",
  ],
  // https://www.visitscotland.com/things-to-do/culture-history
  [
    "Which mythical creature is Scotland’s national animal?",
    "Unicorn",
    "Dragon",
    "Griffin",
    "Unicorns",
  ],
  // https://www.guinnessworldrecords.com/world-records/oldest-cat-ever
  [
    "How many full years did Creme Puff, the record-holding cat, live?",
    "38",
    "31",
    "43",
    "38 years",
    "Thirty eight",
    "Thirty eight years",
  ],
  // https://www.fisheries.noaa.gov/species/narwhal
  [
    "What body part grows into a narwhal’s long spiral tusk?",
    "Tooth",
    "Nose",
    "Jawbone",
    "Teeth",
    "Canine",
    "Canine tooth",
  ],
  // https://oceanservice.noaa.gov/facts/greenland-shark.html
  [
    "Which species of shark can live for more than 250 years in the cold North Atlantic?",
    "Greenland shark",
    "Basking shark",
    "Blue shark",
    "Greenland",
  ],
  // https://pubs.usgs.gov/fs/baikal/
  [
    "Which lake in Siberia holds about one fifth of the world's liquid surface fresh water?",
    "Baikal",
    "Ladoga",
    "Onega",
    "Lake Baikal",
  ],
  // https://spaceplace.nasa.gov/all-about-uranus/en/
  [
    "Which planet rolls around the Sun spinning almost completely on its side?",
    "Uranus",
    "Saturn",
    "Mars",
  ],
];
function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
function key(text) {
  return (
    text
      .normalize("NFKD")
      .toLowerCase()
      .replace(/^\s*(?:the|an?)\s+/, "")
      .replace(/[^\p{L}\p{N}]/gu, "") || text.trim().toLowerCase()
  );
}
export function start(s) {
  if (!s.triviaDeck?.length) s.triviaDeck = shuffle([...cards]);
  s.bluff = { card: s.triviaDeck.pop(), entries: {}, votes: {} };
  s.phase = "write";
  s.until = Date.now() + duration(s, 45000);
}
export function advance(s) {
  const { card, entries, votes } = s.bluff;
  if (s.phase === "write") {
    const [, truth, fakeA, fakeB, ...aliases] = card;
    const accepted = new Set([truth, ...aliases].map(key));
    const bluffs = new Map();
    const correct = [];
    for (const [player, text] of Object.entries(entries)) {
      const id = key(text);
      if (accepted.has(id)) correct.push(+player);
      else {
        if (!bluffs.has(id)) bluffs.set(id, { text, authors: [] });
        bluffs.get(id).authors.push(+player);
      }
    }
    for (const text of shuffle([fakeA, fakeB])) {
      if (bluffs.size >= 2) break;
      if (!bluffs.has(key(text))) bluffs.set(key(text), { text, authors: [] });
    }
    const options = shuffle([
      { text: truth, authors: [], truth: true },
      ...bluffs.values(),
    ]);
    s.bluff.options = options;
    const truthIndex = options.findIndex((o) => o.truth);
    s.bluff.automatic = correct.length;
    for (const i of correct) votes[i] = truthIndex;
    s.phase = "vote";
    s.until = Date.now() + duration(s, 25000);
    if (correct.length === s.players.length) advance(s);
    return;
  }
  if (s.phase !== "vote") return;
  const multiplier = s.round === 5 ? 2 : 1;
  for (const [player, index] of Object.entries(votes)) {
    const option = s.bluff.options[index];
    option.count = (option.count || 0) + 1;
    (option.voters ??= []).push(s.players[player].name);
    if (option.truth) s.players[player].score += 2 * multiplier;
    else for (const i of option.authors) s.players[i].score += multiplier;
  }
  s.phase = "report";
  s.until = null;
}

export function submit(s, me, value) {
  if (!Number.isInteger(me) || !s.players[me] || (s.until != null && Date.now() >= s.until))
    return false;
  const { entries, votes, options } = s.bluff;
  if (s.phase === "write") {
    if (
      me in entries ||
      !Array.isArray(value) ||
      value.length !== 1 ||
      typeof value[0] !== "string"
    )
      return false;
    const text = value[0].trim().replace(/\s+/g, " ");
    if (!text || text.length > 100) return false;
    entries[me] = text;
    if (Object.keys(entries).length === s.players.length) advance(s);
  } else if (s.phase === "vote") {
    if (
      me in votes ||
      !Number.isInteger(value) ||
      !options[value] ||
      options[value].authors.includes(me)
    )
      return false;
    votes[me] = value;
    if (Object.keys(votes).length === s.players.length) advance(s);
  } else return false;
  return true;
}

export function view(s, me) {
  const { entries, votes, options, card } = s.bluff;
  const writing = s.phase === "write";
  const double = s.round === 5;
  const submitted = writing ? entries : votes;
  const info = {
    prompt: card[0],
    ready: Object.keys(submitted).length,
    total: s.players.length,
    locked: me < 0 || me in submitted || s.phase === "report",
  };
  if (writing) {
    info.note = double
      ? "Double stakes! Earn 2 points per player fooled."
      : "Make up a believable answer. Earn 1 point per player fooled.";
    if (!info.locked) info.fields = ["Your bluff"];
  } else if (s.phase === "vote") {
    info.ready -= s.bluff.automatic ?? 0;
    info.choices = options.map(
      (o) =>
        o.text
          .replace(/^(the|an?)\s+/i, "")
          .replace(/[.!?,;:]+$/, "")
          .trim()
          .toUpperCase() || o.text.toUpperCase(),
    );
    info.disabled = options.flatMap((o, i) =>
      o.authors.includes(me) ? [i] : [],
    );
    info.note =
      me in votes && !info.disabled.length && me in entries
        ? "You wrote the truth! Your vote counts automatically."
        : me in votes
          ? "Vote locked. Waiting for the reveal."
          : `Find the truth for ${double ? 4 : 2} points. You can’t pick your own bluff.`;
  } else if (s.phase === "report") {
    // Lead with the truth, then the bluffs that fooled the most people.
    const ranked = [...options].sort(
      (a, b) => !!b.truth - !!a.truth || (b.count || 0) - (a.count || 0),
    );
    info.highlight = [0];
    info.note = "Truth · " + card[1];
    info.rows = ranked.map(
      ({ text, authors, truth, count = 0, voters = [] }, i) => [
        text,
        (truth
          ? "Truth"
          : authors.map((i) => s.players[i].name).join(", ") || "House bluff") +
          " · " +
          count +
          (count === 1 ? " vote" : " votes") +
          (!truth && authors.length && voters.length
            ? " · Fooled " + voters.join(", ")
            : ""),
        {
          authors,
          count,
          fooled: !truth && authors.length ? voters : [],
          picked: me >= 0 && options[votes[me]] === ranked[i],
        },
      ],
    );
  }
  return info;
}
