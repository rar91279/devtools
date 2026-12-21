## ADDED Requirements

### Requirement: One name per injected service
When a view-model field holds an instance that several keys of one container give (an alias and its target), the Dependency injection row SHALL show one name and put the other keys only in the row's title as "a.k.a. <keys>". Show in Services SHALL use the shown name. The panel, the Elements pane and the Sources pane SHALL behave alike, on Aurelia 1 and 2.

#### Scenario: Alias and class [unit]
- **WHEN** a held entry for field `http` has keys `HttpClient` and `IHttpClient`
- **THEN** the row's name is `IHttpClient`, no row text contains `HttpClient` alone, and the row title contains "a.k.a. HttpClient"

#### Scenario: Field name decides [unit]
- **WHEN** a held entry for field `settings` has keys `IAppConfig` and `ISettings`
- **THEN** the row's name is `ISettings` and its title contains "a.k.a. IAppConfig"

#### Scenario: One key [unit]
- **WHEN** a held entry has the single key `IEventAggregator`
- **THEN** the row's name is `IEventAggregator` and its title has no "a.k.a."

#### Scenario: Show in Services uses the shown name [e2e]
- **WHEN** on the v2 fixture the user selects `di-modes` and activates the `settings` row's Show in Services
- **THEN** the Services tab selects the `ISettings` registration

### Requirement: Which injected key is shown
The shown key SHALL be the one whose name without a leading `I` equals the field name ignoring case, else the first interface-style key (`I` followed by a capital), else the first key.

#### Scenario: Interface key over class key [unit]
- **WHEN** a held entry for field `client` has keys `ApiClient` and `IApiClient`
- **THEN** the row's name is `IApiClient`
