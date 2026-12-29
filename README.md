# System Audit

Scans a project for security problems, risky packages and messy code, and gives you a short list of what to fix first.

Built with Next.js 15, TypeScript, Tailwind CSS, Prisma and PostgreSQL. The scanner is rule based: it reads your code as text and never runs it.

## What it does

- **Scans** a public GitHub repository, a `.zip` file or a single pasted file.
- **Finds** 38 kinds of problem: injection, secrets in code, weak cryptography, packages with known vulnerabilities, slow queries, circular imports, unsafe Docker and Kubernetes settings, duplicate and dead code, and more. The full list is on the Checks page.
- **Explains** each one: why it matters and how to fix it, most serious first.
- **Tracks** progress: a dashboard with scores, trends and open problems. Mark a finding "Not a problem" and later scans remember it.
- **Exports** a report as HTML, printable HTML (for PDF), JSON or CSV.

### Limits

- Rules can miss problems and raise false alarms. A clean scan is not proof that a project is secure.
- The built-in list of vulnerable packages is short (7 entries for 6 packages). Run `npm audit` or similar as well.
- Files over 1 MB are skipped, and at most 5,000 findings are kept per scan. The scan page says so when that happens.
- GitLab links are accepted, but GitLab currently refuses the download.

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
| `LOG_LEVEL` | Optional: `debug`, `info` (default), `warn` or `error` |

## Run it with Docker

```bash
cp .env.example .env    # then set JWT_SECRET and POSTGRES_PASSWORD
docker compose up --build
```

This starts the app and its own PostgreSQL database, and creates the tables.

## Deploy

Vercel deploys `main`. Set `DATABASE_URL` and `JWT_SECRET` in the project's environment variables. Two things to know:

- **Database changes are manual.** After a change to `schema.prisma`, run `prisma db push` with the production `DATABASE_URL`. Stop if Prisma warns about data loss.
- **Uploads are limited to 4 MB there**, because Vercel refuses larger requests. Larger projects can be scanned from their GitHub link.

Visits are counted with Vercel Analytics and Statcounter (`apps/web/src/app/layout.tsx`). Remove them there if you run your own copy.

## Accounts

New accounts are always `DEVELOPER` and see only their own projects. An `ADMIN` can open every project they have a link to. To make someone an admin, change `role` in the `User` table, for example with `npx prisma studio --schema=apps/web/prisma/schema.prisma`.

There is no "forgot password" email yet.

## Code layout

```
apps/web                 Next.js app: pages, API routes and the Prisma schema
packages/scanner-core    Runs a scan and combines the results
packages/security        Vulnerability, secret, Docker and Kubernetes detectors
packages/parser          Line counts, code structure and complexity
packages/reports         HTML, printable, JSON and CSV reports
packages/shared          Types, rules and scoring
```

## Commands

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Starts the development server |
| `npm run build` | Builds for production |
| `npm start` | Runs the production build |
| `npm test` | Runs all tests (no database needed) |
| `npm run lint` | Runs ESLint |

GitHub Actions runs the type check, lint, tests, build, a sign-in smoke test and `npm audit` on every pull request and on `main`. After each production deployment, `production-check.yml` confirms that the live site responds and its `JWT_SECRET` is valid.

## License

MIT
