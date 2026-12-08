# Chrome Web Store listing: Lowercase Is a Mood v1.0.1

Paste each block into the matching field of the developer dashboard.

The summary is not a dashboard field: it is `description` in `manifest.json`, so changing it needs a new package and a version bump. Everything else on this page is edited in the dashboard, and a listing or category edit is submitted for review like any other update.

## Store listing tab

**Name**
Lowercase Is a Mood

**Summary** (`description` in `manifest.json`, 111 of 132 characters)
Show any website in lowercase with one click. Saved per site. CSS-only, open source (MIT), no network requests.

**Category**
Functionality & UI (was Just for Fun; submitted with 1.0.1 on 2026-12-08)

**Language**
English

**Description**
Lowercase Is a Mood is a Chrome extension that shows the website you are on in lowercase. Click the a/A switch in the toolbar and all the text on the current site renders in lowercase; click again and the original case is back. The choice is saved per site, so that site stays lowercase on reload and in new tabs, and every other site is untouched.

It is display-only. One CSS rule (text-transform: lowercase) is applied to the page at document start, so there is no flash of uppercase and nothing on the page is rewritten. What you type into a field is sent exactly as you typed it. Copying text keeps the original case.

Open source under MIT, 14 KiB, no build step, no dependencies. No network requests, no analytics, no accounts, no remote code. The only thing stored is one on/off value per site in Chrome's local storage on your device. Every release is built in public CI, and the zip on GitHub carries a signed build provenance attestation: https://github.com/kovashikawa/lowercase-is-a-mood-extension

Why: some pages shout. Titles, buttons and menus in capitals pull your eye before you have read a word. Lowercase is quieter.

How it works
- Click the toolbar icon, then a/A. The bold letter is the active mode: a for lowercase, A for original case.
- Per site means per origin: x.com and mobile.x.com are separate switches.
- The setting survives a browser restart. It is stored locally and does not sync to other devices.
- Pages that were open before you installed it need one reload. The popup says so.

Good to know
- It lowercases everything on the page, including code and acronyms. That is the mood.
- Chrome does not let extensions change its internal pages or the Web Store, and some embedded or shadow DOM content cannot be changed.
- Chrome asks for access to all websites because the extension must load its small CSS and script on pages before you toggle them. It never sends anything anywhere.

Compared with writing the rule yourself in a user-style manager: same CSS, same timing, one click, and the per-site memory is built in. If you want other CSS changes too, a user-style manager is the better tool.

**Screenshots** (1280x800, 24-bit PNG, no alpha; upload in this order)
1. `screenshot-1280x800.png` — the same page in original case and in lowercase, with the popup in each state.
2. `screenshot-per-site-1280x800.png` — two sites side by side, one switched to lowercase and one untouched, with the popup chip in each.
3. `screenshot-popup-1280x800.png` — the a/A switch in both states, and what the extension does and does not touch.

**Small promo tile** (440x280, 24-bit PNG, no alpha)
`promo-tile-440x280.png` — dark tile, white a/A with the a bold, name and "one switch per site" under it.

**Marquee** (1400x560, 24-bit PNG, no alpha)
`marquee-1400x560.png` — dark banner, the a/A lockup on the left and the same headline in original case and in lowercase on the right.

Every image is a composed mockup, not a browser capture. Regenerate them with `node store/render.mjs` (needs `npm ci` for Playwright and `uv` for Pillow); the HTML sources sit next to the PNGs.

**Promotional video**
Optional YouTube link field: https://youtu.be/GwMf4hCyZHw, the published screen recording of the pinned icon, the popup and the content script. The raw recording is kept outside this repo, since the field takes a link and the file would stay in git history for good.

**Homepage URL**
https://github.com/kovashikawa/lowercase-is-a-mood-extension

**Support URL**
https://github.com/kovashikawa/lowercase-is-a-mood-extension/issues

## Privacy practices tab

**Single purpose**
Lets the user switch the text of the current website between lowercase and its original case, as a display-only change, and remembers the choice per site.

**Permission justification: storage**
Saves one on/off value per site origin in chrome.storage.local, so a site the user switched to lowercase stays lowercase on reload and in new tabs. Nothing else is stored, and it never leaves the device.

**Host permission justification (content script on all sites)**
The toggle has to work on whatever site the user is reading, so the content script matches all URLs. It does one thing: it adds or removes a single class on the page's root element, and a CSS rule on that class sets text-transform to lowercase. It runs at document start so a site the user already chose to see in lowercase never flashes in its original case. It does not read page content, collect data, or make network requests.

**Remote code**
No, I am not using remote code. All JavaScript and CSS ships inside the extension package.

**Data usage**
Collects none of the listed data types. Leave every box unchecked.

Certify all three statements:
- I do not sell or transfer user data to third parties, outside of the approved use cases.
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
- I do not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy policy URL**
https://github.com/kovashikawa/lowercase-is-a-mood-extension/blob/main/PRIVACY.md
(live now: the repo is public and PRIVACY.md is on main)

## Distribution tab

**Visibility**
Public.

**Upload**
Use the zip attached to the v1.0.1 GitHub Release, not a local build, so the store copy traces to the attested build. Once Verified CRX Uploads is on, upload the signed CRX built from that zip; see CONTRIBUTING.

## Where the facts come from

Checked so a reviewer or an auditor can re-derive every claim.

| Claim | Source |
|---|---|
| per origin, x.com and mobile.x.com are separate switches | `location.origin` is the storage key in `content.js`, and `npm run e2e` toggles `x.test` and `mobile.x.test` independently |
| survives a browser restart, stored locally, does not sync | `npm run e2e` relaunches the same profile and checks the value is in `chrome.storage.local` with nothing in `chrome.storage.sync` |
| display-only, nothing rewritten, typing and copying keep their case | `content.css` is one `text-transform` rule; the e2e run checks inputs, textareas and contenteditable are untransformed and the source text is unchanged |
| no flash of uppercase | `run_at: document_start` in `manifest.json` |
| 14 KiB | the Size field the store shows for the published item (14.25 KiB on 2026-12-07). The GitHub zip is smaller, 11.2 KiB, because the store repacks and re-signs what it distributes |
| no network requests, no remote code | the banned-API test in `tests/manifest.test.cjs` |
| one on/off value per site | the storage key in `content.js`, one boolean per origin |
| MIT, no dependencies, no build step | `LICENSE`, and `package.json` ships nothing but dev tooling |
| built in public CI with an attestation | `.github/workflows/release.yml`, verifiable with `gh attestation verify` |
