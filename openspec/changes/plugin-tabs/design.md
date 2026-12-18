## Context

User request 2026-12-18: separate tabs for registered plugins, i18n (message catalog, missing translations) and validation ("pretty confusable plugin configuration"). Explored by the Project Owner (PO), the UX expert and the Aurelia developer-experience (DevEx) expert on `feat/aurelia-panel` at `a55045b2`. No code was run: evidence is read from the framework sources the fixtures install (`~/Code/aurelia-core` and `../aurelia-core` do not exist on this machine). Versions: `@aurelia/i18n`, `@aurelia/validation`, `@aurelia/validation-html` 2.0.0-rc.2 with i18next 27.2.11 (`e2e/fixtures/aurelia-app/node_modules`); aurelia-i18n 4.0.4, aurelia-validation 2.0.0, i18next 21.10.0 (`e2e/fixtures/aurelia1-app/node_modules`). Paths below are relative to those folders.

Fixtures: the v2 `?plugins` page registers `I18nConfiguration` (en, de, `supportedLngs`), `ValidationHtmlConfiguration` and dialog (`src/plugins.ts`); `/forms` binds `t="forms.title"`, `t="[title]forms.nameHint"` (a key no locale has) and `value.bind="name & validate"` with `newInstanceForScope(IValidationController)` and `.ensure('name').required()`. The v1 `?plugin` page configures aurelia-i18n (en, de, `greeting`) and aurelia-validation (`src/main.js:61-67`); `plugin-demo` has `NewInstance.of(ValidationController)`, `ValidationRules.ensure('name').required().on(this)`, `t="greeting"` and `t="[title]demo.nameHint"` (missing). Neither fixture has a key present in one locale and absent in another: the build adds one (task 1.1).

Contracts (`docs/team/architecture.md` section 4): pull through `inspectedWindow.eval` calling methods on `__AURELIA_DEVTOOLS_GLOBAL_HOOK__`, unchanged. New `src/shared/types.ts` additions: `I18nSnapshot`, `I18nKeyRow`, `I18nMissingRow`, `I18nUse`, `ValidationSnapshot`, `ValidationControllerRow`, `ValidationBindingRow`, `ValidationRuleRow`.

## 1. What developers struggle with, and what is readable

### i18n

| Question | Today | Readable at runtime (both versions unless noted) |
| --- | --- | --- |
| Active locale | Current locale row | `I18N.getLocale()` = `i18next.language` (v2 `@aurelia/i18n/src/i18n.ts:154-156`; v1 `aurelia-i18n/dist/es2015/aurelia-i18n.js:98-100`) |
| Fallback chain actually used | Fallback row shows the option only | `i18next.languages` and `services.languageUtils.toResolveHierarchy(lng)` (`i18next/dist/esm/i18next.js:2217`, `:1048`) |
| Which keys exist per locale | no | `i18next.store.data[lng][ns]` (the loaded bundles; `getResourceBundle` `i18next.js:427`, `hasResourceBundle` `:424`). Only loaded languages and namespaces: a lazy backend shows what it has fetched |
| Untranslated in a locale (key in en, not in de) | no | diff of `store.data` per locale; per key `i18next.getResource(lng, ns, key)` |
| Missing at runtime | opt-in table, keys missing everywhere only | `tr` is the single funnel: v2 `TranslationBinding.updateTranslations` calls `i18n.evaluate`, which calls `this.tr` (`@aurelia/i18n/src/t/translation-binding.ts:233`, `src/i18n.ts:131-151`); v1 `updateValue` calls `this.tr` (`aurelia-i18n.js:185-240`), `tr` at `:125-131`. i18next's own `missingKey` event fires only with `saveMissing` on (`i18next.js:686-716`, default `saveMissing: false` `:1838`), so it is not usable without changing the app's config |
| A key that fell back to another locale | ignored ("Present key ignored" in `plugin-api`) | inside the `tr` wrapper: `getResource(languages[0], ns, key) === undefined` while `exists(key)` is true |
| Where a key is used on the page | no | v2: `TranslationBinding` instances sit in `controller.bindings` with public `target` and `ast` (`translation-binding.ts:62-125`); the evaluated key `_keyExpression` is mangled in the production build (`dist/esm/index.mjs`: `this.V`), so only literal keys (`ast` is a primitive literal, the common `t="key"`) are listed and expressions show as "(expression)". v1: the `t`/`i18n` attributes stay in the DOM (`attributes: ["t", "i18n"]`, `aurelia-i18n.js:60`) |
| i18next config | four rows | `i18next.options` (lng, fallbackLng, supportedLngs, ns, defaultNS, keySeparator, nsSeparator, load, saveMissing, returnNull…); v2 `skipTranslationOnMissingKey` (`src/i18n.ts:138`, default `false` at `:271-278`), v1 the same option on `i18next.options` (`aurelia-i18n.js:237`) |
| Re-run translations after recording starts | no | `setLocale(getLocale())`: v2 notifies every locale subscriber and signals (`src/i18n.ts:157-164`); v1 publishes `i18n:locale:changed` (`aurelia-i18n.js:44`, `:85-97`) |

### Validation

| Question | Today | Readable at runtime |
| --- | --- | --- |
| Which controllers exist, owned by whom | only the first own property of the selected view-model that looks like a controller (`src/hook/plugins/validation.ts:3-13`) | v2 `ValidationController` public `bindings` Map, `subscribers` Set, `results`, `objects` Map, `validating` (`@aurelia/validation-html/src/validation-controller.ts:299-315`); v1 `bindings`, `renderers`, `results`, `errors`, `objects`, `validateTrigger` (`aurelia-validation/dist/es2015/aurelia-validation.js:611-640`). Found by scanning view-models in the component tree, as today, for every component |
| Which fields a controller validates | no | v2 `bindings` key = the `PropertyBinding`, value `BindingInfo { target, scope, rules, propertyInfo }` (`validation-controller.ts:99-121`); v1 `{ target, rules, propertyInfo }` (`aurelia-validation.js:728-729`) |
| Trigger per field | no | v2: every `& validate` binding's connector is in `controller.subscribers` (`validate-binding-behavior.ts:186-187`) with unmangled `trigger`, `defaultTrigger`, `triggerEvent`, `isChangeTrigger`, `validatedOnce`, `isDirty`, `propertyBinding` (dist `ValidationConnector` constructor); global default `DefaultTrigger: focusout` (`src/configuration.ts:16`). v1: the behavior name on `binding.sourceExpression` (`validate`, `validateOnBlur`, `validateManually`, … `aurelia-validation.js:1103-1180`), `controller.validateTrigger` enum manual 0, blur 1, change 2, changeOrBlur 3, focusout 4, changeOrFocusout 6 (`:382-405`), default blur (`:439`), and `binding.validatedOnce`, `binding.isDirty` (`:1018-1030`) |
| Renderers | no | v2: the subscribers that are not connectors (`validation-container`, `validation-errors`, `ValidationResultPresenterService`, user ones; `src/subscribers/*.ts`); v1 `controller.renderers` |
| Rules on a property | no | v2 metadata `obj[Symbol.metadata]['au:annotation:validation-rules:__default']`, else on `obj.constructor` (`@aurelia/validation/src/rule-provider.ts:69-86`, key format `@aurelia/kernel/src/resource.ts:57-63`, storage `@aurelia/metadata/src/index.ts:13-26`); `PropertyRule.property.name`, `$rules` (array of sequences), each rule's `messageKey` (stable even when class names are minified), `tag`, `canExecute` for `when` (`rules.ts:94-107`, `rule-provider.ts:122-213`). v1 `__rules__` on the object or its prototype (`aurelia-validation.js:41-70`), rules `{ property, condition, config, when, messageKey, sequence, tag }` (`:1310-1320`) |
| Current errors | yes, in the inspector, for one controller | `results` with `valid`, `propertyName`, `message`, `rule` on both |
| Why a field never validates | no | v2: `& validate` without a controller in its own container registers with nobody: `scopedController` is set only when the binding's container owns `IValidationController` (`n.has(I, true)` in dist, `validate-binding-behavior.ts:327-333`) and `this.controller?.registerBinding` is optional-chained (`:186`). A view-model that does `resolve(IValidationController)` instead of `resolve(newInstanceForScope(IValidationController))` gets a controller the binding never sees. Detectable: a `PropertyBinding` whose `ast` chain holds a binding behavior named `validate` and that no found controller's `bindings` has. v1 throws "A ValidationController has not been registered" (`aurelia-validation.js:1012-1014`), so it is loud already. Also: trigger focusout/blur fires only after the first blur (`validatedOnce`), and a rule `when` that returns false skips silently (`rule-provider.ts:213`) |

DevEx summary: the i18n pain is "is my catalog complete for locale X" and "why does this text show the key"; the validation pain is "my field never validates" (controller wiring and trigger) and "which rules does this property have". Both need a list over the page, not one component's section.

## 2. What exists and the gap

- Plugins tab (`src/panel/tabs/plugins-tab.*`): a list of plugin panels and `plugin-content` rows/tables. i18n panel (`src/hook/plugins/i18n.ts`): four rows, Change locale, Watch missing keys (keys missing everywhere; 200 rows, then "and N more"). Docs `docs/antora/modules/ROOT/pages/plugins.adoc`, shots `plugins*.png`.
- Inspector: "Validation" section (`src/hook/plugins/validation.ts`): Errors, one row per invalid result, Objects, Validate now; only for a controller held directly on the selected view-model.
- Gap: no catalog, no per-locale untranslated list, no fallback-used capture, no key usage, no config view; no controller list, no bindings, triggers, renderers or rules; no "no controller" diagnosis.

## 3. Tab model

Decided by the user (2026-12-18): **A**, one tab per detected plugin, i18n and Validation, in the App state group after Router and Store; Messaging moves to Performance between Timeline and Profiler. Order: Overview | Components · Services · Resources | Timeline · Messaging · Profiler · Memory | Router · Store · i18n · Validation | Plugins.

Why it holds (PO, UX, DevEx): both need a list plus detail at full width, which a Plugins panel (rows and tables only) and an inspector section cannot give; Router and Store already set the pattern of "a framework package gets a tab"; showing the tab only on detection means zero noise for apps without the plugin (most apps: neither fixture registers either without `?plugins`/`?plugin`). Detection costs nothing new: `getPlugins()` already lists `au:i18n` and `au:validation` (the latter without a panel), and `getApps().plugins` already carries the labels.

Considered and not chosen: (B) richer sections inside the Plugins tab: keeps the tab count but squeezes a two-axis catalog into rows, and hides validation, which has no panel at all today. (C) a single "Plugins" tab with sub-tabs per plugin: one more click per switch and a nested tablist, the same reasons two-level tabs were rejected in `panel-tab-groups`.

Overflow: the tabs are hidden while undetected, so the default bar is unchanged except for the Messaging move. With both plugins the bar needs about 130 px more (estimate, "i18n" about 45 px, "Validation" about 85 px); at the 554 px default more tabs go to "»" and the active tab always stays in the bar. Menu group lines follow D3b of `panel-tab-groups`. The Messaging move changes the 554 px split; the exact split is re-measured in task 1.2 before the scenarios are trusted.

## 4. Hook bytes

`build/hook.js` is 249,138 bytes against the 249,800 bar (662 free). Measured in the current minified build: the i18n panel and watch code is about 2,000 bytes (1,890 from `record` to the end of `i18nPlugin`, plus the `list` helper and two constants); the validation section about 755.

Plan, chosen: **on-demand page script**. A second IIFE, `build/hook-plugins.js` (vite mode `hook-plugins`, entry `src/hook-plugins/index.ts`, own size bar 16,000 bytes, estimate 6,000 to 9,000 minified), is fetched by the panel with `fetch(chrome.runtime.getURL(...))` (the pattern `reloadAndRecord` already uses, `src/sidebar/sidebar-debug-host.ts:437-438`) and evaluated through `evalCode` into the selected frame the first time the i18n or Validation tab opens. It adds methods to the existing hook object (`Object.assign` onto `__AURELIA_DEVTOOLS_GLOBAL_HOOK__`, a plain object, `src/hook/index.ts:17`), guarded by the build stamp so a second evaluation is a no-op. It reads apps through `getAppRecords(window, hook)` and the existing `di.ts`/`v1.ts` helpers bundled into itself, and listens for the same `devtools-closed` message to restore `tr`.

| Part | Main hook bytes |
| --- | --- |
| i18n panel, watch and teardown entry removed | about −2,000 |
| detection-only `au:i18n` entry (shape check, label, no panel) | about +120 |
| Validation tab | 0 (all in the on-demand script) |
| inspector Validation section | 0 (unchanged) |
| Net | about −1,850 (to about 247,300) |

Zero overhead for pages that never open the tabs: the script is never evaluated. Considered: keeping the code in the main hook (does not fit), panel-side string snippets (untestable and unbundled), moving unrelated hook code out (larger blast radius for the same gain). Risk: CSP. `inspectedWindow.eval` is not subject to the page CSP, the same as the main hook evaluation today; verify-first item V3.

## 5. Missing-translation capture

Yes on both versions, zero overhead when off: the `tr` wrapper exists only while the Missing view records, as the current watch does (restored exactly on Stop, DevTools close or reload; `plugin-api` "Restored"). While recording each `tr` call adds one `exists` and one `getResource` lookup. Recorded kinds: "missing" (no locale in the chain has it) and "fallback" (the active locale lacks it, a later locale answered, with that locale). Text already on the page was translated before recording: the view offers "Re-translate page", which calls `setLocale(getLocale())` so every bound translation runs `tr` again (v2 `src/i18n.ts:157-164`, v1 `aurelia-i18n.js:85-97`). Limits: calls to `i18next.t` that bypass the Aurelia service (app code using i18next directly) are not seen; `<0 key>` plural suffixes are recorded by the base key. One recording per page (the current "One missing keys watch per page" rule carries over).

## 6. Mock (recommended model)

i18n tab, Keys view, 1280 px:

```
┌ Keys | Missing | Config ─ Locale [de ▾] ─ [Filter keys]  Namespace [all ▾]  [☐ Untranslated only] ─ ⟳ ┐
│ Key              ns           en              de             │ forms.nameHint                       │
│ forms.title      translation  Forms           Formulare      │ Namespace  translation               │
│ forms.name       translation  Name            Name           │ en         —  missing                │
│ forms.subtitle   translation  Fill it in      — untranslated │ de         —  missing                │
│▸forms.nameHint   translation  — missing       — missing      │ Active de  shows the key             │
│                                                               │ Used on page (1)                     │
│                                                               │  input.forms-name [title]  Reveal    │
├───────────────────────────────────────────────────────────────┴──────────────────────────────────────┤
│ 4 keys · 2 locales · 1 untranslated in de · 1 missing everywhere                                     │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Missing view: `● Record` / `■ Stop`, `Re-translate page`, `Clear`; table Key | Namespace | Locale | Kind (missing / fell back to en) | Count; footer "2 recorded · not recording". Empty: "Not recording. Record, then use the page or Re-translate page." Recording with nothing yet: "Recording. No missing or fallen-back keys yet."

Config view: two-column property rows: Language `de`, Resolved chain `de → en`, fallbackLng, supportedLngs, Namespaces, defaultNS, keySeparator `.`, nsSeparator `:`, saveMissing `false`, Skip missing keys (`skipTranslationOnMissingKey`) `false`, Loaded `en: translation; de: translation`.

Validation tab, 1280 px:

```
┌ ⚠ 1 field has & validate but no controller: input.email in signup-form  Show ────────────────── ⟳ ┐
│ Controller                 Fields Errors│ forms-page › validation      [Validate] [Reset]        │
│▸forms-page › validation       1     1   │ Default trigger  focusout · Renderers  validation-container│
│ signup-form › controller      3     0   │ Fields                                                   │
│                                         │  Property  Element           Trigger   Rules     Ran     │
│                                         │  name      input.forms-name  focusout  required  yes     │
│                                         │ Rules                                                    │
│                                         │  name   1. required   tag –   when –                    │
│                                         │ Errors                                                   │
│                                         │  name   Name is required.    required                    │
├─────────────────────────────────────────┴──────────────────────────────────────────────────────────┤
│ 2 controllers · 4 fields · 1 error                                                                  │
└─────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Empty states: i18n "No translations loaded yet." when `store.data` is empty; Validation "No validation controller on this page. Controllers appear when a component creates one (`newInstanceForScope(IValidationController)` on Aurelia 2, `NewInstance.of(ValidationController)` on Aurelia 1)." Filter with no match: "No keys match "x"." and the footer "0 of 4 keys match".

Narrow dock (container query, below about 520 px): the list takes the full width and the detail stacks under it; the Keys table keeps Key and the active locale and adds "Untranslated in" (other locales as text); the toolbar wraps the filter to a second line; the footer keeps one line and cuts from the end.

DevTools conventions: view switch as a toolbar segmented control (like Network's Headers/Preview), `⟳` Refresh at the right, one row height, monospace keys, missing cells in `--danger-text`, no colour without a word. Totals and match counts sit only in the footer status bar (decided), not in the toolbar.

## Decisions

**D1 Order and groups.** `PANEL_TABS`: overview, components, services, resources, timeline, messaging, profiler, memory, router, store, i18n, validation, plugins. Groups: overview; inspect; performance (timeline, messaging, profiler, memory); app (router, store, i18n, validation); plugins.

**D2 Visibility.** `barTabs` leaves out i18n unless `getPlugins()` lists `au:i18n`, and Validation unless it lists `au:validation`, kept while unknown and active (the Plugins rule). Plugins is shown only with a plugin that has a panel (unchanged). Leaving an active plugin tab falls back to Components with "i18n tab closed: no i18n on this page" (and Validation's).

**D3 On-demand script.** Section 4. Hook methods added by the script: `i18nSnapshot()`, `i18nUses(key)`, `i18nRecord(on)`, `i18nMissing()`, `i18nRetranslate()`, `i18nSetLocale(lng)`, `i18nElement(n)`; `validationSnapshot()`, `validationRun(id, action)`, `validationElement(n)`. Snapshots are capped (5,000 keys, values cut at 120 characters, 200 controllers) and sanitized with the hook's own rules.

**D4 Plugins tab.** The built-in i18n panel leaves the Plugins tab; Dialogs and page plugins stay.

**D5 Inspector.** The "Validation" inspector section is unchanged.

## Verify first (before building)

- V1 Detection with no panel: `getPlugins()` returns `au:i18n` with `hasPanel: false` and the Plugins tab ignores it (validation already behaves so).
- V2 `TranslationBinding` in `controller.bindings` on the production fixture build: `target` and `ast` readable, literal key from `ast.value`, `[title]` prefix parsed.
- V3 The on-demand script evaluates in the fixtures under their CSP and in an iframe frame, and a second evaluation is a no-op.
- V4 v2 connector fields `trigger`, `validatedOnce`, `propertyBinding` unmangled in the fixture's production build (they are in `dist/esm/index.mjs`).
- V5 Rules metadata key on the production build: `Symbol.metadata` (or `Symbol.for('Symbol.metadata')`) `['au:annotation:validation-rules:__default']` on the forms-page instance.
- V6 The "no controller" case: a throwaway fixture page with `resolve(IValidationController)` (not scoped) shows the binding with no controller. Not committed.
- V7 Real `build/hook.js` size after removing the i18n panel; record the number here.

## Risks / Trade-offs

- Tabs that appear and disappear move the tabs after them; they are last in their group so only Plugins shifts.
- Large catalogs: capped at 5,000 keys with "and N more"; the filter runs page-side past the cap (verify cost in task 3.3).
- Literal keys only for "Used on page" on Aurelia 2; expressions show "(expression)".
- `hook-plugins.js` is a second artifact to keep in step: same build stamp, and the release zip already includes `build/`.

## Migration

The remembered tab id is unchanged for existing tabs; a remembered `i18n` or `validation` tab on a page without the plugin falls back to Components. Rollback: restore the i18n panel module and `PANEL_TABS`.
