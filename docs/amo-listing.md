# addons.mozilla.org listing

The text of the [listing](https://addons.mozilla.org/firefox/addon/gotify-unread/), kept
here so that it changes through pull requests like the rest. AMO has no field the release
workflow fills in: after a change, copy each block into the developer hub (*Edit Product
Page*), as is. The blocks are plain text, which AMO shows as written.

## Summary

At most 250 characters.

```text
Unofficial Gotify client: an unread badge counting every message since you last looked (even those sent while Firefox was closed), desktop notifications, clickable links, a per-application filter. No CORS setting needed on your server.
```

## Description

```text
An unread badge for your Gotify server: it counts every message received since you last opened the popup, including those sent while Firefox was closed. New messages also show as desktop notifications.

SETUP — three steps, nothing to change on your server
1. In the Gotify web UI: Clients → Create client, then copy its token (a client token: an application token can only send messages).
2. In the extension's options (they open after the install): your server's URL and that token, then "Save and test". It answers "Connected as <your user>".
3. Allow access to your server when Firefox asks.

No CORS setting is needed on the Gotify side: the extension asks Firefox for access to your server's host only, and calls the API directly.

FEATURES
- Unread badge, kept between browser sessions.
- Desktop notifications, with the application's icon or the picture attached to the message (e.g. Radarr or Sonarr posters). A click opens the message's link, or the Gotify web UI.
- Popup: the latest messages, unread ones highlighted (light and dark themes), clickable links, a filter by application with unread counts.
- Delete messages, one by one or all at once (they are deleted on the server).
- Poll interval from 1 minute to 1 day.

IF SOMETHING IS WRONG — the badge tells, hover the icon for details
- "?": not set up yet.
- "!": access to the server missing: "Save and test" again and allow it.
- "err" with HTTP 401: wrong token, deleted client, or an application token.
- "err" with "server unreachable, or it redirects": give the address your server ends up at (https), redirects are refused.
- "err" with "not a Gotify answer": a login page (SSO, basic auth) in front of Gotify answered instead of it.

PRIVACY AND SECURITY
Nothing is collected. The extension talks to your Gotify server only (plus the hosts of pictures your applications attach to messages). Messages are shown as text only, never as HTML. Source code, security review and tests: https://github.com/slecorvec/firefox-gotify

Unofficial: not affiliated with nor endorsed by the Gotify project. Icon: the Gotify logo, github.com/gotify/logo (CC BY 4.0).
```

## Screenshots

Upload, in this order, with these captions:

1. [`screenshots/amo-popup.png`](screenshots/amo-popup.png) — *The popup, light and
   dark: unread messages highlighted, read ones under "Earlier".*
2. [`screenshots/amo-options.png`](screenshots/amo-options.png) — *Setup in three steps:
   a client token, your server's URL, nothing to change on the server.*

They are 1280×800, as AMO asks. To refresh them after a change of look, take the
*screenshots* artifact of the pull request's CI run (or run the e2e test: they land in
`/home/node/screenshots` of its container).

## Other fields

- Homepage: <https://github.com/slecorvec/firefox-gotify>
- Support site: <https://github.com/slecorvec/firefox-gotify/issues>

Categories, license and privacy policy: as set at the first submission
([RELEASING.md](../RELEASING.md)).
