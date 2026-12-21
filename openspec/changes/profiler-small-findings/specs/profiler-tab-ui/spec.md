## ADDED Requirements

### Requirement: Hook rows name their component
A hook or router-hook row SHALL read "<component> <hook>()" ("user-detail loading()") when its span has a component name, and "<hook>()" otherwise, in the Waterfall, Ranked, the detail and accessible names.

#### Scenario: Named hook [unit]
- **WHEN** a `hook` span has name `user-detail` and label `loading`
- **THEN** its row name is "user-detail loading()"

### Requirement: Longest frame on the activity row
An activity whose longest long frame lasts longer than the activity SHALL show "<ms> ms frame" in the warn colour after its time, and its accessible name and title SHALL end with ", longest frame <ms> ms". Other activities SHALL show no frame text.

#### Scenario: Short activity, long frame [unit]
- **WHEN** an activity lasts 0.5 ms and has a 302 ms long frame
- **THEN** its row shows "302 ms frame" and its accessible name ends with ", longest frame 302 ms"

#### Scenario: No frame text [unit]
- **WHEN** an activity lasts 400 ms and its longest frame is 302 ms
- **THEN** its row shows no frame text

### Requirement: One longest script format
The Long frames list and the slow interaction detail SHALL print "Longest script: <name> (<ms>)". When the script name is an element handler (it ends in `.on<event>`) and the activity was started by an Aurelia event, <name> SHALL be the activity's trigger text. A Long frames line SHALL read "<ms> ms frame · Longest script: …", with the blocking time and the file in its title.

#### Scenario: Aurelia trigger [unit]
- **WHEN** a frame's longest script is `BUTTON.onclick` (300 ms) in an activity started by "click → slowClick()"
- **THEN** the line reads "302 ms frame · Longest script: click → slowClick() (300 ms)"

### Requirement: Zoom out and Fit while zoomed at narrow width
At the narrow layout, Zoom out and Fit SHALL be shown only while the Waterfall is zoomed in; Zoom in SHALL always show.

#### Scenario: Narrow, not zoomed [e2e]
- **WHEN** the Profiler is narrow and the zoom is 1×
- **THEN** Zoom in is visible and Zoom out and Fit are not

### Requirement: Blank Compare component
A Differences row without a component SHALL leave its Component cell blank.

#### Scenario: Navigation row [unit]
- **WHEN** a compared step has no component name
- **THEN** its Component cell is empty
