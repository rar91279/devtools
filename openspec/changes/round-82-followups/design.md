## Context

Read on HEAD `a4a9c47e`. Bytes (built, `dist/` current): `build/hook.js` 254,451, `hook-plugins.js` 16,707, pre-hook 3,714. Panel-side only.

At HEAD (all open):
- `router-tab.css:46` `.router-current { flex: 0 1 auto; max-width: 40% }` next to `.navigate-input { flex: 1 1 auto }`.
- `router-tab.ts:688` `routeForPath` sends `path.split(/[?#]/)[0].replace(/^\/+/, '')`, so "/" becomes "" and `testRoute` (`src/hook/router.ts:468`) answers "Path must be a non-empty string". The hook strips leading slashes itself (`relative = bare.replace(/^\/+/, '')`).
- `profiler-tab.ts:468` `scriptTitle` is "Open <name> in Sources"; `fileOf` (`:120`) exists.

## Verify first

1. Unit: `routeForPath('/')` on a host stub that answers like the hook (empty string -> error) returns null at HEAD; then with the fix the host receives "/".
2. Hook unit (no hook change): `testRoute(records, '/')` on a v2 router with `{ path: '' }` returns `route: ''`, and on Aurelia 1 with `route: ['', 'home']` returns the route the Router tree node carries as `path`. If Aurelia 1 answers `home` while the node path is `''` (or the reverse), match the node by `n.path === route || pathsOf(n).includes(route)` panel-side, still 0 hook bytes.
3. Grep `e2e/` for `router-current` width checks; the e2e that only checks the row fits gets one more assertion: at 1280 px the button's `scrollWidth <= clientWidth`.

## Decisions

**D1** `.router-current { flex: 0 0 auto }`, `max-width: 40%` and the ellipsis stay.

**D2** `routeForPath` sends `path.split(/[?#]/)[0] || '/'`; no hook change, no change to the Check match input.

**D3** `scriptTitle`: "Open <name> in Sources (<file>)" when the script has a URL; the loaded-profile title stays.

## Not done

- Nothing new visible; the noise pass has nothing to cut here.
