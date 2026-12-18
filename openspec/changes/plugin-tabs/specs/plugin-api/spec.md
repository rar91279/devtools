## ADDED Requirements

### Requirement: Built-in i18n detection
On both versions, when an existing instance has the shape of the i18n service (`getLocale`, `setLocale`, `i18next`), `getPlugins()` SHALL list `au:i18n` labelled "i18n" without a panel, so the panel can show the i18n tab and the Overview can name the plugin. The hook SHALL NOT create the service.

#### Scenario: Listed without a panel [unit]
- **WHEN** a v2 container holds an `I18N` instance, or a v1 root container an `I18N`-shaped instance
- **THEN** `getPlugins()` lists `au:i18n` with `hasPanel` false and the Plugins tab has no "i18n" entry

## REMOVED Requirements

### Requirement: Built-in i18n panel
**Reason**: The i18n panel moves to its own i18n tab (`i18n-tab`), which keeps Change locale as the toolbar "Locale" picker.
**Migration**: Use the i18n tab; Current locale, Available locales, Fallback and Namespaces are in its Config view.

### Requirement: Aurelia 1 built-in i18n panel
**Reason**: Moved with the Aurelia 2 panel to the i18n tab, which covers both versions.
**Migration**: Use the i18n tab on Aurelia 1.

### Requirement: Watch missing translation keys
**Reason**: Replaced by the i18n tab's Missing view ("Missing view records only on demand"), which also records keys that fell back to another locale.
**Migration**: Use Record in the i18n tab's Missing view.

### Requirement: One missing keys watch per page
**Reason**: Carried into "Missing view records only on demand" in `i18n-tab`.
**Migration**: None; the rule is unchanged.
