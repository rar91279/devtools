## ADDED Requirements

### Requirement: Null and undefined values are editable
Rows whose value is `null` or `undefined` SHALL be editable. Their input SHALL be read as a number, `true`, `false`, `null`, a JSON object or array, a quoted string, or else text, with the placeholder "Number, true, false, null, text or JSON". Their editor SHALL open empty so the placeholder shows; empty input SHALL keep the value. bigint, Date, RegExp and URL rows SHALL stay read-only.

#### Scenario: Hook marks null editable [unit]
- **WHEN** a view-model has `user = null`, `x = undefined` and `big = 10n`
- **THEN** the `user` and `x` rows have `canEdit: true` and `big` has `canEdit: false`

#### Scenario: Typed input [unit]
- **WHEN** a `null` row is edited to `{"name":"Ann"}`, to `42`, to `Ann`, or to an empty text
- **THEN** the writer receives the object `{ name: 'Ann' }`, the number 42, the string 'Ann', or is not called

#### Scenario: Null field on the page [e2e]
- **WHEN** a fixture component's `selectedUser` (null) is edited to `{"name":"Ann"}` on the v2 and on the v1 fixture
- **THEN** the page shows Ann within 500 ms

### Requirement: Invalid typed input is reported
Text that is not a number on a number row SHALL keep the row in edit and show "Couldn't set value: Enter a number" in the row's alert line; text other than `true` or `false` on a boolean row SHALL show "Couldn't set value: Enter true or false". `NaN`, `Infinity` and `-Infinity` SHALL be accepted as numbers.

#### Scenario: Bad number [unit]
- **WHEN** a number row is edited to `abc`
- **THEN** the writer is not called and a `role="alert"` element reads "Couldn't set value: Enter a number"

#### Scenario: NaN [unit]
- **WHEN** a number row is edited to `NaN`
- **THEN** the writer receives `NaN`

### Requirement: Non-finite numbers reach the page
Hook calls SHALL send top-level number arguments `Infinity`, `-Infinity`, `NaN` and `-0` and bigint arguments as JavaScript source, so the page receives the same value; every other argument SHALL be encoded with `JSON.stringify` as before.

#### Scenario: Encoded arguments [unit]
- **WHEN** `setPropertyById('aui-1', 'x', v)` is called with `Infinity`, `-Infinity`, `NaN`, `-0` and `10n`
- **THEN** the evaluated code ends with `, Infinity)`, `, -Infinity)`, `, NaN)`, `, -0)` and `, 10n)`, and an object argument is still `JSON.stringify`'d
