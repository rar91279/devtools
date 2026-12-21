## Context

Read on HEAD `e90e8071`. Bytes (built): `build/hook.js` 254,206 of 260,000, `hook-plugins.js` 16,707, pre-hook 3,714.

- `src/hook/di-snapshot.ts` `heldFields`: per instance one entry `{ c, keys: [name, ...], lifetime }`; an alias resolver (strategy 5) is followed to its target, so both the alias key and the target key land in `keys`, in the container's registration-map order. The hook sends no per-key lifetime, so the panel cannot see which key is the alias. Changing that costs hook bytes, which the user ruled out.
- `src/sidebar/components/inspector-view.ts` line 259: `rows.push({ name: held.keys.join(', '), registrationName: held.keys[0], key: held.keys[0], ... })`. `showDependency` sends `dep.registrationName ?? dep.name` to the Services tab.
- Fixture: `e2e/fixtures/aurelia-app/src/services.ts` registers `Registration.aliasTo(IAppConfig, ISettings)`; `di-modes.ts` has `readonly settings = resolve(ISettings)`, so its held row should read two names today.

## Verify first

1. Unit in `tests/inspector-view.spec.ts`: a held entry `{ field: 'http', keys: ['HttpClient', 'IHttpClient'] }` must render one row named `IHttpClient` whose title contains "a.k.a. HttpClient". It fails at HEAD.
2. On the v2 fixture (QA, or a quick read of `listRegistrations` output in a unit fixture): the `di-modes` `settings` row lists both `IAppConfig` and `ISettings`, and the Services tab lists `ISettings` as its own registration in the same container, so Show in Services can select it by that name. If Services does not list the alias key, Show in Services keeps `keys[0]` and the design says so.

## Decisions

**D1 Which key is shown (panel only).** Pick, in order: (a) the key whose name, without a leading `I` before a capital, equals the field name ignoring case (`settings` -> `ISettings`); (b) else the first interface-style key (`/^I[A-Z]/`, the alias form `DI.createInterface` gives, `IHttpClient` over `HttpClient`); (c) else `keys[0]`. This is what "the key that points at the class" looks like from the panel without hook bytes. `shortcut: name heuristics, not the alias flag; upgrade with a per-key alias flag from the hook if a real app shows the wrong name`.

**D2 Tooltip only.** The row title gets "a.k.a. <other keys>" as its own line (joined with the existing "from Root · singleton" parts by "; " like the other parts). Nothing new on the row; the narrow and wide layouts stay as they are.

**D3 One key everywhere.** `name`, `registrationName` and `key` all take the shown key, so the link text, the link title "Show <name> in Services" and the Services lookup agree.

**D4 Single key unchanged.** A held entry with one key renders exactly as today (no "a.k.a.").

## Not done

- No hook change; no per-key lifetime.
- Declared (`inject`) rows already show one name; unchanged.
