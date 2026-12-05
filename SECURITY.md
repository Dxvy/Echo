# Security policy

Echo runs entirely in the browser: no backend, no account, no network request after the page
has loaded. Your Instagram export never leaves your device. Security reports are still very
welcome, especially anything that could break that promise.

## Supported versions

Only the latest release, deployed at <https://dxvy.github.io/Echo/>, receives fixes.

## Reporting a vulnerability

Please **do not open a public issue**. Use GitHub's private reporting instead:
[Report a vulnerability](https://github.com/Dxvy/Echo/security/advisories/new).

Include what you found, how to reproduce it and its impact. Never attach a real Instagram
export; anonymized files are enough.

You can expect an acknowledgement within 7 days. Once a fix is released, the advisory is
published and you are credited unless you prefer otherwise.

## In scope

- Any network request made by the app after load (data leaving the device)
- Cross-site scripting, for example through crafted usernames or display names in an export
- Weaknesses in the Content Security Policy or in the service worker cache
- Vulnerable dependencies shipped in the production bundle
