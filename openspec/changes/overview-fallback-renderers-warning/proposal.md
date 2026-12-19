## Why

Two user answers of 2026-12-19 (backlog "Round 72"):
- U2 Overview: when an open optional tab (Router, Store, i18n, Validation, Plugins) disappears, the panel falls back to Overview instead of Components.
- U4 YES: Validation "Renderers: none" shows as a warning on Aurelia 1 only ("errors are not shown on the page"); Aurelia 2 keeps the plain fact.

Feature id: `overview-fallback-renderers-warning` (round 72 item 2). Dependencies: `overview-first-and-i18n-columns` (Overview is the first tab, archived), `plugin-tabs` (Validation tab, archived). 0 hook bytes.

Aurelia 1: the fallback works as before apart from the target tab. The Renderers warning is Aurelia 1 only: an aurelia-validation controller without a renderer shows no error on the page, while on Aurelia 2 the `validation-container` and field subscribers are only one way to show errors, so "none" stays a plain fact there.

## What Changes

- A left-out optional tab, remembered or open, falls back to Overview; the announcement "<Tab> tab closed: no <thing> on this page" stays.
- On Aurelia 1 a selected controller with no renderer reads Renderers "none: errors are not shown on the page" in the warning colour; Aurelia 2 reads "none".

## Capabilities

### Modified Capabilities
- `devtools-panel`: fallback tab.
- `validation-tab`: controller detail renderers on Aurelia 1.

## Impact

- `src/panel/panel-app.ts` (two lines), `src/panel/tabs/validation-tab.ts|html|css`.
- Unit: `tests/panel-app.spec.ts` (fallback scenarios), `tests/validation-tab.spec.ts`.
- e2e (written, QA runs): the Validation spec on the Aurelia 1 fixture (its `plugin-demo` controller has no renderer).
- Docs: `docs/user-guide.md` (tab fallback, Validation Renderers), Antora `index`, `plugins`, `validation`.
