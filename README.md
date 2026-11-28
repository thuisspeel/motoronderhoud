# Motoronderhoud — versie 1.1.0

Lokale onderhoudsapp voor je motoren, voor **Android-telefoon en MacBook**.
Geen server, geen account, geen tracking. Alle gegevens staan in de browser op het apparaat waar je de app gebruikt.

## Wat staat waar
| Wat | Waar |
|---|---|
| Appcode (deze map) | Op GitHub, openbaar leesbaar. Bevat **geen** gegevens van jou. |
| Motoren, kilometerstanden, onderhoud, kosten, foto’s | Alleen in de browser op je eigen apparaat (IndexedDB). Gaan nooit naar GitHub of een andere server. |
| Back-ups (.json) en exports (.csv) | Waar jij ze bewaart. **Nooit** in deze map of op GitHub zetten. `.gitignore` blokkeert ze voor de zekerheid. |

Enige uitzondering in de code: de twee voorbeeldmotoren (merk, model, bouwjaar) bovenaan de sectie “Eerste gebruik” in `js/app.js` (`START_MOTOREN`). Geen kenteken, VIN, kilometers of kosten. Wil je ook dat niet openbaar, maak die lijst dan leeg: `const START_MOTOREN = [];`

## Belangrijk vooraf
- **Elk apparaat heeft zijn eigen gegevens.** Telefoon en MacBook synchroniseren niet. Kies één hoofdapparaat (advies: je telefoon) en zet gegevens over met een back-up.
- **Browsergegevens of app-opslag wissen = appgegevens kwijt.** Ook “Opslag wissen” bij Chrome in de Android-instellingen. Maak regelmatig een back-up (de app herinnert je na 30 dagen).
- **Waarschuwingen** verschijnen als je de app opent. Meldingen terwijl de app dicht is, zijn zonder server niet gegarandeerd.

**De app staat online op: https://thuisspeel.github.io/motoronderhoud/**

## Stap 1 — App online zetten met GitHub Pages (eenmalig, is al gedaan)
Android kan een web-app alleen installeren als die via **https** wordt geopend. GitHub Pages levert dat gratis.
1. Ga naar github.com → **New repository**. Naam: `motoronderhoud`. Zichtbaarheid: **Public** (gratis Pages vereist dat). Vink niets anders aan. **Create repository**.
2. Klik op **uploading an existing file**. Sleep de **inhoud** van de map `motoronderhoud-pwa` erin (dus `index.html`, `sw.js`, `manifest.webmanifest`, `.gitignore`, `LEESMIJ.md` en de mappen `css`, `js`, `icons`). Niet de map zelf, en geen back-upbestanden.
   Tip: in macOS Finder zie je `.gitignore` pas na Cmd+Shift+punt.
3. **Commit changes**.
4. **Settings → Pages** → Source: *Deploy from a branch* → Branch: `main`, map `/ (root)` → **Save**.
5. Na 1–2 minuten staat de app op `https://thuisspeel.github.io/motoronderhoud/` (bovenaan de Pages-instellingen staat de exacte link).

## Stap 2 — Installeren op je Android-telefoon
1. Open de link in **Chrome** op je telefoon.
2. Tik op de knop **App installeren** in de app, of in Chrome op menu ⋮ → **App installeren** (soms: *Toevoegen aan startscherm* → *Installeren*).
3. Open de app voortaan via het icoon op je startscherm. Na de eerste keer werkt hij zonder internet.
4. Instellingen in de app → *Meldingen toestaan* (optioneel). Verschijnen ze niet: Android-instellingen → Apps → Chrome → Meldingen aan, en batterijbesparing voor Chrome uit.

Gebruik Chrome (of Samsung Internet). Andere browsers op Android ondersteunen installeren soms niet goed.

## Stap 3 — Installeren op je MacBook
- **Chrome (aanbevolen):** open de link → installatie-icoon rechts in de adresbalk (of menu ⋮ → *Opslaan en delen* → *Installeren*). De app komt in Launchpad/Programma’s.
- **Safari 17 of nieuwer:** open de link → menu Archief → *Voeg toe aan Dock*.

## Alternatief zonder internet-hosting (alleen MacBook)
Open `motoronderhoud-los.html` in **Chrome** of **Firefox** (niet Safari: die slaat bij een los bestand niets op).
Verplaats het bestand daarna niet meer: op een andere plek ziet de browser het als een nieuwe, lege app.
Op Android werkt deze losse versie niet betrouwbaar; gebruik daar stap 1 en 2.

## Gegevens overzetten tussen telefoon en MacBook
1. Bron-apparaat: *Back-up en export* → **Back-up downloaden**.
2. Zet het bestand over met een USB-kabel, Quick Share of e-mail aan jezelf.
3. Doel-apparaat: *Back-up en export* → **Back-up terugzetten** → *Volledig vervangen* (leeg apparaat) of *Samenvoegen*.

## Updates van de app
Nieuwe bestanden uploaden naar dezelfde GitHub-repository (oude overschrijven). Verhoog bij een update `CACHE` bovenaan `sw.js`.
Je gegevens blijven op je apparaten staan. Maak vooraf toch een back-up.

## Bestanden
- `index.html` — opbouw van de pagina
- `css/app.css` — vormgeving (licht en donker thema)
- `js/logic.js` — datums, statusberekening, CSV en back-uplogica
- `js/db.js` — lokale database (IndexedDB)
- `js/ui.js` — vensters, meldingen, iconen
- `js/forms.js` — invoerformulieren
- `js/views.js` — schermen
- `js/app.js` — navigatie, installeren, introductie, back-up, meldingen, opstarten
- `sw.js` — service worker voor offline gebruik
- `manifest.webmanifest` + `icons/` — installatie als app (incl. maskable icoon voor Android)
- `.gitignore` — houdt back-ups en exports buiten GitHub
