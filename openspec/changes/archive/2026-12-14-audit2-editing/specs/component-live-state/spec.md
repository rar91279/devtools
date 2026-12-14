## ADDED Requirements

### Requirement: Unchanged edits write nothing
When an inline value editor closes by blur, Enter or Tab and its text equals the text it opened with, the property list SHALL NOT write to the page and SHALL NOT convert the text. A pushed primitive value SHALL also set the row's type (`null` for null, else `typeof value`).

#### Scenario: Blur after a null push [unit]
- **WHEN** `selectedName` shows `""` (type `string`), the app sets it to `null` and the push arrives, and the user clicks the value and then clicks away
- **THEN** no write reaches the debug host and the row's type is `null`

#### Scenario: Push sets the type [unit]
- **WHEN** a push sets a row of type `string` to `42`
- **THEN** the row's type is `number`

#### Scenario: Changed text still writes [unit]
- **WHEN** the user opens the editor on `"Ann"`, types `Bob` and presses Enter
- **THEN** the debug host receives a write of `"Bob"`

### Requirement: BigInt edits say why they fail
A BigInt row's editor SHALL reject empty text and text that `BigInt()` cannot read with the message "Enter a whole number" and SHALL NOT write.

#### Scenario: Empty text [unit]
- **WHEN** the user clears the text of a `10n` row and presses Enter
- **THEN** the row shows "Enter a whole number" and nothing is written

#### Scenario: Invalid text [unit]
- **WHEN** the user types `1.5` in a BigInt row and presses Enter
- **THEN** the row shows "Enter a whole number" and nothing is written

### Requirement: Add form anchors by path value
The Add item / Add property form SHALL open after the last child row of its parent, comparing paths by value, also when the parent's path holds Map-entry segments.

#### Scenario: Map entry parent [unit]
- **WHEN** "Add property" is chosen on an object row inside a Map entry that has two child rows
- **THEN** the form opens after the second child row, not after the parent row
