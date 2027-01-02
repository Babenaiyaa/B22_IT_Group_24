// Helpers for the Admin User Management and Dashboard scenarios (student 225060T).
const { expect } = require('@playwright/test');
const { credentials, loginApi, jsonResponse, allPages, findClient, setUserStatus } = require('./api');
const { getAdminAuth, createFixturePlant, CLIENT_PURCHASES_ENDPOINT, SALES_ENDPOINT } = require('./sales');
const { purchaseAs } = require('./client-purchases');
const { REGISTER, newClient } = require('./category-registration');

const USERS = '/api/admin/users';
const DASHBOARD = '/api/admin/dashboard/summary';
const clientUsername = credentials('client').username;
const money = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

async function adminGet(world, path) {
  const { headers } = await getAdminAuth(world);
  return jsonResponse(await world.api.get(path, { headers }), 200, `GET ${path}`);
}

async function adminList(world, path) {
  const { headers } = await getAdminAuth(world);
  return (await allPages(world.api, path, headers)).items;
}

const usersWithStatus = (world, status) => adminList(world, `${USERS}?status=${status}`);

async function allClients(world) {
  return [...await usersWithStatus(world, 'ACTIVE'), ...await usersWithStatus(world, 'INACTIVE')];
}

async function getMainClient(world) {
  const { headers } = await getAdminAuth(world);
  return findClient(world.api, headers, clientUsername);
}

/** Set the test Client's status. Its first known status is restored by the After hook. */
async function setMainClientStatus(world, status) {
  const { headers } = await getAdminAuth(world);
  const user = await getMainClient(world);
  world.mainClientStatus ??= user.status;
  await setUserStatus(world.api, headers, user, status);
}

/** Registration is the only way to add Clients; they cannot be removed, so add only what is missing. */
async function ensureClientCount(world, minimum) {
  const missing = minimum - (await allClients(world)).length;
  for (let i = 0; i < missing; i += 1) {
    await jsonResponse(await world.api.post(REGISTER, { data: newClient() }), 201, 'register Client');
  }
}

/** Log the active test Client in through the API and give it a purchase (removed during cleanup). */
async function prepareClientPurchase(world) {
  world.oldClientAuth = await loginApi(world.api, 'client');
  const plant = await createFixturePlant(world, { prefix: 'UserPl', price: 20, quantity: 3 });
  world.purchase = await purchaseAs(world, world.oldClientAuth.headers, plant.id, 1);
  world.purchase.plantName = plant.name;
  world.purchaseIds = await purchaseIds(world, world.oldClientAuth.headers);
}

async function purchaseIds(world, headers) {
  return (await allPages(world.api, CLIENT_PURCHASES_ENDPOINT, headers)).items.map((item) => item.id);
}

/** What the dashboard should show, calculated from the record lists. */
async function expectedTotals(world) {
  const categories = await adminList(world, '/api/admin/categories');
  const plants = await adminList(world, '/api/admin/plants');
  const sales = await adminList(world, SALES_ENDPOINT);
  const active = (await usersWithStatus(world, 'ACTIVE')).length;
  const inactive = (await usersWithStatus(world, 'INACTIVE')).length;
  return {
    mainCategories: categories.filter((item) => item.parentId === null).length,
    subCategories: categories.filter((item) => item.parentId !== null).length,
    plants: plants.length,
    lowStock: plants.filter((item) => item.quantity < 5).length,
    sales: sales.length,
    revenue: money(sales.reduce((sum, sale) => sum + Number(sale.totalPrice), 0)),
    users: active + inactive,
    active,
    inactive
  };
}

/** The API summary in the same shape as expectedTotals. */
async function apiTotals(world) {
  const { data } = await adminGet(world, DASHBOARD);
  return {
    ...data.categories,
    plants: data.plants.total,
    lowStock: data.plants.lowStock,
    sales: data.sales.total,
    revenue: money(data.sales.revenue),
    users: data.users.total,
    active: data.users.active,
    inactive: data.users.inactive
  };
}

function expectNewestFirst(users) {
  const times = users.map((user) => Date.parse(user.registeredAt));
  expect(times.every(Number.isFinite)).toBe(true);
  expect(times).toEqual([...times].sort((a, b) => b - a));
}

module.exports = {
  USERS, DASHBOARD, clientUsername, money, adminGet, adminList, usersWithStatus, allClients, getMainClient,
  setMainClientStatus, ensureClientCount, prepareClientPurchase, purchaseIds, expectedTotals, apiTotals,
  expectNewestFirst
};
