---
name: a-per-command-stderr-redirect-on-kill-and-wait-lets-bash-print-a-terminated-job-notice
description: "Put a watchdog kill and wait in one redirected group, or bash can print a job notice"
metadata:
  node_type: memory
  type: project
  keywords:
    - "Terminated: 15"
    - job notice
    - watchdog teardown
    - kill and wait
    - stderr redirect
    - DB6
    - assert-done-when.sh
    - non-interactive shell
  provenance: code-verified
  slug: a-per-command-stderr-redirect-on-kill-and-wait-lets-bash-print-a-terminated-job-notice
  phase: 2026-12-31-directory-build/phase-4 (p4-latefix-2)
  tags:
    - bash
    - flake
    - tests
  created: 2027-01-01
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-02T07:00:42.013Z
---

# A redirect on each command leaves a gap for the job notice

A non-interactive bash script can print `Terminated: 15` when it reaps a killed background job.
With `kill "$p" 2>/dev/null` and then `wait "$p" 2>/dev/null`, bash can reap the job between the two commands.
The notice then reaches the script's stderr. It holds a process id, so it differs on each run.

**Do this.** Redirect the group: `{ kill "$p"; wait "$p"; } 2>/dev/null || true`.

**Why it matters.** DB6 in `.github/directory-build.test.sh` compares output from the source and from the build, stderr included.
A worker reported one DB6 red in which only the source run printed the notice. Nobody reproduced that red, so the link to this gap is an inference.

**How to test it.** The gap is too short to hit by chance.
Case 33 in `skills/war/assets/assert-done-when.test.sh` sets a `DEBUG` trap through `BASH_ENV` and sleeps before the `wait`.
The trap also writes a marker file. The case fails if the marker is absent, so a reworded teardown cannot pass unseen.

**Sites that still have the shape:**
- `bounded` in `hooks/audit-tree-fingerprint.sh` redirects `kill` and `wait` one at a time. Its comment says that a non-interactive shell does not print the job report. Case 33 shows the opposite. The risk is small, because its watchdog exits 0 from a `TERM` trap. The notice needs the signal to arrive before the trap is set.
- `wait "$cmd_pid"` in `skills/war/assets/assert-done-when.sh` has no redirect, so each timeout prints a notice for the command. A worker reported this. DB6 runs no timeout, so DB6 does not see it.

Verify still present before acting. Read at landed tip `43e18273`.

Related: [[the-directory-build-suite-reads-head-and-makes-the-gate-red-for-changes-far-from-it]], [[bash-per-call-watchdog-under-command-substitution-needs-detached-stdio-and-an-expired-gate-on-sigterm]].

> archived 2027-01-02: resolved — moved to archive
