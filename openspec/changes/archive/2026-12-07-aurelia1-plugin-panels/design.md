# Design

## Context

`builtIns` in `src/hook/install.ts` reads only Aurelia 2 app records: `i18nPlugin(registeredInstance(container, 'I18N'))`, `dialogPlugin(registeredInstance(container, 'IDialogService'), registered)`, and `validationPlugin()` when `IValidator` is registered. `i18nPlugin` checks `getLocale`, `setLocale` and `i18next`; `dialogPlugin` reads `controllers` and each dialog's `settings.options.modal`/`lock` and `controller.definition.name`; `validationPlugin` finds a view-model property with `validate`, `addObject` and a `results` array and reads `valid`, `propertyName`, `message` of each result. `v1Instance(container, test)` (`src/hook/v1.ts`) finds an existing singleton or instance in a v1 container chain by shape, without creating one. The v1 fixture's `?plugin` switch (`src/plugin.js`) registers only the page-API plugin "V1 Cart".

Aurelia 1 facts (checked 2026-12-07 in the published packages aurelia-i18n 4.0.4, aurelia-dialog 2.0.0, aurelia-validation 2.0.0, downloaded for this check and not installed in the repo): `I18N` keeps `i18next` and has `getLocale`, `setLocale` (`aurelia-i18n.js:84-141`, `dist/native-modules`), and `configure` creates it (`:1405`, `container.get(I18N)`); `DialogService` keeps `controllers`, `hasOpenDialog`, `hasActiveDialog` (`aurelia-dialog.js:104-107`) and `open` (`:180`), is not registered at configure, so it exists once something injects it; a `DialogController` keeps `settings` (`chunk.js:48`) and, once shown, the composed `controller` (`aurelia-dialog.js:150`); settings have `lock` and no modal option (`DefaultDialogSettings`, `:8-15`); `ValidationController` keeps `results`, `objects` and has `validate`, `addObject` (`aurelia-validation.js:664-686`, `:717`, `:824`); `ValidateResult` keeps `valid`, `propertyName`, `message` (`:75-81`); configure registers the `Validator` instance (`:506`), a `StandardValidator` with `validateProperty` and `validateObject` (`:339`, `:348`).

## Decisions

**D1 Find.** `builtIns` also walks `v1Records(getAppRecords(…))` and, per root container, uses `v1Instance` with shape tests in `v1.ts`: `isV1I18n` (`getLocale`, `setLocale` functions and an `i18next` object), `isV1DialogService` (`controllers` array, `open` function, `hasOpenDialog` boolean), `isV1Validator` (`validateProperty`, `validateObject` functions). Never `container.get`. A built-in is offered when either version provides it; v2 first.

**D2 i18n.** `i18nPlugin(instance)` unchanged: rows Current locale, Available locales, Fallback, Namespaces; action "Change locale".

**D3 Dialogs.** `dialogPlugin(service, registered, version)`: on v1 it is listed only when the service exists (Aurelia 1 has no registration before first use); the table "Open dialogs" has the columns Component, Lock, Order; Component is `componentName(dialog.controller)`, else the `settings.viewModel` class name, else the `settings.viewModel` string (a module id), else "anonymous"; Lock is `settings.lock`. "No open dialogs" as on v2.

**D4 Validation.** `validationPlugin()` unchanged; offered on v1 when a v1 `Validator` instance exists. Its section, rows and "Validate now" work on a v1 `ValidationController` as they are.

**D5 Fixture.** `package.json` devDependencies `aurelia-i18n` (^4.0.4), `i18next` (the range aurelia-i18n asks for), `aurelia-dialog` (^2.0.0), `aurelia-validation` (^2.0.0), installed from the public registry (`--registry https://registry.npmjs.org`), so `bun.lock` names no private registry. With `?plugin`, `main.js` also configures `aurelia-i18n` (inline resources: en `greeting` "Hello", de `greeting` "Hallo"; `lng: 'en'`), `aurelia-dialog` and `aurelia-validation`, and `app.js` adds the route `plugin-demo` (title "Plugins demo"), so nothing changes without `?plugin`. `pages/plugin-demo` shows `<p t="greeting"></p>`, a "Name" input bound `value.bind="name & validate"` with `ValidationRules.ensure('name').required()` and a `ValidationController` (`NewInstance.of`), and a button "Open dialog" that opens `components/fixture-dialog` (text "Fixture dialog", button "Close"). The App's Plugins card link reads "Turn on plugins (i18n, validation, dialog and the V1 Cart page-API plugin)" and the on-state hint "Plugins are on: i18n, validation, dialog and V1 Cart."

**D6 Stop rule.** A plugin that cannot be configured in the webpack fixture is dropped for Aurelia 1: its panel is not offered on v1, the guide's Aurelia 1 section says so, and the user is told.

## Copy

No new extension text (Component, Lock, Order, "Open dialogs", "No open dialogs", the i18n rows and "Change locale", the Validation rows and "Validate now" are v2's). Fixture only: the D5 link, hint, page and dialog texts.

## Risks

`i18next` is a sizeable fixture-only dependency; it never reaches `dist`. Shape tests could match an app object that is not the plugin's service; they need the exact combination of members listed in D1.
