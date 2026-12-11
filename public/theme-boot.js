/* Runs before the page paints so a saved dark/light choice never flashes the wrong colours. */
(function () {
  try {
    var t = (JSON.parse(localStorage.getItem("nexa.v5") || "{}") || {}).theme;
    if (t === "dark" || t === "light") {
      document.documentElement.setAttribute("data-theme", t);
      var bg = t === "dark" ? "#0B1F33" : "#F2F8FD";
      var m = document.querySelectorAll('meta[name="theme-color"]'); for (var i = 0; i < m.length; i++) m[i].setAttribute("content", bg);
    }
  } catch (e) { /* storage blocked: the app falls back to the device setting */ }
})();
