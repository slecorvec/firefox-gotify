#!/bin/sh
# Copies the claude-conf files a repository lists into its .claude/, at a pinned commit, so
# that they are versioned with it and work for every account, cloud or local.
#   sync.sh                  copy the listed files that are missing
#   sync.sh --update [ref]   move to the latest claude-conf (or <ref>), show what changes
#   sync.sh --check          exit 1 when a copy differs from the pinned commit (for CI)
# Run from the repository that receives the files. List: .claude/claude-conf.txt, one path of
# claude-conf per line (rules/…, agents/…, skills/…, sync.sh; a directory = all its files)
# and the line "commit <sha>", written by --update. "#" starts a comment line.
# A copy modified by hand is never overwritten: then nothing at all is written.
# CLAUDE_CONF_SRC = another source (URL or local clone).
set -eu
die() { echo "sync: $*" >&2; exit 1; }

# <commit>: the listed files as "<mode> <hash><TAB><path>".
tree() {
  # shellcheck disable=SC2086  # one word per path, checked in main to hold no special character
  git -C "$repo" -c core.quotePath=false ls-tree -r --full-tree "$1" -- $paths > "$tmp/tree" ||
    die "cannot read claude-conf $1"
  sed 's/^\([0-9]*\) [a-z]* /\1 /' "$tmp/tree"
}
# Each path of new or old, as it is here: same format, or "absent", or "other" for what cannot
# be one of our copies (link, directory, or a parent that is a link or a file).
here() {
  cut -f2 "$tmp/new" "$tmp/old" | sort -u > "$tmp/paths"
  : > "$tmp/regular"; : > "$tmp/modes"; : > "$tmp/here"
  while IFS= read -r f; do
    d=.claude/$f state=''
    while [ "$d" != .claude ]; do
      d=${d%/*}
      if [ -L "$d" ] || { [ -e "$d" ] && [ ! -d "$d" ]; }; then state=other; fi
    done
    d=.claude/$f
    if [ -z "$state" ] && [ ! -L "$d" ] && [ -f "$d" ]; then
      echo "$root/$d" >> "$tmp/regular"
      if [ -x "$d" ]; then echo "100755	$f"; else echo "100644	$f"; fi >> "$tmp/modes"
    elif [ -z "$state" ] && [ ! -L "$d" ] && [ ! -e "$d" ]; then echo "absent	$f" >> "$tmp/here"
    else echo "other	$f" >> "$tmp/here"; fi
  done < "$tmp/paths"
  git -C "$repo" hash-object --no-filters --stdin-paths < "$tmp/regular" > "$tmp/hashes" ||
    die "cannot read the files in .claude"
  paste "$tmp/hashes" "$tmp/modes" | awk -F '\t' 'NF == 3 {print $2 " " $1 "\t" $3}' >> "$tmp/here"
}
# "<action><TAB><path>[<TAB><mode> <hash>]": copy, differs, remove, kept. Fails when a file
# could not be compared: --check must never pass on a file it has not seen.
plan() {
  awk -F '\t' '
    FILENAME ~ /new$/ {new[$2] = $1; next}
    FILENAME ~ /old$/ {old[$2] = $1; next}
    {seen[$2]}
    ($2 in new) {
      if ($1 == new[$2]) next
      print ($1 == "absent" || (($2 in old) && $1 == old[$2]) ? "copy" : "differs") "\t" $2 "\t" new[$2]; next
    }
    $1 != "absent" {print ($1 == old[$2] ? "remove" : "kept") "\t" $2}
    END {for (p in new) if (!(p in seen)) exit 1}
  ' "$tmp/new" "$tmp/old" "$tmp/here"
}

main() {
  mode=sync ref=HEAD
  case ${1:-} in
    '') ;;
    --check) mode=check ;;
    --update) mode=update; ref=${2:-HEAD} ;;
    *) die "usage: sync.sh [--check | --update [ref]]" ;;
  esac
  repo=${CLAUDE_CONF_SRC:-https://github.com/slecorvec/claude-conf}
  [ ! -d "$repo" ] || repo=$(CDPATH='' cd -- "$repo" && pwd)
  root=$(git rev-parse --show-toplevel) || die "not in a git repository"
  unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE   # set in a hook, they would hide claude-conf
  cd "$root"
  list=.claude/claude-conf.txt
  [ -f "$list" ] || die "no $list in $root (format: header of sync.sh)"
  [ ! -L "$list" ] || die "$list is a link"

  pinned='' paths=''
  while read -r p || [ -n "$p" ]; do
    case $p in
      '' | \#*) continue ;;
      'commit '*[!0-9a-f]*) ;;
      'commit '???????*) [ -z "$pinned" ] || die "$list: two commit lines"; pinned=${p#commit }; continue ;;
    esac
    p=${p%/}
    case $p in *[!A-Za-z0-9._/-]* | *..*) die "$list: invalid line: $p" ;; esac
    case $p in
      sync.sh | rules | rules/* | agents | agents/* | skills | skills/*) paths="$paths $p" ;;
      *) die "$list: only rules/, agents/, skills/ and sync.sh can be copied: $p" ;;
    esac
  done < "$list"
  [ -n "$paths" ] || die "$list lists no path"
  [ -n "$pinned" ] || [ "$mode" = update ] || die "$list has no commit line: run sync.sh --update"

  # Beside the target, so that each file is moved into place, never half written.
  tmp=$root/.claude/.sync.$$
  trap 'rm -rf "$tmp"' EXIT
  trap 'exit 1' HUP INT TERM
  mkdir "$tmp"
  if [ ! -d "$repo" ]; then
    git clone -q --bare "$repo" "$tmp/repo" || die "cannot clone $repo"
    repo=$tmp/repo
  fi
  commit() { git -C "$repo" rev-parse -q --verify "$1^{commit}"; }
  old=''; [ -z "$pinned" ] || old=$(commit "$pinned") || old=''
  if [ "$mode" = update ]; then new=$(commit "$ref") || die "unknown claude-conf ref: $ref"
  else new=$old; [ -n "$new" ] || die "claude-conf has no commit $pinned: run sync.sh --update"; fi

  tree "$new" > "$tmp/new"; : > "$tmp/old"
  bad=$(awk -F '\t' -v paths="$paths" '
    {seen[$2]; n = split($2, part, "/"); d = part[1]
     for (i = 2; i <= n; i++) {seen[d]; d = d "/" part[i]}}
    $1 !~ /^100/ {print $2 " is a link"}
    $2 ~ /^"/ {print $2 " has an unsupported name"}
    END {n = split(paths, p, " "); for (i = 1; i <= n; i++) if (!(p[i] in seen)) print p[i] " does not exist"}
  ' "$tmp/new")
  [ -z "$bad" ] || die "in claude-conf $new: $bad. Fix $list, and delete the copy if there is one"
  if [ "$mode" = update ] && [ -n "$old" ]; then tree "$old" > "$tmp/old"; fi
  here
  plan > "$tmp/plan" || die "cannot compare the files in .claude"

  if [ "$mode" = check ]; then
    if [ -s "$tmp/plan" ]; then
      awk -F '\t' '{print ($1 == "copy" ? "missing" : "modified") ": .claude/" $2}' "$tmp/plan"
      die "copies differ from claude-conf $pinned. Change them in claude-conf, then sync.sh --update; or remove them from $list"
    fi
    echo "sync: $(wc -l < "$tmp/new" | tr -d ' ') files match claude-conf $pinned"
    return
  fi

  if [ "$mode" = update ] && [ -n "$pinned" ] && [ -z "$old" ]; then
    echo "sync: claude-conf has no commit $pinned (squashed?): an outdated copy is reported as different, a file gone from claude-conf since then is not reported" >&2
  fi
  # One conflict and nothing is touched.
  differs=$(awk -F '\t' '$1 == "differs" {print "differs: .claude/" $2}' "$tmp/plan")
  if [ -n "$differs" ]; then
    echo "$differs" >&2
    die "nothing written. Move the change to claude-conf, or delete the file to take claude-conf's version, or remove it from $list to keep yours"
  fi
  # Every new content is written beside first: a full disk stops here.
  n=0
  while IFS='	' read -r action f blob; do
    n=$((n + 1)); [ "$action" = copy ] || continue
    git -C "$repo" cat-file blob "${blob#* }" > "$tmp/file.$n" || die "cannot extract $f: nothing written"
    case $blob in 100755*) chmod +x "$tmp/file.$n" ;; esac
  done < "$tmp/plan"
  n=0
  while IFS='	' read -r action f blob; do
    n=$((n + 1))
    d=.claude/$f
    case $action in
      copy)
        # A move, not a write: this script may be one of the files it replaces.
        [ -d "${d%/*}" ] || mkdir -p "${d%/*}" || die "cannot create ${d%/*}"
        mv -f "$tmp/file.$n" "$d" || die "cannot write $d: fix the cause and run the same command again"
        echo "copied: $d" ;;
      remove) rm -f "$d" || die "cannot remove $d"; echo "removed: $d" ;;
      kept) echo "kept, gone from claude-conf but modified here: $d" ;;
    esac
  done < "$tmp/plan"
  if [ "$mode" = update ]; then
    { echo "commit $new"; grep -v '^[[:space:]]*commit ' "$list"; } > "$tmp/list"
    cmp -s "$tmp/list" "$list" || mv -f "$tmp/list" "$list"
    if [ -n "$old" ] && [ "$old" != "$new" ]; then
      # shellcheck disable=SC2086
      log=$(git -C "$repo" log --left-right --format='  %m %h %s' "$old...$new" -- $paths)
      [ -z "$log" ] || printf 'claude-conf changes since %s (<: undone):\n%s\n' "$pinned" "$log"
    fi
  fi
  echo "sync: at claude-conf $new. Review: git status .claude && git diff .claude"
}
main "$@"
