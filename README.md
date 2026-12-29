# System Audit

[![CI](https://github.com/bonssss/System_Audit/actions/workflows/ci.yml/badge.svg)](https://github.com/bonssss/System_Audit/actions/workflows/ci.yml)

Scans a project for security problems, risky packages and messy code, and gives you a short list of what to fix first.

**Live site:** https://system-audit-web.vercel.app

![The System Audit home page](docs/images/home.webp)

## What it does

- **Scans** a public GitHub repository, a `.zip` file or a single pasted file.
- **Finds** 38 kinds of problem, from SQL injection and secrets in code to slow queries, circular imports and unsafe Docker settings. See [all checks](docs/checks.md).
- **Explains** each one: why it matters and how to fix it, most serious first.
- **Tracks** progress with scores, trends and open problems. False alarms you dismiss stay dismissed in later scans.
- **Exports** reports as HTML, printable HTML (for PDF), CSV or JSON.

| Scan results | Dashboard |
| :---: | :---: |
| ![Scan results, with the most serious problem opened](docs/images/scan.webp) | ![Dashboard with scores and trends](docs/images/dashboard.webp) |

The scanner is rule based. It reads your code as text and never runs it.

### Limits

- It can miss problems and raise false alarms. A clean scan is not proof that a project is secure.
- The built-in list of vulnerable packages is short: 7 entries for 6 packages. Run `npm audit` or similar as well.
- GitHub repositories must be public, and only their default branch is scanned. GitLab links often fail, because GitLab refuses most direct downloads.

## Run it locally

You need Node.js 20.12 or newer and a PostgreSQL database.

```bash
git clone https://github.com/bonssss/System_Audit.git
cd System_Audit
npm install
cp .env.example .env    # then set DATABASE_URL and JWT_SECRET
npx prisma db push --schema=apps/web/prisma/schema.prisma
npm run dev
```

Open http://localhost:3000.

| Setting | Meaning |
| :--- | :--- |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Private random value of at least 32 characters (`openssl rand -hex 32`). Sign-in does not work without it |
| `RESEND_API_KEY`, `EMAIL_FROM` | Optional: send "forgot password" emails, see [Email](docs/deployment.md#email) |
| `LOG_LEVEL` | Optional: `debug`, `info` (default), `warn` or `error` |

## Run it with Docker

```bash
cp .env.example .env    # then set JWT_SECRET and POSTGRES_PASSWORD
docker compose up --build
```

This starts the app and its own PostgreSQL database, and creates the tables. For Vercel, production settings and troubleshooting, see [Deployment](docs/deployment.md).

## Documentation

| Page | For |
| :--- | :--- |
| [User guide](docs/user-guide.md) | Scanning a project and working through the results |
| [Checks and scoring](docs/checks.md) | What is checked, how scores are calculated, and scan limits |
| [Architecture](docs/architecture.md) | How the parts fit together, a scan step by step, and the data model |
| [API](docs/api.md) | The requests behind the site |
| [Deployment](docs/deployment.md) | Vercel, Docker, email, database changes and troubleshooting |
| [Security](docs/security.md) | What protects accounts and data, and the known gaps |
| [Development](docs/development.md) | Tests, adding a check and conventions |

## Built with

Next.js 15, React 19, TypeScript, Tailwind CSS, Prisma and PostgreSQL.

```
apps/web                 Next.js app: pages, API routes and the Prisma schema
packages/scanner-core    Runs a scan and combines the results
packages/security        Vulnerability, secret, Docker and Kubernetes detectors
packages/parser          Line counts, code structure and complexity
packages/reports         HTML, printable, CSV and JSON reports
packages/shared          Types, rules and scoring
```

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Starts the development server |
| `npm run build` | Builds for production |
| `npm start` | Runs the production build |
| `npm test` | Runs all tests (no database needed) |
| `npm run lint` | Runs ESLint |

## Privacy

Source files are not stored, but the lines quoted by findings are. Visits are counted with Vercel Analytics and Statcounter. If you run your own copy, remove or replace both in `apps/web/src/components/layout/SiteAnalytics.tsx`.

## License

MIT. The cloud photos and the headline font have [their](apps/web/public/sky/CREDITS.md) [own](apps/web/src/app/fonts/OFL.txt) licences.
