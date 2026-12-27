## ADDED Requirements

### Requirement: Not validated yet
While a controller has no validation result, its Errors section and the Validation section of the inspector SHALL read "Not validated yet.", and neither they nor the Errors column of the list SHALL show a count. "No errors." SHALL show only when there are results and all are valid. A run of a controller without a rule that always applies leaves no result, so there the Errors section SHALL read "No errors reported.".

#### Scenario: Fresh form [unit]
- **WHEN** the controller has rules and an empty list of results
- **THEN** the section reads "Not validated yet." and no 0 is shown

#### Scenario: Valid form [unit]
- **WHEN** every result is valid
- **THEN** the section reads "No errors."

#### Scenario: No rule that always applies [unit]
- **WHEN** the controller has no rules, or only rules with a condition, and an empty list of results
- **THEN** the section reads "No errors reported." and no 0 is shown

## MODIFIED Requirements

### Requirement: Cheap signal for changed errors
Once a second the shown tab SHALL ask the page whether the errors of the controllers it last read, or whether they have a result at all, differ from what it shows, and read again only when they do. The page SHALL answer with true or false only, without a walk through the app, and SHALL add nothing to the app's controllers.

#### Scenario: Unchanged errors [unit]
- **WHEN** a field is validated again with the same message, or an agent reads the forms
- **THEN** the page answers false, or as before the agent's read

#### Scenario: First valid result [unit]
- **WHEN** a controller without results is validated and every field is valid
- **THEN** the page answers true, and the section then reads "No errors."
