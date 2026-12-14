## MODIFIED Requirements

### Requirement: Not-found next steps
The `not-found` list of next steps SHALL read "App in an iframe? Show the frames in the Aurelia panel." (in the pane only when `listFrames` reports an iframe with an app), "Production build? Some builds remove what DevTools needs to find the app." and "Opened the page before installing the extension? Reload the page.".

#### Scenario: Pane without iframes [unit]
- **WHEN** the pane shows `not-found` on a page with no iframe app
- **THEN** the iframe item is not rendered
