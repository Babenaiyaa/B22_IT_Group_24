const { When } = require('@cucumber/cucumber');
const { expect } = require('@playwright/test');
const { loginApi, jsonResponse, pageData, totalElements, allPages } = require('../support/api');

const DASHBOARD = '/api/admin/dashboard/summary';
const roundMoney = (amount) => Math.round((Number(amount) + Number.EPSILON) * 100) / 100;

async function admin(request) {
  return loginApi(request, 'admin');
}

async function createPlant(request, headers, categoryId, name, quantity, price = 12.35) {
  const response = await request.post('/api/admin/plants', { headers, data: { name, categoryId, price, quantity } });
  const body = await jsonResponse(response, 201, `create fixture plant ${name}`);
  expect(body.success).toBe(true);
  return body.data;
}

async function deletePlant(request, headers, plantId) {
  if (!plantId) return;
  await jsonResponse(await request.delete(`/api/admin/plants/${plantId}`, { headers }), 200, `delete fixture plant ${plantId}`);
}

class ScenarioPending extends Error {}

When('I run Playwright case API-DASH-001-authenticated-summary-success-response', async function () {
  const { page, browser, request } = { page: this.page, browser: this.browser, request: this.api };
  const test = {
    skip(condition, message) { if (condition) throw new ScenarioPending(message); },
    fail() {},
    info() { return { annotations: [] }; }
  };
  try {
        const { headers } = await admin(request);
        const body = await jsonResponse(await request.get(DASHBOARD, { headers }), 200, 'dashboard summary');
        expect(body.success).toBe(true);
        expect(body.message).toBe('Dashboard summary retrieved successfully');
        expect(body.data.categories).toBeTruthy();
        expect(body.data.plants).toBeTruthy();
        expect(body.data.sales).toBeTruthy();
        expect(body.data.users).toBeTruthy();
  } catch (error) {
    if (error instanceof ScenarioPending) { await this.attach(error.message); return 'pending'; }
    throw error;
  }
});

When('I run Playwright case API-DASH-002-main-and-sub-category-counts-match-their-s', async function () {
  const { page, browser, request } = { page: this.page, browser: this.browser, request: this.api };
  const test = {
    skip(condition, message) { if (condition) throw new ScenarioPending(message); },
    fail() {},
    info() { return { annotations: [] }; }
  };
  try {
        const { headers } = await admin(request);
        const summary = (await jsonResponse(await request.get(DASHBOARD, { headers }), 200, 'dashboard summary')).data;
        const main = await jsonResponse(await request.get('/api/admin/categories/main', { headers }), 200, 'main categories');
        const sub = await jsonResponse(await request.get('/api/admin/categories/sub', { headers }), 200, 'sub-categories');
        expect(summary.categories.mainCategories).toBe(main.data.length);
        expect(summary.categories.subCategories).toBe(sub.data.length);
  } catch (error) {
    if (error instanceof ScenarioPending) { await this.attach(error.message); return 'pending'; }
    throw error;
  }
});

When('I run Playwright case API-DASH-003-total-plant-count-matches-all-plant-record', async function () {
  const { page, browser, request } = { page: this.page, browser: this.browser, request: this.api };
  const test = {
    skip(condition, message) { if (condition) throw new ScenarioPending(message); },
    fail() {},
    info() { return { annotations: [] }; }
  };
  try {
        const { headers } = await admin(request);
        const summary = (await jsonResponse(await request.get(DASHBOARD, { headers }), 200, 'dashboard summary')).data;
        const plants = await allPages(request, '/api/admin/plants', headers);
        expect(summary.plants.total).toBe(plants.total);
  } catch (error) {
    if (error instanceof ScenarioPending) { await this.attach(error.message); return 'pending'; }
    throw error;
  }
});

When('I run Playwright case API-DASH-004-low-stock-counts-quantities-0-and-4-but-ex', async function () {
  const { page, browser, request } = { page: this.page, browser: this.browser, request: this.api };
  const test = {
    skip(condition, message) { if (condition) throw new ScenarioPending(message); },
    fail() {},
    info() { return { annotations: [] }; }
  };
  try {
        const { headers } = await admin(request);
        const sub = await jsonResponse(await request.get('/api/admin/categories/sub', { headers }), 200, 'sub-categories');
        expect(sub.data.length, 'A sub-category is required to create threshold fixture plants.').toBeGreaterThan(0);
        const suffix = `${Date.now()}`.slice(-7);
        const fixtures = [];
        try {
          for (const quantity of [0, 4, 5, 6]) {
            fixtures.push(await createPlant(request, headers, sub.data[0].id, `Q${quantity}T${suffix}`, quantity));
          }
          const summary = (await jsonResponse(await request.get(DASHBOARD, { headers }), 200, 'dashboard summary')).data;
          const plants = await allPages(request, '/api/admin/plants', headers);
          const computedLowStock = plants.items.filter((plant) => plant.quantity < 5).length;
          expect(summary.plants.total).toBe(plants.total);
          expect(summary.plants.lowStock).toBe(computedLowStock);
          for (const [index, quantity] of [0, 4, 5, 6].entries()) {
            const plant = plants.items.find((item) => item.id === fixtures[index].id);
            expect(plant.quantity).toBe(quantity);
            expect(plant.lowStock).toBe(quantity < 5);
          }
        } finally {
          for (const fixture of fixtures.reverse()) await deletePlant(request, headers, fixture.id);
        }
  } catch (error) {
    if (error instanceof ScenarioPending) { await this.attach(error.message); return 'pending'; }
    throw error;
  }
});

When('I run Playwright case API-DASH-005-sales-count-and-revenue-equal-the-sales-le', async function () {
  const { page, browser, request } = { page: this.page, browser: this.browser, request: this.api };
  const test = {
    skip(condition, message) { if (condition) throw new ScenarioPending(message); },
    fail() {},
    info() { return { annotations: [] }; }
  };
  try {
        const { headers } = await admin(request);
        const summary = (await jsonResponse(await request.get(DASHBOARD, { headers }), 200, 'dashboard summary')).data;
        const sales = await allPages(request, '/api/admin/sales', headers);
        const revenue = roundMoney(sales.items.reduce((total, sale) => total + Number(sale.totalPrice), 0));
        expect(summary.sales.total).toBe(sales.total);
        expect(roundMoney(summary.sales.revenue)).toBe(revenue);
  } catch (error) {
    if (error instanceof ScenarioPending) { await this.attach(error.message); return 'pending'; }
    throw error;
  }
});

When('I run Playwright case API-DASH-006-client-totals-equal-active-plus-inactive-a', async function () {
  const { page, browser, request } = { page: this.page, browser: this.browser, request: this.api };
  const test = {
    skip(condition, message) { if (condition) throw new ScenarioPending(message); },
    fail() {},
    info() { return { annotations: [] }; }
  };
  try {
        /* Known defect assertions remain active in Cucumber. */
        const { headers } = await admin(request);
        const summary = (await jsonResponse(await request.get(DASHBOARD, { headers }), 200, 'dashboard summary')).data;
        const active = await allPages(request, '/api/admin/users?status=ACTIVE', headers);
        const inactive = await allPages(request, '/api/admin/users?status=INACTIVE', headers);
        expect(active.items.every((user) => user.role === 'CLIENT' && user.status === 'ACTIVE')).toBe(true);
        expect(inactive.items.every((user) => user.role === 'CLIENT' && user.status === 'INACTIVE')).toBe(true);
        expect(summary.users.active).toBe(active.total);
        expect(summary.users.inactive).toBe(inactive.total);
        expect(summary.users.total).toBe(active.total + inactive.total);
  } catch (error) {
    if (error instanceof ScenarioPending) { await this.attach(error.message); return 'pending'; }
    throw error;
  }
});

When('I run Playwright case API-DASH-007-missing-token-is-rejected-without-returnin', async function () {
  const { page, browser, request } = { page: this.page, browser: this.browser, request: this.api };
  const test = {
    skip(condition, message) { if (condition) throw new ScenarioPending(message); },
    fail() {},
    info() { return { annotations: [] }; }
  };
  try {
        const response = await request.get(DASHBOARD);
        const body = await response.json();
        expect(response.status()).toBe(401);
        expect(body.message).toBe('Authentication required');
        expect(body).not.toHaveProperty('data');
  } catch (error) {
    if (error instanceof ScenarioPending) { await this.attach(error.message); return 'pending'; }
    throw error;
  }
});

When('I run Playwright case API-DASH-008-client-token-is-rejected-as-non-admin', async function () {
  const { page, browser, request } = { page: this.page, browser: this.browser, request: this.api };
  const test = {
    skip(condition, message) { if (condition) throw new ScenarioPending(message); },
    fail() {},
    info() { return { annotations: [] }; }
  };
  try {
        const adminAuth = await admin(request);
        const username = process.env.USER_USERNAME || process.env.CLIENT_USERNAME || 'user';
        const { findClient, setUserStatus } = require('../support/api');
        const client = await findClient(request, adminAuth.headers, username);
        const originalStatus = client.status;
        try {
          await setUserStatus(request, adminAuth.headers, client, 'ACTIVE');
          const { token } = await loginApi(request, 'client');
          const response = await request.get(DASHBOARD, { headers: { Authorization: `Bearer ${token}` } });
          const body = await response.json();
          expect(response.status()).toBe(403);
          expect(body.message).toBe('You do not have permission to access this resource');
          expect(body).not.toHaveProperty('data');
        } finally {
          const current = await findClient(request, adminAuth.headers, username);
          await setUserStatus(request, adminAuth.headers, current, originalStatus);
        }
  } catch (error) {
    if (error instanceof ScenarioPending) { await this.attach(error.message); return 'pending'; }
    throw error;
  }
});

When('I run Playwright case API-DASH-012-created-admin-sale-increments-count-revenu', async function () {
  const { page, browser, request } = { page: this.page, browser: this.browser, request: this.api };
  const test = {
    skip(condition, message) { if (condition) throw new ScenarioPending(message); },
    fail() {},
    info() { return { annotations: [] }; }
  };
  try {
        const { headers } = await admin(request);
        const sub = await jsonResponse(await request.get('/api/admin/categories/sub', { headers }), 200, 'sub-categories');
        expect(sub.data.length).toBeGreaterThan(0);
        const suffix = `${Date.now()}`.slice(-7);
        let plant;
        let sale;
        try {
          plant = await createPlant(request, headers, sub.data[0].id, `SALE${suffix}`, 1, 17.25);
          const before = (await jsonResponse(await request.get(DASHBOARD, { headers }), 200, 'dashboard before sale')).data;
          const create = await jsonResponse(await request.post('/api/admin/sales', { headers, data: { plantId: plant.id, quantity: 1 } }), 201, 'create Admin sale');
          sale = create.data;
          expect(create.message).toBe('Sale completed successfully');
          const after = (await jsonResponse(await request.get(DASHBOARD, { headers }), 200, 'dashboard after sale')).data;
          const sales = await allPages(request, `/api/admin/sales?search=${encodeURIComponent(plant.name)}`, headers);
          expect(after.sales.total).toBe(before.sales.total + 1);
          expect(roundMoney(after.sales.revenue)).toBe(roundMoney(Number(before.sales.revenue) + Number(sale.totalPrice)));
          expect(sales.total).toBe(1);
          expect(sales.items[0].id).toBe(sale.id);
          expect(sales.items[0].customerType).toBe('ADMIN');
        } finally {
          if (sale?.id) await jsonResponse(await request.delete(`/api/admin/sales/${sale.id}`, { headers }), 200, 'cleanup fixture sale');
          if (plant?.id) await deletePlant(request, headers, plant.id);
        }
  } catch (error) {
    if (error instanceof ScenarioPending) { await this.attach(error.message); return 'pending'; }
    throw error;
  }
});

