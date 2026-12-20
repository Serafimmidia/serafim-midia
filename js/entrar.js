/* Página de entrada / criar conta */
(function () {
  "use strict";
  var P = window.Platform, U = P.ui, $ = U.$;
  var box = $("authBox");
  if (!box) { return; }
  if (!P.configured()) { U.unavailable(box); return; }

  var params = {};
  location.search.replace(/^\?/, "").split("&").forEach(function (kv) {
    var i = kv.indexOf("="); if (i > 0) { params[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); }
  });
  var next = P.safeNext(params.next);
  if (P.session()) { location.replace(next); return; }

  var mode = params.modo === "criar" ? "criar" : "entrar";
  var form = $("authForm"), err = $("authError"), btn = $("authSubmit"), busy = false;

  function showErr(t, ok) { err.textContent = t || ""; err.hidden = !t; err.className = "form-error" + (ok ? " ok" : ""); }
  function render() {
    var criar = mode === "criar";
    $("tabEntrar").className = "tab" + (criar ? "" : " on");
    $("tabCriar").className = "tab" + (criar ? " on" : "");
    $("tabEntrar").setAttribute("aria-selected", criar ? "false" : "true");
    $("tabCriar").setAttribute("aria-selected", criar ? "true" : "false");
    $("fieldsCriar").style.display = criar ? "block" : "none";
    $("fieldsTermos").style.display = criar ? "block" : "none";
    $("authPass").setAttribute("autocomplete", criar ? "new-password" : "current-password");
    btn.textContent = criar ? "Criar conta" : "Entrar";
    showErr("");
  }
  $("tabEntrar").addEventListener("click", function () { mode = "entrar"; render(); });
  $("tabCriar").addEventListener("click", function () { mode = "criar"; render(); });
  render();

  /* ---------- recuperar palavra-passe ---------- */
  var forgot = document.createElement("button");
  forgot.type = "button";
  forgot.className = "button ghost small";
  forgot.textContent = "Esqueci-me da palavra-passe";

  var recoveryMsg = document.createElement("p");
  recoveryMsg.className = "form-error";
  recoveryMsg.hidden = true;

  form.parentNode.insertBefore(forgot, form.nextSibling);
  form.parentNode.insertBefore(recoveryMsg, forgot.nextSibling);

  forgot.addEventListener("click", function () {
    var email = $("authEmail").value.replace(/^\s+|\s+$/g, "").toLowerCase();

    recoveryMsg.hidden = false;
    recoveryMsg.className = "form-error";

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      recoveryMsg.textContent = "Introduz primeiro o teu e-mail no campo de e-mail.";
      return;
    }

    forgot.disabled = true;
    forgot.textContent = "A enviar...";
    recoveryMsg.textContent = "";

    P.recoverPassword(
      email,
      "https://serafimmidia.github.io/serafim-midia/redefinir-senha.html",
      function (er) {
        forgot.disabled = false;
        forgot.textContent = "Esqueci-me da palavra-passe";

        if (er) {
          recoveryMsg.textContent = er.message;
          return;
        }

        recoveryMsg.className = "form-error ok";
        recoveryMsg.textContent =
          "Se existir uma conta com esse e-mail, receberás uma mensagem com o link de recuperação. Verifica também o spam.";
      }
    );
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (busy) { return; }
    var email = $("authEmail").value.replace(/^\s+|\s+$/g, "").toLowerCase();
    var pass = $("authPass").value;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { showErr("Escreve um e-mail válido."); return; }
    if (pass.length < 6) { showErr("A palavra-passe deve ter pelo menos 6 caracteres."); return; }
    busy = true; btn.disabled = true; showErr("");
    function fim(er) { busy = false; btn.disabled = false; if (er) { showErr(er.message); } }
    if (mode === "entrar") {
      P.signIn(email, pass, function (er) { if (er) { fim(er); return; } location.href = next; });
      return;
    }
    var nome = $("authNome").value.replace(/^\s+|\s+$/g, "");
    var tel = $("authTel").value.replace(/^\s+|\s+$/g, "");
    if (nome.length < 2) { fim({ message: "Escreve o teu nome." }); return; }
    if (!$("authTermos").checked) { fim({ message: "Para criar conta tens de aceitar os termos." }); return; }
    P.signUp(email, pass, nome, tel, function (er, r) {
      if (er) { fim(er); return; }
      if (r.logged) { location.href = next; return; }
      fim(null);
      showErr("Conta criada. Enviámos um e-mail de confirmação: abre-o e depois volta aqui para entrar.", true);
      mode = "entrar"; $("tabEntrar").className = "tab on"; $("tabCriar").className = "tab";
      $("fieldsCriar").style.display = "none"; btn.textContent = "Entrar"; $("fieldsTermos").style.display = "none";
    });
  });
})();
