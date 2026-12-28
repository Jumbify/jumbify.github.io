// Sound effects for the real-time games, with one switch for all of them.
let audio,
  muted = false;
export function enableSound() {
  if (!window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    audio.resume().catch(() => {});
  } catch {}
}
export function tone(hz, end, duration, delay = 0) {
  if (muted || audio?.state !== "running") return;
  const osc = audio.createOscillator(),
    volume = audio.createGain(),
    t = audio.currentTime + delay;
  osc.type = "triangle";
  osc.frequency.setValueAtTime(hz, t);
  osc.frequency.exponentialRampToValueAtTime(end, t + duration);
  volume.gain.setValueAtTime(0.12, t);
  volume.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(volume).connect(audio.destination);
  osc.start(t);
  osc.stop(t + duration);
}
// Shouts a line in the device's own voice, where it has one.
export function say(line) {
  if (muted || audio?.state !== "running" || !window.speechSynthesis) return;
  speechSynthesis.cancel();
  const voice = new SpeechSynthesisUtterance(line);
  voice.rate = 1.05;
  voice.pitch = 1.2;
  speechSynthesis.speak(voice);
}
export function soundButton(button) {
  const label = () =>
    (button.textContent = muted || !audio ? "Enable effects" : "Mute effects");
  button.onclick = () => {
    muted = audio ? !muted : false;
    if (!muted) enableSound();
    label();
  };
  label();
}
