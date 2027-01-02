const { test, expect, signIn, guest, categories, register, welcome, fieldError } = require('../support/224089G');

async function openCategories(page) {
  await signIn(page);
  await page.goto('/admin/categories');
  await expect(page.locator('#list-summary')).toContainText(/\S/);
}

async function saveNewCategory(page, qa, name) {
  await page.fill('#name', name);
  const created = page.waitForResponse(r => r.url().endsWith(categories) && r.request().method() === 'POST');
  await page.click('#save-button');
  const response = await created;
  expect(response.status()).toBe(201);
  await expect(page).toHaveURL(/\/admin\/categories$/);
  // The redirect can discard the response body. Read the new ID from the list instead.
  const row = page.locator('#categories-body tr[data-id]').filter({
    has: page.getByRole('cell', { name, exact: true })
  });
  await expect(row.locator('.category-name')).toHaveText(name);
  qa.track(Number(await row.getAttribute('data-id')));
  await expect(page.locator('#page-alert')).toContainText('Category created successfully');
  return row;
}

test('CAT-UI-001 | Empty category list', async ({ page }) => {
  await signIn(page);
  await page.goto('/admin/categories');
  await expect(page.getByTestId('categories-empty')).toHaveText('No category found');
  await expect(page.locator('#categories-body tr[data-id]')).toHaveCount(0);
});

test('CAT-UI-002 | Add Garden without a parent', async ({ page, qa }) => {
  await signIn(page);
  await page.goto('/admin/categories/add');
  await expect(page.locator('#parentId')).toHaveValue('');
  const row = await saveNewCategory(page, qa, 'Garden');
  await expect(row.locator('.category-parent')).toHaveText('—');
});

test('CAT-UI-003 | Only main categories can be selected as parents', async ({ page, qa }) => {
  const garden = await qa.add('Garden');
  await qa.add('Shrubs', garden.id);
  await signIn(page);
  await page.goto('/admin/categories/add');
  await expect(page.locator('#parentId option:not([value=""])')).toHaveText(['Garden']);
  await page.selectOption('#parentId', { label: 'Garden' });
  const row = await saveNewCategory(page, qa, 'Trees');
  await expect(row.locator('.category-parent')).toHaveText('Garden');
});

async function invalidCategory(page, name, message) {
  await signIn(page);
  await page.goto('/admin/categories/add');
  await page.fill('#name', name);
  const posts = [];
  page.on('request', r => { if (r.method() === 'POST' && r.url().endsWith(categories)) posts.push(r.url()); });
  await page.click('#save-button');
  await fieldError(page, 'name', message);
  await expect(page).toHaveURL(/\/admin\/categories\/add$/);
  expect(posts).toHaveLength(0);
}

test('CAT-UI-004 | Reject spaces only', async ({ page }) => {
  await invalidCategory(page, '   ', 'Category name is required');
});

test('CAT-UI-005 | Reject 11 characters', async ({ page }) => {
  await invalidCategory(page, 'ABCDEFGHIJK', 'Category name must be between 3 and 10 characters');
});

test('CAT-UI-006 | Partial mixed-case search includes only matches', async ({ page, qa }) => {
  await qa.add('Outdoor');
  await qa.add('Indoor');
  await qa.add('Garden');
  await openCategories(page);
  const names = page.locator('#categories-body .category-name');
  await expect(names).toHaveCount(3);
  await page.getByTestId('category-search').fill('dOoR');
  await page.getByTestId('category-search-button').click();
  await expect(names).toHaveCount(2);
  expect((await names.allTextContents()).sort()).toEqual(['Indoor', 'Outdoor']);
});

test('CAT-UI-007 | Cancel deletion of Desert', async ({ page, qa }) => {
  await qa.add('Desert');
  await openCategories(page);
  await page.getByRole('button', { name: 'Delete Desert' }).click();
  await expect(page.getByTestId('confirm-message')).toContainText('Desert');
  await page.getByTestId('confirm-cancel').click();
  await expect(page.getByTestId('confirm-dialog')).toBeHidden();
  await expect(page.locator('#page-alert')).not.toContainText('Category deleted successfully');
  await page.reload();
  await expect(page.locator('.category-name')).toHaveText('Desert');
});

test('CAT-UI-008 | Rename QASub02 to QASub03 and retain QAIndoor', async ({ page, qa }) => {
  const parent = await qa.add('QAIndoor');
  const child = await qa.add('QASub02', parent.id);
  await openCategories(page);
  await page.getByRole('link', { name: 'Edit QASub02' }).click();
  await expect(page.locator('#name')).toHaveValue('QASub02');
  await page.fill('#name', 'QASub03');
  await page.click('#save-button');
  await expect(page).toHaveURL(/\/admin\/categories$/);
  await expect(page.locator('#page-alert')).toContainText('Category updated successfully');
  const row = page.locator('tr[data-id="' + child.id + '"]');
  await expect(row.locator('.category-name')).toHaveText('QASub03');
  await expect(row.locator('.category-parent')).toHaveText('QAIndoor');
});

const fields = ['fullName', 'email', 'username', 'password', 'confirmPassword'];

async function fillRegistration(page, changes = {}) {
  const data = guest({ fullName: 'UI Test User', password: 'SafePass123', confirmPassword: 'SafePass123', ...changes });
  await page.goto('/client/register');
  for (const field of fields) await page.fill('#' + field, data[field]);
}

test('REG-UI-001 | Five mandatory fields and masked password inputs', async ({ page }) => {
  await page.goto('/client/register');
  for (const field of fields) {
    await expect(page.locator('#' + field)).toBeVisible();
    await expect(page.locator('label[for="' + field + '"]')).toContainText('*');
  }
  for (const field of ['password', 'confirmPassword']) {
    await page.fill('#' + field, 'Secure@123');
    await expect(page.locator('#' + field)).toHaveAttribute('type', 'password');
  }
});

test('REG-UI-002 | Registration redirects to login without starting a session', async ({ page }) => {
  await fillRegistration(page);
  await page.click('#register-submit');
  await expect(page).toHaveURL(/\/client\/login$/);
  await expect(page.locator('#page-alert')).toContainText(welcome);
  expect(await page.evaluate(() => localStorage.getItem('qa.client.session'))).toBeNull();
});

async function invalidRegistration(page, changes, field, message) {
  await fillRegistration(page, changes);
  const posts = [];
  page.on('request', r => { if (r.method() === 'POST' && r.url().endsWith(register)) posts.push(r.url()); });
  await page.click('#register-submit');
  await fieldError(page, field, message);
  await expect(page).toHaveURL(/\/client\/register$/);
  expect(posts).toHaveLength(0);
}

test('REG-UI-003 | Reject a blank full name', async ({ page }) => {
  await invalidRegistration(page, { fullName: '' }, 'fullName', 'Full name is required');
});

test('REG-UI-004 | Reject mismatching passwords', async ({ page }) => {
  await invalidRegistration(page, { confirmPassword: 'SafePass124' }, 'confirmPassword', 'Passwords do not match');
});

test('REG-UI-005 | Reject password missing uppercase', async ({ page }) => {
  await invalidRegistration(page, { password: 'safepass123', confirmPassword: 'safepass123' },
    'password', 'Password must contain at least one uppercase letter, one lowercase letter and one number');
});

test('REG-UI-006 | Logged-in Client goes to the catalog', async ({ page }) => {
  await signIn(page, 'client');
  await page.goto('/client/register');
  await expect(page).toHaveURL(/\/client\/plants$/);
});

test('REG-UI-007 | Reject a hyphen in the username', async ({ page }) => {
  await invalidRegistration(page, { fullName: 'QA Username Tester', username: 'qa-user07',
    password: 'Secure@123', confirmPassword: 'Secure@123' },
    'username', 'Username can only contain letters, numbers and underscores');
});
