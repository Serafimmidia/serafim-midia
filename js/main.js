/* =========================================================
   SERAFIM MÍDIA | Interacções partilhadas entre páginas
   Compatível com telemóveis antigos e Supabase V10.
   ========================================================= */
"use strict";

var CONFIG = {
  whatsapp: "258879373376",
  moeda: "MT"
};

document.addEventListener("DOMContentLoaded", function () {
  setupReveal();
  setupMenu();
  setupHeaderShadow();
  setupYear();
  setupPrices();
  setupContactForm();
  setupTrainerForm();
});

/* ---------- Pequenas ajudas ---------- */
function trim(s) {
  return String(s || "").replace(/^\s+|\s+$/g, "");
}

function setFieldError(field, on) {
  if (!field || !field.parentNode) return;
  if (on) {
    field.parentNode.classList.add("has-error");
    field.setAttribute("aria-invalid", "true");
  } else {
    field.parentNode.classList.remove("has-error");
    field.removeAttribute("aria-invalid");
  }
}

function openWhatsApp(text) {
  window.location.href = "https://wa.me/" +
    CONFIG.whatsapp + "?text=" + encodeURIComponent(text);
}

/* ---------- Animações ---------- */
function setupReveal() {
  var items = document.querySelectorAll(".reveal");
  if (!items.length || !("IntersectionObserver" in window)) return;

  document.documentElement.className += " js";

  var observer = new IntersectionObserver(function (entries) {
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].isIntersecting) {
        entries[i].target.classList.add("visible");
        observer.unobserve(entries[i].target);
      }
    }
  }, { threshold: 0.1 });

  for (var j = 0; j < items.length; j++) {
    observer.observe(items[j]);
  }
}

/* ---------- Menu móvel ---------- */
function setupMenu() {
  var toggle = document.getElementById("menuToggle");
  var nav = document.getElementById("mainNav");
  if (!toggle || !nav) return;

  function setOpen(open) {
    if (open) nav.classList.add("open");
    else nav.classList.remove("open");

    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
  }

  toggle.addEventListener("click", function () {
    setOpen(toggle.getAttribute("aria-expanded") !== "true");
  });

  var links = nav.getElementsByTagName("a");
  for (var i = 0; i < links.length; i++) {
    links[i].addEventListener("click", function () {
      setOpen(false);
    });
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" || e.keyCode === 27) setOpen(false);
  });

  document.addEventListener("click", function (e) {
    if (!nav.contains(e.target) && !toggle.contains(e.target)) {
      setOpen(false);
    }
  });

  window.addEventListener("resize", function () {
    if (window.innerWidth > 1020) setOpen(false);
  });
}

/* ---------- Cabeçalho ---------- */
function setupHeaderShadow() {
  var header = document.getElementById("header");
  if (!header) return;

  function update() {
    if (window.pageYOffset > 10) header.classList.add("scrolled");
    else header.classList.remove("scrolled");
  }

  update();
  window.addEventListener("scroll", update, false);
}

/* ---------- Ano do rodapé ---------- */
function setupYear() {
  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
}

/* ---------- Preços de serviços ---------- */
function setupPrices() {
  var els = document.querySelectorAll("[data-valor]");

  for (var i = 0; i < els.length; i++) {
    var raw = trim(els[i].getAttribute("data-valor"));
    var n = parseFloat(raw.replace(",", "."));

    if (!raw || isNaN(n)) {
      els[i].textContent = "Preço a definir";
    } else {
      var txt = String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
      els[i].textContent = txt + " " + CONFIG.moeda;
    }
  }
}

/* ---------- Formulário de contacto ---------- */
function setupContactForm() {
  var form = document.getElementById("contactForm");
  if (!form) return;

  var select = document.getElementById("servico");
  var errorBox = document.getElementById("formError");

  try {
    var params = new URLSearchParams(window.location.search);
    var param = params.get("servico");

    if (param && select) {
      var wanted = param.toLowerCase();

      for (var i = 0; i < select.options.length; i++) {
        var label = select.options[i].text.toLowerCase();

        if (label.indexOf(wanted) !== -1 ||
            wanted.indexOf(label) !== -1) {
          select.selectedIndex = i;
          break;
        }
      }
    }
  } catch (e) {}

  form.addEventListener("submit", function (e) {
    e.preventDefault();

    var nome = form.elements.nome;
    var mensagem = form.elements.mensagem;
    var name = trim(nome.value);
    var message = trim(mensagem.value);
    var service = form.elements.servico.value;

    setFieldError(nome, !name);
    setFieldError(mensagem, !message);

    if (!name || !message) {
      if (errorBox) {
        errorBox.textContent =
          "Preenche o teu nome e a mensagem antes de continuar.";
        errorBox.hidden = false;
      }
      (!name ? nome : mensagem).focus();
      return;
    }

    if (errorBox) errorBox.hidden = true;

    openWhatsApp(
      "Olá, Serafim Mídia! Sou " + name +
      ".\nServiço: " + service + "\n\n" + message
    );
  });
}

/* =========================================================
   CANDIDATURA DE FORMADORES | Supabase V10

   A função submit_course_request recebe:
   p_area, p_title, p_description, p_sample_url, p_contact.

   Tipo e número de aulas são guardados na descrição.
   ========================================================= */
function setupTrainerForm() {
  var form = document.getElementById("trainerForm");
  if (!form) return;

  var errorBox = document.getElementById("trainerError");

  form.addEventListener("submit", function (e) {
    e.preventDefault();

    var f = form.elements;
    var required = [f.nome, f.contacto, f.titulo, f.descricao];
    var firstBad = null;

    for (var i = 0; i < required.length; i++) {
      var empty = !trim(required[i].value);
      setFieldError(required[i], empty);
      if (empty && !firstBad) firstBad = required[i];
    }

    if (firstBad) {
      if (errorBox) {
        errorBox.className = "form-error";
        errorBox.textContent =
          "Preenche o nome, contacto, título e descrição do curso.";
        errorBox.hidden = false;
      }
      firstBad.focus();
      return;
    }

    if (errorBox) errorBox.hidden = true;

    var nome = trim(f.nome.value);
    var contacto = trim(f.contacto.value);
    var area = trim(f.area.value);
    var titulo = trim(f.titulo.value);
    var tipo = trim(f.tipo.value);
    var aulas = trim(f.aulas.value);
    var amostra = trim(f.amostra.value);
    var descricao = trim(f.descricao.value);

    var descricaoCompleta =
      "Nome do formador: " + nome +
      "\nTipo de curso: " + tipo +
      (aulas ? "\nNúmero de aulas previstas: " + aulas : "") +
      "\n\nDescrição do curso:\n" + descricao;

    var PL = window.Platform;

    if (PL && PL.configured() && PL.session()) {
      var btn = form.querySelector("button[type=submit]");
      if (btn) btn.disabled = true;

      PL.rpc("submit_course_request", {
        p_area: area,
        p_title: titulo,
        p_description: descricaoCompleta,
        p_sample_url: amostra,
        p_contact: contacto
      }, function (er) {
        if (btn) btn.disabled = false;

        if (er) {
          if (errorBox) {
            errorBox.className = "form-error";
            errorBox.textContent = er.message ||
              "Não foi possível enviar a candidatura.";
            errorBox.hidden = false;
          }
          return;
        }

        if (errorBox) {
          errorBox.className = "form-error ok";
          errorBox.textContent =
            "Candidatura enviada! A equipa vai analisar a proposta. " +
            "Poderás acompanhar o estado no painel do formador.";
          errorBox.hidden = false;
        }

        form.reset();
      });

      return;
    }

    /* Sem sessão: encaminha a candidatura para o WhatsApp. */
    var lines = [
      "Olá, Serafim Mídia! Quero candidatar-me como formador.",
      "",
      "Nome: " + nome,
      "Contacto: " + contacto,
      "Área: " + area,
      "Título do curso: " + titulo,
      "Tipo: " + tipo
    ];

    if (aulas) lines.push("Aulas previstas: " + aulas);
    if (amostra) lines.push("Amostra: " + amostra);

    lines.push("", "Descrição:", descricao);

    openWhatsApp(lines.join("\n"));
  });
}
