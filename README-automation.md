# QA Training App test automation

Cucumber scenarios, driven by Playwright, for the group's test-case workbook: 180 scenarios, 15 UI and 15 API for each of the 6 members.

## Run

Prerequisites: Node.js 18+, Java (for the Allure report) and the application running at `http://localhost:8080` with the configured database.

```powershell
npm install
npx playwright install chromium
npm test                  # all 180 scenarios; clears old Allure results first
npm run report:allure     # build and open the Allure report
```

Other commands:

```powershell
npm run test:api          # 90 API scenarios
npm run test:ui           # 90 UI scenarios
npm run test:admin        # User Management and Dashboard (225060T)
npm run test:category     # Category Management and Registration (224089G)
npm run test:everything   # 188 scenarios: also the 8 extra bug checks
$env:HEADED='1'; npm test
```

## Configuration

Defaults match the supplied credentials and local app URL. Override values as needed:

| Variable | Default | Purpose |
| --- | --- | --- |
| `BASE_URL` | `http://localhost:8080` | App and API base URL |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | `admin` / `Admin@123` | Admin login |
| `CLIENT_USERNAME` / `CLIENT_PASSWORD` | `user` / `User@123` | Client login |
| `API_LOGIN_PATH` | Admin: `/api/admin/auth/login`; Client: `/api/client/public/auth/login` | Optional override used for both API login flows |
| `USER_USERNAME` | `user` | Client account used by status/session tests |
| `USER_PASSWORD` | falls back to `CLIENT_PASSWORD` | Password for `USER_USERNAME` |
| `USER_SEARCH_USERNAME` | `use` | Partial username fragment present in test data |
| `USER_SEARCH_EMAIL` | `qatraining` | Partial email fragment present in test data |

## Scenario count

- Each member has 15 UI and 15 API scenarios.
- 225060T has 35 workbook cases in 30 scenarios. These related cases share a scenario, and each ID is kept as a tag: API-USER-007/011, API-DASH-002/003, API-DASH-007/008, UI-USER-003/009 and UI-USER-005/007.
- Eight extra bug checks that are not workbook cases are tagged `@beyond-workbook`. They run only with `npm run test:everything` or the plant catalog profiles.

## Test data

Use a non-production database. Fixture plants, sales and categories are removed after each scenario, and the test Client's original status is restored. Registered Client accounts stay, because the app cannot delete users.

- CAT-API-001 and CAT-UI-001 need an empty category result. They search for a name that does not exist instead of emptying the table.
- API-USER-020 is skipped unless two Clients share a registration date, which the app cannot set up.
- Assertions follow the workbook's expected results, so scenarios fail where the app has a defect.
