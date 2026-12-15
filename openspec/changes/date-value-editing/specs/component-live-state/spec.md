## ADDED Requirements

### Requirement: Date values are edited with a date and time field
An editable `date` row in a component's Bindables, Properties or custom attribute list SHALL open `<input type="datetime-local" step="1">` with the value's local time, a label next to it with the offset of the field's instant (`(UTC+1)`, `(UTC+5:30)`, `(UTC)`) and the exact instant as the field's title; label and title SHALL follow the field. Enter and blur SHALL save, Escape SHALL cancel. This SHALL work in the panel and the Elements pane, on Aurelia 1 and Aurelia 2.

#### Scenario: Field, zone and title [unit]
- **GIVEN** `process.env.TZ` is `Europe/Berlin`
- **WHEN** the user clicks the value of a `date` row holding `Date 2026-12-07T10:00:00.000Z`
- **THEN** a `datetime-local` input with `step="1"` reads `2026-12-07T11:00` (the field drops zero seconds), the label next to it reads `(UTC+1)` and the input's title is `2026-12-07T10:00:00.000Z (UTC)`

#### Scenario: Daylight-saving offset follows the field [unit]
- **GIVEN** `process.env.TZ` is `Europe/Berlin`
- **WHEN** the field is changed to `2026-07-01T12:00:00`
- **THEN** the label reads `(UTC+2)` and the title `2026-07-01T10:00:00.123Z (UTC)` for an old value with 123 ms

#### Scenario: Escape cancels [unit]
- **WHEN** the user changes the field and presses Escape
- **THEN** nothing is written and the row shows its old value

#### Scenario: Edit in the page [e2e]
- **WHEN** the user edits `plain-note`'s `createdAt` to a new date and time in the panel on the v2 and on the v1 fixture, and once in the Elements pane on the v2 fixture
- **THEN** the page's `.plain-note-date` text shows the new instant within 500 ms and the row reads `Date <new ISO>`

### Requirement: Date edits keep the instant exact
Text equal to the opening text SHALL write nothing. A changed field SHALL write the new local time with the old value's milliseconds (0 for an Invalid Date). Pasting an ISO text that ends in `Z` or `±HH:MM` SHALL set the field to that instant and write its own milliseconds.

#### Scenario: Conversion [unit]
- **WHEN** `parseDateInput` gets `2026-12-07T11:00`, `2026-12-07T11:00:05`, `0050-01-01T00:00:00`, `2026-12-07T10:00:00.250Z`, `2026-12-07T11:00:00+01:00`, `2026-12-07 11:00`, `2026-12-07T11:00:00` as pasted text, and an empty text
- **THEN** the first three give local instants (the third in the year 50, not 1950), the next two give `Date.UTC(2026, 11, 7, 10, 0, 0, 250)` and `Date.UTC(2026, 11, 7, 10)`, and the last three give the errors for a missing zone, a missing zone and a missing date and time

#### Scenario: Unchanged keeps milliseconds [unit]
- **WHEN** the user opens the editor on a date with 123 ms and presses Enter without a change
- **THEN** no write reaches the debug host

#### Scenario: Changed field writes the instant [unit]
- **GIVEN** `process.env.TZ` is `Europe/Berlin` and the row holds `2026-12-07T10:00:00.123Z`
- **WHEN** the user sets the field to `2026-12-08T11:00:00` and presses Enter
- **THEN** the debug host receives `setDatePath(id, ['createdAt'], Date.UTC(2026, 11, 8, 10, 0, 0, 123))`

### Requirement: Date editor input errors
Pasted text that is not an ISO time with a zone SHALL show "Couldn't set value: Enter a date with a time zone, for example 2026-12-07T10:00:00Z" and change nothing. An Invalid Date or a year outside 1 to 9999 SHALL open an empty field, and saving it empty SHALL write nothing; emptying the field of a valid date SHALL show "Couldn't set value: Enter a date and time" and write nothing.

#### Scenario: Pasted text without a zone [unit]
- **WHEN** the user pastes `2026-12-07 11:00` into the field
- **THEN** the row's alert reads "Couldn't set value: Enter a date with a time zone, for example 2026-12-07T10:00:00Z" and the field is unchanged

#### Scenario: Empty field [unit]
- **WHEN** an Invalid Date row is saved with an empty field, and a valid date row is saved after the field was emptied
- **THEN** nothing is written in both cases, and the second row's alert reads "Couldn't set value: Enter a date and time"

### Requirement: Date writes build a new Date in the page
`setDatePath(componentId, path, time)` SHALL build a new `Date` for `time` with the `Date` constructor of the old value's realm, keep the old value's prototype when it is a subclass, and write it through `setPropertyById` (one path step) or `setPropertyPath` (more steps), with their results and refusals. The old `Date` object SHALL NOT be changed.

#### Scenario: New object through the observer [unit]
- **WHEN** `setDatePath(id, ['createdAt'], 0)` runs on a view-model whose `$observers.createdAt.setValue` is a spy and whose `createdAt` is a `Date`
- **THEN** the spy receives a `Date` with `getTime() === 0` that is not the old object, the old object's time is unchanged, and the result is `{ ok: true }`

#### Scenario: Nested array item [unit]
- **WHEN** `setDatePath(id, ['dates', 1], 0)` runs and `dates` has a `splice` spy
- **THEN** `splice` was called with `(1, 1, <Date at 0>)`

#### Scenario: Other realm and subclass [unit]
- **WHEN** the old value comes from an iframe's `Date`, and in a second case is an instance of `class Deadline extends Date`
- **THEN** the new value is `instanceof` the iframe's `Date`, and in the second case `instanceof Deadline`

#### Scenario: Bindings update [unit]
- **WHEN** a rendered Aurelia 2 fixture component shows `${createdAt.toISOString()}` and `setDatePath` writes a new time
- **THEN** after `tasksSettled()` the text shows the new ISO

### Requirement: Date writes refuse bad input
`setDatePath` SHALL refuse a `time` that is not a finite number between -8.64e15 and 8.64e15 with `{ error: 'Enter a valid date' }` and a current value that is not a `Date` with `{ error: 'This value is no longer a date' }`, and SHALL write nothing then.

#### Scenario: Refusals [unit]
- **WHEN** `setDatePath` gets `NaN`, `9e15`, or a path whose value is now the string `'x'`
- **THEN** it returns `{ error: 'Enter a valid date' }`, `{ error: 'Enter a valid date' }` and `{ error: 'This value is no longer a date' }` and writes nothing

### Requirement: Pushed dates keep their row
A pushed value for a `date` row (ISO text from the watcher, or `Invalid Date`) SHALL keep the type `date` and SHALL show `Date <ISO>` (`Invalid Date` as is); a push while the row is being edited SHALL be held as for other rows.

#### Scenario: Push after an edit [unit]
- **WHEN** a push with `2026-12-08T10:00:00.000Z` reaches a `date` row
- **THEN** the row's type is `date` and its value `Date 2026-12-08T10:00:00.000Z`

### Requirement: Dates outside component lists stay read only
A `date` row SHALL NOT be editable in a list without an `owner` or with its own `setValue` or `setPath` writer (Store state, Services state, plugin values, the computed setter row) and in the Sources pane; strings that look like dates SHALL stay `string` rows.

#### Scenario: Store state date [unit]
- **WHEN** a property list with `owner: null`, `editable: true` and a `setPath` writer shows a `date` row
- **THEN** a click on its value opens no editor

#### Scenario: Date-like string [unit]
- **WHEN** a component property holds `'2026-12-07T10:00:00Z'`
- **THEN** its row has the type `string` and opens the text editor

## MODIFIED Requirements

### Requirement: Null and undefined values are editable
Rows whose value is `null` or `undefined` SHALL be editable. Their input SHALL be read as a number, `true`, `false`, `null`, a JSON object or array, a quoted string, or else text, with the placeholder "Number, true, false, null, text or JSON". Their editor SHALL open empty so the placeholder shows; empty input SHALL keep the value. RegExp and URL rows SHALL stay read-only.

#### Scenario: Hook marks null editable [unit]
- **WHEN** a view-model has `user = null`, `x = undefined` and `big = 10n`
- **THEN** the `user` and `x` rows have `canEdit: true` and `big` has `canEdit: false`

#### Scenario: Typed input [unit]
- **WHEN** a `null` row is edited to `{"name":"Ann"}`, to `42`, to `Ann`, or to an empty text
- **THEN** the writer receives the object `{ name: 'Ann' }`, the number 42, the string 'Ann', or is not called

#### Scenario: Null field on the page [e2e]
- **WHEN** a fixture component's `selectedUser` (null) is edited to `{"name":"Ann"}` on the v2 and on the v1 fixture
- **THEN** the page shows Ann within 500 ms
