## ADDED Requirements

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
