// Admin Plant Management API cases PM-API-001 to PM-API-015 (student 224256R).
// Expected results follow the submitted workbook and must not be changed to match app defects.
const { test, expect } = require('@playwright/test');
const { credentials, loginApi, jsonResponse, pageData, allPages, findClient, setUserStatus } = require('../support/api');

const PLANTS = '/api/admin/plants';

let headers;
let mainCategory;
let subCategory;
let otherSubCategory;
let createdPlantIds;
let nameCounter = 0;

// Unique and within the 3-25 character limit.
function uniqueName(prefix = 'PM') {
  nameCounter += 1;
  return `${prefix} ${Date.now().toString(36)}${nameCounter}`;
}

function validPlant(overrides = {}) {
  return { name: uniqueName(), categoryId: subCategory.id, price: 100.5, quantity: 10, ...overrides };
}

// Records every plant the app creates, including ones it should have rejected, so afterEach can remove it.
async function postPlant(request, data) {
  const response = await request.post(PLANTS, { headers, data });
  if (response.ok()) {
    const id = (await response.json()).data?.id;
    if (id) createdPlantIds.push(id);
  }
  return response;
}

async function createPlant(request, overrides = {}) {
  const body = await jsonResponse(await postPlant(request, validPlant(overrides)), 201, 'create fixture plant');
  return body.data;
}

async function getPlant(request, id) {
  const body = await jsonResponse(await request.get(`${PLANTS}/${id}`, { headers }), 200, `GET plant ${id}`);
  return body.data;
}

async function plantsNamed(request, name) {
  const { items } = await allPages(request, PLANTS, headers);
  return items.filter((plant) => plant.name.toLowerCase() === name.toLowerCase());
}

async function expectFieldError(request, data, field, message) {
  const body = await jsonResponse(await postPlant(request, data), 400, `POST plant with invalid ${field}`);
  expect(body.success).toBe(false);
  expect(body.errors?.[field]).toBe(message);
}

test.describe('API Plant Management cases from workbook (224256R)', () => {
  test.beforeEach(async ({ request }) => {
    createdPlantIds = [];
    ({ headers } = await loginApi(request, 'admin'));

    const { items: categories } = await allPages(request, '/api/admin/categories', headers);
    const subCategories = categories.filter((category) => category.parentId);
    subCategory = subCategories[0];
    expect(subCategory, 'Precondition: at least one sub-category must exist.').toBeTruthy();
    mainCategory = categories.find((category) => category.id === subCategory.parentId);
    otherSubCategory = subCategories.find((category) => category.parentId !== mainCategory.id);
  });

  test.afterEach(async ({ request }) => {
    for (const id of createdPlantIds) {
      await jsonResponse(await request.delete(`${PLANTS}/${id}`, { headers }), 200, `delete fixture plant ${id}`);
    }
  });

  test('PM-API-001: list plants with default page, size and name sorting', async ({ request }) => {
    await createPlant(request);

    const body = await jsonResponse(await request.get(PLANTS, { headers }), 200, 'GET plants');

    expect(body.success).toBe(true);
    expect(body.data.page).toBe(1);
    expect(body.data.size).toBe(10);
    expect(pageData(body)).toHaveLength(Math.min(10, body.data.totalElements));
    const names = pageData(body).map((plant) => plant.name.toLowerCase());
    expect(names).toEqual([...names].sort());
  });

  test('PM-API-002: search plants by partial name regardless of case', async ({ request }) => {
    const plant = await createPlant(request, { name: uniqueName('PmSearch') });
    const fragment = plant.name.slice(2);

    for (const search of [fragment, fragment.toLowerCase(), fragment.toUpperCase()]) {
      const body = await jsonResponse(await request.get(PLANTS, { headers, params: { search } }), 200, `search ${search}`);
      expect(body.success).toBe(true);
      expect(pageData(body).map((item) => item.id), `search "${search}"`).toEqual([plant.id]);
    }
  });

  test('PM-API-003: main category filter includes plants of its sub-categories', async ({ request }) => {
    const included = await createPlant(request);
    const excluded = otherSubCategory && await createPlant(request, { categoryId: otherSubCategory.id });
    const { items: allPlants } = await allPages(request, PLANTS, headers);
    const expectedIds = allPlants.filter((plant) => plant.parentCategoryId === mainCategory.id).map((plant) => plant.id);

    const { items } = await allPages(request, `${PLANTS}?categoryId=${mainCategory.id}`, headers);

    const ids = items.map((plant) => plant.id);
    expect(ids).toContain(included.id);
    if (excluded) expect(ids).not.toContain(excluded.id);
    expect([...ids].sort()).toEqual([...expectedIds].sort());
  });

  test('PM-API-004: reject page number 0', async ({ request }) => {
    const body = await jsonResponse(await request.get(PLANTS, { headers, params: { page: 0 } }), 400, 'GET plants page=0');

    expect(body.success).toBe(false);
    expect(body.message).toBe('Page must be 1 or greater');
  });

  test('PM-API-005: retrieve a plant by ID', async ({ request }) => {
    const data = validPlant();
    const plant = await createPlant(request, data);

    const body = await jsonResponse(await request.get(`${PLANTS}/${plant.id}`, { headers }), 200, 'GET plant by ID');

    expect(body.success).toBe(true);
    expect(body.data).toMatchObject({ id: plant.id, ...data });
  });

  test('PM-API-006: create a valid plant', async ({ request }) => {
    const data = validPlant();

    const body = await jsonResponse(await postPlant(request, data), 201, 'POST valid plant');

    expect(body.success).toBe(true);
    expect(body.message).toBe('Plant created successfully');
    expect(await getPlant(request, body.data.id)).toMatchObject(data);
  });

  test('PM-API-007: reject a missing plant name', async ({ request }) => {
    const { name, ...withoutName } = validPlant();

    await expectFieldError(request, withoutName, 'name', 'Plant name is required');
  });

  test('PM-API-008: reject a plant name shorter than 3 characters', async ({ request }) => {
    await expectFieldError(request, validPlant({ name: 'AB' }), 'name', 'Plant name must be between 3 and 25 characters');
  });

  test('PM-API-009: reject a duplicate plant name with different letter case', async ({ request }) => {
    const existing = await createPlant(request, { name: uniqueName('PmDup') });

    const response = await postPlant(request, validPlant({ name: existing.name.toUpperCase() }));

    const body = await jsonResponse(response, 409, 'POST duplicate plant');
    expect(body.success).toBe(false);
    // The workbook lists this text as `message`; SRS v2.2 returns field validation messages in `errors`.
    expect(body.errors?.name).toBe('Plant name already exists');
    expect(await plantsNamed(request, existing.name)).toHaveLength(1);
  });

  test('PM-API-010: reject a price above 10000.00', async ({ request }) => {
    await expectFieldError(request, validPlant({ price: 10000.01 }), 'price', 'Price cannot exceed 10000.00');
  });

  test('PM-API-011: reject a negative quantity', async ({ request }) => {
    await expectFieldError(request, validPlant({ quantity: -1 }), 'quantity', 'Quantity cannot be negative');
  });

  test('PM-API-012: reject a main category as the plant category', async ({ request }) => {
    await expectFieldError(request, validPlant({ categoryId: mainCategory.id }), 'categoryId', 'Category must be a sub-category');
  });

  test('PM-API-013: update an existing plant', async ({ request }) => {
    const plant = await createPlant(request);
    const changes = {
      name: uniqueName('PmUpd'),
      categoryId: (otherSubCategory || subCategory).id,
      price: 250.75,
      quantity: 7
    };

    const body = await jsonResponse(await request.put(`${PLANTS}/${plant.id}`, { headers, data: changes }), 200, 'PUT plant');

    expect(body.success).toBe(true);
    expect(body.message).toBe('Plant updated successfully');
    expect(await getPlant(request, plant.id)).toMatchObject({ id: plant.id, ...changes });
  });

  test('PM-API-014: delete a plant that has no sales', async ({ request }) => {
    const plant = await createPlant(request);

    const body = await jsonResponse(await request.delete(`${PLANTS}/${plant.id}`, { headers }), 200, 'DELETE plant');
    createdPlantIds = createdPlantIds.filter((id) => id !== plant.id);

    expect(body.success).toBe(true);
    expect(body.message).toBe('Plant deleted successfully');
    expect(await plantsNamed(request, plant.name)).toHaveLength(0);
  });

  test('PM-API-015: deny a Client token on the Admin plants API', async ({ request }) => {
    // An inactive Client cannot log in, so activate it if needed and restore its status afterwards.
    const clientUser = await findClient(request, headers, credentials('client').username);
    try {
      await setUserStatus(request, headers, clientUser, 'ACTIVE');
      const client = await loginApi(request, 'client');

      const body = await jsonResponse(await request.get(PLANTS, { headers: client.headers }), 403, 'GET plants as Client');

      expect(body.success).toBe(false);
      expect(body.message).toBe('You do not have permission to access this resource');
    } finally {
      const currentUser = await findClient(request, headers, clientUser.username);
      await setUserStatus(request, headers, currentUser, clientUser.status);
    }
  });

  // Additional tests for submitted bug reports. They assert the SRS v2.2 behaviour, so they fail until the app is fixed.
  test('BUG-009: every plant appears exactly once across the list pages', async ({ request }) => {
    const { total } = await allPages(request, PLANTS, headers);
    for (let count = total; count < 11; count += 1) await createPlant(request);
    const { items: allPlants } = await allPages(request, PLANTS, headers);

    const { items: pagedPlants } = await allPages(request, PLANTS, headers, 10);

    expect(pagedPlants.map((plant) => plant.name)).toEqual(allPlants.map((plant) => plant.name));
  });

  test('BUG-010: reject a price of 0', async ({ request }) => {
    await expectFieldError(request, validPlant({ price: 0 }), 'price', 'Price must be greater than 0');
  });
});
