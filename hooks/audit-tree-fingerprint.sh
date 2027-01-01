#!/usr/bin/env bash
# WAR audit tree fingerprint (SubagentStart, PreToolUse, PostToolUse,
# PostToolUseFailure, SubagentStop).
# Plan 2026-10-20-rea-artifact-evidence Task 6.2 (D22; the compensating
# control for the D21 `git grep -F -e <token>` admission, ADR 0029 amendment).
#
# PURPOSE
#   A hook, never the seat, proves that no `.war-task` worktree an audit seat
#   read changed while the seat judged it. One script, five entry arms, all
#   keyed on the payload's `hook_event_name` and `tool_name`:
#     (1) SubagentStart: record the fingerprint of every `.war-task` worktree
#         (`git worktree list --porcelain`, marker present) of the payload
#         cwd's repository and of every initialized submodule that
#         `$MAIN/.gitmodules` declares (a submodule task's worktree is
#         registered in the submodule's own git dir and never appears in the
#         superproject's list): HEAD sha plus the sha256 of `git status
#         --porcelain=v1 -z -uall`, run with `-c core.fsmonitor=false -c
#         core.untrackedCache=false` (git's own change detection off: a
#         configured fsmonitor command would run inside the hook, and either
#         cache could hide a change), joined with one `~<tag> <path>` record
#         per path that `git -c core.fsmonitor=false ls-files -v -z` flags
#         assume-unchanged (a lowercase tag) or skip-worktree (`S`, `s`), and
#         with the blob hash (`git hash-object --no-filters`, no write, no
#         clean filter) of every path that status lists or ls-files flags.
#         Status never reports a worktree edit to a flagged path (a staged
#         change to one is still listed), so each one is hashed as if dirty,
#         and the flagged set itself is hashed data: a
#         flag set mid-round changes the fingerprint (see fingerprint).
#         The blob hashes make the fingerprint content-sensitive: a status line
#         is the same before and after a second edit to an already-dirty file.
#         The -z form carries every path raw; the newline form C-quotes a path
#         with a space, a double quote, a backslash or a control byte (even
#         under core.quotePath=false), and such a path could not be hashed.
#         The hash-object batch reader has line rules of its own (see
#         blob_lines): a path that reader would rewrite gets its own call.
#     (2) PreToolUse on Read, Glob, Grep: resolve every `.war-task`
#         worktree the call reaches (a `..` after a symlink read both
#         physically and lexically, see task_worktree_of) through its path
#         (a Read file_path, a Glob or Grep path, or an
#         absolute Glob pattern) and add each to the seat's touched set. A Grep
#         whose search root is a directory adds each task worktree below it that
#         ripgrep enters (see grep_walk); Glob stays walk-up only.
#     (3) PostToolUse and PostToolUseFailure on Bash: the same resolve, after
#         the call ran (#2477), through a Bash `git -C <path>` before the
#         subcommand word, an absolute Bash operand, any relative Bash operand (`../x`,
#         `./x`, `a/../x`, a bare `x`), an unquoted `~`, `~/x` or `~+/x`
#         operand, the value after `=` of a Bash `--<opt>=<path>` token,
#         the text after the option letter of an attached short-option value
#         (`-O<file>`, `-X<file>`), or after the first file-valued letter (O,
#         X, and S as the blame revs file) of a short-option cluster
#         (`-pO<file>`), or the next token of a space-form file-valued flag,
#         else the payload cwd) and add each to the seat's touched set. A
#         search pattern option and its value (`git grep -e <p>`, `log -S <p>`)
#         name no path, so they are not touched under the skip rule stated
#         once above pat_sub (#2604). An unquoted `~-` or `~<name>` Bash token
#         (`-C` value or operand) is unresolved: the payload carries no
#         OLDPWD, and a `~<name>` needs getpwnam, so the token goes into the
#         touched set literal (see tilde). A directory
#         operand that holds task worktrees adds each of them when the
#         command reads them (see touch_operand). The host fires neither event for a call a hook
#         denied, so a denied call's tokens never reach the touched set, and a
#         PreToolUse recorder could not see a sibling guard's deny. PostToolUse
#         fires only on success, so a call that ran and failed records on
#         PostToolUseFailure. A post event cannot stop the call, so a recording
#         failure leaves a mark for the verdict arm (see seat_mark).
#     (4) PreToolUse on StructuredOutput: recompute every touched worktree's
#         fingerprint and compare it with the start record. A match exits 0
#         with no output. A mismatch, or a fingerprint it cannot compute (no
#         or an unsafe agent_id, no git common dir, a missing start record, a
#         git error, an unresolved Bash `~-` or `~<name>` token, a seat_mark
#         mark),
#         ALLOWS the call with an `updatedInput` that keeps the seat's verdict
#         JSON but sets `verdict` to `escalate` and `escalate_reason` to
#         `AUDIT-TAMPER: <worktree> changed during the audit round (<start> -> <now>)`
#         or `AUDIT-TAMPER: unverifiable fingerprint (<cause>)`, and writes a
#         record to `$MAIN/.claude/war/audit-tamper/<agent_id>.json`. The
#         record keeps the seat's own `verdict` and `escalate_reason` as
#         `seat_verdict` and `seat_escalate_reason` (null on the Subagent
#         arms, which carry no tool input): the rewrite replaces both in the
#         tool input, and a fail-open ruling on a timeout accepts them.
#     (5) SubagentStop: the same comparison, record only, never a block, and
#         never over a record the StructuredOutput arm wrote for the seat.
#   A worktree the seat never touched is never compared, so concurrent workers
#   in sibling worktrees cannot trip it.
#
# DEADLINE (Task 7.2, ruling 2026-10-24)
#   Claude Code kills a hook at its hooks.json `timeout` (600 s on every entry
#   for this hook) and the verdict then passes unchecked. The hook keeps its
#   own shorter deadline, 540 s by default or WAR_FINGERPRINT_DEADLINE_SECONDS
#   when that is a non-negative integer below 600 (tests use 0). Any other
#   value, 600 or more included, falls back to 540: the override is clamped
#   under the hooks.json timeout, so the deadline itself always falls before
#   Claude Code's kill. The deadline is measured on bash's SECONDS from the
#   hook's start and checked per worktree in the start and compare loops, per
#   ls-files record in fingerprint, per path in blob_lines and per token on the
#   Bash arm, where a hit leaves a mark (see seat_mark) and offers no fail-open
#   question. Every git call runs under a watchdog
#   (see bounded) that kills it when the remaining deadline runs out, so one
#   slow call cannot carry the hook past the deadline (Task 8.1, ruling A;
#   PIN-15). Inside fingerprint and the walk helpers a deadline hit returns 3,
#   the timeout, and the Bash and Grep arms then leave a `deadline passed`
#   mark. A killed common-dir probe (main_common, at the top and in main_find)
#   leaves `$MAIN` empty: the not-a-git-tree path, fail-open by design
#   (residual item 8), with no reason of its own. The status and
#   ls-files calls run with the `-c core.fsmonitor=false` override (status
#   with `-c core.untrackedCache=false` too), so no configured fsmonitor
#   command runs inside a bounded call. Past the deadline the hook stops
#   hashing: the StructuredOutput arm escalates with `AUDIT-TAMPER:
#   fingerprint timeout (<worktree> ... after <N>s, deadline <D>s; seat
#   verdict <v>)` (<v> is the
#   seat's own verdict when it is one of the schema's three, else `unparsed`:
#   the reason rides the engine's audit log, which no worker can write, so
#   the Lead can cross-check the tamper record's `seat_verdict`) and writes
#   the tamper record with `"timeout": true`; the SubagentStop arm records the
#   same; the SubagentStart arm writes `$STATE/timeout` (`<N> <D> <worktree>`:
#   the elapsed seconds, the start arm's own deadline and the first worktree
#   left unrecorded) and `$STATE/timeout-skipped` (that worktree and every
#   one after it in the list, one per line), so a verdict that touched a
#   listed worktree escalates with the timeout reason, naming that stored
#   deadline (the verdict arm may run under another). A worktree with no
#   start line that is NOT listed (skipped on a git error, or created after
#   the start) keeps `no start record`. The start-arm timeout is pending
#   while compare runs: a mismatch, a git error, an unresolved path or a
#   verdict-arm timeout on any touched worktree wins over it, so a round that
#   proved a change never offers the fail-open question. The Lead's question
#   on the timeout reason (fail closed or fail open) is in
#   resume-and-recovery.md.
#
# NON-INTERFERENCE
#   Every git call runs with GIT_OPTIONAL_LOCKS=0 (git(1) --no-optional-locks,
#   exported once below). Without it, `git status` refreshes each worktree's
#   index and writes it back under <gitdir>/index.lock, and the SubagentStart
#   arm runs status in EVERY marked worktree, live sibling workers' and the
#   refiner's included: a `git add`, `git commit` or `git rebase` there during
#   that window dies on `index.lock: File exists`. With the opt-out, status
#   reads the index and never locks or writes it, so the hook writes no git
#   state in any worktree (an audit seat writes nothing, ADR 0002). The status
#   output is the same either way. Pinned by the test row `every
#   fingerprinting arm leaves the worktree index unwritten (no optional lock)`.
#
# SCOPE
#   Acts only for agent types ending `war-auditor` or `war-evidence-auditor`
#   (suffix-anchored arms, `*war-<role>`, never `*war-<role>*`). Every other
#   agent type passes through with exit 0 and no output, before any git call.
#
# STATE
#   `$MAIN/.claude/war/audit-fingerprints/<agent_id>/{start,touched}` plus the
#   start arm's `timeout` and `timeout-skipped` markers (DEADLINE above), where
#   `$MAIN` is the main checkout: dirname of `git rev-parse --git-common-dir`
#   on the payload `cwd`, in the two-step failure-distinguishable form (a
#   composed `dirname "$(git ...)"` yields "." on a failed probe). `.claude/`
#   is already excluded from status by provision-worktrees.sh ensure-exclude.
#   `start` lines are `<head> <status-sha256> <worktree>`; `touched` holds one
#   canonical worktree path per line, a literal `~-` or `~<name>` Bash token
#   (a `-C` value or an operand) the hook cannot expand (the verdict arm
#   reports it as unresolved), or a `!<cause>` mark (see seat_mark). `!` is
#   never the first byte of a path line or of a `~` token. Worktree
#   paths are canonical (`pwd -P`) on both sides, so a symlinked temp dir
#   compares equal to its real path. `bash-open.<pid>` exists while a Bash
#   recording runs, so a hook the host killed leaves it for the verdict arm.
#   `$MAIN/.claude/war/audit-no-agent-id` is the one mark with no agent key.
#   No hook event removes a record directory. The argument mode
#   `audit-tree-fingerprint.sh --prune <name>...` does, from a cwd inside the
#   repository: it resolves `$MAIN` from the cwd in the same two-step form,
#   checks every name first (the agent_id shape of safe_aid, and an existing
#   record directory), then removes each one with `rm -rf` on a path that sits
#   directly under the record tree and prints `pruned: <path>`.
#   `--prune --stale` removes every record directory there with no file
#   modified in the last 24 hours (no audit seat lives that long, A28). A bad
#   name, a missing directory, a symlinked record tree (or a symlinked
#   .claude or .claude/war above it) or no git common dir exits 2 with
#   nothing removed. The mode runs before the stdin payload is read.
#
# PAYLOAD CONTRACT
#   `agent_id` and `agent_type` ride SubagentStart and SubagentStop (confirmed
#   on Claude Code 2.1.251, hooks/reply-standard/subagent-start.py). The plan
#   assumes PreToolUse inside a subagent carries them too and honors
#   `updatedInput` on StructuredOutput; backstop B5 probes it live. If a
#   PreToolUse payload carries no agent_id, the verdict arm escalates as
#   unverifiable: fail-closed, never a silent pass. Both post events build
#   their common fields through the PreToolUse builder (read from the Claude
#   Code 2.1.316 bundle), so they carry both keys too. A post payload with the
#   seat's agent_type and no usable agent_id leaves the keyless mark, as a Read,
#   Glob or Grep payload does. A payload with neither key reads as the main
#   session and passes through.
#
# EXIT CONTRACT
#   0 = pass-through, recorded, allowed (with or without updatedInput).
#   2 = a parse or infra error: payload not JSON, or jq missing on an auditor
#   payload (without jq the agent type is read by a key-anchored grep, so a
#   jq-less host blocks only the two seat types, never the main session's
#   every Read). On a post event exit 2 cannot stop the call and only shows
#   stderr to the seat, so the Bash arm leaves a mark first (raw_mark).
#   Never any other code.
#
# CONSTRAINTS
#   Runs on macOS bash 3.2.57: no globstar, no associative arrays, no ${,,}.
#   Reads the payload via jq (already a hook dependency). sha256 via
#   `sha256sum` or `shasum -a 256`, whichever is present.
set -u
# No pathname expansion: the Bash arm word-splits the payload command, and a
# glob token there must never be expanded against this hook's filesystem.
# (`case` patterns are unaffected; the script uses no globs of its own.)
set -f
# No optional locks on any git call below (see NON-INTERFERENCE above).
export GIT_OPTIONAL_LOCKS=0
NL='
'
CR="$(printf '\r')"

# The hook's own deadline in seconds (see DEADLINE above). SECONDS is bash's
# seconds-since-start counter: no spawn per check, so blob_lines can test it
# per path. The override is clamped under the 600 s hooks.json timeout: 600
# or more falls back to 540 (`[` fails on an oversized value, so that falls
# back too). The digit check and `[` read decimal, so `08` passes both, but
# bounded's `$((DEADLINE - SECONDS))` would read a leading 0 as octal and
# fail on 8 or 9. The `10#` line strips the leading zeros once, here.
DEADLINE="${WAR_FINGERPRINT_DEADLINE_SECONDS-}"
case "$DEADLINE" in ''|*[!0-9]*) DEADLINE=540 ;; esac
[ "$DEADLINE" -lt 600 ] 2>/dev/null || DEADLINE=540
DEADLINE=$((10#$DEADLINE))
expired() { [ "$SECONDS" -ge "$DEADLINE" ]; }

infra() { echo "WAR: audit tree fingerprint: $1" >&2; exit 2; }

MAIN=""; aid=""; aid_raw=""; cwd="$PWD"

# norm_path <path>: prints <path> with `/` separators and a leading drive `X:`
# as `/x`, the form Git Bash uses. Byte-equal to the copy in
# validate-worktree-scope.sh (guard-conventions.test.sh row NP1).
norm_path() {
  np_p="${1//\\//}"
  case "$np_p" in
    [a-zA-Z]:|[a-zA-Z]:/*)
      np_u=ABCDEFGHIJKLMNOPQRSTUVWXYZ; np_l=abcdefghijklmnopqrstuvwxyz
      np_d="${np_p%"${np_p#?}"}"; np_i="${np_u%%"$np_d"*}"
      [ "${#np_i}" = 26 ] || np_d="${np_l:${#np_i}:1}"
      np_p="/$np_d${np_p#??}" ;;
  esac
  printf '%s' "$np_p"
}

# drive <path>: sets _np to the norm_path form of a path that starts with a
# drive `X:`, else to <path> unchanged. Without it `C:/repo/wt/f` reads as
# relative to the cwd, and the worktree it names is never touched. It converts
# only on a Windows host (DRIVES: bash was built for Windows, or the payload cwd
# has a drive), since `C:` and a backslash are filename bytes everywhere else. It
# reads norm_path's variable, not its output: a fork is slow in Git Bash, and this
# runs for each path of each call.
DRIVES=0
case "${OSTYPE-}" in msys*|cygwin*) DRIVES=1 ;; esac
drive() {
  _np="$1"
  [ "$DRIVES" = 1 ] || return 0
  case "$1" in [A-Za-z]:|[A-Za-z]:[\\/]*) norm_path "$1" >/dev/null; _np="$np_p" ;; esac
}

# safe_aid: agent_id keys the state dir: one path segment, no separators or
# traversal. aid_raw keeps the payload value so the verdict arm can tell a
# rejected id from an absent one. `--prune` checks each record name with it.
safe_aid() {
  aid="$aid_raw"
  case "$aid" in
    ''|*[!A-Za-z0-9._-]*|.|..) aid="" ;;
  esac
}

# bounded <outfile> <infile> <cmd...>: runs <cmd> as a background child with
# stdin from <infile> and stdout to <outfile>, under a watchdog that kills it
# (SIGTERM) when the remaining deadline runs out, and waits on it. Every git
# call in this hook runs through it (bcap captures the output). Returns the
# child's exit code, or 3 when the deadline passed before the call or the
# watchdog killed it: wait reports 143 for SIGTERM, and a 143 counts as the
# watchdog's kill only when the deadline has passed (the sleep is the whole
# remaining deadline in whole seconds, so SECONDS >= DEADLINE at the kill). A
# caller may set `_bfl` (a floor in seconds) on the call: the watchdog then
# gets at least that long, so the call runs even when the deadline is already
# gone (see main_common). A
# SIGTERM from elsewhere before the deadline (any process outside the
# watchdog; a worker-set core.fsmonitor helper never runs here, since status
# and ls-files carry the fsmonitor override) returns 143, which fingerprint
# reads as a git error and blob_lines as an `unreadable` blob (a later
# mismatch), never as the timeout reason the Lead may rule fail-open. The
# watchdog is a subshell whose own `sleep` is a background child it kills
# from a TERM trap, so cancelling the watchdog after a fast call leaves no
# orphan sleep. The sleep
# length is the whole remaining deadline, so a call that ends in time costs one
# sleep spawn and one kill. No job control (`set -m`) on bash 3.2: the child
# pid is the command itself (a simple command backgrounded is forked directly),
# so the kill reaches git, never a wrapper shell. A grandchild a killed git
# spawned (a submodule `status`) is not killed, but it
# writes only to the killed git's pipe, never to the hook's, so the hook never
# waits on it. The watchdog and its sleep run with stdout AND stderr on
# /dev/null: a bounded call can sit inside a `$(...)` of the caller (every
# fingerprint call does), and a
# sleep left on that pipe (the cancel TERM landing between `sleep &` and
# `_s=$!`) would hold the substitution open until the deadline. `_s` starts
# empty so that early TERM kills nothing instead of failing under `set -u`.
# Stderr of the git child is dropped too: a killed child's exit is read from
# `wait`, never from bash's job report, which a non-interactive shell does
# not print.
bounded() {
  _bo="$1"; _bi="$2"; shift 2
  _left=$((DEADLINE - SECONDS))
  [ "$_left" -ge "${_bfl:-0}" ] || _left="${_bfl:-0}"
  [ "$_left" -gt 0 ] || return 3
  "$@" < "$_bi" > "$_bo" 2>/dev/null &
  _cpid=$!
  ( _s=""; trap 'kill "$_s" 2>/dev/null; exit 0' TERM; sleep "$_left" & _s=$!; wait "$_s"; kill -TERM "$_cpid" 2>/dev/null ) >/dev/null 2>&1 &
  _kpid=$!
  wait "$_cpid" 2>/dev/null; _crc=$?
  kill -TERM "$_kpid" 2>/dev/null
  wait "$_kpid" 2>/dev/null
  [ "$_crc" = 143 ] && expired && return 3
  return "$_crc"
}

# bcap <cmd...>: bounded with stdout captured in a temp file: sets _bv to the
# output (trailing newlines cut, as `$(...)` cuts them) and returns bounded's
# code, or 1 with _bv empty when no temp file can be made.
bcap() {
  _bv=""
  _bt="$(mktemp 2>/dev/null)" && [ -n "$_bt" ] || return 1
  bounded "$_bt" /dev/null "$@"; _bcr=$?
  _bv="$(cat "$_bt" 2>/dev/null)"
  rm -f "$_bt"
  return "$_bcr"
}

# main_common: sets MAIN to the dirname of `git rev-parse --git-common-dir` on
# the cwd, in the two-step form (see STATE above). A failed probe leaves MAIN
# empty and returns 1. A killed probe returns 3 and leaves MAIN empty for the
# rest of the run (no retry): the not-a-git-tree path, fail-open by design
# (residual item 8). The probe gets a PROBE_FLOOR-second watchdog floor
# (`_bfl`), so it still runs when the deadline is already gone (an inherited
# SECONDS, a 0 override) and that run keeps its own timeout reason. It runs
# at most once per hook run, so the floor stays inside the 60 s between the
# 540 s deadline and the 600 s hooks.json timeout.
PROBE_FLOOR=5; _mkill=0
main_common() {
  [ "$_mkill" = 1 ] && return 3
  _bfl=$PROBE_FLOOR bcap git -C "$cwd" rev-parse --path-format=absolute --git-common-dir; _mrc=$?
  if [ "$_mrc" = 3 ]; then _mkill=1; return 3; fi
  [ "$_mrc" = 0 ] && [ -n "$_bv" ] || return 1
  MAIN="$(dirname "$_bv")"
}

# --prune (argument mode, never a hook event): `--prune <name>...` removes each
# named record directory under `$MAIN/.claude/war/audit-fingerprints/`, and
# `--prune --stale` removes every record directory there with no file
# modified in the last 24 hours (see STATE above). It runs before the stdin
# payload is read, so the host never reaches it.
if [ "${1-}" = --prune ]; then
  shift
  main_common
  [ -n "$MAIN" ] || infra "--prune: no git common dir from cwd '$cwd'"
  _pr="$MAIN/.claude/war/audit-fingerprints"
  # The record tree must be a real directory path: a symlink at .claude,
  # .claude/war or the tree itself would aim rm -rf at the link target.
  [ -d "$_pr" ] && [ "$(cd -P -- "$_pr" 2>/dev/null && pwd -P)" != "$(cd -P -- "$MAIN" 2>/dev/null && pwd -P)/.claude/war/audit-fingerprints" ] && infra "--prune: $_pr is not a real record tree"
  # prune_one <dir>: rm -rf on a real directory that sits directly under the
  # record tree, else exit 2.
  prune_one() {
    case "$1" in "$_pr"/*/*) infra "--prune: '$1' is not directly under $_pr" ;; "$_pr"/?*) ;; *) infra "--prune: '$1' is not under $_pr" ;; esac
    [ -d "$1" ] && [ ! -L "$1" ] || infra "--prune: '$1' is not a record directory"
    rm -rf -- "$1" || infra "--prune: could not remove '$1'"
    printf 'pruned: %s\n' "$1"
  }
  if [ "${1-}" = --stale ]; then
    [ "$#" = 1 ] || infra "--prune --stale takes no name"
    [ -d "$_pr" ] || exit 0
    # A tracked file sits in no record dir, so -type f reads only seat files.
    set +f
    for _pd in "$_pr"/*; do
      [ -d "$_pd" ] && [ ! -L "$_pd" ] || continue
      # A find error keeps the directory: only a clean read proves it stale.
      _pf="$(find "$_pd" -type f -mmin -1440 2>/dev/null)" || continue
      [ -n "$_pf" ] && continue
      prune_one "$_pd"
    done
    exit 0
  fi
  [ "$#" -gt 0 ] || infra "--prune takes a record name or --stale"
  # Every name is checked before anything is removed.
  for _pn in "$@"; do
    aid_raw="$_pn"; safe_aid
    [ -n "$aid" ] || infra "--prune: '$_pn' is not a record name"
    [ -d "$_pr/$aid" ] && [ ! -L "$_pr/$aid" ] || infra "--prune: no record directory '$_pr/$aid'"
  done
  # A repeated name was removed on its first pass: skip it, so the exit
  # status never says nothing changed after a removal.
  for _pn in "$@"; do [ -d "$_pr/$_pn" ] || continue; prune_one "$_pr/$_pn"; done
  exit 0
fi

input="$(cat)"

# main_find: sets MAIN from git (main_common), else from the payload cwd's own
# `.git` entry, so a git failure on the Bash arm can still reach the seat's
# state dir. A linked worktree's gitfile names the main checkout. A
# submodule's gitfile does not, so that walk leaves MAIN empty. A killed probe
# leaves MAIN empty and skips the walk (see main_common).
main_find() {
  main_common; _mfr=$?
  [ -n "$MAIN" ] && return 0
  [ "$_mfr" = 3 ] && return 0
  _md="$(cd -P -- "$cwd" 2>/dev/null && pwd -P)"
  while [ -n "$_md" ]; do
    if [ -d "$_md/.git" ]; then MAIN="$_md"; return 0; fi
    if [ -f "$_md/.git" ]; then
      _mg="$(cat "$_md/.git" 2>/dev/null)"; drive "${_mg#gitdir: }"; _mg="$_np"
      case "$_mg" in /*/.git/worktrees/*) MAIN="${_mg%%/.git/worktrees/*}" ;; esac
      return 0
    fi
    _md="${_md%/*}"
  done
  return 0
}

# seat_mark <cause>: the Bash arm cannot stop the call, and a Read, Glob or Grep
# arm that cannot record has no touched set to fill, so a recording failure
# becomes a `!<cause>` line in the seat's touched set, which the verdict arm
# escalates as unverifiable. With no usable agent_id no state dir has a key, so
# the cause goes to `$MAIN/.claude/war/audit-no-agent-id`, and the verdict arm
# of each seat that did not start after that file escalates. <cause> is a fixed
# string, never payload text, and a worker can write both files, so the verdict
# arm prints a cause only if it is one of these (mark_cause). A failed write
# stays fail-open (residual item 8).
seat_mark() {
  [ -n "$MAIN" ] || main_find
  if [ -z "$MAIN" ]; then
    echo "WAR: audit tree fingerprint: $1 (no place for the mark)" >&2
    return 0
  fi
  if [ -n "$aid" ]; then
    mkdir -p "$MAIN/.claude/war/audit-fingerprints/$aid" 2>/dev/null \
      && printf '!%s\n' "$1" >> "$MAIN/.claude/war/audit-fingerprints/$aid/touched"
  else
    mkdir -p "$MAIN/.claude/war" 2>/dev/null \
      && printf '%s\n' "$1" > "$MAIN/.claude/war/audit-no-agent-id"
  fi
  echo "WAR: audit tree fingerprint: $1" >&2
}

# mark_cause <text>: sets _mc to <text> if seat_mark can write it, else to a
# fixed cause, so a worker-written mark never prints its own words in the
# reason that rides the audit log.
mark_cause() {
  _mc="$1"
  case "$1" in
    'jq is not installed on a Bash call'|'payload is not JSON on a Bash call') return 0 ;;
    'jq failed on a Bash call'|'deadline passed on a Bash call') return 0 ;;
    'deadline passed on a Grep call') return 0 ;;
  esac
  for _mt in Bash Read Glob Grep; do
    case "$1" in
      "no git common dir on a $_mt call"|"git worktree list failed on a $_mt call") return 0 ;;
      "no agent_id in the $_mt payload"|"unsafe agent_id in the $_mt payload") return 0 ;;
    esac
  done
  _mc="unrecognized mark"
}

# mark_no_aid <tool>: seat_mark for a seat payload with no usable agent_id.
# <tool> is a literal of the calling arm.
mark_no_aid() {
  if [ -n "$aid_raw" ]; then seat_mark "unsafe agent_id in the $1 payload"
  else seat_mark "no agent_id in the $1 payload"; fi
}

# raw <key>: the string value of a payload key, for the two arms where jq cannot
# read the payload. A quote inside a JSON string is escaped, so a command that
# holds the key text never matches.
raw() { printf '%s' "$input" | sed -n 's/.*"'"$1"'"[[:space:]]*:[[:space:]]*"\([^"\\]*\)".*/\1/p' | head -n 1; }

# raw_mark <cause>: seat_mark for a seat's Bash post event that jq cannot read.
# Any other payload keeps the plain exit 2.
raw_mark() {
  printf '%s' "$input" | grep -q '"agent_type"[[:space:]]*:[[:space:]]*"[^"]*war-\(evidence-\)\{0,1\}auditor"' || return 0
  [ "$(raw tool_name)" = Bash ] || return 0
  case "$(raw hook_event_name)" in PostToolUse|PostToolUseFailure) ;; *) return 0 ;; esac
  aid_raw="$(raw agent_id)"; safe_aid
  _rc="$(raw cwd)"; [ -n "$_rc" ] && [ -d "$_rc" ] && cwd="$_rc"
  seat_mark "$1"
}

# Without jq the agent type is read by a key-anchored grep on the raw payload
# (an `agent_type` key whose string value ends war-auditor or
# war-evidence-auditor), so the two seat types fail closed and every other
# caller passes through, a main-session Read of a path ending war-auditor
# included.
if ! command -v jq >/dev/null 2>&1; then
  if printf '%s' "$input" | grep -q '"agent_type"[[:space:]]*:[[:space:]]*"[^"]*war-\(evidence-\)\{0,1\}auditor"'; then
    raw_mark "jq is not installed on a Bash call"
    infra "jq is not installed; an audit seat cannot be fingerprinted (fail-closed)"
  fi
  exit 0
fi
get() { printf '%s' "$input" | jq -r "$1 // empty" 2>/dev/null; }

# One jq pass both validates the payload (a parse error is the exit-2 arm) and
# reads the agent type, so a pass-through call costs one spawn, not two.
atype="$(printf '%s' "$input" | jq -r '.agent_type? // empty' 2>/dev/null)" || {
  raw_mark "payload is not JSON on a Bash call"
  infra "payload is not JSON"
}
case "$atype" in
  *war-auditor|*war-evidence-auditor) ;;
  *) exit 0 ;;
esac

event="$(get '.hook_event_name')"
tool="$(get '.tool_name')"
cwd="$(get '.cwd')"
case "$cwd" in [A-Za-z]:[\\/]*) DRIVES=1 ;; esac
drive "$cwd"; cwd="$_np"
# get drops jq's exit status, so an empty event, tool or cwd is a failed read,
# and a later arm would pass it. raw_mark acts only on a seat's Bash post event.
[ -n "$event" ] && [ -n "$tool" ] && [ -n "$cwd" ] || raw_mark "jq failed on a Bash call"
[ -n "$cwd" ] && [ -d "$cwd" ] || cwd="$PWD"

aid_raw="$(get '.agent_id')"
safe_aid

# $MAIN: two-step form (see STATE above). Empty when the cwd is not a git tree
# or the probe was killed (see main_common).
[ -n "$MAIN" ] || main_common
STATE=""
[ -n "$MAIN" ] && [ -n "$aid" ] && STATE="$MAIN/.claude/war/audit-fingerprints/$aid"

# --- helpers ---------------------------------------------------------------

sha256_of_stdin() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum | cut -d' ' -f1
  elif command -v shasum >/dev/null 2>&1; then shasum -a 256 | cut -d' ' -f1
  else return 1
  fi
}

# canon <dir> -> the physical path of an existing dir. `cd -P` resolves a
# `..` after a symlink physically (`lnk/..` is the parent of the link TARGET),
# as the kernel reads it and as git opens a `--no-index` operand.
# lexical_dir <absolute path> -> the physical path of the nearest existing
# directory on the LEXICAL reading of <path>. The Read tool resolves `..`
# lexically (`/var/../private/etc/hosts` opens; the physical
# `/private/private/...` does not exist), and git's in-repo operand rule
# (path_inside_repo, normalize_path_copy) is lexical too: `.` and `..`
# segments are folded as text before any component is opened, so
# `<wt>/lnk/..` is <wt> itself, `<wt>/lnk/../../<other>/f` is <other>/f,
# and `<wt>/nosuch/../../<other>/f` is <other>/f although `nosuch` does
# not exist. The fold here is a parameter-expansion loop (no spawn, bash
# 3.2); only then is the folded path walked up to its nearest existing
# directory and canon'd, so a symlink not followed by `..` is still
# followed forward, as the reader follows it. The two readings disagree
# only across a `..` after a worktree-planted `lnk -> <other worktree>/sub`
# or a `..` after a missing or non-directory component; every resolver that
# stands in for a reader takes BOTH (task_worktree_of, outside_top), so
# neither shape can point the touch away from the worktree either reader
# reaches. The walk-down of touch_operand reads only canon: it runs for the
# `--no-index` forms, which git opens physically. grep_walk takes both (#2475):
# ripgrep opens its search root through the kernel, but the Grep tool may fold
# the path first, and no record says which it does.
canon() { (cd -P -- "$1" 2>/dev/null && pwd -P); }
# fold_path <absolute path>: sets _lo to the path with `.` and `..` folded as
# text.
fold_path() {
  _lr="$1"; _lo=""
  while [ -n "$_lr" ]; do
    _lr="${_lr#/}"
    _lseg="${_lr%%/*}"
    case "$_lr" in */*) _lr="${_lr#*/}" ;; *) _lr="" ;; esac
    case "$_lseg" in
      ''|.) ;;
      ..) _lo="${_lo%/*}" ;;
      *) _lo="$_lo/$_lseg" ;;
    esac
  done
  [ -n "$_lo" ] || _lo=/
}
lexical_dir() {
  fold_path "$1"
  while [ ! -d "$_lo" ]; do
    _ln="${_lo%/*}"; [ -n "$_ln" ] || _ln=/
    [ "$_ln" = "$_lo" ] && return 0
    _lo="$_ln"
  done
  canon "$_lo"
}

# blob_lines <worktree> (the `status --porcelain=v1 -z -uall` records, then
# fingerprint's synthesized `~<tag> <path>` flagged-path records, on stdin)
# -> one `<blob> <path>` line per listed path, in record order
# (`absent` for a deleted path, `unreadable` when hash-object fails). A rename
# or copy record (R or C in either status column) carries its source path as
# an extra NUL field, skipped here; the line names the new path. Every present
# path goes to ONE `git hash-object --stdin-paths` call per worktree, never one
# spawn per path. That reader (builtin/hash-object.c hash_stdin_paths) reads a
# line with strbuf_getline, which ends a path at a newline and strips a
# trailing CR, and C-unquotes a line whose first byte is a double quote (it
# dies on a raw name). A path with a newline, a path ending in CR and a path
# starting with a double quote therefore get their own `git hash-object --
# <path>` call, which takes the name raw. If the batch fails or returns the
# wrong line count, every batched path is `unreadable`. A symlink is hashed
# as `link-<sha256 of its target text>` and never given to hash-object: that
# call follows the link and reads the target (a file outside the worktree, a
# slow target, or a same-content file a retarget would hide), while git
# itself stores a symlink as its link text. The `-L` test comes before `-f`
# because `-f` follows the link too. Its own function, not an inline loop:
# bash 3.2 misparses a `case` arm's `)` inside `$(...)`. Every hash-object
# call runs under the deadline watchdog (bounded). Returns 3 when the deadline
# passes mid-list or kills a hash-object call (the caller stops hashing),
# else 0.
# hfnew: make blob_lines' hash-output temp file on the first hash-object
# call, so a clean worktree (empty status and no flagged path, no call)
# spawns no mktemp and no rm. hfrm: drop that file (a no-op when none was
# made, or on the /dev/null fallback).
hfnew() { [ -n "$_hf" ] || { _hf="$(mktemp 2>/dev/null)"; [ -n "$_hf" ] || _hf=/dev/null; }; }
hfrm() { [ -z "$_hf" ] || [ "$_hf" = /dev/null ] || rm -f "$_hf"; }
blob_lines() {
  _P=(); _O=(); _n=0; _nb=0; _skip=0; _batch=""; _hf=""
  while IFS= read -r -d '' _l; do
    expired && { hfrm; return 3; }
    if [ "$_skip" = 1 ]; then _skip=0; continue; fi
    case "$_l" in [RC]?*|?[RC]*) _skip=1 ;; esac
    _p="${_l#???}"
    _P[$_n]="$_p"
    if [ -L "$1/$_p" ]; then
      _O[$_n]="link-$(readlink "$1/$_p" | sha256_of_stdin)"
    elif [ ! -f "$1/$_p" ]; then
      _O[$_n]="absent"
    else
      case "$_p" in
        *"$NL"*|\"*|*"$CR")
           hfnew
           bounded "$_hf" /dev/null git -C "$1" hash-object --no-filters -- "$_p"; _brc=$?
           if [ "$_brc" = 3 ]; then hfrm; return 3; fi
           _o=""; [ "$_brc" = 0 ] && _o="$(head -n 1 "$_hf" 2>/dev/null)"
           [ -n "$_o" ] || _o="unreadable"
           _O[$_n]="$_o" ;;
        *) _O[$_n]=""; _batch="$_batch$_p$NL"; _nb=$((_nb + 1)) ;;
      esac
    fi
    _n=$((_n + 1))
  done
  _hashes=""
  if [ "$_nb" -gt 0 ]; then
    _bf="$(mktemp 2>/dev/null)"; [ -n "$_bf" ] || _bf=/dev/null
    printf '%s' "$_batch" > "$_bf" 2>/dev/null
    hfnew
    bounded "$_hf" "$_bf" git -C "$1" hash-object --no-filters --stdin-paths; _brc=$?
    [ "$_bf" = /dev/null ] || rm -f "$_bf"
    if [ "$_brc" = 3 ]; then hfrm; return 3; fi
    [ "$_brc" = 0 ] && _hashes="$(cat "$_hf" 2>/dev/null)"
  fi
  hfrm
  # set -f is on, so this split is on whitespace only (hashes are hex).
  set -- $_hashes
  [ "$#" = "$_nb" ] || set --
  _i=0
  while [ "$_i" -lt "$_n" ]; do
    _o="${_O[$_i]}"
    if [ -z "$_o" ]; then
      if [ "$#" -gt 0 ]; then _o="$1"; shift; else _o="unreadable"; fi
    fi
    printf '%s %s\n' "$_o" "${_P[$_i]}"
    _i=$((_i + 1))
  done
  return 0
}

# fingerprint <worktree> -> prints "<head> <status-sha256>", returns 1 on a
# git error, or returns 3 when the deadline passed before or during hashing.
# The sha256 covers the raw -z status output, one synthesized `~<tag> <path>`
# record per flagged path, and the blob_lines of both. A flagged path is one
# `git ls-files -v -z` tags assume-unchanged (a lowercase tag) or
# skip-worktree (`S`; `s` is both): git status never reports a worktree edit
# to such a path (the flags suppress only the worktree-versus-index
# comparison, so a staged change to one is still listed), so it is hashed as
# if dirty, and its record puts the flagged
# set itself in the hashed data (a flag set mid-round changes the
# fingerprint). `~` is never a status column, so a synthesized record cannot
# collide with a status record, and blob_lines strips its three leading bytes
# like any other. Both git calls run with `-c core.fsmonitor=false` (a
# configured fsmonitor command runs under a plain status or ls-files, inside
# the hook process, GIT_OPTIONAL_LOCKS=0 or not), and status runs with `-c
# core.untrackedCache=false` too: git's own change detection is off, so every
# path is read by stat and content. Each `-c` stands before `-C <worktree>`,
# so `-C <worktree>` stays next to the subcommand word. Both calls write ONE
# temp file (a bash variable cannot hold NUL): ls-files first, its flagged
# records kept in a bash array, then status over the same file, with the
# synthesized records appended, so the file feeds both the parse and the hash
# and a clean worktree costs one mktemp. Both run under the deadline watchdog
# (bounded: a call killed at the deadline is 3), and the deadline is checked
# per ls-files record. Read-only on the worktree: both run under the exported
# GIT_OPTIONAL_LOCKS=0, and hash-object runs with --no-filters, so it hashes
# raw bytes and never runs a clean filter (a git-lfs filter writes under
# .git/lfs; an eol filter would hide a line-ending-only edit).
fingerprint() {
  expired && return 3
  _z="$(mktemp 2>/dev/null)" && [ -n "$_z" ] || return 1
  bounded "$_z" /dev/null git -C "$1" rev-parse HEAD; _rc=$?
  if [ "$_rc" = 3 ]; then rm -f "$_z"; return 3; fi
  _h=""; [ "$_rc" = 0 ] && _h="$(head -n 1 "$_z" 2>/dev/null)"
  [ -n "$_h" ] || { rm -f "$_z"; return 1; }
  bounded "$_z" /dev/null git -c core.fsmonitor=false -C "$1" ls-files -v -z; _rc=$?
  if [ "$_rc" = 3 ]; then rm -f "$_z"; return 3; fi
  if [ "$_rc" != 0 ]; then rm -f "$_z"; return 1; fi
  _F=(); _nf=0
  while IFS= read -r -d '' _fl; do
    expired && { rm -f "$_z"; return 3; }
    case "$_fl" in [[:lower:]]\ *|S\ *) _F[$_nf]="$_fl"; _nf=$((_nf + 1)) ;; esac
  done < "$_z"
  bounded "$_z" /dev/null git -c core.fsmonitor=false -c core.untrackedCache=false -C "$1" status --porcelain=v1 -z -uall; _rc=$?
  if [ "$_rc" = 3 ]; then rm -f "$_z"; return 3; fi
  if [ "$_rc" != 0 ]; then rm -f "$_z"; return 1; fi
  if [ "$_nf" -gt 0 ]; then
    _fi=0
    while [ "$_fi" -lt "$_nf" ]; do
      printf '~%s\0' "${_F[$_fi]}"
      _fi=$((_fi + 1))
    done >> "$_z"
  fi
  _ch="$(blob_lines "$1" < "$_z")"; _rc=$?
  if [ "$_rc" = 3 ]; then rm -f "$_z"; return 3; fi
  _s="$({ cat "$_z"; printf '\n%s' "$_ch"; } | sha256_of_stdin)"; _rc=$?
  rm -f "$_z"
  [ "$_rc" = 0 ] && [ -n "$_s" ] || return 1
  printf '%s %s\n' "$_h" "$_s"
}

# marked_worktrees_of <repo-dir> -> every worktree of that repository that
# carries a .war-task marker, one canonical path per line.
# On a recording arm (LIST_TOOL set) a failed list leaves a mark (see seat_mark).
# The list runs under bounded with the PROBE_FLOOR floor (a list called after
# the deadline still runs, so a start arm under a spent deadline names the
# worktrees it skips). A killed list prints nothing and returns 3. The Bash
# and Grep arms then read the spent deadline and leave their mark. The start
# arm records no line for the unlisted worktrees, which the verdict arm then
# reads as `no start record` (fail closed).
LIST_TOOL=""
marked_worktrees_of() {
  _bfl=$PROBE_FLOOR bcap git -C "$1" worktree list --porcelain; _wrc=$?
  [ "$_wrc" = 3 ] && return 3
  if [ "$_wrc" != 0 ]; then
    [ -z "$LIST_TOOL" ] || seat_mark "git worktree list failed on a $LIST_TOOL call"
    return 0
  fi
  printf '%s\n' "$_bv" | while IFS= read -r _line; do
    case "$_line" in
      "worktree "*)
        _wt="${_line#worktree }"
        [ -e "$_wt/.war-task" ] || continue
        _c="$(canon "$_wt")" && [ -n "$_c" ] && printf '%s\n' "$_c" ;;
    esac
  done
  return 0
}

# task_worktrees -> the marked worktrees of the payload cwd's repository, then
# those of every initialized submodule `$MAIN/.gitmodules` declares. The
# provision barrier cuts a submodule task's worktree cwd-scoped to the
# submodule path, so it is registered under that submodule's git dir and the
# superproject's `worktree list` never shows it; without this pass every
# seat of a submodule task escalates `no start record`. The path is read from
# `$MAIN`, not the cwd: a superproject worktree carries no initialized
# submodule. A declared path with no `.git` entry (the empty dir a plain
# clone leaves) is skipped: `git -C` there would walk up and list the
# superproject's worktrees a second time. The config record is
# `submodule.<name>.path`, a newline, the path, NUL (the -z form): the
# default name IS the path, so a space-separated read would split
# `submodule.sub dir.path sub dir` at the wrong space. A missing .gitmodules
# is an empty read (bounded drops stderr), not an error. The config call runs
# under bounded into a temp file (the -z records hold NUL) with the list's
# floor; a kill there or in any list returns 3, and a temp file that cannot
# be made is a failed list (a mark on a recording arm). On a recording arm a
# spent deadline before a submodule list also returns 3: that arm marks the
# spent deadline anyway, and slow lists that each finish under the floor
# cannot add one floor per submodule past the deadline. The start arm
# (LIST_TOOL empty) still lists every submodule, so its `timeout-skipped`
# names each worktree it skips.
task_worktrees() {
  marked_worktrees_of "$cwd" || return 3
  _tz="$(mktemp 2>/dev/null)" && [ -n "$_tz" ] || {
    [ -z "$LIST_TOOL" ] || seat_mark "git worktree list failed on a $LIST_TOOL call"
    return 1
  }
  _bfl=$PROBE_FLOOR bounded "$_tz" /dev/null git config -z -f "$MAIN/.gitmodules" --get-regexp '^submodule\..*\.path$'
  if [ "$?" = 3 ]; then rm -f "$_tz"; return 3; fi
  while IFS= read -r -d '' _rec; do
    _sp="${_rec#*"$NL"}"
    [ -n "$_sp" ] && [ -e "$MAIN/$_sp/.git" ] || continue
    [ -n "$LIST_TOOL" ] && expired && { rm -f "$_tz"; return 3; }
    marked_worktrees_of "$MAIN/$_sp" || { rm -f "$_tz"; return 3; }
  done < "$_tz"
  rm -f "$_tz"
}

# marker_root_of <canonical dir> -> the .war-task worktree root that holds
# the dir, or nothing. The parent step is a parameter expansion, not a
# dirname spawn per level.
marker_root_of() {
  _d="$1"
  while :; do
    if [ -e "$_d/.war-task" ]; then printf '%s\n' "$_d"; return 0; fi
    _nd="${_d%/*}"; [ -n "$_nd" ] || _nd=/
    [ "$_nd" = "$_d" ] && return 0
    _d="$_nd"
  done
}

# link_roots <path>: when <path> is a link chain that ends at something that
# exists, the .war-task root of each hop's folder, the first link's included,
# one per line. The reader passes through each hop, so a link retargeted in any
# of them changes what it reads. A dangling chain or a cycle reads nothing and
# adds nothing. The hop limit is the kernel's.
link_roots() {
  _lh="$1"; _ln=0; _lhs="$1$NL"
  while [ -L "$_lh" ] && [ "$_ln" -lt 32 ]; do
    _lt="$(readlink "$_lh")" || return 0
    case "$_lt" in /*) _lh="$_lt" ;; *) _lh="${_lh%/*}/$_lt" ;; esac
    _lhs="$_lhs$_lh$NL"
    _ln=$((_ln + 1))
  done
  [ "$_ln" -gt 0 ] && [ -e "$_lh" ] || return 0
  printf '%s' "$_lhs" | while IFS= read -r _lx; do
    _lc="$(canon "${_lx%/*}")" && [ -n "$_lc" ] && marker_root_of "$_lc"
  done
  return 0
}

# task_worktree_of <path> -> every canonical .war-task worktree root that
# holds <path>, one per line, or nothing. A relative path resolves against
# the payload cwd. Two readings, each at its own nearest existing ancestor:
# the physical one walks the raw path up by kernel existence and canon's it
# (`..` after a planted `lnk -> <other worktree>/sub` lands in the other
# worktree, as git opens a `--no-index` operand); the lexical one folds the
# `..` as text first (lexical_dir: that same `lnk/..` is the link's own
# parent, and `nosuch/../../x` is `x` although nosuch is missing), as the
# Read tool and git's in-repo rule read it. The reader the hook stands in
# for may follow either rule, so both roots are printed, physical first
# (deduped when the two ancestors agree; touch_line dedupes a shared root). A
# link to a file fails the directory walk at the link's parent, and a link to a
# directory jumps past its own folder, so link_roots adds the roots along the
# chain, on both readings.
task_worktree_of() {
  drive "$1"; _p="$_np"
  case "$_p" in /*) ;; *) _p="$cwd/$_p" ;; esac
  link_roots "$_p"
  fold_path "$_p"
  [ "$_lo" = "$_p" ] || link_roots "$_lo"
  _d="$_p"
  while [ ! -d "$_d" ]; do
    _nd="${_d%/*}"; [ -n "$_nd" ] || _nd=/
    [ "$_nd" = "$_d" ] && break
    _d="$_nd"
  done
  _dp=""; [ -d "$_d" ] && { _dp="$(canon "$_d")" || _dp=""; }
  _dl="$(lexical_dir "$_p")" || _dl=""
  [ -n "$_dp" ] && marker_root_of "$_dp"
  [ -n "$_dl" ] && [ "$_dl" != "$_dp" ] && marker_root_of "$_dl"
  return 0
}

# touch_line <line>: add one line to the touched set (deduped).
touch_line() {
  [ -n "$STATE" ] || return 0
  mkdir -p "$STATE" 2>/dev/null || return 0
  [ -f "$STATE/touched" ] && grep -Fxq -- "$1" "$STATE/touched" 2>/dev/null && return 0
  printf '%s\n' "$1" >> "$STATE/touched"
}

# touch_path <path>: add every worktree <path> reaches (task_worktree_of:
# the physical and the lexical reading) to the touched set.
touch_path() {
  [ -n "$STATE" ] || return 0
  task_worktree_of "$1" | while IFS= read -r _wt; do
    [ -n "$_wt" ] && touch_line "$_wt"
  done
  return 0
}

# base_top: sets _top once per Bash call to the canonical work tree of the
# running base `_base` (`git rev-parse --show-toplevel`), or empty when the
# base is outside any work tree (then every operand is outside it too). The
# probe runs under bounded: a kill returns 3 and leaves _top empty, so every
# operand reads as outside (over-walk), and the Bash arm's deadline check
# then leaves its mark.
_top=""; _top_set=0
base_top() {
  [ "$_top_set" = 1 ] && return 0
  _top_set=1
  bcap git -C "$_base" rev-parse --show-toplevel; _btr=$?
  _top=""; [ "$_btr" = 0 ] && _top="$_bv"
  [ "$_btr" = 3 ] && return 3
  [ -n "$_top" ] && _top="$(canon "$_top")"
  return 0
}

# outside_top <path>: returns 0 when <path>, absolute or relative to the
# running base `_base`, lies outside the base's work tree, or the base is in
# no work tree. The path is resolved at its nearest existing directory
# ancestor, since git normalizes an operand before it reads it (`/dev/null`
# resolves at `/dev`, `a/missing` at `a`). git's own rule is lexical
# (normalize_path_copy); the path is resolved both ways (the raw path's
# existing ancestor through canon, the folded path's through lexical_dir)
# and either resolution outside the top reports outside, so a divergence
# over a planted link or a missing or non-directory component fails closed
# (`<wt>/f/..` with `f` a file: the kernel stops at `f`, the fold does not;
# an over-implied
# --no-index only widens the walk-down). Costs a canon and a lexical_dir
# subshell.
outside_top() {
  base_top
  [ -n "$_top" ] || return 0
  case "$1" in /*) _od="$1" ;; *) _od="$_base/$1" ;; esac
  _oraw="$_od"
  while [ ! -d "$_od" ]; do
    _on="${_od%/*}"; [ -n "$_on" ] || _on=/
    [ "$_on" = "$_od" ] && return 0
    _od="$_on"
  done
  _odp="$(canon "$_od")" && [ -n "$_odp" ] || return 0
  _odl="$(lexical_dir "$_oraw")" && [ -n "$_odl" ] || return 0
  case "$_odp/" in "$_top/"*) ;; *) return 0 ;; esac
  case "$_odl/" in "$_top/"*) ;; *) return 0 ;; esac
  return 1
}

# implied_noindex: returns 0 when git implies --no-index for the Bash command
# `_cmd`, by git's own rule (builtin/diff.c): exactly two tokens follow the
# subcommand word's leading `-` options (a `--` ends them and is skipped), and
# either token is outside the base's work tree (outside_top). The caller
# checks that the subcommand word is `diff` and calls once the global `-C`
# tokens have settled `_base`. Each of the two tokens is shell-expanded like
# any operand (quotes stripped, `~` expanded); a `~-` or `~<name>` token
# cannot be resolved, so nothing is implied (its literal touched line already
# escalates the verdict). The two tokens are collected first and resolved only when
# the count is exactly two: a one-token `diff A...B` or a third token
# returns before any canon subshell (or base_top's rev-parse) runs.
# git's own count skips only `-` tokens, so the value of `diff -S <p> A B`
# counts as a path here as in git: pat_opt does not apply to this count.
implied_noindex() {
  [ -n "$_base" ] || return 1
  _ip=1; _ic=0; _iw=0; _il=1; _in=0; _i1=""; _i2=""
  for _ia in $_cmd; do
    word_of "$_ia"; _ia="$_w"
    if [ "$_ip" = 1 ]; then _ip=0; continue; fi
    if [ "$_ic" = 1 ]; then _ic=0; continue; fi
    if [ "$_iw" = 0 ]; then
      case "$_ia" in -C) _ic=1; continue ;; -C?*) continue ;; esac
      _iw=1; continue
    fi
    case "$_ia" in \"*|\'*) unquote "$_ia" ;; *) tilde "$_ia" || return 1 ;; esac
    if [ "$_il" = 1 ]; then
      case "$_t" in --) _il=0; continue ;; -*) continue ;; esac
      _il=0
    fi
    _in=$((_in + 1))
    case "$_in" in 1) _i1="$_t" ;; 2) _i2="$_t" ;; *) return 1 ;; esac
  done
  [ "$_in" = 2 ] || return 1
  outside_top "$_i1" || outside_top "$_i2"
}

# touch_operand <path>: touch_path, then, when <path> is a directory the
# command reads recursively, every marked worktree below it. `git diff
# --no-index <dir> <x>`, and a two-path `git diff <dir> <x>` with either path
# outside the base's work tree (git implies --no-index: implied_noindex sets
# `_noindex` before any operand is touched), recurse into every task worktree
# under <dir>, which touch_path alone never names (the run directory under
# $MAIN, diffed against a path outside $MAIN, is the live case). An in-repo
# directory operand with neither form of --no-index reads the repository's own
# tree only, so it is not walked (git ignores a nested worktree's content).
# Costs one `git worktree list` per walked directory.
touch_operand() {
  touch_path "$1"
  [ -d "$1" ] || return 0
  _cd="$(canon "$1")" && [ -n "$_cd" ] || return 0
  if [ "$_noindex" != 1 ]; then
    base_top
    case "$_cd/" in "$_top/"*) [ -n "$_top" ] && return 0 ;; esac
  fi
  task_worktrees | while IFS= read -r _w; do
    case "$_w/" in "$_cd/"*) touch_line "$_w" ;; esac
  done
}

# Search patterns (#2604). git reads a pattern as text, never as a path, so
# the Bash loop touches neither a pattern option nor its value. Checked
# against git 2.54:
#   grep        `-e <p>` (grep has no `--regexp`; `-f <file>` reads a file
#               and stays a path). `-E`, `-o` and `-h` are no-value letters, and
#               `-A`, `-B` and `-C` take a line count (`-A 2` or `-A2`): the count names
#               no path, and the token after it is free (PIN-22, the forms
#               validate-auditor-git.sh admits).
#   log, show   the diff options below, and `--grep`, `--author`,
#               `--committer`, `--grep-reflog`, `--decorate-refs`,
#               `--decorate-refs-exclude` (space or `=` form; the two
#               `--decorate-refs` options take a ref pattern). log also
#               takes `-L<r>`.
#   diff        `-S<p>`, `-G<p>`, `-I<re>`, `--ignore-matching-lines`,
#               `--word-diff-regex` (space or `=` form), and
#               `--color-words=<re>` (`=` form only: a bare `--color-words`
#               takes no value).
#   blame       `-L<r>` only: blame `-S <file>` reads a revs file.
# A short pattern option takes the space or the attached form, also at the
# end of a short cluster (`-pS <p>`, `-sG<p>`). THE SKIP RULE (the one place
# it is stated; the header and the Bash arm point here): only a pattern option
# after a free token (pat_free) and before any `--` or `--end-of-options` is
# skipped, with its value. Any other one stays a path (over-touch). The same
# rule covers a grep count option and its count. An `-L` value is a line range
# or a regex: git reads its `:file` part from commits, never from a worktree.
# pat_sub <subcommand> sets the subcommand's no-value cluster letters (_pk),
# the no-value letters git reads only as a whole token (_p1: `-r` is free,
# while `git log -rS x` exits 128), its pattern letters (_pl), its count
# letters (_pcnt), and whether the log (_plog) and diff (_pdif) long forms
# apply.
pat_sub() {
  _pk=""; _p1=""; _pl=""; _pcnt=""; _plog=0; _pdif=0
  case "$1" in
    grep) _pk=FnilwcEoh; _pl=e; _pcnt=ABC ;;
    log) _pk=pusRzawbW; _p1=iEFPrtmcg; _pl=SGIL; _plog=1; _pdif=1 ;;
    show) _pk=pusRzawbW; _p1=iEFPrtmcg; _pl=SGI; _plog=1; _pdif=1 ;;
    diff) _pk=pusRzawbW; _p1=rtmc; _pl=SGI; _pdif=1 ;;
    blame) _pk=bfnpctlswe; _pl=L ;;
  esac
}
# pk_strip <cluster>: sets _pc to <cluster> with its leading _pk letters cut.
pk_strip() {
  _pc="$1"
  [ -n "$_pk" ] || return 0
  while [ -n "$_pc" ]; do
    case "$_pc" in [$_pk]*) _pc="${_pc#?}" ;; *) return 0 ;; esac
  done
}
# pat_opt <token>: sets _pn to 1 when <token> is a pattern option whose value
# is the NEXT token, to 2 when <token> carries that value itself, else to 0.
# A grep count option (`-A 2`, `-A2`: a _pcnt letter, alone or with digits
# only) sets _pn the same way: its count is skipped like a pattern value.
# A cluster counts only when every letter before the pattern letter is in
# _pk: any other letter may take the rest of the token as its own value, so
# the token stays a path (over-touch).
pat_opt() {
  _pn=0
  if [ "$_plog" = 1 ]; then
    case "$1" in
      --grep|--author|--committer|--grep-reflog) _pn=1; return 0 ;;
      --grep=*|--author=*|--committer=*|--grep-reflog=*) _pn=2; return 0 ;;
      --decorate-refs|--decorate-refs-exclude) _pn=1; return 0 ;;
      --decorate-refs=*|--decorate-refs-exclude=*) _pn=2; return 0 ;;
    esac
  fi
  if [ -n "$_pcnt" ]; then
    case "$1" in
      -[$_pcnt]) _pn=1; return 0 ;;
      -[$_pcnt]*) case "${1#-?}" in *[!0-9]*) ;; *) _pn=2; return 0 ;; esac ;;
    esac
  fi
  if [ "$_pdif" = 1 ]; then
    case "$1" in
      --ignore-matching-lines|--word-diff-regex) _pn=1; return 0 ;;
      --ignore-matching-lines=*|--word-diff-regex=*|--color-words=*) _pn=2; return 0 ;;
    esac
  fi
  [ -n "$_pl" ] || return 0
  case "$1" in --*) return 0 ;; -?*) pk_strip "${1#-}" ;; *) return 0 ;; esac
  case "$_pc" in [$_pl]) _pn=1 ;; [$_pl]?*) _pn=2 ;; esac
}
# pat_free <token>: sets _pok to 1 when git cannot take the NEXT token as the
# value of <token>, else to 0. Only then may the next token be a pattern
# option: in `diff -O -S <f>`, `-O` takes `-S` as its orderfile and git reads
# <f>. Free: an operand, a `--<opt>=<value>` token, a listed no-value long
# flag, a count (`-<digits>`), a short cluster of _pk letters only, and a
# lone _p1 letter (`log -i`). Any other option may take the next token, so a
# pattern option after it stays a path (over-touch).
pat_free() {
  _pok=0
  case "$1" in
    --*=*) _pok=1 ;;
    --oneline|--stat|--numstat|--shortstat|--name-only|--name-status|--raw) _pok=1 ;;
    --patch|--no-patch|--summary|--all|--reverse|--first-parent|--graph) _pok=1 ;;
    --merges|--no-merges|--full-history|--no-renames|--no-color|--follow) _pok=1 ;;
    --pickaxe-regex|--pickaxe-all|--cached|--staged|--no-index) _pok=1 ;;
    --exit-code|--quiet|--check|--fixed-strings|--ignore-case) _pok=1 ;;
    --word-regexp|--line-number|--count|--files-with-matches) _pok=1 ;;
    --decorate|--no-decorate|--all-match|--invert-grep|--regexp-ignore-case) _pok=1 ;;
    --walk-reflogs|--color-words|--abbrev-commit|--no-walk|--date-order) _pok=1 ;;
    --*) ;;
    -?*)
      case "${1#-}" in *[!0-9]*) ;; *) _pok=1; return 0 ;; esac
      pk_strip "${1#-}"; [ -z "$_pc" ] && _pok=1
      [ -n "$_p1" ] && case "$1" in -[$_p1]) _pok=1 ;; esac ;;
    *) _pok=1 ;;
  esac
}

# ignored_dir <canonical dir>: returns 0 when the repository that holds <dir>
# ignores it by pattern, the way ripgrep decides it: `check-ignore
# --no-index`, never plain `check-ignore`, which reads the index and calls a
# dir with any tracked file under it not ignored (this repo tracks
# .claude/war/config.json), although ripgrep still skips it. The question is
# asked from the dir's parent with a `./<name>/` operand (the `./` keeps a
# leading `:` from reading as pathspec magic, the `/` makes a `dir/` pattern
# match), so it is answered by the repository that holds <dir>, and git's
# leading-directory check makes a dir under an ignored dir ignored too. A dir
# with a `.git` entry is a repository root: never ignored, and no spawn. The
# call runs under bounded: a kill returns 3, and the walk stops (the Grep arm
# then leaves its deadline mark). Any other non-zero exit is "not ignored", so
# the walk marks: a dir no work tree
# holds (git's "not a git repository" exit, where ripgrep enters, D4) and a
# git error inside a work tree (when unsure, over-touch, PIN-6) alike. Runs
# with `-c core.fsmonitor=false` (PIN-1); `--no-index` never reads an index.
ignored_dir() {
  [ -e "$1/.git" ] && return 1
  _gq="${1%/*}"; [ -n "$_gq" ] || _gq=/
  _gn="${1##*/}"
  [ -n "$_gn" ] || return 1
  bounded /dev/null /dev/null git -c core.fsmonitor=false -C "$_gq" check-ignore -q --no-index -- "./$_gn/"
}

# grep_walk <search root>: for a Grep whose search root R (its `path`, else
# the payload cwd; a relative R resolves against the cwd) is a directory,
# touch every marked task worktree W strictly below R that the Grep tool's
# ripgrep enters (D4, PIN-4). That ripgrep runs with `--hidden` and no
# `--no-ignore`, so it enters an explicit search root even when that root is
# ignored, and it applies ignore rules only to folders strictly below the
# root. So:
# when R is at or under an ignored dir (ignored_dir R), every W below R is
# touched; else W is touched unless a folder strictly below R on the path
# down to W is ignored. W itself never counts: it holds a `.git` entry, and
# ignored_dir never calls such a folder ignored. A no-path Grep from the main checkout
# meets `.claude` first, which provision-worktrees.sh ensure-exclude
# excludes, so busy sibling worktrees under the run dir are never touched
# (no false AUDIT-TAMPER). ripgrep honors more ignore files than git
# (`.ignore`, `.rgignore`, global excludes); the gap errs toward over-touch.
# The walk primitive is task_worktrees, as in touch_operand. R is read both
# ways (#2475): the raw path through canon, and the folded path (fold_path).
# Each reading that names a directory is walked once. A reading that names no
# directory is not walked, and its nearest ancestor never stands in: a missing
# root reads nothing, and walking its parent would touch sibling worktrees.
# Each folder's answer is cached for the walk (`_gno` not ignored, `_gyes`
# ignored), so the worktrees under one folder cost one check-ignore spawn for
# it. A watchdog kill in any check stops the walk, and the Grep arm's
# deadline check then leaves its mark. The git-pattern rule stands for a
# Grep with a `glob` (#2476): a ripgrep `--glob` wins over ignore rules, so a
# glob that matches an ignored folder's name can read a worktree this walk
# leaves untouched. That residual is recorded in the fingerprint lesson and in
# backstop B1.
grep_walk() {
  [ -n "$STATE" ] || return 0
  drive "$1"
  case "$_np" in /*) _gr0="$_np" ;; *) _gr0="$cwd/$_np" ;; esac
  _gp=""; [ -d "$_gr0" ] && { _gp="$(canon "$_gr0")" || _gp=""; }
  fold_path "$_gr0"
  _gl=""; [ -d "$_lo" ] && { _gl="$(canon "$_lo")" || _gl=""; }
  [ -n "$_gp" ] && grep_walk_root "$_gp"
  [ -n "$_gl" ] && [ "$_gl" != "$_gp" ] && grep_walk_root "$_gl"
  return 0
}
grep_walk_root() {
  _gr="$1"
  _gall=0; ignored_dir "$_gr"
  case "$?" in 0) _gall=1 ;; 3) return 3 ;; esac
  _gpre="${_gr%/}"
  task_worktrees | {
    _gyes=""; _gno=""
    while IFS= read -r _w; do
      case "$_w" in "$_gpre"/?*) ;; *) continue ;; esac
      if [ "$_gall" = 0 ]; then
        _gf="$_gpre"; _grest="${_w#"$_gpre"/}"; _gskip=0
        while [ -n "$_grest" ]; do
          _gf="$_gf/${_grest%%/*}"
          case "$_grest" in */*) _grest="${_grest#*/}" ;; *) _grest="" ;; esac
          case "$NL$_gno" in *"$NL$_gf$NL"*) continue ;; esac
          case "$NL$_gyes" in *"$NL$_gf$NL"*) _gskip=1; break ;; esac
          ignored_dir "$_gf"; _gi=$?
          [ "$_gi" = 3 ] && exit 3
          if [ "$_gi" = 0 ]; then _gyes="$_gyes$_gf$NL"; _gskip=1; break; fi
          _gno="$_gno$_gf$NL"
        done
        [ "$_gskip" = 1 ] && continue
      fi
      touch_line "$_w"
    done
  }
  return 0
}

# quote_words <command>: sets _cmd to <command> with each space or tab inside
# a quoted value swapped for a control byte, so the whitespace split keeps one
# quoted value one token, as the seat's shell does. word_of restores the bytes.
# validate-auditor-git.sh admits a value with a space (ADR 0029 Amendment
# 2026-10-30), and a split value names no path. It admits at most eight values,
# so the peel stops after eight and an extra quote only over-splits.
QSP="$(printf '\037')"; QTB="$(printf '\036')"; TB="$(printf '\t')"
quote_words() {
  _qr="$1"; _qs=""; _qn=0
  while [ "$_qn" -lt 8 ]; do
    _qn=$((_qn + 1))
    _qp="${_qr%%[\'\"]*}"
    [ "$_qp" != "$_qr" ] || break
    _qq="${_qr:${#_qp}:1}"
    _qt="${_qr:${#_qp}+1}"
    case "$_qt" in *"$_qq"*) ;; *) break ;; esac
    _qb="${_qt%%"$_qq"*}"
    _qr="${_qt:${#_qb}+1}"
    _qb="${_qb// /$QSP}"
    _qs="$_qs$_qp$_qq${_qb//$TB/$QTB}$_qq"
  done
  _cmd="$_qs$_qr"
}
word_of() { _w="${1//$QSP/ }"; _w="${_w//$QTB/$TB}"; }

# unquote <token>: sets _t to the token with one pair of outer quotes
# (double or single) stripped, and a drive path converted (see drive).
unquote() {
  case "$1" in
    \"*) _t="${1#\"}"; _t="${_t%\"}" ;;
    \'*) _t="${1#\'}"; _t="${_t%\'}" ;;
    *) _t="$1" ;;
  esac
  drive "$_t"; _t="$_np"
}

# tilde <token>: sets _t to the token with an unquoted word-initial `~`
# expanded as the seat's shell expands it before git runs: `~` and `~/x`
# from HOME, `~+` (`+` is admitted too) from the payload cwd, which is the
# seat's PWD. Returns 1 on a `~-` or `~-/x` form, which the shell expands
# from OLDPWD (the payload carries none, and the hook never reads its own:
# PIN-7), and on a `~<name>` form, which only getpwnam can resolve: the
# caller records the token literal so the verdict arm escalates it as
# unresolved instead of comparing nothing.
tilde() {
  _t="$1"
  case "$_t" in
    "~"|"~/"*) [ -n "${HOME-}" ] && _t="$HOME${_t#\~}" ;;
    "~+"|"~+/"*) _t="$cwd${_t#\~+}" ;;
    "~"*) return 1 ;;
  esac
  drive "$_t"; _t="$_np"
  return 0
}

# touch_c <path>: a resolved global Bash `-C` token (one before the subcommand
# word). Relative to the running base `_base` (git applies each `-C` from the
# previous one), it moves the base and touches the worktree it reaches.
touch_c() {
  case "$1" in /*) _base="$1" ;; *) _base="$_base/$1" ;; esac
  touch_path "$_base"
}

# timeout_reason <worktree> <what>: sets REASON, T_WT and T_TIMEOUT for a
# deadline hit on <worktree> (<what> says which step was cut short).
timeout_reason() {
  T_WT="$1"; T_TIMEOUT=1
  REASON="AUDIT-TAMPER: fingerprint timeout ($1 $2 after ${SECONDS}s, deadline ${DEADLINE}s)"
}

# compare: sets REASON (empty on a clean pass) plus T_WT, T_START, T_NOW and
# T_TIMEOUT. The first failing worktree wins, and T_START and T_NOW are reset
# per worktree so a failing record never carries the previous worktree's
# values. A seat that touched nothing passes only when its start record
# exists: a missing record means the start arm never ran, which is
# unverifiable, not clean. A touched worktree with no start line after a start
# arm that hit the deadline is a PENDING timeout when `$STATE/timeout-skipped`
# lists it: the loop goes on, a mismatch, git error, unresolved path or
# verdict-arm timeout on any touched worktree returns first, and the pending
# timeout applies only when nothing else failed. An unlisted worktree with no
# start line (skipped on a git error, or created after the start) is `no
# start record`; a worktree the start arm did record is compared as usual.
REASON=""; T_WT=""; T_START=""; T_NOW=""; T_TIMEOUT=0
P_REASON=""; P_WT=""
compare() {
  if [ -z "$aid" ]; then
    if [ -n "$aid_raw" ]; then REASON="AUDIT-TAMPER: unverifiable fingerprint (unsafe agent_id in the hook payload)"
    else REASON="AUDIT-TAMPER: unverifiable fingerprint (no agent_id in the hook payload)"; fi
    return 0
  fi
  if [ -z "$MAIN" ]; then REASON="AUDIT-TAMPER: unverifiable fingerprint (no git common dir from cwd '$cwd')"; return 0; fi
  if [ ! -f "$STATE/start" ]; then REASON="AUDIT-TAMPER: unverifiable fingerprint (no start record for agent $aid)"; return 0; fi
  # The keyless mark binds every seat that did not start after it (see
  # seat_mark). A tie escalates: `-nt` reads whole seconds on bash 3.2.
  _na="$MAIN/.claude/war/audit-no-agent-id"
  if [ -f "$_na" ] && [ ! "$STATE/start" -nt "$_na" ]; then
    mark_cause "$(head -n 1 "$_na" 2>/dev/null)"
    REASON="AUDIT-TAMPER: unverifiable fingerprint ($_mc)"; return 0
  fi
  # Each post hook ends before the next call starts, so an open marker is a
  # killed hook. The marker escalates only once the post hook has started, and a
  # verdict sent beside a Bash call cannot rest on that call's result.
  set +f; _bo="$(ls -d "$STATE"/bash-open.* 2>/dev/null)"; set -f
  if [ -n "$_bo" ]; then
    REASON="AUDIT-TAMPER: unverifiable fingerprint (a Bash recording did not finish)"; return 0
  fi
  [ -f "$STATE/touched" ] || return 0
  # A mark comes before the loop: a timeout on an earlier line would hide it and
  # offer the fail-open question for a touched set known to be short.
  _bm="$(grep -m 1 '^!' "$STATE/touched" 2>/dev/null)"
  if [ -n "$_bm" ]; then
    mark_cause "${_bm#!}"
    T_WT="!$_mc"; REASON="AUDIT-TAMPER: unverifiable fingerprint ($_mc)"; return 0
  fi
  while IFS= read -r _wt || [ -n "$_wt" ]; do
    [ -n "$_wt" ] || continue
    T_START=""; T_NOW=""
    case "$_wt" in
      /*) ;;
      '~'*) T_WT="$_wt"; REASON="AUDIT-TAMPER: unverifiable fingerprint (unresolved Bash path $_wt)"; return 0 ;;
      *) T_WT="!unrecognized mark"; REASON="AUDIT-TAMPER: unverifiable fingerprint (unrecognized mark)"; return 0 ;;
    esac
    _rec="$(while IFS= read -r _l; do
              _p="${_l#* }"; _p="${_p#* }"
              [ "$_p" = "$_wt" ] && { printf '%s\n' "$_l"; break; }
            done < "$STATE/start")"
    if [ -z "$_rec" ]; then
      if [ -f "$STATE/timeout" ] && grep -Fxq -- "$_wt" "$STATE/timeout-skipped" 2>/dev/null; then
        # The marker is `<N> <D> <worktree>` (see DEADLINE above): the start
        # arm's own deadline is printed, never this run's. Pending: a later
        # touched worktree may still prove a change.
        if [ -z "$P_REASON" ]; then
          _m="$(head -n 1 "$STATE/timeout" 2>/dev/null)"
          _mn="${_m%% *}"; _m="${_m#* }"; _md="${_m%% *}"
          P_WT="$_wt"
          P_REASON="AUDIT-TAMPER: fingerprint timeout (SubagentStart stopped at ${_m#* } after ${_mn}s, deadline ${_md}s; $_wt has no start fingerprint)"
        fi
        continue
      fi
      T_WT="$_wt"; REASON="AUDIT-TAMPER: unverifiable fingerprint (no start record for $_wt)"; return 0
    fi
    _sh="${_rec%% *}"; _rest="${_rec#* }"; _ss="${_rest%% *}"
    T_START="$_sh:$_ss"
    if expired; then timeout_reason "$_wt" "not yet hashed"; return 0; fi
    _now="$(fingerprint "$_wt")"; _frc=$?
    if [ "$_frc" = 3 ]; then timeout_reason "$_wt" "still hashing"; return 0; fi
    if [ "$_frc" != 0 ]; then
      T_WT="$_wt"; REASON="AUDIT-TAMPER: unverifiable fingerprint (git error on $_wt)"; return 0
    fi
    _nh="${_now%% *}"; _ns="${_now#* }"
    T_NOW="$_nh:$_ns"
    if [ "$T_START" != "$T_NOW" ]; then
      T_WT="$_wt"; REASON="AUDIT-TAMPER: $_wt changed during the audit round ($T_START -> $T_NOW)"; return 0
    fi
  done < "$STATE/touched"
  T_WT=""; T_START=""; T_NOW=""
  if [ -n "$P_REASON" ]; then T_WT="$P_WT"; T_TIMEOUT=1; REASON="$P_REASON"; fi
}

# write_tamper_record <event>: `$MAIN/.claude/war/audit-tamper/<agent_id>.json`.
# `seat_verdict` and `seat_escalate_reason` are the seat's own values from the
# StructuredOutput tool input, kept here because the rewrite replaces both
# (null on a SubagentStop record, which carries no tool input): a fail-open
# ruling on a fingerprint timeout accepts `seat_verdict` as the round's verdict
# (resume-and-recovery.md, the AUDIT-TAMPER bullet).
write_tamper_record() {
  [ -n "$MAIN" ] && [ -n "$aid" ] || return 0
  _dir="$MAIN/.claude/war/audit-tamper"
  mkdir -p "$_dir" 2>/dev/null || return 0
  jq -nc --arg aid "$aid" --arg at "$atype" --arg ev "$1" --arg wt "$T_WT" \
    --arg s "$T_START" --arg n "$T_NOW" --arg r "$REASON" --arg to "$T_TIMEOUT" \
    --arg sv "$(get '.tool_input.verdict')" --arg sr "$(get '.tool_input.escalate_reason')" \
    --arg when "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
    '{agent_id:$aid, agent_type:$at, event:$ev, worktree:$wt, start:$s, now:$n, reason:$r, timeout:($to == "1"),
      seat_verdict:(if $sv == "" then null else $sv end), seat_escalate_reason:(if $sr == "" then null else $sr end),
      recorded_at:$when}' \
    > "$_dir/$aid.json" 2>/dev/null || true
}

# --- arms --------------------------------------------------------------------

case "$event" in
  SubagentStart)
    [ -n "$STATE" ] || exit 0
    mkdir -p "$STATE" 2>/dev/null || exit 0
    : > "$STATE/start"
    : > "$STATE/touched"
    rm -f "$STATE/timeout" "$STATE/timeout-skipped"
    # Past the deadline the loop stops: `timeout` names the elapsed seconds,
    # this arm's deadline and the first worktree left unrecorded, and
    # `timeout-skipped` lists that worktree plus every one still unread on
    # the pipe (drained with cat), so compare can tell a deadline skip from a
    # git-error skip (see DEADLINE above).
    task_worktrees | while IFS= read -r _wt; do
      [ -n "$_wt" ] || continue
      _frc=0
      if expired; then _frc=3; else _fp="$(fingerprint "$_wt")"; _frc=$?; fi
      if [ "$_frc" = 3 ]; then
        printf '%s %s %s\n' "$SECONDS" "$DEADLINE" "$_wt" > "$STATE/timeout"
        { printf '%s\n' "$_wt"; cat; } > "$STATE/timeout-skipped"
        break
      fi
      [ "$_frc" = 0 ] || continue
      printf '%s %s\n' "$_fp" "$_wt" >> "$STATE/start"
    done
    exit 0 ;;

  PreToolUse)
    case "$tool" in
      Read)
        [ -n "$aid" ] || { mark_no_aid Read; exit 0; }
        [ -n "$MAIN" ] || { seat_mark "no git common dir on a Read call"; exit 0; }
        _p="$(get '.tool_input.file_path')"
        [ -n "$_p" ] && touch_path "$_p"
        exit 0 ;;
      Glob|Grep)
        [ -n "$aid" ] || { mark_no_aid "$tool"; exit 0; }
        [ -n "$MAIN" ] || { seat_mark "no git common dir on a $tool call"; exit 0; }
        LIST_TOOL="$tool"
        _p="$(get '.tool_input.path')"
        [ -n "$_p" ] || _p="$cwd"
        touch_path "$_p"
        # A Grep also walks down into the task worktrees its ripgrep enters
        # (see grep_walk). Glob does not (D5, PIN-5): its default flags
        # recurse into every folder, so a walk would touch every sibling
        # worktree on each Glob from the main checkout, and Glob returns
        # names only (a later Read or Grep of a listed file touches its
        # worktree).
        # A watchdog kill in the walk (a list, a check-ignore) spends the
        # deadline and stops the walk short, so the Grep leaves a mark the
        # verdict escalates, as the Bash arm does.
        if [ "$tool" = Grep ]; then
          grep_walk "$_p"
          expired && seat_mark "deadline passed on a Grep call"
        fi
        # An absolute Glob pattern reaches its own tree whatever `path` says:
        # touch the prefix up to the first glob metacharacter (`*`, `?`, `[`,
        # `{`), the literal directory the pattern walks.
        if [ "$tool" = Glob ]; then
          drive "$(get '.tool_input.pattern')"; _pat="$_np"
          case "$_pat" in /*) touch_path "${_pat%%[*?\[{]*}" ;; esac
        fi
        exit 0 ;;
      StructuredOutput)
        compare
        [ -n "$REASON" ] || exit 0
        # A timeout reason carries the seat's own verdict, sanitized to the
        # schema enum (any other value prints `unparsed`), so the Lead can
        # cross-check the worker-writable record against the audit log.
        if [ "$T_TIMEOUT" = 1 ]; then
          _sv="$(get '.tool_input.verdict')"
          case "$_sv" in approve|request_changes|escalate) ;; *) _sv=unparsed ;; esac
          REASON="${REASON%)}; seat verdict $_sv)"
        fi
        write_tamper_record "PreToolUse:StructuredOutput"
        echo "WAR: audit tree fingerprint: $REASON" >&2
        printf '%s' "$input" | jq -c --arg r "$REASON" \
          '{hookSpecificOutput:{hookEventName:"PreToolUse", permissionDecision:"allow",
            updatedInput:(((.tool_input // {}) | if type=="object" then . else {} end)
                          | .verdict="escalate" | .escalate_reason=$r)}}' \
          || infra "could not build the updatedInput payload"
        exit 0 ;;
      *) exit 0 ;;
    esac ;;

  PostToolUse|PostToolUseFailure)
    [ "$tool" = Bash ] || exit 0
    [ -n "$aid" ] || { mark_no_aid Bash; exit 0; }
    if [ -z "$MAIN" ]; then seat_mark "no git common dir on a Bash call"; exit 0; fi
    LIST_TOOL=Bash
    mkdir -p "$STATE" 2>/dev/null
    _open="$STATE/bash-open.$$"
    : > "$_open" 2>/dev/null
    # Every global `-C <path>` (or `-C<path>`) token names a worktree the
    # command reaches; with none, the command runs in the payload cwd.
    # Global means BEFORE the subcommand word: `_sub` is set on the first
    # token that is not `-C`, a `-C` value or an attached `-C<path>` (the
    # guard admits no other global option), and after it a `-C` or `-C<n>`
    # token is git's copy-detection flag (diff, log, blame), classified as
    # a flag like any `-*` token, so `git diff -C ../wtB/f ../wtD/f` keeps
    # its operand base. Tokens are whitespace-split (set -f above: a glob
    # token stays literal), with one quoted value one token (quote_words),
    # and a quoted path has its quotes stripped.
    # An unquoted word-initial `~` (admitted by validate-auditor-git.sh
    # for HEAD~1) is expanded by the seat's shell before git sees it, so
    # the hook expands that form too (see tilde above), on a `-C` value
    # and on an operand alike; a `~-` or `~<name>` form goes into the
    # touched set literal. A quoted `'~/x'` or an attached `-C~/x` reaches git literal
    # and stays literal here. Every other token, quotes stripped, is
    # classified as a path: an absolute one (`/...`) is touched as is, a
    # `--<opt>=<value>` token is classified by the value after its first
    # `=` (`--contents=/abs/f`, `--contents=../wtB/f`, `--contents=a/f`),
    # an attached short-option value (`-O<orderfile>`, `-X<exclude-file>`:
    # git reads those files) is classified by the text after its option
    # letter (a non-path value such as `-n5` or `-M50%` resolves to the
    # base, already touched), and when that token is a short-option
    # cluster (git's parse_options reads a cluster letter by letter, so
    # `-pO<orderfile>` and `-tX<exclude-file>` read the file too) the
    # text after the first file-valued letter in the cluster (`O`
    # orderfile, `X` exclude file, `S` blame revs file) is classified as
    # a path as well; the cluster arm is skipped when the first letter is
    # itself file-valued, since the plain arm has that token (a non-path
    # tail resolves to the base), any other token that starts with `-` is
    # a flag and costs no spawn, a search pattern option and its value
    # are skipped (the skip rule stated once above pat_sub), and EVERY other token
    # (`../wtB/f`, `./x/f`, `a/../b/f`, `a/b/f`, `wtB`, `diff`,
    # `HEAD~1`, the value of a space-form `--contents <f>`) resolves
    # against the running base: the payload cwd, moved by each resolved
    # global `-C` in order. validate-auditor-git.sh admits `git diff
    # /abs/wtB/f /abs/wtB/g`, `git diff ../wtB/f ../wtB/g`, `git diff
    # --no-index .claude/war-worktrees/R/T/f /dev/null` and `git -C <run
    # dir> diff --no-index T1 T2` alike (`.`, `/` and `=` are in its
    # character allowlist, it peels one `-C <path>`, and it polices no
    # file-valued diff or blame flag), and git implies --no-index for a two-path
    # `diff` with either path outside the base's work tree (the payload
    # cwd, moved by each global -C), so the command reads a worktree the
    # `-C` scan and the cwd fallback never name. A slashless operand is
    # NOT skipped: after a `-C` into a run directory
    # (`$MAIN/.claude/war-worktrees/<run>`) a bare `<task>` names a whole
    # task worktree. A token that names no directory (`diff`, `HEAD~1`)
    # resolves to the base, which the `-C` arm or the cwd fallback
    # touched already (touch_line dedupes), so over-touch costs
    # task_worktree_of's canon and lexical_dir subshells and under-touch
    # would leave a read worktree uncompared.
    # Every operand goes through touch_operand: a directory operand that
    # holds task worktrees (the run directory, `$TMP`, `.` under
    # --no-index) adds each of them when the command recurses into them.
    # `_noindex` is pre-scanned over the whole command, since git reads
    # the flag wherever it stands, and set again at the subcommand word
    # when git implies the flag (implied_noindex: a two-path `diff` with
    # either path outside the base's work tree). The first token is the program name
    # (`git`, the only one the guard admits) and names no path, so it is
    # skipped: resolved against the payload cwd it would touch a worktree
    # a `-C` command never reads. After an unresolved `~-` or `~<name>` -C the
    # base is unknown, so a later relative operand is not resolved; the
    # literal line already makes the verdict arm escalate, so nothing is
    # lost. The cwd fallback is unchanged by an operand token: the
    # command still runs in the payload cwd, and the fallback never walks
    # down into nested worktrees (touch_path, not touch_operand).
    _bc="$(printf '%s' "$input" | jq -r '.tool_input.command // empty' 2>/dev/null)" && [ -n "$_bc" ] || {
      seat_mark "jq failed on a Bash call"
      rm -f "$_open"
      exit 0
    }
    quote_words "$_bc"
    _found=0; _want=0; _base="$cwd"; _first=1; _sub=0; _noindex=0; _pv=0; _dd=0
    for _tok in $_cmd; do
      [ "$_tok" = --no-index ] && _noindex=1
    done
    for _tok in $_cmd; do
      word_of "$_tok"; _tok="$_w"
      if expired; then
        seat_mark "deadline passed on a Bash call"
        rm -f "$_open"
        exit 0
      fi
      if [ "$_first" = 1 ]; then _first=0; continue; fi
      if [ "$_want" = 1 ]; then
        _want=0; _found=1
        case "$_tok" in
          \"*|\'*) unquote "$_tok"; _tok="$_t" ;;
          *) if tilde "$_tok"; then _tok="$_t"; else touch_line "$_tok"; _base=""; continue; fi ;;
        esac
        [ -n "$_tok" ] && touch_c "$_tok"
        continue
      fi
      if [ "$_sub" = 0 ]; then
        case "$_tok" in
          -C) _want=1; continue ;;
          -C?*) _found=1; unquote "${_tok#-C}"; touch_c "$_t"; continue ;;
        esac
        _sub=1
        # The subcommand word is known and every global `-C` has moved
        # `_base`, so git's implied --no-index is decided here.
        unquote "$_tok"; pat_sub "$_t"; _pok=1
        if [ "$_noindex" != 1 ]; then
          [ "$_t" = diff ] && implied_noindex && _noindex=1
        fi
      elif [ "$_pv" = 1 ]; then
        _pv=0; continue
      elif [ "$_dd" = 0 ]; then
        # A search pattern names no path (pat_opt), so neither the option
        # nor its value is touched. After `--` or `--end-of-options` (git
        # ends option parsing at either) no token is an option.
        case "$_tok" in --|--end-of-options) _dd=1 ;; esac
        if [ "$_pok" = 1 ]; then
          pat_opt "$_tok"
          case "$_pn" in 1) _pv=1; continue ;; 2) continue ;; esac
        fi
        pat_free "$_tok"
      fi
      case "$_tok" in
        \"*|\'*) unquote "$_tok" ;;
        *) if tilde "$_tok"; then :; else touch_line "$_tok"; continue; fi ;;
      esac
      case "$_t" in --*=*) drive "${_t#*=}"; _t="$_np" ;; esac
      case "$_t" in
        /*) touch_operand "$_t" ;;
        -[!-]?*) _tq="$_t"; unquote "${_t#-?}"; _v="$_t"; _t="$_tq"
           case "$_v" in /*) touch_path "$_v" ;; *) [ -n "$_base" ] && touch_path "$_base/$_v" ;; esac
           case "$_t" in -[!OXS]*[OXS]?*) drive "${_t#-*[OXS]}"; _v2="$_np"
             case "$_v2" in /*) touch_path "$_v2" ;; *) [ -n "$_base" ] && touch_path "$_base/$_v2" ;; esac ;;
           esac ;;
        -*) ;;
        *) [ -n "$_base" ] && touch_operand "$_base/$_t" ;;
      esac
    done
    # A watchdog kill inside a walk helper (a list, the show-toplevel probe)
    # spends the deadline, and the kill on the last token has no next-token
    # check to catch it.
    if expired; then
      seat_mark "deadline passed on a Bash call"
      rm -f "$_open"
      exit 0
    fi
    [ "$_found" = 0 ] && touch_path "$cwd"
    rm -f "$_open"
    exit 0 ;;

  SubagentStop)
    compare
    [ -n "$REASON" ] || exit 0
    # A verdict-time record outranks the stop-time one: the Lead reads a
    # SubagentStop record as informational (the verdict stood), so the stop
    # arm never overwrites the record that documents a rewritten verdict.
    _prev="$MAIN/.claude/war/audit-tamper/$aid.json"
    if [ -n "$aid" ] && [ -f "$_prev" ] \
       && [ "$(jq -r '.event // empty' "$_prev" 2>/dev/null)" = "PreToolUse:StructuredOutput" ]; then :
    else write_tamper_record "SubagentStop"; fi
    echo "WAR: audit tree fingerprint: $REASON" >&2
    exit 0 ;;

  *) exit 0 ;;
esac
