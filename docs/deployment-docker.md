# Deployment mit Docker (Self-Hosting)

Diese Anleitung richtet sich an Betreiber, die das Portal komplett selbst
hosten — ohne Vercel, Neon oder andere Plattformbindung. Alle Bausteine laufen
als Container aus [`docker-compose.yml`](../docker-compose.yml); externe Dienste
(Mail-Provider, Instagram, BGG, YouTube) sind optional und werden mit eigenen
Zugangsdaten angebunden.

Maßgeblich sind immer die Dateien im Repo — bei Abweichungen gilt der Code:
`docker-compose.yml`, [`docker/.env.example`](../docker/.env.example),
`Dockerfile`, `docker/app/entrypoint.sh`, `docker/cron/`, `docker/seaweedfs/`,
`docker/caddy/Caddyfile`.

## Inhalt

1. [Überblick](#1-überblick)
2. [Voraussetzungen](#2-voraussetzungen)
3. [Kurzfassung](#3-kurzfassung)
4. [Image bauen](#4-image-bauen)
5. [Konfiguration (`.env`)](#5-konfiguration-env)
6. [Stack starten](#6-stack-starten)
7. [Erster Start: Migration und Seed](#7-erster-start-migration-und-seed)
8. [Reverse Proxy und TLS](#8-reverse-proxy-und-tls)
9. [Die Dienste im Detail](#9-die-dienste-im-detail)
10. [Externe Zugangsdaten beschaffen](#10-externe-zugangsdaten-beschaffen)
11. [Backup und Wiederherstellung](#11-backup-und-wiederherstellung)
12. [Updates einspielen](#12-updates-einspielen)
13. [Umzug von Vercel/Neon](#13-umzug-von-vercelneon)
14. [Fehlerbehebung](#14-fehlerbehebung)

## 1. Überblick

| Service        | Image / Build                | Aufgabe                                                                                             | Host-Port (nur `127.0.0.1`)        |
| -------------- | ---------------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `app`          | `Dockerfile` (Repo-Wurzel)   | Next.js-Server; führt bei jedem Start Migrationen und ggf. den Seed aus                             | `3000` (`APP_PORT`)                |
| `postgres`     | `postgres:16`                | Datenbank, Volume `postgres-data`                                                                   | `5432` (`POSTGRES_PORT`)           |
| `seaweedfs`    | `docker/seaweedfs/Dockerfile` (Basis `chrislusf/seaweedfs:4.48`) | S3-kompatibler Datei-Speicher (Uploads, erzeugte Bilder), Volume `seaweedfs-data` | `8333` S3-API (`S3_API_PORT`)      |
| `seaweedfs-init` | `amazon/aws-cli:2.33.0`    | One-Shot: legt Bucket und Lese-Policy (nur öffentliche Präfixe) an, beendet sich danach            | —                                  |
| `cron-sidecar` | `docker/cron/Dockerfile`     | Ruft die geplanten Hintergrund-Jobs der App auf                                                     | —                                  |
| `caddy`        | `caddy:2`                    | **Optional** (Profil `with-proxy`): TLS-Reverse-Proxy mit Let's-Encrypt-Zertifikaten                | `80`, `443` (öffentlich)           |

Alles außer `caddy` ist nur an `127.0.0.1` gebunden. Ins Internet zeigt
ausschließlich ein Reverse Proxy — entweder der mitgelieferte Caddy oder ein
bereits vorhandener (nginx, Traefik, …). Er braucht **zwei** Hostnamen: einen
für das Portal und einen für den Datei-Speicher (siehe
[Abschnitt 8](#8-reverse-proxy-und-tls)).

## 2. Voraussetzungen

- **Docker Engine ≥ 23** (BuildKit ist dort Standard; das `Dockerfile` nutzt
  `RUN --mount=type=cache`).
- **Docker Compose v2** — also `docker compose` (Plugin), nicht das alte
  Python-`docker-compose` v1. Genutzt werden Profile und
  `depends_on`-Bedingungen (`service_healthy`, `service_completed_successfully`).
- Ein Checkout dieses Repos auf dem Server (gebaut wird lokal, es gibt kein
  vorgefertigtes Image).
- Für den Produktivbetrieb: **zwei DNS-Namen** (z. B. `portal.example.org` und
  `files.portal.example.org`), die auf den Server zeigen, und — mit dem
  Caddy-Profil — offene Ports **80 und 443**.
- `openssl` (oder ein anderer Zufallsgenerator) zum Erzeugen der Secrets.
- Optional: ein SMTP-Zugang für den Mailversand ([9.3](#93-e-mail-smtp)).

Der `next build` im Image braucht spürbar Arbeitsspeicher. Scheitert der Build
auf einem kleinen VPS, das Image auf einem stärkeren Rechner bauen (siehe
[4](#4-image-bauen)).

## 3. Kurzfassung

```bash
git clone <repo-url> oecher-meeples-portal && cd oecher-meeples-portal
cp docker/.env.example .env
# .env ausfüllen: alle mit REQUIRED markierten Werte + SEED_ADMIN_* (Abschnitt 5)

# a) Es gibt schon einen Reverse Proxy auf dem Host:
docker compose up -d --build
# b) Kein Proxy vorhanden — Caddy holt TLS-Zertifikate selbst:
docker compose --profile with-proxy up -d --build

docker compose ps            # app sollte nach ≤ 60 s "healthy" sein
docker compose logs -f app   # Migration, Seed, Serverstart verfolgen
```

Danach mit `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD` unter `BETTER_AUTH_URL`
anmelden.

## 4. Image bauen

```bash
docker compose build              # baut app (Dockerfile), seaweedfs (docker/seaweedfs/) und cron-sidecar (docker/cron/)
```

`docker compose up -d --build` baut implizit mit; ein separater Build lohnt
sich nur, um Build-Fehler getrennt vom Start zu sehen. Das Basis-Image
`chrislusf/seaweedfs:4.48` wird beim Bauen von `seaweedfs` gezogen, die
übrigen Images (`postgres`, `amazon/aws-cli`, `caddy`) beim ersten `up`.

Das App-Image ist ein Multi-Stage-Build (`node:22-slim`):

| Stage        | Inhalt                                                                                                               |
| ------------ | -------------------------------------------------------------------------------------------------------------------- |
| `deps`       | `pnpm install --frozen-lockfile` (pnpm-Version per corepack aus `packageManager` in `package.json`)                  |
| `build`      | `prisma generate`, `next build` (Standalone-Output), Seed als eine gebündelte Datei `seed.cjs`                       |
| `prisma-cli` | nur die Prisma-CLI in exakt der Version aus `package.json`, für `migrate deploy`                                     |
| `runner`     | Laufzeit-Image: `server.js` + getracte `node_modules`, `.next/static`, `public/`, Migrationen, Seed, Entrypoint      |

Das Laufzeit-Image enthält weder Quellcode noch Dev-Dependencies, läuft als
unprivilegierter User `node` und bringt einen `HEALTHCHECK` gegen
`/api/health` mit. Secrets landen nicht im Image: `.env*` ist per
`.dockerignore` aus dem Build-Kontext ausgeschlossen, und die beim Build
nötigen Auth-Werte sind Platzhalter, die zur Laufzeit durch die echten aus der
Container-Umgebung ersetzt werden.

**Versionsanzeige (#1017):** Am Ende jeder Seite stehen Release-Tag bzw.
Branch und Commit. `docker-build.yml` übergibt dafür die Build-Argumente
`APP_VERSION_TAG`, `APP_BRANCH` und `APP_COMMIT`. Ein Build von Hand zeigt die
Zeile nur, wenn mindestens `--build-arg APP_COMMIT=...` gesetzt ist.

**Bild-Optimierung (#521):** Cover laufen über den Image-Optimizer von
Next.js (`/_next/image`), der BGG-Cover und Uploads in Kartengröße statt in
voller Auflösung ausliefert. Welche Hosts er verarbeiten darf, wird **beim
Build** festgelegt (`src/lib/utils/image-hosts.ts`): BoardGameGeek immer,
der Datei-Speicher nur, wenn `S3_PUBLIC_ENDPOINT` beim Bauen gesetzt ist —
Compose reicht den Wert aus `.env` als Build-Argument durch. Ändert sich
`S3_PUBLIC_ENDPOINT`, muss das Image neu gebaut werden; ohne Wert (oder bei
einer lokalen/privaten Adresse) werden Uploads unoptimiert ausgeliefert,
funktionieren aber weiter. Die optimierten Varianten liegen im Volume
`app-image-cache` (`/app/.next/cache/images`), damit sie einen Neustart
überleben; Löschen des Volumes ist gefahrlos (sie entstehen neu).

**Build auf einem anderen Rechner:** `docker build -t meeples-app .` baut
dasselbe App-Image ohne Compose. Um es auf dem Server zu nutzen, per Registry
oder `docker save | ssh … docker load` übertragen und in einer
`docker-compose.override.yml` beim Service `app` `image: meeples-app`
eintragen (dann `docker compose up -d` ohne `--build`).

## 5. Konfiguration (`.env`)

```bash
cp docker/.env.example .env      # in der Repo-Wurzel, neben docker-compose.yml
```

Docker Compose liest `.env` im Projektverzeichnis automatisch. `.env` nie
committen (ist per `.gitignore` ausgeschlossen). Die Datei
`docker/.env.example` ist kommentiert und listet jede Variable mit dem
passenden `openssl`-Befehl; die Wurzel-`.env.example` ist dagegen für die
lokale Entwicklung (`pnpm dev` auf dem Host) gedacht und **nicht** für den
Container-Betrieb.

### Pflicht-Variablen

In `docker-compose.yml` mit `${VAR:?…}` markiert. Fehlt eine davon (oder ist
sie leer), verweigert **`docker compose` selbst jeden Befehl** — auch
`docker compose up -d postgres` oder `docker compose config` — mit
`required variable VAR is missing a value: VAR must be set`. Es startet also
gar kein Container, nicht nur die App nicht.

| Variable                     | Inhalt                                                                                                         | Erzeugen / Beispiel                 |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `BETTER_AUTH_URL`            | Öffentliche Basis-URL des Portals, ohne `/` am Ende, ohne `/api/auth`                                          | `https://portal.example.org`        |
| `PUBLIC_SITE_URL`            | Basis-URL für Links in Mails, Instagram-Captions, Kalender-Abos — normalerweise identisch mit `BETTER_AUTH_URL` | `https://portal.example.org`        |
| `S3_PUBLIC_ENDPOINT`         | Öffentlicher Origin des Datei-Speichers (Bilder, Browser-Uploads). **Später nicht mehr ändern**, siehe 9.2     | `https://files.portal.example.org`  |
| `BETTER_AUTH_SECRET`         | Signiert Sessions, Reset-Tokens, Instagram-OAuth-State. Wechsel meldet alle ab                                 | `openssl rand -base64 32`           |
| `MEMBER_DATA_ENCRYPTION_KEY` | AES-256-GCM-Schlüssel für gespeicherte IBANs ([ADR 0003](adr/0003-bankdaten-verschluesselt-mit-protokolliertem-leseweg.md)). **Außerhalb des Servers sichern**, siehe 11   | `openssl rand -base64 32`           |
| `CRON_SECRET`                | Bearer-Token zwischen `cron-sidecar` und `/api/cron/*`                                                         | `openssl rand -hex 32`              |
| `POSTGRES_PASSWORD`          | Passwort des DB-Users; landet in der `DATABASE_URL`, daher URL-sicher halten                                   | `openssl rand -hex 24`              |
| `SEAWEEDFS_ADMIN_ACCESS_KEY` | Access-Key der SeaweedFS-Identität `admin` (Bucket + Policy anlegen, nur `seaweedfs-init`) — die App nutzt ihn nicht | `openssl rand -hex 20`        |
| `SEAWEEDFS_ADMIN_SECRET_KEY` | Secret-Key dazu                                                                                                | `openssl rand -hex 20`              |
| `S3_ACCESS_KEY`              | Access-Key der SeaweedFS-Identität `app` (Lesen/Schreiben, keine Policy-Rechte), mit der die App arbeitet       | `meeples-app`                       |
| `S3_SECRET_KEY`              | Secret-Key dazu                                                                                                | `openssl rand -hex 20`              |

### Bedingt Pflicht

Nicht per `:?` erzwungen (sonst ginge `docker compose` ohne sie gar nicht),
aber in der jeweiligen Situation nötig:

| Variable                                  | Wann                                     | Was passiert ohne                                                                                                                      |
| ----------------------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | Erster Start auf **leerer** Datenbank    | Der App-Container bricht nach der Migration ab ([7](#7-erster-start-migration-und-seed)). Danach werden sie ignoriert                    |
| `APP_DOMAIN`, `S3_DOMAIN`                 | Nur mit `--profile with-proxy`           | Caddy kann keine Site konfigurieren und startet nicht. Reine Hostnamen ohne `https://`, passend zu `BETTER_AUTH_URL`/`S3_PUBLIC_ENDPOINT` |
| `SEED_DEMO_PASSWORD`                      | Nur mit `SEED_PROFILE=develop`           | Die Demo-Konten bekommen ein leeres Passwort und sind nicht nutzbar. Mindestens 8 Zeichen                                              |

### Optional (mit funktionierendem Default)

| Variable                                          | Default                                            | Zweck                                                                                     |
| ------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `ENVIRONMENT`                                     | `production`                                       | Andere Werte werden im Header-Logo-Tooltip angezeigt                                       |
| `POSTGRES_USER`, `POSTGRES_DB`                    | `meeples`                                          | DB-User und -Name                                                                         |
| `DATABASE_URL`                                    | aus `POSTGRES_*` gebaut, Host `postgres:5432`      | Nur setzen, um statt des Containers eine **externe** Postgres-Instanz zu nutzen           |
| `BETTER_AUTH_TRUSTED_ORIGINS`                     | leer                                               | Weitere Origins (kommagetrennt), die `/api/auth` aufrufen dürfen                          |
| `SEED_PROFILE`                                    | `release`                                          | `release` = Vereinsbestand, `develop` = Demo-Snapshot beim ersten Start ([7](#7-erster-start-migration-und-seed)) |
| `S3_BUCKET`                                       | `meeples`                                          | Bucket-Name                                                                               |
| `S3_ENDPOINT`                                     | `http://seaweedfs:8333`                            | Endpoint, über den die **App** SeaweedFS im Compose-Netz erreicht                         |
| `S3_REGION`                                       | `us-east-1`                                        | Region für das AWS-SDK der App und für `seaweedfs-init`; der Default passt                |
| `S3_STORAGE_LIMIT_BYTES`                          | 1 GB                                               | Soft-Quota der Füllstandskarte im Admin-Dashboard                                         |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | leer bzw. Port `587`                 | Mailversand, ohne `SMTP_HOST` schlägt jede Mail fehl ([9.3](#93-e-mail-smtp))             |
| `PUBLIC_CALENDAR_ICS_URL`, `ICS_FEED_URL_INTERNAL` | leer                                              | Öffentlicher bzw. interner Kalender-Feed (ICS-URL, kein API-Key)                          |
| `META_*`, `BGG_BEARER_TOKEN`, `YOUTUBE_API_KEY`, `GITHUB_TOKEN`, `TRANSLATE_API_*` | leer (`META_GRAPH_API_VERSION`: `v21.0`) | Externe Dienste, je Feature optional ([10](#10-externe-zugangsdaten-beschaffen)) |
| `APP_PORT`, `POSTGRES_PORT`, `S3_API_PORT`        | `3000`, `5432`, `8333`                             | Host-Ports (immer nur auf `127.0.0.1`)                                                    |
| `CRON_APP_URL`                                    | `http://app:3000`                                  | Ziel des Cron-Sidecars, nur bei umbenanntem App-Service                                   |

Fehlt ein optionaler Schlüssel eines externen Dienstes, startet die App
trotzdem; nur die betroffene Funktion meldet beim Benutzen einen Fehler.

### Probelauf ohne Domain

Zum Ausprobieren auf dem eigenen Rechner geht es auch ohne Proxy und TLS:
`BETTER_AUTH_URL` und `PUBLIC_SITE_URL` auf `http://localhost:3000`,
`S3_PUBLIC_ENDPOINT` auf `http://localhost:8333`, dann
`docker compose up -d --build`.
Einschränkung: Die Textextraktion von hochgeladenen Rechtliches-PDFs lädt die
Datei über `S3_PUBLIC_ENDPOINT` — aus dem App-Container heraus zeigt
`localhost` aber auf den Container selbst, das schlägt in diesem Modus fehl.
Für eine echte Instanz nicht übernehmen (gespeicherte Datei-URLs enthalten
`S3_PUBLIC_ENDPOINT` dauerhaft).

## 6. Stack starten

**Variante A — es gibt schon einen Reverse Proxy** (nginx, Traefik, Apache, ein
Proxy des Hosters …):

```bash
docker compose up -d --build
```

Startet `postgres`, `seaweedfs`, `seaweedfs-init`, `app` und `cron-sidecar`. Der
vorhandene Proxy wird auf `127.0.0.1:3000` (Portal) und `127.0.0.1:8333`
(Datei-Speicher) gerichtet, siehe [8.2](#82-variante-a-vorhandener-reverse-proxy).

**Variante B — kein Proxy vorhanden**, Caddy soll TLS übernehmen:

```bash
docker compose --profile with-proxy up -d --build
```

Startet zusätzlich `caddy` auf den Ports 80/443. `--profile` ist eine Option
von `docker compose` selbst und steht daher **vor** `up`. Wer das Profil nicht
bei jedem Befehl angeben will, setzt `COMPOSE_PROFILES=with-proxy` in `.env`.
Voraussetzungen siehe [8.1](#81-variante-b-mitgelieferter-caddy-profil-with-proxy).

Startreihenfolge (automatisch über `depends_on`):

1. `postgres` und `seaweedfs` starten; ihre Healthchecks (`pg_isready` bzw.
   ein mitgebautes Healthcheck-Script, da eine unauthentifizierte Anfrage an
   die S3-API korrekt mit 403 antwortet, sobald der Server bereit ist) melden
   Bereitschaft.
2. `seaweedfs-init` läuft einmal durch und beendet sich mit Exit-Code 0
   (in `docker compose ps -a` als `exited (0)` — das ist korrekt).
3. Erst dann startet `app`. Ein „DB noch nicht bereit"-Fehler beim ersten
   Start ist dadurch ausgeschlossen.
4. `cron-sidecar` startet nach `app`; mit Profil wartet `caddy`, bis `app`
   **healthy** ist (bis zu ca. 60 s nach dem Start).

Alle Dienste haben `restart: unless-stopped` und laufen nach einem
Server-Neustart von selbst wieder an.

```bash
docker compose ps                # Status + Health
docker compose logs -f app       # Logs eines Dienstes
docker compose down              # stoppen; Daten in den Volumes bleiben
```

> `docker compose down -v` löscht zusätzlich **alle Volumes** — Datenbank,
> Dateien und Caddy-Zertifikate. Nur für einen bewussten Neuanfang.

## 7. Erster Start: Migration und Seed

Der Entrypoint des App-Containers (`docker/app/entrypoint.sh`) führt bei
**jedem** Start nacheinander aus:

1. **`prisma migrate deploy`** — spielt alle noch fehlenden Migrationen ein.
   Idempotent; nach einem Update kommen neue Migrationen so automatisch.
   Schlägt sie fehl, beendet sich der Container (und wird neu gestartet).
2. **Seed, nur bei leerer Datenbank.** Maßgeblich ist, ob es schon einen
   Login (Tabelle der Auth-User) gibt:
   - **Es gibt schon User** → Seed wird übersprungen
     (`Seed übersprungen: Datenbank enthält bereits Auth-User.`). Ein Neustart
     überschreibt also weder Daten noch das Admin-Passwort.
   - **Leere DB, `SEED_ADMIN_EMAIL` oder `SEED_ADMIN_PASSWORD` fehlt** →
     Abbruch mit
     `Leere Datenbank: SEED_ADMIN_EMAIL und SEED_ADMIN_PASSWORD müssen für den ersten Start gesetzt sein.`
     Der Container startet nicht. Es gibt bewusst kein Default-Passwort.
   - **Leere DB, beide gesetzt** → Grundbestand: Admin-Konto mit der Rolle
     `sysadmin`, alle Rechte und Rollen (`sysadmin` ohne die Bankrechte), Spieleigenschafts-Texte sowie die
     Rechtliches-Seiten und Downloads.
   - **Gefüllte DB** → kein Seed; nur die Rechte des `sysadmin` werden mit dem
     Katalog abgeglichen: alle außer `bank:read`/`bank:write` (#1066).
   - Danach je nach **`SEED_PROFILE`** (#603):
     - `release` (Default): echter Vereinsbestand aus
       `prisma/seed-data/release-inventory.csv` — Titel, Exemplare mit
       Inventarnummer und Wert, Standorte (Regale/Kisten) und je Exemplar die
       letzte Kontrolle (Kontrolleur: Admin-Konto). Titel mit BGG-Zuordnung
       bringen ihre Grunddaten, deutsche Beschreibung und deutsche Edition aus
       `release-board-games.json`/`release-descriptions-de.json` mit — der
       Seed ruft BGG nie auf. Keine Demo-Konten.
     - `develop`: Demo-Spiele, -Mitglieder, -Beiträge, Demo-Konten (Passwort
       `SEED_DEMO_PASSWORD`) usw. Nur für Test-/Vorführinstanzen, nie für eine
       echte Vereinsdatenbank.
     - Jeder andere Wert bricht den Seed ab.
3. **`node server.js`** — der Next.js-Server übernimmt als Hauptprozess.

Ablauf im Log (`docker compose logs app`):

```text
[entrypoint] prisma migrate deploy
… N migrations found … / No pending migrations to apply.
[entrypoint] seed (only if database is empty, SEED_PROFILE=release)
…
[entrypoint] starting Next.js on 0.0.0.0:3000
```

Nach dem ersten Login das Admin-Passwort im Portal ändern und
`SEED_ADMIN_PASSWORD` aus `.env` entfernen — es wird ab jetzt ohnehin
ignoriert, und eine Änderung dort ändert **nicht** das bestehende Passwort.
Demo-Daten lassen sich nicht nachträglich auf eine schon genutzte Datenbank
seeden; dafür braucht es eine leere DB.

### Staging regelmäßig zurücksetzen

Für eine öffentliche Staging-Instanz, die jeder verändern darf, setzt ein
**Reset** Datenbank _und_ Bucket auf den Demo-Snapshot zurück (alle Tabellen
geleert, alle Bucket-Objekte gelöscht, Snapshot neu eingespielt, Sitzungen
ungültig). Er läuft nur mit `SEED_PROFILE=develop` **und**
`ENVIRONMENT=preview` — sonst bricht der Seed ab, eine Produktionsinstanz kann
so nie geleert werden. Zwei Auslöser, einzeln oder zusammen, als
GitHub-Variablen der Umgebung `preview`:

- **`SEED_RESET=true`** — bei jedem Containerstart, also bei jedem Deploy (und
  nach einem Absturz/Neustart des Containers).
- **`STAGING_RESET_CRON`** (z. B. `0 3 * * *`, UTC) — täglich per Host-Cron:
  stoppt die App, leert und seedet in einem Einmal-Container, startet die App
  wieder. `deploy.yml` installiert den Eintrag mit; er ersetzt wie bisher die
  gesamte Crontab des Deploy-Users. Wird die Variable entfernt, bleibt der
  Eintrag bis zum nächsten Deploy mit `ENABLE_CRON` bzw. von Hand entfernen
  (`crontab -e`).

## 8. Reverse Proxy und TLS

Das Portal braucht zwei öffentliche Hostnamen:

- **Portal** (`BETTER_AUTH_URL`/`PUBLIC_SITE_URL`) → App auf Port 3000.
- **Datei-Speicher** (`S3_PUBLIC_ENDPOINT`) → SeaweedFS auf Port 8333. Bilder
  werden direkt von dort geladen, Uploads gehen direkt vom Browser dorthin.
  Eigener Hostname, weil die Datei-URLs pfadbasiert sind
  (`https://<host>/<bucket>/<key>`) und nicht mit App-Routen kollidieren
  dürfen.

Die App setzt einen HSTS-Header (`includeSubDomains`). Produktiv also von
Anfang an unter HTTPS betreiben.

### 8.1 Variante B: mitgelieferter Caddy (Profil `with-proxy`)

`docker/caddy/Caddyfile` leitet `APP_DOMAIN` an `app:3000` und `S3_DOMAIN` an
`seaweedfs:8333` weiter und holt/erneuert Let's-Encrypt-Zertifikate selbst.

Vor dem Start:

1. **DNS:** A-/AAAA-Records für `APP_DOMAIN` und `S3_DOMAIN` zeigen auf den
   Server — **bevor** Caddy startet, sonst scheitert die ACME-Challenge (und
   wiederholte Fehlversuche laufen in die Let's-Encrypt-Rate-Limits).
2. **Ports 80 und 443** (TCP, 443 zusätzlich UDP für HTTP/3) sind von außen
   erreichbar und nicht von einem anderen Webserver auf dem Host belegt.
3. In `.env` passen die Werte zusammen:

   ```bash
   APP_DOMAIN="portal.example.org"
   S3_DOMAIN="files.portal.example.org"
   BETTER_AUTH_URL="https://portal.example.org"
   PUBLIC_SITE_URL="https://portal.example.org"
   S3_PUBLIC_ENDPOINT="https://files.portal.example.org"
   ```

4. `docker compose --profile with-proxy up -d --build`, dann
   `docker compose logs -f caddy` — dort erscheint die Zertifikatsausstellung.

Zertifikate und ACME-Konto liegen im Volume `caddy-data`. Geht es verloren,
stellt Caddy neu aus (Rate-Limits beachten).

### 8.2 Variante A: vorhandener Reverse Proxy

Ohne Profil startet kein Caddy. Der eigene Proxy auf demselben Host zeigt auf:

| Hostname                                 | Ziel             |
| ---------------------------------------- | ---------------- |
| Portal (`BETTER_AUTH_URL`)               | `127.0.0.1:3000` |
| Datei-Speicher (`S3_PUBLIC_ENDPOINT`)    | `127.0.0.1:8333` |

Worauf es ankommt:

- `Host` bzw. `X-Forwarded-Host` und `X-Forwarded-Proto`/`-For` an die App
  durchreichen — sonst zählt u. a. das Seitenaufruf-Tracking eigene Navigation
  als externe Herkunft ([9.5](#95-analytics-in-app-kein-eigener-service)).
- Request-Body-Limit am Datei-Host auf **mindestens 25 MB** anheben; die
  größten Uploads (PDFs, Anhänge) dürfen 20 MB haben. nginx erlaubt
  standardmäßig nur 1 MB.
- TLS terminiert der eigene Proxy; App und SeaweedFS sprechen intern nur HTTP.

Beispiel nginx (Zertifikats-Direktiven weggelassen):

```nginx
server {
    server_name portal.example.org;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
server {
    server_name files.portal.example.org;
    client_max_body_size 25m;
    location / {
        proxy_pass http://127.0.0.1:8333;
        proxy_set_header Host $host;
    }
}
```

Läuft der Proxy auf **einem anderen Rechner**, reicht die
`127.0.0.1`-Bindung nicht. Dann in einer `docker-compose.override.yml`
zusätzliche Port-Bindungen auf eine interne IP ergänzen (z. B.
`"10.0.0.5:3000:3000"` bei `app`, `"10.0.0.5:8333:8333"` bei `seaweedfs`) und
per Firewall auf den Proxy beschränken.

Der Proxy-Host muss außerdem selbst `S3_PUBLIC_ENDPOINT` erreichen können:
Die App lädt Rechtliches-PDFs zur Textextraktion über diese öffentliche URL,
und Instagram holt Beitragsbilder darüber ab. Löst der Hostname auf dem
Server zur eigenen öffentlichen IP auf und unterstützt das Netz kein
Hairpin-NAT, schlägt das fehl (siehe [14](#14-fehlerbehebung)).

## 9. Die Dienste im Detail

### 9.1 Datenbank (`postgres`)

`postgres:16`, Daten im Volume `postgres-data` — überleben
`docker compose down`, nur `down -v` löscht sie. Die App bekommt
automatisch

```text
DATABASE_URL=postgresql://<POSTGRES_USER>:<POSTGRES_PASSWORD>@postgres:5432/<POSTGRES_DB>
```

(Hostname `postgres` = Service-Name im Compose-Netz). Für Werkzeuge auf dem
Host (`psql`, `pg_dump`, `pg_restore`, `prisma migrate status`) ist der Port an
`127.0.0.1:5432` gebunden:

```bash
psql "postgresql://meeples:<POSTGRES_PASSWORD>@localhost:5432/meeples"
# oder ohne lokale Postgres-Tools:
docker compose exec postgres psql -U meeples -d meeples
```

`POSTGRES_USER`/`POSTGRES_PASSWORD`/`POSTGRES_DB` wirken nur beim **allerersten**
Start auf ein leeres Volume. Ein später geändertes `POSTGRES_PASSWORD` ändert
nicht das Passwort in der Datenbank, sondern nur das, was die App versucht
(siehe [14](#14-fehlerbehebung)).

Eine externe Postgres-Instanz (≥ 16) ist möglich: `DATABASE_URL` setzen
(ggf. mit `?sslmode=verify-full`; `require`, `prefer` und `verify-ca` lösen
in `pg` eine Deprecation-Warnung aus, weil sie ab `pg` v9 schwächere
libpq-Semantik bekommen, siehe #502). Der `postgres`-Container läuft dann trotzdem
mit (`POSTGRES_PASSWORD` bleibt Pflicht), wird aber nicht benutzt.

### 9.2 Datei-Speicher (`seaweedfs`, `seaweedfs-init`)

Uploads (Bilder, PDFs, Downloads, Anhänge) und serverseitig erzeugte Bilder
liegen in einem S3-kompatiblen **SeaweedFS**-Container, Volume
`seaweedfs-data`. Die App spricht ihn über `@aws-sdk/client-s3` an
(`src/lib/utils/s3.ts`, pfadbasierte Adressierung) — intern über
`S3_ENDPOINT` (`http://seaweedfs:8333`), Browser über `S3_PUBLIC_ENDPOINT`.
Es gibt nur die S3-API auf Port 8333, keine Admin-Weboberfläche.

**Image:** `docker/seaweedfs/Dockerfile` baut auf `chrislusf/seaweedfs:4.48`
auf und ergänzt nur einen Entrypoint (`docker/seaweedfs/entrypoint.sh`). Der
erzeugt bei jedem Containerstart aus
`docker/seaweedfs/s3-config.json.template` und den Env-Vars die
Zugangsdatei `/etc/seaweedfs/s3-config.json` (per `sed`, das Basis-Image hat
eine Shell, aber kein `envsubst`) und startet dann `weed server` mit S3-API.

**Zwei Identitäten** statt eines Root-Users — SeaweedFS kennt keinen
Root-Login, die Zugänge stehen statisch in der Zugangsdatei:

| Identität | Zugangsdaten                                                 | Rechte                                   | Genutzt von              |
| --------- | ------------------------------------------------------------ | ---------------------------------------- | ------------------------ |
| `admin`   | `SEAWEEDFS_ADMIN_ACCESS_KEY` / `SEAWEEDFS_ADMIN_SECRET_KEY`  | `Admin`, `Read`, `Write`, `List`, `Tagging` | nur `seaweedfs-init`  |
| `app`     | `S3_ACCESS_KEY` / `S3_SECRET_KEY`                            | `Read`, `Write`, `List`, `Tagging`       | App-Container            |

Da die Datei bei jedem Start neu erzeugt wird, wirkt ein geänderter Schlüssel
in `.env` nach `docker compose up -d` (Container werden mit der neuen Umgebung
neu erstellt). Die Schlüssel werden ungeprüft per `sed` in JSON eingesetzt —
Zeichen wie `|`, `&`, `\` oder `"` darin brechen die Datei; mit
`openssl rand -hex 20` erzeugte Werte sind unproblematisch.

**Bucket-Init:** `seaweedfs-init` (Image `amazon/aws-cli:2.33.0`, mit der
`admin`-Identität als AWS-Zugangsdaten) läuft bei jedem `docker compose up`
idempotent nach dem SeaweedFS-Healthcheck und

1. legt den Bucket `S3_BUCKET` an (`aws s3 mb`, falls nicht vorhanden),
2. setzt per `aws s3api put-bucket-policy` eine Bucket-Policy, die anonymes
   Lesen (`Principal: "*"`, `Action: s3:GetObject`) **nur für die
   öffentlichen Präfixe** `board-game-covers/` (Spiel-Cover der Ludothek),
   `instagram-covers/` (News-Cover, Instagram lädt sie
   selbst) und `legal/` (Rechtstexte) erlaubt. Das Auflisten des Buckets gibt
   die Policy nicht frei. `put-bucket-policy` ersetzt die Policy vollständig,
   eine ältere „ganzer Bucket öffentlich"-Policy ist nach dem nächsten `up`
   also weg.

**Private Dateien (#112, deny by default):** Alle übrigen Präfixe
(`downloads/`, `market-listings/`, `lfg-attachments/`,
`meeple-profile-pictures/`, `important-links/` und jedes künftige) antworten
ohne Signatur mit **403**. In der Datenbank steht nur der Objekt-Key
(`…Key`-Spalten), die App liefert beim Lesen eine **signierte GET-URL mit 1 h
Gültigkeit** aus (`src/lib/utils/blob-access.ts`, eingehängt als
Prisma-Result-Extension in `src/lib/utils/prisma.ts`). Das gilt auch für
`PUBLIC`-Downloads (dort ohne Login, aber trotzdem signiert). Die Liste der
öffentlichen Präfixe steht genau einmal in `PUBLIC_BLOB_PREFIXES`; ein Test
prüft, dass die Policy hier dieselbe Liste freigibt. Statische Dateien unter
`public/` (z. B. die Demo-Downloads `/downloads/…`) liefert Next.js aus, nicht
der Bucket, sie bleiben also öffentlich.

> **Migrationshinweis:** Mit dem Policy-Wechsel (erstes `docker compose up`
> nach dem Update) werden alle bisherigen, dauerhaften URLs privater Dateien
> **sofort ungültig**: alte Newsletter-Mails, geteilte Links, Lesezeichen und
> Browser-Caches mit direkten Datei-URLs liefern dann 403. Die Portal-Seiten
> selbst zeigen die Dateien weiter, weil sie bei jedem Aufruf frisch
> signieren. Die Migration `20261123140000_private_blob_keys` wandelt die
> gespeicherten URLs in Keys um; fremde URLs (Alt-URLs von Vercel Blob,
> BGG-Bilder) bleiben unverändert stehen.

Bewusst kein automatisches Bucket-Anlegen im App-Code: Bucket-Policy braucht
Admin-Rechte, die die App-Identität nicht hat.

**Upload-Ablauf:** Der Browser lädt direkt in den Bucket hoch, nicht über den
App-Server. Die zugehörige Server-Action prüft die Berechtigung und stellt
einen **Presigned POST** aus (`src/lib/utils/blob-upload-token.ts`), dessen
Policy Maximalgröße und Content-Type festlegt — SeaweedFS selbst lehnt zu
große oder falsch typisierte Dateien ab. CORS für diese Direkt-Uploads ist
ohne weitere Konfiguration aktiv: SeaweedFS erlaubt standardmäßig alle
Origins (`-s3.allowedOrigins` hat den Default `*`); dafür gibt es keine
Env-Var. Wer das einschränken will, ergänzt das Flag in
`docker/seaweedfs/entrypoint.sh` beim Aufruf von `weed server` und baut
`seaweedfs` neu (`docker compose up -d --build seaweedfs`).

**`S3_PUBLIC_ENDPOINT` nicht nachträglich ändern:** Die gespeicherten URLs
öffentlicher Dateien (News-Cover `Post.coverImageUrl`, Rechtstexte
`LegalDocument.pdfFileUrl`) enthalten ihn. Ein Wechsel lässt diese ins Leere
zeigen (Reparatur nur per SQL-`replace()` auf diesen Spalten). Private Dateien
speichern seit #112 nur den Key und werden gegen den jeweils aktuellen
Endpunkt signiert. Die Content-Security-Policy erlaubt den Origin automatisch.

**Lizenz:** SeaweedFS steht unter Apache-2.0. Der Stack nutzte ursprünglich
MinIO, dessen Kern unter AGPLv3 steht; mit dem Wechsel enthält der
Self-Hosting-Stack keinen AGPL-Baustein mehr für den Datei-Speicher.

> **Image-Pinning:** `chrislusf/seaweedfs:4.48` (in
> `docker/seaweedfs/Dockerfile`) und `amazon/aws-cli:2.33.0` (in
> `docker-compose.yml`) sind die getesteten Versionen. Vor einem Wechsel des
> Tags die Release-Notes prüfen und das Update erst auf einer Testinstanz
> ausprobieren; die App braucht nur die S3-API. Hintergrund des Wechsels:
> MinIO hat im September 2026 seine Docker-Hub-Images (`minio/minio`,
> `minio/mc`) entfernt.

### 9.3 E-Mail (SMTP)

Alle Mails — Newsletter, Double-Opt-in, „Passwort vergessen"-Codes,
Reset-Links, Mitglieder-Benachrichtigungen, Jahreswechsel-Cron,
Flohmarkt-Verkäufer — laufen über `sendTransactionalEmail`
(`src/lib/newsletter/mailer.ts`), einen provider-neutralen SMTP-Client auf
Basis von `nodemailer`. **Der Stack bringt bewusst keinen Mailserver mit.**

| Variable    | Zweck                                                                                                            |
| ----------- | ---------------------------------------------------------------------------------------------------------------- |
| `SMTP_HOST` | SMTP-Server. **Leer = jeder Versand schlägt fehl** (siehe unten)                                                 |
| `SMTP_PORT` | Default `587` (STARTTLS); `465` schaltet auf implizites TLS                                                      |
| `SMTP_USER` | Leer = ohne Authentifizierung (z. B. interner Relay)                                                             |
| `SMTP_PASS` | Passwort/App-Token zu `SMTP_USER`                                                                                |
| `SMTP_FROM` | Absender; leer = `"Oecher Meeples" <newsletter@oecher-meeples.org>`. Muss vom Provider als Absender erlaubt sein — **eigenen Wert setzen**, meist eine Adresse des `SMTP_USER`-Postfachs (sonst z. B. bei IONOS `550 Sender address is not allowed`) |

**Ohne `SMTP_HOST`** startet und läuft die App normal, aber jeder Mailversuch
schlägt mit `E-Mail-Versand ist nicht konfiguriert (SMTP_HOST fehlt).` fehl
(#612) — bis dahin war das ein stiller No-op, bei dem die Aufrufer die Mail als
verschickt behandelten (Newsletter-Jobs auf `SENT`, „Mail verschickt" in der
UI). Jetzt zeigt die UI den Fehler, Newsletter-Jobs bleiben `QUEUED` bzw.
landen auf `FAILED`, und Einladungen bleiben trotzdem gültig (Link manuell
weitergeben). Für den Betrieb — auch lokal — SMTP also konfigurieren.

**Empfehlung:** einen bestehenden Mail-Provider bzw. dessen SMTP-Relay nutzen
(Hoster-Postfach der Vereinsdomain, Brevo/Mailjet/Postmark/Amazon SES per
SMTP-Zugang …) und SPF/DKIM für die Absender-Domain einrichten.

> **Eigener Mailserver (z. B. [`docker-mailserver`](https://github.com/docker-mailserver/docker-mailserver)):**
> möglich, aber bewusst nicht Teil des Defaults. Mails von einem selbst
> betriebenen Server landen schnell im Spam oder werden abgelehnt, wenn die
> **IP-Reputation** des Servers schlecht ist (typisch bei VPS-/Heim-IPs,
> fehlendem Reverse-DNS/PTR, fehlendem SPF/DKIM/DMARC). Viele Hoster und
> Heimanschlüsse **sperren ausgehenden Port 25**, ohne den ein eigener Server
> gar nicht an fremde Mailserver zustellen kann. Wer das trotzdem will,
> betreibt den Mailserver separat und trägt ihn hier nur als `SMTP_HOST` ein.

Für Entwickler mit Repo-Checkout: `pnpm run test:live` verschickt eine
Testmail an `SMTP_LIVE_TEST_TO` (liest `.env.local`, nicht `.env`). Lokal
eignet sich ein Mail-Catcher wie Mailpit
(`docker run -p 1025:1025 -p 8025:8025 axllent/mailpit`, `SMTP_HOST=localhost`,
`SMTP_PORT=1025`, Weboberfläche auf `http://localhost:8025`).

### 9.4 Geplante Jobs (`cron-sidecar`)

Ein kleiner `alpine`-Container (`docker/cron/`) mit busybox-`crond` und `curl`
ruft die per Bearer-Token geschützten Cron-Routen der App auf
(`GET` mit `Authorization: Bearer $CRON_SECRET`). Kein Docker-Socket-Zugriff
nötig.

| Route                       | Zeitplan (UTC) | Aufgabe                                                                                                              |
| --------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------- |
| `/api/cron/instagram-queue` | `0 5 * * *`    | Täglicher Sammel-Job: Instagram-Queue + Token-Refresh, **Newsletter-Versand**, Aufräumen alter Login-/Bankdaten-Zugriffsprotokolle, Erklärer-Anwesenheit zurücksetzen |
| `/api/cron/market-digest`   | `0 17 * * *`   | Flohmarkt-Digest-Mail                                                                                                |
| `/api/cron/year-turn`       | `0 2 2 1 *`    | Jahreswechsel der Mitgliedschaften (2. Januar)                                                                       |

Trotz des Namens läuft `instagram-queue` also auch ohne Instagram-Anbindung
und ist für den Newsletter nötig. Der Newsletter-Versand ist dabei auf
**300 Mails pro Tag** begrenzt (fest im Code, ein Erbe des früheren
Brevo-Gratis-Kontingents); größere Verteiler verteilen sich auf mehrere Tage.

`CRON_SECRET` ist **dieselbe** Variable, die auch die App liest — ein Secret,
nicht zwei. `CRON_APP_URL` (Default `http://app:3000`) muss nur bei
umbenanntem App-Service angepasst werden.

Cron-Jobs erben die Container-Umgebung nicht. Der Entrypoint schreibt deshalb
beim Start den fertigen Header nach `/run/cron/auth-header` (nur für `nobody`
lesbar); `run-cron-job` übergibt ihn per `curl -H @datei` — das Secret steht
so weder in der Crontab noch in der Prozessliste. `crond` läuft als root (muss
es), `curl` selbst als `nobody`. Fehlt `CRON_SECRET`, startet der Container
nicht.

**Zeitpläne ändern:** in `docker/cron/crontab`, danach
`docker compose up -d --build cron-sidecar`.

Prüfen, ob die Jobs laufen: [14](#cron-jobs-laufen-nicht-oder-schlagen-fehl).

### 9.5 Analytics (In-App, kein eigener Service)

Statt Vercel Web Analytics zählt die App Seitenaufrufe selbst — kein
zusätzlicher Container, keine Env-Vars; die Daten liegen in der Tabelle
`page_views` der bestehenden Datenbank.

- Der Browser meldet jeden Seitenaufruf per `navigator.sendBeacon` an
  `POST /api/analytics/collect` (`components/layout/page-view-beacon.tsx`).
- Gespeichert werden nur Pfad (ohne Query-String), Host einer externen
  Herkunftsseite sowie eine grobe Browser-/Geräteklasse (z. B. „Chrome" /
  „Mobil"). **Keine IP-Adresse, kein roher User-Agent, keine Cookies**, keine
  Besucher-Kennung. Bots sowie Besucher mit „Do Not Track"/GPC werden nicht
  gezählt.
- Auswertung auf der Seite **„Statistiken“** (`/statistiken#seitenaufrufe`),
  nur mit der Berechtigung `admin:access` sichtbar. `/admin/analytics` leitet
  dorthin um.
- Hinter einem eigenen Reverse Proxy `Host`/`X-Forwarded-Host` durchreichen
  ([8.2](#82-variante-a-vorhandener-reverse-proxy)).
- Keine automatische Löschfrist (die Zeilen sind nicht personenbezogen).
  Ausdünnen per SQL, z. B.
  `DELETE FROM page_views WHERE "createdAt" < now() - interval '1 year';`.

### 9.6 Healthcheck

`GET /api/health` antwortet mit `{"status":"ok"}`, sobald der Next.js-Server
läuft. Er prüft **nicht** Datenbank oder SeaweedFS — er ist ein
Lebenszeichen-Check, den Docker und Caddy nutzen (`interval 30s`,
`start_period 60s`). Externe Monitoring-Dienste können dieselbe URL abfragen.

## 10. Externe Zugangsdaten beschaffen

Alle optional — ohne Schlüssel fällt nur die jeweilige Funktion aus. Die
Schlüssel sind auf den Betreiber ausgestellt; die des bisherigen Betriebs
werden nicht übergeben.

| Dienst                     | Variablen                                                | Wofür                                              | Wo beschaffen                                                                                                                                                                                                                       |
| -------------------------- | -------------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Google Cloud (YouTube)     | `YOUTUBE_API_KEY`                                        | Video-Suche zu Spielen                             | [Google Cloud Console → Anmeldedaten](https://console.cloud.google.com/apis/credentials): Projekt anlegen, „YouTube Data API v3" aktivieren, API-Key erstellen. Kostenloses Kontingent (100 Suchen/Tag), kein Abrechnungskonto nötig |
| Google Kalender            | `PUBLIC_CALENDAR_ICS_URL`, `ICS_FEED_URL_INTERNAL`       | Termin-Kalender                                    | Kein Schlüssel: in den Kalender-Einstellungen die öffentliche bzw. geheime iCal-Adresse kopieren                                                                                                                                    |
| Meta (Instagram)           | `META_APP_ID`, `META_APP_SECRET`, `META_REDIRECT_URI`, `META_GRAPH_API_VERSION` | Cross-Posting von Beiträgen        | [Meta Developer Portal](https://developers.facebook.com/apps) → App anlegen → App-Einstellungen → Basis. Schritt-für-Schritt (Business-Account, App-Review, OAuth-Verbindung): [instagram-setup.md](instagram-setup.md). API-Versionen: [Graph-API-Changelog](https://developers.facebook.com/docs/graph-api/changelog) |
| BoardGameGeek              | `BGG_BEARER_TOKEN`                                       | Spiele-Import per BGG-ID                           | Mit einem BGG-Konto die eigene Anwendung für die XML API2 registrieren und den Bearer-Token erzeugen (Pflicht bei BGG seit Juli 2025)                                                                                             |
| LibreTranslate | `TRANSLATE_API_USER`, `TRANSLATE_API_PASSWORD`, `TRANSLATE_API_URL` | Übersetzung von BGG-Beschreibungen | Zugangsdaten (HTTP Basic Auth) vom Betreiber der Instanz, nicht nötig, wenn die Server-IP freigegeben ist (Produktivserver). Die URL ist optional, Standard ist `https://translate.rodnoc.it` |
| GitHub                     | `GITHUB_TOKEN`                                           | Feedback-Button im Header                          | Fine-grained Personal Access Token mit „Issues: Read and write" — siehe Hinweis unten                                                                                                                                               |

Hinweise:

- **Google-SSO gibt es nicht mehr.** Die Anmeldung läuft ausschließlich über
  E-Mail/Passwort im Portal selbst (better-auth, [ADR 0015](adr/0015-self-hosted-better-auth-statt-neon-auth.md));
  es ist kein Google-OAuth-Client einzurichten.
- **Instagram:** `META_REDIRECT_URI` ist
  `<BETTER_AUTH_URL>/api/auth/instagram/callback` und muss exakt so in der
  Meta-App registriert sein. Instagram lädt die Beitragsbilder selbst von
  `S3_PUBLIC_ENDPOINT` — der Datei-Speicher muss also öffentlich aus dem
  Internet erreichbar sein. Den täglichen Versand übernimmt der
  `cron-sidecar` (die Erwähnung von Vercel Cron in `instagram-setup.md`
  entspricht dem früheren Hosting).
- **GitHub-Feedback:** Ziel-Repository (`oecher-meeples/portal`) und
  Feedback-Epic (#281) sind im Code fest verdrahtet
  (`src/lib/feedback/github-client.ts`). Der Token muss Schreibrechte auf
  Issues **dieses** Repositorys haben; ein Token für ein eigenes Repository
  reicht ohne Code-Anpassung nicht. Ohne Token den Wert leer lassen — der
  Button meldet dann beim Absenden einen Fehler.

## 11. Backup und Wiederherstellung

Drei Dinge sind zu sichern — fehlt eines, ist die Instanz nicht vollständig
wiederherstellbar:

1. **Datenbank** (Volume `postgres-data`),
2. **Dateien** im SeaweedFS-Bucket (Volume `seaweedfs-data`) — alle hochgeladenen
   Bilder, PDFs, Anhänge; die Datenbank enthält nur deren URLs,
3. **`.env`**, vor allem `MEMBER_DATA_ENCRYPTION_KEY`: Ohne diesen Schlüssel
   sind alle gespeicherten IBANs auch aus einem intakten Datenbank-Backup
   nicht mehr lesbar (nur die letzten vier Ziffern liegen im Klartext).
   `.env` getrennt von den Daten-Backups und **außerhalb des Servers**
   aufbewahren.

Backups regelmäßig (z. B. per Host-Cron nachts) und auf einem anderen System
ablegen; eine Wiederherstellung einmal probeweise durchspielen.

### Datenbank

Konsistenter Dump im laufenden Betrieb, ohne lokale Postgres-Tools:

```bash
docker compose exec -T postgres \
  pg_dump -U meeples -d meeples --format=custom > meeples-$(date +%F).dump
```

(`-T` ist nötig, damit der Binär-Dump unverändert in die Datei geht.
Alternativ mit lokalem `pg_dump` ≥ 16 gegen `localhost:5432`.)

Wiederherstellen — in eine leere bzw. zu überschreibende Datenbank, App
vorher stoppen:

```bash
docker compose stop app cron-sidecar
docker compose exec -T postgres \
  pg_restore -U meeples -d meeples --clean --if-exists --no-owner < meeples-2026-10-01.dump
docker compose start app cron-sidecar
```

### Dateien (SeaweedFS)

Den Bucket mit `aws s3 sync` in ein Host-Verzeichnis spiegeln — über einen
Wegwerf-Container aus dem `seaweedfs-init`-Service (Image `amazon/aws-cli`,
hängt im Compose-Netz und hat die `admin`-Zugangsdaten
`SEAWEEDFS_ADMIN_ACCESS_KEY`/`SEAWEEDFS_ADMIN_SECRET_KEY` sowie `S3_BUCKET`
bereits als Variablen):

```bash
docker compose run --rm -v "$PWD/seaweedfs-backup:/backup" seaweedfs-init \
  'aws --endpoint-url http://seaweedfs:8333 s3 sync "s3://$S3_BUCKET" /backup'
```

(Der Befehl steht in einfachen Anführungszeichen, damit `$S3_BUCKET` erst im
Container aufgelöst wird.) `aws s3 sync` überträgt bei Folgeläufen nur
neue/geänderte Dateien. Das Verzeichnis `seaweedfs-backup/` anschließend wie
jedes andere Backup wegsichern. Wiederherstellen in umgekehrter Richtung:
`… 'aws --endpoint-url http://seaweedfs:8333 s3 sync /backup "s3://$S3_BUCKET"'`.

Alternativ das Volume `seaweedfs-data` bei gestopptem `seaweedfs`
(`docker compose stop seaweedfs`) als Ganzes archivieren (Volume-Name mit
Projekt-Präfix, siehe `docker volume ls`).

Das Volume `caddy-data` (Zertifikate) muss nicht gesichert werden; Caddy
stellt bei Verlust neu aus.

## 12. Updates einspielen

```bash
git pull
docker compose up -d --build            # ggf. mit --profile with-proxy
docker image prune -f                   # alte Image-Schichten aufräumen
```

Der neue App-Container spielt fehlende Migrationen beim Start automatisch ein
([7](#7-erster-start-migration-und-seed)). Vor einem Update ein
Datenbank-Backup ziehen ([11](#11-backup-und-wiederherstellung)) — Migrationen
lassen sich nicht automatisch zurückdrehen. Fremd-Images (`postgres`,
`amazon/aws-cli`, `caddy`) aktualisiert `docker compose pull` gefolgt von
`docker compose up -d`; die Postgres-**Major**-Version (`postgres:16`) nur mit
Dump/Restore wechseln, nie durch bloßes Ändern des Tags. SeaweedFS ist auf
einen festen Tag gepinnt (`FROM chrislusf/seaweedfs:4.48` in
`docker/seaweedfs/Dockerfile`) und ändert sich nur, wenn dieser Tag
angehoben wird — dann mit `docker compose up -d --build` neu bauen
([9.2](#92-datei-speicher-seaweedfs-seaweedfs-init)); vorher die Dateien
sichern ([11](#11-backup-und-wiederherstellung)).

## 13. Umzug von Vercel/Neon

Nur relevant für die **einmalige** Übernahme einer bestehenden
Vercel/Neon-Instanz. Eine Neuinstallation überspringt diesen Abschnitt.

**Reihenfolge ist wichtig:** Die Bestandsdaten müssen in die Datenbank,
**bevor** der App-Container zum ersten Mal startet. Sonst legt der erste Start
Schema und Admin-Konto auf der leeren DB an, und der Restore kollidiert damit.
Falls das schon passiert ist: `docker compose down`, Volume `postgres-data`
löschen (`docker volume rm <projekt>_postgres-data`), neu beginnen.

### 13.1 Datenbank (Neon → `postgres`)

Kein Sync-Mechanismus — danach ist der Container die einzige Datenquelle.
Schreibzugriffe auf die alte Instanz vorher stoppen, sonst gehen Änderungen
nach dem Dump verloren.

```bash
# 1. Dump aus Neon ziehen (direkter Endpoint, NICHT der "-pooler"-Host;
#    pg_dump-Major-Version >= Neon-Server-Version)
pg_dump "postgresql://<user>:<pw>@<neon-host>/<db>?sslmode=require" \
  --format=custom --no-owner --no-acl --file=neon.dump

# 2. Nur die Datenbank starten (.env muss bereits vollständig sein, siehe 5)
docker compose up -d postgres

# 3. Dump einspielen (Schema + Daten inkl. _prisma_migrations-Tabelle)
docker compose exec -T postgres \
  pg_restore -U meeples -d meeples --no-owner --no-acl < neon.dump

# 4. Gesamten Stack starten — fehlende Migrationen spielt der Entrypoint ein,
#    der Seed wird übersprungen, weil es schon Konten gibt
docker compose up -d --build
```

Hinweise:

- `--no-owner --no-acl` verhindert Fehler durch Neon-spezifische Rollen.
  Warnungen zu Neon-eigenen Schemas/Extensions beim Restore betreffen nicht
  die App-Tabellen.
- **Versionen:** Das Ziel ist `postgres:16`. Ein Dump aus einem neueren
  pg_dump (z. B. 17, weil das Neon-Projekt auf Postgres 17 läuft) lässt sich
  mit `pg_restore` 16 nicht einlesen. Neon-Version vorher prüfen
  (`SELECT version();`); läuft Neon auf 17, muss auch der Container auf
  `postgres:17` laufen.
- **Logins:** Das Schema `neon_auth` (Konten aus Neon Auth) wird mit
  eingespielt und ist wichtig: Die Migration `self_hosted_better_auth`
  übernimmt daraus einmalig alle Konten samt Passwort-Hash in die eigenen
  `auth_*`-Tabellen (gleiche User-IDs, siehe
  [ADR 0015](adr/0015-self-hosted-better-auth-statt-neon-auth.md)). Lief die
  Migration schon vorher gegen Neon, sind die Konten bereits im Dump. Danach
  kann `neon_auth` gelöscht werden.
- Bestehende Sessions werden nicht übernommen — alle melden sich einmal neu
  an. Konten, die nur per Google-SSO angemeldet waren (ohne Passwort), setzen
  über „Passwort vergessen" ein Passwort — dafür muss SMTP konfiguriert sein.
- Alte Vercel-Analytics-Daten werden nicht übernommen.

Optional prüfen (mit Repo-Checkout und pnpm auf dem Host):
`DATABASE_URL="postgresql://meeples:<pw>@localhost:5432/meeples" pnpm prisma migrate status`.

### 13.2 Dateien (Vercel Blob → SeaweedFS)

Nicht automatisch migriert. Alte `*.public.blob.vercel-storage.com`-URLs in
der Datenbank funktionieren weiter, **solange der Vercel-Blob-Store
existiert**; `deleteBlobs()` überspringt sie (im eigenen Bucket gibt es nichts
zu löschen). Für einen vollständigen Umzug:

1. Dateien aus dem Vercel-Blob-Store herunterladen (Pfade beibehalten).
2. Mit `aws s3 cp --recursive` über einen Wegwerf-`amazon/aws-cli`-Container
   (den `seaweedfs-init`-Service wie in [11](#dateien-seaweedfs)) in den
   Bucket `S3_BUCKET` legen, z. B. mit dem Download in `./vercel-blob/`:

   ```bash
   docker compose run --rm -v "$PWD/vercel-blob:/import:ro" seaweedfs-init \
     'aws --endpoint-url http://seaweedfs:8333 s3 cp --recursive /import "s3://$S3_BUCKET"'
   ```

3. Die Verweise per SQL umschreiben: in den öffentlichen URL-Spalten
   (`posts.coverImageUrl`, `legal_documents.pdfFileUrl`) per `replace()` von
   `https://<store>.public.blob.vercel-storage.com/` auf
   `<S3_PUBLIC_ENDPOINT>/<S3_BUCKET>/`; in den privaten Key-Spalten
   (`meeples.profilePictureKey`, `lfg_attachments.key`,
   `market_listings.imageKeys`, `downloads.fileKey`,
   `important_links.iconKey`, #112) das Präfix
   `https://<store>.public.blob.vercel-storage.com/` ganz entfernen, sodass
   nur der Key übrig bleibt. Solange dort noch eine Vercel-URL steht, zeigt
   die App sie unverändert an.

Erst danach den Vercel-Blob-Store löschen.

## 14. Fehlerbehebung

### `docker compose` bricht sofort ab: `required variable … is missing a value`

Eine [Pflicht-Variable](#pflicht-variablen) fehlt in `.env` oder ist leer. Das
betrifft jeden Compose-Befehl, auch für einzelne Dienste. `.env` muss in
der Repo-Wurzel neben `docker-compose.yml` liegen (nicht in `docker/`).
`docker compose config` zeigt die aufgelöste Konfiguration.

### App-Container startet immer wieder neu

`docker compose logs app` zeigt, in welchem Schritt es scheitert:

- **`Leere Datenbank: SEED_ADMIN_EMAIL und SEED_ADMIN_PASSWORD müssen …`** —
  beide in `.env` setzen, `docker compose up -d`.
- **Fehler bei `prisma migrate deploy`** (z. B. `P1000 Authentication failed`)
  — meist wurde `POSTGRES_PASSWORD` nach dem ersten Start geändert. Das
  Passwort in der DB gilt weiter; entweder den alten Wert zurück in `.env`
  oder in der DB ändern
  (`docker compose exec postgres psql -U meeples -d meeples -c "ALTER USER meeples PASSWORD '<neu>';"`).
  Enthält das Passwort Zeichen wie `@`, `/`, `:`, zerbricht die
  `DATABASE_URL` — URL-sicher erzeugen (`openssl rand -hex 24`).
- **Ein „DB noch nicht bereit"-Fehler** sollte nicht vorkommen: `app` startet
  erst, wenn der `postgres`-Healthcheck (`pg_isready`) grün ist und
  `seaweedfs-init` erfolgreich war. Tritt er doch auf (z. B. externe
  `DATABASE_URL`), startet Docker den Container einfach neu.

### `app` wartet ewig / startet gar nicht

`seaweedfs-init` ist fehlgeschlagen (oder `seaweedfs` wird nicht healthy),
`app` hängt an `service_completed_successfully`. `docker compose logs
seaweedfs-init` und `docker compose logs seaweedfs` prüfen:

- **`InvalidAccessKeyId` / `SignatureDoesNotMatch`** beim
  `put-bucket-policy` → `seaweedfs` läuft noch mit anderen
  `SEAWEEDFS_ADMIN_ACCESS_KEY`/`SEAWEEDFS_ADMIN_SECRET_KEY` als
  `seaweedfs-init` (z. B. nur einer der Dienste neu erstellt). Beide aus
  derselben `.env` neu erstellen: `docker compose up -d`. Die Zugangsdatei
  wird bei jedem Start von `seaweedfs` neu erzeugt ([9.2](#92-datei-speicher-seaweedfs-seaweedfs-init)).
- **`seaweedfs` startet nicht oder Zugänge funktionieren nie** → ein
  Schlüssel enthält Zeichen, die das `sed`-Ersetzen bzw. das JSON der
  Zugangsdatei brechen (`|`, `&`, `\`, `"`). Schlüssel mit
  `openssl rand -hex 20` neu erzeugen.

Dieselbe Logik gilt für die App: Schlägt jeder S3-Zugriff mit
`InvalidAccessKeyId`/`SignatureDoesNotMatch` fehl, unterscheiden sich
`S3_ACCESS_KEY`/`S3_SECRET_KEY` zwischen `app` und `seaweedfs` — beide mit
`docker compose up -d` neu erstellen.

### `app` ist `unhealthy`, Caddy startet nicht

Caddy wartet auf `app: healthy`. In den ersten 60 s ist `health: starting`
normal (Migration + Seed). Bleibt es `unhealthy`, `docker compose logs app`
prüfen.

### Caddy bekommt kein Zertifikat

`docker compose logs caddy`. Ursachen: DNS für `APP_DOMAIN`/`S3_DOMAIN` zeigt
(noch) nicht auf den Server, Port 80/443 von außen nicht erreichbar oder von
einem anderen Dienst belegt, `APP_DOMAIN`/`S3_DOMAIN` leer oder mit `https://`
eingetragen.

### Login schlägt fehl / „Invalid origin"

`BETTER_AUTH_URL` muss exakt der URL entsprechen, unter der das Portal im
Browser aufgerufen wird (Schema, Host, ohne `/` am Ende). Weitere Origins in
`BETTER_AUTH_TRUSTED_ORIGINS`.

### Bilder fehlen oder Uploads schlagen fehl

- `S3_PUBLIC_ENDPOINT` ist im Browser nicht erreichbar → Proxy-Eintrag für
  den Datei-Host prüfen; `https://<S3_DOMAIN>/<S3_BUCKET>/` sollte eine
  XML-Fehlerantwort von SeaweedFS liefern (die Bucket-Policy gibt nur das
  Lesen einzelner Dateien unter `board-game-covers/`, `instagram-covers/` und
  `legal/` frei, nicht
  das Auflisten).
- Private Bilder/Downloads liefern **403** → erwartet für eine rohe URL ohne
  Signatur (#112). Kommt die 403 auch über die Portal-Seite, ist die
  Signatur ungültig: `S3_PUBLIC_ENDPOINT` muss exakt der Host sein, den der
  Browser aufruft (er geht in die Signatur ein), und `S3_ACCESS_KEY` /
  `S3_SECRET_KEY` müssen zur App-Identität in `seaweedfs` passen. Eine Seite,
  die länger als 1 h offen war, einmal neu laden.
- Upload bricht mit CORS-Fehler ab → SeaweedFS erlaubt standardmäßig alle
  Origins, eine Einschränkung im Datei-Speicher ist also unwahrscheinlich.
  Meist erreicht der Browser `S3_PUBLIC_ENDPOINT` gar nicht richtig (falscher
  Hostname/Schema, Proxy liefert eine eigene Fehlerseite ohne CORS-Header,
  HTTP statt HTTPS → Mixed Content). In den Browser-Entwicklertools prüfen,
  welche URL der Upload anfragt und was zurückkommt. Nur wenn
  `docker/seaweedfs/entrypoint.sh` von Hand um `-s3.allowedOrigins`
  ergänzt wurde, muss dort der Portal-Origin enthalten sein.
- Upload > 1 MB scheitert mit `413` → Body-Limit des eigenen Proxys anheben
  ([8.2](#82-variante-a-vorhandener-reverse-proxy)).
- PDF-Textextraktion oder Instagram-Posting scheitert, Bilder im Browser gehen
  aber → der Server erreicht seinen eigenen `S3_PUBLIC_ENDPOINT` nicht
  (fehlendes Hairpin-NAT). Abhilfe z. B. über einen DNS-Eintrag im lokalen
  Resolver bzw. `extra_hosts` in einer `docker-compose.override.yml`, der den
  Datei-Host auf die interne Proxy-Adresse auflöst.
- Hochgeladene Cover fehlen, BGG-Cover gehen → der Image-Optimizer erreicht
  `S3_PUBLIC_ENDPOINT` nicht (gleiches Hairpin-Problem). Achtung: löst der
  Datei-Host per `extra_hosts` auf eine **private** IP auf, weist der
  Optimizer ihn ab (Schutz vor SSRF). Dann `S3_PUBLIC_ENDPOINT` beim Build
  leer lassen — Uploads gehen dann unoptimiert, direkt vom Datei-Speicher.

### Mails kommen nicht an

Ohne `SMTP_HOST` steht im App-Log
`[mailer] SMTP_HOST ist nicht gesetzt — E-Mail-Versand ist deaktiviert`.
Mit `SMTP_HOST`: Lehnt der Server ab oder ist er nicht erreichbar (Timeout
8 s), schlägt die auslösende Aktion mit `SMTP-Versand fehlgeschlagen: …` fehl.
Zugangsdaten, Port (`587` STARTTLS vs. `465` TLS), Absender (`SMTP_FROM`) und
SPF/DKIM prüfen ([9.3](#93-e-mail-smtp)). Newsletter gehen erst mit dem
täglichen Cron-Lauf um 05:00 UTC raus, nicht sofort.

### Cron-Jobs laufen nicht oder schlagen fehl

```bash
docker compose logs -f cron-sidecar
```

Beim Start erscheint `[cron] starting crond (TZ=UTC, target http://app:3000)`,
pro Lauf ein Block wie:

```text
[cron] 2026-10-03T17:00:00Z GET http://app:3000/api/cron/market-digest
<Antwort der Route>
[cron] HTTP 200
[cron] market-digest exit=0
```

Einen Job sofort auslösen, ohne auf den Zeitplan zu warten:

```bash
docker compose exec cron-sidecar run-cron-job market-digest
docker compose logs --tail 20 cron-sidecar
```

(Die Ausgabe von `exec` landet im Container-Log, nicht im Terminal.)

| Log-Zeile                     | Bedeutung                                                              |
| ----------------------------- | ---------------------------------------------------------------------- |
| `exit=0`                      | HTTP 2xx, Job erfolgreich                                              |
| `exit=22` + `HTTP 401`        | `CRON_SECRET` von App und Sidecar unterscheiden sich — nach Änderung beide neu erstellen: `docker compose up -d` |
| `exit=22` + anderer 4xx/5xx   | Route meldet einen Fehler → `docker compose logs app` zur selben Zeit  |
| `exit=6` / `exit=7`           | App nicht erreichbar (Name nicht auflösbar / Verbindung abgelehnt) — läuft `app`? stimmt `CRON_APP_URL`? |

Alle Zeitpläne sind **UTC** (`0 17 * * *` = 18:00 MEZ bzw. 19:00 MESZ).
