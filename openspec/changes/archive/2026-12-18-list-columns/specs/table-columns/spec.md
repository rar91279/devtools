## ADDED Requirements

### Requirement: List columns
The Store log, Messaging messages, Messaging subscribers and Router history lists SHALL have a header row with a label, a resize handle and a Columns menu per the existing table-columns requirements, saved per table as `store`, `messaging-messages`, `messaging-subscribers` and `router-history`. Their main columns SHALL be Action, Message, Subscriber and Path. A width change SHALL NOT re-render rows or change a virtual row height. Aurelia 1 and Aurelia 2.

#### Scenario: Store header [unit]
- **WHEN** the Store tab shows a log
- **THEN** the header reads #, Action, Changes and Time, and the Columns menu shows Action checked and disabled

#### Scenario: Hide a Messaging column [unit]
- **WHEN** the user unchecks Preview in the Messaging messages Columns menu
- **THEN** the Preview header and cells are hidden and the saved value for `messaging-messages` hides `preview`

#### Scenario: Router history width [unit]
- **WHEN** the user presses ArrowRight on the Router history Kind handle
- **THEN** the history container's `--col-kind` grows by one step and no row re-renders

#### Scenario: Lists in Chrome [e2e]
- **WHEN** the user drags a column edge and hides a column in Store, Messaging and Router history on both fixtures, then closes and reopens DevTools
- **THEN** the widths and hidden columns are kept and "Reset columns" restores them

### Requirement: Resources columns
The Resources tree SHALL have a header row with a Name column (main) and an "On page" column showing the count, whose edge sets how much room Name gets and which can be hidden, saved as `resources`; the Components tree SHALL look and behave as before.

#### Scenario: Hide On page [unit]
- **WHEN** the user unchecks On page in the Resources Columns menu
- **THEN** no count shows in the Resources tree and the Components tree is unchanged
