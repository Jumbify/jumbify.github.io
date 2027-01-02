import test from "node:test";
import assert from "node:assert/strict";
import { act, roundView, timeout, modes, skipAbsent } from "../rounds.mjs";

import { packs } from "../awards.mjs";

test("every Most Likely card has its own award", () => {
  const cards = Object.values(packs).flatMap(Object.entries);
  assert.equal(cards.length, 160);
  for (const column of [0, 1]) {
    const values = cards.map((card) => card[column].trim());
    assert(!values.includes(""));
    assert.equal(new Set(values).size, cards.length);
  }
});

function setup(mode, n = 3) {
  const s = {
    phase: "lobby",
    pack: "Family",
    mode,
    round: 1,
    turn: 0,
    used: [],
    custom: [],
    players: Array.from({ length: n }, (_, i) => ({
      name: "Fox" + i,
      score: 0,
    })),
  };
  const send = (me, type, extra = {}) =>
    act(s, me, { type, turn: s.turn, ...extra }, () => true);
  return {
    s,
    send,
    play: (me, value) => send(me, "submit", { value }),
    view: (me = -1) => roundView(s, s.players, me),
  };
}
test("only a host can start, advance and reset a room, and old submissions expire", () => {
  for (const mode of Object.keys(modes)) {
    const { s, send, play } = setup(mode, modes[mode].min ?? 3);
    assert(!setup(mode, 2).send(-1, "start"));
    assert(!send(0, "start"));
    assert(send(-1, "start"));
    assert(!send(-1, "next"));
    assert(!send(0, "reset"));
    assert(!send(0, "submit", { turn: 0, value: 0 }));
    if (mode === "coup") {
      assert.equal(s.until, null);
      assert(send(-1, "reset"));
      assert.equal(s.phase, "lobby");
      continue;
    }
    s.until = Date.now() - 1;
    assert(!play(0, 0));
    for (let i = 0; i < 4 && s.phase !== "report"; i++) timeout(s);
    assert.equal(s.phase, "report");
    assert(!send(0, "next"));
    if (mode === "pinpoint") {
      assert(!send(-1, "next"));
      timeout(s);
    } else assert(send(-1, "next"));
    assert.equal(s.round, 2);
    assert(send(-1, "reset"));
    assert.equal(s.phase, "lobby");
  }
});
test("Most Likely hides interim scores and splits tied top picks without exposing voter order", () => {
  const { s, send, play, view } = setup("likely", 5);
  assert(!send(0, "settings", { pack: "Savage" }));
  assert(!send(-1, "settings", { pack: "Custom", words: [" "] }));
  assert(send(-1, "settings", { pack: "Custom", words: ["dance", "sing"] }));
  assert.equal(view(0).custom, undefined);
  assert(send(-1, "start"));
  assert.equal(s.rounds, 2);
  assert(!play(0, 5));
  assert(play(0, 2));
  assert(!play(0, 1));
  assert.equal(view().entries, undefined);
  for (const [i, pick] of [
    [1, 1],
    [2, 2],
    [3, 1],
    [4, 4],
  ])
    assert(play(i, pick));
  for (const screen of [view(), view(0)]) {
    assert.equal(screen.rows, undefined);
    assert.equal(screen.outcome, "Fox1 & Fox2");
    assert.equal(screen.award, "People’s Choice");
    assert.doesNotMatch(JSON.stringify(screen), /[0-9] votes?/);
  }
  assert(view().players.every((p) => p.score === 0));
  assert.deepEqual(
    s.players.map((p) => p.score),
    [1, 1, 1, 1, 0],
  );
  const prompt = s.prompt;
  send(-1, "next");
  assert.notEqual(s.prompt, prompt);
  timeout(s);
  assert.equal(view().players[0].score, 1);
  assert(!send(-1, "next"));
});
test("Mind Meld only reveals submitted answers together and scores normalized matches", () => {
  const { s, send, play, view } = setup("meld");
  send(-1, "start");
  s.players[0].name = "Ann";
  s.players[1].name = "Bo";
  s.players[2].name = "Ann, Bo";
  assert(!play(0, ["?!"]));
  assert(play(0, ["Ice cream"]));
  assert(!JSON.stringify(view()).includes("Ice cream"));
  assert(!play(0, ["Other"]));
  assert(play(1, ["ice-cream!"]));
  timeout(s);
  assert.deepEqual(view().rows[0][2], { seats: [0, 1], gain: 1 });
  assert.deepEqual(
    s.players.map((p) => p.score),
    [1, 1, 0],
  );
  send(-1, "next");
  for (let i = 0; i < 3; i++) assert(play(i, ["Ａ"]));
  assert.deepEqual(
    s.players.map((p) => p.score),
    [4, 4, 3],
  );
});
test("Most Likely does not repeat a question in a match, including on rematch", () => {
  const { s, send } = setup("likely");
  for (let game = 0; game < 5; game++) {
    const seen = new Set();
    assert(send(-1, "start"));
    for (let i = 0; i < 8; i++) {
      assert(!seen.has(s.prompt));
      seen.add(s.prompt);
      timeout(s);
      if (i < 7) assert(send(-1, "next"));
    }
    send(-1, "reset");
  }
});

test("Most Likely needs consensus, and highlights the top pick", () => {
  const { s, send, play, view } = setup("likely");
  send(-1, "start");
  for (let i = 0; i < 3; i++) play(i, i);
  assert(s.players.every((p) => !p.score));
  assert.equal(view().outcome, "");
  assert.equal(view().award, "");
  send(-1, "next");
  for (let i = 0; i < 3; i++) play(i, 1);
  assert.equal(view().outcome, "Fox1");
  assert.equal(view().award, packs.Family[s.used.at(-1)]);
  assert(view().award);
  assert.equal(view(1).rows, undefined);
});
test("common variants match, and away players don't block a unanimous bonus", () => {
  const { s, send, play } = setup("meld", 4);
  send(-1, "start");
  s.players[3].away = true;
  for (const [i, text] of ["the café", "cafes", "Cafe"].entries())
    play(i, [text]);
  skipAbsent(s);
  assert.deepEqual(
    s.players.map((p) => p.score),
    [3, 3, 3, 0],
  );
});
test("missing audience and writer do not stall the other games", () => {
  for (const mode of ["bluff", "punch", "likely"]) {
    const { s, send, play, view } = setup(mode, 4);
    send(-1, "start");
    s.players[3].away = true;
    for (let i = 0; i < 3; i++)
      play(
        i,
        mode === "likely"
          ? 1
          : mode === "punch"
            ? ["one", "two"]
            : ["bluff" + i],
      );
    skipAbsent(s);
    assert.notEqual(s.phase, "write");
    if (s.phase === "vote") {
      for (let i = 0; i < 3; i++) {
        const v = view(i);
        if (!v.locked)
          play(
            i,
            v.choices.findIndex((_, j) => !v.disabled?.includes(j)),
          );
      }
      skipAbsent(s);
      assert.notEqual(s.phase, "vote");
    }
  }
});

test("Mind Meld deals 72 unique prompts over twelve matches", () => {
  const { s, send } = setup("meld");
  const seen = new Set();
  for (let i = 0; i < 12; i++) {
    assert(send(-1, "start"));
    for (let j = 0; j < 6; j++) {
      assert(!seen.has(s.prompt));
      seen.add(s.prompt);
      timeout(s);
      if (j < 5) assert(send(-1, "next"));
    }
    assert(send(-1, "reset"));
  }
});

test("Pinpoint keeps targets and guesses private and rotates the guide", () => {
  const { s, send, play, view } = setup("pinpoint", 5);
  assert(send(-1, "start"));
  assert.equal(s.rounds, 5);
  s.pin.target = 50;
  assert.equal(view(0).target, 50);
  assert.equal(view().target, undefined);
  assert.equal(view(1).target, undefined);
  assert(!play(1, "ready"));
  assert(play(0, "ready"));
  assert(!play(0, 50));
  for (const invalid of [-1, 101, 1.2, null, "50"]) assert(!play(1, invalid));
  assert(play(1, 45));
  assert(!play(1, 50));
  assert.equal(view(1).guess, 45);
  for (const i of [-1, 2]) {
    assert.equal(view(i).guess, undefined);
    assert.equal(view(i).target, undefined);
  }
  assert(play(2, 60));
  assert(play(3, 30));
  assert(play(4, 71));
  assert.equal(view().target, 50);
  assert.deepEqual(s.players.map(p => p.score), [2, 3, 2, 1, 0]);
  timeout(s);
  assert.equal(view().guide, 1);
  assert.equal(view(0).target, undefined);
  assert.notDeepEqual(s.used[0], s.used[1]);
});

test("Pinpoint skips missing clues and scores locked guesses at timeout", () => {
  const { s, send, play, view } = setup("pinpoint");
  send(-1, "start");
  s.players[0].away = true;
  skipAbsent(s);
  assert.equal(s.phase, "report");
  assert(view().skipped);
  timeout(s);
  assert(play(1, "ready"));
  s.pin.target = 0;
  assert(play(2, 0));
  timeout(s);
  assert.deepEqual(s.players.map(p => p.score), [0, 3, 3]);
});

test("Double Agent limits word access and Handler actions, then seals votes", () => {
  assert(!setup("agent", 3).send(-1, "start"));
  const { s, send, play, view } = setup("agent", 4);
  assert(send(-1, "start"));
  const { handler, spy, word } = s.agent;
  const others = [0, 1, 2, 3].filter(i => i !== handler && i !== spy);
  for (const seat of [-1, ...others]) {
    assert.equal(view(seat).secret, undefined);
    assert.equal(view(seat).hint, null);
    // Not under any other name either.
    assert(!Object.values(view(seat)).includes(word));
    assert(!play(seat, "solved"));
  }
  assert.equal(view(handler).secret, word);
  assert.equal(view(spy).secret, word);
  assert(!play(spy, "No"));
  assert(!play(handler, "Yes!"));
  const turn = s.turn;
  for (let i = 0; i < 6; i++) assert(play(handler, "Maybe"));
  assert(!send(handler, "submit", { turn, value: "Yes" }));
  assert.equal(view().hint, word[0].toUpperCase());
  assert.equal(view().answer, undefined);
  assert(play(handler, "solved"));
  assert.equal(view().answer, word);
  assert(!JSON.stringify(view()).includes("caught"));
  for (const invalid of [handler, others[0], "1", 1.1, -1, 4])
    assert(!play(others[0], invalid));
  assert(play(others[0], spy));
  assert(!play(others[0], others[1]));
  assert.equal(view().votes, undefined);
  assert.equal(view().done, undefined);
  assert(play(others[1], spy));
  assert(play(handler, spy));
  assert(play(spy, others[0]));
  assert.equal(s.phase, "report");
  assert.equal(s.agent.caught, true);
  assert.deepEqual(s.players.map(p => p.score), s.players.map((_, i) => i === spy ? 0 : 3));
  assert(!act(s, -1, {turn: s.turn, type: "next"}, p => p !== s.players[0]));
  assert(send(-1, "next"));
  assert.notEqual(s.agent.word, word);
  assert.notEqual(s.agent.handler, handler);
});

test("Double Agent caps answers, awards an escaped tie and skips a missing Handler", () => {
  const { s, send, play } = setup("agent", 4);
  send(-1, "start");
  const { handler, spy } = s.agent;
  const analyst = [0,1,2,3].find(i => i !== handler && i !== spy);
  for (let i = 0; i < 12; i++) assert(play(handler, "No"));
  assert(!play(handler, "Yes"));
  assert(s.until <= Date.now() + 15000);
  timeout(s);
  assert(play(handler, spy));
  assert(play(spy, analyst));
  timeout(s);
  assert.equal(s.players[spy].score, 3);
  assert.equal(s.players[handler].score, 1);
  send(-1, "next");
  s.players[s.agent.handler].away = true;
  skipAbsent(s);
  assert.equal(s.phase, "report");
  assert(s.agent.skipped);
  assert.equal(s.players[spy].score, 3);
});

test("Pinpoint packs support two full rotations without duplicate scales", () => {
  const { s, send, view } = setup("pinpoint", 12);
  assert.equal(view().pack, "Classic");
  assert(!send(0, "settings", { pack: "Friends", cycles: 2 }));
  assert(!send(-1, "settings", { pack: "Friends", cycles: 3 }));
  assert(!send(-1, "settings", { pack: "constructor", cycles: 2 }));
  for (const pack of view().packs) {
    assert(send(-1, "settings", { pack, cycles: 2 }));
    for (let match = 0; match < 2; match++) {
      const seen = new Set();
      assert(send(-1, "start"));
      assert.equal(s.rounds, 24);
      assert(!send(-1, "settings", { pack, cycles: 1 }));
      for (let n = 0; n < 24; n++) {
        if (n) timeout(s);
        assert.equal(view().guide, n % 12);
        seen.add(view().ends.join("|"));
        timeout(s);
      }
      assert.equal(seen.size, 24);
      assert(send(-1, "reset"));
    }
  }
});

test("Pinpoint averages connected misses and locked guesses even after disconnect", () => {
  const { s, send, play } = setup("pinpoint", 5);
  send(-1, "start");
  play(0, "ready");
  s.pin.target = 50;
  play(1, 50);
  s.players[1].away = true;
  play(2, 50);
  s.players[3].checkAt = Date.now() + 1000;
  timeout(s);
  assert.equal(s.players[0].score, 2);
});

test("Pinpoint keeps the clue question private and starts a fresh guess timer", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1000 });
  const { s, send, play, view } = setup("pinpoint");
  send(-1, "start");
  s.pin.target = 73;
  const [low, high] = s.pin.ends;
  assert.equal(view(0).prompt, `If “${low}” is 0 and “${high}” is 100, what gets a score of 73?`);
  assert.equal(view().remaining, 120000);
  for (const seat of [-1, 1, 2]) assert(!view(seat).prompt.includes("73"));
  t.mock.timers.tick(119000);
  assert(!play(1, 73));
  assert(play(0, "ready"));
  assert.equal(view(1).remaining, 45000);
  t.mock.timers.tick(44000);
  assert(play(1, 73));
  assert.equal(view().remaining, 1000);
  t.mock.timers.tick(1000);
  assert(!play(2, 73));
});

test("Pinpoint advances timed results once and holds the final standings", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1000 });
  const { s, send, play, view } = setup("pinpoint");
  send(-1, "start");
  play(0, "ready");
  play(1, s.pin.target);
  play(2, s.pin.target);
  // Two guesses, the needle, then five and a half seconds with the standings.
  assert.deepEqual(view().beats, { step: 450, land: 3500, scores: 4200 });
  assert.equal(view().remaining, 9700);
  assert.notEqual(s.until, null);
  assert(!send(-1, "next"));
  t.mock.timers.tick(9700);
  timeout(s);
  assert.equal(s.round, 2);
  assert.equal(view().remaining, 120000);
  assert.deepEqual(s.players.map(p => p.score), [3, 3, 3]);
  timeout(s);
  assert.equal(view().remaining, 4000);
  timeout(s);
  assert.equal(s.round, 3);
  play(2, "ready");
  timeout(s);
  assert.equal(s.phase, "report");
  assert.equal(s.until, null);
  assert.equal(view().remaining, null);
  assert(send(-1, "reset"));
  assert.equal(s.phase, "lobby");
});

test("Pinpoint scales have two distinct endpoints and no reversed duplicates", () => {
  const seen = new Set();
  for (const bank of Object.values(modes.pinpoint.engine.packs)) {
    for (const pair of bank) {
      const ends = pair.split("|").map(s => s.trim().toLowerCase());
      assert.equal(ends.length, 2);
      assert(ends.every(Boolean));
      assert.notEqual(ends[0], ends[1]);
      const key = ends.sort().join("|");
      assert(!seen.has(key), pair);
      seen.add(key);
    }
  }
  assert.equal(modes.pinpoint.engine.packs.Classic.length, 65);
  assert.equal(seen.size, 161);
});

test("Pinpoint highlights ties and handles an empty round", async () => {
  const { pinReveal } = await import("../assets/party/pinpoint.js");
  const { s, send, play, view } = setup("pinpoint");
  send(-1, "start");
  s.pin.target = 42;
  play(0, "ready");
  play(1, 41);
  play(2, 43);
  assert.match(pinReveal(view(), String, []).callout, /So close! 2 players, 1 away/);
  timeout(s);
  play(1, "ready");
  timeout(s);
  assert.match(pinReveal(view(), String, []).callout, /Nobody guessed/);
});

test("Pinpoint phones lead with that player's own result", async () => {
  const { pinReveal, pinYou } = await import("../assets/party/pinpoint.js");
  const { s, send, play, view } = setup("pinpoint", 4);
  send(-1, "start");
  s.pin.target = 42;
  play(0, "ready");
  play(1, 42);
  play(2, 90);
  timeout(s);
  assert.match(pinYou(view(0)), /\+1<.*Points for your clue/);
  assert.match(pinYou(view(1)), /\+3<.*Bullseye/);
  assert.match(pinYou(view(2)), /data-points="0".*\+0<.*You guessed 90, 48 away/);
  assert.match(pinYou(view(3)), /didn’t lock in/);
  // Only a guess close enough to score is ringed.
  assert.equal(pinReveal(view(), String, []).dial.split("pin-best").length, 2);
});

test("Pinpoint marks every guess exactly and shares a label between equal ones", async () => {
  const { pinReveal, spread } = await import("../assets/party/pinpoint.js");
  const { s, send, play, view } = setup("pinpoint", 4);
  send(-1, "start");
  s.pin.target = 42;
  play(0, "ready");
  play(1, 90);
  play(2, 50);
  play(3, 50);
  const { dial } = pinReveal(view(), String, []);
  assert.deepEqual([...dial.matchAll(/font-size:[^>]+>(\d+)</g)].map((m) => m[1]), ["50", "90"]);
  assert.equal(dial.split("pin-slice").length, 4);
  // 50 is straight up, whatever else is on the dial.
  assert.match(dial, /M0,-75L0,-84L/);
  for (const angles of [Array(11).fill(135), Array(11).fill(-135), [-10, -9, 0, 1, 1, 60, 61, 130, 134, 135]]) {
    const heads = spread(angles, 9.3);
    assert(heads.every((a, i) => a >= -150.01 && a <= 150.01 && (!i || a - heads[i - 1] >= 9.29)));
  }
  assert.deepEqual(spread([-90, 0, 90], 9.3), [-90, 0, 90]);
});

test("Pinpoint leaves reading time for every room size and pace", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1000 });
  for (const [pace, reading] of [["slow", 8250], ["medium", 5500], ["fast", 4125]]) {
    const { s, send, play, view } = setup("pinpoint", 12);
    s.pace = pace;
    send(-1, "start");
    play(0, "ready");
    for (let i = 1; i < 12; i++) play(i, 50);
    assert.equal(Math.round(view().beats.scores), 6300);
    assert.equal(Math.round(view().remaining), 6300 + reading);
  }
});

test("a single custom award never identifies the voters through scores", () => {
  const { send, play, view } = setup("likely");
  send(-1, "settings", { pack: "Custom", words: ["sing"] });
  send(-1, "start");
  [1, 1, 0].forEach((vote, i) => play(i, vote));
  for (const me of [-1, 0, 1, 2]) {
    assert.equal(view(me).outcome, "Fox1");
    assert(view(me).players.every(p => !p.score));
  }
});

test("an absent Agent voids the round during questions or voting", () => {
  for (const vote of [false, true]) {
    const { s, send, play } = setup("agent", 4);
    send(-1, "start");
    if (vote) play(s.agent.handler, "solved");
    s.players[s.agent.spy].away = true;
    skipAbsent(s);
    assert.equal(s.phase, "report");
    assert(s.agent.skipped);
    assert(s.players.every(p => !p.score));
  }
});

test("Mind Meld doubles matches and the unanimous bonus in the finale", () => {
  const { s, send, play } = setup("meld");
  send(-1, "start");
  s.round = 6;
  ["cookie", "cookies", "a cookie"].forEach((word, i) => play(i, [word]));
  assert.deepEqual(s.players.map(p => p.score), [6, 6, 6]);
});

test("Bluff Bowl doubles the truth and each successful bluff in round five", () => {
  const { s, send, play } = setup("bluff");
  send(-1, "start");
  s.round = 5;
  [s.bluff.card[1], "fake one", "fake two"].forEach((word, i) => play(i, [word]));
  play(1, s.bluff.options.findIndex(o => o.truth));
  play(2, s.bluff.options.findIndex(o => o.authors.includes(1)));
  assert.deepEqual(s.players.map(p => p.score), [4, 6, 0]);
});

function board(n = 5) {
  const game = setup("coup", n);
  const { s, send, play, view } = game;
  assert(send(-1, "start"));
  const c = s.coup;
  function elect(director = view(c.chair).targets[0], yes = n) {
    assert(play(c.chair, director));
    for (const i of view().pending) assert(play(i, i < yes));
  }
  function pass(policy, director) {
    c.deck.splice(0, 3, "Trust", "Takeover", policy);
    elect(director);
    assert(play(c.chair, 0));
    assert(play(c.director, 0));
  }
  return { ...game, c, elect, pass };
}

test("Corporate Coup uses the starting board and restricts team knowledge", () => {
  for (const n of [5, 6, 7, 8, 9, 10]) {
    const { c, view } = board(n);
    assert.equal(c.deck.length, 17);
    assert.equal(c.deck.filter(p => p === "Trust").length, 6);
    const mole = c.roles.indexOf("Mole");
    assert.equal(c.roles.filter(r => r === "Mole").length, 1);
    assert.equal(c.roles.filter(r => r === "Infiltrator").length, Math.floor((n - 3) / 2));
    assert.equal(view(mole).allies?.length, n <= 6 ? 1 : undefined);
    assert(view(c.roles.indexOf("Infiltrator")).allies.some(a => a.seat === mole && a.role === "Mole"));
    assert.equal(view(c.roles.indexOf("Employee")).allies, undefined);
    assert.equal(view().roles, undefined);
    assert.equal(view().deck, undefined);
    assert.equal(view().powers.filter(p => p === "inspect").length, n >= 9 ? 2 : n >= 7 ? 1 : 0);
    assert.equal(view().powers[2], n < 7 ? "peek" : "special");
  }
});

test("Corporate Coup keeps ballots sealed and each discard private, even across reconnects", () => {
  const { s, c, play, view } = board();
  const chair = c.chair, director = (chair + 1) % 5;
  assert(!play(chair, chair));
  assert(play(chair, director));
  assert(play(0, true));
  assert.equal(view(0).myVote, true);
  assert(!play(0, true));
  assert(play(0, false));
  assert.equal(view(0).myVote, false);
  assert.equal(view(1).myVote, undefined);
  assert.equal(view().myVote, undefined);
  assert.equal(view().reveal, undefined);
  assert.equal(view().minutes.length, 0);
  s.players[4].away = true;
  for (let i = 1; i < 4; i++) assert(play(i, true));
  skipAbsent(s);
  assert.deepEqual(view().pending, [4]);
  s.players[4].away = false;
  const cards = c.deck.slice(0, 3);
  assert(play(4, false));
  assert.equal(view().minutes[0].votes[4], false);
  assert.equal(view().minutes[0].votes[0], false);
  assert.equal(view().reveal.kind, "election");
  assert.equal(view(0).myVote, undefined);
  assert(!play(0, true));
  assert.deepEqual(view(chair).hand, cards);
  assert.equal(view(director).hand, undefined);
  assert(!play(director, 0));
  assert(!play(chair, 3));
  assert(play(chair, 1));
  assert.equal(view().reveal, undefined);
  assert.deepEqual(view(director).hand, [cards[0], cards[2]]);
  assert.equal(view(chair).hand, undefined);
  assert(!play(director, "veto"));
  assert(play(director, 0));
  assert.equal(view().minutes[0].outcome, cards[2]);
  assert.equal(view().reveal.kind, "resolution");
  assert(view().reveal.remaining <= 3300);
  c.reveal.until = Date.now() - 1;
  assert.equal(view().reveal, undefined);
  assert.equal(view().discard, undefined);
  assert(view(c.chair).targets.includes(chair));
  assert(!view(c.chair).targets.includes(director));
});

test("Corporate Coup counts only the last choice and closes revisions on the final vote", () => {
  const { s, c, play, view, send } = board();
  assert(play(c.chair, view(c.chair).targets[0]));
  const turn = s.turn;
  for (const i of [0, 1, 2, 3]) assert(play(i, i < 3));
  assert(play(2, false));
  assert.deepEqual(view().pending, [4]);
  assert(play(4, false));
  assert.equal(view().minutes[0].outcome, "Rejected");
  assert.equal(view().reveal.kind, "election");
  assert(play(c.chair, view(c.chair).targets[0]));
  assert(!send(2, "submit", { turn, value: true }));
  assert.equal(view(2).myVote, undefined);
  assert.equal(view().pending.length, 5);
  assert.equal(view().reveal, undefined);
});

test("Corporate Coup ties preserve term limits until chaos clears them and skips powers", () => {
  const { c, pass, elect, view } = board(8);
  const chair = c.chair;
  pass("Trust", (chair + 4) % 8);
  for (let i = 0; i < 3; i++) {
    assert(!view(c.chair).targets.includes(chair));
    assert(!view(c.chair).targets.includes(c.lastDirector));
    c.takeover = 1;
    c.deck[0] = "Takeover";
    elect(undefined, 4);
  }
  assert.equal(view().phase, "nominate");
  assert.equal(c.takeover, 2);
  assert.equal(c.strikes, 0);
  assert.equal(view(c.chair).targets.length, 7);
});

test("Corporate Coup inspections hide the Mole and special elections resume normal rotation", () => {
  const { c, pass, view, play, elect } = board(9);
  c.chair = 0;
  c.roles = ["Employee", "Employee", "Mole", ...c.roles.slice(3)];
  pass("Takeover");
  assert(play(0, 2));
  assert.equal(view(0).finding, "Infiltrators");
  assert.equal(view().finding, undefined);
  assert(play(0, "done"));
  pass("Takeover");
  assert(!play(1, 2));
  assert(play(1, 3));
  assert(play(1, "done"));
  pass("Takeover");
  assert.equal(view().nextChair, undefined);
  assert(play(2, 3));
  assert.equal(view().nextChair, 3);
  assert.equal(c.chair, 3);
  elect(undefined, 0);
  assert.equal(c.chair, 3);
});

test("Corporate Coup peek sees the reshuffled top three unchanged, then dismissal excludes a seat", () => {
  const { c, pass, view, play } = board();
  c.takeover = 2;
  c.discard = c.deck.splice(4);
  pass("Takeover");
  assert.equal(c.deck.length, 16);
  assert.deepEqual(view(c.chair).preview, c.deck.slice(0, 3));
  assert.equal(view().preview, undefined);
  const deck = [...c.deck];
  assert(play(c.chair, "done"));
  assert.deepEqual(c.deck, deck);
  const target = view(c.chair).targets.find(i => c.roles[i] !== "Mole");
  pass("Takeover", target);
  assert(play(c.chair, target));
  assert.equal(view().reveal.kind, "dismissal");
  assert.notEqual(view().nextChair, target);
  assert(!view(c.chair).targets.includes(target));
  assert.equal(view().roles, undefined);
  assert(play(c.chair, view(c.chair).targets[0]));
  assert(!play(target, true));
  assert.equal(view().pending.length, 4);
});

test("Corporate Coup veto requires both officers, counts toward deadlock and preserves limits", () => {
  const { c, elect, play, view } = board(7);
  c.takeover = 5;
  const director = () => view(c.chair).targets.find(i => c.roles[i] !== "Mole");
  for (let i = 0; i < 2; i++) {
    elect(director());
    assert(play(c.chair, 0));
    assert(play(c.director, "veto"));
    assert(play(c.chair, true));
    assert.equal(view().minutes[0].veto, "accepted");
    assert(view().minutes[0].cleared);
    assert.equal(c.strikes, i + 1);
    assert(!view(c.chair).targets.includes(c.lastDirector));
  }
  c.deck[2] = "Takeover";
  elect(director());
  assert(play(c.chair, 0));
  assert(play(c.director, "veto"));
  assert(play(c.chair, false));
  assert.equal(view().reveal.kind, "veto");
  assert.equal(view().minutes[0].veto, "refused");
  assert(!play(c.director, "veto"));
  assert(play(c.director, 0));
  assert.equal(view().winner, "Infiltrators");
  assert.equal(c.takeover, 6);
});

test("Corporate Coup ends immediately on the Mole election, dismissal or fifth Trust", () => {
  for (const path of ["elect", "dismiss", "trust"]) {
    const { c, pass, elect, view, play } = board();
    const mole = c.roles.indexOf("Mole");
    c.chair = (mole + 1) % 5;
    c.takeover = 3;
    if (path === "elect") {
      elect(mole);
      assert.equal(c.deck.length, 17);
    } else if (path === "dismiss") {
      pass("Takeover", (mole + 2) % 5);
      assert(play(c.chair, mole));
    } else {
      c.trust = 4;
      pass("Trust", (mole + 2) % 5);
    }
    assert.equal(view().phase, "report");
    assert.equal(view().winner, path === "elect" ? "Infiltrators" : "Employees");
    assert.equal(view().roles[mole], "Mole");
    assert(!play(c.chair, 0));
  }
});

test("Corporate Coup a third strike by veto plays the next card and clears offices", () => {
  const { c, elect, play, view } = board(6);
  c.takeover = 5;
  elect(undefined, 0);
  elect(undefined, 0);
  c.deck[3] = "Trust";
  elect(view(c.chair).targets.find(i => c.roles[i] !== "Mole"));
  assert(play(c.chair, 2));
  assert(play(c.director, "veto"));
  assert(play(c.chair, true));
  assert.equal(c.trust, 1);
  assert.equal(c.strikes, 0);
  assert.equal(c.discard.length, 3);
  assert.equal(view(c.chair).targets.length, 5);
  assert.equal(view().minutes[0].outcome, "Deadlock · Trust");
});

test("Corporate Coup consecutive special and regular Chairs each get one election", () => {
  const { c, pass, play, view, elect } = board(8);
  c.chair = 0;
  c.takeover = 2;
  pass("Takeover", 3);
  assert(play(0, 1));
  assert.equal(c.chair, 1);
  elect(view(1).targets.find(i => c.roles[i] !== "Mole"));
  assert(play(1, 0));
  c.hand[1] = "Trust";
  assert(play(c.director, 0));
  assert.equal(c.chair, 1);
  elect(undefined, 0);
  assert.equal(c.chair, 2);
});
