@category-registration @ui
Feature: Category Management and Client Registration UI (224089G)
  Cases CAT-UI-001 to CAT-UI-008 and REG-UI-001 to REG-UI-007 from the test case workbook.

  @CAT-UI-001
  Scenario: CAT-UI-001 Empty category list message
    Given I am logged in to the Admin app
    When I open the Categories page
    And I search the categories for a name that does not exist
    Then the category list should be empty with the message "No category found"

  @CAT-UI-002
  Scenario: CAT-UI-002 Add a category without a parent
    Given I am logged in to the Admin app
    When I open the Add Category page
    Then no parent category should be selected
    When I save the new category "Garden"
    Then the Categories page should show the message "Category created successfully"
    And the category "Garden" should be listed with parent "—"

  @CAT-UI-003
  Scenario: CAT-UI-003 Only main categories can be selected as parents
    Given the main category "Garden" exists
    And it has the sub-category "QAShrubs"
    And I am logged in to the Admin app
    When I open the Add Category page
    Then the parent dropdown should offer only main categories including "Garden"
    When I select the parent category "Garden"
    And I save the new category "QATrees"
    Then the Categories page should show the message "Category created successfully"
    And the category "QATrees" should be listed with parent "Garden"

  @CAT-UI-004
  Scenario: CAT-UI-004 Reject a category name of spaces only
    Given I am logged in to the Admin app
    When I open the Add Category page
    And I try to save the category name "   "
    Then the "name" input should show the red error "Category name is required"
    And the category should not be submitted

  @CAT-UI-005
  Scenario: CAT-UI-005 Reject a category name of 11 characters
    Given I am logged in to the Admin app
    When I open the Add Category page
    And I try to save the category name "ABCDEFGHIJK"
    Then the "name" input should show the red error "Category name must be between 3 and 10 characters"
    And the category should not be submitted

  @CAT-UI-006
  Scenario: CAT-UI-006 Partial mixed-case category search
    Given the categories "Outdoor", "Indoor" and "Garden" are available
    And I am logged in to the Admin app
    When I open the Categories page
    And I search the categories for "dOoR"
    Then only categories containing "door" should be listed, including "Indoor" and "Outdoor"

  @CAT-UI-007
  Scenario: CAT-UI-007 Cancel a category deletion
    Given the main category "Desert" exists
    And I am logged in to the Admin app
    When I open the Categories page
    And I start deleting the category "Desert" and cancel
    Then no category deletion message should be shown
    And the category "Desert" should still be listed after a page refresh

  @CAT-UI-008
  Scenario: CAT-UI-008 Rename a sub-category and keep its parent
    Given the main category "QAIndoor" exists
    And it has the sub-category "QASub02"
    And I am logged in to the Admin app
    When I open the Categories page
    And I rename the category "QASub02" to "QASub03" in the edit form
    Then the Categories page should show the message "Category updated successfully"
    And the category "QASub03" should be listed with parent "QAIndoor"

  @REG-UI-001
  Scenario: REG-UI-001 Mandatory fields and masked passwords
    When a guest opens the registration page
    Then the five registration fields should be marked as mandatory
    And the password inputs should be masked

  @REG-UI-002
  Scenario: REG-UI-002 Registration redirects to login without a session
    When a guest submits the registration form with valid details
    Then the Client Login page should show the message "Registration successful. Please log in."
    And no Client session should be started

  @REG-UI-003
  Scenario: REG-UI-003 Reject a blank full name
    When a guest submits the registration form with:
      | fullName | |
    Then the "fullName" input should show the red error "Full name is required"
    And the registration should not be submitted

  @REG-UI-004
  Scenario: REG-UI-004 Reject mismatching passwords
    When a guest submits the registration form with:
      | confirmPassword | SafePass124 |
    Then the "confirmPassword" input should show the red error "Passwords do not match"
    And the registration should not be submitted

  @REG-UI-005
  Scenario: REG-UI-005 Reject a password without an uppercase letter
    When a guest submits the registration form with:
      | password        | safepass123 |
      | confirmPassword | safepass123 |
    Then the "password" input should show the red error "Password must contain at least one uppercase letter, one lowercase letter and one number"
    And the registration should not be submitted

  @REG-UI-006
  Scenario: REG-UI-006 Logged-in Client is sent from registration to the catalog
    Given the client is logged in
    When the logged-in Client opens the registration page
    Then the Client should be redirected to the plant catalog

  @REG-UI-007
  Scenario: REG-UI-007 Reject a hyphen in the username
    When a guest submits the registration form with:
      | username | qa-user07 |
    Then the "username" input should show the red error "Username can only contain letters, numbers and underscores"
    And the registration should not be submitted
