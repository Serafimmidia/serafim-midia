
/* Painel do formador — SERAFIM MÍDIA V11 */
(function () {
  "use strict";

  var P = window.Platform;
  var U = P && P.ui;

  if (!P || !U) return;

  var h = U.h;
  var $ = U.$;
  var box = $("formadorBox");

  if (!box) return;

  if (!P.configured()) {
    U.unavailable(box);
    return;
  }

  if (!P.requireLogin()) return;

  var profile = null;
  var requests = [];
  var courses = [];

  function node(tag, cls, value) {
    return h(tag, {
      "class": cls || "",
      text: value == null ? "" : String(value)
    }, []);
  }

  function section(title) {
    var el = node("section", "panel-card", "");
    el.appendChild(node("h2", "section-title", title));
    return el;
  }

  function message(target, value) {
    target.appendChild(node("p", "notice", value));
  }

  function error(target, er) {
    message(
      target,
      "Não foi possível concluir. " +
      (er && er.message ? er.message : "")
    );
  }

  function button(text, cls, callback) {
    var b = h("button", {
      type: "button",
      "class": cls || "btn btn-secondary",
      text: text
    }, []);

    b.addEventListener("click", callback);
    return b;
  }

  function field(label, element) {
    return h("label", { "class": "field" }, [
      h("span", { text: label }),
      element
    ]);
  }

  function input(placeholder, max) {
    return h("input", {
      type: "text",
      placeholder: placeholder,
      maxlength: String(max || 200)
    }, []);
  }

  function textarea(placeholder, rows) {
    return h("textarea", {
      placeholder: placeholder,
      rows: String(rows || 4),
      maxlength: "5000"
    }, []);
  }

  function requestStatus(status) {
    var labels = {
      novo: "Nova candidatura",
      pendente: "Em análise",
      em_analise: "Em análise",
      aprovado: "Aprovado",
      recusado: "Não aprovado"
    };

    return labels[status] || status || "Em análise";
  }

  function courseStatus(status) {
    var labels = {
      draft: "Em preparação",
      published: "Publicado",
      archived: "Arquivado"
    };

    return labels[status] || status || "Estado não definido";
  }

  function load() {
    U.clear(box);

    var header = node("div", "panel-header", "");

    header.appendChild(node(
      "h1",
      "",
      "Painel do formador"
    ));

    header.appendChild(node(
      "p",
      "",
      "Acompanha os teus cursos, estudantes e propostas."
    ));

    header.appendChild(button(
      "Actualizar",
      "btn btn-secondary",
      load
    ));

    box.appendChild(header);

    if (profile.role !== "formador" &&
        profile.role !== "admin") {
      message(
        box,
        "A tua conta ainda não tem permissões de formador. Contacta a administração."
      );
      return;
    }

    showSubmitForm();
    showCourses();
    showRequests();
  }

  /* SUBMETER CURSO */

  function showSubmitForm() {
    var area = section("Submeter novo curso");

    area.appendChild(node(
      "p",
      "muted",
      "Apresenta a tua proposta. A administração irá analisar e decidir sobre a publicação."
    ));

    var title = input("Título do curso", 140);
    var trainingArea = input("Área de formação", 120);
    var description = textarea(
      "Explica o conteúdo, os objectivos e o que os estudantes vão aprender.",
      5
    );
    var sample = input("Link de um trabalho ou vídeo de exemplo (opcional)", 500);
    var contact = input("Contacto para comunicação (opcional)", 120);

    var msg = node("p", "form-error", "");
    msg.hidden = true;

    var save = h("button", {
      type: "submit",
      "class": "button primary",
      text: "Enviar proposta"
    }, []);

    var form = h("form", {
      "class": "contact-form"
    }, [
      field("Título do curso", title),
      field("Área de formação", trainingArea),
      field("Descrição da proposta", description),
      field("Trabalho de exemplo", sample),
      field("Contacto", contact),
      msg,
      save
    ]);

    form.addEventListener("submit", function (e) {
      e.preventDefault();

      msg.hidden = true;

      if (title.value.trim().length < 3) {
        msg.textContent = "O título deve ter pelo menos 3 caracteres.";
        msg.hidden = false;
        return;
      }

      if (trainingArea.value.trim().length < 2) {
        msg.textContent = "Indica a área de formação.";
        msg.hidden = false;
        return;
      }

      if (description.value.trim().length < 10) {
        msg.textContent = "Escreve uma descrição mais completa.";
        msg.hidden = false;
        return;
      }

      var sampleUrl = sample.value.trim();

      if (sampleUrl && !U.safeUrl(sampleUrl)) {
        msg.textContent = "O link de exemplo não é válido.";
        msg.hidden = false;
        return;
      }

      save.disabled = true;
      save.textContent = "A enviar...";

      P.rpc("submit_course_request", {
        p_area: trainingArea.value.trim(),
        p_title: title.value.trim(),
        p_description: description.value.trim(),
        p_sample_url: sampleUrl || null,
        p_contact: contact.value.trim() || null
      }, function (er) {
        save.disabled = false;
        save.textContent = "Enviar proposta";

        if (er) {
          msg.textContent = er.message;
          msg.hidden = false;
          return;
        }

        alert("Proposta enviada com sucesso!");

        title.value = "";
        trainingArea.value = "";
        description.value = "";
        sample.value = "";
        contact.value = "";

        showRequests();
      });
    });

    area.appendChild(form);
    box.appendChild(area);
  }

  /* CURSOS DO FORMADOR */

  function showCourses() {
    var area = section("Os meus cursos");

    message(area, "A carregar cursos...");

    box.appendChild(area);

    var query =
      "select=id,title,slug,status,course_type,price,validity_days" +
      "&course_type=eq.trainer" +
      "&trainer_id=eq." + encodeURIComponent(profile.id) +
      "&order=created_at.desc&limit=500";

    P.select("courses", query, function (er, rows) {
      U.clear(area);
      area.appendChild(node("h2", "section-title", "Os meus cursos"));

      if (er) {
        error(area, er);
        return;
      }

      courses = Array.isArray(rows) ? rows : [];

      if (!courses.length) {
        message(
          area,
          "Ainda não tens cursos associados à tua conta."
        );
        return;
      }

      P.rpc(
        "trainer_course_student_counts",
        {},
        function (countError, counts) {
          if (countError) {
            error(area, countError);
            return;
          }

          counts = Array.isArray(counts) ? counts : [];

          var countMap = {};

          counts.forEach(function (item) {
            countMap[item.course_id] =
              Number(item.student_count) || 0;
          });

          courses.forEach(function (course) {
            var card = node("article", "course-card", "");

            card.appendChild(node(
              "h3",
              "",
              course.title || "Curso sem título"
            ));

            card.appendChild(node(
              "p",
              "course-status",
              "Estado: " + courseStatus(course.status)
            ));

            card.appendChild(node(
              "p",
              "course-students",
              "Estudantes com compra confirmada: " +
              (countMap[course.id] || 0)
            ));

            if (course.status === "published") {
              card.appendChild(node(
                "p",
                "muted",
                "Preço: " + U.money(course.price) +
                (course.validity_days
                  ? " · Validade: " + course.validity_days + " dias"
                  : " · Sem expiração")
              ));
            }

            if (course.slug) {
              card.appendChild(h("a", {
                href: "curso.html?slug=" +
                  encodeURIComponent(course.slug),
                "class": "btn btn-secondary",
                text: "Ver curso"
              }, []));
            }

            area.appendChild(card);
          });
        }
      );
    });
  }

 
  /* CANDIDATURAS */
  function showRequests() {
    var area = section("As minhas propostas");

    message(area, "A carregar propostas...");
    box.appendChild(area);

    if (!profile || !profile.id) {
      U.clear(area);
      message(area, "Não foi possível identificar a tua conta.");
      return;
    }

    var query =
      "select=id,area,title,description,sample_url,contact," +
      "status,admin_note,created_at" +
      "&user_id=eq." + encodeURIComponent(profile.id) +
      "&order=created_at.desc&limit=100";

    P.select("course_requests", query, function (er, rows) {
      U.clear(area);

      area.appendChild(node(
        "h2",
        "section-title",
        "As minhas propostas"
      ));

      if (er) {
        error(area, er);
        return;
      }

      requests = Array.isArray(rows) ? rows : [];

      if (!requests.length) {
        message(
          area,
          "Ainda não submeteste nenhuma proposta de curso."
        );
        return;
      }

      requests.forEach(function (request) {
        var card = node("article", "request-card", "");

        card.appendChild(node(
          "h3",
          "",
          request.title || "Proposta sem título"
        ));

        card.appendChild(node(
          "p",
          "request-status",
          "Estado: " + requestStatus(request.status)
        ));

        card.appendChild(node(
          "p",
          "muted",
          "Área: " + (request.area || "")
        ));

        card.appendChild(node(
          "p",
          "",
          request.description || ""
        ));

        if (request.created_at) {
          card.appendChild(node(
            "p",
            "request-date",
            "Data: " + U.date(request.created_at, true)
          ));
        }

        if (request.admin_note) {
          card.appendChild(node(
            "p",
            "request-note",
            "Nota da administração: " + request.admin_note
          ));
        }

        if (request.sample_url &&
            U.safeUrl(request.sample_url)) {
          card.appendChild(h("a", {
            href: request.sample_url,
            target: "_blank",
            rel: "noopener",
            text: "Ver trabalho de exemplo"
          }, []));
        }

        area.appendChild(card);
      });
    });
  }


  /* CONFIRMAR PERFIL */

  P.profile(function (er, result) {
    if (er || !result) {
      U.clear(box);

      message(
        box,
        "Não foi possível confirmar o teu perfil. Inicia sessão novamente."
      );

      return;
    }

    profile = result;

    load();
  });

})();
