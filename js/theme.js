/* =========================================================
   SERAFIM MÍDIA | modo claro / escuro
   Corre logo no <head> para a página não "piscar".
   - Sem escolha guardada: segue o modo do telemóvel.
   - Com escolha guardada (botão do cabeçalho): usa essa.
   ========================================================= */
(function () {
  var KEY = "serafim-theme";
  var root = document.documentElement;

  function stored() {
    try {
      var v = localStorage.getItem(KEY);
      return v === "light" || v === "dark" ? v : null;
    } catch (e) { return null; }
  }

  function systemTheme() {
    try {
      return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    } catch (e) { return "dark"; }
  }

  function apply(theme) {
    root.setAttribute("data-theme", theme);

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "light" ? "#f3f9f5" : "#050807");

    var btn = document.getElementById("themeToggle");
    if (btn) btn.setAttribute("aria-label", theme === "light" ? "Mudar para modo escuro" : "Mudar para modo claro");
  }

  apply(stored() || systemTheme());

  document.addEventListener("DOMContentLoaded", function () {
    apply(root.getAttribute("data-theme") || "dark");
    var btn = document.getElementById("themeToggle");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
      apply(next);
      try { localStorage.setItem(KEY, next); } catch (e) {}
    });
  });

  // Enquanto o utilizador não escolher, acompanha o modo do sistema
  try {
    var mq = window.matchMedia("(prefers-color-scheme: light)");
    var onChange = function () { if (!stored()) apply(systemTheme()); };
    if (mq.addEventListener) mq.addEventListener("change", onChange);
    else if (mq.addListener) mq.addListener(onChange);
  } catch (e) {}
})();
