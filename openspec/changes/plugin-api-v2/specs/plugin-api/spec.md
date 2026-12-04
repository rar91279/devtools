## ADDED Requirements

### Requirement: Plugin registration events
The hook SHALL register a plugin from an `aurelia-devtools-plugin-register` window event whose `detail` has a string `id`, a string `label` and `api: 2`, keeping the last registration per id, and SHALL remove it on `aurelia-devtools-plugin-unregister` with that `id`. Registrations without `id`, `label` or `api: 2` SHALL be ignored. After installing, the hook SHALL dispatch `aurelia-devtools-ready` so plugins that loaded earlier can register again.

#### Scenario: Register before the hook [unit]
- **WHEN** a plugin dispatches its registration before the hook installs and again on `aurelia-devtools-ready`
- **THEN** `getPluginPanels()` lists it once

#### Scenario: Unregister [unit]
- **WHEN** a registered plugin dispatches `aurelia-devtools-plugin-unregister` with its id
- **THEN** it is no longer listed and a `plugins-changed` event is emitted

### Requirement: Provider calls on pull only
The hook SHALL call a plugin's `panel()` only from `getPluginPanels()` and its `inspector(context)` only from `getPluginSections(componentId)`, never on a timer. Each call SHALL be isolated: a throw gives that plugin `{ error }`, a call longer than 50 ms adds `slowMs`, and other plugins are unaffected. Returned content SHALL be sanitized and cut to 20 sections, 200 rows or table rows per section and 64 KB per plugin, with `truncated: true` when cut.

#### Scenario: Throwing plugin [unit]
- **WHEN** one of two plugins throws in `panel()`
- **THEN** its result has `error` with the message and the other plugin's content is returned

#### Scenario: Inspector context [unit]
- **WHEN** `getPluginSections('aui-3')` runs for a plugin with `inspector`
- **THEN** the plugin receives `componentId`, `name`, `viewModel`, `host` and `version` for that component

### Requirement: Plugin actions
`runPluginAction(pluginId, actionId, value?, componentId?)` SHALL call the plugin's `onAction(actionId, value, context)` (context `null` for panel actions) and return `{ ok: true }`, or `{ error }` when the plugin or action is unknown or `onAction` throws.

#### Scenario: Unknown plugin [unit]
- **WHEN** `runPluginAction('nope', 'x')` is called
- **THEN** it returns `{ error: 'Unknown plugin nope' }`

### Requirement: Legacy panel events
`aurelia-devtools-panel-data` events SHALL register a static panel with the event's id, label and normalised rows, sections or table; `aurelia-devtools-panel-remove` SHALL unregister it and `aurelia-devtools-panel-clear` SHALL unregister every legacy panel.

#### Scenario: Old event shows up [unit]
- **WHEN** the page dispatches `aurelia-devtools-panel-data` with `{ id: 'cart', label: 'Cart', rows: [{ label: 'Items', value: 2 }] }`
- **THEN** `getPluginPanels()` includes `Cart` with a section containing the row `Items` = 2

### Requirement: Built-in i18n panel
On Aurelia 2 apps that register `@aurelia/i18n`, the hook SHALL provide the panel "i18n" with rows Current locale, Available locales, Fallback and Namespaces, and the action "Change locale" whose choices are the available locales and which calls `setLocale`. The service SHALL be read through the registered instance, never through `container.get`.

#### Scenario: Change locale
- **WHEN** the user picks `de` in "Change locale" in the Plugins tab on the fixture's `/forms` page
- **THEN** the page shows its German text and the panel's Current locale reads `de`

### Requirement: Built-in dialog panel
On Aurelia 2 apps that register `@aurelia/dialog`, the hook SHALL provide the panel "Dialogs" with the table "Open dialogs" (Component, Modal, Lock, Order) from `IDialogService.controllers`, or the row "No open dialogs".

#### Scenario: Open dialog listed
- **WHEN** the user opens the fixture dialog and refreshes the "Dialogs" panel
- **THEN** the table has one row with the dialog component's name

### Requirement: Built-in validation section
For an Aurelia 2 component whose view-model owns a validation controller (an own property with `validate`, `addObject` and a `results` array), the hook SHALL provide the inspector section "Validation" with Errors (count), one row per invalid result "<property>: <message>" and Objects (count), and the action "Validate now".

#### Scenario: Errors after validate
- **WHEN** the fixture form is selected, its "Validation" section is expanded and the user presses "Validate now" with the name field empty
- **THEN** the section shows "Errors 1" and a row starting with "name:"
