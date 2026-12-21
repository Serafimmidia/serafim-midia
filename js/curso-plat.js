/* Página dinâmica do curso — SERAFIM MÍDIA V10 */
(function () {
  "use strict";

  var P = window.Platform;
  var U = P.ui;
  var h = U.h;
  var $ = U.$;
  var box = $("cursoBox");

  if (!box) return;

  if (!P.configured()) {
    U.unavailable(box);
    return;
  }

  var slug = (/[?&]c=([^&]+)/.exec(location.search) || [])[1];

  if (!slug) {
    U.clear(box);
    box.appendChild(U.notice("err", "Curso não indicado."));
    return;
  }

  try {
    slug = decodeURIComponent(slug);
  } catch (e) {}

  var course = null;
  var lessons = [];
  var videos = {};
  var done = {};
  var purchases = [];
  var access = false;
  var logged = !!P.session();
  var profile = null;
  var timer = null;

  function fail(error) {
    U.clear(box);
    box.appendChild(U.notice(
      "err",
      error && error.message
        ? error.message
        : "Não foi possível carregar o curso."
    ));
  }

  function isOwner() {
    return !!(
      profile &&
      (
        profile.role === "admin" ||
        course.trainer_id === P.userId()
      )
    );
  }

  function load() {
    P.select(
      "courses",
      "select=id,slug,title,description,course_type,trainer_id," +
      "trainer_name,price,validity_days,status" +
      "&slug=eq." + encodeURIComponent(slug) +
      "&status=eq.published&limit=1",
      function (error, rows) {
        if (error) {
          fail(error);
          return;
        }

        if (!rows || !rows.length) {
          fail({
            message: "Este curso não existe ou ainda não está publicado."
          });
          return;
        }

        course = rows[0];
        document.title = "SERAFIM MÍDIA | " + course.title;

        loadProfile();
      }
    );
  }

  function loadProfile() {
    if (!logged) {
      profile = null;
      loadAccess();
      return;
    }

    P.profile(function (error, data) {
      if (error) {
        fail(error);
        return;
      }

      profile = data;
      loadAccess();
    });
  }

  function loadAccess() {
    P.rpc(
      "has_access",
      { p_course: course.id },
      function (error, result) {
        if (error) {
          fail(error);
          return;
        }

        access = result === true;
        loadLessons();
      }
    );
  }

  function loadLessons() {
    P.select(
      "lessons",
      "select=id,position,module,title,availability" +
      "&course_id=eq." + course.id +
      "&order=position.asc&limit=1000",
      function (error, rows) {
        if (error) {
          fail(error);
          return;
        }

        lessons = rows || [];

        if (!logged) {
          draw();
          return;
        }

        loadPurchases();
      }
    );
  }

  function loadPurchases() {
    P.select(
      "purchases",
      "select=id,course_id,amount,status,payment_method," +
      "payment_ref,created_at,expires_at" +
      "&student_id=eq." + encodeURIComponent(P.userId()) +
      "&course_id=eq." + course.id +
      "&order=created_at.desc",
      function (error, rows) {
        if (error) {
          fail(error);
          return;
        }

        purchases = rows || [];

        if (!access) {
          draw();
          return;
        }

        loadVideos();
      }
    );
  }

  function loadVideos() {
    P.select(
      "lesson_videos",
      "select=lesson_id,url&limit=1000",
      function (error, rows) {
        if (error) {
          fail(error);
          return;
        }

        videos = {};

        (rows || []).forEach(function (video) {
          videos[video.lesson_id] = video.url;
        });

        loadProgress();
      }
    );
  }

  function loadProgress() {
    if (!logged || !lessons.length) {
      done = {};
      draw();
      return;
    }

    P.select(
      "progress",
      "select=lesson_id,done_at" +
      "&student_id=eq." + encodeURIComponent(P.userId()) +
      "&course_id=eq." + course.id +
      "&limit=1000",
      function (error, rows) {
        if (error) {
          fail(error);
          return;
        }

        done = {};

        (rows || []).forEach(function (item) {
          if (item.done_at) {
            done[item.lesson_id] = true;
          }
        });

        draw();
      }
    );
  }

  function pending() {
    for (var i = 0; i < purchases.length; i++) {
      if (purchases[i].status === "pendente") {
        return purchases[i];
      }
    }

    return null;
  }

  function validPurchase() {
    var now = Date.now();

    for (var i = 0; i < purchases.length; i++) {
      var p = purchases[i];

      if (
        p.status === "confirmado" &&
        (!p.expires_at || new Date(p.expires_at).getTime() > now)
      ) {
        return p;
      }
    }

    return null;
  }

  function draw() {
    U.clear(box);

    var agency = course.course_type === "agency";
    var owner = isOwner();
    var total = 0;
    var completed = 0;

    var head = h("div", { "class": "course-head" });

    head.appendChild(h("span", {
      "class": "kicker",
      text: agency ? "Curso gratuito" : "Curso de formador"
    }));

    head.appendChild(h("h2", {
      text: course.title
    }));

    if (course.trainer_name) {
      head.appendChild(h("p", {
        "class": "muted",
        text: "Formador: " + course.trainer_name
      }));
    }

    if (course.description) {
      head.appendChild(h("p", {
        text: course.description
      }));
    }

    box.appendChild(head);

    if (access) {
      lessons.forEach(function (lesson) {
        if (
          lesson.availability === "disponivel" &&
          videos[lesson.id]
        ) {
          total++;

          if (done[lesson.id]) {
            completed++;
          }
        }
      });

      var pct = total
        ? Math.round(completed * 100 / total)
        : 0;

      var progressBox = h("div", {
        "class": "progress-box"
      });

      progressBox.appendChild(h("div", {
        "class": "progress-top"
      }, [
        h("b", { text: "O teu progresso" }),
        h("span", {
          "class": "progress-text",
          text: completed + " de " + total +
            " aulas concluídas · " + pct + "%"
        })
      ]));

      progressBox.appendChild(h("span", {
        "class": "progress-bar",
        role: "progressbar",
        "aria-valuemin": "0",
        "aria-valuemax": "100",
        "aria-valuenow": String(pct)
      }, [
        h("i", { style: "width:" + pct + "%" })
      ]));

      box.appendChild(progressBox);
    }

    box.appendChild(lessonList());

    var pend = pending();

    if (access) {
      var purchase = validPurchase();

      if (purchase && purchase.expires_at) {
        box.appendChild(U.notice(
          "info",
          "O teu acesso é válido até " + U.date(purchase.expires_at) + "."
        ));
      } else if (agency) {
        box.appendChild(U.notice(
          "info",
          "Este curso é gratuito e oferecido pela SERAFIM MÍDIA."
        ));
      } else if (purchase) {
        box.appendChild(U.notice(
          "info",
          "Tens acesso a este curso sem data de expiração."
        ));
      } else if (owner) {
        box.appendChild(U.notice(
          "info",
          "Tens acesso ao curso como responsável ou formador."
        ));
      }
    }

if (pend) {
  box.appendChild(U.notice(
    "info",
    "O pagamento de " + U.money(pend.amount) +
    " está pendente de confirmação pela SERAFIM MÍDIA."
  ));
  watch();

} else if (!access && !owner && agency) {
  box.appendChild(freeEnrollPanel());

} else if (!access && !owner && !agency) {
  box.appendChild(buyPanel());
}

    
function freeEnrollPanel() {
  var section = h("section", {
    "class": "buy-box"
  });

  section.appendChild(h("h3", {
    text: "Inscrição gratuita"
  }));

  if (!logged) {
    section.appendChild(h("p", {
      "class": "muted",
      text: "Inicia sessão para te inscreveres gratuitamente e acederes às aulas."
    }));

    section.appendChild(h("a", {
      "class": "button primary",
      href: "entrar.html?next=" +
        encodeURIComponent("curso.html?c=" + slug),
      text: "Entrar na minha conta"
    }));

    return section;
  }

  section.appendChild(h("p", {
    "class": "muted",
    text: "Inscreve-te gratuitamente para desbloquear as aulas e acompanhar o teu progresso."
  }));

  var errorBox = h("p", {
    "class": "form-error",
    hidden: true
  });

  var button = h("button", {
    "class": "button primary",
    type: "button",
    text: "Inscrever-me gratuitamente"
  });

  button.addEventListener("click", function () {
    if (!confirm("Queres inscrever-te gratuitamente neste curso?")) {
      return;
    }

    button.disabled = true;
    button.textContent = "A efectuar inscrição...";
    errorBox.hidden = true;

    P.rpc("enroll_free_course", {
      p_course: course.id
    }, function (error) {
      if (error) {
        button.disabled = false;
        button.textContent = "Inscrever-me gratuitamente";
        errorBox.textContent = error.message;
        errorBox.hidden = false;
        return;
      }

      load();
    });
  });

  section.appendChild(errorBox);
  section.appendChild(button);

  return section;
}

function freeEnrollPanel() {
  var section = h("section", {
    "class": "buy-box"
  });

  section.appendChild(h("h3", {
    text: "Inscrição gratuita"
  }));

  if (!logged) {
    section.appendChild(h("p", {
      "class": "muted",
      text: "Inicia sessão para te inscreveres gratuitamente e acederes às aulas."
    }));

    section.appendChild(h("a", {
      "class": "button primary",
      href: "entrar.html?next=" +
        encodeURIComponent("curso.html?c=" + slug),
      text: "Entrar na minha conta"
    }));

    return section;
  }

  section.appendChild(h("p", {
    "class": "muted",
    text: "Inscreve-te gratuitamente para desbloquear as aulas e acompanhar o teu progresso."
  }));

  var errorBox = h("p", {
    "class": "form-error",
    hidden: true
  });

  var button = h("button", {
    "class": "button primary",
    type: "button",
    text: "Inscrever-me gratuitamente"
  });

  button.addEventListener("click", function () {
    if (!confirm("Queres inscrever-te gratuitamente neste curso?")) {
      return;
    }

    button.disabled = true;
    button.textContent = "A efectuar inscrição...";
    errorBox.hidden = true;

    P.rpc("enroll_free_course", {
      p_course: course.id
    }, function (error) {
      if (error) {
        button.disabled = false;
        button.textContent = "Inscrever-me gratuitamente";
        errorBox.textContent = error.message;
        errorBox.hidden = false;
        return;
      }

      load();
    });
  });

  section.appendChild(errorBox);
  section.appendChild(button);

  return section;
}


  function lessonList() {
    var wrap = h("section", {
      "class": "lessons-box"
    });

    wrap.appendChild(h("h3", {
      text: "Aulas (" + lessons.length + ")"
    }));

    if (!lessons.length) {
      wrap.appendChild(h("p", {
        "class": "muted",
        text: "As aulas ainda não foram adicionadas."
      }));
      return wrap;
    }

    var lastModule = null;
    var list = null;

    lessons.forEach(function (lesson) {
      var module = lesson.module || "";

      if (module !== lastModule || !list) {
        if (module) {
          wrap.appendChild(h("h4", {
            "class": "mod-title",
            text: module
          }));
        }

        list = h("ul", {
          "class": "plat-lessons"
        });

        wrap.appendChild(list);
        lastModule = module;
      }

      list.appendChild(lessonRow(lesson));
    });

    return wrap;
  }

  function lessonRow(lesson) {
    var available = lesson.availability === "disponivel";
    var url = U.safeUrl(videos[lesson.id]);

    var li = h("li", {
      "class": "plat-lesson" +
        (done[lesson.id] ? " is-done" : "")
    });

    li.appendChild(h("span", {
      "class": "pl-title",
      text: (lesson.position || "") +
        (lesson.position ? ". " : "") +
        lesson.title
    }));

    var actions = h("span", {
      "class": "pl-acts"
    });

    if (!access) {
      actions.appendChild(h("span", {
        "class": "lock",
        text: "Bloqueada"
      }));
    } else if (!available || !url) {
      actions.appendChild(h("span", {
        "class": "muted",
        text: "Em breve"
      }));
    } else {
      actions.appendChild(h("a", {
        "class": "button primary small",
        href: url,
        target: "_blank",
        rel: "noopener",
        text: "Ver aula"
      }));

      if (logged) {
        var button = h("button", {
          "class": "button small ghost",
          type: "button",
          text: done[lesson.id] ? "Já estudei ✓" : "Já estudei"
        });

        button.addEventListener("click", function () {
          var wanted = !done[lesson.id];
          button.disabled = true;

          P.rpc("set_lesson_done", {
            p_lesson: lesson.id,
            p_done: wanted
          }, function (error) {
            button.disabled = false;

            if (error) {
              alert(error.message);
              return;
            }

            if (wanted) {
              done[lesson.id] = true;
            } else {
              delete done[lesson.id];
            }

            draw();
          });
        });

        actions.appendChild(button);
      }
    }

    li.appendChild(actions);
    return li;
  }

  function buyPanel() {
    var section = h("section", {
      "class": "buy-box"
    });

    section.appendChild(h("h3", {
      text: "Comprar este curso"
    }));

    section.appendChild(h("p", {
      "class": "muted",
      text: "A compra dá acesso apenas a este curso."
    }));

    var price = Number(course.price || 0);

    section.appendChild(h("strong", {
      text: U.money(price)
    }));

    if (course.validity_days) {
      section.appendChild(h("p", {
        "class": "muted",
        text: "Validade: " + course.validity_days + " dias após a confirmação."
      }));
    } else {
      section.appendChild(h("p", {
        "class": "muted",
        text: "Acesso sem data de expiração."
      }));
    }

    if (!logged) {
      section.appendChild(h("a", {
        "class": "button primary",
        href: "entrar.html?next=" +
          encodeURIComponent("curso.html?c=" + slug),
        text: "Entrar para comprar"
      }));

      return section;
    }

    var config = window.SERAFIM_CONFIG || {};
    var methods = config.pagamentos || [];

    var method = h("select", {});
    var usable = [];

    methods.forEach(function (item) {
      if (!item || !item.nome) return;

      var value = item.nome.toLowerCase().indexOf("mpesa") >= 0
        ? "mpesa"
        : item.nome.toLowerCase().indexOf("e-mola") >= 0
          ? "emola"
          : "";

      if (!value) return;

      usable.push({
        value: value,
        name: item.nome,
        number: item.numero
      });

      method.appendChild(h("option", {
        value: value,
        text: item.nome
      }));
    });

    if (!usable.length) {
      section.appendChild(U.notice(
        "err",
        "Os métodos de pagamento ainda não estão configurados."
      ));
      return section;
    }

    var reference = h("input", {
      type: "text",
      placeholder: "Código da transacção recebido por SMS",
      maxlength: "60",
      autocomplete: "off"
    });

    var info = h("p", {
      "class": "pay-info"
    });

    var errorBox = h("p", {
      "class": "form-error",
      hidden: true,
      role: "alert"
    });

    var submit = h("button", {
      "class": "button primary",
      type: "button",
      text: "Enviar comprovativo"
    });

    function updateInfo() {
      var selected = null;

      usable.forEach(function (item) {
        if (item.value === method.value) {
          selected = item;
        }
      });

      if (selected) {
        info.textContent =
          "Paga " + U.money(price) + " por " +
          selected.name + " para " + selected.number +
          ". Depois introduz o código da transacção recebido por SMS.";
      }
    }

    method.addEventListener("change", updateInfo);
    updateInfo();

    section.appendChild(h("label", {
      "class": "field"
    }, [
      h("span", { text: "Método de pagamento" }),
      method
    ]));

    section.appendChild(info);

    section.appendChild(h("label", {
      "class": "field"
    }, [
      h("span", { text: "Referência da transacção" }),
      reference
    ]));

    section.appendChild(errorBox);
    section.appendChild(submit);

    submit.addEventListener("click", function () {
      errorBox.hidden = true;

      if (reference.value.trim().length < 4) {
        errorBox.textContent =
          "Introduz uma referência de pagamento válida.";
        errorBox.hidden = false;
        return;
      }

      submit.disabled = true;

      P.rpc("create_purchase", {
        p_course: course.id,
        p_method: method.value,
        p_ref: reference.value.trim()
      }, function (error) {
        submit.disabled = false;

        if (error) {
          errorBox.textContent = error.message;
          errorBox.hidden = false;
          return;
        }

        load();
      });
    });

    return section;
  }

  function watch() {
    if (timer || !logged) return;

    timer = setInterval(function () {
      if (document.hidden) return;

      P.select(
        "purchases",
        "select=id,status" +
        "&student_id=eq." + encodeURIComponent(P.userId()) +
        "&course_id=eq." + course.id +
        "&status=eq.pendente",
        function (error, rows) {
          if (!error && rows && !rows.length) {
            clearInterval(timer);
            timer = null;
            load();
          }
        }
      );
    }, 10000);
  }

  load();
})();
