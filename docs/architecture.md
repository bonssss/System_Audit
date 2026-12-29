# Architecture

System Audit is one Next.js app that contains the site, the API and the scanner. The scanner is split into packages without any dependency on the web app, so each can be tested alone.

## Overview

```mermaid
flowchart LR
  Browser --> MW["middleware.ts<br/>redirects signed-out visitors"]
  MW --> Pages["Pages<br/>app/"]
  Pages --> API["API routes<br/>app/api/"]
  API --> DB[("PostgreSQL<br/>through Prisma")]
  API --> Service[scanner-service.ts]
  Service --> Core[scanner-core]
  Service --> DB
  API --> Git["GitHub or GitLab<br/>archive download"]
  API --> Reports[reports]
```

| Folder | Contents |
| :--- | :--- |
| `apps/web/src/app` | Pages and API routes |
| `apps/web/src/components` | `landing`, `layout`, `dashboard` and `scanner` components |
| `apps/web/src/lib` | Sessions, limits, scan service, wording of findings, shared styles |
| `apps/web/prisma` | Database schema |
| `packages/scanner-core` | Runs a scan and combines the results |
| `packages/security` | Vulnerability, secret, Docker and Kubernetes detectors |
| `packages/parser` | Line counts, code structure and complexity |
| `packages/reports` | HTML, printable, CSV and JSON reports |
| `packages/shared` | Types, rule catalogue and scoring |

The packages are TypeScript source without a build step of their own. Next.js compiles them (`transpilePackages`), and tests run them with `tsx`.

## What happens during a scan

1. `POST /api/scan` checks the session, the hourly limit and access to the project.
2. The source arrives as a `.zip`, as pasted files, or as an archive from GitHub. Everything is read into memory. Nothing is written to disk or run.
3. `executeProjectScan` creates a `Scan` row with status `RUNNING` and loads what was marked "Not a problem" in the project's previous scan.
4. `ProjectScanner.runScan` runs the modules one after another: security, quality, complexity, dependencies, performance, architecture, API, database, tests, documentation, repository and statistics. It pauses between them so that the server can answer other requests.
5. The findings get their starting status, then the scores are calculated.
6. Findings, statistics, languages, packages and the JSON report are saved.
7. Last, the scan becomes `COMPLETED` and the project gets its new score. If anything fails, the scan becomes `FAILED`.

The request stays open until the scan is done, so the host's time limit for a request also limits a scan. If the server is stopped halfway, the scan stays `RUNNING` until someone opens the project list, a project or a scan more than 15 minutes later. `failStuckScans` then marks it as failed.

A scan page opened while the scan is running asks for the result every 4 seconds.

## Data

```mermaid
erDiagram
  User ||--o{ Project : owns
  Project ||--o{ Scan : has
  Scan ||--o{ Issue : found
  Scan ||--o| Statistics : has
  Scan ||--o{ LanguageMetric : has
  Scan ||--o{ Dependency : lists
  Scan ||--o{ FileRecord : lists
  Scan ||--o{ Report : stores
```

- **Deleting a project** deletes its scans and everything below them.
- **`Issue.status`** is `OPEN`, `CONFIRMED`, `RESOLVED`, `FALSE_POSITIVE`, `MUTED` or `IN_TESTS`. The site uses `RESOLVED` for "Mark as fixed" and `FALSE_POSITIVE` for "Not a problem". The scanner sets `IN_TESTS` for findings in test files, which do not count.
- **`Report`** holds only the JSON report, which is the one place where the import map and scan notices are kept. The other formats are made on each download.
- **`FileRecord`** holds the names and sizes of the first 100 files, not their contents.
- **`RateLimit`** counts attempts. Its keys are hashed, so it contains no email or IP addresses.
- **`Repository`, `ApiKey` and `AuditLog`** are not used by the app.

## Decisions worth knowing

- **Plain-English wording is added when a finding is shown**, in `finding-text.ts`. Better wording therefore also reaches old scans. Exported reports use the scanner's own, more technical text.
- **Limits are counted in PostgreSQL**, not in memory, so they hold across several servers.
- **The database schema is applied with `prisma db push`**. There are no migration files.
- **Styles for buttons, fields and panels live in `lib/ui.ts`**, and every signed-in page starts with `SkyHeader`. Use these to keep pages consistent.
