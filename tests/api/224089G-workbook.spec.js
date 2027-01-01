const { test, expect, categories, guest, register, welcome, jsonResponse } = require('../support/224089G');

async function validation(response, status, field, message) {
  const result = await jsonResponse(response, status);
  expect(result).toMatchObject({ success: false, message: 'Validation failed', errors: { [field]: message } });
}

test('CAT-API-001 | Empty categories with default pagination', async ({ request, qa }) => {
  const response = await request.get(categories + '?page=1&size=10&sortBy=id&sortDir=asc', { headers: qa.headers });
  const body = await jsonResponse(response);
  expect(body).toMatchObject({ success: true, message: 'Categories retrieved successfully',
    data: { content: [], page: 1, size: 10, totalElements: 0 } });
});

test('CAT-API-002 | Create a main category', async ({ request, qa }) => {
  const data = { name: 'QAIndoor', parentId: null };
  const response = await request.post(categories, { headers: qa.headers, data });
  const body = await qa.remember(response); // checks HTTP 201 and generated ID
  expect(body).toMatchObject({ success: true, message: 'Category created successfully',
    data: { ...data, parentName: null } });
});

test('CAT-API-003 | Reject an empty name', async ({ request, qa }) => {
  const response = await request.post(categories, { headers: qa.headers, data: { name: '', parentId: null } });
  await validation(response, 400, 'name', 'Category name is required');
});

test('CAT-API-004 | Reject a two-character name', async ({ request, qa }) => {
  const response = await request.post(categories, { headers: qa.headers, data: { name: 'AB', parentId: null } });
  await validation(response, 400, 'name', 'Category name must be between 3 and 10 characters');
});

test('CAT-API-005 | Create a subcategory', async ({ request, qa }) => {
  const parent = await qa.add('QAIndoor');
  const data = { name: 'QASub01', parentId: parent.id };
  const body = await qa.remember(await request.post(categories, { headers: qa.headers, data }));
  expect(body).toMatchObject({ success: true, message: 'Category created successfully',
    data: { ...data, parentName: 'QAIndoor' } });
});

async function tryParentDeletion(request, qa) {
  const parent = await qa.add('QAIndoor');
  await qa.add('QASub01', parent.id);
  const response = await request.delete(categories + '/' + parent.id, { headers: qa.headers });
  const result = await jsonResponse(response, 409, 'Delete parent');
  return { parent, result };
}

test('CAT-API-006 | Reject deletion of a parent with one child', async ({ request, qa }) => {
  const { result } = await tryParentDeletion(request, qa);
  expect(result).toMatchObject({ success: false, message: 'Category cannot be deleted because it has 1 sub-category.' });
});

test('CAT-API-007 | Parent remains after rejected deletion', async ({ request, qa }) => {
  const { parent } = await tryParentDeletion(request, qa);
  const response = await request.get(categories + '/' + parent.id, { headers: qa.headers });
  expect(await jsonResponse(response)).toMatchObject({ success: true, message: 'Category retrieved successfully',
    data: { id: parent.id, name: 'QAIndoor', parentId: null, parentName: null } });
});

test('CAT-API-008 | Reject duplicate category ignoring case', async ({ request, qa }) => {
  await qa.add('QAIndoor');
  const response = await request.post(categories, { headers: qa.headers, data: { name: 'qaindoor', parentId: null } });
  await validation(response, 409, 'name', 'Category name already exists');
});

test('CAT-API-009 | Rename a subcategory and keep its parent', async ({ request, qa }) => {
  const parent = await qa.add('QAIndoor');
  const child = await qa.add('QASub01', parent.id);
  const data = { name: 'QASub02', parentId: parent.id };
  const response = await request.put(categories + '/' + child.id, { headers: qa.headers, data });
  expect(await jsonResponse(response)).toMatchObject({ success: true, message: 'Category updated successfully',
    data: { id: child.id, ...data, parentName: 'QAIndoor' } });
});

test('REG-API-001 | Guest registers an active Client without a token', async ({ request }) => {
  const data = guest();
  const body = await jsonResponse(await request.post(register, { data }), 201);
  expect(body).toMatchObject({ success: true, message: welcome, data: {
    username: data.username, fullName: data.fullName, email: data.email, role: 'CLIENT', status: 'ACTIVE' } });
  expect(body.data.id).toBeGreaterThan(0);
  expect(Number.isFinite(Date.parse(body.data.registeredAt))).toBe(true);
  expect(body.data).not.toHaveProperty('token');
  expect(body).not.toHaveProperty('token');
});

test('REG-API-002 | Reject duplicate username ignoring case', async ({ request }) => {
  const first = guest();
  await jsonResponse(await request.post(register, { data: first }), 201);
  const data = guest({ fullName: 'QA Second Student', username: first.username.toUpperCase() });
  await validation(await request.post(register, { data }), 409, 'username', 'Username is already taken');
});

test('REG-API-003 | Reject duplicate email ignoring case', async ({ request }) => {
  const first = guest();
  await jsonResponse(await request.post(register, { data: first }), 201);
  const data = guest({ fullName: 'QA Email Tester', email: first.email.toUpperCase() });
  await validation(await request.post(register, { data }), 409, 'email', 'Email is already registered');
});

test('REG-API-004 | Reject malformed email', async ({ request }) => {
  const data = guest({ email: 'invalidemail' });
  await validation(await request.post(register, { data }), 400, 'email', 'Please enter a valid email address');
});

test('REG-API-005 | Registration ignores the supplied ADMIN role', async ({ request }) => {
  const data = guest({ fullName: 'QA Security Tester', role: 'ADMIN' });
  const body = await jsonResponse(await request.post(register, { data }), 201);
  expect(body).toMatchObject({ success: true, message: welcome, data: { role: 'CLIENT', status: 'ACTIVE' } });
});

test('REG-API-006 | Reject mismatching passwords', async ({ request }) => {
  const data = guest({ confirmPassword: 'Secure@124' });
  await validation(await request.post(register, { data }), 400, 'confirmPassword', 'Passwords do not match');
});
