// UI steps for the Category Management and Client Registration scenarios (student 224089G).
// Category setup steps are shared with category-registration-api.steps.js.
const { Given, When, Then } = require('@cucumber/cucumber');
const { expect } = require('@playwright/test');
const {
  CATEGORIES, REGISTER, newClient, allCategories, ensureCategory, expectFieldError
} = require('../support/category-registration');

const FIELDS = ['fullName', 'email', 'username', 'password', 'confirmPassword'];

// ---------- Helpers ----------

const categoryNames = (page) => page.locator('#categories-body tr[data-id] .category-name');
const categoryRow = (page, name) => page.locator('#categories-body tr[data-id]').filter({
  has: page.getByRole('cell', { name, exact: true }).and(page.locator('.category-name'))
});

async function searchCategories(page, text) {
  await page.getByTestId('category-search').fill(text);
  await page.getByTestId('category-search-button').click();
}

/** Record POSTs so a scenario can prove that client-side validation stopped the request. */
function watchPosts(world, path) {
  world.posts = [];
  world.page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith(path)) world.posts.push(request.url());
  });
}

async function submitRegistration(world, changes = {}) {
  const data = newClient({
    fullName: 'UI Test User', password: 'SafePass123', confirmPassword: 'SafePass123', ...changes
  });
  await world.page.goto('/client/register');
  for (const field of FIELDS) await world.page.fill(`#${field}`, data[field]);
  watchPosts(world, REGISTER);
  await world.page.click('#register-submit');
}

// ---------- Categories ----------

Given('the categories {string}, {string} and {string} are available', async function (first, second, third) {
  for (const name of [first, second, third]) await ensureCategory(this, name);
});

When('I open the Categories page', async function () {
  await this.page.goto('/admin/categories');
  await expect(this.page.locator('#categories-body')).not.toContainText('Loading');
});

When('I open the Add Category page', async function () {
  await this.page.goto('/admin/categories/add');
});

// The database keeps its categories; an unmatched search shows the same empty state.
When('I search the categories for a name that does not exist', async function () {
  await searchCategories(this.page, `none${Date.now()}`);
});

When('I search the categories for {string}', async function (text) {
  await searchCategories(this.page, text);
});

When('I select the parent category {string}', async function (name) {
  await this.page.selectOption('#parentId', { label: name });
});

When('I save the new category {string}', async function (name) {
  await this.page.fill('#name', name);
  const created = this.page.waitForResponse((r) => r.url().endsWith(CATEGORIES) && r.request().method() === 'POST');
  await this.page.click('#save-button');
  const status = (await created).status();
  // The redirect can discard the response body, so look the new category up for cleanup.
  const saved = (await allCategories(this)).find((item) => item.name === name);
  if (status === 201 && saved) this.createdCategories.push(saved);
  expect(status).toBe(201);
});

When('I try to save the category name {string}', async function (name) {
  await this.page.fill('#name', name);
  watchPosts(this, CATEGORIES);
  await this.page.click('#save-button');
});

When('I start deleting the category {string} and cancel', async function (name) {
  await this.page.getByRole('button', { name: `Delete ${name}`, exact: true }).click();
  await expect(this.page.getByTestId('confirm-message')).toContainText(name);
  await this.page.getByTestId('confirm-cancel').click();
  await expect(this.page.getByTestId('confirm-dialog')).toBeHidden();
});

When('I rename the category {string} to {string} in the edit form', async function (from, to) {
  await this.page.getByRole('link', { name: `Edit ${from}`, exact: true }).click();
  await expect(this.page.locator('#name')).toHaveValue(from);
  await this.page.fill('#name', to);
  await this.page.click('#save-button');
});

Then('the category list should be empty with the message {string}', async function (message) {
  await expect(this.page.getByTestId('categories-empty')).toHaveText(message);
  await expect(categoryNames(this.page)).toHaveCount(0);
});

Then('no parent category should be selected', async function () {
  await expect(this.page.locator('#parentId')).toHaveValue('');
});

Then('the parent dropdown should offer only main categories including {string}', async function (name) {
  const expected = (await allCategories(this)).filter((item) => item.parentId === null).map((item) => item.name);
  expect(expected).toContain(name);
  const options = this.page.locator('#parentId option:not([value=""])');
  await expect(options).toHaveCount(expected.length);
  expect((await options.allTextContents()).sort()).toEqual(expected.sort());
});

Then('the Categories page should show the message {string}', async function (message) {
  await expect(this.page).toHaveURL(/\/admin\/categories$/);
  await expect(this.page.locator('#page-alert')).toContainText(message);
});

Then('the category {string} should be listed with parent {string}', async function (name, parent) {
  const row = categoryRow(this.page, name);
  await expect(row).toHaveCount(1);
  await expect(row.locator('.category-parent')).toHaveText(parent);
});

Then('the category should not be submitted', async function () {
  await expect(this.page).toHaveURL(/\/admin\/categories\/add$/);
  expect(this.posts).toHaveLength(0);
});

Then('only categories containing {string} should be listed, including {string} and {string}',
  async function (text, first, second) {
    const expected = (await allCategories(this)).map((item) => item.name.toLowerCase())
      .filter((name) => name.includes(text)).sort();
    expect(expected).toEqual(expect.arrayContaining([first.toLowerCase(), second.toLowerCase()]));
    await expect(categoryNames(this.page)).toHaveCount(expected.length);
    const listed = (await categoryNames(this.page).allTextContents()).map((name) => name.toLowerCase()).sort();
    expect(listed).toEqual(expected);
  });

Then('no category deletion message should be shown', async function () {
  await expect(this.page.locator('#page-alert')).not.toContainText('Category deleted successfully');
});

Then('the category {string} should still be listed after a page refresh', async function (name) {
  await this.page.reload();
  await expect(categoryRow(this.page, name)).toHaveCount(1);
});

// ---------- Registration ----------

When('a guest opens the registration page', async function () {
  await this.page.goto('/client/register');
});

When('a guest submits the registration form with valid details', async function () {
  await submitRegistration(this);
});

When('a guest submits the registration form with:', async function (table) {
  await submitRegistration(this, table.rowsHash());
});

When('the logged-in Client opens the registration page', async function () {
  await this.page.goto('/client/register');
});

Then('the five registration fields should be marked as mandatory', async function () {
  for (const field of FIELDS) {
    await expect(this.page.locator(`#${field}`)).toBeVisible();
    await expect(this.page.locator(`label[for="${field}"]`)).toContainText('*');
  }
});

Then('the password inputs should be masked', async function () {
  for (const field of ['password', 'confirmPassword']) {
    await this.page.fill(`#${field}`, 'Secure@123');
    await expect(this.page.locator(`#${field}`)).toHaveAttribute('type', 'password');
  }
});

Then('the Client Login page should show the message {string}', async function (message) {
  await expect(this.page).toHaveURL(/\/client\/login(?:\?|$)/);
  await expect(this.page.locator('#page-alert')).toContainText(message);
});

Then('no Client session should be started', async function () {
  expect(await this.page.evaluate(() => localStorage.getItem('qa.client.session'))).toBeNull();
});

Then('the {string} input should show the red error {string}', async function (field, message) {
  await expectFieldError(this.page, field, message);
});

Then('the registration should not be submitted', async function () {
  await expect(this.page).toHaveURL(/\/client\/register$/);
  expect(this.posts).toHaveLength(0);
});

Then('the Client should be redirected to the plant catalog', async function () {
  await expect(this.page).toHaveURL(/\/client\/plants$/);
});
