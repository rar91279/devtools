## ADDED Requirements

### Requirement: The word undefined
On a row whose value is `null` or `undefined`, the trimmed input `undefined` SHALL set the value `undefined` and the trimmed input `null` SHALL set `null`, whichever of the two the row held. The quoted input `"undefined"` SHALL set the text "undefined".

#### Scenario: Null row set to undefined [unit]
- **WHEN** the user edits a `null` row and enters `undefined`
- **THEN** the page receives the value `undefined` and the row shows the type undefined, not the text "undefined"

#### Scenario: Undefined row set to null [unit]
- **WHEN** the user edits an `undefined` row and enters `null`
- **THEN** the page receives `null`

#### Scenario: Quoted text [unit]
- **WHEN** the user edits a `null` row and enters `"undefined"`
- **THEN** the page receives the string "undefined"
