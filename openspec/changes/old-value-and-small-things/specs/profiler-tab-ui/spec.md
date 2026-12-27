## MODIFIED Requirements

### Requirement: Bindings in the update detail
The detail of a selected update row SHALL list the component's bindings under its summary line, one line each as "<expression> in <target> · <count> times · <ms> ms" ("1 time" for one) (without " in <target>" when the target is unknown), and an "and N more" line when some were left out.

#### Scenario: Binding lines [unit]
- **WHEN** an update row with the bindings `user.name` (textContent, 120 updates, 4.2 ms) and 2 left out is selected
- **THEN** the detail shows a line with `user.name`, textContent, "120 times" and 4.2 ms, and a last line "and 2 more"

#### Scenario: Counter bindings [e2e]
- **WHEN** on the v2 fixture the user records one counter click and selects the counter's update row
- **THEN** the detail lists the binding `value in text` with "1 time"

#### Scenario: Aurelia 1 counter bindings [e2e]
- **WHEN** the same is done on the v1 fixture
- **THEN** the detail lists the counter's binding `value in text` with its expression
