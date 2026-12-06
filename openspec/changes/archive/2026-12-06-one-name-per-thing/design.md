# Design

## Context

Words only, plus two removed toggles (Router "Show full paths"; "Pending only" while nothing is pending). Every new word follows `design-constraints.md` §10 (round 10 rows).

## Decisions

**D1 Track updates.** Settings label "Track updates", hint "Outlines a component on the page when it re-renders, counts updates in the tree and lists them under Updates. (Alt+U)"; Alt+U announces "Track updates on" / "Track updates off"; "Not available for Aurelia 1" stays. Pref key unchanged. Components toolbar: "Clear counts" always rendered as text; disabled while tracking is off (title "Turn on Track updates in Settings to count updates") or while all counts are 0; no `×0` form; the toolbar does not shift.

**D2 Messaging words.** "Show listeners" -> "Show subscribers"; "No listeners." -> "No subscribers."; "Delivered to" -> "Received by"; "Nobody was subscribed." -> "No subscribers received it."; "Loading channels and signals..." -> "Loading subscribers…"; row counts "N listeners" -> "N subscribers". The tab title may say "event aggregator" once.

**D3 Tree badges.** The "template" badge goes (the row name already is `if`, `repeat`, `with` …); a repeat's count reads "<n> items"; "containerless" -> "no host element"; "shadow" -> "shadow DOM"; "attribute" stays. Pending badge "activating <s> s" / "activating" (titles "Still activating after <s> s. A lifecycle hook (binding, attaching, loading …) is waiting." / "Still activating."). Promise branch badges keep "pending" / "resolved" / "rejected". Screen-reader words follow the visible ones. Search matches old and new words.

**D4 Activating toggle and count.** The toggle renders only while at least one row is activating, text "Still activating (<n>)", `aria-label` "Show only components that are still activating", `aria-pressed`. When the last one settles while it is on, the toggle turns off and goes. On Aurelia 1 it never renders. The tree count reads "<n> components" (one: "1 component"); while searching "<i> of <n> matches" stays.

**D5 Inspector line.** "Still activating (2.3 s)." / "Still activating." and "Waiting for <child>." (link unchanged).

**D6 Services.** A header row "Service", "Lifetime", "Created" (and "Origin" only when two or more categories are on). The state marker becomes "yes" in Created for instantiated singletons, empty otherwise; accessible names are unchanged. Container tree counts read "<n> services". Under the toolbar: "<n> services shown, <m> hidden by the filters" (only when m > 0).

**D7 Router.** "Test" -> "Check match" (`aria-label` "Check which route matches without navigating"); result lines unchanged. Detail values drop the " (aui-N)" suffix. Full paths always (checkbox, its storage key and its row removed). Current-route header labels "URL" and "Title". Aurelia 1 root right column empty instead of "(not loaded)".

**D8 State texts (H9).**

## Copy (before -> after)

| Where | Before | After |
|---|---|---|
| Settings | "Flash components on update" | "Track updates" |
| Alt+U | "Update highlighting on/off" | "Track updates on/off" |
| Components toolbar | "Clear counts" / `×0`, absent while off | "Clear counts", disabled while off |
| Timeline message row | "Show listeners" | "Show subscribers" |
| Messaging detail | "Delivered to", "Nobody was subscribed." | "Received by", "No subscribers received it." |
| Messaging | "No listeners.", "Loading channels and signals..." | "No subscribers.", "Loading subscribers…" |
| Tree badges | "template", "×2", "containerless", "shadow", "pending 2.3 s" | none, "2 items", "no host element", "shadow DOM", "activating 2.3 s" |
| Components toolbar | "Pending only" always | "Still activating (2)" only while something is activating |
| Tree count | "32" | "32 components" |
| Inspector | "Activation pending for 2.3 s." | "Still activating (2.3 s)." |
| Services list | no headers, "app" chip on every row, `●`/`○` | "Service", "Lifetime", "Created"; "yes"; origin only when mixed |
| Services tree | "11" | "11 services" |
| Services summary | "11 of 185" | "11 services shown, 174 hidden by the filters" |
| Router | "Test" | "Check match" |
| Router values | `home-page (aui-32)` | `home-page` |
| Router | "Show full paths" checkbox | full paths, no checkbox |
| Router header | "url", "title" | "URL", "Title" |
| Router v1 root | "(not loaded)" | empty |
| Router detail empty | "Select a route in the tree" | "Select a route to see its config, params and hooks." |
| Router sections | "None" | "No params", "No query params", "No data" |
| Store loading | "Loading store..." | "Loading store…" |
| Store | "Time travel unavailable on this page" | "Time travel is off: this store does not keep past states." |
| Store | "State not kept" | "This store does not keep the state of past actions." |
| Store error | "Could not read store." | "Could not read the store." |
| Reactivity | "No reactive dependencies" | "This component has no getters that depend on observed values." |
| Profiler | "Awaited" column | "Waiting" |
| Tree search `aria-label` | "Search components" | "Find component" |
| Pane fallback announcement | "Switch to the Aurelia tab" | link text unchanged, announces "Click the Aurelia tab at the top of DevTools" |

## Aurelia 1 and 2

D4 never renders on Aurelia 1; D7's root column applies to Aurelia 1. The rest is framework-independent.

## Risks

- Many e2e selectors use old words: each is updated in this change; grep for the "Before" column.
- Search on old badge words: search keeps matching old and new words for one release.

## Out of scope

The Messaging `unsupported` notice, hiding tabs by content.
