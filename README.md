# Kalorien

Eine Offline-fähige, installierbare PWA für Laptop und Android. Alle Daten bleiben lokal im Browser; ein Konto oder Anwendungs-Backend ist nicht erforderlich.

## Aktuell enthalten

- Kalorien-Tagebuch für Frühstück, Mittagessen, Abendessen und Snacks
- Automatischer Mahlzeitenvorschlag und manuelle Auswahl
- Optionale Erfassung von Protein, Kohlenhydraten und Fett
- Optionale Flüssigkeitsangabe in ml direkt am Lebensmitteleintrag
- Lebensmittelkatalog mit Kategorien, Namenssuche und Kategoriefilter
- Eigene Lebensmittelvorlagen mit Portion, Nährwerten und Wassergehalt
- Übernahme von Katalogwerten ins Tagebuch mit anschließender Bearbeitungsmöglichkeit
- Training mit Sportart, optionaler Dauer und manuell erfasstem Kalorienverbrauch
- Getränke mit Menge, Datum und Uhrzeit
- Persönliches Kalorien- und Wasserziel sowie optionaler Name
- Kalorienrechnung: **Bedarf − Verzehr + Training = verbleibende Kalorien**
- Wasserrechnung: **Wasserziel − Getränke − Flüssigkeit aus Lebensmitteln = verbleibende Menge**
- Negative Restwerte mit Minuszeichen und roter Markierung
- Sieben-Tage-Diagramm und 30-Tage-Verlauf
- Lokale Speicherung in IndexedDB
- JSON-Export und -Import zur Sicherung und Übertragung auf andere Geräte
- Statischer Export ohne API oder Server-Anwendung
- Service Worker für die Offline-Nutzung nach dem ersten Laden

## Technologie

- Next.js 16 mit statischem Export und React 19
- TypeScript und responsives CSS
- IndexedDB für Einträge, Trainingsaktivitäten, Getränke, Lebensmittel und Einstellungen
- Zod-Validierung für Eingaben und Importdateien
- Vitest und `fake-indexeddb` für automatisierte Tests
- Eigener Service Worker, App-Manifest und PWA-Icons

## Lokal starten

Node.js 24 wird empfohlen.

```bash
npm ci
npm run dev
```

Danach ist die App unter [http://localhost:3000](http://localhost:3000) erreichbar. Der Entwicklungsserver bindet ausschließlich an `127.0.0.1`.

## Statischen Build erzeugen

```bash
npm ci
npm run build
npm start
```

Der Build erstellt die vollständige statische App im Verzeichnis `out/`. Der lokale Preview-Server ist unter [http://127.0.0.1:3000](http://127.0.0.1:3000) erreichbar und bindet nur an Loopback.

Das Verzeichnis `out/` kann auch bei einem beliebigen statischen HTTPS-Hosting hochgeladen werden. Ein Node.js-Anwendungsserver, eine Datenbank auf dem Server und API-Routen sind nicht erforderlich. Für Service Worker und PWA-Installation wird HTTPS benötigt; `localhost` ist davon ausgenommen.

## Lebensmittelkatalog

Jede Vorlage enthält einen Namen, eine Kategorie, eine Portionsbezeichnung sowie Kalorien, Makros und Wassergehalt **pro Portion**. Die Suche filtert nach Namen; zusätzlich kann nach Kategorie gefiltert werden.

Über **Ins Tagebuch übernehmen** werden die Werte als Vorlage in ein neues Tagebuchformular kopiert. Dort bleiben sie veränderbar. Die Verknüpfung zur Vorlage ist dabei bewusst locker: Spätere Änderungen am Katalog ändern bereits erfasste Tagebucheinträge nicht nachträglich.

## Wasserberechnung

Das Wasserziel wird unter **Ziele & Daten** selbst festgelegt; der Standardwert von 2000 ml ist nur ein anpassbarer Startwert und keine individuelle Empfehlung.

Für jeden Tag zählt die App zusammen:

- Getränke aus dem Getränkebereich
- die Flüssigkeitsangabe bei den Lebensmitteleinträgen, manuell oder aus einer Katalogvorlage

Die Anzeige zeigt Ziel, Getränke, Lebensmittel-Flüssigkeit und die verbleibende Menge.

## Lokale Daten und Import/Export

Die IndexedDB-Datenbank heißt `kalorien-offline` und verwendet aktuell Version 3. Beim Öffnen werden lokale Daten aus Version 1 und 2 migriert. Das Leeren der Browser-Daten löscht auch diese Daten. Regelmäßige JSON-Exporte dienen daher als Sicherung.

Der Export verwendet Formatversion `3` und enthält Einstellungen, Kalorieneinträge, Trainingsaktivitäten, Getränke, Lebensmittelvorlagen und Löschmarken. Exportdateien aus Version `1` und `2` können weiterhin importiert werden. Fehlende neuere Felder werden dabei mit Standardwerten ergänzt.

Beim Import gilt:

- Datensätze werden anhand ihrer ID zusammengeführt.
- Bei gleicher ID wird die jüngere `updatedAt`-Änderung übernommen.
- Löschungen werden über Löschmarken übertragen.
- Ein erneuter Import derselben Datei erzeugt keine Duplikate.
- Ungültige oder fremde JSON-Dateien werden abgelehnt.

## Prüfungen

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

Die GitHub-Actions-CI führt dieselben Schritte aus und prüft zusätzlich, ob statische App-, Manifest- und Service-Worker-Dateien erzeugt wurden.

## Nächste erweiterbare Bereiche

- Mengen- und Portionsfaktoren für Lebensmittelvorlagen
- Erweiterte Auswertungen für Wasser und Training
- Nährwert-Erkennung per Foto
- Barcode-Suche mit einer geeigneten Produktdatenbank

## Projektstruktur

```text
src/app                 Statische Seiten, Layout, Manifest und Styles
src/components          Oberflächen, Katalog und Dialoge
src/lib/offline-db.ts   IndexedDB, Migration, Export und Import-Zusammenführung
src/lib/use-offline-data.ts  React-Anbindung an den lokalen Datenbestand
src/lib                 Typen, Validierung und Berechnungsfunktionen
public                  Service Worker und PWA-Icons
```
