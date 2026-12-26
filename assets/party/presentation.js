import { gameId, slideMs, tutorialMs } from "./tutorial.js";

const prefix = "party:tutorial:";
export function seenGames() {
  try {
    return Array.from(
      document.querySelectorAll("article[data-game]"),
      (a) => a.dataset.game,
    ).filter((id) => localStorage.getItem(prefix + id) === "1");
  } catch {
    return [];
  }
}

export function gameLink(game) {
  return document.querySelector(
    'article[data-game="' + gameId(game) + '"] h2 a',
  );
}

export function loadSlides(game) {
  const slug = gameLink(game).pathname.split("/").pop();
  return import("../js/tutorials/" + slug + ".js");
}

let timer;
export function stopTutorial() {
  clearTimeout(timer);
}

export async function present(room, game, send, deadline) {
  stopTutorial();
  room.innerHTML = `<div id="lesson">
    <div class="lesson-name"></div>
    <div class="lesson-progress" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="lesson-scene" aria-live="polite">Get ready…</div>
    <button id="skipTutorial">Skip for everyone »</button>
  </div>`;
  const scene = room.querySelector(".lesson-scene");
  room.querySelector(".lesson-name").textContent =
    "How to play  ·  " + gameLink(game).textContent;
  room.querySelector("button").onclick = () => send({ type: "skipTutorial" });
  let slides;
  try {
    slides = (await loadSlides(game)).default;
  } catch {
    scene.textContent = "Demo unavailable. The game will start shortly.";
    return;
  }
  if (!scene.isConnected) return;
  if (!game.host) {
    try {
      localStorage.setItem(prefix + gameId(game), "1");
    } catch {}
  }
  const bars = room.querySelectorAll(".lesson-progress i");
  function show() {
    if (!scene.isConnected) return;
    const elapsed = Math.max(0, tutorialMs + Date.now() - deadline);
    const index = Math.min(2, Math.floor(elapsed / slideMs));
    const offset = Math.min(slideMs - 1, elapsed - index * slideMs);
    const slide = slides[index];
    scene.innerHTML = `<div class="lesson-frame">${slide.art}<h2></h2><p></p></div>`;
    scene.querySelector("h2").textContent = slide.title;
    scene.querySelector("p").textContent = slide.text;
    const svg = scene.querySelector("svg");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches)
      svg
        .querySelectorAll("animate,animateTransform,animateMotion,set")
        .forEach((el) => el.remove());
    else svg.setCurrentTime(offset / 1000);
    bars.forEach((bar, i) => {
      bar.className = i < index ? "done" : i === index ? "current" : "";
      bar.style.animationDelay = -offset + "ms";
    });
    if (index < 2) timer = setTimeout(show, slideMs - offset);
  }
  show();
}
