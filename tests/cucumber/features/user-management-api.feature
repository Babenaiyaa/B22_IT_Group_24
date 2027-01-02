@api
Feature: User management API

  @API-USER-001
  Scenario: API-USER-001: username/email partial search is case-insensitive and Client-only
    When I run Playwright case API-USER-001-username-email-partial-search-is-case-inse

  @API-USER-002
  Scenario: API-USER-002: defaults include Client-only page 1, size 10, newest registration first
    When I run Playwright case API-USER-002-defaults-include-client-only-page-1-size-1

  @API-USER-003
  Scenario: API-USER-003: ACTIVE and INACTIVE filters return only their requested status
    When I run Playwright case API-USER-003-active-and-inactive-filters-return-only-th

  @API-USER-004
  Scenario: API-USER-004: page 2 uses size 5 when the two-page precondition exists
    When I run Playwright case API-USER-004-page-2-uses-size-5-when-the-two-page-preco

  @API-USER-004
  Scenario: API-USER-004: username sorting is ascending and returns Clients only
    When I run Playwright case API-USER-004-username-sorting-is-ascending-and-returns--2

  @API-USER-006
  Scenario: API-USER-006: missing token is 401 and Client token is rejected with 403
    When I run Playwright case API-USER-006-missing-token-is-401-and-client-token-is-r

  @API-USER-007/011
  Scenario: API-USER-007/011: activation, deactivation, token invalidation, fresh login and purchase retention
    When I run Playwright case API-USER-007/011-activation-deactivation-token-invalidation

  @API-USER-015
  Scenario: API-USER-015: title-level token invalidation and listed page-999 behavior
    When I run Playwright case API-USER-015-title-level-token-invalidation-and-listed-

  @API-USER-020
  Scenario: API-USER-020: equal registration timestamps are ordered by ID
    When I run Playwright case API-USER-020-equal-registration-timestamps-are-ordered-

