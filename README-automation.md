# QA Training App test automation

Playwright automation for the API and UI cases present in the supplied test-case workbook. The suite targets the Admin Dashboard and User Management only; it does not add unrelated application coverage.

## Run

Prerequisites: Node.js 18+ and the application running at `http://localhost:8080` with the configured database.

```powershell
npm install
npx playwright install chromium
npm test
```

Useful commands:

```powershell
npm run test:api
npm run test:ui
npm run test:cucumber
$env:HEADED='1'; npm test
npm run report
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

API login routes, request schemas, and response fields were taken from Swagger. Sale and threshold tests create uniquely named fixture plants and remove them afterward; sale cleanup uses the documented sale-delete endpoint, which restores stock. User status tests use `USER_USERNAME`, record the original status, and restore it in `finally` cleanup. Use a non-production database. The pagination (>10 Client accounts) and equal-registration-date tie-break cases are skipped when their workbook preconditions are absent; the app exposes no API for safely creating/removing users or assigning registration timestamps.

## Workbook case mapping

- `tests/api/user-management.spec.js`: API-USER-001/002/003/004/006/007/011/015/020 (precondition-gated where the workbook requires more data than exists).
- `tests/api/admin-dashboard.spec.js`: each listed API-DASH-001/002/003/004/005/006/007/008/012 is asserted separately; threshold and sale cases use temporary fixtures.
- `tests/ui/admin-workflows.spec.js`: each UI case is named by its workbook ID; UI-DASH-006 now submits a sale in the Admin Sales form and checks dashboard/list deltas.
- `tests/cucumber/features/admin-workflows.feature`: readable Cucumber scenarios for the core admin dashboard and user-management journeys.
- `tests/cucumber/support/world.js` and `tests/cucumber/support/admin-workflows.steps.js`: Cucumber hooks and Playwright-backed step definitions. These run alongside, rather than replace, the detailed Playwright specs.

The workbook's API-USER-015 title/precondition describes invalidating an existing Client token, while its steps and expected result describe requesting page 999. The test asserts both sets of conditions so neither part of that inconsistent row is silently omitted. Assertions follow the workbook's expected results; known User Management and dashboard-count defects will therefore still fail until fixed in the app.
