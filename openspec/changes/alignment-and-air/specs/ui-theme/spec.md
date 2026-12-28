## MODIFIED Requirements

### Requirement: Marks and lines in forced colours
With forced colours disabled buttons SHALL use the system's grey; dots, dividers and progress lines SHALL take a system colour; bars that show waiting SHALL keep their hatching; marked letters of a search SHALL stay readable; and an invalid pattern SHALL draw the outline of its search row dashed and any other invalid field its own.

#### Scenario: Backgrounds that carry a meaning [unit]
- **WHEN** the stylesheets are read
- **THEN** every token used alone as the background of a dot, a line or a bar has a system colour in forced colours, or its stylesheet has a forced-colours rule
