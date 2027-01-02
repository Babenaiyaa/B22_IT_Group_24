@plant-catalog @api
Feature: Plant Catalog & Plant Details (Client/Guest) - API
  Automates API-CLIENT-CAT-001 through API-CLIENT-CAT-015 from QA_TEST_Cases_24 (pp. 14-15)
  plus bug-report extension cases API-CLIENT-CAT-016 through API-CLIENT-CAT-018 (225107V).

  @API-CLIENT-CAT-001
  Scenario: Retrieve catalog with default pagination and sorting
    Given at least 13 plants exist in the catalog
    When a Guest sends GET "/api/client/public/plants"
    Then the catalog API response status should be 200
    And the catalog response should have message "Plants retrieved successfully", page 1, size 12, totalElements at least 13, and items sorted by name ascending

  @API-CLIENT-CAT-002
  Scenario: Search plants by partial case-insensitive name
    Given the plant "Aloe Vera" exists in the catalog
    When a Guest sends GET "/api/client/public/plants?search=aLoE"
    Then the catalog API response status should be 200
    And every returned plant name should contain "aloe" case-insensitively and include "Aloe Vera"

  @API-CLIENT-CAT-003
  Scenario: Search handling literal wildcard characters
    Given plants named "Mini_Fern" and "Mini Fern" exist in the catalog
    When a Guest sends GET "/api/client/public/plants?search=Mini_Fern"
    Then the catalog API response status should be 200
    And the search results should include "Mini_Fern" and exclude "Mini Fern"

  @API-CLIENT-CAT-004
  Scenario: Filter catalog by main category ID
    Given a fixture main category with two sub-categories and plants in each exists
    When a Guest filters public plants by the fixture main category ID
    Then the catalog API response status should be 200
    And the returned plants should include both sub-category fixture plants and exclude plants from other categories

  @API-CLIENT-CAT-005
  Scenario: Filter catalog by specific sub-category ID
    Given a fixture main category with two sub-categories and plants in each exists
    When a Guest filters public plants by the first fixture sub-category ID
    Then the catalog API response status should be 200
    And every returned plant should belong strictly to the first fixture sub-category

  @API-CLIENT-CAT-006
  Scenario: Sort catalog by price descending
    Given fixture plants exist with prices 10.00, 25.50, 25.50, and 50.00
    When a Guest sends GET "/api/client/public/plants?sortBy=price&sortDir=desc"
    Then the catalog API response status should be 200
    And the returned plants should be ordered by price descending with equal prices ordered by ID

  @API-CLIENT-CAT-007
  Scenario: Stock privacy masking for in-stock plant
    Given a catalog fixture plant exists with stock 10
    When a Guest requests the public details for that fixture plant
    Then the catalog API response status should be 200
    And the plant details response should show message "Plant retrieved successfully", stockStatus "IN_STOCK", stockLabel "In Stock", availableQuantity null, and canBuy true

  @API-CLIENT-CAT-008
  Scenario: Low stock plant details with exposed count
    Given a catalog fixture plant exists with stock 3
    When a Guest requests the public details for that fixture plant
    Then the catalog API response status should be 200
    And the plant details response should show message "Plant retrieved successfully", stockStatus "LOW_STOCK", stockLabel "Only 3 left", availableQuantity 3, and canBuy true

  @API-CLIENT-CAT-009
  Scenario: Out-of-stock plant details and purchase blocking
    Given a catalog fixture plant exists with stock 0
    When a Guest requests the public details for that fixture plant
    Then the catalog API response status should be 200
    And the plant details response should show message "Plant retrieved successfully", stockStatus "OUT_OF_STOCK", stockLabel "Out of Stock", availableQuantity null, and canBuy false

  @API-CLIENT-CAT-010
  Scenario: Reject invalid page number less than 1
    When a Guest sends GET "/api/client/public/plants?page=0"
    Then the catalog API response status should be 400
    And the catalog error response should have success false and message "Page must be 1 or greater"

  @API-CLIENT-CAT-011
  Scenario: Reject page size exceeding maximum limit
    When a Guest sends GET "/api/client/public/plants?size=101"
    Then the catalog API response status should be 400
    And the catalog error response should have success false and message "Size must be between 1 and 100"

  @API-CLIENT-CAT-012
  Scenario: Reject invalid sortBy field name
    When a Guest sends GET "/api/client/public/plants?sortBy=quantity"
    Then the catalog API response status should be 400
    And the catalog error response should have success false and message "Invalid sortBy value. Allowed: name, price"

  @API-CLIENT-CAT-013
  Scenario: Reject invalid sortDir direction
    When a Guest sends GET "/api/client/public/plants?sortDir=ascending"
    Then the catalog API response status should be 400
    And the catalog error response should have success false and message "Invalid sortDir value. Allowed: asc, desc"

  @API-CLIENT-CAT-014
  Scenario: Reject non-existent plant details request
    When a Guest requests public details for a non-existent plant ID
    Then the catalog API response status should be 404
    And the catalog error response should have success false and message "Plant not found"

  @API-CLIENT-CAT-015
  Scenario: Reject unsupported HTTP method on public catalog
    When a Guest sends POST "/api/client/public/plants" with an empty JSON body
    Then the catalog API response status should be 405
    And the catalog error response should have success false and message "Method POST is not supported for this endpoint"

  @API-CLIENT-CAT-016 @BUG_CAT_001 @beyond-workbook
  Scenario: Large valid page number should return empty list without server error
    When a Guest sends GET "/api/client/public/plants?page=178956972&size=12"
    Then the catalog API response status should be 200 for out-of-range page without HTTP 500
    And the catalog response content should be empty

  @API-CLIENT-CAT-017 @BUG_CAT_002 @beyond-workbook
  Scenario: Reject invalid non-positive categoryId filter values
    When a Guest sends GET "/api/client/public/plants?categoryId=-1"
    Then the catalog API response status should be 400 for invalid non-positive categoryId "-1"

  @API-CLIENT-CAT-018 @BUG_CAT_003 @beyond-workbook
  Scenario: Reject non-positive plant IDs with consistent validation error
    When a Guest sends GET "/api/client/public/plants/-1"
    Then the catalog API response status should be 400 for non-positive plant ID "-1"
