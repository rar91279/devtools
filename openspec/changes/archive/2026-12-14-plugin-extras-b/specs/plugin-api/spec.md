## ADDED Requirements

### Requirement: Plugin value editing
A plugin row MAY carry `edit` (a string). For a plugin with `onEdit`, the hook SHALL keep `edit` on its rows and `editPluginValue(pluginId, editId, value, componentId?)` SHALL call `onEdit(editId, value, context)` (context `null` for panel rows) and return `{ ok: true }`; for a plugin without `onEdit` the hook SHALL remove `edit` from its rows. Only text, numbers, `true`/`false` and `null` SHALL be passed; other values, an unknown plugin and a throwing `onEdit` SHALL return `{ error }`.

#### Scenario: Edit a panel row [unit]
- **WHEN** `editPluginValue('cart', 'items', 5)` is called for a plugin whose `onEdit` stores the value
- **THEN** it returns `{ ok: true }` and the next `getPluginPanels()` shows Items 5

#### Scenario: Plugin without onEdit [unit]
- **WHEN** a plugin without `onEdit` returns a row with `edit: 'x'`
- **THEN** the row in `getPluginPanels()` has no `edit`

#### Scenario: Rejected value [unit]
- **WHEN** `onEdit` throws "Items must be a whole number"
- **THEN** `editPluginValue` returns `{ error: 'Items must be a whole number' }`

### Requirement: Plugin Timeline rows
A plugin with `timeline` SHALL be called with a `record` function while the Timeline records with the `plugins` layer on, and with `null` when recording stops, the layer is turned off, the plugin unregisters, the Timeline is cleared (then again with a new `record`) or DevTools closes. `record({ title, detail?, duration? })` SHALL add one row of layer `plugins` whose detail names the plugin; a `record` from an ended session SHALL add nothing; a throwing `timeline` SHALL not affect recording.

#### Scenario: Recording session [unit]
- **WHEN** recording starts with the `plugins` layer on, the plugin records "Item added" and recording stops
- **THEN** `timeline` was called with a function, then with `null`, and the Timeline has one `plugins` row "Item added" with `Plugin: Cart` in its detail

#### Scenario: Not recording costs nothing [unit]
- **WHEN** a plugin with `timeline` registers while the Timeline is not recording
- **THEN** `timeline` is not called

#### Scenario: Old record [unit]
- **WHEN** a plugin calls a `record` it kept after recording stopped
- **THEN** no row is added
