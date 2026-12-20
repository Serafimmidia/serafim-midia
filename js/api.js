/* Plataforma Serafim Mídia: cliente simples para o Supabase (ES5, sem bibliotecas). */
(function () {
  "use strict";
  var CFG = window.SERAFIM_CONFIG || {};
  var KEY = "serafim-sessao";
  var P = {};
  window.Platform = P;

  P.cfg = CFG;
  P.configured = function () {
    return !!(CFG.supabaseUrl && CFG.supabaseKey && /^https:\/\//.test(CFG.supabaseUrl));
  };
  function base() { return String(CFG.supabaseUrl).replace(/\/+$/, ""); }

  /* ---------- sessão ---------- */
  var sess = null;
  try { sess = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { sess = null; }
  function save(s) {
    sess = s;
    try { if (s) { localStorage.setItem(KEY, JSON.stringify(s)); } else { localStorage.removeItem(KEY); } } catch (e) {}
  }
  P.session = function () { return sess && sess.access_token ? sess : null; };
  P.userId = function () { return sess && sess.user ? sess.user.id : null; };
  P.email = function () { return sess && sess.user ? sess.user.email : ""; };

  function fromAuth(j) {
    var exp = j.expires_at ? j.expires_at : Math.floor(Date.now() / 1000) + (j.expires_in || 3600);
    return { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: exp,
             user: { id: j.user && j.user.id, email: j.user && j.user.email } };
  }

  /* ---------- mensagens de erro em português ---------- */
  function friendly(status, body) {
    var j = null, msg = "";
    try { j = JSON.parse(body); } catch (e) { j = null; }
    if (status === 0) { return "Sem ligação à internet. Tenta outra vez."; }
    if (j) { msg = j.message || j.msg || j.error_description || j.error || ""; }
    var m = String(msg);
    if (j && j.code === "P0001") { return m; }
    if (/invalid login credentials/i.test(m)) { return "E-mail ou palavra-passe incorrectos."; }
    if (/already registered|already been registered/i.test(m)) { return "Já existe uma conta com este e-mail."; }
    if (/email not confirmed/i.test(m)) { return "Confirma primeiro o teu e-mail (vê a caixa de entrada e o spam)."; }
    if (/at least \d+ characters|weak password|password should/i.test(m)) { return "A palavra-passe deve ter pelo menos 6 caracteres."; }
    if (/valid email|invalid email|unable to validate email/i.test(m)) { return "Escreve um e-mail válido."; }
    if (/rate limit|too many/i.test(m)) { return "Muitas tentativas. Espera um pouco e tenta outra vez."; }
    if (/jwt expired|invalid jwt|jwt/i.test(m)) { return "A sessão expirou. Entra outra vez."; }
    if (status === 401 || status === 403) { return "Não tens permissão para isto. Entra na tua conta."; }
    if (status >= 500) { return "O servidor está com problemas. Tenta mais tarde."; }
    return "Não foi possível concluir. Tenta outra vez.";
  }

  /* ---------- pedidos (XMLHttpRequest, para WebViews antigas) ---------- */
  function xhr(method, path, body, token, cb) {
    var r = new XMLHttpRequest();
    r.open(method, base() + path, true);
    r.setRequestHeader("apikey", CFG.supabaseKey);
    r.setRequestHeader("Content-Type", "application/json");
    if (token) { r.setRequestHeader("Authorization", "Bearer " + token); }
    else if (/^eyJ/.test(CFG.supabaseKey)) { r.setRequestHeader("Authorization", "Bearer " + CFG.supabaseKey); }
    r.timeout = 25000;
    var done = false;
    function end(err, data) { if (!done) { done = true; cb(err, data); } }
    r.onload = function () {
      var txt = r.responseText || "";
      if (r.status >= 200 && r.status < 300) {
        var d = null;
        if (txt) { try { d = JSON.parse(txt); } catch (e) { d = null; } }
        end(null, d);
      } else {
        end({
  status: r.status,
  message: friendly(r.status, txt),
  details: txt
}, null);
      }
    };
    r.onerror = function () { end({ status: 0, message: friendly(0, "") }, null); };
    r.ontimeout = r.onerror;
    r.send(body == null ? null : JSON.stringify(body));
  }

  var refreshing = null;
  function withToken(cb) {
    if (!sess) { cb(null, null); return; }
    var now = Math.floor(Date.now() / 1000);
    if (sess.expires_at - now > 60) { cb(null, sess.access_token); return; }
    if (refreshing) { refreshing.push(cb); return; }
    refreshing = [cb];
    xhr("POST", "/auth/v1/token?grant_type=refresh_token", { refresh_token: sess.refresh_token }, null, function (err, d) {
      var waiting = refreshing; refreshing = null;
      var i;
      if (err || !d || !d.access_token) {
        if (!err || err.status !== 0) { save(null); }
        for (i = 0; i < waiting.length; i++) { waiting[i](err || { status: 401, message: "A sessão expirou. Entra outra vez." }, null); }
        return;
      }
      save(fromAuth(d));
      for (i = 0; i < waiting.length; i++) { waiting[i](null, sess.access_token); }
    });
  }

  function request(method, path, body, cb) {
    withToken(function (err, token) {
      if (err) { cb(err, null); return; }
      xhr(method, path, body, token, cb);
    });
  }

  P.select = function (table, query, cb) { request("GET", "/rest/v1/" + table + (query ? "?" + query : ""), null, cb); };
  P.rpc = function (fn, args, cb) { request("POST", "/rest/v1/rpc/" + fn, args || {}, cb); };

  /* ---------- conta ---------- */
  P.signUp = function (email, password, nome, telefone, cb) {
    xhr("POST", "/auth/v1/signup", { email: email, password: password, data: { nome: nome, telefone: telefone } }, null, function (err, d) {
      if (err) { cb(err, null); return; }
      if (d && d.access_token) { save(fromAuth(d)); cb(null, { logged: true }); }
      else { cb(null, { logged: false }); }
    });
  };
  P.signIn = function (email, password, cb) {
    xhr("POST", "/auth/v1/token?grant_type=password", { email: email, password: password }, null, function (err, d) {
      if (err) { cb(err, null); return; }
      if (!d || !d.access_token) { cb({ status: 0, message: "Não foi possível entrar." }, null); return; }
      save(fromAuth(d)); cb(null, true);
    });
  };

  /* ---------- recuperação da palavra-passe ---------- */
  P.recoverPassword = function (email, redirectTo, cb) {
    var path = "/auth/v1/recover?redirect_to=" +
      encodeURIComponent(redirectTo);

    xhr("POST", path, { email: email }, null, function (err) {
      if (err) {
        cb(err);
        return;
      }
      cb(null);
    });
  };

  P.updatePassword = function (password, cb) {
    var hash = location.hash.replace(/^#/, "");
    var params = {};

    hash.split("&").forEach(function (part) {
      var i = part.indexOf("=");
      if (i < 0) return;

      var key = part.slice(0, i);
      var value = part.slice(i + 1);

      try {
        params[key] = decodeURIComponent(value.replace(/\+/g, " "));
      } catch (e) {
        params[key] = value;
      }
    });

    if (params.error) {
      cb({
        message: params.error_description ||
          "O link de recuperação é inválido ou expirou."
      });
      return;
    }

    if (!params.access_token || params.type !== "recovery") {
      cb({
        message: "Link de recuperação inválido ou expirado. Solicita outro e-mail."
      });
      return;
    }

    xhr("PUT", "/auth/v1/user", {
      password: password
    }, params.access_token, function (err) {
      if (err) {
        cb(err);
        return;
      }

      cb(null);
    });
  };

  
  P.signOut = function (cb) {
    var tok = sess && sess.access_token;
    save(null); profileCache = null;
    if (tok) { xhr("POST", "/auth/v1/logout", {}, tok, function () { if (cb) { cb(); } }); }
    else if (cb) { cb(); }
  };

  var profileCache = null;
  P.profile = function (cb) {
    if (profileCache) { cb(null, profileCache); return; }
    var id = P.userId();
    if (!id) { cb({ status: 401, message: "Precisas de iniciar sessão." }, null); return; }
    P.select("profiles", "id=eq." + encodeURIComponent(id) + "&select=id,role,nome,telefone", function (err, rows) {
      if (err) { cb(err, null); return; }
      if (!rows || !rows.length) { cb({ status: 404, message: "Perfil não encontrado." }, null); return; }
      profileCache = rows[0]; cb(null, profileCache);
    });
  };
  P.clearProfile = function () { profileCache = null; };

  /* Garante sessão; senão manda para a página de entrada e volta depois */
  P.requireLogin = function () {
    if (P.session()) { return true; }
    var next = location.pathname.split("/").pop() + location.search;
    location.href = "entrar.html?next=" + encodeURIComponent(next);
    return false;
  };
  /* só aceita endereços internos simples (evita redireccionamentos para outros sites) */
  P.safeNext = function (n) {
    n = String(n || "");
    return /^[a-z0-9-]+\.html(\?[a-zA-Z0-9=&_.%-]*)?$/.test(n) ? n : "conta.html";
  };

  /* ---------- utilitários de interface ---------- */
  var U = P.ui = {};
  U.h = function (tag, attrs, kids) {
    var el = document.createElement(tag), k;
    if (attrs) {
      for (k in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k)) { continue; }
        var v = attrs[k];
        if (v === null || v === undefined || v === false) { continue; }
        if (k === "text") { el.appendChild(document.createTextNode(String(v))); }
        else if (k === "class") { el.className = v; }
        else if (k === "on") { var ev; for (ev in v) { if (Object.prototype.hasOwnProperty.call(v, ev)) { el.addEventListener(ev, v[ev]); } } }
        else { el.setAttribute(k, v === true ? "" : String(v)); }
      }
    }
    if (kids) {
      if (!kids.length && kids.nodeType) { kids = [kids]; }
      for (var i = 0; i < kids.length; i++) {
        var c = kids[i];
        if (c === null || c === undefined || c === false) { continue; }
        el.appendChild(typeof c === "object" ? c : document.createTextNode(String(c)));
      }
    }
    return el;
  };
  U.clear = function (el) { while (el.firstChild) { el.removeChild(el.firstChild); } };
  U.$ = function (id) { return document.getElementById(id); };
  U.money = function (n) {
    var x = Number(n);
    if (isNaN(x)) { return ""; }
    var s = (Math.round(x * 100) / 100).toFixed(2);
    if (/\.00$/.test(s)) { s = s.slice(0, -3); }
    var parts = s.split("."), ip = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    return ip + (parts[1] ? "," + parts[1] : "") + " " + (CFG.moeda || "MT");
  };
  function p2(n) { return n < 10 ? "0" + n : String(n); }
  U.date = function (iso, withTime) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) { return ""; }
    var s = p2(d.getDate()) + "/" + p2(d.getMonth() + 1) + "/" + d.getFullYear();
    if (withTime) { s += " " + p2(d.getHours()) + ":" + p2(d.getMinutes()); }
    return s;
  };
  U.clock = function () { var d = new Date(); return p2(d.getHours()) + ":" + p2(d.getMinutes()) + ":" + p2(d.getSeconds()); };
  U.safeUrl = function (u) { return /^https?:\/\//i.test(String(u || "")) ? String(u) : ""; };
  U.PLAN = { mensal: "Mensal", anual: "Anual", vitalicio: "Vitalício", unico: "Compra única" };
  U.STATUS = { pendente: "Em verificação", confirmado: "Confirmado", recusado: "Recusado", reembolsado: "Reembolsado" };
  U.badge = function (status) {
    return U.h("span", { "class": "badge b-" + status, text: U.STATUS[status] || status });
  };
  U.notice = function (kind, text) { return U.h("p", { "class": "notice n-" + kind, role: kind === "err" ? "alert" : "status", text: text }); };
  U.unavailable = function (box) {
    U.clear(box);
    box.appendChild(U.notice("info", "A plataforma de contas e compras ainda não está activada neste site."));
  };

  /* ---------- botão da conta no cabeçalho ---------- */
  function setupAccountButton() {
    var a = document.getElementById("accountBtn");
    if (!a) { return; }
    if (!P.configured()) { a.style.display = "none"; return; }
    a.style.display = "inline-block";
    var logged = !!P.session();
    a.setAttribute("href", logged ? "conta.html" : "entrar.html");
    a.setAttribute("aria-label", logged ? "A minha conta" : "Entrar");
    var t = a.querySelector(".account-text");
    if (t) { t.textContent = logged ? "Conta" : "Entrar"; }
  }
  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", setupAccountButton); }
  else { setupAccountButton(); }
})();
