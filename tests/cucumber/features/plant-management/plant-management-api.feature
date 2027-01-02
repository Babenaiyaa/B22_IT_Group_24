@plant-management @api
Feature: Admin Plant Management API (224256R)
  Cases PM-API-001 to PM-API-015 from the test case workbook, plus API checks for submitted bug reports.

  Background:
    Given I have a valid Admin API token

  Scenario: PM-API-001 List plants
    Given a plant exists
    When I request the plant list
    Then the API response status should be 200
    And the plant list should use page 1 and size 10
    And the returned plants should be sorted by name ascending

  Scenario: PM-API-002 Search plants by partial name
    Given a plant exists
    When I search the plant API by part of its name in original, lower and upper case
    Then every search should return only that plant

  Scenario: PM-API-003 Filter plants by main category
    Given plants exist in every sub-category of a main category and in another main category
    When I filter the plant API by that main category
    Then the API should return exactly the plants of its sub-categories

  Scenario: PM-API-004 Reject page number 0
    When I request page 0 of the plant list
    Then the API request should fail with status 400
    And the API message should be "Page must be 1 or greater"

  Scenario: PM-API-005 Retrieve a plant by ID
    Given a plant exists
    When I request that plant by its ID
    Then the API response status should be 200
    And the API should return that plant

  Scenario: PM-API-006 Create a valid plant
    When I create a plant through the API with valid details
    Then the API response status should be 201
    And the API message should be "Plant created successfully"
    And the new plant should be saved with those details

  Scenario: PM-API-007 Reject a missing plant name
    When I create a plant through the API without a name
    Then the API request should fail with status 400
    And the API error for "name" should be "Plant name is required"

  Scenario: PM-API-008 Reject a short plant name
    When I create a plant through the API with name "AB"
    Then the API request should fail with status 400
    And the API error for "name" should be "Plant name must be between 3 and 25 characters"

  # The workbook lists this text as the message; SRS v2.2 returns field validation messages in errors.
  Scenario: PM-API-009 Reject a duplicate plant name
    Given a plant exists
    When I create a plant through the API with the same name in different letter case
    Then the API request should fail with status 409
    And the API error for "name" should be "Plant name already exists"
    And only one plant with that name should be saved

  Scenario: PM-API-010 Reject a price above 10000.00
    When I create a plant through the API with price 10000.01
    Then the API request should fail with status 400
    And the API error for "price" should be "Price cannot exceed 10000.00"

  Scenario: PM-API-011 Reject a negative quantity
    When I create a plant through the API with quantity -1
    Then the API request should fail with status 400
    And the API error for "quantity" should be "Quantity cannot be negative"

  Scenario: PM-API-012 Reject a main category as the plant category
    When I create a plant through the API using a main category
    Then the API request should fail with status 400
    And the API error for "categoryId" should be "Category must be a sub-category"

  Scenario: PM-API-013 Update an existing plant
    Given a plant exists
    When I update that plant through the API with valid details
    Then the API response status should be 200
    And the API message should be "Plant updated successfully"
    And the plant should be saved with the updated details

  Scenario: PM-API-014 Delete a plant without sales
    Given a plant exists
    When I delete that plant through the API
    Then the API response status should be 200
    And the API message should be "Plant deleted successfully"
    And the plant should no longer exist

  Scenario: PM-API-015 Reject a Client token on the Admin API
    Given an active client account exists
    When I request the plant list with a Client token
    Then the API request should fail with status 403
    And the API message should be "You do not have permission to access this resource"

  # The bug scenarios assert the SRS v2.2 behaviour, so they fail until the app is fixed.
  @bug @beyond-workbook
  Scenario: BUG-009 Every plant appears once across the API list pages
    Given more than 10 plants exist
    When I request every page of the plant list with size 10
    Then the pages should contain every plant exactly once

  @bug @beyond-workbook
  Scenario: BUG-010 Reject a price of 0 through the API
    When I create a plant through the API with price 0
    Then the API request should fail with status 400
    And the API error for "price" should be "Price must be greater than 0"
