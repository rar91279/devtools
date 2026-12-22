## ADDED Requirements

### Requirement: Template rows of the selected element
When the inspector shows a component because an element inside it was selected in the Elements panel, the Template section's binding rows that target that element SHALL come first, keep their relative order, and carry the selected-row tint (the binding-kind stripe stays) with the title "Binds <label>, the selected element" on the target. Other selections SHALL show the Template section as before. This SHALL hold in the Elements pane and in the panel inspector. Aurelia 1 and Aurelia 2.

#### Scenario: Marked rows first [unit]
- **GIVEN** `counter`'s Template lists four bindings and the selection result names `binding-2` and `binding-3`
- **WHEN** the Template section renders
- **THEN** `binding-2` and `binding-3` come first with the tint and title, followed by the others in their order

#### Scenario: Selected from the tree [unit]
- **WHEN** `counter` is selected from the Components tree
- **THEN** no Template row is marked and the order is unchanged

#### Scenario: Binding inside a view [unit]
- **GIVEN** the selected element's `click.trigger` sits in a rendered `if` view
- **WHEN** the Template section renders
- **THEN** no row is marked for it, since the view's bindings are not Template rows; the note still names it
