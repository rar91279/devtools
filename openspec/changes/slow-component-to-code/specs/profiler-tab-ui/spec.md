## ADDED Requirements

### Requirement: Component behind a long frame
When one component took at least half of a long frame, its detail SHALL read "Most time in: <component>, <time> in <n> instances", and the name SHALL open Ranked with that row selected. With "By instance" a single instance that took half SHALL be named without a count; several together SHALL be named as a component, whose link turns "By component" on. Joined updates SHALL count only when the frame held every event of the activity. Otherwise the line SHALL be absent.

#### Scenario: One component [unit]
- **WHEN** 30 `price-tag` take 149 ms of a long frame of 160 ms
- **THEN** the line reads "Most time in: price-tag, 149 ms in 30 instances" and the name selects its row in Ranked

#### Scenario: Shared time [unit]
- **WHEN** no component took half of the frame
- **THEN** there is no such line

#### Scenario: Joined updates of a longer activity [unit]
- **WHEN** a component updated several times in an activity that goes on after the frame
- **THEN** these updates do not make the line

#### Scenario: Slow method in a longer activity [unit]
- **WHEN** `binding()` takes 100 ms of a frame of 120 ms, sets state, and its component goes on updating after the frame
- **THEN** the line names the component with the whole time of `binding()`, however long the updates took

#### Scenario: Request after a slow click [unit]
- **WHEN** 200 joined updates of `big-list` ran in the frame of a click and a request of it ends after the frame
- **THEN** the frame still names `big-list` as "Most time in"

### Requirement: From a ranked component to its code
The detail of a Ranked row SHALL read "Slowest step: <method>(), <time> in <n> calls" when one lifecycle method took at least half of its own time, and SHALL offer Sources and Editor for that method, else for the class. A constructor SHALL open the class. A row by component SHALL open an instance that is still on the page when there is one. "Average update" SHALL be left out when updates are less than a tenth of the total.

#### Scenario: Slow binding [unit]
- **WHEN** `price-tag` spent 147 of 149 ms in 30 calls of `binding()`
- **THEN** the detail names `binding()`, has no Average update, and Sources asks for that method

#### Scenario: Updates after the slow method [unit]
- **WHEN** the first of several updates of a component ran in its `binding()` and the others later in the same activity
- **THEN** the later updates take no time from `binding()` in "Slowest step"

#### Scenario: No single step [unit]
- **WHEN** no method took half of the time
- **THEN** the line is absent and Sources opens the class

#### Scenario: Code in Chrome [e2e]
- **WHEN** a slow component is recorded and Sources is pressed in its Ranked detail, on both fixtures
- **THEN** Sources shows the file of the component

## MODIFIED Requirements

### Requirement: Show in Timeline from the Profiler
A selected activity and a selected navigation row SHALL offer a text button "Show in Timeline" (`aria-label` "Show <name> in Timeline") that switches to the Timeline at `timeOrigin + start`, selecting the row nearest to that time. When the Timeline has no row within a second of it, the button SHALL be hidden. For a loaded profile it SHALL stay, disabled.

#### Scenario: Navigation row [unit]
- **WHEN** the user selects the row "Navigation to /users/1" and presses "Show in Timeline"
- **THEN** the panel shows the Timeline at that navigation's start time

#### Scenario: Nothing in the Timeline [unit]
- **WHEN** the Timeline holds no row within a second of that time
- **THEN** the button is not shown
