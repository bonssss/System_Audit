# User guide

How to scan a project, read the results and act on them.

## Create an account

Open the site and choose **Create account**. Passwords need at least 8 characters.

If you forget your password, choose **Forgot your password?** on the sign-in page. You get an email with a link that works once, for an hour. Choosing a new password signs out your other devices.

## Scan a project

1. On the dashboard, choose **New scan**.
2. Paste a public GitHub link, or drop a `.zip` file.
3. Give it a name if you like, then start the scan. Most take a few seconds.

Good to know:

- The repository must be public. Its default branch is scanned, also when your link points to another one.
- A `.zip` can be up to 50 MB, or 4 MB on the Vercel-hosted site. Use the GitHub link for larger projects.
- Folders named `node_modules`, `dist`, `build` and `.next` are left out, and so are images and other binary files. So are folders whose name ends in `dist` or `build`.
- Your code is read, never run. The source files are not kept, but the lines quoted by findings are.

To check one file without creating a project, use **Quick check**: paste the code and set the file name, because its ending tells the scanner which language it is.

## Read the results

The headline says what to do first. Below it are three tabs.

**Findings** lists the problems, most serious first. Open one to see why it matters, how to fix it and the line it was found on. You can filter by risk or search by problem or file.

| Risk | Meaning |
| :--- | :--- |
| Critical | Could let someone take over or read your data. Fix before you ship |
| High | Serious, or likely to cause failures. Fix soon |
| Medium | Worth fixing when you work on that code |
| Low, Info | Small improvements and notes |

**Dependencies** lists the packages your project uses and any known vulnerabilities. "No match" only means the package is not in the short built-in list.

**Overview** shows the scores, languages, size and how the files import each other.

## Deal with findings

- **Mark as fixed** after you changed the code. If the next scan still finds the problem, it is open again.
- **Not a problem** for false alarms. The next scan of the project remembers this, and the finding no longer lowers the score.
- **Reopen** undoes either one.

Findings in test files are listed under **In your tests**. They don't count, because test code is often bad on purpose. [What counts as a test](checks.md#findings-in-tests)

Marking a finding does not change the score straight away. Scan again to get a new score.

## Understand the score

Each project gets 0 to 100 points and a grade.

| Grade | A+ | A | B | C | D | F |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Points | 95 or more | 85 to 94 | 70 to 84 | 55 to 69 | 40 to 54 | under 40 |

Any open critical finding limits the score to 69, a C. The details are in [Checks and scoring](checks.md#scoring).

## Follow your progress

The dashboard shows the score and number of problems after each scan, where your open problems are, and which kinds are most common. With several projects, the trend uses the newest scan of each one. The charts need a few scans before they say much.

## Export a report

Choose **Export** on a scan:

| Format | Use it for |
| :--- | :--- |
| HTML report | Sharing with someone who has no account |
| Printable report | Printing, or saving as PDF from your browser |
| CSV spreadsheet | Sorting and filtering, or importing into another tool |
| JSON data | Your own scripts |

Reports quote your code and file names, so share them with care.

## Your account

In **Settings** you can switch between light and dark, change your password (this signs out your other devices), and delete your account with all its projects and scans.

## Common questions

**A finding is wrong.** The scanner matches patterns in text and does not understand what the code does. Mark it "Not a problem".

**A finding is missing.** The rules cover common mistakes, not all of them. A clean scan is not proof that a project is secure.

**"That repository could not be opened."** Check the link, and that the repository is public. GitLab links often fail, because GitLab refuses most direct downloads. Upload a `.zip` instead.

**"Too many attempts."** Wait for the time shown. You can run 30 scans an hour, and try to sign in 10 times in 15 minutes.
