/* Catálogo de cursos de formadores (página Cursos) */
(function () {
  "use strict";
  var P = window.Platform, U = P.ui, h = U.h, box = U.$("catalogoBox");
  if (!box || !P.configured()) { var s = U.$("catalogoSection"); if (s) { s.style.display = "none"; } return; }
  P.select("courses", "status=eq.publicado&select=slug,title,description,kind,trainer_name,price_mensal,price_anual,price_vitalicio,price_unico&order=created_at.desc&limit=60", function (er, rows) {
    U.clear(box);
    if (er) { box.appendChild(U.notice("err", er.message)); return; }
    if (!rows.length) { box.appendChild(h("p", { "class": "muted", text: "Ainda não há cursos de formadores publicados. Volta em breve." })); return; }
    var g = h("div", { "class": "row-list" });
    rows.forEach(function (c) {
      var prices = [c.price_mensal, c.price_anual, c.price_vitalicio, c.price_unico].filter(function (x) { return x; });
      var min = prices.length ? Math.min.apply(null, prices) : null;
      g.appendChild(h("a", { "class": "row-card", href: "curso.html?c=" + encodeURIComponent(c.slug) }, [
        h("strong", { text: c.title }),
        h("span", { "class": "muted", text: (c.kind === "intensivo" ? "Intensivo" : "Curso") + (c.trainer_name ? " · " + c.trainer_name : "") }),
        h("span", { text: min ? "A partir de " + U.money(min) : "Preço a definir" })
      ]));
    });
    box.appendChild(g);
  });
})();
