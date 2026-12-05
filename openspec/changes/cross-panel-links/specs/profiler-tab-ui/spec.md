## MODIFIED Requirements

### Requirement: Open the profiled component's code
The Profiler detail line SHALL offer "Open in Sources" (`aria-label` "Open <name> in Sources") and "Open in editor" (`aria-label` "Open <name> in editor") for the selected bar's or ranked row's component class, after "Select in Components". A failed Sources open SHALL be announced ("Could not open <name> in Sources: <error>" or "… Reload the page with DevTools open and try again."). Both SHALL be focusable with `aria-disabled="true"` and the title "This component is no longer on the page." when the component is gone; Open in editor SHALL also follow the editor's unavailable reason.

#### Scenario: Open in Sources from a bar [e2e]
- **WHEN** a recording with a `counter` bar is selected in the real DevTools panel and the user activates "Open in Sources"
- **THEN** Sources shows `counter.ts`

#### Scenario: Gone component [unit]
- **WHEN** the selected bar's component is no longer on the page
- **THEN** both buttons have `aria-disabled="true"` and that title
