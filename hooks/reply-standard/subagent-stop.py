"""SubagentStop: score a WAR subagent's final reply and append one line to subagent-meter.log.

Reuses meter.py's counters byte-for-byte by exec-ing its definitions (everything above its
module-level runtime block) — no duplicated regexes, and the upstream file stays untouched.
The log is opt-in: gate.py runs this script only when `hooks.seatMeter` is exactly `true`. Its
reason: after plans complete, a person can look at the seat scores of many plans together, to
improve WAR. The file stays on the user's computer, and WAR never sends it. Rows carry
agent_type/agent_id, so that person can compare the seats. A separate log keeps card.py's
main-loop feedback prefix free of subagent rows. Never blocks, prints nothing, always exits 0.

Payload contract anchor: `last_assistant_message`, `agent_type`, and `agent_id` were confirmed
against a live SubagentStop payload on Claude Code 2.1.251 (scratch-project probe, 2026-08-29) —
the gate.test.sh fixtures mirror that observed shape. If a future harness renames a field
while `hooks.seatMeter` is `true`, the symptom is an empty (or attribution-null)
subagent-meter.log with the suite still green.
"""
import json
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent


def prose_of(text):
    """A seat's final message is often bare JSON — or JSON inside a single ``` fence,
    which meter.py's strip_code would otherwise delete wholesale (a near-empty row).
    Score the prose inside the string fields (titles, evidence, rationales), not the
    syntax. Non-JSON passes through."""
    body = text.strip()
    fenced = re.match(r"^```[A-Za-z0-9_-]*\n(.*)\n```$", body, re.S)
    if fenced:
        body = fenced.group(1)
    try:
        doc = json.loads(body)
    except ValueError:
        return text, "text"
    parts = []

    def walk(v):
        if isinstance(v, str):
            parts.append(v)
        elif isinstance(v, dict):
            for x in v.values():
                walk(x)
        elif isinstance(v, list):
            for x in v:
                walk(x)

    walk(doc)
    return "\n".join(parts), "json"


try:
    data = json.loads(sys.stdin.buffer.read().decode("utf-8", "replace"))
    text = data.get("last_assistant_message") or ""
    if text.strip():
        src = (HERE / "meter.py").read_text(encoding="utf-8")
        defs = src.split("\nHERE = ")[0]  # definitions only — the runtime block reads stdin and writes meter.log
        ns = {}
        exec(compile(defs, str(HERE / "meter.py"), "exec"), ns)
        prose, shape = prose_of(text)
        row = ns["lint"](prose, "descriptive")
        row["shape"] = shape
        row["agent_type"] = data.get("agent_type")
        row["agent_id"] = data.get("agent_id")
        row["session_id"] = data.get("session_id")
        with (HERE / "subagent-meter.log").open("a", encoding="utf-8") as f:
            f.write(json.dumps(row) + "\n")
except Exception:
    pass
sys.exit(0)
