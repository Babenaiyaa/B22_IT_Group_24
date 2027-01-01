@admin-sales @ui
Feature: Sales Management (Admin) - UI
  Automates UI-ADMIN-001 through UI-ADMIN-015 from QA_TEST_Cases_24 (224130C)
  against the QA Training App Admin Sales UI.

  Background:
    Given I am signed in as an administrator

  @UI-ADMIN-001
  Scenario: Sell plant with valid quantity
    Given a UI fixture plant exists with prefix "UiSell" and stock 10 and price 25.00
    When I open the Sell Plant page
    And I select the UI fixture plant and enter quantity "3" and click Sell
    Then I should be redirected to the Admin Sales list with alert "Sale completed successfully"
    And a sale row for that UI fixture plant should appear with customer "Admin"
    And the UI fixture plant stock should now be 7

  @UI-ADMIN-002
  Scenario: Plant dropdown display and out-of-stock filtering
    Given dropdown fixture plants exist with Bonsai stock 2, Monstera stock 5, and Fern stock 0
    When I open the Sell Plant page
    Then the Sell Plant dropdown should list only in-stock plants sorted alphabetically with stock labels
    And the dropdown should show Bonsai before Monstera and exclude Fern

  @UI-ADMIN-003
  Scenario: Reject blank quantity
    Given a UI fixture plant exists with prefix "UiBlank" and stock 10 and price 20.00
    When I open the Sell Plant page
    And I select the UI fixture plant and enter quantity "" and click Sell
    Then I should remain on the Sell Plant page with red quantity error "Quantity is required"
    And no sale should be recorded for that UI fixture plant and stock should remain 10

  @UI-ADMIN-004
  Scenario: Reject zero quantity
    Given a UI fixture plant exists with prefix "UiZero" and stock 10 and price 20.00
    When I open the Sell Plant page
    And I select the UI fixture plant and enter quantity "0" and click Sell
    Then I should remain on the Sell Plant page with red quantity error "Quantity must be greater than 0"
    And no sale should be recorded for that UI fixture plant and stock should remain 10

  @UI-ADMIN-005
  Scenario: Reject decimal quantity
    Given a UI fixture plant exists with prefix "UiDec" and stock 10 and price 20.00
    When I open the Sell Plant page
    And I select the UI fixture plant and enter quantity "2.5" and click Sell
    Then I should remain on the Sell Plant page with red quantity error "Quantity must be a whole number"
    And no sale should be recorded for that UI fixture plant and stock should remain 10

  @UI-ADMIN-006
  Scenario: Reject quantity exceeding stock
    Given a UI fixture plant exists with prefix "UiOver" and stock 4 and price 20.00
    When I open the Sell Plant page
    And I select the UI fixture plant and enter quantity "5" and click Sell
    Then I should remain on the Sell Plant page with red quantity error "Only 4 items available in stock"
    And no sale should be recorded for that UI fixture plant and stock should remain 4

  @UI-ADMIN-007
  Scenario: Sell exact total stock
    Given a UI fixture plant exists with prefix "UiExact" and stock 3 and price 15.00
    When I open the Sell Plant page
    And I select the UI fixture plant and enter quantity "3" and click Sell
    Then I should be redirected to the Admin Sales list with alert "Sale completed successfully"
    And the UI fixture plant stock should now be 0
    When I open the Sell Plant page
    Then the UI fixture plant should no longer appear in the Sell Plant dropdown

  @UI-ADMIN-008
  Scenario: Cancel button on Sell Plant page
    Given a UI fixture plant exists with prefix "UiCancel" and stock 5 and price 18.00
    When I open the Sell Plant page
    And I select the UI fixture plant and enter quantity "2" and click Cancel
    Then I should be redirected to the Admin Sales list
    And no sale should be recorded for that UI fixture plant and stock should remain 5

  @UI-ADMIN-009
  Scenario: Confirm sale deletion and restore stock
    Given an Admin UI fixture sale exists with initial stock 7 and sale quantity 2
    When I open the Admin Sales list
    And I click Delete on that fixture sale row and confirm deletion
    Then the Admin Sales list should show alert "Sale deleted successfully"
    And that fixture sale row should be removed from the table
    And the UI fixture plant stock should now be 7

  @UI-ADMIN-010
  Scenario: Cancel sale deletion prompt
    Given an Admin UI fixture sale exists with initial stock 7 and sale quantity 2
    When I open the Admin Sales list
    And I click Delete on that fixture sale row and cancel deletion
    Then the confirmation dialog should close and the fixture sale row should remain in the table
    And no deletion alert should be shown and the UI fixture plant stock should remain 5

  @UI-ADMIN-011
  Scenario: Filter sales by Customer Type
    Given Admin and Client UI fixture sales exist for customer type filtering
    When I open the Admin Sales list
    Then filtering Customer Type by "Admin" should show only Admin-created sales including the Admin fixture sale
    And filtering Customer Type by "Client" should show only Client purchases including the Client fixture sale
    And filtering Customer Type by "All" should show both Admin and Client fixture sales

  @UI-ADMIN-012
  Scenario: Search sales by plant name and customer
    Given searchable Admin "Fiddle" and Client "Snake" UI fixture sales exist
    When I open the Admin Sales list
    Then searching sales by "fiddle" should match the Fiddle sale case-insensitively
    And searching sales by uppercase client username fragment should match the Client sale case-insensitively
    And searching sales by "admin" should return only Admin-created sales

  @UI-ADMIN-013
  Scenario: Date filter with invalid range
    When I open the Admin Sales list
    And I filter by Sold from "2026-11-25" and Sold to "2026-11-20"
    Then sales filtering should be blocked with Sold to validation error

  @UI-ADMIN-014
  Scenario: Sales list column sorting
    Given multiple UI fixture sales exist with different dates and total prices
    When I open the Admin Sales list
    Then the table should initially be sorted by Sold date descending
    When I click the Total price header once
    Then the table should be sorted by Total price ascending
    When I click the Total price header again
    Then the table should be sorted by Total price descending

  @UI-ADMIN-015
  Scenario: Empty sales table message and guest access control
    When I open the Admin Sales list
    And I view the empty sales state safely
    Then the sales table should display "No sales found"
    When I log out from Admin and navigate directly to "/admin/sales" as Guest
    Then I should be immediately redirected to the Admin login page
