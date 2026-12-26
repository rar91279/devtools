## Context
Checked at HEAD: `hasPluginPanels` is true for i18n or Validation alone; `OWN_TABS` in `plugins-tab.ts` adds the two rows; `pluginLinks` in the Overview sends them to their tabs.

## Verify first
- What else reads `OWN_TABS`, `tab` of a row, "own tab" and the package versions of the two; remove what is dead.
- The versions of i18n and Validation stand in the detail of these rows. Check that Libraries in the Overview shows them; when not, say so in the report.
- "Plugins tab closed: no plugin panels on this page" after a reload.

## Decisions
- `hasTimelinePlugins` stays: the two still add Timeline rows.
- One list says which plugins have a tab of their own, read by the tab and by the Overview.
- The Overview line goes when only such plugins are there: empty means hidden.
- A plugin with only an inspector section or Timeline rows keeps its name in Overview. Its link leads to Plugins only while that tab is shown; otherwise it is plain text.

## Noise review
Two rows, two links and in many apps one tab less.

## Answers to "Verify first"
- `OWN_TABS`, the `tab` of a row, `openTab` and the "own tab" styles were read by the Plugins tab only, `pluginLinks` by the Overview only. All are gone, and so are the i18n and Validation entries of `pluginPackageVersion`, which now serves Dialogs alone.
- Libraries in the Overview shows both versions: the package list of Aurelia 1 names `aurelia-i18n` and `aurelia-validation`, and on Aurelia 2 every `@aurelia/*` package is listed except the internal ones. A version equal to that of Aurelia stands in the title of the list and in the tooltip.
- "Plugins tab closed: no plugin panels on this page" comes with the next plugin list, also when i18n and Validation stay.

## Where the plan was too short
- An Aurelia 1 app creates its `DialogService` with the first component that injects it, and nothing announces that. Before, i18n or Validation kept the Plugins tab open, so Dialogs was found there; without them the tab would stay away until a reload. So while an Aurelia 1 page has no plugin panel, the panel reads the plugin list again after a tree change, at most every 250 ms, and stops with the first panel. This also helps an app with aurelia-dialog alone.
- One list of the plugins with a tab of their own is left, in `overview-tab.ts`. The Plugins tab needs none: the hook gives those two no panel.
- The hook names only its built-in plugins per app (i18n, Dialogs, Validation), so in the Overview the line can say only "Dialogs" today.

## Results
The page scripts did not change: hook.js 257,939, hook-plugins.js 18,705, hook-agents.js 29,980, prehook.js 3,714 bytes.
