# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>`.

## 1. Spike and fixture

- [ ] 1.1 Add `@aurelia/i18n`, `@aurelia/validation`, `@aurelia/validation-html`, `@aurelia/dialog` to the v2 fixture (same rc as `aurelia`), normalise `bun.lock` (sed rule from the round rules, then `bun install --frozen-lockfile`). Add the `/forms` route (validated `name` field, locale switcher `en`/`de`, "Open dialog" button) and `src/fixture-plugin.ts` registering a `cart` plugin through the page API. On the production fixture (4174) confirm in the console that `I18N`, `IDialogService`, `controllers`, `settings`, `results`, `objects`, `addObject` and `validate` keep their names; record the result in `docs/team/aurelia-capabilities.md` §7. Update route-count e2e assertions.

## 2. Registry (hook)

- [ ] 2.1 Types block `plugin-api-v2` in `src/shared/types.ts`; `plugins-changed` in `HookEventKind`.
- [ ] 2.2 `tests/hook-plugins.spec.ts`: register/unregister/ignore invalid, ready handshake, provider isolation (throw, slow, caps, sanitize), context fields, actions, legacy events (moved normaliser tests keep passing), `plugins-changed` emission. Implement `src/hook/plugins.ts`; switch `install.ts` from the external panel bridge to it and expose the methods.

## 3. Built-ins (hook)

- [ ] 3.1 `tests/hook-plugin-builtins.spec.ts` with fakes: i18n rows and locale action, dialog table and empty row, validation detection by shape, rows and "Validate now"; skipped silently on shape mismatch and on Aurelia 1. Implement `src/hook/plugins/{i18n,dialog,validation}.ts`, reading services through `getByName` + `resolverInstance` only.

## 4. UI

- [ ] 4.1 `tests/plugin-content.spec.ts`: rows, table headers, actions with choices, text-only rendering, error + Retry, slow note, truncated note. Implement `src/sidebar/components/plugin-content.ts|html`; register in both `main.ts` files.
- [ ] 4.2 `tests/inspector-view.spec.ts`: plugin sections after built-ins, collapsed by default, no pull while collapsed, expanded pull, action re-pull, action error text. Debug host methods in `sidebar-debug-host.ts`.
- [ ] 4.3 `tests/plugins-tab.spec.ts` and `tests/panel-app.spec.ts`: conditional tab, order, listbox, Refresh, fallback to Components with the announcement. Implement `src/panel/tabs/plugins-tab.ts|html|css` and the conditional entry in `panel-app.ts`.

## 5. E2E, docs, build

- [ ] 5.1 `e2e/tests/plugins.spec.ts`: Plugins tab lists `cart`, `i18n`, `Dialogs`; change locale to `de`; open the dialog and see it listed; form "Validate now" shows the error row; the v1 fixture shows a page-API plugin registered by a test script.
- [ ] 5.2 Sync `openspec/specs` (`plugin-api`, `plugin-ui`, `devtools-panel`); new user guide section and Antora page `plugins.adoc` ("Plugin API" with the registration snippet, limits and the experimental note); remove the Known limitations line about `aurelia-devtools-panel-data`; screenshots.
- [ ] 5.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
