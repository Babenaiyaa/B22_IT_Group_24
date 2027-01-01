// Steps for the Admin Plant Management scenarios (student 224256R).
// Expected results follow the submitted workbook and must not be changed to match app defects.
const { Given, When, Then, After } = require('@cucumber/cucumber');
const { expect, request: playwrightRequest } = require('@playwright/test');
const { credentials, loginApi, jsonResponse, pageData, allPages } = require('../../support/api');

const PLANTS = '/api/admin/plants';
let nameCounter = 0;

// ---------- Helpers ----------

// Unique and within the 3-25 character limit. Registered so the After hook removes the plant if it was saved.
function uniqueName(world, prefix = 'PMC') {
  nameCounter += 1;
  const name = `${prefix} ${Date.now().toString(36)}${nameCounter}`;
  world.fixtureNames.push(name.toLowerCase());
  return name;
}

function validPlant(world, overrides = {}) {
  return { name: uniqueName(world), categoryId: world.subCategory.id, price: 100.5, quantity: 10, ...overrides };
}

async function callApi(world, method, path, options = {}) {
  const response = await world.api[method](path, { headers: world.adminAuth.headers, ...options });
  world.response = { status: response.status(), body: await response.json() };
  return world.response;
}

// Records every plant the app creates, including ones it should have rejected.
async function postPlant(world, data) {
  world.submitted = data;
  const { status, body } = await callApi(world, 'post', PLANTS, { data });
  if (status === 201) world.fixtureIds.push(body.data.id);
}

async function createPlant(world, overrides = {}) {
  const data = validPlant(world, overrides);
  const response = await world.api.post(PLANTS, { headers: world.adminAuth.headers, data });
  return (await jsonResponse(response, 201, 'create fixture plant')).data;
}

const allPlants = async (world, size) => (await allPages(world.api, PLANTS, world.adminAuth.headers, size)).items;

async function plantsNamed(world, name) {
  return (await allPlants(world)).filter((plant) => plant.name.toLowerCase() === name.toLowerCase());
}

const sortedLowerCase = (names) => names.map((name) => name.toLowerCase()).sort();
const caseVariants = (text) => [text, text.toLowerCase(), text.toUpperCase()];

const plantRows = (page) => page.getByTestId('plants-table').locator('tbody tr[data-id]');
const plantRow = (page, id) => page.getByTestId('plants-table').locator(`tbody tr[data-id="${id}"]`);
const listedNames = (page) => plantRows(page).locator('.plant-name');

async function searchPlants(page, text) {
  await page.getByTestId('plant-search').fill(text);
  await page.getByTestId('plant-search-button').click();
}

// Opens Add Plant, fills valid values except for the given overrides, and saves.
async function submitNewPlant(world, overrides = {}) {
  const values = { name: uniqueName(world), price: '100.00', quantity: '2', ...overrides };
  const { page } = world;
  await page.goto('/admin/plants/add');
  await page.getByTestId('plant-name').fill(values.name);
  await page.getByTestId('plant-category').selectOption(String(world.subCategory.id));
  await page.getByTestId('plant-price').fill(values.price);
  await page.getByTestId('plant-quantity').fill(values.quantity);
  await page.getByTestId('plant-save').click();
  world.submitted = {
    name: values.name,
    categoryId: world.subCategory.id,
    price: Number(values.price),
    quantity: Number(values.quantity)
  };
}

// The shared After hook in world.js closes this.api first, so cleanup opens its own connection.
After({ tags: '@plant-management' }, async function () {
  if (!this.fixtureNames?.length) return;
  const api = await playwrightRequest.newContext({ baseURL: this.baseURL });
  try {
    const { headers } = this.adminAuth;
    const { items } = await allPages(api, PLANTS, headers);
    const leftovers = items.filter((plant) => this.fixtureIds.includes(plant.id)
      || this.fixtureNames.includes(plant.name.toLowerCase()));
    for (const plant of leftovers) {
      await jsonResponse(await api.delete(`${PLANTS}/${plant.id}`, { headers }), 200, `delete fixture plant ${plant.id}`);
    }
  } finally {
    await api.dispose();
  }
});

// ---------- Shared setup ----------

Given('I have a valid Admin API token', async function () {
  this.fixtureNames = [];
  this.fixtureIds = [];
  this.adminAuth = await loginApi(this.api, 'admin');
  this.categories = (await allPages(this.api, '/api/admin/categories', this.adminAuth.headers)).items;
  this.subCategory = this.categories.find((category) => category.parentId);
  expect(this.subCategory, 'Precondition: at least one sub-category must exist.').toBeTruthy();
});

Given('a plant exists', async function () {
  this.plant = await createPlant(this, { name: uniqueName(this, 'PmCuke') });
});

Given('plants exist in every sub-category of a main category and in another main category', async function () {
  const subCategories = this.categories.filter((category) => category.parentId);
  const siblings = subCategories.filter((category) => category.parentId === this.subCategory.parentId);
  const outsider = subCategories.find((category) => category.parentId !== this.subCategory.parentId);
  expect(outsider, 'Precondition: a sub-category of a second main category must exist.').toBeTruthy();
  // A shared prefix keeps the UI result on one page, away from the BUG-009 pagination defect.
  this.prefix = `PmF${Date.now().toString(36)}`;
  this.includedPlants = [];
  for (const category of siblings) {
    this.includedPlants.push(await createPlant(this, { name: uniqueName(this, this.prefix), categoryId: category.id }));
  }
  this.excludedPlant = await createPlant(this, { name: uniqueName(this, this.prefix), categoryId: outsider.id });
});

Given('more than 10 plants exist', async function () {
  const total = (await allPlants(this)).length;
  for (let count = total; count < 11; count += 1) await createPlant(this);
});

// ---------- API actions ----------

When('I request the plant list', async function () {
  await callApi(this, 'get', PLANTS);
});

When('I request page {int} of the plant list', async function (page) {
  await callApi(this, 'get', PLANTS, { params: { page } });
});

When('I search the plant API by part of its name in original, lower and upper case', async function () {
  this.searchResults = [];
  for (const search of caseVariants(this.plant.name.slice(2))) {
    const { status, body } = await callApi(this, 'get', PLANTS, { params: { search } });
    this.searchResults.push({ search, status, ids: pageData(body).map((plant) => plant.id) });
  }
});

When('I filter the plant API by that main category', async function () {
  const path = `${PLANTS}?categoryId=${this.subCategory.parentId}`;
  this.filteredPlants = (await allPages(this.api, path, this.adminAuth.headers)).items;
});

When('I request that plant by its ID', async function () {
  await callApi(this, 'get', `${PLANTS}/${this.plant.id}`);
});

When('I create a plant through the API with valid details', async function () {
  await postPlant(this, validPlant(this));
});

When('I create a plant through the API without a name', async function () {
  await postPlant(this, validPlant(this, { name: undefined }));
});

When('I create a plant through the API with name {string}', async function (name) {
  await postPlant(this, validPlant(this, { name }));
});

When('I create a plant through the API with the same name in different letter case', async function () {
  await postPlant(this, validPlant(this, { name: this.plant.name.toUpperCase() }));
});

When('I create a plant through the API with price {float}', async function (price) {
  await postPlant(this, validPlant(this, { price }));
});

When('I create a plant through the API with quantity {int}', async function (quantity) {
  await postPlant(this, validPlant(this, { quantity }));
});

When('I create a plant through the API using a main category', async function () {
  await postPlant(this, validPlant(this, { categoryId: this.subCategory.parentId }));
});

When('I update that plant through the API with valid details', async function () {
  const subCategories = this.categories.filter((category) => category.parentId);
  const newCategory = subCategories.find((category) => category.id !== this.plant.categoryId) || this.subCategory;
  this.changes = { name: uniqueName(this, 'PmUpd'), categoryId: newCategory.id, price: 250.75, quantity: 7 };
  await callApi(this, 'put', `${PLANTS}/${this.plant.id}`, { data: this.changes });
});

When('I delete that plant through the API', async function () {
  await callApi(this, 'delete', `${PLANTS}/${this.plant.id}`);
});

When('I request the plant list with a Client token', async function () {
  const client = await loginApi(this.api, 'client');
  await callApi(this, 'get', PLANTS, { headers: client.headers });
});

When('I request every page of the plant list with size 10', async function () {
  this.pagedPlants = await allPlants(this, 10);
});

// ---------- API results ----------

Then('the API response status should be {int}', function (status) {
  expect(this.response.status, JSON.stringify(this.response.body)).toBe(status);
  expect(this.response.body.success).toBe(true);
});

Then('the API request should fail with status {int}', function (status) {
  expect(this.response.status, JSON.stringify(this.response.body)).toBe(status);
  expect(this.response.body.success).toBe(false);
});

Then('the API message should be {string}', function (message) {
  expect(this.response.body.message).toBe(message);
});

Then('the API error for {string} should be {string}', function (field, message) {
  expect(this.response.body.errors?.[field]).toBe(message);
});

Then('the plant list should use page {int} and size {int}', function (page, size) {
  const { data } = this.response.body;
  expect(data).toMatchObject({ page, size });
  expect(data.content).toHaveLength(Math.min(size, data.totalElements));
});

Then('the returned plants should be sorted by name ascending', function () {
  const names = pageData(this.response.body).map((plant) => plant.name);
  expect(names.map((name) => name.toLowerCase())).toEqual(sortedLowerCase(names));
});

Then('every search should return only that plant', function () {
  for (const { search, status, ids } of this.searchResults) {
    expect(status, `search "${search}"`).toBe(200);
    expect(ids, `search "${search}"`).toEqual([this.plant.id]);
  }
});

Then('the API should return exactly the plants of its sub-categories', async function () {
  const expected = (await allPlants(this)).filter((plant) => plant.parentCategoryId === this.subCategory.parentId);
  const ids = this.filteredPlants.map((plant) => plant.id);
  expect(ids).toEqual(expect.arrayContaining(this.includedPlants.map((plant) => plant.id)));
  expect(ids).not.toContain(this.excludedPlant.id);
  expect(ids.sort()).toEqual(expected.map((plant) => plant.id).sort());
});

Then('the API should return that plant', function () {
  expect(this.response.body.data).toEqual(this.plant);
});

Then('the pages should contain every plant exactly once', async function () {
  const expected = await allPlants(this);
  expect(this.pagedPlants.map((plant) => plant.name)).toEqual(expected.map((plant) => plant.name));
});

// ---------- Saved data, used by both API and UI scenarios ----------

Then('the new plant should be saved with those details', async function () {
  const saved = await plantsNamed(this, this.submitted.name);
  expect(saved).toHaveLength(1);
  expect(saved[0]).toMatchObject(this.submitted);
});

Then('the new plant should not be saved', async function () {
  expect(await plantsNamed(this, this.submitted.name)).toHaveLength(0);
});

Then('the plant should be saved with the updated details', async function () {
  const saved = (await allPlants(this)).find((plant) => plant.id === this.plant.id);
  expect(saved).toMatchObject(this.changes);
});

Then('only one plant with that name should be saved', async function () {
  expect(await plantsNamed(this, this.plant.name)).toHaveLength(1);
});

Then('the plant should no longer exist', async function () {
  expect(await plantsNamed(this, this.plant.name)).toHaveLength(0);
});

// ---------- UI setup and actions ----------

Given('I am logged in to the Admin app', async function () {
  const { username, password } = credentials('admin');
  await this.page.goto('/admin/login');
  await this.page.getByTestId('login-username').fill(username);
  await this.page.getByTestId('login-password').fill(password);
  await this.page.getByTestId('login-submit').click();
  await expect(this.page).toHaveURL(/\/admin\/dashboard$/);
});

Given('plants exist whose names start with {string} and {string}', async function (first, second) {
  this.expectedListed = [];
  for (const prefix of [first, second]) {
    this.expectedListed.push((await createPlant(this, { name: uniqueName(this, prefix) })).name);
  }
});

// The AAA prefix places these plants on the first page.
Given('plants exist with prices {float}, {float} and {float}', async function (first, second, third) {
  const prices = [first, second, third];
  this.expectedPrices = prices.map((price) => price.toFixed(2));
  for (const price of prices) await createPlant(this, { name: uniqueName(this, 'AAA'), price });
});

Given('the plant list is empty', async function () {
  await this.page.route((url) => url.pathname === PLANTS, (route) => route.fulfill({
    json: {
      success: true,
      message: 'Plants retrieved successfully',
      data: { content: [], page: 1, size: 10, totalElements: 0, totalPages: 0, first: true, last: true }
    }
  }));
});

When('I open the Plants page', async function () {
  await this.page.goto('/admin/plants');
});

When('I open the Add Plant page', async function () {
  await this.page.goto('/admin/plants/add');
});

When('I click Add Plant', async function () {
  await this.page.getByTestId('add-plant').click();
});

When('I search for those plants and filter by that main category', async function () {
  await searchPlants(this.page, this.prefix);
  await expect(plantRows(this.page)).toHaveCount(this.includedPlants.length + 1);
  await this.page.getByTestId('plant-category-filter').selectOption(String(this.subCategory.parentId));
  await this.page.getByTestId('plant-search-button').click();
});

When('I go to page {int} of the plant list', async function (number) {
  await expect(plantRows(this.page)).toHaveCount(10);
  const button = this.page.getByRole('button', { name: `Page ${number}`, exact: true });
  await button.click();
  await expect(button).toHaveAttribute('aria-current', 'page');
});

When('I save a new plant in the form with valid details', async function () {
  await submitNewPlant(this, { price: '150.75', quantity: '12' });
});

When('I save a new plant in the form with an empty name', async function () {
  await submitNewPlant(this, { name: '' });
});

When('I save a new plant in the form with the same name in different letter case', async function () {
  await submitNewPlant(this, { name: this.plant.name.toUpperCase() });
});

When('I save a new plant in the form with price {string}', async function (price) {
  await submitNewPlant(this, { price });
});

When('I save a new plant in the form with quantity {string}', async function (quantity) {
  await submitNewPlant(this, { quantity });
});

When('I change the price of that plant to {string} in the edit form', async function (price) {
  this.changes = { name: this.plant.name, price: Number(price), quantity: this.plant.quantity };
  await this.page.goto('/admin/plants');
  await searchPlants(this.page, this.plant.name);
  await this.page.getByRole('link', { name: `Edit ${this.plant.name}`, exact: true }).click();
  await expect(this.page.getByTestId('plant-name')).toHaveValue(this.plant.name);
  await this.page.getByTestId('plant-price').fill(price);
  await this.page.getByTestId('plant-save').click();
});

// ---------- UI results ----------

Then('the plant table should show the columns Name, Category, Price and Quantity', async function () {
  for (const name of ['Name', 'Category', 'Price', 'Quantity']) {
    await expect(this.page.getByRole('columnheader', { name })).toBeVisible();
  }
});

Then('the plant row should show its name, category, price and quantity', async function () {
  await searchPlants(this.page, this.plant.name);
  const cells = plantRow(this.page, this.plant.id).locator('td');
  await expect(cells.nth(0)).toHaveText(this.plant.name);
  await expect(cells.nth(1)).toContainText(this.plant.categoryName);
  await expect(cells.nth(2)).toHaveText(this.plant.price.toFixed(2));
  await expect(cells.nth(3)).toHaveText(String(this.plant.quantity));
});

Then('searching by part of its name in original, lower and upper case should show only that plant', async function () {
  for (const text of caseVariants(this.plant.name.slice(2))) {
    await this.page.getByTestId('plant-reset-button').click();
    await expect(plantRows(this.page)).not.toHaveCount(1);
    await searchPlants(this.page, text);
    await expect(listedNames(this.page), `search "${text}"`).toHaveText([this.plant.name]);
  }
});

Then('the list should show exactly the plants of its sub-categories', async function () {
  await expect(plantRows(this.page)).toHaveCount(this.includedPlants.length);
  const names = await listedNames(this.page).allInnerTexts();
  expect(names.sort()).toEqual(this.includedPlants.map((plant) => plant.name).sort());
});

Then('the listed plants should be sorted by name ascending', async function () {
  await expect(plantRows(this.page).first()).toBeVisible();
  const names = await listedNames(this.page).allInnerTexts();
  expect(names).toEqual(expect.arrayContaining(this.expectedListed));
  expect(names.map((name) => name.toLowerCase())).toEqual(sortedLowerCase(names));
});

Then('the Low badge should appear as follows:', async function (table) {
  const expected = table.hashes();
  const actual = [];
  for (const { quantity } of expected) {
    const plant = await createPlant(this, { quantity: Number(quantity) });
    await searchPlants(this.page, plant.name);
    const row = plantRow(this.page, plant.id);
    await expect(row.locator('.quantity-value')).toHaveText(quantity);
    const hasBadge = await row.getByText('Low', { exact: true }).count() > 0;
    actual.push({ quantity, badge: hasBadge ? 'Low' : 'none' });
  }
  expect(actual).toEqual(expected);
});

Then('every listed price should have two decimal places', async function () {
  await expect(plantRows(this.page).first()).toBeVisible();
  const prices = await plantRows(this.page).locator('.plant-price').allInnerTexts();
  expect(prices).toEqual(expect.arrayContaining(this.expectedPrices));
  for (const price of prices) expect(price).toMatch(/^[\d,]+\.\d{2}$/);
});

Then('I should see the text {string}', async function (text) {
  await expect(this.page.getByText(text, { exact: true })).toBeVisible();
});

Then('the Add Plant page should open', async function () {
  await expect(this.page).toHaveURL(/\/admin\/plants\/add$/);
  await expect(this.page.getByTestId('plant-name')).toBeVisible();
});

Then('the Plants page should show the message {string}', async function (message) {
  await expect(this.page).toHaveURL(/\/admin\/plants$/);
  await expect(this.page.getByTestId('page-alert')).toHaveText(message);
});

Then('the {string} field should show the error {string}', async function (field, message) {
  await expect(this.page.getByTestId(`plant-${field}-error`)).toHaveText(message);
  await expect(this.page).toHaveURL(/\/admin\/plants\/add$/);
});

Then('the category dropdown should offer only sub-categories', async function () {
  const expectedIds = this.categories.filter((category) => category.parentId).map((category) => String(category.id));
  // The first option is the empty "Select a category" placeholder.
  const options = this.page.getByTestId('plant-category').locator('option:not([value=""])');
  await expect(options).toHaveCount(expectedIds.length);
  const optionIds = await options.evaluateAll((elements) => elements.map((element) => element.value));
  expect(optionIds.sort()).toEqual(expectedIds.sort());
});

Then('page 2 should show the plants that follow page 1', async function () {
  const plants = await allPlants(this);
  const expectedNames = plants.slice(10, 20).map((plant) => plant.name);
  await expect(listedNames(this.page)).toHaveText(expectedNames);
  await expect(this.page.getByTestId('list-summary'))
    .toHaveText(`Showing 11–${10 + expectedNames.length} of ${plants.length} plants`);
});
