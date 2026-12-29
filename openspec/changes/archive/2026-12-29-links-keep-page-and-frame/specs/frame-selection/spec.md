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

### Requirement: Reloaded frame starts its app late
After the document of the selected frame was replaced, a discovery run that lists that frame without an app SHALL NOT count it as gone at once: the panel SHALL keep its row and the other tabs and list the frames again every 500 ms, at most 20 times. When no app has started by then, the frame SHALL count as gone. A frame that loses its app without a new document SHALL count as gone at once.

#### Scenario: App starts after the discovery run [unit]
- **WHEN** the selected frame has reloaded, one discovery run finds no app in it and the next one does
- **THEN** the frame stays selected and no announcement is made

#### Scenario: No app starts [unit]
- **WHEN** 20 more runs find no app
- **THEN** the panel goes back to the top frame and says "The frame of the selected component is gone."

#### Scenario: App stops without a new document [unit]
- **WHEN** the frame's app already runs when its reload is reported, and a later run finds no app without a new document
- **THEN** the frame counts as gone at once
