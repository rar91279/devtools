# devtools-settings Specification

## Purpose

Provides the user settings of the DevTools UI (follow selection, hover highlight, theme override), their dialog, and their persistence and sync across the panel and the sidebar.

## Requirements

### Requirement: Settings dialog from the gear
A gear button labelled "Settings" with `aria-haspopup="dialog"` and `aria-expanded` SHALL open a non-modal `role=dialog` labelled "Settings" that contains, in this order, a "Follow Elements selection" checkbox, a "Highlight on hover" checkbox, a "Show Aurelia in the Performance panel" checkbox (`performance-track`) and a "Theme" radio group (Auto, Light, Dark).

#### Scenario: Gear opens the dialog
- **WHEN** the user activates the Settings button in `panel.html`
- **THEN** a dialog named "Settings" is visible, the gear has `aria-expanded="true"`, and focus is on the first control

#### Scenario: Escape closes and restores focus
- **WHEN** the dialog is open and the user presses Escape
- **THEN** the dialog is closed and focus is back on the Settings button

#### Scenario: Outside click closes
- **WHEN** the user clicks outside the open dialog
- **THEN** the dialog closes

#### Scenario: Performance track row order
- **WHEN** the dialog is open
- **THEN** "Show Aurelia in the Performance panel" is the last checkbox, after "Follow Elements selection" and "Highlight on hover", and comes before the Theme group

#### Scenario: Help lines share one class
- **WHEN** the dialog is open
- **THEN** the help line under "Show Aurelia in the Performance panel" carries the `.setting-hint` class and no `.setting-help` element exists

### Requirement: Settings apply immediately
Each control SHALL take effect when changed, without a Save button, and the change SHALL be announced in the live region.

#### Scenario: Theme override
- **WHEN** the user selects Dark in the Theme group
- **THEN** `<html>` has class `dark` and the live region says "Theme set to dark"

#### Scenario: Hover highlight stored
- **WHEN** the user unchecks "Highlight on hover"
- **THEN** the stored value is "false" and the panel's highlight toggle has `aria-pressed="false"`

### Requirement: Settings persistence
Settings SHALL be stored in `localStorage` under `au-devtools.followChromeSelection`, `au-devtools.hoverHighlight` and `au-devtools.theme`, exported as constants from `src/sidebar/preferences.ts`, which is the only place these key strings are written (later features import them); every read and write SHALL be wrapped so storage failures never break the UI, and invalid stored values SHALL fall back to defaults (follow on, highlight on, theme auto).

#### Scenario: Restored after reload
- **WHEN** the user sets theme Light and unchecks follow selection, then reloads the page
- **THEN** the dialog shows Light and follow selection unchecked

#### Scenario: Storage throws
- **WHEN** `localStorage.setItem` and `getItem` are stubbed to throw and the user toggles a setting
- **THEN** the UI reflects the new value and no error is logged to the console

#### Scenario: Invalid stored value
- **WHEN** `au-devtools.theme` holds "purple"
- **THEN** the theme resolves as Auto

### Requirement: Settings sync between surfaces
A settings change in one surface SHALL be applied live in the other surface of the same extension origin.

#### Scenario: Storage event updates the other surface
- **WHEN** `au-devtools.theme` is set to "dark" in localStorage and a `storage` event for that key is dispatched in `sidebar.html`
- **THEN** the sidebar applies class `dark` without reload
