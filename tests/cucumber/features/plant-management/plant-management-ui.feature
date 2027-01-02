@plant-management @ui
Feature: Admin Plant Management UI (224256R)
  Cases PM-UI-001 to PM-UI-015 from the test case workbook, plus UI checks for submitted bug reports.

  Background:
    Given I have a valid Admin API token
    And I am logged in to the Admin app

  Scenario: PM-UI-001 Plant list columns
    Given a plant exists
    When I open the Plants page
    Then the plant table should show the columns Name, Category, Price and Quantity
    And the plant row should show its name, category, price and quantity

  Scenario: PM-UI-002 Search by plant name
    Given a plant exists
    When I open the Plants page
    Then searching by part of its name in original, lower and upper case should show only that plant

  Scenario: PM-UI-003 Filter by main category
    Given plants exist in every sub-category of a main category and in another main category
    When I open the Plants page
    And I search for those plants and filter by that main category
    Then the list should show exactly the plants of its sub-categories

  Scenario: PM-UI-004 Default name sorting
    Given plants exist whose names start with "AAA" and "aab"
    When I open the Plants page
    Then the listed plants should be sorted by name ascending

  # Fails at quantity 5 until BUG-008 is fixed.
  @bug
  Scenario: PM-UI-005 and BUG-008 Low stock badge
    When I open the Plants page
    Then the Low badge should appear as follows:
      | quantity | badge |
      | 0        | Low   |
      | 4        | Low   |
      | 5        | none  |
      | 6        | none  |

  Scenario: PM-UI-006 Two-decimal price display
    Given plants exist with prices 7, 7.5 and 7.25
    When I open the Plants page
    Then every listed price should have two decimal places

  # The empty list is simulated in the browser so that real plants are not deleted.
  Scenario: PM-UI-007 Empty plant list message
    Given the plant list is empty
    When I open the Plants page
    Then I should see the text "No plants found"

  Scenario: PM-UI-008 Add Plant navigation
    When I open the Plants page
    And I click Add Plant
    Then the Add Plant page should open

  Scenario: PM-UI-009 Create a plant with valid fields
    When I save a new plant in the form with valid details
    Then the Plants page should show the message "Plant created successfully"
    And the new plant should be saved with those details

  Scenario: PM-UI-010 Missing name validation
    When I save a new plant in the form with an empty name
    Then the "name" field should show the error "Plant name is required"

  Scenario: PM-UI-011 Duplicate name validation
    Given a plant exists
    When I save a new plant in the form with the same name in different letter case
    Then I should see the text "Plant name already exists"
    And only one plant with that name should be saved

  Scenario: PM-UI-012 Maximum price validation
    When I save a new plant in the form with price "10000.01"
    Then the "price" field should show the error "Price cannot exceed 10000.00"
    And the new plant should not be saved

  Scenario: PM-UI-013 Quantity validation
    When I save a new plant in the form with quantity "-1"
    Then the "quantity" field should show the error "Quantity cannot be negative"
    And the new plant should not be saved

  Scenario: PM-UI-014 Sub-category dropdown
    When I open the Add Plant page
    Then the category dropdown should offer only sub-categories

  Scenario: PM-UI-015 Edit a plant
    Given a plant exists
    When I change the price of that plant to "222.25" in the edit form
    Then the Plants page should show the message "Plant updated successfully"
    And the plant should be saved with the updated details

  # The bug scenarios assert the SRS v2.2 behaviour, so they fail until the app is fixed.
  @bug @beyond-workbook
  Scenario: BUG-009 Page 2 continues from page 1
    Given more than 10 plants exist
    When I open the Plants page
    And I go to page 2 of the plant list
    Then page 2 should show the plants that follow page 1

  @bug @beyond-workbook
  Scenario: BUG-010 Reject a price of 0 in the form
    When I save a new plant in the form with price "0"
    Then the "price" field should show the error "Price must be greater than 0"
    And the new plant should not be saved
