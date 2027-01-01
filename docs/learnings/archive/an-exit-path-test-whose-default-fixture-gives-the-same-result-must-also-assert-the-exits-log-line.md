---
name: an-exit-path-test-whose-default-fixture-gives-the-same-result-must-also-assert-the-exits-log-line
description: "An exit-path test needs the exit's log line when the default run ends the same"
metadata:
  node_type: memory
  type: project
  keywords:
    - vacuous exit test
    - default fixture same outcome
    - log pattern witness
    - terminalExits
    - refusal reason not asserted
    - either-of assertion
    - harness constant compared with itself
    - steering tests
  provenance: code-verified
  slug: an-exit-path-test-whose-default-fixture-gives-the-same-result-must-also-assert-the-exits-log-line
  phase: 2026-12-30-steer-a-running-phase/phase-2 task 2.1
  tags:
    - testing
    - assertion-strength
    - workflow-template
  created: 2026-12-31
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-01T14:21:18.962Z
---

The test-fidelity seat found these shapes in the new steering tests over several rounds. They extend [[weak-test-assertion-passes-without-feature-being-exercised]] and [[negative-assert-on-a-fixture-that-cannot-carry-the-offender-is-vacuous-and-a-label-count-a-fix-round-also-satisfies]].

- **The default run already ends the same way.** Cases for a blocked, rejected or unmerged sweep asserted `expired`. The default sweep worker reports no file, so every note row expires anyway. Assert the log line that only that exit writes.
- **A later guard gives the same ending.** A row with an unknown task and no file is refused even without the unknown-task guard, because the no-file guard refuses it next. Make the row valid for every other guard, and assert the reason text.
- **The assertion accepts both results.** `['applied', 'expired'].includes(ending)` hid a false `applied`. Assert one value.
- **Both sides come from the harness.** An assert compared a file name with the constant that built it. Build the fixture with the real producer (`notesPath` of `steer.mjs`), so a rename there breaks the engine test.
- **A `null` seat reply is not a dead seat.** The harness default replaced `null` with a healthy empty reply. Pass `() => null`.

- **A broken input row keeps the good numbers (phase 5).** A row with one broken field copied the values of the good row. Without its guard it gave the good result, which equals the result for bad input. Choose the other values so that the row gives the opposite result when its guard is gone. Two live rows are in [[the-hot-spot-engine-landed-with-known-proof-gaps]].

The first five were fixed in fix rounds before land. They are recorded as patterns, not live instances.

**Locate-cue for the good form (verify still present before acting).** In `skills/war/assets/workflow-template.steering-1.test.mjs`, the sweep-exit table and `terminalExits` carry one log pattern per case. In `workflow-template.test-harness.mjs`, `NOTES_FILE` is built with `notesPath`. Found at integration tip 87b4abdf, the second parent of landed tip 0b5140a1.

> archived 2027-01-01: resolved — moved to archive

> archived 2027-01-01: resolved — moved to archive
