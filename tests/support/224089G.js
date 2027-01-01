// Shared setup for 224089G. Use a disposable, local QA Training App database.
const { test: base, expect } = require('@playwright/test');
const { randomUUID } = require('node:crypto');
const { loginApi, jsonResponse, credentials } = require('./api');

const categories = '/api/admin/categories';
const register = '/api/client/public/auth/register';
const clientLogin = '/api/client/public/auth/login';
const welcome = 'Registration successful. Please log in.';

function guest(overrides = {}) {
  const username = 'qa' + randomUUID().replaceAll('-', '').slice(0, 12);
  return { fullName: 'QA Test Student', username, email: username + '@example.com',
    password: 'Secure@123', confirmPassword: 'Secure@123', ...overrides };
}

async function signIn(page, role = 'admin') {
  const user = credentials(role);
  await page.goto('/' + role + '/login');
  await page.fill('#username', user.username);
  await page.fill('#password', user.password);
  await page.click('#login-submit');
  await expect(page).toHaveURL(role === 'admin' ? /\/admin\/dashboard$/ : /\/client\/plants$/);
}

// Only remember IDs returned by successful creates in this test. Never clear a table.
const test = base.extend({
  qa: async ({ request }, use) => {
    const { headers } = await loginApi(request);
    const created = [];
    function track(id, path = categories) {
      expect(id).toBeGreaterThan(0);
      created.push(path + '/' + id);
    }
    async function remember(response, path = categories) {
      const body = await jsonResponse(response, 201, 'Create test record at ' + path);
      track(body.data.id, path);
      return body;
    }
    async function add(name, parentId = null) {
      const response = await request.post(categories, { headers, data: { name, parentId } });
      return (await remember(response)).data;
    }
    try {
      await use({ headers, remember, add, track });
    } finally {
      // Reverse order removes children before parents. A 404 means already absent.
      for (const path of created.reverse()) {
        const result = await request.delete(path, { headers });
        expect.soft([200, 204, 404], 'Cleanup ' + path + ' got HTTP ' + result.status()).toContain(result.status());
      }
    }
  }
});

async function fieldError(page, id, message) {
  const error = page.locator('#' + id + '-error');
  await expect(error).toBeVisible();
  await expect(error).toHaveText(message);
  await expect(page.locator('#' + id)).toHaveClass(/is-invalid/);
  // Bootstrap shows red feedback below the field.
  const [r, g, b] = await error.evaluate(el => getComputedStyle(el).color.match(/\d+/g).map(Number));
  expect(r).toBeGreaterThan(Math.max(g, b));
  const inputBox = await page.locator('#' + id).boundingBox();
  expect((await error.boundingBox()).y).toBeGreaterThanOrEqual(inputBox.y + inputBox.height - 1);
}

module.exports = { test, expect, signIn, categories, guest, register, clientLogin, welcome,
  jsonResponse, fieldError };
