## ADDED Requirements

### Requirement: Measurement reads the tree on change
While a startup is measured, the panel SHALL read the component tree of the page only after the tree or an activation changed since the last read. The end of the measurement SHALL NOT come later than with repeated reads.

#### Scenario: Quiet page [unit]
- **WHEN** the page reports no change for 3 seconds while a measurement runs
- **THEN** the tree is read once

#### Scenario: Activation ends [unit]
- **WHEN** only the end of the measured component's activation is pushed
- **THEN** the measurement ends by itself

### Requirement: After Stop
After Stop the progress line SHALL stay, its button disabled, until the page has answered; then the result or the message SHALL take its place.

#### Scenario: Slow answer [unit]
- **WHEN** Stop is pressed and the page answers after a second
- **THEN** the progress line is shown until then and no empty moment lies between

### Requirement: One bar colour
All bars of the startup time line SHALL have one colour. Own time, the rest and waiting SHALL be told apart by strength and pattern, and in words in the row's title.

#### Scenario: Steps and children [unit]
- **WHEN** a startup has a constructor, a hook and children
- **THEN** their bars use the same colour token
