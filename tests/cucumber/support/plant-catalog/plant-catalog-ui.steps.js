const assert = require('node:assert/strict');
const { Given, When, Then } = require('@cucumber/cucumber');
const { expect } = require('@playwright/test');
const {
  PUBLIC_PLANTS_ENDPOINT,
  createFixtureCategory,
  createFixturePlant,
  ensureExactNamedPlant,
  ensureMinimumPlants,
  getActiveClientCredentials
} = require('../../../support/catalog');

const money = (value) => Number(String(value).replace(/,/g, ''));

async function openCatalogAndWait(page) {
  const waitCatalog = page.waitForResponse(
    (res) => res.url().includes(PUBLIC_PLANTS_ENDPOINT) && res.request().method() === 'GET'
  );
  await page.goto('/client/plants');
  await waitCatalog;
  await expect(page.getByTestId('page-title')).toHaveText('Plant Catalog');
}

async function locatePlantCard(page, plant) {
  const card = page.locator(`.plant-card[data-id="${plant.id}"]`);
  if ((await card.count()) === 0) {
    await page.getByTestId('catalog-search').fill(plant.name);
    await Promise.all([
      page.waitForResponse((res) => res.url().includes(PUBLIC_PLANTS_ENDPOINT) && res.request().method() === 'GET'),
      page.getByTestId('catalog-search-button').click()
    ]);
  }
  await expect(card).toBeVisible();
  return card;
}

async function getBadgeRgb(locator) {
  return locator.evaluate((el) => {
    const bg = getComputedStyle(el).backgroundColor;
    const match = bg.match(/\d+/g);
    return match ? match.slice(0, 3).map(Number) : [0, 0, 0];
  });
}

Given('at least {int} plants exist in the catalog for UI testing', async function (minCount) {
  await ensureMinimumPlants(this, minCount);
});

Given('an active Client logs in through the Client Login page', async function () {
  const creds = await getActiveClientCredentials(this);
  this.loggedInClientCreds = creds;
  await this.page.goto('/client/login');
  await this.page.getByLabel('Username').fill(creds.username);
  await this.page.getByLabel('Password').fill(creds.password);
  await Promise.all([
    this.page.waitForURL(/\/client\/plants$/),
    this.page.getByRole('button', { name: 'Login' }).click()
  ]);
});

Given('the plant {string} exists for UI catalog testing', async function (plantName) {
  await ensureExactNamedPlant(this, plantName, { price: 150.0, quantity: 5 });
});

Given('UI catalog plants named {string} and {string} exist', async function (firstName, secondName) {
  await ensureExactNamedPlant(this, firstName, { price: 12.0, quantity: 5 });
  await ensureExactNamedPlant(this, secondName, { price: 14.0, quantity: 5 });
});

Given('a UI fixture main category with two sub-categories and plants in each exists', async function () {
  this.uiMainCategory = await createFixtureCategory(this, { prefix: 'UiMn', parentId: null });
  this.uiSubCategoryA = await createFixtureCategory(this, { prefix: 'UiSA', parentId: this.uiMainCategory.id });
  this.uiSubCategoryB = await createFixtureCategory(this, { prefix: 'UiSB', parentId: this.uiMainCategory.id });
  this.uiPlantSubA = await createFixturePlant(this, {
    prefix: 'UiSubA',
    categoryId: this.uiSubCategoryA.id,
    price: 16.0,
    quantity: 5
  });
  this.uiPlantSubB = await createFixturePlant(this, {
    prefix: 'UiSubB',
    categoryId: this.uiSubCategoryB.id,
    price: 22.0,
    quantity: 5
  });
});

Given('UI fixture plants exist with prices 10.00, 25.50, and 50.00', async function () {
  await createFixturePlant(this, { prefix: 'UiPr10', price: 10.0, quantity: 5 });
  await createFixturePlant(this, { prefix: 'UiPr25', price: 25.5, quantity: 5 });
  await createFixturePlant(this, { prefix: 'UiPr50', price: 50.0, quantity: 5 });
});

Given('a UI catalog fixture plant exists with stock {int} and price {float}', async function (stock, price) {
  this.uiCatalogPlant = await createFixturePlant(this, {
    prefix: 'UiCat',
    price,
    quantity: stock
  });
});

Given('an active Client account is ready for login', async function () {
  this.readyClientCreds = await getActiveClientCredentials(this);
});

Given('a UI fixture plant exists with stock {int} and price {float} under a fixture category hierarchy', async function (
  stock,
  price
) {
  this.detailMainCat = await createFixtureCategory(this, { prefix: 'DetM', parentId: null });
  this.detailSubCat = await createFixtureCategory(this, { prefix: 'DetS', parentId: this.detailMainCat.id });
  this.detailPlant = await createFixturePlant(this, {
    prefix: 'DetPl',
    categoryId: this.detailSubCat.id,
    price,
    quantity: stock
  });
});

Given('a valid plant ID {int} exists in the catalog', async function (plantId) {
  const res = await this.api.get(`${PUBLIC_PLANTS_ENDPOINT}/${plantId}`);
  assert.equal(res.status(), 200, `Expected plant ID ${plantId} to exist in catalog`);
});

When('a Guest opens the Plant Catalog page', async function () {
  await openCatalogAndWait(this.page);
});

When('a Guest navigates to {string}', async function (url) {
  await this.page.goto(url);
});

When('the authenticated Client is on the Plant Catalog page', async function () {
  await expect(this.page).toHaveURL(/\/client\/plants$/);
  await expect(this.page.getByTestId('page-title')).toHaveText('Plant Catalog');
});

When('searches the catalog for {string}', async function (query) {
  await this.page.getByTestId('catalog-search').fill(query);
  await Promise.all([
    this.page.waitForResponse((res) => res.url().includes(PUBLIC_PLANTS_ENDPOINT) && res.request().method() === 'GET'),
    this.page.getByTestId('catalog-search-button').click()
  ]);
});

When('filters the catalog by the UI fixture main category', async function () {
  await Promise.all([
    this.page.waitForResponse((res) => res.url().includes(`categoryId=${this.uiMainCategory.id}`)),
    this.page.getByTestId('catalog-category-filter').selectOption(String(this.uiMainCategory.id))
  ]);
});

When('filters the catalog by the first UI fixture sub-category', async function () {
  await Promise.all([
    this.page.waitForResponse((res) => res.url().includes(`categoryId=${this.uiSubCategoryA.id}`)),
    this.page.getByTestId('catalog-category-filter').selectOption(String(this.uiSubCategoryA.id))
  ]);
});

When('sorts the catalog by Price descending', async function () {
  await Promise.all([
    this.page.waitForResponse((res) => res.url().includes('sortBy=price') && res.url().includes('sortDir=desc')),
    this.page.getByTestId('catalog-sort').selectOption('price-desc')
  ]);
});

When('clicks Buy on that fixture plant card and logs in as the Client', async function () {
  const card = await locatePlantCard(this.page, this.uiCatalogPlant);
  await Promise.all([
    this.page.waitForURL(/\/client\/login/),
    card.locator('.btn-buy').click()
  ]);
  await this.page.getByLabel('Username').fill(this.readyClientCreds.username);
  await this.page.getByLabel('Password').fill(this.readyClientCreds.password);
  await Promise.all([
    this.page.waitForURL(new RegExp(`/client/plants/${this.uiCatalogPlant.id}/buy$`)),
    this.page.getByRole('button', { name: 'Login' }).click()
  ]);
});

When('clicks that fixture plant name to open Plant Details', async function () {
  const card = await locatePlantCard(this.page, this.detailPlant);
  await Promise.all([
    this.page.waitForURL(new RegExp(`/client/plants/${this.detailPlant.id}$`)),
    card.locator('.plant-name').click()
  ]);
  await expect(this.page.getByTestId('plant-details')).toBeVisible();
});

When('the Guest clicks {string}', async function (label) {
  await Promise.all([
    this.page.waitForURL(/\/client\/plants(?:\?|$)/),
    this.page.getByRole('link', { name: label }).click()
  ]);
});

When('a Guest navigates directly to {string}', async function (path) {
  await this.page.goto(path);
  await this.page.waitForLoadState('networkidle');
});

Then(
  'the catalog should show {int} plants sorted alphabetically by name with two-decimal prices, stock badges, Buy buttons, and pagination',
  async function (expectedCount) {
    const cards = this.page.locator('.plant-card');
    await expect(cards).toHaveCount(expectedCount);
    await expect(this.page.getByTestId('pagination').getByRole('button', { name: 'Page 2' })).toBeVisible();

    const names = await this.page.locator('.plant-card .plant-name').allInnerTexts();
    for (let i = 1; i < names.length; i += 1) {
      assert.ok(
        names[i - 1].localeCompare(names[i], 'en', { sensitivity: 'base' }) <= 0,
        `Expected alphabetical ascending names, got "${names[i - 1]}" before "${names[i]}"`
      );
    }

    for (const card of await cards.all()) {
      await expect(card.locator('.plant-name')).not.toBeEmpty();
      await expect(card.locator('.plant-category')).not.toBeEmpty();
      // Live UI formats prices with Ui.formatMoney (two decimal places, no $ prefix).
      await expect(card.locator('.plant-price')).toHaveText(/^\d[\d,]*\.\d{2}$/);
      await expect(card.locator('.stock-badge')).not.toBeEmpty();
      await expect(card.locator('.btn-buy')).toBeVisible();
    }
  }
);

Then('the browser should redirect to {string} and load the Plant Catalog page', async function (expectedPath) {
  await expect(this.page).toHaveURL(new RegExp(`${expectedPath.replace('/', '\\/')}$`));
  await expect(this.page.getByTestId('page-title')).toHaveText('Plant Catalog');
});

Then('the navigation header should show {string} and {string} links and hide Client session links', async function (
  loginText,
  registerText
) {
  await expect(this.page.getByTestId('header-login')).toBeVisible();
  await expect(this.page.getByTestId('header-login')).toContainText(loginText);
  await expect(this.page.getByTestId('header-register')).toBeVisible();
  await expect(this.page.getByTestId('header-register')).toContainText(registerText);
  await expect(this.page.getByTestId('header-username')).toHaveCount(0);
  await expect(this.page.getByTestId('header-my-purchases')).toHaveCount(0);
  await expect(this.page.getByTestId('header-logout')).toHaveCount(0);
});

Then(
  'the navigation header should display the Client username, {string}, and {string} links and hide Guest auth links',
  async function (purchasesText, logoutText) {
    await expect(this.page.getByTestId('header-username')).toHaveText(this.loggedInClientCreds.username);
    await expect(this.page.getByTestId('header-my-purchases')).toBeVisible();
    await expect(this.page.getByTestId('header-my-purchases')).toContainText(purchasesText);
    await expect(this.page.getByTestId('header-logout')).toBeVisible();
    await expect(this.page.getByTestId('header-logout')).toContainText(logoutText);
    await expect(this.page.getByTestId('header-login')).toHaveCount(0);
    await expect(this.page.getByTestId('header-register')).toHaveCount(0);
  }
);

Then('only plants whose names contain {string} case-insensitively should be displayed including {string}', async function (
  term,
  expectedPlant
) {
  const names = await this.page.locator('.plant-card .plant-name').allInnerTexts();
  assert.ok(names.length > 0, 'Expected at least one matching plant card');
  for (const name of names) {
    assert.ok(name.toLowerCase().includes(term.toLowerCase()), `Unexpected card "${name}" for search "${term}"`);
  }
  assert.ok(names.includes(expectedPlant), `Expected "${expectedPlant}" in search results`);
});

Then('the catalog grid should display {string} and exclude {string}', async function (includedName, excludedName) {
  const names = await this.page.locator('.plant-card .plant-name').allInnerTexts();
  assert.ok(names.includes(includedName), `Expected "${includedName}" in catalog grid`);
  assert.ok(!names.includes(excludedName), `Expected literal underscore search to exclude "${excludedName}"`);
});

Then('no plant cards should be displayed and the catalog should show {string}', async function (emptyText) {
  await expect(this.page.locator('.plant-card')).toHaveCount(0);
  await expect(this.page.getByTestId('catalog-empty')).toHaveText(emptyText);
});

Then('the catalog should display plants from both sub-categories and exclude plants from other categories', async function () {
  await expect(this.page.locator(`.plant-card[data-id="${this.uiPlantSubA.id}"]`)).toBeVisible();
  await expect(this.page.locator(`.plant-card[data-id="${this.uiPlantSubB.id}"]`)).toBeVisible();
  const categories = await this.page.locator('.plant-card .plant-category').allInnerTexts();
  assert.ok(categories.length >= 2);
  for (const cat of categories) {
    assert.ok(cat.startsWith(`${this.uiMainCategory.name} >`), `Unexpected category "${cat}" in filtered results`);
  }
});

Then('the catalog should display only plants belonging to the first UI fixture sub-category', async function () {
  await expect(this.page.locator(`.plant-card[data-id="${this.uiPlantSubA.id}"]`)).toBeVisible();
  await expect(this.page.locator(`.plant-card[data-id="${this.uiPlantSubB.id}"]`)).toHaveCount(0);
  const categories = await this.page.locator('.plant-card .plant-category').allInnerTexts();
  assert.ok(categories.length >= 1);
  for (const cat of categories) {
    assert.equal(cat, `${this.uiMainCategory.name} > ${this.uiSubCategoryA.name}`);
  }
});

Then('the displayed plant cards should be ordered from highest price to lowest price', async function () {
  const prices = (await this.page.locator('.plant-card .plant-price').allInnerTexts()).map(money);
  assert.ok(prices.length >= 3);
  for (let i = 1; i < prices.length; i += 1) {
    assert.ok(prices[i - 1] >= prices[i], `Expected price descending order, got ${JSON.stringify(prices)}`);
  }
});

Then(
  'that fixture plant card should show a green {string} badge without the exact quantity and an enabled Buy button',
  async function (badgeText) {
    const card = await locatePlantCard(this.page, this.uiCatalogPlant);
    const badge = card.locator('.stock-badge');
    await expect(badge).toHaveText(badgeText);
    const [r, g, b] = await getBadgeRgb(badge);
    assert.ok(g > r && g > b, `Expected green badge background, got rgb(${r}, ${g}, ${b})`);
    await expect(card.locator('.btn-buy')).toBeEnabled();
  }
);

Then('that fixture plant card should show an orange {string} badge and an enabled Buy button', async function (badgeText) {
  const card = await locatePlantCard(this.page, this.uiCatalogPlant);
  const badge = card.locator('.stock-badge');
  await expect(badge).toHaveText(badgeText);
  await expect(badge).toHaveClass(/badge-orange/);
  const [r, g, b] = await getBadgeRgb(badge);
  assert.ok(r > b && r >= g, `Expected orange badge background, got rgb(${r}, ${g}, ${b})`);
  await expect(card.locator('.btn-buy')).toBeEnabled();
});

Then('that fixture plant card should show a red {string} badge and a disabled Buy button', async function (badgeText) {
  const card = await locatePlantCard(this.page, this.uiCatalogPlant);
  const badge = card.locator('.stock-badge');
  await expect(badge).toHaveText(badgeText, { timeout: 2000 });
  const [r, g, b] = await getBadgeRgb(badge);
  assert.ok(r > g && r > b, `Expected red badge background, got rgb(${r}, ${g}, ${b})`);
  await expect(card.locator('.btn-buy')).toBeDisabled();
});

Then('the browser should return automatically to the Buy Plant page for that fixture plant', async function () {
  await expect(this.page).toHaveURL(new RegExp(`/client/plants/${this.uiCatalogPlant.id}/buy$`));
});

Then(
  'the Plant Details page should display the plant name, {string} category format, price {string}, and orange {string} badge',
  async function (_formatHint, expectedPrice, expectedBadge) {
    await expect(this.page.getByTestId('plant-name')).toHaveText(this.detailPlant.name);
    await expect(this.page.getByTestId('plant-category')).toHaveText(
      `${this.detailMainCat.name} > ${this.detailSubCat.name}`
    );
    await expect(this.page.getByTestId('plant-price')).toHaveText(expectedPrice);
    const badge = this.page.getByTestId('stock-badge');
    await expect(badge).toHaveText(expectedBadge);
    await expect(badge).toHaveClass(/badge-orange/);
  }
);

Then('the browser should return to {string}', async function (expectedPath) {
  await expect(this.page).toHaveURL(new RegExp(`${expectedPath.replace('/', '\\/')}(?:\\?.*)?$`));
});

Then('the Plant Details page should load the plant details instead of showing {string}', async function (notFoundText) {
  const notFoundCount = await this.page.getByTestId('plant-not-found').filter({ hasText: notFoundText }).count();
  const visibleNotFound = notFoundCount > 0 && (await this.page.getByTestId('plant-not-found').isVisible());
  assert.equal(
    visibleNotFound,
    false,
    `BUG_CAT_005: Leading-zero URL /client/plants/01 showed "${notFoundText}" even though GET /api/client/public/plants/01 returns HTTP 200 OK.`
  );
  await expect(this.page.getByTestId('plant-details')).toBeVisible({ timeout: 2000 });
});
