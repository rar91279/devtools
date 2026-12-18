## MODIFIED Requirements

### Requirement: Recent updates per component
While update highlighting is enabled, the hook SHALL keep for each counted component its last 20 updates (time, binding and the written values described in "Values of recent updates"). Turning the setting off, Clear counts and removing the component SHALL discard them. Nothing SHALL be kept while the setting is off.

#### Scenario: Ring of 20 [unit]
- **WHEN** a component's bindings update 25 times while enabled
- **THEN** `getRecentUpdates` returns 20 entries, newest first

#### Scenario: Nothing while off [unit]
- **WHEN** bindings update while the highlighter is disabled
- **THEN** `getRecentUpdates` returns an empty list

### Requirement: Last update in update counts
Each `update-counts` event SHALL carry, for the ids it reports, the newest update as `last[id] = { target, expression, value?, previous? }`.

#### Scenario: Last in the event [unit]
- **WHEN** a frame reports a new count for a component whose newest update is `text ← value` writing 4 after 3
- **THEN** the payload's `last` maps that id to `{ target: 'text', expression: 'value', value: '4', previous: '3' }`

## ADDED Requirements

### Requirement: Values of recent updates
Each recent update SHALL hold the value its binding wrote and the value the same binding wrote before, absent for its first write since tracking started. Values SHALL be held without copying objects: a primitive as it is (strings cut to 200 characters), an object or function through a weak reference. A write that passes no value (an Aurelia 2 attribute interpolation, `let`) SHALL hold none. On Aurelia 1 and Aurelia 2.

#### Scenario: Previous value of the same binding [unit]
- **WHEN** the `${count}` binding writes 3 and then 4 while enabled
- **THEN** the newest entry has `value: '4'` and `previous: '3'`, and the older entry has `value: '3'` and no `previous`

### Requirement: Value previews in the recent-updates read
`getRecentUpdates(componentId)` entries SHALL add `value` and `previous` as one-line previews cut to 60 characters; an object no longer alive SHALL preview as "(gone)". Previews SHALL be made when read, not per write.

#### Scenario: Collected object [unit]
- **WHEN** a binding wrote an object that has since been collected
- **THEN** the entry's `value` is "(gone)"

#### Scenario: Aurelia 1 value [unit]
- **WHEN** an Aurelia 1 interpolation binding for `${count}` writes 2
- **THEN** the entry reads `{ target: 'text', expression: 'count', value: '2' }`

### Requirement: Values in Recent updates
The inspector's Recent updates SHALL show after the expression "<previous> → <value>" when both are known, "<value>" when only the value is known, and nothing more for an entry without values, in the panel, the Elements pane and the Sources pane. Values SHALL NOT be masked, like other values the inspector shows.

#### Scenario: Row words [unit]
- **WHEN** the entries `{ target: 'text', expression: 'count', value: '4', previous: '3' }` and `{ target: 'text', expression: 'label', value: '"Hi"' }` are shown
- **THEN** the rows read "text ← count 3 → 4" and "text ← label "Hi""

#### Scenario: Values in Chrome [e2e]
- **WHEN** Track updates is on and the user clicks counter + twice on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the counter's newest Recent updates row shows the old and the new count as "<old> → <new>"
