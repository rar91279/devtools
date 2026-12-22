## MODIFIED Requirements

### Requirement: Template rows of the selected element
When the inspector shows a component because an element inside it was selected in the Elements panel, the Template section's binding rows that target that element SHALL come first in their relative order with an accent edge, no selection fill (the kind stripe stays), with the title "Binds <label>, the selected element" on the target. Other selections SHALL leave the section as before. Elements pane and panel; Aurelia 1 and 2.

#### Scenario: Marked rows first [unit]
- **GIVEN** `counter`'s Template lists four bindings and the selection result names `binding-2` and `binding-3`
- **WHEN** the Template section renders
- **THEN** `binding-2` and `binding-3` come first with the accent edge, the title and the `aria-description`, followed by the others in their order, and no row has the selection fill

#### Scenario: Selected from the tree [unit]
- **WHEN** `counter` is selected from the Components tree
- **THEN** no Template row is marked and the order is unchanged

#### Scenario: Binding inside a view [unit]
- **GIVEN** the selected element's `click.trigger` sits in a rendered `if` view
- **WHEN** the Template section renders
- **THEN** no row is marked for it, since the view's bindings are not Template rows; the note still names it

## ADDED Requirements

### Requirement: Selected element rows are announced
A Template row marked for the selected element SHALL carry "Binds <label>, the selected element" as its binding head's accessible description.

#### Scenario: Description [unit]
- **WHEN** `binding-2` is marked for the selected `button`
- **THEN** its `.binding-head` has `aria-description` "Binds button, the selected element"
