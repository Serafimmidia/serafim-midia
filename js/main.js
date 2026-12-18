/* =========================================================
   SERAFIM MÍDIA | interacções partilhadas entre páginas
   Escrito sem sintaxe recente, para funcionar em telemóveis antigos.
   ========================================================= */
"use strict";

/* ---------- Configuração: troca aqui os teus dados ---------- */
var CONFIG = {
  // Número de WhatsApp com indicativo, sem "+" nem espaços
  whatsapp: "258879373376",
  // Moeda mostrada nos preços (Metical)
  moeda: "MT"
};

document.addEventListener("DOMContentLoaded", function () {
  setupReveal();
  setupMenu();
  setupHeaderShadow();
  setupYear();
  setupProgress();
  setupPrices();
  setupContactForm();
  setupTrainerForm();
});

/* ---------- Pequenas ajudas ---------- */
function trim(s) {
  return String(s).replace(/^\s+|\s+$/g, "");
}

function setFieldError(field, on) {
  var box = field.parentNode;
  if (on) { box.classList.add("has-error"); field.setAttribute("aria-invalid", "true"); }
  else { box.classList.remove("has-error"); field.removeAttribute("aria-invalid"); }
}

function openWhatsApp(text) {
  window.location.href = "https://wa.me/" + CONFIG.whatsapp + "?text=" + encodeURIComponent(text);
}

/* ---------- Animação de entrada ao rolar ---------- */
function setupReveal() {
  var items = document.querySelectorAll(".reveal");
  if (!items.length || !("IntersectionObserver" in window)) return; // sem suporte: tudo visível

  document.documentElement.className += " js";

  var observer = new IntersectionObserver(function (entries) {
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].isIntersecting) {
        entries[i].target.classList.add("visible");
        observer.unobserve(entries[i].target);
      }
    }
  }, { threshold: 0.1 });

  for (var i = 0; i < items.length; i++) observer.observe(items[i]);
}

/* ---------- Menu do telemóvel ---------- */
function setupMenu() {
  var toggle = document.getElementById("menuToggle");
  var nav = document.getElementById("mainNav");
  if (!toggle || !nav) return;

  function setOpen(open) {
    if (open) nav.classList.add("open"); else nav.classList.remove("open");
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
  }

  toggle.addEventListener("click", function () {
    setOpen(toggle.getAttribute("aria-expanded") !== "true");
  });

  var links = nav.getElementsByTagName("a");
  for (var i = 0; i < links.length; i++) {
    links[i].addEventListener("click", function () { setOpen(false); });
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" || e.keyCode === 27) setOpen(false);
  });

  document.addEventListener("click", function (e) {
    if (!nav.contains(e.target) && !toggle.contains(e.target)) setOpen(false);
  });

  window.addEventListener("resize", function () {
    if (window.innerWidth > 1020) setOpen(false);
  });
}

/* ---------- Sombra no cabeçalho ao rolar ---------- */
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

/* ---------- Ano no rodapé ---------- */
function setupYear() {
  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
}

/* =========================================================
   PROGRESSO DO ALUNO
   Guardado só neste telemóvel (localStorage), sem conta.
   Estrutura: { "curso-xxx.html": ["m1-a1", "m1-a2", ...] }
   ========================================================= */
var PROGRESS_KEY = "serafim-progresso";

function loadProgress() {
  try {
    var raw = localStorage.getItem(PROGRESS_KEY);
    var obj = raw ? JSON.parse(raw) : {};
    return obj && typeof obj === "object" ? obj : {};
  } catch (e) { return {}; }
}

function saveProgress(obj) {
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(obj)); } catch (e) {}
}

function setupProgress() {
  var data = loadProgress();

  /* Barras pequenas nos cartões de curso (Início e página Cursos) */
  function updateCards() {
    var cards = document.querySelectorAll("[data-progress-for]");
    for (var i = 0; i < cards.length; i++) {
      var key = cards[i].getAttribute("data-progress-for");
      var total = parseInt(cards[i].getAttribute("data-total"), 10) || 1;
      var done = Math.min((data[key] || []).length, total);
      var pct = Math.round((done / total) * 100);
      var bar = cards[i].querySelector(".progress-bar i");
      var label = cards[i].querySelector("small");
      if (bar) bar.style.width = pct + "%";
      if (label) label.textContent = done + " de " + total + " aulas concluídas";
    }
  }

  updateCards();

  /* Página de um curso: barra grande + botão "Concluir" em cada aula */
  var box = document.querySelector(".progress-box[data-course]");
  if (!box) return;

  var course = box.getAttribute("data-course");
  var rows = document.querySelectorAll(".lesson[data-lesson]");
  var barBox = box.querySelector(".progress-bar");
  var bar = barBox.querySelector("i");
  var text = box.querySelector(".progress-text");
  var msg = box.querySelector(".progress-msg");
  var reset = box.querySelector(".progress-reset");
  var buttons = [];

  function render() {
    var ids = data[course] || [];
    var done = 0;
    var i, j;

    for (i = 0; i < rows.length; i++) {
      var isDone = ids.indexOf(rows[i].getAttribute("data-lesson")) !== -1;
      if (isDone) done++;
      if (isDone) rows[i].classList.add("done"); else rows[i].classList.remove("done");
    }

    for (j = 0; j < buttons.length; j++) {
      var on = ids.indexOf(buttons[j].getAttribute("data-id")) !== -1;
      buttons[j].setAttribute("aria-pressed", on ? "true" : "false");
      buttons[j].lastChild.textContent = on ? "Concluída" : "Concluir";
    }

    /* contagem por módulo */
    var modules = document.querySelectorAll(".module");
    for (i = 0; i < modules.length; i++) {
      var lessons = modules[i].querySelectorAll(".lesson[data-lesson]");
      var count = modules[i].querySelector(".module-count");
      var n = 0;
      for (j = 0; j < lessons.length; j++) {
        if (ids.indexOf(lessons[j].getAttribute("data-lesson")) !== -1) n++;
      }
      if (count) count.textContent = n + "/" + lessons.length;
    }

    var total = rows.length || 1;
    var pct = Math.round((done / total) * 100);
    bar.style.width = pct + "%";
    barBox.setAttribute("aria-valuenow", String(pct));
    text.textContent = done + " de " + rows.length + " aulas concluídas (" + pct + "%)";
    msg.hidden = done !== rows.length;
    reset.hidden = done === 0;
    updateCards();
  }

  function toggleLesson(id) {
    data = loadProgress();
    var list = data[course] || [];
    var idx = list.indexOf(id);
    if (idx === -1) list.push(id); else list.splice(idx, 1);
    data[course] = list;
    saveProgress(data);
    render();
  }

  /* o botão só aparece nas aulas já publicadas (as que têm "Ver aula") */
  for (var i = 0; i < rows.length; i++) {
    if (!rows[i].querySelector(".lesson-status.ready")) continue;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "done-btn";
    btn.setAttribute("data-id", rows[i].getAttribute("data-lesson"));
    btn.innerHTML = '<svg class="icon" aria-hidden="true" focusable="false"><use href="#i-check"/></svg><span>Concluir</span>';
    btn.addEventListener("click", function () { toggleLesson(this.getAttribute("data-id")); });
    rows[i].appendChild(btn);
    buttons.push(btn);
  }

  reset.addEventListener("click", function () {
    if (window.confirm("Recomeçar o progresso deste curso?")) {
      data = loadProgress();
      data[course] = [];
      saveProgress(data);
      render();
    }
  });

  render();
}

/* =========================================================
   PREÇOS
   Em qualquer página, um elemento com data-valor="1500" passa a
   mostrar "1 500 MT". Sem valor, mostra "Preço a definir".
   Só a agência altera estes valores (no código da página).
   ========================================================= */
function setupPrices() {
  var els = document.querySelectorAll("[data-valor]");
  for (var i = 0; i < els.length; i++) {
    var raw = trim(els[i].getAttribute("data-valor"));
    var n = parseFloat(raw.replace(",", "."));
    if (!raw || isNaN(n)) {
      els[i].textContent = "Preço a definir";
    } else {
      var txt = String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
      els[i].textContent = txt + " " + CONFIG.moeda;
    }
  }
}

/* ---------- Formulário de contacto: abre o WhatsApp com a mensagem pronta ---------- */
function setupContactForm() {
  var form = document.getElementById("contactForm");
  if (!form) return;

  var select = document.getElementById("servico");
  var errorBox = document.getElementById("formError");

  // Pré-selecciona o serviço vindo do link (contacto.html?servico=...)
  try {
    var param = new URLSearchParams(window.location.search).get("servico");
    if (param && select) {
      var wanted = param.toLowerCase();
      for (var i = 0; i < select.options.length; i++) {
        var label = select.options[i].text.toLowerCase();
        if (label.indexOf(wanted) !== -1 || wanted.indexOf(label) !== -1) {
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
      errorBox.textContent = "Preenche o teu nome e a mensagem antes de continuar.";
      errorBox.hidden = false;
      (!name ? nome : mensagem).focus();
      return;
    }
    errorBox.hidden = true;

    openWhatsApp("Olá, Serafim Mídia! Sou " + name + ".\nServiço: " + service + "\n\n" + message);
  });
}

/* ---------- Candidatura de formadores: abre o WhatsApp com os dados ---------- */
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
      errorBox.textContent = "Preenche o nome, o contacto, o título e a descrição do curso.";
      errorBox.hidden = false;
      firstBad.focus();
      return;
    }
    errorBox.hidden = true;

    var PL = window.Platform;
    if (PL && PL.configured() && PL.session()) {
      var btn = form.querySelector("button[type=submit]");
      if (btn) btn.disabled = true;
      PL.rpc("submit_course_request", {
        p_area: f.area.value, p_title: trim(f.titulo.value),
        p_kind: f.tipo.value === "Curso intensivo" ? "intensivo" : "regular",
        p_lessons: parseInt(f.aulas.value, 10) || null, p_sample: trim(f.amostra.value),
        p_description: trim(f.descricao.value),
        p_contact: trim(f.contacto.value)
      }, function (er) {
        if (btn) btn.disabled = false;
        errorBox.hidden = false;
        if (er) { errorBox.className = "form-error"; errorBox.textContent = er.message; return; }
        errorBox.className = "form-error ok";
        errorBox.textContent = "Candidatura enviada! A equipa vai analisar e falar contigo. Vês o estado no painel do formador.";
        form.reset();
      });
      return;
    }

    var lines = [
      "Olá, Serafim Mídia! Quero candidatar-me como formador.",
      "",
      "Nome: " + trim(f.nome.value),
      "Contacto: " + trim(f.contacto.value),
      "Área: " + f.area.value,
      "Título do curso: " + trim(f.titulo.value),
      "Tipo: " + f.tipo.value
    ];
    if (trim(f.aulas.value)) lines.push("Aulas previstas: " + trim(f.aulas.value));
    if (trim(f.amostra.value)) lines.push("Amostra: " + trim(f.amostra.value));
    lines.push("", "Descrição:", trim(f.descricao.value));

    openWhatsApp(lines.join("\n"));
  });
}
