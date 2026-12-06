## ADDED Requirements

### Requirement: Stack frames with Sources and Editor
The shared stack trace (Timeline detail, Store "Dispatched from", Messaging "Published from") SHALL render each frame with a URL as a link `<file>:<line>` (`aria-label` "Open <file> line <line> in Sources", title "Open in Sources") that opens Sources, original file first, and a button "Editor" (`aria-label` "Open <file> line <line> in editor") that opens the editor. Frame names, hidden extension frames and the 50-frame cap stay as they are.

#### Scenario: Editor button [unit]
- **WHEN** the user activates "Editor" on a frame
- **THEN** the editor opener is called with `{ kind: 'site', site }` for that frame and Sources is not called

#### Scenario: Frame opens the original [e2e]
- **WHEN** the broken widget error row is selected in the real DevTools panel and the user activates the `broken-widget.ts` frame link
- **THEN** Sources shows a URL ending in `src/components/broken-widget.ts`

## REMOVED Requirements

### Requirement: Stack frames are links
**Reason**: The editor action was reachable only by Shift+click (H6).
**Migration**: The "Editor" button on each frame; Shift+click still works.
