@client-purchases-api @api
Feature: Client Purchases API
  As an authenticated client
  I want to access plant purchase information and manage purchases through the API
  So that purchase operations are handled correctly and securely

  @API-CLIENT-001
  Scenario: Retrieve purchase information for an available plant
    Given a test plant with unit price 200 and stock 5
    And the client is authenticated
    When the client requests buy information for the test plant
    Then the client API response status should be 200
    And the plant buy information should match the expected details

  @API-CLIENT-002
  Scenario: Retrieve purchase information for a plant with stock above the public threshold
    Given a test plant with unit price 100 and stock 12
    And the client is authenticated
    When the client requests buy information for the test plant
    Then the client API response status should be 200
    And the available stock should be 12

  @API-CLIENT-003
  Scenario: Retrieve purchase information for an out-of-stock plant
    Given a test plant with unit price 50 and stock 0
    And the client is authenticated
    When the client requests buy information for the test plant
    Then the client API response status should be 200
    And the available stock should be 0

  @API-CLIENT-004
  Scenario: Request purchase information for a nonexistent plant
    Given the client is authenticated
    When the client requests buy information for a nonexistent plant
    Then the client API response status should be 404
    And the API error message should be "Plant not found"

  @API-CLIENT-005
  Scenario: Prevent guests from accessing plant purchase information
    Given a test plant with unit price 200 and stock 5
    And the client is not authenticated
    When the client requests buy information for the test plant
    Then the client API response status should be 401
    And the API error message should be "Authentication required"

  @API-CLIENT-006
  Scenario: Retrieve purchases in latest-first chronological order
    Given the client is authenticated
    And the client has purchases with quantities 2, 1 and 3
    When the client retrieves purchases without sorting parameters
    Then the client API response status should be 200
    And the purchases should be ordered from latest to oldest

  @API-CLIENT-007
  Scenario: Successfully purchase an available plant
    Given a test plant with unit price 200 and stock 5
    And the client is authenticated
    When the client purchases 2 units of the test plant
    Then the client API response status should be 201
    And the purchase details should be correct
    And the plant stock should decrease by 2
    And one purchase record should be created
    And the sale should be listed for the Admin under the client's username

  @API-CLIENT-008
  Scenario: Reject a purchase with zero quantity
    Given a test plant with unit price 200 and stock 5
    And the client is authenticated
    When the client attempts to purchase 0 units of the test plant
    Then the client API response status should be 400
    And the quantity validation error should be returned
    And the stock and purchase history should remain unchanged

  @API-CLIENT-009
  Scenario: Reject a purchase when the plant is out of stock
    Given a test plant with unit price 50 and stock 0
    And the client is authenticated
    When the client attempts to purchase 4 units of the test plant
    Then the client API response status should be 409
    And the API error message should be "This plant is out of stock"
    And the stock and purchase history should remain unchanged

  @API-CLIENT-010
  Scenario: Prevent guests from purchasing plants
    Given a test plant with unit price 200 and stock 5
    And the client is not authenticated
    When the guest attempts to purchase 2 units of the test plant
    Then the client API response status should be 401
    And the API error message should be "Authentication required"
    And the stock and purchase history should remain unchanged

  @API-CLIENT-011
  Scenario: Retrieve an empty result for an excessively large page number
    Given the client is authenticated
    When the client requests purchases using page 21474838 and size 100
    Then the client API response status should be 200
    And the purchase data should be empty

  @API-CLIENT-012
  Scenario: Reject a malformed purchase request containing multiple JSON objects
    Given a test plant with unit price 200 and stock 5
    And the client is authenticated
    When the client submits a malformed purchase request
    Then the client API response status should be 400
    And the stock and purchase history should remain unchanged

  @API-CLIENT-013
  Scenario: Verify stock restoration when deleting a purchase near the stock limit
    Given a test plant with unit price 300 and stock 5
    And the client is authenticated
    And the client bought 1 unit before the stock was raised to 2147483647
    When the purchase is deleted by the Admin
    Then the plant stock should not become negative
    And the stock and sale record should stay consistent

  @API-CLIENT-014
  Scenario: Sort purchases by quantity in ascending numeric order
    Given the client is authenticated
    And the client has purchases with quantities 10, 2 and 12
    When the client retrieves purchases sorted by quantity in ascending order
    Then the client API response status should be 200
    And the purchases should be sorted by numeric quantity ascending

  @API-CLIENT-015
  Scenario: Prevent an inactive client from purchasing plants
    Given a test plant with unit price 200 and stock 5
    And the client account is deactivated
    When the inactive client attempts to purchase the test plant
    Then the client API response status should be 401
    And the inactive account error message should be returned
    And the stock and purchase history should remain unchanged
