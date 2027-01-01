// Helpers for the Admin Plant Management scenarios (student 224256R).
const { jsonResponse, allPages } = require('./api');

const PLANTS = '/api/admin/plants';
let nameCounter = 0;

// Unique and within the 3-25 character limit. Registered so the After hook removes the plant if it was saved.
function uniqueName(world, prefix = 'PMC') {
  nameCounter += 1;
  const name = `${prefix} ${Date.now().toString(36)}${nameCounter}`;
  world.fixtureNames.push(name.toLowerCase());
  return name;
}

function validPlant(world, overrides = {}) {
  return { name: uniqueName(world), categoryId: world.subCategory.id, price: 100.5, quantity: 10, ...overrides };
}

async function callApi(world, method, path, options = {}) {
  const response = await world.api[method](path, { headers: world.adminAuth.headers, ...options });
  world.response = { status: response.status(), body: await response.json() };
  return world.response;
}

// Records every plant the app creates, including ones it should have rejected.
async function postPlant(world, data) {
  world.submitted = data;
  const { status, body } = await callApi(world, 'post', PLANTS, { data });
  if (status === 201) world.fixtureIds.push(body.data.id);
}

async function createPlant(world, overrides = {}) {
  const data = validPlant(world, overrides);
  const response = await world.api.post(PLANTS, { headers: world.adminAuth.headers, data });
  return (await jsonResponse(response, 201, 'create fixture plant')).data;
}

const allPlants = async (world, size) => (await allPages(world.api, PLANTS, world.adminAuth.headers, size)).items;

async function plantsNamed(world, name) {
  return (await allPlants(world)).filter((plant) => plant.name.toLowerCase() === name.toLowerCase());
}

const sortedLowerCase = (names) => names.map((name) => name.toLowerCase()).sort();
const caseVariants = (text) => [text, text.toLowerCase(), text.toUpperCase()];

module.exports = {
  PLANTS,
  uniqueName,
  validPlant,
  callApi,
  postPlant,
  createPlant,
  allPlants,
  plantsNamed,
  sortedLowerCase,
  caseVariants
};
