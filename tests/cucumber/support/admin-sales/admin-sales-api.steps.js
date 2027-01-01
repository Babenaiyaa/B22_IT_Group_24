const assert = require('node:assert/strict');
const { Given, When, Then } = require('@cucumber/cucumber');
const { allPages } = require('../../../support/api');
const {
  SALES_ENDPOINT,
  PLANTS_ENDPOINT,
  getAdminAuth,
  getActiveClientAuth,
  createFixturePlant,
  getPlantById,
  createAdminSaleFixture,
  createClientPurchaseFixture,
  findUnusedId
} = require('../../../support/sales');

async function recordResponse(world, response) {
  world.lastResponse = response;
  const text = await response.text();
  world.lastRawText = text;
  try {
    world.lastBody = text ? JSON.parse(text) : {};
  } catch {
    world.lastBody = {};
  }
}

Given('I have an authenticated Admin API token', async function () {
  await getAdminAuth(this);
});

Given('I have an authenticated Client API token', async function () {
  await getActiveClientAuth(this);
});

Given('an in-stock fixture plant exists with stock {int}', async function (stock) {
  this.fixturePlant = await createFixturePlant(this, { prefix: 'ApiSale', price: 25.5, quantity: stock });
});

Given('an out-of-stock fixture plant exists with stock 0', async function () {
  this.fixturePlant = await createFixturePlant(this, { prefix: 'ApiOut', price: 15.0, quantity: 0 });
});

Given(
  'an Admin fixture sale exists on a fixture plant with initial stock {int} and quantity {int}',
  async function (initialStock, quantity) {
    this.fixturePlant = await createFixturePlant(this, { prefix: 'ApiDel', price: 30.0, quantity: initialStock });
    this.fixtureSale = await createAdminSaleFixture(this, this.fixturePlant.id, quantity);
  }
);

Given('Admin and Client fixture sales exist on a fixture plant', async function () {
  this.fixturePlant = await createFixturePlant(this, { prefix: 'ApiCust', price: 20.0, quantity: 6 });
  this.adminFixtureSale = await createAdminSaleFixture(this, this.fixturePlant.id, 1);
  this.clientFixtureSale = await createClientPurchaseFixture(this, this.fixturePlant.id, 1);
});

When('I send a POST sale request for that plant with quantity {float} as Admin', async function (quantity) {
  const auth = await getAdminAuth(this);
  const res = await this.api.post(SALES_ENDPOINT, {
    headers: auth.headers,
    data: { plantId: this.fixturePlant.id, quantity }
  });
  await recordResponse(this, res);
  if (res.status() === 201 && this.lastBody?.data?.id) {
    this.createdSales.push(this.lastBody.data.id);
  }
});

When('I send a POST sale request with an empty body as Admin', async function () {
  const auth = await getAdminAuth(this);
  const res = await this.api.post(SALES_ENDPOINT, { headers: auth.headers, data: {} });
  await recordResponse(this, res);
});

When('I send a POST sale request with a non-existent plantId and quantity {int} as Admin', async function (quantity) {
  const auth = await getAdminAuth(this);
  const nonexistentPlantId = await findUnusedId(this.api, auth.headers, PLANTS_ENDPOINT);
  const res = await this.api.post(SALES_ENDPOINT, {
    headers: auth.headers,
    data: { plantId: nonexistentPlantId, quantity }
  });
  await recordResponse(this, res);
});

When('I send a POST sale request for that plant with quantity {int} without a token', async function (quantity) {
  const res = await this.api.post(SALES_ENDPOINT, {
    data: { plantId: this.fixturePlant.id, quantity }
  });
  await recordResponse(this, res);
});

When('I send a POST sale request for that plant with quantity {int} using the Client token', async function (quantity) {
  const clientAuth = await getActiveClientAuth(this);
  const res = await this.api.post(SALES_ENDPOINT, {
    headers: clientAuth.headers,
    data: { plantId: this.fixturePlant.id, quantity }
  });
  await recordResponse(this, res);
});

When('I send GET {string} with no query parameters as Admin', async function (path) {
  const auth = await getAdminAuth(this);
  const res = await this.api.get(path, { headers: auth.headers });
  await recordResponse(this, res);
});

When('I send GET {string} as Admin', async function (path) {
  const auth = await getAdminAuth(this);
  const res = await this.api.get(path, { headers: auth.headers });
  await recordResponse(this, res);
});

When('I send a DELETE request for that sale as Admin', async function () {
  const auth = await getAdminAuth(this);
  const res = await this.api.delete(`${SALES_ENDPOINT}/${this.fixtureSale.id}`, { headers: auth.headers });
  await recordResponse(this, res);
});

When('I send a DELETE request for a non-existent sale ID as Admin', async function () {
  const auth = await getAdminAuth(this);
  const allSales = await allPages(this.api, SALES_ENDPOINT, auth.headers);
  const existingIds = new Set(allSales.items.map((sale) => sale.id));
  let missingId = 99999;
  while (existingIds.has(missingId)) missingId += 1;
  const res = await this.api.delete(`${SALES_ENDPOINT}/${missingId}`, { headers: auth.headers });
  await recordResponse(this, res);
});

Then('the API response status should be {int}', function (expectedStatus) {
  assert.equal(
    this.lastResponse.status(),
    expectedStatus,
    `Expected HTTP ${expectedStatus}, received ${this.lastResponse.status()}: ${this.lastRawText}`
  );
});

Then(
  'the API response status should be {int} for SRS customerType {string}',
  function (expectedStatus, paramValue) {
    assert.equal(
      this.lastResponse.status(),
      expectedStatus,
      `Expected HTTP ${expectedStatus} for SRS query customerType=${paramValue}, but received HTTP ${this.lastResponse.status()}: ${this.lastRawText}. (Live API rejects mixed-case "${paramValue}" and requires uppercase "ADMIN".)`
    );
  }
);

Then(
  'the sale creation response should contain success true, message {string}, quantity {int}, and customer {string}',
  function (message, quantity, customer) {
    assert.equal(this.lastBody.success, true);
    assert.equal(this.lastBody.message, message);
    assert.equal(this.lastBody.data?.plantId, this.fixturePlant.id);
    assert.equal(this.lastBody.data?.quantity, quantity);
    assert.equal(this.lastBody.data?.customer, customer);
  }
);

Then('the fixture plant stock should decrease from {int} to {int}', async function (_from, to) {
  const auth = await getAdminAuth(this);
  const updated = await getPlantById(this.api, auth.headers, this.fixturePlant.id);
  assert.equal(updated.quantity, to);
});

Then('the fixture plant stock should remain {int}', async function (expected) {
  const auth = await getAdminAuth(this);
  const current = await getPlantById(this.api, auth.headers, this.fixturePlant.id);
  assert.equal(current.quantity, expected);
});

Then('the fixture plant stock should be restored from {int} to {int}', async function (_from, to) {
  const auth = await getAdminAuth(this);
  const updated = await getPlantById(this.api, auth.headers, this.fixturePlant.id);
  assert.equal(updated.quantity, to);
});

Then('the API validation error should have message {string} and field errors:', function (message, dataTable) {
  assert.equal(this.lastBody.success, false);
  assert.equal(this.lastBody.message, message);
  for (const row of dataTable.hashes()) {
    assert.equal(
      this.lastBody.errors?.[row.field],
      row.message,
      `Expected errors.${row.field}="${row.message}", got ${JSON.stringify(this.lastBody.errors)}`
    );
  }
});

Then('the API response should have success false and message {string}', function (message) {
  assert.equal(this.lastBody.success, false);
  assert.equal(this.lastBody.message, message);
});

Then('the API response should have success true and message {string}', function (message) {
  assert.equal(this.lastBody.success, true);
  assert.equal(this.lastBody.message, message);
});

Then(
  'the sales list response should have message {string}, page {int}, size {int}, and non-empty content',
  function (message, page, size) {
    assert.equal(this.lastBody.success, true);
    assert.equal(this.lastBody.message, message);
    assert.equal(this.lastBody.data?.page, page);
    assert.equal(this.lastBody.data?.size, size);
    assert.ok(Array.isArray(this.lastBody.data?.content), 'Expected data.content to be an array');
    assert.ok(this.lastBody.data.content.length > 0, 'Expected non-empty sales content');
    assert.ok(this.lastBody.data.content.length <= size, `Expected at most ${size} records on page ${page}`);
  }
);

Then('all returned sales records should have customer {string}', function (expectedCustomer) {
  const content = this.lastBody.data?.content || [];
  assert.ok(content.length > 0, 'Expected at least one matching sale record');
  for (const sale of content) {
    assert.equal(sale.customer, expectedCustomer);
  }
});
