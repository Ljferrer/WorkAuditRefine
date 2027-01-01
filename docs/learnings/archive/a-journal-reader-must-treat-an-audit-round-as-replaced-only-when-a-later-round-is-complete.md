---
name: a-journal-reader-must-treat-an-audit-round-as-replaced-only-when-a-later-round-is-complete
description: A started re-audit row does not replace the earlier audit round in the journal
metadata:
  node_type: memory
  type: project
  keywords:
    - journal.jsonl
    - started row
    - audit round
    - re-audit
    - rebuttal
    - withdrawn question
    - parkedQuestions
    - watcher
  provenance: code-verified
  slug: a-journal-reader-must-treat-an-audit-round-as-replaced-only-when-a-later-round-is-complete
  phase: 2026-12-30-steer-a-running-phase/phase-1 task 1.1
  tags:
    - steering
    - journal
    - concurrency
  created: 2026-12-31
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2026-12-31T22:48:16.354Z
---

A reader of the live Workflow journal sees a round while it runs.
A `started` row says only that a seat runs. It does not say what the seat will find.

**What went wrong.** The first version of `parkedQuestions` dropped an earlier round when a re-audit seat started.
The watcher then withdrew a question that the operator had already seen.
`note --kind ruling` refused the ruling for the whole re-audit.
If the re-audit repeated the question, it reopened with no new print.
An audit rated this Major. Every fixture gave each replacing seat a result, so no test covered a seat in progress.

**Facts about the journal.**
- The journal names no roster, so a reader cannot count the seats it still expects.
- A seat can start after another seat of its round ended. "No seat runs now" is therefore not "the round is complete".
- The engine runs a dropped seat again. A round with a missing seat gets no `audit-pin` row.
- A fix alone replaces nothing. If its worker is blocked, the engine parks the round before it.

**Rule that landed.** A round is complete when the engine starts the next step of that task (fix, rebuttal, pin or merge), at least one seat returned, and no seat runs.
Only a complete later round replaces an earlier one.

**How to apply.** Test a journal reader on every prefix of the rows, not only on the finished journal.
Add a fixture with a seat that started and did not end.

Verify still present before acting. Found in `parkedQuestions` (`roundOf`, `replaced`) in `skills/war/assets/steer.mjs` at landed tip 652005c8.
Related: [[a-poll-of-a-weaker-source-must-stop-once-the-final-source-was-read]], [[a-mirror-parity-test-that-stubs-a-callee-cannot-see-the-rule-the-stub-replaced]].

> archived 2027-01-01: resolved — moved to archive
