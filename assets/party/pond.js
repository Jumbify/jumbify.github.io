// Odd Duck's rules, with no drawing. Players and the crowd share one set of
// movement rules, so nothing but judgment tells them apart.
//
// A round is a few looks at the pool. In each, everyone swims and does one
// small task, then the pool freezes and everyone may name one duck as a player.
// Swimming and guessing never overlap, so nobody has to do both at once.
export const toys = ["boat", "ball", "octopus", "sponge", "whale"];
export const looks = 3;
export const swims = [28, 22, 22]; // Seconds. The first has time to find yourself.
export const thinking = 16; // Seconds to pick a duck.
export const suspense = 1.7; // From naming a duck to finding out.
const verdict = 2.6;
// Task kinds. Each comes with a number: which toy, or which corner.
export const chores = ["rest", "lap", "corner", "spin", "tail", "return", "twirl"];
export const phases = { swim: 0, guess: 1, reveal: 2 };
const pace = 74,
  turning = 7,
  touch = 60,
  edge = 34;

export const size = (players, small) => ({
  width: small ? 640 : 1040,
  height: small ? 640 : 800,
  ducks: (small ? 8 : 12) + 2 * players,
});

const shuffle = (list, random) => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};

const begin = (kind, random, what) => ({
  kind,
  what: what ?? (kind < 2 || kind >= 5 ? Math.floor(random() * toys.length) : kind === 2 ? Math.floor(random() * 4) : 0),
  amount: 0, // Complete at 1.
  angle: null,
  way: random() < 0.5 ? -1 : 1,
  pace: 3.5 + random() * 2.5,
});

// Start with a simple action. Save the two-part missions for later freezes.
function missions(random) {
  const first = Math.floor(random() * 3);
  const second = shuffle([0, 1, 2, 3, 4].filter((kind) => kind !== first), random)[0];
  return [first, second, random() < 0.5 ? 5 : 6].map((kind) => begin(kind, random));
}

export function pond(players, small, random = Math.random) {
  const { width, height, ducks: count } = size(players, small);
  // Toys sit near the corners and the middle, a little different each round.
  const spots = shuffle([[0.22, 0.24], [0.78, 0.24], [0.5, 0.5], [0.22, 0.76], [0.78, 0.76]], random);
  const wobble = () => (random() - 0.5) * 0.1;
  const places = spots.map(([x, y]) => ({ x: (x + wobble()) * width, y: (y + wobble()) * height }));
  // One duck per cell, so nobody starts in a pile or already on a toy.
  const columns = Math.ceil(Math.sqrt((count * width) / height));
  const rows = Math.ceil(count / columns);
  const cells = shuffle(Array.from({ length: columns * rows }, (_, i) => i), random);
  const ducks = cells.slice(0, count).map((cell, id) => {
    const place = {
      x: edge + (((cell % columns) + 0.25 + random() * 0.5) / columns) * (width - 2 * edge),
      y: edge + ((Math.floor(cell / columns) + 0.25 + random() * 0.5) / rows) * (height - 2 * edge),
    };
    for (const toy of places) {
      const away = Math.hypot(place.x - toy.x, place.y - toy.y);
      if (away < touch + 4) {
        place.x = toy.x + ((place.x - toy.x) / (away || 1)) * (touch + 4) + (away ? 0 : touch + 4);
        place.y = toy.y + ((place.y - toy.y) / (away || 1)) * (touch + 4);
      }
    }
    return {
      id,
      ...place,
      face: random() * Math.PI * 2 - Math.PI,
      moving: false,
      sunk: -9, // When it was named, if it was.
      who: -1, // The player it turned out to be.
      wait: random() * 2.2,
      goal: null,
      left: 0,
      job: null,
    };
  });
  const order = shuffle(ducks.map((d) => d.id), random);
  const world = {
    width,
    height,
    toys: places,
    ducks,
    time: -4,
    phase: phases.swim,
    look: 0,
    until: swims[0],
    // The last thing everyone could see happen: what it was, who or which duck, when.
    news: [0, 0, -9],
    finished: 0, // Tasks announced so far, by all players together.
    due: [], // When to announce the next ones.
    // The duck being judged now, since when, and who named it, as bits.
    accused: [-1, -9, 0],
    trials: [],
    picks: Array(players).fill(null),
    // Private. Which duck each player steers, their tasks and their guesses.
    seats: Array.from({ length: players }, (_, i) => ({
      duck: order[i],
      list: missions(random),
      finished: 0,
      ready: false, // Finished this look's task.
      found: false,
      hits: [],
      wrong: 0,
      zone:
        (ducks[order[i]].x > width / 2 ? 1 : 0) + (ducks[order[i]].y > height / 2 ? 2 : 0),
    })),
    done: null,
    random,
  };
  return world;
}

export const news = { task: 1, player: 2, duck: 3 };
const corner = (world, i) => ({ x: i % 2 ? world.width - edge : edge, y: i > 1 ? world.height - edge : edge });
const between = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// The tasks hidden players have now, without saying whose is whose.
export function wanted(world) {
  const all = world.seats.filter((s) => !s.found).map(({ list }) => [list[world.look].kind, list[world.look].what]);
  return all.filter((a, i) => all.findIndex((b) => b.join() === a.join()) === i).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}
// Mix credible cover with unrelated activity so the crowd never all converges.
function borrow(world) {
  const { random } = world,
    all = wanted(world);
  if (!all.length || random() < 0.55) return begin(Math.floor(random() * chores.length), random);
  const [kind, what] = all[Math.floor(random() * all.length)];
  return begin(kind, random, what);
}

// What one player's phone may know: phase, look, the task and how far along
// it is, whether they've been found, start corner.
export function tell(world, i) {
  const { list, ready, found, zone } = world.seats[i];
  const { kind, what, amount } = list[world.look];
  return [world.phase, world.look, kind, what, ready ? 10 : Math.min(9, Math.floor(amount * 10)), +found, zone, +(world.time >= 0)];
}
export const tellMost = [2, looks - 1, chores.length - 1, toys.length - 1, 10, 1, 3, 1];

// What a phone needs to pick a duck: its own duck, its pick so far (-2 for
// none), the tasks players had, the toys, then every duck's place and state.
export function ask(world, i) {
  const all = wanted(world);
  return [
    world.seats[i].duck,
    world.picks[i] ?? -2,
    all.length,
    ...all.flat(),
    ...world.toys.flatMap((t) => [Math.round(t.x), Math.round(t.y)]),
    ...world.ducks.flatMap((d) => [Math.round(d.x), Math.round(d.y), d.sunk > -9 && d.who < 0 ? -2 : d.who]),
  ];
}
// Names a duck, or -1 to skip. Final once made.
export function guess(world, i, pick) {
  if (world.phase !== phases.guess || world.picks[i] !== null) return false;
  if (pick !== -1) {
    const duck = world.ducks[pick];
    if (!duck || duck.sunk > -9 || pick === world.seats[i].duck) return false;
  }
  world.picks[i] = pick;
  return true;
}

function swim(world, duck, heading, dt) {
  duck.moving = heading !== null;
  if (heading === null) return;
  const turn = Math.atan2(Math.sin(heading - duck.face), Math.cos(heading - duck.face));
  duck.face += Math.max(-turning * dt, Math.min(turning * dt, turn));
  const x = duck.x + Math.cos(duck.face) * pace * dt;
  const y = duck.y + Math.sin(duck.face) * pace * dt;
  duck.x = Math.max(edge, Math.min(world.width - edge, x));
  duck.y = Math.max(edge, Math.min(world.height - edge, y));
  duck.moving = duck.x === x || duck.y === y;
}

// Moves one duck's task along. Players and the crowd are judged alike.
function work(world, duck, job, dt) {
  const { kind, what } = job;
  if (kind >= 5) {
    const toy = world.toys[what];
    const distance = Math.hypot(duck.x - toy.x, duck.y - toy.y);
    if (kind === 5) {
      // Three distinct crossings. Hovering on the touch radius never counts twice.
      if (!job.amount && distance < touch) job.amount = 0.3;
      else if (job.amount === 0.3 && distance > 130) job.amount = 0.7;
      else if (job.amount === 0.7 && distance < touch) job.amount = 1;
    } else if (distance > 95) {
      job.angle = null;
      job.sum = job.amount = 0;
    } else {
      if (job.angle !== null) job.sum = (job.sum || 0) + between(duck.face, job.angle);
      job.angle = duck.face;
      job.amount = Math.abs(job.sum || 0) / (Math.PI * 1.9);
    }
  } else if (kind < 2) {
    const toy = world.toys[what],
      dx = duck.x - toy.x,
      dy = duck.y - toy.y,
      away = Math.hypot(dx, dy);
    if (!kind) job.amount += away < touch && !duck.moving ? dt / 1.8 : -dt;
    else if (away > 140) [job.amount, job.angle, job.sum] = [0, null, 0];
    else {
      const angle = Math.atan2(dy, dx);
      if (away > 12) {
        if (job.angle !== null) job.sum = (job.sum || 0) + between(angle, job.angle);
        job.angle = angle;
      }
      job.amount = Math.abs(job.sum || 0) / (Math.PI * 1.95);
    }
  } else if (kind === 2) {
    const { x, y } = corner(world, what);
    job.amount += Math.hypot(duck.x - x, duck.y - y) < 48 ? dt / 0.4 : -dt;
  } else if (kind === 3) {
    // Two turns on the spot. Wide curves fade as fast as they add up.
    const turned = job.angle === null ? 0 : between(duck.face, job.angle);
    job.angle = duck.face;
    const sum = (job.sum || 0) + turned;
    job.sum = Math.sign(sum) * Math.max(0, Math.abs(sum) - (duck.moving ? 1.3 : 6) * dt);
    job.amount = Math.abs(job.sum) / (Math.PI * 3);
  } else {
    const near = duck.moving && world.ducks.some((d) => d !== duck && d.moving && d.sunk === -9 &&
      Math.hypot(d.x - duck.x, d.y - duck.y) < 70 && Math.abs(between(d.face, duck.face)) < 0.9);
    job.amount += near ? dt / 2.6 : -dt * 0.4;
  }
  job.amount = Math.max(0, job.amount);
  return job.amount >= 1;
}

// The crowd lives the way players do: it does the same tasks, and in between it
// wanders, pauses and changes its mind.
function wander(world, duck, dt) {
  const { random, width, height } = world;
  if (duck.job && (duck.left <= 0 || work(world, duck, duck.job, dt))) {
    duck.job = duck.goal = null;
    duck.wait = random() < 0.5 ? 0 : 0.2 + random() * random() * 2.5;
  }
  if (duck.wait > 0) {
    duck.wait -= dt;
    return null;
  }
  if (duck.job) {
    duck.left -= dt;
    return chase(world, duck);
  }
  if (!duck.goal) {
    if (random() < 0.55) {
      duck.job = borrow(world);
      // Some give up partway, as people do.
      duck.left = random() < 0.2 ? 1 + random() * 5 : 22;
      return null;
    }
    duck.goal = {
      x: edge + random() * (width - 2 * edge),
      y: edge + random() * (height - 2 * edge),
    };
    duck.left = random() < 0.45 ? 0.6 + random() * 2.6 : 20;
  }
  duck.left -= dt;
  const dx = duck.goal.x - duck.x,
    dy = duck.goal.y - duck.y;
  if (duck.left <= 0 || Math.hypot(dx, dy) < 12) {
    duck.goal = null;
    duck.wait = random() < 0.35 ? 0 : 0.2 + random() * random() * 3.4;
    return null;
  }
  return Math.atan2(dy, dx);
}

// Where a crowd duck heads next to get its task done.
function chase(world, duck) {
  const { job } = duck,
    { random } = world;
  if (job.kind >= 5) {
    const toy = world.toys[job.what];
    const dx = toy.x - duck.x, dy = toy.y - duck.y;
    if (job.kind === 6 && Math.hypot(dx, dy) < 57) return duck.face + job.way;
    if (job.kind === 5 && job.amount === 0.3) {
      // Head toward open water even when the toy sits near a wall.
      return Math.atan2(world.height / 2 - toy.y, world.width / 2 - toy.x);
    }
    return Math.atan2(dy, dx);
  }
  if (job.kind === 3) return duck.face + job.way * job.pace * 0.02;
  if (job.kind === 1) {
    const toy = world.toys[job.what],
      dx = duck.x - toy.x,
      dy = duck.y - toy.y,
      away = Math.hypot(dx, dy),
      wide = 62 + job.pace * 3;
    if (away > wide + 45) return Math.atan2(-dy, -dx);
    // Along the circle, easing in or out to keep its distance.
    return Math.atan2(dy, dx) + job.way * (Math.PI / 2 + Math.max(-1, Math.min(1, (away - wide) / 25)));
  }
  if (job.kind === 4) {
    if (!job.lead || job.lead.sunk > -9 || !job.lead.moving) {
      const near = world.ducks.filter((d) => d !== duck && d.moving && d.job?.lead !== duck && d.sunk === -9 && Math.hypot(d.x - duck.x, d.y - duck.y) < 260);
      job.lead = near[Math.floor(random() * near.length)];
      if (!job.lead) {
        duck.left = 0;
        return null;
      }
    }
    const { x, y, face } = job.lead;
    const dx = x - Math.cos(face) * 36 - duck.x,
      dy = y - Math.sin(face) * 36 - duck.y;
    return Math.hypot(dx, dy) < 14 ? face : Math.atan2(dy, dx);
  }
  if (!duck.goal) {
    const { x, y } = job.kind ? corner(world, job.what) : world.toys[job.what];
    const a = random() * Math.PI * 2,
      out = job.kind ? random() * 30 : 28 + random() * 26;
    duck.goal = {
      x: Math.max(edge, Math.min(world.width - edge, x + Math.cos(a) * out)),
      y: Math.max(edge, Math.min(world.height - edge, y + Math.sin(a) * out)),
    };
  }
  const dx = duck.goal.x - duck.x,
    dy = duck.goal.y - duck.y;
  return Math.hypot(dx, dy) < 6 ? null : Math.atan2(dy, dx);
}

export function step(world, inputs, dt, fx = () => {}) {
  world.time += dt;
  const { ducks, seats, time, phase } = world;
  if (time < 0 || world.done) return;
  if (phase === phases.swim) paddle(world, inputs, dt, fx);
  else for (const duck of ducks) duck.moving = false;
  if (phase === phases.swim && time >= world.until) {
    // Announce what's left, so nobody has to remember it while guessing.
    world.finished += world.due.length;
    world.due = [];
    world.phase = phases.guess;
    world.until = time + thinking;
    world.picks = seats.map(() => null);
    fx("freeze");
  } else if (phase === phases.guess && (time >= world.until || world.picks.every((p) => p !== null))) {
    // One trial per duck, however many players named it.
    const named = new Map();
    world.picks.forEach((pick, i) => {
      if (pick !== null && pick >= 0) named.set(pick, (named.get(pick) || 0) | (1 << i));
    });
    // Order must never give away whether the next duck is a player.
    world.trials = shuffle([...named], world.random);
    world.phase = phases.reveal;
    world.accused = [-1, time, 0];
    world.until = time + (named.size ? 0.6 : 2);
  } else if (phase === phases.reveal) judge(world, fx);
}

function judge(world, fx) {
  const { ducks, seats, time } = world;
  const [id, since, by] = world.accused;
  const duck = ducks[id];
  if (duck && duck.sunk === -9 && time - since >= suspense) {
    const who = seats.findIndex((s) => s.duck === id);
    duck.sunk = time;
    seats.forEach((seat, i) => {
      if (!(by & (1 << i))) return;
      if (who < 0) seat.wrong++;
      else seat.hits.push(who);
    });
    if (who >= 0) {
      seats[who].found = true;
      duck.who = who;
    }
    world.news = [who < 0 ? news.duck : news.player, who < 0 ? id : who, time];
    fx(who < 0 ? "duck" : "player", who);
  }
  if (time < world.until) return;
  if (world.trials.length) {
    const [next, names] = world.trials.shift();
    world.accused = [next, time, names];
    world.until = time + suspense + verdict;
    fx("accuse");
    return;
  }
  world.accused = [-1, -9, 0];
  if (seats.every((s) => s.found) || world.look === looks - 1) {
    // Everyone's color comes out for a moment before the scores.
    world.done = { at: time, tasks: seats.map((s) => s.finished), hits: seats.map((s) => s.hits), wrong: seats.map((s) => s.wrong) };
    seats.forEach((s, i) => (ducks[s.duck].who = i));
    return;
  }
  world.look++;
  world.phase = phases.swim;
  world.until = time + swims[world.look];
  for (const seat of seats) seat.ready = false;
  for (const d of ducks) Object.assign(d, { job: null, goal: null, wait: world.random() * 1.5 });
  fx("go");
}

function paddle(world, inputs, dt, fx) {
  const { ducks, seats, time, random } = world;
  const players = new Set(seats.map((s) => s.duck));
  seats.forEach((seat, i) => {
    const { x, y } = inputs(i);
    const duck = ducks[seat.duck];
    swim(world, duck, Math.hypot(x, y) > 0.35 ? Math.atan2(y, x) : null, dt);
    if (seat.found || seat.ready || !work(world, duck, seat.list[world.look], dt)) return;
    seat.ready = true;
    seat.finished++;
    // Announced late, so the moment doesn't point at a duck.
    world.due.push(Math.max(time + 1 + random() * 2.5, (world.due.at(-1) ?? 0) + 1.8));
  });
  for (const duck of ducks)
    if (duck.sunk === -9 && !players.has(duck.id)) swim(world, duck, wander(world, duck, dt), dt);
  if (world.due[0] <= time) {
    world.due.shift();
    world.finished++;
    world.news = [news.task, 0, time];
    fx("task");
  }
}

// Only what anyone looking at the water can see. Seats never leave the host.
const each = 6,
  head = 12;
export const frameLength = (players) => head + size(players, true).ducks * each + toys.length * 2;
export function snapshot(world) {
  return [
    world.time,
    world.finished,
    ...world.news,
    world.done ? world.done.at : -9,
    world.phase,
    world.look,
    world.until,
    ...world.accused,
    ...world.toys.flatMap((t) => [t.x, t.y]),
    ...world.ducks.flatMap((d) => [d.x, d.y, d.face, +d.moving, d.sunk, d.who]),
  ].map((n) => Math.round(n * 100) / 100);
}
export function restore(world, frame) {
  let at = 0;
  const next = () => frame[at++];
  world.time = next();
  world.finished = next();
  world.news = [next(), next(), next()];
  const ended = next();
  world.done = ended === -9 ? null : { at: ended };
  world.phase = next();
  world.look = next();
  world.until = next();
  world.accused = [next(), next(), next()];
  for (const t of world.toys) [t.x, t.y] = [next(), next()];
  for (const d of world.ducks) {
    [d.x, d.y, d.face, d.moving, d.sunk, d.who] = Array.from({ length: each }, next);
    d.moving = !!d.moving;
  }
}
