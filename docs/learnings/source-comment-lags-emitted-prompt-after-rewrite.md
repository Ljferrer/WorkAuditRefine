---
name: source-comment-lags-emitted-prompt-after-rewrite
description: "After a rewrite, fix comments naming the old behavior in the same diff"
metadata:
  node_type: memory
  slug: source-comment-lags-emitted-prompt-after-rewrite
  phase: "F03/p1-t1 + submodule-inc2/T2 + servitor-provenance-gate-robustness/t1 + 2026-08-06-handoff-schemas-contract/p1-polish (recurrence, 2026-08-17) + 2026-12-30-steer-a-running-phase/phase-7 seed-1, p7-latefix-1 and p7-polish (recurrence, 2027-01-01)"
  type: project
  keywords: [stale comment, JSDoc drift, code doc mismatch, behavior rewrite sweep, silent documentation debt, old term grep, ONLY delta, exhaustive claim, closed enumeration, staleRemoteClause, always-on deltas, second source of a value, endStateChanges, sibling sweep by reader]
  provenance: agent-unverified
  severity: Minor
  tags:
    - documentation
    - auditor
    - workflow-template
    - baseline-model
    - gate-design
  relates:
    - "[[yaml-extraction-indent-coupling-in-shell-gate]]"
  originSessionId: fab06e87-b8c3-454f-a1d8-ecc9fa41faf6
  created: 2026-08-05
  modified: 2027-01-01T21:26:35.025Z
---

# Source comment lags emitted prompt after rewrite

**Rule:** when a rewrite changes what a function emits or what a regex/token matches, grep the file header, JSDoc, and the nearby lines for comments naming the old behavior in concrete terms (a literal indent count, a literal value, an old approach). Update them in the same diff. Tests assert emitted output, never comments, so a stale comment survives green and invites a future "fix" back to the old model. Do not rely on an issue's named diff scope to catch a comment just outside it.

Three early instances are fixed: the `auditPrompt` header comment in `skills/war/assets/workflow-template.js` (now states the three-dot model, see [[audit-baseline-must-pin-integration-branch-not-main-checkout]]), the awk-collect comment in `skills/war/assets/assert-no-submodule-mutation.sh` (moved from `hooks/`; "use read with IFS" removed), and the `metadata:` locator comment in `hooks/validate-servitor-provenance.sh` (now "any indent", see [[yaml-extraction-indent-coupling-in-shell-gate]]).

## Closed enumerations reset the clock

A fix that names the new members in a closed list ("X and Y are the only / always-on ...") resets the false-claim clock. The next addition recreates the defect, and the comment looks current, so reviewers suspect it less. Instance (handoff-schemas plan, phase 1): "This is the ONLY delta" above `staleRemoteClause` became "This and the WORKTREE_HYGIENE capture clause below are the always-on deltas", which was already incomplete when it landed. "are the always-on deltas" is still live in `skills/war/assets/workflow-template.js` at b580113a.

**Fix:** prefer non-exhaustive wording that survives a future addition ("one of the always-on deltas is X"). If the set is truly closed, point at the one enumeration site instead of restating the members in prose.

## A second source of a value needs a sweep by reader, not by phrase

When a value gets a second source, each sentence that names only the first source becomes false. Those sentences use different words, so a grep for the phrase in the finding misses them.

Instance (steering plan, phase 7): rows of `endStateChanges` come from notes and also from the operator after a stop. Each pass fixed the sites it was told about, and the next audit found one more:

1. The late fix corrected `skills/war/references/resume-and-recovery.md` and `skills/war/references/schemas.md`. The audit then found two comments in `skills/war/assets/workflow-template.js`.
2. The polish pass corrected those and the first sentence above `let liveIntent`. The audit then found the next sentence of the same comment: "Both lists are empty in a phase with no note".
3. The terminal pass corrected that sentence. The audit then found "the lines of the notes" above `const intent`. No pass was left, so it landed (read at b580113a; verify still present before acting).

One seat had already named the third site in the suggested fix of the second finding, and the terminal pass still left it. Read every site that a suggested fix names, not only its first one.

**Fix:** list each place that reads or fills the value (the variable and the functions it feeds, here `noteStateLines` and `intentClause`). Read the whole comment at each place, and ask if it is true for the new source alone. See [[fix-the-finding-class-not-the-site-and-prove-every-new-guard-red-before-commit]].

**Why:** comment drift is silent documentation debt with zero test coverage.

**How to apply:** after any behavior-changing rewrite, grep the same file for the old behavior's concrete terms before committing. Then grep for the value's own name and read each comment beside it.

Related: [[floor-script-header-can-claim-unbacked-downstream-capture]] (a claimed downstream consumer rather than a claimed exhaustive set).
