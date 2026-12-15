## ADDED Requirements

### Requirement: One action button look
Every action button on the panel, the Elements pane and the Sources pane that is not a `nav-action` SHALL have the `nav-action` look: borderless, transparent background, muted text that brightens with the hover background on hover, the selected background while pressed, and a 12px icon from one shared icon set (`data-icon`) before its short label. Labels SHALL NOT start with a text glyph ("⊘", "↻", "⌖").

#### Scenario: Same look as the nav actions [unit]
- **WHEN** Messaging shows a selected message's detail
- **THEN** "Clear" and "Sources" both have no border and a transparent background, "Clear" has `data-icon="clear"`, its text is "Clear" without "⊘", and both use the same font size and height

#### Scenario: Toggle icons follow the state [unit]
- **WHEN** the Timeline starts recording
- **THEN** its record button shows "Stop" with `data-icon="stop"`, and after stopping "Record" with `data-icon="record"`

#### Scenario: Contrast in both themes [unit]
- **WHEN** the action button colours are read in the light and the dark theme
- **THEN** the muted label on the panel background meets WCAG AA

#### Scenario: Toolbars in real DevTools [e2e]
- **WHEN** the panel shows the Messaging, Timeline, Profiler and Store toolbars and the Components tree header on the v1 and the v2 fixture
- **THEN** every toolbar button except the listed exceptions has a computed `border-top-width` of 0px, a `::before` icon 12px wide, and does what it did before (Clear empties the list, Record starts recording)

### Requirement: Action button exceptions and one stylesheet
Only these buttons SHALL keep another look: section and row disclosure headers, items of an open menu, the tab strip, filter chips, inline controls of a text input or chip, inline links and list entries inside text, and buttons that already have the borderless icon-only look (toolbar icons, row actions, Star, More actions). The action button style SHALL be defined once in the shared base styles; no other stylesheet SHALL give `.text-btn` a border or a background.

#### Scenario: Every template [unit]
- **WHEN** every `src/**/*.html` template is read
- **THEN** every `<button>` outside `nav-action.html` is a `text-btn` with a known `data-icon` or carries one of the listed exception classes, and no stylesheet other than the shared base styles sets a border or a background on `.text-btn`
