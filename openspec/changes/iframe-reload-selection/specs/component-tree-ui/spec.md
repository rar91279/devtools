## ADDED Requirements

### Requirement: Selection is restored after a frame reload
When only the frame of the selected component loads a new document, the Components tab SHALL restore the selection in that frame by the rules of a page reload, with the same words, and SHALL look for the path only among the components of that frame. The 5 seconds SHALL start when the frame has its app again. A selection outside that frame and the rest of the tree SHALL stay as they are. A frame that counts as gone SHALL end the restore.

#### Scenario: Same component in the frame [unit]
- **WHEN** the frame of the selected second `user-card` loads a new document in which other components have the old ids
- **THEN** the second `user-card` of that frame is selected and the live region says "Selected user-card again after the page reloaded."

#### Scenario: Selection in the top page [unit]
- **WHEN** a frame reloads while a component of the top page is selected
- **THEN** the selection and the open rows of the top page do not change

#### Scenario: App of the frame starts late [unit]
- **WHEN** the app of the frame starts 7 seconds after the reload
- **THEN** the component is still selected again

#### Scenario: Frame gone [unit]
- **WHEN** the frame counts as gone while the restore runs
- **THEN** only "The frame of the selected component is gone." is said

#### Scenario: Iframe in Chrome [e2e]
- **WHEN** only the iframe with the selected component reloads, on both fixtures
- **THEN** the same component is selected again
