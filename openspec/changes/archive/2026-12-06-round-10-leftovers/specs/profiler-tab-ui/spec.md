## MODIFIED Requirements

### Requirement: Aurelia 1 Profiler notice
The panel leaves the Profiler tab out on Aurelia 1 (see `devtools-panel` "Tabs the page can use"). When the tab is shown anyway (the hook answers `unsupported`, or the version is learned while it is open) the Profiler SHALL show heading "The Profiler needs Aurelia 2", text "This page runs Aurelia 1. The Timeline shows its navigations, messages and errors." and a button "Show in Timeline" that switches to the Timeline tab, without the Record button.

#### Scenario: v1 notice [unit]
- **WHEN** the Profiler tab renders for a shell reporting Aurelia 1
- **THEN** the heading and the "Show in Timeline" button are shown and there is no Record button

## ADDED Requirements

### Requirement: Profiler toolbar words at every width
The Profiler toolbar SHALL show "Record" or "Stop" and "Clear" as visible words at every width and wrap below 480px instead of hiding them.

#### Scenario: Narrow [unit]
- **WHEN** the Profiler renders in a 360px container
- **THEN** Record and Clear show their words and neither has an icon-only class
