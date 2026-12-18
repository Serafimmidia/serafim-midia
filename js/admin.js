/* Painel da agência: pagamentos, formadores, cursos, aulas */
(function () {
  "use strict";
  var P = window.Platform, U = P.ui, h = U.h, $ = U.$;
  var box = $("adminBox");
  if (!box) { return; }
  if (!P.configured()) { U.unavailable(box); return; }
  if (!P.requireLogin()) { return; }

  var tabs = [["resumo", "Resumo"], ["pagamentos", "Pagamentos"], ["pedidos", "Pedidos"], ["cursos", "Cursos"], ["pessoas", "Papéis"]];
  var cur = "resumo", panel, timer = null;

  P.profile(function (er, pf) {
    if (er) { box.appendChild(U.notice("err", er.message)); return; }
    if (pf.role !== "admin") { U.clear(box); box.appendChild(U.notice("err", "Esta área é só para a equipa da Serafim Mídia.")); return; }
    shell(); show("resumo");
  });

  function shell() {
    U.clear(box);
    var bar = h("div", { "class": "tabs", role: "tablist" });
    tabs.forEach(function (t) {
      var b = h("button", { "class": "tab", type: "button", id: "tab-" + t[0], role: "tab", text: t[1] });
      b.addEventListener("click", function () { show(t[0]); });
      bar.appendChild(b);
    });
    panel = h("div", { "class": "tab-panel" });
    box.appendChild(bar); box.appendChild(panel);
  }
  function show(name) {
    cur = name;
    if (timer) { clearInterval(timer); timer = null; }
    tabs.forEach(function (t) { $("tab-" + t[0]).className = "tab" + (t[0] === name ? " on" : ""); });
    U.clear(panel);
    ({ resumo: tResumo, pagamentos: tPagamentos, pedidos: tPedidos, cursos: tCursos, pessoas: tPessoas })[name]();
  }
  function err(where, er) { where.appendChild(U.notice("err", er.message)); }
  function stat(l, v, hl) { return h("div", { "class": "stat" + (hl ? " hl" : "") }, [h("small", { text: l }), h("strong", { text: v })]); }
  function field(label, input) { return h("label", { "class": "field" }, [h("span", { text: label }), input]); }
  function num(v) { var n = parseFloat(String(v).replace(/\s/g, "").replace(",", ".")); return isNaN(n) ? null : n; }
  function ask(msg) { return window.confirm(msg); }

  /* ---------- Resumo + saldos ---------- */
  function tResumo() {
    var top = h("div", { "class": "stat-grid" }), bal = h("div", { "class": "row-list" });
    panel.appendChild(top); panel.appendChild(h("h3", { text: "Saldo dos formadores" })); panel.appendChild(bal);
    function load() {
      P.rpc("admin_dashboard", {}, function (er, rows) {
        if (er) { err(top, er); return; }
        var s = rows[0]; U.clear(top);
        top.appendChild(stat("Vendas confirmadas", String(s.confirmed_count)));
        top.appendChild(stat("Por verificar", String(s.pending_count), s.pending_count > 0));
        top.appendChild(stat("Total cobrado", U.money(s.gross)));
        top.appendChild(stat("Parte da agência", U.money(s.agency), true));
        top.appendChild(stat("Parte dos formadores", U.money(s.trainers)));
        top.appendChild(stat("Já pago a formadores", U.money(s.paid_out)));
        top.appendChild(stat("Falta pagar", U.money(s.owed)));
      });
      P.rpc("admin_trainer_balances", {}, function (er, rows) {
        if (er) { err(bal, er); return; }
        U.clear(bal);
        if (!rows.length) { bal.appendChild(h("p", { "class": "muted", text: "Ainda não há formadores." })); return; }
        rows.forEach(function (r) {
          var card = h("div", { "class": "row-card" }, [
            h("strong", { text: (r.nome || "Sem nome") + " · " + r.email }),
            h("span", { "class": "muted", text: "Ganho " + U.money(r.earned) + " · pago " + U.money(r.paid) + " · saldo " + U.money(r.balance) })
          ]);
          if (Number(r.balance) > 0) {
            var amt = h("input", { inputmode: "decimal", placeholder: "Valor pago (" + (P.cfg.moeda || "MT") + ")", "aria-label": "Valor pago" });
            var note = h("input", { placeholder: "Nota (ex.: M-Pesa, data)", maxlength: "200", "aria-label": "Nota" });
            var b = h("button", { "class": "button primary small", type: "button", text: "Registar pagamento" });
            b.addEventListener("click", function () {
              var v = num(amt.value);
              if (!v || v <= 0) { alert("Indica o valor."); return; }
              if (!ask("Registar que pagaste " + U.money(v) + " a " + (r.nome || r.email) + "?")) { return; }
              b.disabled = true;
              P.rpc("admin_record_payout", { p_trainer: r.trainer_id, p_amount: v, p_note: note.value }, function (er2) {
                b.disabled = false; if (er2) { alert(er2.message); return; } load();
              });
            });
            card.appendChild(h("div", { "class": "inline-form" }, [amt, note, b]));
          }
          bal.appendChild(card);
        });
      });
    }
    load();
  }

  /* ---------- Pagamentos ---------- */
  function tPagamentos() {
    var live = h("small", { "class": "live", text: "" });
    var pend = h("div", { "class": "row-list" }), hist = h("div", { "class": "row-list" });
    panel.appendChild(h("div", { "class": "live-head" }, [h("h3", { text: "Por verificar" }), h("span", { "class": "live-dot" }), live]));
    panel.appendChild(pend);
    panel.appendChild(h("h3", { text: "Histórico recente" })); panel.appendChild(hist);

    function row(r, actions) {
      var c = h("div", { "class": "row-card" }, [
        h("strong", { text: (r.student_name || "Aluno") + " · " + r.course_title }),
        h("span", {}, [U.badge(r.status)]),
        h("span", { "class": "muted", text: (U.PLAN[r.plan] || r.plan) + " · " + U.money(r.amount) + " (agência " + U.money(r.agency_share) + " · formador " + U.money(r.trainer_share) + ")" }),
        h("span", { text: r.payment_method + " · código: " + r.payment_ref }),
        h("small", { "class": "muted", text: [r.student_email, r.student_phone].filter(function (x) { return x; }).join(" · ") + " · " + U.date(r.created_at, true) })
      ]);
      if (actions) { c.appendChild(actions); }
      return c;
    }
    function load() {
      P.rpc("admin_list_purchases", { p_status: "pendente" }, function (er, rows) {
        if (er) { U.clear(pend); err(pend, er); return; }
        U.clear(pend); live.textContent = "Actualizado às " + U.clock();
        if (!rows.length) { pend.appendChild(h("p", { "class": "muted", text: "Nada por verificar." })); }
        rows.forEach(function (r) {
          var ok = h("button", { "class": "button primary small", type: "button", text: "Confirmar (recebi)" });
          var no = h("button", { "class": "button small ghost", type: "button", text: "Recusar" });
          ok.addEventListener("click", function () {
            if (!ask("Confirmar que recebeste " + U.money(r.amount) + " (código " + r.payment_ref + ")?")) { return; }
            ok.disabled = no.disabled = true;
            P.rpc("admin_confirm_purchase", { p_id: r.id }, function (e2) { if (e2) { alert(e2.message); } load(); loadHist(); });
          });
          no.addEventListener("click", function () {
            if (!ask("Recusar este pagamento? O aluno não recebe acesso.")) { return; }
            ok.disabled = no.disabled = true;
            P.rpc("admin_reject_purchase", { p_id: r.id }, function (e2) { if (e2) { alert(e2.message); } load(); loadHist(); });
          });
          pend.appendChild(row(r, h("div", { "class": "btn-row" }, [ok, no])));
        });
      });
    }
    function loadHist() {
      P.rpc("admin_list_purchases", { p_status: null }, function (er, rows) {
        U.clear(hist);
        if (er) { err(hist, er); return; }
        var n = 0;
        rows.forEach(function (r) {
          if (r.status === "pendente" || n >= 40) { return; } n++;
          var act = null;
          if (r.status === "confirmado") {
            var rv = h("button", { "class": "button small ghost", type: "button", text: "Reembolsar / anular" });
            rv.addEventListener("click", function () {
              if (!ask("Anular esta compra? O aluno perde o acesso e a parte do formador é retirada.")) { return; }
              rv.disabled = true;
              P.rpc("admin_revoke_purchase", { p_id: r.id }, function (e2) { if (e2) { alert(e2.message); } loadHist(); });
            });
            act = rv;
          }
          hist.appendChild(row(r, act));
        });
        if (!n) { hist.appendChild(h("p", { "class": "muted", text: "Sem histórico." })); }
      });
    }
    load(); loadHist();
    timer = setInterval(function () { if (!document.hidden) { load(); } }, 10000);
  }

  /* ---------- Pedidos de formadores ---------- */
  function tPedidos() {
    var l = h("div", { "class": "row-list" }); panel.appendChild(l);
    P.rpc("admin_list_requests", {}, function (er, rows) {
      if (er) { err(l, er); return; }
      if (!rows.length) { l.appendChild(h("p", { "class": "muted", text: "Sem candidaturas." })); return; }
      rows.forEach(function (r) {
        var sel = h("select", { "aria-label": "Estado" });
        [["novo", "Novo"], ["em_analise", "Em análise"], ["aprovado", "Aprovado"], ["recusado", "Recusado"]].forEach(function (o) {
          sel.appendChild(h("option", { value: o[0], text: o[1], selected: r.status === o[0] }));
        });
        var note = h("input", { value: r.admin_note || "", placeholder: "Nota para o formador", maxlength: "500", "aria-label": "Nota" });
        var sv = h("button", { "class": "button primary small", type: "button", text: "Guardar" });
        sv.addEventListener("click", function () {
          sv.disabled = true;
          P.rpc("admin_set_request_status", { p_id: r.id, p_status: sel.value, p_note: note.value }, function (e2) { sv.disabled = false; alert(e2 ? e2.message : "Guardado."); });
        });
        var sample = U.safeUrl(r.sample_url);
        l.appendChild(h("div", { "class": "row-card" }, [
          h("strong", { text: r.title + " (" + (r.kind === "intensivo" ? "intensivo" : "regular") + ")" }),
          h("span", { "class": "muted", text: r.user_name + " · " + r.user_email + " · " + r.contact }),
          h("span", { text: r.description }),
          sample ? h("a", { href: sample, target: "_blank", rel: "noopener", text: "Ver amostra" }) : null,
          h("small", { "class": "muted", text: (r.area || "") + (r.lessons_planned ? " · " + r.lessons_planned + " aulas" : "") + " · " + U.date(r.created_at, true) + (r.user_role === "formador" ? " · já é formador" : "") }),
          h("div", { "class": "inline-form" }, [sel, note, sv])
        ]));
      });
    });
  }

  /* ---------- Papéis ---------- */
  function tPessoas() {
    var email = h("input", { type: "email", placeholder: "E-mail da conta", autocomplete: "off" });
    var role = h("select", {}, [h("option", { value: "formador", text: "Formador" }), h("option", { value: "aluno", text: "Aluno (retirar formador)" }), h("option", { value: "admin", text: "Agência (administrador)" })]);
    var msg = h("p", { "class": "form-error", hidden: true });
    var b = h("button", { "class": "button primary", type: "submit", text: "Aplicar" });
    var f = h("form", { "class": "contact-form", novalidate: true }, [field("E-mail da conta", email), field("Papel", role), msg, b]);
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (role.value === "admin" && !ask("Dar acesso total de agência a esta conta?")) { return; }
      b.disabled = true;
      P.rpc("admin_set_role", { p_email: email.value, p_role: role.value }, function (er) {
        b.disabled = false; msg.hidden = false;
        msg.className = "form-error" + (er ? "" : " ok"); msg.textContent = er ? er.message : "Papel actualizado.";
      });
    });
    panel.appendChild(h("p", { "class": "muted", text: "A pessoa tem de criar primeiro a conta no site. Depois define aqui o papel pelo e-mail." }));
    panel.appendChild(f);
  }

  /* ---------- Cursos e aulas ---------- */
  function tCursos() {
    var list = h("div", { "class": "row-list" });
    panel.appendChild(h("button", { "class": "button primary", type: "button", text: "Novo curso", on: { click: function () { courseForm(null); } } }));
    panel.appendChild(list);
    load();
    function load() {
      P.select("courses", "select=*&order=created_at.desc&limit=200", function (er, rows) {
        U.clear(list);
        if (er) { err(list, er); return; }
        if (!rows.length) { list.appendChild(h("p", { "class": "muted", text: "Ainda não há cursos." })); }
        rows.forEach(function (c) {
          var ed = h("button", { "class": "button small", type: "button", text: "Editar" });
          var ls = h("button", { "class": "button small ghost", type: "button", text: "Aulas" });
          ed.addEventListener("click", function () { courseForm(c); });
          ls.addEventListener("click", function () { lessonsView(c); });
          list.appendChild(h("div", { "class": "row-card" }, [
            h("strong", { text: c.title }),
            h("span", { "class": "muted", text: c.status + " · " + (c.kind === "intensivo" ? "intensivo" : "regular") + " · " + (c.trainer_name ? "formador: " + c.trainer_name : "curso da agência") }),
            h("small", { "class": "muted", text: "/curso.html?c=" + c.slug }),
            h("div", { "class": "btn-row" }, [ed, ls])
          ]));
        });
      });
    }
    function back() { show("cursos"); }

    function courseForm(c) {
      U.clear(panel);
      var isNew = !c;
      var email = h("input", { type: "email", placeholder: "E-mail do formador (vazio = curso da agência)", autocomplete: "off" });
      var slug = h("input", { value: c ? c.slug : "", placeholder: "ex.: edicao-de-video-basico", maxlength: "60", disabled: !isNew });
      var title = h("input", { value: c ? c.title : "", maxlength: "140" });
      var desc = h("textarea", { rows: "4", maxlength: "4000" }); desc.value = c ? c.description : "";
      var kind = h("select", {}, [h("option", { value: "regular", text: "Regular (mensal, anual, vitalício)", selected: !c || c.kind === "regular" }), h("option", { value: "intensivo", text: "Intensivo (compra única)", selected: c && c.kind === "intensivo" })]);
      var status = h("select", {}, [["rascunho", "Rascunho (invisível)"], ["publicado", "Publicado"], ["arquivado", "Arquivado"]].map(function (o) {
        return h("option", { value: o[0], text: o[1], selected: c ? c.status === o[0] : o[0] === "rascunho" });
      }));
      function pv(v) { return v ? String(v) : ""; }
      var pm = h("input", { inputmode: "decimal", value: c ? pv(c.price_mensal) : "" });
      var pa = h("input", { inputmode: "decimal", value: c ? pv(c.price_anual) : "" });
      var pvit = h("input", { inputmode: "decimal", value: c ? pv(c.price_vitalicio) : "" });
      var pu = h("input", { inputmode: "decimal", value: c ? pv(c.price_unico) : "" });
      var msg = h("p", { "class": "form-error", hidden: true, role: "alert" });
      var save = h("button", { "class": "button primary", type: "submit", text: isNew ? "Criar curso" : "Guardar" });
      var f = h("form", { "class": "contact-form", novalidate: true }, [
        h("h3", { text: isNew ? "Novo curso" : "Editar curso" }),
        isNew ? field("Formador (e-mail)", email) : null,
        field("Endereço (slug)", slug), field("Título", title), field("Descrição", desc),
        field("Tipo", kind), field("Estado", status),
        field("Preço mensal (" + (P.cfg.moeda || "MT") + ")", pm), field("Preço anual", pa), field("Preço vitalício", pvit), field("Preço único (intensivo)", pu),
        msg, save,
        h("button", { "class": "button ghost", type: "button", text: "Voltar", on: { click: back } })
      ]);
      f.addEventListener("submit", function (e) {
        e.preventDefault(); save.disabled = true; msg.hidden = true;
        function fim(er) { save.disabled = false; if (er) { msg.textContent = er.message; msg.hidden = false; } else { back(); } }
        var args = { p_title: title.value, p_description: desc.value, p_kind: kind.value, p_pm: num(pm.value), p_pa: num(pa.value), p_pv: num(pvit.value), p_pu: num(pu.value) };
        if (isNew) {
          args.p_trainer_email = email.value; args.p_slug = slug.value;
          P.rpc("admin_create_course", args, function (er, id) {
            if (er) { fim(er); return; }
            if (status.value === "rascunho") { fim(null); return; }
            args = { p_id: id, p_title: title.value, p_description: desc.value, p_kind: kind.value, p_pm: num(pm.value), p_pa: num(pa.value), p_pv: num(pvit.value), p_pu: num(pu.value), p_status: status.value };
            P.rpc("admin_update_course", args, fim);
          });
        } else {
          args.p_id = c.id; args.p_status = status.value;
          P.rpc("admin_update_course", args, fim);
        }
      });
      panel.appendChild(f);
    }

    function lessonsView(c) {
      U.clear(panel);
      panel.appendChild(h("h3", { text: "Aulas: " + c.title }));
      panel.appendChild(h("button", { "class": "button ghost small", type: "button", text: "Voltar", on: { click: back } }));
      var l = h("div", { "class": "row-list" }); panel.appendChild(l);
      var pos = h("input", { inputmode: "numeric", placeholder: "Nº" });
      var mod = h("input", { placeholder: "Módulo (ex.: Módulo 1)", maxlength: "120" });
      var tt = h("input", { placeholder: "Título da aula", maxlength: "160" });
      var url = h("input", { placeholder: "Link do vídeo (YouTube não listado)", maxlength: "500" });
      var msg = h("p", { "class": "form-error", hidden: true, role: "alert" });
      var sv = h("button", { "class": "button primary", type: "submit", text: "Guardar aula" });
      var f = h("form", { "class": "contact-form", novalidate: true }, [
        h("h4", { text: "Adicionar ou alterar aula (mesmo número = substitui)" }),
        field("Número", pos), field("Módulo", mod), field("Título", tt), field("Link do vídeo", url), msg, sv]);
      panel.appendChild(f);
      f.addEventListener("submit", function (e) {
        e.preventDefault(); msg.hidden = true;
        var n = parseInt(pos.value, 10);
        if (!n || n < 1) { msg.textContent = "Indica o número da aula."; msg.hidden = false; return; }
        sv.disabled = true;
        P.rpc("admin_save_lesson", { p_course: c.id, p_position: n, p_module: mod.value, p_title: tt.value, p_url: url.value }, function (er) {
          sv.disabled = false;
          if (er) { msg.textContent = er.message; msg.hidden = false; return; }
          pos.value = String(n + 1); tt.value = ""; url.value = ""; load2();
        });
      });
      function load2() {
        P.select("lessons", "course_id=eq." + c.id + "&select=id,position,module,title&order=position.asc&limit=1000", function (er, ls) {
          if (er) { U.clear(l); err(l, er); return; }
          P.select("lesson_videos", "select=lesson_id,url&limit=1000", function (er2, vs) {
            var map = {}; (vs || []).forEach(function (v) { map[v.lesson_id] = v.url; });
            U.clear(l);
            if (!ls.length) { l.appendChild(h("p", { "class": "muted", text: "Sem aulas." })); }
            ls.forEach(function (x) {
              var del = h("button", { "class": "button small ghost", type: "button", text: "Apagar" });
              var fill = h("button", { "class": "button small ghost", type: "button", text: "Editar" });
              fill.addEventListener("click", function () { pos.value = String(x.position); mod.value = x.module; tt.value = x.title; url.value = map[x.id] || ""; window.scrollTo(0, document.body.scrollHeight); });
              del.addEventListener("click", function () {
                if (!ask("Apagar a aula " + x.position + "? O progresso dos alunos nela também se perde.")) { return; }
                P.rpc("admin_delete_lesson", { p_id: x.id }, function (e3) { if (e3) { alert(e3.message); } load2(); });
              });
              l.appendChild(h("div", { "class": "row-card" }, [
                h("strong", { text: x.position + ". " + x.title }),
                h("small", { "class": "muted", text: (x.module ? x.module + " · " : "") + (map[x.id] ? "vídeo definido" : "sem vídeo") }),
                h("div", { "class": "btn-row" }, [fill, del])]));
            });
          });
        });
      }
      load2();
    }
  }
})();
