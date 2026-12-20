/* Catálogo de cursos — SERAFIM MÍDIA V10 */
(function () {
  "use strict";

  var P = window.Platform;
  var U = P.ui;
  var h = U.h;
  var box = U.$("catalogoBox");

  if (!box) return;

  if (!P.configured()) {
    var section = U.$("catalogoSection");
    if (section) section.style.display = "none";
    return;
  }

  P.select(
    "courses",
    "select=id,slug,title,description,course_type,trainer_name,price,validity_days" +
    "&status=eq.published&order=created_at.desc&limit=60",
    function (error, rows) {
      U.clear(box);

      if (error) {
        box.appendChild(U.notice("err", error.message));
        return;
      }

      rows = rows || [];

      if (!rows.length) {
        box.appendChild(h("p", {
          "class": "muted",
          text: "Ainda não há cursos publicados. Volta em breve."
        }));
        return;
      }

      var grid = h("div", {
        "class": "row-list"
      });

      rows.forEach(function (course) {
        var agency = course.course_type === "agency";
        var price = Number(course.price || 0);

        var card = h("a", {
          "class": "row-card",
          href: "curso.html?c=" +
            encodeURIComponent(course.slug || "")
        });

        card.appendChild(h("strong", {
          text: course.title || "Curso sem título"
        }));

        card.appendChild(h("span", {
          "class": "badge " + (agency ? "b-confirmado" : ""),
          text: agency ? "Gratuito" : "Curso pago"
        }));

        card.appendChild(h("span", {
          "class": "muted",
          text: agency
            ? "SERAFIM MÍDIA"
            : (course.trainer_name || "Formador")
        }));

        if (course.description) {
          card.appendChild(h("span", {
            "class": "muted",
            text: course.description
          }));
        }

        card.appendChild(h("span", {
          text: agency
            ? "Inscreve-te gratuitamente e começa a aprender."
            : "Preço: " + U.money(price)
        }));

        if (!agency && course.validity_days) {
          card.appendChild(h("small", {
            "class": "muted",
            text: "Validade do acesso: " +
              course.validity_days + " dias"
          }));
        } else if (!agency) {
          card.appendChild(h("small", {
            "class": "muted",
            text: "Acesso sem data de expiração."
          }));
        }

        grid.appendChild(card);
      });

      box.appendChild(grid);
    }
  );
})();
