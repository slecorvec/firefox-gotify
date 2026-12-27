---
name: repo-audit
description: "Audit the code already in a repository, not a diff: bugs and destructive scripts, security, docs that contradict the code, dead code. Findings verified, numbered, picked by the owner; nothing fixed before that. Manual only: /repo-audit [path], typically when a new model comes out."
disable-model-invocation: true
---

# Repo audit — what no diff review ever looks at

`self-review` covers a change. This skill reads the standing code. Read-only until the
owner picks findings (step 5).

Argument = a path (`/repo-audit src/api`) → that path only. None → the whole repository.

## 1. Scope

- Files: `git ls-files -- <path>`, minus vendored, generated and archived files.
- Closed decisions and accepted risks (the repository's `CLAUDE.md`, its docs, an
  explanatory comment at the line) are not findings, unless the fact they rest on has
  changed: then name that fact.

## 2. Deterministic checks

- **Lint and tests**: the repository's own commands, on the whole tree. No linter for shell
  scripts → `sh -n` or `bash -n` per the shebang, and `shellcheck -S warning` (a shell
  shebang without extension counts).
- **Stale names**: for what one file defines and others read (environment variables, config
  keys, service or job names), extract the names the **readers** use and list those no
  definer holds. Starting from the defined names cannot show a stale reader.
- **Destructive lines**, a starting list for axis A, never its limit (`<path>` = the
  argument, `.` for the whole repository; add the stack's own verbs):

```sh
git grep -nIE '\b(rm|rmdir|rmtree|unlink|rimraf|purge|prune|truncate|rsync|mkfs|dd|Remove-Item)\b|\b(rm|unlink|rmdir)Sync\b|[Dd]elete|DELETE|DROP|RemoveAll|remove_(dir|file)|os\.remove|rclone (sync|move)' \
  -- <path> ':!*.md' ':!*.lock' ':!*-lock.json'
```

## 3. Dispatch — fresh-context subagents, all in one message

| Axis | Looks for |
| --- | --- |
| A. Bugs, destructive code | target path empty, unset or too shallow; failure swallowed (`\|\| true`, `find \| grep -q` under `pipefail`, empty `catch`); success reported on failure; user data deleted with no way back |
| B. Security | fail-open guard; untrusted input reaching a shell, a query, a path or an LLM decision; missing authorization check; secret committed in clear (`file:line` only, never the value); posture stated in the docs and contradicted by the code |
| C. Docs vs code | command, path, option, default or figure in a doc that the code contradicts |
| D. Dead code | code with no caller **and** no doc mention (a documented hand-run tool, an exported public API, a framework entry point or a name resolved dynamically is not dead), unused variable or dependency, config for something removed |

- Whole repository: split axis A, then C, so that the line counts (`wc -l`) balance between
  subagents; one on B, one on D. A path: one subagent per axis that applies. More than 8
  subagents: give the count and wait for the owner's go-ahead.
- Each brief opens on the task sentence, names its exact files and the repository rules to
  read first, forbids any edit, and requires the list of files actually read.
- Severities: `BLOCKING` (data loss, broken function), `SECURITY`, `DESIGN` (wrong behaviour
  in a plausible case), `MINOR`.
- Each finding needs `file:line`, a failure scenario (input or state → wrong result) and its
  likelihood today. No scenario → drop it: style and nitpicks are not reported.
- **Never run a destructive line to prove it**: print the computed target
  (`echo "[$DIR/$rel]"`), or stub the command.
- Coverage: a file in no subagent's files-read list → re-dispatch it, or list it as not read.

## 4. Verify

One `verifier` agent per `BLOCKING` or `SECURITY` finding, 10 max, worst first; brief = the
finding and its `file:line`, not the reasoning behind it; ask it to refute and to close on
one line `verdict: refuted | holds | unverified`. Drop `refuted`, carry the verdict of the
rest into the report (no verifier run = `unverified`). Re-run the proving command yourself
on the top ones.

One pass only: no second audit round to find more.

## 5. Report, then stop

One table, worst first, 15 rows max (count what is left out, by axis):

`| ID | Severity | File:line | Defect | Scenario | Verdict | Fix (one line) |`

ID = axis + number (`A1`, `C3`). Then: files not read, and the reminder that a clean audit
proves nothing about what it did not find. Ask which IDs to fix now, defer or reject:

- **Fix now** → a branch and a pull request per topic, following claude-conf `rules/git.md`.
- **Defer** → one line each in the repository's backlog.
- **Reject** → propose the comment at the line, or the entry in the doc that owns the topic,
  that keeps the next audit from raising it again.

Public repository: an unfixed `SECURITY` finding stays in this conversation (or a private
advisory), never in a public issue, backlog file, branch name or pull request body.
