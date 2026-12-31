# Red Team — WAR in Anthropic's plugin directory (2026-12-31)
**Verdict:** ADJUDICATED — every blocker is patched in the plan, but the probes that found them did not run again.
**Rounds:** 1

Plan: [`docs/plans/2026-12-31-directory-build.md`](../plans/2026-12-31-directory-build.md). It is its own source of truth (merged plan). Base: `c4c825e4`, plugin 0.21.49. Artifact kind: `impl-plan`.

## Attack surface

Spine: claims-vs-reality, executable-proof, coverage-vs-source, consistency-placeholders, dependency-feasibility, intent-vs-plan.

Bespoke: trial-replay, gate-cardlog, build-and-action, github-dir-tests-and-floors, end-state-mutations, runtime-parity, privacy-inventory, steering-overlap, annotations-and-usage-comment, default-flip-old-absent.

- 16 probes expected, 16 on target, none dropped. 8 ran code in sandboxes. A second agent tried to refute each fail.
- First gate run: BLOCKED with 20 blockers, 3 of them with a decision for the operator. Several probes found the same defect.
- Escape guard after the run: one new branch, `plan/2026-12-31-usage-leaderboard`. Another session made it from `origin/master` for its own worktree, so it is no escape. No probe left a file or a ref.
- Fallback: none.

The four drift-guard checks: no new inline mirror. The default flip had gaps (finding 4). No guard is split from its fact inside one phase. The new config keys in `schemas.md` and `/war-room` have tests.

Backstops: the one on the live session was too wide and is now narrow. No End state has a `judge:` tag.

## Executed proof

- A new builder, written from Task 2.1 alone, at `e11ebe00` → 419 files, 167 changed links, 1 example path, 25 executable files. These are the numbers of TRIAL-1.
- Strict check of that build with an empty HOME → exit 1 without the icon, exit 0 with the icon alone. The three URLs are not necessary for it.
- npm package `@anthropic-ai/claude-code` 2.1.358 in a clean folder, no login → the strict check runs. This was macOS. Docker was not running, so Linux is not tried (backstop 2).
- Two publishers at once on a local bare remote → the second push is refused and nothing breaks.
- An older version published again → it landed on top of the newer one (finding 2).
- A full gate run with prototype files → 92 of 92 jobs ran, both `.github` suites were found, and 1 job failed (finding 5).
- A build with `docs/seed`, some hook settings and a reference file removed → the strict check still passed (finding 1).
- A second reviewer read the patched plan and added both config keys, the annotations and a `.github` test to a clone → all 3,245 Node tests ran and 2 failed, both in `war-config.test.mjs`, which the tasks list. The reviewer found 1 Major and 5 Minor gaps in the patches, and all are fixed.
- The new End-state checks at the base → all 10 are red. With fake rows, each passes for correct work. Each tested bad case fails: a failed row, an absent row, a double row in place of a missing one, and a version that is lower, skipped, minor or major.

## Findings

### Critical

None.

### Major

1. **No check proves that the build has all features (PIN-2).** All stated checks pass on a build that lost runtime files. Resolution: DB1 compares file by file, and new row DB6 runs the hooks, tools and MCP server from the build.
2. **An old Action run can put an older version on top of a newer one.** The rule only asked for "already has that version". Resolution: publish only a version above the tip. DB4 tests it.
3. **A failed first Action run has no way back except another release.** Resolution: a manual start on `master`.
4. **The usage-comment check passes with the plan path in the template, with no `--afk` rule, and with the old order still in `fork-trials.md`.** Resolution: named rows for each rule, and the check asks for them by name.
5. **`war-config.test.mjs` fails as soon as a `*.test.sh` is in `.github/`.** It takes `.github/` for `.git/`. Resolution: the one-character fix is in Task 2.1, with the file in its `Files:` row.
6. **End state 9 passes for a version that is lower, skipped, minor or major, and for no bump after another release.** Resolution: the check asks for exactly the next patch.
7. **End states 4 and 8 count lines, not names.** A failed DB5 with a double DB3 row passed. Resolution: count different names, and keep the exit code of the suite.
8. **PV1 did not say how it finds the stores.** A fixed list stays green when new code adds a store. Resolution: PV1 scans the shipped files, and a fixture must make it fail. New row PV4 does the same for sends.
9. **The privacy list lacked most stores and several sends.** Examples: run configuration, team and campaign folders, staged scripts, gate logs, lesson copies, issue comments, `memory-mined` issues, push notifications. Resolution: both lists are longer, and both are open lists.
10. **No code reads `subagent-meter.log`,** the same reason that ends `card.log`. Resolution: the operator keeps it as an opt-in (PIN-18).
11. **`card.log` files of older versions stay in their own folders.** Resolution: tell the user (PIN-19).
12. **The body of issue #2436 still orders the comment with the plan path.** Resolution: the repository is the only home of the template, and an operator step edits the body after the merge.
13. **TRIAL-1 had no command to repeat it.** Resolution: the row now holds a command, and it ran in a fresh clone.
14. **The evidence block left out the artifacts that issue #2436 lists.** Resolution: they are read, and one is marked unread with a reason.
15. **DB1 did not compare file content.** Found by the second reviewer in the first patch. Resolution: DB1 compares the bytes, and a fixture with one changed byte must fail.

### Minor (all fixed in the plan)

- `card.log` stayed when the hooks were off or a WAR command skipped the card.
- The prompt-text test could pass without the feature, for example with a marker after character 80.
- "Byte-for-byte" is false today: WAR changed the spelling in the three imported files. No check guarded them. Task 1.2 now does.
- Links that start with `${CLAUDE_PLUGIN_ROOT}/` had no rule, so the build of this repository would fail.
- A runner has no commit author.
- The phrase `one network write` wraps over a line break, so the search in the plan found nothing.
- ADR 0030 and `plan-literal-lint.mjs` also say that CI runs only the lint. The "All shell tests" command in `CLAUDE.md` misses `.github`.
- `TOOL.description` says "read-only" beside `readOnlyHint: false`.
- A scavenged run id contains the plan name.
- The first publish, with no `directory` branch, had no rule. The row format for the DB and PV rows was not stated.
- `subagent-stop.py` gives a false reason for its log.
- `plugin.json` had no `icon` key in any task.

## Resolutions applied (grill decisions)

- Seat log → opt-in, with the reason "look at many plans together after they complete, to improve WAR" → D18, Tasks 1.1, 1.2, 3.1, End state 6.
- Old `card.log` files → tell the user → D19, Tasks 3.1, 4.1.
- Issue #2436 body → edit after the merge → Pivotal constraints, backstop, Task 1.1.
- Early seed search → keep it and state it → D20, Task 3.1, guardrail.
- Proof of full features → a new test → D21, End state 1, DB1, DB6.
- Action → version rule and manual start → D4, Task 2.1, End state 4.
- All other fixes → approved together.

## Adjudications

- `hooks.seatMeter`, default `false`, supersedes a seat log that is always on — D18 — operator-ratified (2026-12-31)
- "WAR posts nothing to its author without the user's yes" supersedes "its author receives nothing without the user's yes" — D20, Task 3.1 — operator-ratified (2026-12-31)
- "publish only a version above the tip" supersedes "if the branch already has that version, it does nothing" — D4, Task 2.1 — operator-ratified (2026-12-31)
- `workflow_dispatch` on `master` beside the push trigger supersedes the push trigger alone — D4, Task 2.1 — operator-ratified (2026-12-31)
- "the next patch above the live base" supersedes "the next free version above the live base" — End state 9, Task 4.1 — operator-ratified (2026-12-31)
- rows DB1 to DB6 and PV1 to PV4 supersede DB1 to DB5 and PV1 to PV3 — End states 1, 4, 8 — operator-ratified (2026-12-31)
- "this run does not change `card.py`, `meter.py` and `card.md`" supersedes "stay byte-for-byte" — guardrail, Task 1.2 — operator-ratified (2026-12-31)

## Claims that the steering merge can make stale

The plan holds the check list in `## Re-check after the steering merge`. In short: shared files, the red state of each End-state check, the version base, ADR number 0065, the file count, the free bytes in `CLAUDE.md`, the new stores and sends, and the config sections.

## Residual risk

- Rule 1.G is open. It also forbids changes to Claude's behavior across sessions. The Reply Standard hooks can fall under it, not only the lessons. Ask Anthropic about both.
- Anthropic holds a plugin for a person when a non-image file is over 256 KiB. `workflow-template.js` is the only such file in the build (A5).
- Between the write and the delete, `card.log` exists for a moment. A hook that the timeout kills leaves it until the next prompt.
- The Action itself never ran on GitHub (backstop 2).
- The repository rules protect only the default branch. A person with write access can still force-push `directory`.
