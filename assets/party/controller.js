// Edge can omit the console name. Also accept a standard gamepad on first input.
const hint = document.getElementById("controllerHint");
const xbox = /\bXbox/i.test(navigator.userAgent);
if (xbox) hint.hidden = false;

function controls() {
  const scope = document.querySelector("dialog[open]") || document;
  return [
    ...scope.querySelectorAll(
      "button:enabled, a[href], input:enabled, textarea:enabled",
    ),
  ].filter(
    (el) =>
      el.getClientRects().length &&
      getComputedStyle(el).visibility === "visible",
  );
}

function focus(el) {
  el?.focus({ preventScroll: true });
  el?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function navigate(action) {
  const dialog = document.querySelector("dialog[open]");
  if (action === "back") {
    dialog?.close();
    return;
  }
  const items = controls();
  const current = document.activeElement;
  if (!items.includes(current)) {
    // Re-rendering the room replaces buttons. Require a fresh press to activate.
    focus(
      items.find((el) =>
        el.matches(
          "#party, #ways button, #browseGames, [data-pick], #start, #next, #again",
        ),
      ) ||
        items.find((el) => el.closest("#room")) ||
        items[0],
    );
    return;
  }
  if (action === "select") return current.click();
  const [dx, dy] = action;
  if (dy && current.matches("#library .controls button")) {
    const position = [...current.parentElement.children].indexOf(current) + 1;
    const column = items.filter((el) =>
      el.matches(`#library .controls button:nth-child(${position})`),
    );
    const adjacent = column[column.indexOf(current) + dy];
    if (adjacent) return focus(adjacent);
  }
  const rect = current.getBoundingClientRect();
  let best,
    score = Infinity;
  for (const item of items) {
    const box = item.getBoundingClientRect();
    const x = (box.left + box.right - rect.left - rect.right) / 2;
    const y = (box.top + box.bottom - rect.top - rect.bottom) / 2;
    const forward = dx * x + dy * y;
    const offset = Math.abs(dx * y - dy * x);
    if (
      forward > 1 &&
      forward >= offset * 0.5 &&
      forward + 2 * offset < score
    ) {
      best = item;
      score = forward + 2 * offset;
    }
  }
  if (best) focus(best);
  else if (dialog) dialog.scrollBy(0, dy * dialog.clientHeight * 0.7);
}

function input(pad) {
  const pressed = (i) => pad.buttons[i]?.pressed;
  if (pressed(0)) return "select";
  if (pressed(1)) return "back";
  if (pressed(12) || pad.axes[1] < -0.55) return [0, -1];
  if (pressed(13) || pad.axes[1] > 0.55) return [0, 1];
  if (pressed(14) || pad.axes[0] < -0.55) return [-1, 0];
  if (pressed(15) || pad.axes[0] > 0.55) return [1, 0];
}

// Lobby updates and round transitions replace the host's action buttons.
const room = document.getElementById("room");
new MutationObserver(() => {
  if (
    document.body.matches(".shared.controller") &&
    document.activeElement === document.body
  )
    focus(
      room.querySelector(
        ":is(#browseGames, [data-pick], #start, #next, #again):enabled",
      ),
    );
}).observe(room, { childList: true });

let polling = false,
  held = false;
function poll() {
  const pads = [...navigator.getGamepads()].filter(
    (pad) => pad?.mapping === "standard",
  );
  polling = pads.length > 0;
  if (!polling) {
    held = false;
    return;
  }
  requestAnimationFrame(poll);
  const action = pads.map(input).find(Boolean);
  const fresh = action && !held;
  held = !!action;
  if (!fresh || !document.hasFocus()) return;
  if (!room.hidden && !document.body.classList.contains("shared")) return;
  hint.hidden = false;
  document.body.classList.add("controller");
  navigate(action);
}

if (navigator.getGamepads) {
  window.addEventListener("gamepadconnected", () => {
    if (!polling) poll();
  });
  poll();
}
