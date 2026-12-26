# Test fixtures

`aurelia-app` is the Aurelia 2 fixture and `aurelia1-app` the Aurelia 1 fixture. The e2e suite builds and serves them.

## Trying the plugin tabs on the fixtures

To try the tab on the test fixtures, use the **Plugins** card at the top of
their home page. On the Aurelia 2 fixture, **Turn on plugins (i18n,
validation, dialog and the Cart page-API plugin)** reloads the page with
Cart and Dialogs panels and the i18n tab, and **Forms** shows the Validation section
(select `forms-page`). On the Aurelia 1 fixture, **Turn on plugins (i18n, validation,
dialog and the V1 Cart page-API plugin)** adds the V1 Cart panel and the i18n tab, and
`/plugin-demo` adds Dialogs and the Validation section (select
`plugin-demo`). **Turn off plugins** goes back.

## Trying the seeded faults

`?fault=1` to `?fault=10` opens either fixture as a small shop with one fault, for the debugging jobs of agents
(`e2e/helpers/agent-jobs.ts`). `src/shop/start` has the module of each fault.
They are part of the main script, so that nobody can read a fault as a small script of its own. Keep comments on the fault out
of `src/shop`: a model can read the source map. Without the parameter nothing of it starts. In the Aurelia 2 fixture every
class with a decorator needs a name of its own, or the build fails.

## Trying Reactivity on the fixture

Try it on the fixture: select Main Counter. Its `value` comes from
`app · counter` (`twoWay`), reacts with `valueChanged()`, `@watch
logValue()` and `get doubled`, and goes to `counter-badge · count` (`toView`,
"reacts: countChanged()").
