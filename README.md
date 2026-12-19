# Mahlzeit! – Anleitung

Eine iPhone-Web-App (PWA) für eure Wochenplanung: Tagesansicht, Wochenplan, zwei Einkaufslisten, Rezepte, Snacks, Lunchboxen und Teilen. Sie braucht keinen Build-Schritt und keine Entwicklungsumgebung. Ihr ladet einfach die Dateien hoch.

---

## Teil 1 – App kostenlos veröffentlichen (ca. 10 Minuten)

Anbieter: **Cloudflare Pages** (kostenlos, HTTPS inklusive, keine Kreditkarte).

1. `food-planner.zip` herunterladen. **Wichtig: in Safari öffnen**, nicht in der Claude-App. Die ZIP-Datei **nicht** entpacken.
2. In Safari **dash.cloudflare.com** öffnen und ein kostenloses Konto anlegen (E-Mail bestätigen).
3. Links im Menü **Workers & Pages** → **Erstellen** → Reiter **Pages** → **Assets hochladen** („Upload assets“).
4. Projektname eingeben, z. B. `unser-food-planner` → **Projekt erstellen**.
5. **Datei auswählen** → in der Dateien-App `food-planner.zip` wählen → **Bereitstellen**.
6. Nach ca. 30 Sekunden erscheint eure Adresse, z. B. `https://unser-food-planner.pages.dev`.

### Auf dem iPhone installieren
1. Die Adresse in **Safari** öffnen.
2. Unten auf **Teilen** tippen → **Zum Home-Bildschirm** → **Hinzufügen**.
3. Ab jetzt **nur noch über das Icon** öffnen. Achtung: Safari und die Home-Bildschirm-App haben getrennte Speicher.

### Updates einspielen
1. In `sw.js` die Zeile `const VERSION = 'ufp-v1.0.0';` hochzählen (z. B. `ufp-v1.0.1`).
2. Neue ZIP-Datei erstellen.
3. Cloudflare → euer Projekt → **Neue Bereitstellung erstellen** → ZIP hochladen.
4. Die App lädt neue Versionen beim nächsten Öffnen automatisch. Eure Daten bleiben erhalten.

---

## Teil 2 – Gemeinsamer Haushalt

Supabase entfällt. Die Synchronisierung zwischen euren iPhones kommt mit der Einrichtung auf GitHub (privates Daten-Repo). Bis dahin speichert die App lokal; Pläne, Rezepte und Listen lassen sich über „Teilen“ austauschen.

## Rezepte importieren
Rezepte → **+** → **Aus dem Internet importieren**. Seiten, die strukturierte Rezeptdaten anbieten und das Mitlesen erlauben, werden direkt eingelesen. Bei den meisten großen Portalen blockiert der Browser das (CORS). Dann: Seite in Safari öffnen → Leseansicht → Text kopieren und einfügen – oder den Link für den nächsten wöchentlichen Push vormerken.

## Rückblick
Einstellungen → **Rückblick**: Jahresrückblick im Story-Stil. Ab dem 10. Dezember erscheint er auch auf der Heute-Ansicht. Mit „Beispieldaten ausprobieren“ lässt er sich sofort ansehen.

## Neue Rezepte

Zusätzliche Rezepte liegen in `recipes-extra.json`. Ein wöchentlicher Rezept-Push erweitert diese Datei; die App lädt sie beim Öffnen und markiert neue Rezepte 14 Tage lang mit „Neu“.

---

## Funktionsüberblick

| Bereich | Was passiert |
|---|---|
| Heute | Datum, Frühstück (nur Person 1), Mittag, Lunchbox (Person 2), Abendessen, Küchenzeit, Vorbereitung für morgen zum Abhaken, nächster Einkauf |
| Woche | Mo–So mit Tagesauswahl, 🔥 = aufwendiger Kochabend, 🛒-Punkt = Einkaufstag, Teilen, ganze Woche neu planen, Historie über die Pfeile |
| Einkauf | Einkauf 1 (Sa/So: Mo–Mi + Vorräte + Tiefkühl) und Einkauf 2 (Mi: Do–So frisch), zusammengefasste Mengen, Packungsgrößen, „schon zu Hause“, eigene Artikel, Teilen |
| Rezepte | 63 Rezepte mit Mengen und Schritten, Suche, Filter, Favoriten, Bewertung, Bearbeiten, eigene Rezepte, Einplanen, Teilen als Text, WhatsApp oder Link |
| Snacks | 12 Snacks in 5 Kategorien, mit einem Tipp für eine Person und einen Tag einplanen |
| „Anderes Gericht“ | Passende Alternative ansehen, weiterblättern, übernehmen. Einkaufslisten, Portionen und Lunchbox-Verknüpfung rechnen sich automatisch neu |

**Planungsregeln:** kein Fleisch, keine Muscheln, keine Suppen. Werktags Frühstück ohne Kochen (max. 5 Min.), Mittag max. 15 Min., standardmäßig 3 aufwendige Kochabende. Keine gleiche Küche an zwei Abenden hintereinander. Hauptgerichte ca. 3 Wochen Pause, Favoriten nach 1 Woche. Reste vom Mo–Do-Abend werden automatisch zur Lunchbox am Folgetag und nur einmal eingekauft. Die Montags-Lunchbox wird am Sonntagabend separat vorbereitet.

**Kalorien:** Die App zeigt bewusst keine Kalorien pro Rezept. Ohne verlässliche Nährwertdatenbank wären die Zahlen nur geschätzt. In den Einstellungen gibt es ein optionales Feld für ein persönliches Ziel als Notiz.

---

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html`, `styles.css` | Oberfläche und Gestaltung (Hell- und Dunkelmodus) |
| `app.js` | Ansichten und Bedienung |
| `core.js` | Planung, Austausch, Einkauf, Vorbereitung, Zusammenführen – ohne Oberfläche, testbar |
| `data.js` | Zutatenkatalog mit Packungsgrößen und alle Rezepte |
| `store.js` | Lokale Speicherung (bleibt nach Neustart erhalten) |
| `recipes-extra.json` | Zusätzliche Rezepte (wöchentlicher Push) |
| `sw.js`, `manifest.webmanifest`, Icons | PWA: Offline-Nutzung, Installation, Updates |
| `tests/core.test.mjs` | Automatisierte Tests (`node --test tests/core.test.mjs`) |

## KI-Rezepte
Neue Rezepte entstehen über einen wöchentlichen Rezept-Push mit Claude, der `recipes-extra.json` im Repo ergänzt. Dafür ist kein API-Key in der App nötig und es entstehen keine Zusatzkosten.
