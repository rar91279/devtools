## ADDED Requirements

### Requirement: Failed activation keeps its row
A component shown after the panel opened SHALL get its Components row within one tree refresh even when one of its activation hooks throws, as it does when it is already shown when the panel opens. The Components tab SHALL read the tree once more when a pushed error names a component that has no row.

#### Scenario: Error for a component without a row [unit]
- **WHEN** a pushed error names a component id the tree does not hold
- **THEN** the tab reads the tree once after the tree-changed debounce; an error for a shown component reads nothing

#### Scenario: Widget broken after the panel opened [e2e]
- **WHEN** Break widget is checked as soon as the panel app runs, in each of 25 fresh panels on the v2 fixture (Throw in attached in 5 on the v1 fixture)
- **THEN** every panel shows the component's row with its error badge within 3 s of the tree showing
