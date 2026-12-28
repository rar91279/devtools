## Context

The Overview reads `app.plugins` (built-ins only). `debugHost.getPluginPanels()` lists the panels of the app as well; the Plugins tab reads it only while it is shown. The panel knows whether the page has a plugin panel, because the tab is left out otherwise.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. What `getPluginPanels()` without an id runs in the page: an app's own plugin must run no code for a list of names. If it does, use the call that decides whether the tab is shown.
2. How a plugin names itself when two have the same label.
3. Which row is "the page before": the last finished navigation row of the same page load.

## Decisions

- Built-in names first as today, then the app's own in the order of the Plugins tab, each once. i18n and Validation stay out, they have tabs.
- A link selects that plugin in the Plugins tab.
- With several apps the panels of the page stand in the first app only when the list cannot say which app they belong to; write it down.
- `From` uses the path the row before ended on, after a redirect the new one. A failed or cancelled navigation is no page.
- Payload has its own open state for navigation rows and starts closed; once opened it stays open for navigations.

## Risks

- A rolling buffer can drop the page before; then there is no `From`.
