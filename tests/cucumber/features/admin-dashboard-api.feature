@api
Feature: Admin dashboard API

  @API-DASH-001
  Scenario: API-DASH-001: authenticated summary success response
    When I run Playwright case API-DASH-001-authenticated-summary-success-response

  @API-DASH-002
  Scenario: API-DASH-002: main and sub-category counts match their source endpoints
    When I run Playwright case API-DASH-002-main-and-sub-category-counts-match-their-s

  @API-DASH-003
  Scenario: API-DASH-003: total plant count matches all plant records
    When I run Playwright case API-DASH-003-total-plant-count-matches-all-plant-record

  @API-DASH-004
  Scenario: API-DASH-004: low-stock counts quantities 0 and 4, but excludes 5 and 6
    When I run Playwright case API-DASH-004-low-stock-counts-quantities-0-and-4-but-ex

  @API-DASH-005
  Scenario: API-DASH-005: sales count and revenue equal the sales ledger
    When I run Playwright case API-DASH-005-sales-count-and-revenue-equal-the-sales-le

  @API-DASH-006
  Scenario: API-DASH-006: Client totals equal ACTIVE plus INACTIVE and exclude Admin
    When I run Playwright case API-DASH-006-client-totals-equal-active-plus-inactive-a

  @API-DASH-007
  Scenario: API-DASH-007: missing token is rejected without returning summary data
    When I run Playwright case API-DASH-007-missing-token-is-rejected-without-returnin

  @API-DASH-008
  Scenario: API-DASH-008: Client token is rejected as non-Admin
    When I run Playwright case API-DASH-008-client-token-is-rejected-as-non-admin

  @API-DASH-012
  Scenario: API-DASH-012: created Admin sale increments count/revenue and matches Sales list
    When I run Playwright case API-DASH-012-created-admin-sale-increments-count-revenu

