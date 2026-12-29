## ADDED Requirements

### Requirement: Reload of the selected frame
When the document of the selected frame is replaced and the page around it stays, the panel SHALL treat it as a new page: Store, Messaging and Profiler SHALL count their old records as earlier ones, and a link of such a record SHALL never select a row or a component of the new document. The Timeline SHALL count one new page, not two.

#### Scenario: Frame reloads [unit]
- **WHEN** the hook batch of the selected frame comes from another document
- **THEN** the tabs are told once, and an old store record offers no link to a component

#### Scenario: Page reloads [unit]
- **WHEN** the whole page reloads
- **THEN** the tabs are told once, not twice

#### Scenario: Frame in Chrome [e2e]
- **WHEN** the Timeline records an iframe, the iframe reloads and "Caused by" of an old message is pressed
- **THEN** the row of the earlier document is selected
