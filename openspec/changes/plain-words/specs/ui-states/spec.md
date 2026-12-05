## ADDED Requirements

### Requirement: Not-found notice gives next steps
The `not-found` notice SHALL read heading "No Aurelia app on this page yet" and text "It is picked up automatically when it starts.", followed by a list "App in an iframe? Choose the frame in the Aurelia panel." (in the pane only when the page has iframes), "Production build? Some builds remove what DevTools needs to find the app.", "Opened the page before installing the extension? Reload the page." and a link "Troubleshooting" to the user guide's Troubleshooting section.

#### Scenario: Panel notice [unit]
- **WHEN** the panel shows the `not-found` state
- **THEN** the heading, the text, all three list items and the "Troubleshooting" link are rendered

#### Scenario: Pane without iframes [unit]
- **WHEN** the pane shows `not-found` on a page with no iframes
- **THEN** the iframe item is not rendered

### Requirement: Plain live-updates fallback text
When live updates are unavailable, the notice SHALL read "Changes are checked every 0.5 s because live updates are not available on this page.".

#### Scenario: Fallback text [unit]
- **WHEN** event-driven watching is unavailable
- **THEN** that text is shown
