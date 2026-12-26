## ADDED Requirements

### Requirement: Activity with a later slow event
The trigger text of an activity that an event started SHALL be followed by " and more" when an event after its first one caused a long frame in it, in the Activities list, its accessible name and everywhere else the activity is named.

#### Scenario: Later slow click [unit]
- **WHEN** an activity starts with "click → increment()" and a second click in it causes a 301 ms frame
- **THEN** its option reads "click → increment() and more"

#### Scenario: Later quick click [unit]
- **WHEN** the second click causes no long frame
- **THEN** its option reads "click → increment()"

## MODIFIED Requirements

### Requirement: One longest script format
The longest script SHALL never get the name of another event's handler. When Chrome names it after an element handler (`.on<event>`), a slow interaction SHALL print "Longest script: <handler> (<ms>)" only when its own event opened the activity, and otherwise no such line. A long frame SHALL print "<type> on <target> (<ms>)" of the slow interaction of that event that it handled, else Chrome's name. A Long frames line SHALL have the blocking time and the file in its title.

#### Scenario: Second click [unit]
- **WHEN** an activity starts with "click → increment()" and a click on `button "Slow click"` 60 ms later causes a frame whose longest script is `BUTTON.onclick` (301 ms)
- **THEN** the frame reads `click on button "Slow click" (301 ms)`, the interaction has no "Longest script" line, and "increment" stands in neither

#### Scenario: Aurelia trigger [unit]
- **WHEN** the activity "click → slowClick()" began right after the interaction's first listener ran
- **THEN** its line reads "Longest script: click → slowClick() (300 ms)"

#### Scenario: No interaction [unit]
- **WHEN** no slow interaction covers a frame whose longest script is `BUTTON.onclick`
- **THEN** it reads `BUTTON.onclick (301 ms)`

#### Scenario: Two interactions in one frame [unit]
- **WHEN** a frame handled two slow interactions
- **THEN** it reads as the one whose listeners worked longer

#### Scenario: Listener of the page [unit]
- **WHEN** the script is `BUTTON.onclick` with a file, so no handler Aurelia bound
- **THEN** the interaction names no Aurelia handler

### Requirement: Slow interaction detail
Selecting an interaction row SHALL show in "Selected row": "<type> on <target> in <component>" (" in <component>" only with an owner); "<total> ms: input delay <a> ms, processing <b> ms, presentation <c> ms"; "Longest script: <name> (<ms> ms)" as "One longest script format" says; "Updated: <names>" with the components updated or activated in the activity from the interaction's start on.

#### Scenario: Lines [unit]
- **WHEN** the interaction `click` on `button "Slow click"` owned by `app`, 312 ms (4, 300, 8), script `slowClick` in `http://localhost:4173/src/app.ts` 298 ms, overlapping an activity that updated `app` once and `counter` twice, is selected
- **THEN** the lines read exactly `click on button "Slow click" in app`, `312 ms: input delay 4 ms, processing 300 ms, presentation 8 ms`, `Longest script: slowClick (298 ms)` and `Updated: app, counter (2 times)`

#### Scenario: Loaded profile [unit]
- **WHEN** the profile was loaded from a file
- **THEN** "Select in Components" and "Open in Sources" are disabled with the title "Not available for a loaded profile" and "Show activity" works

#### Scenario: Earlier updates left out [unit]
- **WHEN** `counter` updated 60 ms before the interaction began and `app` after it, in the same activity
- **THEN** the line reads `Updated: app`

### Requirement: Slow interaction actions
The selected interaction SHALL offer "Show activity" (selects the activity that ran at the interaction's start, else the first one after it that overlaps), "Select in Components" (with an owner), "Open in Sources" and "Open in editor" (with a script URL; both open the script's line).

#### Scenario: Show activity [unit]
- **WHEN** the user presses "Show activity"
- **THEN** the activity overlapping the interaction is the selected Activities option
