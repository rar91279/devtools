## ADDED Requirements

### Requirement: A warning points at your code
The place of a warning in Problems and Timeline, and its Sources and Editor, SHALL be the first frame whose original file is not framework code. Until it is known the row SHALL show no place, and a shown place SHALL NOT change. Without such a frame the place SHALL be empty and the buttons hidden. Aurelia 1 and Aurelia 2.

#### Scenario: One bundle [unit]
- **WHEN** a warning of `app-bundle.js` maps to `aurelia-logging-console.js`, then `app.js:143`
- **THEN** the row shows no place first and then `app.js:143`, and Sources opens that line

#### Scenario: Framework only [unit]
- **WHEN** every frame is framework code
- **THEN** the place is empty and there is no Sources or Editor

#### Scenario: Warning in Chrome [e2e]
- **WHEN** the v1 fixture warns while the Timeline records
- **THEN** the row in Problems names a file of the fixture

## MODIFIED Requirements

### Requirement: Framework frames folded
In the shared stack trace a run of two or more consecutive frames whose URL is a framework file (`FRAMEWORK_URL` in `src/shared/stack.ts`) SHALL fold into one collapsed row "<n> framework frames", a button with `aria-expanded` that lists them when expanded. Above the first app frame a single one SHALL fold too ("1 framework frame"); elsewhere it SHALL stay a plain frame. A frame without a place that follows a framework frame SHALL join the fold.

#### Scenario: Framework frames folded [unit]
- **WHEN** a stack has an app frame, then 7 frames from `/node_modules/.vite/deps/aurelia.js`, then an app frame
- **THEN** it shows the app frame, a collapsed "7 framework frames" button and the app frame, and expanding it lists the 7 frames

#### Scenario: One frame above yours [unit]
- **WHEN** a stack starts with one framework frame, a native frame and then `store-panel.ts`
- **THEN** the first line is a collapsed "2 framework frames" and the next `store-panel.ts`

### Requirement: Warnings chip and detail
The Types toolbar SHALL show a chip "Warnings" (tag "Warning", title "Show or hide Aurelia warnings printed by development builds") after Errors. Warning rows SHALL use the `--warn` token for left border, type and title, as Error rows do with `--danger`, and a row with a count above 1 SHALL end with " (<n> times)", as every merged row does. Selecting one SHALL show "Open in Sources" for its first app frame and the stack list, without the repeats "Warning detail without repeats" removes.

#### Scenario: Row and detail [unit]
- **GIVEN** a warnings row "Fixture warning: check" with `count: 2` and `detail.message` "[DEV:aurelia] Fixture warning: check"
- **WHEN** it is selected
- **THEN** the row title ends with " (2 times)", the Details have no Message fact and there is no "Printed" line

#### Scenario: Warn twice in Chrome [e2e]
- **WHEN** the user presses the Aurelia 2 fixture's "Warn twice" button
- **THEN** the Warnings layer lists one row ending in "(2 times)"
