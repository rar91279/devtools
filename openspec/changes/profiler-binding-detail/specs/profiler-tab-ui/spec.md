## ADDED Requirements

### Requirement: Bindings in the update detail
The detail of a selected update row SHALL list the component's bindings under its summary line, one line each as "<expression> → <target> · <count>× · <ms> ms" (without " → <target>" when the target is unknown), and an "and N more" line when some were left out.

#### Scenario: Binding lines [unit]
- **WHEN** an update row with the bindings `user.name` (textContent, 120 updates, 4.2 ms) and 2 left out is selected
- **THEN** the detail shows a line with `user.name`, textContent, 120× and 4.2 ms, and a last line "and 2 more"

#### Scenario: Counter bindings [e2e]
- **WHEN** on the v2 fixture the user records one counter click and selects the counter's update row
- **THEN** the detail lists the binding `value → text` with 1×

#### Scenario: Aurelia 1 counter bindings [e2e]
- **WHEN** the same is done on the v1 fixture
- **THEN** the detail lists the counter's binding `value → text` with its expression

### Requirement: Profiler recording dot on the tab
While the Profiler records, the Profiler tab label SHALL show the recording dot the Timeline tab shows while it records, and each dot's title SHALL name its own tab.

#### Scenario: Dot title per tab [unit]
- **WHEN** the Profiler starts recording while the Timeline also records
- **THEN** both tabs show the dot, titled "Profiler is recording" and "Timeline is recording"

#### Scenario: Dot while recording [e2e]
- **WHEN** on the v2 fixture the user starts and then stops a Profiler recording
- **THEN** the Profiler tab shows the dot while recording and not after Stop
