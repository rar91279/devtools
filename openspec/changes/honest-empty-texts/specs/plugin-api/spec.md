## ADDED Requirements

### Requirement: Register again to refresh
Dispatching `aurelia-devtools-plugin-register` again with the same id SHALL make an open panel or inspector section of that plugin read again within a second. The guide SHALL say so: "Your data changed? Dispatch aurelia-devtools-plugin-register again with the same id. An open panel is read again within a second."

#### Scenario: Open panel [unit]
- **WHEN** the panel of a plugin is shown, its data changes and the plugin registers again
- **THEN** the panel shows the new data within a second
