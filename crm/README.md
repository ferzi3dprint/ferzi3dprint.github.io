# Házi CRM

Csongor központi rendszere: minden vállalkozás és projekt (Nagyi meséi, Ferzi 3D, Tőzsde/Market Check, Tippmix, Smart Drobe, egyéb és a jövőbeliek)
egy helyen – pénzügy (bevétel/kiadás, ismétlődő költségek), közös naptár (Google-naptárba szinkronizálva), feladatok, rendelések, ügyfelek,
e-mail küldés, jegyzetek, mutatók, dashboard-linkek, értesítések (Telegram + e-mail).

- **Webapp:** `https://ferzi3dprint.github.io/crm/` (statikus, `index.html`; telepíthető telefonra). Bemutató mód: „Bemutató adatokkal”.
- **Motor:** `motor/Code.gs` – Google Apps Script egy „Házi CRM” Google Sheethez kötve. Az adatok a Sheetben vannak (Csongor Google-fiókja),
  a GitHubra semmi személyes adat nem kerül. A webapp a motor `/exec` címével + `KEY`-jel olvas/ír (a böngészőben tárolva, ha „Emlékezz rám”).
- **Lapok:** Vállalkozások, Pénzmozgás, Ismétlődő, Feladatok, Naptár, Ügyfelek, Rendelések, Jegyzetek, Mutatók, Napló.
- **Időzítők (setup):** reggel 7 – napi összefoglaló (Telegram + e-mail); 15 percenként – esemény-emlékeztetők (Telegram);
  reggel 6 – ismétlődő bevételek/kiadások könyvelése.
- **Adatbetöltés más rendszerekből:** `POST {key, action:'import', vallalkozas, forras, metrics:{}, orders:[], money:[], events:[]}`.
  Rendelés/pénzmozgás `Külső azonosító` alapján nem duplikálódik; a forrás eseményei (`forras`) minden importnál frissülnek.
  - social-video-auto: `pipeline/crm.py` (stats workflow) – Nagyi meséi mutatók. Secretek: `CRM_URL`, `CRM_KEY`.
  - Tervezett: Ferzi3D_models (modellek, webshop-rendelések), Daily_Market_check, tippmix_value_bot, Nagyi előrendelések (Apps Script → import).
- **Új vállalkozás:** webapp → „＋ Új vállalkozás” (vagy új sor a Vállalkozások lapon). Szín, dashboard-link, repó, e-mail.

Bővítési sorrend: 1) váz + naptár + pénzügy + feladatok + e-mail + értesítések (kész) → 2) gyűjtők minden rendszerből →
3) rendelések automatikus átvétele (Nagyi előrendelések, Ferzi webshop, Cults3D/MakerWorld) → 4) finomítás (jelentések, export, keresés).
