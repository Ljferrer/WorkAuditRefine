---
name: agent-text-printed-by-a-script-needs-its-continuation-lines-indented
description: A newline in agent text can print a false status line of the script
metadata:
  node_type: memory
  type: project
  keywords:
    - forged line
    - output injection
    - newline
    - control characters
    - sanitize
    - terminal escape
    - column zero
    - clean
  provenance: code-verified
  slug: agent-text-printed-by-a-script-needs-its-continuation-lines-indented
  phase: 2026-12-30-steer-a-running-phase/phase-1 task 1.1
  tags:
    - security
    - output
    - steering
  created: 2026-12-31
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2026-12-31T22:48:33.303Z
---

A script that prints agent text beside its own status lines must keep the two apart.
Dropping control characters is not enough if the newline stays.
A finding with the text `x\nQUESTION q12345678` printed a line at column zero that looked like a real question header.
A false `PROBLEM:` line was possible in the same way. The Lead reads and relays that output.

**Rule.** Drop each control character except the newline, then indent each continuation line.
Use one helper for this, and apply it only at print time. Stored values, ids and signed fields then stay unchanged.

**Test.** Put a newline plus a real header shape in the fixture text.
Assert that the text appears with an indent and never at the start of a line.
A test with only an escape character does not cover this.

**Known limit at land.** `refuse` and Git error lines on stderr, `PROBLEM:` rows, and the run fields of `status` do not all use the helper.

Verify still present before acting. Found as `clean` in `skills/war/assets/steer.mjs` at landed tip 652005c8.
Related: [[steer-and-flame-scripts-landed-with-known-residuals]].

> archived 2027-01-01: resolved — moved to archive
