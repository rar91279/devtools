## ADDED Requirements

### Requirement: One look for source links
Every detail area that opens code SHALL use two `text-btn` buttons in this order: "Open in Sources" (`aria-label` "Open <thing> in Sources") and "Open in editor" (`aria-label` "Open <thing> in editor"): the Services detail, the Router route detail and fallback row, the Profiler detail, the Timeline detail and the inspector Errors section. The inspector header and stack frames SHALL keep the short words "Sources" and "Editor".

#### Scenario: Services detail [unit]
- **WHEN** a registration with a class key is selected in Services
- **THEN** the detail shows the text buttons "Open in Sources" and "Open in editor" in that order and no icon-only source button

#### Scenario: Router fallback [unit]
- **WHEN** a route with a fallback function is shown
- **THEN** its fallback row has a text button "Open in Sources"

### Requirement: Source link disabled states
For a gone component both source buttons SHALL be `aria-disabled="true"` with the title "This component is no longer on the page.". Otherwise "Open in editor" SHALL take its title and unavailable reason from the editor opener.

#### Scenario: Gone component [unit]
- **WHEN** the Profiler detail names a component that is no longer on the page
- **THEN** both buttons are `aria-disabled="true"` with that title

### Requirement: Words for icon controls
The regular expression toggle SHALL show `.*` followed by the word "Regex" (accessible name "Use regular expression", `aria-pressed` for its state). The refresh button SHALL show its icon followed by "Refresh" (accessible name "Refresh <things>").

#### Scenario: Regex toggle [unit]
- **WHEN** the Messaging, Services or Store filter renders
- **THEN** the toggle's visible text is ".* Regex"

#### Scenario: Refresh [unit]
- **WHEN** a refresh button renders
- **THEN** its visible text is "Refresh"
