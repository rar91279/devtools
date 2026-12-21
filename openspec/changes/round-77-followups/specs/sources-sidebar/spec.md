## MODIFIED Requirements

### Requirement: Read-only Sources pane
The Sources pane SHALL NOT offer editing or forcing. Its toolbar SHALL hold only Refresh and the "Paused in" or "Last selected" note, without a "Read only" word or the Aurelia version; the note's title SHALL end with "Read only: edit values in the Aurelia panel or the Elements pane.", so no note line takes height from the sections.

#### Scenario: No edit [unit]
- **WHEN** a component is shown in the Sources pane
- **THEN** its values have no edit control, the toolbar shows the note and no "Read only" text or version label

### Requirement: Paused in or last selected
The Sources pane toolbar SHALL show a muted note after Refresh: "Paused in <name>" when the shown component is the paused frame's `this`, else "Last selected"; no note while the pane is empty. A change of the note SHALL be announced. A name too long for the pane SHALL be cut at its end, so "Paused in" stays readable.

#### Scenario: Paused in [unit]
- **WHEN** a read answers with the paused frame's component `app`
- **THEN** the toolbar note reads "Paused in app" and "Paused in app" is announced

#### Scenario: Last selected [unit]
- **WHEN** a read answers with the last selection
- **THEN** the toolbar note reads "Last selected"

#### Scenario: Titles [unit]
- **WHEN** the note shows "Paused in app", then "Last selected"
- **THEN** its title is "The page is paused in a method of app. Read only: edit values in the Aurelia panel or the Elements pane.", then "The component last selected in the Aurelia panel or the Elements pane. Read only: edit values there."

#### Scenario: Note not cut [e2e]
- **WHEN** the page pauses in the root component's `increment` with the Sources sidebar 200 px and 280 px wide, on both fixtures
- **THEN** the note "Paused in <root>" is shown whole (its `scrollWidth` is not larger than its `clientWidth`)

### Requirement: Sources pane Refresh with its word
The Sources pane toolbar SHALL use the shared Refresh button: the refresh icon with the word "Refresh", the accessible name "Refresh values", the title "Read values again from the page", disabled while no element is selected, followed by the "Paused in" or "Last selected" note.

#### Scenario: Refresh button [unit]
- **WHEN** the Sources pane shows a component
- **THEN** the toolbar's first button is named "Refresh values", reads "Refresh", and the "Last selected" note follows it as the only note

#### Scenario: No selection [unit]
- **WHEN** no element is selected
- **THEN** the "Refresh values" button is disabled
