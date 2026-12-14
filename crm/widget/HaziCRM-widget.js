// Házi CRM – iPhone-widget (Scriptable app). Mutatja: havi egyenleg, mai események, lejárt és mai feladatok.
// Első futtatáskor bekéri a motor /exec címét és a KEY-t, és a telefon kulcstartójában (Keychain) tárolja.
// Koppintásra a CRM webapp nyílik meg.
const CRM = "https://ferzi3dprint.github.io/crm/";
const K_URL = "hazicrm_url", K_KEY = "hazicrm_key";

async function ask(title, key, secure) {
  const a = new Alert(); a.title = title; secure ? a.addSecureTextField("", "") : a.addTextField("", Keychain.contains(key) ? Keychain.get(key) : "");
  a.addAction("Mentés"); a.addCancelAction("Mégse");
  if (await a.present() === -1) return null;
  const v = a.textFieldValue(0).trim(); if (v) Keychain.set(key, v); return v;
}
if (config.runsInApp && (!Keychain.contains(K_URL) || !Keychain.contains(K_KEY) || args.queryParameters.reset)) {
  await ask("A Házi CRM motor címe (/exec)", K_URL, false);
  await ask("Kulcs (KEY)", K_KEY, true);
}

const pad = n => String(n).padStart(2, "0");
const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const ft = n => (n < 0 ? "−" : "") + Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " Ft";
const RATE = { HUF: 1, EUR: 400, USD: 370 };
function occurs(e, day) {
  const d0 = String(e["Dátum"] || "").slice(0, 10); if (!d0 || d0 > day) return false; if (d0 === day) return true;
  const a = new Date(d0 + "T12:00"), b = new Date(day + "T12:00"), diff = Math.round((b - a) / 864e5);
  switch (e["Ismétlés"]) { case "naponta": return true; case "hetente": return diff % 7 === 0; case "havonta": return a.getDate() === b.getDate(); case "évente": return a.getDate() === b.getDate() && a.getMonth() === b.getMonth(); default: return false; }
}
const tOf = v => { const m = String(v || "").match(/(\d{1,2}):(\d{2})/); return m ? pad(m[1]) + ":" + m[2] : ""; };

let D = null, err = "";
try {
  const r = new Request(Keychain.get(K_URL) + "?key=" + encodeURIComponent(Keychain.get(K_KEY)));
  D = await r.loadJSON(); if (D.error) { err = D.error; D = null; }
} catch (e) { err = "Nem érhető el"; }

const w = new ListWidget(); w.url = CRM;
const dark = Device.isUsingDarkAppearance();
w.backgroundColor = dark ? new Color("#141817") : new Color("#f5f6f4");
const ink = dark ? new Color("#eef2ef") : new Color("#151a17"), muted = dark ? new Color("#8b958f") : new Color("#6b746e");
const green = new Color("#2f9a5f"), red = new Color("#c2412d");
const fam = config.widgetFamily || "large";
const head = w.addStack(); const h = head.addText("Házi CRM"); h.font = Font.boldSystemFont(13); h.textColor = ink;
head.addSpacer(); const dt = head.addText(new Date().toLocaleDateString("hu-HU", { month: "short", day: "numeric", weekday: "short" })); dt.font = Font.systemFont(11); dt.textColor = muted;
w.addSpacer(6);

if (!D) { const t = w.addText(err === "unauthorized" ? "Hibás kulcs – nyisd meg a Scriptable-ben" : "Nincs kapcsolat (" + err + ")"); t.font = Font.systemFont(12); t.textColor = red; }
else {
  const today = ymd(new Date()), mon = today.slice(0, 7);
  let inc = 0, exp = 0; (D["Pénzmozgás"] || []).forEach(r => { if (String(r["Dátum"]).startsWith(mon)) { const a = (+r["Összeg"] || 0) * (RATE[r["Pénznem"] || "HUF"] || 1); r["Típus"] === "bevétel" ? inc += a : exp += a; } });
  const open = (D["Feladatok"] || []).filter(t => t["Állapot"] !== "kész");
  const late = open.filter(t => t["Határidő"] && String(t["Határidő"]).slice(0, 10) < today), due = open.filter(t => String(t["Határidő"]).slice(0, 10) === today);
  const ev = (D["Naptár"] || []).filter(e => occurs(e, today)).sort((a, b) => (tOf(a["Idő"]) || "99").localeCompare(tOf(b["Idő"]) || "99"));
  const bn = id => ((D["Vállalkozások"] || []).find(b => b.ID === id) || {})["Név"] || "";
  const bc = id => new Color(((D["Vállalkozások"] || []).find(b => b.ID === id) || {})["Szín"] || "#888888");

  const row = w.addStack(); row.spacing = 12;
  const kpi = (l, v, c) => { const s = row.addStack(); s.layoutVertically(); const a = s.addText(l); a.font = Font.systemFont(10); a.textColor = muted; const b = s.addText(v); b.font = Font.boldSystemFont(fam === "small" ? 13 : 15); b.textColor = c; b.minimumScaleFactor = 0.6; };
  kpi("Egyenleg (hó)", ft(inc - exp), inc - exp >= 0 ? green : red);
  if (fam !== "small") { kpi("Teendő", String(open.length), ink); kpi("Lejárt", String(late.length), late.length ? red : muted); }
  w.addSpacer(8);

  const line = (txt, color, dot) => { const s = w.addStack(); s.centerAlignContent(); s.spacing = 6;
    if (dot) { const d = s.addText("●"); d.font = Font.systemFont(9); d.textColor = dot; }
    const t = s.addText(txt); t.font = Font.systemFont(12); t.textColor = color; t.lineLimit = 1; };
  const lim = fam === "large" ? 6 : fam === "medium" ? 3 : 2;
  const sec = t => { const x = w.addText(t); x.font = Font.semiboldSystemFont(11); x.textColor = muted; w.addSpacer(2); };
  if (fam !== "small" || ev.length) { sec("Ma"); if (!ev.length) line("Nincs esemény", muted);
    ev.slice(0, lim).forEach(e => line((tOf(e["Idő"]) ? tOf(e["Idő"]) + " " : "") + e["Cím"], ink, bc(e["Vállalkozás"]))); }
  if (fam === "large") { w.addSpacer(8); sec("Teendők");
    const ts = [...late, ...due, ...open.filter(t => !late.includes(t) && !due.includes(t))].slice(0, lim);
    if (!ts.length) line("Minden kész 🎉", muted);
    ts.forEach(t => line((late.includes(t) ? "⚠️ " : "") + t["Feladat"], late.includes(t) ? red : ink, bc(t["Vállalkozás"]))); }
}
w.addSpacer();
w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);
if (config.runsInWidget) Script.setWidget(w); else await w.presentLarge();
Script.complete();
