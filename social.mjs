export const packs = {
  Family: [
    "befriend a squirrel on vacation",
    "remember everyone’s birthday",
    "turn a cardboard box into a spaceship",
    "get lost following a map",
    "eat dessert before dinner",
    "win a game show",
    "know every word to a cartoon theme song",
    "start a dance party in the kitchen",
    "bring home a stray animal",
    "laugh so hard they snort",
    "fall asleep at the movies",
    "invent a holiday",
  ],
  Friends: [
    "accidentally join a cult",
    "become famous for a terrible idea",
    "make a friend in a bathroom line",
    "plan a trip and miss the flight",
    "be on a first-name basis with a delivery driver",
    "survive a zombie outbreak",
    "start a podcast after one good conversation",
    "take over the music at a wedding",
    "move abroad on a whim",
    "go viral without noticing",
    "organize a group trip five years in advance",
    "show up to the wrong party and stay",
  ],
  Savage: [
    "lose an argument with a toddler",
    "get fired on a day off",
    "become unbearable after winning ten dollars",
    "give a TED talk on something they just googled",
    "turn an apology into a speech about themselves",
    "get scammed by their own fake account",
    "call a group meeting that could have been a text",
    "buy followers for a pet account",
    "leave a one-star review for the weather",
    "blame their alarm after a noon appointment",
    "give relationship advice nobody asked for",
    "ask for a refund on a free sample",
  ],
  Couples: [
    "plan a surprise date and spoil it",
    "turn a quick goodbye into an hour",
    "adopt a pet after one look",
    "keep the first movie ticket",
    "say I love you first",
    "forget which side of the bed is theirs",
    "steal the covers",
    "write a love song",
    "start a matching outfit tradition",
    "propose on a mountain",
    "cry during wedding vows",
    "watch the next episode in secret",
  ],
  "After Dark": [
    "send a risky text at 2 a.m.",
    "flirt their way past a velvet rope",
    "kiss someone and forget their name",
    "invite an ex to karaoke",
    "wake up with a mystery tattoo",
    "take a date to a haunted house",
    "organize an afterparty at breakfast",
    "keep a secret dating profile",
    "meet a soulmate at last call",
    "leave a party with the DJ",
    "sneak out of a bad date through a window",
    "spill a secret during a toast",
  ],
};
const prompts = [
  "Something you should never microwave",
  "A food you eat straight from the jar",
  "An animal that would make a lousy roommate",
  "A fruit you would put in a smoothie",
  "A superhero power worth having",
  "A color for a getaway car",
  "Something you lose in the couch",
  "A topping that divides pizza lovers",
  "A movie snack",
  "A reason to leave a party early",
  "A word a parrot might say",
  "An animal you would ride into battle",
  "An instrument that annoys the neighbors",
  "A smell that reminds you of summer",
  "Something you pack and never use",
  "A job a robot could do",
  "A food you can eat with one hand",
  "Something you wish you could mute",
  "A place you should never start singing",
  "A flavor of birthday cake",
  "An animal with a great mustache",
  "A country famous for its food",
  "Something you would bring to a desert island",
  "A food that tastes better cold",
  "A famous fictional detective",
  "Something that glows in the dark",
  "A drink served with ice",
  "A word that rhymes with blue",
  "A sport played on grass",
  "A reason your phone might die",
  "Something you keep under your bed",
  "A name for a golden retriever",
  "A sound that wakes you up",
  "A city for a weekend getaway",
  "A vegetable kids refuse to eat",
  "Something you would buy after winning the lottery",
  "A thing that comes in pairs",
  "A word you shout on a roller coaster",
  "A food that makes a mess",
  "Something you would hate to step on",
];
export function start(s) {
  const vote = s.mode === "likely";
  const bank = vote
    ? s.pack === "Custom"
      ? s.custom
      : packs[s.pack]
    : prompts;
  let available = bank.filter((p) => !s.used.includes(p));
  if (!available.length) {
    // Carry this match's prompts across a deck refill.
    s.used = s.used.slice(s.used.length - (s.round - 1));
    available = bank.filter((p) => !s.used.includes(p));
  }
  const topic = available[Math.floor(Math.random() * available.length)];
  s.used.push(topic);
  s.prompt = vote
    ? "Who’s most likely to " + topic.replace(/\?+$/, "") + "?"
    : topic;
  s.entries = {};
  s.phase = vote ? "vote" : "write";
  s.until = Date.now() + 30000;
}
function normalize(text) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\p{P}\s]/gu, "");
}
export function submit(s, me, value) {
  if (me in s.entries) return false;
  if (s.mode === "likely") {
    if (!Number.isInteger(value) || !s.players[value]) return false;
    s.entries[me] = value;
  } else {
    if (
      !Array.isArray(value) ||
      value.length !== 1 ||
      typeof value[0] !== "string"
    )
      return false;
    const text = value[0].trim();
    if (!text || text.length > 100 || !normalize(text)) return false;
    s.entries[me] = text;
  }
  if (Object.keys(s.entries).length === s.players.length) advance(s);
  return true;
}
export function advance(s) {
  const vote = s.mode === "likely";
  const groups = new Map();
  for (const [id, value] of Object.entries(s.entries)) {
    const key = vote ? value : normalize(value);
    if (!groups.has(key))
      groups.set(key, {
        label: vote ? s.players[key].name : value,
        people: [],
      });
    groups.get(key).people.push(s.players[id]);
  }
  const ranked = [...groups.values()].sort(
    (a, b) =>
      b.people.length - a.people.length || a.label.localeCompare(b.label),
  );
  const best = ranked[0]?.people.length;
  const unanimous = best === s.players.length;
  s.rows = ranked.map(({ label, people }) => {
    const count = people.length;
    const gain = vote ? Number(count === best) : count - 1 + Number(unanimous);
    for (const player of people) player.score += gain;
    return [
      label,
      vote
        ? count + (count === 1 ? " vote" : " votes")
        : people.map((p) => p.name).join(", ") + " · +" + gain,
    ];
  });
  s.note = !best
    ? "Time’s up. No entries."
    : vote
      ? "Top picks earn their voters a point."
      : unanimous
        ? "Everyone matched! One extra point each."
        : "One point per matching friend.";
  s.phase = "report";
  s.until = null;
}
export function view(s, me) {
  const { prompt } = s;
  if (s.phase === "report") return { prompt, rows: s.rows, note: s.note };
  const progress = {
    prompt,
    ready: Object.keys(s.entries).length,
    total: s.players.length,
    locked: me in s.entries,
  };
  return s.mode === "likely"
    ? {
        ...progress,
        choices: s.players.map((p) => p.name),
        note:
          me in s.entries
            ? "Vote locked. Watch the TV!"
            : "Pick one person, including yourself. Votes stay secret.",
      }
    : {
        ...progress,
        fields: ["Your answer"],
        note: "Think like your friends. Short answers work best.",
      };
}
