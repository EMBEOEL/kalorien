# Kalorien

Eine installierbare, responsive Kalorien-PWA für Laptop und Android. Ein gemeinsames Backend synchronisiert Tagebuch und Tagesziel über dasselbe Benutzerkonto auf allen Geräten.

## Funktionen

- Registrierung und Anmeldung mit E-Mail-Adresse und Passwort
- Kalorien-Tagebuch nach Datum und Mahlzeit
- Optionale Erfassung von Protein, Kohlenhydraten und Fett
- Einträge erstellen, bearbeiten und löschen
- Persönliches tägliches Kalorienziel
- Tagesbilanz mit Restkalorien, Fortschritt und Makroübersicht
- Sieben-Tage-Diagramm und 30-Tage-Verlauf
- Automatische Synchronisation beim Öffnen, bei Fokus und nach Änderungen
- Installation als PWA auf Android und desktopfähigen Browsern
- Responsive Oberfläche mit mobiler Navigation

## Technologie

- Next.js 16 mit App Router und React 19
- TypeScript und eigenes responsives CSS
- SQLite über `node:sqlite`
- Passwort-Hashes mit `scrypt`, zufällige Session-Token und HTTP-only-Cookies
- Zod-Validierung und parametrisierte SQL-Abfragen
- Vitest für Unit- und Repository-Tests
- Eigener Service Worker für App-Shell und statische Dateien

## Lokal starten

Voraussetzung ist Node.js 22.24 oder neuer. Node.js 24 wird empfohlen.

```bash
npm install
npm run dev
```

Danach ist die App unter [http://localhost:3000](http://localhost:3000) erreichbar. Beim ersten Start wird automatisch die SQLite-Datenbank unter `data/kalorien.db` angelegt. Über „Registrieren“ wird das erste Konto erstellt.

Ein anderer Datenbankpfad kann über die Umgebungsvariable `DATABASE_PATH` gesetzt werden:

```bash
DATABASE_PATH=/pfad/zu/kalorien.db npm run dev
```

## Prüfungen

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

## Synchronisation und Offline-Verhalten

Alle Geräte müssen dieselbe bereitgestellte App-URL und dasselbe Konto verwenden. Die JSON-API unter `/api` liest und schreibt die Daten in der zentralen SQLite-Datenbank.

Der Service Worker speichert ausschließlich die App-Shell, Icons und statische Assets. API-Antworten und persönliche Daten werden nicht im Cache abgelegt. Bereits geladene Daten bleiben bei einem kurzen Verbindungsverlust sichtbar; neue oder geänderte Einträge benötigen eine Internetverbindung. Eine Offline-Warteschlange ist derzeit nicht enthalten.

Für die Installation über das Browsermenü „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen. Außerhalb von `localhost` ist HTTPS erforderlich.

## Produktionsbetrieb

Die App benötigt einen dauerhaft laufenden Node.js-Server und einen persistenten Datenträger. Ein rein statisches Hosting oder eine serverless Plattform mit flüchtigem Dateisystem ist nicht geeignet.

```bash
npm ci
npm run build
npm start
```

Für den Produktivbetrieb werden zusätzlich benötigt:

- HTTPS über einen Reverse Proxy
- ein persistenter Pfad für `DATABASE_PATH`, beispielsweise `/var/lib/kalorien/kalorien.db`
- regelmäßige Backups der SQLite-Datei einschließlich WAL-Dateien
- Rate-Limiting für Anmelde- und Registrierungs-Endpunkte

In der Produktion werden Session-Cookies automatisch als `Secure` gesetzt.

## Projektstruktur

```text
src/app/api          Authentifizierung, Einträge und Tagesziel als Route Handlers
src/app              Layout, Seite, Manifest und globale Styles
src/components       Responsive Oberflächen und Dialoge
src/lib              Datenbank, Repository, Authentifizierung und Validierung
public               Service Worker und PWA-Icons
```

## Bekannte Grenzen des MVPs

E-Mail-Bestätigung, Passwort-Zurücksetzen, Konto-Löschung, Offline-Warteschlange und Rate-Limiting sind noch nicht umgesetzt. Vor einem öffentlichen Produktivbetrieb sollten diese Punkte sowie Monitoring und ein Backup-Konzept ergänzt werden.
