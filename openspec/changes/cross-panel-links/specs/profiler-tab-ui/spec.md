## ADDED Requirements

### Requirement: Open the profiled component's code
The Profiler detail line SHALL offer "Open in Sources" and "Open in editor" for the selected bar's component class, after the Components link. Both SHALL be focusable with `aria-disabled="true"` and the title "This component is no longer on the page." when the component is gone; Open in editor SHALL also follow the editor's unavailable reason.

#### Scenario: Open in Sources from a bar [e2e]
- **WHEN** a recording with a `counter` bar is selected in the real DevTools panel and the user activates "Open in Sources"
- **THEN** Sources shows `counter.ts`

#### Scenario: Gone component [unit]
- **WHEN** the selected bar's component is no longer on the page
- **THEN** both buttons have `aria-disabled="true"` and that title
