## MODIFIED Requirements

### Requirement: Used in
The resource detail SHALL show the section "Used in", listing the rendered components whose templates use the resource, each as "<component> · <n> rendered" (value converters and binding behaviors "used <n> times"), a link to it in Components, at most 200 then "and n more". Its count slot SHALL show the component count, or "none" as in "Empty sections close with none". Its header SHALL carry the title "Counts cover what is rendered now. Hidden branches (if false, other routes) are not counted."

#### Scenario: Value converter [e2e]
- **WHEN** the user selects a value converter used by one fixture component and picks that component under Used in
- **THEN** Components selects that component

#### Scenario: Not rendered [unit]
- **WHEN** a resource has no use in the rendered tree
- **THEN** the Used in header shows "none", the section has no body and no text says "unused"
