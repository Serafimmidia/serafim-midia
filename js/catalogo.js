/* Catálogo com filtros — SERAFIM MÍDIA V10 */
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

  var allCourses = [];
  var currentFilter = "todos";

  function button(label, value) {
    return h("button", {
      "class": "button " +
        (currentFilter === value ? "primary" : "ghost"),
      type: "button",
      text: label,
      on: {
        click: function () {
          currentFilter = value;
          render();
        }
      }
    });
  }

  function render() {
    U.clear(box);

    var filters = h("div", {
      "class": "catalog-filters"
    });

    filters.appendChild(button("Todos os cursos", "todos"));
    filters.appendChild(button("Gratuitos", "gratuitos"));
    filters.appendChild(button("Pagos", "pagos"));

    box.appendChild(filters);

    var filtered = allCourses.filter(function (course) {
      var free = course.course_type === "agency";

      if (currentFilter === "gratuitos") return free;
      if (currentFilter === "pagos") return !free;

      return true;
    });

    if (!filtered.length) {
      box.appendChild(h("p", {
        "class": "muted",
        text: "Não existem cursos nesta categoria neste momento."
      }));
      return;
    }

    var grid = h("div", {
      "class": "row-list"
    });

    filtered.forEach(function (course) {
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

      allCourses = rows || [];
      render();
    }
  );
})();
