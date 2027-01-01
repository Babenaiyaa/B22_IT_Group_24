const assert = require("node:assert/strict");
const { Given, When, Then } = require("@cucumber/cucumber");
const { loginApi } = require("../support/api");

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

async function purchaseSnapshot(world, headers, plantId) {
  const plant = await getBuyInfo(world, plantId, headers);
  const purchases = await getPurchases(world, headers);

  assert.equal(plant.status, 200);
  assert.equal(purchases.status, 200);

  return {
    stock: plant.body.data.availableStock,
    purchases: purchases.items.length,
  };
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

Given("the client is authenticated", async function () {
  this.clientAuth = await loginApi(this.api, "client");
});

Given("the client is not authenticated", async function () {
  this.clientAuth = null;
  this.observerAuth = await loginApi(this.api, "client");
});

When(
  "the client requests buy information for plant ID {int}",
  async function (plantId) {
    const result = await getBuyInfo(
      this,
      plantId,
      this.clientAuth?.headers || {},
    );

    this.apiStatus = result.status;
    this.apiBody = result.body;
  },
);

Then("the client API response status should be {int}", function (expectedStatus) {
  assert.equal(this.apiStatus, expectedStatus);
});

Then(
  "the plant buy information should match the expected details",
  function () {
    assert.equal(this.apiBody.success, true);
    assert.equal(this.apiBody.data.plantId, 1);
    assert.equal(this.apiBody.data.plantName, "Aloe Premium");
    assert.equal(this.apiBody.data.unitPrice, 350);
    assert.equal(this.apiBody.data.availableStock, 19);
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
});

// API-CLIENT-007: Successful purchase

Given(
  "the available stock for plant ID {int} is sufficient",
  async function (plantId) {
    this.purchasePlantId = plantId;

    const result = await getBuyInfo(this, plantId, this.clientAuth.headers);
    assert.equal(result.status, 200);
    assert.ok(
      result.body.data.availableStock >= 2,
      "The plant must have at least two available units.",
    );

    this.beforePurchase = await purchaseSnapshot(
      this,
      this.clientAuth.headers,
      plantId,
    );
  },
);

When(
  "the client purchases {int} units of plant ID {int}",
  async function (quantity, plantId) {
    await postPurchase(this, plantId, quantity, this.clientAuth.headers);
  },
);

Then("the purchase details should be correct", function () {
  assert.equal(this.apiBody.success, true);
  assert.equal(this.apiBody.data.plantId, 1);
  assert.equal(this.apiBody.data.plantName, "Aloe Premium");
  assert.equal(this.apiBody.data.quantity, 2);
  assert.equal(this.apiBody.data.unitPrice, 350);
  assert.equal(this.apiBody.data.totalPrice, 700);
});

Then("the plant stock should decrease by {int}", async function (quantity) {
  const result = await getBuyInfo(
    this,
    this.purchasePlantId,
    this.clientAuth.headers,
  );

  assert.equal(result.status, 200);
  assert.equal(
    result.body.data.availableStock,
    this.beforePurchase.stock - quantity,
  );
});

Then("one purchase record should be created", async function () {
  const result = await getPurchases(this, this.clientAuth.headers);

  assert.equal(
    result.items.length,
    this.beforePurchase.purchases + 1,
    "Expected exactly one additional purchase record.",
  );
});

// API-CLIENT-008: Zero quantity

When(
  "the client attempts to purchase {int} units of plant ID {int}",
  async function (quantity, plantId) {
    this.snapshot = await purchaseSnapshot(
      this,
      this.clientAuth.headers,
      plantId,
    );

    await postPurchase(this, plantId, quantity, this.clientAuth.headers);
  },
);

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
    const headers = this.clientAuth?.headers || this.observerAuth.headers;
    const result = await purchaseSnapshot(this, headers, 1);

    assert.equal(result.stock, this.snapshot.stock);
    assert.equal(result.purchases, this.snapshot.purchases);
  },
);

// API-CLIENT-009: Out-of-stock purchase

Given("plant ID 3 is out of stock", async function () {
  const result = await getBuyInfo(this, 3, this.clientAuth.headers);

  assert.equal(result.status, 200);
  assert.equal(result.body.data.availableStock, 0);

  this.outOfStockSnapshot = await purchaseSnapshot(
    this,
    this.clientAuth.headers,
    3,
  );
});

Then("no purchase record should be created", async function () {
  const result = await getPurchases(this, this.clientAuth.headers);

  assert.equal(result.items.length, this.outOfStockSnapshot.purchases);
});

// API-CLIENT-010: Guest purchase

When(
  "the guest attempts to purchase {int} units of plant ID {int}",
  async function (quantity, plantId) {
    this.guestSnapshot = await purchaseSnapshot(
      this,
      this.observerAuth.headers,
      plantId,
    );

    this.snapshot = this.guestSnapshot;

    await postPurchase(this, plantId, quantity, {});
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
  assert.deepEqual(this.apiBody.data, []);
});

// API-CLIENT-012: Malformed JSON

When("the client submits a malformed purchase request", async function () {
  this.snapshot = await purchaseSnapshot(this, this.clientAuth.headers, 1);

  const response = await this.api.post(PURCHASES, {
    headers: {
      ...this.clientAuth.headers,
      "Content-Type": "application/json",
    },
    data: '{"plantId":1,"quantity":1}{"plantId":1,"quantity":2}',
  });

  const text = await response.text();
  this.apiStatus = response.status();

  try {
    this.apiBody = text ? JSON.parse(text) : {};
  } catch {
    this.apiBody = { raw: text };
  }
});

// API-CLIENT-013: Pending until the admin API workflow is verified

Given("a purchase exists for a plant near its stock limit", function () {
  return "pending";
});

When(
  "the purchase is deleted through the designated API operation",
  function () {
    return "pending";
  },
);

Then("the stock restoration should follow the expected limit", function () {
  return "pending";
});

Then("the purchase deletion result should be correct", function () {
  return "pending";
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
  },
);

// API-CLIENT-015: Pending until the inactive-account workflow is verified

Given("the client account is deactivated", function () {
  return "pending";
});

When("the inactive client attempts to purchase a plant", function () {
  return "pending";
});

Then("the inactive account error message should be returned", function () {
  return "pending";
});
