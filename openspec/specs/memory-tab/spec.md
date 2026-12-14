# memory-tab Specification

## Purpose

The Memory tab of the Aurelia panel takes snapshots of the hook's memory counts, shows them as columns with a Change column against the previous snapshot, collects garbage through the DevTools Command Line API, and shows page memory only on cross-origin isolated pages.

## Requirements

### Requirement: Memory toolbar
The Memory tab toolbar SHALL have "Take snapshot", "Collect garbage", "Clear" (disabled without snapshots) and, on Aurelia 2, "Check for leaks" (see the leak-check spec). "Collect garbage" SHALL have the title "Runs a full garbage collection. It may print an empty list in the Console.", run `queryObjects` from the eval string, announce "Garbage collected", and not be rendered where the DevTools Command Line API is missing.

#### Scenario: Collect garbage [e2e]
- **WHEN** the user presses "Collect garbage" in real DevTools
- **THEN** "Garbage collected" is announced, the Aurelia panel stays shown and the Console has one more message

### Requirement: Counts table
Each "Take snapshot" SHALL add a column "Snapshot <n>" to a table with the rows Components on the page, Views, Bindings, Message subscribers, Signal subscribers, DOM nodes in the app and Window and document listeners, and a last column "Change" comparing the last two snapshots as "+<n>", "−<n>", "same", or "–" when either value is unknown. At most 10 snapshot columns SHALL be kept.

#### Scenario: One more card [unit]
- **WHEN** two snapshots differ by one `user-card`
- **THEN** "Components on the page" shows "+1" under Change

### Requirement: Page memory row
On cross-origin isolated pages the table SHALL have a row "Page memory" with "<n> MB (measured by Chrome)", or "Measuring… Chrome measures at its next garbage collection, up to 20 s." while measuring. Otherwise there SHALL be no such row and the line "Page memory is only reported on cross-origin isolated pages. For heap size, use Chrome's Memory panel." under the table.

#### Scenario: Not isolated [unit]
- **WHEN** the snapshot reports `pageMemory: { state: 'not-isolated' }`
- **THEN** there is no "Page memory" row and the note is shown

### Requirement: Memory states
Before the first snapshot the tab SHALL say "Take a snapshot to count what the app keeps in memory. Use the app, then take another to see what changed." On Aurelia 1 the tab SHALL show the same rows and actions as on Aurelia 2, with no version line.

#### Scenario: Aurelia 1 [e2e]
- **WHEN** the user takes a snapshot on the v1 fixture, presses Add User and takes another
- **THEN** "Components on the page" shows "+1" under Change and no line mentions Aurelia 2

### Requirement: Memory narrow layout
Below 480px tab width the table SHALL show only the last two snapshot columns and Change, the toolbar SHALL wrap, and the tab SHALL have no horizontal scroll.

#### Scenario: 360 px [unit]
- **WHEN** three snapshots exist and the tab is 360px wide
- **THEN** only Snapshot 2, Snapshot 3 and Change are shown

### Requirement: First snapshot summary
After the first snapshot the Memory tab SHALL show one line above the counts table: `On the page: <n> components, <n> bindings. Most used: <name> ×<n>, …` with the five most frequent component names.

#### Scenario: First snapshot [unit]
- **WHEN** the first snapshot counts 3 `user-card`, 2 `counter` and 1 `app`, 6 components and 40 bindings
- **THEN** the line reads `On the page: 6 components, 40 bindings. Most used: user-card ×3, counter ×2, app ×1.`

### Requirement: Change summary
With two or more snapshots the line SHALL read `Since snapshot <n>: ` followed by every count row that changed between the last two snapshots, in table order, as `+<n> <measure>` or `−<n> <measure>` (singular for 1). Components SHALL be followed by up to five changed names in brackets, largest change first, as `<name> +<n>`. Without any change it SHALL read `Nothing changed since snapshot <n>.`

#### Scenario: One more card [unit]
- **WHEN** the second snapshot has one more `user-card` and 12 more bindings
- **THEN** the line reads `Since snapshot 1: +1 component (user-card +1), +12 bindings.`

#### Scenario: One more card in Chrome [e2e]
- **WHEN** the user takes a snapshot, presses Add User and takes another in real DevTools
- **THEN** the line starts with `Since snapshot 1: +1 component (user-card +1)`

### Requirement: Every snapshot finishes measuring
The Memory tab SHALL apply each page memory answer to every snapshot still measuring, so a second snapshot does not leave the first at "Measuring…". Clear SHALL be disabled while a snapshot is being taken.

#### Scenario: Two snapshots while measuring [unit]
- **WHEN** snapshot 1 is measuring, snapshot 2 is taken and the next poll answers with a measured page memory
- **THEN** both snapshots show that page memory and polling stops

#### Scenario: Clear while taking [unit]
- **WHEN** a snapshot is being taken
- **THEN** the Clear button is disabled
