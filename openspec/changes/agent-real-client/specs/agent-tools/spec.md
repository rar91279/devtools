## ADDED Requirements

### Requirement: Works with the real client
The tools SHALL be listed and callable through the published chrome-devtools-mcp, pinned to one version in the test, on Aurelia 1 and 2. The test SHALL use a temporary profile, SHALL turn off the client's usage statistics, and SHALL skip with the reason when the client cannot be fetched. The client SHALL NOT be a dependency of the extension. The client's `open_devtools` SHALL be enough to make the tools appear; nobody has to open DevTools by hand.

#### Scenario: List and call [e2e]
- **WHEN** the pinned client is attached to a browser with the extension, calls `open_devtools` on the fixture and lists the page's tools
- **THEN** the group "Aurelia DevTools" is there and `aurelia_component_tree` answers with the fixture's root, also after a reload

#### Scenario: The client starts the browser [e2e]
- **WHEN** the pinned client starts the browser itself, installs the built extension with `install_extension` and calls `open_devtools` on the Aurelia 2 fixture
- **THEN** `aurelia_component_tree` answers with the fixture's root

#### Scenario: Offline [e2e]
- **WHEN** npx cannot fetch the client
- **THEN** the test is skipped and names that reason
