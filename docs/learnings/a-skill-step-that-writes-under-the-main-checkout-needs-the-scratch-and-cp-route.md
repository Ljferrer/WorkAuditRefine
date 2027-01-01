---
name: a-skill-step-that-writes-under-the-main-checkout-needs-the-scratch-and-cp-route
description: "A skill step that writes under $MAIN needs a scratch file, a cp and unchained git lines"
metadata:
  node_type: memory
  type: project
  keywords:
    - host guard
    - worktree session
    - MAIN checkout write
    - git-common-dir
    - compound git command
    - scratchpad cp
    - Write tool refused
    - skill authoring
  provenance: code-verified
  slug: a-skill-step-that-writes-under-the-main-checkout-needs-the-scratch-and-cp-route
  phase: 2026-12-30-steer-a-running-phase/phase-6 task 6.2
  tags:
    - skills
    - worktree
    - host-guard
  created: 2027-01-01
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-01T19:20:38.487Z
---

Task 6.2 got two Majors because its new `/zero-in` steps ignored the host guard of a worktree session.

- **Write route.** The guard refuses an Edit or Write outside the session's own worktree (Host-guard note in `skills/war/references/setup.md`). To put a file under the main checkout, write a scratch file with the Write tool and copy it with a plain Bash `cp`.
- **Git lines.** The guard can refuse a compound line that names git. Run the `--git-common-dir` line as its own Bash call, never chained with another command.

Correct examples: `skills/zero-in/SKILL.md` section 1 and its launch steps, `skills/survey-corps/SKILL.md` and `skills/war-machine/SKILL.md`.
A test that compares only the `MAIN=` expression does not see a chained call. Assert the call form too.

`skills/war-review/SKILL.md` § 1 and `skills/war/references/setup.md` § Run root still hold multi-line or chained forms. Nobody tested them against the guard.

The texts were read at landed tip f5a7addc. The guard behavior comes from those texts. No seat ran the guard in this phase.
Verify still present before acting.
