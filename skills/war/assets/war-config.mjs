// Canonical schema, defaults, presets, and validation for a WAR run config
// (.claude/war/config.json). Pure ESM, no deps. Used by:
//   • /war-room  (producer): `--preset <name>`, and `--stdin --fill-defaults` to validate+resolve before writing
//   • /war Lead  (consumer): `<path> --fill-defaults` to resolve a file, then thread into Workflow args
// The Workflow sandbox cannot import this module, so workflow-template.js mirrors
// spawnOpts/validateRoster/widenRoster/resolveWidenSource inline — THIS module is the tested source of truth; keep them in sync.

import { validateProvision } from '../../_shared/provision.mjs'

export const MODELS = ['opus', 'sonnet', 'haiku', 'fable']
export const EFFORTS = ['default', 'low', 'medium', 'high', 'xhigh', 'max']
// MODEL_RANK: MODELS ordered ascending by capability and cost (ADR 0050). Presets order by this
// rank on every tier: thorough >= balanced >= economy (war-config.test.mjs asserts it). Effort is
// NOT ranked across presets — 'default' means "inherit the launching session's effort knob", and
// fable seats stay on 'default' by operator ruling (forced high effort on fable was measured as
// not worth its cost); weaker models carry a pinned effort as compensation.
export const MODEL_RANK = ['haiku', 'sonnet', 'opus', 'fable']
export const ROSTER_POLICIES = ['auto', 'all', 'solo']
// AUDITOR_TIERS: the values a roster seat's `tier` may name (#2534). 'low' resolves agents.auditor.low,
// else the base auditor model and effort; 'high' resolves agents.auditor.high. A seat with no tier runs low.
export const AUDITOR_TIERS = ['low', 'high']
// Lenses reserved for built-in passes — never roster-selectable, never a valid widen nomination (D4).
// (execution-evidence = post-merge gate-audit pass; pin-validity = gitlink-bump pre-flight.)
export const RESERVED_LENSES = ['execution-evidence', 'pin-validity']
// Roster seat agent types (REA artifact evidence D3/D18): the card a roster seat dispatches under.
// 'war-auditor' is the plain seat; 'war-evidence-auditor' is the evidence seat, admitted by
// validateRoster only while run.evidence is true. Inline copy in workflow-template.js, bound by the
// SEAT_AGENT_TYPES registry row in workflow-template.engine-1.test.mjs and the F07 validateRoster drift guard.
export const SEAT_AGENT_TYPES = ['war-auditor', 'war-evidence-auditor']
// The evidence seat's lens (D15). WIDEN_BARRED_LENSES holds every lens resolveWidenSource refuses
// beside RESERVED_LENSES (D19): a lone seat never widens toward the evidence seat. Inline copy in
// workflow-template.js, bound by the WIDEN_BARRED_LENSES registry row and the F07 drift guard.
export const EVIDENCE_LENS = 'artifact-evidence'
export const WIDEN_BARRED_LENSES = [EVIDENCE_LENS]
export const ROLES = ['worker', 'auditor', 'refiner', 'servitor']
// Skill seats (ADR 0056): the subagent roles that /war-machine, /survey-corps and /lessons-learned
// spawn. agents.<skill>.<seat> is a { model, effort } tier the Lead threads into that
// role's agent() opts. Not phase roles: the per-phase engine never reads them.
export const SKILL_SEATS = {
  machine: ['drafter', 'derive', 'apply', 'revise'],
  survey: ['miner', 'reader', 'cluster', 'synth', 'critic'],
  lessons: ['investigate', 'edit', 'retype', 'keywords'],
}
// How a run's provision list was derived. 'explicit' = pinned by the user;
// 'manifest'/'ci'/'onboarding'/'structural' = scouted (descending authority);
// 'none' = no steps / not yet scouted. See provisioning Part-B plan.
export const PROVISION_SOURCES = ['explicit', 'manifest', 'ci', 'onboarding', 'structural', 'none']
// vale-md profile names (hooks.valeStyle). Hand-mirrored in hooks/vale-md/vale-md.py STYLES
// (+ 'custom', handled there as the project-side profile) — change both together.
export const VALE_STYLES = ['house', 'workAuditRefine', 'google', 'microsoftFork', 'writeGood', 'proselint', 'alex', 'readability', 'redhat', 'custom']

export const DEFAULTS = {
  version: 1,
  profile: 'balanced',
  agents: {
    // worker.lite dispatches tasks the Lead stamps workerTier 'lite'; worker.fix dispatches fix rounds and floor retries; worker.ace
    // dispatches --ace and the terminal pass (#2519). Ace has its own default (#2619), so an unset ace never
    // runs on fix. Ace charges 5 and 6 always run on fix, and validate checks fix ranks >= ace. The worker tiers (base, lite, fix, ace) are defaulted here; a preset may re-pin any of them (see PRESETS) and a config may
    // override any tier per run. Every prose surface that restates a value from this object is bound
    // to presetConfig() by DOC_TIER_PINS / the /war-room bullet parser in war-config.test.mjs — when
    // you add a restatement, add a pin row; when you cannot, write a pointer instead of the value.
    // Seat models follow the #2497 / #2519 routing (ADR 0056): opus for bounded worker, fix and ace work,
    // sonnet for docs-only tasks and routine audit seats. The Lead picks each roster seat's tier (#2534), and
    // a boundary-heavy seat takes auditor.high.
    worker:   { model: 'opus',   effort: 'default', lite: { model: 'sonnet', effort: 'high' }, fix: { model: 'opus', effort: 'default' }, ace: { model: 'opus', effort: 'default' } },
    // auditor.rebuttal: the rebuttal-round seat tier, one model above the auditor (capped at fable).
    // auditor.high: the tier a seat with tier 'high' runs on (#2534). auditor.low has no default, so a seat
    // with no tier or tier 'low' runs the base auditor model and effort unless a config sets low.
    auditor:  { model: 'sonnet', effort: 'high', rebuttal: { model: 'opus', effort: 'default' }, high: { model: 'opus', effort: 'default' } },
    refiner:  { model: 'sonnet', effort: 'high', recovery: { model: 'opus', effort: 'high' } },
    servitor: { model: 'sonnet', effort: 'xhigh' },
    // redteam: the model/effort /red-team threads (fail-open) into its probe + adversarial-confirm
    // sub-agents. NOT a phase role (never in ROLES/agentMatrix); defaulted here (the balanced value)
    // and re-pinned by the other presets (see PRESETS). Consumed only when /red-team runs against this repo.
    redteam:  { model: 'opus',   effort: 'high' },
    // snipe: the model/effort /snipe spawns its one-shot auditor seats at (#1920). NOT a phase
    // role (never in ROLES/agentMatrix). Ladder at consumption (snipe-args.mjs snipeTier):
    // agents.snipe, else agents.auditor on an explicit null, else these DEFAULTS. Defaulted here;
    // a preset may re-pin it (see PRESETS).
    // snipe.low (#2534 item 23b): the lower rung a /snipe or /zero-in seat steps down to. A low model that ranks
    // above the snipe model runs as the snipe tier (snipeTiers in snipe-args.mjs).
    snipe:    { model: 'opus',   effort: 'high', low: { model: 'sonnet', effort: 'high' } },
    // trial: the model/effort of the subagent that runs a fork trial in /war-strategy's plan
    // interview (D18). Read fail-open by /war-strategy's fork-trial subagent dispatch, exactly as
    // /red-team reads agents.redteam. NOT a phase role (never in ROLES/agentMatrix) and no
    // agents/*.md card: the subagent is a general-purpose agent instructed by fork-trials.md.
    // Defaulted here (the balanced value); every preset re-pins it (see PRESETS, A9).
    trial:    { model: 'opus',   effort: 'default' },
    // helper: the tier of the tiny read-only Git dispatches (audit-pin, diff-probe, notes-read, the Git relays) on the war-helper card
    // (#2497, ADR 0057). NOT a phase role (never in ROLES/agentMatrix). Every preset inherits it.
    helper:   { model: 'haiku',  effort: 'low' },
    // Skill seats (SKILL_SEATS above), operator ruling 2026-10-30: plan conversion runs opus, and its revise
    // pass runs fable. The survey critic and the roles that write or regroup an artifact run opus. The
    // other reading roles run sonnet. thorough and economy pin their own seats (see PRESETS).
    machine: {
      drafter: { model: 'opus', effort: 'default' }, derive: { model: 'opus', effort: 'default' },
      apply:   { model: 'opus', effort: 'default' }, revise: { model: 'fable', effort: 'default' },
    },
    survey: {
      miner:   { model: 'sonnet', effort: 'high' }, reader: { model: 'sonnet', effort: 'high' },
      cluster: { model: 'opus',   effort: 'default' }, synth: { model: 'opus', effort: 'default' },
      critic:  { model: 'opus',   effort: 'default' },
    },
    lessons: {
      investigate: { model: 'sonnet', effort: 'high' }, edit: { model: 'opus', effort: 'default' },
      retype:      { model: 'sonnet', effort: 'high' }, keywords: { model: 'sonnet', effort: 'high' },
    },
  },
  audit: {
    roster: [
      { lens: 'correctness', depth: 'deep' },
      { lens: 'cascading-impact', depth: 'deep' },
      { lens: 'plan-faithfulness', depth: 'deep' },
      { lens: 'simplicity', depth: 'deep' },
      { lens: 'performance', depth: 'deep' },
    ],
    rosterPolicy: 'auto',
    autoEscalate: true,
  },
  // run.redteamRoundLimit: /red-team's cumulative grill-round budget (D3) — the red-team gate routes
  // chronic under-specification upstream when the limit is reached with an unstamped root open. Consumed
  // by /red-team's fail-open config read, never the phase engine (run.roundLimit is the fix-round budget).
  // Lives HERE, never inside agents.redteam — that key is a validated { model, effort } tier.
  // run.absorbRounds: the per-task absorb budget (D5) — the ace ladder's own round meter, separate from
  // run.roundLimit (blocking fix rounds + floor retries). Validated exactly like run.roundLimit
  // (integer >= 1; null rejected). Every preset inherits it. run.ace gates the per-task ace ladder only.
  run: { roundLimit: 6, absorbRounds: 6, redteamRoundLimit: 3, afk: false, ace: true, provision: [], provisionSource: 'none', provisionAuto: true },
  // Compounding-memory retrieval + publication (spec 2026-07-03). retrieval: Lead prefetches
  // per-seat lesson blocks; topK: max lessons per block; commitLearnings: write the repo-root
  // docs/learnings/ lessons (default OFF — a conscious opt-in via /war-room; when on, published
  // lessons are lint-scrubbed and ride each phase PR, human-reviewed like code; all presets inherit off).
  memory: { retrieval: true, topK: 10, commitLearnings: false },
  // hooks.replyStandard: the plugin-shipped Reply Standard hook family (hooks/reply-standard/):
  // card.py on UserPromptSubmit + meter.py on Stop (main loop), and the WAR-seat pair —
  // subagent-start.py injects the seat-edition card via SubagentStart additionalContext and
  // subagent-stop.py meters seats into subagent-meter.log (only with hooks.seatMeter), both matched
  // to work-audit-refine:war-* agent types. Default ON. Consumed fail-open by the
  // hooks/reply-standard/gate.py wrapper in the project the hook fires in — never by the phase
  // engine, so no workflow-template.js mirror. Only an explicit `false` disables; absent, null
  // hooks block, or an unreadable config all mean on.
  // hooks.seatMeter: opt-in for the seat log, subagent-meter.log. Default OFF (PIN-18 of plan
  // 2026-12-31-directory-build). Only an explicit `true` enables; absent, null, or an unreadable
  // config all mean off. Subordinate to replyStandard: when that is false, no seat log is written.
  // The log lets a person compare the seat scores of many plans. It stays on the user's computer.
  // Read by the same gate.py wrapper, never by the phase engine.
  // hooks.valeMarkdown: the plugin-shipped advisory Vale Markdown lint (hooks/vale-md/vale-md.py
  // on PostToolUse Edit|Write, .md files only). Default ON. Self-gated fail-open by the script
  // itself in the project the hook fires in — never by the phase engine, so no workflow-template.js
  // mirror. Advisory only (one additionalContext line, never a block); a machine without the vale
  // binary silently no-ops. Only an explicit `false` disables; absent, null, or unreadable mean on.
  // hooks.valeStyle: profile selector for the vale-md hook, one of VALE_STYLES. Default
  // 'workAuditRefine' — the repo's own fork (house rules + a tuned cut of Google);
  // 'google' is raw upstream Google; the other vendored styles ship in
  // hooks/vale-md/styles/; 'custom' reads the project-side
  // .claude/war/vale/.vale.ini written by the /war-room interview (fail-open to the
  // default when absent). Subordinate to valeMarkdown: when that is false, nothing runs.
  hooks: { replyStandard: true, seatMeter: false, valeMarkdown: true, valeStyle: 'workAuditRefine' },
  // interview.*: the fork-trial bounds /war-strategy's plan interview reads fail-open (D7, D11):
  // trialWallSeconds is the wall cap per trial, commandTimeoutSeconds the per-command timeout inside
  // the sweep, excerptLines the fenced-excerpt cap. The three bounds are each a positive integer.
  // alwaysAskAdvancedPlanning (PIN-13, #2436) is a boolean: true makes the interviewer always ask
  // before fork trials and pair beats (fork-trials.md § Budget check). postUsageComment (PIN-6 of plan
  // 2026-12-31-directory-build) is a boolean: true lets the interviewer offer the usage comment, shown
  // in full and posted only after a yes (fork-trials.md "The usage comment"). An explicit null on any key
  // reads as unset (the run.maxParallel `!= null` idiom) and the interview falls back to this value
  // per key. No preset sets the section and nothing threads it into Workflow args — the phase engine
  // never reads it, so no workflow-template.js mirror. The retry rule (one retry, on infra-failed
  // only) is doctrine in fork-trials.md, never a key here.
  interview: { trialWallSeconds: 600, commandTimeoutSeconds: 120, excerptLines: 20, alwaysAskAdvancedPlanning: false, postUsageComment: false },
  // leaderboard.post: opt-in for the leaderboard question after a run (PIN-10 of plan
  // 2026-12-31-usage-leaderboard). Default OFF. true never posts by itself: WAR shows the exact text and
  // the account, and asks before each post. Only an explicit `true` enables; an absent or unreadable
  // config means off. null is refused, as for memory.*. No preset sets it, and the phase engine never
  // reads it, so no workflow-template.js mirror.
  leaderboard: { post: false },
  // overrides.testPattern: the run's declared test-floor glob set (space-separated glob tokens) | null.
  // null ⇒ today's hardcoded gate-mirror floor defaults, byte-identical. Floor ⊆ gate is ONE Setup
  // decision (ADR 0006): testPattern is pinned TOGETHER with the gate — though that confirmation is not
  // the final word on the VALUE under --afk, where a sanity-floor-rejected proposal is re-checked at each
  // phase launch and can be adopted monotonically (Lead-side, no write-back — this field is unchanged).
  // The floor always unions the gate's unconditional *.test.sh discovery — so no custom pattern can make
  // the floor exceed the gate.
  // overrides.ghUser: the personal `gh` account gh-preflight.sh asserts is active before every gh write
  // batch (multi-account machines) | null. Ships null — no real handle in any committed file (C1); it lives
  // in the local .claude/war/config.json. Validated as string|null by the generic overrides loop below.
  // overrides.doneWhenPreamble (PIN-9): one shell line the refiner stages before the task's Done-when
  // command in its cmd file (e.g. an interpreter activation the gate also uses) | null. null keeps the
  // staged bytes unchanged. A string must be non-empty; the done-when floor names this key on exit 127.
  overrides: { gate: null, workingBranch: null, landingBranch: null, learningsTarget: null, testPattern: null, ghUser: null, doneWhenPreamble: null },
}

// Presets are partials, deep-merged over DEFAULTS by presetConfig().
export const PRESETS = {
  balanced: { profile: 'balanced' },
  thorough: {
    profile: 'thorough',
    agents: {
      // Every seat pinned below carries its own value; the worker tiers (base, lite, fix) stay on fable
      // above the opus/sonnet DEFAULTS (ADR 0056), and the refiner pin sits one effort tier above the
      // DEFAULTS refiner.
      worker:   { model: 'fable',  effort: 'default', lite: { model: 'fable', effort: 'default' }, fix: { model: 'fable', effort: 'default' } },
      auditor:  { model: 'fable',  effort: 'default', rebuttal: { model: 'fable', effort: 'default' }, low: { model: 'opus', effort: 'default' }, high: { model: 'fable', effort: 'default' } },
      refiner:  { model: 'sonnet', effort: 'xhigh' },
      servitor: { model: 'opus',   effort: 'high' },
      redteam:  { model: 'fable',  effort: 'default' },
      snipe:    { model: 'fable',  effort: 'default', low: { model: 'opus', effort: 'default' } },
      trial:    { model: 'fable',  effort: 'default' },
      // Skill seats one model tier above balanced (fable seats stay on 'default', ADR 0050).
      machine: {
        drafter: { model: 'fable', effort: 'default' }, derive: { model: 'fable', effort: 'default' },
        apply:   { model: 'fable', effort: 'default' }, revise: { model: 'fable', effort: 'default' },
      },
      survey: {
        miner:   { model: 'opus',  effort: 'default' }, reader: { model: 'opus', effort: 'default' },
        cluster: { model: 'fable', effort: 'default' }, synth:  { model: 'fable', effort: 'default' },
        critic:  { model: 'fable', effort: 'default' },
      },
      lessons: {
        investigate: { model: 'opus',  effort: 'default' }, edit:     { model: 'fable', effort: 'default' },
        retype:      { model: 'opus',  effort: 'default' }, keywords: { model: 'opus',  effort: 'default' },
      },
    },
    // 5-lens pool: under rosterPolicy 'auto' the Lead seeds 1–5 seats per task from it.
    audit: {
      roster: [
        { lens: 'correctness', depth: 'deep' },
        { lens: 'cascading-impact', depth: 'deep' },
        { lens: 'plan-faithfulness', depth: 'deep' },
        { lens: 'security', depth: 'deep' },
        { lens: 'test-fidelity', depth: 'deep' },
      ],
    },
  },
  economy: {
    profile: 'economy',
    // Cheaper models and a shorter fix budget (ADR 0050): pins the base and lite worker tiers, the
    // auditor, refiner, servitor and red-team seats, the trial tier (A9), the skill seats (machine, survey,
    // lessons), roundLimit 4 and redteamRoundLimit 2. rosterPolicy inherits 'auto'
    // (the Lead composes each task's seats from the lens catalog); the four-lens roster below is the
    // autoEscalate widening fallback, the phase-close polish panel, and the terminal-pass seat source,
    // never a per-task seat count.
    // The fix tier, snipe, and every knob not pinned in this preset inherit DEFAULTS.
    agents: {
      worker:   { model: 'opus',   effort: 'default', lite: { model: 'sonnet', effort: 'high' } },
      auditor:  { model: 'sonnet', effort: 'xhigh' },
      refiner:  { model: 'sonnet', effort: 'high' },
      servitor: { model: 'sonnet', effort: 'high' },
      redteam:  { model: 'sonnet', effort: 'default' },
      trial:    { model: 'sonnet', effort: 'high' },
      // Skill seats a little below balanced: plan drafting, clustering and spec synthesis keep opus, and
      // the revise pass drops to opus. The grill passes, the survey critic and the lessons editor drop to sonnet.
      machine: {
        drafter: { model: 'opus',   effort: 'default' }, derive: { model: 'sonnet', effort: 'high' },
        apply:   { model: 'sonnet', effort: 'high' },    revise: { model: 'opus',   effort: 'default' },
      },
      survey: {
        miner:   { model: 'sonnet', effort: 'high' },    reader: { model: 'sonnet', effort: 'high' },
        cluster: { model: 'opus',   effort: 'default' }, synth:  { model: 'opus',   effort: 'default' },
        critic:  { model: 'sonnet', effort: 'high' },
      },
      lessons: {
        investigate: { model: 'sonnet', effort: 'high' }, edit:     { model: 'sonnet', effort: 'high' },
        retype:      { model: 'sonnet', effort: 'high' }, keywords: { model: 'sonnet', effort: 'high' },
      },
    },
    audit: {
      roster: [
        { lens: 'correctness', depth: 'deep' },
        { lens: 'cascading-impact', depth: 'deep' },
        { lens: 'plan-faithfulness', depth: 'deep' },
        { lens: 'security', depth: 'deep' },
      ],
    },
    run: { roundLimit: 4, redteamRoundLimit: 2 },
    // (memory.commitLearnings is no longer pinned — DEFAULTS is now false, so economy inherits off.)
  },
}

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v)

export function deepMerge(base, over) {
  if (!isObj(over)) return over === undefined ? base : over
  const out = Array.isArray(base) ? [...base] : { ...base }
  for (const k of Object.keys(over)) {
    out[k] = isObj(over[k]) && isObj(out[k]) ? deepMerge(out[k], over[k]) : over[k]
  }
  return out
}

export function fillDefaults(partial = {}) {
  return deepMerge(DEFAULTS, partial)
}

export function presetConfig(name) {
  if (!PRESETS[name]) throw new Error(`unknown preset "${name}" (have: ${Object.keys(PRESETS).join(', ')})`)
  return fillDefaults(PRESETS[name])
}

// Enumerated (preset, role, model, effort) matrix (D6) — one row per (preset × role), each row the
// EFFECTIVE model/effort after DEFAULTS.agents is deep-merged with that preset's agents partial.
// Reuses presetConfig()'s merge (never re-implements it) and iterates the live PRESETS/ROLES, so a new
// preset or role is automatically enumerated. This is the single watched surface binding these
// (preset, role) → (model, effort) facts to their canonical source; the doc-honesty audit lens consults
// it, and war-config.test.mjs proves the coverage is total (ADR 0025 drift-guard discipline).
export function agentMatrix() {
  return Object.keys(PRESETS).flatMap(preset => {
    const { agents } = presetConfig(preset)
    return ROLES.map(role => ({ preset, role, model: agents[role].model, effort: agents[role].effort }))
  })
}

// Enumerated (preset, tier, model, effort) worker-tier matrix — the worker-role sibling of
// agentMatrix() (ADR 0025 drift-guard discipline). One row per (preset × PRESENT worker tier):
// 'base' (the worker role's own model/effort), 'lite' (defaulted in DEFAULTS — the workerTier-stamped tier),
// 'fix' (the fix-round tier) and 'ace' (the --ace + terminal-pass tier, #2619) — both defaulted in DEFAULTS
// too, so every preset emits a fix and an ace row). Reuses presetConfig()'s merge and iterates the live PRESETS, so a new preset or tier is
// enumerated automatically. The doc-honesty lens consults it to prove documented tier values (the
// lite, fix and ace tiers per preset) match this canonical source, not a hand-copied literal.
export function workerTierMatrix() {
  return Object.keys(PRESETS).flatMap(preset => {
    const w = presetConfig(preset).agents.worker
    // base + lite are always effective (both defaulted in DEFAULTS); fix and ace are likewise defaulted
    // in DEFAULTS now, so every preset emits both rows. The pushes stay guarded on isObj, so a config
    // that nulls a tier simply omits its row (never a fabricated tautology).
    const tiers = [['base', w], ['lite', w.lite]]
    if (isObj(w.fix)) tiers.push(['fix', w.fix])
    if (isObj(w.ace)) tiers.push(['ace', w.ace])
    return tiers.map(([tier, block]) => ({ preset, tier, model: block.model, effort: block.effort }))
  })
}

// Validate an optional agent tier block { model, effort } — model/effort must be in the role enums
// and no unknown sub-keys (the memory.* unknown-key precedent, so a typo never runs silently). Used
// for agents.redteam, agents.snipe, agents.snipe.low, agents.trial, agents.helper, agents.auditor.rebuttal/low/high, agents.refiner.recovery/provision/evidence, the agents.worker.lite/fix/ace tiers and every agents.<skill>.<seat>
// skill seat (SKILL_SEATS): validated exactly
// like a phase role, but none of them is itself a ROLE (redteam feeds /red-team, snipe feeds /snipe,
// trial feeds /war-strategy's fork-trial subagent, helper feeds the tiny Git dispatches; the worker tiers refine worker dispatch).
function validateAgentTier(block, path, errors) {
  if (!isObj(block)) { errors.push(`${path} must be an object { model, effort }`); return }
  if (!MODELS.includes(block.model)) errors.push(`${path}.model must be one of ${MODELS.join('|')} (got ${JSON.stringify(block.model)})`)
  if (!EFFORTS.includes(block.effort)) errors.push(`${path}.effort must be one of ${EFFORTS.join('|')} (got ${JSON.stringify(block.effort)})`)
  for (const k of Object.keys(block)) {
    if (k !== 'model' && k !== 'effort') errors.push(`${path}.${k} is not a known key (model|effort) — run /war-room to regenerate the config`)
  }
}

// Validate the *effective* (filled) config. Returns { valid, errors:[string] }.
export function validate(input) {
  const errors = []
  const c = fillDefaults(input)
  if (c.version !== 1) errors.push(`version must be 1 (got ${JSON.stringify(c.version)})`)

  for (const role of ROLES) {
    const a = c.agents[role]
    if (!isObj(a)) { errors.push(`agents.${role} missing`); continue }
    if (!MODELS.includes(a.model)) errors.push(`agents.${role}.model must be one of ${MODELS.join('|')} (got ${JSON.stringify(a.model)})`)
    if (!EFFORTS.includes(a.effort)) errors.push(`agents.${role}.effort must be one of ${EFFORTS.join('|')} (got ${JSON.stringify(a.effort)})`)
  }
  // Worker tiers: agents.worker.lite (the workerTier-stamped first-pass tier), agents.worker.fix (fix-round + floor-retry
  // tier) and agents.worker.ace (--ace + terminal-pass tier, #2619), all three defaulted in DEFAULTS. Each a
  // { model, effort } tier validated like a role when present (unknown sub-keys rejected).
  // The lite tier was once named `docs` (PIN-29): that key is refused, never read as an alias.
  const worker = c.agents.worker
  if (isObj(worker)) {
    if (Object.prototype.hasOwnProperty.call(worker, 'docs')) errors.push('the `docs` key of `agents.worker` was renamed agents.worker.lite — run /war-room to regenerate the config')
    for (const tier of ['lite', 'fix', 'ace']) {
      if (Object.prototype.hasOwnProperty.call(worker, tier)) validateAgentTier(worker[tier], `agents.worker.${tier}`, errors)
    }
    // Ace charges 5 and 6 run on the fix tier (aceSpawn in workflow-template.js), so the fix model must
    // rank at least the ace model. One rank above is the recommended split (operator ruling 2026-11-05).
    const fx = worker.fix, ac = worker.ace
    if (isObj(fx) && isObj(ac) && MODEL_RANK.indexOf(fx.model) < MODEL_RANK.indexOf(ac.model)) {
      errors.push(`agents.worker.fix.model must rank at least agents.worker.ace.model (${MODEL_RANK.join(' < ')}): ace charges 5 and 6 run on the fix tier (got fix ${JSON.stringify(fx.model)}, ace ${JSON.stringify(ac.model)}; recommended: fix one rank above ace)`)
    }
  }
  // agents.refiner.provision / agents.refiner.evidence (#2549, #2550): the provisioning and evidence dispatch
  // tiers. No DEFAULTS entry and no preset value: absent, those dispatches run as spawn('refiner').
  for (const tier of ['recovery', 'provision', 'evidence']) {
    if (isObj(c.agents.refiner) && Object.prototype.hasOwnProperty.call(c.agents.refiner, tier)) validateAgentTier(c.agents.refiner[tier], `agents.refiner.${tier}`, errors)
  }
  // agents.auditor.rebuttal: the rebuttal-round seat tier (defaulted; a hand-written config may omit it, and then
  // each rebuttal seat keeps its usual tier).
  // agents.auditor.low / agents.auditor.high: the seat tiers a roster seat's `tier` names (#2534), validated the same way.
  for (const tier of ['rebuttal', ...AUDITOR_TIERS]) {
    if (isObj(c.agents.auditor) && Object.prototype.hasOwnProperty.call(c.agents.auditor, tier)) validateAgentTier(c.agents.auditor[tier], `agents.auditor.${tier}`, errors)
  }
  // agents.redteam — a { model, effort } tier validated like a role when present, but NOT a phase ROLE:
  // it joins validation only (/red-team consumes it fail-open; the per-phase spawn path never does, and
  // agentMatrix stays four roles). Defaulted in DEFAULTS (preset-overridden); a config
  // that omits it still validates and red-team then inherits the session.
  if (Object.prototype.hasOwnProperty.call(c.agents, 'redteam')) validateAgentTier(c.agents.redteam, 'agents.redteam', errors)
  // agents.snipe — /snipe's one-shot seat tier (#1920), validated like redteam when present and
  // non-null (explicit null = unset: snipeTier falls back to agents.auditor).
  // agents.snipe.low (#2534 item 23b): the snipe step-down rung, validated like agents.auditor.low.
  if (c.agents.snipe != null) {
    const s = c.agents.snipe
    if (isObj(s) && Object.prototype.hasOwnProperty.call(s, 'low')) {
      const { low, ...base } = s
      validateAgentTier(base, 'agents.snipe', errors)
      validateAgentTier(low, 'agents.snipe.low', errors)
    } else validateAgentTier(s, 'agents.snipe', errors)
  }
  // agents.trial — the fork-trial subagent tier (D18), validated in the redteam idiom (present ⇒ a
  // tier; a present null is rejected). /war-strategy's plan interview reads it fail-open.
  if (Object.prototype.hasOwnProperty.call(c.agents, 'trial')) validateAgentTier(c.agents.trial, 'agents.trial', errors)
  // agents.helper — the war-helper tier (ADR 0057), validated in the redteam idiom.
  if (Object.prototype.hasOwnProperty.call(c.agents, 'helper')) validateAgentTier(c.agents.helper, 'agents.helper', errors)
  // agents.machine / .survey / .lessons — skill seat maps: each present key an object whose keys are that
  // skill's SKILL_SEATS members, each seat a { model, effort } tier.
  for (const [skill, seats] of Object.entries(SKILL_SEATS)) {
    if (!Object.prototype.hasOwnProperty.call(c.agents, skill)) continue
    const block = c.agents[skill]
    if (!isObj(block)) { errors.push(`agents.${skill} must be an object of seats (${seats.join('|')})`); continue }
    for (const seat of Object.keys(block)) {
      if (!seats.includes(seat)) errors.push(`agents.${skill}.${seat} is not a known seat (${seats.join('|')}) — run /war-room to regenerate the config`)
      else validateAgentTier(block[seat], `agents.${skill}.${seat}`, errors)
    }
  }
  const KNOWN_AGENT_KEYS = [...ROLES, 'redteam', 'snipe', 'trial', 'helper', ...Object.keys(SKILL_SEATS)]
  for (const key of Object.keys(c.agents)) {
    if (!KNOWN_AGENT_KEYS.includes(key)) errors.push(`agents.${key} is not a known agent key (${KNOWN_AGENT_KEYS.join('|')}) — run /war-room to regenerate the config`)
  }

  // routing (#2534, D11-D13, D36; doctrine: skills/war/references/model-routing.md): optional, with no DEFAULTS
  // entry and no preset value, so absent the engine routes nothing. classes.<routine|boundary>.<worker|fix|ace|auditor>
  // and aceEdit.exact are { model, effort } tiers; sampleOpusReview is a share from 0 to 1 and opusFloor a
  // boolean, each unset when null. Unknown keys are courtesy errors at every level.
  if (c.routing != null) {
    const rt = c.routing
    const known = (obj, keys, path) => { for (const k of Object.keys(obj)) if (!keys.includes(k)) errors.push(`${path}.${k} is not a known key (${keys.join('|')}) — run /war-room to regenerate the config`) }
    if (!isObj(rt)) errors.push('routing must be an object when set')
    else {
      known(rt, ['classes', 'aceEdit', 'sampleOpusReview', 'opusFloor'], 'routing')
      if (rt.classes !== undefined) {
        if (!isObj(rt.classes)) errors.push('routing.classes must be an object of task classes (routine|boundary)')
        else {
          known(rt.classes, ['routine', 'boundary'], 'routing.classes')
          for (const cls of ['routine', 'boundary']) {
            if (rt.classes[cls] === undefined) continue
            if (!isObj(rt.classes[cls])) { errors.push(`routing.classes.${cls} must be an object of roles (worker|fix|ace|auditor)`); continue }
            known(rt.classes[cls], ['worker', 'fix', 'ace', 'auditor'], `routing.classes.${cls}`)
            for (const role of ['worker', 'fix', 'ace', 'auditor']) if (rt.classes[cls][role] !== undefined) validateAgentTier(rt.classes[cls][role], `routing.classes.${cls}.${role}`, errors)
          }
        }
      }
      if (rt.aceEdit !== undefined) {
        if (!isObj(rt.aceEdit)) errors.push('routing.aceEdit must be an object { exact }')
        else {
          known(rt.aceEdit, ['exact'], 'routing.aceEdit')
          if (rt.aceEdit.exact !== undefined) validateAgentTier(rt.aceEdit.exact, 'routing.aceEdit.exact', errors)
        }
      }
      if (rt.sampleOpusReview != null && (typeof rt.sampleOpusReview !== 'number' || !(rt.sampleOpusReview >= 0 && rt.sampleOpusReview <= 1))) errors.push(`routing.sampleOpusReview must be a number from 0 to 1 when set (got ${JSON.stringify(rt.sampleOpusReview)})`)
      if (rt.opusFloor != null && typeof rt.opusFloor !== 'boolean') errors.push(`routing.opusFloor must be a boolean when set (got ${JSON.stringify(rt.opusFloor)})`)
    }
  }

  const au = c.audit
  // D3 courtesy errors: legacy keys survive fillDefaults (deepMerge keeps unknown keys), so detect
  // them on c.audit directly. Crisp validation errors ARE the migration — no shims, no ignored keys.
  if (Object.prototype.hasOwnProperty.call(au, 'covenSize')) errors.push('audit.covenSize was removed (seat count = roster length) — run /war-room to regenerate the config')
  if (Object.prototype.hasOwnProperty.call(au, 'lenses')) errors.push('audit.lenses was removed (lenses live on audit.roster seats) — run /war-room to regenerate the config')
  if (Object.prototype.hasOwnProperty.call(au, 'covenPolicy')) errors.push('audit.covenPolicy was renamed to audit.rosterPolicy — run /war-room to regenerate the config')
  // validateRoster sees the run.evidence knob too: an evidence-type seat row is admitted only while it is true.
  for (const e of validateRoster(au.roster, c.run.evidence).errors) errors.push(`audit.${e}`)
  if (!ROSTER_POLICIES.includes(au.rosterPolicy)) errors.push(`audit.rosterPolicy must be one of ${ROSTER_POLICIES.join('|')} (got ${JSON.stringify(au.rosterPolicy)})`)
  if (typeof au.autoEscalate !== 'boolean') errors.push('audit.autoEscalate must be a boolean')

  if (!Number.isInteger(c.run.roundLimit) || c.run.roundLimit < 1) errors.push(`run.roundLimit must be an integer >= 1 (got ${JSON.stringify(c.run.roundLimit)})`)
  // run.absorbRounds mirrors run.roundLimit's shape exactly (same message form; null and non-integers rejected).
  if (!Number.isInteger(c.run.absorbRounds) || c.run.absorbRounds < 1) errors.push(`run.absorbRounds must be an integer >= 1 (got ${JSON.stringify(c.run.absorbRounds)})`)
  // run.maxParallel is optional with NO DEFAULTS.run entry: absence IS the default (unthrottled
  // fan-out, byte-identical to pre-knob behavior). An explicit null is unset too (the overrides.*
  // null-as-unset convention, #2088). When set it must be an integer >= 1.
  if (c.run.maxParallel != null && (!Number.isInteger(c.run.maxParallel) || c.run.maxParallel < 1)) errors.push(`run.maxParallel must be an integer >= 1 when set (got ${JSON.stringify(c.run.maxParallel)})`)
  // run.evidence (REA artifact evidence D8) is optional with NO DEFAULTS.run entry, like run.maxParallel:
  // absence IS off (the byte-identical off path), an explicit null is unset too, and no preset sets it.
  // When set it must be a boolean. true is the run-side half of the evidence-seat gate (the Lead also
  // resolves REA presence before launch); the knob alone never seats an evidence auditor.
  if (c.run.evidence != null && typeof c.run.evidence !== 'boolean') errors.push(`run.evidence must be a boolean when set (got ${JSON.stringify(c.run.evidence)})`)
  // run.profile (the flame graph, D23) is optional with no DEFAULTS.run entry: absent or null means the
  // profiler that the language already has. It rides the worker prompt inside one line, so it is one line.
  if (c.run.profile != null && (typeof c.run.profile !== 'string' || !c.run.profile.trim() || /[\r\n]/.test(c.run.profile))) errors.push(`run.profile must be a non-empty one-line string when set (got ${JSON.stringify(c.run.profile)})`)
  if (!Number.isInteger(c.run.redteamRoundLimit) || c.run.redteamRoundLimit < 1) errors.push(`run.redteamRoundLimit must be an integer >= 1 (got ${JSON.stringify(c.run.redteamRoundLimit)})`)
  if (typeof c.run.afk !== 'boolean') errors.push('run.afk must be a boolean')
  if (typeof c.run.ace !== 'boolean') errors.push('run.ace must be a boolean')
  // run.provision is validated by the shared primitive (array of non-empty strings; [] is valid).
  for (const e of validateProvision(c.run.provision).errors) errors.push(`run.${e}`)
  if (!PROVISION_SOURCES.includes(c.run.provisionSource)) errors.push(`run.provisionSource must be one of ${PROVISION_SOURCES.join('|')} (got ${JSON.stringify(c.run.provisionSource)})`)
  if (typeof c.run.provisionAuto !== 'boolean') errors.push('run.provisionAuto must be a boolean')

  const mem = c.memory
  if (!isObj(mem)) { errors.push('memory must be an object') }
  else {
    if (typeof mem.retrieval !== 'boolean') errors.push('memory.retrieval must be a boolean')
    if (!Number.isInteger(mem.topK) || mem.topK < 1) errors.push(`memory.topK must be an integer >= 1 (got ${JSON.stringify(mem.topK)})`)
    if (typeof mem.commitLearnings !== 'boolean') errors.push('memory.commitLearnings must be a boolean')
    // No accepted-but-ignored keys: an unknown memory key is a config error, not silently kept.
    for (const k of Object.keys(mem)) {
      if (!['retrieval', 'topK', 'commitLearnings'].includes(k)) errors.push(`memory.${k} is not a known key (retrieval|topK|commitLearnings) — run /war-room to regenerate the config`)
    }
  }

  // hooks.* — session-level plugin-hook toggles, defaulted in DEFAULTS. Consumed fail-open by
  // the hook scripts themselves (hooks/reply-standard/gate.py for replyStandard — the Reply
  // Standard UserPromptSubmit/Stop pair — and for seatMeter; hooks/vale-md/vale-md.py for valeMarkdown), never by
  // the phase engine — no workflow-template.js mirror. Unknown keys are courtesy errors (the
  // memory.* precedent, so a typo never silently runs the default).
  const hk = c.hooks
  if (!isObj(hk)) { errors.push('hooks must be an object') }
  else {
    // null = unset (the overrides.* convention): each reader takes null as the DEFAULTS value —
    // replyStandard ON, seatMeter OFF — so the validator accepts it rather than disagreeing with
    // the key's other consumer.
    if (hk.replyStandard !== null && typeof hk.replyStandard !== 'boolean') errors.push('hooks.replyStandard must be a boolean or null')
    if (hk.seatMeter !== null && typeof hk.seatMeter !== 'boolean') errors.push('hooks.seatMeter must be a boolean or null')
    if (hk.valeMarkdown !== null && typeof hk.valeMarkdown !== 'boolean') errors.push('hooks.valeMarkdown must be a boolean or null')
    if (hk.valeStyle !== null && !VALE_STYLES.includes(hk.valeStyle)) errors.push(`hooks.valeStyle must be one of ${VALE_STYLES.join('|')} or null`)
    for (const k of Object.keys(hk)) {
      if (!['replyStandard', 'seatMeter', 'valeMarkdown', 'valeStyle'].includes(k)) errors.push(`hooks.${k} is not a known key (replyStandard|seatMeter|valeMarkdown|valeStyle) — run /war-room to regenerate the config`)
    }
  }

  // interview.* — the fork-trial bounds (D7, D11), defaulted in DEFAULTS. Consumed fail-open by
  // /war-strategy's plan interview, never by the phase engine — no workflow-template.js mirror.
  // The hooks/memory shape: isObj guard, each of the three bounds a positive integer, the
  // two knobs each a boolean, unknown keys courtesy errors. An explicit null key is
  // unset (the run.maxParallel `!= null` idiom, never hooks' `!== null`): the interview falls back
  // to DEFAULTS.interview per key.
  const iv = c.interview
  if (!isObj(iv)) { errors.push('interview must be an object') }
  else {
    const INTERVIEW_INT_KEYS = ['trialWallSeconds', 'commandTimeoutSeconds', 'excerptLines']
    const INTERVIEW_BOOL_KEYS = ['alwaysAskAdvancedPlanning', 'postUsageComment']
    const INTERVIEW_KEYS = [...INTERVIEW_INT_KEYS, ...INTERVIEW_BOOL_KEYS]
    for (const k of INTERVIEW_INT_KEYS) {
      if (iv[k] != null && (!Number.isInteger(iv[k]) || iv[k] < 1)) errors.push(`interview.${k} must be an integer >= 1 when set (got ${JSON.stringify(iv[k])})`)
    }
    for (const k of INTERVIEW_BOOL_KEYS) {
      if (iv[k] != null && typeof iv[k] !== 'boolean') errors.push(`interview.${k} must be a boolean when set (got ${JSON.stringify(iv[k])})`)
    }
    for (const k of Object.keys(iv)) {
      if (!INTERVIEW_KEYS.includes(k)) errors.push(`interview.${k} is not a known key (${INTERVIEW_KEYS.join('|')}) — run /war-room to regenerate the config`)
    }
  }

  // leaderboard.post — a consent, so strictly a boolean (the memory.* shape: null is refused).
  const lb = c.leaderboard
  if (!isObj(lb)) { errors.push('leaderboard must be an object') }
  else {
    if (typeof lb.post !== 'boolean') errors.push(`leaderboard.post must be a boolean (got ${JSON.stringify(lb.post)})`)
    for (const k of Object.keys(lb)) {
      if (k !== 'post') errors.push(`leaderboard.${k} is not a known key (post) — run /war-room to regenerate the config`)
    }
  }

  // Overrides: known keys only (a courtesy error on typos like `testPatern` — the memory.* precedent,
  // so a mistyped key never silently runs the bare floor), each null or a string. testPattern carries two
  // extra checks. (1) glob-safe charset: its value is embedded single-quoted into an agent-executed shell
  // line (assert-test-in-diff.sh --pattern), so any char outside [A-Za-z0-9_.*?/[] -] — notably a quote,
  // ';', backtick, '$', or newline — could break out of the quoting, and an empty string is not usable.
  // (2) per space-separated token, a glob-SHAPE check against two forms that mis-match under the floor's
  // `case`-fnmatch: a `**/` token (fnmatch `*` already crosses `/`, so `**/` is not recursive descent — the
  // depth-agnostic form is a bare `*.ext` suffix; prefix conventions use the `pre_* */pre_*` root+nested
  // pair, per the case-glob-star lesson) and a `*<word>*` substring shape whose word is unbounded by `.`/`/`
  // (`*test_*` over-matches `latest_results.py`; anchor as `test_*.py` or `*/test_*.py`). Shape checks run
  // only on the clean charset — they are correctness footguns, not injection.
  // doneWhenPreamble must be a non-empty (once trimmed) string when set: an empty line stages nothing.
  const KNOWN_OVERRIDES = ['gate', 'workingBranch', 'landingBranch', 'learningsTarget', 'testPattern', 'ghUser', 'doneWhenPreamble']
  const GLOB_UNSAFE = /[^A-Za-z0-9_.*?\/ \[\]-]/
  // Non-object guard mirrors the memory.* block above: a hand-edited `overrides: null`/`overrides: 'x'`
  // would otherwise throw a raw TypeError at Object.keys() instead of a named validation error.
  if (!isObj(c.overrides)) { errors.push('overrides must be an object') }
  else for (const k of Object.keys(c.overrides)) {
    const v = c.overrides[k]
    if (!KNOWN_OVERRIDES.includes(k)) { errors.push(`overrides.${k} is not a known key (${KNOWN_OVERRIDES.join('|')}) — run /war-room to regenerate the config`); continue }
    if (v !== null && typeof v !== 'string') { errors.push(`overrides.${k} must be null or a string`); continue }
    if (k === 'doneWhenPreamble' && typeof v === 'string' && v.trim() === '')
      errors.push('overrides.doneWhenPreamble must be null or a non-empty string')
    if (k === 'testPattern' && typeof v === 'string') {
      if (v === '' || GLOB_UNSAFE.test(v))
        errors.push(`overrides.testPattern must be a non-empty glob-safe string (only [A-Za-z0-9_.*?/[] -]; no quotes, ';', backticks, '$', or newlines) — it is embedded into an agent-executed shell command`)
      else for (const tok of v.split(/\s+/).filter(Boolean)) {
        if (tok.includes('**/'))
          errors.push(`overrides.testPattern token '${tok}' contains '**/', which mis-globs under the floor's case-fnmatch ('*' already crosses '/') — use a bare '*.ext' suffix for depth-agnostic match, or the 'pre_* */pre_*' root+nested pair for a prefix convention`)
        else if (/\*[A-Za-z0-9_]+\*/.test(tok))
          errors.push(`overrides.testPattern token '${tok}' is a '*word*' substring shape that over-matches (e.g. '*test_*' also matches 'latest_results.py') — bound the word with '.'/'/' (e.g. 'test_*.py' or '*/test_*.py')`)
      }
    }
  }
  return { valid: errors.length === 0, errors }
}

// Spawn opts for a role: model always; effort only when non-default (omitted = inherit session).
// MIRRORED inline in workflow-template.js. Keep in sync.
export function spawnOpts(config, role) {
  const a = (config.agents || {})[role] || {}
  const model = a.model || DEFAULTS.agents[role].model
  const effort = a.effort || 'default'
  return effort === 'default' ? { model } : { model, effort }
}

// Resolve the provisioning intent for war-room Setup: decide whether the setup-scout
// must run, without doing any scouting here (the scout is an agent; this is pure config).
// Returns { provision: string[], source: string, scout: boolean }:
//   • explicit non-empty run.provision → returned VERBATIM, run.provisionSource carried
//     through unchanged, scout:false (explicit operator intent is honored, never re-scouted);
//   • empty list + provisionAuto true   → { provision: [], source: 'none', scout: true }
//     (signals Setup to run the scout, present its proposal, and pin the confirmed list);
//   • empty list + provisionAuto false  → { provision: [], source: 'none', scout: false }
//     (auto off → no scout, no steps).
// Operates on a filled config; reads only config.run.
export function resolveProvision(config) {
  const run = (config && config.run) || {}
  const provision = Array.isArray(run.provision) ? run.provision : []
  if (provision.length > 0) {
    // Explicit intent: verbatim list, source unchanged, no scout.
    return { provision, source: run.provisionSource || 'explicit', scout: false }
  }
  // Empty list: scout only when provisionAuto is on.
  return { provision: [], source: 'none', scout: run.provisionAuto === true }
}

// Roster validation (D8): a roster is an array of 1–5 seats; each seat an object with a
// non-empty string lens; depth absent or one of neighbors|deep; lenses distinct, except one repeat whose two
// seats both carry an explicit model with the later ranked strictly above the earlier in MODEL_RANK (the
// lens pair, #2706, D22); agentType absent or a
// SEAT_AGENT_TYPES member; model/effort absent or a MODELS/EFFORTS member (#2519: a per-seat override of
// the seat tier); tier absent or an AUDITOR_TIERS member (#2534). `evidence` is the run.evidence knob: an evidence-type row is rejected unless
// it is exactly true (REA artifact evidence D8/D12). Beside an evidence seat the non-evidence seats cap
// at 4 (the five-seat ceiling holds); every other roster keeps the plain 1-5 bound.
// Returns { valid, errors: [string] }. MIRRORED inline in workflow-template.js. Keep in sync.
export function validateRoster(roster, evidence) {
  const errors = []
  if (!Array.isArray(roster)) {
    errors.push(`roster must be an array of 1-5 seats (got ${JSON.stringify(roster)})`)
    return { valid: false, errors }
  }
  const evidenceSeats = roster.filter(s => s !== null && typeof s === 'object' && !Array.isArray(s) && s.agentType === 'war-evidence-auditor').length
  if (evidenceSeats > 0 && roster.length - evidenceSeats > 4) errors.push(`roster carries ${roster.length - evidenceSeats} non-evidence seats beside an evidence seat (max 4: the five-seat ceiling holds)`)
  else if (roster.length < 1 || roster.length > 5) errors.push(`roster must be an array of 1-5 seats (got ${JSON.stringify(roster)})`)
  if (errors.length > 0) return { valid: false, errors }
  roster.forEach((seat, i) => {
    if (seat === null || typeof seat !== 'object' || Array.isArray(seat)) { errors.push(`roster[${i}] must be an object { lens, depth?, agentType?, model?, effort?, tier? }`); return }
    const prior = roster.slice(0, i).filter(s => s !== null && typeof s === 'object' && !Array.isArray(s) && s.lens === seat.lens)
    if (typeof seat.lens !== 'string' || !seat.lens) errors.push(`roster[${i}].lens must be a non-empty string`)
    else if (prior.length && !(prior.length === 1 && prior[0].model && seat.model && MODEL_RANK.indexOf(seat.model) > MODEL_RANK.indexOf(prior[0].model))) errors.push(`roster[${i}].lens "${seat.lens}" duplicates an earlier seat (lenses must be distinct)`)
    if (seat.depth !== undefined && seat.depth !== 'neighbors' && seat.depth !== 'deep') errors.push(`roster[${i}].depth must be "neighbors" or "deep" when present (got ${JSON.stringify(seat.depth)})`)
    if (seat.agentType !== undefined && !SEAT_AGENT_TYPES.includes(seat.agentType)) errors.push(`roster[${i}].agentType must be one of ${SEAT_AGENT_TYPES.join('|')} when present (got ${JSON.stringify(seat.agentType)})`)
    else if (seat.agentType === 'war-evidence-auditor' && evidence !== true) errors.push(`roster[${i}].agentType "war-evidence-auditor" needs run.evidence: true (the evidence seat is off by default)`)
    for (const [k, e] of [['model', MODELS], ['effort', EFFORTS], ['tier', AUDITOR_TIERS]]) if (seat[k] !== undefined && !e.includes(seat[k])) errors.push(`roster[${i}].${k} must be one of ${e.join('|')} when present (got ${JSON.stringify(seat[k])})`)
  })
  return { valid: errors.length === 0, errors }
}

// Lone-seat auto-escalation union (D5): keep the existing seats, append default entries whose
// lenses are absent (at their configured depths), cap 5 — union, never replacement, so the Lead's
// chosen lens is never discarded. MIRRORED inline in workflow-template.js. Keep in sync.
export function widenRoster(roster, defaultRoster) {
  const out = [...roster]
  for (const seat of defaultRoster || []) {
    if (out.length >= 5) break
    if (!out.some(s => s.lens === seat.lens)) out.push(seat)
  }
  return out
}

// Lone-seat widening SOURCE (D4): pick the seats a triggered lone seat widens toward. A valid auditor
// nomination is a non-empty array of DISTINCT, non-empty strings, never a `RESERVED_LENSES` or
// `WIDEN_BARRED_LENSES` member (exports in `war-config.mjs`) — strict whole-field
// (any bad entry rejects the whole nomination, no per-entry salvage). Valid → seats from the nominated
// lenses @ deep on the high seat tier (#2534), source 'nominated'; anything else → defaultRoster verbatim, source 'default' (the
// byte-identical default-roster-union fallback). The returned seats feed widenRoster (which keeps the lone seat,
// dedupes, caps 5), so a nomination naming the seat's own lens is legal. MIRRORED inline in
// workflow-template.js. Keep in sync.
export function resolveWidenSource(nominated, defaultRoster) {
  const valid = Array.isArray(nominated) && nominated.length > 0 &&
    nominated.every(l => typeof l === 'string' && l.length > 0 && !RESERVED_LENSES.includes(l) && !WIDEN_BARRED_LENSES.includes(l)) &&
    new Set(nominated).size === nominated.length
  return valid
    ? { source: 'nominated', seats: nominated.map(lens => ({ lens, depth: 'deep', tier: 'high' })) }
    : { source: 'default', seats: defaultRoster }
}

// GATE_DISCOVERY_TOKEN: a short stable substring of the discovery find clause (the `-name '*.test.sh'`
// neighborhood), declared once in resolveGate's own module scope and used BOTH to build the discovery
// string AND as the idempotence detector — so composer and detector cannot drift from each other by
// construction. The inline workflow-template.js mirror duplicates the same pairing.
const GATE_DISCOVERY_TOKEN = `-name '*.test.sh'`
// Self-discovering multi-runner gate (F12), IDEMPOTENT (engine-owned composition, ADR 0036).
// Given the declared base command (e.g. `node --test 'skills/**/*.test.mjs'`), returns
// a portable shell string that runs the declared gate AND discovers + runs every *.test.sh
// found in the repo tree (excluding node_modules, .git, and .claude). The bash suites are
// sorted and executed in order; any non-zero exit aborts immediately (|| exit 1).
// The .claude/ exclusion keeps a repo-root gate run from executing the ~100 stale duplicate
// suites under .claude/worktrees/ (WAR's own task worktrees).
// COUPLING (D9, #1372/#1343): the `|| exit 1` abort is load-bearing beyond gate semantics — a red
// bash suite stops the discovery loop, so suites after the abort point print no per-file banner and
// the captured gate log's bash half is truncated. The gate-audit seat prompts' truncation clause
// (mappedTestsLine/authMappedLine in workflow-template.js, plus the agents/war-auditor.md D7 bullet)
// depends on exactly this fail-fast shape to read a post-abort zero-hit grep as soft
// cannot-confirm rather than a provably-unrun hold. Change one, revisit the other.
// Empty/null/falsy declaredGate → the discovery clause ALONE (no leading &&).
// IDEMPOTENT: a declaredGate that ALREADY carries the discovery clause (detected via
// GATE_DISCOVERY_TOKEN) is returned UNCHANGED, so resolveGate(resolveGate(g)) === resolveGate(g).
// The engine now normalizes plan.gate through this composition AND the Lead still pre-resolves via
// --resolve-gate; idempotence makes that double composition harmless by construction (belt-and-suspenders).
// MIRRORED inline in workflow-template.js. Keep in sync.
export function resolveGate(declaredGate) {
  // WAR's repository runner already discovers every shell suite; never append a second run.
  if (declaredGate === 'node skills/war/assets/repo-gate.mjs') return declaredGate
  const discovery = [
    `for f in $(find . -type f ${GATE_DISCOVERY_TOKEN} -not -path '*/node_modules/*' -not -path '*/.git/*' -not -path '*/.claude/*' | sort);`,
    `do printf '\\n== gate(bash): %s ==\\n' "$f" && bash "$f" || exit 1; done`,
  ].join(' ')
  if (!declaredGate) return discovery
  if (declaredGate.includes(GATE_DISCOVERY_TOKEN)) return declaredGate
  return `${declaredGate} && ${discovery}`
}

// --- CLI ---------------------------------------------------------------------
// node war-config.mjs --preset <name>            -> print a filled preset config (stdout)
// node war-config.mjs --resolve-gate <cmd>       -> print the self-discovering gate string
// node war-config.mjs <path>   [--fill-defaults] -> validate a file; print filled config or "valid"
// node war-config.mjs --stdin  [--fill-defaults] -> validate JSON from stdin; same output
// exit 0 = valid; exit 1 = invalid (errors on stderr) or usage error
async function main(argv) {
  const args = argv.slice(2)
  const has = f => args.includes(f)
  const valOf = f => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined }

  if (has('--help') || args.length === 0) {
    process.stdout.write('usage: war-config.mjs (--preset <name> | <path> | --stdin | --resolve-gate <cmd>) [--fill-defaults]\n')
    process.exit(args.length === 0 ? 1 : 0)
  }

  if (has('--resolve-gate')) {
    const cmd = valOf('--resolve-gate') ?? ''
    process.stdout.write(resolveGate(cmd) + '\n')
    process.exit(0)
  }

  if (has('--preset')) {
    try { process.stdout.write(JSON.stringify(presetConfig(valOf('--preset')), null, 2) + '\n'); process.exit(0) }
    catch (e) { process.stderr.write(e.message + '\n'); process.exit(1) }
  }

  let raw
  if (has('--stdin')) {
    raw = await new Promise((res, rej) => {
      let d = ''
      process.stdin.setEncoding('utf8')
      process.stdin.on('data', c => { d += c })
      process.stdin.on('end', () => res(d))
      process.stdin.on('error', rej)
    })
  } else {
    const path = args.find(a => !a.startsWith('--'))
    if (!path) { process.stderr.write('no config path given\n'); process.exit(1) }
    const { readFileSync } = await import('node:fs')
    try { raw = readFileSync(path, 'utf8') }
    catch (e) { process.stderr.write(`cannot read ${path}: ${e.message}\n`); process.exit(1) }
  }

  let parsed
  try { parsed = JSON.parse(raw) }
  catch (e) { process.stderr.write(`invalid JSON: ${e.message}\n`); process.exit(1) }

  const { valid, errors } = validate(parsed)
  if (!valid) { process.stderr.write('invalid config:\n' + errors.map(e => '  - ' + e).join('\n') + '\n'); process.exit(1) }
  process.stdout.write(has('--fill-defaults') ? JSON.stringify(fillDefaults(parsed), null, 2) + '\n' : 'valid\n')
  process.exit(0)
}

// Run as CLI only when invoked directly (not when imported by the test).
import { fileURLToPath } from 'node:url'
import { realpathSync } from 'node:fs'
if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  main(process.argv)
}
