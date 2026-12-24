## Context
Without a recording the page already keeps: page errors, unhandled rejections, lifecycle errors and failed navigations (`createErrorLog`, the last 200, pushed through `onErrors`), and `getUnknownElements()` on demand. The panel side knows mixed versions (`libraries().mixed`). Aurelia warnings are caught only while the Timeline records its Warnings layer, because a wrapped `console.warn` makes Chrome name our hook as the source of every warning of the page (`install.ts`, "console.warn is the page's own"). architecture.md section 4: no contract changes; the merged row is a panel type.

## Verify first
- The cost of `getUnknownElements()` for 2,000 components: 12 to 16 ms in the unit benchmark of round 93.
- What `errors.clear()` without an id leaves behind in the tree badges and the inspector.

## Decisions
- **An own tab, not a view of the Timeline** (both experts). In the Timeline it would look as if one had to record first; Record, Save, layers and exclude rules do not fit.
- Place and visibility differ between the experts. UX: after Resources, always there. DevEx: last, hidden until the first problem. Decision: DevEx. "Empty means hidden" is the user's rule, and as the last tab it moves no other tab. Once shown it stays until the page is left, also after Clear.
- To appear without being opened: the shell reads `getErrors()` once when the page is connected and then listens to the push. Unregistered elements are read once after the first tree and when the Overview or Problems is shown. No polling.
- Warnings: those the Timeline holds, plus unregistered elements and mixed versions. In the Warnings filter one line says "Aurelia warnings appear here while the Timeline records." with a button to the Timeline. No Record button here: one place starts recordings.
- "Still activating" is not a problem: slow is not broken. The Overview shows it.
- Merge by kind, message, component and source line; newest time, number behind the message. The log keeps 200 errors, so once it is full a number reads "3+".
- Row: icon with a word for screen readers, message, component, source line, time. Narrow: time goes first, then component; both stay in the detail.
- Clear empties the error log and the tree badges. Unregistered elements and mixed versions come back with the next read, because they are still true.
- No badge on the tab.
- Empty after Clear: "No problems. Errors appear here as they happen." Errors before DevTools opened are unknown, so the page says in the docs, and the empty text adds "Reload the page to catch errors from its start."

## Noise review
One tab, only when there is something in it. The chips show only when there are both errors and warnings.
