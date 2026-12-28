const $ = (id) => document.getElementById(id);
const dialog = $("passDialog");
const query = new URLSearchParams(location.search);
let personal, current, retryTimer;

function networkMessage(access) {
  const at = access?.network?.retryAt;
  if (!access?.remaining || access.premium || !at || at <= Date.now())
    return "";
  const time = new Date(Math.ceil(at / 60000) * 60000).toLocaleString(
    undefined,
    {
      weekday: "short",
      hour: "numeric",
      minute: "2-digit",
    },
  );
  return (
    "This network has used its six free games. Try again " +
    time +
    " or unlock the room."
  );
}

async function request(action, body = "") {
  const url = new URL("/party/access", location.origin);
  url.searchParams.set("action", action);
  const room = new URLSearchParams(location.search).get("room");
  if (room) url.searchParams.set("room", room);
  const response = await fetch(url, { method: "POST", body });
  if (!response.ok) throw Error();
  return response.json();
}

export function showAccess(game) {
  clearTimeout(retryTimer);
  current = game;
  if (game && game.phase !== "lobby") dialog.close();
  const access = game ? game.access : personal;
  const pass = $("partyPass");
  const anchor = !game || (game.party && game.host) ? $("appearance") : $("home");
  if (pass.nextElementSibling !== anchor) anchor.before(pass);
  pass.hidden = !access || access.disabled;
  if (!access || access.disabled) return;
  const message = networkMessage(access);
  if (message) {
    retryTimer = setTimeout(
      () => showAccess(current),
      access.network.retryAt - Date.now() + 50,
    );
  }
  const n = access.remaining;
  $("playCount").textContent = access.premium
    ? game
      ? "Unlimited play for this room"
      : "Unlimited Party Games"
    : n === 0
      ? game
        ? "Free games used · Anyone can unlock the room"
        : "Free games used · Join for free or unlock hosting"
      : (game ? "Host · " : "") +
        n +
        " free " +
        (n === 1 ? "game" : "games") +
        " left across all titles";
  if (message) $("playCount").textContent = message;
  else if (!access.premium && access.network?.left && access.network.left < n)
    $("playCount").textContent +=
      " · " + access.network.left + " left on this network";
  $("openPass").hidden = access.premium && !personal?.premium;
  $("openPass").textContent = personal?.premium
    ? "My purchase"
    : "Unlock for $7.99";
  if (game && access.premium && !personal?.premium) dialog.close();
}

export function openPass(message = "") {
  $("passOffer").hidden = !!personal?.premium;
  $("passOwned").hidden = !personal?.premium;
  $("passTitle").textContent = personal?.premium
    ? "Party Games unlocked"
    : "Keep the party going";
  $("passMessage").textContent =
    message || networkMessage(current?.access ?? personal);
  if (!dialog.open) dialog.showModal();
}
$("openPass").onclick = () => openPass();
$("closePass").onclick = () => dialog.close();
$("copyPass").onclick = async () => {
  try {
    await navigator.clipboard.writeText(personal.code);
    $("passMessage").textContent = "Copied. Save it somewhere private.";
  } catch {
    $("passMessage").textContent =
      "Open Show private code to copy it manually.";
  }
};
$("privateCode").parentElement.ontoggle = (event) => {
  $("privateCode").textContent = event.target.open ? personal.code : "";
};
dialog.onclose = () => {
  $("privateCode").parentElement.open = false;
};

async function submit(action) {
  const buttons = dialog.querySelectorAll("button");
  buttons.forEach((button) => (button.disabled = true));
  try {
    const result = await request(
      action,
      action === "restore" ? $("passCode").value : "",
    );
    if (result.url) {
      sessionStorage.setItem(
        "party-return",
        location.pathname + location.search,
      );
      location.assign(result.url);
    } else if (result.premium || result.refresh) location.reload();
    else openPass(result.error || "Purchase unavailable. Please reload.");
  } catch {
    openPass("Unable to connect. Please try again.");
  } finally {
    buttons.forEach((button) => (button.disabled = false));
  }
}
$("buyPass").onclick = () => submit("buy");
$("restorePass").onsubmit = (event) => {
  event.preventDefault();
  submit("restore");
};

export const accessReady = (async () => {
  try {
    const returned = query.has("paid");
    if (query.has("checkout")) {
      const back = sessionStorage.getItem("party-return");
      sessionStorage.removeItem("party-return");
      if (back?.startsWith("/partygames")) history.replaceState(null, "", back);
    }
    personal = await request(returned ? "confirm" : "status");
    showAccess(current);
    if (returned && !personal.disabled) {
      openPass(
        personal.premium
          ? ""
          : "Waiting for payment confirmation. Reload before paying again.",
      );
      if (!personal.premium) $("buyPass").disabled = true;
    }
  } catch {
    if (query.has("paid"))
      openPass("Could not confirm payment. Reload before paying again.");
  }
})();
