@category-registration @api
Feature: Category Management and Client Registration API (224089G)
  Cases CAT-API-001 to CAT-API-009 and REG-API-001 to REG-API-006 from the test case workbook.

  @CAT-API-001
  Scenario: CAT-API-001 Empty category result with default pagination
    When I request categories that match no name
    Then the API response status should be 200
    And the API message should be "Categories retrieved successfully"
    And the category list should be empty with page 1 and size 10

  @CAT-API-002
  Scenario: CAT-API-002 Create a main category
    When I create the category "QAIndoor" through the API
    Then the API response status should be 201
    And the API message should be "Category created successfully"
    And the returned category should be "QAIndoor" without a parent

  @CAT-API-003
  Scenario: CAT-API-003 Reject an empty category name
    When I create the category "" through the API
    Then the API request should fail with status 400
    And the API message should be "Validation failed"
    And the API error for "name" should be "Category name is required"

  @CAT-API-004
  Scenario: CAT-API-004 Reject a two-character category name
    When I create the category "AB" through the API
    Then the API request should fail with status 400
    And the API message should be "Validation failed"
    And the API error for "name" should be "Category name must be between 3 and 10 characters"

  @CAT-API-005
  Scenario: CAT-API-005 Create a sub-category
    Given the main category "QAIndoor" exists
    When I create the sub-category "QASub01" through the API
    Then the API response status should be 201
    And the API message should be "Category created successfully"
    And the returned category should be "QASub01" under "QAIndoor"

  @CAT-API-006
  Scenario: CAT-API-006 Reject deletion of a parent with one sub-category
    Given the main category "QAIndoor" exists
    And it has the sub-category "QASub01"
    When I delete the main category through the API
    Then the API request should fail with status 409
    And the API message should be "Category cannot be deleted because it has 1 sub-category."

  @CAT-API-007
  Scenario: CAT-API-007 Parent category remains after a rejected deletion
    Given the main category "QAIndoor" exists
    And it has the sub-category "QASub01"
    When I delete the main category through the API
    Then the API request should fail with status 409
    When I request the main category by its ID
    Then the API response status should be 200
    And the API message should be "Category retrieved successfully"
    And the returned category should be "QAIndoor" without a parent

  @CAT-API-008
  Scenario: CAT-API-008 Reject a duplicate category name ignoring case
    Given the main category "QAIndoor" exists
    When I create the category "qaindoor" through the API
    Then the API request should fail with status 409
    And the API message should be "Validation failed"
    And the API error for "name" should be "Category name already exists"

  @CAT-API-009
  Scenario: CAT-API-009 Rename a sub-category and keep its parent
    Given the main category "QAIndoor" exists
    And it has the sub-category "QASub01"
    When I rename the sub-category to "QASub02" through the API
    Then the API response status should be 200
    And the API message should be "Category updated successfully"
    And the returned category should be "QASub02" under "QAIndoor"

  @REG-API-001
  Scenario: REG-API-001 Guest registers an active Client without a token
    When a guest registers through the API with valid details
    Then the API response status should be 201
    And the API message should be "Registration successful. Please log in."
    And the response should describe the new active Client
    And the response should not contain a token

  @REG-API-002
  Scenario: REG-API-002 Reject a duplicate username ignoring case
    Given a registered Client exists
    When a guest registers through the API with that username in upper case
    Then the API request should fail with status 409
    And the API message should be "Validation failed"
    And the API error for "username" should be "Username is already taken"

  @REG-API-003
  Scenario: REG-API-003 Reject a duplicate email ignoring case
    Given a registered Client exists
    When a guest registers through the API with that email in upper case
    Then the API request should fail with status 409
    And the API message should be "Validation failed"
    And the API error for "email" should be "Email is already registered"

  @REG-API-004
  Scenario: REG-API-004 Reject a malformed email
    When a guest registers through the API with "email" set to "invalidemail"
    Then the API request should fail with status 400
    And the API message should be "Validation failed"
    And the API error for "email" should be "Please enter a valid email address"

  @REG-API-005
  Scenario: REG-API-005 Registration ignores a supplied ADMIN role
    When a guest registers through the API with "role" set to "ADMIN"
    Then the API response status should be 201
    And the API message should be "Registration successful. Please log in."
    And the response should describe the new active Client

  @REG-API-006
  Scenario: REG-API-006 Reject mismatching passwords
    When a guest registers through the API with "confirmPassword" set to "Secure@124"
    Then the API request should fail with status 400
    And the API message should be "Validation failed"
    And the API error for "confirmPassword" should be "Passwords do not match"
