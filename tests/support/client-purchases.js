// Test data helpers for the Client purchase scenarios (student 224102T).
const { credentials, loginApi, jsonResponse, allPages, findClient, setUserStatus } = require('./api');
const { getAdminAuth, getPlantById, SALES_ENDPOINT, PLANTS_ENDPOINT, CLIENT_PURCHASES_ENDPOINT } = require('./sales');

// Second client account. The app cannot delete clients, so it is registered once and reused.
const CLIENT_B = {
  username: process.env.CLIENT_B_USERNAME || 'qa_client_b',
  password: process.env.CLIENT_B_PASSWORD || 'Client@123'
};

async function setStatus(world, username, status) {
  const { headers } = await getAdminAuth(world);
  const user = await findClient(world.api, headers, username);
  await setUserStatus(world.api, headers, user, status);
}

/** Log in as Client B, registering the account on first use. */
async function getClientB(world) {
  const { headers } = await getAdminAuth(world);
  const exists = await findClient(world.api, headers, CLIENT_B.username).catch(() => null);
  if (!exists) {
    const response = await world.api.post('/api/client/public/auth/register', {
      data: {
        ...CLIENT_B,
        confirmPassword: CLIENT_B.password,
        fullName: 'QA Client B',
        email: `${CLIENT_B.username}@example.com`
      }
    });
    await jsonResponse(response, 201, `register ${CLIENT_B.username}`);
  }
  world.clientBStatus = exists ? exists.status : 'INACTIVE';
  await setStatus(world, CLIENT_B.username, 'ACTIVE');
  const auth = await loginApi(world.api, 'client', CLIENT_B);
  return { ...CLIENT_B, headers: auth.headers };
}

async function deactivateClient(world) {
  world.clientDeactivated = true;
  await setStatus(world, credentials('client').username, 'INACTIVE');
}

/** Undo account changes. The shared sales cleanup then restores the main client's original status. */
async function restoreClients(world) {
  if (world.clientDeactivated) await setStatus(world, credentials('client').username, 'ACTIVE');
  if (world.clientBStatus) await setStatus(world, CLIENT_B.username, world.clientBStatus);
}

async function purchaseAs(world, headers, plantId, quantity) {
  const response = await world.api.post(CLIENT_PURCHASES_ENDPOINT, { headers, data: { plantId, quantity } });
  const body = await jsonResponse(response, 201, `client purchase of plant ${plantId}`);
  world.createdSales.push(body.data.id);
  return body.data;
}

/** Change a fixture plant's price or stock through the Admin API. */
async function updatePlant(world, plantId, changes) {
  const { headers } = await getAdminAuth(world);
  const { name, categoryId, price, quantity } = await getPlantById(world.api, headers, plantId);
  const response = await world.api.put(`${PLANTS_ENDPOINT}/${plantId}`, {
    headers,
    data: { name, categoryId, price, quantity, ...changes }
  });
  return (await jsonResponse(response, 200, `update plant ${plantId}`)).data;
}

/** Stock and sale records of one plant, as the Admin sees them. */
async function plantState(world, plant) {
  const { headers } = await getAdminAuth(world);
  const current = await getPlantById(world.api, headers, plant.id);
  const sales = await allPages(world.api, `${SALES_ENDPOINT}?search=${encodeURIComponent(plant.name)}`, headers);
  return { stock: current.quantity, sales: sales.items.filter((sale) => sale.plantId === plant.id) };
}

module.exports = { getClientB, deactivateClient, restoreClients, purchaseAs, updatePlant, plantState };
