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

  // ---------- hős: rétegről rétegre épülő, csavart váza (görgetésre is épül) ----------
  const cv = $("#printer");
  if (cv) {
    const ctx = cv.getContext("2d");
    let W, H, dpr, auto = 0, target = .78, shown = 0, raf;
    const LAYERS = 120, SIDES = 7;
    const size = () => { dpr = Math.min(devicePixelRatio || 1, 2); const r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); };
    const radius = (k) => .62 + .22 * Math.sin(k * Math.PI * 1.15 + .3) + .1 * Math.sin(k * Math.PI * 3.2);
    function draw() {
      ctx.clearRect(0, 0, W, H);
      const cx = W / 2, base = H * .8, h = H * .66, R = Math.min(W, H) * .33, tilt = .32;
      const n = Math.max(1, Math.floor(shown * LAYERS));
      // tárgyasztal
      ctx.beginPath(); ctx.ellipse(cx, base + 8, R * 1.35, R * 1.35 * tilt, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,.035)"; ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.08)"; ctx.stroke();
      const t = performance.now() / 1000;
      for (let i = 0; i < n; i++) {
        const k = i / LAYERS, y = base - k * h, r = R * radius(k), rot = k * 2.1 + .2;
        ctx.beginPath();
        for (let s = 0; s <= SIDES * 6; s++) {
          const a = rot + (s / (SIDES * 6)) * Math.PI * 2;
          const wob = 1 + .045 * Math.cos(a * SIDES - rot * 3);   // csavart, bordázott fal
          const x = cx + Math.cos(a) * r * wob, yy = y + Math.sin(a) * r * wob * tilt;
          s ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy);
        }
        const top = i === n - 1, near = (n - i) / 14;
        ctx.strokeStyle = top ? "#C6FF3D" : near < 1 ? `rgba(198,255,61,${.15 + (1 - near) * .5})` : `rgba(244,244,241,${.1 + .32 * (i / n)})`;
        ctx.lineWidth = top ? 2.2 : 1.1; ctx.stroke();
      }
      // fúvóka az aktuális rétegen
      if (shown < .999) {
        const k = n / LAYERS, y = base - k * h, r = R * radius(k), a = t * 3.2;
        const x = cx + Math.cos(a) * r, yy = y + Math.sin(a) * r * tilt;
        ctx.strokeStyle = "rgba(244,244,241,.5)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x, yy - 14); ctx.lineTo(x, 0); ctx.stroke();
        ctx.fillStyle = "#F4F4F1"; ctx.beginPath(); ctx.moveTo(x - 9, yy - 26); ctx.lineTo(x + 9, yy - 26); ctx.lineTo(x + 3, yy - 9); ctx.lineTo(x - 3, yy - 9); ctx.fill();
        const g = ctx.createRadialGradient(x, yy, 0, x, yy, 26); g.addColorStop(0, "rgba(198,255,61,.55)"); g.addColorStop(1, "rgba(198,255,61,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, yy, 26, 0, Math.PI * 2); ctx.fill();
      }
    }
    const loop = () => {
      auto = Math.min(target, auto + (reduce ? 1 : .0045));
      const sc = Math.min(1, scrollY / (innerHeight * .7));
      const goal = Math.min(1, auto + sc * (1 - target));
      shown += (goal - shown) * .12;
      draw();
      raf = requestAnimationFrame(loop);
    };
    const vis = new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); if (e.isIntersecting) loop(); });
    addEventListener("resize", size); size(); vis.observe(cv);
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
  const form = $("#quote");
  if (form) {
    const p = new URLSearchParams(location.search);
    if (p.get("termek")) { form.elements.subject.value = "nyomtatas"; form.elements.product.value = p.get("termek"); }
    if (p.get("t")) form.elements.subject.value = p.get("t");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const ok = $("#quote-ok"), btn = form.querySelector("button[type=submit]");
      if (!/netlify\.app$|ferzi/i.test(location.hostname) || /github\.io$/.test(location.hostname)) {
        ok.hidden = false; ok.textContent = "Előnézet: itt az űrlap még nem küld. Élesben (Netlify) azonnal megérkezik hozzánk."; return;
      }
      btn.disabled = true;
      try {
        await fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(new FormData(form)).toString() });
        form.reset(); ok.hidden = false; ok.textContent = "Köszönjük! Megkaptuk az üzeneted, hamarosan jelentkezünk.";
      } catch (err) { ok.hidden = false; ok.textContent = "Hoppá, nem sikerült elküldeni. Kérjük, próbáld újra."; }
      btn.disabled = false;
    });
  }
})();
