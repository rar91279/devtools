## MODIFIED Requirements

### Requirement: Not-found next steps
The `not-found` list of next steps SHALL read "Production build? Some builds remove what DevTools needs to find the app." and "Opened the page before installing the extension? Reload the page."; in the Elements pane it SHALL start with "App in an iframe? Select an element inside it in Elements." when `listFrames` reports an iframe with an app. The panel SHALL show no iframe item, since it lists iframe apps itself. No item SHALL be a button.

#### Scenario: Pane without iframes [unit]
- **WHEN** the pane shows `not-found` on a page with no iframe app
- **THEN** the iframe item is not rendered

#### Scenario: Panel [unit]
- **WHEN** the panel shows `not-found`
- **THEN** it lists the two checks and no iframe item
