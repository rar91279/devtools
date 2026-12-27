# i18n-tab Specification

## Purpose

The Aurelia panel's i18n tab on Aurelia 1 (aurelia-i18n) and Aurelia 2 (@aurelia/i18n): the message catalog per locale with untranslated and missing keys, where the page uses a key, the on-demand Missing recording with Re-translate page, the i18n configuration, and the on-demand page script that serves it.

## Requirements

### Requirement: i18n tab views
The i18n tab toolbar SHALL hold the views Keys (default), Missing and Config and a "Locale" picker of the available locales (`supportedLngs` without `cimode`, else the loaded languages) that calls `setLocale`. Totals and "Refresh i18n data" SHALL be only in the status bar. The tab SHALL read the i18n service by shape from existing instances, never through `container.get`, on Aurelia 1 (aurelia-i18n) and Aurelia 2 (`@aurelia/i18n`).

#### Scenario: Filters beside the views [unit]
- **WHEN** Keys is shown with two namespaces, then Config
- **THEN** the toolbar also holds "Namespace" on Keys, and not on Config

#### Scenario: Change locale [e2e]
- **WHEN** the user picks `de` in "Locale" on the v2 `/forms?plugins` page and on the v1 `/plugin-demo?plugin` page
- **THEN** the page shows its German text and the Config view's Language reads `de`

#### Scenario: Footer totals [unit]
- **WHEN** the catalog has 4 keys in `en` and `de` and one key lacks `de`
- **THEN** the footer reads "4 keys · 2 locales · 1 untranslated in de" and the toolbar shows no count; a key missing in every locale adds "N missing everywhere"

### Requirement: Keys view
The Keys view SHALL list one row per key found in any loaded locale and namespace (`i18next.store.data`), plus one row per literal key the page uses (as in "Key usages") that no locale has, with the columns Key, Namespace (only with two or more namespaces) and one column per loaded locale holding the value (cut at 120 characters), and a cell "untranslated" where that locale lacks the key and another has it, "missing" where no locale has it. Both cells SHALL use the danger text colour.

#### Scenario: Missing everywhere [unit]
- **WHEN** the page uses `[title]forms.nameHint` and no locale has `forms.nameHint`
- **THEN** the Keys view has a `forms.nameHint` row whose locale cells read "missing" and the footer adds "1 missing everywhere"

#### Scenario: Untranslated cell [unit]
- **WHEN** `en.translation` has `forms.subtitle` and `de.translation` does not
- **THEN** the `forms.subtitle` row's `de` cell reads "untranslated" in the danger text colour

#### Scenario: Filter [unit]
- **WHEN** the user types `title` in the key filter
- **THEN** only keys containing `title` are listed and the footer reads "1 match"

#### Scenario: One namespace [unit]
- **WHEN** every key is in the `translation` namespace
- **THEN** the Keys table has no Namespace column

### Requirement: Keys view filters
The Keys view SHALL offer a key filter with the regex toggle, the layer-chip "Untranslated only" (`aria-pressed`; rows untranslated in the active locale) in its search row, and in the toolbar beside Locale a Namespace picker (only with two or more namespaces). At most 5,000 keys SHALL be listed, then "and N more" in the footer. Below about 520 px of tab width the table SHALL keep Key and the active locale and add "Untranslated in".

#### Scenario: Untranslated only [unit]
- **WHEN** the active locale is `de` and the "Untranslated only" chip is pressed
- **THEN** only keys that `de` lacks and another locale has are listed, and the chip has `aria-pressed="true"`

#### Scenario: Sub-tabs at 280 px [e2e]
- **WHEN** the i18n tab is 280 px wide
- **THEN** the selected sub-tab shows its whole word

### Requirement: Key detail
Selecting a key SHALL show a header with the key, its value per loaded locale, a line only when another locale or the key itself answers for the active locale ("<active> falls back to <locale>" by the resolved chain, or "<active> shows the key"), and a collapsible "Used on page" section with the usage count in its count slot, whose rows reveal each use. The header SHALL hold no Reveal action, and the detail SHALL NOT repeat the key and namespace as facts.

#### Scenario: Fallback answers [unit]
- **WHEN** the active locale is `de`, the chain is `de, en` and only `en` has the key
- **THEN** the detail reads "de falls back to en"

#### Scenario: Own text says nothing [unit]
- **WHEN** the active locale has its own text for the key
- **THEN** no answer line is shown and the header has no Reveal button

#### Scenario: i18n detail sections [unit]
- **WHEN** a key used by one element is selected
- **THEN** "Used on page" is a section header with the count 1, and the detail has no Key or Namespace fact and no `h3`

### Requirement: Key usages
On Aurelia 2 "Used on page" SHALL come from `TranslationBinding` instances in the component tree whose expression is a literal key, an attribute prefix such as `[title]` named after the element; expressions SHALL show "(expression)". On Aurelia 1 it SHALL come from elements whose `t` or `i18n` attribute, or a configured alias, names the key.

#### Scenario: Used on page v2 [e2e]
- **WHEN** the user selects `forms.nameHint` on the v2 `/forms?plugins` page
- **THEN** "Used on page" lists `input.forms-name [title]` and "Reveal in Elements" selects that input in the Elements panel

#### Scenario: Used on page v1 [e2e]
- **WHEN** the user selects `greeting` on the v1 `/plugin-demo?plugin` page
- **THEN** "Used on page" lists `p.greeting`

### Requirement: Missing view records only on demand
The Missing view SHALL offer Record and, while recording, Stop, plus "Re-translate page" and Clear. Only while recording SHALL the service's `tr` be wrapped; each call SHALL record once per key, namespace and locale either "missing" (no locale in the chain has the key) or "fell back to <locale>" (the active locale lacks it and a later one answers). Stop, a page reload and DevTools closing SHALL leave `tr` exactly as before. "Re-translate page" SHALL call `setLocale` with the current locale.

#### Scenario: Missing key recorded [e2e]
- **WHEN** the user presses Record and then "Re-translate page" on the v2 `/forms?plugins` page and on the v1 `/plugin-demo?plugin` page
- **THEN** the Missing table lists `forms.nameHint` (v2) or `demo.nameHint` (v1) as "missing" with namespace `translation` and locale `en`

#### Scenario: Fallback recorded [unit]
- **WHEN** the active locale is `de`, recording runs and `tr('forms.subtitle')` is answered by `en`
- **THEN** the table has one row `forms.subtitle` with "fell back to en"

#### Scenario: No overhead when not recording [unit]
- **WHEN** the tab has never recorded, or recording was stopped
- **THEN** the service has no own `tr` other than the one it had before

### Requirement: Missing view limits
The Missing view SHALL keep at most 200 rows, then show "and N more" up to 1,000 more keys, then "and at least 1,000 more". One recording SHALL run per page: starting it for another app stops the first and restores that app's `tr`.

#### Scenario: Overflow capped [unit]
- **WHEN** more than 200 missing keys are recorded
- **THEN** the view shows "and N more" below the table, and past 1,000 more "and at least 1,000 more"

#### Scenario: Recording moves to another app [unit]
- **WHEN** app A records and the user starts recording for app B
- **THEN** app A's `tr` is the original again and only app B is recorded

#### Scenario: Empty states [unit]
- **WHEN** the view is not recording and has no rows
- **THEN** it reads "Record to list keys the page asks for and does not find. Keys missing from the catalog are in Keys."

### Requirement: Config view
The Config view SHALL list Language, Resolved chain (`i18next.languages`), Fallback, Supported locales, Namespaces, Default namespace, Key separator, Namespace separator, Save missing, Skip missing keys (`skipTranslationOnMissingKey`) and Loaded (languages and namespaces present in the store), each as a property row, with "not set" for an absent option.

#### Scenario: Config on the fixture [e2e]
- **WHEN** the Config view is shown on the v2 `/forms?plugins` page
- **THEN** Language reads `en`, Resolved chain `en`, Supported locales `en, de` and Loaded names `en` and `de`

### Requirement: i18n tab costs nothing until opened
The i18n tab's page code SHALL live in the on-demand `build/hook-plugins.js`, not in `build/hook.js`, evaluated only when the i18n or Validation tab is first shown, the Timeline records the Plugins layer of a page with one of these plugins, a creation recording starts or an agent's tool needs it. The panel SHALL fetch it from the extension package with no manifest entry, permission or `web_accessible_resources`. Evaluating it twice SHALL change nothing.

#### Scenario: Not loaded without the tab [e2e]
- **WHEN** the panel is used on the `?plugins` page without showing the i18n or Validation tab and without recording the Timeline
- **THEN** the hook has no `i18nSnapshot` method

#### Scenario: Loaded once [unit]
- **WHEN** the script is evaluated twice in one document
- **THEN** a running recording keeps running and `tr` is wrapped once

#### Scenario: Loaded for Timeline rows [unit]
- **WHEN** the Timeline starts recording with the Plugins layer on and the shell lists the built-in i18n plugin
- **THEN** the host loads the script and turns its Timeline rows on; when recording stops it turns them off without loading the script again

### Requirement: i18n list keyboard
The Keys list SHALL be a keyboard listbox like the Plugins list: one Tab stop, Up and Down, Home and End, PageUp and PageDown move the selection, Enter goes to the detail and Esc comes back, and it fills the pane width.

#### Scenario: i18n list keyboard [unit]
- **WHEN** the Keys list has focus on its first row and the user presses Down, then End
- **THEN** the second row is selected, then the last row, and only the selected row has `tabindex="0"`

#### Scenario: Uses at rest [unit]
- **WHEN** ArrowDown is held down over three keys
- **THEN** each key is selected at once, and the uses are read only for the last one

### Requirement: Announced i18n match count
While the key filter has text its search row SHALL show the shared match count ("1 match", "No matches"), which the panel announces like the other tabs' counts. While only Namespace or Untranslated only narrows the list, the status bar SHALL add "N shown".

#### Scenario: Count announced [unit]
- **WHEN** the filter `title` matches one key
- **THEN** the status text "1 match" is passed to the announcer

### Requirement: Quiet i18n footer and locale title
The footer SHALL show "N untranslated in <locale>" only when N is above 0, and the "Locale" picker SHALL have the title "Switch the app to this locale".

#### Scenario: Nothing untranslated [unit]
- **WHEN** every key exists in the active locale
- **THEN** the footer has no "untranslated" item and the picker's title is "Switch the app to this locale"

### Requirement: Columns button at the end of the header row
The Keys and Missing tables' Columns button SHALL sit at the right end of the header row, as in Memory and the other tables, not inside the Key header cell. The Key column handle and the header's context menu SHALL keep working, and no header text SHALL lie under the button, also with columns hidden. Aurelia 1 and Aurelia 2.

#### Scenario: Not in the Key cell [unit]
- **WHEN** the Keys view and the Missing view show rows
- **THEN** neither table's Key header cell contains a `column-menu`, and each table has one `column-menu`

#### Scenario: Place [e2e]
- **WHEN** the i18n Keys view shows the v2 fixture's keys, and the Missing view shows a recorded row
- **THEN** in each table the Columns button's right edge is within 8 px of the header row's right edge, it overlaps the header row vertically, and its left edge is right of the last shown header text

### Requirement: Column menu lists what can show
The Keys column menu SHALL list "Untranslated in" only while the panel is narrow enough for that column to show.

#### Scenario: Wide panel [unit]
- **WHEN** the Keys view is 900 px wide and the column menu opens
- **THEN** it has no entry "Untranslated in"

#### Scenario: Narrow panel [unit]
- **WHEN** the Keys view is 400 px wide and the column menu opens
- **THEN** it has the entry and it shows or hides the column

### Requirement: Keys of the library
On Aurelia 1 the keys that aurelia-i18n brings itself SHALL be hidden behind the chip "Framework" (`aria-pressed`, title "Show the <n> keys of aurelia-i18n"). A key the app defines or translates SHALL always be shown. Without such keys there SHALL be no chip. The counts SHALL follow the shown keys. The library's own RelativeTime SHALL tell its texts, no list of names.

#### Scenario: Library keys [unit]
- **WHEN** the page has 2 keys of the app and 25 of the library
- **THEN** two keys are listed, and 27 with the chip pressed

#### Scenario: Translated by the app [unit]
- **WHEN** the app translates one of the library's keys
- **THEN** that key is listed without the chip

#### Scenario: One other text [unit]
- **WHEN** one of the loaded locales has a text for a library key that is not the one of the library
- **THEN** the key counts as a key of the app

#### Scenario: Remembered choice [unit]
- **WHEN** the user presses the chip
- **THEN** the choice is stored

#### Scenario: Agent's answer [unit]
- **WHEN** an agent reads the i18n data
- **THEN** the answer has all keys
