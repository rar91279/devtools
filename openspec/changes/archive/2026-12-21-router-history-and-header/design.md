## Context

Read on HEAD `bb7b71d3`. Bytes (built): `build/hook.js` 254,206, `hook-plugins.js` 16,707, pre-hook 3,714. Panel-side only.

At HEAD (all open):
- `router-tab.ts:872` `selectHistory` matches `node.active && node.finalPath === item.instructions`; an older item finds nothing and the detail does not move. `routeForPath` (`:687`) already maps a path to a route through `debugHost.testRoute`.
- `router-tab.html:11-18` `.router-header` row: "Path" label, current path button, "URL …" when it adds a query or fragment, "Title "…"" (quoted, `currentTitle` at `:320`), navigating dot. Container queries already hide the title below 720 px and the URL below 480 px.

## Verify first

1. Unit: History with two items, the current route `users/2`; selecting the older `about` item selects the `about` route; fails at HEAD.
2. Check `routeForPath` with `instructions` that carry a query or fragment (it strips them) and with a parameterised route (`users/1` while `users/2` is current: the same route node; the detail shows the route config, which is right).
3. Grep `e2e/` and `e2e/docs/` for `router-header`, `router-title`, `router-url`, "Title " and the "Path" label.

## Decisions

**D1 History fallback.** `selectHistory` keeps the active match first; else `await this.routeForPath(item.instructions)`; a stale answer (another item selected meanwhile, compare `historyKey`) is dropped; no match: announce and keep the detail.

**D2 One row.** The path button moves into `.navigate-bar` before the "Navigate" label; its title reads "Select the current route", then "URL <url>" when `showCurrentUrl`, then "Title <title>", each on its own line. `currentTitle` loses the quotes. `.router-header` and its CSS go; the progress line stays under the bar.

## Not done

- 2.15 Config rows without defaults: round 83 with the top findings 2.9-2.15.
