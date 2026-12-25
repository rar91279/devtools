## Context
Read in `@aurelia/router` 2.0.0-rc.2, `_cancelNavigation`: the event holds `reason` = "guardsResult is <x>".
- `false`: a `canLoad` or `canUnload` returned false (the only four places that set it).
- an instruction tree: a guard returned another route; the router then starts a new navigation to it.
- `true`: the route is unknown (`erredWithUnknownRoute`), **or** the router restores the old route after an error. In the second case a `navigation-error` with the same id came just before.

## Verify first
- The three texts on the fixture: a guard that returns false, one that returns a route, `/nope`.
- That the error event of the same id always comes before the cancel event, with `restorePreviousRouteTreeOnError` on (default) and off.

Result, with `@aurelia/router` 2.0.0-rc.2 on a scratch page in headless Chrome:
- A guard that returns false: "guardsResult is false". One that returns a route: "guardsResult is [VPI(c:'about')]", so not the plain name. `/nope`: "guardsResult is true".
- Restore on: the error event comes first, then "guardsResult is true" with the same id. Restore off: an error event only.
- A guard that redirects to a failing route: the first navigation gets an error event after its cancel event, so a later cancel of it reads "cancelled".

## Decisions
- The hook sends the text as it is, as `reason` on cancel events only. The words are made in one pure function in `src/shared/`, since round 96 needs them for agents too: `cancelText(reason, failedBefore)`.
- `failedBefore`: the tab saw an error of the same navigation id on the same page. Ids start again after a reload, so the next start of an id forgets its error. This does not depend on whether the page signal or the new page's events arrive first.
- An unknown text, an older router without `reason`, or an error before: "cancelled". Never a guess.
- Shown in Details of History, in the result line under Navigate ("Navigation to /nope was cancelled: no route matches", and "Navigation to /admin was redirected by a guard") and in the announcement. The text after "guardsResult is" is never shown; the new navigation has its own row.
- Timeline and Profiler rows stay as they are: no byte for a second place, and `timeline.adoc` is the user's unfinished edit.

## Noise review
A few words more in a row that was not an answer before.
