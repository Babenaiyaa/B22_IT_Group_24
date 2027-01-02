// Helpers for the Category Management and Client Registration scenarios (student 224089G).
const { expect } = require('@playwright/test');
const { randomUUID } = require('node:crypto');
const { jsonResponse, allPages } = require('./api');
const { getAdminAuth } = require('./sales');

const CATEGORIES = '/api/admin/categories';
const REGISTER = '/api/client/public/auth/register';

// Registered accounts cannot be deleted through the app, so every one gets a unique name.
function newClient(overrides = {}) {
  const username = `qa${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  return {
    fullName: 'QA Test Student',
    username,
    email: `${username}@example.com`,
    password: 'Secure@123',
    confirmPassword: 'Secure@123',
    ...overrides
  };
}

async function callCategories(world, method, path = '', data) {
  const { headers } = await getAdminAuth(world);
  const response = await world.api[method](`${CATEGORIES}${path}`, { headers, ...(data && { data }) });
  world.response = { status: response.status(), body: await response.json() };
  // The shared After hook deletes everything recorded here, sub-categories first.
  if (method === 'post' && response.status() === 201) world.createdCategories.push(world.response.body.data);
  return world.response;
}

async function allCategories(world) {
  const { headers } = await getAdminAuth(world);
  return (await allPages(world.api, CATEGORIES, headers)).items;
}

async function addCategory(world, name, parentId = null) {
  const { headers } = await getAdminAuth(world);
  const response = await world.api.post(CATEGORIES, { headers, data: { name, parentId } });
  const { data } = await jsonResponse(response, 201, `create category ${name}`);
  world.createdCategories.push(data);
  return data;
}

/** Reuse a category the database already has (names are unique ignoring case), otherwise create it. */
async function ensureCategory(world, name) {
  const existing = (await allCategories(world)).find((item) => item.name.toLowerCase() === name.toLowerCase());
  return existing || addCategory(world, name);
}

async function register(world, data) {
  world.registration = data;
  const response = await world.api.post(REGISTER, { data });
  world.response = { status: response.status(), body: await response.json() };
  return world.response;
}

/** The message is shown in red below its field. */
async function expectFieldError(page, id, message) {
  const field = page.locator(`#${id}`);
  const error = page.locator(`#${id}-error`);
  await expect(error).toBeVisible();
  await expect(error).toHaveText(message);
  await expect(field).toHaveClass(/is-invalid/);
  const [r, g, b] = await error.evaluate((el) => getComputedStyle(el).color.match(/\d+/g).map(Number));
  expect(r).toBeGreaterThan(Math.max(g, b));
  const box = await field.boundingBox();
  expect((await error.boundingBox()).y).toBeGreaterThanOrEqual(box.y + box.height - 1);
}

module.exports = {
  CATEGORIES, REGISTER, newClient, callCategories, allCategories, addCategory, ensureCategory, register, expectFieldError
};
