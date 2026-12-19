/* Minha conta — compatível com SERAFIM MÍDIA V10 */
(function () {
  "use strict";

  var P = window.Platform;
  var U = P.ui;
  var h = U.h;
  var $ = U.$;
  var box = $("contaBox");

  if (!box) return;
  if (!P.configured()) {
    U.unavailable(box);
    return;
  }
  if (!P.requireLogin()) return;

  function el(tag, cls, value) {
    return h(tag, {
      "class": cls || "",
      text: value == null ? "" : String(value)
    });
  }

  function fail(error) {
    U.clear(box);
    box.appendChild(U.notice(
      "err",
      error && error.message
        ? error.message
        : "Não foi possível carregar a conta."
    ));
  }

  function load() {
    console.log("CONTA JS: iniciou o carregamento");
    P.profile(function (error, profile) 
              console.log("PERFIL:", error, profile);
      if (error || !profile) {
        fail(error);
        return;
      }

      drawHeader(profile);

      /* Admin e formador não devem consultar compras
         nem progresso de todos os estudantes. */
      if (profile.role !== "aluno") {
        drawPrivilegedAccount(profile);
        return;
      }

      loadStudentData(profile);
    });
  }

  function drawHeader(profile) {
    U.clear(box);

    var head = el("div", "acc-head", "");
    head.appendChild(h("h2", {
      text: "Olá, " + (profile.nome || "bem-vindo").split(" ")[0]
    }));
    head.appendChild(el("p", "muted", P.email()));
    box.appendChild(head);
  }

  function drawPrivilegedAccount(profile) {
    if (profile.role === "admin") {
      box.appendChild(h("a", {
        "class": "button primary",
        href: "admin.html",
        text: "Painel da agência"
      }));
    }

    if (profile.role === "formador") {
      box.appendChild(h("a", {
        "class": "button primary",
        href: "painel-formador.html",
        text: "Painel do formador"
      }));
    }

    if (profile.role === "admin") {
      box.appendChild(el("p", "muted",
        "A gestão de cursos, estudantes e pagamentos é feita no painel da agência."));
    } else {
      box.appendChild(el("p", "muted",
        "A gestão dos teus cursos e o acompanhamento dos estudantes estão no painel do formador."));
    }

    drawProfileForm(profile);
    drawLogout();
  }

  function loadStudentData(profile) {
    var userId = P.userId();

    if (!userId) {
      fail({ message: "Não foi possível identificar a tua sessão." });
      return;
    }

    var userFilter = encodeURIComponent(userId);

    P.select(
      "courses",
      "select=id,title,slug,course_type,status,trainer_id" +
      "&status=eq.published&order=created_at.desc",
      function (courseError, courses) {
        if (courseError) {
          fail(courseError);
          return;
        }

        P.select(
          "purchases",
          "select=id,course_id,status,amount,payment_method," +
          "payment_ref,created_at,expires_at,courses(title,slug)" +
          "&student_id=eq." + userFilter +
          "&order=created_at.desc",
          function (purchaseError, purchases) {
            if (purchaseError) {
              fail(purchaseError);
              return;
            }

            purchases = purchases || [];
            courses = courses || [];

            drawStudentCourses(profile, courses, purchases);
          }
        );
      }
    );
  }

  function drawStudentCourses(profile, courses, purchases) {
    var now = new Date().getTime();
    var purchased = {};
    var i;

    for (i = 0; i < purchases.length; i++) {
      var p = purchases[i];

      if (
        p.status === "confirmado" &&
        (!p.expires_at ||
          new Date(p.expires_at).getTime() > now)
      ) {
        purchased[p.course_id] = true;
      }
    }

    var available = [];

    for (i = 0; i < courses.length; i++) {
      var c = courses[i];

      if (
        c.course_type === "agency" ||
        purchased[c.id]
      ) {
        available.push(c);
      }
    }

    box.appendChild(el("h3", "", "Os meus cursos"));

    if (!available.length) {
      box.appendChild(el("p", "muted",
        "Ainda não tens cursos disponíveis."));
      box.appendChild(h("a", {
        "class": "button ghost",
        href: "cursos.html",
        text: "Ver catálogo de cursos"
      }));
    }

    if (!available.length) {
      drawPurchases(purchases);
      drawProfileForm(profile);
      drawLogout();
      return;
    }

    var ids = [];

    for (i = 0; i < available.length; i++) {
      ids.push(available[i].id);
    }

    var courseFilter = "in.(" + ids.join(",") + ")";

    P.select(
      "lessons",
      "select=id,course_id,availability" +
      "&course_id=" + courseFilter +
      "&availability=eq.disponivel&limit=5000",
      function (lessonError, lessons) {
        if (lessonError) {
          fail(lessonError);
          return;
        }

        P.select(
          "progress",
          "select=course_id,lesson_id,done_at" +
          "&student_id=eq." + encodeURIComponent(P.userId()) +
          "&course_id=" + courseFilter +
          "&limit=5000",
          function (progressError, progress) {
            if (progressError) {
              fail(progressError);
              return;
            }

            drawCourseCards(
              available,
              lessons || [],
              progress || []
            );

            drawPurchases(purchases);
            drawProfileForm(profile);
            drawLogout();
          }
        );
      }
    );
  }

  function drawCourseCards(courses, lessons, progress) {
    var grid = el("div", "row-list", "");
    var i;
    var j;

    for (i = 0; i < courses.length; i++) {
      var c = courses[i];
      var total = 0;
      var done = 0;

      for (j = 0; j < lessons.length; j++) {
        if (lessons[j].course_id === c.id) {
          total++;
        }
      }

      for (j = 0; j < progress.length; j++) {
        if (
          progress[j].course_id === c.id &&
          progress[j].done_at
        ) {
          done++;
        }
      }

      var pct = total
        ? Math.min(100, Math.round(done * 100 / total))
        : 0;

      var card = el("a", "row-card", "");

      card.setAttribute(
        "href",
        "curso.html?slug=" + encodeURIComponent(c.slug || "")
      );

      card.appendChild(h("strong", {
        text: c.title || "Curso"
      }));

      card.appendChild(el(
        "span",
        "badge b-confirmado",
        c.course_type === "agency" ? "Gratuito" : "Comprado"
      ));

      card.appendChild(el(
        "span",
        "muted",
        done + " de " + total +
        " aulas concluídas · " + pct + "%"
      ));

      var bar = h("span", { "class": "progress-bar" });
      bar.appendChild(h("i", {
        style: "width:" + pct + "%"
      }));

      card.appendChild(bar);
      grid.appendChild(card);
    }

    box.appendChild(grid);
  }

  function drawPurchases(purchases) {
    box.appendChild(el("h3", "", "As minhas compras"));

    if (!purchases.length) {
      box.appendChild(el("p", "muted",
        "Ainda não tens compras."));
      return;
    }

    var list = el("div", "row-list", "");
    var i;

    for (i = 0; i < purchases.length; i++) {
      var p = purchases[i];
      var course = p.courses || {};
      var item = el("div", "row-card", "");

      item.appendChild(el(
        "strong",
        "",
        course.title || "Curso"
      ));

      item.appendChild(U.badge(p.status));

      item.appendChild(el(
        "span",
        "muted",
        U.money(p.amount) + " · " +
        (p.payment_method || "").toUpperCase()
      ));

      if (p.payment_ref) {
        item.appendChild(el(
          "small",
          "muted",
          "Referência: " + p.payment_ref
        ));
      }

      if (p.created_at) {
        item.appendChild(el(
          "small",
          "muted",
          "Data: " + U.date(p.created_at, true)
        ));
      }

      if (p.expires_at) {
        item.appendChild(el(
          "small",
          "muted",
          "Acesso até: " + U.date(p.expires_at)
        ));
      } else if (p.status === "confirmado") {
        item.appendChild(el(
          "small",
          "muted",
          "Sem data de expiração."
        ));
      }

      list.appendChild(item);
    }

    box.appendChild(list);
  }

  function drawProfileForm(profile) {
    box.appendChild(el("h3", "", "Os meus dados"));

    var nome = h("input", {
      type: "text",
      value: profile.nome || "",
      maxlength: "100",
      required: true
    });

    var telefone = h("input", {
      type: "tel",
      value: profile.telefone || "",
      maxlength: "30"
    });

    var msg = el("p", "form-error", "");
    msg.hidden = true;

    var save = h("button", {
      "class": "button primary",
      type: "submit",
      text: "Guardar dados"
    });

    var form = h("form", {
      "class": "contact-form"
    }, [
      h("label", { "class": "field" }, [
        h("span", { text: "Nome" }),
        nome
      ]),
      h("label", { "class": "field" }, [
        h("span", { text: "Telefone ou WhatsApp" }),
        telefone
      ]),
      msg,
      save
    ]);

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      save.disabled = true;
      msg.hidden = true;

      P.rpc("update_my_profile", {
        p_nome: nome.value,
        p_telefone: telefone.value
      }, function (error) {
        save.disabled = false;
        msg.hidden = false;

        if (error) {
          msg.className = "form-error";
          msg.textContent = error.message;
          return;
        }

        profile.nome = nome.value.trim();
        profile.telefone = telefone.value.trim();

        P.clearProfile();

        msg.className = "form-error ok";
        msg.textContent = "Os teus dados foram guardados.";
      });
    });

    box.appendChild(form);
  }

  function drawLogout() {
    box.appendChild(h("button", {
      "class": "button ghost",
      type: "button",
      text: "Sair da conta",
      on: {
        click: function () {
          P.signOut(function () {
            location.href = "index.html";
          });
        }
      }
    }));
  }

  load();
})();
