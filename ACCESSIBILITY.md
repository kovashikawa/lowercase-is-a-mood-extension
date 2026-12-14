# Accessibility

Lowercase Is a Mood is a display-only toggle. It adds a CSS rule that renders a site's text in lowercase, and it leaves the underlying text untouched. It is a visual preference, not an accessibility feature, and lowercasing can make some text harder to read. This page states what it supports, what it does not, and where to report a barrier.

## Supported environments

- Current desktop Chrome, with Manifest V3.
- The popup works with keyboard and screen readers. The a/A switch is a single `<button>` with `aria-pressed` and an accessible label. It takes focus with Tab and activates with Enter or Space, and the focus ring is visible. Screen reader users get the current state from `aria-pressed` and a visually hidden status line; when the extension cannot run on the page, that status line becomes visible.
- Motion: the font-weight transition on the switch is turned off under `prefers-reduced-motion`.
- Color: the popup follows the system light or dark scheme. The active letter is bold as well as darker or lighter, so state does not rely on color alone.
- The extension does not change text inside form fields or editable areas; those keep the page's real case.

## Known limitations

- It lowercases everything displayed on the page, including headings, code samples, acronyms, and proper nouns. Removing capital cues can make text harder to read, especially for people with dyslexia or low vision. Turning the toggle off restores the original case, and the choice is saved per site.
- It changes presentation only. Screen readers and copy-paste receive the page's original text, not the lowercased display.
- Chrome's internal pages, the Chrome Web Store, and some embedded or shadow DOM content cannot be changed. On those pages the popup explains that the site is unavailable and suggests a reload.
- Pages open before the extension was installed need one reload.
- The popup is in English only.

## Reporting a barrier

Email dev@kovashikawa.com, or open an issue on this repository. Include the page address or a description of it, your Chrome version and extension version, the input you use (keyboard, screen reader, magnification), and what got in the way. Reports about this repository's own files, such as the README or docs, are welcome the same way.

This is a small, one-maintainer project. Reports are read and answered, and fixes depend on what can be verified in real Chrome.
