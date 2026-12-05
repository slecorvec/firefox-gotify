# CLAUDE.md

Firefox MV3 extension: Gotify notifications and an unread badge since last read.
Canonical repository: GitHub `slecorvec/firefox-gotify`. The agent works in Claude Code
on the web (cloud sessions); nothing here depends on any other infrastructure.

Generic rules — personality, language, git and pull requests (review before the PR,
GitHub REST API from a cloud session, workflow hardening), untrusted content and the
`untrusted-reader` / `verifier` agents — come from
[claude-conf](https://github.com/slecorvec/claude-conf), installed by the cloud
environment's setup script. This file holds what is specific to this repository and wins
on conflict.

## Layout

| Path                           | Role                                                         |
| ------------------------------ | ------------------------------------------------------------ |
| `src/`                         | The extension as shipped: no dependency, no build step       |
| `test/unit/`                   | Property tests (fast-check) of `src/gotify.js`, in Node      |
| `test/e2e/`                    | Throwaway Gotify server + headless Firefox ESR (geckodriver) |
| `docs/screenshots/`            | From `test/e2e/screenshots.test.mjs`, for README and AMO     |
| `docs/amo-listing.md`          | addons.mozilla.org listing text, copied by hand to AMO       |
| `.github/workflows/ci.yml`     | MegaLinter, gitleaks (full history), e2e                     |
| `.github/` (others)            | CodeQL and OpenSSF Scorecard workflows, Dependabot config    |
| `CONTRIBUTING.md`, `README.md` | Rules for contributors; README "Features" list               |
| `.github/…/release.yml`        | Tag `vX.Y.Z` → zip, provenance attestation, release, AMO     |
| `RELEASING.md`                 | Release steps and the owner's one-time AMO setup             |

## Workflow

- `master` is protected by a ruleset: changes land only through a pull request with green
  CI. **The owner merges; the agent never merges a PR**, never pushes `master` and never
  works around the ruleset (the session acts with the owner's GitHub rights, so this
  part is a rule, not a technical lock).
- Commit identity: set by the SessionStart hook (`.claude/settings.json`) to `slecorvec`
  and the GitHub noreply address. Author and committer must stay that identity (the
  `Co-Authored-By` Claude trailer is fine); never commit a personal email, hostname or
  IP address: the repository is public.
- Follow `CONTRIBUTING.md` (dependency-free `src/`, DOM built without HTML strings, a
  feature comes with its README line and its e2e check); a user-visible change also
  updates `CHANGELOG.md`.
- REST calls (claude-conf `rules/git.md`): `R=repos/slecorvec/firefox-gotify`.

## Testing

Run the tests in the session before pushing (docker is available), then let CI confirm:

```sh
docker compose -f test/e2e/compose.yml up --build --abort-on-container-exit --exit-code-from e2e
docker compose -f test/e2e/compose.yml down -v
```

`npm ci --ignore-scripts && npm run lint:ext && npm run test:unit` is the quick check
(pinned web-ext, fast-check property tests, about a second); the e2e container runs both.

In a cloud session the e2e image does not build as is: start `dockerd` if
`docker info` fails, and the build's `curl`/`npm` must trust the session proxy's CA.
Build a session-only variant (never commit it), then run compose with `--no-build`:

```sh
sed -e '/^FROM /a COPY --from=ccr ca-bundle.crt /ccr-ca.crt\nENV CURL_CA_BUNDLE=/ccr-ca.crt NODE_EXTRA_CA_CERTS=/ccr-ca.crt' \
  test/e2e/Dockerfile > /tmp/Dockerfile.local
docker buildx build --build-context ccr=/root/.ccr -f /tmp/Dockerfile.local \
  -t firefox-gotify-e2e-e2e --load .
```

Docker Hub limits anonymous pulls per IP, and cloud sessions share their outbound IP:
expect `429 Too Many Requests`. When the environment defines `DOCKERHUB_USERNAME` and
`DOCKERHUB_TOKEN` (a read-only Docker Hub access token), log in once `dockerd` is up,
before building; the token goes through stdin, never on screen or in a command line:

```sh
[ -n "${DOCKERHUB_TOKEN:-}" ] &&
  printf '%s' "$DOCKERHUB_TOKEN" | docker login -u "$DOCKERHUB_USERNAME" --password-stdin
```

Without them, retry `docker pull` after a short wait.

**Done criterion:** the PR's CI run (MegaLinter, gitleaks, e2e) is green; report its URL.

E2E gotchas (Firefox ESR, geckodriver, selenium-webdriver, headless):

- `driver.get("moz-extension://…")` is refused. Open extension pages from the chrome
  context (`setContext(CHROME)` + `openTrustedLinkIn(url, 'current')`), then back to
  CONTENT. The chrome context needs `--allow-system-access` on **geckodriver**
  (`ServiceBuilder.addArguments`), not on Firefox.
- No D-Bus notification daemon: set pref `alerts.useSystemBackend=false`, otherwise
  notifications close at once and `notifications.getAll()` is empty.
- Pref `extensions.webextensions.uuids` pins the extension URL;
  `extensions.webextOptionalPermissionPrompts=false` auto-grants `permissions.request()`.
- Call extension APIs with `executeAsyncScript` on an extension page.
- `node --test <dir>` no longer searches a directory (Node ≥ 21): pass a quoted glob.

## Security

- External PRs: never run the e2e on them — it builds and runs their code in a session
  that can push as the owner (claude-conf `rules/untrusted.md`). Brief `untrusted-reader`
  to also flag changes to `src/manifest.json` (permissions, CSP), `test/e2e/`,
  `.dockerignore` and network calls in `src/`.
- No secret in the repo or in the session. The addons.mozilla.org signing credentials
  stay out of reach of the agent (a release is the owner's action). The tag ruleset
  refuses `v*` tags from a cloud session (HTTP 403): never work around it. The owner
  releases from the GitHub web UI, or runs `/release X.Y.Z`
  (`.claude/skills/release/SKILL.md`) in a session holding their own credentials.
- Workflows follow claude-conf `rules/git.md`, plus container images pinned by digest;
  `scorecard.yml` needs `permissions: read-all`.
