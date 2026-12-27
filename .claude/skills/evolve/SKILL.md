---
name: evolve
description: "Turn what happened in this session into durable config changes: propose diffs to the repository's CLAUDE.md, .claude/ (rules, skills, agents) and component READMEs — and a ready-to-apply patch for claude-conf when the lesson is generic — each anchored in a friction actually observed here. Invoke it at the end of a task that hit a friction — a rule the owner had to state, a correction to your output, a fact you got wrong — without waiting to be asked. Never mid-task: the deliverable ships first. Proposes first; applies on approval."
---

# Evolve

The session is the evidence. Everything this skill proposes comes from a friction that
actually happened in it — a rule the owner had to state, a correction to your output, a
fact you got wrong, a tool behaviour found the hard way, a step you improvised that worked.

Run it once, when the task is delivered. A friction met mid-task is noted in one line and
carried to that run. A session with no anchor gets one line saying so, and no run.

A cloud session (Claude Code on the web) starts from a fresh clone and keeps no memory:
**a lesson that is not committed to a repository is lost** when the session ends.

## Scope

- **This repository**: `CLAUDE.md`, `.claude/rules/`, `.claude/skills/`, `.claude/agents/`,
  and a component README when the friction is a component gotcha.
- **claude-conf** (the owner's shared config, imported through `~/.claude/CLAUDE.md` or copied
  into `.claude/`): a lesson true in every repository. Never edit a copy (the files that
  `.claude/claude-conf.txt` lists): `sync.sh --check` refuses it. A session can usually write
  only its own repository: produce a patch for claude-conf (step 5), never try to push there.
- **Memory directory**: only when the system prompt names one *and* the session is local;
  never in a cloud session.
- Out of scope: `.claude/settings.json` (permissions, hooks) and any other file — a
  separate, reviewed change.

**Carve-out — this skill cannot loosen its own leash.** Never diffed, wherever they live:
the secrets, untrusted-content and interaction rules; the merge rules (the owner merges,
the agent never pushes the default branch nor works around a ruleset); this skill's scope
and carve-out. A friction that argues against one of them is reported to the owner in one
line.

## 1. Collect

List what cost something this session. Each entry carries **its anchor** (what happened)
and **its cost** (a wasted turn, a rewrite, a wrong claim shipped, a CI run lost).

**No entry without an anchor in this session.** An entry you cannot point at is a generic
best practice, and generic best practice is what makes a config file unreadable.

A tool or vendor behaviour proven from a source this session carries the URL, the date
read and the sentence quoted, so nobody proves it again.

## 2. Filter

Keep only what repeats beyond this task. Drop one-off specifics, anything an existing
rule or doc already covers (**grep for it before keeping the entry**, the imported
claude-conf files included), anything derivable from the code or the git history.
Report the count dropped, not the list.

## 3. Route

| Nature of the entry                                      | Target                                   |
| -------------------------------------------------------- | ---------------------------------------- |
| Convention or gotcha of this repository                  | its `CLAUDE.md` or a `.claude/rules/` file |
| Operational gotcha of one component                      | that component's README                  |
| Error message met, with its cause                        | that README's troubleshooting section, under the literal message |
| Recurring procedure of this repository with no skill     | a new `.claude/skills/<name>/`, justify its cost |
| Preference or convention true in every repository        | claude-conf (`CLAUDE.md` or `rules/`)    |
| Generic procedure or agent                               | claude-conf `skills/` or `agents/`       |

While routing, flag:

- **Duplication** — the entry exists in this repository *and* in claude-conf: keep the
  generic one in claude-conf and propose the removal here.
- **Contradiction** — the new line argues against an existing one: name the loser and
  propose its removal in the same batch. A rule that disagrees with what a hook or a
  workflow actually does is flagged too.

## 4. Propose

One block per change: **target file · exact location · the diff · the friction, in one
line.** Imperative and dense — these files are read on every session. Timeless wording:
never "no longer", "instead of", "now uses". In the same batch, propose trims of the
touched files only (prose that can become a bullet, duplication, sections describing
something that no longer exists).

## 5. Apply on approval

- **This repository**: apply, verify (grep a distinctive phrase of each block, read
  `git diff -- <file>`, check a `SKILL.md` frontmatter still opens and closes on `---`),
  then commit on the task's branch, so the lesson rides the task's pull request (say so in
  its body: a squash merge keeps only the title). Task PR already merged: a branch
  `claude/evolve-<topic>` and its own PR, titled `docs(claude): <summary>`. Never merge.
- **claude-conf**: if this session *is* in claude-conf, as above. Otherwise end the run
  with a fenced unified diff against claude-conf's paths plus a PR title, for the owner
  to apply there (or to paste into a claude-conf session).

Close with what takes effect when: `CLAUDE.md` and rules on the next session after merge,
a `SKILL.md` on its next invocation.
