## ADDED Requirements

### Requirement: Repeat context of an element inside a repeat view
On Aurelia 2, when the Elements selection is an element inside a repeat view with no binding that targets it, Repeat context SHALL show the item of the innermost repeat or `with` view that holds the element, looked up from the nearest custom element above it, the same view Scope chain starts from; a binding that targets the element SHALL keep deciding the item first. On Aurelia 1 the item found through the owning view SHALL include its item local, not only `$index` and the other repeat values.

#### Scenario: Element without bindings in a repeat [unit]
- **WHEN** the selected node is a `div` in the second view of `repeat.for="team of teams"` with no binding of its own and no custom element between it and the repeat
- **THEN** the override context has `team` (the second team) and `$index` 1

#### Scenario: Bound element keeps the binding's scope [unit]
- **WHEN** the selected node is the target of a binding in a repeat view
- **THEN** the result is the binding's scope item, as before

#### Scenario: Repeat inside a child element [unit]
- **WHEN** the selected node is in a repeat inside a child custom element that itself sits in an outer repeat
- **THEN** the item is the child's inner repeat item, not the outer one

#### Scenario: Outside any repeat [unit]
- **WHEN** the selected node is in no repeat or `with` view
- **THEN** no item is returned

#### Scenario: Elements pane on the scopes page [e2e]
- **WHEN** on the v2 fixture with `?scopes` the user selects the second `div.team` in the Elements panel
- **THEN** the Aurelia pane's Repeat context shows `team` with the second team's name and `$index` 1

#### Scenario: Aurelia 1 element names the item [unit]
- **WHEN** on Aurelia 1 the selected node is an `li` in the second view of `repeat.for="message of messages"`, found through its owning view
- **THEN** Repeat context has `message` next to `$index` 1
