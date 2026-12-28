## MODIFIED Requirements

### Requirement: Not observed mark
A Bindables or Properties row whose property Aurelia does not observe SHALL show a dotted underline on its name and the not-observed title of the scenarios below. A bindable or `@observable` field without a subscribed observer SHALL instead get `observe: 'unread'` and the unread title of the scenario below, without the `@observable` advice, because its change callback still runs. An observed property SHALL look as before. Aurelia 1 and Aurelia 2.

#### Scenario: Not observed field [unit]
- **GIVEN** a v2 field that is neither a bindable nor `@observable`, holds a plain value, and has no subscribed observer
- **WHEN** its row is rendered
- **THEN** the name has the dotted mark and the title "Not observed: changing the field does not update the view. Bind it directly, make it @observable, or @watch it. Reads inside a method called from the template are not observed.", and the row's value, edit and watch controls are unchanged

#### Scenario: Aurelia 1 advice [unit]
- **GIVEN** a v1 plain field with no observer
- **WHEN** its row is rendered
- **THEN** the title reads "Not observed: changing the field does not update the view. Bind it directly or make it @observable (or use BindingEngine.propertyObserver). Reads inside a method called from the template are not observed." and does not name `@watch`

#### Scenario: Unread bindable or observable [unit]
- **GIVEN** a v1 or v2 bindable, or an `@observable` field, whose observer has no subscriber (for example `@bindable config` with `configChanged()`, used only in code)
- **WHEN** its row or Reactivity chain is read and rendered
- **THEN** it has `observe: 'unread'` and the dotted mark with the title "Not read by this component's view: changing config runs its change callback, if it has one, but updates nothing here.", without the `@observable` advice

#### Scenario: Observed property unchanged [unit]
- **WHEN** a property has an observer with a subscriber
- **THEN** its row has no `observe` field and no mark

### Requirement: One name per injected service
When a view-model field holds an instance that several keys of one container give (an alias and its target), the Dependency injection row SHALL show one name and put the other keys only in the row's title as "aliases: <keys>". Show in Services SHALL use the shown name. The panel, the Elements pane and the Sources pane SHALL behave alike, on Aurelia 1 and 2.

#### Scenario: Alias and class [unit]
- **WHEN** a held entry for field `http` has keys `HttpClient` and `IHttpClient`
- **THEN** the row's name is `IHttpClient`, no row text contains `HttpClient` alone, and the row title contains "aliases: HttpClient"

#### Scenario: Field name decides [unit]
- **WHEN** a held entry for field `settings` has keys `IAppConfig` and `ISettings`
- **THEN** the row's name is `ISettings` and its title contains "aliases: IAppConfig"

#### Scenario: One key [unit]
- **WHEN** a held entry has the single key `IEventAggregator`
- **THEN** the row's name is `IEventAggregator` and its title has no "aliases:"

#### Scenario: Show in Services uses the shown name [e2e]
- **WHEN** on the v2 fixture the user selects `di-modes` and activates the `settings` row's Show in Services
- **THEN** the Services tab selects the `ISettings` registration
