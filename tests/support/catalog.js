const { expect } = require('@playwright/test');
const {
  credentials,
  loginApi,
  jsonResponse,
  pageData,
  allPages,
  findClient,
  setUserStatus
} = require('./api');

const PUBLIC_PLANTS_ENDPOINT = '/api/client/public/plants';
const PUBLIC_CATEGORIES_ENDPOINT = '/api/client/public/categories';
const ADMIN_PLANTS_ENDPOINT = '/api/admin/plants';
const ADMIN_CATEGORIES_ENDPOINT = '/api/admin/categories';

let seq = 0;

/** Generate a unique plant name within the API's 3-25 character limit. */
function uniquePlantName(prefix = 'CatPl') {
  seq = (seq + 1) % 1000;
  const stamp = `${Date.now().toString().slice(-6)}${String(seq).padStart(3, '0')}`;
  const maxPrefixLen = Math.max(3, 25 - stamp.length - 1);
  return `${prefix.slice(0, maxPrefixLen)}_${stamp}`;
}

/** Generate a unique category name within the API's 3-10 character limit. */
function uniqueCategoryName(prefix = 'C') {
  seq = (seq + 1) % 1000;
  const code = `${Date.now().toString().slice(-4)}${String(seq).padStart(2, '0')}`;
  const maxPrefixLen = Math.max(1, 10 - code.length);
  return `${prefix.slice(0, maxPrefixLen)}${code}`;
}

async function getAdminAuth(world) {
  if (!world.adminAuth) {
    world.adminAuth = await loginApi(world.api, 'admin');
  }
  return world.adminAuth;
}

async function getFirstSubCategory(request, headers) {
  const res = await request.get('/api/admin/categories/sub', { headers });
  const body = await jsonResponse(res, 200, 'fetch sub-categories');
  expect(body.data?.length, 'At least one sub-category is required in DB').toBeGreaterThan(0);
  return body.data[0];
}

async function createFixtureCategory(world, { prefix = 'Cat', parentId = null } = {}) {
  const auth = await getAdminAuth(world);
  const name = uniqueCategoryName(prefix);
  const res = await world.api.post(ADMIN_CATEGORIES_ENDPOINT, {
    headers: auth.headers,
    data: { name, parentId }
  });
  const body = await jsonResponse(res, 201, `create fixture category ${name}`);
  world.createdCategories.push(body.data);
  return body.data;
}

async function createFixturePlant(world, { name, prefix = 'CatPl', categoryId, price = 15.0, quantity = 5 } = {}) {
  const auth = await getAdminAuth(world);
  const targetCategoryId = categoryId ?? (await getFirstSubCategory(world.api, auth.headers)).id;
  const plantName = name || uniquePlantName(prefix);
  const res = await world.api.post(ADMIN_PLANTS_ENDPOINT, {
    headers: auth.headers,
    data: { name: plantName, categoryId: targetCategoryId, price, quantity }
  });
  const body = await jsonResponse(res, 201, `create fixture plant ${plantName}`);
  world.createdPlants.push(body.data);
  return body.data;
}

async function ensureExactNamedPlant(world, exactName, { price = 12.0, quantity = 5 } = {}) {
  const auth = await getAdminAuth(world);
  const existing = await allPages(world.api, ADMIN_PLANTS_ENDPOINT, auth.headers);
  const match = existing.items.find((plant) => plant.name.toLowerCase() === exactName.toLowerCase());
  if (match) return match;
  return createFixturePlant(world, { name: exactName, price, quantity });
}

async function ensureMinimumPlants(world, minimumCount = 13) {
  const auth = await getAdminAuth(world);
  const existing = await allPages(world.api, ADMIN_PLANTS_ENDPOINT, auth.headers);
  const needed = Math.max(0, minimumCount - existing.total);
  const created = [];
  for (let i = 0; i < needed; i += 1) {
    created.push(
      await createFixturePlant(world, {
        prefix: `Pg${String(i + 1).padStart(2, '0')}`,
        price: 10 + i,
        quantity: 6
      })
    );
  }
  return { totalBefore: existing.total, totalNow: existing.total + needed, created };
}

async function getActiveClientCredentials(world) {
  const adminAuth = await getAdminAuth(world);
  const clientCreds = credentials('client');
  const client = await findClient(world.api, adminAuth.headers, clientCreds.username);
  world.catalogClientUser = client;
  if (world.catalogClientOriginalStatus === undefined) {
    world.catalogClientOriginalStatus = client.status;
  }
  await setUserStatus(world.api, adminAuth.headers, client, 'ACTIVE');
  return clientCreds;
}

async function findUnusedPlantId(request, headers) {
  for (const id of [99999, 999999, 888888]) {
    const res = await request.get(`${ADMIN_PLANTS_ENDPOINT}/${id}`, { headers });
    if (res.status() === 404) return id;
  }
  return 9999999;
}

async function cleanupCatalogFixtures(world) {
  if (!world.api) return;

  if (world.extraContexts?.length) {
    for (const ctx of world.extraContexts) {
      await ctx.close().catch(() => {});
    }
    world.extraContexts = [];
  }

  if (!world.createdPlants.length && !world.createdCategories.length && !world.catalogClientUser) {
    return;
  }

  let headers;
  try {
    headers = (await getAdminAuth(world)).headers;
  } catch (err) {
    console.warn(`Catalog cleanup auth warning: ${err.message}`);
    return;
  }

  for (const plant of [...world.createdPlants].reverse()) {
    if (!plant?.id) continue;
    const res = await world.api.delete(`${ADMIN_PLANTS_ENDPOINT}/${plant.id}`, { headers }).catch(() => null);
    if (res && ![200, 404].includes(res.status())) {
      console.warn(`Cleanup plant ${plant.id} warning: HTTP ${res.status()}`);
    }
  }

  // Delete sub-categories before main categories to respect foreign-key/business rules.
  const subCats = world.createdCategories.filter((c) => c?.parentId != null).reverse();
  const mainCats = world.createdCategories.filter((c) => c?.parentId == null).reverse();
  for (const cat of [...subCats, ...mainCats]) {
    if (!cat?.id) continue;
    const res = await world.api.delete(`${ADMIN_CATEGORIES_ENDPOINT}/${cat.id}`, { headers }).catch(() => null);
    if (res && ![200, 404].includes(res.status())) {
      console.warn(`Cleanup category ${cat.id} warning: HTTP ${res.status()}`);
    }
  }

  if (
    world.catalogClientUser &&
    world.catalogClientOriginalStatus &&
    world.catalogClientOriginalStatus !== 'ACTIVE'
  ) {
    try {
      const current = await findClient(world.api, headers, world.catalogClientUser.username);
      await setUserStatus(world.api, headers, current, world.catalogClientOriginalStatus);
    } catch (err) {
      console.warn(`Cleanup client status warning: ${err.message}`);
    }
  }
}

module.exports = {
  PUBLIC_PLANTS_ENDPOINT,
  PUBLIC_CATEGORIES_ENDPOINT,
  ADMIN_PLANTS_ENDPOINT,
  ADMIN_CATEGORIES_ENDPOINT,
  getAdminAuth,
  getFirstSubCategory,
  createFixtureCategory,
  createFixturePlant,
  ensureExactNamedPlant,
  ensureMinimumPlants,
  getActiveClientCredentials,
  findUnusedPlantId,
  cleanupCatalogFixtures,
  pageData,
  allPages
};
