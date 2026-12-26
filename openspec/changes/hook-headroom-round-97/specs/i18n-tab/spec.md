## MODIFIED Requirements

### Requirement: i18n tab costs nothing until opened
The i18n tab's page code SHALL live in the on-demand `build/hook-plugins.js`, not in `build/hook.js`, evaluated into the selected frame only when the i18n or Validation tab is first shown there, the Timeline starts recording with the Plugins layer on a page listing the built-in i18n or Validation plugin, a creation recording starts or an agent calls a tool that needs it. The panel SHALL fetch it from the extension package with no manifest entry, permission or `web_accessible_resources`. Evaluating it twice SHALL change nothing.

#### Scenario: Not loaded without the tab [e2e]
- **WHEN** the panel is used on the `?plugins` page without showing the i18n or Validation tab and without recording the Timeline
- **THEN** the hook has no `i18nSnapshot` method

#### Scenario: Loaded once [unit]
- **WHEN** the script is evaluated twice in one document
- **THEN** a running recording keeps running and `tr` is wrapped once

#### Scenario: Loaded for Timeline rows [unit]
- **WHEN** the Timeline starts recording with the Plugins layer on and the shell lists the built-in i18n plugin
- **THEN** the host loads the script and turns its Timeline rows on; when recording stops it turns them off without loading the script again
