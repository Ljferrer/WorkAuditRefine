# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

📚 **Durable engineering lessons live in `docs/learnings/`** — one fact per Markdown file, provenance-tagged frontmatter. Before changing a subsystem, read the lessons that name it (plain Read/Grep, or ranked retrieval via the `work-audit-refine` plugin's `war-memory` query).

In this repo the plugin ships at `skills/_shared/`, so that ranked query is `node skills/_shared/war-memory.mjs query '<terms>' --repo docs/learnings` (needs Node >= 24; plain Read/Grep works without it).

## What this repo is

WAR (Work · Audit · Refine) — a Claude Code **plugin**; this repo *is* the plugin (`.claude-plugin/plugin.json` + `skills/` + `agents/` + `hooks/`). It orchestrates multi-phase plan execution with worker / auditor / refinery / servitor agents over git worktrees and GitHub issues. There is no application build: developing here means editing skill prose (`skills/*/SKILL.md`), the per-phase Workflow engine (`skills/war/assets/workflow-template.js`), shell hooks/floors, the memory CLI, and their tests. `CONTEXT.md` is the router (per role and task, the file to read next) and `GLOSSARY.md` is the glossary (ubiquitous language). `docs/adr/` records the binding decisions, numbered sequentially; `ls docs/adr/` shows the current head.

## Commands

Node ≥ 24 required (`node:sqlite`/FTS5). No package.json or Makefile; the repository gate lives under `skills/war/assets/`.

```bash
# Full repository gate (configured in .claude/war/config.json):
# run Node test files and shell suites in two bounded pools, slowest first, plus one staged rerun of the workflow-template files; keep all tests and per-suite logs
node skills/war/assets/repo-gate.mjs

# Tune each pool (defaults: 6 Node files and 4 shell suites, each accepts 1..32)
WAR_GATE_NODE_JOBS=2 WAR_GATE_SHELL_JOBS=8 node skills/war/assets/repo-gate.mjs

# All JS tests (quoted glob REQUIRED — a directory arg fails on Node 24)
node --test 'skills/**/*.test.mjs'

# One JS test / one shell test (shell tests are bash-3.2-safe and cwd-independent)
node --test skills/war/assets/war-config.test.mjs
bash hooks/validate-worktree-scope.test.sh

# All shell tests — anchor to hooks/ and skills/; a repo-root find picks up
# ~100 stale duplicates under .claude/worktrees/
for f in $(find hooks skills -name '*.test.sh' | sort); do bash "$f" || exit 1; done

# Redaction lint (exactly what CI runs — the only thing CI runs)
node skills/_shared/war-memory.mjs lint docs/learnings/

# Memory queries / index render — ALWAYS pass --local; the cwd fallback
# silently creates a stray ./memory dir in the repo
node skills/_shared/war-memory.mjs query '<terms>' --repo docs/learnings
node skills/_shared/war-memory.mjs render-index --local "$CLAUDE_MEMORY_LOCAL" --repo docs/learnings
```

Local plugin iteration: `claude --plugin-dir /path/to/WorkAuditRefine`, then `/reload-plugins` after each edit (local paths resolve to version `unknown`, so reloads always pick up changes).

**Releasing:** a version bump must update all four slots together or the release is a silent no-op — `.claude-plugin/plugin.json` `version`, `.claude-plugin/marketplace.json` `metadata.version` **and** `plugins[0].version`, and the `README.md` `## Status` line (replace-in-place, no badge). `skills/war/assets/version-slots.test.mjs` locks the four slots in lock-step (fail-closed — a partial bump is a red test, and it also guards the README Releasing prose against the "three files" undersell) **and enforces a monotonic floor**: `plugin.json`'s version must be ≥ the highest version in a bounded first-parent window of slot-touching history, so a coherent all-four-slots *downgrade* — which lock-step passes — goes red until a Lead/operator restore commit lands. The floor fails open only outside a usable git context (no git, non-zero git exit, or an empty window), never on a broken parse. Version literals inside plans/roadmaps are non-authoritative — resolve the next free patch from the slots at land time.

## The pipeline is gospel: interview → plan → red-team → war

**One interview, one merged artifact.** The pipeline's execution artifact is the **merged plan** (`docs/plans/YYYY-MM-DD-<slug>.md`): Part 1 the ratified *decision record* — `## Context` with evidence-tagged claims (D4 tag forms), `## Pivotal constraints`, `## Resolved design tree`, a required `## Assumptions ledger` — and Part 2 the decomposed phases, flat H2s carrying today's exact extraction headings: `## Commander's Intent` (Purpose / Method / numbered individually-checkable End state — plan slice is the floor, intent is the ceiling), `## Build order`, per-task `Files:` / `Plan slice:` / `requiresTest` / `requiresPackaging` / `deps` / `target repo`, and a required `## Deferred validations (backstops)` section (explicit `None` allowed). A **design spec** (`docs/specs/YYYY-MM-DD-<slug>-design.md`) is an *input shape* only — how `/survey-corps` synthesis and externally-brought drafts arrive; it carries **no dispatch structure**, `/war` cannot execute one, and conversion turns it into the merged plan (legacy spec + plan pairs are grandfathered in place).

Roles are strict: **`/war-strategy` owns the interview and converts** (doctrine at `skills/war-strategy/references/plan-interview.md` — bare invoke runs the plan-authoring interview itself, terminating only on a merged plan, with the Grill Me family a recommended front door, never a dependency; invoked with a draft it reviews for war-shape gaps and converts into the merged shape); **`/red-team` validates and never converts** (proves plan claims in throwaway sandboxes; a merged plan's Part 1 is its own source of truth; report at `docs/red-team/YYYY-MM-DD-<plan-slug>.md`; patches the plan in place until a proceed verdict — CLEARED, or ADJUDICATED when a patched blocker was not re-verified (ADR 0043)); **`/war` executes**. Outer loop: `/survey-corps` (issues → specs + `.claude/aot/` manifest) → `/war-machine` (specs → merged plans + roadmap; never launches, never red-teams) → `/war-campaign` (stack-and-plow stacked PRs, ADR 0011) → `/aftermath` (evidence-gated cleanup). `/war-campaign`, `/aftermath` and `/zero-in` are never auto-invoked (`disable-model-invocation: true`). Templates live inline in `skills/war-strategy/SKILL.md` §2, locked by its structure test.

**Code-boundary decomposition** (how plans are carved): (1) parallel tasks in a phase must be file-disjoint. Same-file tasks rebase-conflict at the serial merge. (2) dependency ⇒ `deps` wave edge in the same phase (worker's first act is a rebase onto the integration tip), phase edges only for what must be *landed* first. (3) one task = one repo (submodule content + gitlink bump = two tasks, two phases). (4) release/version bump is its own trailing phase. Never use deps/waves to dodge a same-file collision.

## Execution architecture (what a /war phase actually does)

Every task worktree is cut from one **frozen phase base** (the integration tip at the Provision barrier). Waves order *when* workers run, never *what base they see*. Per phase: Provision (refiner-owned worktrees, `run.provision` steps; failure = `env-blocked`, worker never spawned) → Work+Audit per wave (fresh workers implement; a 1–5 seat, distinct-lens, read-only auditor roster judges the pinned SHA; Critical/Major block; approval is **unanimous** on one `audit_sha`; bounded fix rounds share `run.roundLimit`=6) → Refine (serial merge queue: rebase in the task worktree, floors, gate, merge) → post-merge gate-audit (`execution-evidence` lens) → Land (push-first CAS in the run-scoped `_refinery` worktree — the push *is* the CAS; never force-push; `land_stale` ≠ `conflict`) → phase-close coherence sweep (fail-open polish of `absorb` findings) → servitor records learnings → machine-readable `handoff` block.

Enum discipline: task status `merged` is terminal; `landed` is phase-level only. `HARD_ESCALATION_REASONS` and `KNOWN_LAND_DECISIONS` are canonical in `skills/war/assets/land-decision.mjs` and **hand-mirrored** inside `workflow-template.js` (the Workflow sandbox cannot import) — change both copies and the drift-guard test together. Never add `held:workflow-error` to `HARD_ESCALATION_REASONS` (ADR 0005). Floor scripts exit 0/1/2: 1 = the named route (`no-test`, `unpackaged`, `done-unmet`, and `budget-uncited` — the in-band `floor_route` marker riding `no-test`, now also a hard escalation reason). Exit 2 is a git error and must never collapse into the floor status.

Resume: **git branch state > issue labels > `ledger.json`** (ADR 0008). Repair records toward git, never git toward records; an unexplained commit halts. Dead phases resume, never re-run.

Prompt surfaces are split: standing instructions in `agents/*.md`, dispatched prompts string-built in `workflow-template.js`. A change to auditor/refiner behavior must update **both in the same commit** (they drift silently otherwise).

## Guard architecture (hooks/)

Confinement is by `agent_type`, capability-first (ADR 0002): **auditor** — no writes at all; Bash fail-closed to an allowlisted read-only git verb set (`validate-auditor-git.sh`; `fetch` deliberately excluded; one `-C <path>` peeled without widening verbs); MCP fail-closed to the memory query tool alone (the `MEMORY_TOOL` literal in `validate-evidence-auditor-mcp.sh`), while the evidence auditor keeps the REA allowlist beside it; **worker** — writes only under a `.war-task`-marked worktree ancestor (sibling-worktree writes are an accepted residual), Bash writes only advisorily warned (a named exception, ADR 0060), MCP limited to the memory query tool beside the REA allowlist; **servitor** — no Bash at all (the primary confinement), MCP limited to the memory query tool, Write/Edit only into the local memory root (repo-root publication is a Lead Gate-2 promotion), and mutation of any pre-existing untagged memory file is denied, and every new fact Write must carry a valid `metadata.provenance` (`validate-servitor-provenance.sh`); **helper** — Bash only (no `tools:` beyond it), fail-closed to its own read-only git arm of `validate-auditor-git.sh` (one pipe between two git commands allowed), for `audit-pin`, `diff-probe` and the five Git relays (ADR 0057); **refiner/main** — the scope hook fail-opens: refinery isolation is *prompt-enforced* (a named exception, ADR 0060), backstopped by `refinery-surface.test.sh`, and the refiner is denied every MCP tool. A `..` path segment is denied for everyone; for the four memory-tool seats the hook also denies a memory query `local` outside `*/.claude/projects/*/memory`. Merge-path floors (`assert-test-in-diff.sh`, `assert-packaging-in-diff.sh`, `assert-no-submodule-mutation.sh`, `assert-done-when.sh`, `assert-budget-raise-cited.sh`) run refiner-side pre-merge; the diff-discovery floors' discovery patterns must mirror `resolveGate` in `war-config.mjs` (`assert-done-when.sh` executes the task's acceptance command and `assert-budget-raise-cited.sh` inspects budget-file value lines plus commit trailers — neither discovers files; the test floor suite's fail-closed classification census already records both exemptions).

## The memory system (two-root, files-canonical)

One durable lesson = one Markdown file: `name`/`description` + nested `metadata:` (`type`, `provenance`, `keywords`). Two roots (ADR 0015): the **local root** (`~/.claude/projects/<project-slug>/memory/`, untracked, personal) and the **repo root** (`docs/learnings/`, committable, human-reviewed). Routing is `metadata.type`: `project` → repo root iff `memory.commitLearnings` (default false — opt in via `/war-room`) *and* the fail-closed redaction lint passes. It demotes home paths, emails, handles and credential shapes to local and reports them, never drops them. `user`/`feedback`/untyped → local, always.

- **Provenance ladder** (ADR 0007): `user-confirmed` > `code-verified` > `agent-unverified` — records *how established*, drives recall ranking and archive-eviction order. The servitor verifies referents on write (found → `code-verified`; absent → `agent-unverified` + absence note).
- **`MEMORY.md` is a generated projection** — written only by `war-memory render-index` into the local root, atomically; never hand-edit it, never commit it. Budgets: hard 200 lines / 24,400 bytes (render refuses), advisory 17,000 bytes. Crossing the advisory line is the signal to run `/lessons-learned tighten`. That operator-gated pass shrinks the projection and evicts by usage score to below the advisory line. Projection size is driven by frontmatter `description` lines, not lesson bodies.
- **Temperature is location**: hot = root, cold = `archive/`. Archived lessons stay queryable forever by every seat; archiving is a move + note, **never a deletion**, and it removes only the always-loaded row. A row stays only if it passes the always-loaded test (ADR 0055). Archive by explicit slug. `archive --candidates` only lists the ranked set, and adding `--apply` archives *all* of them, so never pass `--candidates --apply`.
- **Retrieval**: FTS5 index built in-memory per invocation (nothing on disk to commit or corrupt); `metadata.keywords` weigh ~8× body — a lesson without keywords is under-retrievable. `keywords` must be nested under `metadata:` (a top-level `keywords:` is silently not indexed).
- **In a run**: the Lead prefetches top-K lessons per seat into worker/auditor/servitor prompts at phase launch (fails open). `hooks/record-lesson-use.sh` logs each lesson a worker or auditor opens or names in `lessonsUsed` (ADR 0055). `hooks/validate-evidence-auditor-mcp.sh` logs the caller of each `memory_query` call. The servitor writes new lessons post-land. With `commitLearnings` opted in (off by default), the Lead lints and commits `docs(learnings): phase N`. `/lessons-learned` is the housekeeping pass (staging copy + atomic swap via `safe-swap.sh`); its `migrate`/`evict` modes adopt/undo the repo root.
- The pointer line at the top of this file is **ratified and byte-identical across surfaces** — never reword it.

## Doctrine placement: the hot/cold law (ADR 0042)

New doctrine defaults to a `references/` file plus a trigger pointer on the operative surface — inline placement is reserved for tier-1 (every-invocation) doctrine. The pointer shape is fixed: `when <trigger>, read references/<file>` — the trigger is the skeleton, and a pointer without a trigger is a defect. Eviction is a byte-identical move, never a rewrite; budgeted surfaces carry advisory/hard byte lines with ratchet-down semantics (lowering is a normal PR; raising cites ADR 0042's justification rule in the commit body).

## Known traps

- The workflow-template tests are split into topic files (`workflow-template.<topic>-<n>.test.mjs`) sharing `workflow-template.test-harness.mjs`, so `node --test` runs them in parallel. When adding a workflow-template test or fixture, or grepping for a test name, read that harness file header first.
- `docs/learnings/` on a branch/PR not yet merged ⇒ `render-index --local`-only silently drops every `[repo]` row — pass `--repo` whenever the dir exists.
- LEGACY spec + plan pairs share a slug but different suffixes; `/red-team`'s legacy arm greps such a plan's source-spec line — keep it there. A merged plan's Part 1 is its own source of truth.
- Findings route by auditor-owned `disposition` (`absorb`/`follow-up`/`note`/`ask`), orthogonal to severity; a fully specified Minor/Nit defaults to `absorb` (`phaseClose:true` outside the task diff) and `follow-up` needs a `barrier` tag; `ask` is never a default — an unruled `ask` is never filed, only ruled at the Checkpoint strike-list gate. A validation in neither the gate, a floor, nor the backstops section may not be waived in prose — escalate (ADR 0017).
- A seat conflict with no fix parks its ask and still holds the phase on purpose; a fixable blocker takes a fix round first.
- Intent is never Lead-invented; the sole synthetic-intent exception is `/war-machine --afk`'s `## AI-Commander's Intent` heading, and any heading-extraction surface must recognize **both** intent headings (ADR 0014).
- Anchor references by named construct, not line number — line numbers rot across the serial merge queue.
