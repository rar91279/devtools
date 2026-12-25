## ADDED Requirements

### Requirement: Works with the real client
The tools SHALL be listed and callable through the published chrome-devtools-mcp, pinned to one version in the test, on Aurelia 1 and 2. The test SHALL use a temporary profile, SHALL turn off the client's usage statistics, and SHALL skip with the reason when the client cannot be fetched. The client SHALL NOT be a dependency of the extension.

#### Scenario: List and call [e2e]
- **WHEN** the pinned client is attached to a browser with the extension, DevTools is open on the fixture and the agent lists the page's tools
- **THEN** the group "Aurelia DevTools" is there and `aurelia_component_tree` answers with the fixture's root

#### Scenario: Offline [e2e]
- **WHEN** npx cannot fetch the client
- **THEN** the test is skipped and names that reason
