## MODIFIED Requirements

### Requirement: Page status in the overview
After the app sections the Overview tab SHALL show a "This page" list of only the states that are active: "Timeline is recording", "Profiler is recording", "Memory is recording" and "i18n is recording" (each with a link to its tab), the apps in iframes (with the iframe labels), and "N problems not tied to an app" (with a link to Problems) when several apps or none are listed. When none is active the "This page" section SHALL NOT be rendered. Each item SHALL carry its meaning in text; a coloured dot SHALL be decoration only.

#### Scenario: Quiet page [unit]
- **WHEN** no component has errors, no tab records and the only frame is the top frame with 2 apps
- **THEN** no "This page" section and no "nothing recording" text is rendered

#### Scenario: Errors only on the app [unit]
- **WHEN** 2 components of the app have lifecycle errors and no tab records
- **THEN** the app section has a Problems tile and no "This page" section is rendered

#### Scenario: Problem of no app [unit]
- **WHEN** no app has started and the page has one uncaught error
- **THEN** the "This page" list says "1 problem not tied to an app" with a link that shows the Problems tab

#### Scenario: Recording [unit]
- **WHEN** the Timeline tab's recording flag turns on while the Overview is shown
- **THEN** a "This page" list appears saying "Timeline is recording" with a link that shows the Timeline tab

#### Scenario: Recording creations [unit]
- **WHEN** the Memory tab's recording flag turns on while the Overview is shown
- **THEN** the list says "Memory is recording" with a link that shows the Memory tab

#### Scenario: Iframe apps [e2e]
- **WHEN** the Overview tab is shown on the v2 fixture's `frames.html` (no top-frame app, one same-origin iframe app)
- **THEN** the list names the iframe's app count and label
