const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");
const { expect } = require("@playwright/test");
const { credentials } = require("../support/api");
const {
  getAdminAuth,
  createFixturePlant,
  createAdminSaleFixture,
  getActiveClientAuth,
  findUnusedId,
  PLANTS_ENDPOINT,
  SALES_ENDPOINT,
} = require("../support/sales");
const {
  getClientB,
  purchaseAs,
  updatePlant,
  plantState,
} = require("../support/client-purchases");

const BUY_URL = (id) => `/client/plants/${id}/buy`;
const PURCHASES_URL = "/client/purchases";
const LOGIN_URL = "/client/login";
const EMPTY_MESSAGE = "You have not made any purchases yet.";

// Common helpers

async function submitLogin(page, { username, password }) {
  await page.getByTestId("login-username").fill(username);
  await page.getByTestId("login-password").fill(password);
  await page.getByTestId("login-submit").click();
  await expect(page).not.toHaveURL(/\/client\/login/);
}

async function loginClient(page, account = credentials("client")) {
  await page.goto(LOGIN_URL);
  await submitLogin(page, account);
}

async function openBuyPage(page, plant) {
  await page.goto(BUY_URL(plant.id));
  await expect(page.getByTestId("buy-plant-name")).toHaveText(plant.name);
}

async function openPurchases(page) {
  await page.goto(PURCHASES_URL);
  // The list has loaded once it shows a purchase or the empty message.
  await expect(
    page.locator("#purchases-body tr[data-id]").or(page.getByText(EMPTY_MESSAGE)).first(),
  ).toBeVisible();
}

function purchaseRow(page, saleId) {
  return page.locator(`#purchases-body tr[data-id="${saleId}"]`);
}

async function createPlant(world, price, quantity) {
  world.plant = await createFixturePlant(world, { prefix: "CliPl", price, quantity });
  world.before = await plantState(world, world.plant);
}

// UI-CLIENT-001: Dynamic total price

Given("the client is logged in", async function () {
  await getActiveClientAuth(this);
  await loginClient(this.page);
});

Given(
  "an available plant with unit price {int} and stock {int} exists",
  async function (price, stock) {
    await createPlant(this, price, stock);
    await openBuyPage(this.page, this.plant);
    await expect(this.page.getByTestId("buy-available-stock")).toHaveText(String(stock));
  },
);

When(
  /^the client enters quantity (-?\d+(?:\.\d+)?)$/,
  async function (quantity) {
    await this.page.getByTestId("buy-quantity").fill(quantity);
  },
);

Then("the total price should update to {float}", async function (expectedTotal) {
  await expect(this.page.getByTestId("buy-total-price")).toHaveText(expectedTotal.toFixed(2));
});

async function assertNoPurchase(world) {
  assert.match(world.page.url(), /\/buy$/);
  assert.deepEqual(await plantState(world, world.plant), world.before);
}

Then("the purchase should not be submitted", async function () {
  await assertNoPurchase(this);
});

// UI-CLIENT-002 to UI-CLIENT-004: Quantity validation

When("the client leaves the purchase quantity blank", async function () {
  await this.page.getByTestId("buy-quantity").fill("");
});

When("attempts to submit the purchase", async function () {
  await this.page.getByTestId("confirm-purchase").click();
});

Then("the quantity error {string} should be displayed", async function (message) {
  await expect(this.page.getByTestId("buy-quantity-error")).toHaveText(message);
});

Then("no purchase should be created", async function () {
  await assertNoPurchase(this);
});

// UI-CLIENT-005: Quantity above available stock

When(
  "the client attempts to purchase more than the available stock",
  async function () {
    await this.page.getByTestId("buy-quantity").fill(String(this.plant.quantity + 1));
    await this.page.getByTestId("confirm-purchase").click();
  },
);

Then("the stock error {string} should be displayed", async function (message) {
  await expect(this.page.getByText(message).first()).toBeVisible();
});

Then(
  "the UI stock and purchase history should remain unchanged",
  async function () {
    await assertNoPurchase(this);
  },
);

// UI-CLIENT-006: Purchase all available stock

When("the client purchases all {int} available units", async function (quantity) {
  await this.page.getByTestId("buy-quantity").fill(String(quantity));
  await this.page.getByTestId("confirm-purchase").click();
});

Then("the client should be redirected to the purchases page", async function () {
  await expect(this.page).toHaveURL(/\/client\/purchases/);
});

Then("the success message {string} should be displayed", async function (message) {
  await expect(this.page.getByTestId("page-alert")).toContainText(message);
});

Then("the remaining stock should be {int}", async function (expectedStock) {
  await openBuyPage(this.page, this.plant);
  await expect(this.page.getByTestId("buy-available-stock")).toHaveText(String(expectedStock));
});

Then("the sale should record {int} units", async function (quantity) {
  const { sales } = await plantState(this, this.plant);
  assert.deepEqual(sales.map((sale) => sale.quantity), [quantity]);
});

// UI-CLIENT-007: Out-of-stock plant

Given("the selected plant has zero stock", async function () {
  await createPlant(this, 50, 0);
});

When("the client opens the purchase page", async function () {
  await openBuyPage(this.page, this.plant);
});

Then("the warning {string} should be displayed", async function (message) {
  const warning = this.page.getByTestId("out-of-stock-message");
  await expect(warning).toBeVisible();
  await expect(warning).toContainText(message);
});

Then("the Confirm Purchase button should be disabled", async function () {
  await expect(this.page.getByTestId("confirm-purchase")).toBeDisabled();
});

// UI-CLIENT-008: Unknown plant

When(
  "the client opens the purchase page for an unknown plant ID",
  async function () {
    const { headers } = await getAdminAuth(this);
    const id = await findUnusedId(this.api, headers, PLANTS_ENDPOINT);
    await this.page.goto(BUY_URL(id));
  },
);

Then("the error {string} should be displayed", async function (message) {
  await expect(this.page.getByTestId("not-found-message")).toBeVisible();
  await expect(this.page.getByTestId("not-found-message")).toHaveText(message);
  await expect(this.page.getByTestId("confirm-purchase")).toBeHidden();
});

// UI-CLIENT-009: Guest login and return

Given("the client is not logged in", async function () {
  await getActiveClientAuth(this);
});

Given(
  "a purchasable plant with unit price {int} and stock {int} exists",
  async function (price, stock) {
    await createPlant(this, price, stock);
  },
);

When("the guest opens a protected Buy Plant page", async function () {
  await this.page.goto(BUY_URL(this.plant.id));
});

Then(
  "the guest should be redirected to the client login page",
  async function () {
    await expect(this.page).toHaveURL(/\/client\/login/);
  },
);

When("the guest logs in successfully", async function () {
  await submitLogin(this.page, credentials("client"));
});

Then("the original purchase page should be displayed", async function () {
  await expect(this.page).toHaveURL(new RegExp(`${BUY_URL(this.plant.id)}$`));
  await expect(this.page.getByTestId("buy-plant-name")).toHaveText(this.plant.name);
});

// UI-CLIENT-010: Stock changes while purchase page is open

When("the available stock decreases to {int}", async function (stock) {
  // An Admin sale reduces the stock while the client's page stays open.
  await createAdminSaleFixture(this, this.plant.id, this.plant.quantity - stock);
  this.before = await plantState(this, this.plant);
  assert.equal(this.before.stock, stock);
});

Then("no additional stock should be deducted", async function () {
  await assertNoPurchase(this);
});

// UI-CLIENT-011: Purchase history details

Given(
  "the client bought {int} units at {int} before the plant price changed to {int}",
  async function (quantity, oldPrice, newPrice) {
    await createPlant(this, oldPrice, 5);
    this.sale = await purchaseAs(this, this.clientAuth.headers, this.plant.id, quantity);
    const updated = await updatePlant(this, this.plant.id, { price: newPrice });
    assert.equal(updated.price, newPrice);
  },
);

When("the client opens My Purchases", async function () {
  await openPurchases(this.page);
});

Then(
  "the purchase history should display plant name, quantity, unit price, total price and purchase date",
  async function () {
    // The app labels the plant name column "Plant".
    await expect(this.page.locator("#purchases-table thead th")).toContainText([
      "Plant",
      "Quantity",
      "Unit Price",
      "Total Price",
      "Purchase Date",
    ]);

    const row = purchaseRow(this.page, this.sale.id);
    await expect(row.locator(".purchase-plant")).toHaveText(this.plant.name);
    await expect(row.locator(".purchase-quantity")).toHaveText("2");
    await expect(row.locator(".purchase-date")).toHaveText(/\d{2} \w{3} \d{4}/);
  },
);

Then("the historical unit price should remain {float}", async function (price) {
  await expect(
    purchaseRow(this.page, this.sale.id).locator(".purchase-unit-price"),
  ).toHaveText(price.toFixed(2));
});

Then("the historical total price should remain {float}", async function (total) {
  await expect(
    purchaseRow(this.page, this.sale.id).locator(".purchase-total"),
  ).toHaveText(total.toFixed(2));
});

// UI-CLIENT-012: Sort by total price

Given(
  "the client has purchases with total prices {int}, {int} and {int}",
  async function (first, second, third) {
    await createPlant(this, 100, 10);
    for (const total of [first, second, third]) {
      await purchaseAs(this, this.clientAuth.headers, this.plant.id, total / 100);
    }
    await openPurchases(this.page);
  },
);

async function sortByTotalPrice(page, direction) {
  const header = page.locator('#purchases-table th[data-sort="totalPrice"]');
  // Each click switches the direction.
  for (let click = 0; click < 2; click++) {
    if ((await header.getAttribute("aria-sort")) === direction) return;
    await Promise.all([
      page.waitForResponse((response) => response.url().includes("sortBy=totalPrice")),
      header.getByRole("button").click(),
    ]);
  }
  await expect(header).toHaveAttribute("aria-sort", direction);
}

async function assertTotals(world, expected) {
  const rows = world.page
    .locator("#purchases-body tr")
    .filter({ hasText: world.plant.name });
  await expect(rows.locator(".purchase-total")).toHaveText(expected);
}

When("the client sorts purchases by total price ascending", async function () {
  await sortByTotalPrice(this.page, "ascending");
});

Then("purchases should appear in ascending numeric order", async function () {
  await assertTotals(this, ["100.00", "200.00", "300.00"]);
});

When("the client sorts purchases by total price descending", async function () {
  await sortByTotalPrice(this.page, "descending");
});

Then("purchases should appear in descending numeric order", async function () {
  await assertTotals(this, ["300.00", "200.00", "100.00"]);
});

// UI-CLIENT-013: Empty purchase history

Given("the client has no purchase history", async function () {
  const response = await this.api.get("/api/client/purchases", { headers: this.clientAuth.headers });
  assert.equal(
    (await response.json()).data.totalElements,
    0,
    "This scenario needs a client account with no purchases.",
  );
});

Then("the message {string} should be displayed", async function (message) {
  await expect(this.page.getByText(message, { exact: true })).toBeVisible();
});

// UI-CLIENT-014: Client purchase privacy

Given(
  "Client A and Client B have separate purchase histories",
  async function () {
    const clientA = await getActiveClientAuth(this);
    this.clientB = await getClientB(this);

    const plantA = await createFixturePlant(this, { prefix: "CliA", quantity: 5 });
    const plantB = await createFixturePlant(this, { prefix: "CliB", quantity: 5 });
    this.saleA = await purchaseAs(this, clientA.headers, plantA.id, 1);
    this.saleB = await purchaseAs(this, this.clientB.headers, plantB.id, 1);

    await loginClient(this.page);
  },
);

When("Client A opens My Purchases", async function () {
  await openPurchases(this.page);
});

Then("only Client A purchases should be displayed", async function () {
  await expect(purchaseRow(this.page, this.saleA.id)).toBeVisible();
  await expect(purchaseRow(this.page, this.saleB.id)).toHaveCount(0);
});

When("Client B opens My Purchases", async function () {
  // A separate browser context keeps the two logins apart.
  const context = await this.context.browser().newContext({ baseURL: this.baseURL });
  this.extraContexts.push(context);
  this.pageB = await context.newPage();
  await loginClient(this.pageB, this.clientB);
  await openPurchases(this.pageB);
});

Then("only Client B purchases should be displayed", async function () {
  await expect(purchaseRow(this.pageB, this.saleB.id)).toBeVisible();
  await expect(purchaseRow(this.pageB, this.saleA.id)).toHaveCount(0);
});

// UI-CLIENT-015: Admin deletes purchase

Given("Client A has an existing purchase", async function () {
  const clientA = await getActiveClientAuth(this);
  await createPlant(this, 200, 5);
  this.sale = await purchaseAs(this, clientA.headers, this.plant.id, 1);

  await loginClient(this.page);
  await openPurchases(this.page);
  await expect(purchaseRow(this.page, this.sale.id)).toBeVisible();
});

When("an administrator deletes that sale", async function () {
  const { headers } = await getAdminAuth(this);
  const response = await this.api.delete(`${SALES_ENDPOINT}/${this.sale.id}`, { headers });
  assert.equal(response.status(), 200);
});

Then("the deleted purchase should no longer be displayed", async function () {
  await expect(purchaseRow(this.page, this.sale.id)).toHaveCount(0);
});
