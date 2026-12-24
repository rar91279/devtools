## MODIFIED Requirements

### Requirement: DI section shows why it is empty
The DI section SHALL say "Not available for this build." when the registration map could not be found. When the lookup worked and found no declared or held service, the section SHALL NOT be shown (component-inspector "Empty Dependency injection"). Aurelia 1 components SHALL show their dependencies like Aurelia 2 ones.

#### Scenario: Unsupported build [unit]
- **WHEN** the DI data reason is `build`
- **THEN** the section text is "Not available for this build."

#### Scenario: Old copy removed
- **WHEN** the sidebar template and `src` are searched
- **THEN** "No dependency information available.", "Injects no services." and "Not available for Aurelia 1." do not appear
