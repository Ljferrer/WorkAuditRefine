---
name: a-silent-fault-rule-needs-one-failing-row-per-file-call-and-per-caught-exception
description: A silent-fault rule needs one failing test row per file call and per caught exception
metadata:
  node_type: memory
  type: project
  keywords:
    - fault injection
    - silent failure
    - fail-open hook
    - UnicodeDecodeError
    - RecursionError
    - OSError stub
    - json.loads bytes
    - byte order mark
    - gate.py
  provenance: code-verified
  slug: a-silent-fault-rule-needs-one-failing-row-per-file-call-and-per-caught-exception
  phase: 2026-12-31-directory-build/phase-5 (task 5.1)
  tags:
    - testing
    - hooks
    - python
    - shell
  created: 2027-01-02
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-02T08:54:05.554Z
---

**Pattern.** A plan slice said "each fault stays silent, and the exit code stays 0".
The code was correct at the first pin, but three audit rounds in a row found faults that no test row caused.
Each round closed some of them and the next round found a sibling.

**Rule.** Before the first commit, list each file call and each caught exception type in the new code.
Write one row that makes each one fail.
Each row must check the exit code, the empty output and the state of the files.
Also cover the second run on a file that the first run already changed. A `pop` with no default fails only there.

**Trap: bytes that look invalid can test the wrong exception.**
- `json.loads` on bytes detects the encoding first. The bytes `\377\376` are a UTF-16 byte order mark, so they decode to an empty string and raise `JSONDecodeError`.
- The single byte `\200` raises `UnicodeDecodeError`.
- A very deep `[[[[` line raises `RecursionError`, which is not a `ValueError`.

**Technique.** `gate.py` runs the wrapped script with `runpy` in its own process.
So a stub `meter.py` can replace `pathlib.Path.replace`, `write_text` or `unlink` with a function that raises `OSError`.
The stub prints a marker first, and the row checks the marker. That proves that the fault occurred.
For a failed write, test both cases: no new file exists, and a part of the file exists.

**Locate.** Verify still present before acting: `last_row` and the `meter.py` block in `hooks/reply-standard/gate.py`, and the `meter.log:` rows in `hooks/reply-standard/gate.test.sh`.
Both were read at the landed tip 1920301c. The audit gaps above are closed there, so they are history and not live defects.
The seats and this note trace the exception types by reading. This note ran no mutation.

Related: [[a-threshold-check-needs-a-fixture-at-the-boundary-and-per-arm-because-a-live-corpus-row-cannot-red-the-logic]], [[fix-the-finding-class-not-the-site-and-prove-every-new-guard-red-before-commit]], [[weak-test-assertion-passes-without-feature-being-exercised]].
