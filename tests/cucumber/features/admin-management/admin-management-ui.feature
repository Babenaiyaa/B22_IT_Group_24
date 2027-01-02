@admin-management @ui
Feature: User Management and Admin Dashboard UI (225060T)
  The 17 UI-USER and UI-DASH workbook cases as 15 scenarios. Closely related cases share
  a scenario, and every workbook ID is kept as a tag.

  Background:
    Given I am signed in as an administrator

  @UI-USER-001
  Scenario: UI-USER-001 User list columns and actions
    Given more than 10 Client accounts exist
    When I open the Users page
    Then the user table should contain the expected columns
    And every listed user should be a Client with complete details and a status action
    And the user page navigation should be visible

  @UI-USER-002
  Scenario: UI-USER-002 Status badges, default sorting and empty state
    Given the test Client account is "ACTIVE"
    When I open the Users page
    Then the listed users should be sorted by registered date, newest first
    When I filter the users by "Active" and search for the test Client
    Then the test Client should have a green "Active" badge
    Given the test Client account is "INACTIVE"
    When I filter the users by "Inactive" and search for the test Client
    Then the test Client should have a grey "Inactive" badge
    When I search the users for a name that does not exist
    Then I should see the empty user list message "No users found"

  @UI-USER-003 @UI-USER-009
  Scenario: UI-USER-003 and UI-USER-009 Search, status filter and both combined
    Given more than 5 Client accounts exist
    And the test Client account is "INACTIVE"
    When I open the Users page
    Then searching users by part of the username or email in upper case should list only matches
    And filtering the users by "Active" should list exactly the "ACTIVE" Clients
    And filtering the users by "Inactive" should list exactly the "INACTIVE" Clients
    And filtering the users by "All" should list Clients of both statuses
    When I filter the users by "Inactive" and search for the test Client
    Then every listed user should match the search and be "Inactive"
    When I clear the user search
    Then the list should show exactly the "INACTIVE" Clients

  @UI-USER-004
  Scenario: UI-USER-004 Cancel a deactivation
    Given the test Client account is "ACTIVE"
    When I open the Users page
    And I filter the users by "Active" and search for the test Client
    And I click Deactivate for the test Client
    Then the deactivation prompt should name the test Client
    When I cancel the deactivation
    Then the saved Client status should still be "ACTIVE"
    And the test Client should still offer the "Deactivate" action after a refresh

  @UI-USER-005 @UI-USER-007
  Scenario: UI-USER-005 and UI-USER-007 Deactivate a Client, then log in again after reactivation
    Given the test Client account is "ACTIVE"
    And the test Client is logged in with a purchase
    And the test Client has My Purchases open in another browser
    When I open the Users page
    And I filter the users by "Active" and search for the test Client
    And I click Deactivate for the test Client
    And I confirm the deactivation
    Then the Users page should show the message "User deactivated successfully."
    And the saved Client status should be "INACTIVE"
    And the Client's browser should be sent to login with "Your account is inactive. Please contact support."
    And the inactive Client should still be able to browse the plant catalog
    When I filter the users by "Inactive" and search for the test Client
    And I click Activate for the test Client
    Then the Users page should show the message "User activated successfully."
    And the Client's old token should still be rejected
    And the Client should be able to log in again and see the earlier purchase
    And a fresh Client login should return the same purchase history

  @UI-USER-006
  Scenario: UI-USER-006 Activate an inactive Client
    Given the test Client account is "INACTIVE"
    When I open the Users page
    And I filter the users by "Inactive" and search for the test Client
    And I click Activate for the test Client
    Then no confirmation prompt should appear
    And the Users page should show the message "User activated successfully."
    And the saved Client status should be "ACTIVE"
    When I filter the users by "Active" and search for the test Client
    Then the test Client should offer the "Deactivate" action

  @UI-USER-008
  Scenario: UI-USER-008 User list pagination
    Given more than 10 Client accounts exist
    When I open the Users page
    And I go to the next page of users
    Then the second page should list different users from the first
    And going back should show the first page again

  @UI-USER-010
  Scenario: UI-USER-010 User details are unchanged after a browser refresh
    Given the test Client account is "ACTIVE"
    When I open the Users page
    And I filter the users by "Active" and search for the test Client
    Then the test Client row should be the same after a browser refresh

  @UI-DASH-001
  Scenario: UI-DASH-001 Dashboard summary sections
    When I open the admin dashboard
    Then I should see the admin dashboard summary sections
    And I should see the admin dashboard metrics

  @UI-DASH-002
  Scenario: UI-DASH-002 Category and plant values
    When I open the admin dashboard
    Then the dashboard should match the saved records for "mainCategories, subCategories, plants"

  @UI-DASH-003
  Scenario: UI-DASH-003 Low-stock value
    Given plants exist with quantities 0, 4, 5 and 6
    When I open the admin dashboard
    Then the dashboard should match the saved records for "lowStock"

  @UI-DASH-004
  Scenario: UI-DASH-004 Sales and revenue values
    Given an Admin sale has been recorded
    When I open the admin dashboard
    Then the dashboard should match the saved records for "sales, revenue"
    And the revenue should be shown with two decimal places

  @UI-DASH-005
  Scenario: UI-DASH-005 Client user values
    When I open the admin dashboard
    Then the dashboard should match the saved records for "users, active, inactive"

  @UI-DASH-006
  Scenario: UI-DASH-006 Dashboard updates after a new sale
    Given a UI fixture plant exists with prefix "DashUi" and stock 1 and price 18.45
    When I open the admin dashboard
    And I note the displayed dashboard values
    And I open the Sell Plant page
    And I select the UI fixture plant and enter quantity "1" and click Sell
    Then I should be redirected to the Admin Sales list with alert "Sale completed successfully"
    And a sale row for that UI fixture plant should appear with customer "Admin"
    When I open the admin dashboard
    Then the displayed sales should increase by 1 and the revenue by 18.45

  @UI-DASH-007
  Scenario: UI-DASH-007 Dashboard updates after a Client status change
    Given the test Client account is "ACTIVE"
    When I open the admin dashboard
    And I note the displayed dashboard values
    And I open the Users page
    And I filter the users by "Active" and search for the test Client
    And I click Deactivate for the test Client
    And I confirm the deactivation
    Then the Users page should show the message "User deactivated successfully."
    When I open the admin dashboard
    Then one Client should have moved from Active to Inactive
    When I open the Users page
    And I filter the users by "Inactive" and search for the test Client
    And I click Activate for the test Client
    Then the Users page should show the message "User activated successfully."
    When I open the admin dashboard
    Then the displayed Client counts should be back to the noted values
