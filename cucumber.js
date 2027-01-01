const sharedRequire = ['tests/cucumber/support/**/*.js'];

module.exports = {
  default: {
    paths: ['tests/cucumber/features/**/*.feature'],
    require: sharedRequire,
    format: ['progress', 'html:reports/cucumber-report.html']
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
  }
};
