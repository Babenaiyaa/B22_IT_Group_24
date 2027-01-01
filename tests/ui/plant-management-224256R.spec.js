// Admin Plant Management UI cases PM-UI-001 to PM-UI-015, plus the submitted bug reports
// BUG-008, BUG-009 and BUG-010 (student 224256R).
// Expected results follow the submitted workbook and must not be changed to match app defects.
const { test, expect } = require('@playwright/test');
const { credentials, loginApi, jsonResponse, allPages } = require('../support/api');

const PLANTS_API = '/api/admin/plants';

let headers;
let categories;
let subCategory;
let fixtureNames;
let nameCounter = 0;

// Unique and within the 3-25 character limit. Registered so afterEach removes the plant if it was saved.
function uniqueName(prefix = 'PMUI') {
  nameCounter += 1;
  const name = `${prefix} ${Date.now().toString(36)}${nameCounter}`;
  fixtureNames.push(name);
  return name;
}

async function createPlant(request, overrides = {}) {
  const data = { name: uniqueName(), categoryId: subCategory.id, price: 100.5, quantity: 10, ...overrides };
  const body = await jsonResponse(await request.post(PLANTS_API, { headers, data }), 201, 'create fixture plant');
  return body.data;
}

async function loginAsAdmin(page) {
  const { username, password } = credentials('admin');
  await page.goto('/admin/login');
  await page.getByTestId('login-username').fill(username);
  await page.getByTestId('login-password').fill(password);
  await page.getByTestId('login-submit').click();
  await expect(page).toHaveURL(/\/admin\/dashboard$/);
}

const plantRows = (page) => page.getByTestId('plants-table').locator('tbody tr[data-id]');
const plantRow = (page, id) => page.getByTestId('plants-table').locator(`tbody tr[data-id="${id}"]`);

async function searchPlants(page, text) {
  await page.getByTestId('plant-search').fill(text);
  await page.getByTestId('plant-search-button').click();
}

async function plantsNamed(request, name) {
  const { items } = await allPages(request, PLANTS_API, headers);
  return items.filter((plant) => plant.name.toLowerCase() === name.toLowerCase());
}

// Opens Add Plant, fills valid values except for the given overrides, and saves.
async function submitNewPlant(page, overrides = {}) {
  const values = { name: uniqueName(), price: '100.00', quantity: '2', ...overrides };
  await page.goto('/admin/plants/add');
  await page.getByTestId('plant-name').fill(values.name);
  await page.getByTestId('plant-category').selectOption(String(subCategory.id));
  await page.getByTestId('plant-price').fill(values.price);
  await page.getByTestId('plant-quantity').fill(values.quantity);
  await page.getByTestId('plant-save').click();
  return values;
}

test.describe('UI Plant Management cases (224256R)', () => {
  test.beforeEach(async ({ page, request }) => {
    fixtureNames = [];
    ({ headers } = await loginApi(request, 'admin'));
    ({ items: categories } = await allPages(request, '/api/admin/categories', headers));
    subCategory = categories.find((category) => category.parentId);
    expect(subCategory, 'Precondition: at least one sub-category must exist.').toBeTruthy();
    await loginAsAdmin(page);
  });

  test.afterEach(async ({ request }) => {
    if (!fixtureNames.length) return;
    const names = fixtureNames.map((name) => name.toLowerCase());
    const { items } = await allPages(request, PLANTS_API, headers);
    for (const plant of items.filter((item) => names.includes(item.name.toLowerCase()))) {
      await jsonResponse(await request.delete(`${PLANTS_API}/${plant.id}`, { headers }), 200, `delete fixture plant ${plant.id}`);
    }
  });

  test('PM-UI-001: plant list shows Name, Category, Price and Quantity', async ({ page, request }) => {
    const plant = await createPlant(request, { price: 123.45, quantity: 8 });
    await page.goto('/admin/plants');

    for (const column of ['Name', 'Category', 'Price', 'Quantity']) {
      await expect(page.getByRole('columnheader', { name: column })).toBeVisible();
    }
    await searchPlants(page, plant.name);
    const cells = plantRow(page, plant.id).locator('td');
    await expect(cells.nth(0)).toHaveText(plant.name);
    await expect(cells.nth(1)).toContainText(subCategory.name);
    await expect(cells.nth(2)).toHaveText('123.45');
    await expect(cells.nth(3)).toHaveText('8');
  });

  test('PM-UI-002: search by partial plant name regardless of case', async ({ page, request }) => {
    const plant = await createPlant(request, { name: uniqueName('PmFind') });
    const fragment = plant.name.slice(2);
    await page.goto('/admin/plants');

    for (const text of [fragment, fragment.toLowerCase(), fragment.toUpperCase()]) {
      await page.getByTestId('plant-reset-button').click();
      await expect(plantRows(page)).not.toHaveCount(1);
      await searchPlants(page, text);
      await expect(plantRows(page).locator('.plant-name'), `search "${text}"`).toHaveText([plant.name]);
    }
  });

  test('PM-UI-003: main category filter includes plants of every sub-category', async ({ page, request }) => {
    const subCategories = categories.filter((category) => category.parentId);
    const siblings = subCategories.filter((category) => category.parentId === subCategory.parentId);
    const outsider = subCategories.find((category) => category.parentId !== subCategory.parentId);
    // A shared prefix keeps the result on one page, away from the BUG-009 pagination defect.
    const prefix = `PmF${Date.now().toString(36)}`;
    const expectedNames = [];
    for (const category of siblings) {
      expectedNames.push((await createPlant(request, { name: uniqueName(prefix), categoryId: category.id })).name);
    }
    if (outsider) await createPlant(request, { name: uniqueName(prefix), categoryId: outsider.id });

    await page.goto('/admin/plants');
    await searchPlants(page, prefix);
    await expect(plantRows(page)).toHaveCount(siblings.length + (outsider ? 1 : 0));
    await page.getByTestId('plant-category-filter').selectOption(String(subCategory.parentId));
    await page.getByTestId('plant-search-button').click();

    await expect(plantRows(page)).toHaveCount(expectedNames.length);
    expect((await plantRows(page).locator('.plant-name').allInnerTexts()).sort()).toEqual(expectedNames.sort());
  });

  test('PM-UI-004: plants are sorted by name ascending by default', async ({ page, request }) => {
    await createPlant(request, { name: uniqueName('AAA') });
    await createPlant(request, { name: uniqueName('aab') });
    await page.goto('/admin/plants');

    await expect(page.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'ascending');
    await expect(plantRows(page).first()).toBeVisible();
    const names = (await plantRows(page).locator('.plant-name').allInnerTexts()).map((name) => name.toLowerCase());
    expect(names.length).toBeGreaterThan(1);
    expect(names).toEqual([...names].sort());
  });

  test('PM-UI-005 / BUG-008: Low badge appears only when quantity is below 5', async ({ page, request }) => {
    await page.goto('/admin/plants');

    for (const [quantity, badgeCount] of [[0, 1], [4, 1], [5, 0], [6, 0]]) {
      const plant = await createPlant(request, { quantity });
      await searchPlants(page, plant.name);
      const row = plantRow(page, plant.id);
      await expect(row.locator('.quantity-value')).toHaveText(String(quantity));
      await expect.soft(row.getByText('Low', { exact: true }), `Low badges at quantity ${quantity}`).toHaveCount(badgeCount);
    }
  });

  test('PM-UI-006: every price shows two decimal places', async ({ page, request }) => {
    // Whole number, one decimal and two decimals; the AAA prefix places them on the first page.
    for (const price of [7, 7.5, 7.25]) await createPlant(request, { name: uniqueName('AAA'), price });
    await page.goto('/admin/plants');

    await expect(plantRows(page).first()).toBeVisible();
    const prices = await plantRows(page).locator('.plant-price').allInnerTexts();
    expect(prices).toEqual(expect.arrayContaining(['7.00', '7.50', '7.25']));
    for (const price of prices) expect(price).toMatch(/^[\d,]+\.\d{2}$/);
  });

  test('PM-UI-007: empty plant list message', async ({ page }) => {
    // Simulates the "no plant records" precondition in the browser so that real plants are not deleted.
    await page.route((url) => url.pathname === PLANTS_API, (route) => route.fulfill({
      json: {
        success: true,
        message: 'Plants retrieved successfully',
        data: { content: [], page: 1, size: 10, totalElements: 0, totalPages: 0, first: true, last: true }
      }
    }));
    await page.goto('/admin/plants');

    await expect(page.getByText('No plants found', { exact: true })).toBeVisible();
    await expect(plantRows(page)).toHaveCount(0);
  });

  test('PM-UI-008: Add Plant button opens the Add Plant page', async ({ page }) => {
    await page.goto('/admin/plants');
    await page.getByTestId('add-plant').click();

    await expect(page).toHaveURL(/\/admin\/plants\/add$/);
    await expect(page.getByTestId('plant-name')).toBeVisible();
  });

  test('PM-UI-009: create a plant with valid fields', async ({ page, request }) => {
    const values = await submitNewPlant(page, { price: '150.75', quantity: '12' });

    await expect(page).toHaveURL(/\/admin\/plants$/);
    await expect(page.getByTestId('page-alert')).toHaveText('Plant created successfully');
    const saved = await plantsNamed(request, values.name);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ categoryId: subCategory.id, price: 150.75, quantity: 12 });
  });

  test('PM-UI-010: missing plant name shows a validation message', async ({ page }) => {
    await submitNewPlant(page, { name: '' });

    await expect(page.getByTestId('plant-name-error')).toHaveText('Plant name is required');
    await expect(page).toHaveURL(/\/admin\/plants\/add$/);
  });

  test('PM-UI-011: duplicate plant name with different case is rejected', async ({ page, request }) => {
    const existing = await createPlant(request, { name: uniqueName('PmDup') });
    await submitNewPlant(page, { name: existing.name.toUpperCase() });

    await expect(page.getByText('Plant name already exists', { exact: true })).toBeVisible();
    expect(await plantsNamed(request, existing.name)).toHaveLength(1);
  });

  test('PM-UI-012: price above 10000.00 shows a validation message', async ({ page, request }) => {
    const values = await submitNewPlant(page, { price: '10000.01' });

    await expect(page.getByTestId('plant-price-error')).toHaveText('Price cannot exceed 10000.00');
    expect(await plantsNamed(request, values.name)).toHaveLength(0);
  });

  test('PM-UI-013: negative quantity shows a validation message', async ({ page, request }) => {
    const values = await submitNewPlant(page, { quantity: '-1' });

    await expect(page.getByTestId('plant-quantity-error')).toHaveText('Quantity cannot be negative');
    expect(await plantsNamed(request, values.name)).toHaveLength(0);
  });

  test('PM-UI-014: category dropdown offers only sub-categories', async ({ page }) => {
    const subCategoryIds = categories.filter((category) => category.parentId).map((category) => String(category.id));
    await page.goto('/admin/plants/add');

    // The first option is the empty "Select a category" placeholder.
    const options = page.getByTestId('plant-category').locator('option:not([value=""])');
    await expect(options).toHaveCount(subCategoryIds.length);
    const optionIds = await options.evaluateAll((elements) => elements.map((element) => element.value));
    expect(optionIds.sort()).toEqual(subCategoryIds.sort());
  });

  test('PM-UI-015: edit a plant and see the success message', async ({ page, request }) => {
    const plant = await createPlant(request, { price: 100.5 });
    await page.goto('/admin/plants');
    await searchPlants(page, plant.name);
    await page.getByRole('link', { name: `Edit ${plant.name}`, exact: true }).click();
    await expect(page.getByTestId('plant-name')).toHaveValue(plant.name);
    await page.getByTestId('plant-price').fill('222.25');
    await page.getByTestId('plant-save').click();

    await expect(page).toHaveURL(/\/admin\/plants$/);
    await expect(page.getByTestId('page-alert')).toHaveText('Plant updated successfully');
    const [saved] = await plantsNamed(request, plant.name);
    expect(saved).toMatchObject({ id: plant.id, price: 222.25, quantity: plant.quantity });
  });

  // Additional tests for submitted bug reports. They assert the SRS v2.2 behaviour, so they fail until the app is fixed.
  test('BUG-009: page 2 continues from page 1 without skipping a plant', async ({ page, request }) => {
    const { total } = await allPages(request, PLANTS_API, headers);
    for (let count = total; count < 11; count += 1) await createPlant(request);
    const { items: allPlants } = await allPages(request, PLANTS_API, headers);
    const expectedNames = allPlants.slice(10, 20).map((plant) => plant.name);

    await page.goto('/admin/plants');
    await expect(plantRows(page)).toHaveCount(10);
    await page.getByRole('button', { name: 'Page 2', exact: true }).click();

    await expect(page.getByRole('button', { name: 'Page 2', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(plantRows(page).locator('.plant-name')).toHaveText(expectedNames);
    await expect(page.getByTestId('list-summary'))
      .toHaveText(`Showing 11–${10 + expectedNames.length} of ${allPlants.length} plants`);
  });

  test('BUG-010: Add Plant form rejects a price of 0', async ({ page }) => {
    await submitNewPlant(page, { price: '0', quantity: '1' });

    await expect(page.getByTestId('plant-price-error')).toHaveText('Price must be greater than 0');
    await expect(page).toHaveURL(/\/admin\/plants\/add$/);
  });
});
