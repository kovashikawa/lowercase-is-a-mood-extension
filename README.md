# Lowercase Is a Mood: a Chrome extension that shows any website in lowercase

[![CI](https://github.com/kovashikawa/lowercase-is-a-mood-extension/actions/workflows/ci.yml/badge.svg)](https://github.com/kovashikawa/lowercase-is-a-mood-extension/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

One `a / A` switch in the toolbar popup renders the current site in lowercase and remembers the choice per origin. It is display-only: one class on `<html>` and one CSS rule (`text-transform: lowercase`), injected at `document_start` so there is no flash of uppercase. Nothing is rewritten, nothing is sent anywhere. MIT, 14 KiB, no build step, no dependencies.

It is the extension version of the [site toggle](https://kovashikawa.com/design/projects/lowercase-is-a-mood/). The bold letter shows the active mode, and the choice does not touch text, form values, page source or feeds.

## Install

[Add it from the Chrome Web Store](https://chromewebstore.google.com/detail/lowercase-is-a-mood/pdbkpobppnhekkcnahnabccppcbmahbe), then pin it to the toolbar for one-click access to the popup. Pages that were open before you installed it need one reload.

If you are here because the old **no caps** extension disappeared from the Chrome Web Store, this does the same job with one CSS rule instead of rewriting text, remembers the choice per site, and is 14 KiB of MIT-licensed code. See [the comparison](https://kovashikawa.com/design/projects/no-caps-chrome-extension-alternatives/) of the current options.

## Questions

- **Per site means per origin.** `x.com` and `mobile.x.com` are separate switches; the e2e run toggles two subdomains independently to prove it.
- **The setting survives a browser restart.** It is stored with `chrome.storage.local`, so it does not sync between devices, and the e2e run relaunches the same profile to confirm it comes back.
- **Form fields:** what you type is sent exactly as typed. Only the rendering changes, and copying keeps the original case.

## Build from source

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked** and select this folder.
4. Open a regular web page and click the extension's toolbar icon.

Chrome asks for access to all websites because the extension must load its small CSS and script on pages before you toggle them. Preferences stay in local Chrome storage. Chrome's internal pages, the Web Store, and some embedded or shadow-DOM content cannot be changed. Existing tabs may need one reload after installation.

Run the tests with `node --test tests/*.test.cjs`. No install or build step is needed.

## Trust

- No network requests, no analytics, no dependencies, no build step. CI fails if `fetch`, `eval`, or remote scripts appear.
- Permissions are an allowlist enforced by a test, so adding one needs a deliberate change.
- Tests cover 100% of lines, branches, and functions in the two scripts, and CI enforces it.
- Release zips ship with a SHA256 checksum and a signed build provenance attestation. See [SECURITY.md](SECURITY.md) for how to verify them, and for what the attestation does not cover.
- [PRIVACY.md](PRIVACY.md) states what is stored (one on/off value per site, locally).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Licensed under [MIT](LICENSE).
