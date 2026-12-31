const { expect } = require('@playwright/test');

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin@123';
const CLIENT_USERNAME = process.env.USER_USERNAME || process.env.CLIENT_USERNAME || 'user';
const CLIENT_PASSWORD = process.env.USER_PASSWORD || process.env.CLIENT_PASSWORD || 'User@123';

async function login(page, role = 'admin') {
  const admin = role === 'admin';
  await page.goto(admin ? '/admin/dashboard' : '/client/login');
  const username = admin ? ADMIN_USERNAME : CLIENT_USERNAME;
  const password = admin ? ADMIN_PASSWORD : CLIENT_PASSWORD;

  const usernameInput = page.getByLabel(/username|user name/i).first();
  const passwordInput = page.getByLabel(/password/i).first();
  if (await usernameInput.isVisible().catch(() => false)) {
    await usernameInput.fill(username);
    await passwordInput.fill(password);
    await page.getByRole('button', { name: /log in|login|sign in/i }).click();
  }
  await expect(page).not.toHaveURL(/\/login(?:\?|$)/i);
}

async function navigateAdmin(page, path) {
  await login(page, 'admin');
  await page.goto(path);
}

async function waitForUserList(page) {
  await expect(page.getByRole('heading', { name: /^Users$/ })).toBeVisible();
  await expect(page.getByText(/^Loading(?:…|\.\.\.)$/)).toHaveCount(0, { timeout: 15000 });
  const error = page.getByText(/Unexpected server error|Users could not be loaded/i);
  const errorCount = await error.count();
  if (errorCount) {
    throw new Error(`User list failed to load: ${(await error.allInnerTexts()).join(' | ')}`);
  }
}

async function selectUserStatus(page, status) {
  const filter = page.getByRole('combobox', { name: 'Status' });
  await filter.selectOption({ label: status });
  const closeAlert = page.getByRole('alert').getByRole('button', { name: /close/i });
  if (await closeAlert.isVisible().catch(() => false)) await closeAlert.click();
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByText(/^Loading(?:…|\.\.\.)$/)).toHaveCount(0, { timeout: 15000 });
  const error = page.getByRole('alert').filter({ hasText: /Unexpected server error/i });
  if (await error.count()) throw new Error(`User list filter ${status} failed: ${await error.innerText()}`);
  await expect(page.getByText('Users could not be loaded.', { exact: true })).toHaveCount(0);
}

async function visibleText(page) {
  return (await page.locator('body').innerText()).replace(/\s+/g, ' ').trim();
}

module.exports = {
  ADMIN_USERNAME,
  ADMIN_PASSWORD,
  CLIENT_USERNAME,
  CLIENT_PASSWORD,
  login,
  navigateAdmin,
  waitForUserList,
  selectUserStatus,
  visibleText
};
