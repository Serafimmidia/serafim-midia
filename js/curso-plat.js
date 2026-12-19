/* Página dinâmica de um curso: pacotes, compra, inscrição gratuita, aulas e progresso */
(function () {
  "use strict";
  var P = window.Platform, U = P.ui, h = U.h, $ = U.$;
  var box = $("cursoBox");
  if (!box) { return; }
  if (!P.configured()) { U.unavailable(box); return; }

  var slug = (/[?&]c=([a-z0-9-]+)/.exec(location.search) || [])[1];
  if (!slug) { U.clear(box); box.appendChild(U.notice("err", "Curso não indicado.")); return; }
  function fail(er) { U.clear(box); box.appendChild(U.notice("err", er.message)); }

  var course, lessons = [], videos = {}, done = {}, mybuys = [], access = false, enrolled = false, logged = !!P.session();

  function isFree() { return plans().length === 0; }

  function load() {
    P.select("courses", "slug=eq." + slug + "&select=*", function (er, rows) {
      if (er) { fail(er); return; }
      if (!rows || !rows.length) { fail({ message: "Este curso não existe ou ainda não está publicado." }); return; }
      course = rows[0];
      document.title = "Serafim Mídia | " + course.title;
      P.select("lessons", "course_id=eq." + course.id + "&select=id,position,module,title&order=position.asc&limit=1000", function (er2, ls) {
        if (er2) { fail(er2); return; }
        lessons = ls || [];
        if (!logged) { access = false; enrolled = false; draw(); return; }
        P.rpc("has_access", { p_course: course.id }, function (er3, ok) {
          if (er3) { if (er3.status === 401) { P.signOut(function () { location.reload(); }); return; } fail(er3); return; }
          access = ok === true;
          P.select("enrollments", "course_id=eq." + course.id + "&select=course_id&limit=1", function (erE, en) {
            enrolled = !!(en && en.length);
            P.select("purchases", "course_id=eq." + course.id + "&select=id,plan,amount,status,created_at,expires_at&order=created_at.desc", function (er4, bs) {
              mybuys = bs || [];
              if (!access) { draw(); return; }
              P.select("lesson_videos", "select=lesson_id,url&limit=1000", function (er5, vs) {
                videos = {}; var i;
                for (i = 0; vs && i < vs.length; i++) { videos[vs[i].lesson_id] = vs[i].url; }
                P.select("progress", "course_id=eq." + course.id + "&select=lesson_id&limit=1000", function (er6, pr) {
                  done = {};
                  for (i = 0; pr && i < pr.length; i++) { done[pr[i].lesson_id] = true; }
                  draw();
                });
              });
            });
          });
        });
      });
    });
  }

  var chosen = null;

  function plans() {
    var out = [];
    if (course.kind === "intensivo") {
      if (course.price_unico) { out.push(["unico", course.price_unico, "Pagas uma vez e tens acesso ao curso intensivo."]); }
    } else {
      if (course.price_mensal) { out.push(["mensal", course.price_mensal, "30 dias de acesso. Podes renovar."]); }
      if (course.price_anual) { out.push(["anual", course.price_anual, "12 meses de acesso. Podes renovar."]); }
      if (course.price_vitalicio) { out.push(["vitalicio", course.price_vitalicio, "Acesso enquanto o curso e o site existirem."]); }
    }
    return out;
  }

  function pending() {
    for (var i = 0; i < mybuys.length; i++) { if (mybuys[i].status === "pendente") { return mybuys[i]; } }
    return null;
  }

  function draw() {
    U.clear(box);
    var i, total = lessons.length, nd = 0;
    box.appendChild(h("div", { "class": "course-head" }, [
      h("span", { "class": "kicker", text: course.kind === "intensivo" ? "Curso intensivo" : "Curso" }),
      h("h2", { text: course.title }),
      course.trainer_name ? h("p", { "class": "muted", text: "Formador: " + course.trainer_name }) : null,
      course.description ? h("p", { text: course.description }) : null
    ]));

    if (access) {
      for (i = 0; i < lessons.length; i++) { if (done[lessons[i].id]) { nd++; } }
      var pct = total ? Math.round(nd * 100 / total) : 0;
      var exp = null;
      for (i = 0; i < mybuys.length; i++) {
        if (mybuys[i].status === "confirmado") {
          if (!mybuys[i].expires_at) { exp = null; break; }
          if (!exp || new Date(mybuys[i].expires_at) > new Date(exp)) { exp = mybuys[i].expires_at; }
        }
      }
      var accLabel = exp ? "Acesso até " + U.date(exp)
        : mybuys.length ? "Acesso vitalício"
        : enrolled ? "Inscrição gratuita — aproveita!"
        : "Tens acesso como formador ou agência.";
      box.appendChild(h("div", { "class": "progress-box" }, [
        h("div", { "class": "progress-top" }, [h("b", { text: "O teu progresso" }), h("span", { "class": "progress-text", text: nd + " de " + total + " aulas · " + pct + "%" })]),
        h("span", { "class": "progress-bar", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(pct) }, [h("i", { style: "width:" + pct + "%" })]),
        h("small", { "class": "muted", text: accLabel })
      ]));
    }

    box.appendChild(lessonList());

    var pend = pending();
    var showBuy = !hasPermanent() && !isOwner();
    if (pend) {
      box.appendChild(U.notice("info", "O teu pagamento de " + U.money(pend.amount) + " (" + (U.PLAN[pend.plan] || pend.plan) + ") está em verificação. A equipa confirma assim que receber o valor; normalmente é rápido. Esta página actualiza quando fores aprovado."));
      watch();
    } else if (isFree() && !access) {
      box.appendChild(enrollPanel());
    } else if (showBuy) {
      box.appendChild(buyPanel());
    }
  }

  function isOwner() { return access && !mybuys.length; }
  function hasPermanent() {
    for (var i = 0; i < mybuys.length; i++) {
      if (mybuys[i].status === "confirmado" && !mybuys[i].expires_at) { return true; }
    }
    return false;
  }

  /* Painel de inscrição gratuita (curso da agência, sem preços) */
  function enrollPanel() {
    var sec = h("section", { "class": "buy-box" });
    sec.appendChild(h("h3", { text: "Curso gratuito" }));
    sec.appendChild(h("p", { "class": "muted", text: "Este curso é oferecido pela Serafim Mídia, sem custo. Inscreve-te e começa já: o acesso é imediato." }));
    if (!logged) {
      sec.appendChild(h("a", { "class": "button primary", href: "entrar.html?next=" + encodeURIComponent("curso.html?c=" + slug), text: "Entrar para te inscreveres" }));
      return sec;
    }
    var err = h("p", { "class": "form-error", hidden: true, role: "alert" });
    var go = h("button", { "class": "button primary", type: "button", text: "Inscrever-me gratuitamente" });
    go.addEventListener("click", function () {
      err.hidden = true; go.disabled = true;
      P.rpc("enroll_free", { p_course: course.id }, function (er) {
        go.disabled = false;
        if (er) { err.textContent = er.message; err.hidden = false; return; }
        enrolled = true;
        load();
      });
    });
    sec.appendChild(err);
    sec.appendChild(go);
    return sec;
  }

  function lessonList() {
    var wrap = h("section", { "class": "lessons-box" }, [h("h3", { text: "Aulas (" + lessons.length + ")" })]);
    if (!lessons.length) { wrap.appendChild(h("p", { "class": "muted", text: "As aulas ainda não foram publicadas." })); return wrap; }
    var last = null, ul = null, i;
    for (i = 0; i < lessons.length; i++) {
      var l = lessons[i];
      if (l.module !== last || !ul) {
        if (l.module) { wrap.appendChild(h("h4", { "class": "mod-title", text: l.module })); }
        ul = h("ul", { "class": "plat-lessons" }); wrap.appendChild(ul); last = l.module;
      }
      ul.appendChild(lessonRow(l));
    }
    return wrap;
  }

  function lessonRow(l) {
    var li = h("li", { "class": "plat-lesson" + (done[l.id] ? " is-done" : "") });
    li.appendChild(h("span", { "class": "pl-title", text: l.position + ". " + l.title }));
    var acts = h("span", { "class": "pl-acts" });
    if (!access) { acts.appendChild(h("span", { "class": "lock", text: "Bloqueada" })); }
    else {
      var url = U.safeUrl(videos[l.id]);
      if (url) { acts.appendChild(h("a", { "class": "button primary small", href: url, target: "_blank", rel: "noopener", text: "Ver aula" })); }
      else { acts.appendChild(h("span", { "class": "muted", text: "Em breve" })); }
      var btn = h("button", { "class": "button small ghost", type: "button", text: done[l.id] ? "Concluída ✓" : "Concluir aula" });
      btn.addEventListener("click", function () {
        var want = !done[l.id]; btn.disabled = true;
        P.rpc("set_lesson_done", { p_lesson: l.id, p_done: want }, function (er) {
          btn.disabled = false;
          if (er) { alert(er.message); return; }
          if (want) { done[l.id] = true; } else { delete done[l.id]; }
          draw();
        });
      });
      acts.appendChild(btn);
    }
    li.appendChild(acts);
    return li;
  }

  function buyPanel() {
    var opts = plans();
    var sec = h("section", { "class": "buy-box" });
    sec.appendChild(h("h3", { text: access ? "Renovar acesso" : "Escolhe o teu pacote" }));
    if (!opts.length) { sec.appendChild(h("p", { "class": "muted", text: "Este curso é gratuito: usa o botão de inscrição acima." })); return sec; }
    if (!logged) {
      for (var j = 0; j < opts.length; j++) {
        sec.appendChild(h("div", { "class": "pkg" }, [h("strong", { text: U.PLAN[opts[j][0]] }), h("span", { text: U.money(opts[j][1]) }), h("small", { "class": "muted", text: opts[j][2] })]));
      }
      sec.appendChild(h("a", { "class": "button primary", href: "entrar.html?next=" + encodeURIComponent("curso.html?c=" + slug), text: "Entrar para comprar" }));
      return sec;
    }
    var list = h("div", { "class": "pkg-list" });
    var pay = h("div", { "class": "pay-box", hidden: true });
    chosen = null;
    var btns = [];
    opts.forEach(function (o) {
      var b = h("button", { "class": "pkg", type: "button", "aria-pressed": "false" }, [
        h("strong", { text: U.PLAN[o[0]] }), h("span", { text: U.money(o[1]) }), h("small", { "class": "muted", text: o[2] })]);
      b.addEventListener("click", function () {
        chosen = o; btns.forEach(function (x) { x.className = "pkg"; x.setAttribute("aria-pressed", "false"); });
        b.className = "pkg on"; b.setAttribute("aria-pressed", "true"); drawPay(pay);
      });
      btns.push(b); list.appendChild(b);
    });
    sec.appendChild(list); sec.appendChild(pay);
    return sec;
  }

  function drawPay(pay) {
    U.clear(pay); pay.hidden = false;
    var metodos = (P.cfg.pagamentos || []).filter(function (m) { return m && m.nome; });
    var sel = h("select", { id: "payMethod" });
    metodos.forEach(function (m) { sel.appendChild(h("option", { value: m.nome, text: m.nome })); });
    var ref = h("input", { id: "payRef", placeholder: "Código da transacção (do SMS)", autocomplete: "off", maxlength: "60" });
    var err = h("p", { "class": "form-error", hidden: true, role: "alert" });
    var go = h("button", { "class": "button primary", type: "button", text: "Já paguei: enviar código" });
    var info = h("p", { "class": "pay-info" });
    function upd() {
      var m = null, i;
      for (i = 0; i < metodos.length; i++) { if (metodos[i].nome === sel.value) { m = metodos[i]; } }
      info.textContent = m && m.numero
        ? "1. Paga " + U.money(chosen[1]) + " por " + m.nome + " para o número " + m.numero + " (Serafim Mídia). 2. Copia o código da transacção que recebes por SMS. 3. Cola-o abaixo."
        : "Combina o pagamento de " + U.money(chosen[1]) + " com a Serafim Mídia pelo WhatsApp e depois escreve aqui o código da transacção.";
    }
    sel.addEventListener("change", upd);
    if (metodos.length) { pay.appendChild(h("label", { "class": "field" }, [h("span", { text: "Forma de pagamento" }), sel])); upd(); }
    else { info.textContent = "Combina o pagamento de " + U.money(chosen[1]) + " com a Serafim Mídia pelo WhatsApp e depois escreve aqui o código da transacção."; }
    pay.appendChild(info);
    pay.appendChild(h("label", { "class": "field" }, [h("span", { text: "Código da transacção" }), ref]));
    pay.appendChild(err); pay.appendChild(go);
    go.addEventListener("click", function () {
      err.hidden = true; go.disabled = true;
      P.rpc("create_purchase", { p_course: course.id, p_plan: chosen[0], p_method: metodos.length ? sel.value : "WhatsApp", p_ref: ref.value }, function (er) {
        go.disabled = false;
        if (er) { err.textContent = er.message; err.hidden = false; return; }
        load();
      });
    });
  }

  /* espera pela confirmação da agência (verifica a cada 10 s) */
  var timer = null;
  function watch() {
    if (timer) { return; }
    timer = setInterval(function () {
      if (document.hidden) { return; }
      P.select("purchases", "course_id=eq." + course.id + "&status=eq.pendente&select=id", function (er, rows) {
        if (!er && rows && !rows.length) { clearInterval(timer); timer = null; load(); }
      });
    }, 10000);
  }

  load();
})();
