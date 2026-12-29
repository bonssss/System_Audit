# Security

What protects the app and its data, and what does not yet.

## Accounts and sessions

- Passwords are hashed with bcrypt. New ones need 8 or more characters.
- The session is a signed token (HS256) in a cookie that scripts cannot read. It lasts 7 days.
- Every request loads the user from the database, so a deleted account or changed role takes effect at once.
- Changing the password makes all earlier sessions invalid.
- A password reset link works once, for an hour, and also signs out all other devices. The page for asking never shows whether an address has an account. The code is not stored, is not sent to analytics, and stays out of server logs in production.
- New accounts are always `DEVELOPER`. A role sent with the registration is ignored.
- After sign-in, visitors are only sent to pages on this site.

## Access to data

Projects, scans, findings and reports can only be opened by their owner or an `ADMIN`. All routes use the same check, `canAccessProject` in [`auth.ts`](../apps/web/src/lib/auth.ts). Projects without an owner are for admins only.

## Untrusted input

- **Repository links:** only `github.com` and `gitlab.com`. The address is rebuilt from its checked parts, and every redirect is checked, so the server cannot be pointed at internal addresses.
- **Archives:** the real size is counted while unpacking, which stops zip bombs. Files are never written to disk or run.
- **Reports:** scanned code is escaped in HTML, and formulas are defused in CSV.
- **Errors:** visitors get a general message, and details go to the server log.

## Limits

| Action | Limit |
| :--- | :--- |
| Sign-in, per account | 10 in 15 minutes |
| Sign-in, per address | 50 in 15 minutes |
| Registration, per address | 10 per hour |
| Reset emails, per account | 3 per hour |
| Reset emails, per address | 10 per hour |
| Scans, per user | 30 per hour |
| Password checks in Settings, per user | 10 in 15 minutes |

A correct password, or a new one set with a reset link, clears the sign-in count for that account.

## What is stored

- Name, email address and password hash
- Project names and links
- Findings, including the lines of code they quote. Secrets that the scanner recognises are masked first. Scans from before that change may still contain them, so delete those
- File names and sizes, for up to 100 files per scan

Full source files are not stored. Visits are counted by Vercel Analytics and Statcounter. Resend receives the email address when a reset link is sent.

## Browser protection

Set in [`next.config.ts`](../apps/web/next.config.ts): a content security policy, no framing by other sites, HTTPS only, no content sniffing, a limited referrer, and no caching of API answers.

## Known gaps

- No email confirmation or two-step sign-in.
- Someone can block sign-in to an account for up to 15 minutes by entering wrong passwords for it.
- If the limit counter's database query fails, the request is allowed.
- The content security policy allows inline scripts, which Next.js and the theme script need.
- Scans run inside the web server. A project made to be slow can use a lot of its time.

## Report a problem

Do not open a public issue for a security problem. Contact the repository owner privately.
