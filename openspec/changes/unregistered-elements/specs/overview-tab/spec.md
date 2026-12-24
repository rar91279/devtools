## MODIFIED Requirements

### Requirement: Overview data from existing calls
The Overview tab SHALL read the apps through the existing `getApps` hook call, roots and counts from the component tree, the route and route count from `getRouterSnapshot`, errors from `getErrorCounts`, and unregistered elements from `getUnknownElements`; recording states and frames SHALL come from the panel shell. Package versions SHALL come from devtools-settings "Exact Aurelia version when proven".

#### Scenario: Per-app fields [unit]
- **WHEN** `getApps()` runs with two app records, only the first with a router and a store
- **THEN** the first summary has `router: true` and `stores: ['default']`, the second `router: false` and `stores: []`

## ADDED Requirements

### Requirement: When the overview reads
The Overview tab SHALL read when it is shown and when the tree changes, and SHALL NOT poll or observe the page for it.

#### Scenario: Hidden tab [unit]
- **WHEN** another tab is shown
- **THEN** the Overview makes no read until it is shown

### Requirement: Unregistered elements
`getUnknownElements()` SHALL return hyphenated tags that a rendered Aurelia component's own template contains, that have no Aurelia custom element and no `customElements` definition, once per tag and component name with a count, at most 50. Content from `innerHTML`, content outside Aurelia views and the live page of an `enhance()` root SHALL NOT be returned. It SHALL run only when called.

#### Scenario: Missing import [unit]
- **WHEN** the template of `app` contains `<user-crad>` twice and nothing registers it, on Aurelia 1 and 2
- **THEN** the result is one entry with tag `user-crad`, component `app` and count 2

#### Scenario: Known elements [unit]
- **WHEN** the view holds a registered component, a defined web component, a containerless component, a component being removed or hidden from `$au` lookups, and an unknown tag set through `innerHTML`
- **THEN** the result is empty

#### Scenario: Quiet fixtures [e2e]
- **WHEN** the Overview is shown on the unchanged Aurelia 2 and Aurelia 1 fixtures
- **THEN** no unregistered element is listed

### Requirement: Unregistered elements in This page
The "This page" list SHALL also show each unregistered element as "<tag> in <component> is not registered", with a link that selects the component; the tooltip SHALL give the count and say what to do. Without one the list SHALL stay as it is, and an otherwise empty section SHALL stay hidden.

#### Scenario: Unregistered element [unit]
- **WHEN** the read returns `user-crad` in `app` with count 2
- **THEN** "This page" has one item that names the tag and `app`, and its link selects `app` in Components
