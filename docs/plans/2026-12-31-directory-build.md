# WAR in Anthropic's plugin directory — a slim build, less data, clear privacy text

**Evidence consumed** — one row per linked artifact:
- `https://code.claude.com/docs/en/plugins/publish.md`, `https://claude.com/docs/directory/publish.md`, `https://claude.com/docs/plugins/submit.md`, `https://claude.com/docs/plugins/pre-submission-checklist.md`, `https://claude.com/docs/plugins/platform-support.md` (2026-12-31) · read
- the Anthropic Software Directory Policy, article 13145358 (dated 2026-10-27) · read by a subagent; rule 1.G read again by the author
- the Anthropic Software Directory Terms, article 13145338 · unread: the operator accepts them in the portal
- issue #2954 (an outside `/war-review` report) · read
- `skills/war-review/SKILL.md`, `skills/war-review/references/offer-issue.md` at `e11ebe00` · read
- issue #2436 (body + 9 comments) · read in the operator's side chat of 2026-12-31; the operator's decision there is PIN-6
- `hooks/reply-standard/card.py`, `hooks/reply-standard/gate.py`, `skills/_shared/war-memory-mcp.mjs`, `skills/war-strategy/references/fork-trials.md`, `skills/war-strategy/references/plan-interview.md`, `.github/workflows/memory-audit.yml` at `e11ebe00` · read
- `docs/plans/2026-12-30-steer-a-running-phase.md`, its `Files:` rows at `e11ebe00` · read: that run edits many of the same files

**Trials run** — one row per trial:
bounds: wall 600 s · cmd 120 s · excerpt 20 · config: .claude/war/config.json (section absent) · overrides: none · trial tier: opus (session)
tokens: n/a · wall: 2 min (source: n/a)
escape-guard: clean
budget-check: not asked (no usage reading)
- TRIAL-1 · fact · can a filtered build with rewritten links pass the strict directory check, and does a second publish of one version do nothing? · settles: D1, D3, D4 · if yes: one script and one Action · if no: a separate repository · bound: wall 600 s · cmd 120 s · base: e11ebe00c1742a266b0b71048386735d5b3b3d09 · sandbox: `<scratchpad>/trial-1` · guard: snapshot 0 / baseline 0 · cap: unenforced · result: settled — yes · removed: `<scratchpad>/trial-1` · wall: 1 min
    ```
    observed: files 419 rewritten 167 unresolved 1 (an example path with "…" in ADR 0047)
    observed: strict without icon: 1 / strict with icon and urls: 0
    observed: published 0.21.49 parent none / already published 0.21.49 / published 0.21.50 parent 0bbc37a
    observed: 25 executable files in the build, 25 in the source
    ```
- TRIAL-2 · sweep · End states 1 to 9 at the base · bound: wall 600 s · cmd 120 s · base: e11ebe00c1742a266b0b71048386735d5b3b3d09 · sandbox: `<scratchpad>/trial-2` · guard: snapshot 0 / baseline 0 · cap: enforced (Python timeout) · E1 to E9: parse ok · exit 1 · token no · red · reach: each End state has its owning task in the Critical path block · removed: `<scratchpad>/trial-2` · wall: 1 min
- TRIAL-3 · sweep · End state 11 at the base · bound: wall 600 s · cmd 120 s · base: e11ebe00c1742a266b0b71048386735d5b3b3d09 · sandbox: `<scratchpad>/trial-3` · guard: snapshot 0 / baseline 0 · cap: enforced (Python timeout) · E11: parse ok · exit 1 · token no · red · reach: End state 11 has Task 1.4 in the Critical path block · removed: `<scratchpad>/trial-3` · wall: 1 min

## Context — the gap / problem

- Anthropic's official marketplace holds only Anthropic's own plugins. Other plugins go through the plugin directory (verified: `anthropics/claude-plugins-official` README on 2026-12-31).
- The directory refuses hooks and local MCP servers from an organization that is not Verified. WAR has both (verified: publish.md on 2026-12-31).
- Policy rule 1.G forbids software that extracts data from Claude's memory or changes Claude's behavior across sessions. WAR's lessons can fall under it (verified: policy article 13145358 on 2026-12-31).
- The repository has 1,611 files. Over 512 files, a reviewer must check the plugin (verified: `git ls-tree` at `e11ebe00`, checklist on 2026-12-31).
- `/war-strategy` tells Claude to post the plan path, token count and time on the public issue #2436, with no question first (verified: `fork-trials.md` "The usage comment" at `e11ebe00`). An outside user's session posted there twice (verified: issue #2436 (2026-12-31)).
- `/war-review` drafts an issue for WAR's repository and asks first, but it does not say what to leave out (verified: `offer-issue.md` at `e11ebe00`). An outside user's report shows their plan path and details of their project (verified: issue #2954 (2026-12-31)).
- `card.py` writes the first 80 characters of each prompt to `card.log`. No code reads that file (verified: grep at `e11ebe00`).
- `card.py` belongs to another author, and the README promises to keep it byte-for-byte (verified: README "Reply Standard hooks" at `e11ebe00`).
- The `memory_query` tool has no annotations. Policy 5.E requires them (verified: `war-memory-mcp.mjs` at `e11ebe00`, policy on 2026-12-31).

## Pivotal constraints

- This plan runs after the pull request of `docs/plans/2026-12-30-steer-a-running-phase.md` merges. Both change `war-config.mjs`, `schemas.md` and the README.
- The working branch holds `.claude-plugin/icon.png` before Phase 2 starts. It is committed with this plan.
- The operator does these steps outside the run: request Verified status, ask Anthropic about rule 1.G, submit the plugin.
- A push made with the Action's own token starts no other Action.

**Critical path** — one line per End state:
- End states 1, 2, 3, 4 ← Task 2.1 (bottleneck: Task 2.1, because the build decides what users get)
- End state 5 ← Task 1.1 · End state 6 ← Task 1.2 · End state 7 ← Task 1.3
- End state 8 ← Task 3.1 ← Tasks 1.1, 1.2, 1.4 (the text states what is left after them)
- End state 9 ← Task 4.1 · End state 10 ← the gate · End state 11 ← Task 1.4

## Resolved design tree

| # | Decision | Resolution | Source | Landing class |
|---|----------|------------|--------|---------------|
| D1 | Home of the build | a generated `directory` branch in this repository | PIN-1 · (user) Q1 | slice (T2.1) |
| D2 | Features | the full WAR, equal to the operator's own marketplace. The submission waits for the answer on rule 1.G | PIN-2 · (user) Q2 | guardrail ‡ |
| D3 | What starts a build | a GitHub Action, when a new version reaches `master` | PIN-3 · (user) Q3 | end-state |
| D4 | Safety of the Action | it validates before it pushes, appends one commit, and never force-pushes. A version that the branch already has is a no-op | PIN-4 · (user) Q6, (verified: TRIAL-1 at `e11ebe00`) | guardrail ‡ |
| D5 | Icon | the operator's own drawing on a dark background, committed with this plan at `.claude-plugin/icon.png` | PIN-5 · (user) 2026-12-31 | context |
| D6 | Usage comment | opt-in through `interview.postUsageComment`, default `false`. When it is on, WAR shows the exact text and asks before each post. The text has no plan path | PIN-6 · (user) side chat, 2026-12-31 | end-state |
| D7 | Usage comment in unattended runs | never posts, because nobody can answer | PIN-7 · (user) Q6 | guardrail ‡ |
| D8 | Privacy text | each stored item has a reason, a place, a lifetime and a way to delete it. The purpose is to improve the user's own runs, never to collect their data or ideas | PIN-8 · (user) Q6, "I want to improve WAR, not mine people for their data and ideas" | guardrail ‡ |
| D9 | Stored data with no reason | it goes. `gate.py` deletes `card.log` after `card.py` runs, so the upstream file stays byte-for-byte | PIN-9 · [assumed: this follows from PIN-8 — if wrong: keep the log and state a reason] | end-state |
| D10 | Links to files outside the build | the build changes them to GitHub links at the source commit | PIN-10 · (verified: TRIAL-1 at `e11ebe00`) | slice (T2.1) |
| D11 | Place of the build tools | `.github/`, so no build tool ships to users | PIN-11 · [assumed: the gate finds `*.test.sh` there — if wrong: move the test under `skills/`] | slice (T2.1) |
| D12 | Tool annotations | title, `readOnlyHint: false`, `destructiveHint: false`, `openWorldHint: false`. The server can append a query-log line, so "read-only" would be false | PIN-12 · [assumed: the strict reading — if wrong: one word changes] | slice (T1.3) |
| D13 | Issue #2436 | stays open and pinned. The pull request refers to it and does not close it | PIN-13 · (user) side chat, 2026-12-31 | context |
| D14 | The `/war-review` issue | stays, with the same question first. The draft leaves out the plan path, plan, project, branch and file names of the user's project, and quoted project text. Run ids, status words, counts and WAR's own file names stay | PIN-14 · (user) 2026-12-31, who accepts less context in outside reports | end-state |
| D15 | A public usage leaderboard | its own plan, after this one | PIN-15 · (user) 2026-12-31 | context |
| D16 | Release size | this plan and the leaderboard plan each release as one patch, +0.0.1 | PIN-16 · (user) 2026-12-31 | slice (T4.1) |
| D17 | Version after Anthropic accepts WAR | 1.0.0, as a separate release after this plan. This plan's own release stays +0.0.1 | PIN-17 · (user) 2026-12-31 | context |

## Assumptions ledger

| ID | Assumption | Basis | Blast radius if wrong | Check |
|----|-----------|-------|----------------------|-------|
| A1 | Anthropic accepts WAR's memory use under rule 1.G | none: the operator asks | no submission; a reduced build needs its own plan | backstop 1 |
| A2 | Claude Code installs on a GitHub runner and validates with no login | the check passes locally with an empty HOME | the Action fails closed and pushes nothing | backstop 2 |
| A3 | `.github/*.test.sh` is in the gate | `repo-gate.mjs` walks `.` and skips only `.git`, `.claude`, `node_modules` | two tests never run | End state 10 |
| A4 | the steering run adds fewer than 80 runtime files | its `Files:` rows name about 5 | the build passes 512 files | End state 2 |
| A5 | `workflow-template.js` (897 KB) may stay one file | the checklist holds it for a reviewer and does not refuse it | a slower review | None: accepted |

## Non-goals / deferred

- A build with fewer features, or with the memory parts off.
- A split of `workflow-template.js`.
- A change to what `/war` files as issues in the user's own repository.
- Edits to old comments on issue #2436, or to issue #2954.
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
- New ADR: "WAR stores nothing without a stated reason, and sends nothing to its author without a yes."

## Commander's Intent

- **Purpose:** people can find and install the full WAR from Anthropic's plugin directory. They can trust it, because WAR states what it stores and why. The operator's own marketplace works as today.
- **Method:** first remove what WAR sends or stores without need. Then build a slim copy from each release with one script and one Action. Then write the privacy text from the code.
- **Mechanism latitude:** the script's internals, the link rewrite, the branch name, the Action's layout, the test fixtures and the layout of `PRIVACY.md` are the implementer's choice. Substituting any of these mechanisms while the End states and binding guardrails hold is not a plan deviation and warrants no issue.
- **Binding guardrails:**
  - The directory build and the operator's marketplace have the same features (PIN-2).
  - The Action validates before it pushes, and it never force-pushes (PIN-4).
  - Nothing reaches the author's repository without the user's yes for that exact text. Unattended runs never post (PIN-7).
  - Each stored item has a stated reason. An item with no reason is removed, not explained away (PIN-8).
  - `card.py`, `meter.py` and `card.md` stay byte-for-byte.
  - The run submits nothing to Anthropic.
- **End state:**
  1. One command makes the build from a commit, with no test, fixture or build tool in it · check: `bash .github/directory-build.test.sh | grep -E '^ok [0-9]+ - DB1: '` · red at base: TRIAL-2
  2. The build of this repository has at most 512 files and no relative link to a missing file · check: `bash .github/directory-build.test.sh | grep -E '^ok [0-9]+ - DB2: '` · red at base: TRIAL-2
  3. The real build passes the strict directory check · check: `o=$(mktemp -d) && node .github/directory-build.mjs build "$o/b" && claude plugin validate "$o/b" --profile directory --strict && echo DIRECTORY-OK` · red at base: TRIAL-2
  4. Publish adds one commit for a new version, does nothing for a known version, and pushes nothing after a failed check (PIN-3, PIN-4) · check: `bash .github/directory-build.test.sh | grep -cE '^ok [0-9]+ - DB(3|4|5): ' | grep -x 3` · red at base: TRIAL-2
  5. The usage comment is off by default. When it is on, the text and the question come first, the plan path is absent, and unattended runs never post (PIN-6, PIN-7) · check: `node --test --test-reporter=tap skills/war/assets/war-config.test.mjs | grep -E '^ok [0-9]+ - postUsageComment[^#]*$' && bash skills/war-strategy/war-strategy-structure.test.sh | grep -E '^ok.*usage comment asks first'` · red at base: TRIAL-2
  6. After a prompt, no file of the Reply Standard hooks holds prompt text (PIN-9) · check: `bash hooks/reply-standard/gate.test.sh | grep -iE '^ok.*no prompt text on disk'` · red at base: TRIAL-2
  7. `memory_query` carries its annotations · check: `node --test --test-reporter=tap skills/_shared/war-memory-mcp.test.mjs | grep -E '^ok [0-9]+ - annotations[^#]*$'` · red at base: TRIAL-2
  8. `PRIVACY.md` names each item that WAR stores or sends, with what, where, why, how long and how to delete it (PIN-8). The README links to it · check: `bash .github/privacy-inventory.test.sh | grep -cE '^ok [0-9]+ - PV(1|2|3): ' | grep -x 3` · red at base: TRIAL-2
  9. The four version slots move together to the next free version above the live base · check: `node --test skills/war/assets/version-slots.test.mjs >/dev/null && git fetch -q origin master && b=$(git show origin/master:.claude-plugin/plugin.json | jq -r .version) && v=$(jq -r .version .claude-plugin/plugin.json) && [ "$b" != "$v" ] && echo "RELEASE $v"` · red at base: TRIAL-2
  10. The repository gate passes with the two new shell suites in it · gate: `node skills/war/assets/repo-gate.mjs`
  11. The `/war-review` issue draft leaves out the names and text of the user's project, and WAR still asks before it files (PIN-14) · check: `node --test --test-reporter=tap skills/war/assets/skill-doc-contracts.test.mjs | grep -E '^ok [0-9]+ - war-review issue draft[^#]*$'` · red at base: TRIAL-3

## Build order (for /war)

Phase 1 (send and store less) → Phase 2 (the build) → Phase 3 (the privacy text) → Phase 4 (release).

## Phase 1 — Send and store less

### Task 1.1: The usage comment is opt-in
- Files: `skills/war/assets/war-config.mjs`, `skills/war/assets/war-config.test.mjs`, `skills/war-strategy/references/fork-trials.md`, `skills/war-strategy/references/plan-interview.md`, `skills/war-strategy/war-strategy-structure.test.sh`, `skills/war-room/SKILL.md`, `skills/war/references/schemas.md`, `docs/adr/0044-authoring-contract-and-merged-artifact.md`
- Plan slice: add the boolean key `interview.postUsageComment`, default `false`, beside `alwaysAskAdvancedPlanning`: DEFAULTS, validation, unknown-key list, `/war-room` bullet and `schemas.md` line (PIN-6). A config that is absent or unreadable means off. Rewrite "The usage comment" and its pointer in `plan-interview.md`: when the key is `true`, show the exact text, ask, and post only after a yes. Remove `<plan path>` from the template. Under `--afk`, post nothing (PIN-7). Handle each match of `usage comment` and `one network write` in `skills/`. The old unconditional sentence must be absent, and the structure test asserts that. Name the node test `postUsageComment …` and the shell row `usage comment asks first`. Record the change in ADR 0044.
- Done when: `node --test skills/war/assets/war-config.test.mjs && bash skills/war-strategy/war-strategy-structure.test.sh`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

### Task 1.2: No prompt text on disk
- Files: `hooks/reply-standard/gate.py`, `hooks/reply-standard/gate.test.sh`
- Plan slice: after `gate.py` runs `card.py`, delete `card.log` beside it, also when `card.py` raises or exits (PIN-9). A failed delete stays silent, like each other fault of the gate. Do not change `card.py`. The test sends a prompt with a marker word and asserts that no file in the hook directory holds it. Name the row `no prompt text on disk`.
- Done when: `bash hooks/reply-standard/gate.test.sh`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

### Task 1.3: Annotations on the memory tool
- Files: `skills/_shared/war-memory-mcp.mjs`, `skills/_shared/war-memory-mcp.test.mjs`
- Plan slice: add the annotations of PIN-12 to the `TOOL` object, with a comment that names the query-log line as the reason for `readOnlyHint: false`. Test them through `tools/list`. Name the test `annotations …`.
- Done when: `node --test skills/_shared/war-memory-mcp.test.mjs`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

### Task 1.4: The friction issue names no project
- Files: `skills/war-review/references/offer-issue.md`, `skills/war/assets/skill-doc-contracts.test.mjs`
- Plan slice: in the draft step, list what the title and the body leave out: the plan path, plan, project, branch and file names of the user's project, and quoted text from it (PIN-14). Replace each with a neutral word, for example "the plan" or "task 6.1". Say what stays: run ids, status words, counts, the operating system, the plugin version and WAR's own file names. Keep the question before the filing. If the reviewed repository is WAR's own, the names stay, because they are the evidence. The local review file keeps all names. Name the test `war-review issue draft …`.
- Done when: `node --test skills/war/assets/skill-doc-contracts.test.mjs`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

## Phase 2 — The build

### Task 2.1: The build script and the Action
- Files: `.github/directory-build.mjs`, `.github/directory-build.test.sh`, `.github/workflows/directory-build.yml`
- Plan slice: keep the tools in `.github/` (PIN-11). `build <out>` copies the runtime files of `HEAD` by an include list: the plugin manifest and icon, `hooks/`, `skills/`, `agents/`, `docs/adr/`, `docs/seed/`, `README.md`, `PRIVACY.md`, `GLOSSARY.md`, `LICENSE`. It leaves out tests, test harnesses and fixtures, and keeps each file mode (PIN-1). A relative Markdown link to a repository file outside the build becomes a GitHub link at the source commit (PIN-10). A link to a file that exists nowhere fails the build. Example paths with `…` or `<…>` and code blocks stay as they are. A build over 512 files fails. `publish <out> <remote>` validates first with `claude plugin validate --profile directory --strict`, then appends one commit to `directory`. If the branch already has that version, it does nothing (PIN-4). The Action runs on a push to `master` that changes `.claude-plugin/plugin.json`, with `contents: write` for its one job and an exact version of Claude Code (PIN-3). `PRIVACY.md` is defined-but-not-yet-emitted; Task 3.1 makes it, so an absent one is no error in the script. Test rows: DB1 file set, DB2 count and links on this repository, DB3 a new version adds one commit on the old tip, DB4 a known version adds none, DB5 a failed check pushes nothing. DB3 to DB5 use a local bare remote and a stub for `claude`.
- Done when: `bash .github/directory-build.test.sh`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

## Phase 3 — The privacy text

Before the launch of this phase, the Lead changes one comment in `CLAUDE.md` and commits it on the working branch, because a worker declines that file. The redaction lint is no longer "the only thing CI runs".

### Task 3.1: What WAR stores and sends, and why
- Files: `PRIVACY.md`, `README.md`, `.claude-plugin/plugin.json`, `.github/privacy-inventory.test.sh`, `GLOSSARY.md`, `docs/adr/0065-no-stored-data-without-a-reason.md`
- Plan slice: write `PRIVACY.md` from the code, not from this plan. First sentence: WAR stores data to improve the user's own runs, and its author receives nothing without the user's yes (PIN-8). Then one table row per item: what, where, why WAR needs it, how long it stays, how to delete it. Cover at least these items, and search the code for more: lessons and `MEMORY.md`, `war-memory-queries.jsonl` (search words and lesson names), `meter.log` and `subagent-meter.log` (counts, not text), `.claude/war/runs` (run records, and the `-review.md` reports that `/war-review` always saves), `audit-fingerprints`, `audit-tamper`, `audit-no-agent-id`, `evidence`, the `.claude/aot` manifest, and the status and note files of the steering plan. A second table lists what leaves the computer: issues, branches and pull requests in the user's own repository, and the three posts to the author's repository that need a yes (the usage comment, the `/war-review` issue, the seed-candidate issue). For `/war-review`, say also that it reads Claude Code's own session logs of the run on this computer, that it copies only totals and problem evidence from them, and what its issue holds and leaves out. State that each post is public and shows the user's GitHub name. If an item has no honest reason, do not write one: report it as an `ask` finding. In the README, state what the hooks run on each prompt and tool call, link to `PRIVACY.md`, correct the "Log location" paragraph for `card.log`, and give three example prompts. Add `privacyPolicyUrl`, `supportUrl` and `documentationUrl` to `plugin.json`. Use the next free ADR number if 0065 is taken. Test rows: PV1 each store path that the code writes has a row, PV2 no row has an empty cell, PV3 the README links to the file and no surface says that `card.log` stays.
- Done when: `bash .github/privacy-inventory.test.sh`
- requiresTest: true
- requiresPackaging: false
- deps: []
- target repo: superproject

## Phase 4 — Release

### Task 4.1: The release
- Files: `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `README.md`, `CHANGELOG.md`
- Plan slice: move the four version slots to the next free patch above the live base (PIN-16). Run `git fetch origin master` before the bump. The notes say first that WAR no longer posts a usage comment without a yes and no longer keeps prompt text. They also say that a `/war-review` issue no longer names the user's project.
- Done when: `node --test skills/war/assets/version-slots.test.mjs`
- requiresTest: false
- requiresPackaging: false
- deps: []
- target repo: superproject

## Deferred validations (backstops)

- Verified status and Anthropic's answer on rule 1.G · why deferred: a person at Anthropic decides · runner: the operator, before the submission
- The Action installs Claude Code, validates and pushes on GitHub · why deferred: it runs only after the merge to `master` · runner: the operator or the release session reads the first Action run and the `directory` branch after the merge
- The portal's **Validate** step passes on the `directory` branch · why deferred: it needs the operator's account · runner: the operator, before the submission
- WAR runs from the directory build, not only from the full repository · why deferred: it needs a live session · runner: the release session starts `claude --plugin-dir <build>` after the first build and runs `/war-help` and `/snipe`

## Notes / conscious deviations

- Text that CI is only a lint changes, because the operator chose an Action (PIN-3).
- The interview's usage comment for this plan is not posted. The operator's decision of 2026-12-31 requires a yes first.

## Open decisions

None.
