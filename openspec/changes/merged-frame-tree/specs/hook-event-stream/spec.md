## MODIFIED Requirements

### Requirement: UI accepts batches only from the inspected tab's top frame
`SidebarDebugHost` SHALL pass `au-devtools:events` batches to its consumer only when `sender.tab.id` equals `chrome.devtools.inspectedWindow.tabId` and the batch comes from the selected frame: with no iframe selected, `sender.frameId` is `0`; with an iframe selected, `sender.url` without its hash equals the selected frame URL without its hash, or `sender.frameId` equals the frame id of an earlier accepted batch (`iframe-apps`).

#### Scenario: Other tab dropped
- **WHEN** a batch arrives whose sender tab id differs from the inspected tab id
- **THEN** the consumer receives nothing

#### Scenario: Iframe dropped
- **WHEN** no iframe is selected or read and a batch arrives from the inspected tab with `frameId: 1`
- **THEN** the consumer receives nothing

#### Scenario: Selected iframe accepted
- **WHEN** the iframe `http://localhost:4173/` is selected and a batch arrives with `frameId: 3` and `url: 'http://localhost:4173/#/users'`
- **THEN** the consumer receives it, and a batch from `frameId: 0` is not passed as events

## ADDED Requirements

### Requirement: Tree changes of the other frames the panel reads
From the other frames the panel reads (the top frame while an iframe is selected, and its expanded frame rows, matched by `sender.url` without its hash), `SidebarDebugHost` SHALL pass only that a tree changed, as `onFrameTreeChanged(frame)` (null for the top frame).

#### Scenario: Tree changes of the other read frames [unit]
- **WHEN** the panel has selected `http://localhost:4173/`, reads `http://localhost:4174/`, and batches with a `tree-changed` event arrive from `http://localhost:4174/#/x` and from `frameId: 0`
- **THEN** `onFrameTreeChanged` is called with `http://localhost:4174/` and with `null`, and `onHookEvents` is not called for them
