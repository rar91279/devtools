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
