## MODIFIED Requirements

### Requirement: Built-in i18n detection
On both versions, when an existing instance has the shape of the i18n service (`getLocale`, `setLocale`, `i18next`), `getPlugins()` SHALL list `au:i18n` labelled "i18n" without a panel, so the panel can show the i18n tab. The hook SHALL NOT create the service.

#### Scenario: Listed without a panel [unit]
- **WHEN** a v2 container holds an `I18N` instance, or a v1 root container an `I18N`-shaped instance
- **THEN** `getPlugins()` lists `au:i18n` with `hasPanel` false and `getPluginPanels()` returns no "i18n" panel
