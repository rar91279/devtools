## MODIFIED Requirements

### Requirement: Not observed mark
A Bindables or Properties row whose property Aurelia does not observe SHALL show a dotted underline on its name and the not-observed title of the scenarios below. A bindable or `@observable` field without a subscribed observer SHALL instead get `observe: 'unread'` and the unread title of the scenario below, without the `@observable` advice, because its change callback still runs. An observed property SHALL look as before. Aurelia 1 and Aurelia 2.

#### Scenario: Not observed field [unit]
- **GIVEN** a v2 field that is neither a bindable nor `@observable`, holds a plain value, and has no subscribed observer
- **WHEN** its row is rendered
- **THEN** the name has the dotted mark and the title "Not observed: changing the field does not update the view. Bind it directly, make it @observable, or @watch it. Reads inside a method called from the template are not tracked.", and the row's value, edit and watch controls are unchanged

#### Scenario: Aurelia 1 advice [unit]
- **GIVEN** a v1 plain field with no observer
- **WHEN** its row is rendered
- **THEN** the title reads "Not observed: changing the field does not update the view. Bind it directly or make it @observable (or use BindingEngine.propertyObserver). Reads inside a method called from the template are not tracked." and does not name `@watch`

#### Scenario: Unread bindable or observable [unit]
- **GIVEN** a v1 or v2 bindable, or an `@observable` field, whose observer has no subscriber (for example `@bindable config` with `configChanged()`, used only in code)
- **WHEN** its row or Reactivity chain is read and rendered
- **THEN** it has `observe: 'unread'` and the dotted mark with the title "Not read by this component's view: changing config runs its change callback, if it has one, but updates nothing here.", without the `@observable` advice

#### Scenario: Observed property unchanged [unit]
- **WHEN** a property has an observer with a subscriber
- **THEN** its row has no `observe` field and no mark

### Requirement: Mark scope and description
Names that start with `$` or `_` and rows inside an expanded value SHALL NOT be marked. A marked row SHALL carry its title as the row's accessible description. A getter-only Computed row SHALL carry it on its first focusable control (the Read button, else the Sources action).

#### Scenario: Internal names and description [unit]
- **WHEN** rows `_cache` and `$controller` have no observer, and `note` has none
- **THEN** only `note` has `observe: 'none'`, and its rendered row has the title as `aria-description`

#### Scenario: Dirty-checked getter-only row [unit]
- **WHEN** a v1 getter-only Computed row is dirty-checked
- **THEN** its first focusable control has the dirty-check title as `aria-description`

## ADDED Requirements

### Requirement: Code fields and getters are not marked
The not-observed mark SHALL be left out for getters and setters, functions, DOM nodes, class instances whose class is not Object or Array, and fields the DI section lists as injected. Dirty-checked and Not read marks SHALL stay. Aurelia 1 and Aurelia 2.

#### Scenario: Code fields are not marked [unit]
- **GIVEN** fields `ea` (injected, listed in DI), `noteEl` (a DOM element), `format` (a function) and `cache` (an instance of class `LruCache`), none observed
- **WHEN** their rows are rendered
- **THEN** none of them has the dotted mark

#### Scenario: Getters are not marked as not observed [unit]
- **GIVEN** a getter `displayName` that no binding reads and that is not dirty-checked
- **WHEN** its Computed row and its Reactivity getter row are rendered
- **THEN** neither has a dotted mark; a dirty-checked getter keeps the Dirty-checked mark
