## MODIFIED Requirements

### Requirement: UI accepts batches only from the inspected tab's top frame
`SidebarDebugHost` SHALL pass `au-devtools:events` batches, with their frame, to its consumer only when `sender.tab.id` is the inspected tab and the batch comes from a frame the surface reads (frame-selection "DevTools page follows the inspected frames"): the top frame is `sender.frameId` `0`; an iframe matches by `sender.url` without its hash, or by the `sender.frameId` of an earlier accepted batch of that frame.

#### Scenario: Other tab dropped
- **WHEN** a batch arrives whose sender tab id differs from the inspected tab id
- **THEN** the consumer receives nothing

#### Scenario: Iframe dropped
- **WHEN** the panel reads no iframe and a batch arrives from the inspected tab with `frameId: 1`
- **THEN** the consumer receives nothing

#### Scenario: Selected iframe accepted
- **WHEN** the panel reads the iframe `http://localhost:4173/` and a batch arrives with `frameId: 3` and `url: 'http://localhost:4173/#/users'`
- **THEN** the consumer receives it with the frame `http://localhost:4173/`, and a batch from `frameId: 0` is received with the top frame
