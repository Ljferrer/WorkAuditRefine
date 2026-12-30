# The operator can correct a /war phase while it runs

Authored by `/war-strategy` (bare invoke, plan interview, 2026-12-30). It also gives the performance auditor a flame graph, as a second feature. Scope: [#2942](https://github.com/Ljferrer/WorkAuditRefine/issues/2942) and item 2 of [#2943](https://github.com/Ljferrer/WorkAuditRefine/issues/2943). Measured base: `b5f58814d982caa33f26cd2f811337a3fc22c696` (plugin 0.21.48).

**Evidence consumed** — one row per linked artifact:
- issue #2942 (2026-11-23) · read (body + 0 comments)
- issue #2943 (2026-11-29) · read (body + 0 comments), item 2 only
- issue #2945 (2026-11-29) · read (body + 0 comments): why a clean-bill behavior note becomes an ask
- issue #2948 (2026-12-02) · read (body + 0 comments): its fix stays with the session that proposed this plan
- issue #2373 (2026-10-06) · read (body + 0 comments): one ask raised 7 times
- issue #1880 (2026-08-27) · read (body + 0 comments): its "mid-run adjudication" happens between phases, so it changes nothing here
- PR Mark-lichman/HabitCrafts#384 · read (body)
- PRs #2952 and #2953 · read (file lists, and a merged tree of both with the TRIAL-5 prototype on top): both change files that this plan changes
- Claude Code docs page on workflows, and the changelog entries for 2.1.300 and 2.1.333 · read
- 83 `/war` phase runs since 2026-10-15 on the operator's Mac (journals, agent transcripts, final state files) · read by script, aggregates only: most of these repos are private
- run manifests under `.claude/war/runs/` · read for run ids and transcript folders
- `skills/war/assets/workflow-template.js`, `land-decision.mjs`, `stage-workflow.mjs`, `assert-args-complete.mjs`, `war-config.mjs`, the prompt-budget and workflow-template tests at `b5f58814` · read
- `skills/war/SKILL.md`, `skills/zero-in/SKILL.md`, `skills/snipe/SKILL.md`, the agent cards, `hooks/` and the `skills/war/references/` files that name asks, carries, late fixes, launches or resumes at `b5f58814` · read
- `docs/adr/` 0002, 0008, 0013, 0042, 0057, 0058, 0059, 0060 · read
- `docs/learnings/` · read through one batched memory query
- Instagram reel DhXoWX1zO_m, named by the operator · watched frame by frame from 0:48 to 1:13, captions and charts read
- 180 `journal.jsonl` files from 2026-09-12 to 2026-12-16 · read by script, field names only
- three design reviews and one review of the phase split, by separate read-only agents with their own clones · read in full

**Trials run** — one row per trial:
bounds: wall 600 s · cmd 120 s · excerpt 20 · config: .claude/war/config.json (section present) · overrides: none · trial tier: inherit/session (default)
tokens: n/a · wall: 12 min (source: sum of the rows)
escape-guard: clean
budget-check: not asked (below threshold)

- TRIAL-1 · fact · does hook text reach an agent that a workflow started? · settles: the hook channel of PIN-3 · bound: wall 600 s · cmd 120 s · base: b5f58814d982caa33f26cd2f811337a3fc22c696 · sandbox: `<scratchpad>/trial-1` · guard: snapshot 0 / baseline 0 · cap: enforced · result: infra-failed — the CLI sign-in was expired · removed: `<scratchpad>/trial-1` · wall: 5 s
- TRIAL-2 · pair · how does added work enter a running phase? · brief: the operator adds work to a task while the phase runs, it must be done in this phase, and the engine has no file access · criteria: C1 works at any moment before the read, C2 the engine can prove what happened, C3 no agent can take it for a conflict or a verdict, C4 cost in code and prompt text, C5 later tasks build on it · candidates: A a late fix at the end of the phase, B a hook that hands the note to running agents, C a hook plus a late fix (the operator's own third candidate), D a late fix before each later wave and once more at the end · scores: A yes/yes/yes/low/no, B no/no/no/high/yes, C and D not scored (both came from the operator's reply) · chosen: D (user) Q3, "Leave the hook out" · rejected: A, because later tasks never build on the change. B, because it gives no proof. C, because the hook is in time for 14 % of the window and adds its parts for that share alone · grafts: C5 of B, by a late fix before each later wave · if wrong: a worker that already runs builds on the old state · caught by: the late fix and its audit
- TRIAL-3 · fact · can the engine run a late fix between two waves, so that a later task builds on work added to a merged task? · settles: D of TRIAL-2 · bound: wall 600 s · cmd 120 s · base: b5f58814d982caa33f26cd2f811337a3fc22c696 · sandbox: `<scratchpad>/trial-3` · guard: snapshot 0 / baseline 0 · cap: enforced · result: infra-failed — three grouped test commands hit the command cap · removed: `<scratchpad>/trial-3` · wall: 158 s
- TRIAL-4 · fact · the one retry of TRIAL-3 · settles: D of TRIAL-2 · bound: wall 600 s · cmd 120 s · base: b5f58814d982caa33f26cd2f811337a3fc22c696 · sandbox: `<scratchpad>/trial-4` · guard: snapshot 0 / baseline 0 · cap: enforced · result: inconclusive — 2 of 34 test files hit the command cap · removed: `<scratchpad>/trial-4` · wall: 212 s
    ```
    command: node --test --test-reporter=tap <each test file that reads workflow-template.js>, eight at a time
    observed: prototype tests 6 of 6, at base 0 of 6
    observed: 31 files green, prompt-surface-budgets red (1 row), engine-1 and git-1 exit 124
    ```
- TRIAL-5 · fact · can the engine take all four kinds of note (ruling, change, stop, End state) at the reads of PIN-3 with a signature check, and break no other engine test? · settles: the read function of Task 2.1 · bound: wall 600 s · cmd 120 s · base: b5f58814d982caa33f26cd2f811337a3fc22c696 · sandbox: `<scratchpad>/trial-5` · guard: snapshot 0 / baseline 1, triaged as sibling-move (a fast-forward of `fix/2026-12-30-user-reported-bugs` in another worktree, and this session ran no ref command) · cap: enforced · result: inconclusive — 2 of 34 commands hit the command cap while other sessions loaded the computer · removed: `<scratchpad>/trial-5` · wall: 329 s
    ```
    command: node --test --test-reporter=tap <each test file that reads workflow-template.js>, four at a time
    observed: prototype tests 21 of 21, at base 0 of 21
    observed: assert-args-complete 73 of 73, stage-workflow 78 of 78, recovery 123 of 123
    observed: red as expected: interpolation census, prompt-text budget, handoff asks keys
    observed: git-1 (second half) and git-5 exit 124. Both pass in 104 s and 95 s without the cap
    ```
- TRIAL-6 · pair · where does a run leave its questions and its close report for another session? · brief: another session reads the state without attaching to the run, `/war` and `/zero-in` both write it, the engine has no file access, and no run resumes from it · criteria: one read with no WAR code, a failed write never misleads, one shape for both skills, little new machinery, keeps the history · candidates: A `status.json` in the run folder, replaced whole, B an append-only event log, C new fields in the run manifest · scores: A 2/2/2/1/1, B 0/2/2/1/2, C 1/0/1/2/2 · chosen: A (user) Q11 · rejected: B, because a reader must combine all lines. C, because the Lead writes the manifest by hand and `/zero-in` has none · grafts: the shown and answered times of each question from B, the run id from C · if wrong: a dead session leaves the state "running" · caught by: the time of the last update in the file
- TRIAL-7 · sweep · first draft of the checks · base: b5f58814d982caa33f26cd2f811337a3fc22c696 · sandbox: `<scratchpad>/trial-7` · bound: wall 600 s · cmd 120 s · cap: enforced · guard: snapshot 0 / baseline 0 · 18 checks · parse ok · exit 1 · token no · red. The checks of End states 7 and 8 passed on one match in any file, so each file now has its own run · removed: `<scratchpad>/trial-7` · wall: 4 s
- TRIAL-8 · sweep · after the review of the phase split · base: b5f58814d982caa33f26cd2f811337a3fc22c696 · sandbox: `<scratchpad>/trial-8` · bound: wall 600 s · cmd 120 s · cap: enforced · guard: snapshot 0 / baseline 0 · E1 to E17 and E19 · parse ok · exit 1 · token no · red · removed: `<scratchpad>/trial-8` · wall: 4 s
- TRIAL-9 · sweep · after the change to a minor release (PIN-15) · base: b5f58814d982caa33f26cd2f811337a3fc22c696 · sandbox: `<scratchpad>/trial-9` · bound: wall 600 s · cmd 120 s · cap: enforced · guard: snapshot 0 / baseline 0 · E1 to E15 · parse ok · exit 1 · token no · red (the test file does not exist) · E16 and E17 · parse ok · exit 1 · token no · red (no test has the prefix) · E19 · parse ok · exit 1 · token no · red (0.21.48 on both sides) · E18 gate not run · reach: E1, E2 and E10 → Task 1.1 · E3, E4, E7, E8 and E9 → 2.1 · E5, E6 and E15 → 3.1 · E12 → 4.1 · E13 and E14 → 5.1 · E16 → 6.1 · E11 → 6.2 · E17 → 6.3 · E19 → 7.1 · removed: `<scratchpad>/trial-9` · wall: 4 s

## Context — the gap / problem

A `/war` phase takes no operator input while it runs. A question waits until the phase ends, and a correction becomes a later phase.

**How long questions wait.** The operator's Mac holds 83 phase runs since 2026-10-15 (verified: run journals and final state files, read by script on 2026-12-30 at b5f58814). 21 of them raised asks: 147 ask rows with repeats, 49 distinct (verified: same). An ask waited 74 minutes at the median before the phase ended, and 171 minutes at the 90th percentile (verified: same).

**What a late answer costs.** In the public PR Mark-lichman/HabitCrafts#384, 3 of 6 phases came from rulings (verified: PR body, read 2026-12-30). In run `d55cb744`, 3 of 4 phases did (verified: issue #2943 (2026-11-29)).

**No operator message reaches a running agent.** 324 workflow agents received 651 queued messages in that time, and every one was a task notification (verified: agent transcripts, read by script on 2026-12-30 at b5f58814). The workflows page of the Claude Code docs lists "No mid-run user input" (verified: docs page, read 2026-12-30). Release 2.1.333 fixed messages to a running workflow agent, and the docs do not describe them (verified: Claude Code changelog and docs, read 2026-12-30).

**Results are visible during the run.** Of 73 unfinished runs, 68 still hold finished results in `journal.jsonl`, so the journal is written while the run goes on (verified: run folders, read by script on 2026-12-30 at b5f58814). In 180 journals from 2026-09-12 to 2026-12-16, the fields `type`, `agentId`, `label` and `result` never changed, and four other fields appeared (verified: same). The Workflow launch prints the transcript folder and the run id at once (verified: launch envelopes in the same transcripts).

**Hook text does reach agents, but late.** Since 2026-11-08 it reached 865 agents at `SubagentStart`. It arrived 133 times at `PostToolUse`, 46 of those in worker seats, and each agent had more turns after it (verified: agent transcripts, read by script on 2026-12-30 at b5f58814). A worker runs for 5 minutes at the median, inside a phase of 43 minutes (verified: same). From a task's start to the next read, a hook is in time for 14 % of the window (verified: same).

**The phase has points where a note can enter.** 35 of 186 tasks started after the first merge of their phase (verified: run journals, read by script on 2026-12-30 at b5f58814). From the last merge to the last gate-audit return, the median was 3.3 minutes in 43 phases (verified: same). The engine has no file access, and the helper seat can read a file with `git diff --no-index /dev/null <file>` (verified: `hooks/validate-auditor-git.sh`, run at b5f58814). The late-fix pass already fixes merged code in the running phase, with an audit (verified: `lateFixPass` in `skills/war/assets/workflow-template.js` at b5f58814).

**A worker can reach the run folder through Bash.** The scope hook denies a worker's Write into it with exit 2, and only warns on a shell append (verified: `hooks/validate-worktree-scope.sh`, run at b5f58814). In 6,952 past worker commands, 12 named a run folder and none looked like a write (verified: agent transcripts, read by script on 2026-12-30 at b5f58814).

**Background sessions are blind.** A `/zero-in` run in a background session leaves its questions and its report where only that session sees them (verified: issue #2942 (2026-11-23)).

**Performance findings rarely lead to a fix.** The performance lens is one line on the auditor card (verified: `agents/war-auditor.md` § Review through your lens at b5f58814). 48 performance seats in 31 phases raised 42 findings: 1 Major, 9 Minor and 32 Nit (verified: run journals, read by script on 2026-12-30 at b5f58814). 30 of the 42 were notes, and 23 of those notes named no fix (verified: same). The auditor cannot run a profiler: its guard denies `node --cpu-prof x.mjs` with exit 2, and a worker's Bash passes (verified: `hooks/validate-auditor-git.sh`, run at b5f58814).

**How often a performance auditor sits.** 37 of 187 tasks in 84 started runs since 2026-10-15 had one (verified: run journals, read by script on 2026-12-30 at b5f58814). The default policy lets the Lead choose the seats of each task (verified: `rosterPolicy` in `skills/war/assets/war-config.mjs` at b5f58814).

**The method the operator wants.** A video that the operator named shows it: make a flame graph, rank the widest bars with their measured cost, give each to its own agent, and measure before and after (verified: Instagram reel DhXoWX1zO_m, 0:48 to 1:13, watched 2026-12-30). A test on identical code showed a false gain above 3 % in 2 of 20 trials, and in 6 of 20 under load. Above 10 % it was 0 and 2 of 20 (verified: timing probe on 2026-12-30 at b5f58814).

## Pivotal constraints

- The engine runs in a sandbox with no file, shell or timer access. A helper relays each read.
- The operator owns End states, waivers and rulings. A note never waives a finding (PIN-6).
- Git stays the only source for a restart (ADR 0008).
- Engine prompt text has 11 bytes left under its budget at b5f58814. `agents/war-worker.md` has 1 byte left and `agents/war-auditor.md` has 167 (verified: `prompt-surface-budgets.test.mjs` and `wc -c` at b5f58814). Each raise needs a cited ADR 0042 reason.
- PRs #2952 and #2953 edit many of the same files, so the run starts after both merge. The prototype of TRIAL-5 applies on top of both, with the same three red rows (verified: merged clone on 2026-12-30).
- This repository is public. No artifact of this plan names a private project or quotes a private ask.

**Critical path** — each End state, back to the base:

- End state 1 ← T1.1 (bottleneck: T1.1, because every note, receipt and status row goes through its script)
- End state 2 ← T1.1
- End state 3 ← T2.1 ← T1.1
- End state 4 ← T2.1 ← T1.1
- End state 5 ← T3.1 ← T2.1 ← T1.1
- End state 6 ← T3.1 ← T2.1 ← T1.1
- End state 7 ← T2.1 ← T1.1
- End state 8 ← T2.1 ← T1.1
- End state 9 ← T2.1, and it holds again at T3.1, T4.1 and T5.1
- End state 10 ← T1.1
- End state 11 ← T6.2 ← T1.1
- End state 12 ← T4.1 ← T1.2
- End state 13 ← T5.1 ← T4.1
- End state 14 ← T5.1 ← T4.1
- End state 15 ← T3.1 ← T2.1
- End state 16 ← T6.1 ← T3.1 ← T2.1 ← T1.1
- End state 17 ← T6.3 ← T6.1
- End state 18: the gate, no owning task
- End state 19 ← T7.1
- The backstop rows: no owning task, the first real run after the release

## Resolved design tree

Words used below: the *note script* is `skills/war/assets/steer.mjs`. A *note* is one signed row in the notes file of a phase launch. The *watcher* is the note script's `watch` command. A *hot spot* is one of the widest bars of a flame graph.

| # | Decision | Resolution | Source | Landing class |
|---|----------|------------|--------|---------------|
| D1 | Show a question early | the Lead starts the watcher in the background right after the launch. The watcher reads `journal.jsonl`, prints each new parked question when its audit agent ends, and exits, so the Lead wakes and starts it again. The engine does not change for this. | PIN-1 · (user) Q1 | slice (T1.1) |
| D2 | Never wait | the phase reads notes at fixed points and never waits for the operator. A ruling is *fix*, *file* or *drop*. The ask stays in `handoff.asks[]` with its ruling. | PIN-2 · (user) Q2 | guardrail |
| D3 | Added and narrowed work | enters as a late fix, before each later wave and once more after the last merge, before the End-state checks. A note for a task that has not started joins that task's text. No hook carries a note to an agent. | PIN-3 · (user) Q3, after TRIAL-2 | slice (T2.1) |
| D4 | Stop | works only before the task starts. The other tasks merge, the phase holds, and the Lead relaunches without the stopped task and its dependents. A later stop is refused. | PIN-4 · (user) Q4 | slice (T3.1) |
| D5 | Forging | each launch makes a random run key. The note script signs each note, and the engine refuses a mismatch. The key sits in a file in the run folder, an accepted residual. The Checkpoint lists every note with its text and receipt. | PIN-5 · (user) Q5 | guardrail |
| D6 | What a note never does | it never waives a finding, and it never tells an auditor what to conclude. It may change an End state in the running phase, after the Lead changes the plan. | PIN-6 · (user) Q6 | guardrail |
| D7 | Hot spot that existed before | WAR fixes it in the same phase and never holds the phase on it. A slowdown that the task itself adds keeps today's rules. | PIN-7 · (user) Q7 | guardrail |
| D8 | Severity of a hot spot | the size of the measured gain sets it: 25 % of the measured time or more is Major, 10 % to 25 % is Minor, less is no finding. A Major hot spot requests a fix for at most 2 rounds, then becomes a follow-up issue and the task merges. | PIN-8 · (user), "Have reasonable time gains route to fix request severity appropriately. Don't block perpetually". The numbers are [assumed: 25 %, 10 % and 2 rounds — if wrong: too many or too few fix requests], confirmed at read-back 1 | slice (T5.1) |
| D9 | Who makes the flame graph | the worker, through a prompt clause that exists only when the task's roster has a performance auditor. A separate agent under the same condition is allowed. | PIN-9 · (user) Q8 | slice (T4.1) |
| D10 | A late note | an expired note moves on by itself: a small task in the next phase, or one small dispatch after the land of the final phase. A late End-state change, and a final-phase note too large for that dispatch, go back to the operator. | PIN-10 · (user) Q9 | slice (T6.1) |
| D11 | The journal is not documented | the watcher proves at the start that it can read the first lines. If it cannot, WAR warns at once and the phase runs on. The phase report lists each question that was not shown. | PIN-11 · (user) Q10 | slice (T6.1) |
| D12 | Status for other sessions | one `status.json` per run in the run folder, replaced whole. No run resumes from it. | PIN-12 · (user) Q11, after TRIAL-6 | slice (T1.1) |
| D13 | An answer from another session | counts when it quotes the operator's exact words and names the question id and the source session. It answers one open question. It never approves a permission, a merge or a push elsewhere. | PIN-13 · (user) Q12 | slice (T1.1), slice (T6.2) |
| D14 | Purpose and floor | as written in Commander's Intent | PIN-14 · (user) Q13 | guardrail |
| D15 | Order of the plan change for an End state | the Lead commits the plan change first, in a detached worktree, from the last note's plan commit. A local ref keeps the commit, and nothing is pushed while the phase runs, because a push during the land gives a false hold. The Checkpoint applies and pushes it before the next launch. | (verified: engine probe with scripted git replies at b5f58814) | slice (T6.1) |
| D16 | When a receipt says applied | only after the work merged, or for *file* and *drop* after the engine recorded the ruling. A note that joined a task's text is applied when that task merges. | (verified: engine probe at b5f58814: an early receipt reads applied for lost work) | slice (T2.1) |
| D17 | Budget of a note | a note's late fix has its own 2 rounds and never charges the origin task. Its commit carries `Late-Fix: <task>:0` and `Operator-Note: <id>`. If it fails its audits, the note expires with no hold. | [assumed: 2 rounds — if wrong: a good note expires too early], confirmed (user) at read-back 1 | slice (T2.1) |
| D18 | Evidence after an early late fix | the integrated-tip gate and its seat also run when a late fix merged before the evidence step, and the seat's list names the fixed task | (verified: engine probe at b5f58814: without it the fixed task has no judge that can hold) | slice (T2.1) |
| D19 | Measuring a gain | runs before and after are interleaved, and the gain is larger than the spread of the runs. A change with no gain is reverted and recorded as a note. The full panel judges a performance fix. | (verified: timing probe and engine probe at b5f58814) | slice (T5.1) |
| D20 | When a hot spot is raised | only in the first audit round of a task, so the next-widest bar never starts a new block | (verified: engine probe at b5f58814: one seat used all 6 absorb rounds) | slice (T5.1) |
| D21 | Defaults for notes | under `--afk` only the operator's own words create a note. A note is at most 2,000 characters, and open notes are at most 8,000 in total. Added work fits in one commit. | [assumed: these limits — if wrong: a useful note is refused with its reason], confirmed (user) at read-back 1 | slice (T1.1) |
| D22 | The form of a flame graph | text: folded stacks plus a ranked list, because agents read text. A free viewer such as speedscope draws the folded file. | [assumed: no picture — if wrong: a small SVG writer in `flame.mjs`], confirmed (user) at read-back 1 | slice (T1.2) |
| D23 | Which command makes it | `run.profile` when it is set. Else the worker uses the profiler that the language already has, and never installs one. | [assumed: on by default — if wrong: a few minutes per task with a performance auditor], confirmed (user) at read-back 1 | slice (T4.1) |
| D24 | `/snipe` and `/zero-in` | `/snipe` never makes a flame graph, because it can review a stranger's pull request and would run that code. `/zero-in` gets none in this plan. | (verified: `skills/snipe/SKILL.md` accepts a PR at b5f58814) | non-goal |
| D25 | The brief of a background launch | counts as the operator's invocation when the operator asked for the launch, and it quotes the request | [assumed: as today — if wrong: a launched run refuses its own brief], confirmed (user) at read-back 1 | slice (T6.2) |
| D26 | Start | the run starts after PRs #2952 and #2953 merge | [assumed: both merge — if wrong: rebase conflicts in the engine and in SKILL.md], confirmed (user) at read-back 1 | context |
| D27 | Version | the release is the next free minor version, with patch 0, because steering is a large new feature | PIN-15 · (user), "steering mid run is a big new feature, so it gets +v0.1.0" | end-state |
| D28 | Early late fixes | a late-fix pass before a later wave drains only the rows that came from notes. PR #2952 queues other rows before the first wave, and those wait for the pass at the end. | (verified: diff of PR #2952, read 2026-12-30) | slice (T2.1) |
| D29 | Proof of "same prompts" | the test compares with the engine source at the merge base, because a compare of the new engine with itself passed with an extra line in every audit prompt | (verified: probe in a clone at b5f58814) | slice (T2.1) |
| D30 | Phases and tasks | seven phases and ten tasks, as in Build order | (user) Q14, read-back 2, "Yes, write the plan" | context |

## Assumptions ledger

| ID | Assumption | Basis | Blast radius if wrong | Check |
|----|-----------|-------|----------------------|-------|
| A1 | the journal keeps the fields `type`, `agentId`, `label` and `result` | 180 journals, no change in three months | questions wait until the phase ends, as today, with a warning | End state 2, and the backstop row on the first real run |
| A2 | the engine takes every kind of note at the reads of D3 and breaks no other engine test | TRIAL-4 and TRIAL-5, both inconclusive on the command cap. The capped files passed without it | Phase 2 or 3 needs another place for the read | the repository gate at the Phase 2 and Phase 3 tips |
| A3 | the helper copies a notes file without an error, or the signature catches the error | the prototype's signed rows with quotes, accents, emoji and backslashes matched, but its helper replies were scripted | a note is refused, and the operator sees the reason | End state 8, and the backstop row on the helper's copy |
| A4 | the thresholds 25 %, 10 % and 2 rounds fit real tasks | the noise probe supports the 10 % floor only | too many or too few fix requests | the backstop row on the first flame graph |
| A5 | a worker's flame graph covers the code that the task changed | the coverage line shows which changed files the run reached | a hot spot stays hidden. NOTHING catches an input that is not realistic | End state 12 for the coverage line |
| A6 | a background `/zero-in` session wakes when another session sends it a message | the harness documents cross-session messages. Not tried with `/zero-in` | the operator opens the session, as today | the backstop row on the first background run |
| A7 | prompt text for the reads, the flame graph clause and the hot spot rule needs a budget raise with a cited reason | 11 bytes are free at b5f58814 | the prompt-budget test stays red | `prompt-surface-budgets.test.mjs` in the gate |

**Drift-guard coverage** — each machine-source fact a touched doc restates, and its guard, de-mirror or defer:

| Fact | Source | Choice | Owner |
|---|---|---|---|
| the rules that park a question | `intakeFloor` in `workflow-template.js` | guard: `steer-watch` runs both copies over the same fixtures | Task 1.1 |
| the note fields and the signature | `steer.mjs` | guard: `note-key` signs with the script and checks with the engine | Task 2.1 |
| `run.profile` | the validator in `war-config.mjs` | guard: a row in `war-config.test.mjs` | Task 4.1 |
| the new member of `DEMOTE_REASONS` | `land-decision.mjs` | guard: the mirror-registry row, docs point at the export | Task 5.1 |
| the severity thresholds and the round limit | the constants in `workflow-template.js` | de-mirror: the card and the docs name the constants, `flame-graph.md` alone states the numbers under a guard row | Task 5.1 |
| the handoff key for notes | the handoff block in `workflow-template.js` | guard: test D37a reads the "Clean handoff" list in `GLOSSARY.md` | Task 2.1 |
| version slots | `.claude-plugin/plugin.json` | guard: `version-slots.test.mjs` | Task 7.1 |

## Non-goals / deferred

- A hook that carries a note to a running agent (PIN-3).
- A stop for a task that already started (PIN-4).
- A phase that waits for an answer (PIN-2).
- A message to a running workflow agent. The docs do not describe it.
- New End states during a phase. A note changes one that the phase already claims.
- Flame graphs in `/snipe` and `/zero-in` (D24), and memory profiles.
- The fixes for issues #2941, #2944, #2948, #2949 and #2655, and the `git grep` guard rule.
- The slow row inserts in the memory index that the test flame graph showed. This is a separate small change.

## New domain terms · Recommended ADRs

- Terms for `GLOSSARY.md`: **operator note**, **note receipt**, **run key**, **watcher**, **run status file**, **flame graph**, **hot spot**.
- One new ADR, next free number: operator notes enter a running phase at fixed reads, never through a hook, and never waive a finding.
- Living updates in place (ADR 0063): ADR 0013 for `ruling` on an ask and for the hot spot route, ADR 0049 for the full panel on a performance fix, ADR 0060 for the run key as a named exception.

## Commander's Intent

- **Purpose:** the operator can correct a `/war` phase while it runs, so a question or a correction no longer costs an extra phase. The performance auditor finds the largest speed gains, and WAR fixes them.
- **Method:** a script reads the journal and shows each question at once. The operator's words become signed notes in a file. A helper reads that file at fixed points of the phase, and the engine applies each note through the paths that a late fix and a ruling already use. Every note ends with a receipt. The worker makes a flame graph only when a performance auditor is assigned, and the measured gain decides how hard a finding pushes.
- **Mechanism latitude:** these are the implementer's choice: the names and formats of the new files, the commands of the note script, the signing method, the way the watcher restarts, the profiler, and whether the worker or a separate agent makes the flame graph. Substituting any of these mechanisms while the End states and binding guardrails hold is not a plan deviation and warrants no issue.
- **Binding guardrails:**
  - A note never waives a finding and never tells an auditor what to conclude (PIN-6).
  - The phase never waits for the operator (PIN-2).
  - A note counts only with a valid signature (PIN-5).
  - Each note gets a receipt, and the receipt says applied only after the merge.
  - Without a note, the phase sends the same prompts as before.
  - Auditors stay read-only (ADR 0002).
  - A hot spot never holds a phase (PIN-7, PIN-8).
  - Git stays the only source for a restart, never the status file (ADR 0008).
  - The operator confirmed these eight rules as the floor (PIN-14).
- **End state:**
  1. A question that an audit agent raises reaches the operator while the phase runs. The watcher prints each parked question once, by the same rules that the engine uses to park it. · check: `a=$(node --test --test-reporter=tap --test-name-pattern='^steer-watch: ' skills/war/assets/steer.test.mjs) && printf '%s\n' "$a" | grep -qE '^ *ok [0-9]+ - steer-watch: ' && echo PASS-E1` · red at base: TRIAL-9
  2. If the watcher cannot read the first journal lines, it says so at the start and the phase runs on. The close report lists each question that was not shown. · check: `a=$(node --test --test-reporter=tap --test-name-pattern='^steer-start: ' skills/war/assets/steer.test.mjs) && printf '%s\n' "$a" | grep -qE '^ *ok [0-9]+ - steer-start: ' && echo PASS-E2` · red at base: TRIAL-9
  3. A ruling that arrives during the phase changes the same phase: *fix* lands there, *file* makes a follow-up with the operator's words, *drop* is recorded. `handoff.asks[]` carries the ruling. · check: `a=$(node --test --test-reporter=tap --test-name-pattern='^steering-ruling: ' skills/war/assets/workflow-template.steering-1.test.mjs) && printf '%s\n' "$a" | grep -qE '^ *ok [0-9]+ - steering-ruling: ' && echo PASS-E3` · red at base: TRIAL-9
  4. Added or narrowed work lands in the same phase, before each later wave and once more before the End-state checks. A note for a task that has not started joins its text. · check: `a=$(node --test --test-reporter=tap --test-name-pattern='^steering-change: ' skills/war/assets/workflow-template.steering-1.test.mjs) && printf '%s\n' "$a" | grep -qE '^ *ok [0-9]+ - steering-change: ' && echo PASS-E4` · red at base: TRIAL-9
  5. A stop note keeps a task from starting. The other tasks merge and the phase holds. A stop for a started task is refused. · check: `a=$(node --test --test-reporter=tap --test-name-pattern='^steering-stop: ' skills/war/assets/workflow-template.steering-2.test.mjs) && printf '%s\n' "$a" | grep -qE '^ *ok [0-9]+ - steering-stop: ' && echo PASS-E5` · red at base: TRIAL-9
  6. Every later prompt, check and handoff row of the same phase uses a changed End state. A change that drops the check is refused. · check: `a=$(node --test --test-reporter=tap --test-name-pattern='^steering-endstate: ' skills/war/assets/workflow-template.steering-2.test.mjs) && printf '%s\n' "$a" | grep -qE '^ *ok [0-9]+ - steering-endstate: ' && echo PASS-E6` · red at base: TRIAL-9
  7. Every note ends with exactly one receipt: applied only after the merge, refused, or expired. The close command fails while a note has no ending, or while an expired note names no next task or dispatch. · check: `a=$(node --test --test-reporter=tap --test-name-pattern='^note-receipt: ' skills/war/assets/steer.test.mjs) && printf '%s\n' "$a" | grep -qE '^ *ok [0-9]+ - note-receipt: ' && b=$(node --test --test-reporter=tap --test-name-pattern='^note-receipt: ' skills/war/assets/workflow-template.steering-1.test.mjs) && printf '%s\n' "$b" | grep -qE '^ *ok [0-9]+ - note-receipt: ' && echo PASS-E7` · red at base: TRIAL-9
  8. Only signed notes count. A wrong signature, a missing signature and a launch with a notes file and no key are refused. · check: `a=$(node --test --test-reporter=tap --test-name-pattern='^note-key: ' skills/war/assets/steer.test.mjs) && printf '%s\n' "$a" | grep -qE '^ *ok [0-9]+ - note-key: ' && b=$(node --test --test-reporter=tap --test-name-pattern='^note-key: ' skills/war/assets/workflow-template.steering-1.test.mjs) && printf '%s\n' "$b" | grep -qE '^ *ok [0-9]+ - note-key: ' && c=$(node --test --test-reporter=tap --test-name-pattern='^note-key: ' skills/war/assets/assert-args-complete.test.mjs) && printf '%s\n' "$c" | grep -qE '^ *ok [0-9]+ - note-key: ' && echo PASS-E8` · red at base: TRIAL-9
  9. With no notes file and no performance auditor, the engine sends the same prompts in the same order as the engine at the merge base. · check: `a=$(WAR_PROMPT_BASE=$(git merge-base origin/master HEAD) node --test --test-reporter=tap --test-name-pattern='^steering-off: ' skills/war/assets/workflow-template.steering-1.test.mjs) && printf '%s\n' "$a" | grep -qE '^ *ok [0-9]+ - steering-off: ' && echo PASS-E9` · red at base: TRIAL-9
  10. Each run keeps one `status.json`, replaced whole, with its state, questions, answers, receipts and close report. An answer from another session counts only with the operator's exact words and the question id. · check: `a=$(node --test --test-reporter=tap --test-name-pattern='^run-status: ' skills/war/assets/steer.test.mjs) && printf '%s\n' "$a" | grep -qE '^ *ok [0-9]+ - run-status: ' && echo PASS-E10` · red at base: TRIAL-9
  11. `/zero-in` documents a background launch, leaves its questions and close report in `status.json`, and resumes after an answer with the round count that the file holds. · check: `a=$(node --test --test-reporter=tap --test-name-pattern='^zero-in-status: ' skills/zero-in/assets/zero-in-steering.test.mjs) && printf '%s\n' "$a" | grep -qE '^ *ok [0-9]+ - zero-in-status: ' && echo PASS-E11` · red at base: TRIAL-9
  12. If a task's roster has a performance auditor, its worker makes a flame graph with a ranked list and a coverage line, and that auditor reads it. Without one, no prompt asks for it. · check: `a=$(node --test --test-reporter=tap --test-name-pattern='^flame-clause: ' skills/war/assets/workflow-template.flame-1.test.mjs) && printf '%s\n' "$a" | grep -qE '^ *ok [0-9]+ - flame-clause: ' && echo PASS-E12` · red at base: TRIAL-9
  13. The measured gain of a hot spot sets its severity (D8). It blocks at most 2 fix rounds, then becomes a follow-up, and the phase never holds on it. · check: `a=$(node --test --test-reporter=tap --test-name-pattern='^flame-severity: ' skills/war/assets/workflow-template.flame-2.test.mjs) && printf '%s\n' "$a" | grep -qE '^ *ok [0-9]+ - flame-severity: ' && echo PASS-E13` · red at base: TRIAL-9
  14. A performance fix carries its numbers from before and after in the commit body, is reverted without a gain, and is judged by the full panel. · check: `a=$(node --test --test-reporter=tap --test-name-pattern='^flame-gain: ' skills/war/assets/workflow-template.flame-2.test.mjs) && printf '%s\n' "$a" | grep -qE '^ *ok [0-9]+ - flame-gain: ' && echo PASS-E14` · red at base: TRIAL-9
  15. A note never removes a finding, never lowers its severity, and never tells a seat how to judge. With each kind of note, the scripted findings and verdicts stay the same. · check: `a=$(node --test --test-reporter=tap --test-name-pattern='^steering-fence: ' skills/war/assets/workflow-template.steering-2.test.mjs) && printf '%s\n' "$a" | grep -qE '^ *ok [0-9]+ - steering-fence: ' && echo PASS-E15` · red at base: TRIAL-9
  16. The Lead's steps start the watcher at every launch, pass the notes file and the key, push an End-state change before the next launch, leave a stopped task out of a relaunch, list every receipt at the Checkpoint, and move an expired note on. · check: `a=$(node --test --test-reporter=tap --test-name-pattern='^steering-lead: ' skills/war/assets/skill-doc-contracts.test.mjs) && printf '%s\n' "$a" | grep -qE '^ *ok [0-9]+ - steering-lead: ' && echo PASS-E16` · red at base: TRIAL-9
  17. No live document says that a running phase takes no operator input. · check: `a=$(node --test --test-reporter=tap --test-name-pattern='^steering-docs: ' skills/war/assets/doc-semantics.test.mjs) && printf '%s\n' "$a" | grep -qE '^ *ok [0-9]+ - steering-docs: ' && echo PASS-E17` · red at base: TRIAL-9
  18. The repository gate is green · gate: `node skills/war/assets/repo-gate.mjs` · red at base: n/a
  19. The four version slots move together to the next minor version above the version on the landing branch, with patch 0 (PIN-15) · check: `node --test skills/war/assets/version-slots.test.mjs >/dev/null && b=$(git show origin/master:.claude-plugin/plugin.json | node -p "JSON.parse(require('fs').readFileSync(0,'utf8')).version") && node -e "process.exit(((a,c)=>a[0]===c[0]&&a[1]===c[1]+1&&a[2]===0?0:1)(require('./.claude-plugin/plugin.json').version.split('.').map(Number),process.argv[1].split('.').map(Number)))" "$b" && echo PASS-E19` · red at base: TRIAL-9

## Build order (for /war)

Phase 1 (two scripts) → Phase 2 (notes in the engine) → Phase 3 (stop and End state) → Phase 4 (flame graph) → Phase 5 (hot spots) → Phase 6 (Lead steps and documents) → Phase 7 (release). Phases 2 to 5 each hold one task, because all four edit `workflow-template.js`. Phase 1 lands first, because Tasks 2.1 and 3.1 may still correct the fields that `steer.mjs` signs. In Phase 6, Task 6.3 waits for Task 6.1, because its README link needs `steering.md`.

End states per phase: Phase 1 claims 1, 2 and 10. Phase 2 claims 3, 4, 7, 8 and 9. Phase 3 claims 5, 6, 9 and 15. Phase 4 claims 9 and 12. Phase 5 claims 9, 13 and 14. Phase 6 claims 11, 16 and 17. Phase 7 claims 18 and 19.

Start after PRs #2952 and #2953 merge. Then measure the free prompt text again, because the numbers in Part 1 are from b5f58814.

Audit rosters (the Lead picks each seat's rung at decompose, ADR 0056): the engine tasks 2.1, 3.1, 4.1 and 5.1 take `correctness` and `cascading-impact` on the high rung (opus) plus `test-fidelity` on the low rung. Task 1.1 takes `correctness` and `security` on the high rung, because it signs notes and writes shared files. Task 1.2 takes `correctness` on the low rung. The document tasks 6.1, 6.2, 6.3 and 7.1 take `plan-faithfulness` on the low rung (sonnet).

The PR body carries `Closes #2942` and `Refs #2943`, because this plan covers only item 2 of #2943.

## Phase 1 — The two scripts

Both scripts are new files with no caller yet, so the plugin behaves as before after this phase.

### Task 1.1: The note script
- Files: `skills/war/assets/steer.mjs`, `skills/war/assets/steer.test.mjs`
- Plan slice: build `steer.mjs`, one Node script with no dependency (PIN-1, PIN-12, PIN-13). It owns every write to the notes file and to `status.json`. The commands below are the working names.
  - *init* makes a random run key and the notes file for one phase launch, and prints the values that the launch passes to the engine.
  - *watch* reads `journal.jsonl` from the transcript folder of the launch. It prints each parked question that it has not printed yet, writes the question into `status.json`, and exits, so the Lead wakes. It parks a question by the rules of `intakeFloor` in `workflow-template.js` (`disposition: 'ask'`, and the reroutes that end in `ask`). It skips a last line that is not complete yet. At the start it proves within a short limit that it can read the first journal line. If it cannot, it prints a warning and exits with its own code.
  - *note* writes one signed note of a kind: ruling (*fix*, *file* or *drop*), change, stop or End state. It takes the text from a file, never from the command line. It refuses a note over 2,000 characters, open notes over 8,000 characters in total, a ruling on an ask that is not open, and a ruling on a seat-conflict ask. An End-state note carries the old and the new item text, both read out of the plan at two commits, and the plan commit.
  - *answer* records an answer to one open question. An answer from another session needs the operator's exact words, the question id and the source session. If one is missing, the question stays open.
  - *receipts* merges the engine's receipts into the notes file and `status.json`. Before it calls a note expired, it looks for a commit with the trailer `Operator-Note: <id>`.
  - *close* writes the close report into `status.json` and lists each question that was not shown. It exits 1 while a note has no ending, while an expired note names no next task or dispatch, or while the plan on `origin/<working>` lacks the text of an applied End-state note.
  - *status* prints the state of each run that `git worktree list` can reach.
  Each write goes to a temporary file first and then replaces the target. New paths in the run folder stay short, because Windows limits a path to 260 characters. The signature covers every field of a note, the End-state fields included, plus the id of the phase launch. `status.json` holds the round count of a `/zero-in` run. The tests use recorded journal shapes. One test compiles the `intakeFloor` slice out of `workflow-template.js` and runs both copies over the same fixtures, so this mirror ships with its guard. Name the tests with the prefixes `steer-watch: `, `steer-start: `, `note-receipt: `, `note-key: ` and `run-status: `.
- Done when: `out=$(node --test --test-reporter=tap skills/war/assets/steer.test.mjs) && printf '%s\n' "$out" | grep -qE '^ *ok [0-9]+ - steer-watch: ' && echo PASS-T1.1`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

### Task 1.2: The flame graph script
- Files: `skills/war/assets/flame.mjs`, `skills/war/assets/flame.test.mjs`
- Plan slice: build `flame.mjs`. It reads a V8 `.cpuprofile`, or a file that already holds folded stacks (one `a;b;c <ms>` line per stack). It writes the folded file and a ranked list of the widest bars. The first line of the list names the profiled commit. Each row has the share, the time in milliseconds and a path relative to the repository. The last line is the coverage line: the changed files that the run reached. Idle time and time inside child processes stay visible as their own rows, because a test that only starts processes shows nothing else. Name the tests with the prefix `flame-fold: `.
- Done when: `out=$(node --test --test-reporter=tap skills/war/assets/flame.test.mjs) && printf '%s\n' "$out" | grep -qE '^ *ok [0-9]+ - flame-fold: ' && echo PASS-T1.2`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

## Phase 2 — The engine reads notes

No Lead step passes a notes file before Phase 6, so a normal run sends the same prompts as before.

### Task 2.1: Rulings, changes and receipts in the engine
- Files: `skills/war/assets/workflow-template.js`, `skills/war/assets/workflow-template.steering-1.test.mjs`, `skills/war/assets/workflow-template.engine-1.test.mjs`, `skills/war/assets/war-config.test.mjs`, `skills/war/assets/prompt-surface-budgets.test.mjs`, `skills/war/assets/skill-doc-contracts.test.mjs`, `skills/war/assets/assert-args-complete.mjs`, `skills/war/assets/assert-args-complete.test.mjs`, `skills/war/assets/steer.mjs`, `skills/war/assets/steer.test.mjs`, `agents/war-helper.md`, `agents/war-refiner.md`, `skills/war/references/schemas.md`, `skills/war/references/late-fix-pass.md`, `GLOSSARY.md`
- Plan slice: add the arguments `notesFile` and `noteKey` and one read function to `workflow-template.js` (PIN-3). A `war-helper` dispatch reads the file with `git diff --no-index`. The function runs before each later wave, and once more after the last merge and before the End-state checks. With no notes file, it returns before any dispatch.
  - *Arguments*: use `A.notesFile` where a prompt needs it, never a top-level constant. A constant that reaches a prompt makes the launch check require the key, and every normal launch is then refused. `assert-args-complete.mjs` refuses `notesFile` without `noteKey`.
  - *Signature*: the engine recomputes each signature. It refuses a mismatch, a missing signature, and every note when no key is set. The log line never prints the key.
  - *Ruling*: match a note to its ask by the content key. *fix* puts a row with the ask's `findingClass` on the queue that the late-fix pass or the sweep already drains. *file* calls `fileFollowUp` with the ruling in the reason and `barrier: 'trade-off'`. *drop* records a note in the report. The ask stays in `asks[]` with `ruling`.
  - *Change*: a note for a task that has not started joins its slice under one fixed line. That line says that the note changes the work and not how a seat judges. The same rule applies when a task that has not started owns the file. Each other change becomes a late fix through `lateFixPass`, with its own budget of 2 rounds and no charge to the origin task. Its commit carries `Late-Fix: <task>:0` and `Operator-Note: <id>`.
  - *Early pass*: a late-fix pass before a later wave drains only the rows that came from notes. Every other row waits for the pass at the end, as today.
  - *Evidence*: a late fix that merged before the evidence step also starts the integrated-tip gate and its seat. Its origin task joins the list of tasks that this seat judges. Two prompt sentences and one sentence in `war-refiner.md` say that a dep edge is the reason. The prompt sentences change only when such a late fix exists.
  - *Receipts*: declare them beside `carriedTasks`, outside the `try`, so each return carries `operatorNotes`. A note is applied only after its merge, else refused with a reason or expired. A note whose fix a seat escalates is refused.
  - *Same prompts*: the `steering-off: ` test compares every label and prompt with the engine source at the commit in `WAR_PROMPT_BASE`. It skips when that variable is not set.
  Add the handoff key to the "Clean handoff" list in `GLOSSARY.md` and to its test in the same commit. Three tests go red by design, and this task updates them: the interpolation census, the prompt-text budget and the pin on the asks keys. Raise the prompt budget with a `Budget-Raise: ADR-0042` trailer. Name the tests with the prefixes of End states 3, 4, 7, 8 and 9.
- Done when: `out=$(node --test --test-reporter=tap skills/war/assets/workflow-template.steering-1.test.mjs skills/war/assets/assert-args-complete.test.mjs) && printf '%s\n' "$out" | grep -qE '^ *ok [0-9]+ - steering-ruling: ' && echo PASS-T2.1`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

## Phase 3 — Stop a task, change an End state

### Task 3.1: Stop and End-state notes in the engine
- Files: `skills/war/assets/workflow-template.js`, `skills/war/assets/workflow-template.steering-2.test.mjs`, `skills/war/assets/workflow-template.engine-1.test.mjs`, `skills/war/assets/war-config.test.mjs`, `skills/war/assets/prompt-surface-budgets.test.mjs`, `skills/war/assets/skill-doc-contracts.test.mjs`, `skills/war/assets/steer.mjs`, `skills/war/assets/steer.test.mjs`, `skills/war/references/schemas.md`
- Plan slice: add two kinds of note to the read function of Task 2.1 (PIN-4, PIN-6).
  - *Stop*: before a task starts, the engine marks it with `operatorStop: <note id>` and no `escalate_reason`. Its dependents end `dep-failed`, the other tasks merge, and the phase holds. These rows never hold the late-fix pass. A stop for a started task is refused.
  - *End state*: when this phase claims the End state with the old text, the engine replaces the row, the claim text and the text in the threaded intent. Every later prompt, the End-state check and `handoff.endState` read the new text. The line `const intent = …` stays byte-identical, because `assert-args-complete.mjs` compiles it, so the new text lives in a second variable. The change removes the End state from the claims of tasks that started earlier. A change that drops the check or the tag is refused. The receipt shows the old and the new text and check. The line "End state n changed" uses its own argument on a relaunch, never `args.adjudications`.
  - *Fence*: a test sends each kind of note through scripted seats. It compares the findings, the severities and the verdicts with a run that has no note.
  Name the tests with the prefixes of End states 5, 6 and 15.
- Done when: `out=$(node --test --test-reporter=tap skills/war/assets/workflow-template.steering-2.test.mjs) && printf '%s\n' "$out" | grep -qE '^ *ok [0-9]+ - steering-stop: ' && echo PASS-T3.1`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

## Phase 4 — The flame graph

### Task 4.1: The worker makes it and the performance auditor reads it
- Files: `skills/war/assets/workflow-template.js`, `skills/war/assets/workflow-template.flame-1.test.mjs`, `skills/war/assets/workflow-template.engine-1.test.mjs`, `skills/war/assets/war-config.mjs`, `skills/war/assets/war-config.test.mjs`, `skills/war/assets/prompt-surface-budgets.test.mjs`, `skills/war/assets/skill-doc-contracts.test.mjs`, `skills/war/assets/reference-link-integrity.test.mjs`, `skills/_shared/doc-cli-consistency.test.mjs`, `skills/war/assets/flame.mjs`, `skills/war/assets/flame.test.mjs`, `agents/war-auditor.md`, `skills/war/references/flame-graph.md`, `skills/war/references/schemas.md`, `skills/war-room/SKILL.md`, `GLOSSARY.md`
- Plan slice: add the flame graph to the work step and the audit step (PIN-9).
  - *Worker clause*: when the task's roster has a performance auditor, the work prompt asks for one profile run at the end of the task, never in a fix round. The worker profiles the code path that its task changed. It uses `run.profile` when that key is set, else the profiler that the language already has, and it never installs one. It writes to `<worktree>/.war/profile/<sha>/` with `flame.mjs`. Git ignores this path.
  - *Auditor*: only the performance auditor gets the path. The rules sit in the new `flame-graph.md` behind a trigger pointer (ADR 0042), and the lens line on the card says "when your prompt names a profile path". If no graph exists, or if the coverage line misses the changed files, the seat says so and works as today. The engine logs that once.
  - *Setting*: `war-config.mjs` accepts `run.profile` as an optional string, and `/war-room` offers it.
  - *Tests*: no engine fixture has a performance auditor today, so add one fixture with it and one without it.
  A seat that joins later by auto-widening gets no flame graph. Name the tests with the prefix `flame-clause: `.
- Done when: `out=$(node --test --test-reporter=tap skills/war/assets/workflow-template.flame-1.test.mjs) && printf '%s\n' "$out" | grep -qE '^ *ok [0-9]+ - flame-clause: ' && echo PASS-T4.1`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

## Phase 5 — Hot spots

### Task 5.1: Severity by gain, the round limit and the proof of a gain
- Files: `skills/war/assets/workflow-template.js`, `skills/war/assets/workflow-template.flame-2.test.mjs`, `skills/war/assets/workflow-template.engine-1.test.mjs`, `skills/war/assets/workflow-template.prompt-size-1.test.mjs`, `skills/war/assets/land-decision.mjs`, `skills/war/assets/land-decision.test.mjs`, `skills/war/assets/war-config.test.mjs`, `skills/war/assets/prompt-surface-budgets.test.mjs`, `skills/war/assets/skill-doc-contracts.test.mjs`, `agents/war-auditor.md`, `skills/war/references/flame-graph.md`, `skills/war/references/schemas.md`, `skills/war/references/disposition-eligibility.md`, `skills/war/references/fix-round-doctrine.md`, `docs/adr/0013-commanders-intent-and-disposition-routing.md`, `docs/adr/0049-pin-transfer-and-proportional-re-audit.md`, `GLOSSARY.md`
- Plan slice: route a hot spot by its measured gain (PIN-7, PIN-8).
  - *Finding*: a hot spot carries `hotspot: { frame, share, ms }` and a concrete fix. Without a fix it is no finding. The engine accepts it only in the first audit round of a task. A rewrite with the same output is `absorb`. A new cache, new state or a new order is `ask`. A slowdown that the task adds keeps today's rules, Major included.
  - *Severity*: 25 % of the measured time or more is Major. 10 % to 25 % is Minor. Less is no finding.
  - *Limit*: a Major hot spot requests a fix for at most 2 fix rounds. Then the engine files it as a follow-up with its own demote reason, and the task merges. The reason joins `DEMOTE_REASONS` in `land-decision.mjs` and its mirror in the same commit. No hot spot holds a phase.
  - *Gain*: the fix commit carries the numbers from before and after, from interleaved runs. If the gain is not larger than the spread of the runs, the engine reverts the change and records a note. The full panel judges a performance fix, not the performance auditor alone.
  Change the card, the dispatched prompt and ADRs 0013 and 0049 in the same commit. Name the tests with the prefixes of End states 13 and 14.
- Done when: `out=$(node --test --test-reporter=tap skills/war/assets/workflow-template.flame-2.test.mjs skills/war/assets/land-decision.test.mjs) && printf '%s\n' "$out" | grep -qE '^ *ok [0-9]+ - flame-severity: ' && echo PASS-T5.1`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

## Phase 6 — The Lead's steps and the documents

The operator can use steering after this phase.

### Task 6.1: The Lead's steps
- Files: `skills/war/SKILL.md`, `skills/war/references/steering.md`, `skills/war/references/resume-and-recovery.md`, `skills/war/references/run-manifest.md`, `skills/war/references/file-followups.md`, `skills/war/references/disposition-eligibility.md`, `skills/war/references/late-defects.md`, `skills/war/assets/skill-doc-contracts.test.mjs`, `skills/war/assets/war-config.test.mjs`, `skills/war/assets/reference-link-integrity.test.mjs`, `skills/_shared/doc-cli-consistency.test.mjs`, `skills/war/assets/prompt-surface-budgets.test.mjs`
- Plan slice: write the Lead's part in a new `steering.md` behind trigger pointers in `skills/war/SKILL.md` (PIN-10, PIN-11).
  - *Launch*: run *init*, pass `notesFile` and `noteKey`, start the watcher in the background, and start it again after each question. If the watcher cannot read the journal, warn at once and continue. Every list of launch arguments names the new keys, the relaunch lists included.
  - *Question*: mark the session as waiting and ask with a question card. Send a push notification when that tool exists.
  - *Note*: write a note only from the operator's own words. Under `--afk` this rule stays, and refused and expired notes go to the report and the PR body.
  - *End state*: commit the plan change in a detached throwaway worktree, cut from the plan commit of the last note. Keep it with the ref `refs/war/notes/<runId>/<phase>`. Push nothing while the phase runs. At the Checkpoint, apply and push the change before the next launch, then delete the ref. Never apply the commit of a refused or expired End-state note without the operator.
  - *Checkpoint*: merge the receipts, list every note with its text and receipt, show a ruled ask as answered, and run *close*.
  - *Late note*: an expired note becomes a task with its `Done when` in the next phase, or it joins the task that owns the file. On the final phase it is one small dispatch after the land. A late End-state change, and a note too large for that dispatch, go back to the operator.
  - *Relaunch*: read the End states from the plan on `origin/<working>`. After a stop, leave out the stopped task and its dependents, and mark the task in the plan.
  `resume-and-recovery.md` names the ref and the notes file. Put each `${CLAUDE_PLUGIN_ROOT}` command path in double quotes. `steering.md` does not link to the new ADR, because Task 6.3 creates that file. Name the tests with the prefix `steering-lead: `.
- Done when: `out=$(node --test --test-reporter=tap skills/war/assets/skill-doc-contracts.test.mjs) && printf '%s\n' "$out" | grep -qE '^ *ok [0-9]+ - steering-lead: ' && echo PASS-T6.1`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

### Task 6.2: Background runs of /zero-in
- Files: `skills/zero-in/SKILL.md`, `skills/snipe/SKILL.md`, `skills/war-help/SKILL.md`, `skills/zero-in/assets/zero-in-steering.test.mjs`, `skills/zero-in/assets/zero-in-args.test.mjs`
- Plan slice: `/zero-in` makes a run folder at its start and writes `status.json` at each stop: the open questions, the answers, the round count and the close report. The skill documents the launch of a background session and names the model, the effort and the permission mode. If the operator asked for the launch, the brief counts as the operator's invocation, and it quotes the request. An answer from another session needs the operator's exact words and the question id (PIN-13). It never resets the round count, and it never approves a permission, a merge or a push. `/snipe` accepts a goal set through such an answer. Its text says that it never makes a flame graph. The help card names the status file. A test drives `steer.mjs` with a stored round count and an answer, and reads the same count back. Name the tests with the prefix `zero-in-status: `.
- Done when: `out=$(node --test --test-reporter=tap skills/zero-in/assets/zero-in-steering.test.mjs) && printf '%s\n' "$out" | grep -qE '^ *ok [0-9]+ - zero-in-status: ' && echo PASS-T6.2`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

### Task 6.3: The public documents
- Files: `README.md`, `skills/war/references/design.md`, `GLOSSARY.md`, `skills/war/references/glossary-cold.md`, `docs/adr/0064-operator-notes-enter-a-running-phase.md`, `docs/adr/0060-enforce-each-rule-at-the-highest-level-that-can-express-it.md`, `skills/war/assets/doc-semantics.test.mjs`
- Plan slice: change each live document that says a phase takes no operator input: the table row in `README.md` and section 2 of `design.md`. Add the terms of Part 1 to the glossary and update the entry "asks[] channel". Write the new ADR (if 0064 is taken, use the next free number) and update ADR 0060 in place for the run key. The test asserts the new row and that the old words are absent. Name it with the prefix `steering-docs: `.
- Done when: `out=$(node --test --test-reporter=tap skills/war/assets/doc-semantics.test.mjs) && printf '%s\n' "$out" | grep -qE '^ *ok [0-9]+ - steering-docs: ' && echo PASS-T6.3`
- requiresTest: true
- requiresPackaging: false
- deps: [6.1]
- target repo: superproject

## Phase 7 — Release

### Task 7.1: The minor release
- Files: `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `README.md`, `CHANGELOG.md`
- Plan slice: move the four version slots to the next free minor version above the live base, with patch 0 (PIN-15). A patch release is wrong here. Replace the Status line in `README.md` and add the same text as the first entry of `CHANGELOG.md`. Its headline names the two features: steering and flame graphs. Count each number in the text against its list.
- Done when: None — `requiresTest` is false, and End state 19 holds the version
- requiresTest: false
- requiresPackaging: false
- deps: []
- target repo: superproject

## Deferred validations (backstops)

- A question shows during a real phase, a ruling lands in that phase, and each note has a receipt · why deferred: the gate cannot run the Workflow tool · runner: the Lead, at the first `/war` run on the release that raises an ask, records it in the phase report.
- The helper copies a real notes file without an error · why deferred: the prototype used scripted replies · runner: the same run, by the count of refused signatures in the close report.
- A flame graph covers the changed files and its ranked list leads to a finding or a clear "not covered" · why deferred: needs a real task with a performance auditor · runner: `/war-review` of the first such run on the release.
- The thresholds 25 %, 10 % and 2 rounds fit real tasks · why deferred: no field data exists · runner: the operator, after the first five hot spots, from the phase reports.
- A background `/zero-in` session wakes on a relayed answer and keeps its round count · why deferred: needs two live sessions · runner: the first background launch on the release.

## Notes / conscious deviations

- TRIAL-4 and TRIAL-5 are inconclusive, not settled: two test commands reached the 120 s cap each time. Assumption A2 carries this. A replay needs the prototype, which is not in the repository, so the gate at the Phase 2 and Phase 3 tips decides it.
- The prototype of TRIAL-5 lacks the receipt timing, the evidence rule and the early-pass rule. These come from the design reviews.
- The run key sits in a file in the run folder, and a worker's Bash can read it. The operator accepted this residual (PIN-5).
- An operator can still weaken an End-state check through a note. The receipt list shows the old and the new check.
- Two features share this plan on the operator's request. Phases 4 and 5 do not depend on Phases 2 and 3. They run after them because all four edit one file.
- Under `rosterPolicy: "all"`, every task has a performance auditor, so every task makes a flame graph.
- If a run stops before Phase 6, the engine can read notes but no Lead step writes one.

## Open decisions

None.
