## MODIFIED Requirements

### Requirement: Page access for the on-demand plugin script
The hook SHALL offer `build/hook-plugins.js` one read-only entry point with the app records, a controller's component id, the listener function, the plugin Timeline row function (kept only while the Timeline records with the Plugins layer on) and the hook's own helpers for app roots, views, component names, services and Record creations, so the script shares the hook's ids and Timeline and holds no second copy of a helper. A script that meets the hook of an older build, which hands over less, SHALL change nothing. It SHALL add no global other than the hook object.

#### Scenario: Helpers of Record creations [unit]
- **WHEN** the creation recording is built from the entry point of an installed hook
- **THEN** it starts and stops without an error

#### Scenario: Hook of an older build [unit]
- **WHEN** the script is evaluated on a page whose hook hands over no view helper
- **THEN** the methods of that hook stay as they are

#### Scenario: Same ids as the tree [unit]
- **WHEN** the on-demand script asks the entry point for the id of a controller that the component tree lists as `aui-3`
- **THEN** it gets `aui-3`

#### Scenario: Row function [unit]
- **WHEN** the Timeline records with the Plugins layer on and the script records `{ title: 'Locale en → de' }` with label "i18n" through the entry point, then recording stops and it records again
- **THEN** the Timeline has one `plugins` row "Locale en → de" with `Plugin: i18n` in its detail
