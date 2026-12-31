# Usage leaderboard — good use of WAR, counted honestly, posted only with a yes

**Evidence consumed** — one row per linked artifact:
- `docs/plans/2026-12-31-directory-build.md` (pull request #2965) · read: its PIN-15 holds the operator's first wishes for this plan
- `skills/war/references/run-manifest.md`, `skills/war/references/schemas.md` (Run manifest, Workflow per-phase return), `skills/war-review/SKILL.md`, `skills/war-review/references/offer-issue.md`, `skills/war-strategy/SKILL.md` at `e11ebe00` · read
- 54 run records of this repository under `.claude/war/runs/` and their stored workflow results · read by script, counts only

**Trials run** — one row per trial:
bounds: wall 600 s · cmd 120 s · excerpt 20 · config: .claude/war/config.json (section absent) · overrides: none · trial tier: opus (session)
tokens: n/a · wall: 2 min (source: n/a)
escape-guard: clean
budget-check: not asked (no usage reading)
- TRIAL-1 · fact · can a script get tasks, tokens and fixed bugs from files that Claude Code already saves, with no hand-written number? · settles: D6, D7 · if yes: one script reads them · if no: the engine gets new counters · bound: wall 600 s · cmd 120 s · base: e11ebe00c1742a266b0b71048386735d5b3b3d09 · sandbox: `<scratchpad>/lb-1` · guard: snapshot 0 / baseline 0 · cap: unenforced · result: settled — yes · removed: `<scratchpad>/lb-1` · wall: 1 min
    ```
    observed: phases 127, result file 36, of these without a readable result 4 and held:workflow-error 3
    observed: 54 merged tasks, 102158783 tokens in the envelopes
    observed: reported Major 15, Minor 144, Nit 523 / fixed and counted once Major 3, Minor 68, Nit 132
    observed: share of changed lines in existing files: 27 phases measured, from 29 % to 100 %
    ```
- TRIAL-3 · fact · do the logs name the agent type, the model that wrote a task and the model that fixed it? · settles: D23, D25 · if yes: the stats script counts them · if no: the engine records them · bound: wall 600 s · cmd 120 s · base: e11ebe00c1742a266b0b71048386735d5b3b3d09 · sandbox: none, a read-only script over stored logs · guard: not run, no repository write · cap: unenforced · result: settled — yes for agent type and writer; the fixer rests on 2 tasks only · removed: nothing to remove · wall: 1 min
    ```
    observed: 30 phases, 791 agents, each with a type and a log; 374 have no label (older runs)
    observed: 15 labeled tasks with a writer model, all claude-fable-5-1; a fixer model found for 2
    observed: token share: auditor 54.6 %, worker 21.8 %, refiner 20.0 %, servitor 3.6 %
    ```
- TRIAL-2 · sweep · End states 1 to 10 and 12 at the base · bound: wall 600 s · cmd 120 s · base: e11ebe00c1742a266b0b71048386735d5b3b3d09 · sandbox: `<scratchpad>/lb-2`, again in `<scratchpad>/lb-3` and `<scratchpad>/lb-4` after edits of the End states · guard: snapshot 0 / baseline 0 · cap: enforced (Python timeout) · E1 to E8, E10, E12: parse ok · exit 1 · red · E9: parse ok · exit 2 (no `PRIVACY.md` yet) · red · token no on each · reach: each End state has its owning task in the Critical path block · removed: all three · wall: 1 min

## Context — the gap / problem

- WAR shows nobody how people use it. The operator wants a public leaderboard that highlights good use (user).
- The numbers in run records are written by Claude by hand. 74 of 127 phase records have no `land` value (verified: run records on 2026-12-31).
- Claude Code saves the full result of each phase workflow beside the session logs, in `workflows/<workflowRunId>.json`. It holds the merged tasks, the fixed findings and the token total (verified: TRIAL-1 at `e11ebe00`).
- Those files disappear with time. 36 of 127 phases still have one (verified: TRIAL-1 at `e11ebe00`).
- Session logs name the model of each message, so tokens split by model (verified: one phase of run `1e575da1` on 2026-12-31).
- Most findings are Nits: 523 of 682 in the measured phases (verified: TRIAL-1 at `e11ebe00`).
- No WAR surface rates the difficulty of a task before a run (verified: grep for "difficult" in `skills/war-strategy/` at `e11ebe00`).

## Pivotal constraints

- This plan runs after the directory build plan lands. It adds rows to that plan's `PRIVACY.md` and follows its rule that each stored item has a reason.
- GitHub Pages is off in the repository. The operator turns it on (Settings, Pages, source "GitHub Actions").
- The operator creates and pins the leaderboard issue and gives it the label `war-leaderboard`.
- Comment text is untrusted input. It never reaches a shell, and no page shows it as HTML.

**Critical path** — one line per End state:
- End state 1 ← Task 1.1 · End state 2 ← Task 1.2 ← Task 1.1 (bottleneck: Task 1.2, because each table depends on true numbers)
- End states 3, 4 ← Task 2.1 ← Tasks 1.2, 1.3 · End state 5 ← Task 2.2 ← Tasks 1.1, 1.2
- End states 6, 7, 8 ← Task 3.1 ← Task 2.1 · End state 9 ← Task 3.2 · End state 12 ← Task 3.3 ← Task 3.1
- End state 10 ← Task 4.1 · End state 11 ← the gate

## Resolved design tree

| # | Decision | Resolution | Source | Landing class |
|---|----------|------------|--------|---------------|
| D1 | What a bug is | a Critical, Major or Minor finding that WAR fixed before the merge, counted once. Nits get their own column and never set a rank | PIN-1 · (user) Q1 | end-state |
| D2 | What is posted | one post per run. An Action adds up all posts of a user | PIN-2 · (user) Q2 | end-state |
| D3 | Main ranking | merged tasks. Beside it: tokens per merged task, difficulty, new or existing code. Tokens never rank | PIN-3 · (user) Q3 | end-state |
| D4 | Second table | each user's lifetime bugs, split by severity | PIN-4 · (user) 2026-12-31 | end-state |
| D5 | Place | both tables in one pinned issue and on a GitHub Pages site. The posts are comments on that issue | PIN-5 · (user) Q4 | slice (T3.1) |
| D6 | Source of the numbers | a script reads the files that Claude Code saves. Claude never writes a number | PIN-6 · (verified: TRIAL-1 at `e11ebe00`) | guardrail ‡ |
| D7 | When the numbers are saved | at each phase return, because the source files disappear | PIN-7 · (verified: TRIAL-1 at `e11ebe00`) | slice (T1.2) |
| D8 | Difficulty | 1 to 5 per task before the run. Facts give the score. Claude can move it one step with a written reason. A plan gets two scores: the mean and the total of its tasks | PIN-8 · (user) Q5 and 2026-12-31 | end-state |
| D9 | Old runs | allowed. A missing number is "n/a" and adds nothing to a sum | PIN-9 · (user) Q6 | end-state |
| D10 | Consent | `leaderboard.post` is `false` by default. When it is `true`, WAR shows the exact text and the GitHub account, and asks before each post. Unattended runs never post | PIN-10 · (user) Q7 | guardrail ‡ |
| D11 | Content of a post | numbers, model names, the WAR version and the run id (a random id). No plan, project, branch or file name, and no finding text | PIN-11 · (user) Q7 | guardrail ‡ |
| D12 | Estimate against outcome | `/war-review` compares each task's difficulty with its audit and refine history, and names the glaring differences first | PIN-12 · (user) 2026-12-31 | end-state |
| D13 | Glaring difference | the outcome gets a 1 to 5 score from audit rounds, blocking findings, fixed findings and holds. A gap of 2 or more is glaring | PIN-13 · [assumed: 2 steps — if wrong: one constant changes] | slice (T2.2) |
| D14 | The comparison in public | the post holds only two counts: tasks harder than rated, and tasks easier than rated. The details stay in the local report | PIN-14 · [assumed: follows from PIN-11 — if wrong: drop both counts] | slice (T2.1) |
| D15 | New or existing code | the share of changed lines in files that existed before the phase, plus the file count and the age of the repository in years. Each is a rounded number | PIN-15 · (user) 2026-12-31 | slice (T1.2) |
| D16 | Same run twice | the newest post of the same user wins. If a second user posts the same run id, the first user keeps it | PIN-16 · (user) Q7, [assumed: the tie rule — if wrong: ignore both] | end-state |
| D17 | False posts | the operator deletes them. Both tables say "self-reported" | PIN-17 · (user) Q7 | slice (T3.1) |
| D18 | Release | the next free patch, +0.0.1 | PIN-18 · (user) 2026-12-31 | slice (T4.1) |
| D19 | Difficulty chart | the site plots one dot per posted run: total difficulty across, mean difficulty up. The operator expects plans to cluster around a ratio. The total divided by the mean is always the number of tasks, so the chart also draws lines of equal task count | PIN-19 · (user) 2026-12-31, [assumed: the lines — if wrong: remove them] | end-state |
| D20 | Second chart | tokens per difficulty point: one dot per posted run, with total difficulty across and the run's tokens divided by its total difficulty up. A flat cloud means that the score predicts the cost | PIN-20 · (user) 2026-12-31, [assumed: total difficulty across — if wrong: mean difficulty] | end-state |
| D21 | Third chart: does WAR get better | tokens per merged task for each WAR version | PIN-21 · (user) 2026-12-31 | end-state |
| D22 | Fourth chart: are the ratings right | for each WAR version, the share of tasks harder than rated, easier than rated and about right | PIN-22 · (user) 2026-12-31 | end-state |
| D23 | Fifth chart: bugs and models | fixed bugs per difficulty point, grouped by the model that wrote the first version of a task, and by the model that fixed it. A note says that more bugs can mean stricter audits | PIN-23 · (user) 2026-12-31 | end-state |
| D24 | Sixth chart: tokens by model over time | tokens per model for each month | PIN-24 · (user) 2026-12-31 | end-state |
| D25 | Seventh chart: tokens by agent type | the token share of worker, auditor, refiner, servitor and each other WAR agent type | PIN-25 · (user) 2026-12-31 | end-state |
| D26 | Small groups | each group shows its number of runs. A version with fewer than 5 runs is gray | PIN-26 · (user) 2026-12-31, [assumed: the same rule for model groups — if wrong: versions only] | slice (T3.3) |
| D27 | Extra fields in a post | the month in which the run ended, tokens by agent type and model, the number of tasks about right, and one row per writer and fixer model with its tasks, difficulty points and fixed bugs by severity. No row names a task | PIN-27 · [assumed: the least that charts 3 to 7 need — if wrong: drop the chart that needs the field] | slice (T2.1) |

## Assumptions ledger

| ID | Assumption | Basis | Blast radius if wrong | Check |
|----|-----------|-------|----------------------|-------|
| A1 | Claude Code keeps `workflows/<workflowRunId>.json` in this form | TRIAL-1, 36 files | numbers become "n/a", never false | End state 2 |
| A2 | a blocking finding on a merged task was fixed, if a later audit round of that task ran | approval is unanimous | a withdrawn finding counts as fixed | backstop 3 |
| A3 | two seats that report one bug name the same file | TRIAL-1 groups blockers by task and file | the count is too low, never too high by repeats | End state 2 |
| A4 | the table fits in one issue text (65,536 characters) | the issue shows the top 100, the site shows all | the update fails and the old table stays | End state 7 |
| A6 | a fix agent's log names the task that it fixed | TRIAL-3, 2 tasks | the fixer shows "n/a" | End state 2 |
| A5 | the main session's tokens may be left out | TRIAL-1 covers only the agents of a phase | tokens look lower than the bill | None: the table's note says it |

## Non-goals / deferred

- Proof that a number is true.
- A price in dollars.
- Teams, badges, prizes, or a table by plan.
- Tokens of the main session.
- `/snipe`, `/red-team` and `/war-strategy` usage.

## New domain terms · Recommended ADRs

- **Run stats:** the counted numbers of one run, saved as `<runId>-stats.json` beside its run record.
- **Difficulty:** the 1 to 5 score of a task before its run.
- **Mean and total difficulty:** the average and the sum of the difficulty of a plan's tasks.
- **Glaring difference:** a gap of 2 or more between a task's difficulty and its outcome score.
- New ADR: "A public number comes from a script, or it is n/a."

## Commander's Intent

- **Purpose:** show good use of WAR in public, and give users credit for the work and the bugs that WAR fixed for them. Show the user where WAR's own estimates were wrong.
- **Method:** rate difficulty before the run. Count with a script on the user's computer. Compare the estimate with the outcome in `/war-review`. Show the exact post and send it only after a yes. Add up the posts with one Action.
- **Mechanism latitude:** the script layout, the format of a post, the look of the site, the facts behind the difficulty score, the outcome formula and the test fixtures are the implementer's choice. Substituting any of these mechanisms while the End states and binding guardrails hold is not a plan deviation and warrants no issue.
- **Binding guardrails:**
  - No post without a yes for that exact text. Unattended runs never post (PIN-10).
  - A post holds no plan, project, branch or file name and no finding text, and WAR saves no finding text for the leaderboard (PIN-11).
  - Each number comes from a script. A missing number is "n/a", never a guess and never 0 (PIN-6).
  - The Action treats each comment as untrusted data, and it changes only the leaderboard issue and the site.
  - The run creates no issue, turns on no Pages setting and posts nothing for real.
- **End state:**
  1. `/war-strategy` gives each task a difficulty from 1 to 5, and a script refuses a move of more than one step or a move with no reason (PIN-8) · check: `node --test --test-reporter=tap skills/war-strategy/assets/plan-difficulty.test.mjs | grep -E '^ok [0-9]+ - difficulty: (facts|one step|reason)[^#]*$' | grep -c . | grep -x 3` · red at base: TRIAL-2
  2. The run stats hold merged tasks, landed phases, tokens by model, bugs by severity counted once with Nits apart, difficulty and code age, and each missing source gives "n/a" (PIN-1, PIN-9). They also hold tokens by agent type, and the writer and fixer models with their bugs (PIN-23, PIN-25) · check: `node --test --test-reporter=tap skills/war/assets/run-stats.test.mjs | grep -E '^ok [0-9]+ - run-stats: (tasks|tokens by model|bugs once|nits apart|code age|missing is n/a|agent types|writer and fixer)[^#]*$' | grep -c . | grep -x 8` · red at base: TRIAL-2
  3. A post holds only the allowed fields, and planted plan, path and finding text never reach it (PIN-2, PIN-11) · check: `node --test --test-reporter=tap skills/war-review/assets/leaderboard-post.test.mjs | grep -E '^ok [0-9]+ - post: (allowed fields|no private text)[^#]*$' | grep -c . | grep -x 2` · red at base: TRIAL-2
  4. Posting is off by default, and the instructions require the exact text, the account name and a question before each post, with no post in unattended runs (PIN-10) · check: `node --test --test-reporter=tap skills/war/assets/war-config.test.mjs skills/war-review/assets/leaderboard-post.test.mjs | grep -E 'ok [0-9]+ - (leaderboard.post defaults to false|post: asks first)[^#]*$' | grep -c . | grep -x 2` · red at base: TRIAL-2
  5. `/war-review` lists each task's difficulty beside its outcome and names glaring differences first, in both directions (PIN-12) · check: `node --test --test-reporter=tap skills/war-review/assets/estimate-gap.test.mjs | grep -E '^ok [0-9]+ - gap: (harder|easier|at the limit|no estimate)[^#]*$' | grep -c . | grep -x 4` · red at base: TRIAL-2
  6. The main table ranks users by merged tasks, and the second table shows lifetime bugs by severity (PIN-3, PIN-4) · check: `bash .github/leaderboard.test.sh | grep -cE '^ok [0-9]+ - LB(1|2): ' | grep -x 2` · red at base: TRIAL-2
  7. A run counts once, a deleted post leaves both tables, and a broken or hostile comment changes nothing else (PIN-16) · check: `bash .github/leaderboard.test.sh | grep -cE '^ok [0-9]+ - LB(3|4|5): ' | grep -x 3` · red at base: TRIAL-2
  8. The issue and the site show the same numbers and say "self-reported" · check: `bash .github/leaderboard.test.sh | grep -E '^ok [0-9]+ - LB6: '` · red at base: TRIAL-2
  9. `PRIVACY.md` and the README say what the leaderboard saves and posts, why, and how to delete it · check: `grep -E '^\|.*-stats\.json' PRIVACY.md && grep -E '^\|.*[Ll]eaderboard' PRIVACY.md && grep -F 'leaderboard.post' README.md` · red at base: TRIAL-2
  10. The four version slots move together to the next free version above the live base · check: `node --test skills/war/assets/version-slots.test.mjs >/dev/null && git fetch -q origin master && b=$(git show origin/master:.claude-plugin/plugin.json | jq -r .version) && v=$(jq -r .version .claude-plugin/plugin.json) && [ "$b" != "$v" ] && echo "RELEASE $v"` · red at base: TRIAL-2
  11. The repository gate passes with the new suites in it · gate: `node skills/war/assets/repo-gate.mjs`
  12. The site shows the seven charts, and each leaves out a run that lacks its numbers (PIN-19, PIN-20, PIN-21, PIN-22, PIN-23, PIN-24, PIN-25) · check: `bash .github/leaderboard-charts.test.sh | grep -cE '^ok [0-9]+ - CH[1-7]: ' | grep -x 7` · red at base: TRIAL-2

## Build order (for /war)

Phase 1 (true numbers) → Phase 2 (`/war-review`) → Phase 3 (the tables and the privacy text) → Phase 4 (release).

## Phase 1 — True numbers

### Task 1.1: Difficulty before the run
- Files: `skills/war-strategy/assets/plan-difficulty.mjs`, `skills/war-strategy/assets/plan-difficulty.test.mjs`, `skills/war-strategy/references/difficulty.md`, `skills/war-strategy/SKILL.md`, `skills/war-strategy/war-strategy-structure.test.sh`
- Plan slice: add one task field to the merged template, `- Difficulty: <1-5> — <reason>`, as its own bullet, and to both examples (PIN-8). `plan-difficulty.mjs` exports one parser and prints, per task, the score from facts: the number of files, how many exist already, `deps`, tasks that depend on it, and `requiresTest`. It also prints the plan's mean and total. If a task has no rating, both are "n/a". It exits 1 if a score differs by more than one step from the facts, or differs with no reason. A plan with no field is an old plan: it gives "n/a" and exits 0. `references/difficulty.md` holds the rule, and `SKILL.md` gets a trigger pointer. `/war-machine` drafts from the same template, so check that its text needs no change. Prove that the campaign ledger's `extractFiles` still reads the same `Files:` with the new bullet.
- Done when: `node --test skills/war-strategy/assets/plan-difficulty.test.mjs && bash skills/war-strategy/war-strategy-structure.test.sh`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

### Task 1.2: Run stats from a script
- Files: `skills/war/assets/run-stats.mjs`, `skills/war/assets/run-stats.test.mjs`, `skills/war/references/run-manifest.md`, `skills/war/SKILL.md`
- Plan slice: `run-stats.mjs <runId>` reads the run record, each phase's `workflows/<workflowRunId>.json`, the journal and the session logs, and writes `<runId>-stats.json` beside the run record (PIN-6). The Lead calls it at each phase return, and a failure logs one line and never blocks the run (PIN-7). A later call keeps a saved number when its source is gone. Per task: status, difficulty through the parser of Task 1.1, audit rounds, blocking findings, fixed findings by severity, holds. Per run: merged tasks, landed phases, the plan's mean and total difficulty with its number of tasks, tokens by agent type and model with each message id counted once (the type is in `agent-<id>.meta.json`), the month in which the run ended, and the code-age numbers of PIN-15. A bug is a row of `aced[]`, or a blocking finding of a merged task that a later audit round of that task followed. Count it once per task, file and title, and a blocker once per task and file (PIN-1). Sum relaunch attempts, and count a merged task once. The writer model is the model of the task's first work agent. The fixer models are those of its later fix and ace agents: one model, "mixed", "none" or "n/a" (PIN-23). Read the agent type and task from `handoff.dispatchModels` where it exists, else from the journal label. Save counts only, never a title, path or finding text. The task id is the only name in the file. Each absent or unreadable source gives "n/a". Follow a `supersedes` or `recoveryOf` chain so that one job is one run. Use small made-up fixtures, not real logs.
- Done when: `node --test skills/war/assets/run-stats.test.mjs`
- requiresTest: true
- requiresPackaging: false
- deps: [1.1]
- target repo: superproject

### Task 1.3: The setting
- Files: `skills/war/assets/war-config.mjs`, `skills/war/assets/war-config.test.mjs`, `skills/war-room/SKILL.md`, `skills/war/references/schemas.md`
- Plan slice: add the block `leaderboard` with the boolean key `post`, default `false`: defaults, validation, unknown-key list, the `/war-room` question and the `schemas.md` line (PIN-10). An absent or unreadable config means off. Name the test `leaderboard.post defaults to false`.
- Done when: `node --test skills/war/assets/war-config.test.mjs`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

## Phase 2 — /war-review

### Task 2.1: The post
- Files: `skills/war-review/assets/leaderboard-post.mjs`, `skills/war-review/assets/leaderboard-post.test.mjs`, `skills/war-review/references/post-leaderboard.md`
- Plan slice: `leaderboard-post.mjs` exports `render(stats)` and `parse(text)`, and Task 3.1 uses the same `parse`. A post is a short readable table and one JSON block with a format version (PIN-2). `render` builds the text from a fixed list of fields, and a field that is not on the list never appears (PIN-11). It includes the plan's mean and total difficulty with its number of tasks, the two counts of PIN-14, and the fields of PIN-27. `parse` accepts only whole numbers inside sane limits, "n/a", a UUID, a version, and model names that match `^[a-z0-9.-]{1,64}$`. The reference file holds the steps: read `leaderboard.post`, find the open issue with the label `war-leaderboard`, show the exact text and the active GitHub account, say that the post is public, ask, and post only after a yes. Under `--afk`, or with no such issue, post nothing and say so (PIN-10). A held or unfinished run is not offered. An old run is offered through `--run <runId>`.
- Done when: `node --test skills/war-review/assets/leaderboard-post.test.mjs`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

### Task 2.2: Estimate against outcome
- Files: `skills/war-review/assets/estimate-gap.mjs`, `skills/war-review/assets/estimate-gap.test.mjs`, `skills/war-review/SKILL.md`
- Plan slice: `estimate-gap.mjs` reads the run stats and gives each task an outcome score from 1 to 5 (PIN-13). It prints the glaring differences first, harder than rated and easier than rated, each with its evidence: audit rounds, blocking findings, fixed findings and holds. The other tasks follow in one table (PIN-12). A task with no difficulty or no outcome shows "n/a" and is never glaring. The report says what happened and marks a cause as a guess, as § 4 already requires. The skill also takes its run numbers from the run stats when the file exists, runs `run-stats.mjs` when it does not, and gets the trigger pointer to `references/post-leaderboard.md`. A glaring difference is not friction and files no issue. Test a gap of exactly 2 and a gap of 1.
- Done when: `node --test skills/war-review/assets/estimate-gap.test.mjs`
- requiresTest: true
- requiresPackaging: false
- deps: [2.1]
- target repo: superproject

## Phase 3 — The tables and the privacy text

### Task 3.1: The Action, the issue and the site
- Files: `.github/leaderboard.mjs`, `.github/leaderboard.test.sh`, `.github/leaderboard-site/index.html`, `.github/workflows/leaderboard.yml`
- Plan slice: the Action starts when a comment on an issue with the label `war-leaderboard` is created, edited or deleted, once a day, and by hand. It reads all comments again each time, so a deleted post leaves both tables. It parses each comment with `parse` from Task 2.1 and takes the user name only from GitHub's author field. It writes both tables into the issue text between two markers and deploys the site with the same data in one `data.json` (PIN-5). The page of this task shows the two tables and an empty place for the charts, and loads `charts.mjs` (defined-but-not-yet-emitted; produced in Task 3.3). Without that file the tables still work. Main table: merged tasks set the order, with landed phases, tokens per merged task, mean difficulty, and the share of existing code (PIN-3). Second table: Critical, Major and Minor per user over all posts, with Nits apart (PIN-4). Tokens per merged task uses only runs that have both numbers. The issue shows the top 100 and the site shows all. Both say "self-reported" and that the main session's tokens are not included (PIN-17). Permissions: `issues: write`, `pages: write`, `id-token: write` and `contents: read`. One run at a time. No step puts comment text or a user name into a shell command, and the site writes text with `textContent`. If Pages is off, the issue still updates and the job says so. Test rows, with a stub for `gh`: LB1 rank order, LB2 lifetime bugs, LB3 a repeated run counts once, also across two users, LB4 a deleted post is gone, LB5 a hostile comment changes nothing else, LB6 the issue and the site match and carry the note.
- Done when: `bash .github/leaderboard.test.sh`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

### Task 3.3: The seven charts
- Files: `.github/leaderboard-site/charts.mjs`, `.github/leaderboard-charts.test.sh`
- Plan slice: `charts.mjs` has one pure function per chart, from `data.json` to numbers, and one small part that draws plain SVG with no outside library. The charts are, in order: total against mean difficulty with lines of equal task count (PIN-19), tokens per difficulty point (PIN-20), tokens per merged task by WAR version (PIN-21), rating accuracy by WAR version (PIN-22), fixed bugs per difficulty point by writer model and by fixer model (PIN-23), tokens by model per month (PIN-24), and token share by agent type (PIN-25). A group's ratio is its summed top number divided by its summed bottom number, never a mean of ratios. Each group shows its number of runs, and a group with fewer than 5 is gray (PIN-26). A run with "n/a" for a number that a chart needs is left out of that chart, and the chart says how many. The bug chart carries the note of PIN-23. Token sums include input, output and both cache counts, and the charts say so. Test rows CH1 to CH7, one per chart, each with a run that lacks a number. CH3 also tests 4 and 5 runs.
- Done when: `bash .github/leaderboard-charts.test.sh`
- requiresTest: true
- requiresPackaging: false
- deps: [3.1]
- target repo: superproject

### Task 3.2: The privacy text and the README
- Files: `PRIVACY.md`, `README.md`, `GLOSSARY.md`, `docs/adr/0066-a-public-number-comes-from-a-script.md`
- Plan slice: add one `PRIVACY.md` row for `<runId>-stats.json` and one for the leaderboard post, with what, where, why, how long and how to delete. Say that a post is public, shows the GitHub name and shows when the run was posted. In the README, explain both tables, how to turn on `leaderboard.post`, how to delete a post, and the difficulty score. Add the terms of this plan to the glossary. Use the next free ADR number if 0066 is taken.
- Done when: `bash .github/privacy-inventory.test.sh`
- requiresTest: false
- requiresPackaging: false
- deps: []
- target repo: superproject

## Phase 4 — Release

### Task 4.1: The release
- Files: `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `README.md`, `CHANGELOG.md`
- Plan slice: move the four version slots to the next free patch above the live base (PIN-18). Run `git fetch origin master` before the bump.
- Done when: `node --test skills/war/assets/version-slots.test.mjs`
- requiresTest: false
- requiresPackaging: false
- deps: []
- target repo: superproject

## Deferred validations (backstops)

- The Action updates the real issue and the real site · why deferred: it runs only from `master` and needs the issue and Pages · runner: the operator creates the issue and turns on Pages, then posts one own run and deletes it again
- The site is readable on a phone and in dark mode · why deferred: it needs a person's eye · runner: the operator, after the first deployment
- The charts show a cluster, or show that there is none · why deferred: it needs many posted runs · runner: the operator, on the site
- The difficulty score, the outcome score and the bug count match real experience · why deferred: they need several runs with the new field · runner: the operator reads the glaring differences of the first three runs in `/war-review` and adjusts the constants

## Notes / conscious deviations

- The operator can hold the start of this plan until Anthropic's review ends, because the feature collects numbers. The plan does not depend on it.
- The interview's usage comment for this plan is not posted, because the operator requires a yes first.

## Open decisions

None.
