## MODIFIED Requirements

### Requirement: One longest script format
The longest script SHALL never take another event's handler. An element handler (`.on<event>`) SHALL read "Longest script: <handler> (<ms>)" only by "Scripts named after their own handler" or, in a profile saved without handlers, when the slow interaction's own event opened the activity. Otherwise a slow interaction SHALL have no such line, and a long frame SHALL name "<type> on <target>" of the slow interaction of that event that it handled, or Chrome's name without one.

#### Scenario: Second click [unit]
- **WHEN** a profile was saved without handlers, an activity in it starts with "click → increment()" and a click on `button "Slow click"` 60 ms later causes a frame whose longest script is `BUTTON.onclick` (301 ms)
- **THEN** the frame reads `click on button "Slow click" (301 ms)`, the interaction has no "Longest script" line, and "increment" stands in neither

#### Scenario: Aurelia trigger [unit]
- **WHEN** a profile was saved without handlers and its activity "click → slowClick()" began right after the interaction's first listener ran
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

## ADDED Requirements

### Requirement: Scripts named after their own handler
When a profile has the start of an element handler's script and the handlers of the activity, exactly one handler that started inside the script SHALL name it in the long frame row, its details and the slow interaction. It SHALL be a handler of the same event, and the script SHALL have no file. When several started inside, or none, or a full list ended before the script did, no handler SHALL be named.

#### Scenario: Second click [e2e]
- **WHEN** the user clicks + and 60 ms later Slow click, on either fixture
- **THEN** the row reads "Long frame · click → slowClick()" and the interaction's line "Longest script: click → slowClick()" with its time

#### Scenario: Two clicks in one animation frame [unit]
- **WHEN** one frame ran `increment()` and then the longer `slowClick()`, each in its own script
- **THEN** the frame is named after `slowClick()`

#### Scenario: Two handlers in one script [unit]
- **WHEN** two recorded handlers started inside the script
- **THEN** neither is named

#### Scenario: Handler not listed [unit]
- **WHEN** an activity lists 100 handlers and the script ran after the last of them
- **THEN** none is named
