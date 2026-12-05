# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions follow
[Semantic Versioning](https://semver.org/).

## 1.1.0 — 2026-12-05

### Added

- Setup guidance: the options open on the first install, with the three setup steps
  above the form; the popup offers a button to them until a server is set.
- README: install from addons.mozilla.org, setup steps (no CORS setting needed),
  troubleshooting by badge, screenshots. The addons.mozilla.org listing text is kept in
  `docs/amo-listing.md`.
- Screenshots of the popup and the options, light and dark, taken by the end-to-end
  run from a demo data set and attached to every CI run.
- Homepage link (`homepage_url`) in the add-ons manager.

### Changed

- Unread messages stand out, above all in dark mode: a stronger tint and a lighter
  accent in dark mode, bold titles, and the read messages dimmed under an *Earlier*
  separator.

## 1.0.0 — 2026-11-28

### Added

- Configurable poll interval (1–1440 minutes).
- Popup filter by application, with unread counts.
- Clickable http(s) links in messages.
- Application icons in the popup and as notification icons; pictures attached to
  messages (`bigImageUrl` extra, e.g. Radarr posters) in the popup and notifications.
- Delete messages from the popup: one, every message of the filtered application, or all.
- Notification click opens the message's `client::notification.click.url` (http(s) only).
- Strict Content-Security-Policy on the extension pages; API requests refuse redirects.
- End-to-end test (real Gotify server, headless Firefox ESR), CI (MegaLinter, gitleaks),
  OpenSSF Scorecard.

### Security

- Fixes from the [security review](docs/security-review.md): link detection made
  linear (a crafted message could freeze the popup), title and body length limits,
  URLs with credentials never turned into links, links bidi-isolated, image downloads
  capped, notification state updates serialised.

### Changed

- The extension's description says it is an unofficial Gotify client.
- Icon: the Gotify logo (from github.com/gotify/logo, CC BY 4.0, credited in the
  description and `src/icons/LICENSE.md`) replaces the bell.

## 0.1.0

- First version: polling, unread badge, desktop notifications, popup.
