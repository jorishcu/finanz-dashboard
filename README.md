# Finanz Dashboard

Private Web-App, die Haspa, PayPal und Trade Republic zusammen zeigt: Vermögen, Ausgaben, Fixkosten und Depot.

## Was mit den Daten passiert

- Dateien werden nur im Browser gelesen. Die App hat keinen Server, und die Sicherheitsregel `connect-src 'none'` in `index.html` verbietet dem Browser Verbindungen nach außen.
- Gespeichert wird nur auf dem Gerät, verschlüsselt mit AES-256-GCM. Der Schlüssel entsteht aus dem Passwort und wird nie gespeichert. Ohne Passwort sind die Daten verloren.
- In dieses Repository gehören keine echten Exporte. `.gitignore` sperrt CSV-, XML- und ZIP-Dateien sowie Sicherungen.

## Starten

`index.html` im Browser öffnen. Es gibt keinen Build-Schritt und keine fremden Bibliotheken.
`node tools/einzeldatei.mjs Finanz-Dashboard.html` packt alles in eine Datei.

## Auf ein anderes Gerät

Einstellungen, „Sicherung herunterladen“, Datei übertragen, dort „Sicherung von einem anderen Gerät laden“. Einen automatischen Abgleich gibt es noch nicht.

## Bedienung

- Untere Leiste mit vier Bereichen. Auf dem Handy wechselt Wischen nach links oder rechts den Bereich.
- Auf der Startseite mit dem Finger über das Wasser fahren: Das Boot zeigt den Tag, die große Zahl das Vermögen an diesem Tag.
- Konten und Monate sind Leisten, die sich seitlich schieben lassen.

## Online stellen

GitHub Pages: Settings, Pages, Branch `main`, Ordner `/ (root)`. Auf dem iPhone in Safari „Zum Home-Bildschirm“ wählen.

## Unterstützte Dateien

| Quelle | Format |
|---|---|
| Haspa | CSV-CAMT, CAMT-XML (052/053), ZIP mit XML-Dateien |
| PayPal | CSV auf Deutsch |
| Trade Republic | CSV aus dem Transaktionsexport |
| Kurse | CSV mit ISIN, Kurs, Datum |

## Wie gerechnet wird

- PayPal-Kauf und Haspa-Abbuchung werden ein Eintrag: gleicher Betrag, Abbuchung bis 7 Tage später. Bei 8 bis 16 Tagen fragt die App nach.
- Überweisungen zwischen Haspa und Trade Republic sind Umbuchungen.
- Wertpapierkäufe zählen nicht als Ausgabe, Kartenzahlungen schon.
- Am Automaten abgehobenes Geld zählt als Ausgabe.
- Einstand im Depot nach FIFO, mit Gebühren. Gewinne aus Verkäufen nach Steuern.
- Kurse kommen aus den eigenen Käufen, von Hand oder aus einer Kursliste. Ältere Depotwerte sind deshalb geschätzt.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `js/import.js` | Dateien lesen, doppelte Buchungen erkennen |
| `js/kategorien.js` | Kategorien und Regeln |
| `js/analyse.js` | Buchungen verbinden, Salden, Depot, Fixkosten |
| `js/tresor.js` | Verschlüsselung und Speicher |
| `js/bilder.js` | Symbole und Zeichnungen |
| `js/charts.js`, `js/app.js` | Diagramme und Oberfläche |
| `js/demo.js` | Erfundene Beispieldaten |

## Tests

`node --test tests/test.mjs` prüft die Rechenwege, `node tests/browser.mjs` die App im Browser (braucht Playwright).

Schrift: Outfit, SIL Open Font License, siehe `fonts/OFL.txt`.
