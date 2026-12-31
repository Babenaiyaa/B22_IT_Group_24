const assert = require('node:assert/strict');
const { Given, When, Then } = require('@cucumber/cucumber');
const { navigateAdmin, selectUserStatus } = require('../../support/app');
const { loginApi, allPages, findClient, setUserStatus } = require('../../support/api');

const USERS = '/api/admin/users';
const clientUsername = process.env.USER_USERNAME || process.env.CLIENT_USERNAME || 'user';

function bodyRows(page) {
  return page.locator('tbody tr');
}

function rowForUser(page, username) {
  return page.getByRole('row').filter({
    has: page.getByRole('cell', { name: username, exact: true })
  }).first();
}

async function adminAuth(world) {
  return world.adminAuth || (world.adminAuth = await loginApi(world.api, 'admin'));
}

Given('I am signed in as an administrator', async function () {
  await navigateAdmin(this.page, '/admin/dashboard');
});

When('I open the admin dashboard', async function () {
  await navigateAdmin(this.page, '/admin/dashboard');
});

Then('I should see the admin dashboard summary sections', async function () {
  for (const label of ['Categories', 'Plants', 'Sales', 'Client Users']) {
    await this.page.getByRole('heading', { name: label, exact: true }).first().waitFor();
  }
});

Then('I should see the admin dashboard metrics', async function () {
  const main = this.page.locator('main');
  for (const label of ['Main categories', 'Sub-categories', 'Total plants', 'Low stock', 'Total sales', 'Total revenue', 'Total', 'Active', 'Inactive']) {
    await main.getByText(label, { exact: true }).first().waitFor();
  }
});

When('I open active client user management', async function () {
  const auth = await adminAuth(this);
  const clients = await allPages(this.api, `${USERS}?status=ACTIVE`, auth.headers);
  assert.ok(clients.total > 0, 'The database must contain at least one active client.');
  await navigateAdmin(this.page, '/admin/users');
  await selectUserStatus(this.page, 'Active');
});

Then('the user table should contain the expected columns', async function () {
  const headers = (await this.page.getByRole('columnheader').allInnerTexts()).join(' ');
  for (const expected of ['Username', 'Full Name', 'Email', 'Registered Date', 'Status', 'Action']) {
    assert.match(headers, new RegExp(expected));
  }
});

Then('every visible user row should contain a status action', async function () {
  const rows = await bodyRows(this.page).all();
  assert.ok(rows.length > 0, 'Expected at least one visible user row.');
  for (const row of rows) assert.match(await row.innerText(), /Activate|Deactivate/i);
});

Given('an active client account exists', async function () {
  const auth = await adminAuth(this);
  const client = await findClient(this.api, auth.headers, clientUsername);
  this.client = client;
  this.originalStatus = client.status;
  await setUserStatus(this.api, auth.headers, client, 'ACTIVE');
});

When('I cancel deactivation for that client', async function () {
  const auth = await adminAuth(this);
  await navigateAdmin(this.page, '/admin/users');
  await selectUserStatus(this.page, 'Active');
  const row = rowForUser(this.page, clientUsername);
  await row.getByRole('button', { name: /^Deactivate(?:\s|$)/i }).click();
  const dialog = this.page.getByRole('dialog', { name: 'Deactivate user' });
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  this.currentClient = await findClient(this.api, auth.headers, clientUsername);
});

Then('the client should still be active', async function () {
  assert.equal(this.currentClient?.status, 'ACTIVE');
});
