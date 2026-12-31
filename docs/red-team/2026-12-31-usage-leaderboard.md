# Red Team — Usage leaderboard (2026-12-31)
**Verdict:** ADJUDICATED — every blocker is patched in the plan, but the probes that found them did not run again.
**Rounds:** 1

Plan: [`docs/plans/2026-12-31-usage-leaderboard.md`](../plans/2026-12-31-usage-leaderboard.md). It is its own source of truth (merged plan). Base: `96f09e6a` (the plan's branch with `master` at `6ef1217f` merged in), plugin 0.21.49. Artifact kind: `impl-plan`.

## Attack surface

Spine: claims-vs-reality, executable-proof, coverage-vs-source, consistency-placeholders, dependency-feasibility, intent-vs-plan.

Bespoke: trial-replay, bug-count-rule, stats-sources, privacy-leak, action-security, difficulty-field, outcome-score, fit-with-directory-build, end-state-mutations, charts-honesty, consent-and-config, policy-dependency.

- 18 probes expected, 18 on target, none dropped. 9 ran code in sandboxes. A second agent tried to refute each fail.
- First gate run: BLOCKED with 86 blockers and 23 rows that needed a decision. The two lists overlap, and many probes found the same fault. The list below joins them.
- Escape guard after the run: one moved branch, the steering run's own integration branch in another worktree. It is no escape. No probe left a file or a ref.

The four drift-guard checks: no new inline mirror, and no default changes. No guard is split from its fact without a `deps` edge. New config text has tests.

Backstops: each needs the real issue, the real site or many runs. No End state has a `judge:` tag.

## Executed proof

- Own recount of the stored logs → 101 run records, 34 with a UUID, 256 phase rows, 85 different phases with a stored result. The agents of 81 phases used 5,379,184,626 tokens, and 94 % are cache reads. `totalTokens` of the same phases is 313,074,041. The command is in TRIAL-4.
- Fix rounds alone: 247 of 271 merged tasks have none. Fix and ace rounds together: 74 of 157 landed tasks have at least one.
- The old check of End state 4 with both consent tests failing → exit 0. The pattern also matched `not ok`.
- Old checks with one failed row and one double row → exit 0. Their suites exited 1.
- The new End-state checks at the base → all 12 are red. For 11 of them, fake suites with good rows pass. Four bad cases fail each time: a failed row, an absent row, a double row in place of a missing one, and another failed test in the suite. The file searches in End states 1 and 9 and the version check of End state 10 were only run at the base. The directory build plan tested the same version check with fakes.
- A second reviewer read the patched plan and found 5 Major and 8 Minor gaps in the patches. All are fixed.

Not run: the repository gate, because no code changes. The Action never ran on GitHub. Nobody built the seven charts for real.

## Findings

### Critical

1. **Two different token numbers were mixed.** `totalTokens` is the context size at the end, not the use. The real use is about 17 times larger. Resolution (operator): the full use from the session logs, in four parts (PIN-28).

### Major

1. **The consent check passed when its tests failed**, and it had no row for unattended runs. Resolution: an anchored pattern and six named rows.
2. **The other checks counted lines, not names, and lost the exit code.** Resolution: `pipefail` and different names.
3. **The script that saves the numbers had no check that WAR calls it.** Resolution: rows in End states 1 and 2, and new End state 13.
4. **Old run ids hold the plan name.** 67 of 101 records have one. Resolution (operator): a random UUID per old run.
5. **`render` could post private text in a model name, version or agent type.** Resolution: `render` and `parse` use the same closed rules. Any other name becomes "other".
6. **`parse` refused true posts:** a mean of 2.5, a month, agent types. Resolution: no mean in the JSON, a rule for each field, and a round-trip test.
7. **A later layout would make all old posts invalid.** Resolution: one renderer per format version.
8. **The post went to the wrong repository.** `gh` uses the user's own project. Resolution: the plugin's repository, exactly one labeled issue, the account check of ADR 0026, and a second look at the account before the post.
9. **The bug rule counted findings that nobody fixed:** withdrawn in a rebuttal, or only against a reverted ace commit. It also counted fixes of tasks that never merged. Resolution: a blocker counts only if it stood before a fix agent ran and is gone in the next panel.
10. **`auditLog` holds only the last panel, and `dispatchModels` has no agent id.** Resolution: name the real sources, joined by agent id.
11. **The same phase counted twice.** Later run records copy earlier phases. Resolution: count each `workflowRunId` once, and save one stats file per job.
12. **46 of 100 records store `phases` as an object.** Resolution: read both shapes.
13. **A lost phase gave a total that was too low.** Resolution: such a total is "n/a", and rows are saved per phase.
14. **The first record of a message has too few output tokens.** Resolution: take the largest value per field.
15. **The month was never saved,** because the end stamp comes after the last call. Resolution: the month of the last message, and `/war-review` always runs the script.
16. **The post needed counts from a later task.** Resolution: the estimate check is now Task 1.4, before the post.
17. **The outcome score was 1 for about 62 % of tasks,** so most high ratings were "glaring". Resolution (operator): compare by rank, and count fix rounds and ace rounds.
18. **More auditors find more, and harder tasks get more auditors.** Resolution: the score never reads the difficulty, the seat count is shown, and the report says it.
19. **Holds from WAR's own trouble counted as task trouble.** Resolution: two counts, and only work holds enter the score.
20. **Ratings go stale when `/red-team` adds files.** Resolution (operator): rate again after the last patch.
21. **A copied run id could take a run.** Resolution (operator): the earliest last change keeps it. The owner is found before the newest post.
22. **The Action read one page of comments, could lose updates, and gave the parser the deploy rights.** Resolution: all pages, start and concurrency rules, two jobs, and rows LB7 and LB8.
23. **The page and the charts had no test.** Resolution: rows LB9 and CH8.
24. **The privacy rows came two phases after the code.** The privacy suite would turn the gate red. Resolution: each row lands with its code.
25. **Two new reference files turn an existing census test red.** Resolution: the test file is in both tasks.
26. **The version check passed for a lower or skipped version.** Resolution: exactly the next patch.
27. **`stats.json` beside the run records could be opened as a run record.** Resolution: it is in the run's folder.
28. **A deleted post stays in GitHub's edit history.** Resolution: the privacy text and the question before a post say so.
29. **Charts 3, 4 and 5 can mislead:** different tasks and users per version, few runs per version, and opposite meanings for writer and fixer. Resolution: notes on the charts. See the open choice below.
30. **TRIAL-1 and TRIAL-3 had no command and read half of the records.** Resolution: TRIAL-4 replaces them.

### Minor (all fixed in the plan)

- Text that becomes false: "no code reads back", "two writes", "three posts", and the glossary entry of `/war-review`.
- Wrong or absent details: assumption checks, the use of file count and repository age, partly rated plans, repeated task ids, deleted accounts, limits of numbers, a model named `constructor`, division by zero, a renamed file, a shallow clone, the 100-row cut.
- Users per chart group, the meaning of `true` in a shared config, and the re-check list after the directory build merge.

## Adjudications

| Finding | Ruling | Provenance |
|---|---|---|
| Tokens | all four parts, saved apart, with a note on cache reads | operator-ratified (2026-12-31) |
| Old runs | post a random UUID | operator-ratified (2026-12-31) |
| Clean pass | compare by rank | operator-ratified (2026-12-31) |
| Rounds | fix rounds and ace rounds both count | operator-ratified (2026-12-31) |
| Late fixes | count until the phase lands | operator-ratified (2026-12-31) |
| Copied run ids | the earliest last change keeps the run | operator-ratified (2026-12-31) |
| Unattended runs | a person can offer the run later | operator-ratified (2026-12-31) |
| Anthropic's answer on rule 1.G | this plan does not wait | operator-ratified (2026-12-31) |
| Changed plans | rate again | operator-ratified (2026-12-31) |
| Small runs | keep the fields and say so | operator-ratified (2026-12-31) |
| Users per group | show both counts | operator-ratified (2026-12-31) |
| All faults with one clear fix | fix all | operator-ratified (2026-12-31) |
| Charts 2, 3, 5 and version groups | the first rulings stay, with notes | AI-declared: the operator saw the questions and did not choose |
| 20 tasks, 2 places, the no-trouble rule, the oldest run id | assumed values in the plan | AI-declared |

## Residual risk

- **Open choice for the operator.** The version charts stay mostly gray, because each version has few runs. Groups by minor version would fix this. For chart 2, tokens per task against mean difficulty would show better if the rating predicts the cost.
- Anyone can post false numbers. The tables say "self-reported", and the operator deletes such posts.
- Anthropic can refuse a script that reads session logs. Assumption A7 names the smaller form.
- The form of Claude Code's log files can change. The numbers then become "n/a".
- More seats and a stricter ace policy raise the outcome score. The report says so but does not correct it.
- GitHub's own behavior is not tested: the time of `updated_at`, notifications, and a deploy with Pages off.

## Claims that the directory build merge can make stale

The plan lists 11 checks in `## Re-check after the directory build merge`.
