# WAR in Anthropic's plugin directory — a slim build, less data, clear privacy text

**Evidence consumed** — one row per linked artifact:
- `https://code.claude.com/docs/en/plugins/publish.md`, `https://claude.com/docs/directory/publish.md`, `https://claude.com/docs/plugins/submit.md`, `https://claude.com/docs/plugins/pre-submission-checklist.md`, `https://claude.com/docs/plugins/platform-support.md` (2026-12-31) · read
- the Anthropic Software Directory Policy, article 13145358 (dated 2026-10-27) · read by a subagent; rule 1.G read again by the author
- the Anthropic Software Directory Terms, article 13145338 · unread: the operator accepts them in the portal
- issue #2954 (an outside `/war-review` report) · read
- `skills/war-review/SKILL.md`, `skills/war-review/references/offer-issue.md` at `e11ebe00` · read
- issue #2436 (body + 9 comments) · read in the operator's side chat of 2026-12-31; the operator's decision there is PIN-6. The body was read again on 2026-12-31: it holds its own copy of the template
- the artifacts of issue #2436: `docs/plans/2026-10-26-interview-fork-trials-and-pair-beats.md` (its Trials run rows), `DEFAULTS.interview` in `skills/war/assets/war-config.mjs`, the `interview.*` bullet in `skills/war-room/SKILL.md`, the `trials per merged plan` row in `skills/war-review/SKILL.md` · read
- workflow run `wf_2268da38-81e`, an artifact of issue #2436 · unread: it is a run of a past session, and no claim here rests on it
- `hooks/reply-standard/card.py`, `hooks/reply-standard/gate.py`, `skills/_shared/war-memory-mcp.mjs`, `skills/war-strategy/references/fork-trials.md`, `skills/war-strategy/references/plan-interview.md`, `.github/workflows/memory-audit.yml` at `e11ebe00` · read
- `docs/plans/2026-12-30-steer-a-running-phase.md`, its `Files:` rows at `e11ebe00` · read: that run edits many of the same files

**Trials run** — one row per trial:
bounds: wall 600 s · cmd 120 s · excerpt 20 · config: .claude/war/config.json (section absent) · overrides: none · trial tier: opus (session)
tokens: n/a · wall: 2 min (source: n/a)
escape-guard: clean
budget-check: not asked (no usage reading)
- TRIAL-1 · fact · can a filtered build with rewritten links pass the strict directory check, and does a second publish of one version do nothing? · settles: D1, D3, D4, D10 · if yes: one script and one Action · if no: a separate repository · bound: wall 600 s · cmd 120 s · base: e11ebe00c1742a266b0b71048386735d5b3b3d09 · sandbox: `<scratchpad>/trial-1` · guard: snapshot 0 / baseline 0 · cap: unenforced · result: settled — yes · removed: `<scratchpad>/trial-1` · wall: 1 min · the publish half has no command here: the red-team's `trial-replay` probe repeated it with a local bare remote, and rows DB3 to DB5 test it
    ```
    command: cat > ../b.mjs <<'EOF' && node ../b.mjs ../b && git show d15c7845:.claude-plugin/icon.png > ../icon.png && HOME=$(mktemp -d) claude plugin validate ../b --profile directory --strict >/dev/null 2>&1; echo "strict without icon: $?"; cp ../icon.png ../b/.claude-plugin/icon.png && node -e 'const f="../b/.claude-plugin/plugin.json",j=JSON.parse(fs.readFileSync(f));j.icon="./.claude-plugin/icon.png";fs.writeFileSync(f,JSON.stringify(j))' && HOME=$(mktemp -d) claude plugin validate ../b --profile directory --strict >/dev/null 2>&1; echo "strict with icon: $?"
    import{execFileSync as x}from'node:child_process';import{mkdirSync,copyFileSync,writeFileSync,readFileSync,statSync}from'node:fs';import{dirname as d,posix as p}from'node:path'
    const o=process.argv[2],all=x('git',['ls-files'],{encoding:'utf8'}).trim().split('\n')
    const keep=f=>/^(\.claude-plugin\/plugin\.json$|hooks\/|skills\/|agents\/|docs\/adr\/|docs\/seed\/|README\.md$|GLOSSARY\.md$|LICENSE$)/.test(f)&&!/\.test\.(mjs|sh)$|test-harness|(^|\/)fixtures\//.test(f)
    const k=all.filter(keep),K=new Set(k),A=new Set(all),is=(S,t)=>S.has(t)||[...S].some(f=>f.startsWith(t.replace(/\/$/,'')+'/'))
    let n=0,bad=[],e=0
    for(const f of k){mkdirSync(d(o+'/'+f),{recursive:true});copyFileSync(f,o+'/'+f);if(statSync(o+'/'+f).mode&73)e++
    if(!f.endsWith('.md'))continue
    let fence=false;const s=readFileSync(f,'utf8').split('\n').map(l=>{if(/^\s*(```|~~~)/.test(l))fence=!fence;if(fence)return l
    return l.replace(/\]\(([^)\s#]+)(#[^)\s]*)?\)/g,(m,u,h='')=>{if(/^[a-z]+:/i.test(u))return m
    const r=u.startsWith('${CLAUDE_PLUGIN_ROOT}/'),t=r?u.slice(22):p.normalize(p.join(p.dirname(f),u));if(is(K,t))return m
    if(!r&&is(A,t)){n++;return'](https://github.com/Ljferrer/WorkAuditRefine/blob/HEAD/'+t+h+')'}bad.push(f+' -> '+u);return m})}).join('\n');writeFileSync(o+'/'+f,s)}
    console.log('files',k.length,'rewritten',n,'unresolved',bad.length,'executable',e);bad.forEach(b=>console.log(b))
    EOF
    observed: files 419 rewritten 167 unresolved 1 executable 25
    observed: docs/adr/0047-agent-card-pointer-skeleton-plugin-root-anchored.md -> ${CLAUDE_PLUGIN_ROOT}/skills/…
    observed: strict without icon: 1
    observed: strict with icon: 0
    ```
- TRIAL-2 · sweep · End states 1 to 9 at the base, in their first form (TRIAL-4 replaces it) · bound: wall 600 s · cmd 120 s · base: e11ebe00c1742a266b0b71048386735d5b3b3d09 · sandbox: `<scratchpad>/trial-2` · guard: snapshot 0 / baseline 0 · cap: enforced (Python timeout) · E1 to E9: parse ok · exit 1 · token no · red · reach: each End state has its owning task in the Critical path block · removed: `<scratchpad>/trial-2` · wall: 1 min
- TRIAL-3 · sweep · End state 11 at the base, in its first form (TRIAL-4 replaces it) · bound: wall 600 s · cmd 120 s · base: e11ebe00c1742a266b0b71048386735d5b3b3d09 · sandbox: `<scratchpad>/trial-3` · guard: snapshot 0 / baseline 0 · cap: enforced (Python timeout) · E11: parse ok · exit 1 · token no · red · reach: End state 11 has Task 1.4 in the Critical path block · removed: `<scratchpad>/trial-3` · wall: 1 min
- TRIAL-4 · sweep · End states 1 to 9 and 11 in their present form, at the base · bound: wall 600 s · cmd 120 s · base: c4c825e4b144ec9c4853d8c1244f7debd47876dc · sandbox: `<scratchpad>/t4` · guard: snapshot 0 / baseline 1 (the patched plan file and one branch of another session, both known) · cap: enforced (Python timeout) · E1 to E9 and E11: parse ok · exit 1 · token no · red · control: with fake rows each check passes for correct work and fails for a failed row, an absent row, or a lower, skipped, minor or major version · reach: each End state has its owning task in the Critical path block · removed: `<scratchpad>/t4` · wall: 1 min

## Context — the gap / problem

- Anthropic's official marketplace holds only Anthropic's own plugins. Other plugins go through the plugin directory (verified: `anthropics/claude-plugins-official` README on 2026-12-31).
- The directory refuses hooks and local MCP servers from an organization that is not Verified. WAR has both (verified: publish.md on 2026-12-31).
- Policy rule 1.G forbids software that extracts data from Claude's memory or changes Claude's behavior across sessions. WAR's lessons can fall under it (verified: policy article 13145358 on 2026-12-31).
- The repository has 1,611 files. Over 512 files, a reviewer must check the plugin (verified: `git ls-tree` at `e11ebe00`, checklist on 2026-12-31).
- `/war-strategy` tells Claude to post the plan path, token count and time on the public issue #2436, with no question first (verified: `fork-trials.md` "The usage comment" at `e11ebe00`). An outside user's session posted there twice (verified: issue #2436 (2026-12-31)).
- `/war-review` drafts an issue for WAR's repository and asks first, but it does not say what to leave out (verified: `offer-issue.md` at `e11ebe00`). An outside user's report shows their plan path and details of their project (verified: issue #2954 (2026-12-31)).
- `card.py` writes the first 80 characters of each prompt to `card.log`. No code reads that file (verified: grep at `e11ebe00`).
- `card.py`, `meter.py` and `card.md` come from another author. The README says that they are byte-for-byte copies, but WAR changed British to American spelling in all three after the import (verified: README "Reply Standard hooks", `git diff 7fbedabf 544d7228` on 2026-12-31).
- `subagent-stop.py` writes the counts of each seat's reply to `subagent-meter.log`. No code reads that file (verified: grep at `e11ebe00`).
- Older WAR versions left `card.log` files in their own version folders. A new `gate.py` cannot reach them (verified: a sandbox run and the plugin cache on 2026-12-31).
- The body of issue #2436 tells each session to post a comment, with no question, and its template has the plan path (verified: issue #2436 body (2026-12-31)).
- The `memory_query` tool has no annotations. Policy 5.E requires them (verified: `war-memory-mcp.mjs` at `e11ebe00`, policy on 2026-12-31).

## Pivotal constraints

- This plan runs after the pull request of `docs/plans/2026-12-30-steer-a-running-phase.md` merges. On 2026-12-31 the operator replaced this wait: the plan runs on a branch stacked on the steering branch. Both change `war-config.mjs`, `war-config.test.mjs`, `skill-doc-contracts.test.mjs`, `skills/war-room/SKILL.md`, `schemas.md`, the README, `GLOSSARY.md`, `CLAUDE.md`, `CHANGELOG.md` and the two manifests.
- After that merge and before the launch, the Lead does the checks in `## Re-check after the steering merge`.
- The working branch holds `.claude-plugin/icon.png` before Phase 2 starts. It is committed with this plan.
- The operator does these steps outside the run: request Verified status, ask Anthropic about rule 1.G, submit the plugin.
- After this plan's pull request merges, the operator or the release session edits the body of issue #2436. Ask 3 then says that the comment is opt-in and that WAR asks first. The template loses `<plan path>`.
- A push made with the Action's own token starts no other Action.

**Critical path** — one line per End state:
- End states 1, 2, 3, 4 ← Task 2.1 (bottleneck: Task 2.1, because the build decides what users get)
- End state 5 ← Task 1.1 · End state 6 ← Task 1.2 (Task 1.1 adds the config key) · End state 7 ← Task 1.3
- End state 8 ← Task 3.1 ← Tasks 1.1, 1.2, 1.4 (the text states what is left after them)
- End state 9 ← Task 4.1 · End state 10 ← the gate · End state 11 ← Task 1.4

## Resolved design tree

| # | Decision | Resolution | Source | Landing class |
|---|----------|------------|--------|---------------|
| D1 | Home of the build | a generated `directory` branch in this repository | PIN-1 · (user) Q1 | slice (T2.1) |
| D2 | Features | the full WAR, equal to the operator's own marketplace. The submission waits for the answer on rule 1.G | PIN-2 · (user) Q2 | guardrail ‡ |
| D3 | What starts a build | a GitHub Action, when a new version reaches `master` | PIN-3 · (user) Q3 | end-state |
| D4 | Safety of the Action | it validates before it pushes, appends one commit, and never force-pushes. It publishes only a version above the one at the tip of the branch. An equal or older version is a no-op. A person can also start it by hand on `master` | PIN-4 · (user) Q6, (user) 2026-12-31 for the version rule and the manual start | guardrail ‡ |
| D5 | Icon | the operator's own drawing on a dark background, committed with this plan at `.claude-plugin/icon.png` | PIN-5 · (user) 2026-12-31 | context |
| D6 | Usage comment | opt-in through `interview.postUsageComment`, default `false`. When it is on, WAR shows the exact text and asks before each post. The text has no plan path | PIN-6 · (user) side chat, 2026-12-31 | end-state |
| D7 | Usage comment in unattended runs | never posts, because nobody can answer | PIN-7 · (user) Q6 | guardrail ‡ |
| D8 | Privacy text | each stored item has a reason, a place, a lifetime and a way to delete it. The purpose is to improve the user's own runs, never to collect their data or ideas | PIN-8 · (user) Q6, "I want to improve WAR, not mine people for their data and ideas" | guardrail ‡ |
| D9 | Stored data with no reason | it goes. `gate.py` deletes `card.log` on each `card.py` call, so `card.py` does not change | PIN-9 · [assumed: this follows from PIN-8 — if wrong: keep the log and state a reason] | end-state |
| D10 | Links to files outside the build | the build changes them to GitHub links at the source commit | PIN-10 · (verified: TRIAL-1 at `e11ebe00`) | slice (T2.1) |
| D11 | Place of the build tools | `.github/`, so no build tool ships to users | PIN-11 · (verified: a full gate run in a red-team sandbox on 2026-12-31, once one test in `war-config.test.mjs` accepts `.github/`) | slice (T2.1) |
| D12 | Tool annotations | title, `readOnlyHint: false`, `destructiveHint: false`, `openWorldHint: false`. The server can append a query-log line, so "read-only" would be false | PIN-12 · (verified: policy 5.E names `readOnlyHint`, `destructiveHint` and `title`, on 2026-12-31) [assumed: the strict reading of "read-only" — if wrong: one word changes] | slice (T1.3) |
| D13 | Issue #2436 | stays open and pinned. The pull request refers to it and does not close it | PIN-13 · (user) side chat, 2026-12-31 | context |
| D14 | The `/war-review` issue | stays, with the same question first. The draft leaves out the plan path, plan, project, branch and file names of the user's project, and quoted project text. Random run ids, status words, counts and WAR's own file names stay. A run id made from a plan name goes | PIN-14 · (user) 2026-12-31, who accepts less context in outside reports | end-state |
| D15 | A public usage leaderboard | its own plan, after this one | PIN-15 · (user) 2026-12-31 | context |
| D16 | Release size | this plan and the leaderboard plan each release as one patch, +0.0.1 | PIN-16 · (user) 2026-12-31 | slice (T4.1) |
| D17 | Version after Anthropic accepts WAR | 1.0.0, as a separate release after this plan. This plan's own release stays +0.0.1 | PIN-17 · (user) 2026-12-31 | context |
| D18 | The seat log `subagent-meter.log` | opt-in through `hooks.seatMeter`, default `false`. Its reason: after plans complete, a person can look at the seat scores of many plans together, to improve WAR. The file stays on the user's computer, and WAR never sends it | PIN-18 · (user) 2026-12-31 | end-state |
| D19 | `card.log` files of older versions | WAR deletes nothing outside its own version folder. `PRIVACY.md` and the release notes say where the old files are and give one delete command | PIN-19 · (user) 2026-12-31 | slice (T3.1, T4.1) |
| D20 | The seed-candidate search | the search for `Seed-candidate: <slug>` on GitHub stays before the yes. `PRIVACY.md` states it. The promise reads: WAR posts nothing to its author without the user's yes | PIN-20 · (user) 2026-12-31 | slice (T3.1) |
| D21 | Proof of full features | a test compares the build with the source file by file, and runs the hooks, the main commands and the MCP server from the build | PIN-21 · (user) 2026-12-31 | end-state |
| D22 | The older rows and the session id of `meter.log` | "Remove them": after each `meter.py` call, `gate.py` keeps only the last row, without the session id. The imported scripts do not change | PIN-22 · (user) 2027-01-01, issue #3006 | slice (T5.1) |

## Assumptions ledger

| ID | Assumption | Basis | Blast radius if wrong | Check |
|----|-----------|-------|----------------------|-------|
| A1 | Anthropic accepts WAR's memory use under rule 1.G | none: the operator asks | no submission; a reduced build needs its own plan | backstop 1 |
| A2 | Claude Code installs on a GitHub runner and validates with no login | the npm package 2.1.358 installs and passes the check on macOS with an empty HOME and no login (red-team, 2026-12-31). Linux was not tried | the Action fails closed and pushes nothing | backstop 2 |
| A3 | `.github/*.test.sh` is in the gate | `repo-gate.mjs` walks `.` and skips only `.git`, `.claude`, `node_modules`. The red-team's gate run found the suites there. One test in `war-config.test.mjs` goes red until Task 2.1 changes it | two tests never run | End state 10 |
| A4 | the steering run adds fewer than 80 runtime files | its `Files:` rows name about 5 | the build passes 512 files | End state 2 |
| A5 | `workflow-template.js` (897 KB) may stay one file | the checklist holds it for a reviewer and does not refuse it | a slower review | None: accepted |

## Non-goals / deferred

- A build with fewer features, or with the memory parts off.
- A split of `workflow-template.js`.
- A change to what `/war` files as issues in the user's own repository.
- Edits to old comments on issue #2436, or to issue #2954. The body of #2436 does change, outside the run.
- The 1.0.0 release (PIN-17). It waits until Anthropic accepts WAR.
- The usage leaderboard (PIN-15). The operator's wishes for its plan:
  - it shows good use of WAR, so it ranks by merged tasks or landed phases and shows tokens per merged task beside them. It never ranks by tokens alone
  - `/war-strategy` itself estimates the difficulty of each task and plan, before the run
  - it says if a plan is greenfield (new code) or brownfield (existing code), and how complex the existing repository is. Git gives the measure: the share of changed lines in existing files, and the repository's size and age
  - a second table counts the bugs found, split by severity, over the full lifetime of each user, not by plan or phase. WAR stores counts, never the text of a finding
  - it releases as one patch, +0.0.1 (PIN-16)
  - it is opt-in, asks before each post and lives on GitHub

## New domain terms · Recommended ADRs

- **Directory build:** the generated copy of WAR on the `directory` branch, for Anthropic's plugin directory.
- New ADR: "WAR stores nothing without a stated reason, and posts nothing to its author without a yes."

## Commander's Intent

- **Purpose:** people can find and install the full WAR from Anthropic's plugin directory. They can trust it, because WAR states what it stores and why. The operator's own marketplace works as today.
- **Method:** first remove what WAR sends or stores without need. Then build a slim copy from each release with one script and one Action. Then write the privacy text from the code.
- **Mechanism latitude:** the script's internals, the link rewrite, the branch name, the Action's layout, the test fixtures and the layout of `PRIVACY.md` are the implementer's choice. Substituting any of these mechanisms while the End states and binding guardrails hold is not a plan deviation and warrants no issue.
- **Binding guardrails:**
  - The directory build and the operator's marketplace have the same features (PIN-2).
  - The Action validates before it pushes, and it never force-pushes (PIN-4).
  - WAR posts nothing to the author's repository without the user's yes for that exact text. Unattended runs never post (PIN-7).
  - Each stored item has a stated reason. An item with no reason is removed, not explained away (PIN-8).
  - This run does not change `card.py`, `meter.py` and `card.md`.
  - The run submits nothing to Anthropic.
- **End state:**
  1. One command makes the build from a commit. The build has each tracked runtime file with its file mode, and no test, fixture or build tool. Its hooks, main commands and MCP server give the same results as the source (PIN-21) · check: `set -o pipefail && bash .github/directory-build.test.sh | sed -nE 's/^ok [0-9]+ - (DB1|DB6): .*/\1/p' | sort -u | grep -c . | grep -x 2` · red at base: TRIAL-4
  2. The build of this repository has at most 512 files and no relative link to a missing file · check: `set -o pipefail && bash .github/directory-build.test.sh | grep -E '^ok [0-9]+ - DB2: '` · red at base: TRIAL-4
  3. The real build passes the strict directory check · check: `o=$(mktemp -d) && node .github/directory-build.mjs build "$o/b" && claude plugin validate "$o/b" --profile directory --strict && echo DIRECTORY-OK` · red at base: TRIAL-4
  4. Publish adds one commit for a version above the tip, does nothing for an equal or older version, and pushes nothing after a failed check (PIN-3, PIN-4) · check: `set -o pipefail && bash .github/directory-build.test.sh | sed -nE 's/^ok [0-9]+ - (DB[345]): .*/\1/p' | sort -u | grep -c . | grep -x 3` · red at base: TRIAL-4
  5. The usage comment is off by default. When it is on, the text and the question come first, the plan path is absent, and unattended runs never post (PIN-6, PIN-7) · check: `set -o pipefail && node --test --test-reporter=tap skills/war/assets/war-config.test.mjs | grep -E '^ok [0-9]+ - postUsageComment defaults to false$' && bash skills/war-strategy/war-strategy-structure.test.sh | sed -nE 's/^ok.*(usage comment (asks first|has no plan path|never posts under --afk))$/\1/p' | sort -u | grep -c . | grep -x 3` · red at base: TRIAL-4
  6. After a prompt, no file of the Reply Standard hooks holds prompt text (PIN-9). The seat log exists only if the user turns it on (PIN-18) · check: `set -o pipefail && bash hooks/reply-standard/gate.test.sh | sed -nE 's/^ok [0-9]+ - (no prompt text on disk|no seat log by default)$/\1/p' | sort -u | grep -c . | grep -x 2` · red at base: TRIAL-4
  7. `memory_query` carries its annotations · check: `set -o pipefail && node --test --test-reporter=tap skills/_shared/war-memory-mcp.test.mjs | grep -E '^ok [0-9]+ - annotations[^#]*$'` · red at base: TRIAL-4
  8. `PRIVACY.md` names each item that WAR stores or sends, with what, where, why, how long and how to delete it (PIN-8). The README links to it · check: `set -o pipefail && bash .github/privacy-inventory.test.sh | sed -nE 's/^ok [0-9]+ - (PV[1234]): .*/\1/p' | sort -u | grep -c . | grep -x 4` · red at base: TRIAL-4
  9. The four version slots move together to the next patch above the steering release, which is the live base of this stacked branch (PIN-16) · check: `node --test skills/war/assets/version-slots.test.mjs >/dev/null && git fetch -q origin dev/2026-12-31-2026-12-30-steer-a-running-phase && b=$(git show origin/dev/2026-12-31-2026-12-30-steer-a-running-phase:.claude-plugin/plugin.json | jq -r .version) && v=$(jq -r .version .claude-plugin/plugin.json) && [ "$v" = "$(echo "$b" | awk -F. '{print $1"."$2"."$3+1}')" ] && echo "RELEASE $v"` · red at base: TRIAL-4
  10. The repository gate passes with the two new shell suites in it · gate: `node skills/war/assets/repo-gate.mjs`
  11. The `/war-review` issue draft leaves out the names and text of the user's project, and WAR still asks before it files (PIN-14) · check: `set -o pipefail && node --test --test-reporter=tap skills/war/assets/skill-doc-contracts.test.mjs | grep -E '^ok [0-9]+ - war-review issue draft[^#]*$'` · red at base: TRIAL-4

## Build order (for /war)

Phase 1 (send and store less) → Phase 2 (the build) → Phase 3 (the privacy text) → Phase 4 (release) → Phase 5 (one row in `meter.log`, added after the operator's ruling).

## Phase 1 — Send and store less

### Task 1.1: The usage comment and the seat log are opt-in
- Files: `skills/war/assets/war-config.mjs`, `skills/war/assets/war-config.test.mjs`, `skills/war-strategy/references/fork-trials.md`, `skills/war-strategy/references/plan-interview.md`, `skills/war-strategy/war-strategy-structure.test.sh`, `skills/war-room/SKILL.md`, `skills/war/references/schemas.md`, `docs/adr/0044-authoring-contract-and-merged-artifact.md`
- Plan slice: Two keys, both opt-in. First, add the boolean key `interview.postUsageComment`, default `false`, beside `alwaysAskAdvancedPlanning`: DEFAULTS, validation, unknown-key list, `/war-room` bullet and `schemas.md` line (PIN-6). A config that is absent or unreadable means off. Rewrite "The usage comment" and its pointer in `plan-interview.md`: when the key is `true`, show the exact text, ask, and post only after a yes. Remove `<plan path>` from the template. Under `--afk`, post nothing (PIN-7). `fork-trials.md` becomes the only home of the template: remove "The issue body holds the template". Both files call the post the one network write, and the phrase wraps over a line break: find it with `grep -rin 'network write' skills`. Rewrite the sentence in `fork-trials.md` "The usage comment" and the one in `plan-interview.md` "Terminal state". The sentence "No network write of any kind" stays. Second, add the boolean key `hooks.seatMeter`, default `false`, beside `replyStandard` in the same places (PIN-18). Task 1.2 reads that key in `gate.py`. Node tests: `postUsageComment defaults to false` and `seatMeter defaults to false` read DEFAULTS. Two more tests check that the `/war-room` bullets and the `schemas.md` lines name the keys. The titles have no `#`. Shell rows: delete the row that pins 'After the file is written, post the usage comment on #2436' and assert that the sentence is absent. Take "The usage comment" text and the "Terminal state" text, join their lines, fail if one is empty, then add four rows. Each `ok` line ends with the exact name: `usage comment asks first` (both texts are conditional on the key and ask first), `usage comment has no plan path`, `usage comment never posts under --afk`, `usage comment old duty absent` (no 'After the plan file is written' and no 'issue body holds the template'). Show each row red with only its own text old. Record the change in ADR 0044.
- Done when: `node --test skills/war/assets/war-config.test.mjs && bash skills/war-strategy/war-strategy-structure.test.sh`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

### Task 1.2: No prompt text on disk, no seat log by default
- Files: `hooks/reply-standard/gate.py`, `hooks/reply-standard/gate.test.sh`, `hooks/reply-standard/subagent-stop.py`
- Plan slice: on each `card.py` call, `gate.py` deletes `card.log` beside it before it exits. It does so when `card.py` ran, raised or exited, when the hooks are off, and when a WAR command skips the card (PIN-9). A failed delete stays silent, like each other fault of the gate. Do not change `card.py`. Run `subagent-stop.py` only if `hooks.seatMeter` is exactly `true` and `hooks.replyStandard` is not `false`. An absent or unreadable config means no seat log (PIN-18). Update two docstrings. In `gate.py`, "stay byte-for-byte" becomes "are changed only in spelling". In `subagent-stop.py`, the reason becomes the one of PIN-18, and the text says that the log is opt-in. Row `no prompt text on disk`: put a marker word in the first 80 characters of a prompt that is not a WAR command, assert that the card was printed, and assert that no file in the temporary copy that ran (`$TMP`) holds the marker. Two more rows start with an old `card.log`: one with `replyStandard: false`, one with a `/war` prompt. Row `no seat log by default`: a seat stop with no config writes no `subagent-meter.log`. The existing seat-log cases set `seatMeter: true`. Show the first and the last row red without the edit.
- Done when: `bash hooks/reply-standard/gate.test.sh && git diff --quiet e11ebe00 -- hooks/reply-standard/card.py hooks/reply-standard/meter.py hooks/reply-standard/card.md`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

### Task 1.3: Annotations on the memory tool
- Files: `skills/_shared/war-memory-mcp.mjs`, `skills/_shared/war-memory-mcp.test.mjs`
- Plan slice: add the annotations of PIN-12 to the `TOOL` object, with a comment that names the query-log line as the reason for `readOnlyHint: false`. The title is `Search WAR lessons`, in `annotations.title`. The header comment and `TOOL.description` say "read-only" today: reword both to "never changes a lesson; appends one query-log line when `local` names an existing directory". Test the annotations through `tools/list`. Name the test `annotations …`, with no `#` in the title. The test of the serialized schema caps it at 1,400 bytes, and it has 1,374 bytes at the base. The annotations need 112 bytes. First shorten text that says a thing twice, but keep each calling rule that the tests pin. If that is not enough, raise the cap to the new size and give the reason in the test comment.
- Done when: `node --test skills/_shared/war-memory-mcp.test.mjs`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

### Task 1.4: The friction issue names no project
- Files: `skills/war-review/references/offer-issue.md`, `skills/war/assets/skill-doc-contracts.test.mjs`
- Plan slice: in the draft step, list what the title and the body leave out: the plan path, plan, project, branch and file names of the user's project, and quoted text from it (PIN-14). Replace each with a neutral word, for example "the plan" or "task 6.1". The list of what stays is closed: random run ids, status words, counts, the operating system, the plugin version and WAR's own file names. Anything else goes or becomes a neutral word: free-text reasons, issue numbers, commit ids and absolute paths of the user's repository. A scavenged or old run id contains the plan name, so it becomes "a scavenged run" or "an old run". Keep the question before the filing. If the reviewed repository is WAR's own, the names stay, because they are the evidence. The local review file keeps all names. Name the test `war-review issue draft …`, with no `#` in the title.
- Done when: `node --test skills/war/assets/skill-doc-contracts.test.mjs`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

## Phase 2 — The build

### Task 2.1: The build script and the Action
- Files: `.github/directory-build.mjs`, `.github/directory-build.test.sh`, `.github/workflows/directory-build.yml`, `skills/war/assets/war-config.test.mjs`, `docs/adr/0030-live-artifacts-over-stack-fragile-literals.md`, `skills/war-strategy/assets/plan-literal-lint.mjs`
- Plan slice: keep the tools in `.github/` (PIN-11). `build <out>` copies the runtime files of `HEAD` by an include list: the plugin manifest and icon, `hooks/`, `skills/`, `agents/`, `docs/adr/`, `docs/seed/`, `README.md`, `PRIVACY.md`, `GLOSSARY.md`, `LICENSE`. It leaves out only `*.test.mjs`, `*.test.sh`, `*.test-harness.*` and files under a `fixtures/` folder, and keeps each file mode (PIN-1). A runtime file such as `hooks/assert-test-in-diff.sh` stays. A relative Markdown link to a repository file outside the build becomes a GitHub link at the source commit (PIN-10). Only a link to a file that these rules leave out may change. A link that starts with `${CLAUDE_PLUGIN_ROOT}/` resolves from the build root, stays as it is, and fails the build if its target is not there. A link to a file that exists nowhere fails the build. Example paths with `…` or `<…>` and code blocks stay as they are. A build over 512 files fails. `publish <out> <remote>` validates first with `claude plugin validate --profile directory --strict`, then appends one commit to `directory`. It publishes only a version above the one at the tip, compared as numbers. For an equal or older version it does nothing and exits 0 (PIN-4). If the branch is absent, it makes the branch with one root commit. It sets its own commit author, because a runner has none. The Action runs on a push to `master` that changes `.claude-plugin/plugin.json`, and on `workflow_dispatch`, for `master` only. It has `contents: write` for its one job, one `concurrency` group, and an exact version of Claude Code, 2.1.305 or later (PIN-3). `PRIVACY.md` is defined-but-not-yet-emitted; Task 3.1 makes it, so an absent one is no error in the script. Each row prints `ok <n> - DB<k>: <text>`. Test rows: DB1 each tracked file under the include list is in the build with its mode, or matches one of the four exclusion patterns, and nothing else is there. Each file has the same bytes as in `HEAD`, except the changed links in `.md` files. A fixture with one changed byte must fail. DB2 count and links on this repository. DB3 a higher version adds one commit on the old tip, and the first publish makes an absent branch with one root commit. DB4 an equal version adds none, and an older version on a newer tip adds none. DB5 a failed check pushes nothing. DB6 runs from a build outside the repository: each command of `hooks.json` with a harmless JSON input, the main command-line tools, and the MCP calls `initialize`, `tools/list` and `tools/call`. It compares exit code and output with a temporary copy of the source, so no log lands in the checkout, and checks that each import and each `${CLAUDE_PLUGIN_ROOT}/` path of a runtime file resolves in the build (PIN-21). DB3 to DB5 use a local bare remote, a stub for `claude`, an empty HOME and `user.useConfigOnly=true`. The Action runs this suite before `publish`. In `war-config.test.mjs`, the test `none of the *.test.sh files sit under a pruned path` takes `.github/` for `.git/`: change `startsWith('.git')` to `startsWith('.git/')`. ADR 0030 (two places) and the comment in `plan-literal-lint.mjs` say that the redaction lint is the only CI job: say instead that no CI job runs the plan literal lint.
- Done when: `bash .github/directory-build.test.sh && node --test skills/war/assets/war-config.test.mjs`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

## Phase 3 — The privacy text

Before the launch of this phase, the Lead changes two comments and one command in `CLAUDE.md` and commits them on the working branch, because a worker declines that file. The redaction lint is no longer "the only thing CI runs". The "All shell tests" command becomes `find .github hooks skills`. The file has a hard limit of 16,384 bytes and had 102 bytes free at `e11ebe00`, so the edit must not make it longer.

### Task 3.1: What WAR stores and sends, and why
- Files: `PRIVACY.md`, `README.md`, `.claude-plugin/plugin.json`, `.github/privacy-inventory.test.sh`, `GLOSSARY.md`, `docs/adr/0065-no-stored-data-without-a-reason.md`
- Plan slice: write `PRIVACY.md` from the code, not from this plan. First sentence: WAR stores data to improve the user's own runs, and WAR posts nothing to its author without the user's yes (PIN-8, PIN-20). Next sentence: one log, off by default, helps to improve WAR itself, and it stays on the user's computer (PIN-18). Then one table row per item: what, where, why WAR needs it, how long it stays, how to delete it. Cover at least these items, and search the code and the skill text for more:
  - lessons, `MEMORY.md`, and the copies that `/lessons-learned` makes beside the memory folder (`.bak.*.tgz`, `.staging`, `.prev.*`)
  - `war-memory-queries.jsonl`: search words, lesson names, time, seat, and an agent or session id
  - `meter.log`: counts and a session id, no reply text, shared by all projects, no automatic delete
  - `subagent-meter.log`: the same with agent id and agent type, only with `hooks.seatMeter: true`, with the reason of PIN-18
  - under `.claude/war/`: `config.json`, `runs` (run records, staged scripts, arguments, digests, and the `-review.md` reports that `/war-review` always saves), `audit-fingerprints`, `audit-tamper`, `audit-no-agent-id`, `evidence`, `vale`
  - `.claude/teams`, `.claude/campaigns`, `.claude/red-team`, the `.claude/aot` manifest
  - the worktree folders with their `.war-task` and `.war/` files (gate logs, done-when logs), and the lines that WAR adds to `info/exclude`
  - committed files: plans, red-team reports, roadmaps, specs, lessons, and commit trailers such as `WAR-Task`
  - where `repo-gate.mjs` runs: `war-gate-times.json` and the `war-gate-*` logs in the temporary folder
  - the stores of the steering plan: in the run folder under `.claude/war/runs/`, the `status.json` file (questions, answers, notes with the operator's words, close report), the `.notes` file and the `.key` file of each launch, the run folder of `/zero-in` and the brief file of its background launch. In a worktree, `.war/profile/` holds flame graph files. In Git, the local ref `refs/war/notes/` keeps plan commits
  - one reader: the watcher of a phase reads `journal.jsonl` of Claude Code's workflow folder and copies the text of a question to `status.json`

  Say for each item who deletes it. If nothing deletes it, say so. Say also that older versions wrote `card.log` in their own version folders, where that is, and give one delete command (PIN-19). A second table lists what leaves the computer. Cover at least these, and search for more:
  - in the user's own repository: issues, comments, labels, closed issues, branches, pull requests, lessons in `memory-mined` issues, and lessons that `memory.commitLearnings` commits. All are public if the repository is public
  - pull requests to the own remote of a submodule
  - push notifications to the user's own devices, one for a question of a running phase included
  - the three posts to the author's repository that need a yes: the usage comment, the `/war-review` issue, and the seed-candidate issue, which holds the full lesson
  - the GitHub search for `Seed-candidate: <slug>` before that yes, and the label that WAR makes after it (PIN-20)
  - the optional REA setup, which asks the npm registry for a package

  For `/war-review`, say also that it reads Claude Code's own session logs of the run on this computer, that it copies only totals and problem evidence from them, and what its issue holds and leaves out. State that each post is public and shows the user's GitHub name. If an item has no honest reason, do not write one: report it as an `ask` finding. In the README, state what the hooks run on each prompt and tool call, link to `PRIVACY.md`, correct the "Log location" and seat-log paragraphs, say that WAR changed the spelling in the three imported files, and give three example prompts. Add **Directory build** to `GLOSSARY.md`. Add `icon` (`./.claude-plugin/icon.png`), `privacyPolicyUrl`, `supportUrl` and `documentationUrl` to `plugin.json`. Use the next free ADR number if 0065 is taken. Each row prints `ok <n> - PV<k>: <text>`. Test rows: PV1 finds the stores itself. It scans the shipped `hooks/`, `skills/` and `agents/` files, Markdown included, for `.claude/<folder>` paths, for known store file names and for write calls. Each hit needs a `PRIVACY.md` row or a line in a short list of exceptions with a reason. A fixture with a new store path must make it fail. PV2 no row has an empty cell. PV3 the README links to the file, and no surface says that this version keeps `card.log`. PV4 scans for `gh` writes, posts to the author's repository and issue #2436. Each kind needs a row in the second table, and the three posts are there by name.
- Done when: `bash .github/privacy-inventory.test.sh`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

## Phase 4 — Release

### Task 4.1: The release
- Files: `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `README.md`, `CHANGELOG.md`
- Plan slice: move the four version slots to the next patch above the live base (PIN-16). The live base is the version on `origin/dev/2026-12-31-2026-12-30-steer-a-running-phase` (0.22.0), because this branch is stacked on it: run `git fetch origin` before the bump. The notes say first that WAR no longer posts a usage comment without a yes and no longer keeps prompt text. They also say that a `/war-review` issue no longer names the user's project, that the seat log is now opt-in, and how to delete the `card.log` files of older versions (PIN-19).
- Done when: `node --test skills/war/assets/version-slots.test.mjs`
- requiresTest: false
- requiresPackaging: false
- deps: []
- target repo: superproject

## Phase 5 — The last row of meter.log

Added on 2027-01-01, after Phase 4. Task 3.1 asked what WAR does with the older rows and the session id of `meter.log` (issue #3006). The operator ruled "Remove them" (PIN-22). Release 0.22.1 is not merged, so this task keeps the version and adds its change to the release text.

### Task 5.1: WAR keeps one row of meter.log

- Files: `hooks/reply-standard/gate.py`, `hooks/reply-standard/gate.test.sh`, `PRIVACY.md`, `README.md`, `docs/adr/0065-no-stored-data-without-a-reason.md`, `.github/privacy-inventory.test.sh`, `CHANGELOG.md`
- Plan slice: on each `meter.py` call, before `gate.py` exits, it replaces `meter.log` beside it with the last valid row of that file, without `session_id` (PIN-22). It does so when `meter.py` ran, raised or exited, and when the hooks are off, so the rows of an earlier session go too. `card.py` must still read the row: keep the JSON Lines form, one row and one line end. Write a new file beside the log and rename it over the log, so a prompt in another session never reads half a file. If the log does not exist, create nothing. If no row is valid, delete the log. Each fault stays silent, and the exit code stays 0. Do not change `card.py`, `meter.py` or `card.md`. Do not touch `subagent-meter.log`, because PIN-18 gives a reason for its rows. Correct each text that says the older rows or the session id stay: the docstring of `gate.py`, the `meter.log` row of `PRIVACY.md`, the `meter.py` and "Log location" paragraphs of the README, the last bullet of § Consequences in ADR 0065, with a line in its decision log. Say in `PRIVACY.md` that the folders of older versions can still hold the old rows, and extend the delete command there to `meter.log` too. Delete the temporary file if the rename fails. Set the write-call count of `gate.py` in `.github/privacy-inventory.test.sh`. Add one bullet to the 0.22.1 entry of `CHANGELOG.md` and the same bullet to `## Status` of `README.md`, and extend the delete command in both: `version-slots.test.mjs` compares the two blocks. Move no version slot. Test rows in `gate.test.sh`: two replies leave one row, and it is the last one. The row has no `session_id`. Three old rows become one while the hooks are off. A malformed last line does not remove the valid row before it. `card.py` still names the faults of the last reply after the cut. The seat log keeps all its rows.
- Done when: `bash hooks/reply-standard/gate.test.sh && bash .github/privacy-inventory.test.sh && node --test skills/war/assets/version-slots.test.mjs && git diff --quiet e11ebe00 -- hooks/reply-standard/card.py hooks/reply-standard/meter.py hooks/reply-standard/card.md`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

## Deferred validations (backstops)

- Verified status and Anthropic's answer on rule 1.G · why deferred: a person at Anthropic decides · runner: the operator, before the submission
- The Action installs Claude Code, validates and pushes on GitHub · why deferred: it runs only after the merge to `master` · runner: the operator or the release session reads the first Action run and the `directory` branch after the merge. If that run fails, merge the fix and start the Action by hand
- The portal's **Validate** step passes on the `directory` branch · why deferred: it needs the operator's account · runner: the operator, before the submission
- Claude Code loads the directory build, `/war-help` prints, and `/snipe` starts an auditor from it · why deferred: it needs a live session, and row DB6 covers the hooks, tools and MCP server before the merge · runner: the release session starts `claude --plugin-dir <build>` after the first build and runs both commands
- The body of issue #2436 says opt-in, ask first and no plan path · why deferred: the text must match the released version · runner: the operator or the release session, after the merge

## Re-check after the steering merge

The Lead does this once, before the launch.

Done on 2027-01-01 at `933ee31f`, the tip of the steering branch. The operator said "Build em all. Don't wait", so this plan is stacked on that branch and does not wait for the merge. Results: each edit place is there by its text. End states 1 to 9 and 11 are red. ADR 0065 is free. The trial build has 424 files and passes the strict check with Claude Code 2.1.345. `CLAUDE.md` has 1,278 free bytes. The config sections did not change. End state 9 and Task 4.1 now name the steering branch as the live base. Tasks 1.3 and 3.1 now hold the byte cap and the new stores.

1. Find each edit place by its text. The two plans share the files that the first Pivotal constraint names.
2. Run End states 1 to 9 and 11 again. Each must be red.
3. Version: the live base is then the steering release, so this release is the next patch above it.
4. ADR number: 0065 is free only if the steering plan took 0064. If not, change the file name in Task 3.1.
5. Size: the steering plan adds 5 runtime files, so the build has about 427 files. The counts of TRIAL-1 are then history.
6. `CLAUDE.md`: measure the free bytes again. Keep the steering wording there, in the README and in `GLOSSARY.md`, because `steering-docs` tests pin it.
7. New stores for Task 3.1: `status.json`, the notes file and the run key in the run folder, the run folder of `/zero-in`, the brief file of a background launch, `.war/profile/` in a worktree, and the local ref `refs/war/notes/`.
8. New reader and new send for Task 3.1: the `/war` watcher reads `journal.jsonl` of the run and copies the text of a question to `status.json`. A question also sends a push notification.
9. Config: check that the `interview` and `hooks` sections and their `/war-room` bullets did not change.

## Notes / conscious deviations

- End state 9 holds only before the pull request merges. After the merge, the live base is the new version.

- The text that the redaction lint is the only CI job changes, because the operator chose an Action (PIN-3).
- The interview's usage comment for this plan is not posted. The operator's decision of 2026-12-31 requires a yes first.

## Open decisions

None.
