## ADDED Requirements

### Requirement: Framework words
Shown words SHALL name things as the framework does: "template controller", "Registration" for the Services registration kind, "in inject", "DOM event" for handled DOM events, "Details" for the Timeline detail, "Name" for its title column, "attach" and "detach" for Aurelia 1 spans, and "property", "attribute" and "text" for binding kinds and "property" and "method" for Evaluate completions. Stored data, ids and file formats SHALL keep their names, so saved files and column settings still load.

#### Scenario: Template controller [unit]
- **WHEN** the selected node is an `if` template controller
- **THEN** the inspector's kind label reads "template controller"

#### Scenario: Services column [unit]
- **WHEN** the Services registration list is shown
- **THEN** the header reads "Service", "Registration", "Created" and no element reads "Lifetime"

#### Scenario: Timeline words [unit]
- **WHEN** a click row is selected on the Timeline
- **THEN** its type reads "DOM event", the layer chip reads "DOM events" and the detail region is named "Details"

#### Scenario: Aurelia 1 attach [unit]
- **WHEN** an Aurelia 1 profile has an `activate` span for `user-card`
- **THEN** its row reads "user-card attach"
