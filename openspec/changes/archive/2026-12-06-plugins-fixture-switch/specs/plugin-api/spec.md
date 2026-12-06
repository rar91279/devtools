## MODIFIED Requirements

### Requirement: Built-in dialog panel
On Aurelia 2 apps that register `@aurelia/dialog`, the hook SHALL provide the panel "Dialogs" with the table "Open dialogs" (Component, Modal, Lock, Order) from `IDialogService.controllers`, read through the registered instance behind the `IDialogService` alias, or the row "No open dialogs". While `IDialogService` is registered but its instance is not created yet, the panel SHALL be listed with "No open dialogs" and the hook SHALL NOT create the instance.

#### Scenario: Open dialog listed
- **WHEN** the user opens the fixture dialog and refreshes the "Dialogs" panel
- **THEN** the table has one row with the dialog component's name

#### Scenario: Registered before first use [unit]
- **WHEN** `IDialogService` is registered and no component has resolved it yet
- **THEN** the "Dialogs" panel is listed and shows "No open dialogs"
