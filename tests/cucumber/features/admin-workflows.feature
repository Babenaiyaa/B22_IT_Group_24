@ui
Feature: Admin dashboard and user management UI

  @UI-USER-001
  Scenario: UI-USER-001: paginated list contains Client rows and all specified columns/actions
    When I run Playwright case UI-USER-001-paginated-list-contains-client-rows-and-al

  @UI-USER-002
  Scenario: UI-USER-002: green/grey badges, newest-first default sort, and no-results empty state
    When I run Playwright case UI-USER-002-green-grey-badges-newest-first-default-sor

  @UI-USER-003/009
  Scenario: UI-USER-003/009: case-insensitive username/email search, filters, combined result, and clearing search
    When I run Playwright case UI-USER-003/009-case-insensitive-username-email-search-fil

  @UI-USER-004
  Scenario: UI-USER-004: exact deactivation confirmation can be cancelled without changing status
    When I run Playwright case UI-USER-004-exact-deactivation-confirmation-can-be-can

  @UI-USER-005
  Scenario: UI-USER-005: deactivation ends Client session, preserves purchases, and allows guest catalog browsing
    When I run Playwright case UI-USER-005-deactivation-ends-client-session-preserves

  @UI-USER-006
  Scenario: UI-USER-006: activating an Inactive Client is immediate and shows success/action state
    When I run Playwright case UI-USER-006-activating-an-inactive-client-is-immediate

  @UI-USER-007
  Scenario: UI-USER-007: reactivation and fresh login restore purchase history
    When I run Playwright case UI-USER-007-reactivation-and-fresh-login-restore-purch

  @UI-USER-008
  Scenario: UI-USER-008: consecutive pages have no duplicate users when the >10-user precondition exists
    When I run Playwright case UI-USER-008-consecutive-pages-have-no-duplicate-users-

  @UI-USER-010
  Scenario: UI-USER-010: refresh preserves the complete Client row details and status
    When I run Playwright case UI-USER-010-refresh-preserves-the-complete-client-row-

  @UI-DASH-001
  Scenario: UI-DASH-001: all specified summary sections and metrics are present
    When I run Playwright case UI-DASH-001-all-specified-summary-sections-and-metrics

  @UI-DASH-002
  Scenario: UI-DASH-002: dashboard category and plant values equal Admin list totals
    When I run Playwright case UI-DASH-002-dashboard-category-and-plant-values-equal-

  @UI-DASH-003
  Scenario: UI-DASH-003: low-stock card equals count of inventory below 5
    When I run Playwright case UI-DASH-003-low-stock-card-equals-count-of-inventory-b

  @UI-DASH-004
  Scenario: UI-DASH-004: sales and two-decimal revenue cards equal the Sales ledger
    When I run Playwright case UI-DASH-004-sales-and-two-decimal-revenue-cards-equal-

  @UI-DASH-005
  Scenario: UI-DASH-005: user cards equal Active/Inactive Client lists and exclude Admin
    When I run Playwright case UI-DASH-005-user-cards-equal-active-inactive-client-li

  @UI-DASH-006
  Scenario: UI-DASH-006: sale through Admin Sales updates dashboard and ledger after navigation
    When I run Playwright case UI-DASH-006-sale-through-admin-sales-updates-dashboard

  @UI-DASH-007
  Scenario: UI-DASH-007: status change moves one count between Active and Inactive; reactivation restores totals
    When I run Playwright case UI-DASH-007-status-change-moves-one-count-between-acti

