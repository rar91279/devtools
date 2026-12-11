## ADDED Requirements

### Requirement: Frames found at their current URL
When the page has two or more documents, frame discovery SHALL ask the inspected tab's frames once for their current URL, where only frames with a detected Aurelia app answer, SHALL wait at most 150 ms for the answers of that tab, and SHALL probe the reported URLs as candidates too. A cross-origin frame that moved after it loaded SHALL be listed once, inspectable and labelled by its current host and path. Pages with one document SHALL send no request.

#### Scenario: Moved cross-origin frame [unit]
- **GIVEN** the document `http://localhost:4174/` fails its probe
- **WHEN** a frame of the inspected tab reports `http://localhost:4174/moved` and that probe passes
- **THEN** the list holds one inspectable frame labelled `localhost:4174/moved` and no "(cannot inspect)" row

#### Scenario: Other tab [unit]
- **WHEN** a report comes from another tab
- **THEN** it is ignored

#### Scenario: No Aurelia, no answer [unit]
- **WHEN** a frame's content script receives the request and no Aurelia version was detected in that frame
- **THEN** it sends no report

#### Scenario: Moved frame in DevTools [e2e]
- **WHEN** the cross-origin iframe on `frames.html` calls `pushState` to another path before DevTools opens, and on `frames-v1.html` the same
- **THEN** the Frame select lists that frame at its new path and choosing it shows its component tree
