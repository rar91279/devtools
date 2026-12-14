## MODIFIED Requirements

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
