/* NAOPAKI — site behaviour. No libraries, no build step. */
/* All content is loaded from content/projects.json and content/site.json,
   which are edited with Pages CMS (see README). */
(async function () {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const pad = (n, l = 2) => String(n).padStart(l, "0");
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const path = v => String(v || "").trim().replace(/^\/+/, "");   // CMS may write "/assets/…"; the site lives in a sub-folder
  const lines = v => esc(v).replace(/\n/g, "<br>");
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;   // phone/computer "Reduce motion" setting

  /* ---------- load content ---------- */
  async function getJSON(url) {
    try {
      const r = await fetch(url, { cache: "no-cache" });
      return r.ok ? await r.json() : null;
    } catch (e) { return null; }   // e.g. index.html opened straight from disk
  }
  const [rawProjects, site, lookFile] = await Promise.all([
    getJSON("content/projects.json"), getJSON("content/site.json"), getJSON("content/look.json")
  ]);
  const rawArtists = await getJSON("content/artists.json");

  /* ---------- look & effects (content/look.json, "Look & effects" in Pages CMS) ---------- */
  const look = Object.assign({
    slideshow_transition: "flash", slideshow_contrast: "crushed", grain: "strong", scanlines: true,
    logo_glitch: true, hover_glitch: true, intro: "first-visit", cursor: "crosshair",
    gothic_headings: true, photo_tone: "crushed", respect_reduced_motion: true
  }, lookFile || {});
  const html = document.documentElement;
  const reduceMotion = prefersReduced && look.respect_reduced_motion !== false;
  html.classList.toggle("calm", reduceMotion);
  html.classList.add(
    "fx-grain-" + (look.grain || "subtle"),
    "tone-" + (look.photo_tone || "bw")
  );
  html.classList.toggle("fx-scanlines", look.scanlines !== false);
  html.classList.toggle("fx-hover-glitch", look.hover_glitch !== false);
  html.classList.toggle("fx-gothic-heads", look.gothic_headings !== false);
  html.classList.toggle("fx-cursor", look.cursor === "crosshair" && window.matchMedia("(pointer: fine)").matches);

  /* black-screen intro: the seal flickers on like a faulty light */
  (function intro() {
    const el = $("#intro");
    let seen = false;
    try { seen = localStorage.getItem("naopaki-intro") === "seen"; } catch (e) { /* storage blocked */ }
    const show = look.intro === "every-visit" || (look.intro === "first-visit" && !seen);
    if (!show || reduceMotion || /^#(work\/|artists|store|sound)/.test(location.hash)) return;
    try { localStorage.setItem("naopaki-intro", "seen"); } catch (e) { /* ignore */ }
    el.hidden = false;
    setTimeout(() => el.classList.add("is-out"), 1700);
    setTimeout(() => { el.hidden = true; }, 2400);
    el.addEventListener("click", () => el.classList.add("is-out"));
  })();

  /* a YouTube or Vimeo link (or bare ID) → { type, id } */
  function parseVideoLink(link) {
    const s = String(link || "").trim();
    if (!s) return null;
    let m = s.match(/vimeo\.com\/(?:.*\/)?(\d+)/) || s.match(/^(\d{6,})$/);
    if (m) return { type: "vimeo", id: m[1] };
    m = s.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/) || s.match(/^([\w-]{11})$/);
    if (m) return { type: "youtube", id: m[1] };
    return null;
  }

  /* colour treatments for project photos (brand-safe: greys only, no tints) */
  const TONES = { natural: "grayscale(0)", bw: "grayscale(1) contrast(1.15)", crushed: "grayscale(1) contrast(1.8) brightness(.85)" };
  const slugify = t => String(t || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "project";
  const used = {};
  const projects = (Array.isArray(rawProjects) ? rawProjects : []).filter(p => p && p.title).map(p => {
    let slug = slugify(p.title);
    if (used[slug]) slug += "-" + (++used[slug]); else used[slug] = 1;
    const media = (p.media || []).map(m => {
      if (!m) return null;
      if (m.image) return { type: "image", src: path(m.image), alt: p.title };
      const v = parseVideoLink(m.video_link);
      if (v) return v;
      if (m.video_file) return { type: "video", src: path(m.video_file) };
      return null;
    }).filter(Boolean);
    const firstImage = media.find(m => m.type === "image");
    const ownTone = ["natural", "bw", "crushed"].includes(p.colours) ? p.colours : "";
    return {
      slug, title: p.title, type: String(p.type || "PHOTO").toUpperCase(), year: p.year || "", line: p.line || "",
      cover: path(p.cover) || (firstImage ? firstImage.src : ""), media,
      coverTone: TONES[ownTone || look.photo_tone] || TONES.natural,   // cover in list / grid / hover
      photoTone: TONES[ownTone || "natural"]                            // photos inside the project
    };
  });

  /* ---------- site texts (About, contact) ---------- */
  if (site) {
    const a = site.about || {};
    if (a.statement) $("#about-statement").innerHTML = esc(a.statement).replace(/\*(.+?)\*/g, "<em>$1</em>").replace(/\n/g, "<br>");
    if (a.we_make) $("#about-we-make").innerHTML = lines(a.we_make);
    if (a.status) $("#about-status").innerHTML = lines(a.status);
    if (a.approach) $("#about-approach").innerHTML = lines(a.approach);
    const c = site.contact || {};
    if (c.email) { const mail = $("#contact-mail"); mail.href = "mailto:" + c.email.trim(); mail.textContent = c.email.trim().toUpperCase(); }
    const socials = [["Instagram", c.instagram], ["TikTok", c.tiktok], ["YouTube", c.youtube]].filter(([, v]) => v && v.link);
    if (c.instagram || c.tiktok || c.youtube) {
      $("#contact-social").innerHTML = socials.map(([name, v]) =>
        `<li><a href="${esc(v.link)}" target="_blank" rel="noopener">${name} <span>${esc(v.handle || "")}</span></a></li>`).join("");
    }
  }

  /* ---------- top bar look ---------- */
  if (site && site.top_bar) {
    const tb = site.top_bar, root = document.documentElement.style;
    const n = Number(tb.darkness);
    if (tb.darkness !== "" && tb.darkness != null && !isNaN(n)) root.setProperty("--bar-alpha", Math.min(100, Math.max(0, n)) / 100);
    if (tb.blur === false) root.setProperty("--bar-blur", "0px");
  }

  /* ---------- editable small texts (labels, marquee, footer) ---------- */
  const withSeps = t => esc(t).replace(/(\/|†|✝|✕|⛧|·)/g, '<span class="sep">$1</span>');
  const tx = (site && site.texts) || {};
  const setText = (sel, val) => { if (val != null && String(val).trim() !== "") $(sel).innerHTML = withSeps(val); };
  setText("#txt-bar", tx.top_bar_middle);
  setText("#txt-tagline", tx.hero_tagline);
  (function slogan() {   // slogan under the logo: empty in the CMS = hidden
    const el = $("#txt-slogan");
    if (site && site.texts && "slogan" in site.texts) {
      const v = String(site.texts.slogan || "").trim();
      if (!v) { el.hidden = true; return; }
      el.textContent = v;
    }
    const size = Number(tx.slogan_size);   // 100 = the original (very big) size
    if (tx.slogan_size !== "" && tx.slogan_size != null && !isNaN(size)) {
      el.style.setProperty("--slogan-scale", Math.min(200, Math.max(20, size)) / 100);
    }
    const px = (v, lo, hi) => (v === "" || v == null || isNaN(Number(v))) ? null : Math.min(hi, Math.max(lo, Number(v))) + "px";
    const above = px(tx.slogan_space_above, -80, 300), below = px(tx.slogan_space_below, -40, 300);
    if (above) el.style.setProperty("--slogan-above", above);
    if (below) el.style.setProperty("--slogan-below", below);
    const f = tx.slogan_font;
    if (["gothic", "sans", "mono"].includes(f)) el.className = "hero__slogan is-" + f;
  })();
  setText("#txt-corner-r", tx.hero_corner_right);
  setText("#txt-footer", tx.footer_line);
  if (tx.hero_corner_left != null && String(tx.hero_corner_left).trim() !== "") {
    $("#txt-corner-l").innerHTML = withSeps(tx.hero_corner_left).replace("{count}", '<span id="count-hero"></span>');
    if (!$("#count-hero")) $("#txt-corner-l").insertAdjacentHTML("beforeend", '<span id="count-hero" hidden></span>');
  }
  if (tx.marquee && String(tx.marquee).trim()) {
    const t = String(tx.marquee).trim() + " ";
    const tr = $(".marquee__track");
    tr.dataset.text = t;
    tr.innerHTML = `<span>${esc(t.repeat(4))}</span><span>${esc(t.repeat(4))}</span>`;
  }

  /* giant cropped word behind About (never the brand name: the logo is only ever the SVG) */
  (function bigWord() {
    const el = $("#about-bigword");
    const a = (site && site.about) || {};
    const word = String(a.background_word == null ? "" : a.background_word).trim();
    if (!word || /naopaki/i.test(word)) return;
    el.textContent = word;
    el.classList.add(a.background_word_style === "sans" ? "is-sans" : "is-gothic");
  })();

  /* optional ambient sound, muted until the visitor turns it on */
  (function sound() {
    const s = (site && site.sound) || {};
    const file = path(s.file);
    if (!file || s.enabled === false) return;
    const btn = $("#sound-toggle");
    const audio = new Audio(file);
    audio.loop = true; audio.preload = "none";
    audio.volume = Math.min(1, Math.max(0, (Number(s.volume) || 60) / 100));
    btn.hidden = false;
    btn.addEventListener("click", () => {
      const on = btn.getAttribute("aria-pressed") !== "true";
      btn.setAttribute("aria-pressed", String(on));
      btn.querySelector("span").textContent = on ? "[On]" : "[Off]";
      if (on) audio.play().catch(() => {}); else audio.pause();
    });
  })();

  /* logo glitch: a split-second monochrome tear every few seconds */
  if (look.logo_glitch !== false && !reduceMotion) {
    const logo = $(".hero__logo");
    const tick = () => {
      if (!document.hidden) {
        logo.classList.add("is-glitching");
        setTimeout(() => logo.classList.remove("is-glitching"), 260);
      }
      setTimeout(tick, 3500 + Math.random() * 4000);
    };
    setTimeout(tick, 2500);
  }

  /* ---------- store (#store): placeholder page, texts + menu item editable ---------- */
  (function store() {
    const cfg = (site && site.store) || {};
    const panel = $("#store"), link = $("#nav-store");
    if (cfg.show_in_menu === false) { link.remove(); }
    if (cfg.label && String(cfg.label).trim()) {
      $("#store-label").innerHTML = esc(String(cfg.label).trim()).replace(/(\[|\])/g, '<span class="sep">$1</span>');
    }
    if (cfg.sublabel != null && String(cfg.sublabel).trim() !== "") $("#store-sub").textContent = String(cfg.sublabel).trim();
    if (cfg.menu_name && String(cfg.menu_name).trim()) link.textContent = String(cfg.menu_name).trim();
    const sync = () => {
      const on = location.hash === "#store" && cfg.show_in_menu !== false;
      panel.hidden = !on;
      link.classList.toggle("is-active", on);
      document.body.classList.toggle("is-store", on);
      if (on) document.title = "Store — NAOPAKI";
      else if (!location.hash.startsWith("#work/")) document.title = "NAOPAKI — Visual Works";
    };
    window.addEventListener("hashchange", sync);
    sync();
  })();

  /* ---------- hero slideshow ---------- */
  (function slideshow() {
    const box = $("#hero-slides");
    const cfg = (site && site.slideshow) || {};
    const imgs = (cfg.images || []).map(path).filter(Boolean);
    box.classList.toggle("is-bw", cfg.black_and_white !== false);
    box.classList.toggle("is-crushed", look.slideshow_contrast === "crushed");
    const mode = reduceMotion ? "fade" : (look.slideshow_transition || "fade");
    box.dataset.transition = mode;
    const flash = $("#hero-flash");
    if (!imgs.length) return;
    box.innerHTML = imgs.map((src, i) => `<div class="hero__slide${i === 0 ? " is-on" : ""}" style="background-image:url('${esc(src)}')"></div>`).join("");
    if (imgs.length < 2) return;
    const slides = $$(".hero__slide", box);
    const ms = Math.max(2, Number(cfg.seconds) || 5) * 1000;
    let i = 0;
    setInterval(() => {
      if (document.hidden) return;
      slides[i].classList.remove("is-on");
      i = (i + 1) % slides.length;
      slides[i].classList.add("is-on");
      if (mode === "flash") { flash.classList.remove("is-on"); void flash.offsetWidth; flash.classList.add("is-on"); }
    }, ms);
  })();

  /* ---------- counts & year ---------- */
  $("#count-hero").textContent = pad(projects.length, 3);
  $("#count-work").textContent = "[" + pad(projects.length) + "]";
  $("#year").textContent = new Date().getFullYear();

  /* ---------- endless marquee ----------
     One "half" is filled with the phrase until it is wider than the screen,
     then the half is duplicated; the track slides exactly one half and loops. */
  const track = $(".marquee__track");
  function buildMarquee() {
    const text = track.dataset.text;
    if (!text) return;
    track.innerHTML = "";
    const half = document.createElement("div");
    half.style.display = "flex";
    track.appendChild(half);
    do {
      const s = document.createElement("span");
      s.textContent = text;
      half.appendChild(s);
    } while (half.scrollWidth < window.innerWidth + 200 && half.children.length < 50);
    track.appendChild(half.cloneNode(true));
    track.style.setProperty("--marquee-time", (half.scrollWidth / 60) + "s"); // ~60px per second at any width
  }
  try { buildMarquee(); } catch (e) { /* keep the text already in the page */ }
  let mqTimer;
  window.addEventListener("resize", () => { clearTimeout(mqTimer); mqTimer = setTimeout(buildMarquee, 200); });

  /* ---------- build work list ---------- */
  const list = $("#work-list");
  list.innerHTML = projects.map((p, i) => `
    <li class="work__item" data-type="${esc(p.type)}" style="--tone:${p.coverTone}">
      <a href="#work/${p.slug}" data-index="${i}">
        <img class="work__thumb" src="${esc(p.cover)}" alt="" loading="lazy">
        <span class="work__num">${pad(i + 1)}</span>
        <span class="work__title">${esc(p.title)}</span>
        <span class="work__type">${esc(p.type)}</span>
        <span class="work__year">${esc(p.year)}</span>
        <span class="work__arrow">→</span>
      </a>
    </li>`).join("");

  /* ---------- filter & view toggles ---------- */
  $$("[data-filter]").forEach(btn => btn.addEventListener("click", () => {
    $$("[data-filter]").forEach(b => b.classList.toggle("is-on", b === btn));
    const f = btn.dataset.filter;
    $$(".work__item", list).forEach(li => li.classList.toggle("is-hidden", f !== "ALL" && li.dataset.type !== f));
  }));
  const setView = v => {
    list.dataset.view = v;
    $$("[data-view]").forEach(b => b.classList.toggle("is-on", b.dataset.view === v));
  };
  $$("[data-view]").forEach(btn => btn.addEventListener("click", () => setView(btn.dataset.view)));

  /* ---------- cursor-following preview (list view, mouse only) ---------- */
  const preview = $("#hover-preview");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (finePointer) {
    let x = 0, y = 0, tx = 0, ty = 0, raf = null;
    const loop = () => {
      x += (tx - x) * 0.18; y += (ty - y) * 0.18;
      preview.style.left = x + "px"; preview.style.top = y + "px";
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(loop) : null;
    };
    list.addEventListener("mousemove", e => {
      tx = e.clientX + 120; ty = e.clientY;
      if (!raf) raf = requestAnimationFrame(loop);
    });
    $$(".work__item a", list).forEach(a => {
      a.addEventListener("mouseenter", () => {
        if (list.dataset.view !== "list") return;
        preview.src = projects[a.dataset.index].cover;
        preview.style.setProperty("--tone", projects[a.dataset.index].coverTone);
        preview.classList.add("is-on");
      });
      a.addEventListener("mouseleave", () => preview.classList.remove("is-on"));
    });
  }

  /* ---------- project view ---------- */
  const view = $("#project");
  const scroller = $("#project-scroll");
  let current = -1;
  let lastFocus = null;

  function mediaHTML(m) {
    if (m.type === "image") {
      return `<figure style="margin:0"><img src="${esc(m.src)}" alt="${esc(m.alt)}" loading="lazy"></figure>`;
    }
    if (m.type === "youtube") {
      return `<div class="embed"><iframe src="https://www.youtube-nocookie.com/embed/${m.id}?rel=0&modestbranding=1&color=white"
        title="Video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div>`;
    }
    if (m.type === "vimeo") {
      return `<div class="embed"><iframe src="https://player.vimeo.com/video/${m.id}?color=EEEDE7&title=0&byline=0&portrait=0&dnt=1"
        title="Video" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`;
    }
    if (m.type === "video") {
      return `<div class="embed"><video src="${esc(m.src)}" controls playsinline preload="metadata"></video></div>`;
    }
    return "";
  }

  function render(i) {
    const p = projects[i];
    current = i;
    document.title = p.title.toUpperCase() + " — NAOPAKI";
    $("#project-index").textContent = pad(i + 1) + " / " + pad(projects.length);
    $("#project-title").textContent = p.title;
    $("#project-meta").innerHTML = `<span>${esc(p.type)}</span><span>${esc(p.year)}</span>${p.line ? `<span>${esc(p.line)}</span>` : ""}`;
    const media = $("#project-media");
    media.innerHTML = p.media.map(mediaHTML).join("");
    media.style.setProperty("--tone", p.photoTone);
    // tall photos sit side by side in pairs; a tall photo without a partner is centred
    const imgs = $$("img", media);
    Promise.all(imgs.map(img => img.complete && img.naturalWidth ? Promise.resolve()
      : new Promise(r => { img.addEventListener("load", r, { once: true }); img.addEventListener("error", r, { once: true }); })))
      .then(() => {
        if (current !== i) return;
        let run = [];
        const flush = () => { if (run.length % 2) run[run.length - 1].classList.replace("is-portrait", "is-solo"); run = []; };
        [...media.children].forEach(el => {
          const img = el.querySelector("img");
          if (img) img.classList.add("is-loaded");
          if (img && img.naturalHeight > img.naturalWidth) { el.classList.add("is-portrait"); run.push(el); }
          else flush();
        });
        flush();
      });
    const next = projects[(i + 1) % projects.length];
    $("#project-next").href = "#work/" + next.slug;
    $("#project-next-title").textContent = next.title;
    scroller.scrollTop = 0;
  }

  function open(i) {
    if (!view.classList.contains("is-open")) lastFocus = document.activeElement;
    render(i);
    view.hidden = false;
    document.body.classList.add("is-locked");
    requestAnimationFrame(() => requestAnimationFrame(() => view.classList.add("is-open")));
    view.focus({ preventScroll: true });
  }

  function close() {
    if (view.hidden) return;
    view.classList.remove("is-open");
    document.body.classList.remove("is-locked");
    $$("video, iframe", view).forEach(el => el.tagName === "VIDEO" ? el.pause() : (el.src = "about:blank"));
    document.title = "NAOPAKI — Visual Works";
    current = -1;
    setTimeout(() => { if (current === -1) view.hidden = true; }, 600);
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }

  /* hash routing: #work/slug opens a project, so links are shareable */
  function route() {
    const m = location.hash.match(/^#work\/(.+)$/);
    if (m) {
      const i = projects.findIndex(p => p.slug === m[1]);
      if (i > -1) return open(i);
    }
    close();
  }
  window.addEventListener("hashchange", route);
  route();

  /* ---------- clean media: lift grain + scan lines off attached photos/videos on project & artist pages ---------- */
  const cleanSync = () => html.classList.toggle("clean-media",
    look.clean_media !== false && /^#(work|artists)\/.+/.test(location.hash));
  window.addEventListener("hashchange", cleanSync);
  cleanSync();

  /* ---------- email chooser: every mailto: link asks where to write from
     (Gmail / Outlook / Yahoo in a new tab, the device's mail app, or copy the address) ---------- */
  (function emailChooser() {
    const box = $("#mailpick");
    const isPhone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
    const cfg = (site && site.contact) || {};
    if (String(cfg.chooser_title || "").trim()) $("#mailpick-title").textContent = String(cfg.chooser_title).trim();
    $("#mp-default-label").textContent = isPhone ? "Choose a mail app on this phone" : "Mail app on this computer";
    let lastFocus = null;
    const open = (to, subject, body) => {
      const q = (k, v) => v ? "&" + k + "=" + encodeURIComponent(v) : "";
      $("#mailpick-addr").textContent = to;
      $("#mp-gmail").href = "https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(to) + q("su", subject) + q("body", body);
      $("#mp-outlook").href = "https://outlook.live.com/mail/0/deeplink/compose?to=" + encodeURIComponent(to) + q("subject", subject) + q("body", body);
      $("#mp-yahoo").href = "https://compose.mail.yahoo.com/?to=" + encodeURIComponent(to) + q("subject", subject) + q("body", body);
      $("#mp-default").href = "mailto:" + to + (subject || body ? "?" + (q("subject", subject) + q("body", body)).slice(1) : "");
      $("#mp-copy-state").textContent = "\u29C9";
      box.dataset.addr = to;
      lastFocus = document.activeElement;
      box.hidden = false;
      $("#mp-gmail").focus();
    };
    const close = () => { box.hidden = true; if (lastFocus && lastFocus.focus) lastFocus.focus(); };
    document.addEventListener("click", e => {
      const a = e.target.closest && e.target.closest('a[href^="mailto:"]');
      if (!a || a.id === "mp-default") return;
      e.preventDefault();
      const raw = a.getAttribute("href").slice(7);
      const [addr, qs] = raw.split("?");
      const p = new URLSearchParams(qs || "");
      open(decodeURIComponent(addr), p.get("subject") || "", p.get("body") || "");
    });
    box.addEventListener("click", e => {
      if (e.target === box || e.target.closest("[data-mp-close]")) close();
      else if (e.target.closest("#mailpick a")) setTimeout(close, 50);
    });
    $("#mp-copy").addEventListener("click", async () => {
      const t = box.dataset.addr || "";
      try { await navigator.clipboard.writeText(t); }
      catch (err) {
        const ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta);
        ta.select(); try { document.execCommand("copy"); } catch (e2) { /* ignore */ } ta.remove();
      }
      $("#mp-copy-state").textContent = "Copied";
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !box.hidden) { e.stopImmediatePropagation(); close(); } }, true);
  })();

  /* ---------- phone menu: "Menu [+]" opens the top menu as a list ---------- */
  (function phoneMenu() {
    const bar = $(".bar"), btn = $("#menu-toggle");
    const set = open => {
      bar.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", String(open));
      btn.querySelector("span").textContent = open ? "[-]" : "[+]";
    };
    btn.addEventListener("click", () => set(!bar.classList.contains("is-open")));
    $$("#main-nav a").forEach(a => a.addEventListener("click", () => set(false)));
    window.addEventListener("hashchange", () => set(false));
    document.addEventListener("keydown", e => { if (e.key === "Escape") set(false); });
  })();

  /* ---------- sound: price list at #sound (content/sound.json, "Sound / prices" in Pages CMS) ---------- */
  await (async function soundSection() {
    const d = (await getJSON("content/sound.json")) || {};
    const page = $("#sound-page"), link = $("#nav-sound");
    if (d.show_in_menu === false) { link.remove(); return; }
    const clean = v => String(v == null ? "" : v).trim();
    if (clean(d.menu_name)) link.textContent = clean(d.menu_name);
    const title = clean(d.title) || "Sound";
    $("#sound-title").textContent = title;
    $("#sound-intro").textContent = clean(d.intro);
    const services = (Array.isArray(d.services) ? d.services : []).filter(s => s && clean(s.title) && s.hidden !== true);
    $("#sound-count").textContent = "[" + pad(services.length) + "]";
    let html = "", section = null;
    services.forEach((s, i) => {
      const sec = clean(s.section);
      if (sec && sec !== section) html += `<p class="sound__section mono">${esc(sec)}</p>`;
      section = sec || section;
      const includes = clean(s.includes).split(/\n+/).map(clean).filter(Boolean);
      const rates = (Array.isArray(s.prices) ? s.prices : []).filter(p => p && (clean(p.price) || clean(p.label)));
      const single = rates.length === 1 && !clean(rates[0].label);
      html += `<article class="sound__item">
        <span class="sound__num">${pad(i + 1)}</span>
        <div>
          <h3 class="sound__name">${esc(s.title)}</h3>
          ${clean(s.note) ? `<p class="sound__note">${esc(s.note)}</p>` : ""}
          ${includes.length ? `<ul class="sound__includes">${includes.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
        </div>
        <div class="sound__price">${single ? esc(rates[0].price) : ""}</div>
        ${!single && rates.length ? `<ul class="sound__rates">${rates.map(r => `<li><span>${esc(r.label)}</span><b>${esc(r.price)}</b></li>`).join("")}</ul>` : ""}
      </article>`;
    });
    $("#sound-list").innerHTML = html || `<p class="artists__empty mono">Coming soon.</p>`;
    $("#sound-terms").innerHTML = (Array.isArray(d.terms) ? d.terms : []).map(t => clean(typeof t === "object" && t ? t.text : t)).filter(Boolean)
      .map(t => `<li>${esc(t)}</li>`).join("");
    const cta = $("#sound-cta");
    const email = clean(site && site.contact && site.contact.email);
    if (clean(d.cta_text) === "" && d.cta_text !== undefined) $("#sound-cta-wrap").hidden = true;
    cta.textContent = clean(d.cta_text) || "Book a session";
    cta.href = clean(d.cta_link) || (email ? "mailto:" + email + "?subject=" + encodeURIComponent(title + " enquiry") : "#contact");
    $("#sound-cta-note").textContent = clean(d.cta_note);

    const scrollEl = $("#sound-scroll");
    function soundRoute() {
      const on = location.hash === "#sound";
      const was = !page.hidden;
      page.hidden = !on;
      link.classList.toggle("is-active", on);
      if (on) {
        document.body.classList.add("is-locked");
        document.title = title + " | NAOPAKI";
        if (!was) scrollEl.scrollTop = 0;
      } else if (was && !/^#(work\/|artists|store)/.test(location.hash)) {
        document.body.classList.toggle("is-locked", !view.hidden);
        document.title = "NAOPAKI — Visual Works";
      }
    }
    window.addEventListener("hashchange", soundRoute);
    soundRoute();
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !page.hidden) location.hash = "top"; });
  })();

  /* ---------- artists: #artists (list) and #artists/<name> (portfolio) ---------- */
  (function artistsSection() {
    const cfg = (site && site.artists_page) || {};
    const page = $("#artists-page"), link = $("#nav-artists");
    if (cfg.show_in_menu === false) { link.remove(); return; }
    if (cfg.menu_name && String(cfg.menu_name).trim()) link.textContent = String(cfg.menu_name).trim();
    const pageTitle = (cfg.title && String(cfg.title).trim()) || "Artists";
    $("#artists-title").textContent = pageTitle;
    if (cfg.intro) $("#artists-intro").textContent = String(cfg.intro).trim();

    const STATUS = { roster: "Roster", "in-progress": "In progress", "worked-with": "Worked with" };
    const PLATFORMS = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", spotify: "Spotify",
      "apple-music": "Apple Music", soundcloud: "SoundCloud", x: "X", facebook: "Facebook", website: "Website", other: "Link" };
    const used = {};
    const artists = (Array.isArray(rawArtists) ? rawArtists : []).filter(a => a && a.name && a.hidden !== true).map(a => {
      let slug = slugify(a.name);
      if (used[slug]) slug += "-" + (++used[slug]); else used[slug] = 1;
      const tone = TONES[["natural", "bw", "crushed"].includes(a.colours) ? a.colours : "natural"];
      const photos = (Array.isArray(a.photos) ? a.photos : []).map(path).filter(Boolean);
      return {
        slug, name: String(a.name), status: STATUS[a.status] ? a.status : "", line: a.line || "", bio: a.bio || "",
        portrait: path(a.portrait) || photos[0] || "", photos, tone,
        video: parseVideoLink(a.latest_video) || (a.video_file ? { type: "video", src: path(a.video_file) } : null),
        links: (Array.isArray(a.links) ? a.links : []).filter(l => l && l.url && String(l.url).trim())
          .map(l => ({ name: (l.label && String(l.label).trim()) || PLATFORMS[l.platform] || "Link", url: String(l.url).trim(), handle: l.handle || "" }))
      };
    });

    /* list page */
    $("#artists-count").textContent = "[" + pad(artists.length) + "]";
    const grid = $("#artists-grid");
    grid.innerHTML = artists.length ? artists.map((a, i) => `
      <li class="artists__card" data-status="${esc(a.status)}" style="--tone:${a.tone}">
        <a href="#artists/${a.slug}">
          <div class="artists__photo">${a.portrait ? `<img src="${esc(a.portrait)}" alt="" loading="lazy">` : ""}</div>
          <div class="artists__info">
            <span class="artists__num">${pad(i + 1)}</span>
            <span class="artists__status">${esc(STATUS[a.status] || "")}</span>
            <span class="artists__name">${esc(a.name)}</span>
          </div>
        </a>
      </li>`).join("") : `<li class="artists__empty mono">Coming soon.</li>`;
    const statuses = Object.keys(STATUS).filter(s => artists.some(a => a.status === s));
    if (statuses.length > 1) {
      const f = $("#artists-filters");
      f.innerHTML = `<button type="button" data-astatus="" class="is-on">All</button>` +
        statuses.map(s => `<button type="button" data-astatus="${s}">${STATUS[s]}</button>`).join("");
      $$("button", f).forEach(b => b.addEventListener("click", () => {
        $$("button", f).forEach(x => x.classList.toggle("is-on", x === b));
        $$(".artists__card", grid).forEach(li => li.classList.toggle("is-hidden", !!b.dataset.astatus && li.dataset.status !== b.dataset.astatus));
      }));
    }

    /* portfolio page */
    const viewEl = $("#artist-view"), indexEl = $("#artists-index"), scrollEl = $("#artists-scroll");
    let shown = "";
    function videoHTML(v) {
      if (!v) return "";
      if (v.type === "youtube") return `<div class="embed"><iframe src="https://www.youtube-nocookie.com/embed/${v.id}?rel=0&modestbranding=1&color=white" title="Latest video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div>`;
      if (v.type === "vimeo") return `<div class="embed"><iframe src="https://player.vimeo.com/video/${v.id}?color=EEEDE7&title=0&byline=0&portrait=0&dnt=1" title="Latest video" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`;
      return `<div class="embed"><video src="${esc(v.src)}" controls playsinline preload="metadata"></video></div>`;
    }
    function showArtist(i) {
      const a = artists[i];
      shown = a.slug;
      document.title = a.name.toUpperCase() + " | NAOPAKI";
      $("#artist-index").textContent = pad(i + 1) + " / " + pad(artists.length);
      $("#artist-name").textContent = a.name;
      $("#artist-meta").innerHTML = [STATUS[a.status], a.line].filter(Boolean).map(t => `<span>${esc(t)}</span>`).join("");
      $("#artist-bio").textContent = a.bio;
      $("#artist-video").innerHTML = videoHTML(a.video);
      $("#artist-video-block").hidden = !a.video;
      const ph = $("#artist-photos");
      ph.style.setProperty("--tone", a.tone);
      ph.innerHTML = a.photos.map(src => `<figure><img src="${esc(src)}" alt="${esc(a.name)}" loading="lazy"></figure>`).join("");
      $("#artist-photos-block").hidden = !a.photos.length;
      ph.classList.toggle("is-one", a.photos.length === 1);
      $("#artist-links").innerHTML = a.links.map(l =>
        `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.name)} <span>${esc(l.handle) || "&nearr;"}</span></a></li>`).join("");
      $("#artist-links-block").hidden = !a.links.length;
      const prev = artists[(i - 1 + artists.length) % artists.length], next = artists[(i + 1) % artists.length];
      $("#artist-prev").href = "#artists/" + prev.slug;
      $("#artist-next").href = "#artists/" + next.slug;
      $(".artist__nav").hidden = artists.length < 2;
      indexEl.hidden = true; viewEl.hidden = false;
      scrollEl.scrollTop = 0;
    }
    function showIndex(fromArtist) {
      $("#artist-video").innerHTML = "";          // stops a playing video
      shown = "";
      viewEl.hidden = true; indexEl.hidden = false;
      document.title = pageTitle + " | NAOPAKI";
      if (!fromArtist) scrollEl.scrollTop = 0;
    }
    function artistsRoute() {
      const h = location.hash;
      const m = h.match(/^#artists\/(.+)$/);
      const on = h === "#artists" || !!m;
      const wasArtist = !!shown;
      page.hidden = !on;
      link.classList.toggle("is-active", on);
      document.body.classList.toggle("is-locked", on || !view.hidden || h === "#sound");
      if (!on) {
        if (wasArtist) $("#artist-video").innerHTML = "";
        shown = "";
        if (!/^#(work\/|store|sound)/.test(h)) document.title = "NAOPAKI — Visual Works";
        return;
      }
      const i = m ? artists.findIndex(a => a.slug === decodeURIComponent(m[1])) : -1;
      if (i > -1) showArtist(i); else showIndex(wasArtist);
    }
    window.addEventListener("hashchange", artistsRoute);
    artistsRoute();
    document.addEventListener("keydown", e => {
      if (e.key !== "Escape" || page.hidden || !view.hidden) return;
      location.hash = shown ? "artists" : "top";
    });
  })();

  const goto = i => { location.hash = "work/" + projects[(i + projects.length) % projects.length].slug; };
  $("[data-close]", view).addEventListener("click", () => {
    history.pushState("", document.title, location.pathname + location.search + "#work");
    close();
  });
  $$("[data-step]", view).forEach(b => b.addEventListener("click", () => goto(current + Number(b.dataset.step))));

  document.addEventListener("keydown", e => {
    if (current === -1) return;
    if (e.key === "Escape") $("[data-close]", view).click();
    if (e.key === "ArrowRight") goto(current + 1);
    if (e.key === "ArrowLeft") goto(current - 1);
  });
})();
