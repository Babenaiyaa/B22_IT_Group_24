@plant-catalog @ui
Feature: Plant Catalog & Plant Details (Client/Guest) - UI
  Automates UI-CLIENT-CAT-001 through UI-CLIENT-CAT-015 from QA_TEST_Cases_24 (p. 13-14)
  plus bug-report extension case UI-CLIENT-CAT-016 (225107V).

  @UI-CLIENT-CAT-001
  Scenario: Default catalog pagination and price display
    Given at least 13 plants exist in the catalog for UI testing
    When a Guest opens the Plant Catalog page
    Then the catalog should show 12 plants sorted alphabetically by name with two-decimal prices, stock badges, Buy buttons, and pagination

  @UI-CLIENT-CAT-002
  Scenario: Root client URL redirect
    When a Guest navigates to "/client"
    Then the browser should redirect to "/client/plants" and load the Plant Catalog page

  @UI-CLIENT-CAT-003
  Scenario: Navigation header display for Guest
    When a Guest opens the Plant Catalog page
    Then the navigation header should show "Login" and "Register" links and hide Client session links

  @UI-CLIENT-CAT-004
  Scenario: Navigation header display for authenticated Client
    Given an active Client logs in through the Client Login page
    When the authenticated Client is on the Plant Catalog page
    Then the navigation header should display the Client username, "My Purchases", and "Logout" links and hide Guest auth links

  @UI-CLIENT-CAT-005
  Scenario: Partial case-insensitive plant search
    Given the plant "Aloe Vera" exists for UI catalog testing
    When a Guest opens the Plant Catalog page
    And searches the catalog for "aLoE"
    Then only plants whose names contain "aloe" case-insensitively should be displayed including "Aloe Vera"

  @UI-CLIENT-CAT-006
  Scenario: Search handling literal wildcard characters
    Given UI catalog plants named "Mini_Fern" and "Mini Fern" exist
    When a Guest opens the Plant Catalog page
    And searches the catalog for "Mini_Fern"
    Then the catalog grid should display "Mini_Fern" and exclude "Mini Fern"

  @UI-CLIENT-CAT-007
  Scenario: Empty search results message
    When a Guest opens the Plant Catalog page
    And searches the catalog for "NonExistentPlant99"
    Then no plant cards should be displayed and the catalog should show "No plants found"

  @UI-CLIENT-CAT-008
  Scenario: Filter catalog by main category
    Given a UI fixture main category with two sub-categories and plants in each exists
    When a Guest opens the Plant Catalog page
    And filters the catalog by the UI fixture main category
    Then the catalog should display plants from both sub-categories and exclude plants from other categories

  @UI-CLIENT-CAT-009
  Scenario: Filter catalog by specific sub-category
    Given a UI fixture main category with two sub-categories and plants in each exists
    When a Guest opens the Plant Catalog page
    And filters the catalog by the first UI fixture sub-category
    Then the catalog should display only plants belonging to the first UI fixture sub-category

  @UI-CLIENT-CAT-010
  Scenario: Sort catalog by Price descending
    Given UI fixture plants exist with prices 10.00, 25.50, and 50.00
    When a Guest opens the Plant Catalog page
    And sorts the catalog by Price descending
    Then the displayed plant cards should be ordered from highest price to lowest price

  @UI-CLIENT-CAT-011
  Scenario: In-stock badge and Buy button state
    Given a UI catalog fixture plant exists with stock 10 and price 20.00
    When a Guest opens the Plant Catalog page
    Then that fixture plant card should show a green "In Stock" badge without the exact quantity and an enabled Buy button

  @UI-CLIENT-CAT-012
  Scenario: Low-stock badge and Buy button state
    Given a UI catalog fixture plant exists with stock 3 and price 20.00
    When a Guest opens the Plant Catalog page
    Then that fixture plant card should show an orange "Only 3 left" badge and an enabled Buy button

  @UI-CLIENT-CAT-013 @BUG_CAT_004
  Scenario: Out-of-stock badge and disabled Buy button
    Given a UI catalog fixture plant exists with stock 0 and price 20.00
    When a Guest opens the Plant Catalog page
    Then that fixture plant card should show a red "Out of Stock" badge and a disabled Buy button

  @UI-CLIENT-CAT-014
  Scenario: Guest Buy click redirects to login with return target
    Given a UI catalog fixture plant exists with stock 5 and price 20.00
    And an active Client account is ready for login
    When a Guest opens the Plant Catalog page
    And clicks Buy on that fixture plant card and logs in as the Client
    Then the browser should return automatically to the Buy Plant page for that fixture plant

  @UI-CLIENT-CAT-015
  Scenario: Plant details display and category breadcrumb format
    Given a UI fixture plant exists with stock 4 and price 18.50 under a fixture category hierarchy
    When a Guest opens the Plant Catalog page
    And clicks that fixture plant name to open Plant Details
    Then the Plant Details page should display the plant name, "Parent > Sub" category format, price "18.50", and orange "Only 4 left" badge
    When the Guest clicks "Back to Catalog"
    Then the browser should return to "/client/plants"

  @UI-CLIENT-CAT-016 @BUG_CAT_005 @beyond-workbook
  Scenario: Leading-zero plant ID URL should resolve on Plant Details just like the API
    Given a valid plant ID 1 exists in the catalog
    When a Guest navigates directly to "/client/plants/01"
    Then the Plant Details page should load the plant details instead of showing "Plant not found"
