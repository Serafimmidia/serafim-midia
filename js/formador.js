/* Painel do formador: compras em tempo quase real (verifica a cada 10 s) */
(function () {
  "use strict";
  var P = window.Platform, U = P.ui, h = U.h, $ = U.$;
  var box = $("formadorBox");
  if (!box) { return; }
  if (!P.configured()) { U.unavailable(box); return; }
  if (!P.requireLogin()) { return; }

  P.profile(function (er, pf) {
    if (er) { U.clear(box); box.appendChild(U.notice("err", er.message)); return; }
    if (pf.role !== "formador" && pf.role !== "admin") {
      U.clear(box);
      box.appendChild(U.notice("info", "Esta área é para formadores aprovados. Se queres publicar um curso, faz a tua candidatura."));
      box.appendChild(h("a", { "class": "button primary", href: "formadores.html#candidatura", text: "Candidatar-me como formador" }));
      mostrarPedidos(); return;
    }
    start();
  });

  var cards, listBox, stamp, errBox;

  function start() {
    U.clear(box);
    errBox = h("div", {});
    cards = h("div", { "class": "stat-grid" });
    stamp = h("small", { "class": "live", text: "A carregar…" });
    listBox = h("div", { "class": "row-list" });
    box.appendChild(errBox);
    box.appendChild(cards);
    box.appendChild(h("div", { "class": "live-head" }, [h("h3", { text: "Compras dos teus cursos" }), h("span", { "class": "live-dot" }), stamp]));
    box.appendChild(listBox);
    box.appendChild(h("h3", { text: "Os teus cursos" }));
    var cl = h("div", { "class": "row-list", id: "meusCursos" }); box.appendChild(cl);
    box.appendChild(h("p", { "class": "muted", text: "Os valores dos pacotes são definidos pela Serafim Mídia. A Serafim Mídia fica com a sua percentagem de cada compra; o resto é teu. Só vês o primeiro nome dos alunos." }));
    refresh(); setInterval(function () { if (!document.hidden) { refresh(); } }, 10000);
    P.select("courses", "trainer_id=eq." + encodeURIComponent(P.userId()) + "&select=title,slug,status,kind&order=created_at.desc", function (e, rows) {
      if (e || !rows || !rows.length) { cl.appendChild(h("p", { "class": "muted", text: "Ainda não tens cursos publicados. A equipa publica-os depois de aprovar a tua candidatura." })); return; }
      rows.forEach(function (c) {
        cl.appendChild(h("a", { "class": "row-card", href: "curso.html?c=" + encodeURIComponent(c.slug) }, [
          h("strong", { text: c.title }), h("span", { "class": "muted", text: (c.kind === "intensivo" ? "Intensivo" : "Regular") + " · " + c.status })]));
      });
    });
    mostrarPedidos();
  }

  function stat(label, value, hl) {
    return h("div", { "class": "stat" + (hl ? " hl" : "") }, [h("small", { text: label }), h("strong", { text: value })]);
  }

  function refresh() {
    P.rpc("trainer_summary", {}, function (er, rows) {
      if (er) { errBox.innerHTML = ""; errBox.appendChild(U.notice("err", er.message)); return; }
      U.clear(errBox);
      var s = (rows && rows[0]) || { confirmed_count: 0, pending_count: 0, earned: 0, paid: 0, balance: 0 };
      U.clear(cards);
      cards.appendChild(stat("Compras confirmadas", String(s.confirmed_count)));
      cards.appendChild(stat("Em verificação", String(s.pending_count)));
      cards.appendChild(stat("Total ganho", U.money(s.earned)));
      cards.appendChild(stat("Já recebido", U.money(s.paid)));
      cards.appendChild(stat("Saldo a receber", U.money(s.balance), true));
    });
    P.rpc("trainer_purchases", {}, function (er, rows) {
      if (er) { return; }
      U.clear(listBox);
      stamp.textContent = "Actualizado às " + U.clock();
      if (!rows || !rows.length) { listBox.appendChild(h("p", { "class": "muted", text: "Ainda não há compras." })); return; }
      rows.forEach(function (r) {
        listBox.appendChild(h("div", { "class": "row-card" }, [
          h("strong", { text: (r.student_name || "Aluno") + " · " + r.course_title }),
          h("span", {}, [U.badge(r.status)]),
          h("span", { "class": "muted", text: (U.PLAN[r.plan] || r.plan) + " · " + U.money(r.amount) + " · tua parte " + U.money(r.trainer_share) }),
          h("small", { "class": "muted", text: U.date(r.created_at, true) })
        ]));
      });
    });
  }

  function mostrarPedidos() {
    P.select("course_requests", "select=title,status,admin_note,created_at&order=created_at.desc&limit=20", function (e, rows) {
      if (e || !rows || !rows.length) { return; }
      var names = { novo: "Recebido", em_analise: "Em análise", aprovado: "Aprovado", recusado: "Recusado" };
      box.appendChild(h("h3", { text: "As tuas candidaturas" }));
      var l = h("div", { "class": "row-list" });
      rows.forEach(function (r) {
        l.appendChild(h("div", { "class": "row-card" }, [h("strong", { text: r.title }),
          h("span", { "class": "badge b-" + (r.status === "aprovado" ? "confirmado" : r.status === "recusado" ? "recusado" : "pendente"), text: names[r.status] || r.status }),
          r.admin_note ? h("small", { "class": "muted", text: r.admin_note }) : null]));
      });
      box.appendChild(l);
    });
  }
})();
