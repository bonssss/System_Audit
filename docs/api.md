# API

The site uses this API itself. It is not a public, versioned API and can change at any time.

## Basics

- Sign in first. The session is a cookie named `ai_scanner_session` that lasts 7 days.
- Requests and answers are JSON, except for uploads and report downloads.
- Success: `{ "success": true, "data": ... }`. Failure: `{ "success": false, "error": "message" }`.

| Status | Meaning |
| :--- | :--- |
| 400 | The request is not valid. `error` says why |
| 401 | Not signed in |
| 403 | It belongs to someone else |
| 404 | Not found |
| 409 | The email address already has an account |
| 413 | Too large |
| 429 | Too many attempts. The `Retry-After` header gives the seconds to wait |
| 500 | Something failed on the server. Details are only in the server log |
| 502 | GitHub or GitLab did not send the project |
| 503 | The site is not set up to send email |

## Account

| Request | Body | Notes |
| :--- | :--- | :--- |
| `POST /api/auth/register` | `name`, `email`, `password` | Creates the account and signs in |
| `POST /api/auth/login` | `email`, `password` | |
| `POST /api/auth/logout` | | |
| `GET /api/auth/me` | | Returns `{ "success": true, "user": ... }`, without `data` |
| `POST /api/auth/forgot-password` | `email` | Emails a reset link. The answer does not show whether the address has an account |
| `POST /api/auth/reset-password` | `token`, `password` | Uses the code from the email, then signs in. Signs out all other devices |
| `POST /api/auth/password` | `currentPassword`, `newPassword` | Signs out all other devices |
| `DELETE /api/auth/me` | `password` | Deletes the account, its projects and scans |

## Scans

### `POST /api/scan`

Runs a scan and answers when it is finished. Send one of these:

| Source | Content type | Fields |
| :--- | :--- | :--- |
| Repository | JSON | `gitUrl`, optional `projectName` |
| Pasted files | JSON, up to 5 MB | `files`: a list of `{ "path", "content" }`, optional `projectName` |
| Archive | `multipart/form-data` | `file` (a `.zip`), optional `projectName` |

Add `projectId` to scan into an existing project. Without it, a new project is created.

```bash
# Sign in and keep the cookie. Reads the password without showing it.
read -rsp 'Password: ' PASSWORD; echo
curl -c cookies.txt -H 'Content-Type: application/json' \
  -d "{\"email\":\"you@example.com\",\"password\":\"$PASSWORD\"}" \
  http://localhost:3000/api/auth/login

curl -b cookies.txt -H 'Content-Type: application/json' \
  -d '{"projectName":"Demo","files":[{"path":"a.ts","content":"eval(x)"}]}' \
  http://localhost:3000/api/scan
```

`data` in the answer has `scanId`, `projectId`, `scores`, `metrics` and `issuesCount`.

### Other scan requests

| Request | Notes |
| :--- | :--- |
| `GET /api/scans/{id}` | One scan with its findings (most serious first), packages, languages, statistics, import map and `notices`. Also accepts a project's id and then returns its newest scan |
| `PATCH /api/issues/{id}` | Body: `status`, one of `OPEN`, `CONFIRMED`, `RESOLVED`, `FALSE_POSITIVE`, `MUTED`, `IN_TESTS` |
| `GET /api/reports/{scanId}/download?format=HTML` | `HTML`, `PDF`, `CSV` or `JSON`. `PDF` returns a printable HTML page |

## Projects

| Request | Notes |
| :--- | :--- |
| `GET /api/projects` | Your projects with their latest score and open problems |
| `GET /api/projects/{id}` | One project with its scans, and up to 20 findings per scan |
| `DELETE /api/projects/{id}` | Deletes the project and all its scans |
| `GET /api/statistics` | The numbers behind the dashboard charts |
