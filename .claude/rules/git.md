# Git, pull requests and GitHub

Defaults for a repository that states no convention of its own; its `CLAUDE.md` wins.

## Branches and merging

- One branch per change (`claude/<topic>`), one pull request. **The owner merges**: the
  agent never merges, never pushes the default branch, never works around a ruleset (the
  session acts with the owner's rights, so this is a rule, not a lock).
- Public repository: never commit a personal email, a hostname or an IP address. Author
  and committer = the identity the repository sets (usually the GitHub noreply address).

## Pull request title = the commit that lands

Where the repository squash-merges and runs release-please (see the `oss-baseline` skill),
the PR title becomes the commit on the default branch, and release-please builds the
changelog and the next version from it:

- Format [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):
  `type(scope)!: summary` — imperative, lower case after the colon, no final period.
- `feat` (minor) and `fix` (patch) are user-visible: they reach the changelog, so word
  them for a user. `perf`, `refactor`, `docs`, `test`, `build`, `ci`, `chore`, `revert`:
  no release on their own. `!` after the type, or a `BREAKING CHANGE:` footer, = major.
- Never edit `CHANGELOG.md` by hand there: fix the PR title instead (editable until merge).
- Commits inside the branch are free-form but descriptive: only the title lands.

A repository with no release-please: follow the style of `git log` and update its
changelog by hand when it has one.

PR body: what and why, how it was tested, the done criterion and its proof;
`Fixes #<n>` when it closes an issue.

## Before opening the pull request (or typing `/ship`)

1. Run the repository's tests.
2. Run the `self-review` skill: code review (`/code-review high` unless the change is small),
   check against the request, blocking findings handed to `verifier`, fixes, tests again.
3. Re-read the full diff against the repository's `CLAUDE.md` and `CONTRIBUTING.md`.

## GitHub from a cloud session

The session proxy blocks GraphQL: `gh pr …` and `gh issue …` fail. Use the REST API:

```sh
R=repos/<owner>/<repo>
gh api $R/pulls -f head=claude/x -f base=master -f title='…' -f body='…'   # open a PR
gh api "$R/actions/runs?head_sha=$(git rev-parse HEAD)" \
  --jq '.workflow_runs[] | {name,status,conclusion,html_url}'   # your own commit only
gh api $R/actions/runs/<run_id>/jobs --jq '.jobs[] | {id,name,conclusion}'
gh api $R/actions/jobs/<job_id>/logs                                       # one job's log
gh api "$R/issues?state=open" --jq '.[] | {number,pr:(.pull_request!=null),user:.user.login}'
```

If PR creation or the logs endpoint fails (the logs redirect to a blob-storage host that
may be off the allowlist): push the branch and ask the owner to open the PR from the
session UI, or give the run URL and ask for the log. CI runs on pull requests: open the PR
(draft if needed) to get a run.

## GitHub Actions workflows

Actions pinned by full commit SHA with the tag as a comment; `permissions: {}` at the top
and the minimum per job; `persist-credentials: false` on checkout; never
`pull_request_target`; a PR-controlled value (title, branch name, body) reaches a `run:`
step only through `env:`, never `${{ }}` inside the script.
