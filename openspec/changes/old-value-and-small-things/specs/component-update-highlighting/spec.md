## MODIFIED Requirements

### Requirement: Values in Recent updates
The inspector's Recent updates SHALL read "<expression> in <target>: <previous> → <value>", without "<previous> → " when the old value is not known, or "<expression> in <target>" without a value, in the panel, the Elements pane and the Sources pane. An old value SHALL never be guessed. When the expression is template text around a value, the row SHALL leave the expression out, with the template text in the title. Values SHALL NOT be masked, like other values the inspector shows.

#### Scenario: Row words [unit]
- **WHEN** the entries `{ target: 'text', expression: 'count', value: '4', previous: '3' }` and `{ target: 'text', expression: 'label', value: '"Hi"' }` are shown
- **THEN** the rows read "count in text: 3 → 4" and "label in text: "Hi""

#### Scenario: Values in Chrome [e2e]
- **WHEN** Track updates is on and the user clicks counter + twice on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the counter's newest Recent updates row shows the old and the new count around an arrow

#### Scenario: Text around a value [unit]
- **WHEN** the update wrote `title="Doubled: ${doubled}"` of a `span` and the result is "Doubled: 2"
- **THEN** the row reads `span.title: "Doubled: 2"` and its title holds the template text

### Requirement: Last update in update counts
Each `update-counts` event SHALL carry, for the ids it reports, the newest update as `last[id] = { target, expression, value?, previous? }`.

#### Scenario: Last in the event [unit]
- **WHEN** a frame reports a new count for a component whose newest update wrote 4 after 3 for `value` in `text`
- **THEN** the payload's `last` maps that id to `{ target: 'text', expression: 'value', value: '4', previous: '3' }`
