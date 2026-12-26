import test from "node:test";
import assert from "node:assert/strict";
import { duration, hurry, paceView, setPace, syncWait } from "../pace.mjs";
import { act, skipAbsent } from "../rounds.mjs";

function room(n = 5) {
  return {
    phase: "lobby",
    round: 1,
    turn: 0,
    used: [],
    players: Array.from({ length: n }, (_, i) => ({
      name: "Fox" + i,
      score: 0,
    })),
  };
}

test("only supported lobby settings scale action clocks", () => {
  const s = room();
  assert.equal(paceView(s, -1).pace, "medium");
  for (const [pace, ms] of [
    ["slow", 45000],
    ["medium", 30000],
    ["fast", 22500],
  ]) {
    assert(setPace(s, pace));
    assert.equal(duration(s, 30000), ms);
  }
  for (const pace of ["constructor", "turbo", ["medium"]])
    assert(!setPace(s, pace));
  for (const flag of ["fuse", "arcade"]) {
    const excluded = { ...s, [flag]: true };
    assert(!setPace(excluded, "medium"));
    assert.deepEqual(paceView(excluded, 0), {});
  }
  Object.assign(s, { phase: "pick", until: 9000 });
  assert(!setPace(s, "slow"));
  syncWait(s, 0);
  assert(!s.wait);
  assert.equal(s.until, 9000);
});

for (const [pace, delay, length] of [
  ["medium", 10000, 20000],
  ["slow", 30000, 30000],
]) {
  test(
    pace + " solo votes are private, reversible and require a strict majority",
    () => {
      const s = { ...room(), pace, phase: "pick", until: 12000 };
      syncWait(s, 0);
      const msg = { turn: 0, opens: delay, vote: true };
      assert.equal(s.until, null);
      assert(!hurry(s, 1, msg, delay - 1));
      for (const me of [-1, 0, 5]) assert(!hurry(s, me, msg, delay));
      assert(!hurry(s, 1, { ...msg, opens: 0 }, delay));
      assert(hurry(s, 1, msg, delay));
      assert(!hurry(s, 1, msg, delay));
      assert(hurry(s, 1, { ...msg, vote: false }, delay));
      assert(hurry(s, 2, msg, delay));
      assert(hurry(s, 3, msg, delay));
      const view = paceView(s, 1).wait;
      assert.equal(view.votes, 2);
      assert.equal(view.voted, false);
      assert.equal(view.needed, 3);
      assert.equal(s.until, null);
      s.players[4].checkAt = delay + 12000;
      syncWait(s, delay);
      assert.equal(s.until, delay + length);
      assert(!hurry(s, 2, { ...msg, vote: false }, delay + 1));
      delete s.players[4].checkAt;
      syncWait(s, delay + 3);
      assert.equal(s.until, delay + length);
      s.phase = "draw";
      syncWait(s, delay + 4);
      assert(!s.wait);
    },
  );
}

for (const mode of ["pinpoint", "punch", "bluff", "agent", "meld", "likely"]) {
  test(mode + " waits only on eligible actions", (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1000 });
    const s = { ...room(4), mode, pack: "Family" };
    function send(me, type, value) {
      assert(act(s, me, { type, value, turn: s.turn }, () => true));
      syncWait(s);
    }
    send(-1, "start");
    if (mode === "pinpoint") {
      assert.equal(s.until, null);
      t.mock.timers.tick(150000);
      send(s.pin.guide, "submit", "ready");
      assert.equal(s.until - Date.now(), 45000);
    } else if (mode === "bluff" || mode === "punch") {
      const answer = mode === "bluff" ? ["Text"] : ["First", "Second"];
      send(0, "submit", answer);
      send(1, "submit", answer);
      assert(!s.wait);
      const left = s.until - Date.now();
      s.players[2].away = true;
      syncWait(s);
      assert.equal(s.until, null);
      t.mock.timers.tick(90000);
      delete s.players[2].away;
      syncWait(s);
      assert.equal(s.until - Date.now(), left);
      send(2, "submit", answer);
      assert.equal(s.until, null);
      t.mock.timers.tick(90000);
      if (mode === "punch") send(3, "draft", answer);
      send(3, "submit", answer);
      assert.equal(s.phase, "vote");
    }
    assert(!s.wait);
    assert(s.until > Date.now());
  });
}

test("a disconnected guide cannot stall an untimed room", () => {
  const s = { ...room(), mode: "pinpoint" };
  assert(act(s, -1, { type: "start", turn: 0 }, () => true));
  syncWait(s);
  s.players[s.pin.guide].away = true;
  skipAbsent(s);
  syncWait(s);
  assert(!s.wait);
  assert(s.pin.skipped);
});
