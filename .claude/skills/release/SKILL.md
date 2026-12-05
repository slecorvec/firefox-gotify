---
name: release
description: Tag and publish release vX.Y.Z of the extension once its release pull request is merged. Only when the owner types /release, in a session holding the owner's own GitHub credentials.
disable-model-invocation: true
argument-hint: X.Y.Z
---

# Release vX.Y.Z

The owner runs this in a session that holds their own credentials (Claude Code on their
computer): the tag ruleset lets only a repository admin create `v*` tags, so a cloud
session is refused (HTTP 403). The steps follow [RELEASING.md](../../../RELEASING.md).
Stop and report at the first check that fails.

## 1. Preconditions

- `git fetch origin master --tags`.
- The version given equals `version` in `src/manifest.json` on `origin/master`, and
  `CHANGELOG.md` there has a dated `## X.Y.Z — YYYY-MM-DD` heading (not "unreleased").
- Tag `vX.Y.Z` exists neither locally nor on the remote
  (`git ls-remote --tags origin vX.Y.Z` prints nothing).
- The CI run of the `origin/master` head is green:
  `gh api repos/slecorvec/firefox-gotify/commits/<sha>/check-runs` lists every run
  completed, none failed.

## 2. Tag

```sh
git tag -a vX.Y.Z -m "vX.Y.Z" origin/master
git push origin vX.Y.Z
```

A refused push is the ruleset at work: report it. Never work around it (no tag created
through the API, no change to the ruleset).

## 3. Release workflow

- Find the *Release* run of the tag (`gh run list -w Release -L 1`) and follow it
  (`gh run watch <id>`). *Build and attest* and *GitHub release* must succeed.
- The release has `gotify-unread-X.Y.Z.zip` and its `.sha256`
  (`gh release view vX.Y.Z`); download the zip and check its provenance:
  `gh attestation verify gotify-unread-X.Y.Z.zip --repo slecorvec/firefox-gotify`.
- *Sign on addons.mozilla.org* waits for the `amo` environment: give the owner the run
  URL to approve it (*Review deployments* → `amo` → *Approve and deploy*). Never approve
  it yourself. Once approved, follow it to the end.

## 4. Report

The release URL, the run URL, the attestation check, the AMO job's outcome. If this
version changed `docs/amo-listing.md` or `docs/screenshots/`, remind the owner to copy
them to the AMO product page.

Never here: change the version or the CHANGELOG (that is the release pull request's
job), move or delete a tag, re-run the AMO job without the owner's go.
