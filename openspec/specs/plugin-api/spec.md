# plugin-api Specification

## Purpose

The page-side plugin registry: window events through which Aurelia plugins and apps register panels, inspector sections and actions, the calls the extension makes on pull, their limits, the legacy panel events, the built-in Dialogs and Validation providers, i18n detection and the entry point for the on-demand plugin script.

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
The hook SHALL call a plugin's `panel()` only from `getPluginPanels(id?)` and its `inspector(context)` only from `getPluginSections(componentId, ids?)`, and only for the plugin `id` or the plugins in `ids` when given. No function of an app's plugin SHALL run on a timer; the Plugins tab asks by `id` for a selected built-in panel only. Each call SHALL be isolated: a throw gives that plugin `{ error }`, a call longer than 50 ms adds `slowMs`, and other plugins are unaffected.

#### Scenario: Limits [unit]
- **WHEN** a plugin returns more than 20 sections, more than 200 rows in a section or more than 64 KB
- **THEN** the content is sanitized and cut to those limits and has `truncated: true`

#### Scenario: Throwing plugin [unit]
- **WHEN** one of two plugins throws in `panel()`
- **THEN** its result has `error` with the message and the other plugin's content is returned

#### Scenario: Inspector context [unit]
- **WHEN** `getPluginSections('aui-3')` runs for a plugin with `inspector`
- **THEN** the plugin receives `componentId`, `name`, `viewModel`, `host` and `version` for that component

#### Scenario: One plugin asked for [unit]
- **WHEN** `getPluginPanels('other')` runs with two plugins registered
- **THEN** only `other` is returned and no function of the other plugin is called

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

### Requirement: Built-in i18n detection
On both versions, when an existing instance has the shape of the i18n service (`getLocale`, `setLocale`, `i18next`), `getPlugins()` SHALL list `au:i18n` labelled "i18n" without a panel, so the panel can show the i18n tab. The hook SHALL NOT create the service.

#### Scenario: Listed without a panel [unit]
- **WHEN** a v2 container holds an `I18N` instance, or a v1 root container an `I18N`-shaped instance
- **THEN** `getPlugins()` lists `au:i18n` with `hasPanel` false and `getPluginPanels()` returns no "i18n" panel

### Requirement: Page access for the on-demand plugin script
The hook SHALL offer `build/hook-plugins.js` one read-only entry point with the app records, a controller's component id, the listener function, the plugin Timeline row function (kept only while the Timeline records with the Plugins layer on) and the hook's own helpers for app roots, views, component names, element labels, hidden names, services and Record creations, so the script shares its ids and Timeline and holds no second copy. It SHALL add no global other than the hook object.

#### Scenario: Helpers of Record creations [unit]
- **WHEN** the creation recording is built from the entry point of an installed hook
- **THEN** it starts and stops without an error

#### Scenario: Hook of an older build [unit]
- **WHEN** the script is evaluated on a page whose hook hands over no helper for hidden names
- **THEN** the methods of that hook stay as they are

#### Scenario: Same ids as the tree [unit]
- **WHEN** the on-demand script asks the entry point for the id of a controller that the component tree lists as `aui-3`
- **THEN** it gets `aui-3`

#### Scenario: Row function [unit]
- **WHEN** the Timeline records with the Plugins layer on and the script records `{ title: 'Locale en → de' }` with label "i18n" through the entry point, then recording stops and it records again
- **THEN** the Timeline has one `plugins` row "Locale en → de" with `Plugin: i18n` in its detail

### Requirement: Built-in i18n Timeline rows
While the Timeline records with the Plugins layer on, each locale change of the page's i18n service SHALL add one Plugins row tagged "i18n" titled "Locale <old> → <new>" with `Old` and `New` in its detail, on Aurelia 1 and 2. The rows SHALL come from an i18next `languageChanged` listener that exists only while that recording runs; Stop, the layer going off and DevTools closing SHALL remove it.

#### Scenario: Locale change [unit]
- **WHEN** built-in Timeline rows are on, the locale is `en` and the service switches to `de`
- **THEN** one row "Locale en → de" is recorded with label "i18n" and detail `Old: en`, `New: de`

#### Scenario: Off removes the listener [unit]
- **WHEN** built-in Timeline rows are turned on and then off, and the locale changes
- **THEN** no row is recorded and i18next has no listener left from the hook

#### Scenario: Locale rows on Aurelia 2 [e2e]
- **WHEN** on the v2 fixture with `?plugins` the user records in the Timeline and switches the locale to `de`
- **THEN** the Timeline shows the Plugins chip and a row "Locale en → de" tagged "i18n"

#### Scenario: Locale rows on Aurelia 1 [e2e]
- **WHEN** on the v1 fixture with `?plugin` the user records in the Timeline and the locale changes to `de`
- **THEN** the Timeline shows a row "Locale en → de" tagged "i18n"

### Requirement: Built-in validation Timeline rows
While the Timeline records with the Plugins layer on, each fulfilled `validate` run SHALL add one Plugins row tagged "Validation" titled "Validated <component>.<property>" (else the class name) with its duration and `Object`, `Property`, `Rules`, `Errors` detail, on Aurelia 1 and 2, also for controllers created after Record. Each class is wrapped once; Stop, layer off and DevTools closing restore every original.

#### Scenario: Run counted [unit]
- **WHEN** built-in Timeline rows are on and the `form.validation` controller's `validate()` resolves with three results, one invalid
- **THEN** one row "Validated form.validation" is recorded with label "Validation", detail `Property: all`, `Rules: 3`, `Errors: 1`, and a duration

#### Scenario: Controller created after Record on Aurelia 2 [unit]
- **WHEN** built-in Timeline rows are on with no controller on the page, then the root container's `IValidationController` factory constructs a controller owned by `form.validation` and it runs `validate()`
- **THEN** one row "Validated form.validation" is recorded

#### Scenario: Controller created after Record on Aurelia 1 [unit]
- **WHEN** built-in Timeline rows are on with no controller on the page, the app's `validation-errors` attribute injects `Lazy.of(ValidationController)`, and a new `ValidationController` runs `validate()` without an owner the search finds
- **THEN** one row "Validated ValidationController" is recorded

#### Scenario: Restored on off [unit]
- **WHEN** built-in Timeline rows are turned on and then off
- **THEN** the controller class's `validate` and the factory's `construct` are the original functions again and a later run records nothing

#### Scenario: Validation rows on Aurelia 2 [e2e]
- **WHEN** on the v2 fixture with `?plugins` the user opens the forms page, records in the Timeline and runs validation
- **THEN** the Timeline shows a row starting "Validated" tagged "Validation" whose detail has `Rules` and `Errors`

#### Scenario: Form opened after Record on Aurelia 2 [e2e]
- **WHEN** on the v2 fixture with `?plugins` the user records in the Timeline on another page, then opens the forms page and runs validation
- **THEN** the Timeline shows "Validated forms-page.validation" tagged "Validation"

#### Scenario: Validation rows on Aurelia 1 [e2e]
- **WHEN** on the v1 fixture with `?plugin` the user opens the plugin demo, records in the Timeline and runs validation
- **THEN** the Timeline shows a row starting "Validated" tagged "Validation"

#### Scenario: Form opened after Record on Aurelia 1 [e2e]
- **WHEN** on the v1 fixture with `?plugin` the user records in the Timeline on another page, then opens the plugin demo and runs validation
- **THEN** the Timeline shows "Validated plugin-demo.controller" tagged "Validation"

### Requirement: Built-in validation failed-run rows
While the Timeline records with the Plugins layer on, each rejected run of a validation controller's `validate` SHALL add one Plugins row tagged "Validation" titled "Validation failed: <message>" with its duration and `Object` and `Property` in its detail, on Aurelia 1 and 2. The wrapper SHALL return the original promise unchanged.

#### Scenario: Failed run [unit]
- **WHEN** built-in Timeline rows are on and the `form.validation` controller's `validate()` rejects with `Error('rule crashed')`
- **THEN** one row "Validation failed: rule crashed" is recorded with label "Validation", detail `Object: all`, `Property: all`, and a duration, and the caller still sees the rejection

#### Scenario: Failed run on Aurelia 2 [e2e]
- **WHEN** on the v2 fixture's forms page, while recording, the controller's validator is replaced by one that rejects with "rule crashed" and the user runs validation
- **THEN** the Timeline shows "Validation failed: rule crashed" tagged "Validation"

#### Scenario: Failed run on Aurelia 1 [e2e]
- **WHEN** on the v1 fixture's plugin demo, while recording, the controller's validator rejects with "rule crashed" and the user runs validation
- **THEN** the Timeline shows "Validation failed: rule crashed" tagged "Validation"

### Requirement: Built-in dialog panel
On Aurelia 2 apps that register `@aurelia/dialog`, the hook SHALL provide the panel "Dialogs" with the table "Open dialogs" (Component, State) from `IDialogService.controllers`, read through the instance behind the `IDialogService` alias; State SHALL read "modal", "locked", both or nothing. With no dialog open, or while the instance is not created yet, the panel SHALL show the summary "No dialog is open." and the hook SHALL NOT create the instance.

#### Scenario: Open dialog listed
- **WHEN** the user opens the fixture dialog while the "Dialogs" panel is shown
- **THEN** the table has one row with the dialog component's name and no Order column

#### Scenario: Registered before first use [unit]
- **WHEN** `IDialogService` is registered and no component has resolved it yet
- **THEN** the "Dialogs" panel is listed and shows "No dialog is open."

### Requirement: Built-in validation section
On Aurelia 2 apps with an `IValidator` registration, for a component whose view-model has an own property with `validate`, `addObject` and a `results` array, the hook SHALL provide the inspector section "Validation" with Errors, one row per invalid result (property: message), Objects and the action "Validate now". Without a result it SHALL have the summary "Not validated yet." in place of Errors.

#### Scenario: Errors after validate
- **WHEN** the fixture form is selected, its "Validation" section is expanded and the user presses "Validate now" with the name field empty
- **THEN** the section shows Errors 1 and a row labelled "name"

#### Scenario: Nothing validated [unit]
- **WHEN** the controller's list of results is empty
- **THEN** the section reads "Not validated yet." and has no row Errors

### Requirement: Aurelia 1 built-in dialog panel
On Aurelia 1 apps with an existing aurelia-dialog `DialogService`, the hook SHALL provide the panel "Dialogs" with the table "Open dialogs" (Component, State, State reading "locked" or nothing) or the summary "No dialog is open."; without a service instance the panel SHALL NOT be listed and the hook SHALL NOT create one.

#### Scenario: No service yet [unit]
- **WHEN** no v1 container holds a `DialogService`-shaped instance
- **THEN** `getPlugins()` does not list "Dialogs"

#### Scenario: Open dialog [unit]
- **WHEN** the v1 service's `controllers` holds one dialog with `settings.lock` true composed from a class `FixtureDialog`
- **THEN** the table has the columns Component and State and one row naming the dialog component with State "locked"

### Requirement: Aurelia 1 built-in validation section
On Aurelia 1 apps with an aurelia-validation `Validator` instance, the hook SHALL provide the inspector section "Validation" for a view-model holding a `ValidationController`, as on Aurelia 2.

#### Scenario: v1 errors [unit]
- **WHEN** a v1 view-model holds a `ValidationController`-shaped object whose `results` has one invalid result for `name`
- **THEN** the section shows Errors 1 and a row "name" with the result's message

### Requirement: Close a dialog from the Dialogs panel
On both versions, while at least one dialog is open, the Dialogs panel SHALL offer the action "Close dialog", with choices only as "Close dialog choices" says. Running it SHALL call the dialog controller's `cancel()`, so the app's own cancel paths run. With no dialog open the action SHALL NOT be offered. A dialog that closed meanwhile SHALL answer "That dialog is already closed".

#### Scenario: Close the open dialog [e2e]
- **WHEN** the user opens the fixture dialog and runs "Close dialog" in the Plugins tab, on the v2 `?plugins` page and on the v1 fixture
- **THEN** the dialog is gone from the page and the panel shows "No dialog is open."

#### Scenario: One dialog, no list [unit]
- **WHEN** one dialog is open
- **THEN** "Close dialog" has no choices and running it cancels that dialog

#### Scenario: Already closed [unit]
- **WHEN** the picked dialog is no longer in the service's controllers
- **THEN** the action answers "That dialog is already closed"

#### Scenario: No dialog open [unit]
- **WHEN** no dialog is open
- **THEN** the panel offers no "Close dialog" action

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

### Requirement: Provider and handler results are synchronous
When a plugin's `panel()`, `inspector()`, `onAction()` or `onEdit()` returns a Promise (any value with a `then` function), the result SHALL be the error "<label>: <name>() returned a Promise; return synchronously", and the Promise's rejection SHALL be caught. The short shared text keeps `hook.js` growth under 120 bytes.

#### Scenario: Async panel [unit]
- **WHEN** a plugin registers `panel: async () => ({ rows: [] })` and its panel is pulled
- **THEN** the result has an error that names `panel()` and no content

#### Scenario: Rejecting action [unit]
- **WHEN** `onAction` returns a rejected Promise
- **THEN** `runAction` returns an error naming `onAction()` and no unhandled rejection is raised

### Requirement: Close dialog choices
With two or more dialogs open, "Close dialog" SHALL carry one choice per dialog, `<order>. <Component>`, the topmost picked first. With one open it SHALL carry no choices and close that dialog.

#### Scenario: Two dialogs [unit]
- **WHEN** two dialogs are open
- **THEN** "Close dialog" has two choices and the topmost is picked

### Requirement: Ignored registrations warn
When an `aurelia-devtools-plugin-register` event is ignored because it lacks `api: 2`, an `id` or a `label`, the hook SHALL log one `console.warn` that starts with "[Aurelia DevTools]" and names what is missing.

#### Scenario: Missing api [unit]
- **WHEN** a plugin registers with `{ id: 'cart', label: 'Cart' }` and no `api`
- **THEN** no plugin is listed and one warning naming `cart` and `api: 2` is logged

### Requirement: Plugin version in the registration
A plugin registration (the `aurelia-devtools-plugin-register` event and the Aurelia 1 path) MAY carry `version`, a string of at most 32 characters; `getPluginPanels()` SHALL return it with the panel head. Any other value SHALL be left out without rejecting the registration.

#### Scenario: Version passed through [unit]
- **WHEN** a plugin registers with `version: '1.2.0'`
- **THEN** `getPluginPanels()` lists it with `version: '1.2.0'`

#### Scenario: Invalid version [unit]
- **WHEN** a plugin registers with `version: 3`
- **THEN** it is listed without `version`

### Requirement: Types for plugin authors
The repository SHALL hold one declaration file with the window events, the registration, the content and the context of the plugin API, without imports. A type check SHALL fail when it differs from the source types. No package SHALL be published.

#### Scenario: Source type changes [unit]
- **WHEN** a member is added to `PluginRegistration` and not to the declaration file
- **THEN** the type check fails

#### Scenario: Guide examples [unit]
- **WHEN** the examples of the Plugins page are compiled with the file
- **THEN** they have no type error

### Requirement: Register again to refresh
Dispatching `aurelia-devtools-plugin-register` again with the same id SHALL make an open panel or inspector section of that plugin read again within a second. The guide SHALL say so: "Your data changed? Dispatch aurelia-devtools-plugin-register again with the same id. An open panel is read again within a second."

#### Scenario: Open panel [unit]
- **WHEN** the panel of a plugin is shown, its data changes and the plugin registers again
- **THEN** the panel shows the new data within a second
