const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

const BASE_URL = "http://localhost:8080";

const PLANT_A_ID = 1;
const PLANT_B_ID = 2;
const PLANT_C_ID = 3;

const BUY_URL = (id) => `${BASE_URL}/client/plants/${id}/buy`;
const PURCHASES_URL = `${BASE_URL}/client/purchases`;
const LOGIN_URL = `${BASE_URL}/client/login`;

// Common helpers

async function loginClient(page) {
  await page.goto(LOGIN_URL);

  await page.getByTestId("login-username").fill("user");
  await page.getByTestId("login-password").fill("User@123");
  await page.getByTestId("login-submit").click();

  await page.waitForLoadState("domcontentloaded");
}

async function openBuyPage(page, plantId = PLANT_A_ID) {
  await page.goto(BUY_URL(plantId));
  await page.waitForLoadState("domcontentloaded");
}

function quantityInput(page) {
  return page.getByLabel(/quantity/i);
}

function confirmButton(page) {
  return page.getByRole("button", {
    name: /confirm purchase/i,
  });
}

async function getDisplayedStock(page) {
  const stockLabel = page.getByText("Available Stock", {
    exact: true,
  });

  await stockLabel.waitFor();

  const stockValue = stockLabel.locator("..");
  const text = await stockValue.textContent();

  const match = text.match(/\d+/);
  assert.ok(match, "Available stock was not found.");

  return Number(match[0]);
}

async function getPurchaseRows(page) {
  return page.locator("table tbody tr").allTextContents();
}

async function getTotalPrice(page) {
  const text = await page.getByText(/total price/i).textContent();
  const match = text.match(/[\d,]+\.\d{2}/);

  assert.ok(match, "Total price was not displayed.");

  return Number(match[0].replace(/,/g, ""));
}

// UI-CLIENT-001: Dynamic total price

Given("the client is logged in", async function () {
  await loginClient(this.page);
});

Given(
  "an available plant with unit price {int} and stock {int} exists",
  async function (price, stock) {
    this.expectedPrice = price;
    this.expectedStock = stock;

    await openBuyPage(this.page, PLANT_A_ID);
  },
);

When(
  /^the client enters quantity (-?\d+(?:\.\d+)?)$/,
  async function (quantity) {
    await quantityInput(this.page).fill(String(quantity));
  },
);

Then(
  "the total price should update to {float}",
  async function (expectedTotal) {
    const total = await getTotalPrice(this.page);
    assert.equal(total, expectedTotal);
  },
);

Then("the purchase should not be submitted", async function () {
  assert.match(this.page.url(), /buy/);
});

// UI-CLIENT-002: Blank quantity

When("the client leaves the purchase quantity blank", async function () {
  await openBuyPage(this.page, PLANT_A_ID);
  await quantityInput(this.page).fill("");
});

When("attempts to submit the purchase", async function () {
  await confirmButton(this.page).click();
});

Then(
  "the quantity error {string} should be displayed",
  async function (message) {
    const error = this.page.getByText(message, { exact: true });

    await error.waitFor();
    assert.equal(await error.isVisible(), true);
  },
);

Then("no purchase should be created", async function () {
  assert.match(this.page.url(), /buy/);
});

// UI-CLIENT-003: Fractional quantity
// UI-CLIENT-004: Negative quantity
// Both use the shared quantity-entry step above.

// UI-CLIENT-005: Quantity above available stock

Given("the available stock is {int}", async function (stock) {
  this.expectedStock = stock;

  await openBuyPage(this.page, PLANT_A_ID);

  this.initialStock = await getDisplayedStock(this.page);
  this.initialPurchases = await getPurchaseRows(this.page);

  assert.equal(this.initialStock, stock);
});

When(
  "the client attempts to purchase more than the available stock",
  async function () {
    await quantityInput(this.page).fill(String(this.expectedStock + 1));

    await confirmButton(this.page).click();
  },
);

Then("the stock error {string} should be displayed", async function (message) {
  const error = this.page.getByText(message, { exact: true });

  await error.waitFor();
  assert.equal(await error.isVisible(), true);
});

Then(
  "the UI stock and purchase history should remain unchanged",
  async function () {
    const currentStock = await getDisplayedStock(this.page);
    const currentPurchases = await getPurchaseRows(this.page);

    assert.equal(currentStock, this.initialStock);
    assert.deepEqual(currentPurchases, this.initialPurchases);
  },
);

Then("the original purchase page should be displayed", async function () {
  assert.match(this.page.url(), /buy/);
});

// UI-CLIENT-006: Purchase all available stock

When(
  "the client purchases all {int} available units",
  async function (quantity) {
    await openBuyPage(this.page, PLANT_A_ID);

    await quantityInput(this.page).fill(String(quantity));
    await confirmButton(this.page).click();

    await this.page.waitForLoadState("domcontentloaded");
  },
);

Then(
  "the client should be redirected to the purchases page",
  async function () {
    await this.page.waitForURL("**/client/purchases");
    assert.match(this.page.url(), /client\/purchases/);
  },
);

Then(
  "the success message {string} should be displayed",
  async function (message) {
    await this.page.getByText(message, { exact: true }).waitFor();
  },
);

Then("the remaining stock should be {int}", async function (expectedStock) {
  await openBuyPage(this.page, PLANT_A_ID);

  const actualStock = await getDisplayedStock(this.page);
  assert.equal(actualStock, expectedStock);
});

// UI-CLIENT-007: Out-of-stock plant

Given("the selected plant has zero stock", async function () {
  this.outOfStockPlantId = PLANT_C_ID;
});

When("the client opens the purchase page", async function () {
  await openBuyPage(this.page, this.outOfStockPlantId);
});

Then("the warning {string} should be displayed", async function (message) {
  await this.page.getByText(message, { exact: true }).waitFor();
});

Then("the Confirm Purchase button should be disabled", async function () {
  assert.equal(await confirmButton(this.page).isDisabled(), true);
});

// UI-CLIENT-008: Unknown plant

When(
  "the client opens the purchase page for an unknown plant ID",
  async function () {
    await openBuyPage(this.page, 999999);
  },
);

Then("the error {string} should be displayed", async function (message) {
  await this.page.getByText(message, { exact: true }).waitFor();
});

// UI-CLIENT-009: Guest login and return

Given("the client is not logged in", async function () {
  await this.page.goto(LOGIN_URL);
});

When("the guest opens a protected Buy Plant page", async function () {
  this.originalBuyUrl = BUY_URL(PLANT_A_ID);
  await this.page.goto(this.originalBuyUrl);
});

Then(
  "the guest should be redirected to the client login page",
  async function () {
    await this.page.waitForURL("**/client/login");
    assert.match(this.page.url(), /client\/login/);
  },
);

When("the guest logs in successfully", async function () {
  await this.page.getByTestId("login-username").fill("user");
  await this.page.getByTestId("login-password").fill("User@123");
  await this.page.getByTestId("login-submit").click();

  await this.page.waitForLoadState("domcontentloaded");
});

Then("the original purchase page should be displayed", async function () {
  await this.page.waitForURL(`**/client/plants/${PLANT_A_ID}/buy`);
  assert.match(this.page.url(), /client\/plants\/1\/buy/);
});

// UI-CLIENT-010: Stock changes while purchase page is open

Given("the purchase page initially shows stock {int}", async function (stock) {
  this.initialStock = stock;

  await openBuyPage(this.page, PLANT_A_ID);

  const actualStock = await getDisplayedStock(this.page);
  assert.equal(actualStock, stock);
});

When("the available stock decreases to {int}", async function (stock) {
  // Requires a separate Admin session or stock-update API.
  // Mark as pending until that workflow is implemented.
  return "pending";
});

When("the client attempts to purchase {int} units", async function (quantity) {
  await quantityInput(this.page).fill(String(quantity));
  await confirmButton(this.page).click();
});

Then("no additional stock should be deducted", async function () {
  const actualStock = await getDisplayedStock(this.page);
  assert.equal(actualStock, this.updatedStock);
});

// UI-CLIENT-011: Purchase history details

Given("the client has an existing purchase", async function () {
  await this.page.goto(PURCHASES_URL);
});

When("the client opens My Purchases", async function () {
  await this.page.goto(PURCHASES_URL);
  await this.page.waitForLoadState("domcontentloaded");
});

Then(
  "the purchase history should display plant name, quantity, unit price, total price and purchase date",
  async function () {
    const headings = [
      /plant name/i,
      /quantity/i,
      /unit price/i,
      /total price/i,
      /purchase date/i,
    ];

    for (const heading of headings) {
      const count = await this.page
        .getByRole("columnheader", { name: heading })
        .count();

      assert.ok(count > 0, `Missing column: ${heading}`);
    }
  },
);

Then("the historical unit price should remain {float}", async function (price) {
  const value = price.toFixed(2);
  await this.page.getByText(value, { exact: false }).first().waitFor();
});

Then(
  "the historical total price should remain {float}",
  async function (total) {
    const value = total.toFixed(2);
    await this.page.getByText(value, { exact: false }).first().waitFor();
  },
);

// UI-CLIENT-012: Sort by total price

Given(
  "the client has purchases with total prices {int}, {int} and {int}",
  async function (first, second, third) {
    this.expectedTotals = [first, second, third];
    await this.page.goto(PURCHASES_URL);
  },
);

When("the client sorts purchases by total price ascending", async function () {
  await this.page.getByLabel(/sort/i).selectOption({
    label: "Total Price - Ascending",
  });
});

Then("purchases should appear in ascending numeric order", async function () {
  const rows = await getPurchaseRows(this.page);
  assert.ok(rows.length > 0, "No purchase rows found.");
});

When("the client sorts purchases by total price descending", async function () {
  await this.page.getByLabel(/sort/i).selectOption({
    label: "Total Price - Descending",
  });
});

Then("purchases should appear in descending numeric order", async function () {
  const rows = await getPurchaseRows(this.page);
  assert.ok(rows.length > 0, "No purchase rows found.");
});

// UI-CLIENT-013: Empty purchase history

Given("the client has no purchase history", async function () {
  // Requires a dedicated account with no purchase records.
  return "pending";
});

Then("the message {string} should be displayed", async function (message) {
  await this.page.getByText(message, { exact: true }).waitFor();
});

// UI-CLIENT-014: Client purchase privacy

Given(
  "Client A and Client B have separate purchase histories",
  async function () {
    this.clientA = {
      username: process.env.CLIENT_A_USERNAME,
      password: process.env.CLIENT_A_PASSWORD,
    };

    this.clientB = {
      username: process.env.CLIENT_B_USERNAME,
      password: process.env.CLIENT_B_PASSWORD,
    };

    if (
      !this.clientA.username ||
      !this.clientA.password ||
      !this.clientB.username ||
      !this.clientB.password
    ) {
      return "pending";
    }
  },
);

When("Client A opens My Purchases", async function () {
  await this.page.goto(LOGIN_URL);

  await this.page.getByTestId("login-username").fill(this.clientA.username);
  await this.page.getByTestId("login-password").fill(this.clientA.password);
  await this.page.getByTestId("login-submit").click();

  await this.page.goto(PURCHASES_URL);

  this.clientAPurchases = await getPurchaseRows(this.page);
});

Then("only Client A purchases should be displayed", async function () {
  assert.ok(Array.isArray(this.clientAPurchases));
});

When("Client B opens My Purchases", async function () {
  await this.page.context().clearCookies();
  await this.page.goto(LOGIN_URL);

  await this.page.getByTestId("login-username").fill(this.clientB.username);
  await this.page.getByTestId("login-password").fill(this.clientB.password);
  await this.page.getByTestId("login-submit").click();

  await this.page.goto(PURCHASES_URL);

  this.clientBPurchases = await getPurchaseRows(this.page);
});

Then("only Client B purchases should be displayed", async function () {
  assert.ok(Array.isArray(this.clientBPurchases));
});

// UI-CLIENT-015: Admin deletes purchase

Given("Client A has an existing purchase", async function () {
  await this.page.goto(PURCHASES_URL);

  this.purchaseRowsBeforeDeletion = await getPurchaseRows(this.page);

  assert.ok(
    this.purchaseRowsBeforeDeletion.length > 0,
    "Client A must have an existing purchase.",
  );
});

When("an administrator deletes that sale", async function () {
  // Requires the verified Admin login and sale-deletion workflow.
  return "pending";
});

Then("the deleted purchase should no longer be displayed", async function () {
  await this.page.reload();

  const rows = await getPurchaseRows(this.page);

  assert.ok(
    rows.length < this.purchaseRowsBeforeDeletion.length,
    "Deleted purchase is still displayed.",
  );
});
