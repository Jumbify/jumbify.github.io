// One transport for the shared screen. Room snapshots and round changes
// must never restart a phrase or make another request.
const preference = "party:music";
let enabled = true;
try {
  enabled = localStorage.getItem(preference) !== "off";
} catch {}

let context, track, control;
const allowed = () => track && enabled && !document.hidden;

async function start(song) {
  try {
    const response = await fetch(
      new URL("./music/" + song.name + ".mp3", import.meta.url),
    );
    if (!response.ok) throw Error();
    const buffer = await context.decodeAudioData(await response.arrayBuffer());
    if (track !== song) return;
    const source = (song.source = context.createBufferSource());
    source.buffer = buffer;
    source.loop = true;
    const level = context.createGain();
    level.gain.setValueAtTime(0, context.currentTime);
    level.gain.linearRampToValueAtTime(1, context.currentTime + 3);
    source.connect(level).connect(context.destination);
    source.start();
  } catch {
    if (track === song) {
      song.failed = true;
      control.textContent = "Retry music";
    }
  }
}

function sync() {
  if (!context) return;
  if (!allowed()) context.suspend().catch(() => {});
  else context.resume().catch(() => {});
}

// A browser that blocks autoplay can resume on the next host gesture.
function playMusic() {
  if (!allowed() || !window.AudioContext) return;
  try {
    context ??= new AudioContext();
    sync();
    if (!track.started) {
      track.started = true;
      start(track);
    }
  } catch {}
}

const sharedTracks = { coup: "signal", pinpoint: "meld", agent: "signal" };

export function music(game) {
  const name = game?.host || game?.owner
    ? game.rush && game.round === 10 && game.phase !== "lobby"
      ? "punch"
    : game.arcade || game.fuse
      ? "knockout"
      : game.signal
        ? "signal"
        : sharedTracks[game.mode] || game.mode || "doodle"
    : null;
  if (!name || !window.AudioContext) {
    control?.remove();
    track?.source?.stop();
    track = null;
    sync();
    return;
  }
  if (!control) {
    control = document.createElement("button");
    control.id = "music";
    control.className = "quiet";
    control.onclick = () => {
      if (track.failed) {
        track = { name: track.name };
      } else enabled = !enabled;
      try {
        localStorage.setItem(preference, enabled ? "on" : "off");
      } catch {}
      label();
      if (enabled) playMusic();
      else sync();
    };
    document.addEventListener("visibilitychange", () => {
      if (allowed()) playMusic();
      else sync();
    });
    for (const event of ["click", "keydown"]) {
      document.addEventListener(event, () => {
        if (context?.state !== "running") playMusic();
      });
    }
    window.addEventListener("pageshow", sync);
    window.addEventListener("pagehide", () =>
      context?.suspend().catch(() => {}),
    );
  }
  label();
  const parent =
    document.querySelector(".ko-stage aside, .ko-results, .od-stage aside, .od-results, .stage .panel") ||
    document.querySelector("header");
  if (control.parentNode !== parent) parent.append(control);
  if (track?.name !== name) {
    track?.source?.stop();
    track = { name };
    playMusic();
  }
}

function label() {
  control.textContent = track?.failed
    ? "Retry music"
    : enabled
      ? "Music on"
      : "Music off";
  control.setAttribute("aria-pressed", enabled);
}
