/* Ferzi 3D – webshop szkriptek (keretrendszer nélkül) */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const EN = document.documentElement.lang === "en", T = (hu, en) => (EN ? en : hu);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- mérés (RENDSZER.md 10. fejezet): események a rendelésfogadó Apps Scripten át a Sheet „Események” fülére ----------
  const EP = document.documentElement.dataset.endpoint || "";
  const SID = (() => { const r = Math.random().toString(36).slice(2, 10); try { let x = sessionStorage.getItem("fz_sid"); if (!x) { x = r; sessionStorage.setItem("fz_sid", x); } return x; } catch (e) { return r; } })();
  const sentOnce = new Set();
  const track = window.fzTrack = (event, detail = "", once = true) => {
    if (once) { if (sentOnce.has(event)) return; sentOnce.add(event); }
    if (!EP || /github\.io$|localhost|127\.0\.0\.1/.test(location.hostname)) return;
    fetch(EP, { method: "POST", mode: "no-cors", keepalive: true, headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ kind: "event", session: SID, event, detail: String(detail).slice(0, 300), ts: new Date().toISOString(), page: location.pathname }) }).catch(() => {});
  };
  window.fzSession = SID;
  track("page_view", document.referrer || "");
  { const q = new URLSearchParams(location.search), u = ["source", "medium", "campaign"].map((k) => q.get("utm_" + k) ? `${k}=${encodeURIComponent(q.get("utm_" + k))}` : "").filter(Boolean).join("&");
    if (u) track("source", u); }
  const pageName = (EN ? "en_" : "") + ((location.pathname.split("/").pop() || "index.html").replace(".html", "") || "index");
  track("view_" + pageName);
  const isSeo = /^(en_)?(3d-printing-|large-format|carbon-fibre|sla-resin|multicolour|replacement-parts|prototyping|custom-3d|automation-|guide-|3d-nyomtatas-|nagy-meretu|karbonszalas|sla-gyanta|tobbszinu|alkatreszpotlas|prototipusgyartas|egyedi-3d|automatizalas-|utmutato)/.test(pageName);
  { let maxp = 0; addEventListener("scroll", () => { const h = document.documentElement.scrollHeight - innerHeight; if (h <= 0) return;
      const p = Math.round(scrollY / h * 100); if (p > maxp) { maxp = p; [25, 50, 75, 100].forEach((m) => { if (p >= m) track("scroll_" + m); }); } }, { passive: true });
    let vis = 0; setInterval(() => { if (document.visibilityState !== "visible") return; vis++; if ([10, 30, 60, 180].includes(vis)) track("time_" + vis + "s"); }, 1000);
    if ("IntersectionObserver" in window) { const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { track("section_" + e.target.id); io.unobserve(e.target); } }), { rootMargin: "0px 0px -45% 0px" });
      ["amit", "galeria", "szolgaltatasok", "folyamat", "kapcsolat"].forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); }); }
    addEventListener("pagehide", () => track("leave", Math.round(performance.now() / 1000) + "s / " + maxp + "%"), { once: true });
    document.addEventListener("click", (e) => { const a = e.target.closest("a[href]"); if (!a) return; const h = a.getAttribute("href");
      if (/(nyomtatas|print)\.html/.test(h)) { track(isSeo ? "seo_cta" : "cta_upload", pageName); }
      else if (/(ajanlat|tervezes|quote|design)\.html/.test(h)) track(isSeo ? "seo_cta" : "cta_quote", pageName);
      if (/cults3d\.com/.test(h)) track("cults_click", pageName + (a.dataset.m ? ":" + a.dataset.m : ""), false);
      if (a.classList.contains("mat-go")) track("mat_go", a.closest(".mat")?.dataset.name || "", false); });
    $$("form").forEach((f) => f.addEventListener("focusin", () => track("form_start", f.getAttribute("name") || f.id || ""), { once: true }));
    $$("#usef .chip").forEach((c) => c.addEventListener("click", () => track("mat_filter", c.dataset.u, false)));
    $$("details.adv").forEach((d) => d.addEventListener("toggle", () => d.open && track("calc_adv")));
  }

  // fejléc: görgetéskor tömör háttér
  const hdr = $(".hdr");
  const onScroll = () => hdr && hdr.classList.toggle("solid", scrollY > 20 || document.body.dataset.page !== "home");
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  // mobil menü
  const burger = $(".burger"), nav = $(".nav");
  burger && burger.addEventListener("click", () => { const o = nav.classList.toggle("open"); burger.setAttribute("aria-expanded", o); });

  // megjelenés görgetésre
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
  $$(".rv,.step").forEach((el) => io.observe(el));

  // számláló
  const cio = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; cio.unobserve(e.target);
    const el = e.target, end = +el.dataset.count, suf = el.dataset.suffix || "", t0 = performance.now(), dur = reduce ? 0 : 1600;
    const fmt = (n) => Math.round(n).toLocaleString("hu-HU").replace(/ /g, " ");
    const tick = (t) => { const k = dur ? Math.min(1, (t - t0) / dur) : 1; el.textContent = fmt(end * (1 - Math.pow(1 - k, 4))) + suf; if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }), { threshold: .4 });
  $$("[data-count]").forEach((el) => cio.observe(el));

  // ---------- 3D nyitórész: görgetésre összeálló hajtómű ----------
  const h3 = $("#h3d");
  if (h3) {
    let prog = 0;
    const bar = $(".bar", h3), ph = $$(".phase span", h3);
    const upd = () => {
      const r = h3.getBoundingClientRect();
      prog = reduce ? 1 : Math.min(1, Math.max(0, -r.top / Math.max(1, h3.offsetHeight - innerHeight)));
      bar.style.width = (prog * 100) + "%";
      let on = 0; ph.forEach((s, i) => { if (prog >= +s.dataset.from) on = i; });
      ph.forEach((s, i) => s.classList.toggle("on", i === on));
    };
    addEventListener("scroll", upd, { passive: true }); upd();
    const gl = (() => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; } })();
    // A 3D-s bolygómű (526 KB) csak az első érintés/görgetés/egérmozdulat után töltődik be: addig az állókép látszik,
    // így az oldal azonnal kész és gyors (mobilon is), a 3D pedig akkor indul, amikor a látogató már ott van.
    let started = false;
    const EV = ["pointermove", "pointerdown", "touchstart", "scroll", "keydown", "wheel"];
    const go = () => {
      if (started) return; started = true; EV.forEach((e) => removeEventListener(e, go));
      import("./hero3d.min.js").then((m) => { m.startHero($("#gear"), () => prog); h3.classList.add("gl-on"); }).catch(() => h3.classList.add("nogl"));
    };
    if (!gl || matchMedia("(prefers-reduced-motion: reduce)").matches || navigator.connection?.saveData) h3.classList.add("nogl");
    else EV.forEach((e) => addEventListener(e, go, { passive: true, once: true }));
  }

  // ---------- YouTube shorts: kattintásra töltődik be a lejátszó (addig nincs YouTube-süti) ----------
  $$(".shorts").forEach((sec) => {
    const rail = $(".yt-rail", sec), step = () => rail.clientWidth * .85;
    $(".yt-prev", sec)?.addEventListener("click", () => rail.scrollBy({ left: -step(), behavior: "smooth" }));
    $(".yt-next", sec)?.addEventListener("click", () => rail.scrollBy({ left: step(), behavior: "smooth" }));
    $$(".yt-b", sec).forEach((b) => b.addEventListener("click", () => {
      if (b.querySelector("iframe")) return;
      $$(".yt.on", sec).forEach((f) => { f.classList.remove("on"); f.querySelector("iframe")?.remove(); });
      const f = document.createElement("iframe");
      f.src = `https://www.youtube-nocookie.com/embed/${b.dataset.id}?autoplay=1&playsinline=1&rel=0&modestbranding=1`;
      f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.allowFullscreen = true; f.title = b.getAttribute("aria-label");
      b.appendChild(f); b.closest(".yt").classList.add("on"); track("video_play", b.dataset.id, false);
    }));
  });

  // ---------- nyomtatási kalkulátor ----------
  if ($("#calc")) import("./print3d.min.js").then((m) => m.initPrint(JSON.parse($("#pricing").textContent)));

  // ---------- galéria: szűrés + nagyítás ----------
  const gal = $("#gal");
  if (gal) {
    const figs = $$("figure", gal), chipsG = $$(".gal-tools .chip"), lb = $("#lb"), lbImg = $("img", lb);
    let list = figs, cur = 0;
    const filt = (g) => { figs.forEach((f) => f.hidden = g !== "all" && f.dataset.g !== g); chipsG.forEach((c) => c.setAttribute("aria-pressed", c.dataset.g === g)); list = figs.filter((f) => !f.hidden); };
    chipsG.forEach((c) => c.addEventListener("click", () => filt(c.dataset.g)));
    const g0 = new URLSearchParams(location.search).get("g"); if (g0) filt(g0);
    const show = (i) => { cur = (i + list.length) % list.length; lbImg.src = list[cur].dataset.full; };
    figs.forEach((f) => f.addEventListener("click", () => { show(list.indexOf(f)); lb.classList.add("open"); track("gallery_open"); }));
    $(".x", lb).addEventListener("click", () => lb.classList.remove("open"));
    $(".nx", lb).addEventListener("click", () => show(cur + 1)); $(".pv", lb).addEventListener("click", () => show(cur - 1));
    lb.addEventListener("click", (e) => { if (e.target === lb) lb.classList.remove("open"); });
    addEventListener("keydown", (e) => { if (!lb.classList.contains("open")) return; if (e.key === "Escape") lb.classList.remove("open"); if (e.key === "ArrowRight") show(cur + 1); if (e.key === "ArrowLeft") show(cur - 1); });
  }

  // ---------- kiemelt termékek: vízszintes görgetés ----------
  const hs = $(".hs");
  if (hs && !reduce && matchMedia("(min-width: 861px)").matches) {
    const rail = $(".rail", hs);
    const setH = () => { hs.style.height = (rail.scrollWidth - innerWidth + innerHeight * 1.2) + "px"; };
    const move = () => {
      const r = hs.getBoundingClientRect(), max = rail.scrollWidth - innerWidth + 40;
      const p = Math.min(1, Math.max(0, -r.top / (hs.offsetHeight - innerHeight)));
      rail.style.transform = `translate3d(${-p * max}px,0,0)`;
    };
    addEventListener("resize", () => { setH(); move(); }); addEventListener("scroll", move, { passive: true });
    addEventListener("load", () => { setH(); move(); }); setH(); move();
  }

  // ---------- katalógus: kategória (ugrás), keresés, rendezés, lapozás ----------
  const grid = $("#catalog");
  if (grid) {
    const cards = $$(".card", grid), chips = $$(".cat-chips .chip"), q = $("#q"), sort = $("#sort"), empty = $("#empty"), pager = $("#pager"), count = $("#count"), more = $("#more");
    const per = +grid.dataset.per || 12, P0 = new URLSearchParams(location.search);
    const DEF = grid.dataset.default || "all";
    let cat = P0.get("k") || DEF, pg = Math.max(1, +P0.get("p") || 1);
    if (P0.get("q")) q.value = P0.get("q");
    if (P0.get("s")) sort.value = P0.get("s");
    const fold = (x) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const apply = (scroll) => {
      const s = fold((q.value || "").trim()), words = s.split(/\s+/).filter(Boolean);
      const key = sort.value;
      const list = [...cards].sort((a, b) => key === "name" ? a.dataset.name.localeCompare(b.dataset.name, T("hu", "en")) : key === "new" ? (b.dataset.date || "").localeCompare(a.dataset.date || "") : b.dataset.pop - a.dataset.pop);
      list.forEach((c) => grid.appendChild(c));
      const hit = list.filter((c) => (cat === "all" || c.dataset.cat.split(" ").includes(cat)) && words.every((w) => fold(c.dataset.q).includes(w)));
      const pages = Math.max(1, Math.ceil(hit.length / per)); pg = Math.min(pg, pages);
      cards.forEach((c) => (c.hidden = true));
      hit.slice((pg - 1) * per, pg * per).forEach((c) => (c.hidden = false));
      empty.hidden = hit.length > 0;
      if (more) more.hidden = cat !== DEF;
      chips.forEach((c) => { c.setAttribute("aria-pressed", c.dataset.cat === cat); if (c.dataset.cat === cat && c.parentNode.scrollWidth > c.parentNode.clientWidth) c.parentNode.scrollTo({ left: c.offsetLeft - 20, behavior: "smooth" }); });
      count.textContent = hit.length ? T(`${hit.length} modell` + (pages > 1 ? ` · ${pg}. oldal / ${pages}` : ""), `${hit.length} model${hit.length > 1 ? "s" : ""}` + (pages > 1 ? ` · page ${pg} of ${pages}` : "")) : "";
      pager.innerHTML = pages < 2 ? "" : `<button type="button" data-p="${pg - 1}" ${pg === 1 ? "disabled" : ""} aria-label="${T("Előző oldal", "Previous page")}">‹</button>` +
        Array.from({ length: pages }, (_, i) => `<button type="button" data-p="${i + 1}"${i + 1 === pg ? ' aria-current="page"' : ""}>${i + 1}</button>`).join("") +
        `<button type="button" data-p="${pg + 1}" ${pg === pages ? "disabled" : ""} aria-label="${T("Következő oldal", "Next page")}">›</button>`;
      const u = new URL(location);
      [["k", cat === DEF ? "" : cat], ["q", q.value.trim()], ["s", key === "new" ? "" : key], ["p", pg > 1 ? pg : ""]].forEach(([k, v]) => (v ? u.searchParams.set(k, v) : u.searchParams.delete(k)));
      history.replaceState(null, "", u);
      if (scroll) $(".cat-tools").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    };
    chips.forEach((c) => c.addEventListener("click", () => { cat = c.dataset.cat; pg = 1; apply(true); track("catalog_cat", cat, false); }));
    if (more) more.addEventListener("click", () => { cat = "all"; pg = 1; apply(true); track("catalog_cat", "all", false); });
    let tq; q.addEventListener("input", () => { pg = 1; if (q.value.trim() && cat === DEF) cat = "all"; apply(); clearTimeout(tq); tq = setTimeout(() => q.value.trim() && track("catalog_search", q.value.trim(), false), 1200); });
    sort.addEventListener("change", () => { pg = 1; apply(); });
    pager.addEventListener("click", (e) => { const b = e.target.closest("button[data-p]"); if (!b || b.disabled) return; pg = +b.dataset.p; apply(true); });
    apply();
  }

  // ---------- termékgaléria ----------
  const main = $(".gallery .main img");
  $$(".thumbs button").forEach((b) => b.addEventListener("click", () => {
    main.src = b.dataset.full; main.srcset = b.dataset.srcset;
    $$(".thumbs button").forEach((x) => x.setAttribute("aria-current", x === b));
  }));

  // ---------- űrlapok → Google Apps Script (táblázat + e-mail) ----------
  const ENDPOINT = document.documentElement.dataset.endpoint || "";
  const b64 = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.onerror = rej; r.readAsDataURL(file); });
  $$("form[data-netlify]").forEach((form) => {
    const p = new URLSearchParams(location.search);
    if (p.get("t") && form.elements.subject) form.elements.subject.value = p.get("t");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const ok = $(".ok-msg", form), btn = form.querySelector("button[type=submit]");
      const say = (t) => { ok.hidden = false; ok.textContent = t; ok.scrollIntoView({ block: "nearest", behavior: "smooth" }); };
      if (!ENDPOINT || /github\.io$/.test(location.hostname)) return say(T("Előnézet: itt az űrlap még nem küld. Élesben azonnal megérkezik hozzánk.", "Preview: the form doesn't send here yet. On the live site it reaches us instantly."));
      btn.disabled = true; const label = btn.innerHTML; btn.textContent = T("Küldés…", "Sending…");
      try {
        const fields = {}, fd = new FormData(form);
        for (const [k, v] of fd) if (!(v instanceof File)) fields[k] = v;
        form.querySelectorAll("input[type=checkbox]").forEach((c) => { fields[c.name] = c.checked; });
        const fi = form.querySelector("input[type=file]"), f = fi && fi.files[0];
        if (f && f.size > 40 * 1048576) throw new Error(T("A fájl nagyobb 40 MB-nál – kérjük, tömörítsd, vagy írd meg, és küldünk feltöltő linket.", "The file is larger than 40 MB – please compress it, or tell us and we'll send you an upload link."));
        const payload = { form: form.getAttribute("name"), fields, meta: ($("#calc") || {})._meta || {}, page: location.pathname, session: SID,
          file: f ? { name: f.name, mime: f.type || "application/octet-stream", data: await b64(f) } : null };
        const r = await fetch(ENDPOINT, { method: "POST", body: JSON.stringify(payload) });
        const j = await r.json();
        if (!j.ok) throw new Error(j.error === "email" ? T("Kérjük, ellenőrizd az e-mail címet.", "Please check your e-mail address.") : "");
        track("form_send", form.getAttribute("name") || ""); form.reset(); say(T(`Köszönjük! Megkaptuk (azonosító: ${j.id}). Visszaigazolást küldtünk e-mailben, és hamarosan jelentkezünk.`, `Thank you! We've received it (ID: ${j.id}). We'll reply by e-mail shortly.`));
      } catch (err) { say(err.message || T("Hoppá, nem sikerült elküldeni. Kérjük, próbáld újra, vagy írj nekünk e-mailt.", "Oops, sending failed. Please try again, or e-mail us.")); }
      btn.disabled = false; btn.innerHTML = label;
    });
  });
})();
// projekt-albumok: lapozás gombbal, húzással, számláló + pöttyök
document.querySelectorAll(".album").forEach((al) => {
  const tr = al.querySelector(".al-track"), n = +al.dataset.n, cnt = al.querySelector(".al-count"), dots = al.querySelectorAll(".al-dots i");
  if (n < 2) return;
  const cur = () => Math.round(tr.scrollLeft / tr.clientWidth);
  const go = (i) => tr.scrollTo({ left: ((i + n) % n) * tr.clientWidth, behavior: "smooth" });
  al.querySelector(".al-prev").addEventListener("click", () => go(cur() - 1));
  al.querySelector(".al-next").addEventListener("click", () => go(cur() + 1));
  tr.addEventListener("scroll", () => { const i = cur(); cnt.textContent = `${i + 1} / ${n}`; dots.forEach((d, j) => d.classList.toggle("on", j === i)); }, { passive: true });
});
