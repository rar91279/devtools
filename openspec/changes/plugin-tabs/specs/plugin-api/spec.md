## ADDED Requirements

### Requirement: Built-in i18n detection
On both versions, when an existing instance has the shape of the i18n service (`getLocale`, `setLocale`, `i18next`), `getPlugins()` SHALL list `au:i18n` labelled "i18n" without a panel, so the panel can show the i18n tab, the Plugins tab can list it with a link to that tab, and the Overview can name the plugin. The hook SHALL NOT create the service.

#### Scenario: Listed without a panel [unit]
- **WHEN** a v2 container holds an `I18N` instance, or a v1 root container an `I18N`-shaped instance
- **THEN** `getPlugins()` lists `au:i18n` with `hasPanel` false and `getPluginPanels()` returns no "i18n" panel

### Requirement: Page access for the on-demand plugin script
The hook SHALL offer the on-demand script `build/hook-plugins.js` one read-only entry point with the app records, the controller walk, the component id of a controller, the controller of a component id, the transport sanitizer and the expression unparser, so the script shares the hook's component ids and never bundles its own id registry. The entry point SHALL add no global other than the existing hook object.

#### Scenario: Same ids as the tree [unit]
- **WHEN** the on-demand script asks the entry point for the id of a controller that the component tree lists as `aui-3`
- **THEN** it gets `aui-3`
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
