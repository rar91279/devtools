# detection-status-ui Specification

## Purpose

Defines what the DevTools sidebar tells the user about detection and about data the pre-hook provides: the detection notices, the DI section's empty and error states, and the early-events note. The goal is that users never see a misleading empty state.

## Requirements

### Requirement: Detection state precedence
The sidebar SHALL show exactly one detection state, chosen in this order: extension reloaded, disabled, detected, not detected without pre-hook (variant B), not detected with pre-hook (variant A), detecting.

#### Scenario: Opted-out page never shows variant B
- **WHEN** the detection reply is `{ state: 'disabled', hasPreHook: false }`
- **THEN** the sidebar shows the "disabled" notice and not the reload notice

#### Scenario: Variant A
- **WHEN** the reply is `{ state: 'not-found', hasPreHook: true }`
- **THEN** the sidebar shows "No Aurelia app on this page yet" with "It is picked up automatically when it starts.", the checks list (without the iframe check when the page has no iframe with an app), a "Troubleshooting" link, and no reload button

#### Scenario: Variant B
- **WHEN** the reply is `{ state: 'not-found', hasPreHook: false }`
- **THEN** the sidebar shows "No Aurelia application detected" with text saying the extension was not active when the page loaded, and a `Reload page` button

#### Scenario: Detected wins over not-found
- **WHEN** the reply is `{ state: 'detected', version: 2, hasPreHook: false }`
- **THEN** the sidebar shows the detected view

### Requirement: Reload button reloads the inspected page
The variant B notice SHALL contain one `<button type="button">` labelled "Reload page" that reloads the inspected page once when activated. The UI SHALL never reload the page by itself.

#### Scenario: Reload via button
- **WHEN** the user activates "Reload page" with a click, Enter or Space
- **THEN** the debug host's reload method is called exactly once

#### Scenario: No automatic reload
- **WHEN** the sidebar stays in variant B for longer than one detection poll interval
- **THEN** the reload method has not been called

### Requirement: Detecting notice appears only after a delay
The "Looking for Aurelia…" notice SHALL become visible only when the state is still `checking` 300ms after the sidebar attached.

#### Scenario: Fast detection does not flash
- **WHEN** the detection reply arrives 100ms after attach with state `detected`
- **THEN** the detecting notice was never rendered

#### Scenario: Slow detection shows the notice
- **WHEN** the state is still `checking` 300ms after attach
- **THEN** the detecting notice is rendered

### Requirement: Detection changes are announced once through one live region
Detection changes SHALL be announced through the single shell-owned `role="status"` `aria-live="polite"` region (ui-states "Single polite live region"), which stays in the DOM in every state. The detection notices themselves SHALL NOT carry `aria-live`. A state SHALL be announced once when it changes, not on every poll. `role="alert"` SHALL be used only for the extension-reloaded notice and section errors.

#### Scenario: Live region persists
- **WHEN** the state changes from `checking` to `detected`
- **THEN** the same `role="status"` `aria-live="polite"` element is present before and after the change, and the notice elements have no `aria-live` attribute

#### Scenario: No alert role on non-errors
- **WHEN** the sidebar shows variant A, variant B or disabled
- **THEN** no element in the notice has `role="alert"`

#### Scenario: Focus is not moved
- **WHEN** the detection state changes while focus is on a toolbar control
- **THEN** `document.activeElement` is unchanged

### Requirement: DI section shows why it is empty
The DI section SHALL replace the generic "No dependency information available." with one of three messages: "No dependencies." when the lookup worked and found none, "Not available for this build." when the registration map could not be found, and "Not available for Aurelia 1." on v1 pages. The section SHALL never be hidden silently.

#### Scenario: Each reason maps to its copy
- **WHEN** the DI data reason is none, `build` or `v1`
- **THEN** the section text is "No dependencies.", "Not available for this build." or "Not available for Aurelia 1." respectively

#### Scenario: Old copy removed
- **WHEN** the sidebar template is searched
- **THEN** "No dependency information available." does not appear

### Requirement: DI read failure shows a section error with Retry
When reading DI data returns an error, the DI section SHALL show "Could not read dependencies." with `role="alert"`, and a `Retry` button that requests the data again. After a retry, focus SHALL stay in the DI section.

#### Scenario: Error then retry succeeds
- **WHEN** the first DI read returns `{ error }`, and the user activates Retry and the second read succeeds
- **THEN** the error is replaced by the DI data, and focus is on the DI section header

### Requirement: Early events note
When the pre-hook buffered early events, the sidebar SHALL show a muted note with the count, and with the dropped count when it is above 0. The note SHALL NOT appear when the count is 0, and it SHALL NOT use error styling.

#### Scenario: No early events
- **WHEN** `earlyEvents` is `{ count: 0, dropped: 0 }`
- **THEN** no early-events note is rendered

#### Scenario: Events without drops
- **WHEN** `earlyEvents` is `{ count: 12, dropped: 0 }`
- **THEN** the note reads "12 events happened before DevTools opened." (one event: "1 event happened before DevTools opened.")

#### Scenario: Events with drops
- **WHEN** `earlyEvents` is `{ count: 200, dropped: 37 }`
- **THEN** the note reads "200 events happened before DevTools opened; 37 older ones were not kept."

### Requirement: Notices fit a 200px sidebar
At a sidebar width of 200px, the detection notices, the reload button and the early-events note SHALL wrap without horizontal scrolling or truncated button labels.

#### Scenario: Narrow sidebar
- **WHEN** `sidebar.html` is rendered 200px wide in variant B
- **THEN** `document.documentElement.scrollWidth <= clientWidth`, and the "Reload page" button text is fully visible
