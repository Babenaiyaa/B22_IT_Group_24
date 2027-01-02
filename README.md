# QA Training App automation

Cucumber and Playwright automation for the group's 180 API and UI test cases. See `README-automation.md` for details.

## Fresh clone and install

Prerequisites: Node.js 18 or later, npm, and the QA Training App running at `http://localhost:8080` with a populated test database.

```powershell
git clone --single-branch --branch automation-test_UserManagement_Admin-summary https://github.com/Babenaiyaa/B22_IT_Group_24.git
Set-Location B22_IT_Group_24
npm ci
npx playwright install chromium
```

The application JAR and `application.yml` are intentionally not committed. Obtain the application package and database configuration through the team's approved channel, then start the app according to its deployment instructions. Do not commit real database credentials. If the app runs elsewhere, set the URL before running the tests:

```powershell
$env:BASE_URL = 'http://localhost:8080'
```

## Run tests

```powershell
npm test                 # all 180 scenarios
npm run test:api          # 90 API scenarios
npm run test:ui           # 90 UI scenarios
npm run report:allure     # build and open the Allure report
```

The suite uses the workbook's supplied test credentials by default. Override them in PowerShell when needed:

```powershell
$env:ADMIN_USERNAME = 'admin'
$env:ADMIN_PASSWORD = 'Admin@123'
$env:CLIENT_USERNAME = 'user'
$env:CLIENT_PASSWORD = 'User@123'
```

Use a non-production database. Scenarios fail where the application does not meet the workbook's expected result.
