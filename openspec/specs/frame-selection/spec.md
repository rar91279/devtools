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
When an eval in a frame the panel reads fails with `E_NOTFOUND`, or a discovery run no longer lists that frame with an app, its frame row SHALL go and the panel SHALL stop reading it. If the selected component was inside it, the panel SHALL select the top frame's first component, move the other tabs back to the top frame and announce "The frame of the selected component is gone.". A navigation of the top page SHALL clear every frame row.

#### Scenario: Frame removed
- **WHEN** a component in the cross-origin iframe of `frames.html` is selected and that iframe is removed
- **THEN** the announcement is made, its frame row is gone and the "App in" label names the same-origin iframe, the remaining app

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
- **THEN** the pane's frame is `http://localhost:4173/moved`, the frame is not marked gone, and Open in Aurelia panel sends `frameUrl: 'http://localhost:4173/moved'`

#### Scenario: Moved frame in DevTools [e2e]
- **WHEN** the cross-origin iframe on `frames.html` calls `pushState` to `/moved` before the panel lists the frames, and on `frames-v1.html` the same
- **THEN** the tree has the frame row "iframe <host>/moved", no "(cannot inspect)" row, and its component tree can be selected

#### Scenario: Elements pane after pushState in Chrome [e2e]
- **WHEN** `iframe-apps-devtools` "Open in Aurelia panel in the Elements pane" runs 30 times on `frames.html`, the only fixture page with a same-origin iframe
- **THEN** it passes 30 of 30, and the Elements pane shows the component whichever URL DevTools tracks the frame at

### Requirement: Gone frames are not listed
A frame where an eval other than the discovery probe failed with `E_NOTFOUND` SHALL be left out of the frame list while its probe fails, even when its document is still among the resources, and listed again once a probe finds it.

#### Scenario: Gone frame not listed [unit]
- **WHEN** an eval in `http://localhost:4174/` failed with `E_NOTFOUND` and its document is still among the resources
- **THEN** the frames are listed without it, and with it again once its probe succeeds
