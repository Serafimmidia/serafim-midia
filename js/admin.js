/* Painel administrativo — SERAFIM MÍDIA V10 */
(function () {
  "use strict";

  var P = window.Platform;
  var U = P && P.ui;

  if (!P || !U) return;

  var h = U.h;
  var $ = U.$;
  var box = $("adminBox");

  if (!box) return;

  if (!P.configured()) {
    U.unavailable(box);
    return;
  }

  if (!P.requireLogin()) return;

  function notice(parent, type, text) {
    parent.appendChild(U.notice(type, text));
  }

  function field(label, input) {
    return h("label", { "class": "field" }, [
      h("span", { text: label }),
      input
    ]);
  }

  function input(placeholder, value, max) {
    return h("input", {
      placeholder: placeholder,
      value: value || "",
      maxlength: String(max || 200)
    });
  }

  function button(text, cls, callback) {
    var b = h("button", {
      "class": cls || "button small",
      type: "button",
      text: text
    });
    b.addEventListener("click", callback);
    return b;
  }

  function card(title, description, actions) {
    return h("div", { "class": "row-card" }, [
      h("strong", { text: title }),
      h("span", {
        "class": "muted",
        text: description || ""
      }),
      h("div", { "class": "btn-row" }, actions || [])
    ]);
  }

  function error(parent, er) {
    notice(parent, "err",
      er && er.message ? er.message : "Não foi possível concluir.");
  }

  function query(table, params, callback) {
    P.select(table, params, callback);
  }

  function rpc(name, args, callback) {
    P.rpc(name, args, callback);
  }

  var currentView = "resumo";
var courses = [];
var profiles = [];
var purchases = [];
var requests = [];
var payouts = [];
var panel = null;


P.profile(function (er, profile) {
  if (er) {
    U.clear(box);
    error(box, er);
    return;
  }

  if (!profile || profile.role !== "admin") {
    U.clear(box);
    notice(box, "err", "Acesso reservado à administração.");
    return;
  }

  U.clear(box);
  notice(box, "info", "A carregar formadores...");

  query(
    "profiles",
    "select=id,role,nome,telefone,created_at" +
    "&role=eq.formador&order=nome.asc&limit=1000",
    function (profileError, rows) {
      if (profileError) {
        U.clear(box);
        error(box, profileError);
        return;
      }

      profiles = Array.isArray(rows) ? rows : [];
      start();
    }
  );
});


  function start() {
    U.clear(box);

    var heading = h("div", { "class": "section-head" }, [
      h("h2", { text: "Painel de Administração" }),
      h("p", {
        "class": "muted",
        text: "Gestão da plataforma SERAFIM MÍDIA."
      })
    ]);

    box.appendChild(heading);

    var tabs = h("div", { "class": "tabs" });
    panel = h("div", { "class": "tab-panel" });

    box.appendChild(tabs);
    box.appendChild(panel);

    var pages = [
      ["resumo", "Resumo"],
      ["cursos", "Cursos e aulas"],
      ["pagamentos", "Compras"],
      ["candidaturas", "Candidaturas"],
      ["pessoas", "Utilizadores"],
      ["formadores", "Formadores e pagamentos"]
    ];

    pages.forEach(function (item) {
    var b = button(item[1], "button ghost small", function () {
  alert("Clicaste em: " + item[1]);
  openView(item[0]);
});
      tabs.appendChild(b);
    });

    function openView(name) {
      currentView = name;
      U.clear(panel);

      if (name === "resumo") summaryView();
      if (name === "cursos") coursesView();
      if (name === "pagamentos") purchasesView();
      if (name === "candidaturas") requestsView();
      if (name === "pessoas") peopleView();
      if (name === "formadores") trainersView();
    }

    openView("resumo");
  }

  /* RESUMO */

  function summaryView() {
    U.clear(panel);

    panel.appendChild(h("h3", { text: "Resumo da plataforma" }));
    panel.appendChild(h("p", {
      "class": "muted",
      text: "Indicadores gerais da plataforma."
    }));

    var result = h("div", { "class": "row-list" });
    panel.appendChild(result);

    result.appendChild(h("p", {
      "class": "muted",
      text: "A carregar dados..."
    }));

    var done = 0;
    var data = {};

    function received(name, er, rows) {
      data[name] = rows || [];
      if (er) data[name + "_error"] = er.message;
      done++;

      if (done !== 4) return;

      U.clear(result);

      var items = [
        ["Cursos publicados", (data.courses || []).filter(function (x) {
          return x.status === "published";
        }).length],
        ["Utilizadores", (data.profiles || []).length],
        ["Compras pendentes", (data.purchases || []).filter(function (x) {
          return x.status === "pendente";
        }).length],
        ["Candidaturas", (data.requests || []).filter(function (x) {
          return x.status === "novo" || x.status === "em_analise";
        }).length]
      ];

      items.forEach(function (item) {
        result.appendChild(card(item[1], item[0]));
      });

      ["courses", "profiles", "purchases", "requests"].forEach(function (key) {
        if (data[key + "_error"]) {
          notice(result, "err", key + ": " + data[key + "_error"]);
        }
      });
    }

    query("courses", "select=id,status&limit=1000",
      function (e, r) { received("courses", e, r); });

    query("profiles", "select=id,role&limit=1000",
      function (e, r) { received("profiles", e, r); });

    query("purchases", "select=id,status&limit=1000",
      function (e, r) { received("purchases", e, r); });

    query("course_requests", "select=id,status&limit=1000",
      function (e, r) { received("requests", e, r); });
  }

  /* CURSOS */

  function coursesView() {
    U.clear(panel);

    panel.appendChild(h("h3", { text: "Cursos" }));

    panel.appendChild(button(
      "Criar novo curso",
      "button primary",
      function () {
        courseForm(null);
      }
    ));

    var list = h("div", { "class": "row-list" });
    panel.appendChild(list);

    list.appendChild(h("p", {
      "class": "muted",
      text: "A carregar cursos..."
    }));

    query(
      "courses",
      "select=id,trainer_id,trainer_name,slug,title,description," +
      "course_type,status,price,validity_days,created_at" +
      "&order=created_at.desc&limit=500",
      function (er, rows) {
        U.clear(list);

        if (er) {
          error(list, er);
          return;
        }

        courses = rows || [];

        if (!courses.length) {
          list.appendChild(h("p", {
            "class": "muted",
            text: "Ainda não existem cursos."
          }));
          return;
        }

        courses.forEach(function (c) {
          var type = c.course_type === "agency"
            ? "Curso gratuito da agência"
            : "Curso de formador";

          var status = {
            published: "Publicado",
            draft: "Rascunho",
            archived: "Arquivado"
          }[c.status] || c.status;

          var description = type + " · " + status;

          if (c.course_type === "trainer") {
            description += " · " + U.money(c.price);
            description += c.validity_days
              ? " · " + c.validity_days + " dias"
              : " · Sem expiração";
          }

          list.appendChild(card(
            c.title,
            description,
            [
              button("Editar", "button small", function () {
                courseForm(c);
              }),
              button("Gerir aulas", "button primary small", function () {
                lessonsView(c);
              })
            ]
          ));
        });
      }
    );
  }

  function courseForm(c) {
    U.clear(panel);

    panel.appendChild(h("h3", {
      text: c ? "Editar curso" : "Novo curso"
    }));

    var trainer = h("select", {}, [
      h("option", { value: "", text: "Seleccionar formador" })
    ]);

    profiles.forEach(function (p) {
      if (p.role === "formador") {
        trainer.appendChild(h("option", {
          value: p.id,
          text: p.nome || p.id
        }));
      }
    });

    var type = h("select", {}, [
      h("option", { value: "agency", text: "Curso da agência — gratuito" }),
      h("option", { value: "trainer", text: "Curso de formador — pago" })
    ]);

    var title = input("Título do curso", c && c.title, 140);
    var slug = input("endereco-do-curso", c && c.slug, 60);
    var description = h("textarea", {
      placeholder: "Descrição do curso"
    });
    description.value = c ? c.description || "" : "";

    var price = input("Preço em MT", c && c.price, 20);
    var validity = input("Validade em dias (vazio = sem expiração)",
      c && c.validity_days, 10);

    var status = h("select", {}, [
      h("option", { value: "draft", text: "Rascunho" }),
      h("option", { value: "published", text: "Publicado" }),
      h("option", { value: "archived", text: "Arquivado" })
    ]);

    type.value = c ? c.course_type : "agency";
    trainer.value = c && c.trainer_id || "";
    status.value = c ? c.status : "draft";

    var msg = h("p", {
      "class": "form-error",
      hidden: true
    });

    var form = h("form", { "class": "contact-form" }, [
      field("Tipo de curso", type),
      field("Formador", trainer),
      field("Título", title),
      field("Endereço (slug)", slug),
      field("Descrição", description),
      field("Preço (MT)", price),
      field("Validade em dias", validity),
      field("Estado", status),
      msg,
      h("button", {
        "class": "button primary",
        type: "submit",
        text: "Guardar curso"
      })
    ]);

    panel.appendChild(form);
    panel.appendChild(button("Voltar aos cursos", "button ghost small",
      coursesView));

    type.addEventListener("change", function () {
      var agency = type.value === "agency";
      trainer.disabled = agency;
      price.disabled = agency;
      validity.disabled = agency;
    });

    type.dispatchEvent(new Event("change"));

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      msg.hidden = true;

      var agency = type.value === "agency";
      var trainerId = agency ? null : trainer.value || null;
      var trainerName = "SERAFIM MÍDIA";

      if (!agency) {
        var selected = profiles.filter(function (p) {
          return p.id === trainerId;
        })[0];

        trainerName = selected ? selected.nome : "";
      }

      var p = {
        p_course: c ? c.id : null,
        p_trainer: trainerId,
        p_trainer_name: trainerName,
        p_slug: slug.value.trim().toLowerCase(),
        p_title: title.value.trim(),
        p_description: description.value.trim(),
        p_course_type: type.value,
        p_price: agency ? null : Number(price.value),
        p_validity_days: agency || !validity.value.trim()
          ? null : parseInt(validity.value, 10),
        p_status: status.value
      };

      var save = form.querySelector("button[type=submit]");
      save.disabled = true;

      rpc("admin_save_course", p, function (er) {
        save.disabled = false;

        if (er) {
          msg.textContent = er.message;
          msg.hidden = false;
          return;
        }

        alert("Curso guardado com sucesso.");
        coursesView();
      });
    });
  }

  /* AULAS */

  function lessonsView(c) {
    U.clear(panel);

    panel.appendChild(h("h3", { text: "Aulas: " + c.title }));

    panel.appendChild(button("Voltar aos cursos",
      "button ghost small", coursesView));

    var list = h("div", { "class": "row-list" });
    panel.appendChild(list);

    var editingId = null;

    var pos = input("Número da aula", "", 10);
    var mod = input("Módulo (ex.: Módulo 1)", "", 120);
    var title = input("Título da aula", "", 160);
    var url = input("Link do vídeo do YouTube", "", 500);

    var availability = h("select", {}, [
      h("option", { value: "em_breve", text: "Em breve" }),
      h("option", { value: "disponivel", text: "Disponível" })
    ]);

    var msg = h("p", {
      "class": "form-error",
      hidden: true
    });

    var save = h("button", {
      "class": "button primary",
      type: "submit",
      text: "Guardar aula"
    });

    var cancel = button("Cancelar edição", "button ghost small",
      resetForm);

    var form = h("form", { "class": "contact-form" }, [
      h("h4", { text: "Adicionar ou editar aula" }),
      field("Número", pos),
      field("Módulo", mod),
      field("Título", title),
      field("Link do vídeo", url),
      field("Estado", availability),
      msg,
      save,
      cancel
    ]);

    panel.appendChild(form);

    function resetForm() {
      editingId = null;
      pos.value = "";
      mod.value = "";
      title.value = "";
      url.value = "";
      availability.value = "em_breve";
      save.textContent = "Guardar aula";
      msg.hidden = true;
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      msg.hidden = true;

      var n = parseInt(pos.value, 10);
      var video = url.value.trim();

      if (!n || n < 1 || title.value.trim().length < 2) {
        msg.textContent = "Indica o número e o título da aula.";
        msg.hidden = false;
        return;
      }

      if (availability.value === "disponivel" && !video) {
        msg.textContent = "Adiciona o vídeo antes de disponibilizar.";
        msg.hidden = false;
        return;
      }

      if (video && !U.safeUrl(video)) {
        msg.textContent = "O link do vídeo não é válido.";
        msg.hidden = false;
        return;
      }

      save.disabled = true;

      rpc("admin_save_lesson", {
        p_course: c.id,
        p_lesson: editingId,
        p_position: n,
        p_module: mod.value.trim(),
        p_title: title.value.trim(),
        p_availability: availability.value,
        p_video_url: video
      }, function (er) {
        save.disabled = false;

        if (er) {
          msg.textContent = er.message;
          msg.hidden = false;
          return;
        }

        resetForm();
        loadLessons();
        alert("Aula guardada com sucesso.");
      });
    });

    function loadLessons() {
      U.clear(list);
      list.appendChild(h("p", {
        "class": "muted",
        text: "A carregar aulas..."
      }));

      query("lessons",
        "select=id,position,module,title,availability" +
        "&course_id=eq." + encodeURIComponent(c.id) +
        "&order=position.asc&limit=1000",
        function (er, rows) {
          if (er) {
            U.clear(list);
            error(list, er);
            return;
          }

          var lessons = rows || [];

          query("lesson_videos", "select=lesson_id,url&limit=1000",
            function (er2, videos) {
              U.clear(list);

              if (er2) {
                error(list, er2);
                return;
              }

              var map = {};
              (videos || []).forEach(function (v) {
                map[v.lesson_id] = v.url;
              });

              if (!lessons.length) {
                list.appendChild(h("p", {
                  "class": "muted",
                  text: "Ainda não existem aulas neste curso."
                }));
                return;
              }

              lessons.forEach(function (x) {
                var edit = button("Editar", "button small", function () {
                  editingId = x.id;
                  pos.value = String(x.position);
                  mod.value = x.module || "";
                  title.value = x.title || "";
                  url.value = map[x.id] || "";
                  availability.value = x.availability || "em_breve";
                  save.textContent = "Actualizar aula";
                  form.scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                  });
                });

                var remove = button("Eliminar", "button ghost small",
                  function () {
                    if (!confirm("Queres eliminar esta aula?")) return;

                    rpc("admin_delete_lesson", {
                      p_lesson: x.id
                    }, function (e) {
                      if (e) {
                        alert(e.message);
                        return;
                      }
                      loadLessons();
                    });
                  });

                list.appendChild(card(
                  x.position + ". " + x.title,
                  (x.module ? x.module + " · " : "") +
                  (x.availability === "disponivel"
                    ? "Disponível" : "Em breve") +
                  (map[x.id] ? " · Vídeo definido" : " · Sem vídeo"),
                  [edit, remove]
                ));
              });
            }
          );
        }
      );
    }

    loadLessons();
  }

  /* COMPRAS E PAGAMENTOS */

  function purchasesView() {
    U.clear(panel);

    panel.appendChild(h("h3", { text: "Compras e pagamentos" }));

    var list = h("div", { "class": "row-list" });
    panel.appendChild(list);

    list.appendChild(h("p", {
      "class": "muted",
      text: "A carregar compras..."
    }));

    query("purchases",
      "select=id,course_id,student_id,trainer_id,amount,agency_share," +
      "trainer_share,payment_method,payment_ref,status,created_at," +
      "expires_at,courses(title,slug,trainer_name)" +
      "&order=created_at.desc&limit=500",
      function (er, rows) {
        U.clear(list);

        if (er) {
          error(list, er);
          return;
        }

        purchases = rows || [];

        if (!purchases.length) {
          list.appendChild(h("p", {
            "class": "muted",
            text: "Ainda não existem compras."
          }));
          return;
        }

        purchases.forEach(function (p) {
          var course = p.courses || {};
          var description =
            "Estado: " + p.status +
            " · Valor: " + U.money(p.amount) +
            " · Método: " + (p.payment_method || "") +
            " · Referência: " + (p.payment_ref || "") +
            " · Estudante: " + p.student_id;

          var actions = [];

          if (p.status === "pendente") {
            actions.push(button("Confirmar", "button primary small",
              function () {
                if (!confirm("Confirmar este pagamento?")) return;

                rpc("admin_confirm_purchase", { p_id: p.id },
                  function (e) {
                    if (e) {
                      alert(e.message);
                      return;
                    }
                    purchasesView();
                  });
              }));

            actions.push(button("Recusar", "button ghost small",
              function () {
                var note = prompt("Motivo da recusa:", "");
                if (note === null) return;

                rpc("admin_reject_purchase", {
                  p_id: p.id,
                  p_note: note
                }, function (e) {
                  if (e) {
                    alert(e.message);
                    return;
                  }
                  purchasesView();
                });
              }));
          }

          if (p.status === "confirmado") {
            actions.push(button("Anular compra", "button ghost small",
              function () {
                var note = prompt("Motivo da anulação:", "");
                if (note === null) return;

                if (!confirm("Confirmas a anulação desta compra?")) return;

                rpc("admin_revoke_purchase", {
                  p_id: p.id,
                  p_note: note
                }, function (e) {
                  if (e) {
                    alert(e.message);
                    return;
                  }
                  purchasesView();
                });
              }));
          }

          list.appendChild(card(
            course.title || "Curso",
            description,
            actions
          ));
        });
      }
    );
  }

  /* CANDIDATURAS */

  function requestsView() {
    U.clear(panel);

    panel.appendChild(h("h3", { text: "Candidaturas de formadores" }));

    var list = h("div", { "class": "row-list" });
    panel.appendChild(list);

    list.appendChild(h("p", {
      "class": "muted",
      text: "A carregar candidaturas..."
    }));

    query("course_requests",
      "select=id,user_id,area,title,description,sample_url,contact," +
      "status,admin_note,created_at&order=created_at.desc&limit=500",
      function (er, rows) {
        U.clear(list);

        if (er) {
          error(list, er);
          return;
        }

        requests = rows || [];

        if (!requests.length) {
          list.appendChild(h("p", {
            "class": "muted",
            text: "Não existem candidaturas."
          }));
          return;
        }

        requests.forEach(function (r) {
          var note = input("Nota da administração", r.admin_note, 1000);

          var status = h("select", {}, [
            h("option", { value: "novo", text: "Novo" }),
            h("option", { value: "em_analise", text: "Em análise" }),
            h("option", { value: "aprovado", text: "Aprovado" }),
            h("option", { value: "recusado", text: "Recusado" })
          ]);
          status.value = r.status || "novo";

          var details = h("div", { "class": "row-card" }, [
            h("strong", { text: r.title }),
            h("span", {
              "class": "muted",
              text: "Área: " + r.area + " · Estado: " + r.status
            }),
            h("p", { text: r.description || "" }),
            h("p", {
              "class": "muted",
              text: "Contacto: " + (r.contact || "") +
                " · Utilizador: " + r.user_id
            }),
            field("Estado", status),
            field("Nota administrativa", note),
            button("Guardar decisão", "button primary small",
              function () {
                rpc("admin_set_request_status", {
                  p_request: r.id,
                  p_status: status.value,
                  p_note: note.value
                }, function (e) {
                  if (e) {
                    alert(e.message);
                    return;
                  }
                  requestsView();
                });
              })
          ]);

          if (r.sample_url && U.safeUrl(r.sample_url)) {
            details.appendChild(h("a", {
              href: r.sample_url,
              target: "_blank",
              rel: "noopener",
              text: "Ver trabalho de exemplo"
            }));
          }

          list.appendChild(details);
        });
      }
    );
  }

  /* UTILIZADORES E PAPÉIS */

  function peopleView() {
    U.clear(panel);

    panel.appendChild(h("h3", { text: "Utilizadores e permissões" }));

    var list = h("div", { "class": "row-list" });
    panel.appendChild(list);

    list.appendChild(h("p", {
      "class": "muted",
      text: "A carregar utilizadores..."
    }));

    query("profiles",
      "select=id,role,nome,telefone,created_at" +
      "&order=created_at.desc&limit=1000",
      function (er, rows) {
        U.clear(list);

        if (er) {
          error(list, er);
          return;
        }

        profiles = rows || [];

        profiles.forEach(function (p) {
          var role = h("select", {}, [
            h("option", { value: "aluno", text: "Aluno" }),
            h("option", { value: "formador", text: "Formador" }),
            h("option", { value: "admin", text: "Administrador" })
          ]);

          role.value = p.role;

          list.appendChild(h("div", {
            "class": "row-card"
          }, [
            h("strong", { text: p.nome || "Sem nome" }),
            h("span", {
              "class": "muted",
              text: (p.telefone || "Sem telefone") +
                " · " + p.id
            }),
            field("Papel", role),
            button("Guardar papel", "button small", function () {
              if (p.id === P.userId() && role.value !== "admin") {
                alert("Não podes retirar o teu próprio papel de administrador.");
                role.value = "admin";
                return;
              }

              if (!confirm("Alterar o papel deste utilizador?")) return;

              rpc("admin_set_role", {
                p_user: p.id,
                p_role: role.value
              }, function (e) {
                if (e) {
                  alert(e.message);
                  return;
                }
                alert("Papel actualizado.");
                peopleView();
              });
            })
          ]));
        });
      }
    );
  }

  /* FORMADORES E PAGAMENTOS */

  function trainersView() {
    U.clear(panel);

    panel.appendChild(h("h3", {
      text: "Formadores e pagamentos"
    }));

    var list = h("div", { "class": "row-list" });
    panel.appendChild(list);

    list.appendChild(h("p", {
      "class": "muted",
      text: "A carregar saldos..."
    }));

    var done = 0;
    var data = {};

    function received(key, er, rows) {
      data[key] = rows || [];
      if (er) data[key + "_error"] = er;
      done++;

      if (done !== 3) return;

      U.clear(list);

      if (data.profiles_error || data.purchases_error ||
          data.payouts_error) {
        error(list, data.profiles_error ||
          data.purchases_error || data.payouts_error);
        return;
      }

      var trainers = data.profiles.filter(function (p) {
        return p.role === "formador";
      });

      if (!trainers.length) {
        list.appendChild(h("p", {
          "class": "muted",
          text: "Ainda não existem formadores aprovados."
        }));
        return;
      }

      trainers.forEach(function (t) {
        var earned = 0;
        var paid = 0;
        var students = {};

        data.purchases.forEach(function (p) {
          if (p.trainer_id === t.id && p.status === "confirmado") {
            earned += Number(p.trainer_share || 0);
            students[p.student_id] = true;
          }
        });

        data.payouts.forEach(function (p) {
          if (p.trainer_id === t.id) {
            paid += Number(p.amount || 0);
          }
        });

        var balance = earned - paid;

        var description =
          "Estudantes compradores: " + Object.keys(students).length +
          " · Comissão acumulada: " + U.money(earned) +
          " · Pagamentos registados: " + U.money(paid) +
          " · Saldo: " + U.money(balance);

        var amount = input("Valor a pagar em MT", "", 20);
        var note = input("Nota do pagamento", "", 1000);

        var item = h("div", { "class": "row-card" }, [
          h("strong", { text: t.nome || "Formador" }),
          h("span", { "class": "muted", text: description }),
          field("Valor do pagamento", amount),
          field("Nota", note),
          button("Registar pagamento", "button primary small",
            function () {
              var value = Number(amount.value);

              if (!value || value <= 0) {
                alert("Indica um valor válido.");
                return;
              }

              if (value > balance) {
                alert("O valor excede o saldo disponível.");
                return;
              }

              if (!confirm("Registar pagamento de " +
                  U.money(value) + "?")) return;

              rpc("admin_record_payout", {
                p_trainer: t.id,
                p_amount: value,
                p_note: note.value
              }, function (e) {
                if (e) {
                  alert(e.message);
                  return;
                }

                alert("Pagamento registado.");
                trainersView();
              });
            })
        ]);

        list.appendChild(item);
      });
    }

    query("profiles", "select=id,role,nome&role=eq.formador&limit=1000",
      function (e, r) { received("profiles", e, r); });

    query("purchases",
      "select=trainer_id,student_id,trainer_share,status&limit=5000",
      function (e, r) { received("purchases", e, r); });

    query("payouts",
      "select=trainer_id,amount,created_at&limit=5000",
      function (e, r) { received("payouts", e, r); });
  }

})();
