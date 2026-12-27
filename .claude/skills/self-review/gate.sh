#!/bin/sh
# Stop hook: a session that edited files is asked once to run the self-review skill before
# it ends the turn. Installed into settings.json by install.sh. Everything is read from the
# transcripts (main + subagents): the time of the last file edit, and whether self-review
# was run since the previous stop. The edits made while fixing the findings, or while
# answering the nudge, are covered by the same run.
# Anti-forgetting, not a control: edits made through Bash (sed, heredoc) are not seen, nor is
# a deliverable that lives only in the conversation. Fails open (exit 0): no jq, unreadable
# input or transcript → no nudge.
in=$(jq -r '[(.stop_hook_active // false | tostring),
  (.session_id // "-" | gsub("[^A-Za-z0-9-]"; "_")), .transcript_path // ""] | join(" ")' \
  2> /dev/null) || exit 0
read -r active sid tr <<IN
$in
IN
[ -f "$tr" ] || exit 0
dir=${CLAUDE_CONFIG_DIR:-$HOME/.claude}/self-review
state=$dir/$sid # "<last edit covered> <time of the last stop>"
covered=- stopped=- # "-" sorts before any date
[ -f "$state" ] && read -r covered stopped < "$state"

# → "<last edit> <to review: true|false>".
# Not deliverables: temporary directories, Claude's own memory and plans.
res=$(grep -hsE '"name": ?"(Edit|Write|NotebookEdit|Skill)"|<command-name>/self-review<' \
  "$tr" "${tr%.jsonl}"/subagents/*.jsonl |
  jq -rnR --arg covered "$covered" --arg stopped "$stopped" '
    [inputs | fromjson? | select(.timestamp and .message.content?)] as $l
    | [$l[] | select(.type == "assistant") | .timestamp as $t | .message.content[]?
        | select(.type? == "tool_use") | {t: $t, name, input}] as $u
    | ([$u[] | select(.name | IN("Edit", "Write", "NotebookEdit"))
        | select((.input.file_path // .input.notebook_path // "")
            | test("^(/private)?(/tmp|/var/folders)/|/\\.claude/(projects|plans)/") | not)
        | .t] | max // "-") as $edit
    | ([$u[] | select(.name == "Skill" and .input.skill? == "self-review") | .t]
        + [$l[] | select(.type == "user") | .timestamp as $t | .message.content
            | if type == "string" then . else .[]? | select(.type? == "text") | .text end
            | select(contains("<command-name>/self-review<")) | $t]
        | max // "-") as $review
    | "\([$edit, $covered] | max) \($edit > $covered and $review <= $stopped)"' 2> /dev/null)
[ -n "$res" ] || exit 0

mkdir -p "$dir" 2> /dev/null
find "$dir" -type f -mtime +30 -exec rm -f {} + 2> /dev/null
# Written at every stop: a review counts only for the turn it was run in.
# State not writable → no nudge: without memory of it, it would come back at every stop.
echo "${res% *} $(date -u +%Y-%m-%dT%H:%M:%SZ)" 2> /dev/null > "$state" || exit 0
[ "$active" = true ] || [ "${res#* }" = false ] && exit 0

cat << 'OUT'
{"decision": "block", "reason": "Files changed and not reviewed. Deliverable finished → run the self-review skill now (it says when a change is too small to need it). Still mid-task, or waiting for an answer → end the turn again: you are not asked twice for the same edits."}
OUT
