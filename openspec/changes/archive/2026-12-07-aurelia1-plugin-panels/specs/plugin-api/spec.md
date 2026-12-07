## ADDED Requirements

### Requirement: Aurelia 1 built-in i18n panel
On Aurelia 1 apps that configure aurelia-i18n, the hook SHALL provide the panel "i18n" with the same rows and "Change locale" action as on Aurelia 2, reading the existing `I18N` instance by shape, never through `container.get`.

#### Scenario: v1 locale [unit]
- **WHEN** a v1 root container holds an `I18N`-shaped instance with locale `en` and resources `en`, `de`
- **THEN** `getPlugins()` lists "i18n" and its panel shows Current locale `en` and Available locales `en, de`

### Requirement: Aurelia 1 built-in dialog panel
On Aurelia 1 apps with an existing aurelia-dialog `DialogService`, the hook SHALL provide the panel "Dialogs" with the table "Open dialogs" (Component, Lock, Order) or the row "No open dialogs"; without a service instance the panel SHALL NOT be listed and the hook SHALL NOT create one.

#### Scenario: No service yet [unit]
- **WHEN** no v1 container holds a `DialogService`-shaped instance
- **THEN** `getPlugins()` does not list "Dialogs"

#### Scenario: Open dialog [unit]
- **WHEN** the v1 service's `controllers` holds one dialog with `settings.lock` true composed from a class `FixtureDialog`
- **THEN** the table has the columns Component, Lock, Order and one row naming the dialog component with Lock true

### Requirement: Aurelia 1 built-in validation section
On Aurelia 1 apps with an aurelia-validation `Validator` instance, the hook SHALL provide the inspector section "Validation" for a view-model holding a `ValidationController`, as on Aurelia 2.

#### Scenario: v1 errors [unit]
- **WHEN** a v1 view-model holds a `ValidationController`-shaped object whose `results` has one invalid result for `name`
- **THEN** the section shows Errors 1 and a row "name" with the result's message
