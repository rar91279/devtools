## ADDED Requirements

### Requirement: Aurelia 1 Profiler notice
On Aurelia 1 the Profiler SHALL show heading "The Profiler needs Aurelia 2", text "This page runs Aurelia 1. The Timeline shows its navigations, event bus messages and errors." and a button "Open Timeline" that switches to the Timeline tab, without the Record button.

#### Scenario: v1 notice [e2e]
- **WHEN** the Profiler tab is opened on the v1 fixture
- **THEN** the heading and the "Open Timeline" button are shown and there is no Record button
