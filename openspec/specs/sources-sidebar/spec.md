# sources-sidebar Specification

## Purpose

Provides the Aurelia pane in the Sources panel sidebar, which shows the component last selected in the Aurelia panel or the Elements pane and, while the page is paused, its values at the pause.

## Requirements

### Requirement: Aurelia pane in Sources
The extension SHALL add an "Aurelia" pane to the Sources panel's sidebar, next to Scope and Watch, created from the devtools page without a manifest change or new permission.

#### Scenario: Pane listed [e2e]
- **WHEN** DevTools opens on the v2 or v1 fixture and the user shows Sources
- **THEN** the sidebar offers an "Aurelia" tab

### Requirement: Last selected component
The Sources pane SHALL show the component last selected in the Aurelia panel or the Elements pane, in the compact inspector layout the Elements pane uses. With no selection it SHALL show "Shows the component last selected in the Aurelia panel or the Elements pane."

#### Scenario: Empty [unit]
- **WHEN** no component was selected in either surface
- **THEN** the pane shows the empty-state sentence

#### Scenario: Selected in the panel [e2e]
- **WHEN** the user selects `user-card` in the Aurelia panel and then opens the Sources pane, on both fixtures
- **THEN** the pane shows `user-card`

### Requirement: Values at the pause
The Sources pane SHALL read the component when it is shown, when the user presses Refresh, and each time Sources reports a new selection (each pause), so that while paused it shows the values at the pause.

#### Scenario: Paused in a method [e2e]
- **WHEN** the page pauses in the counter's `increment` before the count changes, on both fixtures
- **THEN** the pane shows the count from before the click

#### Scenario: Shadowing locals [e2e]
- **WHEN** the page pauses in a function with locals named `window`, `document` and `hook`
- **THEN** the pane still shows the component

### Requirement: Read-only Sources pane
The Sources pane SHALL NOT offer editing or forcing. Under its header it SHALL say "Edit values in the Aurelia panel or the Elements pane."

#### Scenario: No edit [unit]
- **WHEN** a component is shown in the Sources pane
- **THEN** its values have no edit control and the note is shown

### Requirement: No component kept across navigation
The Sources pane SHALL forget its component when the inspected page navigates or reloads, and show its empty state until the next selection.

#### Scenario: Reload [unit]
- **WHEN** the pane shows `aui-3` and the page reloads
- **THEN** the pane shows its empty state and does not read `aui-3` from the new page
