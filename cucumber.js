const sharedRequire = [
  'tests/cucumber/support/**/*.js',
  'tests/api/**/*.steps.js',
  'tests/ui/**/*.steps.js'
];

const allureFormat = 'allure-cucumberjs/reporter:allure-results/.allure.log';

// The group report holds 180 cases: 15 UI and 15 API for each of the 6 members.
// Extra bug checks that are not workbook cases are tagged @beyond-workbook; run them with the "everything" profile.
const workbookOnly = 'not @beyond-workbook';

module.exports = {
  default: {
    paths: ['tests/cucumber/features/**/*.feature'],
    require: sharedRequire,
    tags: workbookOnly,
    format: ['progress', 'html:reports/cucumber-report.html', allureFormat],
    formatOptions: { resultsDir: 'allure-results' }
  },
  everything: {
    paths: ['tests/cucumber/features/**/*.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/everything-report.html', allureFormat],
    formatOptions: { resultsDir: 'allure-results' }
  },
  adminManagement: {
    paths: ['tests/cucumber/features/admin-management/*.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/admin-management-report.html', allureFormat],
    formatOptions: { resultsDir: 'allure-results' }
  },
  categoryRegistration: {
    paths: ['tests/cucumber/features/category-registration/*.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/category-registration-report.html', allureFormat],
    formatOptions: { resultsDir: 'allure-results' }
  },
  sales: {
    paths: ['tests/cucumber/features/admin-sales/*.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/admin-sales-report.html', allureFormat],
    formatOptions: { resultsDir: 'allure-results' }
  },
  salesApi: {
    paths: ['tests/cucumber/features/admin-sales/admin-sales-api.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/admin-sales-api-report.html', allureFormat],
    formatOptions: { resultsDir: 'allure-results' }
  },
  salesUi: {
    paths: ['tests/cucumber/features/admin-sales/admin-sales-ui.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/admin-sales-ui-report.html', allureFormat],
    formatOptions: { resultsDir: 'allure-results' }
  },
  catalog: {
    paths: ['tests/cucumber/features/plant-catalog/*.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/plant-catalog-report.html', allureFormat],
    formatOptions: { resultsDir: 'allure-results' }
  },
  catalogApi: {
    paths: ['tests/cucumber/features/plant-catalog/plant-catalog-api.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/plant-catalog-api-report.html', allureFormat],
    formatOptions: { resultsDir: 'allure-results' }
  },
  catalogUi: {
    paths: ['tests/cucumber/features/plant-catalog/plant-catalog-ui.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/plant-catalog-ui-report.html', allureFormat],
    formatOptions: { resultsDir: 'allure-results' }
  },
  apiAll: {
    paths: ['tests/cucumber/features/**/*.feature'],
    require: sharedRequire,
    tags: `(@api or @client-purchases-api) and ${workbookOnly}`,
    format: ['progress', 'html:reports/all-api-report.html', allureFormat],
    formatOptions: { resultsDir: 'allure-results' }
  },
  uiAll: {
    paths: ['tests/cucumber/features/**/*.feature'],
    require: sharedRequire,
    tags: `(@ui or @client-purchases-ui) and ${workbookOnly}`,
    format: ['progress', 'html:reports/all-ui-report.html', allureFormat],
    formatOptions: { resultsDir: 'allure-results' }
  }
};
