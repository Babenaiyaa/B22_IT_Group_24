const fs = require('node:fs');
const path = require('node:path');
const { setWorldConstructor, setDefaultTimeout, setDefinitionFunctionWrapper, AfterAll, Before, After, Status } = require('@cucumber/cucumber');
const { chromium, request } = require('playwright');
const { findClient, loginApi, setUserStatus } = require('../../support/api');
const { cleanupSalesFixtures } = require('../../support/sales');
const { cleanupCatalogFixtures } = require('../../support/catalog');

setDefaultTimeout(30 * 1000);

// Allure recognises Playwright expect() failures by a "/" path, which never matches on Windows,
// so it reports them as broken (yellow). Naming them as assertion errors makes them failed (red).
// Other errors, such as timeouts while clicking, stay broken.
class ExpectAssertionError extends Error {}

setDefinitionFunctionWrapper(function (fn) {
  return async function (...args) {
    try {
      return await fn.apply(this, args);
    } catch (error) {
      if (!error?.matcherResult) throw error;
      const failure = new ExpectAssertionError(error.message, { cause: error });
      failure.stack = error.stack;
      throw failure;
    }
  };
});

const REPORTS_DIR = path.resolve(process.cwd(), 'reports');
const SCREENSHOTS_DIR = path.join(REPORTS_DIR, 'screenshots');
fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

let browser;

class CustomWorld {
  constructor({ attach }) {
    this.attach = attach;
    this.baseURL = process.env.BASE_URL || 'http://localhost:8080';
    this.createdPlants = [];
    this.createdSales = [];
    this.createdCategories = [];
    this.extraContexts = [];
  }
}

Before(async function (scenario) {
  const tags = scenario.pickle.tags.map((tag) => tag.name);
  const apiOnly = tags.includes('@api') && !tags.includes('@ui');
  if (!apiOnly) {
    browser ||= await chromium.launch({ headless: process.env.HEADED !== '1' });
    this.context = await browser.newContext({ baseURL: this.baseURL });
    this.page = await this.context.newPage();
  }
  this.api = await request.newContext({ baseURL: this.baseURL });
});

After(async function (scenario) {
  const tags = scenario.pickle.tags.map((tag) => tag.name);
  if (scenario.result?.status === Status.FAILED && this.page) {
    try {
      const idTag =
        tags
          .find((tag) => /^@(?:(?:UI|API)-(?:ADMIN|USER|DASH|CLIENT|CLIENT-CAT)|(?:CAT|REG|PM)-(?:API|UI))-\d+$/i.test(tag))
          ?.slice(1) || 'scenario';
      const safeName = `${idTag}_${scenario.pickle.name}`
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '_')
        .slice(0, 80);
      const filePath = path.join(SCREENSHOTS_DIR, `${safeName}_${Date.now()}.png`);
      const buffer = await this.page.screenshot({ path: filePath, fullPage: true });
      if (this.attach) {
        await this.attach(buffer, 'image/png');
      }
    } catch (error) {
      console.warn(`Screenshot capture warning: ${error.message}`);
    }
  }

  // Run sales cleanup before catalog cleanup so sales are deleted prior to fixture plants and categories.
  await cleanupSalesFixtures(this);
  await cleanupCatalogFixtures(this);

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
