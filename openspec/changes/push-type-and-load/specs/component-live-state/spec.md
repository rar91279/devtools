## ADDED Requirements

### Requirement: Pushes carry the row type
Each `property-changed` push and each change of the polling fallback SHALL carry `newType`, the type a row read gives the new value (`null`, `undefined`, `array`, `map`, `set`, `date`, else its `typeof`). The inspector SHALL give the row that type when `newType` is present (a decorated type such as `binding` or `node` stays when `newType` is `object`), and a row that becomes an object, array, Map or Set SHALL be read again so it can be expanded. Aurelia 1 and 2.

#### Scenario: Null becomes a Date [unit]
- **WHEN** a row of type `null` receives a push with the ISO text of a date and `newType: 'date'`
- **THEN** the row's type is `date`, its value `Date <ISO>`, and clicking it opens the date field

#### Scenario: Date becomes text [unit]
- **WHEN** a `date` row receives a push with `'tomorrow'` and `newType: 'string'`
- **THEN** the row's type is `string` and its value `tomorrow`

#### Scenario: Null becomes an object [unit]
- **WHEN** a row of type `null` receives a push with an object and `newType: 'object'`
- **THEN** the row's type is `object` and the selected component is read again once, after which the row can be expanded

#### Scenario: Watcher payload [unit]
- **WHEN** a watched property changes from `null` to `new Date(0)` on an Aurelia 2 and on an Aurelia 1 view-model
- **THEN** the `property-changed` payload has `newType: 'date'`

#### Scenario: Polling fallback [unit]
- **WHEN** `watchComponent` returned `false` and the next property snapshot shows a value changed from `null` to a `Date`
- **THEN** the change passed to the inspector has `newType: 'date'` and the row becomes a `date` row
