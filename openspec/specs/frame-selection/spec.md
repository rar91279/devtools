# frame-selection Specification

## Purpose

Inspecting Aurelia apps inside iframes: discovering frames with apps for the frame rows of the Components tree, per-frame hook install and streaming in every frame a surface reads, a frame that goes away, and the Elements sidebar following the selected element into its frame.

## Requirements

### Requirement: Frames with Aurelia apps are discovered
The debug host SHALL list the page's documents from `getResources()`, add the current URLs of the top frame's same-origin child frames and of each frame the panel reads, and probe each candidate once per discovery run with an eval that reads the pre-hook's `apps`. A failed probe of a frame with the top frame's origin SHALL be dropped (the top frame already reported its current URL). Frames with an app SHALL become frame rows of the Components tree.

#### Scenario: Two iframes found
- **WHEN** the panel opens on the v2 fixture's `frames.html`
- **THEN** the Components tree lists a frame row for the same-origin iframe and one for the cross-origin iframe, each with its Aurelia 2 app

#### Scenario: No iframes [unit]
- **WHEN** the page has no iframe documents
- **THEN** no probe and no frame owner read runs, no frame row is rendered, and the tree is read with the same evals as before

### Requirement: Discovery runs on events only
While the panel is shown, discovery SHALL run when the panel is attached or shown, on navigation, on new document resources (debounced 300 ms) and after a frame the panel reads is gone, and never on a timer.

#### Scenario: Hidden panel [unit]
- **WHEN** a document resource is added while the panel is hidden
- **THEN** no discovery runs until the panel is shown again

### Requirement: DevTools page follows the inspected frames
The DevTools page SHALL keep the frames each surface reads (the pane: the frame of `$0`; the panel: its selection's frame plus the message's `reads`, the top frame and its expanded frame rows; at most 10), stream and apply the stored hook settings in the frames of the surfaces shown so far, and turn them off in a frame no surface reads any more. A top navigation SHALL reset both surfaces to the top frame.

#### Scenario: Panel moves to an iframe [unit]
- **WHEN** only the panel was shown and it expands the frame row of `http://localhost:4173/`
- **THEN** the hook is installed there with streaming and the stored settings, and the top frame keeps streaming

#### Scenario: Frame row collapsed [unit]
- **WHEN** that frame row is collapsed again and no selected component is in it
- **THEN** streaming and the settings are turned off in `http://localhost:4173/`

### Requirement: Selected frame disappears
When a frame the panel reads is gone, or a discovery run no longer lists that frame with an app, its frame row SHALL go and the panel SHALL stop reading it. If the selected component was inside it, the panel SHALL select the top frame's first component, move the other tabs back to the top frame and announce "The frame of the selected component is gone.". A navigation of the top page SHALL clear every frame row.

#### Scenario: Frame removed
- **WHEN** a component in the cross-origin iframe of `frames.html` is selected and that iframe is removed
- **THEN** the announcement is made, its frame row is gone and the "App in" label names the same-origin iframe, the remaining app

### Requirement: A frame without a document is not gone yet
When an eval in a frame fails with `E_NOTFOUND`, the panel SHALL ask the top page whether an iframe with that address is still there. When it is not, or this cannot be told, the frame SHALL count as gone at once. When it is, the panel SHALL keep its row and the selection and ask the frame again every 500 ms, at most 20 times, and then count it as gone. Nothing SHALL be said while it waits.

#### Scenario: Moment without a document [unit]
- **WHEN** an eval in the selected frame fails with `E_NOTFOUND` once, the top page still holds its iframe, and the next try answers
- **THEN** the frame stays selected and no announcement is made

#### Scenario: Iframe removed [unit]
- **WHEN** the eval fails and the top page holds no iframe with that address
- **THEN** the frame counts as gone at once

#### Scenario: Never answers [unit]
- **WHEN** 20 more tries fail
- **THEN** the panel goes back to the top page and says "The frame of the selected component is gone."

#### Scenario: Unknown iframe [unit]
- **WHEN** the frame stands inside another iframe, so the top page cannot tell
- **THEN** it counts as gone at once, as before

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

### Requirement: Elements sidebar follows the selected element's frame
The Elements sidebar pane SHALL evaluate in the frame of the element selected in Elements: it first asks the top frame for the document of `$0` (which covers same-origin iframes), and otherwise asks each other document whether it holds `$0`. When the frame changes, it SHALL ask the DevTools page to install the hook there and re-read the detection state. The panel SHALL not follow.

#### Scenario: Iframe element in the sidebar
- **WHEN** `$0` is the `counter` element inside the same-origin iframe, and later inside the cross-origin iframe
- **THEN** the sidebar shows `counter` each time, evaluated in that iframe

#### Scenario: Top-frame element [unit]
- **WHEN** `$0` belongs to the top frame
- **THEN** the sidebar evaluates without `frameURL` and sends no frame message

### Requirement: Frames found at their current URL
Frame discovery SHALL address each iframe by the URL DevTools evaluates it at, its loaded URL or its `pushState` URL, and SHALL label and title it by the URL its probe reports, so a moved frame is listed once, inspectable, by its current host and path. The Elements pane SHALL try a same-origin iframe at its navigation entry's URL, then at its current URL, and use the one that answers. Discovery SHALL send no message to the frames and add no wait.

#### Scenario: Moved frame label [unit]
- **GIVEN** the document `http://localhost:4174/` whose probe reports `http://localhost:4174/moved`
- **WHEN** the frames are listed
- **THEN** the frame has the URL `http://localhost:4174/`, the label `localhost:4174/moved` and the title `http://localhost:4174/moved`, and is inspectable

#### Scenario: Moved same-origin frame in the pane [unit]
- **WHEN** the selected element belongs to a same-origin iframe that loaded `http://localhost:4173/` and is now at `http://localhost:4173/moved`, and DevTools answers at `http://localhost:4173/`
- **THEN** the pane's frame is `http://localhost:4173/`

#### Scenario: Frame tracked at its pushState URL [unit]
- **WHEN** the same frame answers `E_NOTFOUND` at `http://localhost:4173/` and answers at `http://localhost:4173/moved`
- **THEN** the pane's frame is `http://localhost:4173/moved` and the frame is not marked gone

#### Scenario: Moved frame in DevTools [e2e]
- **WHEN** the cross-origin iframe on `frames.html` calls `pushState` to `/moved` before the panel lists the frames, and on `frames-v1.html` the same
- **THEN** the tree has the frame row "iframe <host>/moved", no "(cannot inspect)" row, and its component tree can be selected

#### Scenario: Elements pane after pushState in Chrome [e2e]
- **WHEN** `iframe-apps-devtools` "Elements pane in a same-origin iframe" runs 30 times on `frames.html`, the only fixture page with a same-origin iframe
- **THEN** it passes 30 of 30, and the Elements pane shows the component whichever URL DevTools tracks the frame at

### Requirement: Gone frames are not listed
A frame that counts as gone SHALL be left out of the frame list while its probe fails, even when its document is still among the resources, and listed again once a probe finds it.

#### Scenario: Gone frame not listed [unit]
- **WHEN** `http://localhost:4174/` counts as gone and its document is still among the resources
- **THEN** the frames are listed without it, and with it again once its probe succeeds
