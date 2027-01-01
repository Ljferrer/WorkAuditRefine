# Late defects — the objective, the carry thread and the behavior follow-up floor

This file is the Lead's doctrine for late defects. Its source is Task 6.2 of plan 2026-11-04-late-defects-fixed-in-run (D1/D9/D20, PIN-1). [ADR 0058](../../../docs/adr/0058-late-defects-are-fixed-in-the-run.md) records it. Every section but the last is born cold here, so it has no pre-eviction text. The `## Moved from CONTEXT.md` section is a verbatim eviction from the repo-root `CONTEXT.md` (same task, ADR 0042). Each moved passage was byte-identical to its pre-eviction `CONTEXT.md` text **at eviction time**. The glossary (`GLOSSARY.md` since #2636) keeps a trigger pointer to this file in its place. The `late-defect: doctrine` rows in `skills/war/assets/skill-doc-contracts.test.mjs` and `skills/war/assets/reference-link-integrity.test.mjs` pin this file. The engine homes are the `LATE-FIX PASS` block and the seeded-task intake in [`../assets/workflow-template.js`](../assets/workflow-template.js). The pass itself is in [late-fix-pass.md](late-fix-pass.md), and the row shapes are in [schemas.md](schemas.md).

## The objective

A real behavior defect that the run finds is fixed in the run, before land. If its fix rounds run out, it carries to the next phase as a seeded task, or it holds the final phase for your ruling. Filing it as an issue is the last resort, and it needs a stated reason. A late defect is never dropped: it is fixed, carried, held or filed with a stated reason (PIN-1).

A cosmetic row, and a row with no `findingClass`, keep today's routes. The class values are the `FINDING_CLASSES` export in [`../assets/land-decision.mjs`](../assets/land-decision.mjs). The fix budget is the origin task's `fixRounds` under `run.roundLimit`, and no late defect raises it.

## The carry thread

Every phase return carries a top-level `carriedTasks` array, landed or held. It is `[]` when nothing was carried. Thread it verbatim as the next launch's `args.seededTasks`: the next phase's launch after a landed phase, or the relaunch of a held one. Do this at every launch, beside the `carriedPhaseClose` → `args.seededPhaseClose` thread. Add one row for each behavior follow-up you ruled fix-now (see the floor below). Thread `[]` when there is nothing to seed. The one exception to the verbatim thread is a new row that [the base check](#the-base-check) leaves out.

On the relaunch of a held phase, keep the held launch's own `args.seededTasks` rows first, in their order, then append the held return's `carriedTasks`. If a `carriedTasks` row repeats one of those rows (same `task`, `title` and `file`), put it in the place of that row and do not append it, so the defect runs once, with its spent `fixRounds`. A phase that only a stop note holds can return such a row. The engine names each seed by its row's `seedId` when it carries one, else `seed-<1-based row index>`, so each seed derives the same branch.

A task that ends `env-died` or `env-blocked` returns no `carriedTasks` row for its seeds (#2641). Its `escalated[]` record carries them instead: `seed` (the row a seeded task was built from, stamped with its `seedId`) and `foldedSeeds` (the rows folded into its slice). When you relaunch that task, thread only those rows, verbatim, as the relaunch's `args.seededTasks`: `seed` first, then `foldedSeeds` in their order. A folded row has no `seedId`, so a folded row placed first takes index id `seed-1`, which may be a merged seed's id. The intake reuses `seedId`, so the seed keeps its id and branch. Never thread the launch's other rows: a merged seed or a seed the cap rule carried would run again. A seeded task needs no `args.tasks` entry, because its row mints it again. For a plan task, list it in `args.tasks` as usual, and its folded rows fold into it again. Never append a record's rows to `carriedTasks`, because the relaunch would run them twice. On the relaunch of a held phase, the rule above already threads the held launch's own rows, so add no record rows. A `held:workflow-error` return is a held phase too, so the same rule covers it, even when a record carries a stamp.

Never edit a carried row. Its `planSlug` is the provenance coordinate the args floor checks, and its `task` is the origin task. The engine turns each row into one task, or folds it into the slice of the task that owns its file (PIN-9). On a sanctioned recovery relaunch that owner can be pre-merged. It then gets no worker, so the row goes to the [late-fix pass](late-fix-pass.md) under the owner's id, roster and fix budget (#2948). A seeded task starts at its row's `fixRounds`, so a row already at `run.roundLimit` meets the cap rule at its first audit (D17). A seeded task that runs out of fix rounds carries again. On the final phase, or on a phase another hard escalation holds ([late-fix-pass.md](late-fix-pass.md) § When it runs names the rows of a stop note that are no such hold), it holds as `late-defect`.

## The base check

Before you thread a row that is new to this launch, check it against the launch base. A new row is a `carriedTasks` row, a follow-up you ruled fix-now, or a row you built for a `late-defect` hold you ruled fix-now, unless it is the held launch's own seed. An earlier fix in the run can already cover the defect (#2950). The worker then has nothing to commit and escalates, and the phase holds.

`<base>` is the published working branch tip at the next phase's launch, and the integration branch tip at the relaunch of a held phase. Run `git fetch origin` first. Read the row's `file` with `git show <base>:<file>`, and find the construct that the row names. Leave the row out only when you can show both:

- The text at `<base>` does not have the defect that the row's `title` and `rationale` describe.
- You can name the commit that fixed it, from `git log <base> -- <file>`. Each commit in that list is on the base.

A row can also come from a polish, terminal or late-fix commit that never merged. If the run transcripts show that commit and `git merge-base --is-ancestor <commit> <base>` exits 1, it replaces the second proof.

If you cannot show both, thread the row. A `merged[]` entry on a `carriedTasks` row is a second defect in the same file, so show both for each entry too. If the row's own defect is fixed and an entry's is not, stop and ask the operator, also under `--afk`, because the engine shows the worker only the row's own defect. A row with no `file` is always threaded. If the file or the construct is not at `<base>`, thread the row, unless the fixing commit removed the defect and did not move it, or the construct came only from the commit that never merged. The same check applies under `--afk`.

A row you leave out is fixed, not dropped. Write its `title`, its `file` and the commit that proves it into the ledger's phase `handoff` record of the phase that returned it, and into your phase report. If that phase has no `handoff` record, write it into the ledger's phase record. If the row has a filed issue, comment there with the commit. One issue can hold several rows, and some can come from an earlier phase or run. Read the issue body and its comments, and close it only when every row filed to it is fixed. Each of these is a gh-write, so run `gh-preflight.sh` first. If no row is left for a new seed-only phase, do not launch that phase.

Before a relaunch, never check the held launch's own rows, or a record's `seed` and `foldedSeeds` rows. A seed's position can name its branch, and the fix of a merged seed is on the base by design. If such a row is already fixed and holds the relaunch too, stop and ask the operator, also under `--afk` (operator ruling 2026-12-31).

## The behavior follow-up floor

The follow-up filing floor in SKILL.md § Checkpoint has a second leg. `handoff.followUps[]` holds one entry per filed issue: rows filed to one issue print once, and each later row rides the entry's `merged[]` list. So the list is not index-aligned with the top-level `minorsFiled[]`. Each entry and each `merged[]` row carries its own `findingClass`. Read every entry and every `merged[]` row. If one carries `findingClass: 'behavior'`, a non-null `issue` alone no longer passes the floor. The DAG advance halts until you rule the row one of two ways:

- **fix-now:** the row becomes a seeded task. Find its top-level `minorsFiled[]` row by `issue` and title. Copy that `minorsFiled[]` row for the next launch's `args.seededTasks` and stamp the run's `planSlug` on it. A `merged[]` row that the pre-filing collapse folded has no top-level row: copy the `minorsFiled[]` row whose `merged[]` lists it, and set `findingClass: 'behavior'` on the copy. The copy takes the folded `merged[]` row's `title`, `rationale`, `suggested_fix` and `line` over the representative's. If the `merged[]` row carries no `suggested_fix`, delete `suggested_fix` from the copy, because the representative's fix belongs to another finding. Run [the base check](#the-base-check) on the finished copy before you thread it. On the final phase there is no next phase, so launch one seed-only phase before Finish: `tasks: []`, the ruled rows as `args.seededTasks`, and `args.finalPhase: true`. Like every other launch, it also takes `notesFile` and `noteKey` from *init*, and `endStateChanges` if [steering.md](steering.md) § Relaunch asks for it. Comment on the filed issue that the run fixes it, and close the issue when the seeded task merges and every other row filed to that issue is fixed, per the issue rule in § The base check.
- **accept-with-a-written-reason:** write why the defect can wait for a later run. Post the reason as a comment on the filed issue, and stamp it into the ledger's phase `handoff` record beside the row's `issue`. A *file* ruling of an operator note on a `behavior` row is that written reason: the issue already holds the operator's words, so ask nothing again.

A cosmetic or classless row passes on a non-null `issue`, as before. Under `--afk` you rule each row yourself: fix-now when the row has a non-blank `suggested_fix` on a named file, else accept-with-a-written-reason. Each issue comment is a gh-write of its own, so run `gh-preflight.sh` first, as the floor's own filing does.

## A `late-defect` hold

On the final phase, or on a phase another hard escalation already holds ([late-fix-pass.md](late-fix-pass.md) § When it runs names the rows of a stop note that are no such hold), a late defect whose fix rounds ran out holds the land as `held:escalation`. Its `escalated[]` entry is `{ task, reason: 'late-defect', fixRounds, detail }`, and `late-defect` is a member of `HARD_ESCALATION_REASONS` in [`../assets/land-decision.mjs`](../assets/land-decision.mjs). The late-fix branch stays unmerged, and no branch is force-moved. The hold waits for your ruling:

- **fix-now:** relaunch the held phase as a sanctioned recovery relaunch ([resume-and-recovery.md](resume-and-recovery.md) § Recovery relaunch), with one `args.seededTasks` row per held defect, and with `notesFile`, `noteKey` and `endStateChanges` per its Operator notes bullet. Build each row from the entry's `detail` and the seat's finding row in the run transcripts: `severity`, `title`, `rationale`, `file`, `suggested_fix`, `task`, `findingClass: 'behavior'` and `planSlug`. Run [the base check](#the-base-check) on each row, except the held launch's own seed. If it leaves out every row, relaunch anyway: the relaunch drains the held return's `carriedPhaseClose`, and no such row holds the phase again. When a merged task owns the file and its highest Late-Fix index is at `run.roundLimit`, the relaunch runs no fix round, and the row holds again.
- **accept-with-a-written-reason:** file the defect as a `war-followup` issue whose body carries your reason. Then land the phase by the escalation-completion land in [resume-and-recovery.md](resume-and-recovery.md) § Checkpoint outcome handling, with the resolved gate green.

Under `--afk` you rule it yourself, except where [the base check](#the-base-check) says to stop and ask the operator: fix-now when the defect has a fix text, else accept-with-a-written-reason.

## Glossary

- **Late defect**: a `behavior`-class finding that the engine would otherwise demote, revert, hold or file after a task's own audit approved.
- **Late-fix pass**: the post-merge, pre-sweep pass that fixes late defects. It runs in a worktree at the integrated tip, on the origin task's fix budget. See [late-fix-pass.md](late-fix-pass.md).
- **Finding class**: the auditor-owned `findingClass` field, `behavior` or `cosmetic`, orthogonal to severity and disposition. The values are the `FINDING_CLASSES` export. See [finding-class.md](finding-class.md).
- **Pre-ace probe**: the read-only seat that reports whether an ace re-audit blocker exists at the pre-ace tip. See [finding-class.md](finding-class.md) § Pre-ace probe.
- **Seeded task** / **Carried task**: a late defect that ran out of rounds, returned in `carriedTasks[]` and launched in the next phase from `args.seededTasks`, unless the base check leaves it out.

## Moved from CONTEXT.md

### Exclusion set — the behavior-row sort

Moved from the `**Exclusion set**` entry, after "A `behavior` row never reaches this set:".

before the late-fix pass it is sorted (PIN-21). A file that only a
`mode: 'stacked'` entry owns, or that nobody owns, sends it to the late-fix pass, and it is never filed or
taught as a note. A `parallel` entry's file (an absent `mode` reads `parallel`), a not-`merged` task's file
or a release-slot file demotes it `demote:exclusion-set` naming the owner and why no late fix runs.

### Terminal pass — a seat-raised behavior row

Moved from the `**Terminal pass**` entry, after "it convenes with `run.ace` off and never budget-blocks."

A seat-raised `behavior` absorb or note was raised
after the late-fix pass: it carries as a `carriedTasks[]` row (non-final) or files `demote:terminal-pass`
"raised after the late-fix pass" (final), never a hold (ADR 0012). With no fix on a named file it parks
as an ask instead (#2624).
