
function lessonsView(c) {
  U.clear(panel);

  panel.appendChild(h("h3", { text: "Aulas: " + c.title }));

  var backBtn = h("button", {
    "class": "button ghost small",
    type: "button",
    text: "Voltar",
    on: { click: back }
  });
  panel.appendChild(backBtn);

  var l = h("div", { "class": "row-list" });
  panel.appendChild(l);

  var editingId = null;

  var pos = h("input", {
    inputmode: "numeric",
    placeholder: "Número da aula"
  });

  var mod = h("input", {
    placeholder: "Módulo (ex.: Módulo 1)",
    maxlength: "120"
  });

  var tt = h("input", {
    placeholder: "Título da aula",
    maxlength: "160"
  });

  var url = h("input", {
    placeholder: "Link do vídeo do YouTube",
    maxlength: "500"
  });

  var availability = h("select", {}, [
    h("option", { value: "em_breve", text: "Em breve" }),
    h("option", { value: "disponivel", text: "Disponível" })
  ]);

  var msg = h("p", {
    "class": "form-error",
    hidden: true,
    role: "alert"
  });

  var sv = h("button", {
    "class": "button primary",
    type: "submit",
    text: "Guardar aula"
  });

  var cancel = h("button", {
    "class": "button ghost",
    type: "button",
    text: "Cancelar edição"
  });

  cancel.addEventListener("click", resetForm);

  var f = h("form", {
    "class": "contact-form",
    novalidate: true
  }, [
    h("h4", { text: "Adicionar ou editar aula" }),
    field("Número", pos),
    field("Módulo", mod),
    field("Título", tt),
    field("Link do vídeo", url),
    field("Estado da aula", availability),
    msg,
    sv,
    cancel
  ]);

  panel.appendChild(f);

  function resetForm() {
    editingId = null;
    pos.value = "";
    mod.value = "";
    tt.value = "";
    url.value = "";
    availability.value = "em_breve";
    sv.textContent = "Guardar aula";
    msg.hidden = true;
  }

  f.addEventListener("submit", function (e) {
    e.preventDefault();
    msg.hidden = true;

    var n = parseInt(pos.value, 10);
    var video = url.value.trim();
    var estado = availability.value;

    if (!n || n < 1) {
      msg.textContent = "Indica um número válido para a aula.";
      msg.hidden = false;
      return;
    }

    if (tt.value.trim().length < 2) {
      msg.textContent = "Indica o título da aula.";
      msg.hidden = false;
      return;
    }

    if (estado === "disponivel" && !video) {
      msg.textContent = "Adiciona o link do vídeo antes de disponibilizar a aula.";
      msg.hidden = false;
      return;
    }

    if (video && !U.safeUrl(video)) {
      msg.textContent = "O link do vídeo não é válido.";
      msg.hidden = false;
      return;
    }

    sv.disabled = true;

    P.rpc("admin_save_lesson", {
      p_course: c.id,
      p_lesson: editingId,
      p_position: n,
      p_module: mod.value.trim(),
      p_title: tt.value.trim(),
      p_availability: estado,
      p_video_url: video
    }, function (er) {
      sv.disabled = false;

      if (er) {
        msg.textContent = er.message;
        msg.hidden = false;
        return;
      }

      resetForm();
      load2();
      alert("Aula guardada com sucesso.");
    });
  });

  function load2() {
    U.clear(l);
    l.appendChild(h("p", {
      "class": "muted",
      text: "A carregar aulas..."
    }));

    P.select(
      "lessons",
      "course_id=eq." + c.id +
      "&select=id,position,module,title,availability" +
      "&order=position.asc&limit=1000",
      function (er, ls) {
        if (er) {
          U.clear(l);
          err(l, er);
          return;
        }

        P.select(
          "lesson_videos",
          "select=lesson_id,url&limit=1000",
          function (er2, vs) {
            U.clear(l);

            if (er2) {
              err(l, er2);
              return;
            }

            var map = {};
            (vs || []).forEach(function (v) {
              map[v.lesson_id] = v.url;
            });

            if (!ls.length) {
              l.appendChild(h("p", {
                "class": "muted",
                text: "Ainda não existem aulas neste curso."
              }));
              return;
            }

            ls.forEach(function (x) {
              var edit = h("button", {
                "class": "button small",
                type: "button",
                text: "Editar"
              });

              edit.addEventListener("click", function () {
                editingId = x.id;
                pos.value = String(x.position);
                mod.value = x.module || "";
                tt.value = x.title || "";
                url.value = map[x.id] || "";
                availability.value = x.availability || "em_breve";
                sv.textContent = "Actualizar aula";
                msg.hidden = true;

                f.scrollIntoView({
                  behavior: "smooth",
                  block: "start"
                });
              });

              var estadoTexto =
                x.availability === "disponivel"
                  ? "Disponível"
                  : "Em breve";

              l.appendChild(h("div", {
                "class": "row-card"
              }, [
                h("strong", {
                  text: x.position + ". " + x.title
                }),
                h("span", {
                  "class": "muted",
                  text: (x.module ? x.module + " · " : "") +
                    estadoTexto
                }),
                h("small", {
                  "class": "muted",
                  text: map[x.id] ? "Vídeo definido" : "Sem vídeo"
                }),
                h("div", {
                  "class": "btn-row"
                }, [edit])
              ]));
            });
          }
        );
      }
    );
  }

  load2();
}
