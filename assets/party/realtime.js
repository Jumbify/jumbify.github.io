// Fixed-step simulation and ephemeral controller transport, shared by TV games.
// Packets are snapshots: sequence, horizontal, vertical, action counter.
export function loop(step, draw) {
  let last = performance.now(),
    debt = 0,
    id;
  function frame(now) {
    if (document.hidden) {
      last = now;
      id = requestAnimationFrame(frame);
      return;
    }
    debt += Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    while (debt >= 1 / 120) {
      step(1 / 120);
      debt -= 1 / 120;
    }
    draw();
    id = requestAnimationFrame(frame);
  }
  id = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(id);
}

export function receiver() {
  let latest = -1,
    stamp = -Infinity,
    x = 0,
    y = 0,
    action = 0,
    pending = false;
  return {
    push(frame, now = performance.now()) {
      if (
        !Array.isArray(frame) ||
        frame.length !== 4 ||
        !frame.every(Number.isFinite)
      )
        return;
      const [seq, a, b, count] = frame;
      if (
        !Number.isSafeInteger(seq) ||
        seq <= latest ||
        !Number.isSafeInteger(count) ||
        Math.abs(a) > 1 ||
        Math.abs(b) > 1
      )
        return;
      latest = seq;
      stamp = now;
      const length = Math.max(1, Math.hypot(a, b));
      x = a / length;
      y = b / length;
      pending ||= count > action;
      action = count;
    },
    read(now = performance.now()) {
      const fresh = now - stamp < 350;
      const value = {
        x: fresh ? x : 0,
        y: fresh ? y : 0,
        pressed: fresh && pending,
      };
      pending = false;
      return value;
    },
  };
}

export function realtime({ host, players, turn, me, owner }, send, onPath = () => {}) {
  // A playing host reads its own stick locally, without a round trip.
  host ||= owner;
  let localPress = false;
  const slots = players.map(receiver),
    peers = new Map();
  let closed = false,
    seq = Date.now() * 1000,
    action = 0,
    x = 0,
    y = 0,
    lastAck = -Infinity,
    lastSend = -Infinity;
  const key = -1;
  let queued;
  function transmit() {
    if (host || closed) return;
    clearTimeout(queued);
    const now = performance.now(),
      channel = peers.get(key)?.channel;
    const frame = [++seq, x, y, action];
    const open =
      channel?.readyState === "open" && channel.bufferedAmount < 4096;
    if (open) channel.send(JSON.stringify(frame));
    const direct = open && now - lastAck < 250;
    if (!direct) send({ type: "pad", frame, turn });
    onPath(direct ? "Direct" : "Relay");
    lastSend = now;
  }
  function bind(peer, channel, index) {
    peer.channel = channel;
    channel.onmessage = (e) => {
      if (closed || peers.get(index) !== peer) return;
      if (!host) {
        if (e.data === "ok") lastAck = performance.now();
        return;
      }
      if (typeof e.data !== "string" || e.data.length > 160) return;
      try {
        slots[index].push(JSON.parse(e.data));
      } catch {
        return;
      }
      if (channel.readyState === "open") channel.send("ok");
    };
  }
  async function negotiate(index, offer) {
    if (closed || !globalThis.RTCPeerConnection) return;
    peers.get(index)?.pc.close();
    const pc = new RTCPeerConnection({ iceServers: [] }),
      peer = { pc };
    peers.set(index, peer);
    // Send one complete description. No STUN/TURN dependency; the relay
    // is already live while local connectivity is being discovered.
    let sent = false;
    function signal() {
      if (sent || closed || peers.get(index) !== peer || !pc.localDescription)
        return;
      sent = true;
      send({ type: "rtc", to: index, sdp: pc.localDescription.sdp, turn });
    }
    pc.onicecandidate = (e) => {
      if (!e.candidate) signal();
    };
    if (host) {
      pc.ondatachannel = (e) => bind(peer, e.channel, index);
      await pc.setRemoteDescription({ type: "offer", sdp: offer });
    } else
      bind(
        peer,
        pc.createDataChannel("input", { ordered: false, maxRetransmits: 0 }),
        index,
      );
    await pc.setLocalDescription();
    if (pc.iceGatheringState === "complete") signal();
    else setTimeout(signal, 1500);
  }
  if (!host) negotiate(key).catch(() => {});
  const heartbeat = host
    ? null
    : setInterval(() => {
        if (performance.now() - lastSend >= 60) transmit();
      }, 35);
  return {
    receive(m) {
      if (closed || m.turn !== turn) return;
      if (host && slots[m.from]) {
        if (m.pad) slots[m.from].push(m.frame);
        if (m.rtc) negotiate(m.from, m.sdp).catch(() => {});
      } else if (!host && m.rtc)
        peers
          .get(key)
          ?.pc.setRemoteDescription({ type: "answer", sdp: m.sdp })
          .catch(() => {});
    },
    read(i) {
      if (!owner || i !== me) return slots[i].read();
      const pressed = localPress;
      localPress = false;
      return { x, y, pressed };
    },
    move(a, b) {
      x = a;
      y = b;
      const delay = 16 - (performance.now() - lastSend);
      if ((!x && !y) || delay <= 0) transmit();
      else {
        clearTimeout(queued);
        queued = setTimeout(transmit, delay);
      }
    },
    press() {
      if (owner) localPress = true;
      action++;
      transmit();
    },
    close() {
      closed = true;
      clearInterval(heartbeat);
      clearTimeout(queued);
      for (const { pc } of peers.values()) pc.close();
      peers.clear();
    },
  };
}

// Pointer capture lets one thumb steer while another presses the action button.
export function controller(stick, button, pad) {
  const knob = stick.firstElementChild;
  let pointer = null;
  function steer(e) {
    if (pointer !== e.pointerId) return;
    const r = stick.getBoundingClientRect();
    const dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2;
    const length = Math.max(r.width * 0.36, Math.hypot(dx, dy));
    const x = dx / length,
      y = dy / length;
    knob.style.transform =
      "translate(" + x * r.width * 0.32 + "px," + y * r.width * 0.32 + "px)";
    pad.move(x, y);
  }
  const arrows = new Set();
  function keyboard(e) {
    // Always release a held direction, even if a dialog opened mid-move.
    if (e.type === "keyup" && !arrows.has(e.code)) return;
    if (e.type === "keydown" &&
        (e.altKey || e.ctrlKey || e.metaKey || document.querySelector("dialog[open]"))) return;
    if (e.code === "Space" && button.isConnected) {
      e.preventDefault();
      if (e.type === "keydown" && !e.repeat) pad.press();
      return;
    }
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.code)) return;
    e.preventDefault();
    if (e.type === "keydown") arrows.add(e.code);
    else arrows.delete(e.code);
    if (pointer !== null) return;
    const x = arrows.has("ArrowRight") - arrows.has("ArrowLeft");
    const y = arrows.has("ArrowDown") - arrows.has("ArrowUp");
    const length = Math.max(1, Math.hypot(x, y));
    pad.move(x / length, y / length);
  }
  function release() {
    arrows.clear();
    pointer = null;
    knob.style.transform = "";
    pad.move(0, 0);
  }
  stick.onpointerdown = (e) => {
    if (pointer !== null) return;
    pointer = e.pointerId;
    stick.setPointerCapture(pointer);
    steer(e);
  };
  stick.onpointermove = steer;
  stick.onpointerup =
    stick.onpointercancel =
    stick.onlostpointercapture =
      (e) => {
        if (pointer === e.pointerId) release();
      };
  button.onpointerdown = (e) => {
    e.preventDefault();
    pad.press();
  };
  button.onclick = (e) => {
    if (!e.detail) pad.press();
  };
  window.addEventListener("blur", release);
  window.addEventListener("keydown", keyboard);
  window.addEventListener("keyup", keyboard);
  return () => {
    window.removeEventListener("blur", release);
    window.removeEventListener("keydown", keyboard);
    window.removeEventListener("keyup", keyboard);
  };
}

// Only the simulating tab keeps a recovery copy. Never broadcast private seats.
export function checkpoint(world, g) {
  const key = "party-arcade";
  const id = [g.matchKey, g.turn, g.duck, location.search].join("/");
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    if (saved?.id === id && (!g.rush || saved.world.round === world.round)) Object.assign(world, saved.world);
  } catch { /* Storage can be unavailable in private browsing. */ }
  let last = -Infinity;
  function save() {
    last = performance.now();
    try {
      // Crowd ducks reacquire their moving target instead of serializing object cycles.
      sessionStorage.setItem(key, JSON.stringify({ id, world }, (name, value) => name === "lead" ? undefined : value));
    } catch { /* Keep playing without reload recovery. */ }
  }
  window.addEventListener("pagehide", save);
  return {
    tick() {
      if (performance.now() - last >= 1000) save();
    },
    close() {
      window.removeEventListener("pagehide", save);
      try { sessionStorage.removeItem(key); } catch {}
    },
  };
}
