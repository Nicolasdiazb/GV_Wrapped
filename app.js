"use strict";

var NAME_MAX = 40;
var WORD_MAX = 24;
var MOMENT_MAX = 160;
var KEEPING_MAX = 160;
var MESSAGE_MAX = 240;
var STORAGE_KEY = "gv-wrapped-profile";
var GROUP_NAME = (window.MESA_CONFIG && window.MESA_CONFIG.groupName) || "Grupo de vida";

var LOGO = "logo.png";

var PHOTOS = {
  salon: "photos/salon.jpg",
  circle: "photos/circle.jpg",
  stairs: "photos/stairs.jpg",
  hallwayWide: "photos/hallway-wide.jpg",
  hallwayGate: "photos/hallway-gate.jpg",
  hallwayBooks: "photos/hallway-books.jpg",
  doorway: "photos/doorway.jpg",
  firstMeeting: "photos/first-meeting.jpg"
};

var SEASON_STATS = [
  { label: "Oraciones contestadas", value: "9834908450974537" },
  { label: "Veces que peleamos", value: "0" },
  { label: "Refrigerios repartidos", value: "9745897239073425790" }
];

var QUESTIONS = [
  {
    key: "name",
    max: NAME_MAX,
    kicker: "1 de 4",
    title: "Cómo te llamas",
    hint: "Para poner tu nombre en la mesa.",
    placeholder: "Tu nombre",
    autocomplete: "given-name"
  },
  {
    key: "word",
    max: WORD_MAX,
    kicker: "2 de 4",
    title: "Si el primer año del grupo de vida Joven fuera una palabra",
    hint: "Una sola. La que se te queda.",
    placeholder: "Tu palabra",
    autocomplete: "off"
  },
  {
    key: "moment",
    max: MOMENT_MAX,
    multiline: true,
    kicker: "3 de 4",
    title: "Un momento que te quieres llevar",
    hint: "Una escena, una persona, una frase. Corto está bien.",
    placeholder: "Ese momento",
    autocomplete: "off"
  },
  {
    key: "keeping",
    max: KEEPING_MAX,
    multiline: true,
    kicker: "4 de 4",
    title: "Qué te llevas de este grupo",
    hint: "Corto está bien.",
    placeholder: "Me llevo…",
    autocomplete: "off"
  }
];

var state = {
  screen: "cover",
  profile: null,
  questionIndex: 0,
  storyIndex: 0,
  readerIndex: 0,
  mode: "story",
  entries: [],
  mesaStatus: "unconfigured",
  saveWarning: false,
  sending: false,
  sharing: false,
  quiz: null,
  guessPicked: null,
  receiptOpen: false,
  requestId: 0,
  loadingLabel: ""
};

function el(tag, attrs, children) {
  var node = document.createElement(tag);
  var props = attrs || {};
  Object.keys(props).forEach(function (key) {
    var value = props[key];
    if (value == null || value === false) return;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else node.setAttribute(key, String(value));
  });
  (children || []).forEach(function (child) {
    if (child) node.append(child);
  });
  return node;
}

function makeId() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    var r = Math.random() * 16 | 0;
    var v = c === "x" ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

function clean(value, max) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
}

function cleanMultiline(value, max) {
  return String(value || "").replace(/\r/g, "").replace(/[^\S\n]+/g, " ").trim().slice(0, max);
}

function cleanField(question, value) {
  return question.multiline ? cleanMultiline(value, question.max) : clean(value, question.max);
}

function wordKey(word) {
  return String(word || "").toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function displaySize(text) {
  var length = Array.from(text || "").length;
  if (length <= 6) return "display-xl";
  if (length <= 10) return "display-lg";
  if (length <= 16) return "display-md";
  return "display-sm";
}

function quoteSize(text) {
  var length = Array.from(text || "").length;
  if (length > 180) return "quote-sm";
  if (length > 90) return "quote-md";
  return "quote-lg";
}

function timesLabel(count, each) {
  var base = count === 1 ? "1 vez" : count + " veces";
  return each ? base + " cada una" : base;
}

function joinLabels(labels) {
  if (labels.length <= 1) return labels[0] || "";
  if (labels.length === 2) return labels[0] + " y " + labels[1];
  return labels.slice(0, -1).join(", ") + " y " + labels[labels.length - 1];
}

var MESA_API = "https://keyvalue.immanuel.co/api/KeyVal";
var MESA_CAP = 80;

function blankProfile() {
  return { id: makeId(), name: "", word: "", moment: "", keeping: "", message: "", messageCreatedAt: "" };
}

function loadProfile() {
  var profile = blankProfile();
  try {
    var saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (saved && typeof saved === "object") {
      profile.id = saved.id || profile.id;
      profile.name = String(saved.name || "");
      profile.word = String(saved.word || "");
      profile.moment = String(saved.moment || "");
      profile.keeping = String(saved.keeping || "");
      profile.message = String(saved.message || "");
      profile.messageCreatedAt = String(saved.messageCreatedAt || "");
    }
  } catch (error) {
    profile = blankProfile();
  }
  if (!/^[a-zA-Z0-9-]{8,60}$/.test(profile.id)) profile.id = makeId();
  return profile;
}

function saveProfile() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.profile)); } catch (error) { /* private mode */ }
}

function hasStory() {
  var profile = state.profile;
  return Boolean(clean(profile.name, NAME_MAX) && clean(profile.word, WORD_MAX) && cleanMultiline(profile.moment, MOMENT_MAX) && cleanMultiline(profile.keeping, KEEPING_MAX));
}

function localEntry() {
  var profile = state.profile;
  var name = clean(profile.name, NAME_MAX);
  var message = cleanMultiline(profile.message, MESSAGE_MAX);
  if (!name || !message) return null;
  return {
    id: profile.id,
    name: name,
    word: clean(profile.word, WORD_MAX),
    message: message,
    createdAt: profile.messageCreatedAt || ""
  };
}

function normalizeEntry(raw) {
  if (!raw || typeof raw !== "object") return null;
  var id = String(raw.id || "").trim();
  var name = clean(raw.name, NAME_MAX);
  var message = cleanMultiline(raw.message, MESSAGE_MAX);
  if (!/^[a-zA-Z0-9-]{8,60}$/.test(id) || !name || !message) return null;
  return {
    id: id,
    name: name,
    word: clean(raw.word, WORD_MAX),
    message: message,
    createdAt: String(raw.createdAt || ""),
    updatedAt: String(raw.updatedAt || "")
  };
}

function getText(url) {
  var controller = new AbortController();
  var timer = setTimeout(function () { controller.abort(); }, 8000);
  return fetch(url, { method: "GET", cache: "no-store", signal: controller.signal })
    .then(function (response) {
      if (!response.ok) throw new Error("bad status");
      return response.text();
    })
    .finally(function () { clearTimeout(timer); });
}

function mesaKey() {
  var key = window.MESA_CONFIG && window.MESA_CONFIG.mesaKey ? String(window.MESA_CONFIG.mesaKey).trim() : "";
  return /^[a-zA-Z0-9]{16,80}$/.test(key) ? key : "";
}

function encodeMesa(text) {
  var bytes = new TextEncoder().encode(text);
  var binary = "";
  for (var i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeMesa(text) {
  var b64 = String(text || "").replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4) b64 += "=";
  var binary = atob(b64);
  var bytes = new Uint8Array(binary.length);
  for (var i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function sortEntries(entries) {
  return entries.sort(function (a, b) {
    return String(a.createdAt).localeCompare(String(b.createdAt)) || a.name.localeCompare(b.name, "es");
  });
}

function fitEntries(entries) {
  var next = entries.slice();
  if (next.length > MESA_CAP) next = next.slice(next.length - MESA_CAP);
  while (next.length > 1 && encodeMesa(JSON.stringify(next)).length > 6500) next.shift();
  return next;
}

var MESA_CHUNK = 140;

function mesaValue(text) {
  var raw = String(text || "").trim();
  if (!raw || raw === "null") return "";
  return JSON.parse(raw);
}

function getMesaValue(name) {
  return getText(MESA_API + "/GetValue/" + mesaKey() + "/" + name + "?t=" + Date.now()).then(mesaValue);
}

function putMesaValue(name, value) {
  var url = MESA_API + "/UpdateValue/" + mesaKey() + "/" + name + "/" + value;
  function once() {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 8000);
    return fetch(url, {
      method: "POST",
      cache: "no-store",
      body: new URLSearchParams(),
      signal: controller.signal
    }).then(function (response) {
      return response.ok;
    }).catch(function () {
      return false;
    }).finally(function () { clearTimeout(timer); });
  }
  return once().then(function (ok) {
    return ok ? true : once();
  });
}

function chunkMesa(entries) {
  var packed = encodeMesa(JSON.stringify(entries));
  var parts = [];
  for (var i = 0; i < packed.length; i += MESA_CHUNK) parts.push(packed.slice(i, i + MESA_CHUNK));
  return parts.length ? parts : [encodeMesa("[]")];
}

function loadMesa() {
  if (!mesaKey()) return Promise.resolve({ status: "unconfigured", entries: [] });
  return getMesaValue("n").then(function (count) {
    var total = parseInt(count, 10);
    if (!total) return { status: "ok", entries: [] };
    var jobs = [];
    for (var i = 0; i < total; i += 1) jobs.push(getMesaValue("c" + i));
    return Promise.all(jobs).then(function (parts) {
      var list = JSON.parse(decodeMesa(parts.join("")));
      if (!Array.isArray(list)) list = [];
      return { status: "ok", entries: sortEntries(list.map(normalizeEntry).filter(Boolean)) };
    });
  }).catch(function () {
    return { status: "error", entries: [] };
  });
}

function putMesa(entries) {
  var parts = chunkMesa(entries);
  var jobs = parts.map(function (part, index) {
    return putMesaValue("c" + index, part);
  });
  return Promise.all(jobs).then(function (saved) {
    if (saved.some(function (ok) { return !ok; })) return false;
    return putMesaValue("n", String(parts.length));
  });
}

function publishEntry() {
  var entry = localEntry();
  if (!mesaKey()) return Promise.resolve({ ok: false, reason: "unconfigured" });
  if (!entry || !entry.word) return Promise.resolve({ ok: false, reason: "invalid" });
  return loadMesa().then(function (result) {
    if (result.status !== "ok") return { ok: false, reason: "error" };
    var now = new Date().toISOString();
    var next = result.entries.filter(function (item) { return item.id !== entry.id; });
    next.push({
      id: entry.id,
      name: entry.name,
      word: entry.word,
      message: entry.message,
      createdAt: entry.createdAt || now,
      updatedAt: now
    });
    next = fitEntries(sortEntries(next));
    return putMesa(next).then(function (saved) {
      if (!saved) return { ok: false, reason: "error" };
      return { ok: true, entries: next };
    });
  });
}

function rankWords(entries) {
  var map = new Map();
  entries.forEach(function (entry) {
    var label = clean(entry.word, WORD_MAX);
    var key = wordKey(label);
    if (!key) return;
    var current = map.get(key);
    if (current) current.count += 1;
    else map.set(key, { label: label, count: 1 });
  });
  return Array.from(map.values()).sort(function (a, b) {
    return b.count - a.count || a.label.localeCompare(b.label, "es");
  });
}

function shuffle(list) {
  var copy = list.slice();
  for (var i = copy.length - 1; i > 0; i -= 1) {
    var j = Math.floor(Math.random() * (i + 1));
    var swap = copy[i];
    copy[i] = copy[j];
    copy[j] = swap;
  }
  return copy;
}

function prepareQuiz() {
  var ranked = rankWords(state.entries);
  var wordCount = state.entries.filter(function (entry) { return entry.word; }).length;
  state.quiz = null;
  if (state.mesaStatus !== "ok" || wordCount < 3 || !ranked.length) return;
  if (ranked[0].count < 2) {
    state.quiz = { mode: "unique", ranked: ranked };
    return;
  }
  var winners = ranked.filter(function (item) { return item.count === ranked[0].count; });
  var pool = [];
  var seen = new Set();
  winners.concat(ranked).forEach(function (item) {
    var key = wordKey(item.label);
    if (seen.has(key) || pool.length === 4) return;
    seen.add(key);
    pool.push(item);
  });
  state.quiz = { mode: "choice", options: shuffle(pool), winners: winners };
}

function entriesForReader() {
  var mine = localEntry();
  if (state.mesaStatus !== "ok") return mine ? [mine] : [];
  var list = state.entries.map(function (entry) { return Object.assign({}, entry); });
  if (mine) {
    var index = list.findIndex(function (entry) { return entry.id === mine.id; });
    if (index >= 0) list[index] = Object.assign({}, list[index], { name: mine.name, word: mine.word, message: mine.message });
    else list.push(mine);
  }
  return list.sort(function (a, b) {
    return String(a.createdAt).localeCompare(String(b.createdAt)) || a.name.localeCompare(b.name, "es");
  });
}

function readerSteps() {
  var entries = entriesForReader();
  if (!entries.length) return [{ type: "empty" }];
  var steps = entries.map(function (entry) { return { type: "message", entry: entry }; });
  if (state.mesaStatus === "ok") {
    var ranked = rankWords(entries);
    var wordCount = entries.filter(function (entry) { return entry.word; }).length;
    if (wordCount >= 3 && ranked[0] && ranked[0].count >= 2) {
      steps.push({
        type: "top-word",
        winners: ranked.filter(function (item) { return item.count === ranked[0].count; }),
        count: ranked[0].count
      });
    }
  }
  steps.push({ type: "end", total: entries.length });
  return steps;
}

function storySlides() {
  var slides = [
    { type: "intro", tap: true, theme: "green" },
    {
      type: "photo",
      tap: true,
      theme: "dark",
      src: PHOTOS.firstMeeting,
      pos: "pos-first",
      kicker: "Reu Joven",
      lede: "26 de febrero de 2026. El primer grupo de vida.",
      alt: "El primer grupo de vida, reunido en una sala."
    },
    {
      type: "photo",
      tap: true,
      theme: "dark",
      src: PHOTOS.salon,
      pos: "pos-salon",
      kicker: "Reu Joven",
      lede: "Vida de Adoración. Compañerismo, discipulado, servicio, evangelismo.",
      alt: "Grupo en el salón, junto al afiche de Vida de Adoración."
    },
    {
      type: "photo",
      tap: true,
      theme: "dark",
      src: PHOTOS.circle,
      pos: "pos-mesa",
      kicker: "Reu Joven",
      lede: "Celebramos todos los cumpleaños con tortas carísimas.",
      alt: "Personas alrededor de una mesa con una torta, y el letrero Somos en la pared."
    },
    { type: "hallway", tap: true, theme: "dark" },
    {
      type: "photo",
      tap: true,
      theme: "dark",
      src: PHOTOS.stairs,
      pos: "pos-stairs",
      kicker: "Reu Joven",
      lede: "Todas las reuniones tuvieron foto final. Gracias a Diego.",
      alt: "Grupo reunido en la escalera."
    },
    { type: "stat", tap: true, theme: "paper", stat: SEASON_STATS[0] },
    { type: "stat", tap: true, theme: "green", stat: SEASON_STATS[1] },
    { type: "stat", tap: true, theme: "wood", stat: SEASON_STATS[2] },
    { type: "word", tap: true, theme: "green" },
    { type: "book", tap: true, theme: "wood" },
    { type: "card", tap: false, theme: "paper" }
  ];
  if (state.quiz && state.quiz.mode === "choice") slides.push({ type: "guess", tap: false, theme: "dark" });
  if (state.quiz && state.quiz.mode === "unique") slides.push({ type: "unique", tap: true, theme: "green" });
  slides.push({ type: "message", tap: false, theme: "paper" });
  return slides;
}

function contours() {
  var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "contours");
  svg.setAttribute("viewBox", "0 0 400 800");
  svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
  svg.setAttribute("aria-hidden", "true");
  [
    "M-10 140 C 70 100, 150 180, 250 130 S 380 90, 430 150",
    "M-10 188 C 90 150, 160 230, 270 170 S 390 140, 430 200",
    "M-20 470 C 80 420, 170 530, 280 450 S 400 400, 440 490",
    "M-10 530 C 100 490, 180 590, 300 520 S 410 470, 450 550",
    "M-30 710 C 60 660, 160 770, 270 700 S 390 650, 460 740"
  ].forEach(function (d) {
    var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    svg.append(path);
  });
  return svg;
}

function brandMark(small) {
  var img = el("img", { class: "brand-mark" + (small ? " is-sm" : ""), src: LOGO, alt: "" });
  img.setAttribute("aria-hidden", "true");
  return img;
}

function photoNode(src, className, alt) {
  var img = el("img", { class: "photo " + className, src: src, alt: alt });
  img.addEventListener("error", function () { img.classList.add("is-broken"); });
  return img;
}

function bars(index, total) {
  var row = el("div", { class: "bars" });
  for (var i = 0; i < total; i += 1) {
    row.append(el("span", { class: "bar" + (i < index ? " is-done" : i === index ? " is-now" : "") }));
  }
  return row;
}

function topbar(options) {
  var bar = el("div", { class: "topbar" });
  if (options.back) {
    bar.append(el("button", { class: "icon-btn", type: "button", "data-action": "back", "aria-label": "Atrás", text: "←" }));
  }
  if (options.bars) bar.append(bars(options.bars.index, options.bars.total));
  if (options.count) bar.append(el("p", { class: "read-count", text: options.count }));
  if (options.close) bar.append(el("button", { class: "text-btn", type: "button", "data-action": "cover", text: "Cerrar" }));
  return bar;
}

function tapZones() {
  return [
    el("button", { class: "tap tap-back", type: "button", tabindex: "-1", "data-action": "dir", "data-dir": "-1", "aria-label": "Atrás" }),
    el("button", { class: "tap tap-next", type: "button", tabindex: "-1", "data-action": "dir", "data-dir": "1", "aria-label": "Siguiente" })
  ];
}

function screenOf(theme, extra) {
  return el("section", { class: "screen theme-" + theme + (extra ? " " + extra : "") });
}

function renderCover() {
  var screen = screenOf("dark");
  screen.append(contours());
  var stage = el("div", { class: "stage center" });
  stage.append(
    brandMark(false),
    el("p", { class: "kicker", text: "Clausura" }),
    el("h1", { class: "display-lg", text: GROUP_NAME }),
    el("p", { class: "lede", text: "El primer año del grupo de vida Joven, en historias." }),
    el("div", { class: "stack" }, [
      el("button", { class: "primary", type: "button", "data-action": "start", text: "Empezar" }),
      el("button", { class: "outline", type: "button", "data-action": "night", text: "Leer la mesa" }),
      hasStory() ? el("button", { class: "ghost", type: "button", "data-action": "replay", text: "Volver a ver el mío" }) : null
    ])
  );
  screen.append(stage);
  return screen;
}

function renderLoading() {
  var screen = screenOf("dark");
  screen.append(contours());
  var stage = el("div", { class: "stage center" });
  stage.append(brandMark(true), el("p", { class: "lede", text: state.loadingLabel }));
  screen.append(stage);
  return screen;
}

function renderQuestion() {
  var question = QUESTIONS[state.questionIndex];
  var value = state.profile[question.key] || "";
  var screen = screenOf("paper", "is-form");
  screen.append(contours());
  screen.append(topbar({ back: true }));
  var stage = el("div", { class: "stage center" });
  var field = el(question.multiline ? "textarea" : "input", {
    class: "field",
    id: "answer",
    maxlength: String(question.max),
    placeholder: question.placeholder,
    autocomplete: question.autocomplete,
    "aria-labelledby": "q-title"
  });
  if (!question.multiline) field.setAttribute("type", "text");
  field.value = value;
  var counter = el("p", { class: "counter", "data-count": "1", text: value.length + " / " + question.max });
  var button = el("button", {
    class: "primary",
    type: "button",
    "data-action": "continue",
    text: state.questionIndex === QUESTIONS.length - 1 ? "Ver mi clausura" : "Continuar"
  });
  button.disabled = !cleanField(question, value);
  field.addEventListener("input", function () {
    state.profile[question.key] = field.value;
    saveProfile();
    counter.textContent = field.value.length + " / " + question.max;
    button.disabled = !cleanField(question, field.value);
  });
  if (!question.multiline) {
    field.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        continueQuestion();
      }
    });
  }
  stage.append(
    el("p", { class: "kicker", text: question.kicker }),
    el("h1", { id: "q-title", class: "display-sm", text: question.title }),
    el("p", { class: "hint", text: question.hint }),
    field,
    counter,
    button
  );
  screen.append(stage);
  return screen;
}

function renderStory() {
  var slides = storySlides();
  var slide = slides[state.storyIndex];
  var extra = "is-story" + (slide.tap ? "" : " is-scroll");
  if (slide.type === "photo" || slide.type === "hallway") extra += " has-photo";
  var screen = screenOf(slide.theme, extra);
  if (slide.type !== "photo" && slide.type !== "hallway") screen.append(contours());
  screen.append(topbar({ back: true, bars: { index: state.storyIndex, total: slides.length } }));
  screen.append(el("p", { class: "sr-only", text: "Historia " + (state.storyIndex + 1) + " de " + slides.length }));
  if (slide.type === "photo") screen.append(photoScene(slide));
  else if (slide.type === "hallway") screen.append(hallwayScene());
  else screen.append(storyStage(slide));
  if (slide.tap) screen.append.apply(screen, tapZones());
  return screen;
}

function washPhoto(src) {
  var img = el("img", { class: "photo-wash", src: src, alt: "" });
  img.setAttribute("aria-hidden", "true");
  return img;
}

function framedImage(src, alt) {
  var img = el("img", { class: "print-photo", src: src, alt: alt });
  img.addEventListener("error", function () { img.classList.add("is-broken"); });
  return img;
}

function photoScene(slide) {
  var scene = el("div", { class: "photo-scene" });
  scene.append(washPhoto(slide.src), el("div", { class: "photo-veil" }));
  scene.append(el("figure", { class: "print" }, [
    framedImage(slide.src, slide.alt),
    el("figcaption", {}, [
      el("p", { class: "kicker", text: slide.kicker }),
      el("h1", { class: "print-title", text: slide.lede })
    ])
  ]));
  scene.append(el("p", { class: "tap-hint", text: "Toca para seguir" }));
  return scene;
}

function hallwayScene() {
  var shots = [
    [PHOTOS.hallwayWide, "Selfie del grupo en el pasillo."],
    [PHOTOS.hallwayBooks, "Selfie del grupo en el pasillo, con un estante al fondo."],
    [PHOTOS.hallwayGate, "Selfie del grupo junto a la reja del pasillo."],
    [PHOTOS.doorway, "Selfie del grupo en la puerta."]
  ];
  var scene = el("div", { class: "photo-scene" });
  scene.append(washPhoto(PHOTOS.hallwayWide), el("div", { class: "photo-veil" }));
  scene.append(el("div", { class: "print-grid" }, shots.map(function (shot) {
    return el("figure", { class: "mini-print" }, [framedImage(shot[0], shot[1])]);
  })));
  scene.append(
    el("p", { class: "kicker caption-light", text: "Reu Joven" }),
    el("h1", { class: "print-title caption-light", text: "Selfies de noche, entre el corredor y la puerta." }),
    el("p", { class: "tap-hint", text: "Toca para seguir" })
  );
  return scene;
}

function storyStage(slide) {
  if (slide.type === "intro") return introStage();
  if (slide.type === "photo") return captionStage(slide.kicker, slide.lede);
  if (slide.type === "hallway") return captionStage("Reu Joven", "Selfies de noche, entre el corredor y la puerta.");
  if (slide.type === "stat") return statStage(slide.stat);
  if (slide.type === "word") return wordStage();
  if (slide.type === "book") return bookStage();
  if (slide.type === "card") return cardStage();
  if (slide.type === "guess") return guessStage();
  if (slide.type === "unique") return uniqueStage();
  return messageStage();
}

function animateCount(node, target) {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || typeof BigInt !== "function") {
    node.textContent = target;
    node.classList.add("is-landed");
    return;
  }
  var finalValue = BigInt(target);
  var started = performance.now();
  var duration = finalValue === 0n ? 900 : 2100;
  function frame(now) {
    var t = Math.min(1, (now - started) / duration);
    var eased = 1 - Math.pow(1 - t, 4);
    if (finalValue === 0n) node.textContent = t < 0.62 ? String(Math.max(1, Math.ceil((1 - t) * 9))) : "0";
    else node.textContent = ((finalValue * BigInt(Math.round(eased * 10000))) / 10000n).toString();
    if (t < 1) requestAnimationFrame(frame);
    else {
      node.textContent = target;
      node.classList.add("is-landed");
    }
  }
  requestAnimationFrame(frame);
}

function statStage(stat) {
  var stage = el("div", { class: "stage center" });
  var zero = stat.value === "0";
  var live = el("span", { class: "count-live", text: "0" });
  var slot = el("p", { class: "stat-hero" + (zero ? " is-zero" : "") }, [
    el("span", { class: "count-sizer", "aria-hidden": "true", text: stat.value }),
    live
  ]);
  stage.append(el("article", { class: "stat-card" }, [
    el("p", { class: "kicker", text: "En cifras" }),
    slot,
    el("h1", { class: "stat-name", text: stat.label }),
    el("p", { class: "tap-hint", text: "Toca para seguir" })
  ]));
  requestAnimationFrame(function () { animateCount(live, stat.value); });
  return stage;
}

function captionStage(kicker, lede) {
  var stage = el("div", { class: "stage" });
  stage.append(
    el("p", { class: "kicker", text: kicker }),
    el("h1", { class: "display-md", text: lede }),
    el("p", { class: "tap-hint", text: "Toca para seguir" })
  );
  return stage;
}

function introStage() {
  var name = clean(state.profile.name, NAME_MAX);
  var stage = el("div", { class: "stage center" });
  stage.append(
    brandMark(true),
    el("p", { class: "kicker", text: "Clausura" }),
    el("h1", { class: displaySize(name) + " word-mark", text: name }),
    el("p", { class: "lede", text: "Esto es lo que quedó del primer año del grupo de vida Joven." }),
    el("p", { class: "tap-hint", text: "Toca para seguir" })
  );
  return stage;
}

function wordStage() {
  var word = clean(state.profile.word, WORD_MAX);
  var stage = el("div", { class: "stage center" });
  stage.append(
    el("p", { class: "kicker", text: "Tu palabra" }),
    el("h1", { class: displaySize(word) + " word-mark", text: word }),
    el("p", { class: "lede", text: "El primer año del grupo de vida Joven, para ti." }),
    el("p", { class: "tap-hint", text: "Toca para seguir" })
  );
  return stage;
}

function bookStage() {
  var word = clean(state.profile.word, WORD_MAX);
  var keeping = cleanMultiline(state.profile.keeping, KEEPING_MAX);
  var stage = el("div", { class: "stage center" });
  stage.append(
    el("p", { class: "kicker", text: "Tu año, como título" }),
    el("h1", { class: displaySize(word) + " word-mark", text: word }),
    el("p", { class: "lede can-read", text: keeping }),
    el("p", { class: "tap-hint", text: "Toca para seguir" })
  );
  return stage;
}

function cardStage() {
  var stage = el("div", { class: "stage center" });
  stage.append(state.receiptOpen ? receiptBlock() : tradingCard());
  var actions = [];
  if (state.receiptOpen) {
    actions.push(el("button", { class: "ghost", type: "button", "data-action": "receipt", text: "Ocultar recibo" }));
  } else {
    actions.push(el("button", { class: "outline", type: "button", "data-action": "share", text: state.sharing ? "Preparando…" : "Compartir tarjeta" }));
    actions.push(el("button", { class: "ghost", type: "button", "data-action": "receipt", text: "Ver tu recibo" }));
  }
  actions.push(el("button", { class: "primary", type: "button", "data-action": "next", text: "Seguir" }));
  stage.append(el("div", { class: "stack" }, actions));
  return stage;
}

function tradingCard() {
  var profile = state.profile;
  return el("article", { class: "trading-card card-shell" }, [
    el("img", { src: PHOTOS.stairs, alt: "Grupo reunido en la escalera." }),
    el("div", { class: "card-copy" }, [
      el("div", { class: "card-brand" }, [
        brandMark(true),
        el("p", { class: "kicker", text: GROUP_NAME })
      ]),
      el("h2", { text: clean(profile.name, NAME_MAX) }),
      el("p", { class: "lede", text: clean(profile.word, WORD_MAX) })
    ])
  ]);
}

function receiptBlock() {
  var profile = state.profile;
  return el("dl", { class: "receipt" }, [
    el("dt", { text: "Palabra" }),
    el("dd", { text: clean(profile.word, WORD_MAX) }),
    el("dt", { text: "Te llevas" }),
    el("dd", { text: cleanMultiline(profile.keeping, KEEPING_MAX) }),
    el("dt", { text: "Un momento" }),
    el("dd", { text: cleanMultiline(profile.moment, MOMENT_MAX) }),
    el("p", { class: "fine", text: "Esto queda en este celular." })
  ]);
}

function guessStage() {
  var stage = el("div", { class: "stage center" });
  var quiz = state.quiz;
  if (!state.guessPicked) {
    stage.append(
      el("p", { class: "kicker", text: "La mesa" }),
      el("h1", { class: "display-sm", text: "¿Cuál se repite más?" })
    );
    stage.append(el("div", { class: "stack" }, quiz.options.map(function (option, index) {
      return el("button", {
        class: "choice",
        type: "button",
        "data-action": "pick-word",
        "data-index": String(index),
        text: option.label
      });
    })));
    return stage;
  }
  var pickedKey = wordKey(state.guessPicked);
  var correct = quiz.winners.some(function (item) { return wordKey(item.label) === pickedKey; });
  var line = joinLabels(quiz.winners.map(function (item) { return item.label; }));
  stage.append(
    el("p", { class: "kicker", text: correct ? "Sí" : "La mesa" }),
    el("h1", { class: displaySize(line) + " word-mark", text: line }),
    el("p", { class: "lede", text: quiz.winners.length > 1 ? "Quedaron empatadas." : "Es la que más se quedó." }),
    el("p", { class: "hint", text: timesLabel(quiz.winners[0].count, quiz.winners.length > 1) }),
    el("button", { class: "primary", type: "button", "data-action": "next", text: "Seguir" })
  );
  return stage;
}

function uniqueStage() {
  var ranked = state.quiz.ranked;
  var shown = ranked.slice(0, 6);
  var extra = ranked.length - shown.length;
  var stage = el("div", { class: "stage center" });
  var list = el("div", { class: "word-list" }, shown.map(function (item) {
    return el("p", { class: "display-sm word-mark", text: item.label });
  }));
  stage.append(
    el("p", { class: "kicker", text: "La mesa" }),
    el("h1", { class: "display-sm", text: "Por ahora ninguna se repite." }),
    list
  );
  if (extra > 0) stage.append(el("p", { class: "hint", text: "Y " + extra + " más." }));
  stage.append(el("p", { class: "tap-hint", text: "Toca para seguir" }));
  return stage;
}

function messageStage() {
  var value = state.profile.message || "";
  var stage = el("div", { class: "stage center" });
  var field = el("textarea", {
    class: "field",
    id: "message",
    maxlength: String(MESSAGE_MAX),
    placeholder: "Tu mensaje",
    "aria-labelledby": "message-title"
  });
  field.value = value;
  var counter = el("p", { class: "counter", text: value.length + " / " + MESSAGE_MAX });
  var button = el("button", {
    class: "primary",
    type: "button",
    "data-action": "send",
    text: state.sending ? "Enviando…" : "Enviar a la mesa"
  });
  button.disabled = state.sending || !cleanMultiline(value, MESSAGE_MAX);
  field.disabled = state.sending;
  field.addEventListener("input", function () {
    state.profile.message = field.value;
    saveProfile();
    counter.textContent = field.value.length + " / " + MESSAGE_MAX;
    button.disabled = state.sending || !cleanMultiline(field.value, MESSAGE_MAX);
  });
  stage.append(
    el("p", { class: "kicker", text: "La mesa" }),
    el("h1", { id: "message-title", class: "display-sm", text: "Deja un mensaje" }),
    el("p", { class: "hint", text: "Se va a leer al final, junto con los demás. A la mesa van tu nombre, tu palabra y este mensaje." }),
    field,
    counter,
    button
  );
  return stage;
}

function renderReader() {
  var steps = readerSteps();
  var step = steps[state.readerIndex] || steps[0];
  var theme = "dark";
  if (step.type === "end" || step.type === "empty") theme = "paper";
  else if (step.type === "top-word") theme = "green";
  else theme = ["dark", "green", "wood"][state.readerIndex % 3];
  var screen = screenOf(theme, "is-reader is-story");
  screen.append(contours());
  screen.append(topbar({
    back: true,
    close: true,
    count: steps.length > 1 ? (state.readerIndex + 1) + " de " + steps.length : ""
  }));
  var note = mesaNote(step);
  if (note) screen.append(el("p", { class: "mesa-note", text: note }));
  screen.append(readerStage(step));
  if (step.type === "message" || step.type === "top-word") screen.append.apply(screen, tapZones());
  return screen;
}

function mesaNote(step) {
  if (!step || step.type === "empty") return "";
  if (state.saveWarning) return "Tu mensaje quedó en este celular. No se pudo guardar en la mesa compartida.";
  if (state.mesaStatus === "unconfigured") return "La mesa compartida todavía no está conectada. Aquí se lee el mensaje de este celular.";
  if (state.mesaStatus === "error") return "La mesa compartida no respondió. Aquí se lee el mensaje de este celular.";
  return "";
}

function readerStage(step) {
  var stage = el("div", { class: "stage center" });
  if (step.type === "empty") {
    stage.append(
      brandMark(true),
      el("h1", { class: "display-sm", text: emptyCopy() }),
      el("button", { class: "primary", type: "button", "data-action": "cover", text: "Volver al inicio" })
    );
    return stage;
  }
  if (step.type === "message") {
    stage.append(
      el("p", { class: "kicker", text: "En la mesa" }),
      el("h1", { class: "quote can-read word-mark " + quoteSize(step.entry.message), text: step.entry.message }),
      el("p", { class: "byline", text: step.entry.name }),
      el("p", { class: "tap-hint", text: "Toca para seguir" })
    );
    return stage;
  }
  if (step.type === "top-word") {
    var line = joinLabels(step.winners.map(function (item) { return item.label; }));
    stage.append(
      el("p", { class: "kicker", text: step.winners.length > 1 ? "Quedaron empatadas" : "La palabra de la mesa" }),
      el("h1", { class: displaySize(line) + " word-mark", text: line }),
      el("p", { class: "lede", text: timesLabel(step.count, step.winners.length > 1) }),
      el("p", { class: "tap-hint", text: "Toca para seguir" })
    );
    return stage;
  }
  var total = step.total;
  stage.append(
    brandMark(true),
    el("p", { class: "kicker", text: GROUP_NAME }),
    el("h1", { class: "display-md", text: "Esto lo escribimos juntos" }),
    el("p", { class: "lede", text: total === 1 ? "1 mensaje en la mesa" : total + " mensajes en la mesa" }),
    el("div", { class: "stack" }, [
      el("button", { class: "primary", type: "button", "data-action": "reread", text: "Leer otra vez" }),
      el("button", { class: "ghost", type: "button", "data-action": "cover", text: "Volver al inicio" })
    ])
  );
  return stage;
}

function emptyCopy() {
  if (state.mesaStatus === "ok") return "La mesa todavía está vacía. Cuando alguien deje un mensaje, se lee aquí.";
  if (state.mesaStatus === "error") return "La mesa compartida no respondió.";
  return "La mesa compartida todavía no está conectada, y en este celular no hay un mensaje.";
}

function render() {
  var app = document.getElementById("app");
  var screen = state.screen === "cover" ? renderCover()
    : state.screen === "loading" ? renderLoading()
    : state.screen === "question" ? renderQuestion()
    : state.screen === "reader" ? renderReader()
    : renderStory();
  app.replaceChildren(screen);
  document.body.dataset.screen = state.screen;
  var slides = state.screen === "story" ? storySlides() : [];
  document.body.dataset.slide = slides[state.storyIndex] ? slides[state.storyIndex].type : "";
  document.body.dataset.reader = state.screen === "reader" ? String(state.readerIndex) : "";
  if (state.screen === "question" || (state.screen === "story" && slides[state.storyIndex] && slides[state.storyIndex].type === "message")) {
    var field = document.getElementById(state.screen === "question" ? "answer" : "message");
    if (field) {
      var end = field.value.length;
      field.focus();
      if (field.setSelectionRange && field.type !== "textarea") field.setSelectionRange(end, end);
    }
  }
}

function startQuestions() {
  state.questionIndex = 0;
  state.screen = "question";
  state.guessPicked = null;
  render();
}

function continueQuestion() {
  var question = QUESTIONS[state.questionIndex];
  var field = document.getElementById("answer");
  var value = cleanField(question, field ? field.value : state.profile[question.key]);
  if (!value) return;
  state.profile[question.key] = value;
  saveProfile();
  if (state.questionIndex < QUESTIONS.length - 1) {
    state.questionIndex += 1;
    render();
    return;
  }
  void beginStory();
}

function beginStory() {
  var token = ++state.requestId;
  state.sending = false;
  state.screen = "loading";
  state.loadingLabel = "Preparando tu clausura…";
  render();
  return loadMesa().then(function (result) {
    if (token !== state.requestId) return;
    state.entries = result.entries;
    state.mesaStatus = result.status;
    state.saveWarning = false;
    prepareQuiz();
    state.storyIndex = 0;
    state.guessPicked = null;
    state.receiptOpen = false;
    state.mode = "story";
    state.screen = "story";
    render();
  });
}

function openNight() {
  var token = ++state.requestId;
  state.sending = false;
  state.screen = "loading";
  state.loadingLabel = "Abriendo la mesa…";
  render();
  return loadMesa().then(function (result) {
    if (token !== state.requestId) return;
    state.entries = result.entries;
    state.mesaStatus = result.status;
    state.saveWarning = false;
    state.mode = "night";
    state.readerIndex = 0;
    state.screen = "reader";
    render();
  });
}

function goToStory(index) {
  var slides = storySlides();
  if (index < 0) {
    state.screen = "question";
    state.questionIndex = QUESTIONS.length - 1;
    render();
    return;
  }
  if (index >= slides.length) return;
  var entering = slides[index].type;
  var leaving = slides[state.storyIndex] ? slides[state.storyIndex].type : "";
  if (entering === "guess" && leaving !== "guess") state.guessPicked = null;
  if (entering === "card" && leaving !== "card") state.receiptOpen = false;
  state.storyIndex = index;
  render();
}

function forward() {
  if (state.screen === "story") {
    var slide = storySlides()[state.storyIndex];
    if (!slide || !slide.tap) return;
    goToStory(state.storyIndex + 1);
    return;
  }
  if (state.screen === "reader") {
    var steps = readerSteps();
    var step = steps[state.readerIndex];
    if (!step || step.type === "end" || step.type === "empty") return;
    if (state.readerIndex < steps.length - 1) {
      state.readerIndex += 1;
      render();
    }
  }
}

function back() {
  if (state.screen === "loading") return;
  if (state.screen === "question") {
    if (state.questionIndex === 0) state.screen = "cover";
    else state.questionIndex -= 1;
    render();
    return;
  }
  if (state.screen === "story") {
    goToStory(state.storyIndex - 1);
    return;
  }
  if (state.screen === "reader") {
    if (state.readerIndex === 0) {
      state.screen = "cover";
      render();
      return;
    }
    state.readerIndex -= 1;
    render();
  }
}

function sendMessage() {
  if (state.sending) return;
  var field = document.getElementById("message");
  var message = cleanMultiline(field ? field.value : state.profile.message, MESSAGE_MAX);
  if (!message) return;
  state.profile.message = message;
  if (!state.profile.messageCreatedAt) state.profile.messageCreatedAt = new Date().toISOString();
  saveProfile();
  state.sending = true;
  render();
  var finish = function (warning) {
    state.sending = false;
    state.saveWarning = warning;
    state.mode = "story";
    state.readerIndex = 0;
    state.screen = "reader";
    render();
  };
  publishEntry().then(function (result) {
    if (result.ok) {
      state.entries = result.entries;
      state.mesaStatus = "ok";
      finish(false);
      return;
    }
    finish(true);
  });
}

function loadImage(src) {
  return new Promise(function (resolve, reject) {
    var img = new Image();
    img.onload = function () { resolve(img); };
    img.onerror = reject;
    img.src = src;
  });
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  var words = String(text || "").split(/\s+/);
  var line = "";
  var used = 0;
  for (var i = 0; i < words.length; i += 1) {
    var test = line ? line + " " + words[i] : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      used += 1;
      if (used >= maxLines) return;
      line = words[i];
      y += lineHeight;
    } else {
      line = test;
    }
  }
  if (used < maxLines) ctx.fillText(line, x, y);
}

function drawCard(profile) {
  return document.fonts.ready.then(function () {
    return Promise.all([loadImage(PHOTOS.stairs), loadImage(LOGO)]);
  }).then(function (images) {
    var img = images[0];
    var logo = images[1];
    var canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1440;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#7c1e2c";
    ctx.fillRect(0, 0, 1080, 1440);
    var targetH = 820;
    var scale = Math.max(1080 / img.width, targetH / img.height);
    var w = img.width * scale;
    var h = img.height * scale;
    ctx.drawImage(img, (1080 - w) / 2, (targetH - h) / 2, w, h);
    ctx.fillStyle = "#7c1e2c";
    ctx.fillRect(0, 820, 1080, 620);
    ctx.drawImage(logo, 72, 858, 72, 72);
    ctx.fillStyle = "#f8f1e8";
    ctx.font = "600 28px Outfit, sans-serif";
    ctx.fillText("GRUPO DE VIDA", 164, 906);
    ctx.font = "560 78px Fraunces, Georgia, serif";
    wrapCanvasText(ctx, clean(profile.name, NAME_MAX), 72, 1020, 936, 84, 2);
    ctx.font = "italic 560 92px Fraunces, Georgia, serif";
    wrapCanvasText(ctx, clean(profile.word, WORD_MAX), 72, 1240, 936, 100, 2);
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) { blob ? resolve(blob) : reject(new Error("Empty canvas")); }, "image/png");
    });
  });
}

function downloadBlob(blob, name) {
  var link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
}

function shareCard() {
  if (state.sharing) return;
  state.sharing = true;
  render();
  var profile = state.profile;
  var text = clean(profile.name, NAME_MAX) + " · " + clean(profile.word, WORD_MAX) + " · " + GROUP_NAME;
  drawCard(profile).then(function (blob) {
    var file = new File([blob], "grupo-de-vida.png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      return navigator.share({ files: [file], title: GROUP_NAME, text: text });
    }
    downloadBlob(blob, "grupo-de-vida.png");
  }).catch(function (error) {
    if (error && error.name === "AbortError") return;
    if (navigator.share) return navigator.share({ title: GROUP_NAME, text: text });
  }).finally(function () {
    state.sharing = false;
    if (state.screen === "story") render();
  });
}

function onClick(event) {
  var actionNode = event.target.closest("[data-action]");
  if (!actionNode || state.screen === "loading") return;
  var action = actionNode.dataset.action;
  if (action === "start") startQuestions();
  else if (action === "night") void openNight();
  else if (action === "replay") void beginStory();
  else if (action === "continue") continueQuestion();
  else if (action === "back") back();
  else if (action === "cover") {
    state.requestId += 1;
    state.sending = false;
    state.screen = "cover";
    render();
  } else if (action === "dir") {
    if (Number(actionNode.dataset.dir) < 0) back();
    else forward();
  } else if (action === "next") forwardFromButton();
  else if (action === "receipt") {
    state.receiptOpen = !state.receiptOpen;
    render();
  } else if (action === "share") shareCard();
  else if (action === "send") sendMessage();
  else if (action === "reread") {
    state.readerIndex = 0;
    render();
  } else if (action === "pick-word") {
    var option = state.quiz && state.quiz.options[Number(actionNode.dataset.index)];
    if (!option) return;
    state.guessPicked = option.label;
    render();
  }
}

function forwardFromButton() {
  if (state.screen !== "story") return;
  var slide = storySlides()[state.storyIndex];
  if (!slide || slide.type === "message") return;
  if (slide.type === "guess" && !state.guessPicked) return;
  goToStory(state.storyIndex + 1);
}

function onKey(event) {
  var typing = event.target.closest && event.target.closest("input, textarea");
  if (event.key === "Escape") {
    state.requestId += 1;
    state.sending = false;
    state.screen = "cover";
    render();
    return;
  }
  if (typing) return;
  if (event.key === "ArrowRight") {
    event.preventDefault();
    if (state.screen === "question") continueQuestion();
    else if (state.screen === "story" && !storySlides()[state.storyIndex].tap) forwardFromButton();
    else forward();
  } else if (event.key === "ArrowLeft") {
    event.preventDefault();
    back();
  }
}

function preloadPhotos() {
  Object.keys(PHOTOS).forEach(function (key) {
    var img = new Image();
    img.src = PHOTOS[key];
  });
  var logo = new Image();
  logo.src = LOGO;
}

state.profile = loadProfile();
saveProfile();
preloadPhotos();
document.getElementById("app").addEventListener("click", onClick);
document.addEventListener("keydown", onKey);
render();
