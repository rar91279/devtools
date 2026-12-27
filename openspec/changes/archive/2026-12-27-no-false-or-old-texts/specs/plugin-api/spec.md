## MODIFIED Requirements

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

### Requirement: Built-in dialog panel
On Aurelia 2 apps that register `@aurelia/dialog`, the hook SHALL provide the panel "Dialogs" with the table "Open dialogs" (Component, State) from `IDialogService.controllers`, read through the instance behind the `IDialogService` alias; State SHALL read "modal", "locked", both or nothing. With no dialog open, or while the instance is not created yet, the panel SHALL show the summary "No dialog is open." and the hook SHALL NOT create the instance.

#### Scenario: Open dialog listed
- **WHEN** the user opens the fixture dialog while the "Dialogs" panel is shown
- **THEN** the table has one row with the dialog component's name and no Order column

#### Scenario: Registered before first use [unit]
- **WHEN** `IDialogService` is registered and no component has resolved it yet
- **THEN** the "Dialogs" panel is listed and shows "No dialog is open."
