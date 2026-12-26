## MODIFIED Requirements

### Requirement: Plugins tab updates
The Plugins tab SHALL pull panels only while it is shown: when it becomes active, after detection, on `plugins-changed` and `app-started` events and after the page navigates. While a built-in panel is selected and the tab is shown, it SHALL also read again when the component tree changes.

#### Scenario: Hidden tab pulls nothing [unit]
- **WHEN** a `plugins-changed` event arrives while another tab is shown
- **THEN** `getPluginPanels` is not requested until the Plugins tab is shown

#### Scenario: Dialog opened [e2e]
- **WHEN** the Dialogs panel is shown and the page opens a dialog
- **THEN** the panel lists it without Refresh, and after closing says "No dialog is open."

#### Scenario: Panel of an app [unit]
- **WHEN** the panel of an app's own plugin is selected and the tree changes
- **THEN** `getPluginPanels` is not requested
