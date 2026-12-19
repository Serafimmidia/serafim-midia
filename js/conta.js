/* A minha conta: cursos, inscrições gratuitas, compras, perfil */
(function () {
  "use strict";
  var P = window.Platform, U = P.ui, h = U.h, $ = U.$;
  var box = $("contaBox");
  if (!box) { return; }
  if (!P.configured()) { U.unavailable(box); return; }
  if (!P.requireLogin()) { return; }

  function fail(er) {
  U.clear(box);
  box.appendChild(U.notice("err", er.message));

  if (er && er.details) {
    var info = U.h("pre", {
      style: "white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px"
    });
    info.textContent = er.details;
    box.appendChild(info);
  }

  if (er && er.status) {
    box.appendChild(U.h("p", {
      text: "Código HTTP: " + er.status
    }));
  }
  }

  P.profile(function (er, pf) {
    if (er) { if (er.status === 401) { P.signOut(function () { location.href = "entrar.html"; }); return; } fail(er); return; }
    P.select("purchases", "select=id,course_id,plan,amount,status,payment_ref,created_at,expires_at,courses(title,slug)&order=created_at.desc", function (er2, buys) {
      if (er2) { fail(er2); return; }
      /* inscrições gratuitas (cursos da agência sem preço) */
      P.select("enrollments", "select=course_id,created_at,courses(title,slug)&limit=500", function (erE, enrolls) {
        if (erE) { enrolls = []; }
        var ids = [], seen = {}, k;
        for (k = 0; k < (buys || []).length; k++) {
          if (buys[k].status === "confirmado" && !seen[buys[k].course_id]) { seen[buys[k].course_id] = 1; ids.push(buys[k].course_id); }
        }
        for (k = 0; k < enrolls.length; k++) {
          if (!seen[enrolls[k].course_id]) { seen[enrolls[k].course_id] = 1; ids.push(enrolls[k].course_id); }
        }
        if (!ids.length) { draw(pf, buys || [], [], [], enrolls || []); return; }
        var inl = "in.(" + ids.join(",") + ")";
        P.select("progress", "select=course_id&course_id=" + inl + "&limit=5000", function (er3, prog) {
          if (er3) { prog = []; }
          P.select("lessons", "select=course_id&course_id=" + inl + "&limit=5000", function (er4, ls) {
            draw(pf, buys || [], prog || [], ls || [], enrolls || []);
          });
        });
      });
    });
  });

  function draw(pf, buys, prog, ls, enrolls) {
    U.clear(box);
    var role = pf.role;
    box.appendChild(h("div", { "class": "acc-head" }, [
      h("h2", { text: "Olá, " + (pf.nome ? pf.nome.split(" ")[0] : "bem-vindo") }),
      h("p", { "class": "muted", text: P.email() })
    ]));
    if (role === "formador" || role === "admin") {
      var row = h("div", { "class": "btn-row" });
      row.appendChild(h("a", { "class": "button primary", href: "painel-formador.html", text: "Painel do formador" }));
      if (role === "admin") { row.appendChild(h("a", { "class": "button ghost", href: "admin.html", text: "Painel da agência" })); }
      box.appendChild(row);
    }

    /* meus cursos (compras confirmadas + inscrições gratuitas) */
    var now = new Date().getTime(), mine = {}, order = [], i;
    for (i = 0; i < buys.length; i++) {
      var b = buys[i];
      if (b.status !== "confirmado") { continue; }
      var ok = !b.expires_at || new Date(b.expires_at).getTime() > now;
      if (!ok) { continue; }
      if (!mine[b.course_id]) { mine[b.course_id] = { free: false, b: b }; order.push(b.course_id); }
    }
    for (i = 0; i < enrolls.length; i++) {
      var e = enrolls[i];
      if (!mine[e.course_id]) { mine[e.course_id] = { free: true, e: e }; order.push(e.course_id); }
    }
    box.appendChild(h("h3", { text: "Os meus cursos" }));
    if (!order.length) {
      box.appendChild(h("p", { "class": "muted", text: "Ainda não tens cursos activos." }));
      box.appendChild(h("a", { "class": "button ghost", href: "cursos.html", text: "Ver cursos" }));
    } else {
      var grid = h("div", { "class": "row-list" });
      for (i = 0; i < order.length; i++) {
        var cid = order[i], m = mine[cid], isFree = m.free, c = isFree ? (m.e.courses || {}) : (m.b.courses || {});
        var total = 0, done = 0, j;
        for (j = 0; j < ls.length; j++) { if (ls[j].course_id === cid) { total++; } }
        for (j = 0; j < prog.length; j++) { if (prog[j].course_id === cid) { done++; } }
        var pct = total ? Math.round(done * 100 / total) : 0;
        var foot = isFree ? "Inscrição gratuita"
          : m.b.expires_at ? "Acesso até " + U.date(m.b.expires_at)
          : "Acesso vitalício";
        grid.appendChild(h("a", { "class": "row-card", href: "curso.html?c=" + encodeURIComponent(c.slug || "") }, [
          h("strong", { text: c.title || "Curso" }),
          isFree ? h("span", { "class": "badge b-confirmado", text: "Gratuito" }) : null,
          h("span", { "class": "muted", text: done + " de " + total + " aulas · " + pct + "%" }),
          h("span", { "class": "progress-bar" }, [h("i", { style: "width:" + pct + "%" })]),
          h("small", { "class": "muted", text: foot })
        ]));
      }
      box.appendChild(grid);
    }

    /* compras */
    box.appendChild(h("h3", { text: "As minhas compras" }));
    if (!buys.length) { box.appendChild(h("p", { "class": "muted", text: "Sem compras." })); }
    else {
      var list = h("div", { "class": "row-list" });
      for (i = 0; i < buys.length; i++) {
        var p = buys[i], cc = p.courses || {};
        list.appendChild(h("div", { "class": "row-card" }, [
          h("strong", { text: cc.title || "Curso" }),
          h("span", {}, [U.badge(p.status)]),
          h("span", { "class": "muted", text: (U.PLAN[p.plan] || p.plan) + " · " + U.money(p.amount) }),
          h("small", { "class": "muted", text: U.date(p.created_at, true) + " · código " + p.payment_ref })
        ]));
      }
      box.appendChild(list);
    }

    /* perfil */
    box.appendChild(h("h3", { text: "Os meus dados" }));
    var msg = h("p", { "class": "form-error", hidden: true });
    var nome = h("input", { id: "pfNome", value: pf.nome || "", autocomplete: "name", maxlength: "100" });
    var tel = h("input", { id: "pfTel", value: pf.telefone || "", type: "tel", autocomplete: "tel", maxlength: "30" });
    var save = h("button", { "class": "button ghost", type: "submit", text: "Guardar" });
    var form = h("form", { "class": "contact-form", novalidate: true }, [
      h("label", { "class": "field" }, [h("span", { text: "Nome" }), nome]),
      h("label", { "class": "field" }, [h("span", { text: "WhatsApp ou telefone" }), tel]),
      msg, save
    ]);
    form.addEventListener("submit", function (e) {
      e.preventDefault(); save.disabled = true;
      P.rpc("update_my_profile", { p_nome: nome.value, p_telefone: tel.value }, function (er) {
        save.disabled = false; msg.hidden = false;
        if (er) { msg.className = "form-error"; msg.textContent = er.message; return; }
        msg.className = "form-error ok"; msg.textContent = "Dados guardados."; P.clearProfile();
      });
    });
    box.appendChild(form);

    box.appendChild(h("button", { "class": "button ghost", type: "button", text: "Sair da conta", on: { click: function () {
      P.signOut(function () { location.href = "index.html"; });
    } } }));
  }
})();
