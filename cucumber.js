const sharedRequire = ['tests/cucumber/support/**/*.js'];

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
  }
};
