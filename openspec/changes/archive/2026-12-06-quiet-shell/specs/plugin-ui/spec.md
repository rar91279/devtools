## ADDED Requirements

### Requirement: Plugins tab only with plugin panels
The Plugins tab SHALL exist only while the page has at least one plugin panel. The plugin register example and the "Plugin API documentation" link SHALL live in the user guide's Plugin API section, not in the panel.

#### Scenario: No plugin panels [unit]
- **WHEN** `getPluginPanels()` returns no panels
- **THEN** the panel has no Plugins tab and no register example

## REMOVED Requirements

### Requirement: Plugins tab without plugin panels
**Reason**: An empty tab with a code sample for plugin authors is a dead end for app developers (W4).
**Migration**: The example moves to the user guide's Plugin API section.
