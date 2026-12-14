## ADDED Requirements

### Requirement: Latest tree read wins
The Components tab SHALL apply only the answer of the latest tree read it started; an answer that arrives after a later read started SHALL be dropped. A new frame list SHALL start a tree read only when the listed frame rows change, so a page without iframes reads its tree only on tree changes and the navigation retries.

#### Scenario: Earlier answer arrives last [unit]
- **GIVEN** a reload restore of the second `user-card` is running
- **WHEN** a tree read with only the first `user-card` answers after a later read with both, which finished the restore
- **THEN** the second `user-card` row stays `aria-selected="true"`

#### Scenario: Top frame entry changes [unit]
- **WHEN** the frame list of a page without iframes changes only in the top frame's title or app count
- **THEN** no tree read starts and no pending tree read is moved earlier

#### Scenario: Reload in Chrome, repeated [e2e]
- **WHEN** `keep-selection-devtools` "a reload keeps the second user-card selected" runs 30 times on each fixture
- **THEN** it passes 30 of 30

### Requirement: Click on the previous page's tree
From a new document until the first tree of that document is applied, a row click SHALL replace the reload restore's path with the clicked row's path instead of ending the restore, and the first new tree with that path SHALL select it as the reload restore does ("Selected <name> again after the page reloaded."). A click on a row of the new tree SHALL end the restore.

#### Scenario: Click before the new tree [unit]
- **GIVEN** the page reloaded and the tree still shows the previous document's rows
- **WHEN** the user clicks the `user-card` row and the new tree arrives with new ids
- **THEN** the new `user-card` row is `aria-selected="true"` and no reload note is shown

#### Scenario: First click after a navigation in Chrome [e2e]
- **WHEN** `site-access-devtools` clicks the component row once right after the navigation, 16 times
- **THEN** the inspector shows that component each time
