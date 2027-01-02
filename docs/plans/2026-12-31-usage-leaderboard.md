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
- TRIAL-1 · fact · can a script get tasks, tokens and fixed bugs from files that Claude Code already saves, with no hand-written number? · settles: D6, D7 · if yes: one script reads them · if no: the engine gets new counters · bound: wall 600 s · cmd 120 s · base: e11ebe00c1742a266b0b71048386735d5b3b3d09 · sandbox: `<scratchpad>/lb-1` · guard: snapshot 0 / baseline 0 · cap: unenforced · result: superseded by TRIAL-4 (no command was kept, and it read only run records whose `phases` is a list) · removed: `<scratchpad>/lb-1` · wall: 1 min
    ```
    observed: phases 127, result file 36, of these without a readable result 4 and held:workflow-error 3
    observed: 54 merged tasks, 102158783 tokens in the envelopes
    observed: reported Major 15, Minor 144, Nit 523 / fixed and counted once Major 3, Minor 68, Nit 132
    observed: share of changed lines in existing files: 27 phases measured, from 29 % to 100 %
    ```
- TRIAL-3 · fact · do the logs name the agent type, the model that wrote a task and the model that fixed it? · settles: D23, D25 · if yes: the stats script counts them · if no: the engine records them · bound: wall 600 s · cmd 120 s · base: e11ebe00c1742a266b0b71048386735d5b3b3d09 · sandbox: none, a read-only script over stored logs · guard: not run, no repository write · cap: unenforced · result: superseded by TRIAL-4 and the red-team report (the trial read only `fix:` labels; with ace labels 11 of the 15 tasks have a fixer) · removed: nothing to remove · wall: 1 min
    ```
    observed: 30 phases, 791 agents, each with a type and a log; 374 have no label (older runs)
    observed: 15 labeled tasks with a writer model, all claude-fable-5-1; a fixer model found for 2
    observed: token share: auditor 54.6 %, worker 21.8 %, refiner 20.0 %, servitor 3.6 %
    ```
- TRIAL-2 · sweep · the first form of the End states at the base · base: e11ebe00c1742a266b0b71048386735d5b3b3d09 · result: superseded by TRIAL-5
- TRIAL-4 · fact · can a script count tasks, rounds and tokens from the files that Claude Code saves, for both shapes of a run record? · settles: D6, D7, D28 · if yes: one script reads them · if no: the engine gets new counters · bound: wall 600 s · cmd 300 s · base: 96f09e6a91b548f70919d49addc8884e0deb08f2 · sandbox: none, a read-only script over local logs · guard: clean · cap: unenforced · result: settled — yes · removed: nothing to remove · wall: 1 min. The source logs are local and disappear with time, so a replay on another day or computer gives other numbers.
    ```
    command: python3 -I - <<'EOF'
    import collections as C,glob,json,os,re
    h=os.path.expanduser('~');P=lambda s:[(f,json.load(open(f)))for f in glob.glob(h+s)]
    R=[r for _,r in P('/GitHub/WorkAuditRefine/.claude/war/runs/*.json')]
    W={os.path.basename(f)[:-5]:(f,d)for f,d in P('/.claude/projects/-Users-*-GitHub-WorkAuditRefine*/*/workflows/wf_*.json')}
    rows=[p for r in R for p in(r['phases'].values()if isinstance(r.get('phases'),dict)else r.get('phases')or[])if isinstance(p,dict)]
    I={p.get('workflowRunId')for p in rows}&set(W);U=C.Counter();foot=0;q=C.Counter();n=0
    for i in I:
      f,d=W[i];r=d.get('result')
      if not isinstance(r,dict):continue
      land={x.get('task')or x.get('id')if isinstance(x,dict)else x for x in r.get('landed')or[]}
      L=[str(a.get('label'))for a in d.get('workflowProgress')or[]if isinstance(a,dict)]
      for t in land:
        if t:q[sum(bool(re.match(r'(fix|late-fix|ace(:[a-z-]+)?):'+re.escape(str(t))+r':[ra]\d+$',x))for x in L)]+=1
      G=glob.glob(f.replace('/workflows/','/subagents/workflows/')[:-5]+'/agent-*.jsonl')
      if G:n+=1;foot+=d.get('totalTokens')or 0
      for g in G:
        M=C.defaultdict(C.Counter)
        for l in open(g):
          try:m=json.loads(l).get('message')or{}
          except ValueError:continue
          if isinstance(m,dict)and m.get('usage'):M[m['id']]|=C.Counter({k:v for k,v in m['usage'].items()if k in('input_tokens','output_tokens','cache_creation_input_tokens','cache_read_input_tokens')and v})
        for m in M.values():U+=m
    s=sum(U.values())
    print('records',len(R),'uuid ids',sum(bool(re.fullmatch('[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}',str(r.get('runId'))))for r in R),'phase rows',len(rows))
    print('phases with a result',len(I),'measured',n,'footprint',foot,'used',s,'cache read %',round(100*U['cache_read_input_tokens']/s))
    print('fix and ace rounds per landed task',sorted(q.items()))
    EOF
    observed: records 101 uuid ids 34 phase rows 256
    observed: phases with a result 85 measured 81 footprint 313074041 used 5379184626 cache read % 94
    observed: fix and ace rounds per landed task [(0, 83), (1, 38), (2, 15), (3, 6), (4, 6), (6, 7), (7, 2)]
    ```
- TRIAL-5 · sweep · End states 1 to 10, 12 and 13 at the base · bound: wall 600 s · cmd 120 s · base: 96f09e6a91b548f70919d49addc8884e0deb08f2 · sandbox: `<scratchpad>/lb-t5` · guard: clean · cap: enforced (Python timeout) · E1 to E10, E12, E13: parse ok · nonzero exit · red · token no on each · reach: each End state has its owning task in the Critical path block · removed: `<scratchpad>/lb-t5` · wall: 1 min

## Context — the gap / problem

- WAR shows nobody how people use it. The operator wants a public leaderboard that highlights good use (user).
- The numbers in run records are written by Claude by hand. The records come in two shapes: `phases` is a list in 54 records and an object in 46. The key is `land` in some and `landDecision` in others (verified: red-team on 2026-12-31).
- Claude Code saves the full result of each phase workflow beside the session logs, in `workflows/<workflowRunId>.json`. It holds the merged tasks, the findings that the ace step fixed, and the label, id, type and model of each agent (verified: TRIAL-4 at `96f09e6a91b548f70919d49addc8884e0deb08f2`). Its `totalTokens` is only the context size at the end. The real use is about 17 times larger, and 94 % of it is cache reads.
- Those files disappear with time. 85 different phases still have one, from 256 phase rows (verified: TRIAL-4 at `96f09e6a91b548f70919d49addc8884e0deb08f2`).
- Session logs name the model of each message, so tokens split by model (verified: one phase of run `1e575da1` on 2026-12-31).
- Most findings are Nits (verified: red-team on 2026-12-31).
- Most tasks pass with no blocking fix round: 247 of 271 measured tasks (verified: red-team on 2026-12-31).
- With ace rounds counted too (the operator's ruling), 74 of 157 landed tasks have at least one round, so the rounds separate tasks well enough for a rank (verified: TRIAL-4).
- 67 of 101 run records have a run id made from the plan name and a date (verified: TRIAL-4 at `96f09e6a91b548f70919d49addc8884e0deb08f2`).
- No WAR surface rates the difficulty of a task before a run (verified: grep for "difficult" in `skills/war-strategy/` at `e11ebe00`).

## Pivotal constraints

- This plan runs after the directory build plan lands. On 2026-12-31 the operator replaced the wait for the merge: the plan runs on a branch stacked on the directory build branch. It adds rows to that plan's `PRIVACY.md` and follows its rule that each stored item has a reason. The privacy suite of that plan runs in each gate, so each row lands in the same task as its code.
- Outside dependency, no blocker: a script reads session logs, and a user can post counts from them. Rules 1.E and 1.G of Anthropic's directory policy touch this, and the answer on 1.G is open. The operator adds this feature to that question. The merge of this plan does not wait for the answer (user), so its release goes to the `directory` branch by itself.
- GitHub Pages is off in the repository. The operator turns it on (Settings, Pages, source "GitHub Actions").
- The operator creates and pins the leaderboard issue and gives it the label `war-leaderboard`.
- Comment text is untrusted input. It never reaches a shell, and no page shows it as HTML.

**Critical path** — one line per End state:
- End state 1 ← Task 1.1 · End state 2 ← Task 1.2 ← Task 1.1 (bottleneck: Task 1.2, because each table depends on true numbers)
- End state 5 ← Task 1.4 ← Task 1.2 · End states 3, 4 ← Task 2.1 ← Tasks 1.2, 1.3, 1.4 · End state 13 ← Task 2.2 ← Task 2.1
- End states 6, 7, 8 ← Task 3.1 ← Task 2.1 · End state 9 ← Tasks 1.2, 2.1, 3.2 · End state 12 ← Task 3.3 ← Task 3.1
- End state 10 ← Task 4.1 · End state 11 ← the gate

## Resolved design tree

| # | Decision | Resolution | Source | Landing class |
|---|----------|------------|--------|---------------|
| D1 | What a bug is | a Critical, Major or Minor finding that WAR fixed before the phase landed, counted once. This includes the clean-up at the end of a phase, and a held task that a later attempt fixes and merges. Nits get their own column and never set a rank | PIN-1 · (user) Q1 and red-team 2026-12-31 | end-state |
| D2 | What is posted | one post per run. An Action adds up all posts of a user | PIN-2 · (user) Q2 | end-state |
| D3 | Main ranking | merged tasks. Beside it: tokens per merged task, difficulty, new or existing code. Tokens never rank | PIN-3 · (user) Q3 | end-state |
| D4 | Second table | each user's lifetime bugs, split by severity | PIN-4 · (user) 2026-12-31 | end-state |
| D5 | Place | both tables in one pinned issue and on a GitHub Pages site. The posts are comments on that issue | PIN-5 · (user) Q4 | slice (T3.1) |
| D6 | Source of the numbers | a script reads the files that Claude Code saves. Claude never writes a number | PIN-6 · (verified: TRIAL-4 at `96f09e6a91b548f70919d49addc8884e0deb08f2`) | guardrail ‡ |
| D7 | When the numbers are saved | at each phase return, because the source files disappear | PIN-7 · (verified: TRIAL-4 at `96f09e6a91b548f70919d49addc8884e0deb08f2`) | end-state |
| D8 | Difficulty | 1 to 5 per task before the run. Facts give the score. Claude can move it one step with a written reason. A plan gets two scores: the mean and the total of its tasks. Whoever changes a task's files, `deps` or `requiresTest` rates it again, `/red-team` too. A wrong rating never blocks `/war` | PIN-8 · (user) Q5, 2026-12-31 and red-team 2026-12-31 | end-state |
| D9 | Old runs | allowed. A missing number is "n/a" and adds nothing to a sum | PIN-9 · (user) Q6 | end-state |
| D10 | Consent | `leaderboard.post` is `false` by default. When it is `true`, WAR shows the exact text and the GitHub account, and asks before each post. Unattended runs never post. A person can offer such a run later in a session of their own | PIN-10 · (user) Q7 and red-team 2026-12-31 | guardrail ‡ |
| D11 | Content of a post | numbers, the month, agent types, model names, the WAR version and a random UUID. The UUID is the run id, or, for an old run whose id is not a UUID, one that the script makes once and saves. A run with one task shows the numbers of that task, and WAR says so. No plan, project, branch or file name, and no finding text | PIN-11 · (user) Q7 and red-team 2026-12-31 | guardrail ‡ |
| D12 | Estimate against outcome | `/war-review` compares each task's difficulty with its audit and refine history, and names the glaring differences first | PIN-12 · (user) 2026-12-31 | end-state |
| D13 | Glaring difference | the outcome score counts fix rounds and ace rounds together, blocking findings, fixed findings and work holds. Difficulty and outcome are then compared by rank: each task gets a place from 1 to 5 among the rated tasks of this project on this computer, once by difficulty and once by outcome. Equal values share the middle place. A gap of 2 or more places is glaring. A task with no trouble at all is never "harder than rated". With fewer than 20 tasks that have both numbers, the comparison is "n/a" | PIN-13 · (user) red-team 2026-12-31: rank, and both kinds of rounds. [assumed: 2 places, 20 tasks and the no-trouble rule — if wrong: change them in one file] | end-state |
| D14 | The comparison in public | the post holds only counts: tasks harder than rated, easier than rated, about right, and not compared. All use the rule of PIN-13. The first three add up to the compared tasks. The details stay in the local report | PIN-14 · [assumed: follows from PIN-11 — if wrong: drop the counts] | end-state |
| D15 | New or existing code | the share of changed lines in files that existed before the phase, plus the number of changed files and the age of the repository in whole years. The share is a whole percent | PIN-15 · (user) 2026-12-31 | slice (T1.2) |
| D16 | Same run twice | the newest post of the same user wins. If two users post the same run id, the earliest post keeps it. A post counts from its last change, so an edited old comment cannot take a run. To correct a post, a user posts again. The operator deletes copies | PIN-16 · (user) Q7 and red-team 2026-12-31 | end-state |
| D17 | False posts | the operator deletes them. Both tables say "self-reported" | PIN-17 · (user) Q7 | slice (T3.1) |
| D18 | Release | the next free patch, +0.0.1 | PIN-18 · (user) 2026-12-31 | slice (T4.1) |
| D19 | Difficulty chart | the site plots one dot per posted run: total difficulty across, mean difficulty up. The operator expects plans to cluster around a ratio. The total divided by the mean is always the number of tasks, so the chart also draws lines of equal task count | PIN-19 · (user) 2026-12-31, [assumed: the lines — if wrong: remove them] | end-state |
| D20 | Second chart | tokens per difficulty point: one dot per posted run, with total difficulty across and the run's tokens divided by its total difficulty up. A flat and narrow cloud fits a score that predicts the cost. It is no proof, because total difficulty also grows with the number of tasks, and the page says so | PIN-20 · (user) 2026-12-31, [assumed: total difficulty across — if wrong: mean difficulty] | end-state |
| D21 | Third chart: does WAR get better | tokens per merged task for each WAR version. A note says that versions had different tasks and users, so a higher bar does not prove that a version is worse | PIN-21 · (user) 2026-12-31 | end-state |
| D22 | Fourth chart: are the ratings right | for each WAR version, the share of tasks harder than rated, easier than rated and about right. The shares divide by the compared tasks. A note says that a rank comparison always gives some of both, and that auditors, ace policy and round limits also change the outcome | PIN-22 · (user) 2026-12-31 | end-state |
| D23 | Fifth chart: bugs and models | fixed bugs per difficulty point, grouped by the model that wrote the first version of a task, and by the model that fixed it. Tasks with fixer "none", "mixed" or "n/a" appear only as counts. The note: "Writer: bugs found in tasks that this model wrote. More can mean more mistakes, harder tasks or stricter audits. Fixer: only tasks that needed a fix. More means more repairs, not worse work. Do not compare the two halves." | PIN-23 · (user) 2026-12-31 | end-state |
| D24 | Sixth chart: tokens by model over time | tokens per model for each month | PIN-24 · (user) 2026-12-31 | end-state |
| D25 | Seventh chart: tokens by agent type | the token share of worker, auditor, refiner, servitor and each other WAR agent type | PIN-25 · (user) 2026-12-31 | end-state |
| D26 | Small groups | each group shows its number of runs and of users ("N runs by M users"). A version with fewer than 5 runs is gray. Most versions stay gray until many people post, and the page says so | PIN-26 · (user) 2026-12-31, [assumed: the same rule for model groups — if wrong: versions only] | slice (T3.3) |
| D27 | Extra fields in a post | the month in which the run ended, tokens by agent type and tokens by model, each in four parts, the counts of PIN-14, one row per writer and fixer model with its tasks, difficulty points and fixed bugs by severity, and the numbers of the two formulas. No row names a task | PIN-27 · [assumed: the least that charts 3 to 7 need — if wrong: drop the chart that needs the field] | end-state |
| D28 | Tokens | the full use from the session logs: input, output, cache write and cache read, saved as four numbers. The shown number is the sum. The table says that most of it is cache reads. The `totalTokens` of a phase result is never used | PIN-28 · (user) red-team 2026-12-31 | end-state |
| D29 | One job, one run | a relaunched run and its earlier runs are one run. The post uses the id of the oldest record, so a new post replaces the old one | PIN-29 · [assumed: the oldest id — if wrong: post all ids of the chain] | slice (T1.2) |
| D30 | Changed formulas | the difficulty formula and the outcome formula each have a whole number that goes up with each change. A rank or a chart group never mixes two numbers | PIN-30 · [assumed: from the red-team — if wrong: drop both numbers] | end-state |

## Assumptions ledger

| ID | Assumption | Basis | Blast radius if wrong | Check |
|----|-----------|-------|----------------------|-------|
| A1 | Claude Code keeps `workflows/<workflowRunId>.json` in this form | TRIAL-4, 85 files | numbers become "n/a", never false | End state 2 |
| A2 | a blocker that stood before a fix agent ran, and is absent in the next panel, was fixed | approval is unanimous | the bug count is a little wrong | End state 2, backstop 4 |
| A3 | two seats that report one bug name the same file | TRIAL-1 groups blockers by task and file | the count is a little low (two blockers in one file) or a little high (one bug as a blocker and again under a new title) | End state 2 |
| A4 | the table fits in one issue text (65,536 characters) | the issue shows the top 100, the site shows all | the update fails and the old table stays | End state 6 |
| A6 | the label of a fix agent names the task that it fixed | red-team, all stored phases: true for each fixer except the two phase-wide clean-up agents | the fixer shows "n/a" | End state 2 |
| A5 | the main session's tokens may be left out | TRIAL-4 covers only the agents of a phase | tokens look lower than the bill | None: the table's note says it |
| A7 | Anthropic allows a script that reads session logs for counts | the question on rule 1.G is open | `run-stats.mjs` reads only the phase results, and each number that needs more is "n/a" | None: the operator asks Anthropic |

## Non-goals / deferred

- Proof that a number is true.
- A price in dollars.
- Teams, badges, prizes, or a table by plan.
- Tokens of the main session.
- `/snipe`, `/red-team` and `/war-strategy` usage.

## New domain terms · Recommended ADRs

- **Run stats:** the counted numbers of one run, saved as `stats.json` in the run's folder `.claude/war/runs/<runId>/`.
- **Difficulty:** the 1 to 5 score of a task before its run.
- **Mean and total difficulty:** the average and the sum of the difficulty of a plan's tasks.
- **Outcome score:** how much trouble a task had, from its rounds, blocking findings, fixed findings and work holds.
- **Glaring difference:** a gap of 2 or more places between a task's rank by difficulty and its rank by outcome score.
- New ADR: "A public number comes from a script, or it is n/a."

## Commander's Intent

- **Purpose:** show good use of WAR in public, and give users credit for the work and the bugs that WAR fixed for them. Show the user where WAR's own estimates were wrong.
- **Method:** rate difficulty before the run. Count with a script on the user's computer. Compare the estimate with the outcome in `/war-review`. Show the exact post and send it only after a yes. Add up the posts with one Action.
- **Mechanism latitude:** the script layout, the format of a post, the look of the site, the facts behind the difficulty score, the outcome formula and the test fixtures are the implementer's choice. Substituting any of these mechanisms while the End states and binding guardrails hold is not a plan deviation and warrants no issue.
- **Binding guardrails:**
  - No post without a yes for that exact text, that account and that issue. Unattended runs never post (PIN-10).
  - A post holds no plan, project, branch or file name and no finding text, and WAR saves no finding text for the leaderboard (PIN-11).
  - Each number comes from a script. A missing number is "n/a", never a guess and never 0 (PIN-6).
  - The Action treats each comment as untrusted data, and it changes only the leaderboard issue and the site.
  - The outcome score never reads the difficulty (PIN-13).
  - The run creates no issue, turns on no Pages setting and posts nothing for real.
- **End state:**
  1. `/war-strategy` gives each task a difficulty from 1 to 5, and its steps run the script that refuses a move of more than one step, a move with no reason, or a plan with only some ratings (PIN-8) · check: `set -o pipefail && node --test --test-reporter=tap skills/war-strategy/assets/plan-difficulty.test.mjs | sed -nE 's~^ok [0-9]+ - difficulty: (facts|one step|reason|partly rated|steps run the script)( [^#]*)?$~\1~p' | sort -u | grep -c . | grep -x 5 && bash skills/war-strategy/war-strategy-structure.test.sh | grep -E '^ok .*difficulty field in the template and both examples$'` · red at base: TRIAL-5
  2. The run stats hold merged tasks, landed phases, tokens by model in four parts, bugs counted once with Nits apart, difficulty, code age, agent types, and the writer and fixer models. Each missing source gives "n/a", a relaunched phase counts once, and the Lead's steps call the script at each phase return (PIN-1, PIN-7, PIN-9, PIN-23, PIN-25, PIN-28) · check: `set -o pipefail && node --test --test-reporter=tap skills/war/assets/run-stats.test.mjs | sed -nE 's~^ok [0-9]+ - run-stats: (merged tasks|landed phases|tokens by model|bugs once|nits apart|difficulty|code age|missing is n/a|agent types|writer and fixer|relaunch once|no private text|lead calls it)( [^#]*)?$~\1~p' | sort -u | grep -c . | grep -x 13` · red at base: TRIAL-5
  3. A post holds only the allowed fields and values. Planted text in each string field, model names and an old run id included, never reaches it, and `parse` reads back what `render` wrote (PIN-2, PIN-11, PIN-14, PIN-27) · check: `set -o pipefail && node --test --test-reporter=tap skills/war-review/assets/leaderboard-post.test.mjs | sed -nE 's~^ok [0-9]+ - post: (allowed fields|no private text|round trip)( [^#]*)?$~\1~p' | sort -u | grep -c . | grep -x 3` · red at base: TRIAL-5
  4. Posting is off by default. The instructions require the exact text, the account and the issue, a question before each post, and no post when nobody can answer (PIN-10) · check: `set -o pipefail && node --test --test-reporter=tap skills/war/assets/war-config.test.mjs skills/war-review/assets/leaderboard-post.test.mjs | sed -nE 's~^ok [0-9]+ - (leaderboard\.post defaults to false|post: shows the exact text|post: names the account|post: names the repository|post: asks first|post: never unattended)( [^#]*)?$~\1~p' | sort -u | grep -c . | grep -x 6` · red at base: TRIAL-5
  5. The estimate check compares each task's difficulty with its outcome by rank, counts fix rounds and ace rounds, names glaring differences first in both directions, and says "n/a" for too few tasks (PIN-12, PIN-13, PIN-14, PIN-30) · check: `set -o pipefail && node --test --test-reporter=tap skills/war-review/assets/estimate-gap.test.mjs | sed -nE 's~^ok [0-9]+ - gap: (harder|easier|at the limit|no estimate|too few tasks|ace and fix rounds|outcome ignores difficulty|glaring first)( [^#]*)?$~\1~p' | sort -u | grep -c . | grep -x 8` · red at base: TRIAL-5
  6. The main table ranks users by merged tasks, and the second table shows lifetime bugs by severity (PIN-3, PIN-4) · check: `set -o pipefail && bash .github/leaderboard.test.sh | sed -nE 's~^ok [0-9]+ - (LB[12]): .*~\1~p' | sort -u | grep -c . | grep -x 2` · red at base: TRIAL-5
  7. A run counts once, a deleted post leaves both current tables, all pages of comments count, and a broken or hostile comment changes nothing else (PIN-16) · check: `set -o pipefail && bash .github/leaderboard.test.sh | sed -nE 's~^ok [0-9]+ - (LB[34578]): .*~\1~p' | sort -u | grep -c . | grep -x 5` · red at base: TRIAL-5
  8. The issue and the site show the same numbers for each user that both show, and both say "self-reported" · check: `set -o pipefail && bash .github/leaderboard.test.sh | sed -nE 's~^ok [0-9]+ - (LB[69]): .*~\1~p' | sort -u | grep -c . | grep -x 2` · red at base: TRIAL-5
  9. `PRIVACY.md` and the README say what the leaderboard saves and posts, why, and how to delete it · check: `set -o pipefail && bash .github/privacy-inventory.test.sh | sed -nE 's~^ok [0-9]+ - (PV[1234]): .*~\1~p' | sort -u | grep -c . | grep -x 4 && grep -F 'stats.json' PRIVACY.md && grep -iF 'leaderboard post' PRIVACY.md && grep -F 'leaderboard.post' README.md && grep -E '^#+ Delete a leaderboard post$' README.md` · red at base: TRIAL-5
  10. The four version slots move together to the next patch above the directory build release, which is the live base of this stacked branch (PIN-18) · check: `node --test skills/war/assets/version-slots.test.mjs >/dev/null && git fetch -q origin dev/2026-12-31-directory-build && b=$(git show origin/dev/2026-12-31-directory-build:.claude-plugin/plugin.json | jq -r .version) && v=$(jq -r .version .claude-plugin/plugin.json) && [ "$v" = "$(echo "$b" | awk -F. '{print $1"."$2"."$3+1}')" ] && echo "RELEASE $v"` · red at base: TRIAL-5
  11. The repository gate passes with the new suites in it · gate: `node skills/war/assets/repo-gate.mjs`
  12. The site shows the seven charts, and each leaves out a run that lacks its numbers (PIN-19, PIN-20, PIN-21, PIN-22, PIN-23, PIN-24, PIN-25) · check: `set -o pipefail && bash .github/leaderboard-charts.test.sh | sed -nE 's~^ok [0-9]+ - (CH[1-8]): .*~\1~p' | sort -u | grep -c . | grep -x 8` · red at base: TRIAL-5
  13. `/war-review` updates the run stats, prints the estimate check and offers the post steps · check: `set -o pipefail && node --test --test-reporter=tap skills/war-review/assets/review-wiring.test.mjs | sed -nE 's~^ok [0-9]+ - wiring: (updates the stats|prints the estimate check|points to the post steps)( [^#]*)?$~\1~p' | sort -u | grep -c . | grep -x 3` · red at base: TRIAL-5

## Build order (for /war)

Phase 1 (true numbers and the estimate check) → Phase 2 (`/war-review`) → Phase 3 (the tables and the privacy text) → Phase 4 (release).

## Phase 1 — True numbers

### Task 1.1: Difficulty before the run
- Files: `skills/war-strategy/assets/plan-difficulty.mjs`, `skills/war-strategy/assets/plan-difficulty.test.mjs`, `skills/war-strategy/references/difficulty.md`, `skills/war-strategy/references/plan-interview.md`, `skills/war-strategy/SKILL.md`, `skills/war-strategy/war-strategy-structure.test.sh`, `skills/war-machine/SKILL.md`, `skills/red-team/SKILL.md`, `skills/_shared/doc-cli-consistency.test.mjs`
- Plan slice: add one task field to the merged template, `- Difficulty: <1-5> — <reason>`, as its own bullet, and to both examples (PIN-8). `plan-difficulty.mjs` exports one parser and a formula number (PIN-30). It prints, per task, the score from facts: the number of files, how many exist already, `deps`, tasks that depend on it, and `requiresTest`. It also prints the plan's mean and total. It checks existence at the commit of `--base` (default `HEAD`), in the task's `target repo`. The parser keys a task by phase and task id. It exits 1 and names the task if a score differs by more than one step from the facts or differs with no reason. It also exits 1 if some tasks have the field and another has none, or has a line that does not parse. A plan with no field is an old plan: it gives "n/a" and exits 0. It is never run on a landed plan. Run the script before the plan is written: in the interview's last stage, in the conversion steps of `SKILL.md`, and in the `/war-machine` steps. `/red-team` runs it after its last patch, corrects the rating, and does not count it as a blocker. `/war` never runs it as a check. `references/difficulty.md` holds the rule, and `SKILL.md` gets a trigger pointer. Place the new references file in one of the two lists of the census test. Add no file write command to `skills/red-team/SKILL.md`, because the privacy suite counts them and Task 1.2 owns that suite. Prove that the campaign ledger's `extractFiles` still reads the same `Files:` with the new bullet. The structure test gets the row `difficulty field in the template and both examples`. Each test that an End state names is a top-level test. Its title starts with the exact name from that check, and no title holds a #.
- Done when: `node --test skills/war-strategy/assets/plan-difficulty.test.mjs skills/_shared/doc-cli-consistency.test.mjs skills/war/assets/prompt-surface-budgets.test.mjs && bash skills/war-strategy/war-strategy-structure.test.sh`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

### Task 1.2: Run stats from a script
- Files: `skills/war/assets/run-stats.mjs`, `skills/war/assets/run-stats.test.mjs`, `skills/war/references/run-manifest.md`, `skills/war/SKILL.md`, `PRIVACY.md`, `.github/privacy-inventory.test.sh`
- Plan slice: `run-stats.mjs <runId>` reads the run record, the stored phase results, the journals and the session logs, and writes `.claude/war/runs/<oldest run id of the job>/stats.json` (PIN-6). It is not beside the run record, because `/war-review` takes the newest `*.json` there as a run record. The rules:
  - **When.** The Lead calls it at each phase return and once more after the end stamp of the run. A failure logs one line and never blocks the run (PIN-7).
  - **Finding files.** Use the phase's `transcriptDir`. If it is absent or gone, search for the `workflowRunId` in `projects/*/*/workflows/` under `CLAUDE_CONFIG_DIR`, or `~/.claude` when that is not set. Read `phases` as a list or as an object, and accept `land` or `landDecision`. The stored result wins over the hand-written record.
  - **One job, one run (PIN-29).** Follow `supersedes`, `supersedesRun`, `predecessorRunId`, `priorRunIds` and `recoveryOf` (a string, or an object with `runId`). Follow the links in both directions, so also find a record that names this run. Look for records in the launch checkout, the main checkout and the linked worktrees, and take the newest file of each run id. Count each `workflowRunId` once over all these records. Save one `stats.json` per job, in the folder of the oldest record. Each run id of the job reads and writes that file. `run-manifest.md` gets the field `supersedes`, and a relaunch stamps it. Save `postId`: the oldest record's id if it is a UUID, else one random UUID that never changes.
  - **Keeping numbers.** Save one row per `workflowRunId`, and compute the run totals from the rows at each call. Keep a saved row if its source is gone or now holds fewer agents. If a phase or attempt has no value for a number, the run's total for that number is "n/a". Write a temporary file and rename it.
  - **Joining agents.** Join by agent id. The label comes from `workflowProgress` of the stored result, else from the journal. The type comes from `agent-<id>.meta.json`, and the model from the log. Do not use `handoff.dispatchModels`, because its rows have no agent id. An agent with no label still counts for tokens.
  - **Tokens (PIN-28).** Count each message id once, with the largest value of each of the four usage fields. Save the four parts by agent type and by model. Never use `totalTokens`. A stopped attempt counts its tokens. Skip the model `<synthetic>`, and remove a `[1m]` ending.
  - **Per task.** Status, difficulty by phase and task id through the parser of Task 1.1, blocking findings, fixed findings by severity, the seats of the first panel, and whether ace was on. **Rounds** are two counts. Fix rounds are the different round numbers of the `fix`, `late-fix`, `add-test`, `make-pass`, `cite-budget` and `package-it` agents of the task. Ace rounds are the different labels `ace:<site>:<task>:aN`, or the older forms `ace:<task>:rN` and `ace:<task>:aN`. A retry of the same label is not a new round. `ace-gate`, `ace-revert` and `late-fix-worktree` agents and rebuttals are not rounds. Labels in the stored results have more forms: `<site>` is `polish`, `subset` or `reentry`, a task id can be `seed-1`, a repeated agent has the ending ` (retry 1)`, the clean-up agents are `polish:phase-N` and `terminal:phase-N`, and a fix for an operator note is `late-fix:<task>:<note id>:rN`. **Holds** are two counts: work holds (audit-blocked, escalate, merge_failed, conflict, or gate evidence with a blocking finding) and other holds. A phase hold is not charged to its other tasks.
  - **Bugs (PIN-1).** A bug is one of two things. First: a row of `aced[]` whose task merged in any attempt, or whose task is the phase's polish task. Skip a row with `recovered: true` if its first attempt is counted. Second: a blocking finding that stood in the last panel before a fix or late-fix agent of its task ran, and that the next panel no longer holds. The task must merge in this or a later attempt, whoever fixed it. Blocking findings come from the seat results in the journal, because `auditLog` holds only the last panel. These are no bugs: a row with a `noteId` (an operator note of the steering plan is a request, not a finding), a late fix of such a note, a blocker withdrawn in a rebuttal, a blocker only against an ace commit that was reverted, and a gate-audit finding with no approved late fix. Count an aced row once per task, file and title, and a blocker once per task and file with its highest severity. Remove repeats over all attempts before the count. If the source of one attempt is gone, do not count the other attempts of that phase again, and keep their saved rows.
  - **Writer and fixer (PIN-23).** The writer is the model of the task's first work agent in the earliest attempt. Fixers are the fix, ace, late-fix, add-test, make-pass, cite-budget and package-it agents of the task. A finding that a polish or terminal agent fixed has that agent's model as its fixer. The value is one model, "mixed", "none" or "n/a". "none" is allowed only for a task with no fixed bug. A bug of a polish task has the writer "n/a".
  - **Per run.** Merged tasks, landed phases, mean and total difficulty with the number of rated tasks, and the WAR version at the start of the run (`pluginVersion`, else the version in `pluginRoot`). The month is that of the last message in the run's logs.
  - **Code age (PIN-15).** For `working_sha` of the land result, the tip is its second parent and the base is the merge base of both parents. Read `git diff -M --numstat -z`. A renamed file existed before. A binary file counts as a file and adds no lines. The numbers are "n/a" if the commit does not resolve or if a task has another target repo. The age is also "n/a" in a shallow clone.
  - **Privacy.** Save counts only, never a title, path, reason or finding text. The task id is the only name in the file. Add the `PRIVACY.md` row for this file here. It says that `/war` reads session logs at each phase return, also with `leaderboard.post` off, and that the reason is the estimate check in `/war-review`. The privacy suite keeps exact counts: give the script its `WRITERS` entry and raise the row floor of PV2 by one.
  - **Text that becomes false.** The closing sentence in `skills/war/SKILL.md` about `/war-review` names the new offers.
  - **Tests.** Use small made-up fixtures, not real logs: both shapes of `phases`, one `workflowRunId` in two records, two linked runs of which the older has an id that is not a UUID, both forms of ace labels, an id whose output grows, a lost phase, a withdrawn blocker, a reverted ace commit and an aced row of a task that never merged. The test `run-stats: lead calls it` reads `skills/war/SKILL.md`. Each test that an End state names is a top-level test. Its title starts with the exact name from that check, and no title holds a #.
- Done when: `node --test skills/war/assets/run-stats.test.mjs skills/war/assets/prompt-surface-budgets.test.mjs && bash .github/privacy-inventory.test.sh`
- requiresTest: true
- requiresPackaging: false
- deps: [1.1]
- target repo: superproject

### Task 1.3: The setting
- Files: `skills/war/assets/war-config.mjs`, `skills/war/assets/war-config.test.mjs`, `skills/war-room/SKILL.md`, `skills/war/references/schemas.md`
- Plan slice: add the block `leaderboard` with the boolean key `post`, default `false`: defaults, validation, unknown-key list, the `/war-room` question and the `schemas.md` line (PIN-10). An absent or unreadable config means off. No preset sets the key, and a value that is not a boolean is refused. Test both. The question in `/war-room` says that in a shared config `true` turns on the question for each user of the project, and that each person still decides on each post. In `schemas.md`, § Run manifest, replace "no code reads back": the only code that reads it back is `run-stats.mjs`, and never to resume a run. Name the top-level test `leaderboard.post defaults to false`. In `skills/war-room/SKILL.md` and `schemas.md`: the privacy suite pins how often each of the two files names the author's repository, and another task owns the suite. So add no such name there: not `Ljferrer/WorkAuditRefine`, `#2436`, "plugin repo" or "the `repository` slot".
- Done when: `node --test skills/war/assets/war-config.test.mjs`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

### Task 1.4: Estimate against outcome
- Files: `skills/war-review/assets/estimate-gap.mjs`, `skills/war-review/assets/estimate-gap.test.mjs`
- Plan slice: `estimate-gap.mjs` reads each `stats.json` of this project on this computer: in the launch checkout, the main checkout and the linked worktrees. It counts each `postId` once and takes the newest file. It gives each task an outcome score from its fix rounds and ace rounds together, blocking findings, fixed Critical, Major and Minor findings, and work holds (PIN-13). The function never reads the difficulty. If one of these inputs is "n/a", the outcome is "n/a". Zero fix rounds on an approved task means zero fixed blockers. It computes each outcome again from the saved facts, so one formula covers all tasks, and it exports a formula number (PIN-30). It then ranks the tasks that have both numbers and the same difficulty formula: place 1 to 5 by difficulty, and place 1 to 5 by outcome. For each, p = (tasks with a lower value + half of the tasks with the same value, itself included) / all ranked tasks, and the place is min(5, floor(5p) + 1). A gap of 2 or more places is glaring. A task with outcome 0 is never "harder than rated" and counts as about right instead. With fewer than 20 such tasks, each comparison is "n/a". It exports one function that returns the four counts of PIN-14 for a run, over its merged tasks only. With fewer than 20 ranked tasks, the first three counts are "n/a" and "not compared" is the number of merged tasks. The report prints the glaring differences first, harder than rated and easier than rated. Each has its rating and its evidence: fix rounds, ace rounds, blocking findings, fixed findings, work holds and the number of auditor seats. The other tasks follow in one table (PIN-12). The report says that more seats, the ace policy and the round limit also raise the outcome. Test a gap of exactly 2 and a gap of 1, 19 and 20 tasks, and many equal values. Test a clean task with the lowest rating. Test also that an ace round alone and a fix round alone each raise the outcome. Each test that an End state names is a top-level test. Its title starts with the exact name from that check, and no title holds a #.
- Done when: `node --test skills/war-review/assets/estimate-gap.test.mjs`
- requiresTest: true
- requiresPackaging: false
- deps: [1.2]
- target repo: superproject

## Phase 2 — /war-review

### Task 2.1: The post
- Files: `skills/war-review/assets/leaderboard-post.mjs`, `skills/war-review/assets/leaderboard-post.test.mjs`, `skills/war-review/references/post-leaderboard.md`, `skills/_shared/doc-cli-consistency.test.mjs`, `PRIVACY.md`, `.github/privacy-inventory.test.sh`, `docs/adr/0065-no-stored-data-without-a-reason.md`
- Plan slice: `leaderboard-post.mjs` exports `render(stats)` and `parse(text)`, and Task 3.1 uses the same `parse`. A post is a short readable table and one JSON block with a format version (PIN-2).
  - **Fields.** The `postId`, the WAR version, merged tasks, landed phases, the total difficulty and the number of rated tasks, the numbers of PIN-15, the counts of PIN-14 from the function of Task 1.4, and the fields of PIN-27. There is no mean in the JSON. The reader computes it from the total. A field that is not on the list never appears (PIN-11).
  - **Values.** `render` and `parse` use the same rules. Whole numbers inside limits, or "n/a": at most 500 tasks, 10,000 bugs per severity, 1e12 tokens per part and 20 models. A total difficulty is from 1 to 5 times the rated tasks. With 0 rated tasks it is "n/a". The id is a UUID. The version matches `^\d{1,4}\.\d{1,4}\.\d{1,4}$`. The month is `YYYY-MM` and not in the future. An agent type is one of a fixed list without the plugin prefix, else "other". A model name is `claude-`, one family (opus, sonnet, haiku or fable) and numbers. Any other name becomes "other", because a private model name can name a company. A writer can also be "n/a", and a fixer can also be "mixed", "none" or "n/a". Rows that get the same name are added together before the text is made.
  - **Checks.** `parse` accepts a comment only if `render` of the parsed values gives the same text, after line endings and outer spaces are normalized. `parse` picks the renderer by the format version in the JSON. A change of the text or the fields adds a version and keeps each older renderer, so old posts stay valid. Test one stored example post per version. If `parse` refuses the output of `render`, offer no post and name the field.
  - **Steps in the reference file.** Read `leaderboard.post`. Take the repository from the `repository` slot of the plugin's `plugin.json`, as `offer-issue.md` does, and pass it with `--repo`. Run `gh-preflight.sh` with `overrides.ghUser`, and stop if it fails. Find the one open issue with the label `war-leaderboard`. With none or more than one, post nothing and say so. Write the text to one file. Show the file, the GitHub account and the issue link. Say that the post is public, that a small run shows the numbers of single tasks, and that GitHub keeps old versions of edited text and sent mail. Ask. Only the user's own yes in chat counts, and one yes covers one post. Read the account again. If the text, the account or the issue changed, ask again. Send the same file with `gh issue comment --body-file`. Then print the comment link and the delete command. To correct a post, post again and do not edit. To remove a run, delete each post of that run.
  - **When not to post.** If no user can answer (`--afk`, a campaign, `claude -p`, a cloud or scheduled session), or if the user did not ask for this review, post nothing. A run that ran unattended can be offered later, when a user is present (PIN-10). A held or unfinished run is not offered. An old run is offered through `--run <runId>`.
  - **Other files.** Place the references file in one of the two lists of the census test. Add the `PRIVACY.md` row with the name `Leaderboard post`. Change the count of posts to the author's repository from three to four, also in decision 4 of ADR 0065. Make row PV4 of the privacy suite require this post by name: a `POSTS` entry, an `AUTHOR_FILES` entry with the exact count, and the row floor of PV2 raised by one. The delete command is a `gh api` write, and PV4 refuses it until `KINDS` and the send table of `PRIVACY.md` hold it.
  - **Tests.** Plant text in each string field, model names and an old run id included. The round trip covers an old plan with no rating, "n/a" tokens, zero tokens, and each special writer and fixer value. Each test that an End state names is a top-level test. Its title starts with the exact name from that check, and no title holds a #.
- Done when: `node --test skills/war-review/assets/leaderboard-post.test.mjs skills/_shared/doc-cli-consistency.test.mjs && bash .github/privacy-inventory.test.sh`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

### Task 2.2: The review uses both
- Files: `skills/war-review/SKILL.md`, `skills/war-review/assets/review-wiring.test.mjs`
- Plan slice: the skill always runs `run-stats.mjs` first and takes its run numbers from the run stats. The script keeps saved numbers whose source is gone. It then prints the report of `estimate-gap.mjs` (PIN-12). The report says what happened and marks a cause as a guess, as § 4 already requires. A glaring difference is not friction and files no issue. Add the trigger pointer to `references/post-leaderboard.md`. Correct the description, the introduction and the sentence about "two writes". The skill writes the review file and the run stats. With a separate yes for each, it files one friction issue and posts one leaderboard comment. The privacy suite pins how often this file names the author's repository, and another task owns the suite. So add no such name: not `Ljferrer/WorkAuditRefine`, `#2436`, "plugin repo" or "the `repository` slot". Say "the leaderboard issue" instead. The three `wiring:` tests read `SKILL.md`. Each test that an End state names is a top-level test. Its title starts with the exact name from that check, and no title holds a #.
- Done when: `node --test skills/war-review/assets/review-wiring.test.mjs skills/war/assets/prompt-surface-budgets.test.mjs`
- requiresTest: true
- requiresPackaging: false
- deps: [2.1]
- target repo: superproject

## Phase 3 — The tables and the privacy text

### Task 3.1: The Action, the issue and the site
- Files: `.github/leaderboard.mjs`, `.github/leaderboard.test.sh`, `.github/leaderboard-site/index.html`, `.github/workflows/leaderboard.yml`
- Plan slice: the Action starts when a comment is created, edited or deleted, once a day, and by hand.
  - **Start rule.** The jobs run only in `Ljferrer/WorkAuditRefine`. For a comment, they run only if the issue has the label `war-leaderboard` and is not a pull request. The concurrency group is `leaderboard` for the runs that do work and `github.run_id` for all others, with `cancel-in-progress: false`.
  - **Reading.** Read all pages of comments again each time, so a deleted post leaves both tables. If a page fails, write nothing and exit 1. The script needs exactly one open issue with the label and one pair of markers in order. If not, it writes nothing and exits 1. Parse each comment with `parse` from Task 2.1. Take the user only from GitHub's author field. Ignore an author that is absent, `ghost` or not of the type `User`. Group by the numeric id and show the current name.
  - **Same run twice (PIN-16).** First find the owner of a run id from all posts: the earliest `updated_at` keeps it. Then take the owner's newest post.
  - **Main table.** Merged tasks set the order, with landed phases, tokens per merged task, mean difficulty, the share of existing code, the changed files and the repository age (PIN-3, PIN-15). Tokens per merged task uses only runs that have both numbers.
  - **Second table.** Critical, Major and Minor per user over all posts, with Nits apart (PIN-4).
  - **Output.** Write both tables into the issue text between two markers, and deploy the site with the same data in one `data.json` (PIN-5). The issue shows the top 100 and the site shows all. Both say "self-reported", that the main session's tokens are not included, and that most tokens are cache reads (PIN-17, PIN-28). Write a user name in the issue text without `@`, as a link to the profile, so that GitHub notifies nobody.
  - **The page.** It shows the two tables and an empty place for the charts. After the tables, it loads `charts.mjs` (defined-but-not-yet-emitted; produced in Task 3.3) with a dynamic `import()` and catches a failure. All paths are relative. The page writes text with `textContent` and never uses `innerHTML`.
  - **Permissions.** The workflow has `permissions: {}`. The job `update` has `contents: read` and `issues: write`, checks out with `persist-credentials: false`, updates the issue and uploads the site. The job `deploy` needs `update`, has only `pages: write` and `id-token: write`, and uses the environment `github-pages`. If Pages is off, only `deploy` fails, and its log says why. Each action is pinned to a commit SHA. No step puts comment text or a user name into a shell command. Sum by name in a `Map`.
  - **Test rows, with a stub for `gh`.** Each row prints `ok <n> - LB<k>: <text>`, and the suite exits nonzero if a row fails.
    - LB1 rank order. With 101 users the issue shows 100, stays under 65,536 characters with the longest names, and `data.json` holds 101. The issue text holds no `@`.
    - LB2 lifetime bugs, with an "n/a" that adds nothing.
    - LB3 a repeated run counts once. The newest post of one user wins. If A posts, B copies and A posts again, the run counts for A with A's newest numbers. A comment that is older than A's post but edited later does not take the run.
    - LB4 a deleted post is gone.
    - LB5 a hostile comment changes nothing else: HTML, a table break, a mention, the markers, two JSON blocks, a repeated key, a table that differs from its JSON, one above each limit, a model named `constructor`, and an absent author. Also no issue, two issues and a wrong marker write nothing.
    - LB6 the issue text and `data.json` hold the same numbers, and the issue says "self-reported".
    - LB7 101 comments on two pages all count, and a failed second page writes nothing and exits 1.
    - LB8 the workflow file: no comment text and no user name in a `run:` step or an expression, the start rule for each event, the concurrency group, and the permissions of each job.
    - LB9 with a stub document, the page shows the numbers of `data.json` and says "self-reported", also when `charts.mjs` is absent.
- Done when: `bash .github/leaderboard.test.sh`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

### Task 3.3: The seven charts
- Files: `.github/leaderboard-site/charts.mjs`, `.github/leaderboard-charts.test.sh`
- Plan slice: `charts.mjs` has one pure function per chart, from `data.json` to numbers, and one small part that draws plain SVG with no outside library. The charts are, in order: total against mean difficulty with lines of equal task count (PIN-19), tokens per difficulty point with its text (PIN-20), tokens per merged task by WAR version with its note (PIN-21), rating accuracy by WAR version with its note and the count of tasks not compared (PIN-22), fixed bugs per difficulty point by writer model and by fixer model (PIN-23), tokens by model per month (PIN-24), and token share by agent type (PIN-25). A group's ratio is its summed top number divided by its summed bottom number, never a mean of ratios. Each group shows "N runs by M users", and a group with fewer than 5 runs is gray, has a dashed edge and says "few runs" (PIN-26). Charts 3 and 4 say that most versions stay gray until many people post. In the month chart the gray rule applies to a point, not to the line. A group never mixes two formula numbers (PIN-30). A group whose bottom number is 0 shows "n/a" and draws no mark. Versions sort by number. Show the 7 models with the most tokens and "other". With no usable run, a chart says "no data yet". Group with a `Map`. Build SVG with `createElementNS` and write labels with `textContent`. Colors work in dark mode. A run with "n/a" for a number that a chart needs is left out of that chart, and the chart says how many. The bug chart carries the note of PIN-23. Token sums include input, output and both cache counts, and the charts say so. Each row prints `ok <n> - CH<k>: <text>`, and the suite exits nonzero if a row fails. Rows CH1 to CH7, one per chart, each with a run that lacks a number, and each checks the drawn marks and the note. CH3 also tests 4 and 5 runs. CH3 and CH5 test a zero. CH8: with a stub document, the module that `index.html` loads draws seven charts from a fixture `data.json`, each with its number of runs and of left-out runs.
- Done when: `bash .github/leaderboard-charts.test.sh`
- requiresTest: true
- requiresPackaging: false
- deps: [3.1]
- target repo: superproject

### Task 3.2: The privacy text and the README
- Files: `PRIVACY.md`, `README.md`, `GLOSSARY.md`, `docs/adr/0066-a-public-number-comes-from-a-script.md`
- Plan slice: read both new `PRIVACY.md` rows again (Tasks 1.2 and 2.1) and correct them if the landed code differs. Each says what, where, why, how long and how to delete. The post row says that a post is public, shows the GitHub name and time, and that a small run shows the numbers of single tasks. It also says that older versions of the tables stay in the edit history of the issue after a delete, and that a user can ask the operator to remove them. In the README, explain both tables, how to turn on `leaderboard.post`, what `true` means in a shared config, and the difficulty score. Put the delete steps under the heading `Delete a leaderboard post`. Correct the README section and the GLOSSARY entry about `/war-review`: it has more than one offer and writes more than the review file. Add the terms of this plan to the glossary. Use the next free ADR number if 0066 is taken.
- Done when: `bash .github/privacy-inventory.test.sh && grep -F 'leaderboard.post' README.md && grep -E '^#+ Delete a leaderboard post$' README.md && node --test skills/war/assets/prompt-surface-budgets.test.mjs`
- requiresTest: false
- requiresPackaging: false
- deps: []
- target repo: superproject

## Phase 4 — Release

### Task 4.1: The release
- Files: `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `README.md`, `CHANGELOG.md`
- Plan slice: move the four version slots to the next free patch above the live base (PIN-18). The live base is the version on `origin/dev/2026-12-31-directory-build` (0.22.1), because this branch is stacked on it: run `git fetch origin` before the bump. The notes say first that posting is off by default and that WAR asks before each post.
- Done when: `node --test skills/war/assets/version-slots.test.mjs`
- requiresTest: false
- requiresPackaging: false
- deps: []
- target repo: superproject

## Deferred validations (backstops)

- The Action updates the real issue and the real site · why deferred: it runs only from `master` and needs the issue and Pages · runner: the operator creates the issue and turns on Pages, then posts one own run and deletes it again. GitHub stops the daily start after 60 quiet days, and the operator then turns it on again
- The site is readable on a phone and in dark mode · why deferred: it needs a person's eye · runner: the operator, after the first deployment
- The charts show a cluster, or show that there is none · why deferred: it needs many posted runs · runner: the operator, on the site
- The difficulty score, the outcome score and the bug count match real experience · why deferred: they need several runs with the new field · runner: the operator reads the glaring differences of the first three runs in `/war-review` and adjusts the constants

## Notes / conscious deviations

- Anthropic's answer on policy rule 1.G is open. The operator decided on 2026-12-31 that this plan does not wait for it. If the answer is no for session logs, assumption A7 names the smaller form.
- The operator saw four questions on charts 2, 3, 5 and the version groups and did not choose. So the first rulings stay, and the plan only adds notes that keep the charts honest. The operator later chose exact WAR versions for the version groups, never minor versions. The Red Team session passed this choice on, and it equals the first ruling. Other forms were: tokens per merged task against mean difficulty, tokens per difficulty point by version, the share of tasks that needed no second fix, and groups by minor version.
- The interview's usage comment for this plan is not posted, because the operator requires a yes first.

## Re-check after the directory build merge

The Lead does this once, before the launch.

Done on 2027-01-02 at `4265207d`, the tip of `dev/2026-12-31-directory-build`. The operator said "Build em all. Don't wait", so this plan is stacked on that branch and does not wait for the merge. Results: each edit place is there by its text. End states 1 to 10, 12 and 13 are red. The `.github/` fix in `war-config.test.mjs` landed. ADR 0066 is free. Free bytes below the hard limit: `skills/war/SKILL.md` 5,760 and `GLOSSARY.md` 16,706. The other edited `SKILL.md` files and `schemas.md` have no limit. The trial build has 427 files, takes `skills/` and leaves out `.github/`. The text about CI in `CLAUDE.md` and ADR 0030 stays true. The next patch is 0.22.2. End state 10 and Task 4.1 now name the directory build branch. Tasks 1.2 and 2.1 now hold the agent labels, the operator notes, and the exact counts of the privacy suite. A trial with stub files showed which pinned files turn that suite red, so Tasks 1.1, 1.3 and 2.2 hold a rule for them. The README and `.github/leaderboard.mjs` do not turn it red.

1. Find each edit place by its text. The steering plan and the directory build plan change some of the same files.
2. Run End states 1 to 10, 12 and 13 again. Each must be red.
3. Read `PRIVACY.md` and rows PV1 to PV4: the columns, how a store or a post matches a row, the exceptions, and the count of posts to the author's repository.
4. Check that the `war-config.test.mjs` fix for `.github/` suites landed. Without it, the new suites turn that test red.
5. Check that ADR 0066 is free.
6. Measure the free bytes of the edited `SKILL.md` files, `schemas.md` and `GLOSSARY.md`.
7. Add the `leaderboard` section in the same form as `interview` and `hooks`.
8. Check the run record and phase result fields that Task 1.2 reads, because the steering plan changes them.
9. Check the include list of the directory build: the new assets under `skills/` ship, and `.github/` does not.
10. Read the text about CI in `CLAUDE.md` and ADR 0030. It must stay true with a third workflow.
11. Fetch `master` and take the next patch above it.

## Open decisions

None.
