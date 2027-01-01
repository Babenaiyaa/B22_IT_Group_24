@admin-sales @api
Feature: Sales Management (Admin) - API
  Automates API-ADMIN-001 through API-ADMIN-015 from QA_TEST_Cases_24 (224130C)
  against the QA Training App Admin Sales endpoints.

  Background:
    Given I have an authenticated Admin API token

  @API-ADMIN-001
  Scenario: Record plant sale with valid data
    Given an in-stock fixture plant exists with stock 5
    When I send a POST sale request for that plant with quantity 2 as Admin
    Then the sales API response status should be 201
    And the sale creation response should contain success true, message "Sale completed successfully", quantity 2, and customer "Admin"
    And the fixture plant stock should decrease from 5 to 3

  @API-ADMIN-002
  Scenario: Reject sale with missing required fields
    When I send a POST sale request with an empty body as Admin
    Then the sales API response status should be 400
    And the API validation error should have message "Validation failed" and field errors:
      | field    | message              |
      | plantId  | Plant is required    |
      | quantity | Quantity is required |

  @API-ADMIN-003
  Scenario: Reject sale with zero quantity
    Given an in-stock fixture plant exists with stock 5
    When I send a POST sale request for that plant with quantity 0 as Admin
    Then the sales API response status should be 400
    And the API validation error should have message "Validation failed" and field errors:
      | field    | message                         |
      | quantity | Quantity must be greater than 0 |

  @API-ADMIN-004
  Scenario: Reject sale with negative quantity
    Given an in-stock fixture plant exists with stock 5
    When I send a POST sale request for that plant with quantity -2 as Admin
    Then the sales API response status should be 400
    And the API validation error should have message "Validation failed" and field errors:
      | field    | message                         |
      | quantity | Quantity must be greater than 0 |

  @API-ADMIN-005
  Scenario: Reject sale with decimal quantity
    Given an in-stock fixture plant exists with stock 5
    When I send a POST sale request for that plant with quantity 1.5 as Admin
    Then the sales API response status should be 400
    And the API validation error should have message "Validation failed" and field errors:
      | field    | message                           |
      | quantity | Quantity must be a whole number   |

  @API-ADMIN-006
  Scenario: Reject sale exceeding available stock
    Given an in-stock fixture plant exists with stock 5
    When I send a POST sale request for that plant with quantity 6 as Admin
    Then the sales API response status should be 400
    And the API validation error should have message "Validation failed" and field errors:
      | field    | message                        |
      | quantity | Only 5 items available in stock |
    And the fixture plant stock should remain 5

  @API-ADMIN-007
  Scenario: Reject sale for out-of-stock plant
    Given an out-of-stock fixture plant exists with stock 0
    When I send a POST sale request for that plant with quantity 1 as Admin
    Then the sales API response status should be 409
    And the API response should have success false and message "This plant is out of stock"

  @API-ADMIN-008
  Scenario: Reject sale with non-existent plantId
    When I send a POST sale request with a non-existent plantId and quantity 1 as Admin
    Then the sales API response status should be 400
    And the API validation error should have message "Validation failed" and field errors:
      | field   | message         |
      | plantId | Plant not found |

  @API-ADMIN-009
  Scenario: Reject sale without authentication
    Given an in-stock fixture plant exists with stock 5
    When I send a POST sale request for that plant with quantity 1 without a token
    Then the sales API response status should be 401
    And the API response should have success false and message "Authentication required"

  @API-ADMIN-010
  Scenario: Reject sale when using Client token
    Given an in-stock fixture plant exists with stock 5
    And I have an authenticated Client API token
    When I send a POST sale request for that plant with quantity 1 using the Client token
    Then the sales API response status should be 403
    And the API response should have success false and message "You do not have permission to access this resource"

  @API-ADMIN-011
  Scenario: List sales with default pagination
    Given an Admin fixture sale exists on a fixture plant with initial stock 5 and quantity 1
    When I send GET "/api/admin/sales" with no query parameters as Admin
    Then the sales API response status should be 200
    And the sales list response should have message "Sales retrieved successfully", page 1, size 10, and non-empty content

  @API-ADMIN-012
  Scenario: Filter sales by customerType (SRS format)
    Given Admin and Client fixture sales exist on a fixture plant
    When I send GET "/api/admin/sales?customerType=Admin" as Admin
    Then the sales API response status should be 200 for SRS customerType "Admin"
    And all returned sales records should have customer "Admin"

  @API-ADMIN-013
  Scenario: Reject invalid date range filter
    When I send GET "/api/admin/sales?soldFrom=2026-11-25&soldTo=2026-11-20" as Admin
    Then the sales API response status should be 400
    And the API response should have success false and message "soldFrom must be on or before soldTo"

  @API-ADMIN-014
  Scenario: Delete sale and restore stock
    Given an Admin fixture sale exists on a fixture plant with initial stock 5 and quantity 2
    When I send a DELETE request for that sale as Admin
    Then the sales API response status should be 200
    And the API response should have success true and message "Sale deleted successfully"
    And the fixture plant stock should be restored from 3 to 5

  @API-ADMIN-015
  Scenario: Delete non-existent sale ID
    When I send a DELETE request for a non-existent sale ID as Admin
    Then the sales API response status should be 404
    And the API response should have success false and message "Sale not found"
