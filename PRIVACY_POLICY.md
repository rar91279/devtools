# Privacy Policy for Aurelia DevTools

**Last Updated:** December 8, 2026

## Overview

Aurelia DevTools is a Chrome DevTools extension for inspecting and debugging Aurelia 1 and Aurelia 2 applications. This policy explains what the extension does with data when you use it.

## What Data We Collect

**The extension collects no user data.** It has no analytics, no usage statistics and no telemetry, and it sends nothing to the extension's authors or to third parties.

## How the Extension Works

1. **Detection**: on the pages you open, small content scripts check whether the page runs Aurelia.
2. **Inspection**: while DevTools is open on an Aurelia page, the extension reads the app's components, bindings and state and shows them in DevTools. This data stays in memory and is gone when you close DevTools.

## Data Handling

- **Settings**: Settings and remembered filters are kept in the extension's local storage on your computer.
- **Files**: Profiles, Store exports and other files are written only when you save them, as a normal Chrome download.
- **Network**: Open in editor, and choosing a JetBrains IDE in Settings (or pressing Search again there), ask your own IDE on your computer (localhost) to open the file or to find which JetBrains IDE is running. To find a component's source file for Open in Sources and Open in editor, the extension reads the source maps and the DevTools workspace file from the server of the page you are inspecting. Nothing else is sent anywhere.

## Permissions

The extension declares no API permissions. It declares these host permissions:

- **`file:///*`**: to find Aurelia in apps you open from a local file.
- **`http://*/*`**: to find Aurelia on the pages you open, to read the inspected page's source maps, and to reach your own IDE on localhost for Open in editor and the JetBrains IDE search in Settings.
- **`https://*/*`**: to find Aurelia on the pages you open and to read the inspected page's source maps.

These permissions are used only for debugging and enable no data collection or tracking.

## Third-Party Services

The extension does not use or send data to any third-party service, analytics platform or external API.

## Changes to This Policy

We may update this policy. Changes are shown by the "Last Updated" date above.

## Contact Information

For questions about this policy or the extension:

- Visit the [Aurelia website](https://aurelia.io)
- Open an issue on the [Aurelia DevTools GitHub repository](https://github.com/aurelia/devtools)
