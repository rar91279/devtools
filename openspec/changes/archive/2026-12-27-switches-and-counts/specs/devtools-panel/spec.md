## ADDED Requirements

### Requirement: Counts have a title or a word
A count behind a title SHALL read "(<n>)" and SHALL be left out at zero; the word "none" of a closed section without rows stays. A count without a title SHALL have its word in the right number: "1 item", "1 subscriber", "1 app in iframes", "6 actions before reload". A number of stores SHALL be labelled "Stores". A number in a table column and "0 of 12" in a search row stay as they are.

#### Scenario: One row in a repeat [unit]
- **WHEN** a `repeat` renders one row
- **THEN** its text reads "1 item"

#### Scenario: Zero [unit]
- **WHEN** Memory has no subscriptions, or a component has no lifecycle hooks
- **THEN** the titles read "Subscriptions" and "Lifecycle hooks" without a number

#### Scenario: Received by [unit]
- **WHEN** a message had two subscribers
- **THEN** the header reads "Received by (2)", and "Received by" without a number for a message nobody received

#### Scenario: Colours and counts in Chrome [e2e]
- **WHEN** a chip is switched on in the Timeline and in Services on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** its background is that of a pressed button, also under the mouse, and a chip that is off gets the hover colour

## MODIFIED Requirements

### Requirement: One chip style
Every on/off filter in a tab toolbar SHALL be a `layer-chip` button with `aria-pressed`, in the colours of a pressed button while on, also under the mouse, and outlined while off, with the hover colour of a button and no check glyph. A count on it SHALL read "(<n>)"; at 0 the chip SHALL be dimmed without a number and stay operable. A toolbar with fewer than 2 chips SHALL NOT be rendered; a single filter SHALL be one chip without a toolbar.

#### Scenario: No check glyph [unit]
- **WHEN** any tab renders a pressed chip
- **THEN** the chip's text has no "✓" and no `.chip-check` element exists in the panel

#### Scenario: Zero count [unit]
- **WHEN** the Timeline Warnings chip counts 0 rows
- **THEN** it has the class `chip-empty` and can still be pressed

### Requirement: One fact per status item
Each tab's status bar item SHALL hold one fact, and a secondary item that would read 0 SHALL be hidden. Components SHALL count custom attributes apart from components and without template controllers; Store SHALL count this page's actions apart from those kept from before a reload.

#### Scenario: Other tabs [unit]
- **WHEN** Messaging Subscribers lists channels and message types, Resources hides framework rows, and the Router shows History
- **THEN** Messaging has one item per group, Resources adds nothing for them, and the Router sub-tab reads "History" without a count

#### Scenario: Components counts [unit]
- **WHEN** the scope holds 20 custom elements, 2 custom attributes and 5 template controllers
- **THEN** the status items are "20 components" and "2 attributes"

#### Scenario: Store after a reload [unit]
- **WHEN** Preserve log keeps 4 actions from before a reload and 1 action follows it
- **THEN** the status items are "1 action" and "4 actions before reload"
