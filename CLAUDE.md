# Unser Food Planner – Hinweise für Claude

PWA ohne Build-Schritt (Vanilla JS, ES-Module), ausgeliefert über GitHub Pages aus `main` (Root).

## Regeln des Haushalts (nie verletzen)
- Kein Fleisch. Fisch und Meeresfrüchte ja, aber keine Muscheln. Keine Suppen oder Eintöpfe, die als Suppe gegessen werden.
- Person A: Frühstück werktags ohne Kochen, max. 5 Min. aktiv; Mittag zu Hause max. 15 Min.
- Person B: vegetarisch plus Fisch/Seafood, Lunchbox am Vorabend vorbereitet, bei der Arbeit nur Aufwärmen.
- Nur ca. 3–4 aufwendige Kochabende pro Woche, viele verschiedene Küchen, Zutaten mehrfach nutzen.

## Neue Rezepte (wöchentlicher Push)
- Nur `recipes-extra.json` erweitern, `data.js` nicht ändern.
- Jede Rezept-ID eindeutig (`e_…`), Feld `added` = Datum des Pushs (YYYY-MM-DD), `version`/`updated` anheben.
- Zutaten-IDs aus `data.js` oder `recipes-extra.json` verwenden; neue Zutaten unter `ingredients` mit unit, cat, pack, keep, ggf. shelf.
- Mengen realistisch für `servings` (Abendessen 2, sonst 1), 3–6 klare Schritte, Zeitangaben in „Min.“.
- Vor dem Commit: `node --test tests/core.test.mjs tests/extras.test.mjs` muss grün sein.
- Bei jeder Änderung an App-Dateien `VERSION` in `sw.js` und `APP_VERSION` in `app.js` erhöhen.

## Import-Warteschlange
- Links, die in der App nicht direkt eingelesen werden konnten, stehen im Daten-Repo `food-planner-daten` in `haushalt.json` unter `importQueue` (Einträge mit `deleted: false`).
- Beim wöchentlichen Push: Für jeden Link, der noch bei keinem Rezept als `source` steht, die Seite lesen und als Rezept in `recipes-extra.json` übernehmen: Zutaten auf Katalog-IDs abbilden, Schritte in eigenen Worten knapp formulieren, `source` = Link, `added` = heute.
- Verstößt ein Rezept gegen die Haushaltsregeln (Fleisch, Muscheln, Suppe), nicht importieren und in der Abschlussnachricht erwähnen.

## Dateien
- `core.js` Planung, Einkauf, Zusammenführen · `importer.js` Rezept-Import · `wrapped.js` Rückblick · `sync.js` GitHub-Sync · `app.js` Oberfläche
- Tests: `node --test tests/core.test.mjs tests/extras.test.mjs`
