## MODIFIED Requirements
### Requirement: i18n tab views
The i18n tab toolbar SHALL hold the views Keys (default), Missing and Config and a "Locale" picker of the available locales (`supportedLngs` without `cimode`, else the loaded languages) that calls `setLocale`. Totals and "Refresh i18n data" SHALL be only in the status bar. The tab SHALL read the i18n service by shape from existing instances, never through `container.get`, on Aurelia 1 (aurelia-i18n) and Aurelia 2 (`@aurelia/i18n`).

#### Scenario: Filters beside the views [unit]
- **WHEN** Keys is shown with two namespaces, then Config
- **THEN** the toolbar also holds "Namespace" and "Untranslated only" on Keys, and neither on Config

#### Scenario: Change locale [e2e]
- **WHEN** the user picks `de` in "Locale" on the v2 `/forms?plugins` page and on the v1 `/plugin-demo?plugin` page
- **THEN** the page shows its German text and the Config view's Language reads `de`

#### Scenario: Footer totals [unit]
- **WHEN** the catalog has 4 keys in `en` and `de` and one key lacks `de`
- **THEN** the footer reads "4 keys · 2 locales · 1 untranslated in de" and the toolbar shows no count; a key missing in every locale adds "N missing everywhere"

### Requirement: Announced i18n match count
While the key filter has text its search row SHALL show the shared match count ("1 match", "No matches"), which the panel announces like the other tabs' counts. While only Namespace or Untranslated only narrows the list, the status bar SHALL add "N shown".

#### Scenario: Count announced [unit]
- **WHEN** the filter `title` matches one key
- **THEN** the status text "1 match" is passed to the announcer
