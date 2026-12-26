## ADDED Requirements

### Requirement: Dispatched by framework code
When the stack of an action has no app frame, all its frames SHALL fold behind one button that reads "a template binding or other framework code" with the title "Record the Timeline to see the event that caused it."; expanding it SHALL list the frames. Other tabs keep "N framework frames".

#### Scenario: Dispatch from a template [unit]
- **WHEN** a stack has two framework frames and no app frame
- **THEN** the button has that text and title, and expanding it lists the two frames

### Requirement: Jump hint on the row
A row whose state the page can jump to SHALL have the title "Double-click or press Enter to jump to this state". The title of its label SHALL end with the same words. The current row, rows whose state was not kept, rows from before a reload and rows without time travel SHALL NOT have it.

#### Scenario: Earlier action [unit]
- **WHEN** the page is at row 3 of 3 with time travel on
- **THEN** rows 1 and 2 have the title and row 3 has not

#### Scenario: Enter [unit]
- **WHEN** row 1 has focus and the user presses Enter
- **THEN** the page holds the state of row 1
