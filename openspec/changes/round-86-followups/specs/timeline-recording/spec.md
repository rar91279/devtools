## ADDED Requirements

### Requirement: Page load caught live
A router navigation that the hook records before the app has reported its start, while the page is still loading or less than 10 s old and no page load row exists, SHALL be added as the page load row with the page load title and `detail.trigger` `page load`, keeping its routed component and duration, and SHALL add no other row. Later navigations keep "Navigated to", and so does a hook in a page the pre-hook did not run in. A navigation cancelled or failed before the page load keeps its own row. Aurelia 1 and Aurelia 2.

#### Scenario: Slow load while recording [unit]
- **GIVEN** the Timeline records the Navigation layer and the app has not started
- **WHEN** the router ends a navigation to `/users/1` redirected from `/old-users`
- **THEN** one row titled `Page loaded at /old-users → /users/1` is added, and no "Navigated to" row

#### Scenario: App started without a start event [unit]
- **GIVEN** the pre-hook never saw `au-started` or `aurelia-composed` (an enhance-only start) and the page finished loading a minute ago
- **WHEN** the router ends a navigation to `/about`
- **THEN** the rows are "Navigating to /about" and "Navigated to /about"

#### Scenario: Navigation after start [unit]
- **GIVEN** the page load row exists
- **WHEN** the router ends a navigation to `/about`
- **THEN** the row is titled `Navigated to /about`

#### Scenario: Typed URL in a slow run [e2e]
- **WHEN** the Timeline records and the user types `/old-users` with the CPU slowed four times (`SLOW=4`)
- **THEN** the Timeline shows `Page loaded at /old-users → /users/1`

## MODIFIED Requirements

### Requirement: Page load row once
The page load row SHALL be added at most once per hook, on Aurelia 1 and 2. When the hook recorded the first navigation live (recording from startup), that navigation is the page load row, and no second page load row SHALL be added from the pre-hook's `pageLoad`.

#### Scenario: Recording from startup
- **WHEN** the hook recorded the first router navigation live before the `navigation` layer reads the pre-hook's `pageLoad`
- **THEN** that navigation's row is the only page load row

### Requirement: Reload and record injection
The debug host's `reloadAndRecord(config)` SHALL call `inspectedWindow.reload({ injectedScript })` with, in the top frame only, the flag, the pre-hook source and the hook source, and SHALL not reload when either source cannot be read. The pre-hook copy SHALL return at once when the pre-hook content script already ran.

#### Scenario: Reload and record (CDP e2e)
- **WHEN** Reload and record is used on the v2 fixture at `/users/2`
- **THEN** without pressing Record the Timeline shows the first navigation as one "Page loaded at /users/2" row, no "Navigated to /users/2" row, and the Store's first row is not `@attached`; on the v1 fixture it shows the `Page loaded at /` row
