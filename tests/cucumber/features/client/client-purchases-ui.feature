@client-purchases-ui @ui
Feature: Client Purchases UI
  As a client
  I want to purchase plants and view my purchase history
  So that I can manage my purchases through the application

  @UI-CLIENT-001
  Scenario: Recalculate total price when purchase quantity changes
    Given the client is logged in
    And an available plant with unit price 200 and stock 5 exists
    When the client enters quantity 3
    Then the total price should update to 600.00
    And the purchase should not be submitted

  @UI-CLIENT-002
  Scenario: Display an error when quantity is blank
    Given the client is logged in
    And an available plant with unit price 200 and stock 5 exists
    When the client leaves the purchase quantity blank
    And attempts to submit the purchase
    Then the quantity error "Quantity is required" should be displayed
    And no purchase should be created

  @UI-CLIENT-003
  Scenario: Reject fractional purchase quantity
    Given the client is logged in
    And an available plant with unit price 200 and stock 5 exists
    When the client enters quantity 1.5
    And attempts to submit the purchase
    Then the quantity error "Quantity must be a whole number" should be displayed
    And no purchase should be created

  @UI-CLIENT-004
  Scenario: Reject negative purchase quantity
    Given the client is logged in
    And an available plant with unit price 200 and stock 5 exists
    When the client enters quantity -1
    And attempts to submit the purchase
    Then the quantity error "Quantity must be greater than 0" should be displayed
    And no purchase should be created

  @UI-CLIENT-005
  Scenario: Prevent purchasing more than the available stock
    Given the client is logged in
    And an available plant with unit price 200 and stock 5 exists
    When the client attempts to purchase more than the available stock
    Then the stock error "Only 5 items available in stock" should be displayed
    And the UI stock and purchase history should remain unchanged

  @UI-CLIENT-006
  Scenario: Successfully purchase all available stock
    Given the client is logged in
    And an available plant with unit price 200 and stock 5 exists
    When the client purchases all 5 available units
    Then the client should be redirected to the purchases page
    And the success message "Purchase completed successfully." should be displayed
    And the remaining stock should be 0
    And the sale should record 5 units

  @UI-CLIENT-007
  Scenario: Prevent purchasing an out-of-stock plant
    Given the client is logged in
    And the selected plant has zero stock
    When the client opens the purchase page
    Then the warning "This plant is out of stock" should be displayed
    And the Confirm Purchase button should be disabled

  @UI-CLIENT-008
  Scenario: Display an error for an unknown plant
    Given the client is logged in
    When the client opens the purchase page for an unknown plant ID
    Then the error "Plant not found" should be displayed

  @UI-CLIENT-009
  Scenario: Redirect a guest to login when accessing a protected purchase page
    Given the client is not logged in
    And a purchasable plant with unit price 200 and stock 5 exists
    When the guest opens a protected Buy Plant page
    Then the guest should be redirected to the client login page
    When the guest logs in successfully
    Then the original purchase page should be displayed

  @UI-CLIENT-010
  Scenario: Validate stock changes while the purchase page is open
    Given the client is logged in
    And an available plant with unit price 200 and stock 5 exists
    And the client enters quantity 4
    When the available stock decreases to 2
    And attempts to submit the purchase
    Then the stock error "Only 2 items available in stock" should be displayed
    And no additional stock should be deducted

  @UI-CLIENT-011
  Scenario: Display correct purchase history details
    Given the client is logged in
    And the client bought 2 units at 200 before the plant price changed to 250
    When the client opens My Purchases
    Then the purchase history should display plant name, quantity, unit price, total price and purchase date
    And the historical unit price should remain 200.00
    And the historical total price should remain 400.00

  @UI-CLIENT-012
  Scenario: Sort purchase history by total price
    Given the client is logged in
    And the client has purchases with total prices 100, 300 and 200
    When the client sorts purchases by total price ascending
    Then purchases should appear in ascending numeric order
    When the client sorts purchases by total price descending
    Then purchases should appear in descending numeric order

  @UI-CLIENT-013
  Scenario: Display a message when purchase history is empty
    Given the client is logged in
    And the client has no purchase history
    When the client opens My Purchases
    Then the message "You have not made any purchases yet." should be displayed

  @UI-CLIENT-014
  Scenario: Ensure clients can only view their own purchases
    Given Client A and Client B have separate purchase histories
    When Client A opens My Purchases
    Then only Client A purchases should be displayed
    When Client B opens My Purchases
    Then only Client B purchases should be displayed

  @UI-CLIENT-015
  Scenario: Remove a deleted sale from the client's purchase history
    Given Client A has an existing purchase
    When an administrator deletes that sale
    And Client A opens My Purchases
    Then the deleted purchase should no longer be displayed
