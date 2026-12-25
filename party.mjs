import { DurableObject } from "cloudflare:workers";

const words =
  "avocado balloon banana bed bicycle birthday-cake boat book butterfly cactus camera campfire castle cat caterpillar chair cheese cherry chicken clock cloud clown cookie crab crown cupcake dinosaur dog dolphin donut dragon drum duck elephant eye fish flower football frog ghost giraffe glasses guitar hamburger helicopter house ice-cream jellyfish key kite ladder lighthouse lightning lion lobster magic-wand mermaid microphone monkey moon mountain mushroom octopus owl paintbrush palm-tree panda parachute penguin piano pineapple pirate pizza popcorn pumpkin rabbit rainbow robot rocket roller-coaster sailboat sandwich shark skateboard snail snowman spider star submarine sun sunglasses sword taco tent toothbrush train treasure-chest turtle umbrella unicorn volcano watermelon whale windmill wizard zebra zipper".split(
    " ",
  );
const clean = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const ttl = 2 * 60 * 60 * 1000;
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export default {
  async fetch(req, env) {
    const { pathname, origin } = new URL(req.url);
    if (!pathname.startsWith("/party/"))
      return new Response("Not found", { status: 404 });
    if (req.headers.get("Origin") !== origin)
      return new Response(null, { status: 403 });
    if (pathname === "/party/create" && req.method === "POST") {
      const code = Array.from(
        crypto.getRandomValues(new Uint8Array(5)),
        (n) => alphabet[n % 32],
      ).join("");
      return env.ROOM.getByName(code).fetch(req);
    }
    const match = pathname.match(/^\/party\/([A-Z2-9]{5})$/);
    if (match && req.headers.get("Upgrade")?.toLowerCase() === "websocket")
      return env.ROOM.getByName(match[1]).fetch(req);
    return new Response(null, { status: 404 });
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.s = await ctx.storage.get("game");
    });
  }
  async fetch(req) {
    if (req.method === "POST") {
      if (this.s) return new Response(null, { status: 409 });
      const host = crypto.randomUUID();
      this.s = {
        host,
        phase: "lobby",
        players: [],
        turn: 0,
        lines: [],
        guesses: [],
        used: [],
        expires: Date.now() + ttl,
      };
      await this.save();
      return Response.json({ code: this.ctx.id.name, token: host });
    }
    if (!this.s || this.ctx.getWebSockets().length >= 24)
      return new Response(null, { status: 404 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }
  async save() {
    const s = this.s;
    await Promise.all([
      this.ctx.storage.put("game", s),
      this.ctx.storage.setAlarm(Math.min(s.until || s.expires, s.expires)),
    ]);
  }
  connected(token) {
    return this.ctx
      .getWebSockets()
      .some((w) => w.readyState === 1 && w.deserializeAttachment() === token);
  }
  broadcast(delta) {
    const s = this.s;
    const players = s.players.map(({ name, score, token }) => ({
      name,
      score,
      online: this.connected(token),
    }));
    for (const w of this.ctx.getWebSockets()) {
      const token = w.deserializeAttachment();
      if (!token || w.readyState !== 1) continue;
      const me = s.players.findIndex((p) => p.token === token);
      w.send(
        JSON.stringify(
          delta || {
            players,
            me,
            host: token === s.host,
            phase: s.phase,
            turn: s.turn,
            lines: s.lines,
            guesses: s.guesses,
            remaining: s.until - Date.now(),
            winner: s.winner,
            word: s.phase === "draw" && me !== s.turn ? undefined : s.word,
          },
        ),
      );
    }
  }
  start() {
    const s = this.s;
    const options = words.filter((w) => !s.used.includes(w));
    const word = options[Math.floor(Math.random() * options.length)];
    s.used.push(word);
    Object.assign(s, {
      phase: "draw",
      word: word.replaceAll("-", " "),
      lines: [],
      guesses: [],
      winner: null,
      until: Date.now() + 60000,
    });
  }
  reveal(winner = null) {
    Object.assign(this.s, {
      phase: "reveal",
      winner,
      until: Date.now() + 6000,
    });
  }
  async alarm() {
    const s = this.s;
    if (!s) return;
    if (Date.now() >= s.expires) {
      this.s = null;
      for (const w of this.ctx.getWebSockets()) w.close(4000, "Expired");
      await this.ctx.storage.deleteAll();
      return;
    }
    if (s.until && Date.now() >= s.until) {
      if (s.phase === "draw") this.reveal();
      else if (s.turn + 1 < s.players.length) {
        s.turn++;
        this.start();
      } else {
        s.phase = "final";
        s.until = null;
      }
    }
    await this.save();
    this.broadcast();
  }
  webSocketClose(w, code) {
    w.close(1000);
    if (this.s) this.broadcast();
  }
  async webSocketMessage(w, raw) {
    const s = this.s;
    if (!s || typeof raw !== "string" || raw.length > 2048)
      return w.close(4000, "Invalid request");
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (!m?.type) return;
    const token = w.deserializeAttachment();
    let delta;
    if (!token) {
      if (
        m.type !== "join" ||
        typeof m.token !== "string" ||
        !/^[a-f0-9-]{36}$/.test(m.token)
      )
        return w.close(4000, "Invalid player");
      if (m.token !== s.host && !s.players.some((p) => p.token === m.token)) {
        if (s.phase !== "lobby") return w.close(4000, "Game in progress");
        if (s.players.length >= 10) return w.close(4000, "Room full");
        const name =
          typeof m.name === "string" ? m.name.trim().slice(0, 16) : "";
        if (
          !name ||
          s.players.some((p) => p.name.toLowerCase() === name.toLowerCase())
        )
          return w.close(4000, "Choose another name");
        s.players.push({ token: m.token, name, score: 0 });
      }
      w.serializeAttachment(m.token);
    } else if (token === s.host) {
      if (m.type === "reset" && s.phase !== "lobby") {
        Object.assign(s, {
          phase: "lobby",
          turn: 0,
          word: null,
          lines: [],
          guesses: [],
          until: null,
          winner: null,
          players: s.players.filter((p) => this.connected(p.token)),
        });
        for (const p of s.players) p.score = 0;
        if (s.used.length > words.length - 10) s.used = [];
      } else if (m.type === "start" && s.phase === "lobby") {
        const active = s.players.filter((p) => this.connected(p.token));
        if (active.length < 2) return;
        s.players = active;
        this.start();
      } else return;
    } else {
      if (s.phase !== "draw" || Date.now() >= s.until || m.turn !== s.turn)
        return;
      const player = s.players.find((p) => p.token === token);
      if (!player) return;
      const artist = s.players[s.turn];
      if (player === artist) {
        if (m.type === "clear") s.lines = [];
        else if (m.type === "undo") s.lines.pop();
        else if (m.type === "ink") {
          const { points, color, size, begin } = m;
          if (
            !Array.isArray(points) ||
            !points.length ||
            points.length > 100 ||
            points.length % 2 ||
            !points.every(
              (v, i) =>
                Number.isInteger(v) && v >= 0 && v <= (i % 2 ? 600 : 800),
            ) ||
            ![0, 1, 2, 3, 4, 5, 6].includes(color) ||
            ![6, 14, 30].includes(size)
          )
            return;
          if (
            s.lines.length >= 500 ||
            s.lines.reduce((n, l) => n + l.points.length, 0) > 12000
          )
            return;
          const fresh = !!begin || !s.lines.length;
          if (fresh) s.lines.push({ color, size, points });
          else s.lines.at(-1).points.push(...points);
          delta = { ink: { points, color, size, begin: fresh } };
        } else return;
      } else if (m.type === "guess" && typeof m.text === "string") {
        const text = m.text.trim().slice(0, 48);
        if (!text || Date.now() - player.last < 450) return;
        player.last = Date.now();
        if (clean(text) === clean(s.word)) {
          player.score += 100;
          artist.score += 50;
          this.reveal(player.name);
        } else {
          s.guesses.unshift({ name: player.name, text });
          s.guesses.length = Math.min(5, s.guesses.length);
          delta = { guesses: s.guesses };
        }
      } else return;
    }
    await this.save();
    this.broadcast(delta);
  }
}
