#!/usr/bin/env bash
# gate.py — the war-config toggle in front of the Reply Standard scripts.
# Cases: config toggle arms (on/off/fail-open), WAR-command card skip, wrapped-failure
# containment, card.log deletion (no prompt text on disk), the cut of meter.log to one row, the
# SubagentStart card + per-role addenda, and opt-in SubagentStop metering (attribution, log separation, JSON-aware prose scoring).
# bash-3.2-safe, cwd-independent; runs against a temp copy so the repo tree stays clean.
set -u

HERE="$(cd "$(dirname "$0")" && pwd)"

fails=0
n=0
pass() { n=$((n + 1)); printf 'ok %d - %s\n' "$n" "$1"; }
fail() { n=$((n + 1)); fails=$((fails + 1)); printf 'FAIL %d - %s\n' "$n" "$1"; }

# The whole pair is python3-gated by gate.sh; without the interpreter the hooks (and this
# suite) are deliberate no-ops, so skip rather than red on a python-less host.
command -v python3 >/dev/null 2>&1 || { echo 'SKIP gate.test.sh (no python3 — gate.sh no-ops the pair)'; exit 0; }

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cp "$HERE/gate.sh" "$HERE/gate.py" "$HERE/card.py" "$HERE/card.md" "$HERE/meter.py" \
   "$HERE/subagent-start.py" "$HERE/subagent-stop.py" "$HERE"/subagent-card.*.md \
   "$HERE/subagent-card.md" "$TMP/"
PROJ="$TMP/proj"
mkdir -p "$PROJ/.claude/war"
export CLAUDE_PROJECT_DIR="$PROJ"

run_card() { printf '{"prompt":"why does this fail?"}' | sh "$TMP/gate.sh" card.py; }

# Case 1: no config file — hook runs (default on).
rm -f "$PROJ/.claude/war/config.json"
out="$(run_card)"
case "$out" in *"REPLY STANDARD"*) pass 'case1 no config: card runs' ;; *) fail 'case1 no config: card runs' ;; esac

# Case 2: hooks.replyStandard false — gated off, no output, still exit 0.
printf '{"hooks":{"replyStandard":false}}' > "$PROJ/.claude/war/config.json"
out="$(run_card)"; rc=$?
if [ -z "$out" ] && [ "$rc" -eq 0 ]; then pass 'case2 false: silent, exit 0'; else fail "case2 false: silent, exit 0 (rc=$rc out=$out)"; fi

# Case 3: hooks.replyStandard true — runs.
printf '{"hooks":{"replyStandard":true}}' > "$PROJ/.claude/war/config.json"
out="$(run_card)"
case "$out" in *"REPLY STANDARD"*) pass 'case3 true: card runs' ;; *) fail 'case3 true: card runs' ;; esac

# Case 4: malformed JSON — fail-open, runs.
printf 'not json' > "$PROJ/.claude/war/config.json"
out="$(run_card)"
case "$out" in *"REPLY STANDARD"*) pass 'case4 malformed config: fail-open, card runs' ;; *) fail 'case4 malformed config: fail-open, card runs' ;; esac

# Case 5: meter path gated off — no meter.log written.
printf '{"hooks":{"replyStandard":false}}' > "$PROJ/.claude/war/config.json"
printf '{"last_assistant_message":"This should be scored.","session_id":"t"}' | sh "$TMP/gate.sh" meter.py
if [ ! -e "$TMP/meter.log" ]; then pass 'case5 false: meter writes nothing'; else fail 'case5 false: meter writes nothing'; fi

# Case 6: meter path on — one meter.log row.
rm -f "$PROJ/.claude/war/config.json"
printf '{"last_assistant_message":"This should be scored.","session_id":"t"}' | sh "$TMP/gate.sh" meter.py
if [ -s "$TMP/meter.log" ]; then pass 'case6 default on: meter writes a row'; else fail 'case6 default on: meter writes a row'; fi

# Case 7: the wrapped script raising must be contained — gate still exits 0, silently.
printf 'raise RuntimeError("boom")\n' > "$TMP/boom.py"
out="$(printf '{}' | sh "$TMP/gate.sh" boom.py 2>&1)"; rc=$?
if [ "$rc" -eq 0 ] && [ -z "$out" ]; then pass 'case7 wrapped raise: contained, exit 0'; else fail "case7 wrapped raise: contained, exit 0 (rc=$rc out=$out)"; fi

# Cases 8-10: only an explicit JSON false disables — every other value stays ON.
# The string "false", 0, and null are all truthy-adjacent traps that `is False` must not match.
for v in '"false"' '0' 'null'; do
  printf '{"hooks":{"replyStandard":%s}}' "$v" > "$PROJ/.claude/war/config.json"
  out="$(run_card)"
  case "$out" in *"REPLY STANDARD"*) pass "case8-10 replyStandard=$v: stays on" ;; *) fail "case8-10 replyStandard=$v: stays on" ;; esac
done

# Case 11: a config whose top level is not an object (array) — fail-open, runs.
printf '[]' > "$PROJ/.claude/war/config.json"
out="$(run_card)"
case "$out" in *"REPLY STANDARD"*) pass 'case11 array config: fail-open, card runs' ;; *) fail 'case11 array config: fail-open, card runs' ;; esac

# Cases 12-14: WAR-command prompts skip the card (Lead-audit ruling, option a) —
# but only when the command is the FIRST token, and the meter is never skipped.
rm -f "$PROJ/.claude/war/config.json"
out="$(printf '{"prompt":"/war docs/plans/x.md --afk"}' | sh "$TMP/gate.sh" card.py)"; rc=$?
if [ -z "$out" ] && [ "$rc" -eq 0 ]; then pass 'case12 /war prompt: card skipped, exit 0'; else fail "case12 /war prompt: card skipped, exit 0 (rc=$rc out=$out)"; fi
out="$(printf '{"prompt":"/war-campaign a.md b.md"}' | sh "$TMP/gate.sh" card.py)"
if [ -z "$out" ]; then pass 'case13 /war-* prompt: card skipped'; else fail 'case13 /war-* prompt: card skipped'; fi
out="$(printf '{"prompt":"explain /war to me"}' | sh "$TMP/gate.sh" card.py)"
case "$out" in *"REPLY STANDARD"*) pass 'case14 mid-prompt /war mention: card runs' ;; *) fail 'case14 mid-prompt /war mention: card runs' ;; esac
rm -f "$TMP/meter.log"
printf '{"last_assistant_message":"Phase 1 landed.","session_id":"t"}' | sh "$TMP/gate.sh" meter.py
if [ -s "$TMP/meter.log" ]; then pass 'case15 meter unaffected by the card skip rule'; else fail 'case15 meter unaffected by the card skip rule'; fi

# No prompt text on disk: card.py logs the first 80 characters of the prompt, and gate.py deletes
# that log on every card.py call. grep exit 1 is the only pass: 0 is a leak, 2 is a read error.
MARKER='zqmarkerword'
rm -f "$PROJ/.claude/war/config.json"
out="$(printf '{"prompt":"why does %s fail?"}' "$MARKER" | sh "$TMP/gate.sh" card.py)"
leak="$(grep -rl "$MARKER" "$TMP")"; rc=$?
case "$out" in *"REPLY STANDARD"*) ran=1 ;; *) ran=0 ;; esac
if [ "$ran" -eq 1 ] && [ "$rc" -eq 1 ]; then pass 'no prompt text on disk'; else fail "no prompt text on disk (ran=$ran rc=$rc leak=$leak)"; fi

# An old card.log goes also when card.py does not run, or does not finish.
old_log() { printf '{"prompt":"%s"}\n' "$MARKER" > "$TMP/card.log"; }
printf '{"hooks":{"replyStandard":false}}' > "$PROJ/.claude/war/config.json"
old_log
out="$(run_card)"
if [ -z "$out" ] && [ ! -e "$TMP/card.log" ]; then pass 'old card.log deleted with replyStandard false'; else fail "old card.log deleted with replyStandard false (out=$out)"; fi
rm -f "$PROJ/.claude/war/config.json"
old_log
out="$(printf '{"prompt":"/war docs/plans/x.md"}' | sh "$TMP/gate.sh" card.py)"
if [ -z "$out" ] && [ ! -e "$TMP/card.log" ]; then pass 'old card.log deleted on a /war prompt'; else fail "old card.log deleted on a /war prompt (out=$out)"; fi
for stub in 'raise RuntimeError("boom")' 'raise SystemExit(3)'; do
  old_log
  printf 'print("stub ran", flush=True)\n%s\n' "$stub" > "$TMP/card.py"
  out="$(run_card 2>&1)"; rc=$?
  if [ "$out" = 'stub ran' ] && [ "$rc" -eq 0 ] && [ ! -e "$TMP/card.log" ]; then pass "old card.log deleted after card.py: $stub"; else fail "old card.log deleted after card.py: $stub (rc=$rc out=$out)"; fi
done
cp "$HERE/card.py" "$TMP/card.py"

# A failed delete stays silent: unlink cannot remove a directory.
rm -f "$TMP/card.log"; mkdir "$TMP/card.log"
out="$(run_card 2>"$TMP/err")"; rc=$?
case "$out" in *"REPLY STANDARD"*) ran=1 ;; *) ran=0 ;; esac
if [ "$ran" -eq 1 ] && [ "$rc" -eq 0 ] && [ ! -s "$TMP/err" ] && [ -d "$TMP/card.log" ]; then pass 'failed card.log delete: silent, exit 0'; else fail "failed card.log delete: silent, exit 0 (ran=$ran rc=$rc err=$(cat "$TMP/err"))"; fi
rmdir "$TMP/card.log"

# One row of meter.log: gate.py keeps the last valid row, without the session id, on every meter.py call.
run_meter() { printf '{"last_assistant_message":"%s","session_id":"zqsession"}' "$1" | sh "$TMP/gate.sh" meter.py; }
old_rows() { for i in 1 2 3; do printf '{"violations":{"semicolon":%d},"session_id":"old"}\n' "$i"; done > "$TMP/meter.log"; }
# old_rows_stay: meter.log still has the rows of old_rows, and no file is left beside it.
old_rows_stay() { [ "$(wc -l < "$TMP/meter.log" | tr -d ' ')" = 3 ] && [ "$(echo "$TMP"/meter.log*)" = "$TMP/meter.log" ]; }
# one_row <text>: meter.log is one line with that text and no session id, and no file is left beside it.
one_row() {
  [ "$(wc -l < "$TMP/meter.log" | tr -d ' ')" = 1 ] && grep -qF -- "$1" "$TMP/meter.log" &&
    ! grep -q 'session_id' "$TMP/meter.log" && [ "$(echo "$TMP"/meter.log*)" = "$TMP/meter.log" ]
}
rm -f "$PROJ/.claude/war/config.json" "$TMP/meter.log"
run_meter 'One; two; three; four.'
if one_row '"semicolon": 3'; then pass 'meter.log: the first reply leaves one row with no session_id'; else fail "meter.log: the first reply leaves one row with no session_id ($(cat "$TMP/meter.log"))"; fi
run_meter 'This should be scored.'
if one_row '"banned_modal": 1' && one_row '"semicolon": 0' && one_row '"words": 4'; then pass 'meter.log: two replies leave one row, the last one'; else fail "meter.log: two replies leave one row, the last one ($(cat "$TMP/meter.log"))"; fi
out="$(run_card)"
case "$out" in 'Your previous reply broke the standard: banned modal x1. Not this time.'*) pass 'meter.log: card.py names the faults of the last reply after the cut' ;; *) fail "meter.log: card.py names the faults of the last reply after the cut (out=$out)" ;; esac

# The hooks are off from here, so meter.py adds no row and the old rows are the only source.
printf '{"hooks":{"replyStandard":false}}' > "$PROJ/.claude/war/config.json"
old_rows
out="$(run_meter 'This should be scored.' 2>&1)"; rc=$?
if [ "$rc" -eq 0 ] && [ -z "$out" ] && one_row '"semicolon": 3'; then pass 'meter.log: three old rows become one with replyStandard false'; else fail "meter.log: three old rows become one with replyStandard false (rc=$rc out=$out)"; fi
# The row has no session id now, and each Stop cuts the log again.
out="$(run_meter 'x' 2>&1)"; rc=$?
if [ "$rc" -eq 0 ] && [ -z "$out" ] && one_row '"semicolon": 3'; then pass 'meter.log: a second cut stays silent'; else fail "meter.log: a second cut stays silent (rc=$rc out=$out)"; fi
for tail in 'not json' '{"violations":{"semi' '[1]' '{"words":1}' '{"violations":null}' '\377\376' '\200'; do
  old_rows
  printf "$tail" >> "$TMP/meter.log"
  out="$(run_meter 'x' 2>&1)"; rc=$?
  if [ "$rc" -eq 0 ] && [ -z "$out" ] && one_row '"semicolon": 3'; then pass "meter.log: the valid row before a malformed last line stays: $tail"; else fail "meter.log: the valid row before a malformed last line stays: $tail (rc=$rc out=$out)"; fi
done
# The JSON parser raises RecursionError on this line, and that is not a ValueError.
old_rows
python3 -c 'print("[" * 200000)' >> "$TMP/meter.log"
out="$(run_meter 'x' 2>&1)"; rc=$?
if [ "$rc" -eq 0 ] && [ -z "$out" ] && one_row '"semicolon": 3'; then pass 'meter.log: the valid row before a deeply nested last line stays'; else fail "meter.log: the valid row before a deeply nested last line stays (rc=$rc out=$out)"; fi
printf 'not json\n[]\n' > "$TMP/meter.log"
out="$(run_meter 'x' 2>&1)"; rc=$?
if [ "$rc" -eq 0 ] && [ -z "$out" ] && [ ! -e "$TMP/meter.log" ]; then pass 'meter.log: deleted when no row is valid'; else fail "meter.log: deleted when no row is valid (rc=$rc out=$out)"; fi
out="$(run_meter 'x' 2>&1)"; rc=$?
if [ "$rc" -eq 0 ] && [ -z "$out" ] && [ "$(echo "$TMP"/meter.log*)" = "$TMP/meter.log*" ]; then pass 'meter.log: an absent log stays absent'; else fail "meter.log: an absent log stays absent (rc=$rc out=$out)"; fi
mkdir "$TMP/meter.log"
out="$(run_meter 'x' 2>&1)"; rc=$?
if [ "$rc" -eq 0 ] && [ -z "$out" ] && [ -d "$TMP/meter.log" ]; then pass 'meter.log: a failed read is silent, exit 0'; else fail "meter.log: a failed read is silent, exit 0 (rc=$rc out=$out)"; fi
rmdir "$TMP/meter.log"

rm -f "$PROJ/.claude/war/config.json"
for stub in 'raise RuntimeError("boom")' 'raise SystemExit(3)'; do
  old_rows
  printf 'print("stub ran", flush=True)\n%s\n' "$stub" > "$TMP/meter.py"
  out="$(run_meter 'x' 2>&1)"; rc=$?
  if [ "$out" = 'stub ran' ] && [ "$rc" -eq 0 ] && one_row '"semicolon": 3'; then pass "meter.log: cut to one row after meter.py: $stub"; else fail "meter.log: cut to one row after meter.py: $stub (rc=$rc out=$out)"; fi
done
# The stub runs in the process of gate.py, so it can make the rename fail. It prints if
# the new file has content, is beside the log and has the process id in its name.
old_rows
cat > "$TMP/meter.py" <<'PY'
import os
import pathlib
def refuse(self, to):
    print("rename refused", self.stat().st_size > 0, self.parent == to.parent, self.name == "meter.log.%d" % os.getpid(), flush=True)
    raise OSError("no rename")
pathlib.Path.replace = refuse
PY
out="$(run_meter 'x' 2>&1)"; rc=$?
if [ "$rc" -eq 0 ] && [ "$out" = 'rename refused True True True' ] && old_rows_stay; then pass 'meter.log: a failed rename is silent and leaves no temporary file'; else fail "meter.log: a failed rename is silent and leaves no temporary file (rc=$rc out=$out)"; fi
# A full disk can refuse the write before the new file exists, or after a part of it is there.
for before in 'pass' 'self.write_bytes(b"{")'; do
  old_rows
  cat > "$TMP/meter.py" <<PY
import pathlib
def refuse(self, *args, **kwargs):
    $before
    print("write refused", flush=True)
    raise OSError("no space")
pathlib.Path.write_text = refuse
PY
  out="$(run_meter 'x' 2>&1)"; rc=$?
  if [ "$rc" -eq 0 ] && [ "$out" = 'write refused' ] && old_rows_stay; then pass "meter.log: a failed write is silent and leaves no temporary file: $before"; else fail "meter.log: a failed write is silent and leaves no temporary file: $before (rc=$rc out=$out)"; fi
done
# A failed delete of a log with no valid row is silent.
printf 'not json\n' > "$TMP/meter.log"
cat > "$TMP/meter.py" <<'PY'
import pathlib
def refuse(self, *args, **kwargs):
    print("delete refused", flush=True)
    raise OSError("no delete")
pathlib.Path.unlink = refuse
PY
out="$(run_meter 'x' 2>&1)"; rc=$?
if [ "$rc" -eq 0 ] && [ "$out" = 'delete refused' ] && [ -f "$TMP/meter.log" ]; then pass 'meter.log: a failed delete is silent, exit 0'; else fail "meter.log: a failed delete is silent, exit 0 (rc=$rc out=$out)"; fi
cp "$HERE/meter.py" "$TMP/meter.py"

# Cases 16-20: the subagent pair — SubagentStart card injection and SubagentStop metering.
SUB='{"agent_type":"work-audit-refine:war-auditor","agent_id":"a1","session_id":"t","last_assistant_message":"We should simply leverage this; it is robust."}'
rm -f "$PROJ/.claude/war/config.json"
out="$(printf '%s' "$SUB" | sh "$TMP/gate.sh" subagent-start.py)"
case "$out" in '{"hookSpecificOutput"'*'SEAT EDITION'*) pass 'case16 subagent-start: additionalContext JSON with the seat card' ;; *) fail "case16 subagent-start: additionalContext JSON with the seat card (out=$out)" ;; esac
printf '{"hooks":{"replyStandard":false}}' > "$PROJ/.claude/war/config.json"
out="$(printf '%s' "$SUB" | sh "$TMP/gate.sh" subagent-start.py)"; rc=$?
if [ -z "$out" ] && [ "$rc" -eq 0 ]; then pass 'case17 subagent-start gated off: silent, exit 0'; else fail "case17 subagent-start gated off (rc=$rc out=$out)"; fi
rm -f "$TMP/subagent-meter.log" "$TMP/meter.log"
seat_meter_on() { printf '{"hooks":{"seatMeter":true}}' > "$PROJ/.claude/war/config.json"; }
seat_meter_on
printf '%s' "$SUB" | sh "$TMP/gate.sh" subagent-stop.py
if [ -s "$TMP/subagent-meter.log" ] && grep -q '"agent_type": "work-audit-refine:war-auditor"' "$TMP/subagent-meter.log" && grep -q '"banned_modal": 1' "$TMP/subagent-meter.log"; then pass 'case18 subagent-stop: scored row with seat attribution'; else fail 'case18 subagent-stop: scored row with seat attribution'; fi
if [ ! -e "$TMP/meter.log" ]; then pass 'case19 log separation: subagent rows never touch meter.log'; else fail 'case19 log separation: subagent rows never touch meter.log'; fi
# The cut is for meter.log only: PIN-18 gives a reason for each row of the seat log.
printf '%s' "$SUB" | sh "$TMP/gate.sh" subagent-stop.py
run_meter 'This should be scored.'
if one_row '"banned_modal": 1' && [ "$(grep -c '"session_id": "t"' "$TMP/subagent-meter.log")" = 2 ]; then pass 'the seat log keeps all its rows when meter.log is cut'; else fail 'the seat log keeps all its rows when meter.log is cut'; fi
printf '{"hooks":{"replyStandard":false,"seatMeter":true}}' > "$PROJ/.claude/war/config.json"
rm -f "$TMP/subagent-meter.log"
printf '%s' "$SUB" | sh "$TMP/gate.sh" subagent-stop.py
if [ ! -e "$TMP/subagent-meter.log" ]; then pass 'case20 subagent-stop gated off: writes nothing'; else fail 'case20 subagent-stop gated off: writes nothing'; fi

# The seat log is opt-in: no config, an unreadable config, or any value but JSON true writes nothing.
rm -f "$PROJ/.claude/war/config.json" "$TMP/subagent-meter.log"
printf '%s' "$SUB" | sh "$TMP/gate.sh" subagent-stop.py
if [ ! -e "$TMP/subagent-meter.log" ]; then pass 'no seat log by default'; else fail 'no seat log by default'; fi
for cfg in 'not json' '[]' '{"hooks":true}' '{"hooks":{"replyStandard":true}}' '{"hooks":{"seatMeter":false}}' '{"hooks":{"seatMeter":"true"}}' '{"hooks":{"seatMeter":1}}'; do
  printf '%s' "$cfg" > "$PROJ/.claude/war/config.json"
  rm -f "$TMP/subagent-meter.log"
  printf '%s' "$SUB" | sh "$TMP/gate.sh" subagent-stop.py
  if [ ! -e "$TMP/subagent-meter.log" ]; then pass "no seat log with config $cfg"; else fail "no seat log with config $cfg"; fi
done

# Cases 21-22: per-seat addendum — a known role appends its card, an unknown role gets the blanket alone.
rm -f "$PROJ/.claude/war/config.json"
out="$(printf '{"agent_type":"work-audit-refine:war-worker","agent_id":"w1"}' | sh "$TMP/gate.sh" subagent-start.py)"
case "$out" in *'SEAT EDITION'*'WORKER ADDENDUM'*) pass 'case21 worker seat: blanket + worker addendum' ;; *) fail 'case21 worker seat: blanket + worker addendum' ;; esac
out="$(printf '{"agent_type":"work-audit-refine:war-scout","agent_id":"x1"}' | sh "$TMP/gate.sh" subagent-start.py)"
case "$out" in *'ADDENDUM'*) fail 'case22 unknown role: blanket card alone' ;; *'SEAT EDITION'*) pass 'case22 unknown role: blanket card alone' ;; *) fail 'case22 unknown role: blanket card alone' ;; esac

# Cases 23-24: JSON-aware scoring — a JSON final message is scored on its string fields only.
# The seat log stays on from here to the end of the file.
seat_meter_on
rm -f "$TMP/subagent-meter.log"
printf '{"agent_type":"work-audit-refine:war-auditor","agent_id":"a2","session_id":"t","last_assistant_message":"{\\"verdict\\":\\"approve\\",\\"findings\\":[{\\"evidence\\":\\"We should simply leverage this pattern everywhere.\\"}]}"}' | sh "$TMP/gate.sh" subagent-stop.py
if grep -q '"shape": "json"' "$TMP/subagent-meter.log" && grep -q '"banned_modal": 1' "$TMP/subagent-meter.log"; then pass 'case23 JSON message: prose fields scored, shape recorded'; else fail 'case23 JSON message: prose fields scored, shape recorded'; fi
rm -f "$TMP/subagent-meter.log"
printf '{"agent_type":"work-audit-refine:war-worker","agent_id":"a3","session_id":"t","last_assistant_message":"{\\"status\\":\\"merged\\",\\"note\\":\\"The gate ran green at the tip.\\"}"}' | sh "$TMP/gate.sh" subagent-stop.py
if grep -q '"violations_total": 0' "$TMP/subagent-meter.log"; then pass 'case24 clean JSON message: zero violations, syntax never counted'; else fail 'case24 clean JSON message: zero violations, syntax never counted'; fi

# Every shipped role addendum appends — a missing or misnamed addendum file goes red here.
for role in war-worker war-auditor war-refiner war-servitor war-evidence-auditor; do
  MARK="$(printf '%s' "$role" | sed 's/^war-//' | tr '[:lower:]' '[:upper:]' | tr '-' ' ') ADDENDUM"
  out="$(printf '{"agent_type":"work-audit-refine:%s","agent_id":"r1"}' "$role" | sh "$TMP/gate.sh" subagent-start.py)"
  case "$out" in *'SEAT EDITION'*"$MARK"*) pass "role $role: blanket + $MARK" ;; *) fail "role $role: blanket + $MARK" ;; esac
done

# Fenced JSON verdict — scored as JSON, not deleted by strip_code's fence rule.
rm -f "$TMP/subagent-meter.log"
printf '{"agent_type":"work-audit-refine:war-auditor","agent_id":"a4","session_id":"t","last_assistant_message":"```json\\n{\\"evidence\\":\\"We should simply leverage this pattern.\\"}\\n```"}' | sh "$TMP/gate.sh" subagent-stop.py
if grep -q '"shape": "json"' "$TMP/subagent-meter.log" && grep -q '"banned_modal": 1' "$TMP/subagent-meter.log"; then pass 'fenced JSON verdict: unfenced, scored as json'; else fail 'fenced JSON verdict: unfenced, scored as json'; fi

# Raw-vs-prose divergence — a semicolon in a JSON KEY scores raw but never on the prose path.
rm -f "$TMP/subagent-meter.log"
printf '{"agent_type":"work-audit-refine:war-worker","agent_id":"a5","session_id":"t","last_assistant_message":"{\\"k;ey\\":\\"x\\",\\"note\\":\\"All findings were addressed here.\\"}"}' | sh "$TMP/gate.sh" subagent-stop.py
if grep -q '"semicolon": 0' "$TMP/subagent-meter.log"; then pass 'JSON syntax divergence: key semicolon never counted'; else fail 'JSON syntax divergence: key semicolon never counted'; fi

if [ "$fails" -eq 0 ]; then printf 'PASS gate.test.sh (%d cases)\n' "$n"; exit 0; else printf 'FAIL gate.test.sh (%d/%d failed)\n' "$fails" "$n"; exit 1; fi
