// API steps for the Category Management and Client Registration scenarios (student 224089G).
// Shared status, message and field-error steps live in plant-management-api.steps.js.
const { Given, When, Then } = require('@cucumber/cucumber');
const { expect } = require('@playwright/test');
const { jsonResponse } = require('../support/api');
const { REGISTER, newClient, callCategories, addCategory, register } = require('../support/category-registration');

// ---------- Categories ----------

Given('the main category {string} exists', async function (name) {
  this.mainCategory = await addCategory(this, name);
});

Given('it has the sub-category {string}', async function (name) {
  this.childCategory = await addCategory(this, name, this.mainCategory.id);
});

// Existing categories are never deleted to empty the table; an unmatched search gives the empty result.
When('I request categories that match no name', async function () {
  await callCategories(this, 'get', `?search=none${Date.now()}`);
});

When('I create the category {string} through the API', async function (name) {
  await callCategories(this, 'post', '', { name, parentId: null });
});

When('I create the sub-category {string} through the API', async function (name) {
  await callCategories(this, 'post', '', { name, parentId: this.mainCategory.id });
});

When('I delete the main category through the API', async function () {
  await callCategories(this, 'delete', `/${this.mainCategory.id}`);
});

When('I request the main category by its ID', async function () {
  await callCategories(this, 'get', `/${this.mainCategory.id}`);
  expect(this.response.body.data?.id).toBe(this.mainCategory.id);
});

When('I rename the sub-category to {string} through the API', async function (name) {
  await callCategories(this, 'put', `/${this.childCategory.id}`, { name, parentId: this.mainCategory.id });
  expect(this.response.body.data?.id).toBe(this.childCategory.id);
});

Then('the category list should be empty with page {int} and size {int}', function (page, size) {
  expect(this.response.body.data).toMatchObject({ content: [], page, size, totalElements: 0 });
});

Then('the returned category should be {string} without a parent', function (name) {
  expect(this.response.body.data.id).toBeGreaterThan(0);
  expect(this.response.body.data).toMatchObject({ name, parentId: null, parentName: null });
});

Then('the returned category should be {string} under {string}', function (name, parentName) {
  expect(this.response.body.data.id).toBeGreaterThan(0);
  expect(this.response.body.data).toMatchObject({ name, parentId: this.mainCategory.id, parentName });
});

// ---------- Registration ----------

Given('a registered Client exists', async function () {
  this.existingClient = newClient();
  await jsonResponse(await this.api.post(REGISTER, { data: this.existingClient }), 201, 'register first Client');
});

When('a guest registers through the API with valid details', async function () {
  await register(this, newClient());
});

When('a guest registers through the API with that username in upper case', async function () {
  await register(this, newClient({ username: this.existingClient.username.toUpperCase() }));
});

When('a guest registers through the API with that email in upper case', async function () {
  await register(this, newClient({ email: this.existingClient.email.toUpperCase() }));
});

When('a guest registers through the API with {string} set to {string}', async function (field, value) {
  await register(this, newClient({ [field]: value }));
});

Then('the response should describe the new active Client', function () {
  const { username, fullName, email } = this.registration;
  const { data } = this.response.body;
  expect(data).toMatchObject({ username, fullName, email, role: 'CLIENT', status: 'ACTIVE' });
  expect(data.id).toBeGreaterThan(0);
  expect(Number.isFinite(Date.parse(data.registeredAt))).toBe(true);
});

Then('the response should not contain a token', function () {
  expect(this.response.body).not.toHaveProperty('token');
  expect(this.response.body.data).not.toHaveProperty('token');
});
