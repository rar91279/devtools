## Why
Validation says "No errors." before anything was validated, "Used by components (none)" reads like dead code, 25 of 27 keys in i18n on Aurelia 1 belong to the library, and Used in lists the same name again and again. Feature: round 98 item 12, review points 7 (Validation, Services) and 12 (i18n, Resources, guide). Depends on: `hook-headroom-round-98` (hook-plugins.js), `one-notation`.

## What Changes
- Validation: `Not validated yet.` and no zero until there is a result.
- Services: one muted line in place of the empty section, `No component injects it. Services are not checked.`
- i18n on Aurelia 1: the keys of the library are hidden behind the chip `Framework`, title `Show the 25 keys of aurelia-i18n`.
- Resources, Used in: one row per name, `counter · 2 instances · 2 rendered`, title `Select the first counter in Components`.
- Plugin guide: how a plugin says that its data changed, with a test that keeps it true.

## Capabilities
### Modified Capabilities
- `validation-tab`, `services-tab`, `devtools-panel`, `resources-tab`, `i18n-tab`, `plugin-api`.

## Impact
`src/hook-plugins/validation.ts`, `src/hook/plugins/validation.ts`, `validation-tab.*`, `services-tab.*`, `i18n-tab.*`, `resources-tab.*`, `src/shared/types.ts`; validation.adoc, services.adoc, i18n.adoc, resources.adoc, plugins.adoc.
