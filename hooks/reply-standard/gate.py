"""Gate for the Reply Standard hooks (card.py / meter.py by @kem_glitch — those are changed only in spelling).

Reads the WAR run config (.claude/war/config.json) of the project the hook fires in and runs the
wrapped script only while `hooks.replyStandard` is not false. Fail-open: no config file, unreadable
JSON, or a malformed `hooks` block all mean ON (the war-config DEFAULTS value); only an explicit
`false` disables. One script is opt-in: subagent-stop.py also needs `hooks.seatMeter` to be exactly
`true`, so no config means no seat log. Always exits 0 — the gate never blocks a prompt or a stop:
whatever the wrapped script raises or exits with is contained here, so an upstream defect (or a
read-only plugin install dir breaking the scripts' log appends) degrades to a silent no-op, never a
hook error.

One more rule (Lead-audit ruling, option a): a prompt whose first token invokes a WAR command
(/war and the /war-* family, /red-team, /survey-corps, /aftermath, /lessons-learned) skips the
card — the WAR Lead's orchestration turns must not be style-pressured by it. The meter is not
skipped; scoring stays on.

card.py writes the start of each prompt to card.log, and nothing reads that file. So each card.py
call ends with the delete of card.log, also when the card did not run. A failed delete is silent.

meter.py adds a row with a session id to meter.log, and card.py reads only the last row. So each
meter.py call ends with a cut of meter.log to its last valid row, without the session id, also when
the meter did not run. A log with no valid row is deleted. The new file replaces the log with a
rename, so card.py in another session never reads half a file. A failed cut is silent.
"""
import io
import json
import os
import pathlib
import runpy
import sys

WAR_COMMANDS = {"/war", "/red-team", "/survey-corps", "/aftermath", "/lessons-learned"}

script = pathlib.Path(sys.argv[1]).name if len(sys.argv) > 1 else "card.py"
target = pathlib.Path(__file__).resolve().parent / script
raw = sys.stdin.buffer.read()
enabled = True
seat_meter = False
try:
    cfg = pathlib.Path(os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd()) / ".claude" / "war" / "config.json"
    data = json.loads(cfg.read_text(encoding="utf-8"))
    hooks = data.get("hooks") if isinstance(data, dict) else None
    if isinstance(hooks, dict):
        enabled = hooks.get("replyStandard") is not False
        seat_meter = hooks.get("seatMeter") is True
except (OSError, ValueError):
    pass
if script == "subagent-stop.py" and not seat_meter:
    enabled = False
if enabled and script == "card.py":
    try:
        prompt = (json.loads(raw.decode("utf-8", "replace")).get("prompt") or "").strip()
        tok = prompt.split()[0] if prompt.split() else ""
        if tok in WAR_COMMANDS or tok.startswith("/war-"):
            enabled = False
    except (ValueError, AttributeError):
        pass
if enabled:
    sys.stdin = io.TextIOWrapper(io.BytesIO(raw), encoding="utf-8")
    try:
        runpy.run_path(str(target), run_name="__main__")
    except BaseException:
        pass
if script == "card.py":
    try:
        target.with_name("card.log").unlink()
    except OSError:
        pass


def last_row(log):
    """The last row of the log that card.py can read: an object with an object of violations."""
    for line in reversed(log.read_bytes().splitlines()):
        try:
            row = json.loads(line)
        except (ValueError, RecursionError):
            continue
        if isinstance(row, dict) and isinstance(row.get("violations"), dict):
            return row
    return None


if script == "meter.py":
    log = target.with_name("meter.log")
    # The process id keeps the files of two sessions apart.
    tmp = target.with_name(f"meter.log.{os.getpid()}")
    try:
        row = last_row(log)
        if row is None:
            log.unlink()
        else:
            row.pop("session_id", None)
            try:
                tmp.write_text(json.dumps(row) + "\n", encoding="utf-8")
                tmp.replace(log)
            except OSError:
                tmp.unlink()
    except OSError:
        pass
sys.exit(0)
