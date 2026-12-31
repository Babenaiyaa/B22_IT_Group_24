const { setWorldConstructor, setDefaultTimeout, AfterAll, Before, After } = require('@cucumber/cucumber');
const { chromium, request } = require('playwright');
const { findClient, loginApi, setUserStatus } = require('../../support/api');

setDefaultTimeout(30 * 1000);

let browser;

class CustomWorld {
  constructor() {
    this.baseURL = process.env.BASE_URL || 'http://localhost:8080';
  }
}

Before(async function () {
  browser ||= await chromium.launch({ headless: process.env.HEADED !== '1' });
  this.context = await browser.newContext({ baseURL: this.baseURL });
  this.page = await this.context.newPage();
  this.api = await request.newContext({ baseURL: this.baseURL });
});

After(async function () {
  if (this.client && this.originalStatus && this.originalStatus !== 'ACTIVE') {
    try {
      const auth = await loginApi(this.api, 'admin');
      const current = await findClient(this.api, auth.headers, this.client.username);
      await setUserStatus(this.api, auth.headers, current, this.originalStatus);
    } catch (error) {
      console.warn(`Cucumber cleanup warning: ${error.message}`);
    }
  }
  await this.api?.dispose();
  await this.context?.close();
});

AfterAll(async function () {
  await browser?.close();
});

setWorldConstructor(CustomWorld);
