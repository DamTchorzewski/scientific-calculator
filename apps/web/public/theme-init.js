// Applies the saved theme before the first paint (an external file: the CSP allows no inline script).
// Keep the key and values in sync with src/lib/theme.ts.
(function () {
  try {
    var saved = JSON.parse(localStorage.getItem("scientific-calculator:theme") || '"system"');
    var dark =
      saved === "dark" ||
      (saved !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  } catch {
    /* storage blocked: the system theme applies once the app starts */
  }
})();
