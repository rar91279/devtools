## Why

Feature R101/7 (group 2, M). Depends on R101/1 (the largest cost of the round).

On Aurelia 1 neither an agent nor the Router tab learns which guard stopped or redirected a navigation. It is the open part of debugging job 6.

## What Changes

- The event of a cancelled or redirected navigation names the guard, `canActivate of InvoiceList` or `authorize of AuthorizeStep`, when only one can have done it.
- An agent reads it in the rows of `aurelia_timeline`.
- The Router tab writes "redirected to orders by canActivate of InvoiceList" and "cancelled by canActivate of InvoiceList" in the line it has. When it is not sure, the words stay as they are.
- A `canDeactivate` of the page that leaves is not named; it goes to the backlog.

**Aurelia 1:** only for Aurelia 1. Aurelia 2 stays as it is.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `router-inspection`: Guard of an Aurelia 1 navigation
- `panel-router-tab`: A guard is named only when it is sure; Why a navigation was cancelled
- `agent-tools`: Cancelled navigations in the panel's words; Ten debugging jobs

## Impact

- `src/hook/router-v1.ts`, `src/shared/types.ts`, `src/shared/cancel-text.ts`, `src/panel/tabs/router-tab.ts`, the e2e spec of the debugging jobs
- Bytes, measured in a scratch build: `hook.js` +800, without the check that the page is loaded; at most 850
