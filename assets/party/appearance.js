// Set the palette before the first paint, including on direct room links.
(() => {
  const key = "party:theme";
  const root = document.documentElement;
  let theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  try {
    const saved = localStorage.getItem(key);
    if (saved === "dark" || saved === "light") theme = saved;
  } catch {
    // Storage can be disabled in embedded browsers.
  }
  root.dataset.theme = theme;

  document.addEventListener("DOMContentLoaded", () => {
    const button = document.getElementById("appearance");
    function update() {
      const dark = root.dataset.theme === "dark";
      button.setAttribute("aria-pressed", String(dark));
      button.title = dark ? "Switch to light mode" : "Switch to dark mode";
    }
    update();
    button.addEventListener("click", () => {
      root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
      update();
      try {
        localStorage.setItem(key, root.dataset.theme);
      } catch {
        // Keep the selection for this page.
      }
    });
  });
})();
