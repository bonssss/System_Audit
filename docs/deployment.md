# Deployment

## Settings

| Variable | Required | Meaning |
| :--- | :--- | :--- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `JWT_SECRET` | Yes | Private random value of at least 32 characters. Create it with `openssl rand -hex 32`. Use a different one for each environment |
| `POSTGRES_PASSWORD` | Docker Compose only | Password for the included database. Letters and digits only |
| `RESEND_API_KEY` | For email | API key from [Resend](https://resend.com) |
| `EMAIL_FROM` | For email | Sender, such as `System Audit <noreply@example.com>` |
| `APP_URL` | For email, except on Vercel | Public address of the site, such as `https://audit.example.com` |
| `LOG_LEVEL` | No | `debug`, `info` (default), `warn` or `error` |

The server refuses a missing or short `JWT_SECRET`, and the two example values that this repository once published. Changing it signs everyone out.

## Email

Email is only used for "forgot password". Without it, everything else works, and that page says that the site can't send email yet.

1. Create an account at [Resend](https://resend.com) and add a domain you own. A `vercel.app` address does not work.
2. Add the DNS records that Resend shows, and wait until the domain is verified.
3. Create an API key that may only send email.
4. Set `RESEND_API_KEY` and `EMAIL_FROM`, with an address at that domain. Outside Vercel, set `APP_URL` too. On Vercel, set it only if the links should use another address than the project's main one.
5. Redeploy, then try "Forgot your password?" with your own account.

During development, the link is written to the server log instead when `RESEND_API_KEY` or `EMAIL_FROM` is not set.

## Vercel

The live site, https://system-audit-web.vercel.app, runs on Vercel. Every push to `main` is deployed.

1. Set `DATABASE_URL` and `JWT_SECRET` under **Settings → Environment Variables**, for Production. Set them for Preview too if you want to sign in on preview links. Use a separate database there, because previews run unfinished code.
2. Create the tables, see [Database changes](#database-changes).
3. Turn on **Web Analytics** for the project if you want to count visits.
4. Redeploy after changing a variable. Running deployments keep the old value.

Vercel refuses requests over 4.5 MB, so uploads are limited to 4 MB there. It also limits how long a request, and so a scan, may take.

## Docker

```bash
cp .env.example .env    # then set JWT_SECRET and POSTGRES_PASSWORD
docker compose up --build -d
```

This starts the app on port 3000 with its own PostgreSQL 16 database. The tables are created or updated at each start. The database is only reachable from the app, and its data is in the `postgres_data` volume.

To put it on the internet, add a reverse proxy that handles HTTPS. Two reasons:

- The session cookie is only sent over HTTPS in production. Browsers make an exception for `localhost`.
- The proxy must set `X-Forwarded-For`. Without it, visitors can fake their address and get around the limits per address.

## Database changes

The schema is in `apps/web/prisma/schema.prisma`. Apply it after every change to that file, before or right after the new code is deployed:

```bash
DATABASE_URL="your-production-url" npx prisma db push --schema=apps/web/prisma/schema.prisma
```

**If Prisma warns about data loss, stop** and do not accept. Make a backup first, or change the schema in two steps.

Vercel deployments do not do this for you.

## Backups

The app makes no backups. Use your database host's backups, or `pg_dump`. Uploaded source code is not stored, so the database is all there is to back up.

## After a deployment

GitHub runs [`production-check.yml`](../.github/workflows/production-check.yml) after each production deployment. It checks that the login page loads and that `JWT_SECRET` works. It does not notice missing tables.

## Troubleshooting

| Symptom | Likely cause |
| :--- | :--- |
| "Something went wrong on our side" everywhere, also when signed out | `JWT_SECRET` is missing, too short or an old example value |
| Only sign-in and pages with data fail | The database cannot be reached, or its tables are missing |
| Wrong passwords are never blocked | The `RateLimit` table is missing. The log says "Rate limit check failed" |
| No reset email arrives | The log says "Password reset email could not be sent" with Resend's answer. Often the domain is not verified. Nothing is logged when the address has no account |
| A scan stays "in progress" | The host stopped it. It is marked as failed after 15 minutes |
| "That file is too large to upload here" | The host's upload limit. Use the GitHub link |
| Sign-in works, but you are signed out at once | The site is opened over plain HTTP |

The server log has the full error. Visitors only see a general message.

## Make someone an administrator

An `ADMIN` can open, scan and delete any project they have a link to. The dashboard still shows only their own. Change `role` in the `User` table, for example with Prisma Studio:

```bash
npx prisma studio --schema=apps/web/prisma/schema.prisma
```
