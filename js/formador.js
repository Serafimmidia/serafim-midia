/* Painel do formador — compatível com SERAFIM MÍDIA V10 */
(function () {
  "use strict";

  var P = window.Platform;
  var U = P.ui;
  var h = U.h;
  var $ = U.$;
  var box = $("formadorBox");

  if (!box) return;

  if (!P.configured()) {
    U.unavailable(box);
    return;
  }

  if (!P.requireLogin()) return;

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

  function courseStatus(status) {
    var labels = {
      draft: "Em preparação",
      published: "Publicado",
      archived: "Arquivado"
    };
    return labels[status] || status || "Estado não definido";
  }

  function requestStatus(status) {
    var labels = {
      pendente: "Em análise",
      aprovado: "Aprovado",
      recusado: "Não aprovado",
      em_analise: "Em análise"
    };
    return labels[status] || status || "Em análise";
  }

  function showError(target, error) {
    message(target, "Não foi possível carregar os dados. " +
      (error && error.message ? error.message : ""));
  }

  function load(profile) {
    U.clear(box);

    var header = node("div", "panel-header", "");
    header.appendChild(node("h1", "", "Painel do formador"));
    header.appendChild(node("p", "", "Acompanha os teus cursos e o número de estudantes."));
    
    var refresh = h("button", {
      type: "button",
      "class": "btn btn-secondary",
      text: "Actualizar",
      on: function () {
        load(profile);
      }
    }, []);

    header.appendChild(refresh);
    box.appendChild(header);

    if (profile.role !== "formador" && profile.role !== "admin") {
      showRequests();
      return;
    }

    showCourses(profile);
    showRequests();
  }

  function showCourses(profile) {
    var area = section("Os meus cursos");
    message(area, "A carregar cursos e estudantes...");
    box.appendChild(area);

    var query = "select=id,title,slug,status,course_type" +
      "&course_type=eq.trainer&order=created_at.desc";

    if (profile.role !== "admin") {
      query += "&trainer_id=eq." + encodeURIComponent(profile.id);
    }

    P.select("courses", query, function (courseError, courses) {
      if (courseError) {
        U.clear(area);
        area.appendChild(node("h2", "section-title", "Os meus cursos"));
        showError(area, courseError);
        return;
      }

      P.rpc("trainer_course_student_counts", {}, function (countError, counts) {
        U.clear(area);
        area.appendChild(node("h2", "section-title", "Os meus cursos"));

        if (countError) {
          showError(area, countError);
          return;
        }

        courses = Array.isArray(courses) ? courses : [];
        counts = Array.isArray(counts) ? counts : [];

        if (!courses.length) {
          message(area, "Ainda não tens cursos associados à tua conta.");
          return;
        }

        var countMap = {};
        counts.forEach(function (item) {
          countMap[item.course_id] = Number(item.student_count) || 0;
        });

        courses.forEach(function (course) {
          var card = node("article", "course-card", "");
          var title = node("h3", "", course.title || "Curso sem título");
          var status = node("p", "course-status",
            "Estado: " + courseStatus(course.status));
          var students = node("p", "course-students",
            "Estudantes com compra confirmada: " +
            (countMap[course.id] || 0));

          card.appendChild(title);
          card.appendChild(status);
          card.appendChild(students);

          if (course.slug) {
            var link = h("a", {
              href: "curso.html?slug=" + encodeURIComponent(course.slug),
              "class": "btn btn-secondary",
              text: "Ver curso"
            }, []);
            card.appendChild(link);
          }

          area.appendChild(card);
        });
      });
    });
  }

  function showRequests() {
    var area = section("As minhas candidaturas");
    message(area, "A carregar candidaturas...");
    box.appendChild(area);

    var query = "select=title,status,admin_note,created_at" +
      "&order=created_at.desc&limit=20";

    P.select("course_requests", query, function (error, requests) {
      U.clear(area);
      area.appendChild(node("h2", "section-title", "As minhas candidaturas"));

      if (error) {
        showError(area, error);
        return;
      }

      requests = Array.isArray(requests) ? requests : [];

      if (!requests.length) {
        message(area, "Ainda não existem candidaturas submetidas.");
        return;
      }

      requests.forEach(function (request) {
        var card = node("article", "request-card", "");
        card.appendChild(node("h3", "", request.title || "Candidatura"));
        card.appendChild(node("p", "request-status",
          "Estado: " + requestStatus(request.status)));

        if (request.created_at) {
          card.appendChild(node("p", "request-date",
            "Data: " + U.date(request.created_at, true)));
        }

        if (request.admin_note) {
          card.appendChild(node("p", "request-note",
            "Nota da administração: " + request.admin_note));
        }

        area.appendChild(card);
      });
    });
  }

  P.profile(function (error, profile) {
    if (error || !profile) {
      U.clear(box);
      message(box, "Não foi possível confirmar o teu perfil. Tenta iniciar sessão novamente.");
      return;
    }

    load(profile);
  });
})();
