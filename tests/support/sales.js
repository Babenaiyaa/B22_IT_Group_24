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

const SALES_ENDPOINT = '/api/admin/sales';
const PLANTS_ENDPOINT = '/api/admin/plants';
const IN_STOCK_PLANTS_ENDPOINT = '/api/admin/plants/in-stock';
const CLIENT_PURCHASES_ENDPOINT = '/api/client/purchases';

let seq = 0;

/** Generate a unique plant name within the API's 3-25 character limit. */
function uniquePlantName(prefix = 'Plant') {
  seq = (seq + 1) % 1000;
  const stamp = `${Date.now().toString().slice(-6)}${String(seq).padStart(3, '0')}`;
  const maxPrefixLen = Math.max(3, 25 - stamp.length - 1);
  return `${prefix.slice(0, maxPrefixLen)}_${stamp}`;
}

async function getAdminAuth(world) {
  if (!world.adminAuth) {
    world.adminAuth = await loginApi(world.api, 'admin');
  }
  return world.adminAuth;
}

async function getFirstSubCategoryId(request, headers) {
  const res = await request.get('/api/admin/categories/sub', { headers });
  const body = await jsonResponse(res, 200, 'fetch sub-categories');
  expect(body.data?.length, 'At least one sub-category is required in DB').toBeGreaterThan(0);
  return body.data[0].id;
}

/**
 * Create an isolated fixture plant and register it for cleanup in the After hook.
 */
async function createFixturePlant(world, { prefix = 'SalePl', price = 25.5, quantity = 5 } = {}) {
  const auth = await getAdminAuth(world);
  const categoryId = await getFirstSubCategoryId(world.api, auth.headers);
  const name = uniquePlantName(prefix);
  const res = await world.api.post(PLANTS_ENDPOINT, {
    headers: auth.headers,
    data: { name, categoryId, price, quantity }
  });
  const body = await jsonResponse(res, 201, `create fixture plant ${name}`);
  world.createdPlants.push(body.data);
  return body.data;
}

async function getPlantById(request, headers, plantId) {
  const res = await request.get(`${PLANTS_ENDPOINT}/${plantId}`, { headers });
  const body = await jsonResponse(res, 200, `get plant ${plantId}`);
  return body.data;
}

async function createAdminSaleFixture(world, plantId, quantity) {
  const auth = await getAdminAuth(world);
  const res = await world.api.post(SALES_ENDPOINT, {
    headers: auth.headers,
    data: { plantId, quantity }
  });
  const body = await jsonResponse(res, 201, `create Admin sale for plant ${plantId}`);
  world.createdSales.push(body.data.id);
  return body.data;
}

async function getActiveClientAuth(world) {
  if (world.clientAuth) return world.clientAuth;
  const adminAuth = await getAdminAuth(world);
  const clientUsername = credentials('client').username;
  const client = await findClient(world.api, adminAuth.headers, clientUsername);
  world.salesClientUser = client;
  if (world.salesClientOriginalStatus === undefined) {
    world.salesClientOriginalStatus = client.status;
  }
  await setUserStatus(world.api, adminAuth.headers, client, 'ACTIVE');
  world.clientAuth = await loginApi(world.api, 'client');
  return world.clientAuth;
}

async function createClientPurchaseFixture(world, plantId, quantity) {
  const clientAuth = await getActiveClientAuth(world);
  const res = await world.api.post(CLIENT_PURCHASES_ENDPOINT, {
    headers: clientAuth.headers,
    data: { plantId, quantity }
  });
  const body = await jsonResponse(res, 201, `create Client purchase for plant ${plantId}`);
  world.createdSales.push(body.data.id);
  return body.data;
}

/**
 * Find a non-existent numeric ID safely without colliding with real DB rows.
 */
async function findUnusedId(request, headers, pathPrefix) {
  const candidates = [99999, 999999, 888888];
  for (const id of candidates) {
    const res = await request.get(`${pathPrefix}/${id}`, { headers });
    if (res.status() === 404) return id;
  }
  return 9999999;
}

async function cleanupSalesFixtures(world) {
  if (!world.api) return;

  if (world.extraContexts?.length) {
    for (const ctx of world.extraContexts) {
      await ctx.close().catch(() => {});
    }
    world.extraContexts = [];
  }

  if (!world.createdSales.length && !world.createdPlants.length && !world.salesClientUser) {
    return;
  }

  let headers;
  try {
    headers = (await getAdminAuth(world)).headers;
  } catch (err) {
    console.warn(`Cleanup auth warning: ${err.message}`);
    return;
  }

  // Delete explicitly tracked sales first (ignore 404 if the test deleted it).
  const deletedSaleIds = new Set();
  for (const saleId of [...world.createdSales].reverse()) {
    if (!saleId || deletedSaleIds.has(saleId)) continue;
    deletedSaleIds.add(saleId);
    const res = await world.api.delete(`${SALES_ENDPOINT}/${saleId}`, { headers }).catch(() => null);
    if (res && ![200, 404].includes(res.status())) {
      console.warn(`Cleanup sale ${saleId} warning: HTTP ${res.status()}`);
    }
  }

  // Delete any remaining sales linked to fixture plants (e.g., created via UI).
  for (const plant of [...world.createdPlants].reverse()) {
    if (!plant?.id) continue;
    try {
      const sales = await allPages(world.api, `${SALES_ENDPOINT}?search=${encodeURIComponent(plant.name)}`, headers);
      for (const sale of sales.items) {
        if (sale.plantId === plant.id && !deletedSaleIds.has(sale.id)) {
          deletedSaleIds.add(sale.id);
          await world.api.delete(`${SALES_ENDPOINT}/${sale.id}`, { headers }).catch(() => {});
        }
      }
    } catch (err) {
      console.warn(`Cleanup search sales for plant ${plant.id} warning: ${err.message}`);
    }
  }

  // Now delete the fixture plants safely.
  for (const plant of [...world.createdPlants].reverse()) {
    if (!plant?.id) continue;
    const res = await world.api.delete(`${PLANTS_ENDPOINT}/${plant.id}`, { headers }).catch(() => null);
    if (res && ![200, 404].includes(res.status())) {
      console.warn(`Cleanup plant ${plant.id} warning: HTTP ${res.status()} ${await res.text().catch(() => '')}`);
    }
  }

  if (world.salesClientUser && world.salesClientOriginalStatus && world.salesClientOriginalStatus !== 'ACTIVE') {
    try {
      const current = await findClient(world.api, headers, world.salesClientUser.username);
      await setUserStatus(world.api, headers, current, world.salesClientOriginalStatus);
    } catch (err) {
      console.warn(`Cleanup client status warning: ${err.message}`);
    }
  }
}

module.exports = {
  SALES_ENDPOINT,
  PLANTS_ENDPOINT,
  IN_STOCK_PLANTS_ENDPOINT,
  CLIENT_PURCHASES_ENDPOINT,
  uniquePlantName,
  getAdminAuth,
  createFixturePlant,
  getPlantById,
  createAdminSaleFixture,
  getActiveClientAuth,
  createClientPurchaseFixture,
  findUnusedId,
  cleanupSalesFixtures,
  pageData
};
