## ADDED Requirements

### Requirement: Result of a write without a value
When Aurelia 2 writes an attribute interpolation, which passes no value, the hook SHALL keep what the target property or attribute holds right after the write as the value of the update. It SHALL read nothing else, and a failing read SHALL leave the value out.

#### Scenario: Attribute interpolation [unit]
- **WHEN** the binding of `title="Doubled: ${doubled}"` writes twice, for 2 and then for 4
- **THEN** the newest update has the value "Doubled: 4" and the previous value "Doubled: 2"

## MODIFIED Requirements

### Requirement: Values in Recent updates
The inspector's Recent updates SHALL read "<expression> → <target>: <value>", or "<expression> → <target>" for an entry without a value, in the panel, the Elements pane and the Sources pane. The value written before SHALL be in the title as "Before: <previous>". When the expression is template text around a value, the row SHALL read "<target>: <value>" with the template text in the title. Values SHALL NOT be masked, like other values the inspector shows.

#### Scenario: Row words [unit]
- **WHEN** the entries `{ target: 'text', expression: 'count', value: '4', previous: '3' }` and `{ target: 'text', expression: 'label', value: '"Hi"' }` are shown
- **THEN** the rows read "count → text: 4" with "Before: 3" in the title, and "label → text: "Hi""

#### Scenario: Values in Chrome [e2e]
- **WHEN** Track updates is on and the user clicks counter + twice on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the counter's newest Recent updates row shows the new count, and the old one in its title

#### Scenario: Text around a value [unit]
- **WHEN** the update wrote `title="Doubled: ${doubled}"` of a `span` and the result is "Doubled: 2"
- **THEN** the row reads `span.title: "Doubled: 2"` and its title holds the template text

### Requirement: Last update in update counts
Each `update-counts` event SHALL carry, for the ids it reports, the newest update as `last[id] = { target, expression, value?, previous? }`.

#### Scenario: Last in the event [unit]
- **WHEN** a frame reports a new count for a component whose newest update is `value → text` writing 4 after 3
- **THEN** the payload's `last` maps that id to `{ target: 'text', expression: 'value', value: '4', previous: '3' }`
