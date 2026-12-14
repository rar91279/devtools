## MODIFIED Requirements

### Requirement: Stack frame links
A stack frame with a URL SHALL also have a link `<file>:<line>` (`aria-label` "Open <file> line <line> in Sources", title "Open in Sources") that opens Sources, original file first, and an icon-only `nav-action` Editor button (`aria-label` "Open <file> line <line> in editor", title "Open in your editor") that opens the editor.

#### Scenario: Editor button [unit]
- **WHEN** the user activates the Editor button on a frame
- **THEN** the editor opener is called with `{ kind: 'site', site }` for that frame and Sources is not called

#### Scenario: Frame opens the original [e2e]
- **WHEN** the broken widget error row is selected in the real DevTools panel and the user activates the `broken-widget.ts` frame link
- **THEN** Sources shows a URL ending in `src/components/broken-widget.ts`

#### Scenario: Editor opens the original [e2e]
- **WHEN** a Custom URL editor is set and the user activates the Editor button on the broken widget's `binding` frame
- **THEN** the editor is asked to open `src/components/broken-widget.ts`

### Requirement: Reveal the event target in Elements
In the detail of an `events` row with a target, the Event section SHALL have a `nav-action` button "Elements" with `aria-label` "Reveal <target> in Elements", first in the open actions at the right end of the links line. It SHALL select the recorded target element in the Elements panel. When the element is gone it SHALL announce "This element is no longer on the page.". Rows without a target SHALL have no button.

#### Scenario: Click target revealed [e2e]
- **WHEN** the user records a click on a fixture button, selects that row and activates its Reveal button
- **THEN** the Elements panel's selected node is that button

#### Scenario: Element gone [unit]
- **WHEN** `getTimelineTarget` returns `{ error: 'gone' }`
- **THEN** "This element is no longer on the page." is announced
