## ADDED Requirements

### Requirement: Box for an element value
The hook SHALL draw the overlay box for an element value by its debug value id, with the label `tag#id`, else `tag.firstClass`, else `tag`, and SHALL clear the overlay and answer false for a non-element, a detached node, an unknown id or null.

#### Scenario: Element id [unit]
- **WHEN** `highlightValue` is called with the id of a connected `<div id="panel">`
- **THEN** one box covers it with the label `div#panel` and the call answers true

#### Scenario: Text node [unit]
- **WHEN** it is called with the id of a text node
- **THEN** the overlay is cleared and the call answers false
