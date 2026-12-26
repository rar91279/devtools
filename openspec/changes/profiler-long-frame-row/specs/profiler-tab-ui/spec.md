## ADDED Requirements

### Requirement: Long frame row
Each long frame of the shown activity SHALL be a row of the Waterfall, before the spans, longest first, named "Long frame · <handler>" when the handler is certain and "Long frame" otherwise, with its duration. The time axis SHALL hold it. After Stop it SHALL be selected when it is the longest row.

#### Scenario: Slow click [e2e]
- **WHEN** the user records one click on Slow click and presses Stop, on either fixture
- **THEN** the first row reads "Long frame · click → slowClick()", is selected, has the widest bar, and the details name the script with its time

#### Scenario: No sure name [unit]
- **WHEN** the frame's handler is not certain
- **THEN** the row reads "Long frame" and the details name what is known

#### Scenario: No long frame [unit]
- **WHEN** the activity has none
- **THEN** the Waterfall has no such row and the selection after Stop is as before

### Requirement: Long frame details
The details of a long frame SHALL read "Longest script: <name> (<ms> ms)" with Open in Sources and Open in editor when the script has a file, or "no script attribution", with the blocking time and the file in the title. The details of other rows SHALL NOT list long frames.

#### Scenario: No script attribution [unit]
- **WHEN** a frame has no script
- **THEN** its details read "no script attribution" and have no open actions

#### Scenario: Other rows [unit]
- **WHEN** the row of `app` is selected in an activity with a long frame
- **THEN** its details have no "Long frames" group

## MODIFIED Requirements

### Requirement: One longest script format
The longest script SHALL be named without ever taking another event's handler. When Chrome names it after an element handler (`.on<event>`), it SHALL read "Longest script: <handler> (<ms>)" only when the first listener of the slow interaction that covers it ran when the activity started. Otherwise a slow interaction SHALL have no such line, and a long frame SHALL name "<type> on <target>" of that interaction, or Chrome's name without one.

#### Scenario: Second click [unit]
- **WHEN** an activity starts with "click → increment()" and a click on `button "Slow click"` 60 ms later causes a frame whose longest script is `BUTTON.onclick` (301 ms)
- **THEN** the frame reads `click on button "Slow click" (301 ms)`, the interaction has no "Longest script" line, and "increment" stands in neither

#### Scenario: Aurelia trigger [unit]
- **WHEN** the interaction's first listener ran when the activity "click → slowClick()" started
- **THEN** its line and the frame's read "Longest script: click → slowClick() (300 ms)"

#### Scenario: No interaction [unit]
- **WHEN** no slow interaction covers a frame whose longest script is `BUTTON.onclick`
- **THEN** it reads `BUTTON.onclick (301 ms)`

#### Scenario: Two interactions in one frame [unit]
- **WHEN** a frame handled two slow interactions
- **THEN** it reads as the one whose listeners worked longer

#### Scenario: Listener of the page [unit]
- **WHEN** the script is `BUTTON.onclick` with a file, so no handler Aurelia bound
- **THEN** the interaction names no Aurelia handler

### Requirement: Activities list
After a recording the tab SHALL show a `role=listbox` "Activities" with one option per activity in time order, named "<trigger text>, <ms> ms" (plus ", cut at 30 s" when cut, and ", longest frame <ms> ms" when a long frame outlasts the activity), and a last option "Other requests (<n>)" when there are other requests. After Stop the activity with the longest time, its own or its longest frame, SHALL be selected. Up, Down, Home and End SHALL move the selection.

#### Scenario: Longest selected [unit]
- **WHEN** a profile with activities of 9, 412 and 30 ms is shown
- **THEN** "Navigation to /users/1, 412 ms" is selected

#### Scenario: Short activity with a long frame [unit]
- **WHEN** one activity lasts 40 ms and another 0.5 ms with a 302 ms frame
- **THEN** the second is selected after Stop

## REMOVED Requirements

### Requirement: Long frames in the activity detail
**Reason**: The long frame is a row of the Waterfall now.
**Migration**: See "Long frame row".
