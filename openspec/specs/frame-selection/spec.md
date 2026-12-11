# frame-selection Specification

## Purpose

Inspecting Aurelia apps inside iframes: discovering frames with apps, the Frame select of the panel, switching the inspected frame, per-frame hook install and streaming, a frame that goes away, and the Elements sidebar following the selected element into its frame.

## Requirements

### Requirement: Frames with Aurelia apps are discovered
The debug host SHALL list the page's documents from `chrome.devtools.inspectedWindow.getResources()`, add the current URLs of the top frame's same-origin child frames and the selected frame's current URL, and probe each candidate once per discovery run with an eval in that frame that reads the pre-hook's `apps`. A failed probe of a frame with the top frame's origin SHALL be dropped, because the top frame already reported that frame's current URL.

#### Scenario: Two iframes found
- **WHEN** the panel opens on the v2 fixture's `frames.html`
- **THEN** the Frame select lists "Top frame (no Aurelia)", the same-origin iframe and the cross-origin iframe, each iframe with its Aurelia 2 app

#### Scenario: No iframes [unit]
- **WHEN** the page has no iframe documents
- **THEN** no probe runs and no Frame select is rendered

### Requirement: Discovery runs on events only
While the panel is shown, discovery SHALL run when the panel is attached or shown, on navigation, on new document resources (debounced 300 ms), when the Frame select gets focus and after the selected frame is gone, and never on a timer.

#### Scenario: Hidden panel [unit]
- **WHEN** a document resource is added while the panel is hidden
- **THEN** no discovery runs until the panel is shown again

### Requirement: Frame select
The panel toolbar SHALL show a select labelled "Frame" with the title "Choose which frame's Aurelia app to inspect", before the picker, only when at least one iframe has an Aurelia app. Its first option SHALL be "Top frame" ("Top frame (no Aurelia)" when the top frame has no app), followed by one option per Aurelia iframe labelled with host and path and titled with the full URL. Frames that cannot be evaluated SHALL be disabled options with the suffix " (cannot inspect)".

#### Scenario: Options [unit]
- **WHEN** the top frame has no app, `http://localhost:4173/` in an iframe has an app and `http://localhost:4174/` cannot be evaluated
- **THEN** the options are "Top frame (no Aurelia)", "localhost:4173/" and the disabled "localhost:4174/ (cannot inspect)"

### Requirement: Frame select in narrow layouts
Below a 400 px container width the Frame select SHALL be at most 120 px wide and cut long labels with an ellipsis.

#### Scenario: Narrow panel
- **WHEN** the panel is 360 px wide
- **THEN** the select is at most 120 px wide and the toolbar does not overflow

### Requirement: Switching frames
Choosing a frame SHALL make every eval of the panel target that frame through `inspectedWindow.eval(..., { frameURL })`, ask the DevTools page to install the hook there (`au-devtools:frame` with the surface), mount every tab again, re-read the detection state of that frame and announce "Inspecting <option label>.".

#### Scenario: Inspect the iframe app
- **WHEN** the user chooses the same-origin iframe on `frames.html`
- **THEN** the Components tree shows that app, selecting `counter` fills the inspector, editing `value` updates the iframe, and hovering its row highlights it inside the iframe

#### Scenario: Cross-origin iframe
- **WHEN** the user chooses the cross-origin iframe on `frames.html`
- **THEN** the hook is installed in that frame and its tree is shown

#### Scenario: Every eval carries the frame [unit]
- **WHEN** an iframe is selected and any debug host method evaluates in the page
- **THEN** `inspectedWindow.eval` receives `{ frameURL }` with the selected URL, and the class calls `inspectedWindow.eval` in one helper only

### Requirement: DevTools page follows the inspected frames
The DevTools page SHALL keep one frame per surface, stream and apply the stored hook settings (performance track, update highlighting) in the frames of the surfaces shown so far (the top frame when none was shown), and turn streaming and those settings off in a frame that no surface inspects any more. A top navigation SHALL reset both surfaces to the top frame.

#### Scenario: Panel moves to an iframe [unit]
- **WHEN** only the panel was shown and it selects `http://localhost:4173/`
- **THEN** the hook is installed there with streaming and the stored settings, and streaming and the settings are turned off in the top frame

### Requirement: Selected frame disappears
When an eval in the selected frame fails with `E_NOTFOUND`, or a discovery run no longer lists the selected frame with an app, the panel SHALL switch to the top frame, then announce "The selected frame is gone. Showing the top frame." and list the frames again. A navigation of the top page SHALL reset the selection to the top frame.

#### Scenario: Frame removed
- **WHEN** the selected cross-origin iframe is removed from `frames.html`
- **THEN** the announcement is made and the Frame select shows "Top frame (no Aurelia)" selected, without the removed frame

### Requirement: Elements sidebar follows the selected element's frame
The Elements sidebar pane SHALL evaluate in the frame of the element selected in Elements: it first asks the top frame for the document of `$0` (which covers same-origin iframes), and otherwise asks each other document whether it holds `$0`. When the frame changes, it SHALL ask the DevTools page to install the hook there and re-read the detection state. The panel SHALL not follow.

#### Scenario: Iframe element in the sidebar
- **WHEN** `$0` is the `counter` element inside the same-origin iframe, and later inside the cross-origin iframe
- **THEN** the sidebar shows `counter` each time, evaluated in that iframe

#### Scenario: Top-frame element [unit]
- **WHEN** `$0` belongs to the top frame
- **THEN** the sidebar evaluates without `frameURL` and sends no frame message

### Requirement: Frames found at their current URL
Frame discovery SHALL address each iframe by the URL its document loaded, where DevTools evaluates it even after `pushState`, and SHALL label and title it by the URL its probe reports, so a moved frame is listed once, inspectable, by its current host and path. The Elements pane SHALL name a same-origin iframe by its navigation entry's URL. Discovery SHALL send no message to the frames and add no wait.

#### Scenario: Moved frame label [unit]
- **GIVEN** the document `http://localhost:4174/` whose probe reports `http://localhost:4174/moved`
- **WHEN** the frames are listed
- **THEN** the frame has the URL `http://localhost:4174/`, the label `localhost:4174/moved` and the title `http://localhost:4174/moved`, and is inspectable

#### Scenario: Moved same-origin frame in the pane [unit]
- **WHEN** the selected element belongs to a same-origin iframe that loaded `http://localhost:4173/` and is now at `http://localhost:4173/moved`
- **THEN** the pane's frame is `http://localhost:4173/`

#### Scenario: Moved frame in DevTools [e2e]
- **WHEN** the cross-origin iframe on `frames.html` calls `pushState` to `/moved` before the panel lists the frames, and on `frames-v1.html` the same
- **THEN** the Frame select lists that frame as `<host>/moved`, no "(cannot inspect)" row, and choosing it shows its component tree
