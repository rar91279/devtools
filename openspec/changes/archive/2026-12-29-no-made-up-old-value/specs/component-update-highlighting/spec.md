## MODIFIED Requirements

### Requirement: Value previews in the recent-updates read
`getRecentUpdates(componentId)` entries SHALL add `value` and `previous` as one-line previews cut to 60 characters; a `value` no longer alive SHALL preview as "(gone)", and a `previous` that is no longer alive or the same as the value, also `NaN`, SHALL be left out. Previews SHALL be made when read, not per write.

#### Scenario: Collected object [unit]
- **WHEN** a binding wrote an object that has since been collected
- **THEN** the entry's `value` is "(gone)"

#### Scenario: Aurelia 1 value [unit]
- **WHEN** an Aurelia 1 interpolation binding for `${count}` writes 2
- **THEN** the entry reads `{ target: 'text', expression: 'count', value: '2' }`

#### Scenario: NaN twice [unit]
- **WHEN** a binding writes `NaN` and its target or its last write held `NaN`
- **THEN** the entry has `value: "NaN"` and no `previous`

#### Scenario: Old object collected [unit]
- **WHEN** the old value was an object that has since been collected
- **THEN** the entry has no `previous`
