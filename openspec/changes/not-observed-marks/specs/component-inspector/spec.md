## ADDED Requirements

### Requirement: Not observed mark
A Bindables, Properties or Computed row whose property Aurelia does not observe SHALL show a dotted underline on its name and the title "Not observed: changing <name> does not update the view. Bind it directly, make it @observable, or @watch it. Reads inside a method called from the template are not tracked." An observed property SHALL look as before. Aurelia 1 and Aurelia 2.

#### Scenario: Not observed field [unit]
- **GIVEN** a v2 bindable with no subscribed observer
- **WHEN** its row is rendered
- **THEN** the name has the dotted mark and the not-observed title, and the row's value, edit and watch controls are unchanged

#### Scenario: Observed property unchanged [unit]
- **WHEN** a property has an observer with a subscriber
- **THEN** its row has no `observe` field and no mark

### Requirement: Dirty-checked mark
A getter that Aurelia polls SHALL show the same mark with a dirty-check title: on Aurelia 1 "Dirty-checked: Aurelia re-reads <name> every 120 ms. Add @computedFrom('a', 'b') so it updates only when they change."; on Aurelia 2 "Dirty-checked: Aurelia cannot observe <name> (its getter is not configurable) and re-reads it on a timer.".

#### Scenario: Aurelia 1 getter without computedFrom [unit]
- **GIVEN** a v1 view-model whose getter `displayName` has no `@computedFrom` and is in `DirtyChecker.tracked`
- **WHEN** its Computed rows are read
- **THEN** the `displayName` row has `observe: 'dirty'` and the rendered name has the dirty-check title naming `@computedFrom`

#### Scenario: Aurelia 2 non-configurable getter [unit]
- **GIVEN** a v2 view-model with a non-configurable getter read by a binding, so `IDirtyChecker.tracked` holds it
- **WHEN** its Computed rows are read
- **THEN** the row has `observe: 'dirty'` and the v2 dirty-check title

#### Scenario: Marks in Chrome [e2e]
- **WHEN** the v1 fixture's `user-card` and the v2 fixture's component with a non-configurable getter are selected
- **THEN** the dirty-checked getter's name has the mark and its title on each, and `counter`'s `value` row has none

### Requirement: Marks never create observers
The hook SHALL decide both marks from the observers and the dirty checker's tracked list that already exist. It SHALL NOT create an observer, run a getter or register a service to find out.

#### Scenario: Read leaves state alone [unit]
- **WHEN** the rows of a v1 and a v2 view-model are read
- **THEN** `__observers__`, `$observers` and the dirty checker's `tracked` list are unchanged and no getter ran
