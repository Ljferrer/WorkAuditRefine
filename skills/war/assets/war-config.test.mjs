import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, mkdtempSync, mkdirSync, writeFileSync, symlinkSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { dirname, join, relative } from 'node:path'
import { execFileSync } from 'node:child_process'
import {
  DEFAULTS, PRESETS, MODELS, MODEL_RANK, EFFORTS, AUDITOR_TIERS, ROLES, SKILL_SEATS, PROVISION_SOURCES, ROSTER_POLICIES, RESERVED_LENSES, VALE_STYLES,
  SEAT_AGENT_TYPES, EVIDENCE_LENS, WIDEN_BARRED_LENSES,
  fillDefaults, presetConfig, agentMatrix, workerTierMatrix, validate, spawnOpts,
  validateRoster, widenRoster, resolveWidenSource, resolveProvision, resolveGate,
} from './war-config.mjs'
import { HARD_ESCALATION_REASONS, SOFT_ENV_REASONS, BARRIER_TOKENS, RELEASE_SLOT_FILES, DEMOTE_REASONS, FINDING_CLASSES, decideLand } from './land-decision.mjs'

// Helper: read workflow-template.js as text relative to this test file.
const __dir = dirname(fileURLToPath(import.meta.url))
const templateText = readFileSync(join(__dir, 'workflow-template.js'), 'utf8')

// Helper: recursively find files matching a predicate under a root, excluding pruned dirs.
function walkFiles(root, predicate, pruned = ['node_modules', '.git', 'worktrees']) {
  const results = []
  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (pruned.includes(entry.name)) continue
      const fullPath = join(dir, entry.name)
      if (entry.isDirectory()) { walk(fullPath) }
      else if (entry.isFile() && predicate(entry.name, fullPath)) { results.push(fullPath) }
    }
  }
  walk(root)
  return results.sort()
}

// T1.4: unit test that walkFiles prunes 'worktrees' by basename.
// Uses a synthesized tmp fixture: <tmp>/worktrees/<run>/skills/x.test.mjs
// If 'worktrees' is removed from the default pruned list, this test goes RED.
test('walkFiles: skips files under a worktrees/ dir (basename prune)', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'war-config-test-'))
  // Fixture: <tmp>/worktrees/run123/skills/x.test.mjs  ← should be pruned
  mkdirSync(join(tmp, 'worktrees', 'run123', 'skills'), { recursive: true })
  writeFileSync(join(tmp, 'worktrees', 'run123', 'skills', 'x.test.mjs'), '')
  // Fixture: <tmp>/skills/y.test.mjs  ← should be found
  mkdirSync(join(tmp, 'skills'), { recursive: true })
  writeFileSync(join(tmp, 'skills', 'y.test.mjs'), '')

  const found = walkFiles(tmp, name => name.endsWith('.test.mjs'))
  // The file under worktrees/ must be absent (pruned by basename 'worktrees')
  assert.ok(
    !found.some(p => p.includes('worktrees')),
    `walkFiles must prune 'worktrees/' by basename; found: ${found.join(', ')}`
  )
  // The file under skills/ must be present
  assert.ok(
    found.some(p => p.endsWith(join('skills', 'y.test.mjs'))),
    `walkFiles must still find files outside 'worktrees/'; found: ${found.join(', ')}`
  )
})

// Repo root: 3 levels up from skills/war/assets/
const REPO_ROOT = join(__dir, '..', '..', '..')

// Helper: read a doc file relative to REPO_ROOT
function readDoc(relPath) {
  return readFileSync(join(REPO_ROOT, relPath), 'utf8')
}

test('DEFAULTS validate', () => {
  assert.equal(validate(DEFAULTS).valid, true)
})

test('empty input fills to balanced defaults and validates', () => {
  const c = fillDefaults({})
  assert.equal(c.agents.worker.model, 'opus')
  assert.equal(c.agents.worker.effort, 'default')
  assert.equal(c.agents.auditor.model, 'sonnet')
  assert.equal(c.agents.auditor.effort, 'high')
  assert.equal(c.agents.servitor.effort, 'xhigh')
  assert.equal(c.audit.rosterPolicy, 'auto')
  assert.equal(validate({}).valid, true)
})

test('deepMerge via fillDefaults does not mutate DEFAULTS', () => {
  const snapshot = JSON.stringify(DEFAULTS)
  fillDefaults({ agents: { worker: { model: 'opus' } } })
  assert.equal(JSON.stringify(DEFAULTS), snapshot)
})

test('partial override merges over defaults', () => {
  const c = fillDefaults({ agents: { worker: { model: 'haiku', effort: 'low' } } })
  assert.equal(c.agents.worker.model, 'haiku')
  assert.equal(c.agents.worker.effort, 'low')
  assert.equal(c.agents.auditor.model, 'sonnet') // untouched default
  assert.equal(c.agents.refiner.model, 'sonnet') // untouched default
  // No shipped preset pins audit.rosterPolicy any more — keep the override path itself covered.
  assert.equal(fillDefaults({ audit: { rosterPolicy: 'solo' } }).audit.rosterPolicy, 'solo')
})

test('thorough preset', () => {
  const c = presetConfig('thorough')
  assert.equal(c.agents.worker.model, 'fable')   // pinned above the opus DEFAULTS (ADR 0056)
  assert.equal(c.agents.worker.effort, 'default')
  assert.equal(c.agents.auditor.model, 'fable')
  assert.equal(c.agents.auditor.effort, 'default')
  assert.equal(c.agents.servitor.model, 'opus')
  assert.equal(c.agents.servitor.effort, 'high')
  assert.deepEqual(c.agents.snipe, { model: 'fable', effort: 'default', low: { model: 'opus', effort: 'default' } })
  assert.deepEqual(PRESETS.thorough.agents, {
    worker:   { model: 'fable',  effort: 'default', lite: { model: 'fable', effort: 'default' }, fix: { model: 'fable', effort: 'default' } },
    auditor:  { model: 'fable',  effort: 'default', rebuttal: { model: 'fable', effort: 'default' }, low: { model: 'opus', effort: 'default' }, high: { model: 'fable', effort: 'default' } },
    refiner:  { model: 'sonnet', effort: 'xhigh' },
    servitor: { model: 'opus',   effort: 'high' },
    redteam:  { model: 'fable',  effort: 'default' },
    snipe:    { model: 'fable',  effort: 'default', low: { model: 'opus', effort: 'default' } },
    trial:    { model: 'fable',  effort: 'default' },
    machine: PRESETS.thorough.agents.machine, survey: PRESETS.thorough.agents.survey, lessons: PRESETS.thorough.agents.lessons,
  }, 'thorough agents literal (worker tiers pinned at fable, ADR 0056; skill seats bound by the /war-room bullet test)')
  assert.equal(c.agents.refiner.effort, 'xhigh')   // pinned ABOVE the DEFAULTS refiner (high)
  assert.equal(c.audit.rosterPolicy, 'auto')       // inherited: Lead seeds 1-5 seats per task
  assert.equal(c.audit.roster.length, 5)
  assert.deepEqual(c.audit.roster.map(s => s.lens),
    ['correctness', 'cascading-impact', 'plan-faithfulness', 'security', 'test-fidelity'])
  assert.equal(validate(c).valid, true)
})

test('economy preset (sonnet review seats and trial tier, opus workers, a 4-round fix budget; roster policy, ace, absorbRounds, commitLearnings inherit DEFAULTS)', () => {
  const c = presetConfig('economy')
  assert.equal(c.agents.worker.model, 'opus')
  assert.equal(c.agents.worker.effort, 'default')
  assert.equal(c.agents.auditor.model, 'sonnet')
  assert.equal(c.agents.auditor.effort, 'xhigh')
  assert.equal(c.agents.servitor.model, 'sonnet')
  assert.equal(c.agents.servitor.effort, 'high')    // pinned — DEFAULTS is xhigh
  assert.equal(c.agents.refiner.effort, 'high')
  // The refiner pin equals DEFAULTS, so the resolved value cannot discriminate it — guard the pin itself.
  // Pins whose merged value equals DEFAULTS (refiner, worker effort, servitor model) cannot be
  // discriminated through presetConfig(), so the whole agents literal is pinned as written.
  assert.deepEqual(PRESETS.economy.agents, {
    worker:   { model: 'opus',   effort: 'default', lite: { model: 'sonnet', effort: 'high' } },
    auditor:  { model: 'sonnet', effort: 'xhigh' },
    refiner:  { model: 'sonnet', effort: 'high' },
    servitor: { model: 'sonnet', effort: 'high' },
    redteam:  { model: 'sonnet', effort: 'default' },
    trial:    { model: 'sonnet', effort: 'high' },
    machine: PRESETS.economy.agents.machine, survey: PRESETS.economy.agents.survey, lessons: PRESETS.economy.agents.lessons,
  }, 'economy agents literal (fix and snipe absent = inherited; trial pinned, A9; skill seats bound by the /war-room bullet test)')
  // ADR 0050: the four-lens roster is the widening fallback under inherited 'auto', not a seat count.
  assert.deepEqual(c.audit.roster.map(s => s.lens),
    ['correctness', 'cascading-impact', 'plan-faithfulness', 'security'])
  assert.equal(c.audit.rosterPolicy, 'auto')        // inherited — the Lead composes seats per task
  assert.deepEqual(PRESETS.economy.run, { roundLimit: 4, redteamRoundLimit: 2 }, 'economy run literal')
  assert.equal(c.run.roundLimit, 4)
  assert.equal(c.run.redteamRoundLimit, 2)
  assert.equal(c.run.ace, true)                     // inherited — the preset no longer pins it (D14, PIN-16)
  assert.equal(c.run.absorbRounds, 6)               // inherited — absorb-budget: no preset pins it
  assert.equal(c.memory.commitLearnings, false)     // inherited — DEFAULTS is now false; economy no longer pins it
  assert.equal(validate(c).valid, true)
})

// preset-ace-on (D14, PIN-16): default-deny census over the LIVE preset names — every shipped preset
// resolves run.ace === true, and no preset carries its own run.ace pin. Delete-the-feature: re-add a
// run.ace pin to any preset → both clauses fail.
test('preset-ace-on: every preset name resolves run.ace === true (default-deny census)', () => {
  const names = Object.keys(PRESETS)
  assert.ok(names.length >= 3, 'the census must see at least balanced/thorough/economy')
  for (const name of names) {
    assert.equal(presetConfig(name).run.ace, true, `${name} preset must resolve run.ace === true (PIN-16)`)
    assert.ok(!(PRESETS[name].run && Object.prototype.hasOwnProperty.call(PRESETS[name].run, 'ace')),
      `${name} preset must not pin run.ace — every preset inherits DEFAULTS.run.ace`)
  }
})

test('unknown preset throws', () => {
  assert.throws(() => presetConfig('turbo'), /unknown preset/)
})

// --- agentMatrix (D6): enumerated (preset, role, model, effort) matrix + completeness -----------
// The matrix is the single watched surface for the (preset, role) → (model, effort) facts (ADR 0025).
// It reuses presetConfig()'s merge and iterates the live PRESETS/ROLES, so the completeness test proves
// every (preset × role) cell is present with a valid model/effort — a regressed derivation that drops or
// fabricates a cell, or a preset carrying an out-of-enum literal, goes red here.

test('agentMatrix: one valid (model, effort) row per PRESETS key × role, total coverage (#656, D6)', () => {
  const matrix = agentMatrix()
  const presets = Object.keys(PRESETS)
  // Total: exactly |PRESETS| × |ROLES| rows — no missing and no phantom cell.
  assert.equal(matrix.length, presets.length * ROLES.length,
    `agentMatrix must have one row per (preset × role) = ${presets.length}×${ROLES.length}; got ${matrix.length}`)
  const seen = new Set()
  for (const preset of presets) {
    for (const role of ROLES) {
      const rows = matrix.filter(r => r.preset === preset && r.role === role)
      assert.equal(rows.length, 1,
        `agentMatrix must carry exactly one row for (preset=${preset}, role=${role}); got ${rows.length}`)
      const { model, effort } = rows[0]
      assert.ok(MODELS.includes(model),
        `agentMatrix (${preset}, ${role}).model ${JSON.stringify(model)} must be one of ${MODELS.join('|')}`)
      assert.ok(EFFORTS.includes(effort),
        `agentMatrix (${preset}, ${role}).effort ${JSON.stringify(effort)} must be one of ${EFFORTS.join('|')}`)
      seen.add(`${preset}/${role}`)
    }
  }
  // No phantom cell: every emitted row is a real (PRESETS key × ROLES) pair.
  for (const r of matrix) {
    assert.ok(seen.has(`${r.preset}/${r.role}`),
      `agentMatrix emitted an unexpected row (preset=${r.preset}, role=${r.role}) outside PRESETS × ROLES`)
  }
})

test('agentMatrix: each row equals the presetConfig() merge (reuses the canonical merge, never re-implements it) (#656, D6)', () => {
  // Delete-and-trace: if agentMatrix ever hand-rolls the merge and drifts from presetConfig(), this
  // equality bites. Today it delegates, so this pins the delegation against a future rewrite.
  for (const { preset, role, model, effort } of agentMatrix()) {
    const a = presetConfig(preset).agents[role]
    assert.equal(model, a.model, `agentMatrix (${preset}, ${role}).model must equal presetConfig().agents.${role}.model`)
    assert.equal(effort, a.effort, `agentMatrix (${preset}, ${role}).effort must equal presetConfig().agents.${role}.effort`)
  }
})

// --- agents.redteam (validator-only, NOT a phase ROLE) + worker tiers (T1.1) --------------------
// redteam joins validation only: it must NEVER enter ROLES or the (preset, role) agentMatrix — the
// per-phase spawn path stays four roles (/red-team consumes redteam fail-open). worker.lite/fix are
// per-tier { model, effort } refinements of the worker role, validated exactly like a role tier.

test('matrix stays four roles: ROLES is exactly the four phase roles and excludes redteam (T1.1)', () => {
  assert.deepEqual(ROLES, ['worker', 'auditor', 'refiner', 'servitor'])
  assert.equal(ROLES.length, 4, 'ROLES must stay exactly four phase roles')
  assert.ok(!ROLES.includes('redteam'), 'redteam is NOT a phase role — it joins validation only')
  // agentMatrix enumerates ROLES only, so no emitted row may carry role "redteam".
  assert.ok(!agentMatrix().some(r => r.role === 'redteam'),
    'agentMatrix must stay four roles — redteam must never appear as a matrix row')
  // Delete-the-feature: if redteam were pushed into ROLES, both the length check and the row count bite.
  assert.equal(agentMatrix().length, Object.keys(PRESETS).length * 4,
    'agentMatrix must have exactly |PRESETS| × 4 rows (four roles, redteam excluded)')
})

test('agents.redteam and agents.snipe: DEFAULTS value plus a per-preset table for each (fix + red-team asks, #1920)', () => {
  // /war-room now asks for the red-team model/effort and never leaves it blank — the values live in
  // DEFAULTS (balanced) + the two overriding presets. Delete-the-feature: drop the redteam blocks and
  // the deepEquals below go red.
  assert.deepEqual(DEFAULTS.agents.redteam, { model: 'opus', effort: 'high' }, 'DEFAULTS (balanced) red-team must be opus/high')
  const REDTEAM = { balanced: { model: 'opus', effort: 'high' }, thorough: { model: 'fable', effort: 'default' }, economy: { model: 'sonnet', effort: 'default' } }
  for (const [preset, expected] of Object.entries(REDTEAM)) {
    assert.deepEqual(presetConfig(preset).agents.redteam, expected, `${preset} preset red-team must be ${JSON.stringify(expected)}`)
  }
  // Sibling per-preset table for the snipe tier: only thorough overrides it; balanced and economy inherit DEFAULTS.
  // Each tier carries its step-down rung (#2534 item 23b): sonnet/high, and opus/default under thorough fable.
  const SL = { model: 'sonnet', effort: 'high' }
  const SNIPE = { balanced: { model: 'opus', effort: 'high', low: SL }, thorough: { model: 'fable', effort: 'default', low: { model: 'opus', effort: 'default' } }, economy: { model: 'opus', effort: 'high', low: SL } }
  for (const [preset, expected] of Object.entries(SNIPE)) {
    assert.deepEqual(presetConfig(preset).agents.snipe, expected, `${preset} preset snipe tier must be ${JSON.stringify(expected)}`)
  }
  // A partial input that omits redteam still validates (the block is optional at the input layer;
  // fillDefaults injects the balanced default, and a missing config FILE still lets /red-team inherit).
  assert.equal(validate({ agents: { worker: { model: 'opus' } } }).valid, true)
})

test('agents.redteam validates when present: every MODELS model and every EFFORTS effort accepted (T1.1)', () => {
  for (const model of MODELS) {
    assert.equal(validate({ agents: { redteam: { model, effort: 'high' } } }).valid, true, `redteam model ${model} should validate`)
  }
  for (const effort of EFFORTS) {
    assert.equal(validate({ agents: { redteam: { model: 'opus', effort } } }).valid, true, `redteam effort ${effort} should validate`)
  }
})

test('agents.redteam rejects a bad model / bad effort with an error naming the key (T1.1)', () => {
  // Delete-the-feature: without the redteam validation call, both of these validate as an unknown-but-ignored
  // key — so each MUST be rejected with a redteam-scoped error.
  const rm = validate({ agents: { redteam: { model: 'gpt-5', effort: 'high' } } })
  assert.equal(rm.valid, false)
  assert.match(rm.errors.join('\n'), /agents\.redteam\.model/)
  const re = validate({ agents: { redteam: { model: 'opus', effort: 'ultrathink' } } })
  assert.equal(re.valid, false)
  assert.match(re.errors.join('\n'), /agents\.redteam\.effort/)
})

test('agents.redteam rejects unknown sub-keys with a courtesy error naming the key and /war-room (T1.1)', () => {
  const r = validate({ agents: { redteam: { model: 'opus', effort: 'high', depth: 'deep' } } })
  assert.equal(r.valid, false)
  const msg = r.errors.join('\n')
  assert.match(msg, /agents\.redteam\.depth/)
  assert.match(msg, /\/war-room/)
})

test('agents.redteam non-object rejected (null / scalar / array reach the tier object-type branch) (T1.1)', () => {
  for (const bad of [null, 'opus', 42, ['opus']]) {
    const r = validate({ agents: { redteam: bad } })
    assert.equal(r.valid, false, `redteam ${JSON.stringify(bad)} must be rejected`)
    assert.match(r.errors.join('\n'), /agents\.redteam must be an object/)
  }
})

test('agents.redteam is tolerated by the unknown-agent-key loop; a genuine unknown key is still rejected (T1.1)', () => {
  // redteam must pass the known-agent-key gate (it is a valid non-role agent key)…
  assert.equal(validate({ agents: { redteam: { model: 'opus', effort: 'high' } } }).valid, true)
  // …while a genuine typo/unknown agent key is rejected, naming the key and /war-room.
  const r = validate({ agents: { wizard: { model: 'opus', effort: 'max' } } })
  assert.equal(r.valid, false)
  const msg = r.errors.join('\n')
  assert.match(msg, /agents\.wizard/)
  assert.match(msg, /\/war-room/)
})

test('agents.worker.lite: DEFAULTS value plus a per-preset table (T1.1)', () => {
  // Delete-the-feature: remove lite from DEFAULTS.agents.worker → the DEFAULTS deepEqual fails.
  assert.deepEqual(DEFAULTS.agents.worker.lite, { model: 'sonnet', effort: 'high' })
  const LITE = { balanced: { model: 'sonnet', effort: 'high' }, thorough: { model: 'fable', effort: 'default' }, economy: { model: 'sonnet', effort: 'high' } }
  for (const [preset, expected] of Object.entries(LITE)) {
    assert.deepEqual(presetConfig(preset).agents.worker.lite, expected, `${preset} preset lite tier must be ${JSON.stringify(expected)}`)
  }
})

// PIN-29: the lite tier was once the `docs` key of agents.worker. That key is refused at launch, never
// read as an alias. Delete-the-feature: drop the refusal in validate → valid flips true and this reds.
test('agents.worker.docs is refused and the message names agents.worker.lite', () => {
  const r = validate({ agents: { worker: { docs: { model: 'sonnet', effort: 'high' } } } })
  assert.equal(r.valid, false, 'a config that still carries the old worker tier key must not validate')
  const msg = r.errors.join('\n')
  assert.match(msg, /agents\.worker\.lite/)
  assert.match(msg, /\/war-room/)
  assert.deepEqual(fillDefaults({ agents: { worker: { docs: { model: 'haiku', effort: 'low' } } } }).agents.worker.lite, DEFAULTS.agents.worker.lite, 'the old key is never read as the lite tier')
})

test('legacy worker block without a lite tier fills it from DEFAULTS and validates (criterion-12 style) (T1.1)', () => {
  const legacy = { version: 1, agents: { worker: { model: 'opus', effort: 'max' } } } // no lite key
  const c = fillDefaults(legacy)
  assert.deepEqual(c.agents.worker.lite, { model: 'sonnet', effort: 'high' })
  assert.equal(validate(legacy).valid, true, validate(legacy).errors.join('\n'))
})

test('agents.worker.lite rejects bad model / bad effort / unknown sub-key (validated like a role tier) (T1.1)', () => {
  const rm = validate({ agents: { worker: { lite: { model: 'gpt-5', effort: 'default' } } } })
  assert.equal(rm.valid, false)
  assert.match(rm.errors.join('\n'), /agents\.worker\.lite\.model/)
  const re = validate({ agents: { worker: { lite: { model: 'sonnet', effort: 'ultrathink' } } } })
  assert.equal(re.valid, false)
  assert.match(re.errors.join('\n'), /agents\.worker\.lite\.effort/)
  const rk = validate({ agents: { worker: { lite: { model: 'sonnet', effort: 'default', tier: 'x' } } } })
  assert.equal(rk.valid, false)
  const msg = rk.errors.join('\n')
  assert.match(msg, /agents\.worker\.lite\.tier/)
  assert.match(msg, /\/war-room/)
})

test('agents.worker.fix: DEFAULTS value, per-preset table, and tier validation when present (fix + red-team asks)', () => {
  // /war-room now asks for the fix-worker model/effort and never leaves it blank — the value lives in
  // DEFAULTS and every shipped preset inherits it. Delete-the-feature: drop the fix block → these fail.
  assert.deepEqual(DEFAULTS.agents.worker.fix, { model: 'opus', effort: 'default' }, 'DEFAULTS (balanced) fix tier must be opus/default')
  const FIX = { balanced: { model: 'opus', effort: 'default' }, thorough: { model: 'fable', effort: 'default' }, economy: { model: 'opus', effort: 'default' } }
  for (const [preset, expected] of Object.entries(FIX)) {
    assert.deepEqual(presetConfig(preset).agents.worker.fix, expected, `${preset} preset fix tier must be ${JSON.stringify(expected)}`)
  }
  // Present + valid → accepted.
  assert.equal(validate({ agents: { worker: { fix: { model: 'opus', effort: 'max' } } } }).valid, true)
  // Present + bad effort → rejected. Delete-the-feature: without the fix validation call this validates.
  const re = validate({ agents: { worker: { fix: { model: 'opus', effort: 'nope' } } } })
  assert.equal(re.valid, false)
  assert.match(re.errors.join('\n'), /agents\.worker\.fix\.effort/)
  // Unknown sub-key → courtesy error naming the key and /war-room.
  const rk = validate({ agents: { worker: { fix: { model: 'opus', effort: 'max', extra: 1 } } } })
  assert.equal(rk.valid, false)
  assert.match(rk.errors.join('\n'), /agents\.worker\.fix\.extra/)
  assert.match(rk.errors.join('\n'), /\/war-room/)
})

test('agents.worker.ace (#2519, #2619): DEFAULTS sets opus/default, every preset resolves it, validated like the other worker tiers', () => {
  // #2619 (operator ruling 2026-11-05): ace has its own default, so an unset ace never runs on the fix tier.
  assert.deepEqual(DEFAULTS.agents.worker.ace, { model: 'opus', effort: 'default' }, 'DEFAULTS carries the ace tier')
  for (const preset of Object.keys(PRESETS)) {
    assert.deepEqual(presetConfig(preset).agents.worker.ace, { model: 'opus', effort: 'default' }, `${preset} resolves ace to opus/default`)
    assert.equal(validate(presetConfig(preset)).valid, true, `${preset} passes the fix-ranks-at-least-ace rule`)
  }
  assert.equal(presetConfig('thorough').agents.worker.fix.model, 'fable', 'thorough keeps fix one rank above ace')
  assert.equal(validate({ agents: { worker: { ace: { model: 'opus', effort: 'default' } } } }).valid, true)
  // Delete-the-feature: drop 'ace' from the worker-tier validation loop and these validate.
  const re = validate({ agents: { worker: { ace: { model: 'gpt', effort: 'default' } } } })
  assert.equal(re.valid, false)
  assert.match(re.errors.join('\n'), /agents\.worker\.ace\.model/)
  const rk = validate({ agents: { worker: { ace: { model: 'opus', effort: 'high', extra: 1 } } } })
  assert.equal(rk.valid, false)
  assert.match(rk.errors.join('\n'), /agents\.worker\.ace\.extra/)
  // Every preset now emits an ace row in workerTierMatrix.
  for (const preset of Object.keys(PRESETS)) {
    assert.ok(workerTierMatrix().some(r => r.preset === preset && r.tier === 'ace' && r.model === 'opus'), `${preset} emits an ace row`)
  }
})

test('agents.worker.fix must rank at least agents.worker.ace, because ace charges 5 and 6 run on the fix tier (operator ruling 2026-11-05)', () => {
  const v = (fix, ace) => validate({ agents: { worker: { fix: { model: fix, effort: 'default' }, ace: { model: ace, effort: 'default' } } } })
  assert.equal(v('fable', 'opus').valid, true, 'one rank up, the recommended split')
  assert.equal(v('opus', 'opus').valid, true, 'an equal rank is allowed')
  const low = v('sonnet', 'opus')
  assert.equal(low.valid, false, 'a fix model below the ace model is refused')
  assert.match(low.errors.join('\n'), /agents\.worker\.fix\.model must rank at least agents\.worker\.ace\.model/)
  assert.match(low.errors.join('\n'), /recommended: fix one rank above ace/, 'the refusal names the recommended split')
  // Operator ruling 2026-11-05 (#2619): the check reads the filled config, so a fix tier below the default ace is refused.
  assert.equal(validate({ agents: { worker: { fix: { model: 'haiku', effort: 'default' } } } }).valid, false, 'a fix tier below the default ace tier is refused')
  assert.equal(validate({ agents: { worker: { fix: { model: 'sonnet', effort: 'default' }, ace: { model: 'sonnet', effort: 'high' } } } }).valid, true, 'a low fix tier passes once ace is set at or below it')
  // An ace-only config meets the defaulted fix tier (opus), because validate checks the filled config.
  assert.equal(validate({ agents: { worker: { ace: { model: 'fable', effort: 'default' } } } }).valid, false, 'an ace tier above the defaulted fix tier is refused')
  assert.equal(validate({ agents: { worker: { ace: { model: 'opus', effort: 'default' } } } }).valid, true, 'an ace tier equal to the defaulted fix tier passes')
  for (const preset of Object.keys(PRESETS)) assert.equal(validate(presetConfig(preset)).valid, true, preset + ' stays valid')
})

test('audit.roster seat model/effort (#2519): accepted when valid, refused when outside MODELS/EFFORTS', () => {
  assert.equal(validate({ audit: { roster: [{ lens: 'correctness', model: 'sonnet', effort: 'high' }, { lens: 'security' }] } }).valid, true)
  const bad = validate({ audit: { roster: [{ lens: 'correctness', model: 'gpt', effort: 'turbo' }] } })
  assert.equal(bad.valid, false)
  assert.match(bad.errors.join('\n'), /audit\.roster\[0\]\.model/)
  assert.match(bad.errors.join('\n'), /audit\.roster\[0\]\.effort/)
})

// --- workerTierMatrix (T1.1): sibling canonical export the doc-honesty lens consults -------------
// Mirrors the agentMatrix pattern: base + lite + fix + ace rows per preset — lite, fix and ace are all
// defaulted in DEFAULTS (fix flipped from absent-by-default once /war-room began asking for the fix-worker
// tier, and ace since #2619).

test('workerTierMatrix: base + lite + fix + ace row per preset; fix and ace defaulted; exact tier values pinned elsewhere (fix + red-team asks)', () => {
  const matrix = workerTierMatrix()
  const presets = Object.keys(PRESETS)
  for (const preset of presets) {
    const base = matrix.filter(r => r.preset === preset && r.tier === 'base')
    const lite = matrix.filter(r => r.preset === preset && r.tier === 'lite')
    const fix = matrix.filter(r => r.preset === preset && r.tier === 'fix')
    assert.equal(base.length, 1, `workerTierMatrix must carry exactly one base row for ${preset}`)
    assert.equal(lite.length, 1, `workerTierMatrix must carry exactly one lite row for ${preset}`)
    assert.equal(fix.length, 1, `workerTierMatrix must carry exactly one fix row for ${preset} (fix is now defaulted)`)
    // Exact per-preset lite/fix values live in the dedicated lite + fix tests and the
    // "each row equals presetConfig() merge" delegation test below (balanced and thorough inherit
    // lite fable/default; economy overrides it to opus/default).
  }
  // fix is now defaulted in DEFAULTS → every preset emits a fix row. Delete-the-feature: drop the fix
  // block from DEFAULTS and every preset, and the per-preset fix.length===1 check above goes red (the
  // push stays isObj(w.fix)-guarded, so an unset fix would omit its row — the derivation is real).
  assert.ok(presets.every(p => matrix.some(r => r.preset === p && r.tier === 'fix')),
    'fix is defaulted in DEFAULTS, so every preset must emit a fix row')
  // Total rows: base + lite + fix + ace per preset (4 × |PRESETS|, ace defaulted since #2619), no phantom tier.
  assert.equal(matrix.length, presets.length * 4, `workerTierMatrix must have base+lite+fix+ace per preset = ${presets.length}×4 rows`)
  // Every row's model/effort is a valid enum value (an out-of-enum tier literal goes red here).
  for (const r of matrix) {
    assert.ok(MODELS.includes(r.model), `workerTierMatrix (${r.preset}, ${r.tier}).model ${JSON.stringify(r.model)} must be a valid model`)
    assert.ok(EFFORTS.includes(r.effort), `workerTierMatrix (${r.preset}, ${r.tier}).effort ${JSON.stringify(r.effort)} must be a valid effort`)
  }
})

test('workerTierMatrix: each row equals the presetConfig() merge (reuses the canonical merge, never re-implements it) (T1.1)', () => {
  // Delegation guard mirroring agentMatrix's — if workerTierMatrix ever hand-rolls the merge, this bites.
  for (const { preset, tier, model, effort } of workerTierMatrix()) {
    const w = presetConfig(preset).agents.worker
    const block = tier === 'base' ? w : w[tier]
    assert.equal(model, block.model, `workerTierMatrix (${preset}, ${tier}).model must equal the presetConfig() worker${tier === 'base' ? '' : '.' + tier} source`)
    assert.equal(effort, block.effort, `workerTierMatrix (${preset}, ${tier}).effort must equal the same source`)
  }
})

test('bad model rejected', () => {
  const r = validate({ agents: { worker: { model: 'gpt-5' } } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /agents\.worker\.model/)
})

test('bad effort rejected', () => {
  const r = validate({ agents: { auditor: { effort: 'ultrathink' } } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /agents\.auditor\.effort/)
})

// --- audit roster validation + D3 legacy-key courtesy errors ------------------

test('legacy audit.covenSize rejected with a courtesy error naming the key and /war-room', () => {
  const r = validate({ audit: { covenSize: 3 } })
  assert.equal(r.valid, false)
  const msg = r.errors.join('\n')
  assert.match(msg, /audit\.covenSize/)
  assert.match(msg, /\/war-room/)
})

test('legacy audit.lenses rejected with a courtesy error naming the key and /war-room', () => {
  const r = validate({ audit: { lenses: ['correctness'] } })
  assert.equal(r.valid, false)
  const msg = r.errors.join('\n')
  assert.match(msg, /audit\.lenses/)
  assert.match(msg, /\/war-room/)
})

test('legacy audit.covenPolicy rejected with a courtesy error naming the key and /war-room', () => {
  const r = validate({ audit: { covenPolicy: 'all' } })
  assert.equal(r.valid, false)
  const msg = r.errors.join('\n')
  assert.match(msg, /audit\.covenPolicy/)
  assert.match(msg, /rosterPolicy/)
  assert.match(msg, /\/war-room/)
})

test('bad rosterPolicy rejected', () => {
  assert.equal(validate({ audit: { rosterPolicy: 'never' } }).valid, false)
})

test('each ROSTER_POLICIES member is accepted', () => {
  for (const p of ROSTER_POLICIES) {
    assert.equal(validate({ audit: { rosterPolicy: p } }).valid, true, `rosterPolicy ${p} should be valid`)
  }
})

test('invalid roster rejected through validate() with an audit.-prefixed error', () => {
  const r = validate({ audit: { roster: [] } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /audit\.roster/)
})

test('non-boolean autoEscalate rejected', () => {
  assert.equal(validate({ audit: { autoEscalate: 'yes' } }).valid, false)
})

test('roundLimit below 1 rejected', () => {
  assert.equal(validate({ run: { roundLimit: 0 } }).valid, false)
})

// --- run.absorbRounds (absorb-budget, D5): the per-task ace meter, validated like run.roundLimit ---
// Integer >= 1, default 6; null and non-integers are rejected with run.roundLimit's message shape.
// The shape is pinned by SUBSTITUTION against run.roundLimit's own error so the two cannot drift.

test('absorb-budget: absent run.absorbRounds resolves to DEFAULTS 6; 3 resolves to 3', () => {
  assert.equal(DEFAULTS.run.absorbRounds, 6)
  assert.equal(fillDefaults({}).run.absorbRounds, 6)
  assert.equal(fillDefaults({ run: { roundLimit: 2 } }).run.absorbRounds, 6)
  const c = fillDefaults({ run: { absorbRounds: 3 } })
  assert.equal(c.run.absorbRounds, 3)
  assert.equal(validate(c).valid, true)
  for (const name of Object.keys(PRESETS)) {
    assert.equal(presetConfig(name).run.absorbRounds, 6, `${name} preset must inherit run.absorbRounds 6`)
  }
})

test('absorb-budget: run.absorbRounds null rejected (no "null reads as unset" rider)', () => {
  const r = validate({ run: { absorbRounds: null } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /run\.absorbRounds must be an integer >= 1 \(got null\)/)
})

test('absorb-budget: run.absorbRounds 0 rejected', () => {
  const r = validate({ run: { absorbRounds: 0 } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /run\.absorbRounds must be an integer >= 1 \(got 0\)/)
})

test('absorb-budget: non-integer run.absorbRounds rejected (1.5, "6")', () => {
  for (const bad of [1.5, '6']) {
    const r = validate({ run: { absorbRounds: bad } })
    assert.equal(r.valid, false, `absorbRounds ${JSON.stringify(bad)} must be rejected`)
    assert.match(r.errors.join('\n'), /run\.absorbRounds must be an integer >= 1/)
  }
})

test('absorb-budget: run.absorbRounds error message shape == run.roundLimit\'s (key-substituted, cannot drift)', () => {
  for (const bad of [null, 0, 1.5]) {
    const rl = validate({ run: { roundLimit: bad } }).errors.filter(e => e.startsWith('run.roundLimit'))
    const ab = validate({ run: { absorbRounds: bad } }).errors.filter(e => e.startsWith('run.absorbRounds'))
    assert.equal(rl.length, 1, `exactly one run.roundLimit error for ${JSON.stringify(bad)}`)
    assert.equal(ab.length, 1, `exactly one run.absorbRounds error for ${JSON.stringify(bad)}`)
    assert.equal(ab[0], rl[0].replace('run.roundLimit', 'run.absorbRounds'),
      `run.absorbRounds' message must be run.roundLimit's with the key substituted (got ${JSON.stringify(ab[0])})`)
  }
})

// --- run.maxParallel (optional fan-out throttle) ------------------------------
// No DEFAULTS.run entry: absence IS the default (unthrottled fan-out). An explicit null
// is unset too (the overrides.* convention). When set, integer >= 1; anything else is
// rejected with an error naming the key.

test('maxParallel valid integer accepted', () => {
  assert.equal(validate({ run: { maxParallel: 3 } }).valid, true)
})

test('maxParallel of 0 rejected with an error naming the key', () => {
  const r = validate({ run: { maxParallel: 0 } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /run\.maxParallel/)
})

test('maxParallel negative rejected', () => {
  assert.equal(validate({ run: { maxParallel: -2 } }).valid, false)
})

test('maxParallel non-integer rejected', () => {
  assert.equal(validate({ run: { maxParallel: 2.5 } }).valid, false)
})

test('maxParallel string rejected', () => {
  assert.equal(validate({ run: { maxParallel: '4' } }).valid, false)
})

test('maxParallel: null is unset', () => {
  // #2088: explicit null reads as unset, like overrides.*; it is never a validation error
  // and fillDefaults does not replace it with a number.
  const r = validate({ run: { maxParallel: null } })
  assert.equal(r.valid, true, r.errors.join('\n'))
  assert.equal(r.errors.some(e => /run\.maxParallel/.test(e)), false)
  assert.equal(fillDefaults({ run: { maxParallel: null } }).run.maxParallel, null)
})

// --- run.evidence (REA artifact evidence D8, End state 1) ----------------------
// Modeled on run.maxParallel: no DEFAULTS.run entry, `!= null` guard, boolean only, no preset value.
test('run.evidence: absent is off, null is unset, non-boolean rejected, no preset sets it', () => {
  assert.equal(Object.prototype.hasOwnProperty.call(DEFAULTS.run, 'evidence'), false,
    'run.evidence must NOT be defaulted — absence is the off path')
  assert.equal(fillDefaults({}).run.evidence, undefined)
  const absent = validate({})
  assert.equal(absent.valid, true)
  assert.equal(absent.errors.some(e => /run\.evidence/.test(e)), false)
  const nul = validate({ run: { evidence: null } })
  assert.equal(nul.valid, true, 'explicit null is unset (the overrides.* null-as-unset convention)')
  assert.equal(fillDefaults({ run: { evidence: null } }).run.evidence, null)
  assert.equal(validate({ run: { evidence: true } }).valid, true)
  assert.equal(validate({ run: { evidence: false } }).valid, true)
  for (const bad of ['true', 1, 0, 'on', {}, []]) {
    const r = validate({ run: { evidence: bad } })
    assert.equal(r.valid, false, `run.evidence ${JSON.stringify(bad)} must be rejected`)
    assert.match(r.errors.join('\n'), /run\.evidence must be a boolean when set/)
  }
  for (const name of Object.keys(PRESETS)) {
    assert.equal(Object.prototype.hasOwnProperty.call(PRESETS[name].run || {}, 'evidence'), false, `preset ${name} must not set run.evidence`)
    assert.equal(presetConfig(name).run.evidence, undefined, `presetConfig(${name}) must leave run.evidence unset`)
  }
})

// --- run.profile (the flame graph, plan 2026-12-30-steer-a-running-phase D23) ---
test('run.profile: absent and null are unset, a one-line command passes, anything else is refused, no preset sets it', () => {
  assert.equal(fillDefaults({}).run.profile, undefined, 'run.profile has no default: absence means the profiler that the language already has')
  assert.equal(fillDefaults({ run: { profile: 'npm run profile' } }).run.profile, 'npm run profile')
  for (const good of [undefined, null, 'npm run profile']) {
    const r = validate({ run: { profile: good } })
    assert.equal(r.valid, true, r.errors.join('\n'))
  }
  for (const bad of ['', '  ', 'a\nb', 'a\rb', 1, true, {}, ['npm run profile']]) {
    const r = validate({ run: { profile: bad } })
    assert.equal(r.valid, false, `run.profile ${JSON.stringify(bad)} must be rejected`)
    assert.match(r.errors.join('\n'), /run\.profile must be a non-empty one-line string when set/)
  }
  for (const name of Object.keys(PRESETS)) assert.equal(presetConfig(name).run.profile, undefined, name)
  assert.ok(readDoc('skills/war-room/SKILL.md').includes('- `run.profile` — '), '/war-room offers the key')
})

test('maxParallel absent passes and has no DEFAULTS.run entry', () => {
  assert.equal(validate({}).valid, true)
  assert.equal(Object.prototype.hasOwnProperty.call(DEFAULTS.run, 'maxParallel'), false,
    'run.maxParallel must NOT be defaulted — absence is the unthrottled default')
  assert.equal(fillDefaults({}).run.maxParallel, undefined)
})

// --- run.redteamRoundLimit (/red-team cumulative grill-round budget, D3) ------
// A run-block sibling of roundLimit consumed by /red-team's fail-open config read,
// never the phase engine. Never inside agents.redteam (a { model, effort } tier).

test('redteamRoundLimit defaults to 3 and validates', () => {
  const c = fillDefaults({})
  assert.equal(c.run.redteamRoundLimit, 3)
  assert.equal(validate({}).valid, true)
})

test('economy preset pins redteamRoundLimit 2', () => {
  const c = presetConfig('economy')
  assert.equal(c.run.redteamRoundLimit, 2)
  assert.equal(validate(c).valid, true)
  for (const preset of ['balanced', 'thorough']) {
    assert.equal(presetConfig(preset).run.redteamRoundLimit, 3, `${preset} must inherit redteamRoundLimit 3`)
  }
})

test('redteamRoundLimit of 0 rejected with an error naming the key', () => {
  const r = validate({ run: { redteamRoundLimit: 0 } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /run\.redteamRoundLimit/)
  // Inclusive lower bound: 1 is the smallest valid value the error message advertises.
  assert.equal(validate({ run: { redteamRoundLimit: 1 } }).valid, true)
})

test('non-integer redteamRoundLimit rejected', () => {
  for (const bad of [1.5, '3', null, true]) {
    const r = validate({ run: { redteamRoundLimit: bad } })
    assert.equal(r.valid, false, `redteamRoundLimit ${JSON.stringify(bad)} must be rejected`)
    assert.match(r.errors.join('\n'), /run\.redteamRoundLimit/)
  }
})

test('redteamRoundLimit never lives inside agents.redteam (tier stays { model, effort })', () => {
  // Delete-the-feature: if the knob were accepted as a tier sub-key, validateAgentTier's
  // unknown-sub-key rejection would not fire — this pins the plan's "never inside agents.redteam".
  const r = validate({ agents: { redteam: { model: 'opus', effort: 'max', redteamRoundLimit: 3 } } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /agents\.redteam\.redteamRoundLimit/)
})

// Doc pin (Task 1.4, #1376): /war-room's step-2 whitelist bullet and step-1 economy blurb hand-copy
// three redteamRoundLimit constants — the default (3) and the economy pin (2, stated in both places).
// Extraction + equality binds each to the canonical DEFAULTS/PRESETS value so a future default change
// reds here instead of rotting in prose. The bullet's routeUpstream() consequence clause is
// deliberately NOT pinned — free-text arithmetic prose is the unguardable half.
test('war-room SKILL.md redteamRoundLimit constants == canonical DEFAULTS/PRESETS (extraction + equality)', () => {
  const text = readDoc('skills/war-room/SKILL.md')
  // Step-2 run bullet: slice at the whitelist key and bound to its single physical line, so run.ace's
  // own "default `true`" earlier on the line (and any later "default N" in the file) can't be misread.
  const at = text.indexOf('run.redteamRoundLimit')
  assert.ok(at >= 0, 'war-room step 2 must whitelist run.redteamRoundLimit (#1376)')
  const lineEnd = text.indexOf('\n', at)
  const bullet = text.slice(at, lineEnd === -1 ? text.length : lineEnd)
  const dm = bullet.match(/default\s+`?(\d+)`?/i)
  assert.ok(dm, 'the step-2 bullet must state the redteamRoundLimit default (e.g. "default `3`")')
  assert.equal(Number(dm[1]), DEFAULTS.run.redteamRoundLimit,
    `war-room's step-2 bullet states default ${dm[1]} but DEFAULTS.run.redteamRoundLimit is ` +
    `${DEFAULTS.run.redteamRoundLimit} — bind the doc to the canonical value`)
  const pm = bullet.match(/economy preset pins\s+`?(\d+)`?/i)
  assert.ok(pm, 'the step-2 bullet must state the economy pin (e.g. "the economy preset pins `2`")')
  assert.equal(Number(pm[1]), PRESETS.economy.run.redteamRoundLimit,
    `war-room's step-2 bullet states an economy pin of ${pm[1]} but PRESETS.economy.run.redteamRoundLimit ` +
    `is ${PRESETS.economy.run.redteamRoundLimit} — bind the doc to the canonical value`)
  // Step-1 economy blurb: the redteamRoundLimit: 2 pin beside the roundLimit: 4 pin (the colon form
  // appears only there — the step-2 bullet writes the dotted run.redteamRoundLimit with no colon).
  const bm = text.match(/redteamRoundLimit:\s*`?(\d+)/)
  assert.ok(bm, 'the step-1 economy blurb must carry the redteamRoundLimit: 2 sibling pin (#1376)')
  assert.equal(Number(bm[1]), PRESETS.economy.run.redteamRoundLimit,
    `war-room's economy blurb states redteamRoundLimit: ${bm[1]} but PRESETS.economy.run.redteamRoundLimit ` +
    `is ${PRESETS.economy.run.redteamRoundLimit} — bind the doc to the canonical value`)
})

// absorb-budget doc pin (Task 1.1, PIN-7): the /war-room step-2 row for run.absorbRounds restates the
// default ("integer ≥ 1 (default 6)"). Slice the row at its key, bound to the text before the NEXT
// `run.` key on the same line, and bind the stated number to DEFAULTS.run.absorbRounds — a changed doc
// number goes red here (see the negative clause below).
function warRoomAbsorbRoundsRow(text) {
  const at = text.indexOf('run.absorbRounds')
  assert.ok(at >= 0, 'war-room step 2 must whitelist run.absorbRounds beside run.roundLimit')
  const lineEnd = text.indexOf('\n', at)
  const line = text.slice(at, lineEnd === -1 ? text.length : lineEnd)
  const next = line.indexOf('`run.', 1)
  return next === -1 ? line : line.slice(0, next)
}

// Shared compare: the /integer ≥ 1/ check plus the equality against DEFAULTS.run.absorbRounds. The
// positive test calls it on the live doc; the negative test wraps it in assert.throws on a mutated doc,
// so the guard's own assertion is what fires on drift (not just the slicer seeing the mutation).
function assertRowDefault(text) {
  const row = warRoomAbsorbRoundsRow(text)
  assert.ok(/integer ≥ 1/.test(row), 'the row must read "integer ≥ 1"')
  const dm = row.match(/default\s+`?(\d+)`?/i)
  assert.ok(dm, 'the run.absorbRounds row must state its default (e.g. "(default 6)")')
  assert.equal(Number(dm[1]), DEFAULTS.run.absorbRounds,
    `war-room's run.absorbRounds row states default ${dm[1]} but DEFAULTS.run.absorbRounds is ` +
    `${DEFAULTS.run.absorbRounds} — bind the doc to the canonical value`)
}

test('absorb-budget: war-room SKILL.md run.absorbRounds row default == DEFAULTS.run.absorbRounds (extraction + equality)', () => {
  const text = readDoc('skills/war-room/SKILL.md')
  const roundLimitAt = text.indexOf('`run.roundLimit`')
  const absorbAt = text.indexOf('`run.absorbRounds`')
  assert.ok(roundLimitAt >= 0 && absorbAt >= 0, 'both whitelist rows must exist')
  assert.equal(text.slice(0, roundLimitAt).split('\n').length, text.slice(0, absorbAt).split('\n').length,
    'the run.absorbRounds row must sit beside run.roundLimit (same physical line)')
  assertRowDefault(text)
})

test('absorb-budget: a changed war-room default number goes red (negative reference through the same slicer)', () => {
  const text = readDoc('skills/war-room/SKILL.md')
  const row = warRoomAbsorbRoundsRow(text)
  const dm = row.match(/default\s+`?(\d+)`?/i)
  assert.ok(dm)
  const mutated = text.replace(row, row.replace(dm[0], dm[0].replace(dm[1], String(DEFAULTS.run.absorbRounds + 1))))
  assert.notEqual(mutated, text, 'the mutation must change the doc')
  assert.throws(() => assertRowDefault(mutated), 'the guard must fire on the drifted doc number')
})

// --- run.provision / provisionSource / provisionAuto (Part B) ----------------

test('provision defaults: empty list, source none, auto true', () => {
  const c = fillDefaults({})
  assert.deepEqual(c.run.provision, [])
  assert.equal(c.run.provisionSource, 'none')
  assert.equal(c.run.provisionAuto, true)
  assert.equal(validate({}).valid, true)
})

test('provision of non-empty strings accepted', () => {
  const r = validate({ run: { provision: ['pnpm install --frozen-lockfile', 'git submodule update --init'] } })
  assert.equal(r.valid, true, r.errors.join('\n'))
})

test('non-array provision rejected with a clear error', () => {
  const r = validate({ run: { provision: 'pnpm install' } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /provision must be an array/)
})

test('empty-string provision entry rejected with a clear error', () => {
  const r = validate({ run: { provision: ['ok', '   '] } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /provision\[1\].*non-empty/)
})

test('PROVISION_SOURCES enum has the expected members', () => {
  assert.deepEqual(
    PROVISION_SOURCES,
    ['explicit', 'manifest', 'ci', 'onboarding', 'structural', 'none'])
})

test('each provisionSource enum member is accepted', () => {
  for (const source of PROVISION_SOURCES) {
    assert.equal(validate({ run: { provisionSource: source } }).valid, true, `source ${source} should be valid`)
  }
})

test('bad provisionSource rejected', () => {
  const r = validate({ run: { provisionSource: 'magic' } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /run\.provisionSource/)
})

test('non-boolean provisionAuto rejected', () => {
  const r = validate({ run: { provisionAuto: 'yes' } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /run\.provisionAuto/)
})

// --- run.ace (per-task ace ladder; default true, every preset inherits it — PIN-16) -------------

test('ace defaults to true; every preset inherits true (preset-ace-on)', () => {
  assert.equal(DEFAULTS.run.ace, true)
  for (const preset of ['balanced', 'thorough', 'economy']) {
    assert.equal(presetConfig(preset).run.ace, true, `${preset} preset must inherit run.ace === true`)
  }
})

test('non-boolean ace rejected', () => {
  const r = validate({ run: { ace: 'yes' } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /run\.ace must be a boolean/)
})

// --- memory block (compounding-memory retrieval + publication) ----------------
// DEFAULTS.memory = { retrieval: true, topK: 10, commitLearnings: false }.
// Publication is now a conscious opt-in (T1.1 flip) — the store stays local unless /war-room turns it on.
// Doctrine: no accepted-but-ignored keys, so validate() rejects bad types AND unknown keys.

test('memory defaults: retrieval true, topK 10, commitLearnings false (opt-in publication)', () => {
  const c = fillDefaults({})
  assert.deepEqual(c.memory, { retrieval: true, topK: 10, commitLearnings: false })
})

test('commitLearnings defaults to false; all three presets inherit false (opt-in publication, economy no longer pins) (T1.1)', () => {
  // Delete-the-feature: revert the DEFAULTS flip → this line fails.
  assert.equal(DEFAULTS.memory.commitLearnings, false)
  for (const preset of ['balanced', 'thorough', 'economy']) {
    assert.equal(presetConfig(preset).memory.commitLearnings, false,
      `${preset} preset must inherit memory.commitLearnings === false (publication is now an opt-in)`)
  }
  // The economy preset's own memory pin was deleted as now-redundant (DEFAULTS returned to false).
  // Delete-the-feature: re-add `memory: { commitLearnings: false }` to economy → this assertion fails.
  assert.ok(!Object.prototype.hasOwnProperty.call(PRESETS.economy, 'memory'),
    'economy preset must NOT carry a redundant memory pin now that DEFAULTS.memory.commitLearnings is false')
})

// criterion 12: a config WITHOUT a memory block fills defaults clean and validates.
// Temp-break: remove DEFAULTS.memory and fillDefaults({}) yields undefined memory → validate fails here.
test('old config without a memory block fills defaults clean and validates (criterion 12)', () => {
  const legacy = { version: 1, agents: { worker: { model: 'opus', effort: 'max' } } } // no memory key
  const c = fillDefaults(legacy)
  assert.deepEqual(c.memory, { retrieval: true, topK: 10, commitLearnings: false })
  assert.equal(validate(legacy).valid, true, validate(legacy).errors.join('\n'))
})

test('memory block: a fully-specified valid block passes', () => {
  const r = validate({ memory: { retrieval: false, topK: 5, commitLearnings: true } })
  assert.equal(r.valid, true, r.errors.join('\n'))
})

// The 'memory must be an object' branch (validate line 137). Both inputs reach it:
//   {memory:null} — deepMerge replaces the default object with null (isObj(null)===false)
//   {memory:[]}   — isObj rejects arrays
test('memory non-object rejected (null / array reach the object-type branch)', () => {
  const rNull = validate({ memory: null })
  assert.equal(rNull.valid, false)
  assert.match(rNull.errors.join('\n'), /memory must be an object/)
  const rArr = validate({ memory: [] })
  assert.equal(rArr.valid, false)
  assert.match(rArr.errors.join('\n'), /memory must be an object/)
})

test('memory.retrieval non-boolean rejected', () => {
  const r = validate({ memory: { retrieval: 'yes' } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /memory\.retrieval must be a boolean/)
})

test('memory.commitLearnings non-boolean rejected', () => {
  const r = validate({ memory: { commitLearnings: 1 } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /memory\.commitLearnings must be a boolean/)
})

// hooks.replyStandard — the Reply Standard hook-pair toggle, consumed by hooks/reply-standard/gate.py
// (fail-open), never the phase engine. Delete-the-feature: drop the DEFAULTS.hooks block and the
// default-ON assertion fails; drop the validate() block and the rejection cases fail.
test('hooks.replyStandard defaults ON, explicit false validates, non-boolean rejected', () => {
  assert.equal(DEFAULTS.hooks.replyStandard, true, 'Reply Standard hooks are on by default')
  assert.equal(fillDefaults({}).hooks.replyStandard, true)
  assert.equal(validate({ hooks: { replyStandard: false } }).valid, true)
  assert.equal(validate({ hooks: { replyStandard: null } }).valid, true,
    'null = unset (the overrides.* convention) — the gate reads null as ON, and the validator must not disagree')
  const r = validate({ hooks: { replyStandard: 'off' } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /hooks\.replyStandard must be a boolean/)
})

// hooks.valeMarkdown — the advisory Vale Markdown-lint toggle, consumed by hooks/vale-md/vale-md.py
// (self-gated, fail-open), never the phase engine. Delete-the-feature: drop the DEFAULTS entry and
// the default-ON assertion fails; drop the validate() line and the rejection case fails.
test('hooks.valeMarkdown defaults ON, explicit false validates, null is unset, non-boolean rejected', () => {
  assert.equal(DEFAULTS.hooks.valeMarkdown, true, 'vale-md hook is on by default')
  assert.equal(fillDefaults({}).hooks.valeMarkdown, true)
  assert.equal(validate({ hooks: { valeMarkdown: false } }).valid, true)
  assert.equal(validate({ hooks: { valeMarkdown: null } }).valid, true,
    'null = unset (the overrides.* convention) — vale-md.py reads null as ON, and the validator must not disagree')
  const r = validate({ hooks: { valeMarkdown: 'off' } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /hooks\.valeMarkdown must be a boolean/)
})

// hooks.valeStyle — the vale-md profile selector enum, consumed by hooks/vale-md/vale-md.py
// (fail-open; subordinate to valeMarkdown). Delete-the-feature: drop the DEFAULTS entry and
// the default assertion fails; drop the validate() line and the rejection case fails.
test('hooks.valeStyle defaults workAuditRefine, every VALE_STYLES value validates, null is unset, unknown rejected', () => {
  assert.equal(DEFAULTS.hooks.valeStyle, 'workAuditRefine', 'the WorkAuditRefine fork is the default profile')
  assert.equal(fillDefaults({}).hooks.valeStyle, 'workAuditRefine')
  for (const s of VALE_STYLES) assert.equal(validate({ hooks: { valeStyle: s } }).valid, true, s)
  assert.equal(validate({ hooks: { valeStyle: null } }).valid, true,
    'null = unset (the overrides.* convention) — vale-md.py reads null as the default, and the validator must not disagree')
  const r = validate({ hooks: { valeStyle: 'chicago' } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /hooks\.valeStyle must be one of/)
})

// agents.snipe — /snipe's one-shot seat tier (#1920): defaulted opus/high, validated like
// redteam when present, explicit null accepted as unset (snipeTier's auditor fallback).
test('agents.snipe defaults opus/high, validates as a tier, null accepted as unset', () => {
  assert.deepEqual(DEFAULTS.agents.snipe, { model: 'opus', effort: 'high', low: { model: 'sonnet', effort: 'high' } }, 'operator-set /snipe default tier and its step-down rung (#2534 item 23b)')
  assert.equal(validate({ agents: { snipe: { model: 'opus', effort: 'high', low: { model: 'haiku', effort: 'low' } } } }).valid, true, 'a low rung validates')
  const badLow = validate({ agents: { snipe: { model: 'opus', effort: 'high', low: { model: 'gpt', effort: 'high' } } } })
  assert.match(badLow.errors.join('\n'), /agents\.snipe\.low\.model/, 'the low rung is validated like agents.auditor.low')
  assert.match(validate({ agents: { snipe: { model: 'opus', effort: 'high', low: { model: 'sonnet', effort: 'high', tier: 'x' } } } }).errors.join('\n'), /agents\.snipe\.low\.tier is not a known key/)
  assert.match(validate({ agents: { snipe: { model: 'opus', effort: 'high', low: null } } }).errors.join('\n'), /agents\.snipe\.low must be an object/)
  assert.equal(validate({ agents: { snipe: { model: 'haiku', effort: 'low' } } }).valid, true)
  assert.equal(validate({ agents: { snipe: null } }).valid, true, 'explicit null = unset')
  const bad = validate({ agents: { snipe: { model: 'gpt', effort: 'high' } } })
  assert.equal(bad.valid, false)
  assert.match(bad.errors.join('\n'), /agents\.snipe\.model/)
  const extra = validate({ agents: { snipe: { model: 'opus', effort: 'high', depth: 'deep' } } })
  assert.equal(extra.valid, false, 'unknown sub-keys rejected like any tier')
})

// valeStyle mirror + profile-resolution drift guard: VALE_STYLES is hand-mirrored in
// hooks/vale-md/vale-md.py STYLES (the land-decision.mjs / workflow-template.js precedent) and
// divergence is silent in the dangerous direction (a value that validates but is absent from
// STYLES lints with the wrong ruleset); and a typo'd profile path, BasedOnStyles name, or
// disabled-rule name ships as a silent lint outage (vale-md.py fails open on a dead profile).
// Deterministic — no vale binary needed. Both audit seats at 80172df demanded this guard.
test('valeStyle mirror: vale-md.py STYLES = VALE_STYLES minus custom, and every profile resolves', () => {
  const testDir = dirname(fileURLToPath(import.meta.url))
  const hookDir = join(testDir, '..', '..', '..', 'hooks', 'vale-md')
  const py = readFileSync(join(hookDir, 'vale-md.py'), 'utf8')
  const start = py.indexOf('STYLES = {')
  const block = py.slice(start, py.indexOf('}', start))
  const entries = [...block.matchAll(/"([^"]+)": "([^"]+)"/g)].map(m => [m[1], m[2]])
  assert.deepEqual(entries.map(e => e[0]).sort(), VALE_STYLES.filter(s => s !== 'custom').sort(),
    'vale-md.py STYLES keys must equal VALE_STYLES minus custom — change both together')
  const styleDirs = readdirSync(join(hookDir, 'styles'))
  for (const [style, ini] of entries) {
    const text = readFileSync(join(hookDir, ini), 'utf8') // throws if the mapped profile is missing
    const based = text.match(/^BasedOnStyles = (.+)$/m)
    assert.ok(based, `${ini} (${style}) declares BasedOnStyles`)
    for (const name of based[1].split(',').map(s => s.trim())) {
      assert.ok(styleDirs.includes(name), `${ini}: BasedOnStyles names a real style dir (${name})`)
    }
    for (const m of text.matchAll(/^([A-Za-z-]+)\.([A-Za-z-]+) = NO$/gm)) {
      assert.ok(readFileSync(join(hookDir, 'styles', m[1], m[2] + '.yml'), 'utf8').length > 0,
        `${ini}: disabled rule ${m[1]}.${m[2]} resolves to a vendored rule file`)
    }
  }
})

test('hooks: non-object and unknown keys rejected (memory.* precedent)', () => {
  const rNull = validate({ hooks: null })
  assert.equal(rNull.valid, false)
  assert.match(rNull.errors.join('\n'), /hooks must be an object/)
  const rTypo = validate({ hooks: { replyStandart: true } })
  assert.equal(rTypo.valid, false)
  assert.match(rTypo.errors.join('\n'), /hooks\.replyStandart is not a known key/)
})

// --- interview.* (fork-trial bounds, D7 / D11; PIN-7, PIN-11) ---------------------------------
// The hooks/memory validate() shape: isObj guard, unknown-key loop, each of the three bounds a
// positive integer, an explicit null key read as unset via `!= null` (the run.maxParallel idiom,
// never hooks' `!== null`). The three integer bounds are named here, never read from
// Object.keys(DEFAULTS.interview): the boolean knobs alwaysAskAdvancedPlanning (PIN-13) and
// postUsageComment sit beside them and have their own tests below. No preset sets the section, nothing threads it into
// Workflow args (the phase engine never reads it). Delete-the-feature: drop DEFAULTS.interview or
// the validate() block → the deepEqual, the rejections and the war-room presence pins go red.
const INTERVIEW_INT_KEYS = ['trialWallSeconds', 'commandTimeoutSeconds', 'excerptLines']
test('interview: object guard, unknown key rejected, positive integers, null key unset, no preset', () => {
  assert.deepEqual(Object.fromEntries(INTERVIEW_INT_KEYS.map((k) => [k, DEFAULTS.interview[k]])),
    { trialWallSeconds: 600, commandTimeoutSeconds: 120, excerptLines: 20 },
    'DEFAULTS.interview carries the three ratified integer bounds at the D7 values')
  // Key-set pin: the value deepEqual above reads named keys only, so an added or dropped key in
  // DEFAULTS.interview would pass it. This row pins the key names and never the knob's default value.
  assert.deepEqual(Object.keys(DEFAULTS.interview).sort(), [...INTERVIEW_INT_KEYS, 'alwaysAskAdvancedPlanning', 'postUsageComment'].sort(),
    'DEFAULTS.interview carries exactly the five ratified keys')
  // valid
  assert.equal(validate({}).valid, true)
  assert.equal(validate({ interview: { trialWallSeconds: 60, commandTimeoutSeconds: 30, excerptLines: 5 } }).valid, true)
  for (const key of INTERVIEW_INT_KEYS) {
    // string value, negative, zero, non-integer: each rejected with an error naming the key
    for (const bad of ['600', -1, 0, 1.5]) {
      const r = validate({ interview: { [key]: bad } })
      assert.equal(r.valid, false, `interview.${key} ${JSON.stringify(bad)} must be rejected`)
      assert.match(r.errors.join('\n'), new RegExp(`interview\\.${key} must be an integer >= 1 when set`))
    }
    // null key unset: validates, and the filled config keeps the null for the reader's per-key fallback
    const nul = validate({ interview: { [key]: null } })
    assert.equal(nul.valid, true, `interview.${key}: null is unset, never rejected`)
    assert.equal(fillDefaults({ interview: { [key]: null } }).interview[key], null)
  }
  // unknown key: a courtesy error naming the key and /war-room (the memory.* precedent)
  const typo = validate({ interview: { trialWallSecond: 600 } })
  assert.equal(typo.valid, false)
  assert.match(typo.errors.join('\n'), /interview\.trialWallSecond is not a known key \(trialWallSeconds\|commandTimeoutSeconds\|excerptLines\|alwaysAskAdvancedPlanning\|postUsageComment\)/)
  // null section rejected: the isObj guard, byte-named like hooks/memory
  for (const bad of [null, 'x', 7, []]) {
    const r = validate({ interview: bad })
    assert.equal(r.valid, false, `interview ${JSON.stringify(bad)} must be rejected`)
    assert.match(r.errors.join('\n'), /^interview must be an object$/m)
  }
  // no preset carries the section
  for (const name of Object.keys(PRESETS)) {
    assert.equal(Object.prototype.hasOwnProperty.call(PRESETS[name], 'interview'), false, `preset ${name} must not set interview`)
    assert.deepEqual(presetConfig(name).interview, DEFAULTS.interview, `presetConfig(${name}) must inherit DEFAULTS.interview`)
  }
  // never threaded into Workflow args
  assert.equal(readDoc('skills/war/assets/workflow-template.js').includes('args.interview'), false,
    'the phase engine never reads interview.*')
  // presence pins: /war-room step 2 names each key in its interview bullet. Anchor the bullet line
  // by shape first (the DEMIRRORED agents.trial idiom) so a mention elsewhere in the file cannot
  // satisfy the pins once the bullet leaves step 2; then check each key on that line only.
  const warRoom = readDoc('skills/war-room/SKILL.md')
  const bullet = warRoom.match(/^\s*- `interview\.trialWallSeconds` \/ `interview\.commandTimeoutSeconds` \/ `interview\.excerptLines`[^\n]*$/m)
  assert.ok(bullet, '/war-room step 2 must carry the interview bullet line')
  for (const key of ['interview.trialWallSeconds', 'interview.commandTimeoutSeconds', 'interview.excerptLines']) {
    assert.ok(bullet[0].includes(`\`${key}\``), `/war-room step 2 interview bullet must name ${key}`)
  }
})

// --- interview.alwaysAskAdvancedPlanning (the budget-check opt-out knob, PIN-13, #2436) -----------
// A boolean beside the three integer bounds; null = unset (the `!= null` idiom). The default value
// stays de-mirrored (Rule 8) and gets no pin; only the key's presence on the two key lists is pinned.
test('pst T1.4: alwaysAskAdvancedPlanning accepts true, false and null', () => {
  for (const v of [true, false, null]) {
    const r = validate({ interview: { alwaysAskAdvancedPlanning: v } })
    assert.equal(r.valid, true, `interview.alwaysAskAdvancedPlanning ${JSON.stringify(v)} must validate (${r.errors.join('; ')})`)
  }
  assert.equal(Object.prototype.hasOwnProperty.call(DEFAULTS.interview, 'alwaysAskAdvancedPlanning'), true,
    'DEFAULTS.interview carries the knob')
})

test('pst T1.4: alwaysAskAdvancedPlanning rejects a non-boolean with an error naming the key', () => {
  for (const bad of ['yes', 1, 0, {}, []]) {
    const r = validate({ interview: { alwaysAskAdvancedPlanning: bad } })
    assert.equal(r.valid, false, `interview.alwaysAskAdvancedPlanning ${JSON.stringify(bad)} must be rejected`)
    assert.match(r.errors.join('\n'), /interview\.alwaysAskAdvancedPlanning must be a boolean/)
    assert.doesNotMatch(r.errors.join('\n'), /alwaysAskAdvancedPlanning is not a known key/)
  }
})

test('pst T1.4: an unknown interview key still errors beside the knob', () => {
  const r = validate({ interview: { alwaysAskAdvancedPlanning: true, alwaysAskAdvanced: true } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /interview\.alwaysAskAdvanced is not a known key/)
})

test('pst T1.4: no preset sets alwaysAskAdvancedPlanning', () => {
  for (const name of Object.keys(PRESETS)) {
    assert.equal(PRESETS[name].interview?.alwaysAskAdvancedPlanning, undefined, `preset ${name} must not set the knob`)
    assert.equal(presetConfig(name).interview.alwaysAskAdvancedPlanning, DEFAULTS.interview.alwaysAskAdvancedPlanning,
      `presetConfig(${name}) must inherit the knob from DEFAULTS.interview`)
  }
})

// Presence pins (extraction + equality shape, beside the interview bullet pin above): anchor the
// /war-room bullet and the schemas.md `interview:` line by shape, then check the knob on that line.
test('pst T1.4: /war-room step 2 interview bullet names the knob and scopes the integer sentence', () => {
  const warRoom = readDoc('skills/war-room/SKILL.md')
  const bullets = warRoom.match(/^\s*- `interview\.trialWallSeconds` \/ `interview\.commandTimeoutSeconds` \/ `interview\.excerptLines`[^\n]*$/gm) || []
  assert.equal(bullets.length, 1, '/war-room step 2 must carry exactly one interview bullet line')
  assert.equal(bullets[0].includes('`interview.alwaysAskAdvancedPlanning`'), true,
    '/war-room step 2 interview bullet must name interview.alwaysAskAdvancedPlanning')
  assert.equal(/Each a positive integer/.test(bullets[0]), false,
    'the bullet must not say "Each a positive integer" unscoped once a boolean key joins it')
  assert.equal(/three bounds are each a positive integer/.test(bullets[0]), true,
    'the integer sentence binds the three bounds only')
})

test('pst T1.4: schemas.md interview: config line names alwaysAskAdvancedPlanning', () => {
  const schemas = readDoc('skills/war/references/schemas.md')
  const lines = schemas.match(/^\s*interview: \{[^}\n]*\},[^\n]*$/gm) || []
  assert.equal(lines.length, 1, 'schemas.md must carry exactly one interview: config line')
  const keys = lines[0].match(/^\s*interview: \{([^}]*)\}/)[1].split(',').map((s) => s.trim())
  assert.deepEqual(keys, ['trialWallSeconds', 'commandTimeoutSeconds', 'excerptLines', 'alwaysAskAdvancedPlanning', 'postUsageComment'])
})

// --- the two opt-in keys: interview.postUsageComment (PIN-6) and hooks.seatMeter (PIN-18) ---------
// Plan 2026-12-31-directory-build. Both are off unless the user sets an explicit true. The default is
// the privacy promise, so it is pinned here. End state 5 greps the first title: keep it exact.
test('postUsageComment defaults to false', () => {
  assert.equal(DEFAULTS.interview.postUsageComment, false)
  assert.equal(fillDefaults({}).interview.postUsageComment, false)
  for (const name of Object.keys(PRESETS)) assert.equal(presetConfig(name).interview.postUsageComment, false, `preset ${name}`)
})

test('seatMeter defaults to false', () => {
  assert.equal(DEFAULTS.hooks.seatMeter, false)
  assert.equal(fillDefaults({}).hooks.seatMeter, false)
  for (const name of Object.keys(PRESETS)) assert.equal(presetConfig(name).hooks.seatMeter, false, `preset ${name}`)
})

test('postUsageComment and seatMeter accept true, false and null, and reject a non-boolean', () => {
  for (const [section, key] of [['interview', 'postUsageComment'], ['hooks', 'seatMeter']]) {
    for (const v of [true, false, null]) {
      const r = validate({ [section]: { [key]: v } })
      assert.equal(r.valid, true, `${section}.${key} ${JSON.stringify(v)} must validate (${r.errors.join('; ')})`)
    }
    for (const bad of ['true', 1, 0, {}, []]) {
      const r = validate({ [section]: { [key]: bad } })
      assert.equal(r.valid, false, `${section}.${key} ${JSON.stringify(bad)} must be rejected`)
      assert.match(r.errors.join('\n'), new RegExp(`${section}\\.${key} must be a boolean`))
      assert.doesNotMatch(r.errors.join('\n'), /is not a known key/)
    }
  }
  assert.match(validate({ hooks: { seatMetre: true } }).errors.join('\n'),
    /hooks\.seatMetre is not a known key \(replyStandard\|seatMeter\|valeMarkdown\|valeStyle\)/)
})

test('the war-room bullets name postUsageComment and seatMeter', () => {
  const warRoom = readDoc('skills/war-room/SKILL.md')
  const interview = warRoom.match(/^\s*- `interview\.trialWallSeconds` \/ [^\n]*$/gm) || []
  assert.equal(interview.length, 1, '/war-room step 2 must carry exactly one interview bullet line')
  assert.ok(interview[0].includes('`interview.postUsageComment`'), 'the interview bullet must name interview.postUsageComment')
  const seat = warRoom.match(/^\s*- `hooks\.seatMeter` [^\n]*$/gm) || []
  assert.equal(seat.length, 1, '/war-room step 2 must carry exactly one hooks.seatMeter bullet line')
  assert.match(seat[0], /only an explicit `true` enables/, 'seatMeter has the opposite polarity to replyStandard')
})

test('the schemas.md config lines name postUsageComment and seatMeter', () => {
  const schemas = readDoc('skills/war/references/schemas.md')
  const interview = schemas.match(/^\s*interview: \{([^}\n]*)\},/m)
  assert.ok(interview, 'schemas.md must carry the interview: config line')
  assert.ok(interview[1].split(',').map((s) => s.trim()).includes('postUsageComment'))
  const hooks = schemas.match(/^\s*hooks: \{[\s\S]*?\},/m)
  assert.ok(hooks, 'schemas.md must carry the hooks: config block')
  const keys = [...hooks[0].matchAll(/^\s*(?:hooks: \{ )?(\w+)(?:,| \},)/gm)].map((m) => m[1])
  assert.deepEqual(keys.sort(), Object.keys(DEFAULTS.hooks).sort(), 'one line per hooks key')
  assert.ok(keys.includes('seatMeter'))
})

// --- leaderboard.post (PIN-10 of plan 2026-12-31-usage-leaderboard) ---------------------------------
// The default is the consent promise, so it is pinned here. End state 4 greps the first title: keep it
// exact.
test('leaderboard.post defaults to false', () => {
  assert.deepEqual(DEFAULTS.leaderboard, { post: false })
  for (const absent of [{}, { leaderboard: {} }]) assert.equal(fillDefaults(absent).leaderboard.post, false)
  for (const name of Object.keys(PRESETS)) {
    assert.equal(Object.hasOwn(PRESETS[name], 'leaderboard'), false, `preset ${name} must not set leaderboard`)
    assert.equal(presetConfig(name).leaderboard.post, false, `preset ${name}`)
  }
})

test('leaderboard accepts only a boolean post and no other key', () => {
  for (const post of [true, false]) {
    const r = validate({ leaderboard: { post } })
    assert.equal(r.valid, true, r.errors.join('; '))
    assert.equal(fillDefaults({ leaderboard: { post } }).leaderboard.post, post)
  }
  // null is refused too: this key is a consent, so it has no "unset" spelling other than absence.
  for (const bad of ['true', 'false', 1, 0, null, {}, []]) {
    assert.deepEqual(validate({ leaderboard: { post: bad } }).errors, [`leaderboard.post must be a boolean (got ${JSON.stringify(bad)})`])
  }
  for (const bad of [null, true, 'post', []]) {
    assert.deepEqual(validate({ leaderboard: bad }).errors, ['leaderboard must be an object'])
  }
  assert.deepEqual(validate({ leaderboard: { posts: true } }).errors,
    ['leaderboard.posts is not a known key (post) — run /war-room to regenerate the config'])
})

test('leaderboard: a config that cannot be read or parsed resolves to no value', () => {
  const cli = join(__dir, 'war-config.mjs')
  const dir = mkdtempSync(join(tmpdir(), 'war-config-leaderboard-'))
  const broken = join(dir, 'broken.json'), on = join(dir, 'on.json')
  writeFileSync(broken, '{ "leaderboard": { "post": true }')
  writeFileSync(on, '{ "leaderboard": { "post": true } }')
  const run = (path) => execFileSync(process.execPath, [cli, path, '--fill-defaults'], { encoding: 'utf8', stdio: 'pipe' })
  assert.equal(JSON.parse(run(on)).leaderboard.post, true)
  for (const path of [broken, join(dir, 'absent.json')]) {
    assert.throws(() => run(path), (e) => e.status === 1 && e.stdout === '', `${path} must exit 1 and print no config`)
  }
})

test('the war-room question and the schemas.md line describe leaderboard.post', () => {
  const bullets = readDoc('skills/war-room/SKILL.md').match(/^\s*- `leaderboard\.post` [^\n]*$/gm) || []
  assert.equal(bullets.length, 1, '/war-room step 2 must carry exactly one leaderboard.post bullet line')
  assert.match(bullets[0], /default `false`/)
  assert.match(bullets[0], /only an explicit `true` enables/)
  assert.match(bullets[0], /In a shared config, `true` turns on the question for each user of the project\. Each person still decides on each post\./)
  const schemas = readDoc('skills/war/references/schemas.md')
  const lines = schemas.match(/^\s*leaderboard: \{ post \},[^\n]*$/gm) || []
  assert.equal(lines.length, 1, 'schemas.md must carry exactly one leaderboard: config line')
  assert.match(lines[0], /default false/)
  const manifest = schemas.split(/^## /m).find((s) => s.startsWith('Run manifest'))
  assert.doesNotMatch(manifest, /no code reads back/)
  assert.match(manifest, /Two scripts read it back: `run-stats\.mjs`[^\n]*`assert-args-complete\.mjs --prior-manifest`[^\n]*Neither takes run state from it\./)
})

// --- agents.trial (the fork-trial subagent tier, D18; PIN-12) --------------------------------
// A validated tier beside agents.redteam and agents.snipe, read fail-open by /war-strategy's plan
// interview. Defaulted in DEFAULTS and re-pinned by every preset (A9); no agents/*.md card.
// Delete-the-feature: drop the DEFAULTS block, a preset pin or the KNOWN_AGENT_KEYS entry → red.
test('agents.trial: a validated tier, present in DEFAULTS and every preset', () => {
  assert.deepEqual(DEFAULTS.agents.trial, { model: 'opus', effort: 'default' }, 'DEFAULTS (balanced) trial tier')
  const TRIAL = { balanced: { model: 'opus', effort: 'default' }, thorough: { model: 'fable', effort: 'default' }, economy: { model: 'sonnet', effort: 'high' } }
  assert.deepEqual(Object.keys(TRIAL).sort(), Object.keys(PRESETS).sort(), 'the per-preset table covers every preset')
  for (const [preset, expected] of Object.entries(TRIAL)) {
    assert.deepEqual(presetConfig(preset).agents.trial, expected, `${preset} preset trial tier must be ${JSON.stringify(expected)}`)
    if (preset !== 'balanced') assert.deepEqual(PRESETS[preset].agents.trial, expected, `${preset} preset must re-pin agents.trial itself`)
  }
  // validateAgentTier applies unchanged: enums, unknown sub-keys, non-object
  assert.equal(validate({ agents: { trial: { model: 'haiku', effort: 'low' } } }).valid, true)
  const bad = validate({ agents: { trial: { model: 'gpt', effort: 'high' } } })
  assert.equal(bad.valid, false)
  assert.match(bad.errors.join('\n'), /agents\.trial\.model must be one of/)
  const extra = validate({ agents: { trial: { model: 'opus', effort: 'default', depth: 'deep' } } })
  assert.equal(extra.valid, false, 'unknown sub-keys rejected like any tier')
  assert.match(extra.errors.join('\n'), /agents\.trial\.depth is not a known key/)
  const nul = validate({ agents: { trial: null } })
  assert.equal(nul.valid, false, 'the redteam idiom: a present non-object is rejected')
  assert.match(nul.errors.join('\n'), /agents\.trial must be an object/)
  // trial is a known agent key; a genuine unknown key is still rejected
  const ok = validate({ agents: { trial: { model: 'sonnet', effort: 'high' } } })
  assert.equal(ok.errors.some(e => /agents\.trial is not a known agent key/.test(e)), false)
  const unknown = validate({ agents: { planner: { model: 'opus', effort: 'high' } } })
  assert.match(unknown.errors.join('\n'), /agents\.planner is not a known agent key \([^)]*\btrial\b[^)]*\)/)
  // not a phase role, and no agent card
  assert.equal(ROLES.includes('trial'), false)
  assert.equal(existsSync(join(REPO_ROOT, 'agents', 'war-trial.md')), false, 'no agents/war-trial.md card is created')
})

// --- Doc-claim drift guard (Task 3.1 / End-state 6): no surface reasserts the retired ------------
// commitLearnings default-`true` claim, and every documented default stays bound to the canonical
// DEFAULTS value. Two extraction+equality clauses pin the STRUCTURED "default <value>" surfaces
// (schemas.md's memory row; war-config.mjs's own memory-defaults comment — the surface the red-team
// correction flagged as fixed-in-diff but otherwise unguarded); one zero-match scan proves the
// retired-true claim absent from the enumerated doc set. All matchers are case-insensitive and
// mid-sentence anchored so a sentence-case reword still binds. Delete-the-feature: revert the
// DEFAULTS flip to `true` (docs still say false/off) and every clause below goes red.
//
// The two structured surfaces are EXTRACTED, not swept, and are excluded from the free-text adjacency
// sweep because a proximity scan mis-fires on their shape:
//   - schemas.md lists `retrieval` (legitimately `default true`) on the SAME row as the
//     `commitLearnings` destructure token (doc-contract leak-detector false-positive family).
//   - war-config.mjs's comment wraps across `// `-prefixed lines, so a single-line sweep can't bridge
//     `commitLearnings:` to its `(default …)` value.
// Extraction sidesteps both and pins the exact value (stronger than absence-of-true); the prose
// surfaces, whose claims are free text, get the sweep.

const WORD_TO_BOOL = { true: true, on: true, false: false, off: false }

// The enumerated doc set (sub-issue #779 Files list + red-team correction: migration.md, war-config.mjs).
const RETIRED_CLAIM_SURFACES = [
  'README.md',
  'CLAUDE.md',
  'skills/war-room/SKILL.md',
  'skills/war/references/schemas.md',
  'skills/lessons-learned/SKILL.md',
  'skills/lessons-learned/references/migration.md',
  // UNION member (adjudication I): Task 6.1 evicted the tighten five-step procedure out of
  // skills/lessons-learned/SKILL.md into references/tighten.md. A whole-file OLD-absent key
  // re-anchors as a UNION over origin + every destination, never a relocated read — otherwise
  // the eviction silently narrows clause B's scan. Same reason migration.md sits above.
  'skills/lessons-learned/references/tighten.md',
  'skills/war/assets/war-config.mjs',
]
// Structured surfaces pinned by clauses A/C — excluded from the prose adjacency sweep (see header).
const STRUCTURED_SURFACES = new Set([
  'skills/war/references/schemas.md',
  'skills/war/assets/war-config.mjs',
])

// Retired-true claim scanners. Each targets a real pre-flip form (the removed lines in the Phase-2
// retire commits) and is proven absent from every current surface.
const RETIRED_PUBLICATION_PHRASES = [
  /lessons\s+commit\s+by\s+default/i,           // retired README §heading ("why lessons commit by default")
  /(?:leans?|defaults?)\s+towards?\s+sharing/i, // retired "that default leans toward sharing" rationale
]
// commitLearnings' default asserted true/on within one `;`/newline-bounded clause — so an opt-in
// "off by default … turn it on" phrasing or an action-write can't co-trip it.
const COMMITLEARNINGS_DEFAULT_TRUE = /commitLearnings`?[^;\n]{0,90}?defaults?\s+(?:is\s+|to\s+)?[*`]*(?:true|on)\b/i
// Bare "commitLearnings: true" value-assertion that is NOT an opt-in accept action (set/write …: true).
const COMMITLEARNINGS_BARE_TRUE = /(.{0,16})commitLearnings`?\s*:\s*`?\**(?:true|on)\b/gi
function bareTrueOffense(text) {
  for (const m of text.matchAll(COMMITLEARNINGS_BARE_TRUE)) {
    if (/\b(?:set|write|writes|writing)\b/i.test(m[1])) continue // migrate/opt-in accept, not a default claim
    return m[0]
  }
  return null
}

// Clause A: schemas.md memory row documents commitLearnings' default == canonical.
test('doc-claim guard: schemas.md memory row documents commitLearnings default == DEFAULTS (extraction + equality)', () => {
  const text = readDoc('skills/war/references/schemas.md')
  // Slice from the commitLearnings DEFINITION (last "commitLearnings:" — the row's destructure token
  // has no colon), so retrieval's own "default true" earlier on the row can't be misread as this one.
  const row = text.slice(text.lastIndexOf('commitLearnings:'))
  const m = row.match(/default\s+(\w+)/i)
  assert.ok(m, 'schemas.md memory row must document the commitLearnings default (e.g. "…(bool, default false…")')
  const documented = WORD_TO_BOOL[m[1].toLowerCase()]
  assert.equal(documented, DEFAULTS.memory.commitLearnings,
    `schemas.md documents commitLearnings default "${m[1]}" (→ ${documented}) but ` +
    `DEFAULTS.memory.commitLearnings is ${DEFAULTS.memory.commitLearnings} — bind the doc to the canonical value`)
})

// Clause C: war-config.mjs memory-defaults comment documents commitLearnings' default == canonical.
test('doc-claim guard: war-config.mjs memory-defaults comment documents commitLearnings default == DEFAULTS', () => {
  const src = readDoc('skills/war/assets/war-config.mjs')
  const at = src.indexOf('commitLearnings: write the repo-root')
  assert.ok(at >= 0, 'war-config.mjs must retain the memory-defaults comment naming commitLearnings')
  const block = src.slice(at, at + 240).replace(/\n\s*\/\/\s?/g, ' ') // unwrap the `// ` comment lines
  const m = block.match(/\(default\s+(\w+)/i)
  assert.ok(m, 'war-config.mjs comment must state the commitLearnings default (e.g. "(default OFF …")')
  const documented = WORD_TO_BOOL[m[1].toLowerCase()]
  assert.equal(documented, DEFAULTS.memory.commitLearnings,
    `war-config.mjs comment states commitLearnings default "${m[1]}" (→ ${documented}) but canonical is ` +
    `${DEFAULTS.memory.commitLearnings} — a future comment re-introducing "default ON/true" must fail here`)
})

// Clause B: the retired default-true claim is absent from every enumerated surface.
test('doc-claim guard: no enumerated surface reasserts the retired commitLearnings default-`true` claim', () => {
  const offenses = []
  for (const surface of RETIRED_CLAIM_SURFACES) {
    const text = readDoc(surface)
    for (const re of RETIRED_PUBLICATION_PHRASES) {
      const m = text.match(re)
      if (m) offenses.push(`${surface}: retired publication rationale "${m[0]}"`)
    }
    const bare = bareTrueOffense(text)
    if (bare) offenses.push(`${surface}: bare default-true value "${bare.trim()}"`)
    // Free-text adjacency sweep — prose surfaces only; structured surfaces are pinned by A/C (see header).
    if (!STRUCTURED_SURFACES.has(surface)) {
      const m = text.match(COMMITLEARNINGS_DEFAULT_TRUE)
      if (m) offenses.push(`${surface}: commitLearnings default asserted true/on "${m[0]}"`)
    }
  }
  assert.deepEqual(offenses, [],
    'A surface reasserts the retired commitLearnings default-`true` claim (the flip landed `false`):\n  ' +
    offenses.join('\n  '))
})

test('memory.topK non-integer rejected', () => {
  const r = validate({ memory: { topK: 2.5 } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /memory\.topK must be an integer >= 1/)
})

test('memory.topK below 1 rejected', () => {
  const r = validate({ memory: { topK: 0 } })
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /memory\.topK must be an integer >= 1/)
})

// Doctrine proof: an unknown memory key is a config error, never silently kept (no accepted-but-ignored keys).
test('unknown memory key rejected (no accepted-but-ignored keys)', () => {
  const r = validate({ memory: { topN: 3 } })
  assert.equal(r.valid, false)
  const msg = r.errors.join('\n')
  assert.match(msg, /memory\.topN/)
  assert.match(msg, /\/war-room/)
})

// --- overrides.testPattern + overrides validation hardening (#574, ADR 0006) --
// DEFAULTS.overrides.testPattern = null (today's hardcoded gate-mirror floor). A string is the
// run's pinned test-floor glob set, embedded single-quoted into an agent-executed shell line
// (assert-test-in-diff.sh --pattern) — so it must be a NON-EMPTY glob-safe string, and unknown
// overrides.* keys get a courtesy error (the memory.* precedent — a typo never runs the bare floor).

// The 'overrides must be an object' branch (mirrors the memory.* non-object guard). Both inputs
// reach it: {overrides:null} — deepMerge replaces the default object with null (isObj(null)===false);
// {overrides:'x'} — a scalar is not an object. Without the guard, Object.keys(null) throws a raw
// TypeError instead of a named validation error (end state 1, delete-the-feature).
test('overrides non-object rejected (null / scalar reach the object-type branch, no throw)', () => {
  const rNull = validate({ overrides: null })
  assert.equal(rNull.valid, false)
  assert.match(rNull.errors.join('\n'), /overrides must be an object/)
  const rStr = validate({ overrides: 'x' })
  assert.equal(rStr.valid, false)
  assert.match(rStr.errors.join('\n'), /overrides must be an object/)
  // A valid overrides object still validates as before.
  assert.equal(validate({ overrides: { gate: null, testPattern: '*.test.ts' } }).valid, true)
})

test('overrides.testPattern defaults to null (today\'s hardcoded floor, byte-identical)', () => {
  assert.equal(DEFAULTS.overrides.testPattern, null)
  assert.equal(fillDefaults({}).overrides.testPattern, null)
  assert.equal(validate({}).valid, true)
})

// --- overrides.ghUser (gh-preflight expected account, ships null — C1) ---
test('overrides.ghUser defaults to null (no real handle in any committed file, C1)', () => {
  assert.equal(DEFAULTS.overrides.ghUser, null)
  assert.equal(fillDefaults({}).overrides.ghUser, null)
})

test('overrides.ghUser accepts a handle string', () => {
  const r = validate({ overrides: { ghUser: 'someuser' } })
  assert.equal(r.valid, true, `ghUser string should validate; errors: ${r.errors.join('\n')}`)
})

test('overrides.ghUser non-string/non-null rejected with an error naming the key', () => {
  for (const bad of [42, true, ['someuser'], { login: 'someuser' }]) {
    const r = validate({ overrides: { ghUser: bad } })
    assert.equal(r.valid, false, `ghUser ${JSON.stringify(bad)} must be rejected`)
    assert.match(r.errors.join('\n'), /overrides\.ghUser/)
  }
})

// --- overrides.doneWhenPreamble (PIN-9): the line the refiner stages before a Done-when command ---
test('overrides.doneWhenPreamble defaults to null', () => {
  assert.equal(DEFAULTS.overrides.doneWhenPreamble, null)
  assert.equal(fillDefaults({}).overrides.doneWhenPreamble, null)
  assert.equal(validate({ overrides: { doneWhenPreamble: null } }).valid, true)
  const r = validate({ overrides: { doneWhenPreamble: 'conda activate env' } })
  assert.equal(r.valid, true, `a preamble string should validate; errors: ${r.errors.join('\n')}`)
})

test('overrides.doneWhenPreamble rejects a non-string', () => {
  for (const bad of [42, true, ['conda activate env'], { line: 'x' }, '', '   ']) {
    const r = validate({ overrides: { doneWhenPreamble: bad } })
    assert.equal(r.valid, false, `doneWhenPreamble ${JSON.stringify(bad)} must be rejected`)
    assert.match(r.errors.join('\n'), /overrides\.doneWhenPreamble/)
    // The key is known: the rejection is the type/emptiness check, never the unknown-key courtesy error.
    assert.doesNotMatch(r.errors.join('\n'), /not a known key/)
  }
})

test('overrides.testPattern accepts a glob string (single- and multi-token, glob charclass)', () => {
  for (const p of ['*.test.ts', '*.test.ts *.test.tsx', '*.test.[jt]s', 'src/*.spec.js']) {
    const r = validate({ overrides: { testPattern: p } })
    assert.equal(r.valid, true, `testPattern ${JSON.stringify(p)} should validate; errors: ${r.errors.join('\n')}`)
  }
})

test('overrides.testPattern non-string/non-null rejected with an error naming the key', () => {
  for (const bad of [42, true, ['*.test.ts'], { glob: '*.test.ts' }]) {
    const r = validate({ overrides: { testPattern: bad } })
    assert.equal(r.valid, false, `testPattern ${JSON.stringify(bad)} must be rejected`)
    assert.match(r.errors.join('\n'), /overrides\.testPattern/)
  }
})

// Delete-the-check guard: strip the glob-safe charset test and every one of these strings
// validates as a plain string — so each MUST be rejected with an error naming the key. Covers
// the shell-metacharacters that break out of the single-quoting, plus empty and trailing-newline.
test('overrides.testPattern rejects glob-unsafe / empty strings (shell-metachar break-out)', () => {
  const unsafe = [
    "foo'; rm -rf /",   // single quote — breaks the single-quoting
    'a;b',              // command separator
    'a`id`',            // backtick command substitution
    '$FOO',             // parameter expansion
    'a\nb',             // embedded newline
    'abc\n',            // TRAILING newline (the /^…$/-before-\n anchor trap)
    '',                 // empty is not a usable pattern (must be null instead)
  ]
  for (const p of unsafe) {
    const r = validate({ overrides: { testPattern: p } })
    assert.equal(r.valid, false, `unsafe testPattern ${JSON.stringify(p)} must be rejected`)
    assert.match(r.errors.join('\n'), /overrides\.testPattern/)
  }
})

// Glob-SHAPE guard (end state 6): beyond the charset break-out check, two token shapes mis-match under
// the floor's `case`-fnmatch and must be rejected — a `**/` token (fnmatch `*` already crosses `/`) and a
// `*<word>*` substring shape whose word is unbounded by `.`/`/` (over-matches, e.g. `*test_*` catches
// `latest_results.py`). These are glob-clean strings (pass the charset guard), so a shape check is the
// only thing that rejects them.
test('overrides.testPattern accepts depth-agnostic suffix and root+nested prefix forms', () => {
  for (const p of [null, '*.test.ts *.test.tsx', 'test_*.py */test_*.py']) {
    const r = validate({ overrides: { testPattern: p } })
    assert.equal(r.valid, true, `testPattern ${JSON.stringify(p)} should validate; errors: ${r.errors.join('\n')}`)
  }
})

// Delete-and-trace: each of these is a plain glob-clean string, so with the shape check removed it would
// validate — the guard is the only rejecter. `**/*.test.ts` trips the `**/` arm; `*test_*.py` trips the
// `*word*` substring arm; `''` trips the charset arm (kept, per plan).
test('overrides.testPattern rejects **/ and *word* over-match shapes (end state 6 matrix)', () => {
  for (const p of ['**/*.test.ts', '*test_*.py', '']) {
    const r = validate({ overrides: { testPattern: p } })
    assert.equal(r.valid, false, `mis-globbing testPattern ${JSON.stringify(p)} must be rejected`)
    assert.match(r.errors.join('\n'), /overrides\.testPattern/)
  }
  // The rejection names the correct form: `**/` error points at `*.ext`/`pre_* */pre_*`; `*word*` error
  // points at the `.`/`/`-bounded anchor. Delete-the-feature: without the shape check these strings pass.
  assert.match(validate({ overrides: { testPattern: '**/*.test.ts' } }).errors.join('\n'), /\*\.ext|pre_\*/)
  assert.match(validate({ overrides: { testPattern: '*test_*.py' } }).errors.join('\n'), /\*word\*|test_\*\.py/)
})

test('unknown overrides key rejected with a courtesy error naming the key and /war-room', () => {
  const r = validate({ overrides: { testPatern: '*.test.ts' } }) // typo: single 't'
  assert.equal(r.valid, false)
  const msg = r.errors.join('\n')
  assert.match(msg, /overrides\.testPatern/)
  assert.match(msg, /\/war-room/)
})

// --- resolveProvision (Part B) -----------------------------------------------
// resolveProvision decides whether war-room Setup must run the setup-scout:
//   • explicit non-empty run.provision → returned VERBATIM, source unchanged, no scout
//   • empty list + provisionAuto:true   → scout path flagged (scout:true)
//   • empty list + provisionAuto:false  → [] + source 'none', no scout

test('resolveProvision: non-empty list returned verbatim with source unchanged and no scout', () => {
  const list = ['pnpm install --frozen-lockfile', 'git submodule update --init --recursive']
  const c = fillDefaults({ run: { provision: list, provisionSource: 'explicit' } })
  const r = resolveProvision(c)
  assert.deepEqual(r.provision, list)        // verbatim, same order
  assert.equal(r.source, 'explicit')         // source carried through unchanged
  assert.equal(r.scout, false)               // explicit intent → no scout
})

test('resolveProvision: non-empty list short-circuits the scout even when provisionAuto is true', () => {
  const list = ['make setup']
  const c = fillDefaults({ run: { provision: list, provisionSource: 'onboarding', provisionAuto: true } })
  const r = resolveProvision(c)
  assert.deepEqual(r.provision, list)
  assert.equal(r.source, 'onboarding')       // explicit intent honored verbatim, source preserved
  assert.equal(r.scout, false)               // provisionAuto does NOT override an explicit list
})

test('resolveProvision: empty list + provisionAuto true flags the scout path', () => {
  const c = fillDefaults({ run: { provision: [], provisionAuto: true } })
  const r = resolveProvision(c)
  assert.deepEqual(r.provision, [])
  assert.equal(r.source, 'none')
  assert.equal(r.scout, true)                // empty + auto → must scout
})

test('resolveProvision: empty list + provisionAuto false yields [] + source none + no scout', () => {
  const c = fillDefaults({ run: { provision: [], provisionAuto: false } })
  const r = resolveProvision(c)
  assert.deepEqual(r.provision, [])
  assert.equal(r.source, 'none')
  assert.equal(r.scout, false)               // auto off → never scout
})

test('unknown role rejected', () => {
  assert.equal(validate({ agents: { wizard: { model: 'opus', effort: 'default' } } }).valid, false)
})

test('spawnOpts omits effort when default', () => {
  // worker is the DEFAULTS role carrying effort 'default' (refiner moved to 'high').
  assert.deepEqual(spawnOpts(DEFAULTS, 'worker'), { model: 'opus' })
  assert.deepEqual(spawnOpts(presetConfig('economy'), 'worker'), { model: 'opus' })
})

test('spawnOpts includes non-default effort', () => {
  assert.deepEqual(spawnOpts(DEFAULTS, 'auditor'), { model: 'sonnet', effort: 'high' })
  assert.deepEqual(spawnOpts(DEFAULTS, 'refiner'), { model: 'sonnet', effort: 'high' })
  assert.deepEqual(spawnOpts(presetConfig('thorough'), 'refiner'), { model: 'sonnet', effort: 'xhigh' })
})

// --- validateRoster (D8) / widenRoster (D5) unit tests -------------------------

test('validateRoster: accepts 1–5 distinct-lens entries, depth present or absent', () => {
  assert.deepEqual(validateRoster([{ lens: 'correctness' }]), { valid: true, errors: [] })
  const five = [
    { lens: 'correctness', depth: 'deep' }, { lens: 'security', depth: 'neighbors' },
    { lens: 'performance' }, { lens: 'simplicity' }, { lens: 'usability', depth: 'deep' },
  ]
  assert.deepEqual(validateRoster(five), { valid: true, errors: [] })
})

test('validateRoster: DEFAULTS.audit.roster is valid (5 seats at deep)', () => {
  assert.deepEqual(validateRoster(DEFAULTS.audit.roster), { valid: true, errors: [] })
  assert.deepEqual(DEFAULTS.audit.roster.map(s => s.lens),
    ['correctness', 'cascading-impact', 'plan-faithfulness', 'simplicity', 'performance'])
})

test('validateRoster: rejects an empty roster and a 6-entry roster (1–5 bound)', () => {
  assert.equal(validateRoster([]).valid, false)
  const six = ['a', 'b', 'c', 'd', 'e', 'f'].map(l => ({ lens: l }))
  assert.equal(validateRoster(six).valid, false)
})

test('validateRoster: rejects duplicate lenses (distinct-lens rule)', () => {
  const r = validateRoster([{ lens: 'correctness' }, { lens: 'correctness' }])
  assert.equal(r.valid, false)
  assert.match(r.errors.join('\n'), /duplicat/i)
})

// D22: drop the pair arm and the opus-over-sonnet pair reds with the duplicate text → this row reds.
test('validateRoster: admits one opus-over-sonnet lens pair (#2706)', () => {
  const r = validateRoster([{ lens: 'correctness', model: 'sonnet' }, { lens: 'correctness', model: 'opus' }])
  assert.deepEqual(r, { valid: true, errors: [] })
  assert.equal(validateRoster([{ lens: 'correctness', model: 'haiku' }, { lens: 'security' }, { lens: 'correctness', model: 'fable', depth: 'deep' }]).valid, true, 'any strictly higher explicit model pairs, with a seat between')
})

// D22: widen the pair arm to a same-model or a model-less seat, or to a third repeat, and this row reds.
test('validateRoster: a same-model or model-less lens pair still reds (#2706)', () => {
  for (const roster of [
    [{ lens: 'correctness', model: 'sonnet' }, { lens: 'correctness', model: 'sonnet' }],
    [{ lens: 'correctness' }, { lens: 'correctness', model: 'opus' }],
    [{ lens: 'correctness', model: 'sonnet' }, { lens: 'correctness' }],
    [{ lens: 'correctness', model: 'opus' }, { lens: 'correctness', model: 'sonnet' }],
    [{ lens: 'correctness', model: 'haiku' }, { lens: 'correctness', model: 'sonnet' }, { lens: 'correctness', model: 'opus' }],
  ]) {
    const r = validateRoster(roster)
    assert.equal(r.valid, false, JSON.stringify(roster))
    assert.match(r.errors.join('\n'), /duplicates an earlier seat \(lenses must be distinct\)/, `${JSON.stringify(roster)}: today's text`)
  }
})

// routing (#2534 D11-D13, D36): every key validated, no DEFAULTS entry, no preset value. Delete the routing
// block in validate and the unknown and wrong-typed keys pass → red.
test('routing: validate accepts every known key and refuses unknown keys and bad values', () => {
  const T = { model: 'sonnet', effort: 'high' }
  const full = { routing: { classes: { routine: { worker: T, fix: T, ace: T, auditor: T }, boundary: { auditor: { model: 'opus', effort: 'default' } } }, aceEdit: { exact: T }, sampleOpusReview: 0.25, opusFloor: false } }
  assert.deepEqual(validate(full).errors, [])
  assert.deepEqual(validate({ routing: { sampleOpusReview: null, opusFloor: null } }).errors, [], 'null is unset')
  assert.ok(!Object.hasOwn(DEFAULTS, 'routing'), 'no DEFAULTS entry')
  for (const p of Object.keys(PRESETS)) assert.ok(!Object.hasOwn(presetConfig(p), 'routing'), `${p}: no preset value`)
  for (const [bad, re] of [
    [{ routing: [] }, /routing must be an object/],
    [{ routing: { tiers: {} } }, /routing\.tiers is not a known key/],
    [{ routing: { classes: { urgent: {} } } }, /routing\.classes\.urgent is not a known key/],
    [{ routing: { classes: { routine: { refiner: T } } } }, /routing\.classes\.routine\.refiner is not a known key/],
    [{ routing: { classes: { routine: { worker: { model: 'gpt', effort: 'high' } } } } }, /routing\.classes\.routine\.worker\.model must be one of/],
    [{ routing: { aceEdit: { broad: T } } }, /routing\.aceEdit\.broad is not a known key/],
    [{ routing: { aceEdit: { exact: { model: 'sonnet' } } } }, /routing\.aceEdit\.exact\.effort must be one of/],
    [{ routing: { sampleOpusReview: 1.5 } }, /routing\.sampleOpusReview must be a number from 0 to 1/],
    [{ routing: { sampleOpusReview: '0.5' } }, /routing\.sampleOpusReview must be a number from 0 to 1/],
    [{ routing: { opusFloor: 'yes' } }, /routing\.opusFloor must be a boolean/],
  ]) assert.match(validate(bad).errors.join('\n'), re, JSON.stringify(bad))
})

test('validateRoster: rejects empty and non-string lens', () => {
  assert.equal(validateRoster([{ lens: '' }]).valid, false)
  assert.equal(validateRoster([{ lens: 42 }]).valid, false)
})

test("validateRoster: rejects depth 'shallow' (enum is neighbors|deep)", () => {
  assert.equal(validateRoster([{ lens: 'correctness', depth: 'shallow' }]).valid, false)
})

test('validateRoster: rejects non-object entries', () => {
  assert.equal(validateRoster(['correctness']).valid, false)
  assert.equal(validateRoster([null]).valid, false)
})

// 'security' is NOT in the 5-seat DEFAULTS roster, so a lone security seat exercises the
// out-of-roster + cap path: the kept seat leads and the 5-cap drops the default roster's tail.
test('widenRoster: solo out-of-roster security seat + 5-seat default → capped at 5, security first, appended seats carry default depths', () => {
  const out = widenRoster([{ lens: 'security', depth: 'deep' }], DEFAULTS.audit.roster)
  assert.deepEqual(out.map(s => s.lens),
    ['security', 'correctness', 'cascading-impact', 'plan-faithfulness', 'simplicity'])
  assert.equal(out[0].depth, 'deep')
  assert.ok(out.slice(1).every(s => s.depth === 'deep'), 'appended default seats keep their configured depths')
})

test('widenRoster: union dedupes — solo correctness@neighbors + 5-seat default → 5 seats, kept seat keeps its depth', () => {
  const out = widenRoster([{ lens: 'correctness', depth: 'neighbors' }], DEFAULTS.audit.roster)
  assert.deepEqual(out.map(s => s.lens),
    ['correctness', 'cascading-impact', 'plan-faithfulness', 'simplicity', 'performance'])
  assert.equal(out[0].depth, 'neighbors', 'the kept seat keeps its own depth (union, not replacement)')
})

test('widenRoster: caps at 5 — 1 seat + a 5-lens default → 5 seats, never 6', () => {
  const FIVE = ['correctness', 'cascading-impact', 'plan-faithfulness', 'security', 'performance']
    .map(l => ({ lens: l, depth: 'deep' }))
  const out = widenRoster([{ lens: 'usability', depth: 'neighbors' }], FIVE)
  assert.equal(out.length, 5)
  assert.equal(out[0].lens, 'usability')
})

// ---------------------------------------------------------------------------
// resolveWidenSource (D4): auditor-nominated lone-seat widening source
// ---------------------------------------------------------------------------

const DEF = DEFAULTS.audit.roster

test('resolveWidenSource: valid nomination → per-seat deep on the high seat tier (#2534), source "nominated"', () => {
  const r = resolveWidenSource(['security', 'performance'], DEF)
  assert.equal(r.source, 'nominated')
  assert.deepEqual(r.seats, [{ lens: 'security', depth: 'deep', tier: 'high' }, { lens: 'performance', depth: 'deep', tier: 'high' }])
})

test('resolveWidenSource: single-lens valid nomination → one deep seat, "nominated"', () => {
  const r = resolveWidenSource(['usability'], DEF)
  assert.equal(r.source, 'nominated')
  assert.deepEqual(r.seats, [{ lens: 'usability', depth: 'deep', tier: 'high' }])
})

test('resolveWidenSource: RESERVED_LENSES entry rejects the WHOLE nomination → default fallback (no per-entry salvage)', () => {
  for (const reserved of RESERVED_LENSES) {
    const r = resolveWidenSource(['security', reserved], DEF)
    assert.equal(r.source, 'default', `nomination containing reserved lens "${reserved}" must fall back whole-field`)
    assert.strictEqual(r.seats, DEF, 'fallback returns defaultRoster verbatim (same reference)')
  }
})

test('resolveWidenSource: duplicate lenses → default fallback', () => {
  const r = resolveWidenSource(['security', 'security'], DEF)
  assert.equal(r.source, 'default')
  assert.strictEqual(r.seats, DEF)
})

test('resolveWidenSource: empty-string entry → default fallback', () => {
  const r = resolveWidenSource(['security', ''], DEF)
  assert.equal(r.source, 'default')
  assert.strictEqual(r.seats, DEF)
})

test('resolveWidenSource: non-string entry → default fallback', () => {
  const r = resolveWidenSource(['security', 42], DEF)
  assert.equal(r.source, 'default')
  assert.strictEqual(r.seats, DEF)
})

test('resolveWidenSource: empty array [] → default fallback', () => {
  const r = resolveWidenSource([], DEF)
  assert.equal(r.source, 'default')
  assert.strictEqual(r.seats, DEF)
})

test('resolveWidenSource: undefined (absent widen) → default fallback', () => {
  const r = resolveWidenSource(undefined, DEF)
  assert.equal(r.source, 'default')
  assert.strictEqual(r.seats, DEF)
})

test('resolveWidenSource: non-array (string) → default fallback', () => {
  const r = resolveWidenSource('security', DEF)
  assert.equal(r.source, 'default')
  assert.strictEqual(r.seats, DEF)
})

test('resolveWidenSource: own-lens nomination is legal — widenRoster dedupes it (lone seat kept once)', () => {
  // A lone `correctness` seat nominating `correctness` + `security`: resolveWidenSource accepts it
  // (distinct, never a `RESERVED_LENSES` or `WIDEN_BARRED_LENSES` member (exports in `war-config.mjs`)),
  // and feeding the result through widenRoster dedupes the seat's own lens.
  const { seats } = resolveWidenSource(['correctness', 'security'], DEF)
  const widened = widenRoster([{ lens: 'correctness', depth: 'neighbors' }], seats)
  assert.deepEqual(widened.map(s => s.lens), ['correctness', 'security'])
  assert.equal(widened[0].depth, 'neighbors', 'the lone seat keeps its own depth (union, not replacement)')
})

// ---------------------------------------------------------------------------
// Drift-guard tests: assert that workflow-template.js mirrors agree with DEFAULTS
// ---------------------------------------------------------------------------

test('drift-guard: ROLE_MODEL in workflow-template.js matches DEFAULTS agent models (#10 Nit)', () => {
  // Extract the ROLE_MODEL literal from the template text.
  // It looks like: const ROLE_MODEL = { worker: '<model>', auditor: '<model>', ... }
  const match = templateText.match(/const\s+ROLE_MODEL\s*=\s*\{([^}]+)\}/)
  assert.ok(match, 'ROLE_MODEL not found in workflow-template.js')
  // Normalize single-quoted keys/values to double-quoted so JSON.parse can handle it.
  const body = match[1]
    .replace(/'/g, '"')                         // single → double quotes
    .replace(/(\w+)\s*:/g, '"$1":')             // bare keys → quoted keys
  const parsed = JSON.parse(`{${body}}`)
  assert.deepEqual(parsed, {
    worker:   DEFAULTS.agents.worker.model,
    auditor:  DEFAULTS.agents.auditor.model,
    refiner:  DEFAULTS.agents.refiner.model,
    servitor: DEFAULTS.agents.servitor.model,
    helper:   DEFAULTS.agents.helper.model,
  })
})

// Drift-guard: workflow-template.js's hand-mirrored roundLimit fallback literal
// (`run.roundLimit ?? <n>` — the Workflow sandbox cannot import war-config.mjs) must equal
// DEFAULTS.run.roundLimit. Same extraction+equality shape as the ROLE_MODEL guard above.
test('drift-guard: roundLimit fallback in workflow-template.js matches DEFAULTS.run.roundLimit', () => {
  const match = templateText.match(/const\s+roundLimit\s*=\s*run\.roundLimit\s*\?\?\s*(\d+)/)
  assert.ok(match, 'roundLimit fallback (`run.roundLimit ?? <n>`) not found in workflow-template.js')
  assert.equal(Number(match[1]), DEFAULTS.run.roundLimit,
    'workflow-template.js roundLimit fallback literal drifted from DEFAULTS.run.roundLimit')
})

// absorb-budget (D5, PIN-7): the template's `run.absorbRounds ?? <n>` fallback is a hand-mirror of
// DEFAULTS.run.absorbRounds (the sandbox cannot import) — the roundLimit-fallback idiom above.
test('drift-guard(F07): absorb-budget — absorbRounds fallback in workflow-template.js matches DEFAULTS.run.absorbRounds', () => {
  const match = templateText.match(/const\s+absorbRounds\s*=\s*run\.absorbRounds\s*\?\?\s*(\d+)/)
  assert.ok(match, 'absorbRounds fallback (`run.absorbRounds ?? <n>`) not found in workflow-template.js')
  assert.equal(Number(match[1]), DEFAULTS.run.absorbRounds,
    'workflow-template.js absorbRounds fallback literal drifted from DEFAULTS.run.absorbRounds')
})

// roundLimit default flip (3 → 6): pin the NEW value and assert the OLD literal is absent
// across every enumerated doc surface. Every OLD-absent pattern is context-scoped with a
// word boundary (`\b`) before `roundLimit` so the sibling knob `run.redteamRoundLimit`
// (default 3 — deliberately out of scope, stays 3) can never satisfy or trip a match.
test('roundLimit default is 6; old default literal absent across enumerated doc surfaces', () => {
  assert.equal(DEFAULTS.run.roundLimit, 6)
  assert.equal(DEFAULTS.run.redteamRoundLimit, 3,
    'sibling knob redteamRoundLimit is out of the flip scope and must remain 3')
  assert.equal(PRESETS.economy.run.roundLimit, 4, 'economy pins its own fix budget (ADR 0050)')

  const surfaces = [
    // [file, NEW-present pattern, OLD-absent pattern]
    ['CLAUDE.md',
      /share `run\.roundLimit`=6/,
      /\broundLimit`?\s*=\s*3\b/],
    ['agents/war-refiner.md',
      /`roundLimit` \(default 6\)/,
      /\broundLimit`?\s*\(default 3\)/],
    ['GLOSSARY.md',
      /share `run\.roundLimit` \(default 6\)/,
      /\broundLimit`?\s*\(default 3\)/],
    ['skills/war/references/gastown-design-params.md',
      /\*\*round_limit = 6:\*\* 6 fixes, each one audited/,
      /\bround_limit\s*=\s*3\b|after 3 dissenting rounds/i],
    // Straggler found by the base-time re-enumeration (D12): the Refines bullet's
    // `round_limit=3` prose — outside the f22686b census but the same default literal.
    ['skills/war/SKILL.md',
      /`round_limit=6`/,
      /\bround_limit\s*=\s*3\b/],
    // Audit-absorb straggler: design.md §4 step 4 carries the same `round_limit=<n>`
    // prose shape the SKILL.md Refines bullet does — keep the spec of record watched.
    ['skills/war/references/design.md',
      /`round_limit=6`/,
      /\bround_limit\s*=\s*3\b/],
    // Tour arm (#1565): the architect tour's step 7 narrates the fix budget as
    // `roundLimit` (6). The file is JSON, so both patterns are derived from its
    // landed JSON-string bytes (backticks are literal there, no escaping).
    ['.tours/architect-war-system.tour',
      /up to `roundLimit` \(6\)/,
      /up to `roundLimit` \(3\)/],
    // README arm (#1565): the defaults paragraph narrates the same budget in
    // prose. Guard gap opened by the README rescope — the OLD-absent form is the
    // prose shape, `3-round`, not the identifier form the rows above watch.
    ['README.md',
      /a 6-round fix budget \(`run\.roundLimit`\)/,
      /\b3-round\b/i],
  ]
  for (const [rel, newPresent, oldAbsent] of surfaces) {
    const text = readDoc(rel)
    assert.match(text, newPresent, `${rel}: new roundLimit default (6) prose missing`)
    // Strip the out-of-scope sibling knob's mentions before the OLD-absent scan so
    // redteamRoundLimit's own default-3 prose never false-positives the assert.
    const scoped = text.replace(/redteamRoundLimit[^\n]*/g, '')
    assert.doesNotMatch(scoped, oldAbsent, `${rel}: old roundLimit default (3) literal still present`)
  }
})

// Doc-tier pins (0.21.11 re-tier, #2097 root cause: hand-copied tier literals across prose with no
// binding rotted one surface per audit round). Discipline: a prose surface either restates a tier
// value AND appears in DOC_TIER_PINS (extraction + equality against presetConfig()), or it carries a
// pointer to war-config.mjs and appears in DEMIRRORED (a re-introduction ban). The /war-room preset
// bullets are the one prose table of per-preset values and are parsed whole below. Each pin row:
// [file, construct regex, preset, path] — capture 1 = model word, optional capture 2 = effort word.
const DOC_TIER_PINS = [
  ['README.md', /read-only auditor seats \((\w+)\/`(\w+)` by default/, 'balanced', 'snipe'],
  ['README.md', /boundary-heavy seat runs on the high tier, (\w+) by default/, 'balanced', 'auditor.high'],
  ['README.md', /^By default WAR runs (\w+) workers on `(\w+)` effort and/m, 'balanced', 'worker'],
  ['README.md', /^By default WAR runs \w+ workers on `\w+` effort and (\w+) auditors on `(\w+)`/m, 'balanced', 'auditor'],
  ['README.md', /built-in `DEFAULTS`: (\w+) workers on `(\w+)` effort/, 'balanced', 'worker'],
  ['README.md', /built-in `DEFAULTS`: \w+ workers on `default` effort \(base, fix and ace tiers, with the lite tier \(\w+\/`\w+` by default\) running the first worker of a task the Lead stamps lite\), (\w+) auditors on `(\w+)`/, 'balanced', 'auditor'],
  ['README.md', /built-in `DEFAULTS`: \w+ workers on `default` effort \(base, fix and ace tiers, with the lite tier \((\w+)\/`(\w+)` by default\) running the first worker of a task the Lead stamps lite\)/, 'balanced', 'worker.lite'],
  ['README.md', /built-in `DEFAULTS`: (\w+) workers on `(\w+)` effort \(base, fix and ace tiers/, 'balanced', 'worker.ace'],
  // ADR 0050's effort-compensation example names the economy auditor seat.
  ['docs/adr/0050-preset-tiers-order-by-model-capability.md', /for example (\w+) auditors on `(\w+)`\)/, 'economy', 'auditor'],
]
// Run-knob pins: prose that restates a preset's run.* value. Each row: [file, regex with ONE capture
// = the integer, preset, run key]. The redteamRoundLimit doc pins for /war-room live in their own
// test above; these rows cover the economy roundLimit copies and ADR 0050's run sentence.
const RUN_PINS = [
  ['skills/war-room/SKILL.md', /^\s*- \*\*economy\*\* — [^\n]*`roundLimit: (\d+)`/m, 'economy', 'roundLimit'],
  ['README.md', /shortens its fix budget \(`roundLimit: (\d+)`\)/, 'economy', 'roundLimit'],
  ['docs/adr/0050-preset-tiers-order-by-model-capability.md', /`roundLimit: (\d+)`\s+and\s+`redteamRoundLimit: \d+` are pinned/, 'economy', 'roundLimit'],
  ['docs/adr/0050-preset-tiers-order-by-model-capability.md', /`roundLimit: \d+`\s+and\s+`redteamRoundLimit: (\d+)` are pinned/, 'economy', 'redteamRoundLimit'],
  ['skills/war/references/schemas.md', /redteamRoundLimit[^\n]*economy preset (\d+)\)/, 'economy', 'redteamRoundLimit'],
]
test('RUN_PINS: every prose restatement of a preset run.* value equals presetConfig() (extraction + equality)', () => {
  for (const [rel, re, preset, key] of RUN_PINS) {
    const m = readDoc(rel).match(re)
    assert.ok(m, `${rel}: the ${preset} run.${key} construct was not found — re-anchor the pin, do not drop it`)
    assert.equal(Number(m[1]), presetConfig(preset).run[key], `${rel}: ${preset} run.${key} literal ${m[1]} must equal presetConfig('${preset}').run.${key}`)
  }
})
const tierAt = (preset, path) => path.split('.').reduce((o, k) => o[k], presetConfig(preset).agents)

// ADR 0050: presets order by MODEL_RANK on every tier, thorough >= balanced >= economy. Effort is
// deliberately unranked (see the MODEL_RANK comment in war-config.mjs), so only the model is
// compared. The relation is non-strict, so an equal-rank move stays green by design.
// Delete-the-feature: seat economy's auditor on fable, or thorough's on sonnet → red.
// SKILL_SEAT_PATHS: every agents.<skill>.<seat> tier (ADR 0056). The skill block itself is a seat map, not a tier.
const SKILL_SEAT_PATHS = Object.entries(SKILL_SEATS).flatMap(([skill, seats]) => seats.map(seat => `${skill}.${seat}`))
const TIER_PATHS = ['worker', 'worker.lite', 'worker.fix', 'worker.ace', 'auditor', 'auditor.rebuttal', 'auditor.high', 'snipe.low', 'refiner', 'refiner.recovery', 'servitor', 'redteam', 'snipe', 'trial', 'helper', ...SKILL_SEAT_PATHS]
test('TIER_PATHS and BULLET_LABELS enumerate exactly the DEFAULTS.agents keys and the worker sub-tiers (census)', () => {
  // A new agents.<tier> in DEFAULTS, or a new object-valued worker sub-tier, must join both lists.
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v)
  // A skill block (SKILL_SEATS) contributes only its seat paths; every other key is a tier plus its sub-tiers.
  const expected = Object.keys(DEFAULTS.agents).flatMap(k => SKILL_SEATS[k]
    ? Object.keys(DEFAULTS.agents[k]).map(s => `${k}.${s}`)
    : [k, ...Object.keys(DEFAULTS.agents[k]).filter(s => isObj(DEFAULTS.agents[k][s])).map(s => `${k}.${s}`)])
  assert.deepEqual([...TIER_PATHS].sort(), [...expected].sort(), 'TIER_PATHS must cover every DEFAULTS.agents tier exactly once')
  assert.deepEqual([...Object.values(BULLET_LABELS), ...SKILL_SEAT_PATHS].sort(), [...expected].sort(), 'BULLET_LABELS plus the skill seats must map onto every DEFAULTS.agents tier exactly once')
  for (const [skill, seats] of Object.entries(SKILL_SEATS)) {
    assert.deepEqual(Object.keys(DEFAULTS.agents[skill]).sort(), [...seats].sort(), `DEFAULTS.agents.${skill} must default every SKILL_SEATS seat`)
  }
})
test('MODEL_RANK is a permutation of MODELS, its ADR 0050 order sentence matches, and preset model rank is monotone thorough >= balanced >= economy on every tier', () => {
  assert.deepEqual([...MODEL_RANK].sort(), [...MODELS].sort(), 'MODEL_RANK must rank every MODELS member exactly once')
  const adr = readDoc('docs/adr/0050-preset-tiers-order-by-model-capability.md').match(/ascending in capability and cost: ([\w, ]+)\./)
  assert.ok(adr, 'ADR 0050 must state the MODEL_RANK order sentence — re-anchor the pin, do not drop it')
  assert.deepEqual(adr[1].split(',').map(s => s.trim()), MODEL_RANK, 'ADR 0050 order sentence must equal MODEL_RANK')
  const rank = m => MODEL_RANK.indexOf(m)
  for (const path of TIER_PATHS) {
    const [e, b, t] = ['economy', 'balanced', 'thorough'].map(p => tierAt(p, path).model)
    assert.ok(rank(t) >= rank(b), `thorough ${path} (${t}) must rank >= balanced (${b})`)
    assert.ok(rank(b) >= rank(e), `balanced ${path} (${b}) must rank >= economy (${e})`)
  }
  // auditor.low has no default (#2534), so TIER_PATHS cannot hold it: compare the low tier each preset resolves.
  const low = p => { const a = presetConfig(p).agents.auditor; return (a.low || a).model }
  assert.ok(rank(low('thorough')) >= rank(low('balanced')) && rank(low('balanced')) >= rank(low('economy')), 'the resolved auditor low tier is monotone across presets')
  // refiner.provision and refiner.evidence have no default either (#2549, #2550): each resolves to agents.refiner when unset.
  const ref = (p, k) => { const r = presetConfig(p).agents.refiner; return (r[k] || r).model }
  for (const k of ['provision', 'evidence']) {
    assert.ok(rank(ref('thorough', k)) >= rank(ref('balanced', k)) && rank(ref('balanced', k)) >= rank(ref('economy', k)), 'the resolved refiner provision and evidence tiers are monotone across presets')
  }
})

// ADR 0050: every fable seat carries effort 'default' — the session's knob decides fable's effort.
// Delete-the-feature: pin thorough's auditor at fable/'high' → red.
test('every fable seat in every preset carries effort default (ADR 0050)', () => {
  for (const preset of Object.keys(PRESETS)) {
    for (const path of TIER_PATHS) {
      const t = tierAt(preset, path)
      if (t.model === 'fable') assert.equal(t.effort, 'default', `${preset} ${path} seats fable and must carry effort default, got ${t.effort}`)
    }
  }
})

test('DOC_TIER_PINS: every prose restatement of a tier value equals presetConfig() (extraction + equality)', () => {
  assert.ok(DOC_TIER_PINS.length > 0, 'the pin table must not be empty')
  for (const [rel, re, preset, path] of DOC_TIER_PINS) {
    const m = readDoc(rel).match(re)
    assert.ok(m, `${rel}: the ${preset} ${path} construct was not found — re-anchor the pin, do not drop it`)
    const want = tierAt(preset, path)
    assert.equal(m[1], want.model, `${rel}: ${preset} ${path} model word "${m[1]}" must equal presetConfig('${preset}').agents.${path}.model`)
    if (m[2] !== undefined) assert.equal(m[2], want.effort, `${rel}: ${preset} ${path} effort word "${m[2]}" must equal presetConfig('${preset}').agents.${path}.effort`)
  }
})

// /war-room preset bullets: one `- **<preset>** — ...` line per PRESETS key, carrying every tier as a
// `<label> <model>/`<effort>`` token. The parser binds the whole bullet: every label present exactly
// once, no unknown label (the label group is open, so a stray `planner opus/`high`` token reaches the
// census and fails it), every value equal to presetConfig(). A new preset without a bullet, a bullet
// that drops a tier, or a reworded token all red here.
const BULLET_LABELS = { workers: 'worker', 'lite-tier': 'worker.lite', 'fix-tier': 'worker.fix', 'ace-tier': 'worker.ace', auditors: 'auditor', 'rebuttal-tier': 'auditor.rebuttal', 'audit-high-tier': 'auditor.high', 'snipe-low-tier': 'snipe.low', refiner: 'refiner', 'recovery-tier': 'refiner.recovery', servitor: 'servitor', 'red-team': 'redteam', snipe: 'snipe', 'trial-tier': 'trial', 'helper-tier': 'helper' }
// OPTIONAL_BULLET_LABELS: a tier with no DEFAULTS value (auditor.low, #2534; refiner.provision and
// refiner.evidence, #2549, #2550). Its token sits in a preset's bullet exactly when that preset sets the
// tier, and then equals presetConfig().
const OPTIONAL_BULLET_LABELS = { 'audit-low-tier': 'auditor.low', 'provision-tier': 'refiner.provision', 'evidence-tier': 'refiner.evidence' }
const tierSet = (preset, path) => path.split('.').reduce((o, k) => o && o[k], presetConfig(preset).agents) !== undefined
test('/war-room preset bullets: every PRESETS key has a bullet whose tier tokens all equal presetConfig()', () => {
  const text = readDoc('skills/war-room/SKILL.md')
  for (const preset of Object.keys(PRESETS)) {
    const line = text.split('\n').find(l => new RegExp(`^\\s*- \\*\\*${preset}\\*\\* — `).test(l))
    assert.ok(line, `/war-room has no preset bullet for ${preset}`)
    const tokenRe = new RegExp(`\\b([a-z][a-z-]*) (${MODELS.join('|')})/\`(\\w+)\``, 'g')
    const seen = new Map()
    for (const [, label, model, effort] of line.matchAll(tokenRe)) {
      assert.ok(!seen.has(label), `${preset} bullet names ${label} twice`)
      seen.set(label, { model, effort })
    }
    const labels = { ...BULLET_LABELS, ...Object.fromEntries(Object.entries(OPTIONAL_BULLET_LABELS).filter(([, p]) => tierSet(preset, p))) }
    assert.deepEqual([...seen.keys()].sort(), Object.keys(labels).sort(), `${preset} bullet must carry exactly one token per tier label`)
    for (const [label, path] of Object.entries(labels)) {
      const want = tierAt(preset, path)
      assert.deepEqual(seen.get(label), { model: want.model, effort: want.effort }, `${preset} bullet ${label} must equal presetConfig('${preset}').agents.${path}`)
    }
  }
})

// Skill seats (ADR 0056): each preset has a `- **<preset> skill seats** —` /war-room bullet carrying exactly
// one `<skill>-<seat> model/\`effort\`` token per seat, each equal to presetConfig(). Delete-the-feature:
// change one seat in PRESETS or one token in a bullet and this goes red.
test('/war-room skill seats bullets: one per preset, one token per SKILL_SEATS seat, each equal to presetConfig()', () => {
  const lines = readDoc('skills/war-room/SKILL.md').split('\n')
  for (const preset of Object.keys(PRESETS)) {
    const line = lines.find(l => new RegExp(`^\\s*- \\*\\*${preset} skill seats\\*\\* — `).test(l))
    assert.ok(line, `/war-room has no ${preset} skill seats bullet`)
    const seen = new Map()
    for (const [, label, model, effort] of line.matchAll(new RegExp(`\\b([a-z]+-[a-z]+) (${MODELS.join('|')})/\`(\\w+)\``, 'g'))) {
      assert.ok(!seen.has(label), `${preset} skill seats bullet names ${label} twice`)
      seen.set(label, { model, effort })
    }
    assert.deepEqual([...seen.keys()].sort(), SKILL_SEAT_PATHS.map(p => p.replace('.', '-')).sort(), `${preset}: exactly one token per seat`)
    for (const path of SKILL_SEAT_PATHS) {
      const want = tierAt(preset, path)
      assert.deepEqual(seen.get(path.replace('.', '-')), { model: want.model, effort: want.effort }, `${preset} skill seats bullet ${path} must equal presetConfig('${preset}').agents.${path}`)
    }
  }
})

test('agents.auditor.rebuttal: defaulted one model above the auditor in every preset, validated like the other tiers', () => {
  const rank = m => MODEL_RANK.indexOf(m)
  for (const preset of Object.keys(PRESETS)) {
    const a = presetConfig(preset).agents.auditor
    assert.equal(rank(a.rebuttal.model), Math.min(rank(a.model) + 1, MODEL_RANK.length - 1), `${preset} rebuttal model is one above its auditor (${a.model}), capped at the top`)
  }
  assert.equal(validate({ agents: { auditor: { model: 'sonnet', effort: 'xhigh', rebuttal: { model: 'opus', effort: 'default' } } } }).valid, true)
  const bad = validate({ agents: { auditor: { model: 'sonnet', effort: 'xhigh', rebuttal: { model: 'gpt', effort: 'default' } } } })
  assert.equal(bad.valid, false)
  assert.match(bad.errors.join('\n'), /agents\.auditor\.rebuttal\.model/)
})

// Seat tiers (#2534): agents.auditor.high is defaulted and agents.auditor.low is not, so a seat with no
// tier runs the base auditor unless a config sets low. Each preset gives the operator-ruled values.
test('agents.auditor.low/high seat tiers (#2534): preset values, low left to the base, validated like the other tiers', () => {
  const eff = (preset, t) => { const a = presetConfig(preset).agents.auditor; return t === 'low' ? (a.low || { model: a.model, effort: a.effort }) : a.high }
  const want = {
    balanced: { low: { model: 'sonnet', effort: 'high' }, high: { model: 'opus', effort: 'default' } },
    thorough: { low: { model: 'opus', effort: 'default' }, high: { model: 'fable', effort: 'default' } },
    economy: { low: { model: 'sonnet', effort: 'xhigh' }, high: { model: 'opus', effort: 'default' } },
  }
  assert.deepEqual(Object.keys(want).sort(), Object.keys(PRESETS).sort(), 'every preset has a ruled tier pair')
  for (const [preset, w] of Object.entries(want)) for (const t of AUDITOR_TIERS) assert.deepEqual(eff(preset, t), w[t], `${preset} ${t} tier`)
  assert.equal('low' in DEFAULTS.agents.auditor, false, 'low has no default, so the base auditor fills it')
  assert.deepEqual(fillDefaults({ agents: { auditor: { model: 'opus', effort: 'high' } } }).agents.auditor.low, undefined, 'an old config keeps low absent')
  assert.equal(validate({ agents: { auditor: { model: 'sonnet', effort: 'high', low: { model: 'haiku', effort: 'high' } } } }).valid, true)
  for (const t of AUDITOR_TIERS) {
    const bad = validate({ agents: { auditor: { model: 'sonnet', effort: 'high', [t]: { model: 'gpt', effort: 'default' } } } })
    assert.equal(bad.valid, false)
    assert.match(bad.errors.join('\n'), new RegExp(`agents\\.auditor\\.${t}\\.model`))
    assert.match(validate({ agents: { auditor: { [t]: { model: 'opus', effort: 'default', tier: 'x' } } } }).errors.join('\n'), new RegExp(`agents\\.auditor\\.${t}\\.tier is not a known key`))
  }
  assert.equal(validateRoster([{ lens: 'security', tier: 'high' }, { lens: 'simplicity', tier: 'low' }]).valid, true)
  assert.match(validateRoster([{ lens: 'security', tier: 'opus' }]).errors.join('\n'), /roster\[0\]\.tier must be one of low\|high/)
})

// The default config runs no fable audit seat (operator ruling 2026-11-03, #2534 item 23b): every audit tier
// balanced resolves, the step-down rungs included, stays below fable. thorough starts higher by design.
test('balanced (the default config) resolves no audit tier to fable', () => {
  const a = presetConfig('balanced').agents
  for (const [path, t] of [['auditor', a.auditor], ['auditor.rebuttal', a.auditor.rebuttal], ['auditor.high', a.auditor.high], ['auditor.low', a.auditor.low || a.auditor], ['snipe', a.snipe], ['snipe.low', a.snipe.low]]) {
    assert.notEqual(t.model, 'fable', `balanced ${path} must not run fable`)
  }
  assert.deepEqual(presetConfig('balanced').agents.snipe.low, { model: 'sonnet', effort: 'high' })
  assert.deepEqual(presetConfig('economy').agents.snipe.low, { model: 'sonnet', effort: 'high' })
  assert.deepEqual(presetConfig('thorough').agents.snipe.low, { model: 'opus', effort: 'default' })
})

test('agents.<skill> seat maps (ADR 0056): a valid seat validates, an unknown seat, a bad tier or a non-object block is refused', () => {
  assert.equal(validate({ agents: { machine: { drafter: { model: 'opus', effort: 'high' } } } }).valid, true, 'a partial seat map merges over DEFAULTS')
  const unknown = validate({ agents: { survey: { writer: { model: 'opus', effort: 'high' } } } })
  assert.equal(unknown.valid, false)
  assert.match(unknown.errors.join('\n'), /agents\.survey\.writer is not a known seat/)
  const bad = validate({ agents: { lessons: { edit: { model: 'gpt', effort: 'high' } } } })
  assert.equal(bad.valid, false)
  assert.match(bad.errors.join('\n'), /agents\.lessons\.edit\.model/)
  const flat = validate({ agents: { machine: 'opus' } })
  assert.equal(flat.valid, false)
  assert.match(flat.errors.join('\n'), /agents\.machine must be an object of seats/)
})

// Re-introduction ban: these constructs were de-mirrored to pointers in 0.21.11. A model word inside
// any of them means a restatement came back without a pin — add a DOC_TIER_PINS row or restore the
// pointer. Each row: [file, region regex]; the region must match (a vanished construct is a rot signal too).
const DEMIRRORED = [
  ['README.md', /^\| Worker \| Polecat \|[^\n]*$/m],
  ['README.md', /^\| Auditor \|[^\n]*$/m],
  ['README.md', /^\| Servitor \|[^\n]*$/m],
  ['README.md', /^\| Refinery \(merge queue\) \|[^\n]*$/m],
  ['README.md', /^\*\*Seats\*\* spawn in parallel[^\n]*$/m],
  ['README.md', /^The three presets move the whole profile at once[^\n]*$/m],
  ['skills/war/references/gastown-design-params.md', /^\| Polecat \|[^\n]*$/m],
  ['skills/war/references/gastown-design-params.md', /^\| Nun \(Refinery audit gate\) \|[^\n]*$/m],
  ['skills/war/references/gastown-design-params.md', /^\| Refinery \|[^\n]*$/m],
  ['skills/war/references/gastown-design-params.md', /^\| bd remember \|[^\n]*$/m],
  ['skills/war/references/design.md', /^- \*\*Workers\*\* = worktree-isolated[^\n]*$/m],
  ['skills/war/references/design.md', /^Per-role models are the `war-config\.mjs` DEFAULTS[^\n]*$/m],
  ['skills/war/references/design.md', /^- \*\*New role — `war-servitor`\*\*[^\n]*$/m],
  ['GLOSSARY.md', /tier ladder `agents\.snipe`[^\n]*$/m],
  ['GLOSSARY.md', /\*\*Lite worker tier\*\*:\n[\s\S]*?\n_Avoid_/],
  ['GLOSSARY.md', /\*\*Fix bump\*\*:\n[\s\S]*?\n_Avoid_/],
  ['skills/war/SKILL.md', /^- Models\/effort come from the resolved run config[^\n]*$/m],
  ['skills/war/SKILL.md', /runs on the \*\*lite\*\* tier \([^\n]*$/m],
  ['skills/snipe/SKILL.md', /resolved from the WAR config ladder \([^\n]*$/m],
  ['skills/war/references/schemas.md', /^\s*redteam\?: \{ model, effort \},[^\n]*$/m],
  ['skills/war/references/schemas.md', /^\s*trial\?: \{ model, effort \},[^\n]*$/m],
  ['skills/war/references/schemas.md', /^\s*snipe\?: \{ model, effort \} \},[^\n]*$/m],
  ['skills/war/references/schemas.md', /^\s*\/\/\s+agents\.worker\.lite \{ model, effort \}[^\n]*$/m],
  ['skills/war/references/schemas.md', /^\s*\/\/\s+agents\.worker\.fix\s+\{ model, effort \}[^\n]*$/m],
  ['skills/war-room/SKILL.md', /^\s*- `agents\.worker\.lite` \([^\n]*$/m],
  ['skills/war-room/SKILL.md', /^\s*- `agents\.worker\.fix` \([^\n]*$/m],
  ['skills/war-room/SKILL.md', /\*\*every preset sets it\*\* \([^\n]*$/m],
  ['skills/war-room/SKILL.md', /Not a phase role; preset-populated \([^\n]*$/m],
  ['skills/war-room/SKILL.md', /^\s*- `agents\.trial\.model` \/ `agents\.trial\.effort`[^\n]*$/m],
  // ADR 0050's economy paragraph describes the preset by MODEL_RANK relation and pointer, never by value.
  ['docs/adr/0050-preset-tiers-order-by-model-capability.md', /\*\*`economy` means cheaper models[\s\S]*?inherit `DEFAULTS`\./],
]
test('DEMIRRORED: de-mirrored constructs carry a pointer, never a model or effort literal', () => {
  const modelWord = new RegExp(`\\b(${MODELS.join('|')})\\b`)
  // An effort value is a tier value too: the retired README preset sentence carried "lifts ... to `max`
  // effort". Effort words are banned in their backticked form (the shape every restatement used).
  const effortWord = new RegExp(`\`(${EFFORTS.join('|')})\``)
  for (const [rel, re] of DEMIRRORED) {
    const m = readDoc(rel).match(re)
    assert.ok(m, `${rel}: de-mirrored construct ${re} not found — re-anchor the ban, do not drop it`)
    assert.doesNotMatch(m[0], modelWord, `${rel}: construct ${re} restates a model literal — add a DOC_TIER_PINS row or restore the pointer`)
    assert.doesNotMatch(m[0], effortWord, `${rel}: construct ${re} restates an effort literal — add a DOC_TIER_PINS row or restore the pointer`)
  }
})

// Drift-guard: each agents/war-<role>.md frontmatter `model:` must equal the
// corresponding DEFAULTS.agents.<role>.model, so an agent file's spawned model can
// never silently disagree with the config authority (the doc-rot this fixed: a worker
// frontmatter model that disagreed with DEFAULTS for a whole release window).
test('drift-guard: agents/war-<role>.md frontmatter model matches DEFAULTS.agents.<role>.model', () => {
  for (const role of ['worker', 'auditor', 'refiner', 'servitor']) {
    const text = readDoc(`agents/war-${role}.md`)
    // Isolate the leading YAML frontmatter block (between the first two --- fences)
    // so a stray `model:` in prose can't satisfy the match.
    const fm = text.match(/^---\n([\s\S]*?)\n---/)
    assert.ok(fm, `agents/war-${role}.md must open with a --- frontmatter block`)
    const modelLine = fm[1].match(/^model:\s*(\S+)\s*$/m)
    assert.ok(modelLine, `agents/war-${role}.md frontmatter must declare a model:`)
    assert.equal(modelLine[1], DEFAULTS.agents[role].model,
      `agents/war-${role}.md frontmatter model "${modelLine[1]}" must equal DEFAULTS.agents.${role}.model "${DEFAULTS.agents[role].model}"`)
  }
})

// ---------------------------------------------------------------------------
// resolveGate (F12): self-discovering multi-runner gate
// ---------------------------------------------------------------------------

test('resolveGate: WAR repository gate already covers shell discovery and is not composed twice', () => {
  const gate = 'node skills/war/assets/repo-gate.mjs'
  const config = JSON.parse(readFileSync(join(REPO_ROOT, '.claude/war/config.json'), 'utf8'))
  assert.equal(config.overrides.gate, gate)
  assert.equal(resolveGate(gate), gate)
  assert.equal(resolveGate(resolveGate(gate)), gate)
  assert.ok(resolveGate('echo ' + gate).includes('*.test.sh'), 'a mention of the runner is not execution')
})

test('resolveGate: with a declared gate — starts with declared gate', () => {
  const result = resolveGate('node --test x')
  assert.ok(result.startsWith('node --test x'), `expected result to start with declared gate, got: ${result}`)
})

test('resolveGate: with a declared gate — &&-chains declared-then-discovery', () => {
  const result = resolveGate('node --test x')
  // The declared gate must come before the find-based discovery via &&
  const andIdx = result.indexOf('&&')
  assert.ok(andIdx > 0, `expected && to appear after declared gate, got: ${result}`)
  assert.ok(result.slice(0, andIdx).includes('node --test x'), `declared gate must precede &&, got: ${result}`)
})

test('resolveGate: with a declared gate — contains find for *.test.sh with node_modules prune', () => {
  const result = resolveGate('node --test x')
  assert.ok(result.includes('*.test.sh'), `expected *.test.sh in result, got: ${result}`)
  assert.ok(result.includes("-not -path '*/node_modules/*'"), `expected -not -path '*/node_modules/*' prune, got: ${result}`)
})

test('resolveGate: with a declared gate — contains find for *.test.sh with .git prune', () => {
  const result = resolveGate('node --test x')
  assert.ok(result.includes("-not -path '*/.git/*'"), `expected -not -path '*/.git/*' prune, got: ${result}`)
})

test('resolveGate: with a declared gate — contains find for *.test.sh with .claude prune (skips ~100 stale worktree suites)', () => {
  // The .claude/ exclusion keeps a repo-root gate run from executing the stale duplicate
  // *.test.sh suites under .claude/worktrees/ (WAR's own task worktrees). Mirrored by
  // assert-test-in-diff.sh's match_default arm (ADR 0006 floor/gate alignment).
  const result = resolveGate('node --test x')
  assert.ok(result.includes("-not -path '*/.claude/*'"), `expected -not -path '*/.claude/*' prune, got: ${result}`)
})

test('resolveGate: with a declared gate — runs each suite as bash "$f" with || exit 1', () => {
  const result = resolveGate('node --test x')
  assert.ok(result.includes('bash "$f"'), `expected bash "$f" in result, got: ${result}`)
  assert.ok(result.includes('|| exit 1'), `expected || exit 1 in result, got: ${result}`)
})

test('resolveGate: empty string — yields discovery clause alone (no leading &&)', () => {
  const result = resolveGate('')
  assert.ok(!result.startsWith('&&'), `result must not start with &&, got: ${result}`)
  // Must still discover bash suites
  assert.ok(result.includes('*.test.sh'), `expected *.test.sh in result, got: ${result}`)
  assert.ok(result.includes('bash "$f"'), `expected bash "$f" in result, got: ${result}`)
})

test('resolveGate: null — yields discovery clause alone (no leading &&)', () => {
  const result = resolveGate(null)
  assert.ok(!result.startsWith('&&'), `result must not start with &&, got: ${result}`)
  // Must still discover bash suites
  assert.ok(result.includes('*.test.sh'), `expected *.test.sh in result, got: ${result}`)
  assert.ok(result.includes('bash "$f"'), `expected bash "$f" in result, got: ${result}`)
})

test('resolveGate: includes printf banner for each suite', () => {
  const result = resolveGate('node --test x')
  assert.ok(result.includes('printf'), `expected printf banner in result, got: ${result}`)
  assert.ok(result.includes('gate(bash)'), `expected gate(bash) label in result, got: ${result}`)
  // Producer pin (D6, #1343-5): the full banner shape — exact label literal, %s path interpolation,
  // and the "$f" argument — so bare printf/gate(bash) substring survival can no longer mask an
  // emptied banner (the premise the gate-audit HARD provably-unrun arm rests on).
  assert.ok(result.includes('== gate(bash): '), `expected the '== gate(bash): ' banner label literal in result, got: ${result}`)
  assert.ok(result.includes('%s'), `expected %s per-file path interpolation in the banner, got: ${result}`)
  assert.ok(result.includes('"$f"'), `expected "$f" path argument in result, got: ${result}`)
  // Adjacency pin: "$f" must be the banner printf's OWN argument (format-string closing quote
  // followed by "$f"), not merely satisfied by the later `bash "$f"` invocation.
  assert.ok(result.includes(`==\\n' "$f"`), `expected the banner format string to be fed "$f" as its printf argument, got: ${result}`)
})

// Idempotence trio (ADR 0036): the engine now composes plan.gate AND the Lead still pre-resolves via
// --resolve-gate, so resolveGate MUST be idempotent — composing an already-composed gate is a no-op.
// The pre-composed inputs are built from resolveGate's OWN output, never a hardcoded composed string,
// so a partial move of the detector/composer token pairing would red these.
test('resolveGate: idempotent — an already-composed gate (built from resolveGate output) is returned BYTE-UNCHANGED', () => {
  const composed = resolveGate('node --test x')      // pre-composed input from resolveGate's own output
  assert.equal(resolveGate(composed), composed,
    'a gate already carrying the discovery clause is returned unchanged (no second discovery loop appended)')
})

test('resolveGate: idempotent — resolveGate(resolveGate(g)) === resolveGate(g) for a plain gate', () => {
  const g = 'make gate'
  assert.equal(resolveGate(resolveGate(g)), resolveGate(g),
    'double composition equals single composition (idempotence)')
})

test('resolveGate: idempotent — empty/null still yields the discovery-only clause, itself idempotent', () => {
  const disco = resolveGate(null)
  assert.equal(resolveGate(''), disco, 'empty and null both yield the same discovery-only clause (unchanged)')
  assert.ok(!disco.startsWith('&&') && disco.includes('*.test.sh') && disco.includes('bash "$f"'),
    'the discovery-only clause has no leading && and still discovers/runs bash suites')
  assert.equal(resolveGate(disco), disco,
    'the discovery-only clause is itself idempotent under re-composition (it already carries the token)')
})

// ---------------------------------------------------------------------------
// CLI usage string — pinned to the implemented verb set
// ---------------------------------------------------------------------------
// The usage line must document every mode the CLI actually handles, including
// --resolve-gate (the Lead calls `war-config.mjs --resolve-gate <base>` to get
// the self-discovering gate string). Runs the live `--help` output so a usage
// line that drifts from the implemented flag handlers goes red.
test('CLI --help usage documents the implemented verb set (incl --resolve-gate)', () => {
  const usage = execFileSync('node', [join(__dir, 'war-config.mjs'), '--help'], { encoding: 'utf8' })
  for (const verb of ['--preset', '<path>', '--stdin', '--resolve-gate', '--fill-defaults']) {
    assert.ok(usage.includes(verb), `usage line must document ${verb}; got: ${usage.trim()}`)
  }
})

// (guard) Symlink-invocation regression: running the CLI through a symlink must still fire main()
// (fail loud), never silently exit 0. RED against the pre-normalization guard
// (`fileURLToPath(import.meta.url) === process.argv[1]`): the loader realpaths the main module but
// argv[1] keeps the symlink, so bare-equality is false and main() never runs. war-config's no-args
// path writes its usage line to STDOUT (exit 1), so the assertion targets stdout, not stderr.
test('CLI symlinked invocation still runs main() — usage on stdout, non-zero exit', () => {
  const link = join(mkdtempSync(join(tmpdir(), 'war-config-symlink-')), 'link.mjs')
  symlinkSync(join(__dir, 'war-config.mjs'), link)
  let status, stdout
  try {
    execFileSync(process.execPath, [link], { encoding: 'utf8' })
    status = 0
  } catch (err) {
    status = err.status
    stdout = err.stdout || ''
  }
  assert.notEqual(status, 0, 'symlinked invocation must exit non-zero (no-args usage path)')
  assert.match(stdout, /usage: war-config\.mjs/, `usage line must reach stdout; got: ${stdout}`)
})

test('drift-guard: inline HARD_ESCALATION_REASONS in workflow-template.js matches canonical export in land-decision.mjs (#36)', () => {
  // workflow-template.js cannot import ES modules so it duplicates the constant inline.
  // This test pins that inline literal to the canonical export in land-decision.mjs.
  // dep-failed was the Task 1 (F02) foundation; land_stale pre-existed; Task 4 (F04/R3) added gate-evidence.
  // L1 (unify): 'unrunnable-deps' is now in land-decision.mjs too — the inline literal and the
  // canonical export are IDENTICAL (exact equality, no scheduler-local divergence).
  // M2: 'no-test' added to both mirrors. Container-packaging: 'unpackaged' added to both mirrors.
  // Precision-chain Task 2.3: 'done-unmet' added to both mirrors.
  // Engine-and-audit-verdict-integrity D6 (ADR 0005): 'budget-uncited' added to both mirrors — the
  // routedMr-normalized Budget-Raise floor route escalates under its own name at every per-task merge-task dispatch site.
  // Late-defects Task 3.1 (D20, PIN-20): 'late-defect' added to both mirrors — the late-fix pass cap hold.
  //
  // The template has:
  //   const HARD_ESCALATION_REASONS = ['escalate', 'audit-blocked', 'conflict', 'land_stale', 'dep-failed', 'gate-evidence', 'unrunnable-deps', 'no-test', 'unpackaged', 'done-unmet', 'budget-uncited', 'late-defect']
  const match = templateText.match(/const\s+HARD_ESCALATION_REASONS\s*=\s*(\[[^\]]+\])/)
  assert.ok(match, 'HARD_ESCALATION_REASONS not found in workflow-template.js')
  // Normalize single-quoted strings to double-quoted for JSON.parse.
  const normalized = match[1].replace(/'/g, '"')
  const parsed = JSON.parse(normalized)
  // EXACT EQUALITY: the inline literal must equal the canonical export, member-for-member (order-insensitive).
  assert.deepEqual([...parsed].sort(), [...HARD_ESCALATION_REASONS].sort(),
    'inline HARD_ESCALATION_REASONS must equal the canonical export exactly (no divergence)')
  assert.ok(HARD_ESCALATION_REASONS.includes('unrunnable-deps'), 'unrunnable-deps must be in canonical HARD_ESCALATION_REASONS (L1 unify)')
  assert.ok(HARD_ESCALATION_REASONS.includes('dep-failed'), 'dep-failed must be in HARD_ESCALATION_REASONS (F02 foundation)')
  assert.ok(HARD_ESCALATION_REASONS.includes('no-test'), 'no-test must be in canonical HARD_ESCALATION_REASONS (M2)')
  assert.ok(HARD_ESCALATION_REASONS.includes('unpackaged'), 'unpackaged must be in canonical HARD_ESCALATION_REASONS (container-packaging floor)')
  assert.ok(HARD_ESCALATION_REASONS.includes('budget-uncited'), 'budget-uncited must be in canonical HARD_ESCALATION_REASONS (Budget-Raise floor, D6)')
  assert.ok(HARD_ESCALATION_REASONS.includes('late-defect'), 'late-defect must be in canonical HARD_ESCALATION_REASONS (the late-fix pass cap hold, late-defects D20)')
})

// ---------------------------------------------------------------------------
// Task 2 — Coverage meta-test + doc contracts (F12)
// ---------------------------------------------------------------------------

// --- Coverage meta-test (D5): all *.test.sh are reachable by resolveGate discovery ---

test('coverage meta-test: all *.test.sh files in the repo are not under pruned paths (node_modules, .git)', () => {
  // Walk the repo to find every *.test.sh (pruning node_modules and .git as resolveGate does).
  const found = walkFiles(REPO_ROOT, name => name.endsWith('.test.sh'))
  // There must be at least the four known suites — count-or-set assertion, NOT hardcoded 3.
  // We know there are currently four; this fails if any new one gets silently orphaned OR
  // if one of the expected four disappears (guard in both directions).
  const EXPECTED_SUITES = [
    'hooks/validate-worktree-scope.test.sh',
    'hooks/clean-surface-war-worktree.test.sh',
    'skills/war/assets/provision-worktrees.core.test.sh',
    'skills/war/assets/refinery-surface.test.sh',
  ].map(p => join(REPO_ROOT, p))

  for (const expected of EXPECTED_SUITES) {
    assert.ok(
      found.includes(expected),
      `Expected *.test.sh suite not found by repo walk (would be silently orphaned by resolveGate): ${expected}`
    )
  }
  // The discovered count must be >= 4 — a new suite appearing means it IS discovered (no orphan possible)
  // because the walk uses the same pruning as resolveGate (node_modules + .git).
  assert.ok(found.length >= 4, `Expected at least 4 *.test.sh suites, found ${found.length}: ${found.join(', ')}`)
})

test('coverage meta-test: none of the *.test.sh files sit under a pruned path', () => {
  // Confirm the suites are NOT under node_modules or .git — i.e. the find command will reach them.
  const found = walkFiles(REPO_ROOT, name => name.endsWith('.test.sh'))
  for (const p of found) {
    const rel = relative(REPO_ROOT, p)
    assert.ok(!rel.includes('node_modules'), `*.test.sh inside node_modules would be pruned: ${rel}`)
    assert.ok(!rel.startsWith('.git/'), `*.test.sh inside .git would be pruned: ${rel}`)
  }
})

test('coverage meta-test: resolveGate discovery clause covers the repo (find + node_modules + .git prunes match the walk)', () => {
  // The resolveGate discovery string is: find . -type f -name '*.test.sh' -not -path '*/node_modules/*' -not -path '*/.git/*' | sort
  // Our walkFiles uses the same pruning. This test asserts that the discovery pattern's
  // pruning is logically identical to the walk — by checking the command text.
  const cmd = resolveGate('node --test x')
  assert.ok(cmd.includes('-not -path \'*/node_modules/*\''), `expected -not -path '*/node_modules/*' prune, got: ${cmd}`)
  assert.ok(cmd.includes('-not -path \'*/.git/*\''), `expected -not -path '*/.git/*' prune, got: ${cmd}`)
  assert.ok(cmd.includes("name '*.test.sh'"), `expected name '*.test.sh' find pattern, got: ${cmd}`)
})

// --- Node-test breadth assertion (resolves Open decision #1) ---

test('node-test breadth: all *.test.mjs files in the repo are under skills/ (reachable by skills/**/*.test.mjs glob)', () => {
  // The declared gate uses `node --test 'skills/**/*.test.mjs'` which only reaches skills/.
  // Assert that every *.test.mjs file in the repo (excluding pruned paths) is under skills/.
  // Any file outside skills/ would be silently orphaned by the declared node glob.
  const found = walkFiles(REPO_ROOT, name => name.endsWith('.test.mjs'))
  const outsideSkills = found.filter(p => {
    const rel = relative(REPO_ROOT, p)
    return !rel.startsWith('skills/')
  })
  assert.deepEqual(
    outsideSkills,
    [],
    `These *.test.mjs files are outside skills/ and would be silently orphaned by 'node --test skills/**/*.test.mjs':\n${outsideSkills.map(p => '  ' + relative(REPO_ROOT, p)).join('\n')}`
  )
})

test('node-test breadth: skills/ contains at least the expected set of *.test.mjs suites', () => {
  // Sanity check that we actually found the known suites (guards against an accidentally empty walk).
  const found = walkFiles(REPO_ROOT, name => name.endsWith('.test.mjs'))
  const inSkills = found.filter(p => relative(REPO_ROOT, p).startsWith('skills/'))
  const EXPECTED_MJES = [
    'skills/_shared/provision.test.mjs',
    'skills/war/assets/land-decision.test.mjs',
    'skills/war/assets/war-config.test.mjs',
    // The workflow-template tests are split into topic files sharing workflow-template.test-harness.mjs
    // (not a *.test.mjs file). Each part is listed: a lost or renamed part file drops its tests silently.
    'skills/war/assets/workflow-template.engine-1.test.mjs',
    'skills/war/assets/workflow-template.engine-2.test.mjs',
    'skills/war/assets/workflow-template.flame-1.test.mjs',
    'skills/war/assets/workflow-template.flame-2.test.mjs',
    'skills/war/assets/workflow-template.frozen-1.test.mjs',
    'skills/war/assets/workflow-template.git-1.test.mjs',
    'skills/war/assets/workflow-template.git-2.test.mjs',
    'skills/war/assets/workflow-template.git-3.test.mjs',
    'skills/war/assets/workflow-template.git-4.test.mjs',
    'skills/war/assets/workflow-template.git-5.test.mjs',
    'skills/war/assets/workflow-template.git-6.test.mjs',
    'skills/war/assets/workflow-template.late-defect-1.test.mjs',
    'skills/war/assets/workflow-template.late-defect-2.test.mjs',
    'skills/war/assets/workflow-template.late-defect-3.test.mjs',
    'skills/war/assets/workflow-template.late-defect-4.test.mjs',
    'skills/war/assets/workflow-template.late-defect-5.test.mjs',
    'skills/war/assets/workflow-template.prompt-size-1.test.mjs',
    'skills/war/assets/workflow-template.recovery.test.mjs',
    'skills/war/assets/workflow-template.routing-1.test.mjs',
    'skills/war/assets/workflow-template.steering-1.test.mjs',
    'skills/war/assets/workflow-template.steering-2.test.mjs',
    'skills/war/assets/workflow-template.submodule-1.test.mjs',
    'skills/war/assets/workflow-template.submodule-2.test.mjs',
    'skills/war/assets/workflow-template.submodule-3.test.mjs',
  ].map(p => join(REPO_ROOT, p))
  for (const expected of EXPECTED_MJES) {
    assert.ok(
      inSkills.includes(expected),
      `Expected *.test.mjs not found under skills/: ${expected}`
    )
  }
})

// --- Doc-contract assertions ---

test('doc-contract: SKILL.md mentions --resolve-gate for the gate step', () => {
  const text = readDoc('skills/war/SKILL.md')
  assert.ok(
    text.includes('--resolve-gate'),
    'SKILL.md must mention --resolve-gate in the gate detection step (contract: Lead resolves gate via war-config.mjs --resolve-gate)'
  )
})

test('doc-contract: war-refiner.md states the gate runs all runners / is a resolved command', () => {
  const text = readDoc('agents/war-refiner.md')
  // The refiner doc must describe the gate as running all runners (multi-runner awareness).
  const hasAllRunners = text.includes('all runner') || text.includes('resolved gate') || text.includes('all runners')
  assert.ok(
    hasAllRunners,
    'war-refiner.md must state the gate is a resolved command running all runners (see F12 contract)'
  )
})

test('doc-contract: schemas.md describes overrides.gate as the declared base (not the resolved string)', () => {
  const text = readDoc('skills/war/references/schemas.md')
  // schemas.md must clarify that overrides.gate is the declared base and resolveGate still appends discovery.
  const mentionsGateBase = text.includes('declared base') || text.includes('declared gate') || text.includes('self-discovering')
  assert.ok(
    mentionsGateBase,
    'schemas.md must clarify that overrides.gate is the declared base and the resolved gate is self-discovering (F12 open decision #2)'
  )
})

// --- Learnings read-path doc contracts (T2, #534) ---
// Each grep is SCOPED to the clause it guards (by slicing the sentence that owns the token)
// so removing that specific clause's --repo/pointer duty makes THIS test — not another — go red.

test('doc-contract: SKILL.md prefetch clause passes --repo (read-path wiring, #534)', () => {
  const text = readDoc('skills/war/SKILL.md')
  // The prefetch invocation is the batched `query --queries <file>` line. Slice the sentence
  // that owns it and assert --repo lives inside — so dropping --repo from the prefetch (only)
  // fails here even though the Gate 2 render clause also carries --repo.
  const marker = 'query --queries <file>'
  const idx = text.indexOf(marker)
  assert.ok(idx >= 0, 'SKILL.md must retain the batched `query --queries <file>` prefetch invocation')
  // Bound the clause to the end of its Markdown paragraph (blank line).
  const clauseEnd = text.indexOf('\n\n', idx)
  const clause = text.slice(idx, clauseEnd === -1 ? undefined : clauseEnd)
  assert.ok(
    clause.includes('--repo'),
    'SKILL.md prefetch clause (`query --queries`) must pass `--repo <resolved repo root>` so prefetch reads the repo root (#534)'
  )
})

test('doc-contract: SKILL.md Gate 2 render-index passes --local AND --repo (read-path wiring, #534)', () => {
  const text = readDoc('skills/war/SKILL.md')
  // The Gate 2 render is the render-index that "regenerates the local MEMORY.md projection".
  // --local is required (the CLI fails loud rather than guess <cwd>/memory) and --repo keeps
  // a repo-adopted store's [repo] rows on re-render (#534).
  const marker = 'render-index --local <local root> --repo'
  assert.ok(
    text.includes(marker),
    'SKILL.md Gate 2 publication must run `render-index --local <local root> --repo <resolved repo root>` — --local so the projection lands in the project store, --repo so [repo] rows survive re-render (#534)'
  )
})

test('doc-contract: the Gate 2 learnings-publication.md step has the append-if-absent CLAUDE.md pointer duty (#534)', () => {
  // #2635 moved the duty, with the ratified line, from SKILL.md into its Gate 2 eviction file.
  const text = readDoc('skills/war/references/learnings-publication.md')
  // The pointer duty: append (if absent) the ratified pointer line to the target repo's CLAUDE.md,
  // in the same docs(learnings) commit. Guard the duty prose AND the ratified line's unique phrase.
  assert.ok(
    text.includes('CLAUDE.md') && text.includes('append'),
    'learnings-publication.md must state the append-if-absent CLAUDE.md pointer duty of the Gate 2 publication step (#534)'
  )
  assert.ok(
    text.includes('Durable engineering lessons live in'),
    'learnings-publication.md must carry the ratified CLAUDE.md pointer line verbatim (`Durable engineering lessons live in …`) (#534)'
  )
})

// Pointer byte-identity (#656, D4): the ratified "Durable engineering lessons live" pointer line is
// duplicated across three canonical surfaces (CLAUDE.md, the /war learnings-publication.md reference,
// moved from SKILL.md at #2635, and the lessons-learned migration reference). CLAUDE.md calls it "ratified and byte-identical across surfaces — never reword it", but the
// #534 duty test above only asserts PRESENCE — a reworded copy on one surface still passes it
// (`gate-can-assert-mirrored-clause-presence-without-asserting-byte-identity`). This binds all three to
// each other byte-for-byte. Scope is these three surfaces ONLY — never a changelog/release-blurb, whose
// quoting of old wording must not trip the guard (`release-blurb-describing-a-rename-trips-the-renames-
// own-absence-guard`). The blockquote/indentation PREFIX legitimately differs per surface, so extraction
// starts at the 📚 lead marker (the first byte of the ratified content). The #534 duty test is orthogonal
// and stays.
test('pointer byte-identity: the ratified pointer line is byte-identical across the three canonical surfaces (#656, D4)', () => {
  const ANCHOR = 'Durable engineering lessons live'
  const LEAD = '📚'
  // #2635: the /war copy of the line moved from skills/war/SKILL.md into learnings-publication.md.
  const SURFACES = ['CLAUDE.md', 'skills/war/references/learnings-publication.md', 'skills/lessons-learned/references/migration.md']
  const extractPointer = relPath => {
    const text = readDoc(relPath)
    const anchorIdx = text.indexOf(ANCHOR)
    assert.ok(anchorIdx >= 0, `${relPath} must carry the ratified pointer line (anchor "${ANCHOR}")`)
    // Isolate the single line owning the anchor, then slice from the 📚 lead marker so each surface's
    // legitimately-different blockquote/indentation prefix is excluded from the byte comparison.
    const lineStart = text.lastIndexOf('\n', anchorIdx) + 1
    const nlIdx = text.indexOf('\n', anchorIdx)
    const line = text.slice(lineStart, nlIdx === -1 ? undefined : nlIdx)
    const leadIdx = line.indexOf(LEAD)
    assert.ok(leadIdx >= 0, `${relPath} pointer line must retain the ${LEAD} lead marker`)
    return line.slice(leadIdx)
  }
  const [canonical, ...rest] = SURFACES.map(extractPointer)
  rest.forEach((pointer, i) => {
    assert.equal(pointer, canonical,
      `${SURFACES[i + 1]} pointer line must be byte-identical to ${SURFACES[0]} — the ratified pointer ` +
      `line is byte-identical across surfaces; reword it on all three canonical surfaces or none`)
  })
})

// ---------------------------------------------------------------------------
// Servitor learnings write path doc contracts (#584, End-state 6)
// Token-anchored + case-tolerant (`prompt-only-clause-grep-guard-must-tolerate-sentence-case`);
// the three existing Gate-2 locks above (render-index --local AND --repo, the pointer duty,
// prefetch --repo) stay green. Since #2635 the pointer-duty lock reads learnings-publication.md.
// ---------------------------------------------------------------------------

// Slice Setup step 4 (the "two memory roots" item) from its anchor to the seed-render sub-bullet.
function setupTwoRootsSection() {
  const text = readDoc('skills/war/SKILL.md')
  const start = text.indexOf('Resolve the **two memory roots**')
  assert.ok(start >= 0, 'SKILL.md must retain the Setup "two memory roots" step')
  const end = text.indexOf('Setup seed render', start)
  return text.slice(start, end === -1 ? undefined : end)
}

// Slice the Gate-2 publication step from its anchor to the next top-level heading, then append
// the promotion steps and pointer duty that #2635 moved out of it into learnings-publication.md,
// so each pin below reads its token where the token now lives.
function gate2Section() {
  const text = readDoc('skills/war/SKILL.md')
  const start = text.indexOf('**Post-servitor publication (Gate 2')
  assert.ok(start >= 0, 'SKILL.md must retain the Gate 2 post-servitor publication step')
  const end = text.indexOf('\n## ', start)
  const evicted = readDoc('skills/war/references/learnings-publication.md')
  const body = evicted.indexOf('\n## Promotion steps')
  assert.ok(body >= 0, 'learnings-publication.md must retain its `## Promotion steps` section')
  return text.slice(start, end === -1 ? undefined : end) + '\n' + evicted.slice(body)
}

test('doc-contract: SKILL.md Setup step 4 threads memoryLocalRoot and names the memory-probe omission producer (#584)', () => {
  const section = setupTwoRootsSection()
  const lc = section.toLowerCase()
  assert.ok(section.includes('memoryLocalRoot'), 'Setup step 4 must thread `memoryLocalRoot` (the servitor\'s only writable path)')
  assert.ok(
    lc.includes('memory probe') && (lc.includes('omit') || lc.includes('omission')),
    'Setup step 4 must name the memory-probe failure as the producer that omits memoryLocalRoot (Wrap-up self-skips)'
  )
})

// Directory-scan census for the three enumerated OLD-absent lists below (#2089). A new
// skills/war/references/ file must join each list or sit in REFERENCES_NOT_SCANNED with a reason,
// or every census reds. Members outside skills/war/references (SKILL.md, GLOSSARY.md, CONTEXT.md,
// ADR files) stay hand-listed and sit outside the census. A file both listed and in the table is
// scanned: the list wins.
const REFERENCES_DIR = 'skills/war/references'
const REFERENCES_NOT_SCANNED = {
  // Agent-card evictions: their prose moved from agents/*.md, never from skills/war/SKILL.md.
  'auditor-teach.md': 'verbatim eviction from agents/war-auditor.md, not a SKILL.md eviction destination',
  'disposition-eligibility.md': 'verbatim eviction from agents/war-auditor.md, not a SKILL.md eviction destination',
  'finding-class.md': 'born cold plus an agents/war-auditor.md eviction, not a SKILL.md eviction destination',
  'gate-audit-checklist.md': 'verbatim eviction from agents/war-auditor.md, not a SKILL.md eviction destination',
  'pin-transfer.md': 'verbatim eviction from agents/war-auditor.md, not a SKILL.md eviction destination',
  'budget-raise-floor.md': 'refiner floor prose and agents/war-refiner.md evictions, not a SKILL.md eviction destination',
  'file-followups.md': 'eviction from agents/war-refiner.md, not a SKILL.md eviction destination',
  'gate-failure-classification.md': 'eviction from agents/war-refiner.md, not a SKILL.md eviction destination',
  'merge-provenance.md': 'eviction from agents/war-refiner.md, not a SKILL.md eviction destination',
  'refiner-recovery.md': 'verbatim evictions from agents/war-refiner.md, not a SKILL.md eviction destination',
  'worker-servitor-edges.md': 'verbatim evictions from agents/war-worker.md and agents/war-servitor.md, not a SKILL.md eviction destination',
  // Seat doctrine that rides dispatched prompts: born in references/, no SKILL.md block moved in.
  'backward-chain-audit.md': 'auditor backward-chain doctrine, born cold, no moved SKILL.md block',
  'backward-chain-examples.md': 'backward-chain examples bank, born cold, no moved SKILL.md block',
  'backward-chain-fix.md': 'fixer backward-chain doctrine, born cold, no moved SKILL.md block',
  'backward-chain-worker.md': 'worker backward-chain doctrine, born cold, no moved SKILL.md block',
  'flame-graph.md': 'flame graph rules for the worker and the performance auditor, born cold, no moved SKILL.md block',
  'fix-round-doctrine.md': 'fixer rules canonical home (#2097), born cold, no moved SKILL.md block',
  // Lead doctrine born cold behind a SKILL.md trigger pointer: no moved SKILL.md block lives there.
  'artifact-evidence-lead.md': 'Lead REA evidence procedure, born cold (#2388), no moved SKILL.md block',
  'launch-identity.md': 'Lead runId mint procedure, born cold, no moved SKILL.md block',
  'late-defects.md': 'Lead late-defect doctrine (plan 2026-11-04 Task 6.2), no moved SKILL.md block, its ## Moved from CONTEXT.md section is a CONTEXT.md eviction',
  'late-fix-pass.md': 'late-fix pass doctrine, born cold (#2621), no moved SKILL.md block',
  'steering.md': 'Lead steps while a phase runs (plan 2026-12-30 Task 6.1), born cold, no moved SKILL.md block',
  'model-routing.md': 'routing doctrine home, born cold (#2844), no moved SKILL.md block',
  'budget-rebaseline.md': 'operator budget re-baseline pass, born cold (#1729), no moved SKILL.md block',
  'touched-doc-accuracy.md': 'authoring duty for /war-strategy, born cold (#1598), no moved SKILL.md block',
  'gastown-design-params.md': 'inherited Gas Town parameters, a design record since v0.1.0, no moved SKILL.md block',
  // Design and contract docs: lists that sweep them name them directly.
  'schemas.md': 'the WAR data contracts since v0.1.0, not a SKILL.md eviction destination',
  'glossary-cold.md': 'the glossary cold home (GLOSSARY.md evictions), not a SKILL.md eviction destination',
  // Not a doc surface.
  'schemas-manifest.test.sh': 'a shell test beside schemas.md, not a doc surface',
}

// Returns the references files a list neither scans nor exempts, plus stale exemption rows.
function referencesCensus(list, notScanned = REFERENCES_NOT_SCANNED) {
  const prefix = `${REFERENCES_DIR}/`
  const scanned = new Set(list.filter(p => p.startsWith(prefix)).map(p => p.slice(prefix.length)))
  const onDisk = readdirSync(join(REPO_ROOT, REFERENCES_DIR)).sort()
  const unplaced = onDisk.filter(name => !scanned.has(name) && !Object.hasOwn(notScanned, name))
  const stale = [...scanned, ...Object.keys(notScanned)].filter(name => !onDisk.includes(name))
  return { onDisk, scanned, unplaced, stale }
}

function assertReferencesCensus(listName, list) {
  const { onDisk, scanned, unplaced, stale } = referencesCensus(list)
  // Non-vacuity: the scan sees the directory and the list carries in-root members.
  assert.ok(onDisk.length > 0 && scanned.size > 0, `${listName}: the census must see ${REFERENCES_DIR} and in-root list members`)
  assert.deepEqual(unplaced, [],
    `${listName}: every ${REFERENCES_DIR} file must join the list or carry a REFERENCES_NOT_SCANNED reason (#2089)`)
  assert.deepEqual(stale, [], `${listName}: a list member or exemption row names a file absent from ${REFERENCES_DIR}`)
}

// UNION scan (prompt-surface simplification, adjudication I): the OLD-absent key covers the
// origin surface PLUS every eviction destination, so moved prose can never re-shelter the clause.
const SCOPE_HOOK_GLOB_SURFACES = [
  'skills/war/SKILL.md',
  'skills/war/references/setup.md',
  'skills/war/references/docker-gate.md',
  'skills/war/references/submodule-flows.md',
  'skills/war/references/resume-and-recovery.md',
  'skills/war/references/learnings-publication.md', // #2635 Gate 2 promotion eviction
  // SKILL.md eviction destinations the #2089 census found unlisted.
  'skills/war/references/retired-token-sweep.md',
  'skills/war/references/run-manifest.md',
  'skills/war/references/staged-script.md',
  'skills/war/references/sweep-exclusion.md',
  'skills/war/references/design.md', // the §4 step 3 default-roster sentence eviction
]

test('doc-contract: the scope-hook-glob OLD-absent list covers every skills/war/references file (directory-scan census, #2089)', () => {
  assertReferencesCensus('SCOPE_HOOK_GLOB_SURFACES', SCOPE_HOOK_GLOB_SURFACES)
})

test('doc-contract: the references census reports a file a list drops (red-path self-check, #2089)', () => {
  const dropped = SCOPE_HOOK_GLOB_SURFACES.filter(p => p !== 'skills/war/references/setup.md')
  assert.notEqual(dropped.length, SCOPE_HOOK_GLOB_SURFACES.length, 'the self-check must drop a real list member')
  assert.deepEqual(referencesCensus(dropped).unplaced, ['setup.md'])
  assert.deepEqual(referencesCensus(dropped, { ...REFERENCES_NOT_SCANNED, 'setup.md': 'planted' }).unplaced, [])
  assert.deepEqual(referencesCensus([...SCOPE_HOOK_GLOB_SURFACES, 'skills/war/references/no-such-file.md']).stale, ['no-such-file.md'])
  assert.deepEqual(referencesCensus(SCOPE_HOOK_GLOB_SURFACES, { ...REFERENCES_NOT_SCANNED, 'no-such-row.md': 'planted' }).stale, ['no-such-row.md'])
})

test('doc-contract: SKILL.md drops the retired scope-hook-glob compatibility clause (Task 2 obsoletes it, #584)', () => {
  for (const relPath of SCOPE_HOOK_GLOB_SURFACES) {
    const text = readDoc(relPath)
    assert.ok(
      !text.includes('must still match the servitor scope-hook'),
      `${relPath} must not carry the retired "must still match the servitor scope-hook's glob" clause — the servitor has no repo-root write left`
    )
  }
})

test('doc-contract: SKILL.md Gate 2 carries the files_written reconciliation assertion (#584)', () => {
  const section = gate2Section()
  const lc = section.toLowerCase()
  assert.ok(section.includes('files_written'), 'Gate 2 must name the servitorResult.files_written reconciliation')
  assert.ok(
    lc.includes('reconciliation') || lc.includes('prefix check'),
    'Gate 2 files_written check must be an absolute-prefix reconciliation (fail loud on a stray path)'
  )
})

test('doc-contract: Gate 2 (SKILL.md + learnings-publication.md) names the p<N>-publication worktree and the crash-heal scan (#584)', () => {
  const section = gate2Section()
  assert.ok(
    section.includes('p<N>-publication'),
    'Gate 2 must name the phase-scoped `p<N>-publication` worktree'
  )
  assert.ok(
    section.includes('ensure-publication-worktree') && section.includes('remove-publication-worktree'),
    'Gate 2 must use the provision-worktrees.sh publication subcommand pair (never a prose git worktree add)'
  )
  // Heal-clause token: the entry scan for a leftover publication worktree.
  assert.ok(
    section.includes('p*-publication'),
    'Gate 2 must carry the entry heal-scan clause (leftover `p*-publication` worktree ⇒ clean-remove / dirty-escalate)'
  )
})

test('doc-contract: Gate 2 (SKILL.md + learnings-publication.md) carries the retry-once CAS rule (#584)', () => {
  const section = gate2Section().toLowerCase()
  assert.ok(
    section.includes('retry once') && section.includes('escalate'),
    'Gate 2 push failure must fetch/replay, retry once, then escalate (never force)'
  )
})

test('doc-contract: Gate 2 (SKILL.md + learnings-publication.md) carries the copy-with-marker / marker-after-push rule (#584)', () => {
  const section = gate2Section()
  const lc = section.toLowerCase()
  assert.ok(section.includes('metadata.promoted'), 'Gate 2 must name the `metadata.promoted:` marker shape')
  assert.ok(
    lc.includes('never delete'),
    'Gate 2 marker rule must state the local original is never deleted (copy-with-marker, not a move)'
  )
  assert.ok(
    lc.includes('after the successful push') || lc.includes('only after the push') || (lc.includes('after') && lc.includes('push')),
    'Gate 2 must stamp the marker only after the successful push'
  )
})

test('doc-contract: Gate 2 (SKILL.md + learnings-publication.md) carries the overwrite-on-promote rule (#584)', () => {
  const section = gate2Section().toLowerCase()
  assert.ok(
    section.includes('overwrite-on-promote') || (section.includes('overwrit') && section.includes('same-slug')),
    'Gate 2 must state a same-slug repo file is overwritten on promote (the recurrence-update mechanism)'
  )
})

// Enumerated file list — anchored to these files, never a repo-root scan
// (`absence-guard-search-root-must-anchor-to-subtree`,
//  `enumerated-file-list-absence-guard-for-rename-with-legitimate-history`). Its in-root members
// are held complete by the directory-scan census below (#2089).
const SERVITOR_TARGET_SURFACES = [
  'skills/war/SKILL.md',
  'skills/war/references/design.md',
  'skills/war/references/schemas.md',
  // UNION extension (prompt-surface simplification, adjudication I): the SKILL.md eviction
  // destinations join the enumerated OLD-absent list — still an anchored file list.
  'skills/war/references/setup.md',
  'skills/war/references/docker-gate.md',
  'skills/war/references/submodule-flows.md',
  'skills/war/references/resume-and-recovery.md',
  'skills/war/references/learnings-publication.md', // #2635 Gate 2 promotion eviction
  // SKILL.md eviction destinations the #2089 census found unlisted.
  'skills/war/references/retired-token-sweep.md',
  'skills/war/references/run-manifest.md',
  'skills/war/references/staged-script.md',
  'skills/war/references/sweep-exclusion.md',
]

test('doc-contract: the docs/learnings servitor-target list covers every skills/war/references file (directory-scan census, #2089)', () => {
  assertReferencesCensus('SERVITOR_TARGET_SURFACES', SERVITOR_TARGET_SURFACES)
})

test('doc-contract: swept surfaces no longer offer docs/learnings as a servitor-writable glob or aggregate file (#584)', () => {
  // `docs/learnings/` itself is legitimate (the promotion destination) — anchor on the retired
  // *phrasings*: the servitor-writable glob (`docs/learnings/*`) and the aggregate-file shape.
  for (const relPath of SERVITOR_TARGET_SURFACES) {
    const text = readDoc(relPath)
    assert.ok(
      !text.includes('docs/learnings/*'),
      `${relPath} must not offer \`docs/learnings/*\` as a servitor-writable glob (servitor writes only the local root now)`
    )
    assert.ok(
      !text.includes('docs/learnings/phase-') && !text.includes('phase-N.md'),
      `${relPath} must not carry the retired \`docs/learnings/phase-<N>.md\` aggregate-file shape (one file per fact, local-root only)`
    )
  }
})

// ---------------------------------------------------------------------------
// Run-lifecycle robustness doc contracts (#582/#583/#586, End-state 6 — SKILL.md half)
// Token-anchored + case-tolerant per `prompt-only-clause-grep-guard-must-tolerate-sentence-case`.
// ---------------------------------------------------------------------------

test('doc-contract: SKILL.md launch step names the derivation trio planSlug/runId/worktreeRoot (I/H)', () => {
  const text = readDoc('skills/war/SKILL.md')
  // The launch instruction is the "Run one Workflow per phase" step; assert the trio is named there.
  const marker = 'Run **one Workflow per phase**'
  const idx = text.indexOf(marker)
  assert.ok(idx >= 0, 'SKILL.md must retain the "Run one Workflow per phase" launch step')
  const clause = text.slice(idx, text.indexOf('\n\n', idx) === -1 ? undefined : text.indexOf('\n\n', idx))
  for (const key of ['planSlug', 'runId', 'worktreeRoot']) {
    assert.ok(
      clause.includes(key),
      `SKILL.md launch step must name required top-level arg \`${key}\` (I: launch-step documentation)`
    )
  }
})

// Helper: slice the `### Recovery relaunch` subsection body (heading → next top-level heading).
// Relocated read (prompt-surface simplification, adjudication I presence-key rule): the subsection
// moved verbatim from skills/war/SKILL.md into references/resume-and-recovery.md; the SKILL keeps a
// trigger pointer under its Checkpoint outcome-handling bullet.
function recoveryRelaunchSection() {
  const text = readDoc('skills/war/references/resume-and-recovery.md')
  const lc = text.toLowerCase()
  const start = lc.indexOf('### recovery relaunch')
  assert.ok(start >= 0, 'references/resume-and-recovery.md must carry a `### Recovery relaunch` subsection (G)')
  // Bound at the next `## ` (top-level) heading after the subsection (end-of-file otherwise).
  const rest = text.indexOf('\n## ', start)
  return text.slice(start, rest === -1 ? undefined : rest)
}

test('doc-contract: recovery-relaunch (references/resume-and-recovery.md) names both entry points (single-task + whole-phase) (G)', () => {
  const section = recoveryRelaunchSection().toLowerCase()
  assert.ok(section.includes('single-task'), 'recovery-relaunch body must name the single-task retry entry point')
  assert.ok(
    section.includes('whole-phase'),
    'recovery-relaunch body must name the whole-phase relaunch entry point'
  )
  // Whole-phase relaunch covers held:workflow-error and retries-exhausted held:phase-incomplete.
  assert.ok(
    section.includes('held:workflow-error'),
    'recovery-relaunch whole-phase entry must name held:workflow-error'
  )
  assert.ok(
    section.includes('held:phase-incomplete'),
    'recovery-relaunch whole-phase entry must name held:phase-incomplete'
  )
})

test('doc-contract: recovery-relaunch (references/resume-and-recovery.md) names owned-file continuity, never resumeFromRunId, keep-commits-as-WIP (G)', () => {
  const section = recoveryRelaunchSection()
  const lc = section.toLowerCase()
  assert.ok(lc.includes('owned-file') || lc.includes('ownedfile'), 'recovery-relaunch must name owned-file continuity')
  // resumeFromRunId is a code identifier — assert it appears (as the forbidden path) verbatim.
  assert.ok(
    section.includes('resumeFromRunId'),
    'recovery-relaunch must name resumeFromRunId (the forbidden replay path)'
  )
  // Keep-commits-as-WIP directive: fix forward, never rewrite/reset/force the kept commits.
  assert.ok(
    lc.includes('kept') || lc.includes('keep them') || lc.includes('fix') && lc.includes('forward'),
    'recovery-relaunch must direct keeping prior commits and fixing forward (no reset/force)'
  )
  assert.ok(
    lc.includes('reset') || lc.includes('force') || lc.includes('rewritten'),
    'recovery-relaunch must state prior commits are never rewritten (no reset/--force)'
  )
})

// Relocated read (prompt-surface simplification): the Checkpoint outcome-handling bullets moved
// verbatim into references/resume-and-recovery.md; the SKILL keeps the trigger pointer.
test('doc-contract: held:workflow-error prose names the provision-refusal / no-evidence case (C)', () => {
  const text = readDoc('skills/war/references/resume-and-recovery.md')
  const lc = text.toLowerCase()
  const idx = lc.indexOf('`held:workflow-error` — terminal')
  assert.ok(idx >= 0, 'references/resume-and-recovery.md must retain the held:workflow-error terminal outcome bullet')
  // Bound to the end of the bullet (next list-item at the same indent, or blank line).
  const bulletEnd = text.indexOf('\n  - ', idx)
  const clause = text.slice(idx, bulletEnd === -1 ? undefined : bulletEnd).toLowerCase()
  assert.ok(
    clause.includes('refus') || clause.includes('no execution evidence') || clause.includes('no-result'),
    'held:workflow-error class examples must name the provision-refusal / no-execution-evidence case (C)'
  )
})

// Relocated read (prompt-surface simplification): same move as the held:workflow-error row above.
test('doc-contract: env-blocked bullet carries the evidence-gate token (C)', () => {
  const text = readDoc('skills/war/references/resume-and-recovery.md')
  const lc = text.toLowerCase()
  const idx = lc.indexOf('`env-blocked` task outcome')
  assert.ok(idx >= 0, 'references/resume-and-recovery.md must retain the env-blocked task outcome bullet')
  const bulletEnd = text.indexOf('\n- ', idx)
  const clause = text.slice(idx, bulletEnd === -1 ? undefined : bulletEnd).toLowerCase()
  assert.ok(
    clause.includes('evidence-gate') || clause.includes('evidence gate') || clause.includes('execution evidence'),
    'env-blocked bullet must note the outcome is evidence-gated (no execution evidence ⇒ held:workflow-error) (C)'
  )
})

// Enumerated file list — search is anchored to these files, never a repo-root scan
// (learnings `enumerated-file-list-absence-guard-for-rename-with-legitimate-history`,
//  `absence-guard-search-root-must-anchor-to-subtree`). Under the living-ADR law (ADR 0063) ADR
//  0012 names the `p<N>-polish` path in place, so it joins the list; ADR 0021 (D) still records
//  the rename itself and legitimately names the old literal, so it stays out. Its in-root members
//  are held complete by the directory-scan census below (#2089).
const RETIREMENT_SWEEP_SURFACES = [
  'docs/adr/0012-intra-phase-visibility-and-phase-close-sweep.md',
  'skills/war/SKILL.md',
  'skills/war/references/design.md',
  'GLOSSARY.md',
  'CONTEXT.md', // the Layer 1 router (#2636), still a live prompt-bearing surface
  // UNION extension (prompt-surface simplification, adjudication I): the SKILL.md eviction
  // destinations join the enumerated OLD-absent list — still an anchored file list.
  'skills/war/references/setup.md',
  'skills/war/references/docker-gate.md',
  'skills/war/references/submodule-flows.md',
  'skills/war/references/resume-and-recovery.md',
  'skills/war/references/learnings-publication.md', // #2635 Gate 2 promotion eviction
  // SKILL.md eviction destinations the #2089 census found unlisted.
  'skills/war/references/retired-token-sweep.md',
  'skills/war/references/run-manifest.md',
  'skills/war/references/staged-script.md',
  'skills/war/references/sweep-exclusion.md',
  // UNION extension (verdict-adjudication-integrity D14 eviction, #1265/#1357): the glossary (then CONTEXT.md, now GLOSSARY.md)
  // glossary-eviction destination joins the same anchored list, so a future retirement sweep
  // cannot silently skip the cold home.
  'skills/war/references/glossary-cold.md',
  // Its ## Moved from CONTEXT.md section is a CONTEXT.md eviction, and CONTEXT.md is swept above.
  'skills/war/references/late-defects.md',
]

test('doc-contract: the retirement-sweep list covers every skills/war/references file (directory-scan census, #2089)', () => {
  assertReferencesCensus('RETIREMENT_SWEEP_SURFACES', RETIREMENT_SWEEP_SURFACES)
})

test('doc-contract: no stale `_polish` token in the swept doc surfaces (rename to p<N>-polish; ADR 0012 included)', () => {
  for (const relPath of RETIREMENT_SWEEP_SURFACES) {
    const text = readDoc(relPath)
    assert.ok(
      !text.includes('_polish'),
      `${relPath} must not carry a stale \`_polish\` token — the polish worktree path is now \`p<N>-polish\` (D)`
    )
  }
})

// The Per-phase retired-token sweep (#930) is a Lead-run, judgment-triggered detection step that
// catches stale command recipes in memory lessons when a phase retires/renames/consolidates a
// land/merge/escalation mechanism. It files debt (a `war-followup` issue) and records a line — it
// NEVER blocks a land, and it is NOT the ADR 0012 phase-close coherence sweep. Lock the clause's
// load-bearing elements by anchor, scoped to the clause region so the 3 pre-existing `war-followup`
// occurrences elsewhere don't satisfy the routing anchor. The clause moved to
// references/retired-token-sweep.md under ADR 0042 (#2545), so SKILL.md's Per-phase section holds
// only its trigger pointer. Style: mid-sentence anchors only, never whole sentences
// (learning `prompt-only-clause-grep-guard-must-tolerate-sentence-case` — rewording tolerance).
test('doc-contract: SKILL.md Per-phase retired-token sweep clause — trigger family, war-followup routing, record line (#930)', () => {
  // Region extraction: the clause opens with its bold lead-in, so the new file's header text can
  // never satisfy an anchor below. The clause is the file's last paragraph, and the bound assert
  // keeps a later section from satisfying one.
  const lc = readDoc('skills/war/references/retired-token-sweep.md').toLowerCase()
  const anchor = lc.indexOf('**retired-token sweep (every landed phase; #930).**')
  assert.ok(anchor >= 0, 'references/retired-token-sweep.md must carry the retired-token sweep clause (#930)')
  const region = lc.slice(anchor)
  assert.ok(!region.trimEnd().includes('\n'), 'the clause must stay the last paragraph of the file')
  // Section containment: the trigger pointer lives under `## Per phase (in DAG order)`, before
  // `## Resume`, and it keeps the record-line words, so the Lead still writes the line at every
  // landed phase. The clause body stays out of SKILL.md.
  const skill = readDoc('skills/war/SKILL.md')
  const perPhase = skill.indexOf('## Per phase (in DAG order)')
  const resume = skill.indexOf('## Resume')
  assert.ok(perPhase >= 0 && resume > perPhase,
    'SKILL.md must retain `## Per phase (in DAG order)` before `## Resume`')
  const section = skill.slice(perPhase, resume)
  assert.match(section, /when a phase lands\b[^.]*, read \[references\/retired-token-sweep\.md\]\(references\/retired-token-sweep\.md\)[^.]*`retired-token sweep:`/,
    'the Per-phase section must hold the trigger pointer with the `retired-token sweep:` record-line words')
  // The trigger pointer is the only hot copy of these two arms.
  assert.match(section, /a phase you completed manually counts/, 'the pointer must keep the manual-completion arm')
  assert.match(section, /a held phase gets no record line/, 'the pointer must keep the held-phase arm')
  assert.ok(!skill.includes('two nets over the hot corpus'), 'the clause body must stay out of SKILL.md')
  // Trigger family — retire / rename / consolidate a land, merge, or escalation mechanism.
  for (const tok of ['retire', 'rename', 'consolidate', 'land', 'merge', 'escalation']) {
    assert.ok(region.includes(tok),
      `retired-token sweep clause must name the trigger-family token \`${tok}\` (retire/rename/consolidate a land/merge/escalation mechanism)`)
  }
  // The loop's `retire` and `land` also match the lead-in, so pin the trigger sentence itself.
  assert.ok(region.includes('consolidate a land, merge, or escalation mechanism'),
    'retired-token sweep clause must keep the whole trigger family in one sentence')
  // Routing — repo-root load-bearing hits file one consolidated `war-followup` issue. Only this
  // file's clause region is read, so SKILL.md's own `war-followup` occurrences cannot satisfy it.
  assert.ok(region.includes('war-followup'),
    'retired-token sweep clause must route repo-root load-bearing hits to a `war-followup` issue')
  // Record line — the literal greppable prefix plus the no-trigger `n/a` arm.
  assert.ok(region.includes('retired-token sweep:'),
    'retired-token sweep clause must state the record line with the literal `retired-token sweep:` prefix')
  assert.ok(region.includes('n/a'),
    'retired-token sweep clause must state the `retired-token sweep: n/a` no-trigger arm')
})

// ---------------------------------------------------------------------------
// Task 3 — F06: Default rosterPolicy 'all'; presets; historical-spec doc contract
// ---------------------------------------------------------------------------

// 2026-07-03 operator default flip: rosterPolicy default is now 'auto' (supersedes F06's 'all').
test('fillDefaults: audit.rosterPolicy defaults to auto (Lead seeds 1-N seats per task)', () => {
  const c = fillDefaults({})
  assert.equal(c.audit.rosterPolicy, 'auto',
    'fillDefaults({}) must produce audit.rosterPolicy === "auto" (Lead seeds per-task rosters by blast radius)')
})

test('preset economy inherits rosterPolicy:auto (ADR 0050 — the Lead composes seats per task; no shipped preset pins solo or all)', () => {
  const c = presetConfig('economy')
  assert.equal(c.audit.rosterPolicy, 'auto', 'economy preset must inherit rosterPolicy:"auto"')
  assert.ok(!(PRESETS.economy.audit && Object.prototype.hasOwnProperty.call(PRESETS.economy.audit, 'rosterPolicy')), 'economy must not pin rosterPolicy')
  assert.equal(c.audit.roster.length, 4)
})

test('preset thorough inherits rosterPolicy:auto', () => {
  const c = presetConfig('thorough')
  assert.equal(c.audit.rosterPolicy, 'auto',
    'thorough preset must inherit rosterPolicy:"auto" (1-5 seats seeded per task)')
})

test('preset balanced (= fillDefaults) is rosterPolicy:auto', () => {
  const c = presetConfig('balanced')
  assert.equal(c.audit.rosterPolicy, 'auto',
    'balanced preset (= DEFAULTS) must be rosterPolicy:"auto"')
})

test('F06 — doc-contract: design spec balanced preset table updated to covenPolicy all', () => {
  const text = readDoc('docs/specs/2026-06-18-war-room-design.md')
  // The design spec preset table had balanced=auto; must now show all
  // Look for the table row for balanced having 'all' rather than 'auto'
  const hasAll = text.includes('`all`') || text.includes('"all"') || text.includes("'all'") ||
    text.includes('covenPolicy: all') || text.includes('covenPolicy:"all"')
  assert.ok(hasAll,
    'design spec must show balanced covenPolicy as all in the preset table (F06)')
})

// ---------------------------------------------------------------------------
// Task 3 — F07: Behavioral drift guards for inline mirrors in workflow-template.js
// ---------------------------------------------------------------------------
// Strategy: extract inline logic by CONSTRUCT (regex/marker) not by line number,
// then rebuild via new Function / new AsyncFunction and compare to the canonical export.

// ---------------------------------------------------------------------------
// spawnOpts drift guard (D1): the combined spawnOpts/validateRoster/widenRoster
// marker covers all three mirrors
// ---------------------------------------------------------------------------

test('drift-guard(F07): inline spawnOpts mirror equals canonical spawnOpts — default effort (omit effort)', () => {
  // Extract the inline spawn arrow function body under the combined Keep-in-sync marker.
  // Template: const spawn = role => { const a = agents[role] || {}; ... }
  // We rebuild it as a standalone function(agents, ROLE_MODEL, role) and call it.
  const match = templateText.match(/const\s+spawn\s*=\s*role\s*=>\s*\{([\s\S]*?)\n\}/)
  assert.ok(match, 'inline spawn arrow function not found in workflow-template.js')
  // Reconstruct as a plain function injecting the two closed-over locals the inline uses.
  // The inline body references `agents` and `ROLE_MODEL` — we inject them as parameters.
  const inlineSpawn = new Function('agents', 'ROLE_MODEL', 'role',
    match[1])
  // Test rows: each role with default effort — inline omits effort (== canonical)
  const ROLE_MODEL_CANONICAL = {
    worker: DEFAULTS.agents.worker.model,
    auditor: DEFAULTS.agents.auditor.model,
    refiner: DEFAULTS.agents.refiner.model,
    servitor: DEFAULTS.agents.servitor.model,
  }
  for (const role of ['worker', 'auditor', 'refiner', 'servitor']) {
    const config = { agents: { [role]: { model: DEFAULTS.agents[role].model, effort: 'default' } } }
    const canonical = spawnOpts(config, role)
    const inline = inlineSpawn(config.agents, ROLE_MODEL_CANONICAL, role)
    assert.deepEqual(inline, canonical,
      `inline spawnOpts(${role}, default effort) diverges from canonical: inline=${JSON.stringify(inline)} canonical=${JSON.stringify(canonical)}`)
  }
})

test('drift-guard(F07): inline spawnOpts mirror equals canonical spawnOpts — UNDEFINED/falsy effort (key equivalence proof)', () => {
  // This is the critical row: inline uses `a.effort && a.effort !== 'default'`
  // while canonical uses `effort === 'default'`. With undefined effort:
  //   inline: undefined && ... = false → omit effort (correct)
  //   canonical: undefined === 'default' = false → omit effort (correct)
  // Both agree, but a drift in condition would surface here before other rows.
  const match = templateText.match(/const\s+spawn\s*=\s*role\s*=>\s*\{([\s\S]*?)\n\}/)
  assert.ok(match, 'inline spawn arrow function not found in workflow-template.js')
  const inlineSpawn = new Function('agents', 'ROLE_MODEL', 'role', match[1])
  const ROLE_MODEL_CANONICAL = {
    worker: DEFAULTS.agents.worker.model,
    auditor: DEFAULTS.agents.auditor.model,
    refiner: DEFAULTS.agents.refiner.model,
    servitor: DEFAULTS.agents.servitor.model,
  }
  for (const role of ['worker', 'auditor', 'refiner', 'servitor']) {
    // effort is UNDEFINED — the canonical falls through to 'default', omitting effort from result
    const config = { agents: { [role]: { model: DEFAULTS.agents[role].model } } }
    const canonical = spawnOpts(config, role)
    const inline = inlineSpawn(config.agents, ROLE_MODEL_CANONICAL, role)
    assert.deepEqual(inline, canonical,
      `inline spawnOpts(${role}, undefined effort) diverges from canonical: inline=${JSON.stringify(inline)} canonical=${JSON.stringify(canonical)}`)
    // Sanity: both should omit effort (not include it)
    assert.ok(!Object.prototype.hasOwnProperty.call(canonical, 'effort'),
      `canonical spawnOpts(${role}, undefined effort) should omit effort key`)
    assert.ok(!Object.prototype.hasOwnProperty.call(inline, 'effort'),
      `inline spawnOpts(${role}, undefined effort) should omit effort key`)
  }
})

test('drift-guard(F07): inline spawnOpts mirror equals canonical spawnOpts — non-default effort (include effort)', () => {
  const match = templateText.match(/const\s+spawn\s*=\s*role\s*=>\s*\{([\s\S]*?)\n\}/)
  assert.ok(match, 'inline spawn arrow function not found in workflow-template.js')
  const inlineSpawn = new Function('agents', 'ROLE_MODEL', 'role', match[1])
  const ROLE_MODEL_CANONICAL = {
    worker: DEFAULTS.agents.worker.model,
    auditor: DEFAULTS.agents.auditor.model,
    refiner: DEFAULTS.agents.refiner.model,
    servitor: DEFAULTS.agents.servitor.model,
  }
  // Non-default effort values
  const effortCases = [['worker', 'max'], ['auditor', 'high'], ['refiner', 'low'], ['servitor', 'medium']]
  for (const [role, effort] of effortCases) {
    const config = { agents: { [role]: { model: DEFAULTS.agents[role].model, effort } } }
    const canonical = spawnOpts(config, role)
    const inline = inlineSpawn(config.agents, ROLE_MODEL_CANONICAL, role)
    assert.deepEqual(inline, canonical,
      `inline spawnOpts(${role}, effort=${effort}) diverges from canonical: inline=${JSON.stringify(inline)} canonical=${JSON.stringify(canonical)}`)
    // Sanity: both should include effort
    assert.equal(canonical.effort, effort, `canonical should include effort=${effort}`)
    assert.equal(inline.effort, effort, `inline should include effort=${effort}`)
  }
})

test('drift-guard(F07): inline spawnOpts mirror equals canonical spawnOpts — missing model (fallback to ROLE_MODEL)', () => {
  // When agents[role].model is absent, both canonical and inline fall back to ROLE_MODEL defaults.
  const match = templateText.match(/const\s+spawn\s*=\s*role\s*=>\s*\{([\s\S]*?)\n\}/)
  assert.ok(match, 'inline spawn arrow function not found in workflow-template.js')
  const inlineSpawn = new Function('agents', 'ROLE_MODEL', 'role', match[1])
  const ROLE_MODEL_CANONICAL = {
    worker: DEFAULTS.agents.worker.model,
    auditor: DEFAULTS.agents.auditor.model,
    refiner: DEFAULTS.agents.refiner.model,
    servitor: DEFAULTS.agents.servitor.model,
  }
  for (const role of ['worker', 'auditor', 'refiner', 'servitor']) {
    // agents[role] exists but has no model key — should fall back
    const config = { agents: { [role]: { effort: 'default' } } }
    const canonical = spawnOpts(config, role)
    const inline = inlineSpawn(config.agents, ROLE_MODEL_CANONICAL, role)
    assert.deepEqual(inline, canonical,
      `inline spawnOpts(${role}, missing model) diverges from canonical`)
    // Both should produce the role's default model
    assert.equal(canonical.model, ROLE_MODEL_CANONICAL[role],
      `canonical falls back to ROLE_MODEL for ${role}`)
    assert.equal(inline.model, ROLE_MODEL_CANONICAL[role],
      `inline falls back to ROLE_MODEL for ${role}`)
  }
})

// ---------------------------------------------------------------------------
// validateRoster/widenRoster drift guards (D9): the same combined
// spawnOpts/validateRoster/widenRoster marker covers all three mirrors
// ---------------------------------------------------------------------------

// validateRoster takes (roster, evidence) — the run.evidence knob — and references the inline
// SEAT_AGENT_TYPES array, so extract BOTH and inject the array into the new Function (the
// RESERVED_LENSES precedent below): a drift in EITHER the inline literal or the logic bites.
const VR_EXTRACT = /const validateRoster\s*=\s*\(roster,\s*evidence\)\s*=>\s*\{([\s\S]*?)\n\}/
const SAT_INLINE_EXTRACT = /const\s+SEAT_AGENT_TYPES\s*=\s*(\[[^\]]*\])/
// The per-seat model/effort check (#2519) reads the inline MODELS / EFFORTS enum copies: inject them the same way.
const MODELS_INLINE_EXTRACT = /const\s+MODELS\s*=\s*(\[[^\]]*\])/
const EFFORTS_INLINE_EXTRACT = /const\s+EFFORTS\s*=\s*(\[[^\]]*\])/
// The per-seat tier check (#2534) reads the inline AUDITOR_TIERS copy: injected the same way.
const TIERS_INLINE_EXTRACT = /const\s+AUDITOR_TIERS\s*=\s*(\[[^\]]*\])/
const WR_EXTRACT = /const widenRoster\s*=\s*\(roster,\s*defaultRoster\)\s*=>\s*\{([\s\S]*?)\n\}/
// inlineValidateRoster(): the LIVE inline validateRoster, closed over the LIVE inline SEAT_AGENT_TYPES.
const inlineValidateRoster = () => {
  const match = templateText.match(VR_EXTRACT)
  assert.ok(match, 'inline validateRoster arrow not found in workflow-template.js')
  const satMatch = templateText.match(SAT_INLINE_EXTRACT)
  assert.ok(satMatch, 'inline SEAT_AGENT_TYPES literal not found in workflow-template.js')
  const inlineTypes = JSON.parse(satMatch[1].replace(/'/g, '"'))
  const enumOf = re => { const m = templateText.match(re); assert.ok(m, `inline ${re} literal not found in workflow-template.js`); return JSON.parse(m[1].replace(/'/g, '"')) }
  const inlineModels = enumOf(MODELS_INLINE_EXTRACT), inlineEfforts = enumOf(EFFORTS_INLINE_EXTRACT), inlineTiers = enumOf(TIERS_INLINE_EXTRACT)
  const fn = new Function('roster', 'evidence', 'SEAT_AGENT_TYPES', 'MODELS', 'EFFORTS', 'AUDITOR_TIERS', match[1])
  return Object.assign((roster, evidence) => fn(roster, evidence, inlineTypes, inlineModels, inlineEfforts, inlineTiers), { inlineTypes, inlineModels, inlineEfforts, inlineTiers })
}
const EVIDENCE_SEAT = { lens: EVIDENCE_LENS, agentType: 'war-evidence-auditor' }
const plainSeats = n => Array.from({ length: n }, (_, i) => ({ lens: `plain-${i}` }))
// [roster, evidence] pairs: the pre-knob cases ride with evidence undefined; the agentType cases cover a
// plain type, an unknown type, the evidence seat under every knob reading, and the cap-4 bound.
const VR_CASES = [
  [[{ lens: 'correctness' }], undefined],
  [[{ lens: 'correctness', depth: 'deep' }, { lens: 'security', depth: 'neighbors' }], undefined],
  [DEFAULTS.audit.roster, undefined],
  [[], undefined],
  [undefined, undefined],
  ['not-an-array', undefined],
  [['a', 'b', 'c', 'd', 'e', 'f'].map(l => ({ lens: l })), undefined],
  [[{ lens: 'x' }, { lens: 'x' }], undefined],
  [[{ lens: '' }], undefined],
  [[{ lens: 42 }], undefined],
  [[{ lens: 'ok', depth: 'shallow' }], undefined],
  [['just-a-string'], undefined],
  [[null], undefined],
  [[{ lens: 'correctness', agentType: 'war-auditor' }], undefined],      // plain agentType, knob absent
  [[{ lens: 'correctness', agentType: 'bogus' }], true],                  // unknown agentType
  [[{ lens: 'correctness', agentType: 42 }], true],                       // non-string agentType
  [[EVIDENCE_SEAT], true],                                                // evidence seat, knob on
  [[EVIDENCE_SEAT], false],                                               // evidence seat, knob off
  [[EVIDENCE_SEAT], undefined],                                           // evidence seat, knob absent
  [[EVIDENCE_SEAT], null],                                                // evidence seat, knob null
  [[EVIDENCE_SEAT], 'true'],                                              // evidence seat, string is not on
  [[...plainSeats(4), EVIDENCE_SEAT], true],                              // 4 + evidence = 5: valid
  [[...plainSeats(5), EVIDENCE_SEAT], true],                              // 5 + evidence: cap-4 refusal
  [[...plainSeats(5), EVIDENCE_SEAT], false],                             // cap-4 refusal fires before the knob
  [[...plainSeats(5)], true],                                             // 5 plain, knob on: valid
  [[...plainSeats(6)], true],                                             // 6 plain: the 1-5 bound, no cap message
  [[{ lens: 'correctness', model: 'sonnet', effort: 'high' }], undefined], // per-seat model + effort (#2519)
  [[{ lens: 'correctness', model: 'haiku' }], undefined],                 // per-seat model alone
  [[{ lens: 'correctness', model: 'gpt' }], undefined],                   // unknown seat model
  [[{ lens: 'correctness', effort: 'turbo' }], undefined],                // unknown seat effort
  [[{ lens: 'correctness', model: null }], undefined],                    // null seat model is not absent
  [[{ lens: 'correctness', tier: 'high' }, { lens: 'simplicity', tier: 'low' }], undefined], // per-seat tier (#2534)
  [[{ lens: 'correctness', tier: 'medium' }], undefined],                 // unknown seat tier
  [[{ lens: 'correctness', tier: null }], undefined],                     // null seat tier is not absent
]

test('drift-guard(F07): inline validateRoster mirror equals canonical validateRoster across accept/reject cases', () => {
  const inline = inlineValidateRoster()
  for (const [roster, evidence] of VR_CASES) {
    assert.deepEqual(inline(roster, evidence), validateRoster(roster, evidence),
      `inline validateRoster diverges from canonical for case ${JSON.stringify([roster, evidence])}`)
  }
  // The inline SEAT_AGENT_TYPES literal must itself equal the canonical export (guards a stale inline copy).
  assert.deepEqual(inline.inlineTypes, SEAT_AGENT_TYPES,
    'inline SEAT_AGENT_TYPES literal in workflow-template.js diverges from canonical SEAT_AGENT_TYPES export')
  assert.deepEqual(inline.inlineModels, MODELS, 'inline MODELS literal in workflow-template.js diverges from canonical MODELS')
  assert.deepEqual(inline.inlineEfforts, EFFORTS, 'inline EFFORTS literal in workflow-template.js diverges from canonical EFFORTS')
  assert.deepEqual(inline.inlineTiers, AUDITOR_TIERS, 'inline AUDITOR_TIERS literal in workflow-template.js diverges from canonical AUDITOR_TIERS')
})

test('drift-guard(F07): inline widenRoster mirror equals canonical widenRoster across union/dedupe/cap cases', () => {
  const match = templateText.match(WR_EXTRACT)
  assert.ok(match, 'inline widenRoster arrow not found in workflow-template.js')
  const inline = new Function('roster', 'defaultRoster', match[1])
  const FIVE = ['correctness', 'cascading-impact', 'plan-faithfulness', 'security', 'performance']
    .map(l => ({ lens: l, depth: 'deep' }))
  const cases = [
    [[{ lens: 'security', depth: 'deep' }], DEFAULTS.audit.roster],
    [[{ lens: 'correctness', depth: 'neighbors' }], DEFAULTS.audit.roster],
    [[{ lens: 'usability', depth: 'neighbors' }], FIVE],
    [DEFAULTS.audit.roster, DEFAULTS.audit.roster],
    [[{ lens: 'a' }], []],
    [[{ lens: 'a' }], undefined],
  ]
  for (const [roster, def] of cases) {
    assert.deepEqual(inline(roster, def), widenRoster(roster, def),
      `inline widenRoster diverges from canonical for case ${JSON.stringify([roster, def])}`)
  }
})

// resolveWidenSource (D4) lives under the same combined spawnOpts/validateRoster/widenRoster/resolveWidenSource
// marker. Its inline arrow references the inline RESERVED_LENSES and WIDEN_BARRED_LENSES arrays, so extract
// ALL THREE and inject the arrays into the new Function (mirroring the decideLand extract-and-inject pattern)
// — this way a drift in EITHER inline literal or the inline validation logic bites.
const RWS_EXTRACT = /const resolveWidenSource\s*=\s*\(nominated,\s*defaultRoster\)\s*=>\s*\{([\s\S]*?)\n\}/
const RL_INLINE_EXTRACT = /const\s+RESERVED_LENSES\s*=\s*(\[[^\]]*\])/
const WBL_INLINE_EXTRACT = /const\s+WIDEN_BARRED_LENSES\s*=\s*(\[[^\]]*\])/
// inlineResolveWidenSource(): the LIVE inline resolveWidenSource, closed over BOTH live inline arrays.
const inlineResolveWidenSource = () => {
  const rwsMatch = templateText.match(RWS_EXTRACT)
  assert.ok(rwsMatch, 'inline resolveWidenSource arrow not found in workflow-template.js')
  const rlMatch = templateText.match(RL_INLINE_EXTRACT)
  assert.ok(rlMatch, 'inline RESERVED_LENSES literal not found in workflow-template.js')
  const wblMatch = templateText.match(WBL_INLINE_EXTRACT)
  assert.ok(wblMatch, 'inline WIDEN_BARRED_LENSES literal not found in workflow-template.js')
  const inlineReserved = JSON.parse(rlMatch[1].replace(/'/g, '"'))
  const inlineBarred = JSON.parse(wblMatch[1].replace(/'/g, '"'))
  // The extracted body references both arrays; inject them as parameters so the closure resolves.
  const fn = new Function('nominated', 'defaultRoster', 'RESERVED_LENSES', 'WIDEN_BARRED_LENSES', rwsMatch[1])
  return Object.assign((nominated, def) => fn(nominated, def, inlineReserved, inlineBarred), { inlineReserved, inlineBarred })
}

test('drift-guard(F07): inline resolveWidenSource mirror equals canonical resolveWidenSource across nominated/fallback cases', () => {
  const call = inlineResolveWidenSource()

  const DEF = DEFAULTS.audit.roster
  const cases = [
    [['security', 'performance'], DEF],       // valid multi
    [['usability'], DEF],                      // valid single
    [['execution-evidence'], DEF],             // reserved → fallback
    [['security', 'pin-validity'], DEF],       // reserved among valid → whole-field fallback
    [[EVIDENCE_LENS], DEF],                    // widen-barred → fallback
    [['security', EVIDENCE_LENS], DEF],        // widen-barred among valid → whole-field fallback
    [['security', 'security'], DEF],           // duplicate → fallback
    [['security', ''], DEF],                   // empty string → fallback
    [['security', 42], DEF],                   // non-string → fallback
    [[], DEF],                                 // empty array → fallback
    [undefined, DEF],                          // absent → fallback
    ['security', DEF],                         // non-array → fallback
    [['correctness', 'security'], DEF],        // own-lens legal → nominated
  ]
  for (const [nominated, def] of cases) {
    assert.deepEqual(call(nominated, def), resolveWidenSource(nominated, def),
      `inline resolveWidenSource diverges from canonical for case ${JSON.stringify([nominated, def])}`)
  }

  // Each inline literal must itself equal the canonical export (guards a stale inline copy).
  assert.deepEqual(call.inlineReserved, RESERVED_LENSES,
    'inline RESERVED_LENSES literal in workflow-template.js diverges from canonical RESERVED_LENSES export')
  assert.deepEqual(call.inlineBarred, WIDEN_BARRED_LENSES,
    'inline WIDEN_BARRED_LENSES literal in workflow-template.js diverges from canonical WIDEN_BARRED_LENSES export')
})

// End state 12 (REA artifact evidence D3/D12/D19): the agentType and widen-bar contract, proven on BOTH
// copies (canonical export and the live inline mirror) and through validate(), which threads run.evidence.
test('validateRoster and resolveWidenSource: unknown agentType rejected; evidence seat row rejected unless run.evidence is on; artifact-evidence never a widen nominee; non-evidence seats cap at 4 beside an evidence seat', () => {
  const DEF = DEFAULTS.audit.roster
  const copies = [
    ['canonical', validateRoster, resolveWidenSource],
    ['inline', inlineValidateRoster(), inlineResolveWidenSource()],
  ]
  for (const [copy, vr, rws] of copies) {
    // unknown agentType → rejected, naming the row and the allowlist; a plain known type passes with the knob absent
    const unk = vr([{ lens: 'correctness', agentType: 'bogus' }], true)
    assert.equal(unk.valid, false, `${copy}: unknown agentType is rejected`)
    assert.match(unk.errors.join('\n'), /roster\[0\]\.agentType must be one of war-auditor\|war-evidence-auditor/, `${copy}: the refusal names the SEAT_AGENT_TYPES members`)
    assert.equal(vr([{ lens: 'correctness', agentType: 'war-auditor' }], undefined).valid, true, `${copy}: the plain type needs no knob`)
    // evidence seat row → valid only when the knob is exactly true
    assert.equal(vr([EVIDENCE_SEAT], true).valid, true, `${copy}: the evidence seat is admitted with run.evidence on`)
    for (const off of [false, undefined, null, 'true', 1]) {
      const r = vr([EVIDENCE_SEAT], off)
      assert.equal(r.valid, false, `${copy}: the evidence seat is refused with run.evidence ${JSON.stringify(off)}`)
      assert.match(r.errors.join('\n'), /needs run\.evidence: true/, `${copy}: the refusal names the knob`)
    }
    // artifact-evidence is never a widen nominee (whole-field refusal); a plain nomination still wins
    assert.equal(rws([EVIDENCE_LENS], DEF).source, 'default', `${copy}: a lone ${EVIDENCE_LENS} nomination falls back`)
    assert.equal(rws(['security', EVIDENCE_LENS], DEF).source, 'default', `${copy}: ${EVIDENCE_LENS} among valid lenses falls back whole-field`)
    assert.equal(rws(['security'], DEF).source, 'nominated', `${copy}: a plain nomination is still honored`)
    // non-evidence seats cap at 4 ONLY beside an evidence seat; every other roster keeps the 1-5 bound
    assert.equal(vr([...plainSeats(4), EVIDENCE_SEAT], true).valid, true, `${copy}: 4 plain + the evidence seat is valid`)
    const cap = vr([...plainSeats(5), EVIDENCE_SEAT], true)
    assert.equal(cap.valid, false, `${copy}: 5 plain + the evidence seat is refused`)
    assert.match(cap.errors.join('\n'), /5 non-evidence seats beside an evidence seat \(max 4/, `${copy}: the refusal names the cap`)
    assert.equal(vr(plainSeats(5), true).valid, true, `${copy}: 5 plain seats stay valid with the knob on`)
    const six = vr(plainSeats(6), true)
    assert.equal(six.valid, false)
    assert.match(six.errors.join('\n'), /1-5 seats/, `${copy}: a 6-plain roster hits the plain bound`)
    assert.doesNotMatch(six.errors.join('\n'), /non-evidence/, `${copy}: the cap message never fires without an evidence seat`)
  }
  // validate() threads the knob: one roster, the knob alone flips the verdict
  const cfg = run => ({ run, audit: { roster: [EVIDENCE_SEAT] } })
  assert.equal(validate(cfg({ evidence: true })).valid, true)
  const off = validate(cfg({ evidence: false }))
  assert.equal(off.valid, false)
  assert.match(off.errors.join('\n'), /audit\.roster\[0\]\.agentType "war-evidence-auditor" needs run\.evidence: true/)
  assert.equal(validate(cfg({})).valid, false, 'an absent knob refuses the evidence seat too')
  // the exports: the widen bar holds exactly the evidence lens, and the evidence type is a SEAT_AGENT_TYPES member
  assert.deepEqual(WIDEN_BARRED_LENSES, [EVIDENCE_LENS])
  assert.ok(SEAT_AGENT_TYPES.includes(EVIDENCE_SEAT.agentType))
})

// Seat-shape de-mirror (PIN-15/PIN-16): the war-room seat row and the schemas.md roster row carry the seat
// shape validateRoster itself names in its refusal message (extracted from code, never restated here), name
// SEAT_AGENT_TYPES by export, and point the seat bound, the depth enum and the depth default at validateRoster.
const seatShapeRow = (rel, anchor) => {
  const text = readDoc(rel)
  const at = text.indexOf(anchor)
  assert.ok(at >= 0, `${rel}: seat row anchor ${JSON.stringify(anchor)} not found`)
  const lineEnd = text.indexOf('\n', at)
  return text.slice(at, lineEnd === -1 ? text.length : lineEnd)
}
test('seat-shape de-mirror: war-room SKILL.md and schemas.md roster rows carry validateRoster\'s seat shape and name SEAT_AGENT_TYPES by export (extraction + equality)', () => {
  const shape = validateRoster([42]).errors[0].match(/\{ [^}]* \}/)
  assert.ok(shape, 'validateRoster names the seat shape in its non-object refusal')
  // schemas.md carries two roster rows (the per-task args roster and the config audit.roster); every line
  // that opens a roster literal is a row here (default-deny: a third row would join the check unasked).
  const schemasRows = readDoc('skills/war/references/schemas.md').split('\n').filter(l => l.includes('roster: [ { lens: "correctness"'))
  assert.equal(schemasRows.length, 2, 'schemas.md carries the two roster rows (task args + config audit.roster)')
  const rows = [
    seatShapeRow('skills/war-room/SKILL.md', '- `audit.roster`'),
    ...schemasRows,
  ]
  for (const row of rows) {
    assert.ok(row.includes(shape[0]), `the row must carry the code's seat shape ${shape[0]}: ${row.slice(0, 120)}`)
    assert.match(row, /\bSEAT_AGENT_TYPES\b/, 'the row must name the agentType allowlist by export')
    assert.match(row, /per `validateRoster`/, 'the seat bound, the depth enum and the depth default point at validateRoster')
    assert.doesNotMatch(row, /1[–-]5/, 'the seat bound is not restated')
    assert.doesNotMatch(row, /neighbors/, 'the depth enum is not restated')
    assert.doesNotMatch(row, /omitted → /, 'the depth default is not restated')
  }
  // run.evidence rows (the war-room step-2 whitelist and the schemas.md run key list) de-mirror like maxParallel.
  const warRoomRow = seatShapeRow('skills/war-room/SKILL.md', '- `run.evidence`')
  assert.match(warRoomRow, /never restated here/)
  assert.match(warRoomRow, /no preset sets it/)
  assert.match(warRoomRow, /\bSEAT_AGENT_TYPES\b/, 'the gate names the evidence seat by export')
  assert.doesNotMatch(warRoomRow, /war-evidence-auditor/, 'the evidence member is not restated')
  const schemasKeys = seatShapeRow('skills/war/references/schemas.md', 'run: { roundLimit')
  assert.match(schemasKeys, /\bevidence\b/, 'evidence joins the schemas.md run key list')
  const schemasRow = seatShapeRow('skills/war/references/schemas.md', '// evidence —')
  assert.match(schemasRow, /per war-config\.mjs validate\(\) — never restated here/)
  assert.match(schemasRow, /no preset sets it/)
  assert.match(schemasRow, /\bSEAT_AGENT_TYPES\b/, 'the gate names the evidence seat by export')
  assert.doesNotMatch(schemasRow, /war-evidence-auditor/, 'the evidence member is not restated')
})

// resolveGate (ADR 0036): the inline gate-composition mirror. Extract the arrow body + its own detector
// const and behaviorally compare to canonical resolveGate over the null/empty/plain/pre-composed set — the
// pre-composed case built from the CANONICAL output, so a partial token move (detector const moved in one
// copy only, breaking idempotence) diverges. Registered under the block-head marker's LOGIC_MIRROR entry.
const RG_EXTRACT = /const resolveGate\s*=\s*\(declaredGate\)\s*=>\s*\{([\s\S]*?)\n\}/
const RG_TOKEN_EXTRACT = /const\s+GATE_DISCOVERY_TOKEN\s*=\s*(`[^`]*`)/
test('drift-guard(F07): inline resolveGate mirror equals canonical resolveGate across null/empty/plain/pre-composed cases', () => {
  const rgMatch = templateText.match(RG_EXTRACT)
  assert.ok(rgMatch, 'inline resolveGate arrow not found in workflow-template.js')
  const tokMatch = templateText.match(RG_TOKEN_EXTRACT)
  assert.ok(tokMatch, 'inline GATE_DISCOVERY_TOKEN literal not found in workflow-template.js')
  const inlineToken = new Function(`return (${tokMatch[1]})`)()
  // The extracted body references GATE_DISCOVERY_TOKEN; inject it as a parameter so the closure resolves.
  const inline = new Function('declaredGate', 'GATE_DISCOVERY_TOKEN', rgMatch[1])
  const call = (g) => inline(g, inlineToken)

  const plain = `node --test 'skills/**/*.test.mjs'`
  const cases = [
    'node skills/war/assets/repo-gate.mjs',
    null,                 // null → discovery clause alone
    '',                   // empty → discovery clause alone
    plain,                // plain → composes declared && discovery
    resolveGate(plain),   // pre-composed FROM CANONICAL output → idempotent, returned unchanged
  ]
  for (const g of cases) {
    assert.equal(call(g), resolveGate(g),
      `inline resolveGate diverges from canonical for case ${JSON.stringify(g)}`)
  }
  // The inline detector token must be a real substring of the canonical discovery clause (a token move in
  // the inline copy only would recompose the pre-composed case above — this pins the token to canonical too).
  assert.ok(resolveGate(null).includes(inlineToken),
    'inline GATE_DISCOVERY_TOKEN in workflow-template.js is not a substring of the canonical discovery clause (detector/composer drift)')
})

// ---------------------------------------------------------------------------
// decideLand drift guard (D1): the landDecision + HARD_ESCALATION_REASONS markers
// ---------------------------------------------------------------------------

// Helper: extract the inline hardEscalation + landDecision ternary from workflow-template.js
// and rebuild it as an executable function via new Function — mirroring the spawnOpts/validateRoster
// extract-and-execute pattern so that template-side ternary drift (not just array drift) bites.
function buildInlineDecideLand() {
  // Extract the HARD_ESCALATION_REASONS array literal from the template.
  const herMatch = templateText.match(/const\s+HARD_ESCALATION_REASONS\s*=\s*(\[[^\]]+\])/)
  assert.ok(herMatch, 'HARD_ESCALATION_REASONS not found in workflow-template.js')
  const inlineReasons = JSON.parse(herMatch[1].replace(/'/g, '"'))

  // Extract the inline hardEscalation expression + the 3-branch landDecision ternary.
  // The regex captures from 'const hardEscalation = escalated.some' through 'held:nothing-merged'.
  const ternaryMatch = templateText.match(
    /(const hardEscalation\s*=\s*escalated\.some[\s\S]*?'held:nothing-merged')/
  )
  assert.ok(ternaryMatch, 'inline hardEscalation + landDecision ternary not found in workflow-template.js')

  // Rebuild via new Function — the extracted code references landed, escalated, HARD_ESCALATION_REASONS.
  // Injecting the extracted array as HARD_ESCALATION_REASONS keeps the extraction faithful.
  const fnBody = ternaryMatch[1] + '\nreturn landDecision'
  const fn = new Function('landed', 'escalated', 'HARD_ESCALATION_REASONS', fnBody)
  return ({ landed = [], escalated = [] } = {}) => fn(landed, escalated, inlineReasons)
}

test('drift-guard(F07): inline HARD_ESCALATION_REASONS + decideLand logic equals canonical decideLand — empty landed × empty escalated', () => {
  // Extract the inline HARD_ESCALATION_REASONS, hardEscalation + landDecision ternary — the block
  // under the "landDecision mirrors" / "HARD_ESCALATION_REASONS mirrors" Keep-in-sync markers.
  // Uses new Function to execute the LIVE template code so ternary-level drift is detected (not just array drift).
  const inlineDecideLand = buildInlineDecideLand()

  // empty landed × empty escalated → 'held:nothing-merged'
  const args1 = { landed: [], escalated: [] }
  assert.equal(inlineDecideLand(args1), decideLand(args1),
    'inline decideLand(empty,empty) diverges from canonical')
})

test('drift-guard(F07): inline decideLand — non-empty landed × empty escalated → landed', () => {
  const inlineDecideLand = buildInlineDecideLand()

  const args2 = { landed: ['t1', 't2'], escalated: [] }
  assert.equal(inlineDecideLand(args2), decideLand(args2), 'inline decideLand(landed,empty) diverges')
  assert.equal(inlineDecideLand(args2), 'landed', 'expected "landed"')
})

test('drift-guard(F07): inline decideLand — non-empty landed × escalated with a HARD reason → held:escalation', () => {
  const inlineDecideLand = buildInlineDecideLand()

  // All 6 hard reasons must individually hold the land
  for (const reason of HARD_ESCALATION_REASONS) {
    const args = { landed: ['t1'], escalated: [{ task: 't2', reason }] }
    assert.equal(inlineDecideLand(args), decideLand(args),
      `inline decideLand diverges for hard reason "${reason}"`)
    assert.equal(inlineDecideLand(args), 'held:escalation',
      `hard reason "${reason}" must yield held:escalation`)
  }
})

test('drift-guard(F07): inline decideLand — empty landed × escalated with SOFT reason → held:nothing-merged', () => {
  const inlineDecideLand = buildInlineDecideLand()

  // A SOFT reason (env-blocked is not in HARD_ESCALATION_REASONS) + no landed → held:nothing-merged
  const args = { landed: [], escalated: [{ task: 't1', reason: 'env-blocked' }] }
  assert.equal(inlineDecideLand(args), decideLand(args),
    'inline decideLand diverges for soft reason "env-blocked"')
  assert.equal(inlineDecideLand(args), 'held:nothing-merged',
    'soft reason with no landed → held:nothing-merged')
})

test('drift-guard(F07): inline decideLand — empty landed × HARD escalation → held:escalation', () => {
  const inlineDecideLand = buildInlineDecideLand()

  // empty-landed × HARD-escalation → held:escalation (not held:nothing-merged)
  const args = { landed: [], escalated: [{ task: 't1', reason: HARD_ESCALATION_REASONS[0] }] }
  assert.equal(inlineDecideLand(args), decideLand(args),
    'inline decideLand(empty,HARD) diverges from canonical')
  assert.equal(inlineDecideLand(args), 'held:escalation',
    'empty-landed × HARD-escalation must yield held:escalation')
})

test('drift-guard(F07): inline decideLand — non-empty landed × SOFT escalation → landed', () => {
  const inlineDecideLand = buildInlineDecideLand()

  // non-empty-landed × SOFT-escalation → landed (soft escalation does not hold the land)
  const args = { landed: ['t1'], escalated: [{ task: 't2', reason: 'env-blocked' }] }
  assert.equal(inlineDecideLand(args), decideLand(args),
    'inline decideLand(non-empty,SOFT) diverges from canonical')
  assert.equal(inlineDecideLand(args), 'landed',
    'non-empty-landed × SOFT-escalation must yield landed')
})

test('drift-guard(F07): inline HARD_ESCALATION_REASONS equals the canonical export exactly (L1 unify)', () => {
  // L1 (unify): 'unrunnable-deps' is now in land-decision.mjs too — inline and canonical are IDENTICAL
  // (7 members each, no scheduler-local divergence). Exact equality, order-insensitive.
  const herMatch = templateText.match(/const\s+HARD_ESCALATION_REASONS\s*=\s*(\[[^\]]+\])/)
  assert.ok(herMatch, 'HARD_ESCALATION_REASONS not found in workflow-template.js')
  const inlineReasons = JSON.parse(herMatch[1].replace(/'/g, '"'))
  assert.deepEqual([...inlineReasons].sort(), [...HARD_ESCALATION_REASONS].sort(),
    'inline HARD_ESCALATION_REASONS must equal the canonical export exactly (no divergence)')
})

test('drift-guard(F07): inline SOFT_ENV_REASONS equals the canonical export exactly (#1411 soft env pair)', () => {
  // Task 2.1(c)(ii): the soft env/infra pair (env-blocked, env-died) is canonical in land-decision.mjs
  // with a hand-mirrored inline copy beside the HARD mirror. Exact equality, order-insensitive.
  const softMatch = templateText.match(/const\s+SOFT_ENV_REASONS\s*=\s*(\[[^\]]+\])/)
  assert.ok(softMatch, 'SOFT_ENV_REASONS not found in workflow-template.js')
  const inlineSoft = JSON.parse(softMatch[1].replace(/'/g, '"'))
  assert.deepEqual([...inlineSoft].sort(), [...SOFT_ENV_REASONS].sort(),
    'inline SOFT_ENV_REASONS must equal the canonical export exactly (no divergence)')
})

test('drift-guard(F07): barrier-list — inline BARRIER_TOKENS equals the canonical export exactly (in-band-absorb-default D1)', () => {
  // The seat's structured `barrier` enum is canonical in land-decision.mjs with a hand-mirrored inline
  // copy above AUDIT_VERDICT (the schema enum and the dispatched DISPOSITION RULE render from it).
  // Exact equality, order-insensitive.
  const m = templateText.match(/const\s+BARRIER_TOKENS\s*=\s*(\[[^\]]+\])/)
  assert.ok(m, 'BARRIER_TOKENS not found in workflow-template.js')
  const inline = JSON.parse(m[1].replace(/'/g, '"'))
  assert.deepEqual([...inline].sort(), [...BARRIER_TOKENS].sort(),
    'inline BARRIER_TOKENS must equal the canonical export exactly (no divergence)')
})

test('drift-guard(F07): sweep-exclude — inline RELEASE_SLOT_FILES equals the canonical export exactly (in-band-absorb-default D2)', () => {
  // The two pure version-slot JSONs are canonical in land-decision.mjs with a hand-mirrored inline
  // copy beside BARRIER_TOKENS; aceEligible and the sweep exclusion set derive their basename
  // refusal from the mirror. Exact equality, order-insensitive.
  const m = templateText.match(/const\s+RELEASE_SLOT_FILES\s*=\s*(\[[^\]]+\])/)
  assert.ok(m, 'RELEASE_SLOT_FILES not found in workflow-template.js')
  const inline = JSON.parse(m[1].replace(/'/g, '"'))
  assert.deepEqual([...inline].sort(), [...RELEASE_SLOT_FILES].sort(),
    'inline RELEASE_SLOT_FILES must equal the canonical export exactly (no divergence)')
})

test('drift-guard(F07): demote-census — inline DEMOTE_REASONS equals the canonical export exactly (in-band-absorb-default D13)', () => {
  // The closed follow-up demotion prefix enum is canonical in land-decision.mjs with a hand-mirrored
  // inline copy beside RELEASE_SLOT_FILES; demote() validates every follow-up reason against the
  // inline copy at runtime. Exact equality, order-insensitive.
  const m = templateText.match(/const\s+DEMOTE_REASONS\s*=\s*(\[[^\]]+\])/)
  assert.ok(m, 'DEMOTE_REASONS not found in workflow-template.js')
  const inline = JSON.parse(m[1].replace(/'/g, '"'))
  assert.deepEqual([...inline].sort(), [...DEMOTE_REASONS].sort(),
    'inline DEMOTE_REASONS must equal the canonical export exactly (no divergence)')
})

test('drift-guard(F07): finding-class — inline FINDING_CLASSES equals the canonical export exactly (late-defects D24)', () => {
  // The seat's findingClass enum is canonical in land-decision.mjs with a hand-mirrored inline copy
  // beside DEMOTE_REASONS; AUDIT_VERDICT, normalizeFinding and the DISPOSITION RULE read the inline
  // copy. Exact equality, order-insensitive.
  const m = templateText.match(/const\s+FINDING_CLASSES\s*=\s*(\[[^\]]+\])/)
  assert.ok(m, 'FINDING_CLASSES not found in workflow-template.js')
  const inline = JSON.parse(m[1].replace(/'/g, '"'))
  assert.deepEqual([...inline].sort(), [...FINDING_CLASSES].sort(),
    'inline FINDING_CLASSES must equal the canonical export exactly (no divergence)')
})

// ---------------------------------------------------------------------------
// Classifying meta-guard (D3): every Keep-in-sync/Mirror-of marker is accounted for
// ---------------------------------------------------------------------------
// Markers are NOT 1:1 with drift tests (anchored by construct, not line number):
//   the combined spawnOpts/validateRoster/widenRoster marker → logic-mirror (1 marker, 3 drift-test families)
//   the landDecision marker → logic-mirror covering landDecision (decideLand)
//   the HARD_ESCALATION_REASONS marker → logic-mirror (same decideLand block)
//   the SOFT_ENV_REASONS marker (#1411) → logic-mirror (its own inline-equality drift test)
//   the BARRIER_TOKENS marker (in-band-absorb-default D1) → logic-mirror (its own inline-equality drift test)
//   the RELEASE_SLOT_FILES marker (in-band-absorb-default D2) → logic-mirror (its own inline-equality drift test)
//   the DEMOTE_REASONS marker (in-band-absorb-default D13) → logic-mirror (its own inline-equality drift test)
//   the FINDING_CLASSES marker (late-defects D24) → logic-mirror (its own inline-equality drift test)
//   the run.provision data-mirror marker → data-mirror (field names) — allowlisted, no behavioral test
// A marker not in either registry → test fails.

test('meta-guard(F07): all Keep-in-sync/Mirror-of markers in workflow-template.js are classified (logic-mirror registry + data-mirror allowlist)', () => {
  // Scan for every Keep-in-sync / Mirror-of / MIRROR-of marker in the template.
  // Strategy: collect every comment line containing these keywords.
  // NOTE: use a NON-global /i regex in the filter predicate — a /gi regex is stateful
  // (.test() advances lastIndex), causing consecutive matching lines to be silently dropped.
  const markerFilterPattern = /Keep in sync|Mirror of|MIRROR of/i
  const lines = templateText.split('\n')
  const markerLines = lines
    .map((line, idx) => ({ line: line.trim(), lineNum: idx + 1 }))
    .filter(({ line }) => markerFilterPattern.test(line))

  // Registry of LOGIC mirrors → each must have ≥1 registered drift test (keyed by a stable identifier).
  // The identifier is a substring of the marker text (robust to line-number shifts).
  const LOGIC_MIRROR_REGISTRY = new Map([
    // Combined marker: "Mirror of war-config.mjs spawnOpts/validateRoster/widenRoster/resolveWidenSource/resolveGate … Keep in sync"
    // → covered by the spawnOpts + validateRoster + widenRoster + resolveWidenSource + resolveGate drift tests
    ['spawnOpts/validateRoster/widenRoster', ['drift-guard(F07): inline spawnOpts', 'drift-guard(F07): inline validateRoster', 'drift-guard(F07): inline widenRoster', 'drift-guard(F07): inline resolveWidenSource', 'drift-guard(F07): inline resolveGate']],
    // Marker: "landDecision mirrors land-decision.mjs (decideLand) … Keep in sync"
    // → covered by decideLand drift tests
    ['landDecision mirrors', ['drift-guard(F07): inline HARD_ESCALATION_REASONS + decideLand', 'drift-guard(F07): inline decideLand']],
    // Marker: "HARD_ESCALATION_REASONS mirrors land-decision.mjs export … Keep in sync"
    // → covered by the same decideLand drift tests
    ['HARD_ESCALATION_REASONS mirrors', ['drift-guard(F07): inline HARD_ESCALATION_REASONS + decideLand', 'drift-guard(F07): inline decideLand']],
    // Marker (#1411): "SOFT_ENV_REASONS mirrors land-decision.mjs export … Keep in sync"
    // → covered by its own inline-equality drift test (the D2 registry row in
    // workflow-template.engine-1.test.mjs deepEquals the pair independently).
    ['SOFT_ENV_REASONS mirrors', ['drift-guard(F07): inline SOFT_ENV_REASONS']],
    // Marker (in-band-absorb-default D1): "BARRIER_TOKENS mirrors land-decision.mjs export … Keep in sync"
    // → covered by its own inline-equality drift test (the D2 registry `barrier-list` rows in
    // workflow-template.engine-1.test.mjs bind the card sentence and the eligibility-doc list too).
    ['BARRIER_TOKENS mirrors', ['drift-guard(F07): barrier-list — inline BARRIER_TOKENS']],
    // Marker (in-band-absorb-default D2): "RELEASE_SLOT_FILES mirrors land-decision.mjs export … Keep in sync"
    // → covered by its own inline-equality drift test (the D2 registry `sweep-exclude` row in
    // workflow-template.engine-1.test.mjs binds the inline copy too). Registry count: 7 logic-mirror keys → 8.
    ['RELEASE_SLOT_FILES mirrors', ['drift-guard(F07): sweep-exclude — inline RELEASE_SLOT_FILES']],
    // Marker (in-band-absorb-default D13): "DEMOTE_REASONS mirrors land-decision.mjs export … Keep in sync"
    // → covered by its own inline-equality drift test (the D2 registry `demote-census` row in
    // workflow-template.engine-1.test.mjs binds the inline copy too). Registry count: 8 → 9.
    ['DEMOTE_REASONS mirrors', ['drift-guard(F07): demote-census — inline DEMOTE_REASONS']],
    // Marker (late-defects D24): "FINDING_CLASSES mirrors land-decision.mjs export … Keep in sync"
    // → covered by its own inline-equality drift test (the D2 registry `finding-class` rows in
    // workflow-template.engine-1.test.mjs bind the inline copy and the card sentence too).
    ['FINDING_CLASSES mirrors', ['drift-guard(F07): finding-class — inline FINDING_CLASSES']],
    // Marker (absorb-budget, D5): "Mirror of DEFAULTS.run.absorbRounds in war-config.mjs — keep in sync"
    // → covered by the absorbRounds fallback drift guard (the roundLimit-fallback idiom).
    ['Mirror of DEFAULTS.run.absorbRounds', ['drift-guard(F07): absorb-budget — absorbRounds fallback']],
  ])

  // DATA mirrors → allowlisted (field names, no canonical function to behavioral-test).
  const DATA_MIRROR_ALLOWLIST = [
    // Marker: "This is a MIRROR of war-config.mjs's run.provision/run.provisionSource reads".
    // 'This is a MIRROR of' is the marker's exact lead-in (the marker line ends there; the field
    // tokens sit on the following line). The meta-guard scans line-by-line, so the lead-in
    // fragment needs this anchored entry.
    'This is a MIRROR of',
    'run.provision/run.provisionSource',
    'provisionSource reads',
  ]

  const unaccounted = []
  for (const { line, lineNum } of markerLines) {
    // Check if this marker line is covered by a logic-mirror registry entry.
    let isLogicMirror = false
    for (const [key] of LOGIC_MIRROR_REGISTRY) {
      if (line.includes(key)) { isLogicMirror = true; break }
    }
    if (isLogicMirror) continue

    // Check if this marker line is in the data-mirror allowlist.
    let isDataMirror = false
    for (const allowed of DATA_MIRROR_ALLOWLIST) {
      if (line.includes(allowed)) { isDataMirror = true; break }
    }
    if (isDataMirror) continue

    // Neither: unaccounted marker
    unaccounted.push({ lineNum, line })
  }

  assert.deepEqual(
    unaccounted,
    [],
    `Unaccounted Keep-in-sync/Mirror-of markers found in workflow-template.js.\n` +
    `Each must be either (a) registered in LOGIC_MIRROR_REGISTRY with ≥1 behavioral drift test, ` +
    `or (b) allowlisted in DATA_MIRROR_ALLOWLIST (data-flow fields, no canonical function).\n` +
    `Unaccounted markers:\n` +
    unaccounted.map(m => `  line ${m.lineNum}: ${m.line}`).join('\n')
  )

  // Second half of the meta-guard: verify that every drift test NAME registered in
  // LOGIC_MIRROR_REGISTRY's VALUES actually EXISTS in this test file.
  //
  // Without this, the registry values are decorative — deleting a drift test while
  // leaving the template marker + registry entry intact would keep the first assertion
  // green (marker is classified) while the behavioral coverage is silently gone.
  //
  // Strategy: read this test file's own source and check each registered name string
  // appears as a literal `test('<name>` or `test("<name>` substring.
  const thisFileText = readFileSync(fileURLToPath(import.meta.url), 'utf8')

  const missingDriftTests = []
  for (const [key, testNames] of LOGIC_MIRROR_REGISTRY) {
    for (const testName of testNames) {
      // A test definition looks like: test('drift-guard(F07): inline spawnOpts...')
      // We check for test('<testName> (starts-with match, robust to varying suffixes).
      const singleQuote = `test('${testName}`
      const doubleQuote = `test("${testName}`
      if (!thisFileText.includes(singleQuote) && !thisFileText.includes(doubleQuote)) {
        missingDriftTests.push({ key, testName })
      }
    }
  }

  assert.deepEqual(
    missingDriftTests,
    [],
    `LOGIC_MIRROR_REGISTRY references drift-test names that do not exist in this test file.\n` +
    `A registered test name must appear as a literal test('<name>...) definition.\n` +
    `Deleting a drift test without removing it from LOGIC_MIRROR_REGISTRY is not allowed.\n` +
    `Missing drift tests:\n` +
    missingDriftTests.map(m => `  registry key "${m.key}" → test name "${m.testName}"`).join('\n')
  )

  // Exact-membership assertions for DATA_MIRROR_ALLOWLIST (T1.6):
  // The bare catch-all 'MIRROR of' has been replaced with the anchored 'This is a MIRROR of'.
  assert.ok(!DATA_MIRROR_ALLOWLIST.includes('MIRROR of'),
    "DATA_MIRROR_ALLOWLIST must not contain the bare catch-all 'MIRROR of' (use 'This is a MIRROR of' instead)")
  assert.ok(DATA_MIRROR_ALLOWLIST.includes('This is a MIRROR of'),
    "DATA_MIRROR_ALLOWLIST must contain the anchored entry 'This is a MIRROR of'")
})

test('meta-guard(F07): sanity — exactly 10 Keep-in-sync/Mirror-of markers exist (run.provision data mirror; spawnOpts/validateRoster/widenRoster; landDecision; HARD_ESCALATION_REASONS; SOFT_ENV_REASONS; absorbRounds fallback; BARRIER_TOKENS; RELEASE_SLOT_FILES; DEMOTE_REASONS; FINDING_CLASSES)', () => {
  // This test guards against silent marker addition (a new mirror that skips the registry).
  // Anchored by construct, not line number. If you add a new mirror, update BOTH the
  // registry/allowlist above AND bump this count. 7 → 9 (in-band-absorb-default Phase 4: the
  // RELEASE_SLOT_FILES and DEMOTE_REASONS mirrors); 9 → 10 (late-defects Task 2.1: FINDING_CLASSES).
  const count = templateText.split('\n').filter(line => /Keep in sync|Mirror of|MIRROR of/i.test(line)).length
  assert.equal(count, 10,
    `Expected exactly 10 Keep-in-sync/Mirror-of marker lines in workflow-template.js, found ${count}.\n` +
    `If you added a new mirror, register it in the LOGIC_MIRROR_REGISTRY or DATA_MIRROR_ALLOWLIST and bump this count.`
  )
})

test('refiner recovery tier: defaults, partial overrides and validation are independent of routine refiner', () => {
  assert.deepEqual(DEFAULTS.agents.refiner.recovery, { model: 'opus', effort: 'high' })
  const c = fillDefaults({ agents: { refiner: { model: 'sonnet', effort: 'medium', recovery: { model: 'fable', effort: 'default' } } } })
  assert.equal(c.agents.refiner.model, 'sonnet')
  assert.deepEqual(c.agents.refiner.recovery, { model: 'fable', effort: 'default' })
  assert.equal(validate(c).valid, true)
  for (const recovery of [null, [], { model: 'invalid' }, { effort: 'invalid' }, { surprise: true }]) {
    const v = validate({ agents: { refiner: { recovery } } })
    assert.equal(v.valid, false, JSON.stringify(recovery))
    assert.ok(v.errors.some(e => e.includes('agents.refiner.recovery')))
  }
})

// #2549 / #2550 (PIN-9, PIN-14): the provision and evidence tiers have no DEFAULTS entry and no preset
// value, and are validated like agents.refiner.recovery. Delete-the-feature: drop either key from the
// validate loop → the bad blocks below validate and these rows red.
for (const tier of ['provision', 'evidence']) {
  test(`agents.refiner.${tier}: no default, no preset value, a set tier validates, a bad block or unknown sub-key reds`, () => {
    assert.equal(DEFAULTS.agents.refiner[tier], undefined, `agents.refiner.${tier} has no DEFAULTS entry`)
    for (const preset of Object.keys(PRESETS)) assert.equal(presetConfig(preset).agents.refiner[tier], undefined, `${preset} sets no agents.refiner.${tier}`)
    const ok = validate({ agents: { refiner: { [tier]: { model: 'haiku', effort: 'low' } } } })
    assert.equal(ok.valid, true, ok.errors.join('\n'))
    for (const block of [null, [], { model: 'invalid', effort: 'low' }, { model: 'haiku', effort: 'invalid' }, { model: 'haiku', effort: 'low', surprise: true }]) {
      const v = validate({ agents: { refiner: { [tier]: block } } })
      assert.equal(v.valid, false, JSON.stringify(block))
      assert.ok(v.errors.some(e => e.includes(`agents.refiner.${tier}`)), v.errors.join('\n'))
    }
  })
}
