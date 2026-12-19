const { expect } = require('@playwright/test');

const BASE = process.env.BASE_URL || 'http://localhost:8080';
const credentials = (role) => role === 'admin'
  ? { username: process.env.ADMIN_USERNAME || 'admin', password: process.env.ADMIN_PASSWORD || 'Admin@123' }
  : { username: process.env.USER_USERNAME || process.env.CLIENT_USERNAME || 'user', password: process.env.USER_PASSWORD || process.env.CLIENT_PASSWORD || 'User@123' };

async function loginApi(request, role = 'admin', supplied = {}) {
  const details = { ...credentials(role), ...supplied };
  const path = process.env.API_LOGIN_PATH || (role === 'admin' ? '/api/admin/auth/login' : '/api/client/public/auth/login');
  const response = await request.post(path, { data: details });
  expect(response.status(), `${path} login for ${details.username} failed: ${await response.text()}`).toBe(200);
  const body = await response.json();
  expect(body.success).toBe(true);
  expect(body.data?.token).toBeTruthy();
  return { token: body.data.token, user: body.data.user, headers: { Authorization: `Bearer ${body.data.token}` } };
}

async function jsonResponse(response, expectedStatus = 200, description = 'request') {
  const text = await response.text();
  expect(response.status(), `${description}: HTTP ${response.status()} ${text}`).toBe(expectedStatus);
  return text ? JSON.parse(text) : {};
}

function pageData(body) {
  return body?.data?.content || [];
}

function totalElements(body) {
  return body?.data?.totalElements ?? pageData(body).length;
}

async function allPages(request, path, headers, size = 100) {
  const firstResponse = await request.get(`${path}${path.includes('?') ? '&' : '?'}page=1&size=${size}`, { headers });
  const first = await jsonResponse(firstResponse, 200, `GET ${path}`);
  const items = [...pageData(first)];
  const pages = first.data?.totalPages ?? 1;
  for (let page = 2; page <= pages; page++) {
    const response = await request.get(`${path}${path.includes('?') ? '&' : '?'}page=${page}&size=${size}`, { headers });
    items.push(...pageData(await jsonResponse(response, 200, `GET ${path} page ${page}`)));
  }
  return { first, items, total: totalElements(first) };
}

async function findClient(request, headers, username) {
  for (const status of ['ACTIVE', 'INACTIVE']) {
    const response = await request.get(`/api/admin/users?status=${status}&size=100`, { headers });
    const body = await jsonResponse(response, 200, `GET users status=${status}`);
    const user = pageData(body).find((item) => item.username === username);
    if (user) return user;
  }
  throw new Error(`Client account ${username} was not found in ACTIVE or INACTIVE users.`);
}

async function switchUserStatus(request, headers, user, status) {
  const action = status === 'ACTIVE' ? 'activate' : 'deactivate';
  const response = await request.patch(`/api/admin/users/${user.id}/${action}`, { headers });
  const body = await jsonResponse(response, 200, `PATCH user ${user.id} ${action}`);
  expect(body.success).toBe(true);
  expect(body.data.status).toBe(status);
  return body;
}

async function setUserStatus(request, headers, user, status) {
  if (user.status === status) return user;
  await switchUserStatus(request, headers, user, status);
  return { ...user, status };
}

module.exports = {
  BASE,
  credentials,
  loginApi,
  jsonResponse,
  pageData,
  totalElements,
  allPages,
  findClient,
  switchUserStatus,
  setUserStatus
};
