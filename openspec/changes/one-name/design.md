## Context

`messaging-tab.ts:854` and `:862` build "App <n>"; the names of the switcher come from the Overview cards. `flow-chains.ts:130` writes ` · `, `validation-tab.html:30` writes ` › `.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. How the switcher names two apps with the same root name, and use exactly that.
2. Services writes "Root container (app 2)": the audit does not name it. Leave it and report it.
3. Search, Copy and announcements that hold one of the old names.
4. Which strings agents or tests in `e2e/` compare.

## Decisions

- One function gives the name of an app; Messaging calls it.
- The dot joins a component and its property, also on the buttons of a hop. The ` · ` between other facts stays.
- Title of Close in the Timeline: "Close the file and show the live Timeline". In the Profiler: what is shown there afterwards.
- "Load…" keeps its longer title in the notices, because no Profiler is on the screen there.

## Risks

- Messages of one app must still be found when its name is not known yet: then "App <n>" stays.
