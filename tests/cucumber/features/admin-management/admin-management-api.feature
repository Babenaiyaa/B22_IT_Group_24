@admin-management @api
Feature: User Management and Admin Dashboard API (225060T)
  The 18 API-USER and API-DASH workbook cases as 15 scenarios. Closely related cases share
  a scenario, and every workbook ID is kept as a tag.

  @API-USER-001
  Scenario: API-USER-001 Search Clients by partial username or email
    When I search the user API by part of the Client's username and email in lower and upper case
    Then every user search should return only matching Client accounts

  @API-USER-002
  Scenario: API-USER-002 Retrieve Clients with default settings
    When I request the user list
    Then the API response status should be 200
    And the API message should be "Users retrieved successfully"
    And the user list should use page 1 and size 10
    And the user list should contain only Clients, newest registration first
    And the user total should equal all active and inactive Clients

  @API-USER-003
  Scenario: API-USER-003 Filter Clients by account status
    Given more than 5 Client accounts exist
    And the test Client account is "INACTIVE"
    Then filtering users by "ACTIVE" should return only Clients with that status
    And filtering users by "INACTIVE" should return only Clients with that status

  @API-USER-004
  Scenario: API-USER-004 Pagination and username sorting
    Given more than 5 Client accounts exist
    When I request the user list with "page=2&size=5"
    Then the API response status should be 200
    And the user list should use page 2 and size 5
    And the user list should contain between 1 and 5 Clients
    When I request the user list with "sortBy=username&sortDir=asc"
    Then the API response status should be 200
    And the user list should be sorted by username ascending

  @API-USER-006
  Scenario: API-USER-006 Reject missing or non-Admin authentication on the user list
    Given the test Client account is "ACTIVE"
    When I request the user list without a token
    Then the API request should fail with status 401
    And the API message should be "Authentication required"
    When I request the user list with a Client token
    Then the API request should fail with status 403
    And the API message should be "You do not have permission to access this resource"

  @API-USER-007 @API-USER-011
  Scenario: API-USER-007 and API-USER-011 Deactivate and reactivate a Client
    Given the test Client account is "ACTIVE"
    And the test Client is logged in with a purchase
    When I deactivate the test Client through the API
    Then the API response status should be 200
    And the API message should be "User deactivated successfully."
    And the saved Client status should be "INACTIVE"
    And the Client's old token should be rejected
    And the Client should not be able to log in
    When I activate the test Client through the API
    Then the API response status should be 200
    And the API message should be "User activated successfully."
    And the saved Client status should be "ACTIVE"
    And the Client's old token should still be rejected
    And a fresh Client login should return the same purchase history

  @API-USER-015
  Scenario: API-USER-015 Deactivation invalidates a token and an out-of-range page is empty
    Given the test Client account is "ACTIVE"
    And the test Client is logged in with a purchase
    When I deactivate the test Client through the API
    Then the Client's old token should be rejected
    When I request the user list with "page=999"
    Then the API response status should be 200
    And the user list should be empty on page 999
    And the user total should equal all active and inactive Clients

  @API-USER-020
  Scenario: API-USER-020 Clients with equal registration dates are ordered by ID
    When I request the user list with "sortBy=registeredDate&sortDir=asc&size=100"
    Then the API response status should be 200
    Given at least two Clients share the same registration date
    And Clients with equal registration dates should be ordered by ID

  @API-DASH-001
  Scenario: API-DASH-001 Retrieve the dashboard summary
    When I request the dashboard summary
    Then the API response status should be 200
    And the API message should be "Dashboard summary retrieved successfully"
    And the summary should contain categories, plants, sales and users

  @API-DASH-002 @API-DASH-003
  Scenario: API-DASH-002 and API-DASH-003 Category and plant counts
    When I request the dashboard summary
    Then the summary should match the saved records for "mainCategories, subCategories, plants"

  @API-DASH-004
  Scenario: API-DASH-004 Low-stock threshold
    Given plants exist with quantities 0, 4, 5 and 6
    When I request the dashboard summary
    Then the summary should match the saved records for "plants, lowStock"
    And only the plants with quantities 0 and 4 should be marked as low stock

  @API-DASH-005
  Scenario: API-DASH-005 Total sales and revenue
    Given an Admin sale has been recorded
    When I request the dashboard summary
    Then the summary should match the saved records for "sales, revenue"

  @API-DASH-006
  Scenario: API-DASH-006 Client user counts exclude Admin accounts
    When I request the dashboard summary
    Then the summary should match the saved records for "users, active, inactive"

  @API-DASH-007 @API-DASH-008
  Scenario: API-DASH-007 and API-DASH-008 Reject missing and Client tokens on the dashboard
    Given the test Client account is "ACTIVE"
    When I request the dashboard summary without a token
    Then the API request should fail with status 401
    And the API message should be "Authentication required"
    And no summary data should be returned
    When I request the dashboard summary with a Client token
    Then the API request should fail with status 403
    And the API message should be "You do not have permission to access this resource"
    And no summary data should be returned

  @API-DASH-012
  Scenario: API-DASH-012 Dashboard totals include a new Admin sale
    Given the current dashboard totals are noted
    When an Admin sale is recorded
    Then the dashboard sales and revenue should increase by that sale
    And the Sales list should contain that Admin sale
