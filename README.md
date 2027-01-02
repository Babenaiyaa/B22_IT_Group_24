# QA Training App automation

Playwright-backed Cucumber API and UI automation for the Admin User Management and Admin Dashboard cases in `admin user management and admin summary Test case report.xlsx`.

## Fresh clone and install

Prerequisites: Node.js 18 or later, npm, and the QA Training App running at `http://localhost:8080` with a populated test database.

```powershell
git clone --single-branch --branch automation-test_UserManagement_Admin-summary https://github.com/Babenaiyaa/B22_IT_Group_24.git
Set-Location B22_IT_Group_24
npm ci
npx playwright install chromium
```

The application JAR and `application.yml` are intentionally not committed. Obtain the application package and database configuration through the team's approved channel, then start the app according to its deployment instructions. Do not commit real database credentials. If the app runs elsewhere, set the URL before running Playwright:

```powershell
$env:BASE_URL = 'http://localhost:8080'
```

## Run tests

```powershell
npm test                  # all Cucumber scenarios, executed with Playwright
npm run test:api           # API scenarios only
npm run test:ui            # UI scenarios only
npm run test:admin:all     # migrated Admin API and UI scenarios
npm run report            # open the latest HTML report
```

The suite uses the workbook's supplied test credentials by default. Override them in PowerShell when needed:

```powershell
$env:ADMIN_USERNAME = 'admin'
$env:ADMIN_PASSWORD = 'Admin@123'
$env:CLIENT_USERNAME = 'user'
$env:CLIENT_PASSWORD = 'User@123'
```

Use a non-production database. Tests that require particular Client accounts, purchase history, more than ten users, or tied registration timestamps are gated by those data preconditions. The current application also returns HTTP 500 for some unfiltered user-list requests; see individual test results for known application defects.
