# Development

## Set up

Follow [Run it locally](../README.md#run-it-locally) in the README. For a quick database:

```bash
docker run -d --name system-audit-db -p 127.0.0.1:5432:5432 \
  -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=system_audit postgres:16-alpine
```

This matches the `DATABASE_URL` in `.env.example`.

`.env` belongs in the repository's top folder. `next.config.ts` loads it from there.

## Before you push

```bash
npx tsc --noEmit -p apps/web
npm run lint
npm test
npm run build
```

GitHub runs the same steps, plus `npm audit` and a smoke test with a real database, on every pull request ([`ci.yml`](../.github/workflows/ci.yml)). A failed check does not block merging unless branch protection is turned on, and Vercel deploys `main` either way.

## Tests

The tests use Node's own test runner and need no database.

| Where | What they cover |
| :--- | :--- |
| `apps/web/test` | Who can access what, accounts, limits, saving scans, dashboard numbers, wording |
| `packages/security/test` | Vulnerability, secret and Docker detectors |
| `packages/scanner-core/test` | Whole scans, code quality, indexes and size limits |
| `packages/shared/test` | Scoring |
| `packages/reports/test` | Escaping in reports |

Run one group with `npm test -w @ai-scanner/web`. The web tests call the real route handlers. `test/helpers.ts` replaces the database and the session cookie, so import it before any route.

There are no automated browser tests. Click through the pages you changed, in light and dark mode and at phone width.

## Add a check

1. **Detect it.** Add a pattern to `VULN_RULES` in `packages/security/src/detectors/vulnerabilities.ts`, or code to the matching module in `packages/scanner-core/src/modules`. Give it a new id such as `SEC-NAME-001`.
2. **Explain it.** Add a title, why it matters and how to fix it to `apps/web/src/lib/finding-text.ts`. The first part of the id decides the area on the Checks page.
3. **Document it** in [checks.md](checks.md). Update the number of checks there and in the README.
4. **Test it**, with code that should be found and similar code that should not.

Patterns run on every line of every file. Avoid nested repetition such as `(a+)+`, which can take extremely long on some lines.

## Change the database

Edit `apps/web/prisma/schema.prisma`, then:

```bash
npx prisma db push --schema=apps/web/prisma/schema.prisma
```

Mention it in the pull request, because production needs the same step by hand ([Database changes](deployment.md#database-changes)).

## Conventions

- Text for visitors is plain English and at least 14 px.
- Use the styles in `lib/ui.ts` and the `SkyHeader` component instead of new ones.
- White text belongs on the sky only, never on clouds.
- In API routes, throw `HttpError` for messages that visitors may see. Pass everything else to `errorResponse`.
- Don't run `npm audit fix` without checking the result. It has downgraded part of Prisma before.
