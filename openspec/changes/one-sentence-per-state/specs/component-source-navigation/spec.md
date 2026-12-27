## MODIFIED Requirements

### Requirement: Navigation error texts
The texts for `false` SHALL be: Open "Could not open the component class in Sources. Reload the page with DevTools open and try again."; Reveal "This component is no longer on the page."; Scroll "This component has nothing rendered to scroll to.".

#### Scenario: False result shows an error
- **WHEN** the mocked eval returns `false` for Open in Sources
- **THEN** a `.notice-error` with `role=alert` contains "Could not open the component class in Sources. Reload the page with DevTools open and try again." and a link "Why?", and it is gone after selecting another component
