// API steps for the User Management and Admin Dashboard scenarios (student 225060T).
// Shared status and message steps live in plant-management-api.steps.js.
const { Given, When, Then, After } = require('@cucumber/cucumber');
const { expect, request: playwrightRequest } = require('@playwright/test');
const { credentials, loginApi, findClient, setUserStatus, pageData } = require('../support/api');
const { SALES_ENDPOINT, getAdminAuth, createFixturePlant, createAdminSaleFixture } = require('../support/sales');
const {
  USERS, DASHBOARD, clientUsername, money, adminGet, adminList, usersWithStatus, allClients, getMainClient,
  setMainClientStatus, ensureClientCount, prepareClientPurchase, purchaseIds, expectedTotals, apiTotals,
  expectNewestFirst
} = require('../support/admin-management');

// Own connection, because the shared After hook may already have closed this.api.
After({ tags: '@admin-management' }, async function () {
  if (!this.mainClientStatus) return;
  const api = await playwrightRequest.newContext({ baseURL: this.baseURL });
  try {
    const { headers } = await loginApi(api, 'admin');
    await setUserStatus(api, headers, await findClient(api, headers, clientUsername), this.mainClientStatus);
  } finally {
    await api.dispose();
  }
});

async function send(world, method, path, headers) {
  const response = await world.api[method](path, { headers });
  world.response = { status: response.status(), body: await response.json() };
}

async function sendAsAdmin(world, method, path) {
  await send(world, method, path, (await getAdminAuth(world)).headers);
}

async function changeStatus(world, action) {
  const { id } = await getMainClient(world);
  await sendAsAdmin(world, 'patch', `${USERS}/${id}/${action}`);
}

// ---------- Setup ----------

Given('the test Client account is {string}', async function (status) {
  await setMainClientStatus(this, status);
});

// Also used by PM-API-015; the shared After hook in world.js restores the original status.
Given('an active client account exists', async function () {
  const { headers } = await getAdminAuth(this);
  this.client = await getMainClient(this);
  this.originalStatus = this.client.status;
  await setUserStatus(this.api, headers, this.client, 'ACTIVE');
});

Given('more than {int} Client accounts exist', async function (count) {
  await ensureClientCount(this, count + 1);
});

Given('the test Client is logged in with a purchase', async function () {
  await prepareClientPurchase(this);
});

// Neither the app nor its API can set a registration date, so this case cannot run without tied data.
Given('at least two Clients share the same registration date', async function () {
  const dates = (await allClients(this)).map((user) => user.registeredAt);
  this.tiedDates = [...new Set(dates.filter((date, index) => dates.indexOf(date) !== index))];
  return this.tiedDates.length ? undefined : 'skipped';
});

Given('plants exist with quantities 0, 4, 5 and 6', async function () {
  this.thresholdPlants = [];
  for (const quantity of [0, 4, 5, 6]) {
    this.thresholdPlants.push(await createFixturePlant(this, { prefix: `Low${quantity}`, quantity }));
  }
});

async function recordAdminSale(world) {
  world.salePlant = await createFixturePlant(world, { prefix: 'DashSale', price: 17.25, quantity: 1 });
  world.sale = await createAdminSaleFixture(world, world.salePlant.id, 1);
}

Given('an Admin sale has been recorded', async function () {
  await recordAdminSale(this);
});

Given('the current dashboard totals are noted', async function () {
  this.totalsBefore = await apiTotals(this);
});

// ---------- User requests ----------

When("I search the user API by part of the Client's username and email in lower and upper case", async function () {
  const client = await getMainClient(this);
  const terms = [
    process.env.USER_SEARCH_USERNAME || client.username.slice(0, 3),
    process.env.USER_SEARCH_EMAIL || client.email.split('@')[0]
  ];
  this.searches = [];
  for (const term of terms.flatMap((text) => [text.toLowerCase(), text.toUpperCase()])) {
    const body = await adminGet(this, `${USERS}?search=${encodeURIComponent(term)}&size=100`);
    this.searches.push({ term: term.toLowerCase(), users: pageData(body) });
  }
});

When('I request the user list', async function () {
  await sendAsAdmin(this, 'get', USERS);
});

When('I request the user list with {string}', async function (query) {
  await sendAsAdmin(this, 'get', `${USERS}?${query}`);
});

When('I request the user list without a token', async function () {
  await send(this, 'get', USERS);
});

When('I request the user list with a Client token', async function () {
  await send(this, 'get', USERS, (await loginApi(this.api, 'client')).headers);
});

When('I deactivate the test Client through the API', async function () {
  await changeStatus(this, 'deactivate');
});

When('I activate the test Client through the API', async function () {
  await changeStatus(this, 'activate');
});

// ---------- User checks ----------

Then('every user search should return only matching Client accounts', function () {
  for (const { term, users } of this.searches) {
    expect(users.map((user) => user.username), `search ${term}`).toContain(clientUsername);
    for (const user of users) {
      expect(user.role).toBe('CLIENT');
      expect(`${user.username} ${user.email}`.toLowerCase()).toContain(term);
    }
  }
});

Then('the user list should use page {int} and size {int}', function (page, size) {
  expect(this.response.body.data).toMatchObject({ page, size });
  expect(pageData(this.response.body).length).toBeLessThanOrEqual(size);
});

Then('the user list should contain only Clients, newest registration first', function () {
  const users = pageData(this.response.body);
  expect(users.length).toBeGreaterThan(0);
  expect(users.every((user) => user.role === 'CLIENT')).toBe(true);
  expectNewestFirst(users);
});

Then('the user total should equal all active and inactive Clients', async function () {
  expect(this.response.body.data.totalElements).toBe((await allClients(this)).length);
});

Then('filtering users by {string} should return only Clients with that status', async function (status) {
  const first = await adminGet(this, `${USERS}?status=${status}`);
  expect(first).toMatchObject({ success: true, message: 'Users retrieved successfully' });
  const users = await usersWithStatus(this, status);
  expect(users.length).toBeGreaterThan(0);
  expect(users.every((user) => user.status === status && user.role === 'CLIENT')).toBe(true);
});

Then('the user list should contain between {int} and {int} Clients', function (min, max) {
  const users = pageData(this.response.body);
  expect(users.length).toBeGreaterThanOrEqual(min);
  expect(users.length).toBeLessThanOrEqual(max);
  expect(users.every((user) => user.role === 'CLIENT')).toBe(true);
});

Then('the user list should be sorted by username ascending', function () {
  const users = pageData(this.response.body);
  const names = users.map((user) => user.username);
  expect(users.every((user) => user.role === 'CLIENT')).toBe(true);
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
});

Then('the saved Client status should be {string}', async function (status) {
  expect((await getMainClient(this)).status).toBe(status);
});

Then("the Client's old token should be rejected", async function () {
  const response = await this.api.get('/api/client/me', { headers: this.oldClientAuth.headers });
  expect(response.status()).toBe(401);
  expect((await response.json()).message).toBe('Your account is inactive. Please contact support.');
});

Then("the Client's old token should still be rejected", async function () {
  const response = await this.api.get('/api/client/me', { headers: this.oldClientAuth.headers });
  expect(response.status()).toBe(401);
});

Then('the Client should not be able to log in', async function () {
  const response = await this.api.post('/api/client/public/auth/login', { data: credentials('client') });
  expect(response.ok()).toBe(false);
  expect((await response.json()).data?.token).toBeUndefined();
});

Then('a fresh Client login should return the same purchase history', async function () {
  const { headers } = await loginApi(this.api, 'client');
  expect(this.purchaseIds).toContain(this.purchase.id);
  expect(await purchaseIds(this, headers)).toEqual(this.purchaseIds);
});

Then('the user list should be empty on page {int}', function (page) {
  expect(this.response.body.data).toMatchObject({ content: [], page });
});

Then('Clients with equal registration dates should be ordered by ID', function () {
  for (const date of this.tiedDates) {
    const ids = pageData(this.response.body).filter((user) => user.registeredAt === date).map((user) => user.id);
    expect(ids.length).toBeGreaterThan(1);
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
  }
});

// ---------- Dashboard ----------

When('I request the dashboard summary', async function () {
  await sendAsAdmin(this, 'get', DASHBOARD);
});

When('I request the dashboard summary without a token', async function () {
  await send(this, 'get', DASHBOARD);
});

When('I request the dashboard summary with a Client token', async function () {
  await send(this, 'get', DASHBOARD, (await loginApi(this.api, 'client')).headers);
});

When('an Admin sale is recorded', async function () {
  await recordAdminSale(this);
});

Then('the summary should contain categories, plants, sales and users', function () {
  for (const section of ['categories', 'plants', 'sales', 'users']) {
    expect(this.response.body.data[section], section).toBeTruthy();
  }
});

Then('the summary should match the saved records for {string}', async function (list) {
  const expected = await expectedTotals(this);
  const actual = await apiTotals(this);
  for (const name of list.split(', ')) {
    expect(expected, `unknown total ${name}`).toHaveProperty(name);
    expect(actual[name], name).toBe(expected[name]);
  }
});

Then('only the plants with quantities 0 and 4 should be marked as low stock', async function () {
  const plants = await adminList(this, '/api/admin/plants');
  const flags = this.thresholdPlants.map(({ id }) => {
    const { quantity, lowStock } = plants.find((plant) => plant.id === id);
    return [quantity, lowStock];
  });
  expect(flags).toEqual([[0, true], [4, true], [5, false], [6, false]]);
});

Then('no summary data should be returned', function () {
  expect(this.response.body).not.toHaveProperty('data');
});

Then('the dashboard sales and revenue should increase by that sale', async function () {
  const after = await apiTotals(this);
  expect(after.sales).toBe(this.totalsBefore.sales + 1);
  expect(after.revenue).toBe(money(this.totalsBefore.revenue + Number(this.sale.totalPrice)));
});

Then('the Sales list should contain that Admin sale', async function () {
  const sales = await adminList(this, `${SALES_ENDPOINT}?search=${encodeURIComponent(this.salePlant.name)}`);
  expect(sales).toHaveLength(1);
  expect(sales[0]).toMatchObject({ id: this.sale.id, customerType: 'ADMIN' });
});
