## ADDED Requirements

### Requirement: Copy tells the result
Every Copy, by button, menu or key, SHALL announce what was copied. When the clipboard refuses, it SHALL say "Could not copy <what>: <reason>": as an alert at the value row or under the inspector's header, else in the live region.

#### Scenario: Copy a Timeline row [unit]
- **WHEN** a Timeline row is copied with Ctrl+C
- **THEN** the live region says "Copied the row"

#### Scenario: Refused [unit]
- **WHEN** the clipboard refuses a component copied as JSON
- **THEN** the notice under the header starts with "Could not copy the component"

### Requirement: Command palette without a match
When no entry matches, the dialog SHALL say `No commands match "<text>".` with a "Clear search" button that empties the field and focuses it.

#### Scenario: Clear search [unit]
- **WHEN** the user types "zzz" and presses Clear search
- **THEN** the field is empty and focused and all entries are listed

## MODIFIED Requirements

### Requirement: Loading and filter words
Loading texts SHALL use the `…` character ("Loading routes…", "Loading services…"). List filter placeholders SHALL name what they filter ("Filter events", "Filter messages", "Filter channels and signals", "Filter services", "Filter properties", "Filter actions"); tree search keeps "Find component" and "Find route".

#### Scenario: No three-dot loading text [unit]
- **WHEN** the Router and Services tabs show their loading state
- **THEN** the texts are "Loading routes…" and "Loading services…"

### Requirement: Open a saved profile without an app
In the Aurelia panel, the notices "No Aurelia app on this page yet" and "No Aurelia app detected" SHALL offer a text button "Open a saved profile" (title "Open a profile saved with the Profiler's Save") that opens a file with the same checks and messages as the Profiler's Load. The Elements pane SHALL NOT show it.

#### Scenario: Button in the panel only [unit]
- **WHEN** the panel and the Elements pane show the `not-found` notice
- **THEN** only the panel's notice has "Open a saved profile"

#### Scenario: Invalid file [unit]
- **WHEN** the user picks a file that is not a saved profile
- **THEN** Load's error text is shown under the button as an alert and the notice stays

### Requirement: Hook calls wait for a pending install
A panel, Elements pane or Sources pane call to the hook, made while hook.js is still installing in the page, SHALL wait for the install (at most 3 s) and then run, instead of answering "The page did not answer. Reload the page.". On a page without the hook global, the call SHALL answer at once, as before.

#### Scenario: Record while installing [unit]
- **GIVEN** the page has the prehook global but not yet `configureTimeline`
- **WHEN** the panel calls `configureTimeline` and the method appears 300 ms later
- **THEN** the call runs and returns its result

#### Scenario: No global [unit]
- **WHEN** the page has no hook global
- **THEN** the call answers "The page did not answer. Reload the page." without waiting
