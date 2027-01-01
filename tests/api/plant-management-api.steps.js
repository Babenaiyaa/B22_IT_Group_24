// API steps for the Admin Plant Management scenarios (student 224256R), plus the setup and saved-data steps the UI scenarios share.
// Expected results follow the submitted workbook and must not be changed to match app defects.
const { Given, When, Then, After } = require('@cucumber/cucumber');
const { expect, request: playwrightRequest } = require('@playwright/test');
const { loginApi, jsonResponse, pageData, allPages } = require('../support/api');
const {
  PLANTS,
  uniqueName,
  validPlant,
  callApi,
  postPlant,
  createPlant,
  allPlants,
  plantsNamed,
  sortedLowerCase,
  caseVariants
} = require('../support/plants');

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
