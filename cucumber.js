const sharedRequire = [
  'tests/cucumber/support/**/*.js',
  'tests/api/**/*.steps.js',
  'tests/ui/**/*.steps.js'
];

module.exports = {
  default: {
    paths: ['tests/cucumber/features/**/*.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/cucumber-report.html']
  },
  sales: {
    paths: ['tests/cucumber/features/admin-sales/*.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/admin-sales-report.html']
  },
  salesApi: {
    paths: ['tests/cucumber/features/admin-sales/admin-sales-api.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/admin-sales-api-report.html']
  },
  salesUi: {
    paths: ['tests/cucumber/features/admin-sales/admin-sales-ui.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/admin-sales-ui-report.html']
  },
  catalog: {
    paths: ['tests/cucumber/features/plant-catalog/*.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/plant-catalog-report.html']
  },
  catalogApi: {
    paths: ['tests/cucumber/features/plant-catalog/plant-catalog-api.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/plant-catalog-api-report.html']
  },
  catalogUi: {
    paths: ['tests/cucumber/features/plant-catalog/plant-catalog-ui.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/plant-catalog-ui-report.html']
  },
  apiAll: {
    paths: ['tests/cucumber/features/**/*.feature'],
    require: sharedRequire,
    tags: '@api or @client-purchases-api',
    format: ['progress', 'html:reports/all-api-report.html']
  },
  uiAll: {
    paths: ['tests/cucumber/features/**/*.feature'],
    require: sharedRequire,
    tags: '@ui or @client-purchases-ui',
    format: ['progress', 'html:reports/all-ui-report.html']
  }
};
