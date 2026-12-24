## ADDED Requirements

### Requirement: Measurement reads the tree on change
While a startup is measured, the panel SHALL read the component tree of the page only after the tree or an activation changed since the last read, and once more to confirm that the measured component is attached. It SHALL keep reading while the page cannot push a change. A push SHALL NOT move the end of the measurement by more than one of these reads.

#### Scenario: Quiet page [unit]
- **WHEN** the measured component is not there and the page reports no change for 3 seconds
- **THEN** the tree is read once

#### Scenario: No push to come [unit]
- **WHEN** the panel is hidden, or an activation runs whose start the page did not see or has not reported yet
- **THEN** the tree is read every 600 ms

#### Scenario: Long activation reported late [unit]
- **WHEN** the component is in the first read and the next read shows it still activating
- **THEN** the measurement goes on

#### Scenario: Activation ends [unit]
- **WHEN** only the end of the measured component's activation is pushed
- **THEN** the measurement ends by itself

### Requirement: After Stop
After Stop the progress line SHALL stay, its button disabled, until the page has answered; then the result or the message SHALL take its place. An answer that comes after the page was left or another row was picked SHALL be dropped and SHALL NOT move the selection.

#### Scenario: Slow answer [unit]
- **WHEN** Stop is pressed and the page answers after a second
- **THEN** the progress line is shown until then and no empty moment lies between

#### Scenario: Row picked before the result [unit]
- **WHEN** another row is picked while the tree is read for the result
- **THEN** that row stays selected and no result shows

### Requirement: One bar colour
All bars of the startup time line SHALL have one colour. Own time, the rest and waiting SHALL be told apart by strength and pattern, and in words in the row's title.

#### Scenario: Steps and children [unit]
- **WHEN** a startup has a constructor, a hook and children
- **THEN** their bars use the same colour token
