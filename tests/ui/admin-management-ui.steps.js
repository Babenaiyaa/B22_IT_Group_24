// UI steps for the User Management and Admin Dashboard scenarios (student 225060T).
// Account, purchase and fixture setup steps are shared with admin-management-api.steps.js.
const { Given, When, Then } = require('@cucumber/cucumber');
const { expect } = require('@playwright/test');
const { navigateAdmin, login, ADMIN_USERNAME } = require('../support/app');
const {
  USERS, clientUsername, money, usersWithStatus, allClients, getMainClient, expectedTotals, expectNewestFirst
} = require('../support/admin-management');

// ---------- Helpers ----------

const userRows = (page) => page.locator('#users-body tr[data-id]');
const clientRow = (page) => userRows(page).filter({
  has: page.locator('.user-username').getByText(clientUsername, { exact: true })
});
const action = (page, name) => clientRow(page).getByRole('button', { name: `${name} ${clientUsername}`, exact: true });
const usernames = (users) => users.map((user) => user.username);

/** Run an action that reloads the user list; wait until the table shows that response. */
async function loadUsers(world, act) {
  const { page } = world;
  const loaded = page.waitForResponse((r) => new URL(r.url()).pathname === USERS && r.request().method() === 'GET');
  await act();
  const response = await loaded;
  expect(response.status(), 'user list request').toBe(200);
  world.listed = (await response.json()).data.content;
  await expect(userRows(page).locator('.user-username')).toHaveText(usernames(world.listed));
  return world.listed;
}

async function filterUsers(world, { status, search }) {
  const { page } = world;
  if (search !== undefined) await page.getByTestId('user-search').fill(search);
  // Changing the status submits the form by itself.
  if (status) await loadUsers(world, () => page.getByTestId('user-status-filter').selectOption({ label: status }));
  return loadUsers(world, () => page.getByTestId('user-search-button').click());
}

/** Every user of the current filter, across all pages of the table. */
async function listedOnAllPages(world) {
  const users = [...world.listed];
  const next = world.page.getByRole('button', { name: 'Next page' });
  while (await next.count() && await next.isEnabled()) {
    users.push(...await loadUsers(world, () => next.click()));
  }
  return users;
}

async function expectExactlyStatus(world, status) {
  const expected = usernames(await usersWithStatus(world, status)).sort();
  expect(expected.length).toBeGreaterThan(0);
  expect(usernames(await listedOnAllPages(world)).sort()).toEqual(expected);
}

async function badgeColour(page, label) {
  const badge = clientRow(page).locator('.user-status .badge');
  await expect(badge).toHaveText(label);
  return badge.evaluate((el) => getComputedStyle(el).backgroundColor.match(/\d+/g).slice(0, 3).map(Number));
}

const TILES = {
  mainCategories: 'main-categories',
  subCategories: 'sub-categories',
  plants: 'total-plants',
  lowStock: 'low-stock',
  sales: 'total-sales',
  revenue: 'total-revenue',
  users: 'total-users',
  active: 'active-users',
  inactive: 'inactive-users'
};

async function displayedTotals(page) {
  const totals = {};
  for (const [name, id] of Object.entries(TILES)) {
    const tile = page.getByTestId(`dashboard-${id}`);
    await expect(tile).toHaveText(/\d/);
    totals[name] = money((await tile.innerText()).replace(/[^\d.-]/g, ''));
  }
  return totals;
}

// ---------- User Management ----------

Given('I am signed in as an administrator', async function () {
  await navigateAdmin(this.page, '/admin/dashboard');
});

Given('the test Client has My Purchases open in another browser', async function () {
  const context = await this.context.browser().newContext({ baseURL: this.baseURL });
  this.extraContexts.push(context);
  this.clientPage = await context.newPage();
  await login(this.clientPage, 'client');
  await this.clientPage.goto('/client/purchases');
  await expect(this.clientPage.getByText(this.purchase.plantName, { exact: true })).toBeVisible();
});

When('I open the Users page', async function () {
  await loadUsers(this, () => this.page.goto('/admin/users'));
});

When('I filter the users by {string} and search for the test Client', async function (status) {
  await filterUsers(this, { status, search: clientUsername });
  await expect(clientRow(this.page)).toHaveCount(1);
});

When('I search the users for a name that does not exist', async function () {
  await filterUsers(this, { search: `no-match-${Date.now()}` });
});

When('I clear the user search', async function () {
  await filterUsers(this, { search: '' });
});

When('I click Deactivate for the test Client', async function () {
  await action(this.page, 'Deactivate').click();
});

When('I click Activate for the test Client', async function () {
  await action(this.page, 'Activate').click();
});

When('I confirm the deactivation', async function () {
  await this.page.getByTestId('confirm-ok').click();
});

When('I cancel the deactivation', async function () {
  // Give a wrongly sent status change time to appear and finish, so the saved status is read after it.
  const statusChange = this.page.waitForResponse((r) => r.request().method() === 'PATCH', { timeout: 3000 })
    .catch(() => null);
  await this.page.getByTestId('confirm-cancel').click();
  await expect(this.page.getByTestId('confirm-dialog')).toBeHidden();
  await statusChange;
});

When('I go to the next page of users', async function () {
  this.firstPage = usernames(this.listed);
  await loadUsers(this, () => this.page.getByRole('button', { name: 'Next page' }).click());
});

Then('the user table should contain the expected columns', async function () {
  await expect(this.page.getByTestId('users-table').getByRole('columnheader'))
    .toContainText(['Username', 'Full Name', 'Email', 'Registered Date', 'Status', 'Action']);
});

Then('every listed user should be a Client with complete details and a status action', async function () {
  const clients = usernames(await allClients(this));
  const rows = await userRows(this.page).all();
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
    const cells = (await row.getByRole('cell').allInnerTexts()).map((text) => text.trim());
    expect(cells).toHaveLength(6);
    expect(cells.every(Boolean), cells.join(' | ')).toBe(true);
    expect(clients).toContain(cells[0]);
    expect(cells[0]).not.toBe(ADMIN_USERNAME);
    expect(cells[5]).toBe(cells[4] === 'Active' ? 'Deactivate' : 'Activate');
  }
});

Then('the user page navigation should be visible', async function () {
  await expect(this.page.getByRole('navigation', { name: 'User pages' })).toBeVisible();
});

Then('the listed users should be sorted by registered date, newest first', function () {
  expect(this.listed.length).toBeGreaterThan(0);
  expectNewestFirst(this.listed);
});

Then('the test Client should have a green {string} badge', async function (label) {
  const [red, green, blue] = await badgeColour(this.page, label);
  expect(green).toBeGreaterThan(Math.max(red, blue));
});

Then('the test Client should have a grey {string} badge', async function (label) {
  const colour = await badgeColour(this.page, label);
  expect(Math.max(...colour) - Math.min(...colour)).toBeLessThan(35);
});

Then('I should see the empty user list message {string}', async function (message) {
  await expect(this.page.getByTestId('users-empty')).toHaveText(message);
});

Then('searching users by part of the username or email in upper case should list only matches', async function () {
  const { username, email } = await getMainClient(this);
  const terms = [
    process.env.USER_SEARCH_USERNAME || username.slice(0, 3),
    process.env.USER_SEARCH_EMAIL || email.split('@')[0]
  ];
  for (const term of terms) {
    await filterUsers(this, { search: term.toUpperCase() });
    const users = await listedOnAllPages(this);
    expect(usernames(users)).toContain(username);
    for (const user of users) expect(`${user.username} ${user.email}`.toLowerCase()).toContain(term.toLowerCase());
  }
});

Then('filtering the users by {string} should list exactly the {string} Clients', async function (label, status) {
  await filterUsers(this, { status: label, search: '' });
  await expectExactlyStatus(this, status);
});

Then('filtering the users by {string} should list Clients of both statuses', async function (label) {
  await filterUsers(this, { status: label, search: '' });
  const users = await listedOnAllPages(this);
  expect(usernames(users).sort()).toEqual(usernames(await allClients(this)).sort());
  expect(new Set(users.map((user) => user.status))).toEqual(new Set(['ACTIVE', 'INACTIVE']));
});

Then('every listed user should match the search and be {string}', async function (label) {
  const rows = await userRows(this.page).all();
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
    await expect(row).toContainText(new RegExp(clientUsername, 'i'));
    await expect(row.locator('.user-status')).toHaveText(label);
  }
});

Then('the list should show exactly the {string} Clients', async function (status) {
  await expectExactlyStatus(this, status);
});

Then('the deactivation prompt should name the test Client', async function () {
  await expect(this.page.getByTestId('confirm-message'))
    .toHaveText(`Are you sure you want to deactivate ${clientUsername}?`);
});

Then('no confirmation prompt should appear', async function () {
  await expect(this.page.getByRole('dialog')).toHaveCount(0);
});

Then('the Users page should show the message {string}', async function (message) {
  await expect(this.page.getByTestId('page-alert')).toContainText(message);
});

Then('the saved Client status should still be {string}', async function (status) {
  expect((await getMainClient(this)).status, 'Cancel must not change the account').toBe(status);
});

Then('the test Client should offer the {string} action', async function (name) {
  await expect(action(this.page, name)).toBeVisible();
});

Then('the test Client should still offer the {string} action after a refresh', async function (name) {
  await loadUsers(this, () => this.page.reload());
  await expect(action(this.page, name)).toBeVisible();
});

Then("the Client's browser should be sent to login with {string}", async function (message) {
  await this.clientPage.goto('/client/purchases');
  await expect(this.clientPage).toHaveURL(/\/client\/login(?:\?|$)/);
  await expect(this.clientPage.getByText(message, { exact: true })).toBeVisible();
});

Then('the inactive Client should still be able to browse the plant catalog', async function () {
  await this.clientPage.goto('/client/plants');
  await expect(this.clientPage).toHaveURL(/\/client\/plants$/);
  await expect(this.clientPage.locator('.plant-card').first()).toBeVisible();
});

Then('the Client should be able to log in again and see the earlier purchase', async function () {
  await login(this.clientPage, 'client');
  await this.clientPage.getByRole('link', { name: /my purchases/i }).click();
  await expect(this.clientPage.getByRole('heading', { name: /my purchases/i })).toBeVisible();
  await expect(this.clientPage.getByText(this.purchase.plantName, { exact: true })).toBeVisible();
});

Then('the second page should list different users from the first', function () {
  const second = usernames(this.listed);
  expect(second.length).toBeGreaterThan(0);
  expect(second.filter((name) => this.firstPage.includes(name))).toEqual([]);
});

Then('going back should show the first page again', async function () {
  await loadUsers(this, () => this.page.getByRole('button', { name: 'Previous page' }).click());
  expect(usernames(this.listed)).toEqual(this.firstPage);
});

Then('the test Client row should be the same after a browser refresh', async function () {
  const before = await clientRow(this.page).innerText();
  await loadUsers(this, () => this.page.reload());
  await expect(clientRow(this.page)).toHaveCount(1);
  expect(await clientRow(this.page).innerText()).toBe(before);
});

// ---------- Dashboard ----------

When('I open the admin dashboard', async function () {
  await this.page.goto('/admin/dashboard');
});

When('I note the displayed dashboard values', async function () {
  this.noted = await displayedTotals(this.page);
});

Then('I should see the admin dashboard summary sections', async function () {
  for (const label of ['Categories', 'Plants', 'Sales', 'Client Users']) {
    await expect(this.page.locator('main').getByRole('heading', { name: label, exact: true })).toBeVisible();
  }
});

Then('I should see the admin dashboard metrics', async function () {
  for (const label of ['Main categories', 'Sub-categories', 'Total plants', 'Low stock', 'Total sales',
    'Total revenue', 'Total', 'Active', 'Inactive']) {
    await expect(this.page.locator('main').getByText(label, { exact: true })).toBeVisible();
  }
  await displayedTotals(this.page);
});

Then('the dashboard should match the saved records for {string}', async function (list) {
  const expected = await expectedTotals(this);
  const shown = await displayedTotals(this.page);
  for (const name of list.split(', ')) {
    expect(expected, `unknown total ${name}`).toHaveProperty(name);
    expect(shown[name], name).toBe(expected[name]);
  }
});

Then('the revenue should be shown with two decimal places', async function () {
  await expect(this.page.getByTestId('dashboard-total-revenue')).toHaveText(/\d\.\d{2}$/);
});

Then('the displayed sales should increase by {int} and the revenue by {float}', async function (count, amount) {
  const shown = await displayedTotals(this.page);
  expect(shown.sales).toBe(this.noted.sales + count);
  expect(shown.revenue).toBe(money(this.noted.revenue + amount));
});

Then('one Client should have moved from Active to Inactive', async function () {
  const { users, active, inactive } = this.noted;
  expect(await displayedTotals(this.page))
    .toMatchObject({ users, active: active - 1, inactive: inactive + 1 });
});

Then('the displayed Client counts should be back to the noted values', async function () {
  const { users, active, inactive } = this.noted;
  expect(await displayedTotals(this.page)).toMatchObject({ users, active, inactive });
});
