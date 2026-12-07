## MODIFIED Requirements

### Requirement: DI section shows why it is empty
The DI section SHALL replace the generic "No dependency information available." with one of two messages: "No dependencies." when the lookup worked and found none, and "Not available for this build." when the registration map could not be found. Aurelia 1 components SHALL show their dependencies like Aurelia 2 ones. The section SHALL never be hidden silently.

#### Scenario: Each reason maps to its copy
- **WHEN** the DI data reason is none or `build`
- **THEN** the section text is "No dependencies." or "Not available for this build." respectively

#### Scenario: Old copy removed
- **WHEN** the sidebar template and `src` are searched
- **THEN** "No dependency information available." and "Not available for Aurelia 1." do not appear
