
/* Conta do estudante — SERAFIM MÍDIA V11 */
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

  function message(type, text) {
    box.appendChild(U.notice(type, text));
  }

  function section(title) {
    box.appendChild(h("h3", { text: title }));
  }

  function card(title, description, link) {
    var c = h("div", { "class": "row-card" });

    c.appendChild(h("strong", { text: title }));

    if (description) {
      c.appendChild(h("span", {
        "class": "muted",
        text: description
      }));
    }

    if (link) {
      c.appendChild(h("a", {
        "class": "button small",
        href: link,
        text: "Abrir curso"
      }));
    }

    return c;
  }

  function fail(er) {
    U.clear(box);
    message("err", er && er.message
      ? er.message
      : "Não foi possível carregar a tua conta.");
  }

  P.profile(function (er, profile) {
    if (er) {
      fail(er);
      return;
    }

    if (!profile) {
      fail({ message: "Não foi possível encontrar o teu perfil." });
      return;
    }

    loadAccount(profile);
  });

  function loadAccount(profile) {
    U.clear(box);

    box.appendChild(h("h2", {
      text: "A minha conta"
    }));

    box.appendChild(h("p", {
      "class": "muted",
      text: "Os teus dados, cursos, compras e progresso."
    }));

    /* Terminar sessão */
    var logoutBtn = h("button", {
      "class": "button ghost small",
      type: "button",
      text: "Terminar sessão"
    });

    logoutBtn.addEventListener("click", function () {
      if (!confirm("Queres realmente terminar a sessão?")) return;

      logoutBtn.disabled = true;
      logoutBtn.textContent = "A terminar sessão...";

      P.signOut(function () {
        location.href = "entrar.html";
      });
    });

    box.appendChild(logoutBtn);

    /* Acesso exclusivo ao painel do formador */
if (
  String(profile.role || "").trim().toLowerCase() === "formador"
) {
  var trainerBox = h("div", {
    "class": "row-card"
  });

  trainerBox.appendChild(h("strong", {
    text: "Painel do Formador"
  }));

  trainerBox.appendChild(h("p", {
    "class": "muted",
    text: "Gere as tuas propostas, acompanha os teus cursos e consulta o número de estudantes."
  }));

  trainerBox.appendChild(h("a", {
    "class": "button primary",
    href: "painel-formador.html",
    text: "Abrir painel do formador"
  }));

  box.appendChild(trainerBox);
}

    /* Acesso exclusivo à administração */
    if (String(profile.role || "").trim().toLowerCase() === "admin") {
      var adminBox = h("div", {
        "class": "row-card"
      });

      adminBox.appendChild(h("strong", {
        text: "Painel de Administração"
      }));

      adminBox.appendChild(h("p", {
        "class": "muted",
        text: "Gerir cursos, aulas, formadores e pagamentos."
      }));

      adminBox.appendChild(h("a", {
        "class": "button primary",
        href: "admin.html",
        text: "Abrir painel administrativo"
      }));

      box.appendChild(adminBox);
    }

    /* Dados pessoais */
    section("Os meus dados");

    var nome = h("input", {
      value: profile.nome || "",
      maxlength: "100",
      placeholder: "O teu nome"
    });

    var telefone = h("input", {
      value: profile.telefone || "",
      maxlength: "30",
      placeholder: "Número de telefone"
    });

    var profileMsg = h("p", {
      "class": "form-error",
      hidden: true
    });

    var save = h("button", {
      "class": "button primary",
      type: "button",
      text: "Guardar dados"
    });

    save.addEventListener("click", function () {
      profileMsg.hidden = true;

      if (nome.value.trim().length < 2) {
        profileMsg.textContent = "Indica o teu nome.";
        profileMsg.hidden = false;
        return;
      }

      save.disabled = true;

      P.rpc("update_my_profile", {
        p_nome: nome.value,
        p_telefone: telefone.value
      }, function (e) {
        save.disabled = false;
        profileMsg.hidden = false;

        if (e) {
          profileMsg.className = "form-error";
          profileMsg.textContent = e.message;
          return;
        }

        profileMsg.className = "form-error ok";
        profileMsg.textContent = "Dados actualizados com sucesso.";

        profile.nome = nome.value.trim();
        profile.telefone = telefone.value.trim();
      });
    });

    box.appendChild(h("div", {
      "class": "contact-form"
    }, [
      field("Nome", nome),
      field("Telefone", telefone),
      profileMsg,
      save
    ]));

    /* Os meus cursos */
    section("Os meus cursos");

    var coursesBox = h("div", {
      "class": "row-list"
    });

    box.appendChild(coursesBox);

    /* As minhas compras */
    section("As minhas compras");

    var purchasesBox = h("div", {
      "class": "row-list"
    });

    box.appendChild(purchasesBox);

    var userId = P.userId();

    if (!userId) {
      fail({ message: "A sessão expirou. Entra novamente." });
      return;
    }

    var enrollments = null;
    var purchases = null;
    var progress = null;
    var errors = [];

    function finish() {
      if (enrollments === null ||
          purchases === null ||
          progress === null) return;

      if (errors.length) {
        U.clear(coursesBox);
        U.clear(purchasesBox);

        errors.forEach(function (e) {
          message("err", e);
        });

        return;
      }

      renderCourses();
      renderPurchases();
    }

    function field(label, input) {
      return h("label", {
        "class": "field"
      }, [
        h("span", { text: label }),
        input
      ]);
    }

    /* Apenas inscrições gratuitas activas */
    P.select(
      "course_enrollments",
      "select=course_id,status,courses(id,slug,title,description,course_type,trainer_name)" +
      "&student_id=eq." + encodeURIComponent(userId) +
      "&status=eq.active&order=enrolled_at.desc&limit=200",
      function (e, rows) {
        if (e) errors.push(e.message);
        enrollments = rows || [];
        finish();
      }
    );

    /* Compras individuais de cursos externos */
    P.select(
      "purchases",
      "select=id,course_id,amount,status,payment_method," +
      "payment_ref,created_at,expires_at," +
      "courses(title,slug,course_type)" +
      "&student_id=eq." + encodeURIComponent(userId) +
      "&order=created_at.desc&limit=200",
      function (e, rows) {
        if (e) errors.push(e.message);
        purchases = rows || [];
        finish();
      }
    );

    /* Progresso individual do estudante */
    P.select(
      "progress",
      "select=course_id,lesson_id,done_at" +
      "&student_id=eq." + encodeURIComponent(userId) +
      "&limit=2000",
      function (e, rows) {
        if (e) errors.push(e.message);
        progress = rows || [];
        finish();
      }
    );

    function renderCourses() {
      U.clear(coursesBox);

      var accessible = [];
      var seen = {};

      /* Cursos gratuitos: só com inscrição activa */
      enrollments.forEach(function (enrollment) {
        var c = enrollment.courses;

        if (!c || !c.id || seen[c.id]) return;

        accessible.push({
          course: c,
          status: "Inscrição gratuita",
          free: true
        });

        seen[c.id] = true;
      });

      /* Cursos externos: só com compra confirmada e válida */
      purchases.forEach(function (p) {
        if (p.status !== "confirmado" || !p.courses) return;

        if (p.expires_at &&
            new Date(p.expires_at).getTime() <= Date.now()) return;

        if (!seen[p.course_id]) {
          accessible.push({
            course: {
              id: p.course_id,
              title: p.courses.title,
              slug: p.courses.slug
            },
            status: "Compra confirmada",
            free: false
          });

          seen[p.course_id] = true;
        }
      });

      if (!accessible.length) {
        coursesBox.appendChild(h("p", {
          "class": "muted",
          text: "Ainda não tens cursos disponíveis na tua conta. Visita o catálogo para te inscreveres gratuitamente ou comprares um curso."
        }));
      }

      accessible.forEach(function (item) {
        var c = item.course;

        var count = progress.filter(function (p) {
          return p.course_id === c.id;
        }).length;

        var description = item.status +
          " · Aulas concluídas: " + count;

        var courseCard = card(
          c.title || "Curso",
          description,
          "curso.html?c=" + encodeURIComponent(c.slug || "")
        );

        /* Cancelar inscrição gratuita */
        if (item.free) {
          var cancelBtn = h("button", {
            "class": "button ghost small",
            type: "button",
            text: "Cancelar inscrição"
          });

          cancelBtn.addEventListener("click", function () {
            if (!confirm(
              "Queres cancelar a inscrição neste curso? Perderás o acesso às aulas, mas o teu progresso ficará guardado."
            )) return;

            cancelBtn.disabled = true;
            cancelBtn.textContent = "A cancelar...";

            P.rpc("cancel_free_enrollment", {
              p_course: c.id
            }, function (e) {
              if (e) {
                cancelBtn.disabled = false;
                cancelBtn.textContent = "Cancelar inscrição";
                coursesBox.appendChild(U.notice("err", e.message));
                return;
              }

              location.reload();
            });
          });

          courseCard.appendChild(cancelBtn);
        }

        coursesBox.appendChild(courseCard);
      });
    }

    function renderPurchases() {
      U.clear(purchasesBox);

      if (!purchases.length) {
        purchasesBox.appendChild(h("p", {
          "class": "muted",
          text: "Ainda não efectuaste compras."
        }));

        return;
      }

      purchases.forEach(function (p) {
        var title = p.courses && p.courses.title
          ? p.courses.title
          : "Curso";

        var status = {
          pendente: "A aguardar confirmação",
          confirmado: "Pagamento confirmado",
          recusado: "Pagamento recusado",
          reembolsado: "Compra anulada"
        }[p.status] || p.status;

        var details = status +
          " · " + U.money(p.amount) +
          " · " + (p.payment_method || "") +
          " · Referência: " + (p.payment_ref || "");

        if (p.expires_at) {
          details += " · Expira: " + U.date(p.expires_at);
        } else if (p.status === "confirmado") {
          details += " · Sem data de expiração";
        }

        purchasesBox.appendChild(card(
          title,
          details,
          p.courses && p.courses.slug
            ? "curso.html?c=" + encodeURIComponent(p.courses.slug)
            : null
        ));
      });
    }
  }

})();
