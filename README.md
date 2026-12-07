# Gotify Unread — Firefox extension

[![CI](https://github.com/slecorvec/firefox-gotify/actions/workflows/ci.yml/badge.svg)](https://github.com/slecorvec/firefox-gotify/actions/workflows/ci.yml)
[![CodeQL](https://github.com/slecorvec/firefox-gotify/actions/workflows/codeql.yml/badge.svg)](https://github.com/slecorvec/firefox-gotify/actions/workflows/codeql.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/slecorvec/firefox-gotify/badge)](https://scorecard.dev/viewer/?uri=github.com/slecorvec/firefox-gotify)
[![License: 0BSD](https://img.shields.io/badge/license-0BSD-blue.svg)](LICENSE)
[![Firefox add-on](https://img.shields.io/amo/v/gotify-unread?label=addons.mozilla.org)](https://addons.mozilla.org/firefox/addon/gotify-unread/)
[![Users](https://img.shields.io/amo/users/gotify-unread)](https://addons.mozilla.org/firefox/addon/gotify-unread/)

> [!NOTE]
> Unofficial: this extension is not affiliated with, nor endorsed by, the
> [Gotify](https://gotify.net) project. Its icon is the Gotify logo, from
> [github.com/gotify/logo](https://github.com/gotify/logo) (CC BY 4.0, see
> [`src/icons/LICENSE.md`](src/icons/LICENSE.md)).

Firefox extension for [Gotify](https://gotify.net): an unread badge counting every
message received since you last opened it — including those sent while the browser was
closed — desktop notifications, clickable links and a per-application filter.

![The popup, light and dark: unread messages highlighted, read ones under "Earlier"](docs/screenshots/amo-popup.png)

## Install

From addons.mozilla.org: **[Gotify Unread](https://addons.mozilla.org/firefox/addon/gotify-unread/)**
(signed, updates by itself). Each version is also on the
[GitHub releases](https://github.com/slecorvec/firefox-gotify/releases), as a zip with
a verifiable build provenance (see [RELEASING.md](RELEASING.md)).

## Setup

The options open by themselves after the install (later: right-click the toolbar icon
→ *Manage Extension* → *Preferences*, or the *Open the options* button of the popup).

1. In the Gotify web UI: **Clients → Create client**, then copy its token. A *client*
   token, which reads messages; an *application* token only sends them.
2. In the extension's options: your server's URL and that token, then **Save and
   test**. It answers *Connected as \<your user\>*.
3. Allow access to your server when Firefox asks.

That's all: **nothing to set up on the Gotify side, no CORS setting**. The extension
asks Firefox for access to your server's host, which lets it call the API directly;
see [Security](#security) for the one header it removes on deletions.

![The options page, light and dark: the three setup steps above the form](docs/screenshots/amo-options.png)

### Troubleshooting

The toolbar icon's badge tells what is wrong; hover the icon for the details.

| Badge / message                               | What to do                                                                                                                                                                             |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `?`                                           | Not set up yet: fill in the options.                                                                                                                                                   |
| `!`                                           | Access to the server is missing: *Save and test* again in the options, and allow it.                                                                                                   |
| `err` … `HTTP 401`                            | Wrong token, a deleted client, or an application token: create a client and paste its token.                                                                                           |
| `err` … `server unreachable, or it redirects` | Check the URL in a tab. Redirects are refused (they would carry the token elsewhere): give the address the server ends up at, e.g. `https://` rather than an `http://` that redirects. |
| `err` … `not a Gotify answer`                 | Something in front of Gotify (a login page, SSO, basic auth) answered instead of it: the extension only sends the Gotify token. Let Gotify's API through without that login.           |
| Warning *plain http* on save                  | The token travels unencrypted: fine on `localhost`, otherwise put Gotify behind https.                                                                                                 |
| Badge right, no desktop notification          | Notifications for Firefox are off in the system settings, or a do-not-disturb mode is on.                                                                                              |

## Features

Checked by the end-to-end test ([`test/e2e/`](test/e2e/extension.test.mjs)) against a
real Gotify server and the real extension in Firefox, except the parts marked *(not
e2e-tested)*.

- **Setup in three steps**: the options open on the first install, with the steps
  above the form; until a server is set, the popup leads to them.
- **Any Gotify server**: server URL and client token set in the options, connection
  tested on save (warning when the token would travel over plain http).
- **Polling at a configurable interval** (1 minute by default, 1–1440): `GET /message`.
  *Not e2e-tested*: the default and bounds, the client token sent in the `X-Gotify-Key`
  header and never in the URL, redirects refused. Polling rather than a
  WebSocket: it survives sleep, network changes and server restarts with no reconnect
  logic. First run starts from now: the server's history is not replayed.
- **Unread badge** = messages newer than the last one you saw; "999+" from 1000 on
  *(not e2e-tested)*.
- **Desktop notification** for each new message (one summary beyond 3 at once).
  Clicking it opens the message's own click URL (`client::notification.click.url`
  extra) when it is http(s), the Gotify web UI otherwise (the test checks the URL kept
  for the click; the click itself is *not e2e-tested*: a desktop notification cannot be
  clicked from WebDriver).
- **Popup**: messages since your last opening highlighted (tinted, more strongly in
  dark mode, with bold titles), the read ones dimmed under an *Earlier* separator (the
  test checks the separator; the rest of the look is in the screenshots above); then
  everything is marked read. Filter by application, with each application's unread
  count. The filter resets at each opening: opening marks every application read, a
  remembered filter would hide the others' new messages.
- **Delete messages** from the popup: one by one, or all at once (all those of the
  filtered application when a filter is set), after a confirmation. Deletion happens on
  the server: the messages are gone for every client, phone included.
- **Images**: each message shows its application's icon; a picture attached by the
  sender (`client::notification.bigImageUrl` extra, e.g. Radarr or Sonarr posters)
  is shown under the message (from another host than your server: over https only,
  Firefox upgrades http images on extension pages). In the desktop notification, the
  picture (else the application icon) is the notification icon: Firefox notifications
  have no room for a large image (the icon as displayed is *not e2e-tested*, only the
  URL given to it).
- **Clickable links**: http(s) URLs in a message open in a new tab; the link shows the
  normalised URL it opens (an internationalised host appears as punycode).

## Security

Messages come from whatever can push to your Gotify server: the extension treats
them as untrusted.

- Message title and body are rendered as **text only**: no HTML, no Markdown rendering,
  no `innerHTML` (an ESLint rule forbids the HTML-parsing DOM APIs in the code).
- Only `http:` / `https:` URLs without credentials become links or notification
  targets — `javascript:`, `data:`, `file:`, `https://bank@evil/`… are left as plain
  text. Links carry `rel="noopener noreferrer"` and are bidi-isolated.
- Bounded work whatever a message holds: linear link detection, titles and bodies cut
  in the popup, image downloads capped at 2 MB.
- Strict Content-Security-Policy on the extension pages: scripts and styles from the
  extension only, no inline code, no remote code. Images: the extension's own, your
  server's (downloaded, shown as `data:` URLs) and pictures attached to messages from
  any https URL, loaded without a referrer.
- Host access is requested at runtime for **your server's host only** (no CORS
  setting needed on the Gotify side); the token is stored in the extension's local
  storage and sent to that server only.
- Deleting needs one network rule: Firefox adds an `Origin: moz-extension://…` header
  to the extension's DELETE requests, which Gotify's CORS filter refuses. A session rule
  (`declarativeNetRequest`) removes that header from **this extension's own DELETE
  requests to your server** only; nothing else is touched.
- No dependency at runtime, no build step: the published code is the code in `src/`.
- Nothing leaves your browser except the requests to your own Gotify server, and the
  download of the pictures your applications attach to their messages, from the host
  they point to (e.g. TMDB for Radarr posters): that host sees your IP address, and,
  as the picture is the notification icon, when the message arrives.

Security review: [docs/security-review.md](docs/security-review.md) (threat model,
findings, fixes).

Reporting a vulnerability: see [SECURITY.md](SECURITY.md).

## Install (development)

1. In Gotify: Clients → Create client, copy the token.
2. Firefox: `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → pick
   `src/manifest.json`. A temporary add-on is removed when Firefox restarts: the
   "messages sent while Firefox was closed" behaviour needs a signed build.
3. Extension options: server URL, token, poll interval → Save and test (accept the
   host permission).

## Development

The extension is plain JavaScript (Manifest V3, Firefox ≥ 140) with no build step.

```sh
# web-ext lint, property tests, end-to-end test: Gotify server + headless Firefox ESR, in Docker
docker compose -f test/e2e/compose.yml up --build --abort-on-container-exit --exit-code-from e2e
docker compose -f test/e2e/compose.yml down -v
```

The end-to-end run also takes screenshots of the popup and the options, light and
dark, from a demo data set ([`test/e2e/screenshots.test.mjs`](test/e2e/screenshots.test.mjs)):
CI attaches them to every run (*screenshots* artifact, linked from the run summary), so
a pull request shows what it changes. [`docs/screenshots/`](docs/screenshots/) keeps the
current ones, refreshed from that artifact when the look changes; the
addons.mozilla.org listing is kept in [`docs/amo-listing.md`](docs/amo-listing.md).

The property-based tests ([fast-check](https://fast-check.dev)) also run alone, in about
a second: `npm ci --ignore-scripts && npm run test:unit`. They feed thousands of
generated messages, URLs and extras to the code that turns server data into links and
requests.

CI ([`.github/workflows/`](.github/workflows/)) runs on every push to master and every
pull request:
[MegaLinter](https://megalinter.io) (ESLint, Stylelint, HTMLHint, JSONLint, markdownlint,
yamllint, actionlint, hadolint, secretlint, Trivy), [gitleaks](https://github.com/gitleaks/gitleaks)
on the full history, the end-to-end test, and [CodeQL](https://codeql.github.com)
(JavaScript and workflows, also weekly). Actions are pinned by commit SHA and container
images by digest; [OpenSSF Scorecard](https://scorecard.dev) grades the supply chain
weekly.

See [CONTRIBUTING.md](CONTRIBUTING.md) and [CHANGELOG.md](CHANGELOG.md).

Dependencies (development tools and test images only) are updated by Dependabot every
week, each release proposed only 3 days after it is published. GitHub Actions updates,
and minor and patch updates of npm packages and Docker images, merge by themselves once
CI is green; major npm and Docker updates wait for a review.

## License

[0BSD](LICENSE) — do whatever you want with it. Except the icon: the Gotify logo,
[CC BY 4.0](src/icons/LICENSE.md).
