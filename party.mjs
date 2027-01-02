import { enabled, account, browser, networkKey, networkStatus, accessRequest, webhook } from "./premium.mjs";
export { Access } from "./premium.mjs";
import { gameId, tutorialMs } from "./assets/party/tutorial.js";
import { duration, setPace, hurry, syncWait, paceView } from "./pace.mjs";
import { recordTurn, addCheer } from "./assets/party/doodle.js";
import { checkFuse, fuseAction, fuseTimeout, fuseView } from "./fuse.mjs";
import { route, matchAction, duckRounds } from "./arcade.mjs";
import { wordKey } from "./assets/party/words.js";
import { skipAbsent, act, roundView, timeout, modes } from "./rounds.mjs";
import { advance, signalAction, signalView } from "./signal.mjs";
import { DurableObject } from "cloudflare:workers";

import { packs, clean, pool, choices, levels, prepareUsed } from "./packs.mjs";
const ttl = 2 * 60 * 60 * 1000;
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export default {
  async fetch(req, env) {
    const { pathname, origin } = new URL(req.url);
    if (!pathname.startsWith("/party/"))
      return new Response("Not found", { status: 404 });
    if (pathname === "/party/webhook" && req.method === "POST" && enabled(env))
      return webhook(req, env);
    if (req.headers.get("Origin") !== origin)
      return new Response(null, { status: 403 });
    if (pathname === "/party/access" && req.method === "POST")
      return accessRequest(req, env);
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

const limits = {
  create: [2, 10], knockout: [2, 8], rush: [2, 8], signal: [4, 10], "short-fuse": [3, 12], duck: [2, 8],
  ...Object.fromEntries(Object.entries(modes).map(([id, mode]) =>
    [id, [mode.min ?? 3, mode.max]])),
};
const partyMax = Math.max(...Object.values(limits).map(([, max]) => max));

function newLobby(game, host, phonesOnly, expires, online = false) {
  const mode = game && Object.hasOwn(modes, game) ? game : null;
  return {
    party: game === "party",
    mode,
    pack: "Family",
    fuse: game === "short-fuse",
    rush: game === "rush",
    arcade: game === "rush" || game === "knockout" || game === "duck",
    duck: game === "duck",
    signal: game === "signal",
    host,
    online,
    phonesOnly: phonesOnly || online,
    phase: "lobby",
    players: [],
    turn: 0,
    lines: [],
    guesses: [],
    used: [],
    selected: ["Classic"],
    custom: [],
    rounds: modes[mode]?.rounds ?? 1,
    round: 1,
    expires,
  };
}

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.s = await ctx.storage.get("game");
      if (this.s && !this.s.selected)
        Object.assign(this.s, {
          selected: ["Classic"],
          custom: [],
          rounds: 1,
          round: 1,
          used: this.s.used.map(clean),
        });
    });
  }
  async fetch(req) {
    if (req.method === "POST") {
      if (this.s) return new Response(null, { status: 409 });
      const buyer = enabled(this.env) ? await browser(req) : null;
      if (enabled(this.env) && !buyer) return new Response(null, { status: 428 });
      const access = buyer ? await account(this.env, buyer).status() : null;
      const quota = buyer && !access.premium ? networkKey(req, this.env) : null;
      const network = quota ? await networkStatus(this.env, quota) : null;
      const host = crypto.randomUUID();
      const params = new URL(req.url).searchParams;
      const game = params.get("game");
      this.s = newLobby(game, host, params.get("phonesOnly") === "1", Date.now() + ttl, params.get("online") === "1");
      const first = params.get("first");
      if (this.s.party && Object.hasOwn(limits, first)) this.s.first = first;
      if (buyer) Object.assign(this.s, {
        buyer, quota, network, matchId: crypto.randomUUID(), remaining: access.remaining, premium: access.premium,
      });
      await this.save();
      return Response.json({ code: this.ctx.id.name, token: host });
    }
    if (!this.s || this.ctx.getWebSockets().length >= 24)
      return new Response(null, { status: 404 });
    const [client, server] = Object.values(new WebSocketPair());
    const id = enabled(this.env) ? await browser(req) : null;
    const premium = id && (await account(this.env, id).status()).premium;
    this.ctx.acceptWebSocket(server, premium ? ["paid"] : []);
    return new Response(null, { status: 101, webSocket: client });
  }
  async save() {
    const s = this.s;
    if (s.fuse) checkFuse(s, (p) => this.connected(p.token));
    else if (skipAbsent(s)) {
      s.word ??= s.options?.[0];
      this.reveal();
    }
    syncWait(s);
    const reconnect = s.players.map((p) => p.checkAt ?? s.expires);
    await Promise.all([
      this.ctx.storage.put("game", s),
      this.ctx.storage.setAlarm(
        Math.min(s.hintAt || s.until || s.expires, s.expires, ...reconnect),
      ),
    ]);
  }
  connected(token) {
    return this.ctx
      .getWebSockets()
      .some((w) => w.readyState === 1 && w.deserializeAttachment() === token);
  }
  // A substitute can play the absent creator's seat, never manage the room.
  seatToken(token) {
    return token && token === this.s.coup?.substitute ? this.s.host : token;
  }
  disconnectSeat(token, reason) {
    for (const socket of this.ctx.getWebSockets()) {
      if (socket.deserializeAttachment() === token) {
        socket.serializeAttachment(null);
        socket.close(4000, reason);
      }
    }
  }
  broadcast(delta) {
    const s = this.s;
    const players = s.players.map(({ name, score, token, stats, pick }) => ({
      name,
      score,
      stats,
      pick,
      online: this.connected(token) || (token === s.host && !!s.coup?.substitute && this.connected(s.coup.substitute)),
    }));
    const seats = s.party ? s.players.filter(p => !p.away).length : undefined;
    for (const w of this.ctx.getWebSockets()) {
      const token = w.deserializeAttachment();
      if (!token || w.readyState !== 1) continue;
      const me = s.players.findIndex((p) => p.token === this.seatToken(token));
      if (me === -1 && (token !== s.host || s.phonesOnly)) continue;
      const role = s.phonesOnly
        ? { phonesOnly: true, online: s.online, owner: token === s.host, host: false }
        : { host: token === s.host };
      if (s.buyer && enabled(this.env) && s.phase === "lobby")
        role.access = { premium: !!s.premium, remaining: s.remaining, network: s.premium ? null : s.network };
      if (s.party) {
        w.send(JSON.stringify({
          party: true, phase: "lobby", players, me, ...role, max: partyMax,
          seats,
          browsing: !!s.browsing,
          first: s.first,
          limits: s.browsing || token === s.host ? limits : undefined,
        }));
        continue;
      }
      if (s.tutorial) {
        w.send(JSON.stringify({
          phase: "tutorial", remaining: Math.max(0, s.until - Date.now()),
          arcade: s.arcade, rush: s.rush, duck: s.duck, signal: s.signal, fuse: s.fuse, mode: s.mode,
          players, me, ...role, turn: s.turn,
        }));
        continue;
      }
      if (s.arcade) {
        w.send(JSON.stringify({
          arcade: true,
          tiebreak: s.tiebreak,
          matchKey: s.arcadeId,
          order: s.order,
          hostPaused: s.phase === "playing" && (s.hostHidden || !this.connected(s.host)),
          rush: s.rush, duck: s.duck,
          rounds: s.duck ? duckRounds : undefined,
          recap: ["break", "podium"].includes(s.phase) ? s.recap : undefined,
          phase: s.phase,
          players,
          ...role,
          me,
          turn: s.turn,
          round: s.round,
          winner: s.winner,
          max: 8,
        }));
        continue;
      }
      if (s.fuse || s.signal || s.mode) {
        const view = s.fuse ? fuseView : s.mode ? roundView : signalView;
        const timing = s.mode === "coup" ? { expires: s.expires } : {};
        w.send(JSON.stringify({ ...view(s, players, me), ...role, ...timing }));
        continue;
      }
      w.send(
        JSON.stringify(
          delta || {
            players,
            me,
            ...role,
            phase: s.phase,
            turn: s.turn,
            lines: s.lines,
            guesses: s.guesses,
            cheers: s.phase === "reveal" ? s.cheers : undefined,
            ...paceView(s, me),
            drawDuration: duration(s, 60000),
            winner: s.winner,
            word:
              ["draw", "judge"].includes(s.phase) && me !== s.turn
                ? undefined
                : s.word,
            level: s.level,
            levels: s.phase === "pick" ? levels : undefined,
            round: s.round,
            rounds: s.rounds,
            choices:
              s.phase === "pick" && me === s.turn ? s.options : undefined,
            hint:
              s.phase === "draw" && !s.hintAt
                ? s.word.replace(
                    /\b([a-z0-9])[a-z0-9]*/gi,
                    (w) => w[0] + "·".repeat(w.length - 1),
                  )
                : undefined,
            settings:
              s.phase === "lobby" && token === s.host
                ? {
                    selected: s.selected,
                    count: pool(s.selected, s.custom).length,
                    custom: s.custom,
                    packs: Object.fromEntries(
                      Object.entries(packs).map(([name, list]) => [
                        name,
                        list.length,
                      ]),
                    ),
                  }
                : undefined,
          },
        ),
      );
    }
  }
  start() {
    const s = this.s;
    Object.assign(s, {
      phase: "pick",
      level: null,
      options: choices(
        pool(s.selected, s.custom),
        s.used,
        s.selected.length === 1 && s.selected[0] === "Custom",
      ),
      lines: [],
      guesses: [],
      winner: null,
      word: null,
      until: Date.now() + duration(s, 12000),
    });
  }
  draw(index) {
    const s = this.s;
    const word = s.options[index];
    s.used.push(clean(word));
    Object.assign(s, {
      phase: "draw",
      level: levels[index],
      word,
      hintAt: Date.now() + duration(s, 30000),
      lines: [],
      guesses: [],
      winner: null,
      until: Date.now() + duration(s, 60000),
    });
  }
  award(player) {
    const s = this.s;
    const points = s.level?.points ?? 100;
    recordTurn(
      s.players,
      s.players[s.turn],
      player,
      points,
      s.phase === "draw" ? duration(s, 60000) - (s.until - Date.now()) : null,
    );
    this.reveal(player.name);
  }
  resume() {
    const s = this.s;
    s.phase = "draw";
    s.until = s.drawUntil + (s.pausedAt ? Date.now() - s.pausedAt : 0);
    const halfway = s.until - duration(s, 30000);
    s.hintAt = halfway > Date.now() ? halfway : null;
    if (s.until <= Date.now()) this.reveal();
  }
  reveal(winner = null) {
    if (!winner)
      recordTurn(this.s.players, this.s.players[this.s.turn], null, 0);
    Object.assign(this.s, {
      phase: "reveal",
      cheers: {},
      hintAt: null,
      winner,
      until: Date.now() + 6000,
    });
  }
  finishTutorial() {
    const s = this.s;
    const { phase, left } = s.tutorial;
    s.phase = phase;
    s.until = left == null ? null : Date.now() + left;
    delete s.tutorial;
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
    for (const p of s.players) {
      if (p.checkAt && Date.now() >= p.checkAt) {
        delete p.checkAt;
        p.away = !this.connected(p.token);
      }
    }
    if (s.hintAt && Date.now() >= s.hintAt) s.hintAt = null;
    if (s.until && Date.now() >= s.until) {
      if (s.tutorial) this.finishTutorial();
      else if (s.fuse) fuseTimeout(s, (p) => this.connected(p.token));
      else if (s.arcade) {
        s.phase = "playing";
        s.round++;
        s.turn++;
        s.until = null;
      } else if (s.mode) timeout(s);
      else if (s.signal) advance(s);
      else if (s.phase === "intro") this.start();
      else if (s.phase === "standings") {
        s.round++;
        s.turn = 0;
        this.start();
      } else if (s.phase === "countdown") {
        s.phase = "final";
        s.until = null;
      } else if (s.phase === "pick") this.draw(0);
      else if (s.phase === "draw") this.reveal();
      else if (s.phase === "judge") this.resume();
      else if (s.turn + 1 < s.players.length) {
        s.turn++;
        this.start();
      } else if (s.round < s.rounds) {
        s.phase = "standings";
        s.until = Date.now() + 7000;
      } else {
        s.phase = "countdown";
        s.until = Date.now() + 3000;
      }
    }
    await this.save();
    this.broadcast();
  }
  async webSocketClose(w) {
    const token = w.deserializeAttachment();
    w.close(1000);
    if (!this.s) return;
    const p = this.s.players.find((p) => p.token === this.seatToken(token));
    if (p && !this.connected(token)) {
      p.checkAt = Date.now() + 12000;
      await this.save();
    }
    this.broadcast();
  }
  async webSocketMessage(w, raw) {
    const s = this.s;
    if (!s || typeof raw !== "string" || raw.length > (s.arcade ? 16384 : 2048))
      return w.close(4000, "Invalid request");
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (!m?.type) return;
    const token = w.deserializeAttachment();
    if (m.type === "start" && token === s.host && s.phase === "lobby" &&
        enabled(this.env) && s.buyer && !s.premium) {
      // Serialize the validated transition with the cross-room debit. Never
      // broadcast a dealt hand until the host's browser has a play available.
      return this.ctx.blockConcurrencyWhile(async () => {
        const before = structuredClone(s);
        await this.handle(w, m, token, before);
      });
    }
    return this.handle(w, m, token);
  }
  async handle(w, m, token, before) {
    const s = this.s;
    let delta;
    if (!token) {
      if (
        m.type !== "join" ||
        typeof m.token !== "string" ||
        !/^[a-f0-9-]{36}$/.test(m.token)
      )
        return w.close(4000, "Invalid player");
      const wanted =
        typeof m.name === "string" ? m.name.trim().slice(0, 16) : "";
      const seat = s.players.find(
        (p) => p.name.toLowerCase() === wanted.toLowerCase(),
      );
      if (m.token === s.host && s.coup?.substitute) {
        this.disconnectSeat(s.coup.substitute, "Host returned to their seat.");
        delete s.coup.substitute;
      }
      if ((s.phonesOnly || m.token !== s.host) &&
          !s.players.some((p) => p.token === this.seatToken(m.token))) {
        // A closed tab loses its token. The same name reclaims an empty seat.
        // The creator's seat is bound to the secret returned at creation.
        if (seat && seat.token !== s.host && m.token !== s.host && !this.connected(seat.token))
          seat.token = m.token;
        else if (s.coup && !s.coup.winner && seat?.token === s.host &&
                 !this.connected(s.host) && (!s.coup.substitute || !this.connected(s.coup.substitute)))
          s.coup.substitute = m.token;
        else if (s.phase !== "lobby")
          return w.close(
            4000,
            "Game in progress. To rejoin, use the same nickname.",
          );
        else {
          const max = s.party ? partyMax : limits[gameId(s)][1];
          if (s.players.length >= max) return w.close(4000, "Room full");
          if (!wanted || seat) return w.close(4000, "Choose another name");
          s.players.push({ token: m.token, name: wanted, score: 0 });
        }
      }
      w.serializeAttachment(m.token);
      if (s.arcade && m.token === s.host) s.hostHidden = false;
      if (s.buyer && this.ctx.getTags(w).includes("paid")) s.premium = true;
      const returning = s.players.find((p) => p.token === this.seatToken(m.token));
      if (returning) {
        if (s.phase === "lobby") {
          returning.seen = Object.keys(limits).filter(id => Array.isArray(m.seen) && m.seen.includes(id));
          returning.needsTutorial = !returning.seen.includes(gameId(s));
        }
        delete returning.checkAt;
        delete returning.away;
      }
    } else if (m.type === "selectGame") {
      if (token !== s.host || s.phase !== "lobby" || typeof m.game !== "string") return;
      if (s.party ? !Object.hasOwn(limits, m.game) : m.game !== "party") return;
      const players = s.players.filter(p => !p.away);
      if (s.party && players.length > limits[m.game][1]) return;
      // Only carry room identity and seats across engines. Discard private hands,
      // timers, drawing data and scores together.
      const next = newLobby(m.game, s.host, s.phonesOnly, s.expires, s.online);
      if (s.buyer) Object.assign(next, {
        quota: s.quota, network: s.network,
        buyer: s.buyer, matchId: s.matchId, remaining: s.remaining, premium: s.premium,
      });
      next.players = players.map(({ token, name, seen = [], checkAt }) => ({
        token, name, seen, checkAt, score: 0, needsTutorial: !seen.includes(m.game),
      }));
      // Everyone is already in, so changing games goes straight to the games.
      next.browsing = next.party;
      this.s = next;
    } else if (s.party && m.type === "browse") {
      if (token !== s.host) return;
      s.browsing = !!m.open;
    } else if (s.party) {
      // Votes are only suggestions. The host still selects the game.
      const player = s.players.find((p) => p.token === token);
      if (m.type !== "pick" || !s.browsing || !player || token === s.host) return;
      if (typeof m.game !== "string" || !Object.hasOwn(limits, m.game)) return;
      if (s.players.filter((p) => !p.away).length > limits[m.game][1]) return;
      if (player.pick === m.game) delete player.pick;
      else player.pick = m.game;
    } else if (s.tutorial) {
      if (m.type !== "skipTutorial" || m.turn !== s.turn ||
          (token !== s.host && !s.players.some(p => p.token === token))) return;
      this.finishTutorial();
    } else if (s.coup && m.type === "releaseSeat") {
      if (!Number.isInteger(m.seat)) return;
      const p = s.players[m.seat];
      if (token !== s.host || m.turn !== s.turn || s.coup.winner ||
          !p || p.token === s.host ||
          s.coup.fired.includes(m.seat) || !this.connected(p.token)) return;
      this.disconnectSeat(p.token, "Seat opened for a substitute. Rejoin with the same nickname.");
      p.token = crypto.randomUUID();
      p.away = true;
      delete p.checkAt;
    } else if (m.type === "pace") {
      if (token !== s.host || !setPace(s, m.pace)) return;
    } else if (m.type === "hurry") {
      const me = s.players.findIndex(p => p.token === token);
      if (!hurry(s, me, m)) return;
    } else if (s.arcade) {
      const me = s.players.findIndex((p) => p.token === token);
      if (me === -1 && token !== s.host) return;
      const packet = route(s, me, m);
      if (packet) {
        const data = JSON.stringify(packet.data);
        for (const peer of this.ctx.getWebSockets()) {
          if (peer.readyState !== 1) continue;
          const recipient = peer.deserializeAttachment();
          const deliver = packet.broadcast
            ? recipient !== s.host && s.players.some((p) => p.token === recipient)
            : recipient === packet.to;
          if (deliver) peer.send(data);
        }
        return;
      }
      if (token !== s.host) return;
      if (m.type === "visibility" && m.turn === s.turn && s.phase === "playing" && typeof m.hidden === "boolean") {
        s.hostHidden = m.hidden;
      } else if (!matchAction(s, m, (t) => this.connected(t))) return;
    } else if (s.fuse || s.signal || s.mode) {
      const me = s.players.findIndex((p) => p.token === this.seatToken(token));
      if (me === -1 && token !== s.host) return;
      // Only management commands use the engine's host sentinel. The
      // creator submits normal moves and receives secrets as their own seat.
      const manage = token === s.host &&
        ["start", "settings", "rotation", "reset", "next"].includes(m.type);
      const action = s.fuse ? fuseAction : s.mode ? act : signalAction;
      if (!action(s, manage ? -1 : me, m, (p) => this.connected(p.token))) return;
      if (s.mode === "coup" && (m.type === "start" || m.type === "submit"))
        s.expires = Date.now() + ttl;
    } else if (token === s.host &&
      (!s.phonesOnly || ["settings", "reset", "start"].includes(m.type))) {
      if (m.type === "settings" && s.phase === "lobby") {
        if (m.pack === "Custom" && Array.isArray(m.words)) {
          if (
            m.words.length > 50 ||
            !m.words.every(
              (w) =>
                typeof w === "string" &&
                /^[a-zA-Z0-9][a-zA-Z0-9 ]{0,29}$/.test(w),
            )
          )
            return;
          s.custom = [...new Set(m.words.map((w) => w.toLowerCase().trim()))];
          s.selected = s.selected.filter((k) => k !== "Custom");
          if (s.custom.length) s.selected.push("Custom");
        } else if (
          (Object.hasOwn(packs, m.pack) && typeof m.pack === "string") ||
          (m.pack === "Custom" && s.custom.length)
        ) {
          s.selected = s.selected.includes(m.pack)
            ? s.selected.filter((k) => k !== m.pack)
            : [...s.selected, m.pack];
        } else if ([1, 2, 3].includes(m.rounds)) s.rounds = m.rounds;
        else return;
      } else if (m.type === "reset" && s.phase !== "lobby") {
        Object.assign(s, {
          phase: "lobby",
          turn: 0,
          word: null,
          hintAt: null,
          round: 1,
          lines: [],
          guesses: [],
          until: null,
          winner: null,
          players: s.players.filter((p) => this.connected(p.token)),
        });
        for (const p of s.players) {
          p.score = 0;
          delete p.stats;
        }
      } else if (m.type === "start" && s.phase === "lobby") {
        const active = s.players.filter((p) => this.connected(p.token));
        const all = pool(s.selected, s.custom);
        if (active.length < 2 || all.length < active.length * s.rounds + 2)
          return;
        s.used = prepareUsed(
          all,
          s.used,
          active.length * s.rounds,
          s.selected.length === 1 && s.selected[0] === "Custom",
        );
        s.players = active;
        s.phase = "intro";
        s.until = Date.now() + 8000;
      } else return;
    } else {
      if (m.turn !== s.turn || (s.until == null ? s.phase !== "pick" : Date.now() >= s.until)) return;
      if (
        s.phase === "pick" &&
        m.type === "pick" &&
        s.players[s.turn].token === token &&
        Number.isInteger(m.index) &&
        s.options[m.index]
      ) {
        this.draw(m.index);
        await this.save();
        this.broadcast();
        return;
      }
      if (s.phase === "judge" && s.players[s.turn].token === token) {
        if (m.type === "cancel") this.resume();
        else if (
          m.type === "award" &&
          Number.isInteger(m.player) &&
          s.players[m.player] &&
          m.player !== s.turn
        )
          this.award(s.players[m.player]);
        else return;
        await this.save();
        this.broadcast();
        return;
      }
      if (m.type === "cheer") {
        const seat = s.players.findIndex((p) => p.token === token);
        if (!addCheer(s, seat, m)) return;
        await this.save();
        // Older clients treat every non-ink delta as a guess update.
        this.broadcast({
          cheers: s.cheers,
          reaction: m.choice,
          guesses: s.guesses,
        });
        return;
      }
      if (s.phase !== "draw") return;
      const player = s.players.find((p) => p.token === token);
      if (!player) return;
      const artist = s.players[s.turn];
      if (player === artist) {
        if (m.type === "heard") {
          Object.assign(s, {
            phase: "judge",
            drawUntil: s.until,
            pausedAt: Date.now(),
            until: Date.now() + duration(s, 12000),
            hintAt: null,
          });
        } else if (m.type === "clear") s.lines = [];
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
            (begin && s.lines.length >= 500) ||
            s.lines.reduce((n, l) => n + l.points.length, 0) > 12000
          ) {
            w.send(JSON.stringify({ limit: true }));
            this.broadcast();
            return;
          }
          const fresh = !!begin || !s.lines.length;
          if (fresh) s.lines.push({ color, size, points });
          else s.lines.at(-1).points.push(...points);
          delta = { ink: { points, color, size, begin: fresh } };
        } else return;
      } else if (m.type === "guess" && typeof m.text === "string") {
        const text = m.text.trim().slice(0, 48);
        if (!text || Date.now() - player.last < 450) return;
        player.last = Date.now();
        if (
          clean(text) === clean(s.word) ||
          wordKey(text) === wordKey(s.word)
        ) {
          this.award(player);
        } else {
          s.guesses.unshift({ name: player.name, text });
          s.guesses.length = Math.min(5, s.guesses.length);
          delta = { guesses: s.guesses };
        }
      } else return;
    }
    if (before) {
      try {
        const debit = await account(this.env, s.buyer).use(s.matchId, s.quota);
        if (debit?.unavailable) throw Error("Missing network identity");
        if (!debit || debit.network?.blocked) {
          this.s = { ...before, remaining: debit?.remaining ?? 0, network: debit?.network };
          await this.save();
          this.broadcast();
          if (debit?.network?.blocked) w.send(JSON.stringify({ networkLimit: true }));
          return;
        }
        s.matchId = crypto.randomUUID();
        s.remaining = debit.remaining;
        s.network = debit.network;
      } catch {
        this.s = before;
        w.send(JSON.stringify({ accessError: true }));
        return;
      }
    }
    // Only pause a validated start. Keep the dealt hands private and give
    // the first turn its full clock after a skip or the presentation alarm.
    if (m.type === "start" && token === s.host && s.players.some(p => p.needsTutorial)) {
      const now = Date.now();
      s.tutorial = { phase: s.phase, left: s.until == null ? null : s.until - now };
      s.phase = "tutorial";
      s.until = now + tutorialMs;
      for (const p of s.players) {
        p.seen ??= [];
        if (!p.seen.includes(gameId(s))) p.seen.push(gameId(s));
        delete p.needsTutorial;
      }
    }
    await this.save();
    this.broadcast(delta);
  }
}
