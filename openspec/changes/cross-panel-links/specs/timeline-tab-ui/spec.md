## MODIFIED Requirements

### Requirement: Stack frames are links
The event detail SHALL render a row's stack as an ordered list labelled "Stack trace". Each frame SHALL show its function name (or "(anonymous)"); a frame with a URL SHALL also have a button `<file>:<line>` with `aria-label` "Open <file> line <line> in Sources" and title "Open in Sources (Shift+click: open in your editor)". Click or Enter SHALL open the frame in Sources (original file first); Shift+click or Shift+Enter SHALL open it in the editor. Frames from the extension (`chrome-extension://`, `/build/hook.js`) SHALL be left out. More than 50 frames SHALL end with "… <n> more frames".

#### Scenario: Frame opens the original [e2e]
- **WHEN** the broken widget error row is selected in the real DevTools panel and the user activates the `broken-widget.ts` frame link
- **THEN** Sources shows a URL ending in `src/components/broken-widget.ts`

#### Scenario: Shift opens the editor [unit]
- **WHEN** the user presses Shift+Enter on a frame link
- **THEN** the editor opener is called with `{ kind: 'site', site }` for that frame and Sources is not called

#### Scenario: Extension frames hidden [unit]
- **WHEN** the stack contains a `chrome-extension://…/build/hook.js` frame
- **THEN** that frame is not listed
