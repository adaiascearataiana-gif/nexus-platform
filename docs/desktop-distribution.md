# Desktop distribution — Windows and Linux

## Product decision

The initial product is web-first. Windows and Linux desktop applications will use Tauri 2 as a desktop shell around the same authenticated NEXUS web experience. Desktop packaging must not create a second authorization system or a separate source of truth.

## Target outputs

- Windows: signed installer package (MSI and/or NSIS executable).
- Linux: AppImage and distribution packages such as DEB/RPM where practical.

## Requirements

- Keep all authorization and tenant isolation on trusted server-side services.
- Store desktop session material using operating-system secure storage; never persist long-lived bearer tokens in plaintext.
- Use secure deep-link and protocol handling with strict allowlists.
- Restrict Tauri capabilities and IPC commands to the minimum required.
- Provide signed update metadata and staged update channels.
- Keep web and desktop release versions traceable to the same source revision.
- Build Windows artifacts on Windows runners and Linux artifacts on Linux runners.
- Test installation, upgrade, rollback, uninstall, auto-update, notifications, and offline/reconnection behavior.
- Plan code signing for Windows and signing/verification for Linux artifacts before general availability.

## Delivery stages

1. Stabilize and secure the web application.
2. Validate Tauri compatibility and define the minimum native capability set.
3. Add Tauri project and local developer instructions.
4. Add Windows and Linux CI build jobs.
5. Add signing, release channels, checksums, and update verification.
6. Pilot with controlled distribution before public release.

## Current state

Planning only. No native desktop binary, signing key, updater, or release pipeline has been created.
