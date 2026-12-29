# Checks and scoring

The scanner has 38 kinds of check. Each one matches patterns in the text of your files, so each can miss problems and raise false alarms. In the main programming languages, most checks skip matches inside strings and comments, such as sample code. The same list, with advice for each check, is on the site under **Checks**.

A test keeps this list complete: `npm test` fails when a check is added to the app but not to this page.

## Security

| Check | Risk | Looks for |
| :--- | :--- | :--- |
| `SEC-SQLI-001` | Critical, High | SQL text joined with variables, also over several lines (critical). Joined only with a table name (high), and raw queries such as `$queryRawUnsafe` |
| `SEC-XSS-001` | High | `dangerouslySetInnerHTML`, `innerHTML =` and `v-html` |
| `SEC-SECRET-001` | Critical, High | AWS, Stripe, GitHub and Slack keys, private keys, database addresses with passwords, JWTs, passwords in code, and secrets in `.env` files |
| `SEC-CMDI-001` | Critical | Shell calls such as `execSync(` and `os.system(`, and `eval(` |
| `SEC-SSRF-001` | High | Requests to an address taken straight from user input |
| `SEC-PATH-001` | High | Files opened with a path taken from user input |
| `SEC-DESER-001` | Critical, High | Python `pickle.load` and `yaml.load` without a safe loader |
| `SEC-CRYPTO-001` | Medium, Low | MD5 and SHA-1, and `Math.random()` used for tokens or keys |
| `SEC-CORS-001` | Medium | APIs that allow every website |
| `DEP-VULN-001` | Set by the advisory | Packages with a known vulnerability, see below |
| `API-AUTH-001` | High | Next.js route handlers that change data in a file that never mentions a sign-in check |

Secrets are masked before a finding is saved. Database addresses in files such as `.env.example` are ignored when the password is clearly made up, such as `password`. Which files are checked depends on the language: the security patterns mainly cover JavaScript, TypeScript, Python, Java, PHP, C#, Go and Ruby.

### Known vulnerable packages

The built-in list has 7 entries for 6 packages: `jsonwebtoken`, `lodash`, `axios`, `django`, `requests` and `fastapi`. It is no replacement for `npm audit` or `pip-audit`.

- **npm:** the installed version from `package-lock.json`, or else the lowest version that `package.json` allows. Yarn and pnpm lockfiles are not read.
- **Python:** `requirements.txt` and `Pipfile`.
- **Go:** `go.mod` packages are listed, but not checked.

## Docker and Kubernetes

| Check | Risk | Looks for |
| :--- | :--- | :--- |
| `DOCK-TAG-001` | Medium | Base images without a version, or with `latest` |
| `DOCK-CURL-001` | High | Scripts downloaded with `curl` and piped into a shell |
| `DOCK-SECRET-001` | Critical | Passwords, keys and tokens set with `ENV` or `ARG` |
| `DOCK-ROOT-001` | High | No `USER` line, so the container runs as root |
| `K8S-PRIVILEGED-001` | Critical | `privileged: true` |
| `K8S-HOSTPATH-001` | High | `hostPath` volumes |
| `K8S-READONLY-001` | Low | `readOnlyRootFilesystem: false` |

## Speed

| Check | Risk | Looks for |
| :--- | :--- | :--- |
| `PERF-NESTEDLOOP-001` | Medium or high | Loops nested three deep (medium) or more (high). In Python, list comprehensions are not counted |
| `PERF-NPLUS1-001` | High | Database queries and requests inside a loop |
| `PERF-SYNCIO-001` | High | Blocking calls such as `fs.readFileSync` and `time.sleep` |
| `PERF-UNBOUND-001` | Medium | Queries that load a whole table |
| `DB-INDEX-001` | Medium | Prisma relation fields without an index |

## Code that's hard to change

| Check | Risk | Looks for |
| :--- | :--- | :--- |
| `ARCH-CIRCULAR-001` | High | Files that import each other in a circle (JavaScript, TypeScript, Vue and Python; relative imports only) |
| `ARCH-LAYER-001` | Medium | Domain, entity or model files that import controllers, views or components |
| `QUAL-LONGMETHOD-001` | High, Medium | Functions with a complexity over 10; High when over 20. Only a function's first 50 lines are read |
| `QUAL-DEEPNEST-001` | Medium | Conditions and loops nested more than four levels deep |
| `QUAL-GODCLASS-001` | High, Medium | Files over 500 lines (High when over 1,000), classes in files with more than 25 methods, and files that are very hard to maintain |
| `QUAL-DEADCODE-001` | Low | Code after a `return` or `throw` |
| `QUAL-MAGICNUM-001` | Low | Unexplained numbers of four digits or more, except 1000, 1024, 3600 and 86400 |
| `QUAL-BADNAME-001` | Info | One-letter variable names |
| `QUAL-DUP-001` | Medium | The same six or more lines in two places |

## Project basics

| Check | Risk | Looks for |
| :--- | :--- | :--- |
| `TEST-SKIP-001` | Low | Tests that are switched off |
| `TEST-MISSING-001` | High | No tests in a project with more than 5 code files |
| `GIT-IGNORE-001` | Medium | No `.gitignore` |
| `DOC-README-001` | Medium | No README |
| `DOC-FIXME-001` | Medium | Notes that start with `FIXME`, or have `FIXME:` in them |
| `DOC-TODO-001` | Info | The same for `TODO`, `HACK` and `XXX` |

## Scoring

Every area starts at 100 and loses points for each finding:

| Critical | High | Medium | Low | Info |
| :--- | :--- | :--- | :--- | :--- |
| 25 | 12 | 5 | 2 | 0.5 |

In projects with more than 1,000 lines of code, the points count per 1,000 lines, so that large projects are not marked down for their size. A finding in 5,000 lines costs a fifth of the points above. Lines in tests, styles, data and documents are not counted.

Security and Tests always lose the full points. A security hole is as dangerous in a large project as in a small one.

An area cannot go below 0. The overall score is a weighted average:

| Area | Weight | Findings that count |
| :--- | :--- | :--- |
| Security | 35% | Security, packages, API routes, Docker and Kubernetes |
| Code quality | 15% | Long files, duplicates, dead code, naming, `.gitignore` |
| Performance | 15% | Speed and database |
| Architecture | 15% | Circular imports and layers |
| Maintainability | 10% | 60% calculated from file length and branching, 40% from complexity findings |
| Documentation | 5% | Half depends on having a README, half on the findings |
| Tests | 5% | Half depends on having tests, half on the findings |

Documentation and tests therefore reach at most 93.

An open critical finding limits the overall score to 69. Without that limit, good scores elsewhere would hide it. Findings marked "Not a problem" in the previous scan do not count.

### Findings in tests

Tests often contain bad code on purpose, so their findings are listed under **In your tests** and do not lower the score. A file counts as a test by its place or name, such as `tests/`, `__tests__/`, `fixtures/`, `cart.test.ts`, `test_cart.py` or `CartTest.java`.

Two kinds still count in tests: skipped tests, and secrets with a critical risk, such as real AWS keys.

The numbers are in [`calculator.ts`](../packages/shared/src/scoring/calculator.ts).

## Limits of a scan

| Limit | Value |
| :--- | :--- |
| Archive, whether uploaded or downloaded | 50 MB (uploads on Vercel: 4 MB) |
| Source code after unpacking | 50 MB |
| Files | 10,000 |
| Size of one file | 1 MB. Larger ones are skipped, except package manifests |
| Length of one line | 5,000 characters; the rest is not checked |
| Findings kept | The 5,000 most serious. The score counts all of them |

The scan page says so when files were skipped or findings left out.
