# plugin-api Specification

## Purpose

The page-side plugin registry: window events through which Aurelia plugins and apps register panels, inspector sections and actions, the calls the extension makes on pull, their limits, the legacy panel events and the built-in i18n, Dialogs and Validation providers.

## Requirements

### Requirement: Plugin registration events
The hook SHALL register a plugin from an `aurelia-devtools-plugin-register` window event whose `detail` has a string `id`, a string `label` and `api: 2`, keeping the last registration per id, and SHALL remove it on `aurelia-devtools-plugin-unregister` with that `id`. Registrations without `id`, `label` or `api: 2` SHALL be ignored. After installing, the hook SHALL dispatch `aurelia-devtools-ready` so plugins that loaded earlier can register again.

#### Scenario: Register before the hook [unit]
- **WHEN** a plugin dispatches its registration before the hook installs and again on `aurelia-devtools-ready`
- **THEN** `getPluginPanels()` lists it once

#### Scenario: Unregister [unit]
- **WHEN** a registered plugin dispatches `aurelia-devtools-plugin-unregister` with its id
- **THEN** it is no longer listed and a `plugins-changed` event is emitted

### Requirement: Plugin list without provider calls
The hook SHALL provide `getPlugins()`, which lists every registered and available built-in plugin as `{ id, label, order, builtIn, hasPanel, hasInspector }` sorted by `order`, then label, without calling any plugin function. The UI SHALL use it to decide which inspector sections to show.

#### Scenario: Listing calls nothing [unit]
- **WHEN** `getPlugins()` runs with a plugin that has `panel`
- **THEN** the plugin is listed with `hasPanel: true` and its `panel` has not been called

### Requirement: Provider calls on pull only
The hook SHALL call a plugin's `panel()` only from `getPluginPanels()` and its `inspector(context)` only from `getPluginSections(componentId, ids?)`, and only for the plugins in `ids` when given, never on a timer. Each call SHALL be isolated: a throw gives that plugin `{ error }`, a call longer than 50 ms adds `slowMs`, and other plugins are unaffected.

#### Scenario: Limits [unit]
- **WHEN** a plugin returns more than 20 sections, more than 200 rows in a section or more than 64 KB
- **THEN** the content is sanitized and cut to those limits and has `truncated: true`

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
- **WHEN** the user picks `de` in "Change locale" in the Plugins tab on the fixture's `/forms?plugins` page
- **THEN** the page shows its German text and the panel's Current locale reads `de`

### Requirement: Built-in dialog panel
On Aurelia 2 apps that register `@aurelia/dialog`, the hook SHALL provide the panel "Dialogs" with the table "Open dialogs" (Component, Modal, Lock, Order) from `IDialogService.controllers`, read through the registered instance behind the `IDialogService` alias, or the row "No open dialogs". While `IDialogService` is registered but its instance is not created yet, the panel SHALL be listed with "No open dialogs" and the hook SHALL NOT create the instance.

#### Scenario: Open dialog listed
- **WHEN** the user opens the fixture dialog and refreshes the "Dialogs" panel
- **THEN** the table has one row with the dialog component's name

#### Scenario: Registered before first use [unit]
- **WHEN** `IDialogService` is registered and no component has resolved it yet
- **THEN** the "Dialogs" panel is listed and shows "No open dialogs"

### Requirement: Built-in validation section
On Aurelia 2 apps with an `IValidator` registration, for a component whose view-model has an own property with `validate`, `addObject` and a `results` array, the hook SHALL provide the inspector section "Validation" with Errors, one row per invalid result (property: message), Objects and the action "Validate now".

#### Scenario: Errors after validate
- **WHEN** the fixture form is selected, its "Validation" section is expanded and the user presses "Validate now" with the name field empty
- **THEN** the section shows Errors 1 and a row labelled "name"

### Requirement: Aurelia 1 built-in i18n panel
On Aurelia 1 apps that configure aurelia-i18n, the hook SHALL provide the panel "i18n" with the same rows and "Change locale" action as on Aurelia 2, reading the existing `I18N` instance by shape, never through `container.get`.

#### Scenario: v1 locale [unit]
- **WHEN** a v1 root container holds an `I18N`-shaped instance with locale `en` and resources `en`, `de`
- **THEN** `getPlugins()` lists "i18n" and its panel shows Current locale `en` and Available locales `en, de`

### Requirement: Aurelia 1 built-in dialog panel
On Aurelia 1 apps with an existing aurelia-dialog `DialogService`, the hook SHALL provide the panel "Dialogs" with the table "Open dialogs" (Component, Lock, Order) or the row "No open dialogs"; without a service instance the panel SHALL NOT be listed and the hook SHALL NOT create one.

#### Scenario: No service yet [unit]
- **WHEN** no v1 container holds a `DialogService`-shaped instance
- **THEN** `getPlugins()` does not list "Dialogs"

#### Scenario: Open dialog [unit]
- **WHEN** the v1 service's `controllers` holds one dialog with `settings.lock` true composed from a class `FixtureDialog`
- **THEN** the table has the columns Component, Lock, Order and one row naming the dialog component with Lock true

### Requirement: Aurelia 1 built-in validation section
On Aurelia 1 apps with an aurelia-validation `Validator` instance, the hook SHALL provide the inspector section "Validation" for a view-model holding a `ValidationController`, as on Aurelia 2.

#### Scenario: v1 errors [unit]
- **WHEN** a v1 view-model holds a `ValidationController`-shaped object whose `results` has one invalid result for `name`
- **THEN** the section shows Errors 1 and a row "name" with the result's message

### Requirement: Close a dialog from the Dialogs panel
On both versions, while at least one dialog is open, the Dialogs panel SHALL offer the action "Close dialog" with one choice per open dialog, `<order>. <Component>`, the topmost dialog picked first. Running it SHALL call that dialog controller's `cancel()`, so the app's own cancel paths run. With no dialog open the action SHALL NOT be offered. A dialog that closed meanwhile SHALL answer "That dialog is already closed".

#### Scenario: Close the open dialog [e2e]
- **WHEN** the user opens the fixture dialog and runs "Close dialog" in the Plugins tab, on the v2 `?plugins` page and on the v1 fixture
- **THEN** the dialog is gone from the page and the panel shows "No open dialogs"

#### Scenario: Already closed [unit]
- **WHEN** the picked dialog is no longer in the service's controllers
- **THEN** the action answers "That dialog is already closed"

#### Scenario: No dialog open [unit]
- **WHEN** no dialog is open
- **THEN** the panel offers no "Close dialog" action

### Requirement: Watch missing translation keys
On both versions the i18n panel SHALL offer "Watch missing keys" and, while watching, "Stop watching". While watching, each `tr` call whose key is missing in the current locale and its fallback SHALL be recorded once with key, namespace and locale, at most 200, then "and N more", and the panel SHALL show them in a "Missing keys" table. Stop, a page reload and DevTools closing SHALL leave the service's `tr` exactly as before the watch.

#### Scenario: Missing key shown [e2e]
- **WHEN** the user starts the watch and the page translates a key its resources lack, on the v2 `?plugins` page and on the v1 fixture
- **THEN** the "Missing keys" table lists that key with its namespace and locale

#### Scenario: Overflow capped [unit]
- **WHEN** more than 200 missing keys are recorded
- **THEN** the panel shows "and N more" below the table, remembering at most 1000 more keys, and past that shows "and at least 1000 more"

#### Scenario: Present key ignored [unit]
- **WHEN** the page translates a key present in the current locale or only in the fallback
- **THEN** nothing is recorded

#### Scenario: Restored [unit]
- **WHEN** the user stops the watch, or DevTools closes while it runs
- **THEN** the service's `tr` is the original again

### Requirement: One missing keys watch per page
One missing keys watch SHALL run per page: the panel of another app on the page SHALL offer "Watch missing keys", and pressing it SHALL stop the first watch and leave the first app's `tr` exactly as before its watch.

#### Scenario: Watch moves to another app [unit]
- **WHEN** app A's watch runs and the user presses "Watch missing keys" in app B's panel
- **THEN** app A's `tr` is the original again, app B is watched, and only app B's panel shows "Stop watching" and the "Missing keys" table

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

### Requirement: Undefined arguments in page calls
Every hook call the debug host builds SHALL write an `undefined` argument as the literal `undefined`, so the call is valid JavaScript.

#### Scenario: Plugin value set to undefined [unit]
- **WHEN** `editPluginValue` is called with the value `undefined`
- **THEN** the evaluated code contains `, undefined` in that argument's place and parses without a SyntaxError

### Requirement: Plugin rows cut before sanitizing
The hook SHALL cut a section's rows and table rows to the row limit plus one before sanitizing their values, so a plugin that returns many rows costs no more than the limit; content over the limit SHALL still be marked `truncated: true`.

#### Scenario: Ten thousand rows [unit]
- **WHEN** a plugin section returns 10000 valid rows
- **THEN** the sanitizer ran at most 201 times for that section's values, 200 rows are kept and the content has `truncated: true`

#### Scenario: Invalid rows do not use the cap [unit]
- **WHEN** a section returns 50 rows without a string label followed by 200 valid rows
- **THEN** 200 rows are kept and the content is not truncated
