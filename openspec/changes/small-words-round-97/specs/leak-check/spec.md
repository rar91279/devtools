## MODIFIED Requirements

### Requirement: Check guide
"Check for leaks" at the left end of the Memory toolbar SHALL replace the table with a three-step guide and disable Take snapshot, Clear and Check for leaks while the guide is shown. Step 1 SHALL offer "Start" and "Cancel", step 2 "Next" and "Cancel", step 3 "Check" and "Cancel". Focus SHALL move to each step heading and "Step <n> of 3" SHALL be announced.

#### Scenario: Steps [unit]
- **WHEN** the user presses "Check for leaks", "Start" and "Next"
- **THEN** step 3's text is shown, focus is on its heading and "Step 3 of 3" is announced

#### Scenario: Aurelia 1 [unit]
- **WHEN** the Memory tab renders for a shell reporting Aurelia 1
- **THEN** the "Check for leaks" button is shown
