
/* Recuperação da palavra-passe — SERAFIM MÍDIA */
(function () {
  "use strict";

  var P = window.Platform;
  var form = document.getElementById("resetForm");
  var msg = document.getElementById("resetMessage");
  var btn = document.getElementById("resetButton");

  if (!form || !P) return;

  function showMessage(text, success) {
    msg.textContent = text;
    msg.hidden = false;
    msg.className = success ? "form-error ok" : "form-error";
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();

    var password = document.getElementById("newPassword").value;
    var confirmPassword = document.getElementById("confirmPassword").value;

    msg.hidden = true;

    if (password.length < 6) {
      showMessage("A palavra-passe deve ter pelo menos 6 caracteres.");
      return;
    }

    if (password !== confirmPassword) {
      showMessage("As palavras-passe não coincidem.");
      return;
    }

    if (!P.configured()) {
      showMessage("A plataforma não está configurada.");
      return;
    }

    btn.disabled = true;
    btn.textContent = "A guardar...";

    P.updatePassword(password, function (err) {
      btn.disabled = false;
      btn.textContent = "Guardar nova palavra-passe";

      if (err) {
        showMessage(err.message ||
          "Não foi possível alterar a palavra-passe.");
        return;
      }

      showMessage(
        "Palavra-passe alterada com sucesso! Já podes entrar com a nova palavra-passe.",
        true
      );

      form.querySelectorAll("input").forEach(function (input) {
        input.disabled = true;
      });

      btn.disabled = true;
      btn.textContent = "Palavra-passe guardada";

      var link = document.createElement("a");
      link.href = "entrar.html";
      link.className = "button primary";
      link.textContent = "Entrar na minha conta";

      form.appendChild(link);
    });
  });
})();
