---
name: self-review
description: "Review your own finished deliverable with fresh eyes before handing it over, then fix it: code, document, analysis, diagnosis, recommendation, plan, configuration, procedure. Checks it against the request word for word, tests its claims, tries to refute each blocking finding, fixes, reports. Run it yourself, without being asked, when a deliverable is finished and before a pull request; a Stop hook reminds it once when files changed. Also on “review your work”, “proofread this”, or /self-review. Not for a conversation, a short factual answer, a brainstorm or a matter of taste."
---

# Self-review — find the flaws in your own work, then fix them

You did the work, so you are the worst placed to judge it: run the checks, hand the reading
to fresh-context subagents, keep the merge and the fixes. No question to the owner unless a
fix needs their decision (`rules/interaction.md`).

## 1. Is there something to review?

A deliverable can be reviewed when a claim in it can be **proven wrong**: by a test, a
source, a calculation, or the words of the request.

| Size | What to do |
| --- | --- |
| Nothing falsifiable (conversation, brainstorm, taste), a typo, a rename, a format change | No review: end the turn, say nothing about it |
| Small: one topic, about 20 changed lines or one page, easy to undo | Every step, but step 4 is **one** `reviewer` with every lens that applies (code included, no `/code-review`) |
| Larger, or costly to get wrong (money, security, data loss, publication, a decision others act on) | Every step, in full |

Mid-task (a question to the owner, a partial result) → no review yet.

## 2. Scope

- **Request**: the owner's messages that define the task, verbatim, later corrections
  included. It is the reference, not your summary of it.
- **Deliverable**: the files *you* changed in this session (`git diff` against the merge base
  with the default branch, plus your untracked files); never someone else's pending work.
  An answer that lives only in the conversation → write the draft to the scratchpad, outside
  the repository, review it **before** sending it.
- **Repository profile**: `.claude/review-profile.md`, when it exists, adds this repository's
  own checks, the rules to read per area and what counts as blocking. It wins on conflict.

## 3. Checks you run yourself, before any judgment

- The repository's own tests, linters and type checks on what changed. No linter for a file
  type → at least parse it (`bash -n`, `python3 -I -m py_compile`, `jq -e .`).
- Links, paths and commands the deliverable names exist; every total and percentage in it is
  recomputed by a command, not mentally.
- Secrets, personal emails, private addresses in the changed files, new ones included. From
  the repository's root, locations only (**never drop the `cut`**, never read the diff for it):

```sh
base=$(git merge-base origin/HEAD HEAD) &&   # origin/HEAD unset → origin/<default branch>
{ git diff -z --name-only --diff-filter=d "$base"; git ls-files -z -o --exclude-standard; } |
  xargs -0 grep -HnIiE 'PRIVATE KEY|bearer |(passw|token|secret|api[_-]?key)[a-z0-9_]*["'\'' ]*[:=]|[a-z0-9]@[a-z0-9-]+\.[a-z]|\b[0-9]{1,3}(\.[0-9]{1,3}){3}\b|\.(internal|lan)\b' -- |
  cut -d: -f1,2
# is the value of the secret itself a variable? (a hash starting with $2y$ is not)
awk 'NR==<line>' <file> | grep -qiE '(passw|token|secret|key)[a-z0-9_]*["'\'' ]*[:=][[:space:]"'\'']*\$[{( ]*[a-z_]' \
  && echo reference || echo literal
```

  A private hostname has no general pattern: the repository's profile gives its own.

A failure, or a hit that is a literal, is a finding.

## 4. Dispatch — all in one message, 4 subagents at most

Run them in the foreground: the Stop hook links the fixes to the review only within one turn.

**Code**: run the `code-review` skill at `high` for the defects (not available → a `reviewer`
on the code lens), plus one `reviewer` on the request lens. Give the findings of
`code-review` the severities of step 6; one whose fix changes behaviour counts as
`blocking: yes` in step 5. **Everything else**: `reviewer` subagents, one lens each.

| Lens | Looks for |
| --- | --- |
| Request (always) | something asked and missing or half done, something never asked for, something done against the request. Each finding quotes the request |
| Code | wrong result on a plausible input, failure swallowed, guard that lets through on error, test that never exercises the rejection |
| Document | figure that does not recompute, statement its source does not support, two passages that contradict each other, step or prerequisite missing for its reader |
| Analysis, diagnosis, recommendation | conclusion that goes beyond the evidence, unstated assumption, serious alternative not considered, evidence against the verdict left out, the fact that would reverse it |
| Configuration, procedure | command that fails as written, effect on what already runs, no way back, behaviour when a step errors |
| Security (auth, secrets, permissions, untrusted input) | bypass, injection, secret exposed in a log or an output, access widened |

Each brief opens on the task sentence and gives: the lens, the exact files or the draft's
path, the diff command, the request verbatim, the rules to read first, the failures of
step 3. It does **not** give your reasoning, your doubts or the answer you expect.

**Web sources**: `reviewer` has no web access. The claims the conclusion rests on (5 at most)
are read again at their source by `untrusted-reader`, asked for the verbatim sentence.

## 5. Verify the blocking findings

One `verifier` per finding tagged `blocking: yes`, all in one message, 5 at most, worst first.
Brief = the finding, its location and the rules, not the reviewer's reasoning; ask it to refute
and to close on one line `verdict: refuted | holds | unverified`. Only `refuted` with evidence
removes a finding.

## 6. Fix, then look again

Severities: `BLOCKING` (false, broken or harmful as delivered) · `SECURITY` · `REQUEST` (gap
with what was asked) · `DESIGN` (wrong in a plausible case) · `MINOR`.

- Fix confirmed `BLOCKING`, `SECURITY`, missing `REQUEST` and `DESIGN`. `MINOR` → fix when it is
  a one-line edit, else report. Something never asked for → report it, remove it only when
  clearly unwanted.
- A reviewer that finds nothing is a valid result: never ask again until it finds something.
- After fixes: step 3 in full, then one `reviewer` on the fixes and what they touch. **Two fix
  rounds at most**; what is left is reported, not fixed again.
- A fix that needs a decision → leave it, report it.

## 7. Report

Short, in the language of the conversation, after the deliverable:

- One line: lenses run, checks run, rounds, findings refuted.
- Findings that matter to the owner: `| Severity | Where | Finding | Consequence | Status |`
  (fixed / left). None → say so in that same line, without a table.
- What could not be checked.
- **PASS** when no confirmed `BLOCKING`, `SECURITY` or missing `REQUEST` is left, else **FAIL**
  with what remains. On FAIL, no pull request unless the owner decides to go ahead.
