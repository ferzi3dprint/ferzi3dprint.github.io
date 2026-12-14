/* Ferzi 3D – webshop szkriptek (keretrendszer nélkül) */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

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
    const go = () => import("./hero3d.min.js").then((m) => m.startHero($("#gear"), () => prog)).catch(() => h3.classList.add("nogl"));
    if (!gl) h3.classList.add("nogl");
    else ("requestIdleCallback" in window ? requestIdleCallback(go, { timeout: 600 }) : setTimeout(go, 200));
  }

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
    figs.forEach((f) => f.addEventListener("click", () => { show(list.indexOf(f)); lb.classList.add("open"); }));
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

  // ---------- katalógus: szűrés, keresés, rendezés ----------
  const grid = $("#catalog");
  if (grid) {
    const cards = $$(".card", grid), chips = $$(".chip"), q = $("#q"), sort = $("#sort"), empty = $("#empty");
    let cat = new URLSearchParams(location.search).get("k") || "all";
    const apply = () => {
      const s = (q.value || "").trim().toLowerCase();
      let vis = 0;
      cards.forEach((c) => {
        const ok = (cat === "all" || c.dataset.cat === cat) && (!s || c.dataset.q.includes(s));
        c.hidden = !ok; vis += ok;
      });
      empty.hidden = vis > 0;
      chips.forEach((c) => c.setAttribute("aria-pressed", c.dataset.cat === cat));
      const key = sort.value;
      [...cards].sort((a, b) => key === "name" ? a.dataset.name.localeCompare(b.dataset.name, "hu") : key === "new" ? b.dataset.date.localeCompare(a.dataset.date) : b.dataset.pop - a.dataset.pop)
        .forEach((c) => grid.appendChild(c));
      const u = new URL(location); cat === "all" ? u.searchParams.delete("k") : u.searchParams.set("k", cat); history.replaceState(null, "", u);
    };
    chips.forEach((c) => c.addEventListener("click", () => { cat = c.dataset.cat; apply(); }));
    q.addEventListener("input", apply); sort.addEventListener("change", apply); apply();
  }

  // ---------- termékgaléria ----------
  const main = $(".gallery .main img");
  $$(".thumbs button").forEach((b) => b.addEventListener("click", () => {
    main.src = b.dataset.full; main.srcset = b.dataset.srcset;
    $$(".thumbs button").forEach((x) => x.setAttribute("aria-current", x === b));
  }));

  // ---------- ajánlatkérő űrlap ----------
  $$("form[data-netlify]").forEach((form) => {
    const p = new URLSearchParams(location.search);
    if (p.get("t") && form.elements.subject) form.elements.subject.value = p.get("t");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const ok = $(".ok-msg", form), btn = form.querySelector("button[type=submit]");
      if (!/netlify\.app$|ferzi/i.test(location.hostname) || /github\.io$/.test(location.hostname)) {
        ok.hidden = false; ok.textContent = "Előnézet: itt az űrlap még nem küld. Élesben (Netlify) azonnal megérkezik hozzánk."; return;
      }
      btn.disabled = true;
      try {
        const fd = new FormData(form), hasFile = [...form.querySelectorAll("input[type=file]")].some((i) => i.files.length);
        const r = await fetch("/", hasFile ? { method: "POST", body: fd } : { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(fd).toString() });
        if (!r.ok) throw new Error(r.status);
        form.reset(); ok.hidden = false; ok.textContent = "Köszönjük! Megkaptuk az üzeneted, hamarosan jelentkezünk.";
      } catch (err) { ok.hidden = false; ok.textContent = "Hoppá, nem sikerült elküldeni. Kérjük, próbáld újra."; }
      btn.disabled = false;
    });
  });
})();
