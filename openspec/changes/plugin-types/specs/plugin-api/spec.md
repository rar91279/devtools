## ADDED Requirements

### Requirement: Types for plugin authors
The repository SHALL hold one declaration file with the window events, the registration, the content and the context of the plugin API, without imports. A type check SHALL fail when it differs from the source types. No package SHALL be published.

#### Scenario: Source type changes [unit]
- **WHEN** a member is added to `PluginRegistration` and not to the declaration file
- **THEN** the type check fails

#### Scenario: Guide examples [unit]
- **WHEN** the examples of the Plugins page are compiled with the file
- **THEN** they have no type error
