const speeds = { slow: 1.5, medium: 1, fast: 0.75 };

export function duration(s, ms) {
  return ms * (speeds[s.pace] ?? 1);
}

export function setPace(s, pace) {
  if (
    s.mode === "coup" ||
    s.fuse ||
    s.arcade ||
    s.phase !== "lobby" ||
    typeof pace !== "string" ||
    !Object.hasOwn(speeds, pace)
  )
    return false;
  s.pace = pace;
  return true;
}

function soloPlayer(s) {
  if (s.phase === "pick") return s.turn;
  if (s.phase !== "write") return;
  if (s.mode === "pinpoint") return s.pin.guide;
  if (s.mode !== "punch" && s.mode !== "bluff") return;
  const submitted = s.mode === "punch" ? s.punch.written : s.bluff.entries;
  const pending = s.players.flatMap((p, i) =>
    !p.away && !(i in submitted) ? [i] : [],
  );
  if (pending.length === 1) return pending[0];
}

function eligible(s, i) {
  const p = s.players[i];
  return p && !p.away && !p.checkAt && i !== s.wait.seat;
}

function majority(s) {
  return Math.floor(s.players.filter((_, i) => eligible(s, i)).length / 2) + 1;
}

// Run after phase changes and reconnect handling, before persisting the alarm.
export function syncWait(s, now = Date.now()) {
  if (s.fuse || s.arcade || s.pace === "fast") return;
  const seat = soloPlayer(s);
  const wait = s.wait;
  if (wait && (wait.phase !== s.phase || wait.turn !== s.turn)) delete s.wait;
  if (s.wait && s.until != null) return; // A passed vote is final.
  if (s.wait && wait.seat !== seat) {
    // A second writer returned. Resume the shared clock where it paused.
    s.until = now + wait.left;
    delete s.wait;
  }
  if (seat == null) return;
  if (!s.wait) {
    if (s.until <= now) return;
    s.wait = {
      seat,
      phase: s.phase,
      turn: s.turn,
      left: s.until - now,
      opens: now + (s.pace === "slow" ? 30000 : 10000),
      votes: [],
    };
    s.until = null;
  }
  const w = s.wait;
  w.votes = w.votes.filter((i) => eligible(s, i));
  if (w.votes.length >= majority(s))
    s.until = now + (s.pace === "slow" ? 30000 : 20000);
}

export function hurry(s, me, m, now = Date.now()) {
  const w = s.wait;
  if (
    !w ||
    s.until != null ||
    m.turn !== s.turn ||
    m.opens !== w.opens ||
    now < w.opens ||
    !eligible(s, me) ||
    typeof m.vote !== "boolean" ||
    w.votes.includes(me) === m.vote
  )
    return false;
  if (m.vote) w.votes.push(me);
  else w.votes = w.votes.filter((i) => i !== me);
  syncWait(s, now);
  return true;
}

export function paceView(s, me) {
  if (s.mode === "coup" || s.fuse || s.arcade) return {};
  const w = s.wait;
  return {
    pace: s.pace ?? "medium",
    remaining: s.until == null ? null : s.until - Date.now(),
    wait: w && {
      opens: w.opens,
      delay: w.opens - Date.now(),
      canVote: !!eligible(s, me),
      voted: w.votes.includes(me),
      votes: w.votes.length,
      needed: majority(s),
    },
  };
}
