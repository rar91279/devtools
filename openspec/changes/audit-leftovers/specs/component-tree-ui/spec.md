## ADDED Requirements

### Requirement: Known parents stay bounded
The Components tab SHALL remember parents only for the components of the current tree and for the ancestor chain of the selected component, and SHALL forget all of them when the page navigates. "Component was detached" and "Select parent" SHALL work as before.

#### Scenario: Old components are forgotten [unit]
- **WHEN** 50 trees each with 100 new component ids are applied and none of them is selected
- **THEN** the tab knows at most the parents of the last tree

#### Scenario: Detached selection keeps its chain [unit]
- **GIVEN** `user-detail` under `app` is selected
- **WHEN** a tree without `user-detail` is applied and the user activates "Select parent"
- **THEN** `app` is selected

#### Scenario: Navigation [unit]
- **WHEN** the page navigates
- **THEN** no parent of the old page is known and an `aui-3` of the new page is never reported as detached because of the old page
