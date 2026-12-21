## MODIFIED Requirements

### Requirement: Built-in dialog panel
On Aurelia 2 apps that register `@aurelia/dialog`, the hook SHALL provide the panel "Dialogs" with the table "Open dialogs" (Component, State) from `IDialogService.controllers`, read through the instance behind the `IDialogService` alias; State SHALL read "modal", "locked", both or nothing. With no dialog open, or while the instance is not created yet, the panel SHALL show the summary "No dialog is open." and the hook SHALL NOT create the instance.

#### Scenario: Open dialog listed
- **WHEN** the user opens the fixture dialog and refreshes the "Dialogs" panel
- **THEN** the table has one row with the dialog component's name and no Order column

#### Scenario: Registered before first use [unit]
- **WHEN** `IDialogService` is registered and no component has resolved it yet
- **THEN** the "Dialogs" panel is listed and shows "No dialog is open."

### Requirement: Aurelia 1 built-in dialog panel
On Aurelia 1 apps with an existing aurelia-dialog `DialogService`, the hook SHALL provide the panel "Dialogs" with the table "Open dialogs" (Component, State, State reading "locked" or nothing) or the summary "No dialog is open."; without a service instance the panel SHALL NOT be listed and the hook SHALL NOT create one.

#### Scenario: No service yet [unit]
- **WHEN** no v1 container holds a `DialogService`-shaped instance
- **THEN** `getPlugins()` does not list "Dialogs"

#### Scenario: Open dialog [unit]
- **WHEN** the v1 service's `controllers` holds one dialog with `settings.lock` true composed from a class `FixtureDialog`
- **THEN** the table has the columns Component and State and one row naming the dialog component with State "locked"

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

## ADDED Requirements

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
