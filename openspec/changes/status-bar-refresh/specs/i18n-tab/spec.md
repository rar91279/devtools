## MODIFIED Requirements

### Requirement: i18n tab views
The i18n tab toolbar SHALL hold the views Keys (default), Missing and Config and a "Locale" picker of the available locales (`supportedLngs` without `cimode`, else the loaded languages) that calls `setLocale`. Totals, match counts and "Refresh i18n data" SHALL be only in the status bar. The tab SHALL read the i18n service by shape from existing instances, never through `container.get`, on Aurelia 1 (aurelia-i18n) and Aurelia 2 (`@aurelia/i18n`).

#### Scenario: Change locale [e2e]
- **WHEN** the user picks `de` in "Locale" on the v2 `/forms?plugins` page and on the v1 `/plugin-demo?plugin` page
- **THEN** the page shows its German text and the Config view's Language reads `de`

#### Scenario: Footer totals [unit]
- **WHEN** the catalog has 4 keys in `en` and `de` and one key lacks `de`
- **THEN** the footer reads "4 keys · 2 locales · 1 untranslated in de" and the toolbar shows no count; a key missing in every locale adds "N missing everywhere"
