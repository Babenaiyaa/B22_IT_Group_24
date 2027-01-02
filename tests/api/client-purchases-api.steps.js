const assert = require("node:assert/strict");
const { Given, When, Then, After } = require("@cucumber/cucumber");
const { credentials } = require("../support/api");
const {
  getAdminAuth,
  createFixturePlant,
  getActiveClientAuth,
  findUnusedId,
  PLANTS_ENDPOINT,
  SALES_ENDPOINT,
} = require("../support/sales");
const {
  deactivateClient,
  restoreClients,
  purchaseAs,
  updatePlant,
  plantState,
} = require("../support/client-purchases");

const MAX_STOCK = 2147483647;

const BUY_INFO = (id) => `/api/client/plants/${id}/buy-info`;
const PURCHASES = "/api/client/purchases";

async function getBuyInfo(world, plantId, headers) {
  const response = await world.api.get(BUY_INFO(plantId), { headers });
  const body = await response.json();
  return { status: response.status(), body };
}

async function getPurchases(world, headers, query = "") {
  const response = await world.api.get(`${PURCHASES}${query}`, { headers });
  const body = await response.json();

  return {
    status: response.status(),
    body,
    items: purchaseRows(body),
  };
}

function purchaseRows(body) {
  const data = body?.data;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.content)) return data.content;
  if (Array.isArray(data?.items)) return data.items;
  return [];
}

async function postPurchase(world, plantId, quantity, headers) {
  const response = await world.api.post(PURCHASES, {
    headers,
    data: { plantId, quantity },
  });

  const text = await response.text();
  let body = {};

  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = { raw: text };
  }

  world.apiStatus = response.status();
  world.apiBody = body;
}

function assertErrorMessage(world, expected) {
  assert.equal(world.apiBody.success, false);
  assert.equal(world.apiBody.message, expected);
}

// Authentication and buy information

After({ tags: "@client-purchases-api or @client-purchases-ui" }, async function () {
  // A stock outside the normal range would stop the shared cleanup from deleting the sale and plant.
  if (this.stockNeedsReset) await updatePlant(this, this.plant.id, { quantity: 0 });
  await restoreClients(this);
});

Given(
  "a test plant with unit price {int} and stock {int}",
  async function (price, quantity) {
    this.plant = await createFixturePlant(this, { prefix: "CliPl", price, quantity });
    this.before = await plantState(this, this.plant);
  },
);

Given("the client is authenticated", async function () {
  await getActiveClientAuth(this);
});

Given("the client is not authenticated", function () {
  this.clientAuth = null;
});

async function requestBuyInfo(world, plantId) {
  const result = await getBuyInfo(world, plantId, world.clientAuth?.headers || {});
  world.apiStatus = result.status;
  world.apiBody = result.body;
}

When("the client requests buy information for the test plant", async function () {
  await requestBuyInfo(this, this.plant.id);
});

When("the client requests buy information for a nonexistent plant", async function () {
  const { headers } = await getAdminAuth(this);
  await requestBuyInfo(this, await findUnusedId(this.api, headers, PLANTS_ENDPOINT));
});

Given(
  "the client has purchases with quantities {int}, {int} and {int}",
  async function (first, second, third) {
    this.plant = await createFixturePlant(this, { prefix: "CliPl", price: 10, quantity: 50 });
    this.purchases = [];
    for (const quantity of [first, second, third]) {
      this.purchases.push(
        await purchaseAs(this, this.clientAuth.headers, this.plant.id, quantity),
      );
    }
  },
);

Then("the client API response status should be {int}", function (expectedStatus) {
  assert.equal(this.apiStatus, expectedStatus);
});

Then(
  "the plant buy information should match the expected details",
  function () {
    assert.equal(this.apiBody.success, true);
    assert.equal(this.apiBody.data.plantId, this.plant.id);
    assert.equal(this.apiBody.data.plantName, this.plant.name);
    assert.equal(this.apiBody.data.unitPrice, this.plant.price);
    assert.equal(this.apiBody.data.availableStock, this.plant.quantity);
    assert.equal(this.apiBody.data.outOfStock, false);
  },
);

Then("the available stock should be {int}", function (expectedStock) {
  assert.equal(this.apiBody.success, true);
  assert.equal(this.apiBody.data.availableStock, expectedStock);
  assert.equal(this.apiBody.data.outOfStock, expectedStock === 0);
});

Then("the API error message should be {string}", function (expectedMessage) {
  assertErrorMessage(this, expectedMessage);
});

// API-CLIENT-006: Default purchase sorting

When(
  "the client retrieves purchases without sorting parameters",
  async function () {
    const result = await getPurchases(this, this.clientAuth.headers);
    this.apiStatus = result.status;
    this.apiBody = result.body;
    this.purchaseItems = result.items;
  },
);

Then("the purchases should be ordered from latest to oldest", function () {
  const dates = this.purchaseItems.map((item) =>
    new Date(item.purchaseDate).getTime(),
  );

  assert.ok(
    dates.length >= 2,
    "At least two purchases are required to verify chronological sorting.",
  );
  assert.ok(dates.every(Number.isFinite), "Purchase dates must be valid.");

  for (let i = 1; i < dates.length; i++) {
    assert.ok(
      dates[i - 1] >= dates[i],
      "Purchases are not ordered from latest to oldest.",
    );
  }

  const ids = this.purchases.map((purchase) => purchase.id);
  assert.deepEqual(
    this.purchaseItems.map((item) => item.id).filter((id) => ids.includes(id)),
    [...ids].reverse(),
  );
});

// API-CLIENT-007: Successful purchase

When(
  /^the (?:client|guest) (?:purchases|attempts to purchase) (\d+) units of the test plant$/,
  async function (quantity) {
    await postPurchase(this, this.plant.id, Number(quantity), this.clientAuth?.headers || {});
  },
);

Then("the purchase details should be correct", function () {
  assert.equal(this.apiBody.success, true);
  assert.equal(this.apiBody.data.plantId, this.plant.id);
  assert.equal(this.apiBody.data.plantName, this.plant.name);
  assert.equal(this.apiBody.data.quantity, 2);
  assert.equal(this.apiBody.data.unitPrice, 200);
  assert.equal(this.apiBody.data.totalPrice, 400);
});

Then("the plant stock should decrease by {int}", async function (quantity) {
  const result = await getBuyInfo(this, this.plant.id, this.clientAuth.headers);
  assert.equal(result.status, 200);
  assert.equal(result.body.data.availableStock, this.before.stock - quantity);
});

Then("one purchase record should be created", async function () {
  const { items } = await getPurchases(this, this.clientAuth.headers);
  const created = items.filter((item) => item.plantId === this.plant.id);
  assert.equal(created.length, 1, "Expected exactly one purchase record.");
});

Then(
  "the sale should be listed for the Admin under the client's username",
  async function () {
    const { sales } = await plantState(this, this.plant);
    assert.equal(sales.length, 1);
    assert.equal(sales[0].customer, credentials("client").username);
    assert.equal(sales[0].quantity, 2);
  },
);

// API-CLIENT-008: Zero quantity

Then("the quantity validation error should be returned", function () {
  assert.equal(this.apiBody.success, false);
  assert.equal(this.apiBody.message, "Validation failed");
  assert.equal(
    this.apiBody.errors?.quantity,
    "Quantity must be greater than 0",
  );
});

Then(
  "the stock and purchase history should remain unchanged",
  async function () {
    assert.deepEqual(await plantState(this, this.plant), this.before);
  },
);

// API-CLIENT-011: Large page number

When(
  "the client requests purchases using page {int} and size {int}",
  async function (page, size) {
    const query =
      `?page=${page}&size=${size}` + "&sortBy=purchaseDate&sortDir=desc";

    const result = await getPurchases(this, this.clientAuth.headers, query);

    this.apiStatus = result.status;
    this.apiBody = result.body;
    this.purchaseItems = result.items;
  },
);

Then("the purchase data should be empty", function () {
  assert.equal(this.apiBody.success, true);
  assert.deepEqual(this.apiBody.data.content, []);
});

// API-CLIENT-012: Malformed JSON

When("the client submits a malformed purchase request", async function () {
  const first = JSON.stringify({ plantId: this.plant.id, quantity: 1 });
  const second = JSON.stringify({ plantId: this.plant.id, quantity: 2 });

  const response = await this.api.post(PURCHASES, {
    headers: {
      ...this.clientAuth.headers,
      "Content-Type": "application/json",
    },
    // A Buffer is sent as is. Playwright would re-encode a malformed JSON string.
    data: Buffer.from(first + second),
  });

  const text = await response.text();
  this.apiStatus = response.status();

  try {
    this.apiBody = text ? JSON.parse(text) : {};
  } catch {
    this.apiBody = { raw: text };
  }
});

// API-CLIENT-013: Stock restoration above the maximum integer value

Given(
  "the client bought {int} unit before the stock was raised to {int}",
  async function (quantity, stock) {
    this.sale = await purchaseAs(this, this.clientAuth.headers, this.plant.id, quantity);
    this.stockNeedsReset = true;
    await updatePlant(this, this.plant.id, { quantity: stock });
  },
);

When("the purchase is deleted by the Admin", async function () {
  const { headers } = await getAdminAuth(this);
  const response = await this.api.delete(`${SALES_ENDPOINT}/${this.sale.id}`, { headers });
  this.apiStatus = response.status();
});

Then("the plant stock should not become negative", async function () {
  const result = await getBuyInfo(this, this.plant.id, this.clientAuth.headers);
  assert.equal(result.status, 200);
  this.restoredStock = result.body.data.availableStock;
  assert.ok(this.restoredStock >= 0, `Available stock became ${this.restoredStock}.`);
});

// The workbook accepts either a correct restore or a safe rejection of the deletion.
Then("the stock and sale record should stay consistent", async function () {
  const { sales } = await plantState(this, this.plant);
  const deleted = this.apiStatus === 200;
  assert.equal(this.restoredStock, deleted ? MAX_STOCK + 1 : MAX_STOCK);
  assert.equal(sales.length, deleted ? 0 : 1);
});

// API-CLIENT-014: Numeric quantity sorting

When(
  "the client retrieves purchases sorted by quantity in ascending order",
  async function () {
    const result = await getPurchases(
      this,
      this.clientAuth.headers,
      "?sortBy=quantity&sortDir=asc",
    );

    this.apiStatus = result.status;
    this.apiBody = result.body;
    this.purchaseItems = result.items;
  },
);

Then(
  "the purchases should be sorted by numeric quantity ascending",
  function () {
    const quantities = this.purchaseItems.map((item) => Number(item.quantity));

    assert.ok(quantities.length >= 2);
    assert.ok(quantities.every(Number.isFinite));

    for (let i = 1; i < quantities.length; i++) {
      assert.ok(
        quantities[i - 1] <= quantities[i],
        "Purchase quantities are not sorted numerically ascending.",
      );
    }

    assert.deepEqual(
      this.purchaseItems
        .filter((item) => item.plantId === this.plant.id)
        .map((item) => item.quantity),
      [2, 10, 12],
    );
  },
);

// API-CLIENT-015: Deactivated client token

Given("the client account is deactivated", async function () {
  // The token is issued while the account is still active.
  await getActiveClientAuth(this);
  await deactivateClient(this);
});

When("the inactive client attempts to purchase the test plant", async function () {
  await postPurchase(this, this.plant.id, 1, this.clientAuth.headers);
});

Then("the inactive account error message should be returned", function () {
  assertErrorMessage(this, "Your account is inactive. Please contact support.");
});
