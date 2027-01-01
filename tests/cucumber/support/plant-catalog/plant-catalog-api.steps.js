const assert = require('node:assert/strict');
const { Given, When, Then } = require('@cucumber/cucumber');
const {
  PUBLIC_PLANTS_ENDPOINT,
  getAdminAuth,
  createFixtureCategory,
  createFixturePlant,
  ensureExactNamedPlant,
  ensureMinimumPlants,
  findUnusedPlantId
} = require('../../../support/catalog');

async function recordCatalogResponse(world, response) {
  world.lastResponse = response;
  const text = await response.text();
  world.lastRawText = text;
  try {
    world.lastBody = text ? JSON.parse(text) : {};
  } catch {
    world.lastBody = {};
  }
}

Given('at least {int} plants exist in the catalog', async function (minCount) {
  await ensureMinimumPlants(this, minCount);
});

Given('the plant {string} exists in the catalog', async function (plantName) {
  await ensureExactNamedPlant(this, plantName, { price: 150.0, quantity: 5 });
});

Given('plants named {string} and {string} exist in the catalog', async function (firstName, secondName) {
  this.wildcardTargetPlant = await ensureExactNamedPlant(this, firstName, { price: 12.0, quantity: 5 });
  this.wildcardOtherPlant = await ensureExactNamedPlant(this, secondName, { price: 14.0, quantity: 5 });
});

Given('a fixture main category with two sub-categories and plants in each exists', async function () {
  this.fixtureMainCategory = await createFixtureCategory(this, { prefix: 'Main', parentId: null });
  this.fixtureSubCategoryA = await createFixtureCategory(this, {
    prefix: 'SubA',
    parentId: this.fixtureMainCategory.id
  });
  this.fixtureSubCategoryB = await createFixtureCategory(this, {
    prefix: 'SubB',
    parentId: this.fixtureMainCategory.id
  });
  this.fixturePlantInSubA = await createFixturePlant(this, {
    prefix: 'CatSubA',
    categoryId: this.fixtureSubCategoryA.id,
    price: 18.0,
    quantity: 6
  });
  this.fixturePlantInSubB = await createFixturePlant(this, {
    prefix: 'CatSubB',
    categoryId: this.fixtureSubCategoryB.id,
    price: 22.0,
    quantity: 6
  });
});

Given('fixture plants exist with prices 10.00, 25.50, 25.50, and 50.00', async function () {
  await createFixturePlant(this, { prefix: 'PrLow', price: 10.0, quantity: 5 });
  await createFixturePlant(this, { prefix: 'PrMid1', price: 25.5, quantity: 5 });
  await createFixturePlant(this, { prefix: 'PrMid2', price: 25.5, quantity: 5 });
  await createFixturePlant(this, { prefix: 'PrHigh', price: 50.0, quantity: 5 });
});

Given('a catalog fixture plant exists with stock {int}', async function (stock) {
  this.catalogFixturePlant = await createFixturePlant(this, {
    prefix: 'CatSt',
    price: 20.0,
    quantity: stock
  });
});

When('a Guest sends GET {string}', async function (path) {
  const res = await this.api.get(path);
  await recordCatalogResponse(this, res);
});

When('a Guest filters public plants by the fixture main category ID', async function () {
  const res = await this.api.get(`${PUBLIC_PLANTS_ENDPOINT}?categoryId=${this.fixtureMainCategory.id}&size=100`);
  await recordCatalogResponse(this, res);
});

When('a Guest filters public plants by the first fixture sub-category ID', async function () {
  const res = await this.api.get(`${PUBLIC_PLANTS_ENDPOINT}?categoryId=${this.fixtureSubCategoryA.id}&size=100`);
  await recordCatalogResponse(this, res);
});

When('a Guest requests the public details for that fixture plant', async function () {
  const res = await this.api.get(`${PUBLIC_PLANTS_ENDPOINT}/${this.catalogFixturePlant.id}`);
  await recordCatalogResponse(this, res);
});

When('a Guest requests public details for a non-existent plant ID', async function () {
  const auth = await getAdminAuth(this);
  const unusedId = await findUnusedPlantId(this.api, auth.headers);
  const res = await this.api.get(`${PUBLIC_PLANTS_ENDPOINT}/${unusedId}`);
  await recordCatalogResponse(this, res);
});

When('a Guest sends POST {string} with an empty JSON body', async function (path) {
  const res = await this.api.post(path, {
    headers: { 'Content-Type': 'application/json' },
    data: {}
  });
  await recordCatalogResponse(this, res);
});

Then('the catalog API response status should be {int}', function (expectedStatus) {
  assert.equal(
    this.lastResponse.status(),
    expectedStatus,
    `Expected HTTP ${expectedStatus}, received ${this.lastResponse.status()}: ${this.lastRawText}`
  );
});

Then(
  'the catalog API response status should be {int} for out-of-range page without HTTP 500',
  function (expectedStatus) {
    assert.equal(
      this.lastResponse.status(),
      expectedStatus,
      `BUG_CAT_001: Expected HTTP ${expectedStatus} with empty content for large page number, got HTTP ${this.lastResponse.status()}: ${this.lastRawText}`
    );
  }
);

Then(
  'the catalog API response status should be {int} for invalid non-positive categoryId {string}',
  function (expectedStatus, catId) {
    assert.equal(
      this.lastResponse.status(),
      expectedStatus,
      `BUG_CAT_002: Expected HTTP ${expectedStatus} rejecting invalid categoryId=${catId}, got HTTP ${this.lastResponse.status()}: ${this.lastRawText}`
    );
  }
);

Then(
  'the catalog API response status should be {int} for non-positive plant ID {string}',
  function (expectedStatus, idVal) {
    assert.equal(
      this.lastResponse.status(),
      expectedStatus,
      `BUG_CAT_003: Expected HTTP ${expectedStatus} validation error for non-positive plant ID ${idVal}, got HTTP ${this.lastResponse.status()}: ${this.lastRawText}`
    );
  }
);

Then(
  'the catalog response should have message {string}, page {int}, size {int}, totalElements at least {int}, and items sorted by name ascending',
  function (message, expectedPage, expectedSize, minTotal) {
    assert.equal(this.lastBody.success, true);
    assert.equal(this.lastBody.message, message);
    const data = this.lastBody.data;
    assert.equal(data.page, expectedPage);
    assert.equal(data.size, expectedSize);
    assert.ok(data.totalElements >= minTotal, `Expected totalElements >= ${minTotal}, got ${data.totalElements}`);
    assert.ok(data.totalPages >= 2, `Expected totalPages >= 2, got ${data.totalPages}`);
    assert.equal(data.first, true);
    assert.equal(data.last, false);
    assert.ok(Array.isArray(data.content) && data.content.length === expectedSize);

    const names = data.content.map((p) => p.name);
    for (let i = 1; i < names.length; i += 1) {
      assert.ok(
        names[i - 1].localeCompare(names[i], 'en', { sensitivity: 'base' }) <= 0,
        `Expected alphabetical name ascending order, got "${names[i - 1]}" before "${names[i]}"`
      );
    }
  }
);

Then('every returned plant name should contain {string} case-insensitively and include {string}', function (term, expectedName) {
  assert.equal(this.lastBody.success, true);
  const content = this.lastBody.data?.content || [];
  assert.ok(content.length > 0, 'Expected at least one matching plant');
  for (const item of content) {
    assert.ok(
      item.name.toLowerCase().includes(term.toLowerCase()),
      `Expected "${item.name}" to contain "${term}" case-insensitively`
    );
  }
  assert.ok(
    content.some((item) => item.name === expectedName),
    `Expected search results to include "${expectedName}"`
  );
});

Then('the search results should include {string} and exclude {string}', function (includedName, excludedName) {
  assert.equal(this.lastBody.success, true);
  const names = (this.lastBody.data?.content || []).map((item) => item.name);
  assert.ok(names.includes(includedName), `Expected results to include "${includedName}", got ${JSON.stringify(names)}`);
  assert.ok(!names.includes(excludedName), `Expected literal search to exclude "${excludedName}", got ${JSON.stringify(names)}`);
});

Then('the returned plants should include both sub-category fixture plants and exclude plants from other categories', function () {
  assert.equal(this.lastBody.success, true);
  const content = this.lastBody.data?.content || [];
  const allowedCategoryIds = new Set([this.fixtureSubCategoryA.id, this.fixtureSubCategoryB.id]);
  const returnedIds = new Set(content.map((item) => item.id));
  assert.ok(returnedIds.has(this.fixturePlantInSubA.id), 'Expected first sub-category plant in results');
  assert.ok(returnedIds.has(this.fixturePlantInSubB.id), 'Expected second sub-category plant in results');
  for (const item of content) {
    assert.ok(
      allowedCategoryIds.has(item.categoryId),
      `Unexpected plant ${item.name} from categoryId ${item.categoryId}`
    );
  }
});

Then('every returned plant should belong strictly to the first fixture sub-category', function () {
  assert.equal(this.lastBody.success, true);
  const content = this.lastBody.data?.content || [];
  assert.ok(content.some((item) => item.id === this.fixturePlantInSubA.id));
  assert.ok(!content.some((item) => item.id === this.fixturePlantInSubB.id));
  for (const item of content) {
    assert.equal(item.categoryId, this.fixtureSubCategoryA.id);
  }
});

Then('the returned plants should be ordered by price descending with equal prices ordered by ID', function () {
  assert.equal(this.lastBody.success, true);
  const content = this.lastBody.data?.content || [];
  assert.ok(content.length >= 2);
  for (let i = 1; i < content.length; i += 1) {
    const prev = content[i - 1];
    const curr = content[i];
    const prevPrice = Number(prev.price);
    const currPrice = Number(curr.price);
    assert.ok(
      prevPrice > currPrice || (prevPrice === currPrice && prev.id < curr.id),
      `Expected price desc (ID asc tie-break), got [${prev.id}: ${prevPrice}] before [${curr.id}: ${currPrice}]`
    );
  }
});

Then(
  'the plant details response should show message {string}, stockStatus {string}, stockLabel {string}, availableQuantity null, and canBuy {word}',
  function (message, stockStatus, stockLabel, canBuyWord) {
    const canBuy = canBuyWord === 'true';
    assert.equal(this.lastBody.success, true);
    assert.equal(this.lastBody.message, message);
    assert.equal(this.lastBody.data?.id, this.catalogFixturePlant.id);
    assert.equal(this.lastBody.data?.stockStatus, stockStatus);
    assert.equal(this.lastBody.data?.stockLabel, stockLabel);
    assert.equal(this.lastBody.data?.availableQuantity, null);
    assert.equal(this.lastBody.data?.canBuy, canBuy);
  }
);

Then(
  'the plant details response should show message {string}, stockStatus {string}, stockLabel {string}, availableQuantity {int}, and canBuy {word}',
  function (message, stockStatus, stockLabel, availableQty, canBuyWord) {
    const canBuy = canBuyWord === 'true';
    assert.equal(this.lastBody.success, true);
    assert.equal(this.lastBody.message, message);
    assert.equal(this.lastBody.data?.id, this.catalogFixturePlant.id);
    assert.equal(this.lastBody.data?.stockStatus, stockStatus);
    assert.equal(this.lastBody.data?.stockLabel, stockLabel);
    assert.equal(this.lastBody.data?.availableQuantity, availableQty);
    assert.equal(this.lastBody.data?.canBuy, canBuy);
  }
);

Then('the catalog error response should have success false and message {string}', function (message) {
  assert.equal(this.lastBody.success, false);
  assert.equal(this.lastBody.message, message);
});

Then('the catalog response content should be empty', function () {
  assert.equal(this.lastBody.success, true);
  assert.deepEqual(this.lastBody.data?.content, []);
});
