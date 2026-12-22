## ADDED Requirements

### Requirement: Page load window ends after a minute
A router navigation that ends more than 60 s after the page started SHALL never become the page load row, even while the page is still loading and the app has not reported its start; it keeps "Navigating to" and "Navigated to". This caps the window of "Page load caught live" (still loading, or less than 10 s old). Aurelia 1 and 2.

#### Scenario: Page still loading after a minute [unit]
- **GIVEN** the pre-hook never saw the app start and the page is still loading 61 s after it started
- **WHEN** the router ends a navigation to `/about`
- **THEN** the rows are "Navigating to /about" and "Navigated to /about", and no page load row is added
