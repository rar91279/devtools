## MODIFIED Requirements

### Requirement: Plugin inspector sections
For a selected component, the inspector in both surfaces SHALL show one section per plugin that `getPlugins()` lists with an `inspector` provider, after the built-in sections, titled with the plugin label (no badge), collapsed by default and remembered like other sections. The provider SHALL be called only while its section is expanded.

#### Scenario: Collapsed section costs nothing [unit]
- **WHEN** a component is selected and the "Validation" section is collapsed
- **THEN** `getPluginSections` is not requested for it

#### Scenario: Expanded sections are pulled on selection [unit]
- **WHEN** "Validation" was left expanded and another component is selected
- **THEN** `getPluginSections` is requested for that component with only `au:validation`

#### Scenario: Expand shows content
- **WHEN** the user expands "Validation" on the fixture form component
- **THEN** the section shows the rows "Errors" and "Objects" and a "Validate now" button
