const assert = require('node:assert/strict');
const { Given, When, Then } = require('@cucumber/cucumber');
const { expect } = require('@playwright/test');
const { allPages, credentials, jsonResponse } = require('../../../support/api');
const {
  SALES_ENDPOINT,
  IN_STOCK_PLANTS_ENDPOINT,
  getAdminAuth,
  createFixturePlant,
  getPlantById,
  createAdminSaleFixture,
  createClientPurchaseFixture
} = require('../../../support/sales');

const money = (value) => Number(String(value).replace(/,/g, ''));

async function assertRedError(locator, expectedText) {
  await expect(locator).toBeVisible();
  await expect(locator).toHaveText(expectedText);
  const color = await locator.evaluate((el) => getComputedStyle(el).color);
  const rgb = color.match(/\d+/g)?.slice(0, 3).map(Number);
  assert.ok(rgb && rgb[0] > rgb[1] && rgb[0] > rgb[2], `Expected red error text color, got ${color}`);
}

async function openSalesListAndWait(page) {
  const waitList = page.waitForResponse(
    (res) => res.url().includes('/api/admin/sales') && res.request().method() === 'GET'
  );
  await page.goto('/admin/sales');
  await waitList;
  await expect(page.getByTestId('page-title')).toHaveText('Sales');
}

async function openSellPlantAndWait(page) {
  const waitPlants = page.waitForResponse(
    (res) => res.url().includes(IN_STOCK_PLANTS_ENDPOINT) && res.request().method() === 'GET'
  );
  await page.goto('/admin/sales/new');
  await waitPlants;
  await expect(page.getByTestId('page-title')).toHaveText('Sell Plant');
}

Given('a UI fixture plant exists with prefix {string} and stock {int} and price {float}', async function (prefix, stock, price) {
  this.uiFixturePlant = await createFixturePlant(this, { prefix, price, quantity: stock });
});

Given(
  'dropdown fixture plants exist with Bonsai stock {int}, Monstera stock {int}, and Fern stock {int}',
  async function (bonsaiStock, monsteraStock, fernStock) {
    this.bonsaiPlant = await createFixturePlant(this, { prefix: 'Bonsai', price: 15.0, quantity: bonsaiStock });
    this.monsteraPlant = await createFixturePlant(this, { prefix: 'Monstera', price: 25.0, quantity: monsteraStock });
    this.fernPlant = await createFixturePlant(this, { prefix: 'Fern', price: 10.0, quantity: fernStock });
  }
);

Given(
  'an Admin UI fixture sale exists with initial stock {int} and sale quantity {int}',
  async function (initialStock, saleQty) {
    this.uiFixturePlant = await createFixturePlant(this, { prefix: 'UiDel', price: 20.0, quantity: initialStock });
    this.uiFixtureSale = await createAdminSaleFixture(this, this.uiFixturePlant.id, saleQty);
  }
);

Given('Admin and Client UI fixture sales exist for customer type filtering', async function () {
  this.uiFixturePlant = await createFixturePlant(this, { prefix: 'UiType', price: 22.0, quantity: 6 });
  this.uiAdminSale = await createAdminSaleFixture(this, this.uiFixturePlant.id, 1);
  this.uiClientSale = await createClientPurchaseFixture(this, this.uiFixturePlant.id, 1);
});

Given('searchable Admin {string} and Client {string} UI fixture sales exist', async function (adminPrefix, clientPrefix) {
  this.fiddlePlant = await createFixturePlant(this, { prefix: adminPrefix, price: 30.0, quantity: 5 });
  this.snakePlant = await createFixturePlant(this, { prefix: clientPrefix, price: 40.0, quantity: 5 });
  this.uiAdminSale = await createAdminSaleFixture(this, this.fiddlePlant.id, 1);
  this.uiClientSale = await createClientPurchaseFixture(this, this.snakePlant.id, 1);
});

Given('multiple UI fixture sales exist with different dates and total prices', async function () {
  this.sortPlantLow = await createFixturePlant(this, { prefix: 'SortLo', price: 11.0, quantity: 5 });
  this.sortPlantHigh = await createFixturePlant(this, { prefix: 'SortHi', price: 99.0, quantity: 5 });
  await createAdminSaleFixture(this, this.sortPlantLow.id, 1);
  await new Promise((resolve) => setTimeout(resolve, 120));
  await createAdminSaleFixture(this, this.sortPlantHigh.id, 1);
});

When('I open the Sell Plant page', async function () {
  await openSellPlantAndWait(this.page);
});

When('I open the Admin Sales list', async function () {
  await openSalesListAndWait(this.page);
});

When('I select the UI fixture plant and enter quantity {string} and click Sell', async function (qty) {
  await this.page.getByTestId('sell-plant-select').selectOption(String(this.uiFixturePlant.id));
  await this.page.getByTestId('sell-quantity').fill(qty);
  await this.page.getByTestId('sell-submit').click();
});

When('I select the UI fixture plant and enter quantity {string} and click Cancel', async function (qty) {
  await this.page.getByTestId('sell-plant-select').selectOption(String(this.uiFixturePlant.id));
  await this.page.getByTestId('sell-quantity').fill(qty);
  await Promise.all([
    this.page.waitForURL(/\/admin\/sales$/),
    this.page.getByTestId('sell-cancel').click()
  ]);
});

When('I click Delete on that fixture sale row and confirm deletion', async function () {
  const row = this.page.locator(`#sales-body tr[data-id="${this.uiFixtureSale.id}"]`);
  await expect(row).toBeVisible();
  await row.locator('button.btn-delete').click();
  const dialog = this.page.getByTestId('confirm-dialog');
  await expect(dialog).toBeVisible();
  await expect(this.page.getByTestId('confirm-message')).toContainText(this.uiFixturePlant.name);
  await Promise.all([
    this.page.waitForResponse((res) => res.url().includes(`${SALES_ENDPOINT}/${this.uiFixtureSale.id}`) && res.request().method() === 'DELETE'),
    this.page.getByTestId('confirm-ok').click()
  ]);
  await expect(dialog).toBeHidden();
});

When('I click Delete on that fixture sale row and cancel deletion', async function () {
  const row = this.page.locator(`#sales-body tr[data-id="${this.uiFixtureSale.id}"]`);
  await expect(row).toBeVisible();
  await row.locator('button.btn-delete').click();
  const dialog = this.page.getByTestId('confirm-dialog');
  await expect(dialog).toBeVisible();
  await this.page.getByTestId('confirm-cancel').click();
  await expect(dialog).toBeHidden();
});

When('I filter by Sold from {string} and Sold to {string}', async function (fromDate, toDate) {
  let apiCalled = false;
  const listener = (req) => {
    if (req.url().includes('/api/admin/sales') && req.method() === 'GET') {
      apiCalled = true;
    }
  };
  this.page.on('request', listener);
  try {
    await this.page.getByTestId('sale-sold-from').fill(fromDate);
    await this.page.getByTestId('sale-sold-to').fill(toDate);
    await this.page.getByTestId('sale-search-button').click();
    await this.page.waitForTimeout(200);
    this.dateFilterApiCalled = apiCalled;
  } finally {
    this.page.off('request', listener);
  }
});

When('I click the Total price header once', async function () {
  await Promise.all([
    this.page.waitForResponse((res) => res.url().includes('sortBy=totalPrice') && res.url().includes('sortDir=asc')),
    this.page.locator('#sales-table th[data-sort="totalPrice"] button').click()
  ]);
});

When('I click the Total price header again', async function () {
  await Promise.all([
    this.page.waitForResponse((res) => res.url().includes('sortBy=totalPrice') && res.url().includes('sortDir=desc')),
    this.page.locator('#sales-table th[data-sort="totalPrice"] button').click()
  ]);
});

When('I view the empty sales state safely', async function () {
  const auth = await getAdminAuth(this);
  const existing = await allPages(this.api, SALES_ENDPOINT, auth.headers);
  if (existing.total > 0) {
    // DB already contains sales records; avoid deleting existing records by filtering to zero matches.
    await this.page.getByTestId('sale-search').fill(`NO_MATCHING_SALE_${Date.now()}`);
    await Promise.all([
      this.page.waitForResponse((res) => res.url().includes('/api/admin/sales') && res.request().method() === 'GET'),
      this.page.getByTestId('sale-search-button').click()
    ]);
  }
});

When('I log out from Admin and navigate directly to {string} as Guest', async function (targetPath) {
  await Promise.all([
    this.page.waitForURL(/\/admin\/login$/),
    this.page.getByTestId('nav-logout').click()
  ]);
  await this.page.goto(targetPath);
});

Then('I should be redirected to the Admin Sales list with alert {string}', async function (expectedMessage) {
  await expect(this.page).toHaveURL(/\/admin\/sales$/);
  await expect(this.page.getByTestId('page-alert')).toContainText(expectedMessage);
});

Then('I should be redirected to the Admin Sales list', async function () {
  await expect(this.page).toHaveURL(/\/admin\/sales$/);
});

Then('a sale row for that UI fixture plant should appear with customer {string}', async function (expectedCustomer) {
  const row = this.page.locator('#sales-body tr').filter({ hasText: this.uiFixturePlant.name }).first();
  await expect(row).toBeVisible();
  await expect(row.locator('.sale-customer')).toHaveText(expectedCustomer);
});

Then('the UI fixture plant stock should now be {int}', async function (expectedStock) {
  const auth = await getAdminAuth(this);
  const current = await getPlantById(this.api, auth.headers, this.uiFixturePlant.id);
  assert.equal(current.quantity, expectedStock);
});

Then('the UI fixture plant stock should remain {int}', async function (expectedStock) {
  const auth = await getAdminAuth(this);
  const current = await getPlantById(this.api, auth.headers, this.uiFixturePlant.id);
  assert.equal(current.quantity, expectedStock);
});

Then(
  'the Sell Plant dropdown should list only in-stock plants sorted alphabetically with stock labels',
  async function () {
    const auth = await getAdminAuth(this);
    const inStock = await jsonResponse(
      await this.api.get(IN_STOCK_PLANTS_ENDPOINT, { headers: auth.headers }),
      200,
      'in-stock plants'
    );
    const optionTexts = await this.page
      .locator('[data-testid="sell-plant-select"] option:not([value=""])')
      .allInnerTexts();
    assert.deepEqual(
      optionTexts,
      inStock.data.map((plant) => plant.label)
    );
    for (const text of optionTexts) {
      assert.match(text, /^.+ \(Stock: [1-9]\d*\)$/);
    }
    const names = inStock.data.map((plant) => plant.name);
    const sorted = [...names].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
    assert.deepEqual(names, sorted);
  }
);

Then('the dropdown should show Bonsai before Monstera and exclude Fern', async function () {
  const optionTexts = await this.page
    .locator('[data-testid="sell-plant-select"] option:not([value=""])')
    .allInnerTexts();
  const bonsaiIndex = optionTexts.indexOf(`${this.bonsaiPlant.name} (Stock: 2)`);
  const monsteraIndex = optionTexts.indexOf(`${this.monsteraPlant.name} (Stock: 5)`);
  assert.ok(bonsaiIndex !== -1, `Expected ${this.bonsaiPlant.name} (Stock: 2) in dropdown`);
  assert.ok(monsteraIndex !== -1, `Expected ${this.monsteraPlant.name} (Stock: 5) in dropdown`);
  assert.ok(bonsaiIndex < monsteraIndex, 'Expected Bonsai option before Monstera option');
  assert.ok(
    !optionTexts.some((text) => text.includes(this.fernPlant.name)),
    `Expected out-of-stock ${this.fernPlant.name} to be excluded`
  );
});

Then('I should remain on the Sell Plant page with red quantity error {string}', async function (expectedMessage) {
  await expect(this.page).toHaveURL(/\/admin\/sales\/new$/);
  await expect(this.page.getByTestId('sell-quantity')).toHaveClass(/is-invalid/);
  await assertRedError(this.page.getByTestId('sell-quantity-error'), expectedMessage);
});

Then('no sale should be recorded for that UI fixture plant and stock should remain {int}', async function (expectedStock) {
  const auth = await getAdminAuth(this);
  const current = await getPlantById(this.api, auth.headers, this.uiFixturePlant.id);
  assert.equal(current.quantity, expectedStock);
  const sales = await allPages(this.api, `${SALES_ENDPOINT}?search=${encodeURIComponent(this.uiFixturePlant.name)}`, auth.headers);
  const matches = sales.items.filter((sale) => sale.plantId === this.uiFixturePlant.id);
  assert.equal(matches.length, 0, 'Expected zero sales recorded for fixture plant');
});

Then('the UI fixture plant should no longer appear in the Sell Plant dropdown', async function () {
  const optionTexts = await this.page
    .locator('[data-testid="sell-plant-select"] option:not([value=""])')
    .allInnerTexts();
  assert.ok(
    !optionTexts.some((text) => text.includes(this.uiFixturePlant.name)),
    `Expected sold-out plant ${this.uiFixturePlant.name} to be absent from dropdown`
  );
});

Then('the Admin Sales list should show alert {string}', async function (expectedMessage) {
  await expect(this.page.getByTestId('page-alert')).toContainText(expectedMessage);
});

Then('that fixture sale row should be removed from the table', async function () {
  await expect(this.page.locator(`#sales-body tr[data-id="${this.uiFixtureSale.id}"]`)).toHaveCount(0);
});

Then('the confirmation dialog should close and the fixture sale row should remain in the table', async function () {
  await expect(this.page.getByTestId('confirm-dialog')).toBeHidden();
  await expect(this.page.locator(`#sales-body tr[data-id="${this.uiFixtureSale.id}"]`)).toBeVisible();
});

Then('no deletion alert should be shown and the UI fixture plant stock should remain {int}', async function (expectedStock) {
  await expect(this.page.getByTestId('page-alert')).toBeEmpty();
  const auth = await getAdminAuth(this);
  const current = await getPlantById(this.api, auth.headers, this.uiFixturePlant.id);
  assert.equal(current.quantity, expectedStock);
});

Then(
  'filtering Customer Type by {string} should show only Admin-created sales including the Admin fixture sale',
  async function (label) {
    await Promise.all([
      this.page.waitForResponse((res) => res.url().includes('customerType=ADMIN')),
      this.page.getByTestId('sale-customer-type').selectOption({ label })
    ]);
    await expect(this.page.locator(`#sales-body tr[data-id="${this.uiAdminSale.id}"]`)).toBeVisible();
    await expect(this.page.locator(`#sales-body tr[data-id="${this.uiClientSale.id}"]`)).toHaveCount(0);
    const customers = await this.page.locator('#sales-body td.sale-customer').allInnerTexts();
    assert.ok(customers.length > 0);
    for (const c of customers) assert.equal(c.trim(), 'Admin');
  }
);

Then(
  'filtering Customer Type by {string} should show only Client purchases including the Client fixture sale',
  async function (label) {
    const clientUsername = credentials('client').username;
    await Promise.all([
      this.page.waitForResponse((res) => res.url().includes('customerType=CLIENT')),
      this.page.getByTestId('sale-customer-type').selectOption({ label })
    ]);
    await expect(this.page.locator(`#sales-body tr[data-id="${this.uiClientSale.id}"]`)).toBeVisible();
    await expect(this.page.locator(`#sales-body tr[data-id="${this.uiAdminSale.id}"]`)).toHaveCount(0);
    const adminBadges = await this.page.locator('#sales-body td.sale-customer .customer-admin').count();
    assert.equal(adminBadges, 0, 'Expected no Admin badges when Client filter is selected');
    await expect(this.page.locator(`#sales-body tr[data-id="${this.uiClientSale.id}"] td.sale-customer`)).toHaveText(clientUsername);
  }
);

Then('filtering Customer Type by {string} should show both Admin and Client fixture sales', async function (label) {
  await Promise.all([
    this.page.waitForResponse((res) => res.url().includes('/api/admin/sales')),
    this.page.getByTestId('sale-customer-type').selectOption({ label })
  ]);
  await expect(this.page.locator(`#sales-body tr[data-id="${this.uiAdminSale.id}"]`)).toBeVisible();
  await expect(this.page.locator(`#sales-body tr[data-id="${this.uiClientSale.id}"]`)).toBeVisible();
});

Then('searching sales by {string} should match the Fiddle sale case-insensitively', async function (query) {
  await this.page.getByTestId('sale-search').fill(query);
  await Promise.all([
    this.page.waitForResponse((res) => res.url().includes('/api/admin/sales')),
    this.page.getByTestId('sale-search-button').click()
  ]);
  await expect(this.page.locator(`#sales-body tr[data-id="${this.uiAdminSale.id}"]`)).toBeVisible();
  await expect(this.page.locator(`#sales-body tr[data-id="${this.uiClientSale.id}"]`)).toHaveCount(0);
  const rows = await this.page.locator('#sales-body tr').all();
  for (const row of rows) {
    const plantText = await row.locator('.sale-plant').innerText();
    const customerText = await row.locator('.sale-customer').innerText();
    assert.ok(`${plantText} ${customerText}`.toLowerCase().includes(query.toLowerCase()));
  }
});

Then(
  'searching sales by uppercase client username fragment should match the Client sale case-insensitively',
  async function () {
    const clientUsername = credentials('client').username;
    const fragment = clientUsername.slice(0, Math.min(3, clientUsername.length)).toUpperCase();
    await this.page.getByTestId('sale-search').fill(fragment);
    await Promise.all([
      this.page.waitForResponse((res) => res.url().includes('/api/admin/sales')),
      this.page.getByTestId('sale-search-button').click()
    ]);
    await expect(this.page.locator(`#sales-body tr[data-id="${this.uiClientSale.id}"]`)).toBeVisible();
    await expect(this.page.locator(`#sales-body tr[data-id="${this.uiAdminSale.id}"]`)).toHaveCount(0);
    const rows = await this.page.locator('#sales-body tr').all();
    for (const row of rows) {
      const plantText = await row.locator('.sale-plant').innerText();
      const customerText = await row.locator('.sale-customer').innerText();
      assert.ok(`${plantText} ${customerText}`.toLowerCase().includes(fragment.toLowerCase()));
    }
  }
);

Then('searching sales by {string} should return only Admin-created sales', async function (query) {
  await this.page.getByTestId('sale-search').fill(query);
  await Promise.all([
    this.page.waitForResponse((res) => res.url().includes('/api/admin/sales')),
    this.page.getByTestId('sale-search-button').click()
  ]);
  await expect(this.page.locator(`#sales-body tr[data-id="${this.uiAdminSale.id}"]`)).toBeVisible();
  await expect(this.page.locator(`#sales-body tr[data-id="${this.uiClientSale.id}"]`)).toHaveCount(0);
  const customers = await this.page.locator('#sales-body td.sale-customer').allInnerTexts();
  assert.ok(customers.length > 0);
  for (const c of customers) assert.equal(c.trim(), 'Admin');
});

Then('sales filtering should be blocked with Sold to validation error', async function () {
  assert.equal(this.dateFilterApiCalled, false, 'Expected filtering API call to be blocked for invalid date range');
  await expect(this.page.getByTestId('sale-sold-to')).toHaveClass(/is-invalid/);
  // Live UI displays '"Sold to" must be on or after "Sold from"' under the Sold to field.
  await assertRedError(this.page.getByTestId('sale-sold-to-error'), '"Sold to" must be on or after "Sold from"');
});

Then('the table should initially be sorted by Sold date descending', async function () {
  await expect(this.page.locator('#sales-table th[data-sort="soldDate"]')).toHaveAttribute('aria-sort', 'descending');
  const timestamps = await this.page
    .locator('#sales-body td.sale-date')
    .evaluateAll((cells) => cells.map((c) => Date.parse(c.getAttribute('title') || '')));
  assert.ok(timestamps.length >= 2);
  for (let i = 1; i < timestamps.length; i += 1) {
    assert.ok(timestamps[i - 1] >= timestamps[i], `Expected Sold date descending order, got ${timestamps}`);
  }
});

Then('the table should be sorted by Total price ascending', async function () {
  await expect(this.page.locator('#sales-table th[data-sort="totalPrice"]')).toHaveAttribute('aria-sort', 'ascending');
  const totals = (await this.page.locator('#sales-body td.sale-total').allInnerTexts()).map(money);
  assert.ok(totals.length >= 2);
  for (let i = 1; i < totals.length; i += 1) {
    assert.ok(totals[i - 1] <= totals[i], `Expected Total price ascending order, got ${totals}`);
  }
});

Then('the table should be sorted by Total price descending', async function () {
  await expect(this.page.locator('#sales-table th[data-sort="totalPrice"]')).toHaveAttribute('aria-sort', 'descending');
  const totals = (await this.page.locator('#sales-body td.sale-total').allInnerTexts()).map(money);
  assert.ok(totals.length >= 2);
  for (let i = 1; i < totals.length; i += 1) {
    assert.ok(totals[i - 1] >= totals[i], `Expected Total price descending order, got ${totals}`);
  }
});

Then('the sales table should display {string}', async function (expectedMessage) {
  await expect(this.page.getByTestId('sales-empty')).toHaveText(expectedMessage);
});

Then('I should be immediately redirected to the Admin login page', async function () {
  await expect(this.page).toHaveURL(/\/admin\/login$/);
});
