/**
 * HÁZI CRM – motor (Google Apps Script + Google Sheet)
 * A webapp (ferzi3dprint.github.io/crm) ezen keresztül olvas és ír. Az adatok a Sheetben maradnak (a Google-fiókodban).
 *
 * BEÁLLÍTÁS (egyszer):
 *  1. sheets.new → nevezd el: „Házi CRM”. Bővítmények → Apps Script → töröld a mintakódot, illeszd be ezt → mentés.
 *  2. Projektbeállítások (fogaskerék) → Szkripttulajdonságok:
 *       KEY              = hosszú, véletlen jelszó (ezzel lépsz be a webappba)
 *       TELEGRAM_TOKEN   = (nem kötelező) a Telegram-bot tokenje az értesítésekhez
 *       TELEGRAM_CHAT_ID = (nem kötelező) a chat azonosítója
 *  3. Futtasd egyszer a setup() függvényt (felül a listából → Futtatás), és engedélyezd: táblák, kezdő adatok, időzítők, Google-naptár.
 *  4. Telepítés → Új telepítés → Webalkalmazás · Végrehajtás: Én · Hozzáférés: Bárki → a /exec linket a webapp első belépésénél add meg.
 * Új vállalkozás: új sor a „Vállalkozások” fülön (vagy a webappban).
 */

const SHEETS = {
  'Vállalkozások': ['ID', 'Név', 'Szín', 'Állapot', 'Leírás', 'Weboldal', 'Dashboard', 'Repó', 'E-mail', 'Megjegyzés'],
  'Pénzmozgás':   ['ID', 'Dátum', 'Vállalkozás', 'Típus', 'Kategória', 'Leírás', 'Összeg', 'Pénznem', 'Forrás', 'Külső azonosító'],
  'Ismétlődő':    ['ID', 'Vállalkozás', 'Megnevezés', 'Típus', 'Kategória', 'Összeg', 'Pénznem', 'Gyakoriság', 'Következő', 'Aktív', 'Megjegyzés'],
  'Feladatok':    ['ID', 'Vállalkozás', 'Feladat', 'Határidő', 'Prioritás', 'Állapot', 'Felelős', 'Megjegyzés', 'Létrehozva', 'Kész'],
  'Naptár':       ['ID', 'Dátum', 'Idő', 'Vége', 'Vállalkozás', 'Típus', 'Cím', 'Leírás', 'Ismétlés', 'Emlékeztető', 'Google', 'Forrás'],
  'Ügyfelek':     ['ID', 'Vállalkozás', 'Név', 'E-mail', 'Telefon', 'Forrás', 'Állapot', 'Címkék', 'Megjegyzés', 'Létrehozva'],
  'Rendelések':   ['ID', 'Dátum', 'Vállalkozás', 'Platform', 'Ügyfél', 'E-mail', 'Termék', 'Összeg', 'Állapot', 'Megjegyzés', 'Külső azonosító'],
  'Jegyzetek':    ['ID', 'Dátum', 'Vállalkozás', 'Szöveg'],
  'Mutatók':      ['ID', 'Dátum', 'Vállalkozás', 'Kulcs', 'Érték', 'Forrás'],
  'Napló':        ['ID', 'Időpont', 'Művelet', 'Részlet'],
};
const TZ = 'Europe/Budapest';
const CAL_NAME = 'Házi CRM';

/* ----------------------------- API ----------------------------- */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (!auth_(p.key)) return out_({ error: 'unauthorized' });
  if (p.action === 'ping') return out_({ ok: true });
  return out_(all_());
}

function doPost(e) {
  let b = {};
  try { b = JSON.parse(e.postData.contents || '{}'); } catch (x) { return out_({ error: 'bad json' }); }
  if (!auth_(b.key)) return out_({ error: 'unauthorized' });
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    switch (b.action) {
      case 'add':    return out_({ ok: true, id: add_(b.sheet, b.row || {}) });
      case 'update': return out_({ ok: update_(b.sheet, b.id, b.changes || {}) });
      case 'delete': return out_({ ok: delete_(b.sheet, b.id) });
      case 'email':  return out_(email_(b));
      case 'import': return out_(import_(b));
      case 'notify': telegram_(String(b.text || '')); return out_({ ok: true });
      case 'all':    return out_(all_());
      default:       return out_({ error: 'unknown action' });
    }
  } catch (x) { log_('hiba', String(x)); return out_({ error: String(x) }); }
  finally { lock.releaseLock(); }
}

function auth_(k) { const key = PropertiesService.getScriptProperties().getProperty('KEY'); return !!key && k === key; }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function ss_() { return SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID')); }
function sh_(name) {
  const ss = ss_(); let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(SHEETS[name]); sh.setFrozenRows(1); sh.getRange(1, 1, 1, SHEETS[name].length).setFontWeight('bold'); }
  return sh;
}
function fmt_(v) { return v instanceof Date ? Utilities.formatDate(v, TZ, (v.getHours() || v.getMinutes()) ? "yyyy-MM-dd'T'HH:mm" : 'yyyy-MM-dd') : v; }
function rows_(name, limit) {
  const sh = sh_(name), v = sh.getDataRange().getValues(), h = v[0];
  let data = v.slice(1).filter(r => r.some(x => x !== '')).map(r => { const o = {}; h.forEach((k, i) => o[k] = fmt_(r[i])); return o; });
  if (limit && data.length > limit) data = data.slice(-limit);
  return data;
}
function all_() {
  const o = { generated: new Date().toISOString(), user: Session.getEffectiveUser().getEmail() };
  Object.keys(SHEETS).forEach(n => { if (n !== 'Napló') o[n] = rows_(n, n === 'Mutatók' ? 3000 : (n === 'Pénzmozgás' ? 5000 : 0)); });
  return o;
}
function newId_(name) { return name.slice(0, 2).toUpperCase().replace(/[^A-Z]/g, 'X') + '-' + Utilities.getUuid().slice(0, 8); }
function log_(a, d) { try { sh_('Napló').appendRow([newId_('Napló'), new Date(), a, String(d).slice(0, 500)]); } catch (x) {} }

function add_(name, row) {
  if (!SHEETS[name]) throw 'ismeretlen lap: ' + name;
  const sh = sh_(name), h = SHEETS[name];
  row.ID = row.ID || newId_(name);
  if (name === 'Feladatok') { row['Állapot'] = row['Állapot'] || 'nyitott'; row['Létrehozva'] = row['Létrehozva'] || new Date(); }
  if (name === 'Ügyfelek') row['Létrehozva'] = row['Létrehozva'] || new Date();
  if (name === 'Jegyzetek' || name === 'Mutatók') row['Dátum'] = row['Dátum'] || new Date();
  sh.appendRow(h.map(k => row[k] === undefined ? '' : row[k]));
  if (name === 'Naptár') syncEvent_(row.ID);
  log_('add ' + name, row.ID);
  return row.ID;
}
function find_(name, id) {
  const sh = sh_(name), ids = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
  for (let i = 1; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return { sh: sh, r: i + 1 };
  return null;
}
function update_(name, id, ch) {
  const f = find_(name, id); if (!f) return false;
  const h = SHEETS[name];
  Object.keys(ch).forEach(k => { const c = h.indexOf(k); if (c >= 0) f.sh.getRange(f.r, c + 1).setValue(ch[k]); });
  if (name === 'Feladatok' && ch['Állapot'] === 'kész') f.sh.getRange(f.r, h.indexOf('Kész') + 1).setValue(new Date());
  if (name === 'Naptár') syncEvent_(id);
  log_('update ' + name, id + ' ' + JSON.stringify(ch).slice(0, 200));
  return true;
}
function delete_(name, id) {
  const f = find_(name, id); if (!f) return false;
  if (name === 'Naptár') { const g = f.sh.getRange(f.r, SHEETS[name].indexOf('Google') + 1).getValue(); if (g) try { cal_().getEventSeriesById(g).deleteEventSeries(); } catch (x) {} }
  f.sh.deleteRow(f.r); log_('delete ' + name, id); return true;
}

/* ----------------------------- E-mail ----------------------------- */
function email_(b) {
  if (!b.to || !b.subject) return { error: 'címzett és tárgy kell' };
  const html = String(b.body || '').replace(/\n/g, '<br>');
  GmailApp.sendEmail(b.to, b.subject, String(b.body || ''), { htmlBody: html, name: b.from_name || undefined, replyTo: b.reply_to || undefined });
  add_('Jegyzetek', { 'Vállalkozás': b.vallalkozas || '', 'Szöveg': 'E-mail elküldve: ' + b.to + ' – ' + b.subject });
  return { ok: true };
}

/* ----------------------------- Google Naptár ----------------------------- */
function cal_() { return CalendarApp.getCalendarsByName(CAL_NAME)[0] || CalendarApp.createCalendar(CAL_NAME, { timeZone: TZ }); }
function syncEvent_(id) {
  const f = find_('Naptár', id); if (!f) return;
  const h = SHEETS['Naptár'], r = f.sh.getRange(f.r, 1, 1, h.length).getValues()[0], o = {}; h.forEach((k, i) => o[k] = r[i]);
  if (!o['Dátum']) return;
  const old = o['Google']; if (old) try { cal_().getEventSeriesById(old).deleteEventSeries(); } catch (x) {}
  const d = o['Dátum'] instanceof Date ? o['Dátum'] : new Date(o['Dátum']);
  const title = (o['Vállalkozás'] ? '[' + o['Vállalkozás'] + '] ' : '') + o['Cím'];
  const opt = { description: String(o['Leírás'] || '') };
  const rule = { 'naponta': CalendarApp.newRecurrence().addDailyRule(), 'hetente': CalendarApp.newRecurrence().addWeeklyRule(),
                 'havonta': CalendarApp.newRecurrence().addMonthlyRule(), 'évente': CalendarApp.newRecurrence().addYearlyRule() }[String(o['Ismétlés'] || '')];
  let ev;
  const tm = String(fmt_(o['Idő']) || '').match(/(\d{1,2}):(\d{2})/);
  if (tm) {
    const s = new Date(d); s.setHours(+tm[1], +tm[2], 0, 0);
    const em = String(o['Vége'] || '').match(/(\d{1,2}):(\d{2})/); const e = new Date(s); if (em) e.setHours(+em[1], +em[2]); else e.setMinutes(s.getMinutes() + 30);
    ev = rule ? cal_().createEventSeries(title, s, e, rule, opt) : cal_().createEvent(title, s, e, opt);
  } else {
    ev = rule ? cal_().createAllDayEventSeries(title, d, rule, opt) : cal_().createAllDayEvent(title, d, opt);
  }
  String(o['Emlékeztető'] || '').split(/[,; ]+/).filter(Boolean).forEach(m => { try { ev.addPopupReminder(+m); } catch (x) {} });
  f.sh.getRange(f.r, h.indexOf('Google') + 1).setValue(ev.getId());
}

/* ----------------------------- Adatimport (gyűjtők) ----------------------------- */
// {action:'import', vallalkozas, metrics:{kulcs:érték}, orders:[{...,'Külső azonosító'}], money:[{...,'Külső azonosító'}], events:[{...,'Forrás'}]}
function import_(b) {
  const v = b.vallalkozas || '', today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), res = { metrics: 0, orders: 0, money: 0, events: 0 };
  const m = b.metrics || {};
  if (Object.keys(m).length) {
    const sh = sh_('Mutatók'), vals = sh.getDataRange().getValues();
    for (let i = vals.length - 1; i >= 1; i--)            // a mai, azonos forrású régi értékek törlése (egy nap = egy érték)
      if (fmt_(vals[i][1]) === today && vals[i][2] === v && m.hasOwnProperty(vals[i][3])) sh.deleteRow(i + 1);
    Object.keys(m).forEach(k => { sh.appendRow([newId_('Mutatók'), today, v, k, m[k], b.forras || 'import']); res.metrics++; });
  }
  [['orders', 'Rendelések'], ['money', 'Pénzmozgás']].forEach(([key, name]) => {
    (b[key] || []).forEach(row => {
      const ext = row['Külső azonosító']; if (!ext) return;
      const sh = sh_(name), c = SHEETS[name].indexOf('Külső azonosító') + 1, col = sh.getRange(1, c, sh.getLastRow(), 1).getValues().map(x => String(x[0]));
      if (col.indexOf(String(ext)) >= 0) return;
      row['Vállalkozás'] = row['Vállalkozás'] || v; add_(name, row); res[key]++;
    });
  });
  if (b.events) {                                          // a forrás saját eseményei: régiek le, újak fel (pl. posztsor, cikkek)
    const src = b.forras || 'import', sh = sh_('Naptár'), vals = sh.getDataRange().getValues(), h = SHEETS['Naptár'];
    for (let i = vals.length - 1; i >= 1; i--) if (vals[i][h.indexOf('Forrás')] === src) {
      const g = vals[i][h.indexOf('Google')]; if (g) try { cal_().getEventSeriesById(g).deleteEventSeries(); } catch (x) {}
      sh.deleteRow(i + 1);
    }
    b.events.forEach(ev => { ev['Forrás'] = src; ev['Vállalkozás'] = ev['Vállalkozás'] || v; add_('Naptár', ev); res.events++; });
  }
  log_('import ' + v, JSON.stringify(res));
  return { ok: true, result: res };
}

/* ----------------------------- Értesítések ----------------------------- */
function telegram_(text) {
  const p = PropertiesService.getScriptProperties(), t = p.getProperty('TELEGRAM_TOKEN'), c = p.getProperty('TELEGRAM_CHAT_ID');
  if (!t || !c || !text) return false;
  UrlFetchApp.fetch('https://api.telegram.org/bot' + t + '/sendMessage', { method: 'post', payload: { chat_id: c, text: text.slice(0, 4000) }, muteHttpExceptions: true });
  return true;
}
function d_(x) { return x ? Utilities.formatDate(x instanceof Date ? x : new Date(x), TZ, 'yyyy-MM-dd') : ''; }
function occursOn_(ev, day) {                              // egy naptári tétel az adott napra esik-e (ismétlődéssel)
  const d0 = d_(ev['Dátum']); if (!d0 || d0 > day) return d0 === day;
  const a = new Date(d0 + 'T12:00:00'), b = new Date(day + 'T12:00:00'), diff = Math.round((b - a) / 864e5);
  switch (String(ev['Ismétlés'] || '')) {
    case 'naponta': return true;
    case 'hetente': return diff % 7 === 0;
    case 'havonta': return a.getDate() === b.getDate();
    case 'évente':  return a.getDate() === b.getDate() && a.getMonth() === b.getMonth();
    default: return d0 === day;
  }
}
function money_(month) {
  let inc = 0, exp = 0;
  rows_('Pénzmozgás').forEach(r => { if (String(r['Dátum']).slice(0, 7) === month) { const a = +r['Összeg'] || 0; if (r['Típus'] === 'bevétel') inc += a; else exp += a; } });
  return { inc: inc, exp: exp };
}
function hu_(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' Ft'; }

function reggeliOsszefoglalo() {                         // naponta 7:00 – Telegram + e-mail
  const now = new Date(), today = d_(now), ev = rows_('Naptár'), tasks = rows_('Feladatok').filter(t => t['Állapot'] !== 'kész');
  const L = ['☀️ Jó reggelt! Mai teendők – ' + Utilities.formatDate(now, TZ, 'yyyy. MM. dd., EEEE')];
  const todayEv = ev.filter(e => occursOn_(e, today));
  L.push('', '📅 Ma:'); if (!todayEv.length) L.push('  – nincs esemény');
  todayEv.forEach(e => L.push('  • ' + (fmt_(e['Idő']) ? String(fmt_(e['Idő'])).slice(-5) + ' ' : '') + (e['Vállalkozás'] ? '[' + e['Vállalkozás'] + '] ' : '') + e['Cím']));
  const late = tasks.filter(t => t['Határidő'] && d_(t['Határidő']) < today), due = tasks.filter(t => d_(t['Határidő']) === today);
  const soon = tasks.filter(t => { const x = d_(t['Határidő']); return x > today && x <= d_(new Date(now.getTime() + 3 * 864e5)); });
  if (late.length) { L.push('', '⚠️ Lejárt feladatok:'); late.forEach(t => L.push('  • [' + t['Vállalkozás'] + '] ' + t['Feladat'] + ' (' + d_(t['Határidő']) + ')')); }
  if (due.length) { L.push('', '✅ Ma esedékes:'); due.forEach(t => L.push('  • [' + t['Vállalkozás'] + '] ' + t['Feladat'])); }
  if (soon.length) { L.push('', '⏳ 3 napon belül:'); soon.forEach(t => L.push('  • [' + t['Vállalkozás'] + '] ' + t['Feladat'] + ' (' + d_(t['Határidő']) + ')')); }
  const week = []; for (let i = 1; i <= 7; i++) { const dd = d_(new Date(now.getTime() + i * 864e5)); ev.filter(e => occursOn_(e, dd) && e['Ismétlés'] !== 'naponta' && e['Ismétlés'] !== 'hetente').forEach(e => week.push('  • ' + dd.slice(5) + ' ' + (e['Vállalkozás'] ? '[' + e['Vállalkozás'] + '] ' : '') + e['Cím'])); }
  if (week.length) { L.push('', '🗓 A következő 7 napban:'); L.push.apply(L, week.slice(0, 12)); }
  const m = money_(Utilities.formatDate(now, TZ, 'yyyy-MM'));
  L.push('', '💰 E hónap: bevétel ' + hu_(m.inc) + ' · kiadás ' + hu_(m.exp) + ' · egyenleg ' + hu_(m.inc - m.exp));
  L.push('🔗 https://ferzi3dprint.github.io/crm/');
  const text = L.join('\n');
  telegram_(text);
  if (PropertiesService.getScriptProperties().getProperty('EMAIL_DIGEST') !== 'nem')
    GmailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Házi CRM – mai teendők', text);
}

function emlekeztetok() {                                // 15 percenként: az „Emlékeztető” (perc) szerinti jelzések Telegramra
  const now = new Date(), today = d_(now), props = PropertiesService.getScriptProperties();
  const sent = JSON.parse(props.getProperty('SENT') || '{}'), keep = {};
  rows_('Naptár').forEach(e => {
    const tm = String(e['Idő'] || '').match(/(\d{1,2}):(\d{2})/); if (!tm || !occursOn_(e, today)) return;
    const s = new Date(today + 'T' + ('0' + tm[1]).slice(-2) + ':' + tm[2] + ':00');
    String(e['Emlékeztető'] || '').split(/[,; ]+/).filter(Boolean).forEach(m => {
      const at = s.getTime() - (+m) * 60000, k = e.ID + '|' + today + '|' + m;
      if (sent[k]) { keep[k] = 1; return; }
      if (now.getTime() >= at && now.getTime() < s.getTime() + 60000) {
        telegram_('⏰ ' + (e['Vállalkozás'] ? '[' + e['Vállalkozás'] + '] ' : '') + e['Cím'] + ' – ' + ('0' + tm[1]).slice(-2) + ':' + tm[2] + (e['Leírás'] ? '\n' + e['Leírás'] : ''));
        keep[k] = 1;
      }
    });
  });
  props.setProperty('SENT', JSON.stringify(keep));
}

function ismetlodoKonyveles() {                          // naponta: az esedékes ismétlődő bevételek/kiadások könyvelése
  const sh = sh_('Ismétlődő'), h = SHEETS['Ismétlődő'], v = sh.getDataRange().getValues(), today = d_(new Date());
  for (let i = 1; i < v.length; i++) {
    const o = {}; h.forEach((k, j) => o[k] = v[i][j]);
    if (String(o['Aktív']).toLowerCase() !== 'igen' || !(+o['Összeg']) || !o['Következő']) continue;
    let next = new Date(o['Következő']);
    while (d_(next) <= today) {
      add_('Pénzmozgás', { 'Dátum': d_(next), 'Vállalkozás': o['Vállalkozás'], 'Típus': o['Típus'] || 'kiadás', 'Kategória': o['Kategória'] || 'előfizetés',
        'Leírás': o['Megnevezés'], 'Összeg': +o['Összeg'], 'Pénznem': o['Pénznem'] || 'HUF', 'Forrás': 'ismétlődő', 'Külső azonosító': o.ID + '|' + d_(next) });
      next = String(o['Gyakoriság']) === 'éves' ? new Date(next.getFullYear() + 1, next.getMonth(), next.getDate()) : new Date(next.getFullYear(), next.getMonth() + 1, next.getDate());
    }
    sh.getRange(i + 1, h.indexOf('Következő') + 1).setValue(next);
  }
}

/* ----------------------------- Beállítás + kezdő adatok ----------------------------- */
function setup() {
  Object.keys(SHEETS).forEach(sh_);
  const ss = ss_(); const def = ss.getSheetByName('Munkalap1') || ss.getSheetByName('Sheet1'); if (def && ss.getSheets().length > 1) ss.deleteSheet(def);
  PropertiesService.getScriptProperties().setProperty('SHEET_ID', ss.getId());
  if (sh_('Vállalkozások').getLastRow() < 2) seed_();
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('reggeliOsszefoglalo').timeBased().everyDays(1).atHour(7).inTimezone(TZ).create();
  ScriptApp.newTrigger('emlekeztetok').timeBased().everyMinutes(15).create();
  ScriptApp.newTrigger('ismetlodoKonyveles').timeBased().everyDays(1).atHour(6).inTimezone(TZ).create();
  rows_('Naptár').forEach(e => { if (!e['Google']) syncEvent_(e.ID); });
  telegram_('✅ Házi CRM beállítva. Reggelente 7-kor itt kapod a napi teendőket.');
  Logger.log('Kész. Most: Telepítés → Új telepítés → Webalkalmazás (Végrehajtás: Én, Hozzáférés: Bárki).');
}

function seed_() {
  const B = [
    ['nagyimesei', 'Nagyi meséi', '#466650', 'aktív', 'Kérdező könyv nagyszülőknek: videók, weboldal, előrendelés', 'https://nagyimesei.netlify.app', 'https://ferzi3dprint.github.io/social-video-auto/', 'ferzi3dprint/social-video-auto', 'nagyimeseihu@gmail.com', 'Idén nincs fizetett hirdetés; e.v. szünetel'],
    ['ferzi3d', 'Ferzi 3D', '#1f4e8c', 'aktív', '3D-modellek (Cults3D, MakerWorld), webshop, nyomtatás', 'https://ferzi3dprint.github.io/shop/', 'https://ferzi3dprint.github.io/dashboard/', 'ferzi3dprint/Ferzi3D_models', 'ferzi3dprint@gmail.com', ''],
    ['tozsde', 'Tőzsde / Market Check', '#8a5a00', 'aktív', 'Reggeli piaci összefoglaló, szűrő, kereskedés', '', 'https://ferzi3dprint.github.io/market-dashboard/', 'ferzi3dprint/Daily_Market_check', '', ''],
    ['tippmix', 'Tippmix value bot', '#7a2e8c', 'aktív', 'Value-fogadás szimulátor, Telegram-jelentések', '', '', 'ferzi3dprint/tippmix_value_bot', '', ''],
    ['smartdrobe', 'Smart Drobe', '#9c3d2e', 'tervezés', 'Szabadalmaztatott gardróbrendszer: weboldal, animációk', '', '', '', '', ''],
    ['egyeb', 'Egyéb projektek', '#5f6b66', 'aktív', 'CNC, robotika, egyéb fejlesztések', '', '', '', '', ''],
  ];
  const sh = sh_('Vállalkozások'); B.forEach(r => sh.appendRow(r));
  [['nagyimesei', 'ElevenLabs (hangok)', 'kiadás', 'előfizetés', '', 'USD', 'havi', '', 'nem', 'Starter csomag – add meg az összeget, és állítsd Aktív: igen'],
   ['nagyimesei', 'Upload-Post (posztolás)', 'kiadás', 'előfizetés', '', 'USD', 'havi', '', 'nem', 'Basic csomag'],
   ['nagyimesei', 'Adspirer (hirdetéskezelő)', 'kiadás', 'előfizetés', '0', 'USD', 'havi', '', 'nem', 'ingyenes csomag'],
   ['ferzi3d', 'Domain(ok)', 'kiadás', 'domain', '', 'USD', 'éves', '', 'nem', 'Cloudflare, ha megveszed'],
  ].forEach(r => add_('Ismétlődő', { 'Vállalkozás': r[0], 'Megnevezés': r[1], 'Típus': r[2], 'Kategória': r[3], 'Összeg': r[4], 'Pénznem': r[5], 'Gyakoriság': r[6], 'Következő': r[7], 'Aktív': r[8], 'Megjegyzés': r[9] }));
  [['nagyimesei', 'Search Console hitelesítő kód elküldése Claude-nak, sitemap beküldése', '2026-12-20', 'magas', 'Csongor'],
   ['nagyimesei', 'Weboldal-statisztika + hírlevél Apps Script beállítása (gépről)', '2026-12-20', 'magas', 'Csongor'],
   ['nagyimesei', 'Könyvelő: szünetelő e.v. és az előrendelés adatkezelője', '2026-12-31', 'magas', 'Csongor'],
   ['nagyimesei', 'Decemberi hírlevél jóváhagyása', '2026-12-17', 'közepes', 'Csongor'],
   ['nagyimesei', 'Pinterest üzleti fiók + tábla + Upload-Post bekötés', '2026-12-21', 'közepes', 'Csongor'],
   ['nagyimesei', 'YouTube Studio → Linkek: /yt link', '2026-12-21', 'alacsony', 'Csongor'],
   ['nagyimesei', 'Firmware 1.1.5 teszt + GP9 hardver-átalakítás', '2027-01-10', 'közepes', 'Csongor'],
   ['nagyimesei', 'Heti 2 SEO-cikk élesítése a Telegramon', '', 'közepes', 'Csongor'],
  ].forEach(t => add_('Feladatok', { 'Vállalkozás': t[0], 'Feladat': t[1], 'Határidő': t[2], 'Prioritás': t[3], 'Felelős': t[4] }));
  [['2026-12-15', '10:13', 'nagyimesei', 'cikk', 'Heti 2 SEO-cikk (automatikus, Telegram-jóváhagyás)', 'hetente', '0'],
   ['2026-12-17', '09:00', 'nagyimesei', 'ellenőrzés', 'Meta: ellenőrzés, hogy nem fut hirdetés + organikus összefoglaló', '', '60'],
   ['2026-12-18', '', 'nagyimesei', 'kampány', 'Karácsonyi utolsó napok: „Még nem késő” a weboldalon (dec. 24-ig)', '', ''],
   ['2026-12-24', '', 'nagyimesei', 'határidő', 'A −20%-os ajándékdoboz-kedvezmény vége', '', ''],
   ['2027-03-02', '09:00', 'nagyimesei', 'áttekintés', 'Tavaszi áttekintés: organikus eredmények, anyák napi hirdetés?', '', '60'],
   ['2027-03-08', '', 'nagyimesei', 'ünnep', 'Nőnap', 'évente', ''],
   ['2027-05-02', '', 'nagyimesei', 'ünnep', 'Anyák napja', '', ''],
   ['2027-06-20', '', 'nagyimesei', 'ünnep', 'Apák napja', '', ''],
  ].forEach(e => add_('Naptár', { 'Dátum': e[0], 'Idő': e[1], 'Vállalkozás': e[2], 'Típus': e[3], 'Cím': e[4], 'Ismétlés': e[5], 'Emlékeztető': e[6] }));
}
