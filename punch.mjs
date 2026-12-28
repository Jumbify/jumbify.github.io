import { duration } from "./pace.mjs";
const prompts = [
  "The last thing you want to hear over a plane’s speakers",
  "A message that would get you kicked out of the family group chat",
  "The only reason a ghost would move out of your house",
  "A terrible slogan for a discount dentist",
  "The real reason dinosaurs disappeared",
  "A weird question to ask at the end of a job interview",
  "What your dog would name you",
  "An ice cream flavor that never made it past testing",
  "The worst thing to find in a fortune cookie",
  "A rejected name for a dating app",
  "What the moon would say if it could finally talk back",
  "A sentence that instantly ruins a wedding toast",
  "Finish the text: ‘Your package was delivered to a safe location, specifically…’",
  "The one line your dentist should never say while holding a drill",
  "Your dog just learned to text. What’s the first message?",
  "A brutally honest name for a fitness tracker",
  "The last thing you heard before the group chat went silent",
  "The world’s least impressive magic trick",
  "An unusual thing to whisper to a bowling ball",
  "What a pirate says when the treasure chest is empty",
  "The first law passed by a toddler president",
  "A warning label that would make you put down a sandwich",
  "The strangest thing to hear from the next bathroom stall",
  "An absolutely useless superhero origin story",
  "A headline from the day cats took over the world",
  "The one thing you shouldn’t say to a driving instructor",
  "A suspiciously specific rule at summer camp",
  "An odd thing for a GPS to announce at midnight",
  "The first thing aliens would complain about on Earth",
  "A terrible reason to wake a sleeping dragon",
  "The title of a horror movie about doing laundry",
  "The real reason a restaurant only has one star",
  "An awkward thing to have engraved on a trophy",
  "A bad excuse for missing your own birthday party",
  "An unusual item to bring to a sword fight",
  "The least inspiring thing to write on a gym wall",
  "An unexpected feature on a luxury toilet",
  "The worst possible last line of a children’s book",
  "A strange thing to yell during a silent auction",
  "The secret ingredient in grandma’s suspiciously good soup",
  "A reason to turn back ten feet from the summit",
  "The slogan of a very honest hotel",
  "The most alarming thing to hear from your barber",
  "An emergency that would make a vampire call the dentist",
  "The first thing a snowman buys with a million dollars",
  "A suspicious thing to write on a moving box",
  "What your fridge thinks when you open it for the sixth time",
  "A bad name for a roller coaster made of wood",
  "A new Olympic event for people who hate exercise",
  "The title of a raccoon’s best-selling memoir",
  "A sign you picked the wrong escape room",
  "A strange thing to ask a mall Santa for",
  "An excuse for getting banned from the aquarium",
  "The real reason the magician needs a volunteer",
  "The name of a band made up entirely of accountants",
  "The last thing you’d want your smart speaker to order",
  "A less glamorous job for a retired fairy godmother",
  "A terrible thing to write on a surprise party invitation",
  "A strange place to discover a tiny door",
  "Something a time traveler would regret bringing to the past",
  "A terrible way to convince someone you’re a doctor",
  "A theme park attraction for extremely tired parents",
  "An odd reason for a lifeguard to blow the whistle",
  "A text that makes you immediately turn the car around",
  "The worst thing to hear right after “Trust me, I’ve done this before”",
  "A rejected flavor of toothpaste",
  "What the tooth fairy actually does with all those teeth",
  "The least threatening thing a villain could steal",
  "A terrible name for a cruise ship",
  "What a goldfish would post online",
  "The real reason the chicken went back across the road",
  "A rule that exists only because of your uncle",
  "The worst superpower to discover during a job interview",
  "What’s written in the fine print on a treasure map",
  "A disappointing thing to pull from a stone instead of a sword",
  "A bad time to break into jazz hands",
  "The most useless button in a spaceship",
  "What pigeons are actually meeting about",
  "A terrible theme for a child’s birthday party",
  "The first rule of Grandma’s secret fight club",
  "Something you don’t want to hear from inside a piñata",
  "A scented candle nobody would buy",
  "The worst prize on a game show",
  "What a scarecrow does on its day off",
  "An unhelpful tip from a survival guide",
  "The real reason the museum closes at night",
  "A bad thing to say when meeting a king",
  "The world’s laziest heist plan",
  "What Bigfoot tells friends about humans",
  "A yoga pose named after a household disaster",
  "The one-star review of heaven",
  "A terrible thing to train a parrot to say",
  "The weirdest item in a wizard’s lost and found",
  "A motivational poster for a sloth’s office",
  "The worst way to find out you’re in a musical",
  "What the elevator is thinking when you press the button again",
  "A crime that only a goose could commit",
  "The name of a perfume for people in a hurry",
  "What a genie says when your wish is too boring",
  "A surprising skill to list under “special talents”",
  "The worst thing to bring to a potluck",
  "A breakup line used by a werewolf",
  "What the other reindeer said behind Rudolph’s back",
  "The final words of an overconfident gingerbread man",
];

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function participants(s) {
  return s.players.length - (s.punch.absent?.length ?? 0);
}

export function start(s, connected = p => !p.away) {
  const ring = shuffle(s.players.flatMap((p, i) => connected(p) ? [i] : []));
  const n = ring.length;
  const finale = s.round === 3;
  if (!s.punchDeck || s.punchDeck.length < (finale ? 1 : n)) {
    const previous = new Set(s.punch?.pairs.map((p) => p.prompt));
    s.punchDeck = shuffle(prompts.filter((p) => !previous.has(p)));
  }
  // Adjacent players in a random ring share a prompt. Shuffle the matchups
  // separately so their order gives away neither the authors nor their seats.
  const absent = s.players.flatMap((_, i) => ring.includes(i) ? [] : [i]);
  // Reserve skipped seats so the writing clock never waits for an unassigned writer.
  const written = Object.fromEntries(absent.map(i => [i, true]));
  const deal = authors => ({ prompt: s.punchDeck.pop(), authors, answers: [], votes: {} });
  const pairs = finale
    ? [deal(ring)]
    : shuffle(ring.map((id, i) => deal(shuffle([id, ring[(i + 1) % n]]))));
  s.punch = { pairs, index: 0, written, finale, absent };
  s.phase = "write";
  s.until = Date.now() + duration(s, finale ? 45000 : 90000);
}

function assignments(s, me) {
  return s.punch.pairs.filter((p) => p.authors.includes(me));
}

function matchup(s) {
  return s.punch.pairs[s.punch.index];
}

function reveal(s) {
  const pair = matchup(s);
  const votes = Object.values(pair.votes);
  pair.points = pair.authors.map((id, i) => {
    const points = !pair.answers[i]
      ? 0
      : !pair.answers[1 - i]
        ? Math.ceil((participants(s) - 2) / 2)
        : votes.filter((v) => v === i).length;
    s.players[id].score += points;
    return points;
  });
  s.phase = "revealPair";
  s.until = Date.now() + (pair.answers.filter(Boolean).length === 1 ? 4500 : 8000);
}

function finishFinale(s) {
  const pair = matchup(s);
  const votes = Object.values(pair.votes);
  pair.points = pair.authors.map((id, i) => {
    const points = 2 * votes.filter(v => v === i).length;
    s.players[id].score += points;
    return points;
  });
  s.phase = "report";
  s.until = null;
}

export function advance(s) {
  if (s.punch.finale) {
    const pair = matchup(s);
    if (s.phase === "write") {
      const authors = pair.authors.filter((_, i) => pair.answers[i]);
      pair.answers = pair.answers.filter(Boolean);
      pair.authors = authors;
      if (authors.length >= 2) {
        s.phase = "vote";
        s.until = Date.now() + duration(s, 30000);
        return;
      }
    }
    return finishFinale(s);
  }
  if (s.phase === "vote") return reveal(s);
  if (s.phase === "revealPair") s.punch.index++;
  else if (s.phase !== "write") return;
  while (matchup(s)) {
    const { answers } = matchup(s);
    if (answers[0] && answers[1]) {
      s.phase = "vote";
      s.until = Date.now() + duration(s, 20000);
      return;
    }
    if (answers[0] || answers[1]) return reveal(s);
    s.punch.index++;
  }
  s.phase = "report";
  s.until = null;
}

export function draft(s, me, value) {
  if (
    s.phase !== "write" ||
    s.punch.written[me] ||
    !Array.isArray(value) ||
    value.length !== (s.punch.finale ? 1 : 2) ||
    !value.every((v) => typeof v === "string" && v.length <= 100)
  )
    return false;
  assignments(s, me).forEach((p, i) => {
    p.answers[p.authors.indexOf(me)] = value[i].trim();
  });
  return true;
}
export function submit(s, me, value) {
  if (!Number.isInteger(me) || !s.players[me] || (s.until != null && Date.now() >= s.until))
    return false;
  if (s.phase === "write") {
    if (
      s.punch.written[me] ||
      !Array.isArray(value) ||
      value.length !== (s.punch.finale ? 1 : 2) ||
      !Array.from(value).every(
        (v) => typeof v === "string" && v.trim() && v.length <= 100,
      )
    )
      return false;
    assignments(s, me).forEach((p, i) => {
      p.answers[p.authors.indexOf(me)] = value[i].trim();
    });
    s.punch.written[me] = true;
    if (Object.keys(s.punch.written).length === s.players.length) advance(s);
  } else if (s.phase === "vote") {
    const { authors, votes } = matchup(s);
    if (s.punch.absent?.includes(me)) return false;
    if (s.punch.finale) {
      if (me in votes || !Number.isInteger(value) || !s.players[authors[value]] || authors[value] === me) return false;
      votes[me] = value;
      if (Object.keys(votes).length === participants(s)) advance(s);
      return true;
    }
    if (authors.includes(me) || me in votes || ![0, 1].includes(value))
      return false;
    votes[me] = value;
    if (Object.keys(votes).length === participants(s) - 2) advance(s);
  } else return false;
  return true;
}

export function view(s, me) {
  const n = participants(s);
  if (s.punch.absent?.includes(me) && ["write", "vote"].includes(s.phase))
    return { prompt: "Round in progress", spectator: true, note: "You were offline when prompts were dealt. You can watch the reveals.", locked: true };
  if (s.punch.finale && s.phase !== "write") {
    const { prompt, authors, answers, votes, points } = matchup(s);
    if (s.phase === "vote") return {
      prompt, choices: answers, disabled: [authors.indexOf(me)],
      locked: me < 0 || me in votes, ready: Object.keys(votes).length,
      total: n, note: "Final showdown · Each vote is worth two points.",
    };
    return {
      prompt, locked: true,
      note: authors.length < 2 ? "Too few entries to vote." : "Two points per vote.",
      rows: authors.map((id, i) => [s.players[id].name + " +" + points[i], answers[i]]),
    };
  }
  const base = { locked: true, ready: 0, total: 0 };
  if (s.phase === "write") {
    const locked = me < 0 || !!s.punch.written[me];
    return {
      prompt: locked && me >= 0 ? "Punchlines locked in!" : s.punch.finale ? "Final showdown" : "Write two punchlines",
      note: s.punch.finale ? "Same prompt for everyone. Each vote earns two points!" : "Two writers per prompt. Keep your answers secret!",
      draft: locked
        ? undefined
        : assignments(s, me).map((p) => p.answers[p.authors.indexOf(me)] ?? ""),
      fields: locked ? undefined : assignments(s, me).map((p) => p.prompt),
      locked,
      ready: Object.keys(s.punch.written).length - (s.players.length - n),
      total: n,
    };
  }
  if (s.phase === "report") {
    return {
      ...base,
      prompt: "Round complete",
      note: "Each vote earns one point.",
    };
  }
  const { prompt, answers, authors, votes, points } = matchup(s);
  const progress = {
    matchup: s.punch.index + 1,
    matchups: s.punch.pairs.length,
    ...(me in votes ? { pick: votes[me] } : {}),
  };
  if (s.phase === "vote") {
    const author = authors.includes(me);
    return {
      prompt,
      ...progress,
      choices: answers,
      locked: me < 0 || author || me in votes,
      ready: Object.keys(votes).length,
      total: n - 2,
      note: author
        ? "You wrote one of these. Let the others decide!"
        : me in votes
          ? "Vote locked."
          : "Vote for the funniest answer.",
    };
  }
  return {
    ...base,
    prompt,
    ...progress,
    unopposed: !answers[0] || !answers[1],
    highlight: points[0] === points[1] ? [] : [points[0] > points[1] ? 0 : 1],
    rows: authors.map((id, i) => [
      s.players[id].name + " +" + points[i],
      answers[i] || "No answer",
      { author: id, points: points[i] },
    ]),
    note:
      !answers[0] || !answers[1]
        ? "Unopposed answer earns half the audience votes, rounded up."
        : points[0] === points[1]
          ? "Tie!"
          : "One point per vote.",
  };
}
