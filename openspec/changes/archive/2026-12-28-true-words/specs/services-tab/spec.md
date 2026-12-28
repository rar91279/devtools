## ADDED Requirements

### Requirement: Container and origin in plain words
The link in "Found in" that selects a container SHALL have the title "Select <container>" with its name once. The Origin of a resource row SHALL read "Resource" in the list and in the detail, not a cut word.

#### Scenario: Root container [unit]
- **WHEN** a filter matches only in the root container
- **THEN** the title of its link is "Select Root container"

#### Scenario: Resource shown from Resources [unit]
- **WHEN** Show in Services in the Resources tab leads to a resource
- **THEN** its Origin reads "Resource" in the row and in the Registration section
