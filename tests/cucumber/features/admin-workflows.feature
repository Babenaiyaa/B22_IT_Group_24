Feature: Admin workflows
  The same browser journeys can be expressed as readable business scenarios
  while Playwright remains the browser automation engine.

  Background:
    Given I am signed in as an administrator

  Scenario: The admin dashboard shows its summary metrics
    When I open the admin dashboard
    Then I should see the admin dashboard summary sections
    And I should see the admin dashboard metrics

  Scenario: The user management table exposes client rows and actions
    When I open active client user management
    Then the user table should contain the expected columns
    And every visible user row should contain a status action

  Scenario: Cancelling client deactivation preserves the active status
    Given an active client account exists
    When I cancel deactivation for that client
    Then the client should still be active
