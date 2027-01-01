# Worker write-scope is enforced by `agent_type`, not a per-worktree env var

**Status:** accepted

The worktree-scope guard keys off the `agent_type` field in the PreToolUse hook payload, not the
`WAR_WORKTREE` environment variable. A runtime probe (2026-06-25, recorded in the worktree
provisioning design spec) proved the env-var mechanism is a NO-OP in the agent flow, and proved
that *exact* per-worktree confinement is unattainable in this harness — so we enforce a coarse
structural guard instead and explicitly drop exact confinement.

## Considered options

- **Per-worktree `WAR_WORKTREE` env var (status quo).** Rejected — proven ineffective:
  - The hook reads `WAR_WORKTREE` from its own process env; no `Agent`/`agent()` spawn-time env
    injection exists.
  - A worker's prose `export WAR_WORKTREE=…` dies with that Bash shell (`persist_check=UNSET` in
    the probe) and never reaches a later Write-hook process.
  - The only env a hook inherits is session-global — a single value that cannot differ across the
    parallel workers in a wave.

- **`agent_id` registry for exact confinement.** Rejected — infeasible:
  - `agent_id` is unique per subagent and present in the hook payload, but the worker **cannot read
    its own `agent_id`** (absent from its environment), so it cannot self-register
    `agent_id → worktree`.
  - The spawner only learns a worker's `agent_id` *after* the agent returns — too late to register
    before the worker's first write.

- **`agent_type` structural guard (chosen).** The hook reads `agent_type` (set by the spawner,
  always present for subagents) and confines writes by role: WAR workers → the WAR worktrees root;
  the servitor → the learnings target; auditors → no writes; refiner / main session → unrestricted.
  Enforced, with zero worker cooperation, zero registry, and no races.
  **Confinement layering:** the capability allowlist (no Bash for the servitor; read-only tools for
  the auditor) is the **primary confinement**. The `agent_type` hook and the `..`-traversal guard
  (which fires pre-`case`, covering ALL agent types) are **defense-in-depth** — they gate the
  residual Write/Edit paths that survive the allowlist check
  (`adr-policy-table-entry-vs-mechanism-attribution`, D4).

## Consequences

- The catastrophic case — a worker clobbering the main checkout or shared integration base — is
  blocked.
- **Accepted residual:** a worker could in principle write into a *sibling* worktree (both are
  `war-worker` writing under the worktrees root). Mitigated by absolute-path discipline in worker
  prompts and auditor diff review; not a hard guarantee.
- The guard depends on WAR's worktree **path convention** (so the hook can derive the worktrees
  root from the run's cwd) and on a small `agent_type → allowed-root` policy table.
- The hook is rewritten as part of the worktree-provisioning design; the old `WAR_WORKTREE` guard
  is retired.

## Confinement residual narrowing (#809, #810)

Two consciously-ratified residuals of the `agent_type` guard family are narrowed **without changing
the ratified posture**. Detection coverage and anchor precision are tighter; the fail-open refiner/main
arm, the warn hook's always-`exit 0` contract, and the deferred per-run memory-root anchoring stay
exactly as ratified above.

**Three narrowings.**

1. **Worker Bash-write detection widened** (`warn-bash-write-scope.sh`, #809). The advisory warn hook
   resolves relative redirect targets (`> foo`, `a>b`) against the payload's `.cwd` instead of
   skipping them, and scans interpreter `-c`/`-e` payloads (`python`/`perl`/`ruby`/`node`) that carry a
   write-indicative token (`open(`, `write`, `writeFile`) for absolute-path tokens. Only the redirect
   extractor was widened to relative targets; every other extractor stays absolute-only (documented
   ceiling). Still **advisory only — always exits 0, never blocks** (re-ratification 1).
2. **Servitor write glob `$HOME`-anchored** (`validate-worktree-scope.sh`, #810). The servitor arm
   allows only a path under `$HOME/.claude/projects/<project>/memory/` (`${HOME:-}` spelled throughout,
   so a `set -u` run with `HOME` unset does not kill the hook before the fallback; a trailing slash is
   normalized off with `${home%/}` so the pattern never forms a `//`). When `$HOME` is unset or empty
   the arm falls back to the pre-#810 unanchored shape glob — failing toward the ratified cross-project
   residual (re-ratification 2), never toward deny-all. That fallback branch and the content-gate
   classifier in `validate-servitor-provenance.sh` are the **only two sanctioned survivors** of the
   unanchored-glob sweep; the classifier is deliberately left unanchored because for a content gate
   broader capture means *more* provenance enforcement (fail-safe — the opposite direction from a
   deny/allow scope gate).
3. **All six agent-type arms suffix-anchored** (`*war-<role>`, not the former substring form) across
   `validate-worktree-scope.sh` (auditor / worker / servitor), `validate-auditor-git.sh`,
   `validate-servitor-provenance.sh`, and `warn-bash-write-scope.sh`. The dispatched type is
   `work-audit-refine:war-<role>` (source: `workflow-template.js`'s `NS` constant, default prefix
   `work-audit-refine:`), which a suffix anchor still captures while rejecting a trailing-junk
   decoration.

**Two re-ratifications (posture unchanged).**

- **Advisory-only posture retained.** `warn-bash-write-scope.sh` still carries zero `exit 2` / `deny`
  routes and a terminal `exit 0`; blocking mode stays deferred until the widened detector proves
  false-positive-free in the field.
- **Cross-project-under-`$HOME` residual retained.** A servitor write into another project's memory
  dir under the user's own `$HOME` is still allowed — per-run PROJECT-SLUG threading into a hook
  process is structurally unavailable (probe E1, #58). It is bounded at runtime by the servitor's
  no-Bash capability allowlist (the **primary** confinement) and the provenance hook's existing-target
  mutation guard.

**Suffix-anchoring capture consequence (spec §8).** Confinement is **per known agent type**: a
future `<ns>:war-servitor-v2` would fall through to the fail-open default arm (capability-first — a new
role inherits no legacy confinement until its own arm is added). The inversion risk is real:
under-capture on a *deny-side* arm (auditor / servitor) fail-opens a read-only agent — strictly worse
than the over-capture it replaced. The exact-shape test cases (the exact `work-audit-refine:war-<role>`
still captures in every arm) are the guard against that inversion; a live-payload canary (plan
backstops) is the field proof.

**Symlinked-home residual.** The hook never `realpath`s — it compares the spelled `$HOME` prefix. The
Lead's `memoryLocalRoot` derives from the *same* `~` expansion as `$HOME`, so the servitor's
`file_path` normally shares that spelling. A realpath'd-vs-spelled mismatch (e.g. `/private/var` vs
`/Users`) surfaces as the named servitor deny, whose message states both the anchored expectation and
the fallback condition. **One-line rollback:** revert the servitor case pattern to the bare shape glob.

## The memory query tool

Plan `docs/plans/2026-10-27-memory-query-mcp-tool.md` widens the MCP arm of the capability-first
confinement (`hooks/validate-evidence-auditor-mcp.sh`) by one tool: the plugin's memory query tool
(`memory_query`, server `war-memory` in `.claude-plugin/plugin.json`). The hook owns the tool's full
name on its `MEMORY_TOOL=` line; every other surface points at that literal and never restates it.

- **Admission by role.** For `war-auditor` and `war-servitor` the memory query tool is the **only**
  MCP tool the hook allows; every other MCP tool stays denied. For `war-evidence-auditor` and
  `war-worker` the hook allows it **beside the unchanged REA allowlist**. The compare is an exact
  full-name match, never a prefix or suffix glob.
- **No-seat-write rule.** The seat itself never writes. The server appends one query-log line only
  into an existing directory named by `local`, and never creates one. A query over `repo` only reads.
  The server applies the same `local` anchor before it appends, so a caller the hook does not route
  (the main session) also cannot log outside a path of the anchor's shape, and a refused append never
  fails the query (#2499). The hook appends its own caller row under the same anchor (ADR 0055).
- **The `local` anchor.** When a call carries `local`, the hook denies it unless the value is an
  absolute path that itself matches `*/.claude/projects/*/memory` (one trailing `/` tolerated) with
  no `..` segment. An absent `local` passes,
  and the server then writes nothing. The server never guesses a root from cwd: the Lead threads the
  resolved roots into each seat prompt.
- **Refiner exclusion.** `war-refiner` stays denied every MCP tool, the memory query tool included.
  The refiner has no memory channel: it gets no prefetch block and no memory query tool.

The posture is unchanged: the capability allowlist stays the primary confinement, and the hook is
the MCP arm of the same `agent_type`-keyed, suffix-anchored structural guard.

## Windows path form and clearer worker denials

Plan `docs/plans/2026-11-08-auditor-and-worker-guard-habits.md` (Task 1.2) admits Windows-form
spellings of already-allowed paths and adds `..` denials; it removes no deny. On a POSIX host a `\`
is a filename byte, so the scope hook's worker and servitor arms and the memory query `local`
fence deny a raw value that holds a `\` and does not start with a drive `X:`.

- **`norm_path`.** One shell function, byte-equal in `validate-worktree-scope.sh`,
  `validate-servitor-provenance.sh`, `validate-evidence-auditor-mcp.sh` and
  `audit-tree-fingerprint.sh`, turns every `\` into
  `/` and a leading drive `X:` into `/x` (lower case). It runs on the path and on `$HOME` before
  the `..` reject, before the servitor `$HOME` glob and its fallback, before the provenance
  classifier, and before the memory query `local` fence and the REA output-path `..` check
  (PIN-13, PIN-20). A Windows-form servitor path matches its memory root, and a backslash
  `..` segment is denied. Normalizing first can only add a `..` denial, never remove one. In
  `audit-tree-fingerprint.sh` it runs only on a Windows host, and only on a path that starts with
  a drive `X:`, before the hook records the worktree that a tool call names. The
  unanchored memory glob still lives only in the two sanctioned places.
  `hooks/guard-conventions.test.sh` row `NP1` fails when the four copies differ.
- **Worker scratch place.** The worker deny names `<worktree>/.war/` as the place for scratch
  files (PIN-10). `write_marker` in `skills/war/assets/provision-worktrees.sh` adds `.war/` to the
  shared common-dir `info/exclude`, so a scratch file there is never staged.
- **MCP deny texts.** The REA-allowlist deny for `war-worker` says worker MCP is limited to the
  memory query tool and the REA allowlist, and that a plan or todo tool is not needed (PIN-14).
  The `war-evidence-auditor` text is unchanged. In the four seat arms a host turn tool
  (`mcp__ccd_turn__*`) gets its own deny text: the tool is not needed, and a seat ends its turn
  by returning its JSON (PIN-23). The tool stays denied; the pass-through arm is unchanged.
- **Bash write advisory.** `warn-bash-write-scope.sh` stays advisory (always exit 0). It does not
  read `/dev/null` as a write target, and its warning names `WORKER_WRITE_TOOL_RULE`.

[ADR 0060](0060-enforce-each-rule-at-the-highest-level-that-can-express-it.md) ranks the enforcement
levels, and names the refiner and worker Bash-write fail-open arms here as exceptions to close (#2787).

## Decision log

- 2026-07-12 · Addendum: confinement residual narrowing · #809, #810 · retired: docs/adr/0002-scope-by-agent-type.md @ 88bcaec1
- 2026-10-27 · the memory query tool · plan `docs/plans/2026-10-27-memory-query-mcp-tool.md`, #2499 · retired: docs/adr/0002-scope-by-agent-type.md @ aed8f850
- 2026-11-08 · Addendum: Windows path form and clearer worker denials · plan `docs/plans/2026-11-08-auditor-and-worker-guard-habits.md` Task 1.2 · retired: docs/adr/0002-scope-by-agent-type.md @ 8d125b81
- 2026-11-11 · adopted under the living-ADR law; the server-side anchor is stated as a path-shape match (the `CHANGELOG.md` 0.21.20 entry) · #1850 (ADR 0063) · failed because: "outside a memory root" overclaimed a path-shape anchor · retired: docs/adr/0002-scope-by-agent-type.md @ cd91c74a
- 2026-12-31 · the MCP hook appends a caller row for each memory query it lets through (ADR 0055) · operator ruling
