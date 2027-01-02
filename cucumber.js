const sharedRequire = [
  'tests/cucumber/support/**/*.js',
  'tests/api/**/*.steps.js',
  'tests/ui/**/*.steps.js'
];

const allureFormat = 'allure-cucumberjs/reporter:allure-results/.allure.log';

// Allure's own labels depend on the error type, so Playwright checks that catch an app bug are called "Test defects".
// These labels depend on the message instead. Crashes and timeouts in the test code still go to "Test defects".
const missingTestData = 'Expected plant ID \\d+ to exist in catalog|must contain at least one active client|Precondition';
const allureOptions = {
  resultsDir: 'allure-results',
  categories: [
    {
      name: 'Test data problems',
      description: 'The database did not hold the data this test needs.',
      matchedStatuses: ['failed', 'broken'],
      messageRegex: `(?s).*(${missingTestData}).*`
    },
    {
      name: 'Application bugs',
      description: 'The app did not give the expected result.',
      matchedStatuses: ['failed', 'broken'],
      messageRegex: `(?s)(?!.*(${missingTestData})).*(AssertionError|expect\\().*`
    }
  ]
};

// The normal run holds all 188 scenarios: 180 workbook scenarios and 8 extra bug checks.

module.exports = {
  default: {
    paths: ['tests/cucumber/features/**/*.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/cucumber-report.html', allureFormat],
    formatOptions: allureOptions
  },
  adminManagement: {
    paths: ['tests/cucumber/features/admin-management/*.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/admin-management-report.html', allureFormat],
    formatOptions: allureOptions
  },
  categoryRegistration: {
    paths: ['tests/cucumber/features/category-registration/*.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/category-registration-report.html', allureFormat],
    formatOptions: allureOptions
  },
  sales: {
    paths: ['tests/cucumber/features/admin-sales/*.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/admin-sales-report.html', allureFormat],
    formatOptions: allureOptions
  },
  salesApi: {
    paths: ['tests/cucumber/features/admin-sales/admin-sales-api.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/admin-sales-api-report.html', allureFormat],
    formatOptions: allureOptions
  },
  salesUi: {
    paths: ['tests/cucumber/features/admin-sales/admin-sales-ui.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/admin-sales-ui-report.html', allureFormat],
    formatOptions: allureOptions
  },
  catalog: {
    paths: ['tests/cucumber/features/plant-catalog/*.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/plant-catalog-report.html', allureFormat],
    formatOptions: allureOptions
  },
  catalogApi: {
    paths: ['tests/cucumber/features/plant-catalog/plant-catalog-api.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/plant-catalog-api-report.html', allureFormat],
    formatOptions: allureOptions
  },
  catalogUi: {
    paths: ['tests/cucumber/features/plant-catalog/plant-catalog-ui.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/plant-catalog-ui-report.html', allureFormat],
    formatOptions: allureOptions
  },
  apiAll: {
    paths: ['tests/cucumber/features/**/*.feature'],
    require: sharedRequire,
    tags: '@api or @client-purchases-api',
    format: ['progress', 'html:reports/all-api-report.html', allureFormat],
    formatOptions: allureOptions
  },
  uiAll: {
    paths: ['tests/cucumber/features/**/*.feature'],
    require: sharedRequire,
    tags: '@ui or @client-purchases-ui',
    format: ['progress', 'html:reports/all-ui-report.html', allureFormat],
    formatOptions: allureOptions
  }
};
