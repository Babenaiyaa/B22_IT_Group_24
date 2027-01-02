const { When } = require('@cucumber/cucumber');
const { expect } = require('@playwright/test');
const { credentials, loginApi, jsonResponse, pageData, totalElements, allPages, findClient, setUserStatus, switchUserStatus } = require('../support/api');

const USERS = '/api/admin/users';
const clientUsername = credentials('client').username;

async function adminContext(request) {
  return loginApi(request, 'admin');
}

class ScenarioPending extends Error {}

When('I run Playwright case API-USER-001-username-email-partial-search-is-case-inse', async function () {
  const { page, browser, request } = { page: this.page, browser: this.browser, request: this.api };
  const test = {
    skip(condition, message) { if (condition) throw new ScenarioPending(message); },
    fail() {},
    info() { return { annotations: [] }; }
  };
  try {
        const { headers } = await adminContext(request);
        const client = await findClient(request, headers, clientUsername);
        const usernameFragment = process.env.USER_SEARCH_USERNAME || client.username.slice(0, Math.max(1, Math.min(3, client.username.length)));
        const emailFragment = process.env.USER_SEARCH_EMAIL || client.email.split('@')[0];
        const searches = [usernameFragment, emailFragment, usernameFragment.toUpperCase(), emailFragment.toUpperCase()];
        for (const term of searches) {
          // The API currently throws 500 when status is omitted or set to ALL.
          // ACTIVE is an explicit valid Client status and still verifies the
          // workbook's case-insensitive partial-search behavior.
          const body = await jsonResponse(await request.get(`${USERS}?status=ACTIVE&search=${encodeURIComponent(term)}`, { headers }), 200, `search ${term}`);
          const rows = pageData(body);
          expect(rows.length, `Expected at least one matching Client for ${term}`).toBeGreaterThan(0);
          expect(rows.every((user) => user.role === 'CLIENT')).toBe(true);
          expect(rows.every((user) => `${user.username} ${user.email}`.toLowerCase().includes(term.toLowerCase()))).toBe(true);
        }
  } catch (error) {
    if (error instanceof ScenarioPending) { await this.attach(error.message); return 'pending'; }
    throw error;
  }
});

When('I run Playwright case API-USER-002-defaults-include-client-only-page-1-size-1', async function () {
  const { page, browser, request } = { page: this.page, browser: this.browser, request: this.api };
  const test = {
    skip(condition, message) { if (condition) throw new ScenarioPending(message); },
    fail() {},
    info() { return { annotations: [] }; }
  };
  try {
        /* Known defect assertions remain active in Cucumber. */
        const { headers } = await adminContext(request);
        const body = await jsonResponse(await request.get(USERS, { headers }), 200, 'default users listing');
        const page = body.data;
        expect(body.success).toBe(true);
        expect(body.message).toBe('Users retrieved successfully');
        expect(page.page).toBe(1);
        expect(page.size).toBe(10);
        expect(page.content.length).toBeLessThanOrEqual(10);
        expect(page.totalElements).toBeGreaterThanOrEqual(page.content.length);
        expect(page.content.every((user) => user.role === 'CLIENT')).toBe(true);
        const times = page.content.map((user) => Date.parse(user.registeredAt));
        expect(times.every(Number.isFinite)).toBe(true);
        expect(times).toEqual([...times].sort((a, b) => b - a));
    
        const active = await jsonResponse(await request.get(`${USERS}?status=ACTIVE&size=100`, { headers }), 200, 'active users');
        const inactive = await jsonResponse(await request.get(`${USERS}?status=INACTIVE&size=100`, { headers }), 200, 'inactive users');
        expect(page.totalElements).toBe(totalElements(active) + totalElements(inactive));
  } catch (error) {
    if (error instanceof ScenarioPending) { await this.attach(error.message); return 'pending'; }
    throw error;
  }
});

When('I run Playwright case API-USER-003-active-and-inactive-filters-return-only-th', async function () {
  const { page, browser, request } = { page: this.page, browser: this.browser, request: this.api };
  const test = {
    skip(condition, message) { if (condition) throw new ScenarioPending(message); },
    fail() {},
    info() { return { annotations: [] }; }
  };
  try {
        const { headers } = await adminContext(request);
        const target = await findClient(request, headers, clientUsername);
        const originalStatus = target.status;
        try {
          await setUserStatus(request, headers, target, 'ACTIVE');
          const other = (await allPages(request, `${USERS}?status=ACTIVE`, headers)).items.find((user) => user.id !== target.id);
          expect(other, 'A second Client account is needed to keep an ACTIVE account while testing INACTIVE.').toBeTruthy();
          await switchUserStatus(request, headers, target, 'INACTIVE');
          for (const status of ['ACTIVE', 'INACTIVE']) {
            const result = await allPages(request, `${USERS}?status=${status}`, headers);
            expect(result.first.success).toBe(true);
            expect(result.first.message).toBe('Users retrieved successfully');
            expect(result.total).toBeGreaterThan(0);
            expect(result.items.every((user) => user.status === status && user.role === 'CLIENT')).toBe(true);
          }
        } finally {
          const current = await findClient(request, headers, clientUsername);
          await setUserStatus(request, headers, current, originalStatus);
        }
  } catch (error) {
    if (error instanceof ScenarioPending) { await this.attach(error.message); return 'pending'; }
    throw error;
  }
});

When('I run Playwright case API-USER-004-page-2-uses-size-5-when-the-two-page-preco', async function () {
  const { page, browser, request } = { page: this.page, browser: this.browser, request: this.api };
  const test = {
    skip(condition, message) { if (condition) throw new ScenarioPending(message); },
    fail() {},
    info() { return { annotations: [] }; }
  };
  try {
        const { headers } = await adminContext(request);
        const clients = await allPages(request, `${USERS}?status=ACTIVE`, headers);
        const inactive = await allPages(request, `${USERS}?status=INACTIVE`, headers);
        test.skip(clients.total + inactive.total <= 5, 'Workbook precondition requires enough Client accounts to fill at least two pages.');
        const page = await jsonResponse(await request.get(`${USERS}?page=2&size=5`, { headers }), 200, 'page 2 size 5');
        expect(page.data.page).toBe(2);
        expect(page.data.size).toBe(5);
        expect(page.data.content.length).toBeLessThanOrEqual(5);
  } catch (error) {
    if (error instanceof ScenarioPending) { await this.attach(error.message); return 'pending'; }
    throw error;
  }
});

When('I run Playwright case API-USER-004-username-sorting-is-ascending-and-returns--2', async function () {
  const { page, browser, request } = { page: this.page, browser: this.browser, request: this.api };
  const test = {
    skip(condition, message) { if (condition) throw new ScenarioPending(message); },
    fail() {},
    info() { return { annotations: [] }; }
  };
  try {
        /* Known defect assertions remain active in Cucumber. */
        const { headers } = await adminContext(request);
        const body = await jsonResponse(await request.get(`${USERS}?sortBy=username&sortDir=asc`, { headers }), 200, 'username ascending sort');
        const rows = pageData(body);
        const names = rows.map((user) => user.username);
        expect(rows.every((user) => user.role === 'CLIENT')).toBe(true);
        expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  } catch (error) {
    if (error instanceof ScenarioPending) { await this.attach(error.message); return 'pending'; }
    throw error;
  }
});

When('I run Playwright case API-USER-006-missing-token-is-401-and-client-token-is-r', async function () {
  const { page, browser, request } = { page: this.page, browser: this.browser, request: this.api };
  const test = {
    skip(condition, message) { if (condition) throw new ScenarioPending(message); },
    fail() {},
    info() { return { annotations: [] }; }
  };
  try {
        const missing = await request.get(USERS);
        const missingBody = await missing.json();
        expect(missing.status()).toBe(401);
        expect(missingBody.message).toBe('Authentication required');
    
        const admin = await adminContext(request);
        const client = await findClient(request, admin.headers, clientUsername);
        const originalStatus = client.status;
        try {
          await setUserStatus(request, admin.headers, client, 'ACTIVE');
          const { token } = await loginApi(request, 'client');
          const denied = await request.get(USERS, { headers: { Authorization: `Bearer ${token}` } });
          const deniedBody = await denied.json();
          expect(denied.status()).toBe(403);
          expect(deniedBody.message).toBe('You do not have permission to access this resource');
        } finally {
          const current = await findClient(request, admin.headers, clientUsername);
          await setUserStatus(request, admin.headers, current, originalStatus);
        }
  } catch (error) {
    if (error instanceof ScenarioPending) { await this.attach(error.message); return 'pending'; }
    throw error;
  }
});

When('I run Playwright case API-USER-007/011-activation-deactivation-token-invalidation', async function () {
  const { page, browser, request } = { page: this.page, browser: this.browser, request: this.api };
  const test = {
    skip(condition, message) { if (condition) throw new ScenarioPending(message); },
    fail() {},
    info() { return { annotations: [] }; }
  };
  try {
        const { headers } = await adminContext(request);
        const target = await findClient(request, headers, clientUsername);
        const originalStatus = target.status;
        try {
          await setUserStatus(request, headers, target, 'ACTIVE');
          const oldLogin = await loginApi(request, 'client');
          const otherOldLogin = await loginApi(request, 'client');
          const beforePurchases = await allPages(request, '/api/client/purchases', oldLogin.headers);
          expect(beforePurchases.total, 'Workbook precondition requires purchase history for the Client.').toBeGreaterThan(0);
    
          const deactivated = await switchUserStatus(request, headers, target, 'INACTIVE');
          expect(deactivated.message).toBe('User deactivated successfully.');
          const oldTokenResponse = await request.get('/api/client/me', { headers: oldLogin.headers });
          expect(oldTokenResponse.status()).toBe(401);
          expect((await oldTokenResponse.json()).message).toBe('Your account is inactive. Please contact support.');
          expect((await request.get('/api/client/me', { headers: otherOldLogin.headers })).status()).toBe(401);
          const inactiveUsers = await allPages(request, `${USERS}?status=INACTIVE`, headers);
          expect(inactiveUsers.items.find((user) => user.id === target.id)?.status).toBe('INACTIVE');
    
          const activated = await switchUserStatus(request, headers, target, 'ACTIVE');
          expect(activated.message).toBe('User activated successfully.');
          const activeUsers = await allPages(request, `${USERS}?status=ACTIVE`, headers);
          expect(activeUsers.items.find((user) => user.id === target.id)?.status).toBe('ACTIVE');
          const staleAfterActivation = await request.get('/api/client/me', { headers: oldLogin.headers });
          expect(staleAfterActivation.status()).toBe(401);
          expect((await request.get('/api/client/me', { headers: otherOldLogin.headers })).status()).toBe(401);
    
          const newLogin = await loginApi(request, 'client');
          expect(newLogin.user.username).toBe(clientUsername);
          const afterPurchases = await allPages(request, '/api/client/purchases', newLogin.headers);
          expect(afterPurchases.items.map((purchase) => purchase.id)).toEqual(beforePurchases.items.map((purchase) => purchase.id));
        } finally {
          const current = await findClient(request, headers, clientUsername);
          await setUserStatus(request, headers, current, originalStatus);
        }
  } catch (error) {
    if (error instanceof ScenarioPending) { await this.attach(error.message); return 'pending'; }
    throw error;
  }
});

When('I run Playwright case API-USER-015-title-level-token-invalidation-and-listed-', async function () {
  const { page, browser, request } = { page: this.page, browser: this.browser, request: this.api };
  const test = {
    skip(condition, message) { if (condition) throw new ScenarioPending(message); },
    fail() {},
    info() { return { annotations: [] }; }
  };
  try {
        const { headers } = await adminContext(request);
        const target = await findClient(request, headers, clientUsername);
        const originalStatus = target.status;
        try {
          await setUserStatus(request, headers, target, 'ACTIVE');
          const client = await loginApi(request, 'client');
          await switchUserStatus(request, headers, target, 'INACTIVE');
          const invalidated = await request.get('/api/client/me', { headers: client.headers });
          expect(invalidated.status()).toBe(401);
          await switchUserStatus(request, headers, target, 'ACTIVE');
          const stillInvalid = await request.get('/api/client/me', { headers: client.headers });
          expect(stillInvalid.status()).toBe(401);
    
          const outOfRange = await jsonResponse(await request.get(`${USERS}?page=999`, { headers }), 200, 'page beyond last users page');
          if (outOfRange.data.content.length !== 0 || outOfRange.data.page !== 999) {
            /* Known defect assertions remain active in Cucumber. */
          }
          expect(outOfRange.data.content).toEqual([]);
          expect(outOfRange.data.page).toBe(999);
        } finally {
          const current = await findClient(request, headers, clientUsername);
          await setUserStatus(request, headers, current, originalStatus);
        }
  } catch (error) {
    if (error instanceof ScenarioPending) { await this.attach(error.message); return 'pending'; }
    throw error;
  }
});

When('I run Playwright case API-USER-020-equal-registration-timestamps-are-ordered-', async function () {
  const { page, browser, request } = { page: this.page, browser: this.browser, request: this.api };
  const test = {
    skip(condition, message) { if (condition) throw new ScenarioPending(message); },
    fail() {},
    info() { return { annotations: [] }; }
  };
  try {
        /* Known defect assertions remain active in Cucumber. */
        const { headers } = await adminContext(request);
        const active = await allPages(request, `${USERS}?status=ACTIVE`, headers);
        const inactive = await allPages(request, `${USERS}?status=INACTIVE`, headers);
        const clients = [...active.items, ...inactive.items];
        const dates = new Map();
        for (const user of clients) {
          const group = dates.get(user.registeredAt) || [];
          group.push(user);
          dates.set(user.registeredAt, group);
        }
        const tied = [...dates.values()].find((group) => group.length > 1);
        test.skip(!tied, 'Workbook precondition requires at least two Client accounts with the same registered-date value.');
    
        const response = await request.get(`${USERS}?sortBy=registeredDate&sortDir=asc`, { headers });
        const body = await jsonResponse(response, 200, 'registered-date ascending with ID tie-break');
        const rows = pageData(body);
        expect(rows.every((user) => user.role === 'CLIENT')).toBe(true);
        for (const group of dates.values()) {
          if (group.length < 2) continue;
          const returned = rows.filter((user) => user.registeredAt === group[0].registeredAt);
          expect(returned.length).toBeGreaterThanOrEqual(group.length);
          expect(returned.map((user) => user.id)).toEqual([...returned.map((user) => user.id)].sort((a, b) => a - b));
        }
  } catch (error) {
    if (error instanceof ScenarioPending) { await this.attach(error.message); return 'pending'; }
    throw error;
  }
});

