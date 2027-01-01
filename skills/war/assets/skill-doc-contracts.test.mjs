import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { DEFAULTS } from './war-config.mjs'

// Doc-contract drift guards (plan: drift-guards-for-mirrored-and-asserted-facts, Task 1.4).
// Root is resolved from import.meta.url — NEVER process.cwd() (subagent cwd is the main repo;
// cwd resets between bash calls). HERE = skills/war/assets.
// ponytail: deliberately regex/JSON extraction, not a markdown AST parser — the registry/prose
// guards in this campaign take extraction+equality as the ceiling, no AST scanner.
// Maintenance rule: a sanctioned rewrite of a guarded claim updates its row in the SAME commit —
// this file is where revert-pressure lands when a row reds; correct the row to the new truth,
// never delete or weaken it to make a reword pass.
const HERE = dirname(fileURLToPath(import.meta.url))
const skillMd = readFileSync(join(HERE, '..', 'SKILL.md'), 'utf8')
// Prompt-surface simplification (spec §4.3): tier-2+ SKILL.md blocks moved verbatim into
// references/ — presence keys relocate their read to the destination file; OLD-absent keys widen
// to a UNION over origin + every destination (adjudication I).
const resumeMd = readFileSync(join(HERE, '..', 'references', 'resume-and-recovery.md'), 'utf8')
const dockerMd = readFileSync(join(HERE, '..', 'references', 'docker-gate.md'), 'utf8')
const setupRefMd = readFileSync(join(HERE, '..', 'references', 'setup.md'), 'utf8')
// #2635: the Gate 2 promotion steps and pointer duty, evicted from SKILL.md (D22/D33 read them here).
const publicationMd = readFileSync(join(HERE, '..', 'references', 'learnings-publication.md'), 'utf8')
const submoduleMd = readFileSync(join(HERE, '..', 'references', 'submodule-flows.md'), 'utf8')
const tour = JSON.parse(
  readFileSync(join(HERE, '..', '..', '..', '.tours', 'architect-war-system.tour'), 'utf8'),
)
// Spec-truth guards (D15–D17) read the ratified design specs directly — same construct-anchored
// extraction style as the SKILL.md/tour rows above.
const specCasIsolation = readFileSync(
  join(HERE, '..', '..', '..', 'docs', 'specs', '2026-06-25-concurrent-run-land-isolation-design.md'),
  'utf8',
)
const specProseDrift = readFileSync(
  join(HERE, '..', '..', '..', 'docs', 'specs', '2026-07-12-prose-drift-corrections-design.md'),
  'utf8',
)
// Glossary + contract reads (D19/D20) — same construct-anchored style as the rows above.
// GLOSSARY.md is the repo-root ubiquitous-language glossary; schemas.md is the war skill's contract
// sheet (skills/war/references/), so the two roots differ — each resolved from HERE, never cwd;
// run-manifest.md is the war skill's cold per-stamp reference, same root as schemas.md.
const glossaryMd = readFileSync(join(HERE, '..', '..', '..', 'GLOSSARY.md'), 'utf8')
// The Layer 1 router (#2636). OLD-absent sweeps scan it beside the glossary: it is a live,
// prompt-bearing surface, so a retired shape written there must still red.
const routerMd = readFileSync(join(HERE, '..', '..', '..', 'CONTEXT.md'), 'utf8')
const schemasMd = readFileSync(join(HERE, '..', 'references', 'schemas.md'), 'utf8')
const runManifestMd = readFileSync(join(HERE, '..', 'references', 'run-manifest.md'), 'utf8')
// (D23) This file's FIRST `docs/adr/` read — same construct-anchored style, third root.
const adr0037 = readFileSync(
  join(HERE, '..', '..', '..', 'docs', 'adr', '0037-run-scoped-staged-phase-scripts.md'),
  'utf8',
)
// (D25) The two surfaces of ONE cross-ADR prose mirror — 0040 §B is the canonical source, 0019's
// class-routes paragraph (its folded 2026-07-24 section) the mirror site. Both are read so a per-surface revert reds (ADR 0025's mirror registry).
const adr0019 = readFileSync(
  join(HERE, '..', '..', '..', 'docs', 'adr', '0019-target-derived-execution-values.md'),
  'utf8',
)
const adr0040 = readFileSync(
  join(HERE, '..', '..', '..', 'docs', 'adr', '0040-environment-class-gate-failures-earn-one-retry.md'),
  'utf8',
)
// (D26) The audit-evidence-precedence doctrine's glossary mirror — GLOSSARY.md `### Audit` terms
// restate ADR 0041's D3 conflict semantics and lessons floor rule (ADR 0025 same-task mirror guard).
const adr0041 = readFileSync(
  join(HERE, '..', '..', '..', 'docs', 'adr', '0041-audit-evidence-precedence.md'),
  'utf8',
)
// (D29) The prompt-surface-budgets doctrine's canonical record plus its two prose mirror surfaces
// beyond GLOSSARY.md (read via glossaryMd above): CLAUDE.md's hot/cold-law summary, and the budget
// suite's header formula comment — the ×1.10/×1.25 numeric pair's ONLY mirror block (neither
// prose summary carries the numbers; verified at this task's base).
const adr0042 = readFileSync(
  join(HERE, '..', '..', '..', 'docs', 'adr', '0042-prompt-surface-budgets.md'),
  'utf8',
)
const claudeMd = readFileSync(join(HERE, '..', '..', '..', 'CLAUDE.md'), 'utf8')
const budgetSuiteSrc = readFileSync(join(HERE, 'prompt-surface-budgets.test.mjs'), 'utf8')
// (D9) The submodule-mutation floor's two surfaces: the refiner card that SHOWS the invocation
// (fourth root — agents/, alongside skills/, docs/ and the repo root above) and the script that
// PRINTS its own usage. The basename is a const so this file can build its patterns from it and
// never spell the retired flag-first byte-run — see the D9 block at the end of this file.
const FLOOR_SCRIPT = 'assert-no-submodule-mutation.sh'
const refinerCard = readFileSync(join(HERE, '..', '..', '..', 'agents', 'war-refiner.md'), 'utf8')
// The disposition-eligibility reference — read for the source-derivable absorb-eligibility
// presence guard (realized-absorb-rate Task 3.3, re-anchored by ask-disposition Task 1.1): the
// clarification lives in the evicted eligibility blockquotes, whose home is now
// skills/war/references/disposition-eligibility.md (the card keeps a trigger pointer); it is
// never mirrored into auditPrompt() or the DISPOSITION RULE sentences.
const eligibilityRef = readFileSync(
  join(HERE, '..', 'references', 'disposition-eligibility.md'),
  'utf8',
)
const floorScriptSrc = readFileSync(join(HERE, FLOOR_SCRIPT), 'utf8')
// (refiner-evict) The ADR 0042 eviction of the refiner card's `## Gate-failure classification`
// section (plan 2026-09-03-in-band-absorb-default, D12 · Task 2.1) — the new references home and
// the two references files whose in-card `#gate-failure-classification` anchors were re-keyed.
const gateFailureMd = readFileSync(
  join(HERE, '..', 'references', 'gate-failure-classification.md'),
  'utf8',
)
const budgetRaiseFloorMd = readFileSync(
  join(HERE, '..', 'references', 'budget-raise-floor.md'),
  'utf8',
)
const refinerRecoveryMd = readFileSync(
  join(HERE, '..', 'references', 'refiner-recovery.md'),
  'utf8',
)
// (D34–D36) The authoring-side-verification glossary mirrors (plan 2026-08-24, Task 2.3): the
// war-strategy authoring surfaces are the canonical homes the new/converged glossary
// entries restate — SKILL.md §3's rule 8 + §2's oracle-duality bullet, the interview doctrine's
// pin-ledger/recon-lane/probe law, and the strategy-verifier charter. Read here so each mirror
// row can assert BOTH surfaces (ADR 0025: a one-sided edit reds).
const warStrategySkillMd = readFileSync(
  join(HERE, '..', '..', 'war-strategy', 'SKILL.md'),
  'utf8',
)
const planInterviewMd = readFileSync(
  join(HERE, '..', '..', 'war-strategy', 'references', 'plan-interview.md'),
  'utf8',
)
const verifierCharterMd = readFileSync(
  join(HERE, '..', '..', 'war-strategy', 'references', 'strategy-verifier.md'),
  'utf8',
)
// (D36, re-bind #1652/#1676) The Evidence-artifacts duty's THREE normative homes, all landed since
// the row was first authored against the consumption surface alone: ADR 0044's `### Evidence-duty
// home` section (the decision record), `/survey-corps` Step 0.3's issue template, and the clustered
// filing prompt's emission clause in the engine template (the /war filing site). The recorded
// [[guard-duty-authored-in-an-earlier-phase-cannot-bind-a-normative-home-landing-in-a-later-phase]]
// lesson is exactly this row's history — the homes landed a phase later, so the binding is made
// here, not left on the one generic consumption-surface key.
const adr0044 = readFileSync(
  join(HERE, '..', '..', '..', 'docs', 'adr', '0044-authoring-contract-and-merged-artifact.md'),
  'utf8',
)
// ADR 0044's body: the whole ADR minus its two records (ADR 0063 Decision 5), the
// `## Considered options` section and the `## Decision log` section (D34's OLD-absent home).
const adr0044Body = adr0044
  .replace(/^## Considered options\n[\s\S]*?(?=^## )/m, '')
  .replace(/^## Decision log\n[\s\S]*$/m, '')
const surveyCorpsSkillMd = readFileSync(
  join(HERE, '..', '..', 'survey-corps', 'SKILL.md'),
  'utf8',
)
const workflowTemplateSrc = readFileSync(join(HERE, 'workflow-template.js'), 'utf8')
// (D37–D42) The ask-disposition surfaces (#1550; plan 2026-08-25-ask-disposition, Task 2.3):
// ADR 0013's `### The \`ask\` disposition` section (the folded 2026-08-25 amendment) is the
// canonical decision record the new glossary terms restate; ADR 0012's Decision item 5 carries the
// pointer; design.md + file-followups.md carry the
// Task 2.2 reference mirrors; war-review's SKILL.md is the canonical home of the grind-measurement
// doctrine. Read here so every mirror row asserts BOTH surfaces (ADR 0025: a one-sided edit reds).
const adr0013 = readFileSync(
  join(HERE, '..', '..', '..', 'docs', 'adr', '0013-commanders-intent-and-disposition-routing.md'),
  'utf8',
)
// ADR 0013's body: the whole ADR minus its two records (ADR 0063 Decision 5), the
// `## Considered options` section and the `## Decision log` section. Consequences and References
// are body and stay in.
const adr0013Body = adr0013
  .replace(/^## Considered options\n[\s\S]*?(?=^## )/m, '')
  .replace(/^## Decision log\n[\s\S]*$/m, '')
const adr0012 = readFileSync(
  join(HERE, '..', '..', '..', 'docs', 'adr', '0012-intra-phase-visibility-and-phase-close-sweep.md'),
  'utf8',
)
const designRefMd = readFileSync(join(HERE, '..', 'references', 'design.md'), 'utf8')
const fileFollowupsMd = readFileSync(join(HERE, '..', 'references', 'file-followups.md'), 'utf8')
const auditorCard = readFileSync(join(HERE, '..', '..', '..', 'agents', 'war-auditor.md'), 'utf8')
const servitorCard = readFileSync(join(HERE, '..', '..', '..', 'agents', 'war-servitor.md'), 'utf8')
const gastownMd = readFileSync(join(HERE, '..', 'references', 'gastown-design-params.md'), 'utf8')
const warReviewSkillMd = readFileSync(
  join(HERE, '..', '..', 'war-review', 'SKILL.md'),
  'utf8',
)

// Strip comment leaders BEFORE whitespace-normalizing, then collapse every whitespace run to one
// space — the recorded doc-cascade sweep trap ([[repo-doc-sweep-needs-leader-strip-before-whitespace-normalize-before-grep]]):
// normalizing first glues `#`/`//`/`>` leaders into the sentence, and a clause wrapped at ~100
// columns never matches a contiguous key. Markdown bold `*` is deliberately NOT treated as a leader
// in these two files — stripping it would mangle the very `**term**` markers the blocks extract by.
const norm = (s) =>
  s.split('\n').map((l) => l.replace(/^\s*(?:\/\/+|>+|#+)\s?/, '')).join(' ').replace(/\s+/g, ' ')

// (D10) The Checkpoint classification ladder's routing predicates are the source of truth; each
// class's inline example list must map to its predicate. The recorded regression
// ([[held-workflow-error-infra-death-prose-mismatch]]): infra-death (timeout / killed /
// non-completed) belongs to held:phase-incomplete and must NEVER migrate into the
// held:workflow-error class-examples list. Located by construct (the `status !== "completed"`
// rule and the `held:workflow-error` outcome bullet), not by line number.
test('D10 — held:workflow-error class examples exclude infra-death (which routes held:phase-incomplete)', () => {
  // Rule 1 of the fail-closed ladder: `status !== "completed"` → its target class + predicate text.
  const rule1 = skillMd.match(
    /If `status !== "completed"`\s*\(([^)]*)\)\s*→ classify as `(held:[a-z-]+)`/,
  )
  assert.ok(rule1, 'could not locate the `status !== "completed"` classification rule in SKILL.md')
  assert.equal(
    rule1[2],
    'held:phase-incomplete',
    'the infra-death predicate (status !== "completed") must route to held:phase-incomplete',
  )
  const predicate = rule1[1].toLowerCase()

  // The infra-death vocabulary the predicate claims for held:phase-incomplete. Asserting these
  // are present in the predicate binds this denylist to the doc's own wording — if the predicate
  // is reworded away from these terms, this guard fails loudly and must be updated deliberately.
  const INFRA_DEATH = ['timed out', 'killed']
  for (const term of INFRA_DEATH) {
    assert.ok(
      predicate.includes(term),
      `the held:phase-incomplete predicate should name infra-death term "${term}" (reworded? update this guard)`,
    )
  }

  // Isolate the held:workflow-error outcome bullet by construct (marker → next held:* bullet).
  // Relocated read: the outcome-handling bullets moved verbatim into references/resume-and-recovery.md.
  const wfErr = resumeMd.match(/- \*\*`held:workflow-error`[\s\S]*?(?=\n\s*- \*\*`held:)/)
  assert.ok(wfErr, 'could not locate the held:workflow-error outcome bullet in references/resume-and-recovery.md')
  const examples = wfErr[0].match(
    /\*\*Class examples\*\*(.*?)(?:Those never route|The documented exit)/s,
  )
  assert.ok(examples, 'could not locate the "Class examples" list inside the held:workflow-error bullet')
  const examplesText = examples[1].toLowerCase()

  for (const term of INFRA_DEATH) {
    assert.ok(
      !examplesText.includes(term),
      `infra-death term "${term}" must NOT appear in the held:workflow-error class examples — ` +
        `it routes held:phase-incomplete ([[held-workflow-error-infra-death-prose-mismatch]])`,
    )
  }
})

// (D12) Tour step 17 (the step whose file is land-decision.mjs) is mechanism-style narrative: it
// describes the mirror invariant and names the guard that holds it, with NO snapshot member count
// and NO line-number reference. Located by its `file` construct, not step index. The live rot this
// replaces was "lists 8 reasons — the same 8" and "workflow-template.js (≈841)".
// [[tour-narrative-can-assert-a-false-code-fact-that-survives-until-a-doc-sweep-catches-it]]
test('D12 — tour step 17 (land-decision.mjs) carries no member count / line-number reference', () => {
  const step = tour.steps.find((s) => s.file === 'skills/war/assets/land-decision.mjs')
  assert.ok(step, 'could not find the tour step whose file is land-decision.mjs')
  const desc = step.description

  const FORBIDDEN = [
    { re: /\d+\s+reasons?/i, label: 'member count ("N reasons")' },
    { re: /same\s+\d+/i, label: 'snapshot count ("same N")' },
    { re: /≈\s*\d+/, label: 'approximate line-number reference ("≈N")' },
  ]
  for (const { re, label } of FORBIDDEN) {
    const hit = desc.match(re)
    assert.ok(!hit, `tour step 17 must not carry a ${label}; found: ${hit ? hit[0] : ''}`)
  }

  // Non-vacuity: the step must actually name the mirror invariant + its guard (so the grep above
  // is asserting against real mechanism-narrative, not an emptied-out step).
  assert.match(
    desc,
    /mirror-registry drift-guard/i,
    'tour step 17 should name the mirror-registry drift-guard that holds the mirrors identical',
  )
})

// (#2089) The D13 and D14 union scans read skills/war/SKILL.md plus a HAND-KEPT list of
// skills/war/references/ docs. A hand list fails open: the #2635 eviction home
// `learnings-publication.md` joined neither scan until an audit caught it. So each scan carries a
// directory-scan census below: a FLAT `readdirSync` of skills/war/references/, minus the scan list,
// minus the scan's exemption table (each row with its reason), must be empty, and every listed name
// must exist. A new references file reds both censuses until it joins a scan list or an exemption
// table. Both scans list every references doc: each OLD-absent key states a rule that holds on any
// prose doc, so a doc never needs a reason to be scanned, only to be skipped.
const WAR_REF_DIR = join(HERE, '..', 'references')
const WAR_REF_DOCS = [
  'artifact-evidence-lead.md', 'auditor-teach.md', 'backward-chain-audit.md', 'backward-chain-examples.md',
  'backward-chain-fix.md', 'backward-chain-worker.md', 'budget-raise-floor.md', 'budget-rebaseline.md',
  'design.md', 'disposition-eligibility.md', 'docker-gate.md', 'file-followups.md', 'finding-class.md',
  'fix-round-doctrine.md', 'flame-graph.md', 'gastown-design-params.md', 'gate-audit-checklist.md',
  'gate-failure-classification.md', 'glossary-cold.md', 'late-defects.md', 'late-fix-pass.md',
  'launch-identity.md', 'learnings-publication.md', 'merge-provenance.md', 'model-routing.md',
  'pin-transfer.md', 'refiner-recovery.md', 'resume-and-recovery.md', 'retired-token-sweep.md',
  'run-manifest.md', 'schemas.md', 'setup.md', 'staged-script.md', 'steering.md', 'submodule-flows.md',
  'sweep-exclusion.md', 'touched-doc-accuracy.md', 'worker-servitor-edges.md',
]
const D13_SCAN = WAR_REF_DOCS
const D14_SCAN = WAR_REF_DOCS
const D13_EXEMPT = [
  ['schemas-manifest.test.sh', 'a shell test suite, not a prose doc: it greps schemas.md and states no doctrine'],
]
const D14_EXEMPT = [
  ['schemas-manifest.test.sh', 'a shell test suite, not a prose doc: it states no docker-gate doctrine'],
]
const readRefDoc = (name) => readFileSync(join(WAR_REF_DIR, name), 'utf8')
const assertRefCensus = (scan, scanName, exempt) => {
  const entries = readdirSync(WAR_REF_DIR, { withFileTypes: true })
  assert.ok(entries.length > 20, 'skills/war/references/ did not list (non-vacuity floor)')
  assert.ok(entries.every((e) => e.isFile()), 'skills/war/references/ gained a subdirectory, which this flat census cannot classify')
  const names = entries.map((e) => e.name)
  for (const [name, reason] of exempt) {
    assert.ok(typeof reason === 'string' && reason.length > 20, `${scanName} exemption \`${name}\` must carry a reason`)
    assert.ok(!scan.includes(name), `${scanName}: \`${name}\` is both scanned and exempt — pick one`)
  }
  const listed = new Set([...scan, ...exempt.map(([name]) => name)])
  for (const name of listed) assert.ok(names.includes(name), `${scanName} lists \`${name}\`, which is not in skills/war/references/ — drop the stale row`)
  const remainder = names.filter((n) => !listed.has(n))
  assert.deepEqual(
    remainder,
    [],
    `skills/war/references/ files in neither the ${scanName} scan list nor its exemption table: ` +
      `${remainder.join(', ')} — add each to the scan list, or exempt it with a reason (#2089)`,
  )
}

// #2941: the plugin root can hold a space (a Windows user name), so a command must quote it. An unquoted
// path is one after an interpreter word, or after another quoted plugin path.
test('every skill and agent command puts the ${CLAUDE_PLUGIN_ROOT} path in double quotes (#2941)', () => {
  const root = join(HERE, '../../..')
  const docs = ['skills', 'agents'].flatMap(d => readdirSync(join(root, d), { recursive: true }).filter(f => f.endsWith('.md')).map(f => join(d, f)))
  const bare = /(?:\b(?:bash|node|sh|source|cat|cp)|\$\{CLAUDE_PLUGIN_ROOT\}[^" `]*") \$\{CLAUDE_PLUGIN_ROOT\}/
  assert.ok(docs.length > 50, 'presence guard: the walk reads the skill docs')
  assert.deepEqual(docs.filter(f => bare.test(readFileSync(join(root, f), 'utf8'))), [])
  // A `$MAIN` or `$RUN` argument of such a command splits at the same space.
  const bareArg = /\$\{CLAUDE_PLUGIN_ROOT\}[^"`\n]*"(?: "[^"`\n]*"| [^ $"`\n]+)* \$[A-Za-z_]/
  assert.deepEqual(docs.filter(f => bareArg.test(readFileSync(join(root, f), 'utf8'))), [], 'a path variable after the script path is quoted too')
})

// (D13) Every `.sh` asset invoked in SKILL.md or any skills/war/references/ doc (the D13_SCAN list,
// census-bound above) must run under `bash`, never `node` — the scripts are
// `#!/usr/bin/env bash`, so a `node <script>.sh` invocation SyntaxErrors on every Setup, Gate-2, and
// manual-land call (#741). The riskiest exposure is the Checkpoint/escalation land recipes: a
// SyntaxError on `land-advance` tempts a Lead into the raw `git push` those recipes exist to prevent.
// Assert-OLD-absent: no `node ` immediately invoking a non-whitespace path token ending `.sh`
// anywhere in the file — matches BOTH the `${CLAUDE_PLUGIN_ROOT}/…/provision-worktrees.sh` form and
// the `…/provision-worktrees.sh` elided form; the invocation *shape*, not "node" and ".sh" merely
// co-occurring in prose (a `.mjs` helper followed later by `*.test.sh` never matches, since `\S*`
// cannot cross the space between them). The `bash`-prefixed presence companion is anti-vacuous — no
// other D-series guard locks the land recipes' presence, so a wholesale deletion would otherwise pass.
test('D13 — SKILL.md and every skills/war/references/ doc invoke every .sh asset with bash, never node (#741)', () => {
  // UNION scan (adjudication I): the OLD-absent invocation-shape key covers the origin surface plus
  // every references doc, so a moved recipe can never re-shelter a `node …*.sh` invocation.
  for (const [name, text] of [
    ['SKILL.md', skillMd],
    ...D13_SCAN.map((n) => [`references/${n}`, readRefDoc(n)]),
  ]) {
    const nodeSh = text.match(/node\s+\S*\.sh\b/)
    assert.ok(
      !nodeSh,
      `${name} invokes a .sh asset with node ("${nodeSh ? nodeSh[0] : ''}") — ` +
        'use bash, or rephrase the example without a literal `node …*.sh` invocation shape',
    )
  }
  assert.match(
    skillMd,
    /bash\s+\S*provision-worktrees\.sh\b/,
    'SKILL.md must retain at least one `bash …/provision-worktrees.sh` invocation (Setup/Gate-2 calls present)',
  )
  assert.match(
    resumeMd,
    /bash\s+\S*provision-worktrees\.sh\b/,
    'references/resume-and-recovery.md must retain at least one `bash …/provision-worktrees.sh` invocation (land recipes present)',
  )
})

test('D13 directory-scan census — every skills/war/references/ file joins the bash-not-node scan or its exemption table (#2089)', () => {
  assertRefCensus(D13_SCAN, 'D13', D13_EXEMPT)
})

// (D14) The Setup step-3 "Daemon reachable" docker bullet must not attribute the platform-signature
// list to the gate-time classifier (#799): the signature list governs ONLY Setup-time per-image
// probe-build deferral, whereas the gate-time `gate_failure_class` is produced by the refiner
// re-running the failing gate at the classification base and comparing failing identifiers (per
// `agents/war-refiner.md`), and only READ by `classOf` in `workflow-template.js` — the two
// share only the `'introduced'` fallthrough. Assert-OLD-absent on the misattribution clause
// (case-insensitive, mid-sentence anchor — the corrected sentence legitimately still says "gate-time
// classifier" to DENY the coupling, so we never key on the bare term). The companion isolates the
// bullet by its `**Daemon reachable**` marker (D10-style intended-location extraction, not a
// whole-file presence check) and asserts the three signatures survive — so deleting the bullet fails
// loudly instead of passing vacuously.
test('D14 — docker bullet does not misattribute the signature list to the gate-time classifier (#799)', () => {
  // UNION on the OLD-absent misattribution clause (adjudication I) over SKILL.md and the D14_SCAN
  // list (census-bound above); the bullet itself moved verbatim into references/docker-gate.md, so
  // the extraction read relocates there.
  for (const [name, text] of [['SKILL.md', skillMd], ...D14_SCAN.map((n) => [`references/${n}`, readRefDoc(n)])]) {
    assert.doesNotMatch(
      text,
      /signature list is what the gate-time classifier keys on/i,
      `${name}: the docker prose still couples the platform-signature list to the gate-time classifier ` +
        '(#799 misattribution) — the list governs only Setup-time probe-build deferral',
    )
  }
  const bullet = dockerMd.match(/\*\*Daemon reachable\*\*[\s\S]*?(?=\n\s*- \*\*)/)
  assert.ok(bullet, 'could not locate the **Daemon reachable** docker bullet in references/docker-gate.md')
  for (const sig of ['EBADPLATFORM', 'no matching manifest for <platform>', 'exec format error']) {
    assert.ok(
      bullet[0].includes(sig),
      `the **Daemon reachable** bullet must still name the platform signature "${sig}"`,
    )
  }
})

test('D14 directory-scan census — every skills/war/references/ file joins the misattribution scan or its exemption table (#2089)', () => {
  assertRefCensus(D14_SCAN, 'D14', D14_EXEMPT)
})

// (D15) The 2026-06-25 §5.3 land-phase CAS prose was corrected by the #804 prose-drift pass: the
// superseded bare-SHA push + `non-fast-forward` classification is replaced by cmd_land_advance's
// push-first HEAD:refs form, `[rejected]`-token classification, and a 0/2/3 exit contract, with a
// supersession pointer naming cmd_land_advance as the contract of record. This row guards that
// ALREADY-CORRECT prose (no correction applied in this task) — mental-delete check: reverting §5.3
// to the superseded mechanics drops the pointer / push-first / [rejected] / exit codes and reds this.
// Located by the `### 5.3 land-phase` heading construct, not a line number.
test('D15 — 2026-06-25 §5.3 land-phase keeps the push-first CAS contract (cmd_land_advance pointer, [rejected] classification, 0/2/3 exit)', () => {
  const sec = specCasIsolation.match(/### 5\.3 land-phase[\s\S]*?(?=\n### |\n## )/)
  assert.ok(sec, 'could not locate §5.3 land-phase section in the 2026-06-25 spec')
  const s = sec[0]
  assert.match(s, /push-first/i, '§5.3 must state push-first land ordering')
  assert.match(
    s,
    /cmd_land_advance/,
    '§5.3 must keep its supersession pointer to cmd_land_advance (the contract of record)',
  )
  assert.match(s, /\[rejected\]/, "§5.3 must classify the push on the '[rejected]' token")
  for (const code of ['exit 0', 'exit 2', 'exit 3']) {
    assert.ok(
      s.includes(code),
      `§5.3 must document the "${code}" arm of the 0/2/3 land-advance exit contract`,
    )
  }
})

// (D16) The Setup step-3 "Daemon reachable" docker bullet must name the reader-vs-producer split
// truthfully (#887): the REFINER performs the classification-base gate re-run (per
// agents/war-refiner.md Gate-failure classification), and `classOf` in workflow-template.js is a pure
// READER of the refiner-computed gate_failure_class (classOf reads the class off a MergeResult; it
// never re-runs a gate). This row guards prose THIS task CORRECTS, so it carries a Red-proof in the
// commit body. Extract the bullet by its `**Daemon reachable**` marker (D10/D14-style intended-location
// extraction). Negative arm is reword-tolerant: a case-tolerant, mid-sentence pairing of `classOf`
// with a following `re-run`/`re-running` verb — never a byte-lock on the corrected sentence.
test('D16 — docker bullet names classOf a reader of the refiner-computed class, never the re-run agent (#887)', () => {
  // Relocated read: the docker bullet moved verbatim into references/docker-gate.md (D14's move).
  const bullet = dockerMd.match(/\*\*Daemon reachable\*\*[\s\S]*?(?=\n\s*- \*\*)/)
  assert.ok(bullet, 'could not locate the **Daemon reachable** docker bullet in references/docker-gate.md')
  const b = bullet[0]
  // Presence: the refiner is the re-run performer, and classOf is named a reader.
  assert.match(
    b,
    /refiner[\s\S]{0,80}re-runn?/i,
    'the docker bullet must name the refiner as the classification-base gate re-run performer',
  )
  assert.match(
    b,
    /classOf[\s\S]{0,80}read/i,
    'the docker bullet must name classOf as a reader of the refiner-computed gate_failure_class',
  )
  // Negative (reword-tolerant): classOf is never cast as the agent of the re-run.
  assert.doesNotMatch(
    b,
    /classOf[\s\S]{0,80}re-runn?/i,
    'the docker bullet still pairs classOf with the re-run as its verb (#887 reader-vs-producer ' +
      'misattribution) — the refiner re-runs the gate; classOf only reads the resulting class',
  )
})

// (D17) The 2026-07-12 prose-drift spec's #799 replacement-text prescription (§4.2) and its problem
// statement (§1) once asserted, in the spec's own voice, that `classOf` "keys on re-running the
// failing gate" — an instance of the same reader-vs-producer misattribution D16 guards, corrected in
// this task by the #887 docs/specs sweep. Post-#894 truth: the refiner performs the classification-base
// re-run; classOf in workflow-template.js only reads the resulting class. Presence arm anchors on §4.2
// (the prescriptive passage); the reword-tolerant negative arm scans the WHOLE spec so a re-drift at
// EITHER occurrence reds. This row guards prose THIS task corrects → Red-proof in the commit body.
test('D17 — 2026-07-12 prose-drift spec names classOf a reader, never the re-run agent (#887 sweep-corrected)', () => {
  const sec = specProseDrift.match(/### 4\.2[\s\S]*?(?=\n### |\n## )/)
  assert.ok(sec, 'could not locate §4.2 docker-bullet reword section in the 2026-07-12 spec')
  assert.match(
    sec[0],
    /refiner[\s\S]{0,80}re-runn?/i,
    '§4.2 must name the refiner as the classification-base re-run performer',
  )
  assert.match(
    sec[0],
    /classOf[\s\S]{0,80}read/i,
    '§4.2 must name classOf as a reader of the refiner-computed class',
  )
  assert.doesNotMatch(
    specProseDrift,
    /classOf[\s\S]{0,80}re-runn?/i,
    'the 2026-07-12 spec still pairs classOf with the re-run as its verb (reader-vs-producer ' +
      'misattribution) — classOf only reads the refiner-computed gate_failure_class',
  )
})

// (D18) references/resume-and-recovery.md's `gate_failed`-routing **`environment`** arm must document the BOUNDED
// environment-proceed mechanics, never the retired gate-time zero-retry doctrine — the arm formerly
// declared the gate-time route identical to a provision `env-blocked` (soft-escalate, 0 FIX rounds,
// worktree kept, siblings proceed). Live truth: an `environment` gate failure earns ONE environment-proceed
// re-run per gate site whose gate must go FULLY GREEN (never a proceed-over, no debt); merge-site
// exhaustion is HARD via reason 'escalate' → held:escalation, land-site exhaustion → env-blocked +
// held:land-failed (workflow-template.js both gate sites; agents/war-refiner.md step 3).
//
// Extraction is BY CONSTRUCT — the `- **`environment`** →` bullet only, never a whole-file scan:
// "0 FIX rounds" and the zero-round soft doctrine legitimately survive in the PROVISION `env-blocked`
// bullet above, which a whole-file absence key would false-trip (D10/D14/D16-style
// intended-location extraction).
//
// Absence keys are MARKUP-TOLERANT (red-team correction): the live bullet interleaves `**` and
// backticks, so a plain-space phrase would match nothing even pre-change and be born vacuous.
// Red-then-green PROVEN at the pre-change base (commit body carries the proof): both absence keys
// HIT the old bullet and every presence anchor and both routing pairs were ABSENT from it — so a
// revert reds every arm.
//
// The routing arms are PAIRED, not presence-anywhere (#1040): the retired four-entry companion loop
// asserted `merge site` / `land site` / `held:escalation` / `held:land-failed` each present ANYWHERE
// in the bullet, so it greened a bullet with the two exhaustion routes SWAPPED. Proven RED against
// an in-memory copy of the extracted bullet with the two `held:*` tokens swapped (SKILL.md is never
// edited); the commit body carries that swap red plus the per-pair green-half capture record.
// TWO fail-closed residuals — both loud false reds forcing a deliberate re-anchor, never a silent
// pass: (a) the pairing assumes site-before-route ordering within each sentence (true of the live
// bullet, inherent to first-following-token semantics); (b) a later doc edit that adds an early
// JOINT mention ("at either the merge site or land site …") ahead of the real routing sentences
// makes the first-following grab capture from the joint sentence.
//
// The first key's inner space is written `\s+` on purpose: the retired phrase is one of the three
// anchors the End-state-9 retired-claim sweep greps line-locally across `skills/war/` + `agents/`
// (this file included), so spelling it contiguously here would make the guard trip the very floor it
// backs. `\s+` keeps the literal out of the source line while matching the live prose identically —
// and, per the two-line-pairing lesson, strictly widens it across a wrap.
test('D18 — gate_failed environment arm documents bounded environment-proceed, not the gate-time zero-retry doctrine (#1030)', () => {
  // Relocated read: the `gate_failed` routing bullets moved verbatim into
  // references/resume-and-recovery.md (prompt-surface simplification).
  const bullet = resumeMd.match(/^ {2}- \*\*`environment`\*\* →[\s\S]*?(?=\n {2}- \*\*)/m)
  assert.ok(
    bullet,
    'could not locate the `- **`environment`** →` bullet under the `gate_failed` routing ' +
      'in references/resume-and-recovery.md — the D18 construct is gone or its markup changed',
  )
  const b = bullet[0]
  // Absence: the retired gate-time doctrine, in either of its two live-byte-derived forms.
  assert.doesNotMatch(
    b,
    /env-blocked[\s*`]{0,6}doctrine applied\s+at gate time/i,
    'the environment arm still claims the env-blocked doctrine is "applied at gate time" — a ' +
      'gate-time environment failure now earns ONE bounded environment-proceed re-run first',
  )
  assert.doesNotMatch(
    b,
    /same handling as a provision[\s*`]{0,6}env-blocked/i,
    'the environment arm still equates gate-time handling with a provision env-blocked — the ' +
      'provision route stays zero-round, the gate-time route spends one environment-proceed retry',
  )
  // Presence: the bounded mechanics, both gate sites, and the green-required asymmetry.
  assert.match(b, /environment-proceed/i, 'the environment arm must name the environment-proceed re-run')
  assert.match(
    b,
    /fully green/i,
    'the environment arm must state the re-run gate has to come back fully green (never a ' +
      'proceed-over — the asymmetry with baseline-proceed)',
  )
  // Non-vacuous companion, PAIRED: for each gate site the FIRST `held:*` token following it must be
  // that site's own exhaustion route — presence-anywhere anchors could not discriminate a swapped
  // routing (#1040). Site presence is subsumed: a missing site token fails the assert.ok loudly.
  for (const [site, route] of [
    ['merge site', 'held:escalation'],
    ['land site', 'held:land-failed'],
  ]) {
    const pair = b.match(new RegExp(`${site}[^]*?(held:[a-z-]+)`, 'i'))
    assert.ok(
      pair,
      `the environment arm must name the ${site} and route its exhaustion to an explicit held:* ` +
        `outcome — the ${site} token is gone, or no held:* token follows it`,
    )
    assert.equal(
      pair[1].toLowerCase(),
      route,
      `${site} exhaustion must route ${route}, but the first held:* token after "${site}" is ` +
        `"${pair[1]}" — the two exhaustion routes read swapped (#1040)`,
    )
  }
})

// ---- Task 1.3 locks (a)/(b)/(c) — plan 2026-07-24-runbook-and-standing-record-coherence ----

// (D19) The GLOSSARY.md `**Adjudication**:` glossary term must keep the provenance-discipline clause
// on its `_Avoid_` line — the doctrine that a row comes only from the named producers (two at this row's authoring; three since the #1550 ask-ruling widening — D19a below guards the count) and is
// never sourced from surrounding prose (#1087). Recorded regression: the 2026-07-22
// audit-adjudication-threading spec justified overwriting that clause by citing a duplicate home at
// `skills/red-team/references/lenses.md` which never carried it, so the plan-faithful rewrite left
// the doctrine with ZERO operative anchors repo-wide
// ([[spec-non-goal-citation-of-a-doctrines-home-file-can-be-wrong]]; that spec now carries a dated
// correction note at the citing non-goal). This row is the committed guard against a second orphaning.
//
// Extraction is BY CONSTRUCT — the bolded term to the next bolded glossary term — never a
// whole-file scan: the same doctrine has a second standing home in SKILL.md step 5, and a
// repo-wide key could not tell the two anchors apart (deleting this one would still pass).
// The key spells its inner spaces `\s+` on purpose, D18's first absence key being the in-file
// precedent: GLOSSARY.md wraps near 100 columns, so the restored `_Avoid_` line may legitimately wrap
// mid-phrase, and per the two-line-pairing lesson the `\s+` form strictly widens the match across a
// wrap. It also keeps the contiguous literal out of this file, which the plan's wrap-tolerant
// repo-wide doctrine census expects to return zero hits here — a guard must never trip the floor it backs.
test('D19 — GLOSSARY.md **Adjudication** term keeps its provenance-discipline doctrine clause (#1087)', () => {
  const block = glossaryMd.match(/^\*\*Adjudication\*\*:[\s\S]*?(?=\n\*\*[^\n*]+\*\*:)/m)
  assert.ok(
    block,
    'could not locate the `**Adjudication**:` glossary term in GLOSSARY.md (bolded term → next ' +
      'bolded glossary term) — the extraction construct rotted',
  )
  assert.match(
    block[0],
    /never\s+mined\s+from\s+arbitrary\s+prose/i,
    "the GLOSSARY.md **Adjudication** term's `_Avoid_` line must keep the provenance-discipline " +
      'doctrine clause — it is the doctrine\'s original and standing anchor (#1087); correct this ' +
      'row to a sanctioned rewording, never drop the clause to make a reword pass',
  )
})

// (D19a) The Adjudication producer enumeration widened two → three (#1550; ADR 0013 amendment
// 2026-08-25, ask-disposition Task 2.3) — the GLOSSARY.md **Adjudication** entry carries BOTH edit
// sites: the definition-body producer enumeration (which now names the Checkpoint's ask rulings as
// the third producer, minted at the strike-list gate) and the `_Avoid_` count line D19 guards
// (now "the three named producers"). OLD-absent per PIN-8's law: the retired literal "two named
// producers" was verified present at this task's base — its base carrier is CONTEXT.md's own (now GLOSSARY.md)
// `_Avoid_` count line ("rows come only from the two named producers"), the byte-run this widening
// rewrote in place. It is NOT quoted by D19's block comment above: that comment was rewritten in
// the companion commit that completed the same task (the widening landed in fbadb88, the D19
// comment rewrite in the immediately-following 13a83a4) and now reads "two at this row's
// authoring; three since the #1550 ask-ruling widening", so citing it as the carrier would name
// a byte-run the D19 comment rewrite removed. Never a count word on a never-present value. Same extraction
// construct as D19.
test('D19a — GLOSSARY.md **Adjudication** producer enumeration is widened two → three, old count literal retired (#1550)', () => {
  const block = glossaryMd.match(/^\*\*Adjudication\*\*:[\s\S]*?(?=\n\*\*[^\n*]+\*\*:)/m)
  assert.ok(
    block,
    'could not locate the `**Adjudication**:` glossary term in GLOSSARY.md (bolded term → next ' +
      'bolded glossary term) — the extraction construct rotted',
  )
  const b = norm(block[0])
  for (const [re, what] of [
    [/Checkpoint['’]s\s+ask\s+rulings/i, "the third producer (the Checkpoint's ask rulings) in the definition body"],
    [/strike-list\s+gate/i, 'the strike-list gate as the minting site'],
    [/three\s+named\s+producers/i, 'the widened `_Avoid_` count line ("the three named producers")'],
  ]) {
    assert.match(
      b,
      re,
      `the GLOSSARY.md **Adjudication** entry must carry ${what} (#1550). Correct this row to a ` +
        'sanctioned rewording, never drop the widening to make a reword pass',
    )
  }
  assert.ok(
    !/two\s+named\s+producers/i.test(b),
    'the retired "two named producers" count literal must be gone from the **Adjudication** entry ' +
      '(OLD-absent — the literal was present at the ask-disposition task base; #1550)',
  )
})

// (D20) `skills/war/references/schemas.md`'s ledger.json contract block must declare the top-level
// `adjudications` key (#1016). SKILL.md step 5 ("record each row in the run ledger") and this same
// file's args-contract paragraph both cite that key as the record a recovery relaunch re-threads
// `args.adjudications` from — a ledger block that never declares it leaves both citations dangling,
// which is the #1016 gap itself. Heading located by PREFIX (the live line continues
// ``at `.claude/teams/<run-id>/```), region terminated at the block's closing fence — an exact-line
// heading match finds nothing, and a whole-file key would pass on the args-contract paragraph alone.
test('D20 — schemas.md ledger.json block declares the top-level adjudications key (#1016)', () => {
  const block = schemasMd.match(/^## ledger\.json — run state[^\n]*\n```jsonc\n([\s\S]*?)\n```/m)
  assert.ok(
    block,
    'could not locate the `## ledger.json — run state` jsonc block in references/schemas.md ' +
      '(heading prefix → closing fence) — the extraction construct rotted',
  )
  assert.match(
    block[1],
    /adjudications/,
    'the ledger.json contract block must declare the top-level `adjudications` key — SKILL.md ' +
      "step 5 and this file's args contract both cite it as the re-thread source (#1016)",
  )
})

// (D21) references/resume-and-recovery.md's `held:land-failed` Outcome-handling bullet must carry BOTH arms by which a
// gate-time `environment` failure reaches the hold (#1039). The retired sentence was unconditional —
// the retry was declared spent for every such entry — which is false on the baseline-proceed arm,
// where a `baseline-proceed` re-land's `environment`-classified failure routes straight to the hold
// with NO `environment-proceed` retry ever dispatched (the two `*-proceed` flavors never chain), so
// the operator's first manual re-run genuinely is the first fresh attempt.
//
// This is a PRESENCE key on the two-path shape and deliberately NOT an `/already\s+spent/i` absence
// key: the sanctioned replacement keeps that token inside the CONDITIONAL primary-land arm, so an
// absence key would red the correct text and green the unconditional one only by accident. The
// defect is the unconditional framing, not the token.
//
// Extraction copies the live construct at `land-decision.test.mjs` (same bullet, same file): locate
// the REAL 2-space-indented ``- **`held:land-failed``` header — a TOKEN-ONLY prefix, trailing bullet
// text variable; the compact ``- **`held:land-failed`**`` wrap is *schemas.md*'s header form and has
// zero occurrences in the bullet's home file — and terminate at the next SAME-INDENT 2-space `- **` sibling, never
// a top-level `- **` one (that truncates at the nested `    - **(a)` sub-bullet, or, read the other
// way, over-extends past the whole `- **Escalation-completion land …**` sibling and would let arm
// vocabulary from unrelated prose green the lock). Arm markers are markup-tolerant (D18's idiom), so
// a bold/backtick reshuffle inside an arm name does not false-red.
test('D21 — held:land-failed bullet names both environment arms, never one unconditional retry-spent claim (#1039)', () => {
  // Relocated read: the held:land-failed bullet moved verbatim into
  // references/resume-and-recovery.md (prompt-surface simplification).
  const lines = resumeMd.split('\n')
  const headerIdx = lines.findIndex((l) => /^ {2}- \*\*`held:land-failed`/.test(l))
  assert.ok(
    headerIdx >= 0,
    'could not locate the 2-space ``- **`held:land-failed``` bullet header in ' +
      'references/resume-and-recovery.md — anchor rotted (non-vacuous guard)',
  )
  let endIdx = lines.length
  for (let i = headerIdx + 1; i < lines.length; i++) {
    if (/^ {2}- \*\*/.test(lines[i])) { endIdx = i; break }  // next SAME-INDENT sibling, not a nested `    - **`
  }
  const region = lines.slice(headerIdx, endIdx).join('\n')
  // Non-vacuous: the region must reach root cause (c) — proves the extraction did not truncate early
  // at a nested sub-bullet (the exact failure the same-indent terminator avoids).
  assert.match(
    region,
    /dead land agent/i,
    'the extracted held:land-failed region must span through root cause (c) "dead land agent" — ' +
      'extraction truncated too early',
  )
  for (const [re, arm, why] of [
    [/primary-land[\s*`]{0,6}arm/i, 'primary-land', 'the land gate failure was itself classified `environment`, a bounded environment-proceed re-land was dispatched, and it came back `environment` a second time — the retry IS spent there'],
    [/baseline-proceed[\s*`]{0,6}arm/i, 'baseline-proceed', 'a `baseline-proceed` re-land failed `environment`-classified with no environment-proceed retry ever dispatched — the manual re-run is the first fresh attempt'],
  ]) {
    assert.match(
      region,
      re,
      `the held:land-failed bullet must name the ${arm} arm (${why}) — a single unconditional ` +
        'retry-spent sentence is false on one of the two paths (#1039)',
    )
  }
})

// (D21, extended — 2026-09-06 engine-and-audit-verdict-integrity Task 1.2, #1597/#1801; retuned by
// #2702 D34) The handoff EMIT gate and the follow-up FILING gate are EXTRACTED from
// workflow-template.js. Since #2702 the handoff also emits on `held:land-failed`, so both gates name
// the same three decisions. The emit set is ADDITIONALLY pinned against the literal
// `['held:escalation', 'held:land-failed', 'landed']` as a canary, so a gate change reds this pin by
// name at the literal (deliberately, never silently) before the doc assert retunes. GLOSSARY.md's
// **Clean handoff** row must name exactly the emit set, and the retired pair-only emit clause
// (`emitted on `landed` and `held:escalation` only`) must be gone. GLOSSARY.md is hard-wrapped, so the
// row is whitespace-folded first (a line-anchored grep false-negates on a re-wrap). SKILL.md's
// return-contract `handoff` clause is pinned to the same emit set, and the retired pair-only wording
// is banned from SKILL.md and resume-and-recovery.md.
const gateStatuses = (src, label, re) => {
  const m = src.match(re)
  assert.ok(m, `could not locate the ${label} gate in workflow-template.js — construct rotted (non-vacuous guard)`)
  const set = [...m[1].matchAll(/landDecision === '([^']+)'/g)].map((x) => x[1])
  assert.ok(set.length > 0, `the ${label} gate names no landDecision member — extraction rotted`)
  return set
}
test('D21 (extended) — GLOSSARY.md **Clean handoff** names the engine emit set, which equals the filing gate set (#1597, #1801, #2702)', () => {
  const emitSet = gateStatuses(
    workflowTemplateSrc, 'handoff emit',
    /let handoff = null\nif \(((?:landDecision === '[^']+'(?: \|\| )?)+)\) \{/,
  )
  const filingSet = gateStatuses(
    workflowTemplateSrc, 'file-followups',
    /if \(\(((?:landDecision === '[^']+'(?: \|\| )?)+)\) && minorsFiled\.length > 0\) \{/,
  )
  // The engine's own shape (#2702 D34): the handoff emits on the filing gate's three decisions.
  assert.deepEqual([...emitSet].sort(), ['held:escalation', 'held:land-failed', 'landed'], 'the handoff emit gate is landed + held:escalation + held:land-failed')
  assert.deepEqual([...filingSet].sort(), [...emitSet].sort(), 'the filing gate names the same decisions as the emit gate')
  const handoff = glossaryMd.match(/^\*\*Clean handoff\*\*[\s\S]*?(?=\n\*\*[^\n*]+\*\*|\n### )/m)
  assert.ok(handoff, 'could not locate the `**Clean handoff**` glossary entry in GLOSSARY.md — construct rotted')
  const h = norm(handoff[0])
  assert.match(h, /_Avoid_/, 'the extracted **Clean handoff** entry must span its `_Avoid_` line — extraction truncated')
  // Emit clause: `emitted on <pair> only` — names exactly the emit set, never the filing member.
  const emit = h.match(/emitted on ([^.]*?) only/)
  assert.ok(emit, 'the **Clean handoff** entry must carry an `emitted on … only` clause naming the emit gate')
  const named = [...emit[1].matchAll(/`([^`]+)`/g)].map((x) => x[1])
  assert.deepEqual([...named].sort(), [...emitSet].sort(), `the emit clause must name exactly the engine's emit set (${emitSet.join(', ')}) — got: ${named.join(', ')}`)
  // Filing clause: the filing pass is still named, on the same decisions.
  assert.match(h, /filing pass runs on the same three decisions/, 'the **Clean handoff** entry must name the filing pass on the same three decisions (#1597, #2702)')
  // OLD clause absent (the retired pair-only emit claim), whitespace-folded, case-insensitive, over
  // ALL of GLOSSARY.md — a reintroduction outside the row would otherwise stay green.
  assert.doesNotMatch(
    norm(glossaryMd),
    /emitted\s+on\s+`landed`\s+and\s+`held:escalation`\s+only/i,
    'the retired pair-only emit clause (`emitted on `landed` and `held:escalation` only`) is still in GLOSSARY.md — the handoff also emits on held:land-failed (#2702)',
  )
  // SKILL.md's return-contract `handoff` clause: every backticked token from `is present on` up to
  // `omitted on` must be exactly the emit set (no filter, so a stray extra member reds too).
  const skillHandoff = norm(skillMd).match(/`handoff` \(the machine-readable debt map[^)]*\) is present on ([\s\S]*?) omitted on/)
  assert.ok(skillHandoff, 'could not locate the SKILL.md `handoff` … is present on … omitted on clause — construct rotted')
  const skillNamed = [...skillHandoff[1].matchAll(/`([^`]+)`/g)].map((x) => x[1])
  assert.deepEqual([...skillNamed].sort(), [...emitSet].sort(), `the SKILL.md handoff clause must name exactly the engine's emit set (${emitSet.join(', ')}) — got: ${skillNamed.join(', ')}`)
  // The retired wording that outlived the #2702 engine change must stay gone. These bans repeat
  // the 2702/D34 test's bare-rendering ban loop (kept here because the plan slice names them).
  for (const [label, src, re] of [
    ['SKILL.md', skillMd, /`servitorResult` is null unless the Workflow landed the phase itself/i],
    ['SKILL.md', skillMd, /present on `landed` \*\*and\*\* `held:escalation`/i],
    ['resume-and-recovery.md', resumeMd, /only wraps up when it lands the phase itself/i],
  ]) {
    assert.doesNotMatch(norm(src), re, `${label} still carries the retired pair-only wording ${re} — the Wrap-up and handoff also fire on held:land-failed (#2702)`)
  }
})

// (2026-09-06 Task 1.2, #1801) resume-and-recovery.md's `Segmented land (in-band marker) and
// filing-on-held` bullet carried an emit-on-held disjunct — "or the `handoff` carries an explicit
// unfiled-followups block the Lead executes" — that no engine path produces (no handoff carries an
// unfiled-followups block; the stamped issues ride `minorsFiled`). The D21
// pin's region ENDS at this bullet's header (same-indent terminator), so it cannot see it: this is
// its own extraction over the 2-space `- **Segmented land` header through the next same-indent
// sibling (or the list's end).
test('Segmented-land bullet — filing-on-held names the filing dispatch alone; the unfiled-followups handoff disjunct is gone (#1801)', () => {
  const lines = resumeMd.split('\n')
  const headerIdx = lines.findIndex((l) => /^ {2}- \*\*Segmented land \(in-band marker\) and filing-on-held\./.test(l))
  assert.ok(headerIdx >= 0, 'could not locate the 2-space `- **Segmented land (in-band marker) and filing-on-held.` bullet header in references/resume-and-recovery.md — anchor rotted (non-vacuous guard)')
  let endIdx = lines.length
  for (let i = headerIdx + 1; i < lines.length; i++) {
    if (/^ {2}- \*\*/.test(lines[i]) || /^\S/.test(lines[i])) { endIdx = i; break }
  }
  const region = norm(lines.slice(headerIdx, endIdx).join('\n'))
  assert.match(region, /Filing-on-held:/, 'the extracted Segmented-land region must reach item (2) `Filing-on-held:` — extraction truncated')
  assert.match(region, /filing dispatch still runs/, 'item (2) must keep the one true shape: the follow-up filing dispatch still runs on held:land-failed')
  assert.match(region, /`minorsFiled`/, 'item (2) must say where the stamped issue numbers ride on held:land-failed (the top-level return\'s `minorsFiled`)')
  assert.doesNotMatch(region, /unfiled-followups block/i, 'the OLD `unfiled-followups block` disjunct is still in the Segmented-land bullet — no handoff carries an unfiled-followups block; the stamped issue numbers ride `minorsFiled` (#1801)')
  assert.doesNotMatch(region, /or the `handoff` carries/i, 'the OLD emit-on-held disjunct (`or the `handoff` carries …`) is still in the Segmented-land bullet (#1801)')
})

// (#2702 D34, task 2.1 late fix 2) The Wrap-up gate (`wrapUpDecision`) and the handoff emit gate are
// EXTRACTED from workflow-template.js and must agree. Each Lead-facing restatement of either set —
// SKILL.md's return bullet and Checkpoint learnings bullet, resume-and-recovery.md's Capture-learnings
// and Segmented-land bullets, design.md's Land-path-agnostic Wrap-up and Intent-threading bullets,
// and (late fix 4) the two "handoff-emitting phase" readers — SKILL.md's Follow-up filing floor
// bullet and war-review's unfiled follow-ups bullet — must name every member, and the retired
// pair-only sentences must be gone from every swept surface.
// schemas.md's handoff emit paragraph joined the sweep when plan 2026-11-08-doc-truth-drift-and-adr-hygiene
// T3.5 retuned it (#2765; the engine-recovery plan's PIN-24 had left the file to that plan).
const wrapUpDocSurfaces = () => [
  ['schemas.md handoff emit paragraph', schemasMd, /^`handoff` is emitted on /, /^/],
  ['SKILL.md return bullet', skillMd, /^- returns `\{ landed, escalated/, /^- /],
  ['SKILL.md Checkpoint learnings bullet', skillMd, /^- \*\*Every landed phase captures learnings once, plus one resolution-fed pass after a held phase lands\*\*/, /^- /],
  ['SKILL.md Follow-up filing floor bullet', skillMd, /^- \*\*Follow-up filing floor — gate the DAG advance \(D4, #1331\)\.\*\*/, /^- /],
  ['war-review SKILL.md unfiled follow-ups bullet', warReviewSkillMd, /^- \*\*unfiled follow-ups\*\*/, /^- |^\S/],
  ['resume-and-recovery.md Capture-learnings bullet', resumeMd, /^- \*\*Capture learnings on every landed phase \(once, plus one resolution pass on a held land\)\.\*\*/, /^- /],
  ['resume-and-recovery.md Segmented-land bullet', resumeMd, /^ {2}- \*\*Segmented land \(in-band marker\) and filing-on-held\./, /^ {2}- \*\*|^\S/],
  ['design.md Land-path-agnostic Wrap-up bullet', designRefMd, /^- \*\*Land-path-agnostic Wrap-up\.\*\*/, /^- /],
  ['design.md Intent threading + handoff bullet', designRefMd, /^- \*\*Intent threading \+ handoff \(ADR 0013\)\.\*\*/, /^- /],
].map(([label, src, headerRe, endRe]) => {
  const lines = src.split('\n')
  const headerIdx = lines.findIndex((l) => headerRe.test(l))
  assert.ok(headerIdx >= 0, `could not locate the ${label} header — anchor rotted (non-vacuous guard)`)
  let endIdx = lines.length
  for (let i = headerIdx + 1; i < lines.length; i++) {
    if (endRe.test(lines[i])) { endIdx = i; break }
  }
  return [label, norm(lines.slice(headerIdx, endIdx).join('\n'))]
})
test('2702/D34 — the Wrap-up gate equals the handoff emit gate, and every doc restatement names the full set (#2702)', () => {
  const emitSet = gateStatuses(
    workflowTemplateSrc, 'handoff emit',
    /let handoff = null\nif \(((?:landDecision === '[^']+'(?: \|\| )?)+)\) \{/,
  )
  const wrapUpSet = gateStatuses(
    workflowTemplateSrc, 'wrapUpDecision',
    /const wrapUpDecision = ((?:landDecision === '[^']+'(?: \|\| )?)+)\n/,
  )
  assert.deepEqual([...wrapUpSet].sort(), [...emitSet].sort(), 'the Wrap-up gate names the same decisions as the handoff emit gate (#2702 D34)')
  assert.ok(wrapUpSet.includes('held:land-failed'), 'the Wrap-up gate must include held:land-failed (the #2702 widening) — the canary this pin exists for')
  for (const [label, region] of wrapUpDocSurfaces()) {
    for (const member of emitSet) {
      assert.ok(region.includes(`\`${member}\``), `${label} must name \`${member}\` — the Wrap-up and handoff gates fire on ${emitSet.join(', ')} (#2702)`)
    }
    assert.match(region, /#2702/, `${label} must cite #2702 as the source of the widened set`)
  }
  // The SKILL.md return bullet also lists the whole landDecision enum, so a member check over the
  // bullet is vacuous there: each of its two clauses is extracted and checked on its own.
  const [, returnBullet] = wrapUpDocSurfaces().find(([l]) => l === 'SKILL.md return bullet')
  const servitorClause = returnBullet.match(/`servitorResult` is set when the Workflow ran the Wrap-up itself \(([^)]*)\)/)
  assert.ok(servitorClause, 'the return bullet must carry `servitorResult` is set when the Workflow ran the Wrap-up itself (<decisions>) — clause rotted')
  const handoffClause = returnBullet.match(/`handoff` \(the machine-readable debt map[^)]*\) is present on ([^(]*)\(/)
  assert.ok(handoffClause, 'the return bullet must carry `handoff` … is present on <decisions> (…) — clause rotted')
  for (const [what, clause] of [['servitorResult clause', servitorClause[1]], ['handoff clause', handoffClause[1]]]) {
    const named = [...clause.matchAll(/`([^`]+)`/g)].map((x) => x[1]).filter((v) => emitSet.includes(v) || /^held:|^landed$/.test(v))
    assert.deepEqual([...named].sort(), [...emitSet].sort(), `the return bullet's ${what} must name exactly the engine set (${emitSet.join(', ')}) — got: ${named.join(', ')}`)
  }
  // The held-land anchor: both Lead-facing wrap-up restatements say the servitor grounds on the last
  // merge tip on a hold (the engine's landedTipAnchor reads lastLandedTip there).
  for (const [label, region] of wrapUpDocSurfaces().filter(([l]) => /Capture-learnings|Land-path-agnostic/.test(l))) {
    assert.match(region, /last merge tip/, `${label} must say the held-land anchor is the last merge tip`)
  }
  // Bare-rendering ban: the retired pair-only sentences (the spellings at 4cb017a7, before the sweep),
  // whitespace-folded, over ALL of each surface.
  for (const [label, src] of [['SKILL.md', skillMd], ['resume-and-recovery.md', resumeMd], ['design.md', designRefMd], ['war-review SKILL.md', warReviewSkillMd], ['schemas.md', schemasMd]]) {
    const folded = norm(src)
    for (const [re, what] of [
      [/handoff-emitting phase \(`landed` \/ `held:escalation`\)/i, 'the retired pair-only "handoff-emitting phase (`landed` / `held:escalation`)" reader'],
      [/No `handoff` block is emitted there/i, 'the retired "No `handoff` block is emitted there" sentence'],
      [/`landed` \+ `held:escalation` only/i, 'the retired "`landed` + `held:escalation` only" emit gate'],
      [/`landed`\/`held:escalation` only/i, 'the retired "`landed`/`held:escalation` only" emit gate'],
      [/only wraps up when it lands the phase itself/i, 'the retired "only wraps up when it lands the phase itself" rule'],
      [/is null unless the Workflow landed the phase itself/i, 'the retired "is null unless the Workflow landed the phase itself" servitorResult rule'],
      [/present on `landed` \*\*and\*\* `held:escalation`/i, 'the retired pair-only handoff presence set'],
      [/the in-flow Wrap-up when the Workflow lands \(`landDecision === 'landed'`\)/i, 'the retired landed-only Checkpoint Wrap-up condition'],
      [/is emitted on `landed` \*\*and\*\* `held:escalation`/i, 'the retired pair-only schemas.md emit sentence (#2765)'],
      [/no handoff emits there/i, 'the retired schemas.md "no handoff emits there" consolidation clause (#2765)'],
    ]) {
      assert.doesNotMatch(folded, re, `${what} is still in ${label} — the Wrap-up and handoff also fire on held:land-failed (#2702)`)
    }
  }
})

// (#2702 phase-3 seed, ruled ask fork 2) A hold-time Wrap-up never sees the operator's resolution, so
// the Lead skip narrows: skip only when the in-flow Wrap-up ran on `landed`; after a manual or recovery
// land of a held phase the Lead runs one more resolution-fed pass even when `servitorResult` is set.
// Also pins the return list's `dispatchFailures` key and the widened Wraps-up bullet opener.
test('2702/seed — the Lead servitor skip narrows to landed, and the return list names dispatchFailures (#2702)', () => {
  const surfaces = wrapUpDocSurfaces()
  const region = (l) => surfaces.find(([label]) => label === l)[1]
  assert.match(region('SKILL.md Checkpoint learnings bullet'), /Skip the Lead pass only when the in-flow Wrap-up ran on `landDecision` `landed`\. After a manual land or a recovery land of a held phase, run one more `war-servitor` pass fed the resolution, even when `servitorResult` is set\./)
  assert.match(region('resume-and-recovery.md Capture-learnings bullet'), /Skip the Lead pass only when the in-flow Wrap-up ran on `landDecision` `landed`\. After a manual land or a recovery land of a held phase, run one more `war-servitor` pass fed the resolution, even when `servitorResult` is set/)
  assert.match(region('design.md Land-path-agnostic Wrap-up bullet'), /skip the Lead pass only when the in-flow Wrap-up ran on `landed`; after a manual or recovery land of a held phase the Lead runs one more resolution-fed pass, even when `servitorResult` is set/)
  // The architect tour's Wrap-up step (anchored on the engine's `let servitorResult = null`) narrates
  // the same rule; it is the fourth surface (Late-Fix 5.1:2 sibling sweep).
  const tourStep = tour.steps.find((s) => s.pattern === '^let servitorResult = null')
  assert.ok(tourStep, 'could not find the tour step anchored on `let servitorResult = null` — the anchor construct rotted')
  assert.match(tourStep.description, /skips its own `war-servitor` pass only when the in-flow Wrap-up ran on `landed`; after a manual or recovery land of a held phase it runs one more resolution-fed pass, even when `servitorResult` is set/)
  // The servitor card is the fifth surface (Late-Fix 5.1:3 sibling sweep): its description and opener
  // name the resolution-fed second pass, so the card never promises one run per phase.
  assert.match(servitorCard, /^description: WAR servitor — runs when a phase lands or holds as held:escalation or held:land-failed, and once more, fed the resolution, after a held phase lands by hand,/m)
  assert.match(servitorCard, /and once more after a held phase lands by hand, fed the operator's resolution\./)
  for (const [label, src] of [['SKILL.md', skillMd], ['resume-and-recovery.md', resumeMd], ['design.md', designRefMd], ['tour Wrap-up step', tourStep.description], ['war-servitor.md', servitorCard]]) {
    const folded = norm(src)
    for (const re of [/Skip if `servitorResult` is already set/i, /Run it only if `servitorResult` is absent/i, /run only when `servitorResult` is absent/i, /spawns the servitor itself only when `servitorResult` is null/i, /guarded by `servitorResult` being absent/i, /never double-capture/i, /exactly once \*per landed phase\*/i, /once per landed phase regardless of who lands it/i, /runs ONCE per phase/i, /You run once, after a phase has landed/i]) {
      assert.doesNotMatch(folded, re, `${label} still carries the retired unconditional skip ${re} — a held phase's resolution would never be captured`)
    }
  }
  assert.match(region('SKILL.md return bullet'), /carriedPhaseClose, dispatchFailures, handoff\? \}/, 'the SKILL.md return list must name `dispatchFailures` (both engine return sites carry it, #2645)')
  // Bind the bullet's keys to the engine's main return: the listed keys plus the subset note's keys
  // must, together, be exactly the keys of that return (handoff counted from its spread).
  const engineRet = workflowTemplateSrc.match(/^return \{ phase: phaseId, ([^\n]*) \}$/m)
  assert.ok(engineRet, 'the engine main return line must be found')
  const engineKeys = new Set(['phase', ...engineRet[1].split(', ').map((k) => k.replace(/^\.\.\.\(handoff.*$/, 'handoff'))])
  const bullet = region('SKILL.md return bullet')
  const listed = bullet.match(/^- returns `\{ ([^}]*) \}`/)[1].split(', ').map((k) => k.replace(/\?$/, ''))
  const subsetNote = bullet.match(/\(a subset: the engine return in `workflow-template\.js` also carries ([^)]*)\)/)
  assert.ok(subsetNote, 'the SKILL.md return bullet must say its list is a subset and point at the engine return')
  const noted = [...subsetNote[1].matchAll(/`(\w+)`/g)].map((m) => m[1])
  assert.deepEqual(new Set([...listed, ...noted]), engineKeys, 'the SKILL.md return bullet keys plus its subset note must equal the engine main return keys')
  assert.match(norm(skillMd), /- \*\*Wraps up\*\* — once the phase lands \(or holds on `held:escalation` \/ `held:land-failed` with `memoryLocalRoot` threaded; #2702\),/)
})

// (#2485 Task 5.1 — D22, PIN-26) De-mirror pins: run-manifest.md's field table is the one home of the
// manifest's top-level fields (schemas.md and the card's init-stamp sentence point at it, never
// restate it), and schemas.md points at the engine declarations for the merge confirmation and
// reconciliation shapes (no `tree` / `trailer` rows), as it already points `attempts[]` away.
test('2485/T5.1 de-mirror — manifest top-level fields live in run-manifest.md; merge proof shapes stay engine-owned (#2485 D22, PIN-26)', () => {
  const table = runManifestMd.match(/^## Top-level fields[\s\S]*?(?=\n## )/m)
  assert.ok(table, 'could not locate the `## Top-level fields` section in run-manifest.md — construct rotted')
  for (const field of ['runId', 'planPath', 'configProfile', 'startedAt', 'endedAt', 'pluginRoot', 'pluginVersion', 'pluginSha']) {
    assert.match(table[0], new RegExp('^\\| `' + field + '` \\|', 'm'), `run-manifest.md § Top-level fields must carry a \`${field}\` table row`)
  }
  assert.match(table[0], /^\| `pluginVersion` \| optional, null-tolerated \| run start \|/m, 'the `pluginVersion` row must be optional, null-tolerated and stamped at run start')
  const manifest = schemasMd.match(/^## Run manifest[\s\S]*?(?=\n## )/m)
  assert.ok(manifest, 'could not locate `## Run manifest` in schemas.md — construct rotted')
  assert.match(manifest[0], /top-level fields[^\n]*run-manifest\.md/, 'schemas.md § Run manifest must point its top-level fields at run-manifest.md (de-mirror)')
  assert.doesNotMatch(manifest[0], /runId: "<minted UUID>"|planPath: "docs\/plans|configProfile: "balanced/, 'schemas.md restates the manifest top-level jsonc rows — they live only in run-manifest.md (de-mirror)')
  assert.doesNotMatch(manifest[0], /top-level `runId`, `planPath`/, 'schemas.md restates the MUST-carry top-level list — it lives only in run-manifest.md (de-mirror)')
  assert.doesNotMatch(manifest[0], /pluginRoot|pluginVersion|pluginSha/, 'schemas.md restates the plugin launch-identity fields — they live only in run-manifest.md (de-mirror)')
  const init = skillMd.match(/Initialize at run start \([^)]*\)\)?/)
  assert.ok(init, 'could not locate the card init-stamp sentence `Initialize at run start (…)` in SKILL.md — construct rotted')
  assert.match(init[0], /references\/run-manifest\.md/, 'the SKILL.md init-stamp sentence must point at run-manifest.md (de-mirror)')
  assert.doesNotMatch(init[0], /`runId`|`planPath`|`configProfile`|plugin/, 'the SKILL.md init-stamp sentence restates the top-level field list — it lives only in run-manifest.md (de-mirror)')
  const merge = schemasMd.match(/^## MergeResult[\s\S]*?(?=\n## )/m)
  assert.ok(merge, 'could not locate `## MergeResult` in schemas.md — construct rotted')
  assert.match(norm(merge[0]), /`MERGE_CONFIRMATION` \/ `MERGE_RECONCILIATION` declarations are the wire-shape authority; see \[refiner-recovery\.md\]\(refiner-recovery\.md#uncertain-merge-reconciliation\)/, 'schemas.md § MergeResult must point the confirmation and reconciliation shapes at the engine declarations (de-mirror)')
  assert.doesNotMatch(merge[0], /^\s*(tree|trailer)\??:|^- \*\*`(tree|trailer)`\*\*/m, 'schemas.md restates a `tree` or `trailer` proof row — the shape lives only in the engine declarations (de-mirror)')
})

// (2026-09-06 Task 1.2 — D22, PIN-26) Doc-truth pins on the remaining surfaces: the manifest
// relaunch arm lives in run-manifest.md alone (schemas.md points, never restates), the handoff
// `followUps` literal is the de-mirrored key summary, the ask-ruling gate's overrule clause is
// ratify-or-record-dissent (#1886), the card carries the relaunch trigger pointer (ADR 0042), and
// /war-review carries the basename-vs-workflowRunId warning.
test('doc-truth (T1.2) — relaunch arm, followUps literal, overrule clause, relaunch pointer, war-review warning (#1916, #1793, #1886)', () => {
  // run-manifest.md: the relaunch section carries the pair rule, attempts[], and the summed counts.
  // Bounded at the next `## ` heading (#2121): a section that ran to end of file would let a later
  // section satisfy a key on its behalf.
  const relaunch = runManifestMd.match(/^## Relaunch[\s\S]*?(?=\n## )/m)
  assert.ok(relaunch, 'could not locate the `## Relaunch` section in run-manifest.md — construct rotted')
  const r = norm(relaunch[0])
  assert.match(r, /Checkpoint on-return reminder/, 'the Relaunch section must span its Checkpoint on-return reminder — extraction truncated (non-vacuity floor)')
  for (const [re, what] of [
    [/overwrite `workflowRunId` \+ `transcriptDir` together/, 'the overwrite-together rule'],
    [/attempts: \[/, 'the `attempts[]` jsonc shape'],
    [/summed across attempts/, 'the summed dispatch counts rule'],
    [/re-check that the phase record's `workflowRunId` \+ `transcriptDir`/, 'the on-return re-stamp reminder'],
  ]) assert.match(r, re, `run-manifest.md § Relaunch must carry ${what} (D22)`)
  // schemas.md: a pointer to run-manifest.md, never a restated shape (de-mirror).
  const manifest = schemasMd.match(/^## Run manifest[\s\S]*?(?=\n## )/m)
  assert.ok(manifest, 'could not locate `## Run manifest` in schemas.md — construct rotted')
  assert.match(manifest[0], /`attempts\[\]`[\s\S]*run-manifest\.md/, 'schemas.md § Run manifest must point `attempts[]` at run-manifest.md (de-mirror)')
  assert.doesNotMatch(manifest[0], /attempts: \[/, 'schemas.md restates the `attempts[]` shape — the shape lives only in run-manifest.md (de-mirror)')
  // schemas.md: the handoff followUps literal, house de-mirror form.
  assert.match(schemasMd, /followUps: \[ \{ issue, reason, findingClass\?, merged\?, drainCause\? \} \],\s*\/\/ Authoritative shape: the followUps projection in workflow-template\.js — this row is a de-mirrored summary/, 'schemas.md must carry the `followUps: [ { issue, reason, findingClass?, merged?, drainCause? } ]` literal in the house de-mirror form (#1793)')
  // SKILL.md: the overrule clause is ratify-or-record-dissent; the OLD `confirms or overrules` is gone.
  assert.ok(!/confirms or overrules/i.test(skillMd), 'the OLD `confirms or overrules` clause is still in skills/war/SKILL.md (#1886)')
  assert.match(skillMd, /ratifies the prefill or records a dissent as the ruling/, 'the ask ruling gate must carry the ratify-or-record-dissent clause (#1886)')
  // SKILL.md: the ADR 0042 trigger pointer, fixed shape.
  assert.match(skillMd, /when a phase is relaunched, read \[references\/run-manifest\.md\]\(references\/run-manifest\.md\)/, 'SKILL.md § Run manifest must carry the trigger pointer "when a phase is relaunched, read [references/run-manifest.md](references/run-manifest.md)" (ADR 0042)')
  // /war-review: the basename-vs-workflowRunId warning.
  const w = norm(warReviewSkillMd)
  assert.match(w, /basename is the harness run id, so it must equal the phase's `workflowRunId`/, '/war-review must warn that the transcript dir basename must equal the phase `workflowRunId` (D22)')
})

// (D22) The Gate-2 promotion flow (moved from SKILL.md into references/learnings-publication.md,
// #2635) must carry the PRE-PUSH STAGED-FILE
// CHECK — the fail-closed `git fetch origin` boundary refresh, the unpushed-RANGE probe, the
// refusal, the neutralized-pair exemption, the undo that removes a condemned tip commit from
// the working branch, AND the revert routing for a condemned commit that is not the tip — between
// the `docs(learnings): phase N` commit step and the `provision-worktrees.sh ensure-origin` push
// invocation (#1083, #1136, #1192, #1288, #1287). Recorded incident: a Gate-2 promotion commit authored in a publication worktree whose
// tracked version-slot files were stale swept them into the docs commit and silently reverted a
// landed release — the lock-step version guard stayed green throughout, because lock-step is not
// monotonic ([[gate2-commit-from-stale-verify-worktree-can-revert-a-release-bump]]). The staged
// file *list* is the root-cause probe: the mechanism is a bulk stage of stale tracked files, so it
// catches every stale-staged path (a stale skill or hook alike), not just the four version slots.
//
// The range arm (#1192): the probe formerly inspected the tip commit alone, so a poisoned commit
// sitting one below the tip reached origin unexamined — on exactly the re-entry shapes the flow's
// own revert prose contemplates. The live probe enumerates every unpushed commit with its file set,
// and condemnation is range-scoped. This arm is keyed on TWO fragments — the adjacent
// `git log --name-only` form AND a later `..HEAD` range token — deliberately NOT on the upstream
// revision literal: the flow pins ONE deterministic no-upstream fallback spelled with a different
// left-hand side, and both commands must satisfy the same key without alternation. The RANGE-TOKEN
// fragment has its own negative reference below — (c), which carries the command form and no range
// token at all — so it is not a load-bearing fragment with zero test signal (the recorded
// [[structural-test-blind-spot-narrowing-needs-negative-reference-and-default-deny-census]] class:
// a fragment with no both-ways proof is a blind spot, not a lock).
// The two both-ways gaps this comment once recorded as RESIDUAL are closed at this shape (#1287):
// reference (d) below (range token present / command form absent) proves the COMMAND-FORM
// fragment, and reference (e) (revert routing absent, range probe and undo arm present) proves
// the `git revert` routing arm — each asserted red through the live key, so neither fragment is
// droppable with zero test signal any longer.
//
// The undo arm (#1136): detect-and-refuse alone left the condemned docs commit sitting on the
// working branch inside the publication worktree — the remedy re-provisioned but never removed it,
// leaving a release-reverting commit one `ensure-origin` from origin. The arm is pinned on
// `reset --hard HEAD~1`, deliberately NOT on bare `reset --hard`: the remedy's own carve-out
// sentence names the no-`reset --hard` shared-branch doctrine inside this same region, so a bare
// key would be greened by the doctrine mention alone and negative reference (b) below would stop
// discriminating. The revert-routing arm is keyed on the `git revert` adjacent form for the same
// reason — a bare `revert` key is unusable because the incident sentence above already reads
// "silently reverted a landed release".
//
// The fetch arm (#1288): the probe's left boundary (`@{upstream}` / `origin/<working>`) is a
// remote-tracking ref, only as fresh as the last fetch — an unrefreshed boundary condemns (and
// reverts) commits origin already has, so the flow orders a fail-closed `git fetch origin
// <working>` refresh immediately before the probe. The arm is keyed on the `git fetch origin`
// ADJACENT form (markup-tolerant), deliberately NOT bare `fetch`: the freshness sentence-pair's
// own explanatory words ("only as fresh as the last fetch", "non-zero fetch exit") would green a
// bare key with the command stripped — negative reference (g) below is exactly that shape
// (command dropped, prose retained in position), the analogue of (b)'s bare `reset --hard`
// doctrine mention.
//
// The exemption arm (#1287): the neutralized-pair exemption (a condemned commit reverted by a
// later commit in the same range, linked by git's own `This reverts commit <sha>.` body token)
// landed with zero key coverage — deleting it left this row green. Keyed on the mid-sentence
// `This reverts commit` adjacent form (markup-tolerant), ordered between the do-not-push refusal
// and the `reset --hard HEAD~1` carve-out, mirroring live prose order. Reference (h) below
// (exemption absent) is the arm's both-ways proof.
//
// The terminal arm (#1287): re-anchored on the push INVOCATION shape — `provision-worktrees.sh`
// adjacent to `ensure-origin` — never the bare token. The same diff that added the exemption
// prose added two in-region `ensure-origin` prose mentions ahead of the push step, and the bare
// token key's ordered match ended inside the termination sentence's decoy mention — the push
// invocation sat OUTSIDE the match (reproduced mechanically; the label-to-guard-region class).
// The two prose mentions are sanctioned in-region survivors the invocation anchor is designed to
// skip. Reference (f) below (invocation dropped, bare prose mention retained) is the arm's own
// both-ways proof.
//
// The key is ONE ORDERED match, never independent presence checks — arm order mirrors live prose
// order: commit step → fetch refresh (`git fetch origin`) → range probe (`git log --name-only`)
// → range token (`..HEAD`) → do-not-push clause → exemption (`This reverts commit`) → undo
// (`reset --hard HEAD~1`) → revert routing (`git revert`) → push invocation
// (`provision-worktrees.sh` adjacent to `ensure-origin`). That single regex locks the pairing
// (refresh + probe + refusal + exemption + both undo routes) AND the position (after the commit,
// before the push) at once — dropping any arm, or relocating one outside that span, fails it RED.
// Every arm anchors INSIDE the bounded extracted region — none relies on first-token-after
// scanning (the label-to-guard-region class).
//
// Extraction is BY CONSTRUCT — since #2635 moved the flow out of SKILL.md byte for byte, the
// `## Promotion steps (Gate 2 step 2)` heading of references/learnings-publication.md to the next
// `##` heading — never a whole-file scan. `ensure-origin` token census (mechanized as the
// default-deny D33 census row below, so this sentence can never silently re-rot; re-measured at
// #2635): `skills/war/SKILL.md` carries ONE token, in Setup step 2, and
// `references/learnings-publication.md` carries three in-region: the push invocation the terminal arm
// anchors on, and the two sanctioned prose-survivor mentions ahead of it (the fallback sentence's
// "fork point against the `ensure-origin` push target" and the termination sentence's "proceeds
// to the `ensure-origin` push below") that the invocation anchor is designed to skip.
// `references/resume-and-recovery.md` carries TWO tokens (both in its Checkpoint
// absent-origin-baseline arm); `references/setup.md` carries ZERO — its crash-heal detail carries
// `remove-publication-worktree` only. A whole-file key could therefore be greened by prose
// outside the flow this row polices. Markup-tolerant on the emphasis
// spans (D18/D21's idiom): a bold/backtick reshuffle inside a clause must not false-red.
//
// The do-not-push refusal and the leading `docs(learnings): phase N` anchor (#1521/#1689): both
// were load-bearing fragments with zero test signal — every reference (a)-(h) carried them, so
// deleting either from the key left this row green. References (i) and (j) below close that gap.
// (i) keeps the whole flow live-shaped and swaps only the refusal clause for a report-and-continue
// sentence — a probe that finds a condemned path and pushes anyway is the exact defect the clause
// states — so deleting the refusal fragment greens (i) and reds the row.
// (j) paraphrases the commit step's subject away, keeping every later arm live-shaped, so the
// leading anchor is its only gap — delete that fragment from the key and (j) matches, reding the
// row. A reference differing at TWO points cannot prove the anchor: the key would reject it at the
// second gap and the drill would read green. Verified by scratch deletion at this task's base.
//
// ONE ordered key, shared by the live row and its TEN negative references — all eleven must never
// drift apart.
const D22_ORDERED_SPAN =
  /docs\(learnings\): phase N[\s\S]*?git[\s*`]{0,4}fetch\s+origin[\s\S]*?git[\s*`]{0,4}log\s+--name-only[\s\S]*?\.\.HEAD[\s\S]*?do\s+\*{0,2}not\*{0,2}\s+push[\s\S]*?This\s+reverts\s+commit[\s\S]*?reset[\s*`]{0,4}--hard[\s*`]{0,4}HEAD~1[\s\S]*?git[\s*`]{0,4}revert[\s\S]*?provision-worktrees\.sh[\s*`]{0,4}ensure-origin/
// Unwired negative references (both-ways proof, zero fixture files — the structural-test
// blind-spot idiom). Each is a hand-written region shape differing from the live one at exactly
// ONE point, and each is run through the SAME live key and asserted red.
//
// (a) The retired pre-#1192 shape: tip-only probe, undo and revert prose intact — now carrying
// the fetch step and the exemption sentence, so the range arm stays its ONLY designated gap. Red
// at the range arm — it carries neither of that arm's two fragments.
const D22_REGION_HEAD_ONLY_PROBE =
  '**Post-servitor publication (Gate 2, spec §4.6). ' +
  '- Commit `docs(learnings): phase N` in the publication worktree, plus the CLAUDE.md pointer duty. ' +
  '- **Pre-push staged-file check (never skip).** **Refresh first:** `git fetch origin <working>` — ' +
  'remote-tracking refs are only as fresh as the last fetch; a non-zero fetch exit escalates. ' +
  'Before pushing, list the docs commit staged file ' +
  'set — `git show --name-only --format= HEAD` — and confirm every path is under the promotion ' +
  'destination or is `CLAUDE.md`: **ANY** other path means stale tracked files were staged — do ' +
  '**not** push. **Neutralized-pair exemption:** a commit is *not* condemned when a later commit ' +
  "in the same range reverts it — linked by git's own `This reverts commit <sha>.` body token. " +
  '**Undo the condemned commit first**: `git reset --hard HEAD~1`. On any re-entry ' +
  'shape where `git log` shows the condemned docs commit is not the tip, never rewind — ' +
  '`git revert` that commit instead; a conflicted revert is `git revert --abort` + escalate. ' +
  '- Push via `provision-worktrees.sh ensure-origin <working>` (push-first CAS, never force).'
// (b) The pre-#1136 shape carried forward onto the NEW probe and revert routing: undo clause
// absent, a bare `reset --hard` doctrine mention present so the proof also covers the pinning
// decision above (a bare key would green THIS string — which holds ONLY while the mention sits
// AFTER the exemption anchor and BEFORE the `git revert` route: the key's undo arm scans the
// text between `This reverts commit` and `git revert`, so an arm inserted after the mention
// strands it outside that scan and silently kills the pinning proof; re-run the weakened-key
// drill after ANY arm insert) — now carrying the fetch step and the exemption sentence, so the
// undo arm stays its ONLY designated gap. Red at the undo arm.
const D22_REGION_WITHOUT_UNDO =
  '**Post-servitor publication (Gate 2, spec §4.6). ' +
  '- Commit `docs(learnings): phase N` in the publication worktree, plus the CLAUDE.md pointer duty. ' +
  '- **Pre-push staged-file check (never skip).** **Refresh first:** `git fetch origin <working>` — ' +
  'remote-tracking refs are only as fresh as the last fetch; a non-zero fetch exit escalates. ' +
  'Before pushing, enumerate every unpushed commit ' +
  "and its file set — `git log --name-only --format='commit %H' '@{upstream}'..HEAD` — and confirm " +
  'every path is under the promotion destination: **ANY** other path means stale tracked files ' +
  'were staged — do **not** push. ' +
  '**Neutralized-pair exemption:** a commit is *not* condemned when a later commit in the same ' +
  "range reverts it — linked by git's own `This reverts commit <sha>.` body token. " +
  'The refiner never runs `reset --hard` on a shared branch. ' +
  '`git revert` each condemned commit, then re-probe. Run `remove-publication-worktree`, ' +
  're-provision, and re-commit. ' +
  '- Push via `provision-worktrees.sh ensure-origin <working>` (push-first CAS, never force).'
// (c) The tip-only REGRESSION shape: the range arm's first fragment present, its range token gone,
// everything else live — now carrying the fetch step and the exemption sentence, so the range
// token stays its ONLY designated gap. Without this reference that second fragment would be
// load-bearing in the key yet droppable with zero test signal — (a) alone cannot prove it,
// because (a) is missing both.
const D22_REGION_WITHOUT_RANGE =
  '**Post-servitor publication (Gate 2, spec §4.6). ' +
  '- Commit `docs(learnings): phase N` in the publication worktree, plus the CLAUDE.md pointer duty. ' +
  '- **Pre-push staged-file check (never skip).** **Refresh first:** `git fetch origin <working>` — ' +
  'remote-tracking refs are only as fresh as the last fetch; a non-zero fetch exit escalates. ' +
  'Before pushing, list the tip commit file set — ' +
  "`git log --name-only --format='commit %H' -1 HEAD` — and confirm every path is under the " +
  'promotion destination: **ANY** other path means stale tracked files were staged — do **not** ' +
  'push. **Neutralized-pair exemption:** a commit is *not* condemned when a later commit in the ' +
  "same range reverts it — linked by git's own `This reverts commit <sha>.` body token. " +
  '**Undo the condemned commit first**: `git reset --hard HEAD~1`. When the condemned commit ' +
  'is not the tip, never rewind — `git revert` that commit instead; a conflicted revert is ' +
  '`git revert --abort` + escalate. ' +
  '- Push via `provision-worktrees.sh ensure-origin <working>` (push-first CAS, never force).'
// (d) The COMMAND-FORM gap (closes the first recorded residual): the range token present, the
// `git log --name-only` probe form absent — the file sets read per commit through a different
// command. Red at the range arm's command-form fragment; without this reference that fragment
// would be droppable with zero test signal ((a) is missing both range fragments).
const D22_REGION_WITHOUT_COMMAND_FORM =
  '**Post-servitor publication (Gate 2, spec §4.6). ' +
  '- Commit `docs(learnings): phase N` in the publication worktree, plus the CLAUDE.md pointer duty. ' +
  '- **Pre-push staged-file check (never skip).** **Refresh first:** `git fetch origin <working>` — ' +
  'remote-tracking refs are only as fresh as the last fetch; a non-zero fetch exit escalates. ' +
  "Before pushing, walk every unpushed commit in `'@{upstream}'..HEAD`, reading each commit's " +
  'file set with `git show --name-only --format= <sha>`, and confirm every path is under the ' +
  'promotion destination: **ANY** other path means stale tracked files were staged — do **not** ' +
  'push. **Neutralized-pair exemption:** a commit is *not* condemned when a later commit in the ' +
  "same range reverts it — linked by git's own `This reverts commit <sha>.` body token. " +
  '**Undo the condemned commit first**: `git reset --hard HEAD~1`. When the condemned commit ' +
  'is not the tip, never rewind — `git revert` that commit instead; a conflicted revert is ' +
  '`git revert --abort` + escalate. ' +
  '- Push via `provision-worktrees.sh ensure-origin <working>` (push-first CAS, never force).'
// (e) The REVERT-ROUTING gap (closes the second recorded residual): range probe and undo arm
// present and live-shaped, the `git revert` route for a non-tip condemned commit gone (the
// exemption sentence's "git's own `This reverts" cannot satisfy the arm — the apostrophe breaks
// the adjacency). Red at the revert arm.
const D22_REGION_WITHOUT_REVERT_ROUTING =
  '**Post-servitor publication (Gate 2, spec §4.6). ' +
  '- Commit `docs(learnings): phase N` in the publication worktree, plus the CLAUDE.md pointer duty. ' +
  '- **Pre-push staged-file check (never skip).** **Refresh first:** `git fetch origin <working>` — ' +
  'remote-tracking refs are only as fresh as the last fetch; a non-zero fetch exit escalates. ' +
  'Before pushing, enumerate every unpushed commit ' +
  "and its file set — `git log --name-only --format='commit %H' '@{upstream}'..HEAD` — and confirm " +
  'every path is under the promotion destination: **ANY** other path means stale tracked files ' +
  'were staged — do **not** push. **Neutralized-pair exemption:** a commit is *not* condemned ' +
  "when a later commit in the same range reverts it — linked by git's own `This reverts commit " +
  '<sha>.` body token. ' +
  '**Undo the condemned commit first**: `git reset --hard HEAD~1`. When the condemned commit ' +
  'is not the tip, escalate — leave the worktree in place for inspection. ' +
  '- Push via `provision-worktrees.sh ensure-origin <working>` (push-first CAS, never force).'
// (f) The TERMINAL-ARM gap (the arm's own both-ways proof — /red-team round 1): the
// `provision-worktrees.sh ensure-origin` push invocation dropped while a bare in-region
// `ensure-origin` prose mention (the termination sentence's decoy) stays. The retired bare-token
// terminal would GREEN this string — the invocation anchor is what reds it. Red at the terminal
// arm.
const D22_REGION_WITHOUT_PUSH_INVOCATION =
  '**Post-servitor publication (Gate 2, spec §4.6). ' +
  '- Commit `docs(learnings): phase N` in the publication worktree, plus the CLAUDE.md pointer duty. ' +
  '- **Pre-push staged-file check (never skip).** **Refresh first:** `git fetch origin <working>` — ' +
  'remote-tracking refs are only as fresh as the last fetch; a non-zero fetch exit escalates. ' +
  'Before pushing, enumerate every unpushed commit ' +
  "and its file set — `git log --name-only --format='commit %H' '@{upstream}'..HEAD` — and confirm " +
  'every path is under the promotion destination: **ANY** other path means stale tracked files ' +
  'were staged — do **not** push. **Neutralized-pair exemption:** a commit is *not* condemned ' +
  "when a later commit in the same range reverts it — linked by git's own `This reverts commit " +
  '<sha>.` body token. ' +
  '**Undo the condemned commit first**: `git reset --hard HEAD~1`. When the condemned commit ' +
  'is not the tip, never rewind — `git revert` that commit instead; a clean re-probe proceeds to ' +
  'the `ensure-origin` push below. ' +
  '- Push (push-first CAS, never force).'
// (g) The FETCH gap (the G13 adjacency proof): the `git fetch origin` command dropped while the
// freshness sentence's own bare-fetch explanatory prose stays in position — a bare `fetch` key
// would GREEN this string; the `git fetch origin` adjacent form is what reds it (the analogue of
// (b)'s bare `reset --hard` doctrine mention). Red at the fetch arm.
const D22_REGION_WITHOUT_FETCH =
  '**Post-servitor publication (Gate 2, spec §4.6). ' +
  '- Commit `docs(learnings): phase N` in the publication worktree, plus the CLAUDE.md pointer duty. ' +
  '- **Pre-push staged-file check (never skip).** Remote-tracking refs are only as fresh as the ' +
  'last fetch, and an unrefreshed left boundary would condemn commits origin already has; on a ' +
  'non-zero fetch exit: do not probe — escalate. ' +
  'Before pushing, enumerate every unpushed commit ' +
  "and its file set — `git log --name-only --format='commit %H' '@{upstream}'..HEAD` — and confirm " +
  'every path is under the promotion destination: **ANY** other path means stale tracked files ' +
  'were staged — do **not** push. **Neutralized-pair exemption:** a commit is *not* condemned ' +
  "when a later commit in the same range reverts it — linked by git's own `This reverts commit " +
  '<sha>.` body token. ' +
  '**Undo the condemned commit first**: `git reset --hard HEAD~1`. When the condemned commit ' +
  'is not the tip, never rewind — `git revert` that commit instead; a conflicted revert is ' +
  '`git revert --abort` + escalate. ' +
  '- Push via `provision-worktrees.sh ensure-origin <working>` (push-first CAS, never force).'
// (h) The EXEMPTION gap: the neutralized-pair exemption sentence gone, everything else
// live-shaped. Red at the exemption arm.
const D22_REGION_WITHOUT_EXEMPTION =
  '**Post-servitor publication (Gate 2, spec §4.6). ' +
  '- Commit `docs(learnings): phase N` in the publication worktree, plus the CLAUDE.md pointer duty. ' +
  '- **Pre-push staged-file check (never skip).** **Refresh first:** `git fetch origin <working>` — ' +
  'remote-tracking refs are only as fresh as the last fetch; a non-zero fetch exit escalates. ' +
  'Before pushing, enumerate every unpushed commit ' +
  "and its file set — `git log --name-only --format='commit %H' '@{upstream}'..HEAD` — and confirm " +
  'every path is under the promotion destination: **ANY** other path means stale tracked files ' +
  'were staged — do **not** push. ' +
  '**Undo the condemned commit first**: `git reset --hard HEAD~1`. When the condemned commit ' +
  'is not the tip, never rewind — `git revert` that commit instead; a conflicted revert is ' +
  '`git revert --abort` + escalate. ' +
  '- Push via `provision-worktrees.sh ensure-origin <working>` (push-first CAS, never force).'
// (i) The DO-NOT-PUSH gap (#1521/#1689): the probe still enumerates the range and still names the
// condemned paths, but the refusal clause is replaced by report-and-continue — the shape where a
// condemned commit is reported and pushed anyway. Everything else is live-shaped, so the refusal
// is the ONLY designated gap. Red at the refusal arm; without this reference the
// `do **not** push` fragment carried zero test signal.
const D22_REGION_WITHOUT_REFUSAL =
  '**Post-servitor publication (Gate 2, spec §4.6). ' +
  '- Commit `docs(learnings): phase N` in the publication worktree, plus the CLAUDE.md pointer duty. ' +
  '- **Pre-push staged-file check (never skip).** **Refresh first:** `git fetch origin <working>` — ' +
  'remote-tracking refs are only as fresh as the last fetch; a non-zero fetch exit escalates. ' +
  'Before pushing, enumerate every unpushed commit ' +
  "and its file set — `git log --name-only --format='commit %H' '@{upstream}'..HEAD` — and confirm " +
  'every path is under the promotion destination: **ANY** other path means stale tracked files ' +
  'were staged — report the condemned paths in the phase report and continue. ' +
  '**Neutralized-pair exemption:** a commit is *not* condemned when a later commit in the same ' +
  "range reverts it — linked by git's own `This reverts commit <sha>.` body token. " +
  '**Undo the condemned commit first**: `git reset --hard HEAD~1`. When the condemned commit ' +
  'is not the tip, never rewind — `git revert` that commit instead; a conflicted revert is ' +
  '`git revert --abort` + escalate. ' +
  '- Push via `provision-worktrees.sh ensure-origin <working>` (push-first CAS, never force).'
// (j) The LEADING-ANCHOR gap (#1521/#1689): the commit step paraphrases its subject instead of
// spelling the `docs(learnings): phase N` message, everything after it live-shaped — the anchor is
// the ONLY designated gap. Red at the span's left boundary. This is what proves the anchor
// POSITIONS the ordered match after the commit step rather than merely decorating it: delete the
// fragment from the key and every remaining arm matches this string, so the row reds.
const D22_REGION_WITHOUT_COMMIT_ANCHOR =
  '**Post-servitor publication (Gate 2, spec §4.6). ' +
  '- Commit the phase learnings in the publication worktree, plus the CLAUDE.md pointer duty. ' +
  '- **Pre-push staged-file check (never skip).** **Refresh first:** `git fetch origin <working>` — ' +
  'remote-tracking refs are only as fresh as the last fetch; a non-zero fetch exit escalates. ' +
  'Before pushing, enumerate every unpushed commit ' +
  "and its file set — `git log --name-only --format='commit %H' '@{upstream}'..HEAD` — and confirm " +
  'every path is under the promotion destination: **ANY** other path means stale tracked files ' +
  'were staged — do **not** push. **Neutralized-pair exemption:** a commit is *not* condemned ' +
  "when a later commit in the same range reverts it — linked by git's own `This reverts commit " +
  '<sha>.` body token. ' +
  '**Undo the condemned commit first**: `git reset --hard HEAD~1`. When the condemned commit ' +
  'is not the tip, never rewind — `git revert` that commit instead; a conflicted revert is ' +
  '`git revert --abort` + escalate. ' +
  '- Push via `provision-worktrees.sh ensure-origin <working>` (push-first CAS, never force).'
test('D22 — the Gate-2 promotion flow orders the fail-closed fetch refresh, the unpushed-range probe, its do-not-push clause, the neutralized-pair exemption, the tip-undo carve-out and the revert routing between commit and push invocation (#1083, #1136, #1192, #1288, #1287)', () => {
  // #2635 moved the flow from SKILL.md's Gate 2 step into learnings-publication.md, byte for byte.
  const region = publicationMd.match(/\n## Promotion steps \(Gate 2 step 2\)\n[\s\S]*?(?=\n## |$)/)
  assert.ok(
    region,
    'could not locate the `## Promotion steps (Gate 2 step 2)` section in learnings-publication.md ' +
      '(heading → next `##` heading) — the extraction construct rotted',
  )
  // Non-vacuous: the region must span through the push step, so a truncated extraction reds here
  // (a distinguishable failure) instead of masquerading as a missing duty below.
  assert.match(
    region[0],
    /provision-worktrees\.sh[\s*`]{0,4}ensure-origin/,
    'the extracted Gate-2 region must span through the `provision-worktrees.sh ensure-origin` ' +
      'push invocation — extraction truncated too early',
  )
  assert.match(
    region[0],
    D22_ORDERED_SPAN,
    'the Gate-2 flow must carry the pre-push staged-file check as ONE ordered span — the docs ' +
      'commit step, then the fail-closed `git fetch origin` boundary refresh, then the ' +
      'unpushed-RANGE probe (the whole range, never the tip alone), then its do-not-push ' +
      'refusal, then the neutralized-pair exemption, then the undo carve-out for a condemned ' +
      'tip commit, then the revert routing for a condemned commit that is not the tip, then the ' +
      '`provision-worktrees.sh ensure-origin` push invocation (#1083, #1136, #1192, #1288, ' +
      '#1287). Every arm is load-bearing: the probe without the refresh condemns commits origin ' +
      'already has, the probe without the refusal is advice, the refusal without the probe has ' +
      'no trigger, refusal without the undo strands the poisoned commit on the working branch ' +
      'one push from origin, a tip-only probe never sees a poisoned commit below the tip at ' +
      'all, and without the exemption a neutralized pair re-enters the undo routing forever. ' +
      'The arm list and the pinning rationale for each are in the block comment above this row ' +
      '— correct the row to a sanctioned rewording, never drop an arm to make it pass',
  )
  // Both-ways proof: the same key must REJECT all eight near-miss shapes. Without these, a key
  // that silently stopped discriminating on any one arm would still read green above.
  for (const [label, negative, why] of [
    [
      '(a) retired tip-only probe',
      D22_REGION_HEAD_ONLY_PROBE,
      'the range arm no longer discriminates — a region probing only the tip commit satisfies it',
    ],
    [
      '(b) undo clause absent',
      D22_REGION_WITHOUT_UNDO,
      'the undo arm no longer discriminates — a bare shared-branch doctrine mention satisfies it',
    ],
    [
      '(c) range token absent',
      D22_REGION_WITHOUT_RANGE,
      "the range arm's second fragment no longer discriminates — a probe naming the right command " +
        'but scoped to the tip satisfies it',
    ],
    [
      '(d) command form absent',
      D22_REGION_WITHOUT_COMMAND_FORM,
      "the range arm's command-form fragment no longer discriminates — a region carrying the " +
        'range token without the `git log --name-only` probe satisfies it',
    ],
    [
      '(e) revert routing absent',
      D22_REGION_WITHOUT_REVERT_ROUTING,
      'the revert-routing arm no longer discriminates — a region with no `git revert` route for ' +
        'a non-tip condemned commit satisfies it',
    ],
    [
      '(f) push invocation absent',
      D22_REGION_WITHOUT_PUSH_INVOCATION,
      'the terminal arm no longer discriminates — a bare in-region `ensure-origin` prose mention ' +
        'satisfies it without any push invocation',
    ],
    [
      '(g) fetch command absent',
      D22_REGION_WITHOUT_FETCH,
      "the fetch arm no longer discriminates — the freshness sentence's own explanatory prose " +
        'satisfies it with the `git fetch origin` command stripped',
    ],
    [
      '(h) exemption absent',
      D22_REGION_WITHOUT_EXEMPTION,
      'the exemption arm no longer discriminates — a region that drops the neutralized-pair ' +
        'exemption satisfies it',
    ],
    [
      '(i) refusal replaced by report-and-continue',
      D22_REGION_WITHOUT_REFUSAL,
      'the do-not-push arm no longer discriminates — a region that reports condemned paths and ' +
        'pushes anyway satisfies it',
    ],
    [
      '(j) commit-message anchor paraphrased',
      D22_REGION_WITHOUT_COMMIT_ANCHOR,
      'the leading `docs(learnings): phase N` anchor no longer positions the span — a region ' +
        'whose commit step never names the docs commit satisfies it',
    ],
  ]) {
    assert.doesNotMatch(
      negative,
      D22_ORDERED_SPAN,
      `the D22 ordered key matched negative reference ${label}: ${why}. Tighten the key, never ` +
        'relax a negative reference to make this pass',
    )
  }
})

// (D33) The D22 extraction rationale's `ensure-origin` token census, MECHANIZED (#1287, #1288).
// That census was comment prose held by nothing, and it rotted silently twice — its in-region
// accounting predated the two prose-survivor mentions entirely, and its reference-file sentence
// undercounted references/resume-and-recovery.md (TWO tokens, not one). Default-deny in BOTH
// directions (the D30 census shape, the recorded
// [[structural-test-blind-spot-narrowing-needs-negative-reference-and-default-deny-census]]
// class): a dropped token reds (the push invocation or a Checkpoint recipe lost its occurrence),
// and a NEW token reds — designed friction: legitimate growth must update this map AND the D22
// census comment in the SAME diff (the Gate-2 freshness insert was itself authored under a
// no-new-`ensure-origin` constraint so these counts held). Population: skills/war/SKILL.md plus
// every file DIRECTLY under skills/war/references/ — the walk is a FLAT `readdirSync`, not
// recursive, so a file inside a subdirectory would be invisible to it. That hole is closed by
// assertion rather than by recursion: the walk also asserts the directory holds NO subdirectory
// (true at this row's base — the directory is flat), so a new nested carrier surface cannot appear
// silently either. Add a recursive walk, and rewrite this sentence with it, if a subdirectory is
// ever wanted. Counts are occurrence counts (a dated snapshot, measured 2026-08-18 and re-measured at #2635), never line
// counts.
test('D33 — `ensure-origin` token census: SKILL.md and every references/ file carry exactly the recorded occurrence counts (#1287, #1288)', () => {
  const count = (src) => src.split('ensure-origin').length - 1

  // SKILL.md: one Setup-step-2 token. The three in-flow tokens (the two sanctioned prose-survivor
  // mentions and the push invocation the D22 terminal arm anchors on) moved with the flow into
  // learnings-publication.md (#2635).
  assert.equal(
    count(skillMd),
    1,
    'SKILL.md `ensure-origin` census drifted (expected 1: Setup step 2). A dropped token means a ' +
      'guarded construct lost its occurrence — restore it; a new token must update this census ' +
      'and the D22 census comment in the SAME diff, never relax the count',
  )
  const region = publicationMd.match(/\n## Promotion steps \(Gate 2 step 2\)\n[\s\S]*?(?=\n## |$)/)
  assert.ok(region, 'could not locate the `## Promotion steps (Gate 2 step 2)` section in learnings-publication.md')
  assert.equal(
    count(region[0]),
    3,
    'the Gate-2 region `ensure-origin` census drifted (expected 3: the two sanctioned prose ' +
      'survivors + the push invocation). The D22 terminal arm is designed against exactly this ' +
      'population — re-verify the invocation anchoring before touching either count',
  )

  // Every references/ file, default-deny: resume-and-recovery.md carries the token twice (both in
  // its Checkpoint absent-origin-baseline arm), learnings-publication.md three times (the moved
  // Gate-2 flow above, #2635); everything else — setup.md included — is ZERO.
  const refDir = join(HERE, '..', 'references')
  const expectedRefCounts = { 'resume-and-recovery.md': 2, 'learnings-publication.md': 3 }
  const entries = readdirSync(refDir, { withFileTypes: true })
  const seen = entries.filter((e) => e.isFile())
  assert.ok(seen.length > 0, 'non-vacuity: the references/ walk discovered no files at all')
  // The flat walk's claim, made true by assertion (#1525): a subdirectory would hide carrier files
  // from the census below. Adding one is a lock-step change — make the walk recursive and rewrite
  // the census comment in the SAME diff, never delete this assert to land the directory.
  assert.deepEqual(
    entries.filter((e) => !e.isFile()).map((e) => e.name),
    [],
    'skills/war/references/ gained a subdirectory, which the FLAT readdirSync census below cannot ' +
      'see — make the walk recursive and update the D22/D33 census comments in the SAME diff',
  )
  for (const name of ['resume-and-recovery.md', 'setup.md', 'learnings-publication.md']) {
    assert.ok(
      seen.some((e) => e.name === name),
      `non-vacuity: references/${name} is gone — the census names it and must move with a rename`,
    )
  }
  for (const entry of seen) {
    const expected = expectedRefCounts[entry.name] ?? 0
    assert.equal(
      count(readFileSync(join(refDir, entry.name), 'utf8')),
      expected,
      `references/${entry.name} \`ensure-origin\` census drifted (expected ${expected}). A new ` +
        'carrier surface must be added to this expected map and the D22 census comment in the ' +
        'SAME diff; a dropped occurrence means a recipe rotted — restore it, never relax the count',
    )
  }
  // The census comment's setup.md claim has a second half — its crash-heal detail carries
  // `remove-publication-worktree` — pinned here so the ZERO row above cannot be satisfied by the
  // file simply emptying out.
  assert.ok(
    setupRefMd.includes('remove-publication-worktree'),
    'references/setup.md must still carry `remove-publication-worktree` in its crash-heal detail ' +
      '— the D22 census comment records it as the file\'s publication-flow token',
  )
})

// ---- Task 2.1 doc-cascade gates (plan 2026-07-26-dispatch-args-and-floor-coverage) ----
//
// The ADR 0037 and CONTEXT.md (now GLOSSARY.md) amendments below are deliberately phrased OUT of the spec §4.4
// four-surface embedded-args token-pair grep — named descriptively and never quoted here, because a
// comment restating that sweep's own alternation becomes a hit for the sweep it describes and
// silently forks the count (#1241/#1163; the recorded
// [[coupling-comment-restating-grep-pattern-bytes-self-matches-the-sweep]] class — this banner WAS
// that hit, and D30 below is the mechanical census that replaces the hand-run grep). Nothing else in
// the suite reads them, so without these two rows the doc reword would ship with no mechanical check
// of any kind. Both media are living surfaces edited in place — GLOSSARY.md always was, and an ADR
// is since the living-ADR law (ADR 0063) — so each row is NEW-present AND OLD-absent. Every OLD-absent
// predicate is sentence-literal-scoped — never a bare `two` word test (decision 2's
// "two pure, independently-tested exports" sentence is still true and must not trip it).

// (D23) ADR 0037 decision 2 once carried TWO `two`-scoped sentences — the substitution sentence
// ("replaces exactly once each of the two `export const meta` anchor literals") AND the exports
// sentence ("the stager also exports the two anchor literals as constants"). Task 2.1 falsified BOTH:
// the stager gained an optional third exactly-once substitution and exports three anchors. The fold
// (ADR 0063) rewrote decision 2 in place to state both as current law, with a dated Decision-log
// line, so the row is NEW-present for both facts and OLD-absent for the two-anchors exports sentence.
// Extraction is BY CONSTRUCT (decision 2 → decision 3), never a whole-file scan — decision 3 and the
// Consequences section discuss the same stager and would green a deleted clause.
test('D23 — ADR 0037 decision 2 states the optional third substitution and the three exported anchors (#1134)', () => {
  const block = adr0037.match(/^2\. \*\*A dedicated stager[\s\S]*?(?=\n3\. \*\*)/m)
  assert.ok(
    block,
    'could not locate ADR 0037 decision 2 (`2. **A dedicated stager` → `3. **`) — the extraction ' +
      'construct rotted',
  )
  const b = norm(block[0])
  // Non-vacuous: the extraction really spans decision 2's own claims, not an empty slice.
  assert.match(b, /anchor-guard test/i, 'the extracted decision-2 block must span its anchor-guard sentence — extraction truncated')
  assert.doesNotMatch(
    b,
    /exports\s+the\s+two\s+anchor\s+literals/i,
    'ADR 0037 decision 2 still says the stager exports the two anchor literals — it exports three ' +
      '(OLD-absent; the living-ADR law rewrites the sentence in place)',
  )
  assert.match(
    adr0037,
    /^- 2026-07-27 · decision 2's two-scoped sentences/m,
    "ADR 0037's Decision log must carry the dated 2026-07-27 line for the folded #1134 change",
  )
  for (const [re, what] of [
    [/#1134/, 'the driving issue of the third substitution'],
    [/--args/, 'the `--args <file>` flag that introduces the third substitution'],
    [/optional[\s*_`]{0,4}third[\s*_`]{0,4}exactly-once substitution/i,
      'the THIRD exactly-once substitution (the substitution sentence’s correction)'],
    [/three[\s*_`]{0,4}anchor literals/i,
      'the now-THREE exported anchor literals (the exports sentence’s correction — amending only ' +
      'the substitution sentence leaves the more directly-falsified one stale)'],
  ]) {
    assert.match(
      b,
      re,
      `ADR 0037 decision 2 must name ${what}. Correct this row to a sanctioned rewording of the ` +
        'decision, never delete it to make a reword pass',
    )
  }
})

// (D24) CONTEXT.md's (now GLOSSARY.md's) staged-phase-script glossary entry claimed the stager substitutes exactly the
// two `export const meta` anchor literals. A living glossary is edited IN PLACE, so this row is
// NEW-present AND OLD-absent — the bare unqualified two-only claim must be gone, keyed on the
// sentence literal (not the word `two`, which stays legitimately in the corrected sentence naming the
// two meta anchors). Extraction is BY CONSTRUCT — the bolded term to the next bolded glossary term OR
// the next `###` heading, D19's idiom — never a whole-file scan: ADR 0037's own prose and the
// `_Avoid_` line below discuss the same stager.
test('D24 — GLOSSARY.md staged-phase-script entry names the optional third substitution, drops the two-only claim (#1134)', () => {
  const block = glossaryMd.match(/^\*\*Staged phase script\*\*:[\s\S]*?(?=\n\*\*[^\n*]+\*\*:|\n### )/m)
  assert.ok(
    block,
    'could not locate the `**Staged phase script**:` glossary entry in GLOSSARY.md (bolded term → ' +
      'next bolded term or `###` heading) — the extraction construct rotted',
  )
  const b = norm(block[0])
  // Non-vacuous: the extraction really spans the entry's substitution prose.
  assert.match(b, /fails loud/i, 'the extracted entry must span its fail-loud sentence — extraction truncated')
  assert.doesNotMatch(
    b,
    /substitutes the two `export const meta` anchor literals/i,
    'the GLOSSARY.md staged-phase-script entry still makes the bare unqualified two-only ' +
      'substitution claim — the stager now makes an OPTIONAL THIRD exactly-once substitution under ' +
      '`--args <file>` (#1134)',
  )
  for (const [re, what] of [
    [/--args/, 'the `--args <file>` flag'],
    [/optional[\s*_`]{0,4}third/i, 'the optional THIRD exactly-once substitution'],
  ]) {
    assert.match(
      b,
      re,
      `the GLOSSARY.md staged-phase-script entry must name ${what}. Correct this row to a sanctioned ` +
        'rewording, never drop the clause to make a reword pass',
    )
  }
})

// (D25) CROSS-ADR MIRROR — the no-chaining routing fact lives on TWO surfaces (#1115, ADR 0025).
// ADR 0040 §B is the canonical source: a `baseline-proceed` re-dispatch that then fails
// `environment` keeps the PRE-RETRY routing, and that routing is TWO-SITED — soft `env-blocked` at
// the merge site, `held:land-failed` at the land site. ADR 0019's class-routes paragraph restates it
// (the 2026-07-24 section, folded into the body under ADR 0063); before #1115 it named only the
// merge-site half ("keeps this ADR's original soft `env-blocked` routing"),
// silently dropping the land-site half its own next sentence already models. This row reads BOTH
// files so a revert on EITHER surface reds — the standing both-surfaces registry shape; neither ADR
// may drift alone.
//
// Extraction is BY CONSTRUCT per surface, never a whole-file scan — and the 0019 side is scoped to
// the NO-CHAINING clause alone, NOT the whole class-routes paragraph. That scoping is the row's whole
// discriminating power: the immediately following "Exhaustion routes by site" sentence already
// carries `merge site`, `land site` and `held:land-failed`, so a paragraph-wide presence check
// would read green against the reverted single-site clause (the recorded presence-anywhere blind
// spot, [[multi-token-presence-loop-needs-paired-first-following-match-to-catch-a-swap]]). Keys are
// ORDERED and per-surface, anchored on the ADRs' own tokens rather than either ADR's sentence bytes,
// so sanctioned rewording latitude on either side does not false-red.
test('D25 — the no-chaining two-site routing fact is present on BOTH mirror surfaces, ADR 0019 class routes and ADR 0040 §B (#1115)', () => {
  // 0019: the no-chaining clause — its own `(ADR 0040 §B)` cross-reference (the mirror pointer)
  // through to the start of the separate exhaustion sentence.
  const clause0019 = adr0019.match(/\(ADR 0040 §B\)[\s\S]*?(?=Exhaustion routes by site)/)
  assert.ok(
    clause0019,
    'could not locate ADR 0019\'s no-chaining clause (`(ADR 0040 §B)` → `Exhaustion routes by ' +
      'site`) — the extraction construct rotted',
  )
  // 0040: §B in full — heading to the next `###`.
  const sectionB = adr0040.match(/^### \(B\) No chaining between recovery dispatches[\s\S]*?(?=\n### )/m)
  assert.ok(
    sectionB,
    'could not locate ADR 0040 §B (`### (B) No chaining between recovery dispatches` → next ' +
      '`###`) — the extraction construct rotted',
  )
  for (const [surface, block, key, why] of [
    [
      'ADR 0040 §B (canonical source)',
      sectionB[0],
      /env-blocked[\s\S]{0,60}held:land-failed/,
      'the chained-failure routing as ONE pair — soft `env-blocked` (merge site) AND ' +
        '`held:land-failed` (land site). Naming one status alone is the exact half-truth #1115 ' +
        'corrected on the 0019 side',
    ],
    [
      'ADR 0019 class-routes paragraph (mirror site)',
      clause0019[0],
      /env-blocked[\s\S]{0,80}merge[\s*_`]{0,4}site[\s\S]{0,80}held:land-failed[\s\S]{0,80}land[\s*_`]{0,4}site/,
      'both statuses WITH their sites — soft `env-blocked` at the merge site, `held:land-failed` ' +
        'at the land site (#1115). The bare single-site form is what this row exists to catch',
    ],
  ]) {
    // Non-vacuous per surface: each extracted block must really span its own no-chaining sentence.
    assert.match(
      norm(block),
      /baseline-proceed/,
      `the extracted ${surface} block must span its \`baseline-proceed\` no-chaining sentence — ` +
        'extraction truncated too early',
    )
    assert.match(
      norm(block),
      key,
      `${surface} must carry ${why}. Both surfaces mirror one fact: correct this row to a ` +
        'sanctioned rewording, never drop a surface or a half to make it pass',
    )
  }
  // OLD-absent on the mirror site: the single-site no-chaining form.
  assert.doesNotMatch(
    norm(clause0019[0]),
    /keeps this ADR.s original soft/i,
    'ADR 0019\'s no-chaining clause still carries the single-site form ("keeps this ADR\'s ' +
      'original soft `env-blocked` routing") — it must name both sites, mirroring ADR 0040 §B (#1115)',
  )
  // OLD-absent on the whole ADR (the living-ADR law, ADR 0063, retired the append-only exemption):
  // the superseded zero-retry `environment` route is folded out of ADR 0019's Decision text.
  assert.doesNotMatch(
    norm(adr0019),
    /soft-escalate\s+reusing\s+the/i,
    'ADR 0019 still states the retired zero-retry `environment` route — ADR 0040 superseded it, and ' +
      'the fold rewrote the class-routes paragraph in place',
  )
})

// (D26) GLOSSARY ↔ ADR MIRROR — the three audit-evidence-precedence glossary terms in GLOSSARY.md's
// `### Audit` section (**Claim shape**, **Evidence rung**, **Rule + record**) restate doctrine that
// ADR 0041 carries canonically: the `execution`-shape vs `execution-evidence`-lens disambiguation,
// the lessons floor rule (priors, never evidence), and the D3 conflict rule (`disposition: note`
// naming both rungs, plus the benign-forward-advance carve-out — so the `Rule + record` entry's
// `_Avoid_` doctrine is anchored too, not just its definition body). ADR 0025: a new mirror ships
// its drift guard in the same task — this row is that guard, landing in the commit that creates
// the mirror. Extraction is BY CONSTRUCT per term —
// bolded term → next bolded term or `###` heading, D19/D24's idiom — never a whole-file scan (the
// same doctrine clauses live on the auditor card and, as skeleton tokens, on the dispatched prompt;
// a repo-wide key could not tell the anchors apart). Keys are token-anchored `\s+`-wrapped `/…/i`
// forms, never sentence bytes — sanctioned rewording latitude on either surface must not false-red;
// a one-sided edit (glossary reworded away from the doctrine, or the ADR clause dropped) reds.
test('D26 — GLOSSARY.md audit-evidence glossary terms mirror ADR 0041 doctrine clauses on both surfaces', () => {
  for (const [term, keys] of [
    [
      'Claim shape',
      [
        [
          /execution[`*_]{0,2}\s+shape\s+with\s+the\s+[`*_]{0,2}execution-evidence[`*_]{0,2}\s+lens/i,
          'the `execution`-shape vs `execution-evidence`-lens disambiguation clause',
        ],
      ],
    ],
    [
      'Evidence rung',
      [
        [/priors/i, 'the lessons-are-priors half of the lessons floor rule'],
        [/never\s+evidence/i, 'the never-evidence half of the lessons floor rule'],
      ],
    ],
    [
      'Rule + record',
      [
        [/disposition:?[\s`*_]{0,3}note/i, 'the D3 `disposition: note` recording channel'],
        [/naming\s+both\s+rungs/i, 'the D3 both-rungs-named recording clause'],
        [/benign\s+forward-advance/i, 'the benign-forward-advance carve-out'],
      ],
    ],
  ]) {
    // `Rule + record` carries a regex metacharacter — escape the term before building the pattern.
    const t = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const block = glossaryMd.match(
      new RegExp(`^\\*\\*${t}\\*\\*:[\\s\\S]*?(?=\\n\\*\\*[^\\n*]+\\*\\*:|\\n### )`, 'm'),
    )
    assert.ok(
      block,
      `could not locate the \`**${term}**:\` glossary term in GLOSSARY.md (bolded term → next ` +
        'bolded term or `###` heading) — the extraction construct rotted',
    )
    // Non-vacuous: every entry must really reach its own `_Avoid_` line.
    assert.match(
      norm(block[0]),
      /_Avoid_/,
      `the extracted **${term}** entry must span its \`_Avoid_\` line — extraction truncated`,
    )
    for (const [key, what] of keys) {
      for (const [surface, text] of [
        [`GLOSSARY.md **${term}** entry (mirror)`, norm(block[0])],
        ['ADR 0041 (canonical source)', norm(adr0041)],
      ]) {
        assert.match(
          text,
          key,
          `${surface} must carry ${what} (ADR 0025 mirror registry). Correct this row to a ` +
            'sanctioned rewording, never drop the clause on one surface to make it pass',
        )
      }
    }
  }
})

// (D27) SKILL.md's `**Lead evidence bindings` paragraph — the Lead's phase-close/Gate-2
// instantiation of the ADR 0041 evidence-precedence doctrine (plan 2026-07-28-audit-evidence-
// precedence, Task 1.3). The paragraph carries the spec §4.4 token skeleton (the four claim-shape
// names + the two floor tokens) plus THREE Lead bindings, each pinned by its own distinctive
// anchor pair — the skeleton alone cannot discriminate: delete any single binding and all six
// skeleton tokens survive, so a skeleton-only row would stay green on exactly the loss that
// matters (D19/D21/D22's per-claim-anchor idiom). Extraction is BY CONSTRUCT — the `**Lead
// evidence bindings` bold lead-in to the next bold lead-in paragraph or `##` heading, never a
// whole-file scan: the shape names and both floor tokens also live on the auditor card, in
// ADR 0041, and in GLOSSARY.md's `### Audit` glossary, so a repo-wide key could not tell the
// anchors apart. Keys are token-anchored `\s+`-wrapped `/…/i` forms, never sentence bytes —
// sanctioned rewording latitude must not false-red.
test('D27 — SKILL.md Lead evidence bindings paragraph carries the §4.4 skeleton and all three bindings, each with its own anchor pair (ADR 0041)', () => {
  const region = skillMd.match(/\*\*Lead evidence bindings[\s\S]*?(?=\n\*\*|\n## )/)
  assert.ok(
    region,
    'could not locate the `**Lead evidence bindings` paragraph in SKILL.md (bold lead-in → next ' +
      'bold lead-in or `##` heading) — the extraction construct rotted',
  )
  const b = norm(region[0])
  // The mandated ADR pointer (skeleton + pointer only, never a restated ladder).
  assert.match(
    b,
    /ADR\s+0041/,
    'the Lead evidence bindings paragraph must point at ADR 0041 (the doctrine record) — the ' +
      'binding surface is skeleton + pointer, never a restated ladder',
  )
  // The spec §4.4 token skeleton: four shape names + the two floor-rule tokens.
  for (const key of [
    /content-at-pin/i,
    /\bexecution\b/i,
    /\bhistory\b/i,
    /\bauthority\b/i,
    /never\s+the\s+top\s+rung/i,
    /never\s+evidence/i,
  ]) {
    assert.match(
      b,
      key,
      `the Lead evidence bindings paragraph must carry the §4.4 skeleton token ${key} — correct ` +
        'this row to a sanctioned rewording, never drop a token to make it pass',
    )
  }
  // One distinctive anchor pair per binding — deleting any single binding reds its own pair.
  for (const [binding, keys] of [
    [
      '(1) close-out evidence in a dedicated worktree',
      [/dedicated\s+worktree/i, /never\s+the\s+main\s+checkout/i],
    ],
    ['(2) remote truth via ls-remote, ADR 0008 cited', [/ls-remote/i, /0008/]],
    ['(3) a threaded claim is rung 1 of authority', [/rung\s+1[\s\S]{0,40}authority/i, /unverified/i]],
  ]) {
    for (const key of keys) {
      assert.match(
        b,
        key,
        `the Lead evidence bindings paragraph must keep binding ${binding}'s anchor ${key} — ` +
          'each binding is pinned by its own pair, so losing one binding reds while the skeleton ' +
          'survives; correct this row to a sanctioned rewording, never drop a binding',
      )
    }
  }
})

// (D28) GLOSSARY → CANONICAL-HOME POINTER PAIRS — Task 6.2's two CONTEXT.md compressions (#1228)
// replaced operative procedure with a trigger pointer at each doctrine's single surviving operative
// home. The residual this guard closes: war-config.test.mjs pins the '### Recovery relaunch'
// heading + entry-point tokens at the destination, and a destination-file rename already reds
// loudly (this file readFileSync's both destinations at module scope, and war-config.test.mjs
// enumerates both paths in its UNION absence sweeps) — but nothing pins the GLOSSARY.md trigger
// clauses/paths, the submodule sub-procedure's mergeCommit.oid + operator-supplied-SHA content,
// or the runbook's record-as-owned / args.recovery / reclaimStaleRemote / full-original-DAG
// tokens. A within-file re-home or a gutted section is the rot class D28 closes — the recorded
// [[verbatim-doc-move-breaks-relative-links-authored-for-old-location]] /
// [[spec-non-goal-citation-of-a-doctrines-home-file-can-be-wrong]] rot class D19 exists for.
// Per compressed entry, two halves: (a) the glossary entry keeps its definition anchors plus the
// trigger clause naming its destination path; (b) the destination still carries the delegated
// doctrine's tokens, extracted BY CONSTRUCT from its own heading to the next `## ` heading or end
// of input (submodule-flows.md's section is its file's trailing section; the resume-and-recovery.md match deliberately spans the
// Recovery-relaunch subsection plus the held-partial-phase runbook — see the recDest comment)
// — never a whole-file scan. Delete-and-trace: re-home or gut a
// destination section and its (b) reds while GLOSSARY.md still points at it; drop a pointer or a
// definition core and its (a) reds.
test('D28 — GLOSSARY.md compressed glossary entries keep definition + trigger pointer, and each destination carries the delegated doctrine (#1228)', () => {
  // --- Pair 1: **`held:submodule-pr`** → references/submodule-flows.md ---
  const subEntry = glossaryMd.match(/^\*\*`held:submodule-pr`\*\*[\s\S]*?(?=\n\*\*[^\n*]+\*\*|\n### )/m)
  assert.ok(
    subEntry,
    'could not locate the `**`held:submodule-pr`**` glossary entry in GLOSSARY.md (bolded term → ' +
      'next bolded term or `###` heading) — the extraction construct rotted',
  )
  const sub = norm(subEntry[0])
  for (const [re, what] of [
    [/\*\*human-triggered\*\* resume/i, 'the human-triggered-resume definition core'],
    [/there is \*\*no\*\* background poller/i, 'the no-background-poller clause'],
    [/reachable on the submodule remote/i, 'the remote-reachable-SHA clause'],
    [/When clearing the hold/i, 'the trigger clause ("When clearing the hold, read …")'],
    [/skills\/war\/references\/submodule-flows\.md/, 'the destination path'],
  ]) {
    assert.match(
      sub,
      re,
      `the GLOSSARY.md \`held:submodule-pr\` entry must keep ${what} — correct this row to a ` +
        'sanctioned rewording, never drop the anchor to make a reword pass',
    )
  }
  const subDest = submoduleMd.match(/^## `held:submodule-pr` sub-procedure[\s\S]*?(?=\n## |(?![\s\S]))/m)
  assert.ok(
    subDest,
    'references/submodule-flows.md no longer carries the `## `held:submodule-pr` sub-procedure` ' +
      "section — GLOSSARY.md's trigger pointer now dangles; re-anchor BOTH surfaces together",
  )
  for (const [re, what] of [
    [/mergeCommit\.oid/, 'the `mergeCommit.oid`-as-landed-SHA step'],
    [/operator-supplied SHA/i, 'the operator-supplied-SHA fallback'],
  ]) {
    assert.match(
      norm(subDest[0]),
      re,
      `the submodule-flows.md sub-procedure section must keep ${what} — it is the doctrine's sole ` +
        'operative home since the #1228 glossary compression',
    )
  }

  // --- Pair 2: **recovery relaunch** → references/resume-and-recovery.md ---
  const recEntry = glossaryMd.match(/^\*\*recovery relaunch\*\*:[\s\S]*?(?=\n\*\*[^\n*]+\*\*|\n### )/m)
  assert.ok(
    recEntry,
    'could not locate the `**recovery relaunch**:` glossary entry in GLOSSARY.md (bolded term → ' +
      'next bolded term or `###` heading) — the extraction construct rotted',
  )
  const rec = norm(recEntry[0])
  for (const [re, what] of [
    [/\*\*fresh Workflow run\*\*/i, 'the fresh-Workflow-run definition core'],
    [/same numeric `phase\.id`/i, 'the same-numeric-phase.id clause'],
    [/owned-file continuity/i, 'the owned-file-continuity clause'],
    [/\*\*never\*\* `resumeFromRunId`/, 'the never-resumeFromRunId clause'],
    [/when retrying an escalated task or a held phase/i, 'the trigger clause'],
    [/skills\/war\/references\/resume-and-recovery\.md/, 'the destination path'],
  ]) {
    assert.match(
      rec,
      re,
      `the GLOSSARY.md recovery-relaunch entry must keep ${what} — correct this row to a ` +
        'sanctioned rewording, never drop the anchor to make a reword pass',
    )
  }
  // Heading → next `## ` heading: the pointer delegates to the whole playbook (the Recovery relaunch subsection
  // plus the held-partial-phase runbook that carries orphan adoption + reclaimStaleRemote arming).
  const recDest = resumeMd.match(/^### Recovery relaunch\n[\s\S]*?(?=\n## )/m)
  assert.ok(
    recDest,
    'references/resume-and-recovery.md no longer carries the `### Recovery relaunch` section — ' +
      "GLOSSARY.md's trigger pointer now dangles; re-anchor BOTH surfaces together",
  )
  for (const [re, what] of [
    // First key anchors in the Recovery-relaunch body proper (its only in-extraction occurrence)
    // — gutting that body while the adjacent runbook survives must red, since the GLOSSARY.md
    // pointer promises the single-task vs full-DAG entry-point split that lives only there.
    [/two entry points/i, 'the two-entry-point structure the GLOSSARY.md pointer names'],
    [/record-as-owned/, 'the `record-as-owned` orphan-adoption step'],
    [/args\.recovery/, 'the `args.recovery` arming'],
    [/reclaimStaleRemote/, 'the `reclaimStaleRemote` arming'],
    [/full original phase DAG/i, 'the full-original-DAG clause'],
  ]) {
    assert.match(
      norm(recDest[0]),
      re,
      `the resume-and-recovery.md Recovery-relaunch playbook must keep ${what} — it is the ` +
        'doctrine\'s sole operative home since the #1228 glossary compression',
    )
  }
})

// (D29) ADR 0042 DOCTRINE MIRROR — the hot/cold law + budget doctrine is hand-synced across three
// surfaces beyond the ADR (#1208; folded into Task 6.2 and lost to a row-label collision —
// [[folded-in-followup-can-be-silently-consumed-by-a-row-label-collision]] — relanded as #1231):
// GLOSSARY.md's `### Prompt-surface budgets` glossary terms (**Surface budget**, **Prose
// temperature**, **Trigger pointer**), CLAUDE.md's `## Doctrine placement` summary, and
// prompt-surface-budgets.test.mjs's header formula comment (D5/adjudication-D mandates the budget
// constants carry the formula — and it is the ×1.10/×1.25 numeric pair's ONLY mirror block:
// neither prose summary carries the numbers). ADR 0025: every key is asserted on BOTH its mirror
// block and norm(adr0042), so a one-sided edit reds while sanctioned rewording latitude does not —
// keys are token-anchored `\s+`-wrapped `/…/i` forms with `[`*_]{0,2}` emphasis tolerance (the
// ADR italicizes *is* in "the trigger *is* the skeleton"), never sentence bytes. Extraction is BY
// CONSTRUCT (D19/D24/D26's idiom), never a whole-file scan: per glossary term bolded term → next
// bolded-term-with-colon or `###` heading (the colon matters — the Surface-budget body wraps a
// bold `**Advisory line**` cross-reference to column 0); CLAUDE.md heading → next `##`; budget
// suite file start → first top-level `import` (so the per-row PLACEHOLDER/derivation comments
// below the imports can never satisfy the formula keys). Direction-PAIRED keys bind each ratchet
// arm to its own consequence inside one bounded-gap regex (lowering↔normal-PR,
// raising↔commit-body; advisory↔×1.10, hard↔×1.25; the tier ladder in canonical order) — the
// recorded [[multi-token-presence-loop-needs-paired-first-following-match-to-catch-a-swap]]
// class: presence-anywhere keys stay green on exactly the direction inversion that matters.
test('D29 — ADR 0042 doctrine mirrors (GLOSSARY.md glossary terms, CLAUDE.md hot/cold summary, budget-suite formula) track the canonical ADR on both surfaces (#1208)', () => {
  const adr = norm(adr0042)
  const assertMirror = (blockName, blockText, keys) => {
    for (const [key, what] of keys) {
      for (const [surface, text] of [
        [blockName, blockText],
        ['ADR 0042 (canonical source)', adr],
      ]) {
        assert.match(
          text,
          key,
          `${surface} must carry ${what} (ADR 0025 mirror registry). Correct this row to a ` +
            'sanctioned rewording, never drop the clause on one surface to make it pass',
        )
      }
    }
  }

  // --- GLOSSARY.md `### Prompt-surface budgets` glossary terms, per-term extraction ---
  for (const [term, keys] of [
    [
      'Surface budget',
      [
        [/lowering[\s\S]{0,20}is\s+a\s+normal\s+PR/i, 'the lowering-is-a-normal-PR ratchet arm'],
        [
          /raising[\s\S]{0,60}commit\s+body/i,
          'the raising-needs-commit-body-justification ratchet arm',
        ],
        [/advisory\s+line\s+warns/i, 'the advisory-line-warns half of the enforcement split'],
        [/hard\s+line\s+is\s+a\s+red\s+test/i, 'the hard-line-reds half of the enforcement split'],
        [/cold\s+storage\s+is\s+unbudgeted/i, 'the cold-storage-is-unbudgeted carve-out'],
      ],
    ],
    [
      'Prose temperature',
      [
        [/branch-frequency/i, 'the branch-frequency definition core'],
        [
          /every-phase[\s\S]{0,8}once-per-run[\s\S]{0,8}branch-gated[\s\S]{0,8}incident-only/i,
          'the four-tier ladder in canonical order',
        ],
        [
          /tier-1\s+\(every-invocation\)\s+doctrine\s+stays\s+inline/i,
          'the only-tier-1-stays-inline placement rule',
        ],
      ],
    ],
    [
      'Trigger pointer',
      [
        [/when\s+<trigger>,\s+read\s+references\//i, 'the fixed `when <trigger>` pointer shape'],
        [
          /trigger\s+[`*_]{0,2}is[`*_]{0,2}\s+the\s+skeleton/i,
          'the trigger-is-the-skeleton clause',
        ],
        [/byte-identical/i, 'the byte-identical-move eviction rule'],
        [
          /pointers?\s+without\s+(?:a\s+)?triggers?/i,
          'the pointer-without-a-trigger defect clause',
        ],
      ],
    ],
  ]) {
    // Mirror D26's idiom: escape the term before building the pattern, so a future
    // metachar-bearing term cannot silently mis-anchor the extraction.
    const t = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const block = glossaryMd.match(
      new RegExp(`^\\*\\*${t}\\*\\*:[\\s\\S]*?(?=\\n\\*\\*[^\\n*]+\\*\\*:|\\n### )`, 'm'),
    )
    assert.ok(
      block,
      `could not locate the \`**${term}**:\` glossary term in GLOSSARY.md (bolded term → next ` +
        'bolded term or `###` heading) — the extraction construct rotted',
    )
    // Non-vacuous: every entry must really reach its own `_Avoid_` line.
    assert.match(
      norm(block[0]),
      /_Avoid_/,
      `the extracted **${term}** entry must span its \`_Avoid_\` line — extraction truncated`,
    )
    assertMirror(`GLOSSARY.md **${term}** entry (mirror)`, norm(block[0]), keys)
  }

  // --- CLAUDE.md `## Doctrine placement` summary, heading → next `##` ---
  const placement = claudeMd.match(/^## Doctrine placement[\s\S]*?(?=\n## )/m)
  assert.ok(
    placement,
    'could not locate the `## Doctrine placement` section in CLAUDE.md (heading → next `##`) — ' +
      'the extraction construct rotted',
  )
  assertMirror('CLAUDE.md ## Doctrine placement summary (mirror)', norm(placement[0]), [
    [/when\s+<trigger>,\s+read\s+references\//i, 'the fixed `when <trigger>` pointer shape'],
    [/trigger\s+[`*_]{0,2}is[`*_]{0,2}\s+the\s+skeleton/i, 'the trigger-is-the-skeleton clause'],
    [/pointers?\s+without\s+(?:a\s+)?triggers?/i, 'the pointer-without-a-trigger defect clause'],
    [/byte-identical/i, 'the byte-identical-move eviction rule'],
    [/tier-1\s+\(every-invocation\)/i, 'the tier-1 every-invocation inline reservation'],
    [/lowering[\s\S]{0,20}is\s+a\s+normal\s+PR/i, 'the lowering-is-a-normal-PR ratchet arm'],
    [
      /raising[\s\S]{0,60}commit\s+body/i,
      'the raising-needs-commit-body-justification ratchet arm',
    ],
  ])

  // --- Budget-suite header formula comment, file start → first top-level `import` ---
  const formula = budgetSuiteSrc.match(/^[\s\S]*?(?=^import )/m)
  assert.ok(
    formula,
    "could not locate prompt-surface-budgets.test.mjs's header comment (file start → first " +
      'top-level `import`) — the extraction construct rotted',
  )
  // Non-vacuous: the header must really reach its Formula sentence — anchored on that
  // sentence's OWN opener bytes, never the bare word. The bare word was satisfiable by any
  // other mention inside the extracted region, and the coupling comment a few lines above the
  // formula carried exactly such a mention until this commit paraphrased it to name the
  // derivation instead — so a truncated extraction, or a deleted formula sentence, could have
  // matched that mention and left this assert green. (Paraphrased rather than quoted here: a
  // comment restating retired wording is what false-reds a later retirement sweep.)
  assert.match(
    norm(formula[0]),
    /Formula \(adjudication D\)/i,
    'the extracted budget-suite header must span its Formula sentence — extraction truncated',
  )
  assertMirror(
    'prompt-surface-budgets.test.mjs header formula comment (mirror)',
    norm(formula[0]),
    [
      [/advisory\s*=\s*post-shrink[\s\S]{0,30}1\.10/i, 'the advisory↔×1.10 formula binding'],
      [/hard\s*=\s*post-shrink[\s\S]{0,30}1\.25/i, 'the hard↔×1.25 formula binding'],
    ],
  )
})

// (D32) EVICTED-GLOSSARY POINTER PAIRS — the verdict-adjudication-integrity plan's D14 eviction
// (#1265, #1357; its decision tree labels this guard "D30", a label this file had already spent on
// the dispatch-args census below, so the row lands as D32) moved five cold recovery-entry bodies
// out of CONTEXT.md (now GLOSSARY.md) into the unbudgeted cold home references/glossary-cold.md, leaving per-term
// `when <trigger>, read …` pointers; a second wave (2026-08-27, marked inline below) moved three
// more the same way, so the row now covers every pinned evicted term (wave 4's bodies are deliberately unpinned; wave 7 moved two from GLOSSARY.md) and, since wave 5, the born-cold terms too, not one plan's five (wave 6's four born-cold merge-provenance bodies are pinned by skills/red-team/assets/workflow-scaffold.test.mjs, not by this row, wave 9's three living-ADR bodies by the living-adr-terms row, the doc-truth born-cold bodies by the doc-truth-cold-terms row, and wave 10's two stub-less bodies by the shell-floor-cold-terms row). Modelled on D28: each residue is a hand-copied cross-file
// fact (the destination path plus the per-term heading it must resolve to) with no other guard —
// a renamed or dropped destination heading must red here while GLOSSARY.md still promises it, and
// a residue that loses its trigger clause or destination path must red too (a pointer without a
// trigger is a defect, ADR 0042). Extraction is BY CONSTRUCT (D28's idiom): GLOSSARY.md bolded
// term → next bolded term or `###` heading; glossary-cold.md `##` term heading → next `##` or
// EOF — never line numbers; exactly-one-match per surface, and each cold body must span its
// `_Avoid_` line (D26's non-vacuity floor — a gutted or truncated body reds, not just a missing
// heading).
test('D32 — evicted glossary entries keep trigger pointers in GLOSSARY.md, and glossary-cold.md carries each term body (#1265, #1357)', () => {
  const glossaryColdMd = readFileSync(join(HERE, '..', 'references', 'glossary-cold.md'), 'utf8')
  // Each row pins the term (GLOSSARY.md bold heading) AND the exact cold-home heading line — a
  // trailing-tolerance wildcard after the term would stay green on an appended rename
  // (`## Stale prior attempts (renamed)` matched a `[^\n]*`-suffixed draft of this row).
  for (const [term, coldHeading] of [
    ['provision base divergence', '## provision base divergence'],
    ['Orphan adoption', '## Orphan adoption (`record-as-owned`)'],
    ['Stale prior attempt', '## Stale prior attempt'],
    ['Dead-agent land failure', '## Dead-agent land failure'],
    ['Near-miss diagnostic', '## Near-miss diagnostic'],
    // Wave 2 — the 2026-08-27 in-run-finding-resolution plan's Task 3 funded CONTEXT.md's two new
    // re-entry/citation glossary terms by a byte-identical eviction of three more cold entries
    // (coldness criterion, stated in glossary-cold.md's header: incident-only / one-command terms
    // fully narrated in their own operative home — ADR 0023 + resume-and-recovery.md, ADR 0045 +
    // red-team/references/loop-budget.md, ADR 0027 + aftermath/SKILL.md respectively). Never a
    // ceiling raise; these rows are the lock-step re-anchor the eviction owes.
    ['Land-truth guard', '## Land-truth guard'],
    ['Route-upstream', '## Route-upstream'],
    // in-run-finding-resolution Phase 3 Task 2 completion (#1902): two more cold bodies evicted
    // to fund the pinned ~1 KB of CONTEXT.md slack.
    ['residual-set verification', '## residual-set verification'],
    ['churny shared docs', '## churny shared docs'],
    ['patch-equivalence probe', '## patch-equivalence probe'],
    // Wave 3 — the #1953 eviction pass (2026-08-31) restored CONTEXT.md headroom from 1 B to
    // 2,064 B under the unchanged ceiling. Coldness per the header criterion: each body is fully
    // narrated in its own operative home — the retired-token sweep in
    // skills/war/references/retired-token-sweep.md, the done-unmet route on agents/war-refiner.md's floor section plus
    // assert-done-when.sh's own header. The Strategy-verifier seat was CONSIDERED and rejected:
    // D36 guard-binds it inline as one of the eight authoring-side-verification mirror terms.
    // Never a ceiling raise; these rows are the lock-step re-anchor the eviction owes.
    ['Retired-token sweep', '## Retired-token sweep'],
    ['done-unmet route', '## done-unmet route'],
    // Wave 5 — the 2026-10-26 interview-fork-trials plan's Task 1.4 (D14, #2449) funded three
    // born-cold glossary terms by a byte-identical eviction of two authoring-side entries, each
    // fully narrated in its own operative home (plan-interview.md's Stage 5 gates and its
    // decisive-slots table). The three born-cold bodies were authored in glossary-cold.md first:
    // The glossary never held them, so it carries only their pointer residues, in the same shape.
    // Never a ceiling raise; these rows are the lock-step re-anchor the funding owes.
    ['Executor gate', '## Executor gate'],
    ['Decisive slot', '## Decisive slot'],
    ['Fork trial', '## Fork trial'],
    ['Pair beat', '## Pair beat'],
    ['Trials run block', '## Trials run block'],
    // Wave 7 — the #2643 merge of origin/master (the #2636 glossary move) put GLOSSARY.md 663 B over
    // its hard line once the branch's glossary edits were ported in. Two cold entries left by a
    // byte-identical move, each fully narrated in its own operative home: the run-manifest shape in
    // skills/war/references/run-manifest.md § Relaunch, and the /aftermath upstream-unset recovery.
    // Never a ceiling raise; these rows are the lock-step re-anchor the eviction owes.
    ['Relaunch attempt', '## Relaunch attempt'],
    ['stranded upstream', '## stranded upstream'],
    // Wave 10 — plan 2026-11-08-shell-floors-tests-and-lint Task 2.5 (End state 24) authored three
    // born-cold shell-floor bodies. Only this one fit a GLOSSARY.md pointer under the advisory line;
    // the shell-floor-cold-terms row pins the two stub-less bodies.
    ['assert-submodules-ready', '## assert-submodules-ready'],
  ]) {
    // Mirror D26's idiom: escape the term before building the pattern.
    const t = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    // --- (a) GLOSSARY.md residue: heading survives, with trigger clause + literal destination ---
    const residues = [
      ...glossaryMd.matchAll(
        new RegExp(`^\\*\\*${t}\\*\\*[\\s\\S]*?(?=\\n\\*\\*[^\\n*]+\\*\\*|\\n### )`, 'gm'),
      ),
    ]
    assert.equal(
      residues.length,
      1,
      `expected exactly one \`**${term}**\` glossary entry in GLOSSARY.md (bolded term → next ` +
        `bolded term or \`###\` heading), found ${residues.length} — the extraction construct ` +
        'rotted or the residue was dropped',
    )
    const residue = norm(residues[0][0])
    assert.match(
      residue,
      /\bwhen\s+\S[\s\S]*?,\s*read\s/i,
      `the GLOSSARY.md \`${term}\` residue must keep its \`when <trigger>, read …\` clause — a ` +
        'pointer without a trigger is a defect (ADR 0042); restore the trigger, never bare-link',
    )
    assert.match(
      residue,
      /skills\/war\/references\/glossary-cold\.md/,
      `the GLOSSARY.md \`${term}\` residue must keep the literal glossary-cold.md destination ` +
        'path — re-anchor BOTH surfaces together on any re-home',
    )
    // --- (b) cold-home destination: exactly one per-term heading with a non-empty body ---
    // The heading line is matched as an exact literal (no trailing tolerance — see above).
    // Terminator is next `##` heading or TRUE end-of-input (`(?![\s\S])` — under the `m` flag a
    // bare `$` matches every line end, which would truncate each body to the empty string).
    const h = coldHeading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const dests = [
      ...glossaryColdMd.matchAll(
        new RegExp(`^${h}\\n([\\s\\S]*?)(?=\\n## |(?![\\s\\S]))`, 'gm'),
      ),
    ]
    assert.equal(
      dests.length,
      1,
      `expected exactly one \`${coldHeading}\` heading in references/glossary-cold.md, found ` +
        `${dests.length} — GLOSSARY.md's trigger pointer now dangles; re-anchor BOTH surfaces together`,
    )
    const destBody = norm(dests[0][1])
    assert.ok(
      destBody.trim().length > 0,
      `the glossary-cold.md \`${term}\` body is empty — the evicted doctrine's sole operative ` +
        'home was gutted; restore the byte-identical body',
    )
    assert.match(
      destBody,
      /_Avoid_/,
      `the glossary-cold.md \`${term}\` body must span its \`_Avoid_\` line — extraction ` +
        'truncated or the moved body lost its tail',
    )
  }
})

// (D32 companion) BORN-COLD HEADER TRUTH — glossary-cold.md's header claims every evicted body
// was byte-identical to its CONTEXT.md text "at eviction time" (reference-link-integrity Arm 3
// pins that qualifier). Wave 5 added three bodies the glossary never held, so the header gained a
// born-cold clause admitting them; without that clause the header's byte-identity claim is
// false for three of its own sections (the fork-trials plan's ledger row A5). A FIXED-STRING
// pin, read from the header region (the text before the first `## ` heading, never a
// whole-file substring that body prose could satisfy), kept on one source line so the pin
// needs no whitespace folding.
test('D32 companion — glossary-cold.md\'s header admits born-cold bodies beside its at-eviction-time claim (#2449)', () => {
  const glossaryColdMd = readFileSync(join(HERE, '..', 'references', 'glossary-cold.md'), 'utf8')
  const firstHeading = glossaryColdMd.indexOf('\n## ')
  assert.ok(firstHeading > 0, 'glossary-cold.md has no `## ` heading — the header region cannot be scoped')
  const header = glossaryColdMd.slice(0, firstHeading)
  const BORN_COLD_CLAUSE =
    'A born-cold body is authored here first and has no pre-eviction text to match'
  assert.ok(
    header.includes(BORN_COLD_CLAUSE),
    `glossary-cold.md's header region lost the born-cold clause ${JSON.stringify(BORN_COLD_CLAUSE)} — ` +
      'the byte-identity claim is false for the born-cold bodies without it; restore the clause',
  )
  assert.match(
    header,
    /at\s+eviction\s+time/i,
    'the born-cold clause must sit beside, never replace, the "at eviction time" qualifier',
  )
})

// ---- Task 1 non-vacuity census (plan 2026-08-02-structural-test-nonvacuity) ----
//
// (D30) The dispatch-args doc-cascade sweep (spec §4.4) named FOUR live surfaces as the complete
// population carrying the stager's two args-embedding identifiers. Nothing mechanically held that
// count — the sweep was a hand-run grep — so a fifth surface could appear, or one of the four lose
// its occurrence, with every suite green. This row is that census, default-deny in BOTH directions
// (the recorded [[structural-test-blind-spot-narrowing-needs-negative-reference-and-default-deny-census]]
// class: a superset-only census ships exactly the blind spot it was written to close).
//
// SELF-EXCLUDING BY CONSTRUCTION: both identifiers are assembled from split fragments, so this file
// carries neither contiguously and can never appear in its own result set. That is not decoration —
// this suite WAS a hit until the Task 2.1 banner above was reworded in this same commit (#1241,
// #1163). For the same reason the expected paths below are plain path strings, and every comment and
// failure message here names the sweep descriptively and never quotes its alternation.
//
// PER-ALTERNATE, not merely the union: the two identifiers are NOT independently load-bearing at
// this base. The embedded-args identifier hits all five surfaces (the args preflight test joined
// the original four, #1775); the fallback-anchor identifier hits only the three that are neither
// SKILL.md nor that test (each cites the first and not the second). A union-only equality is therefore fully satisfiable by the first alternate alone, so a
// rotted second fragment would narrow this census SILENTLY. Split-fragment construction is what
// makes that fragment uniquely rot-prone: the literal is by design un-findable by the very sweep it
// implements, so no repo-wide grep can catch a typo in it either. The per-alternate sets are the
// only mechanical hold on it.
//
// Designed friction: this row intentionally REDs on legitimate growth. A sixth surface carrying
// either identifier is a correct change that must update the expected list in the SAME diff.
test('D30 — the dispatch-args identifier sweep hits exactly its five expected surfaces, per alternate and in union (#1241, #1163)', () => {
  // Split fragments — see the self-exclusion note above. Rotting either half of either token
  // REDs that alternate's own assert, which is the proof neither half is dead weight.
  const embeddingToken = 'EMBEDDED' + '_ARGS'
  const fallbackToken = 'ARGS' + '_FALLBACK_ANCHOR'

  // Repo-relative paths are built during the walk, so they are forward-slashed by construction
  // and need no separator normalization. Root anchored from HERE, never cwd (see the file header).
  const walk = (absDir, relPrefix) =>
    readdirSync(absDir, { withFileTypes: true }).flatMap((entry) => {
      const abs = join(absDir, entry.name)
      const rel = `${relPrefix}${entry.name}`
      if (entry.isDirectory()) return walk(abs, `${rel}/`)
      return entry.isFile() ? [[rel, abs]] : []
    })
  const files = walk(join(HERE, '..', '..', '..', 'skills'), 'skills/')
  assert.ok(files.length > 0, 'non-vacuity: the skills/ walk discovered no files at all')

  const hits = (token) =>
    files.filter(([, abs]) => readFileSync(abs, 'utf8').includes(token)).map(([rel]) => rel).sort()

  const EXPECTED_EMBEDDING_SURFACES = [
    'skills/war/SKILL.md',
    'skills/war/assets/assert-args-complete.test.mjs',
    'skills/war/assets/stage-workflow.mjs',
    'skills/war/assets/stage-workflow.test.mjs',
    'skills/war/assets/workflow-template.js',
  ]
  // The fallback-anchor identifier is a code-only export: SKILL.md's prose cites the embedding
  // identifier alone, and the args preflight's test (#1775, the staged-copy prose fixture) names
  // the embedding identifier alone, so this set is the embedding set minus those two.
  const EXPECTED_FALLBACK_SURFACES = EXPECTED_EMBEDDING_SURFACES.filter(
    (p) => p !== 'skills/war/SKILL.md' && p !== 'skills/war/assets/assert-args-complete.test.mjs',
  )

  const assertCensus = (label, actual, expected) => {
    const want = [...expected].sort()
    const missing = want.filter((p) => !actual.includes(p))
    const unexpected = actual.filter((p) => !want.includes(p))
    assert.deepEqual(
      actual,
      want,
      `${label}: the five-surface sweep census drifted — missing ${JSON.stringify(missing)}, ` +
        `unexpected ${JSON.stringify(unexpected)}. A new surface carrying the identifier is a ` +
        'correct change that must update this expected list in the SAME diff; a missing surface ' +
        'means the occurrence was dropped — restore it, or retire the entry deliberately. Never ' +
        'relax this census to make a drift pass',
    )
  }

  assertCensus('embedded-args identifier', hits(embeddingToken), EXPECTED_EMBEDDING_SURFACES)
  assertCensus('args fallback-anchor identifier', hits(fallbackToken), EXPECTED_FALLBACK_SURFACES)

  const union = files
    .filter(([, abs]) => {
      const src = readFileSync(abs, 'utf8')
      return src.includes(embeddingToken) || src.includes(fallbackToken)
    })
    .map(([rel]) => rel)
    .sort()
  assertCensus('union of both identifiers', union, EXPECTED_EMBEDDING_SURFACES)
})

// ---- Task 1.4 card↔script usage guard (plan 2026-08-02-war-engine-and-standing-doc-truth) ----

// (D9) The refiner card SHOWS an invocation of the submodule-mutation floor; the script PRINTS its
// own usage. Nothing held the two in agreement — the card shipped the declared-gitlink flag ahead
// of both positionals while the script's usage puts it last, so a refiner copying the card's shape
// verbatim would hand the script a flag where it expects its first positional (#1219). This row is
// that agreement, and it is a SHAPE agreement, never byte equality: the placeholder names differ
// by design (the card names the two branches by their WAR roles, the script by its own parameter
// names), so the shared invariant is the ORDER and the arity — two positionals, then the flag.
//
// Extraction is BY CONSTRUCT on both sides and deliberately NARROW on the card: the gitlink-bump
// sub-bullet, then the one backtick code span inside it that opens with the script token — never
// the whole bullet and never the whole file. That narrowing is load-bearing, not tidiness: the
// same bullet legitimately mentions the flag ahead of the positionals in PROSE twice (its
// "pass …" lead-in and its closing "refused even with …" parenthetical), and the neighbouring
// sub-bullet shows the sanctioned no-flag form, so a bullet-wide or file-wide order check would be
// literally false about the CORRECT file and would red on plan-mandated text.
//
// Patterns are FRAGMENT-BUILT from the basename const declared at the top of this file, and the
// negative reference below is interpolated rather than spelled: the retired defect is the script
// token immediately followed by the flag, so this row must never carry that byte-run contiguously
// in its source, comments or messages, or it becomes a hit for the very sweep that retired it
// ([[coupling-comment-restating-grep-pattern-bytes-self-matches-the-sweep]]).
const DECLARED_FLAG = '--declared'
// The shape of one invocation string: the placeholders standing ahead of the FIRST flag, and where
// the declared-gitlink flag sits relative to them. Shared by both surfaces AND by the negative
// reference, so a reader that stopped discriminating cannot green one surface silently.
const invocationShape = (text) => {
  const firstFlagAt = text.search(/--[a-z]/)
  const head = firstFlagAt < 0 ? text : text.slice(0, firstFlagAt)
  const leading = [...head.matchAll(/<[A-Za-z][A-Za-z0-9]*>/g)].map((m) => m[0])
  const declaredAt = text.indexOf(DECLARED_FLAG)
  const lastLeadingEnd = leading.length
    ? head.lastIndexOf(leading[leading.length - 1]) + leading[leading.length - 1].length
    : -1
  return {
    leading,
    declaredPresent: declaredAt >= 0,
    declaredTrails: leading.length > 0 && declaredAt > lastLeadingEnd,
  }
}
test("D9 — the refiner card's gitlink-bump invocation agrees in shape with the floor script's own usage line (#1219)", () => {
  const bullet = refinerCard.match(/^ *- For a \*\*gitlink-bump task\*\*[\s\S]*?(?=\n *- )/m)
  assert.ok(
    bullet,
    'could not locate the gitlink-bump sub-bullet in agents/war-refiner.md (its bolded task-type ' +
      'marker → the next sub-bullet) — the extraction construct rotted',
  )
  const shown = bullet[0].match(new RegExp('`(' + FLOOR_SCRIPT.replace(/\./g, '\\.') + '[^`]*)`'))
  assert.ok(
    shown,
    'the gitlink-bump sub-bullet no longer SHOWS a floor invocation in a code span — this row ' +
      'polices the shape the refiner is shown, so its disappearance is a contract change to ' +
      'adjudicate, never a pass',
  )
  const usage = floorScriptSrc.match(/usage: \$PROG([^"]*)"/)
  assert.ok(
    usage,
    "could not locate the floor script's own usage string — the extraction construct rotted",
  )

  const card = invocationShape(shown[1])
  const script = invocationShape(usage[1])

  // Arity is pinned once, on the card, and the script must AGREE with it — a drift on either
  // surface reds as the disagreement it is. Deltas are interpolated because a custom assertion
  // message suppresses node:assert's generated diff
  // ([[assert-deepequal-custom-message-suppresses-diff-interpolate-delta]]).
  assert.equal(
    card.leading.length,
    2,
    'the card must show exactly two positional placeholders ahead of the first flag; it shows ' +
      `${card.leading.length} (${JSON.stringify(card.leading)}). Extraction rotted, or the ` +
      "invocation's argument contract changed and this row must be re-adjudicated",
  )
  assert.equal(
    script.leading.length,
    card.leading.length,
    `card↔script arity disagreement: the card shows ${card.leading.length} positional ` +
      `placeholder(s) ${JSON.stringify(card.leading)} but the script's usage declares ` +
      `${script.leading.length} ${JSON.stringify(script.leading)} ahead of its first flag. The ` +
      'two surfaces describe ONE call; whichever moved must bring the other with it in the same diff',
  )
  for (const [label, shape] of [
    ['refiner card invocation', card],
    ['floor script usage line', script],
  ]) {
    assert.ok(
      shape.declaredPresent,
      `${label}: the declared-gitlink flag is absent. This row polices where that flag sits, so ` +
        'its removal is a contract change to adjudicate, never a pass',
    )
    assert.ok(
      shape.declaredTrails,
      `${label}: the declared-gitlink flag stands ahead of a positional argument. The script ` +
        'consumes its positionals by position, so a refiner copying this shape hands it a flag ' +
        'where the first argument belongs (#1219) — both surfaces put that flag last. Never ' +
        'relax this row to match a surface that drifted',
    )
  }

  // Both-ways proof (unwired, interpolated so this file never spells the retired byte-run): the
  // pre-#1219 card shape led with the flag. Read by the SAME shape reader it must fail both the
  // arity and the trailing facts — otherwise the reader stopped discriminating and every green
  // above is vacuous.
  const retired = invocationShape(`${FLOOR_SCRIPT} ${DECLARED_FLAG} <integrationBranch> <taskBranch>`)
  assert.equal(
    retired.leading.length,
    0,
    'the shape reader no longer discriminates: it counted ' +
      `${retired.leading.length} positional placeholder(s) ahead of the first flag in the retired ` +
      'flag-first shape, which by construction has none. Tighten the reader, never relax this proof',
  )
  assert.equal(
    retired.declaredTrails,
    false,
    'the shape reader no longer discriminates: it read the retired flag-first shape as ' +
      'flag-trailing. Tighten the reader, never relax this proof',
  )
})

// ---- Task 1.1 done-when intake guard (plan 2026-08-05-precision-chain-and-loop-breaker) ----

// (D31) The Decompose step's done-when intake sub-bullet — the authoring contract's done-when law
// (ADR 0044) made mechanical on the /war side (plan 2026-08-05-precision-chain-and-loop-breaker,
// Task 1.1; red-team F8 converted End state 1's judge tag into this row, so the guard rides its
// fact's own task). Four clauses are load-bearing and easy to lose in a reword — (a) and (b) from
// Task 1.1, (c) and (d) added by the #1332 intake landing and pinned by the keys below:
//   (a) the FULL-BULLET parse — soft-wrapped physical lines joined with single spaces until the
//       next `- ` bullet or a blank line. The authoring template wraps its bullets, so a
//       first-line-only parse truncates the staged command mid-token and the truncated command
//       later red-fails as a spurious done-unmet at merge;
//   (b) the intake-defect rule — a `requiresTest: true` task without a `Done when:` command:
//       interactive runs surface it at the approval gate; under --afk the Lead refuses
//       dispatch; the Lead never invents an acceptance command. The SKILL.md
//       `Legacy arm (checked first)` clause gates the rule — a plan with no `Done when:`
//       bullets anywhere stages unchanged and the intake-defect rule does not fire;
//   (c) the VALUE boundary (#1332) — the staged command is the text AFTER the `Done when:` key,
//       never the key itself, so a parse that keeps the label stages an unrunnable command;
//   (d) the BACKTICK-STRIPPING boundary (#1332) — backticks are markup and are stripped, so the
//       staged command is the code span's text, never a string carrying backtick characters.
// Also pinned: the template's no-command arm (`None — <basis>`) stages `doneWhen: null` — without
// that arm the intake would stage the literal "None — <basis>" prose as an executable command —
// and the legacy arm (no `Done when:` bullets anywhere ⇒ stages unchanged, byte-identical
// downstream prompts). Extraction is BY CONSTRUCT and SECTION-ANCHORED (D22's region idiom): the
// `## Decompose + approve` region (heading → next `## ` heading) is extracted first — so the
// sub-bullet relocating out of the Decompose gate, where the Lead's procedure would no longer
// carry the intake step, reds the region filter instead of greening on a whole-file hit — and
// within it SKILL.md keeps one step/sub-bullet per physical line, so the row takes the single
// line carrying the `**Done-when intake` bold lead-in (uniqueness asserted): the sub-bullet
// itself carries `Done when:` multiple times, and the token is free to recur in future steps'
// prose — the lead-in line is the stable construct. Keys are token-anchored
// `\s+`-tolerant forms, never sentence bytes — sanctioned rewording latitude must not false-red;
// correct a key to the new truth, never drop it to make a reword pass.
//
// The two intake-defect ROUTING arms are PAIRED keys, never presence-anywhere
// (#1040, D18's in-file precedent;
// [[multi-token-presence-loop-needs-paired-first-following-match-to-catch-a-swap]]): independent
// presence keys over the same bullet green a reword with the two behaviors SWAPPED ("interactive
// runs refuse dispatch; under `--afk` surface it at the approval gate") — an inversion of the
// exact routing the plan slice names, and an --afk approval gate does not exist. Each key binds
// its trigger token to its own arm's behavior through a bounded NEGATED-SCAN gap that refuses to
// cross the other arm's trigger token, and the interactive trigger is anchored to its live token
// form (`interactive runs`, never bare `interactive`) — a bare trigger with the negated gap
// alone re-matches a collided reword at a second `interactive` token occurrence
// ("interactive-style", #1375). Two inverted-routing shapes are provably rejected by the
// negative references below: the arms-SWAPPED reword (each behavior keeping its own aside, only
// the routing inverted) and the arms-COLLIDED reword (#1375's shape — the `--afk` arm routed
// through an interactive-style review to the approval gate while interactive runs get the
// refusal, the other arm's trigger token sitting inside one key's gap). Shared by the live row
// and both negative references below — the uses must never drift apart.
// EVERY fragment now has a both-ways proof — the residual this comment once recorded is CLOSED
// (#1521/#1689). The AFK key's negated gap is proven by the COLLIDED reference (deleting
// `(?!interactive)` reds it — the measured `--afk` → `refuses dispatch` gap is 111 chars, inside
// the {0,120} bound), and the interactive key's LIVE-TOKEN ANCHOR is proven by the same reference
// (deleting `\s+runs` reds it at the `interactive-style` token). The interactive key's `(?!--afk)`
// gap needed a THIRD reference, because neither of the first two can reach it: SWAPPED's
// `interactive runs` → `approval gate` distance is 165 chars, already over the {0,80} bound, and
// COLLIDED carries no `approval gate` after its `interactive runs` token. D31_ARMS_AFK_IN_GAP
// below is that reference — `interactive runs` … `--afk` … `approval gate` with a measured 53-char
// gap, well inside the bound — so deleting `(?!--afk)` greens a reference asserted red and the row
// reds. Measured by scratch deletion at this task's base, not assumed; re-measure the gap after
// ANY reword of that reference.
const D31_INTERACTIVE_ARM = /interactive\s+runs(?:(?!--afk)[\s\S]){0,80}approval\s+gate/i
const D31_AFK_ARM = /--afk(?:(?!interactive)[\s\S]){0,120}refuses\s+dispatch/i
// Unwired negative reference (both-ways proof, zero fixture files — D22/D9's idiom): a
// hand-written copy of the intake-defect prose with the two routing arms swapped, each behavior
// keeping its own aside so BOTH discriminating tokens (`refuses dispatch`, `approval gate`)
// stay present and only the routing inverts. Both paired keys must red on it: the interactive
// key's bounded gap cannot reach across the transplanted refusal clause, and no dispatch
// refusal follows `--afk` at all. SKILL.md itself is never edited to prove a guard.
const D31_ARMS_SWAPPED =
  'A `requiresTest: true` task without a `Done when:` command is an **intake defect**: on ' +
  'interactive runs the Lead **refuses dispatch** (a hard stop — no teammate launches, and the ' +
  'Lead never invents an acceptance command); under `--afk` it **surfaces the defect at the ' +
  'approval gate** (the operator supplies the command or re-rules `requiresTest`).'
// Second unwired negative reference — the arms-COLLIDED reword (#1375): inverted routing hidden
// by a cross-key token collision, the other arm's trigger token placed INSIDE one key's gap. The
// `--afk` arm rides an "interactive-style" review to the approval gate while interactive runs
// get the refusal. The untightened keys both matched this shape (the interactive key at the
// "interactive-style" token occurrence, the afk key scanning straight across it) — the fixture
// and the tightened keys land together. Both tightened keys must red on it: `interactive-style`
// is not the live `interactive runs` trigger form, and the afk key's negated gap refuses to
// cross the `interactive` token. SKILL.md itself is never edited to prove a guard.
const D31_ARMS_COLLIDED =
  'A `requiresTest: true` task without a `Done when:` command is an **intake defect**: under ' +
  '`--afk` it rides an interactive-style review to the **approval gate**; interactive runs get ' +
  'the refusal — the Lead **refuses dispatch** and never invents an acceptance command.'
// Third unwired negative reference (#1521/#1689) — the AFK-IN-GAP reword: interactive runs are
// routed to the approval gate (the inverted routing), and the `--afk` token sits INSIDE the
// interactive key's gap, 53 chars from `interactive runs` to `approval gate` — inside the {0,80}
// bound, so the key without `(?!--afk)` matches. This is the ONLY reference that exercises that
// fragment: the SWAPPED gap is 165 chars (over the bound) and COLLIDED has no `approval gate`
// after its interactive token. Both keys must red on it — the interactive key at the negated gap,
// the afk key because no `refuses dispatch` follows `--afk` at all. SKILL.md itself is never
// edited to prove a guard.
const D31_ARMS_AFK_IN_GAP =
  'A `requiresTest: true` task without a `Done when:` command is an **intake defect**: on ' +
  'interactive runs the Lead defers to `--afk` and surfaces it at the **approval gate**; the ' +
  '`--afk` path instead stages the task unchanged.'
test('D31 — SKILL.md Decompose done-when intake keeps the full-bullet parse clause and the requiresTest-without-Done-when intake-defect rule (F8, Task 1.1)', () => {
  const decompose = skillMd.match(/^## Decompose \+ approve[\s\S]*?(?=\n## )/m)
  assert.ok(
    decompose,
    'could not locate the `## Decompose + approve` region in SKILL.md (heading → next `## ` ' +
      'heading) — the D31 extraction construct rotted',
  )
  const leadIns = decompose[0].split('\n').filter((l) => l.includes('**Done-when intake'))
  assert.equal(
    leadIns.length,
    1,
    'expected exactly one `**Done-when intake` lead-in line in the Decompose + approve region, ' +
      `found ${leadIns.length} — the extraction construct rotted (sub-bullet moved out of the ` +
      'Decompose gate, duplicated, split across lines, or the lead-in was reworded)',
  )
  const b = norm(leadIns[0])
  for (const [key, why] of [
    // the staged field, alongside the sibling per-task fields
    [/tasks\[\]\.doneWhen/, 'the staged per-task field name tasks[].doneWhen'],
    [/string\s*\|\s*null/i, 'the doneWhen string|null typing'],
    [/`requiresTest`\s*\/\s*`deps`/, 'the alongside-requiresTest/deps staging clause'],
    // (a) the full-bullet parse clause
    [/full\s+bullet\s+content/i, 'the FULL-bullet parse declaration'],
    [/joined\s+with\s+single\s+spaces/i, 'the soft-wrap single-space join'],
    [/next\s+`- `\s+bullet\s+or\s+a\s+blank\s+line/i, 'the parse terminator — next `- ` bullet or a blank line'],
    [/first-line-only\s+parse/i, 'the first-line-only-parse hazard naming'],
    [/spurious\s+`?done-unmet`?/i, 'the spurious done-unmet consequence'],
    // the no-command arm stages null, never an executable "None — <basis>" string
    [/None — <basis>/, "the template's no-command arm literal"],
    [/doneWhen:\s*null`?,?\s+exactly\s+like\s+an\s+absent\s+bullet/i, 'the None-stages-null equivalence'],
    // (b) the intake-defect rule — the two routing arms PAIRED, never presence-anywhere (#1040)
    [/requiresTest:\s*true`?\s+task\s+without/i, 'the requiresTest-true-without-Done-when trigger'],
    [/intake\s+defect/i, 'the intake-defect naming'],
    [D31_INTERACTIVE_ARM, 'the interactive arm routes to the approval gate'],
    [D31_AFK_ARM, 'the --afk arm routes to dispatch refusal'],
    [/never\s+invents\s+an\s+acceptance\s+command/i, 'the Lead-never-invents floor'],
    // the legacy arm
    [/bullets\s+anywhere\s+stages\s+unchanged/i, 'the legacy no-bullets-anywhere unchanged arm'],
    [/byte-identical/i, 'the legacy byte-identity consequence'],
    // the value boundary — the staged command is the bullet's value, never the key (#1332)
    [
      /text\s+AFTER\s+the\s+`?Done when:`?\s+key/i,
      'the value-boundary clause — the text AFTER the `Done when:` key, never the key itself',
    ],
    // the backtick-stripping boundary — the command is the code-span text, markup stripped;
    // this key lands in the same commit as its SKILL.md clause (#1332)
    [
      /backticks\s+are\s+markup,\s+stripped/i,
      'the backtick-stripping clause — the command is the code-span text, backticks stripped',
    ],
    // legacy precedence — the legacy arm gates the intake-defect rule off (#1332)
    [
      /intake-defect\s+rule\s+does\s+not\s+fire/i,
      'the legacy-precedence clause — the intake-defect rule does not fire on a legacy plan',
    ],
  ]) {
    assert.match(
      b,
      key,
      `the done-when intake sub-bullet must keep ${why} (key ${key}) — correct this row to a ` +
        'sanctioned rewording, never drop the clause to make a reword pass',
    )
  }
  // Both-ways proof: the paired arm keys must REJECT both inverted-routing shapes — without
  // this, a key that silently stopped discriminating (a widened gap, a dropped trigger token, a
  // de-anchored trigger) would still read green above.
  for (const [negName, negative] of [
    ['arms-swapped', D31_ARMS_SWAPPED],
    ['arms-collided (#1375)', D31_ARMS_COLLIDED],
    ['afk-in-gap (#1521/#1689)', D31_ARMS_AFK_IN_GAP],
  ]) {
    for (const [key, why] of [
      [
        D31_INTERACTIVE_ARM,
        'a bullet not routing interactive runs to the approval gate satisfies it',
      ],
      [D31_AFK_ARM, 'a bullet not routing the --afk arm to dispatch refusal satisfies it'],
    ]) {
      assert.doesNotMatch(
        norm(negative),
        key,
        `the D31 paired arm key ${key} matched the ${negName} negative reference: ${why}. ` +
          'Tighten the key, never relax the negative reference to make this pass',
      )
    }
  }
})

// Source-derivable absorb eligibility (realized-absorb-rate Task 3.3; ADR 0013's 2026-08-20
// amendment; re-anchored to the eviction destination by ask-disposition Task 1.1 in the same
// commit as the eviction). The evicted `disposition:'absorb'` block — now in
// skills/war/references/disposition-eligibility.md — carries the clarification that a
// doc fact deterministically re-derivable from a machine-readable in-repo source is mechanical
// regardless of value count, with "single-file" read on the fix's WRITE FOOTPRINT (the doc), not
// the source it reads from. Presence-guarded by a stable mid-sentence token so a rewrite
// that drops the clarification reds here — correct this row to a sanctioned rewording, never
// delete it to make a reword pass.
test('disposition-eligibility.md absorb block carries the source-derivable eligibility clarification (write-footprint token)', () => {
  const block = eligibilityRef.match(/`disposition:'absorb'`[\s\S]*?(?=\n\n|\n- )/)
  assert.ok(block, "could not locate the `disposition:'absorb'` block in skills/war/references/disposition-eligibility.md")
  assert.match(
    norm(block[0]),
    /write footprint/i,
    'the absorb block must keep the source-derivable eligibility clarification (stable token ' +
      '"write footprint" — the single-file test reads on the doc being corrected, not the ' +
      'machine-readable source it derives from)',
  )
})

// (D34) RETIRED D4/D5 CONNECTIVES (#1498) — the glossary (then CONTEXT.md, now GLOSSARY.md) was the third live surface of the two
// authoring laws the war-strategy convergence retired the old wording of: the D4 issue-derived
// source-form clause (the retired claims/source-form phrasing → "issue-derived facts use …") and
// the D5 done-when connective (the retired elsewhere-connective → "permitted (not required) on
// any other task; otherwise"). (Retired forms paraphrased rather than quoted here, per D9's and
// D29's precedent: a comment restating retired wording is what false-reds a later retirement
// sweep.) Both directions are committed assertions, per the
// recorded [[old-absent-gate-half-relies-on-unrecorded-hand-grep-fails-silently]] lesson: the
// NEW-present half is extracted BY CONSTRUCT from the owning glossary entry (D19/D26's idiom), and
// the OLD-absent half sweeps the CONTEXT.md router (#2636), the converged surfaces (GLOSSARY.md + the canonical
// war-strategy SKILL.md and plan-interview.md homes) and ADR 0044's body, so a revert on any one reds. Keys are `\s+`-wrapped so the retired literal
// never appears contiguously in this file and a wrapped line still matches (D18's idiom).
// ADR 0044's body (records removed) is a living home too: ADR 0063 exempts
// no ADR from an absence guard, so its item 4 carries the converged connectives and joins the sweep.
// Deliberately OUT of the OLD-absent sweep: skills/war-machine/SKILL.md's conversion directive, and
// skills/survey-corps/SKILL.md's already-converged "carries" phrasing — per #1498's own survey.
test('D34 — GLOSSARY.md carries the converged D4/D5 connectives; the retired forms are absent on the converged surfaces, the router and ADR 0044 (#1498)', () => {
  // NEW-present, by construct: the **Evidence tag** entry carries the converged D4 clause.
  const evTag = glossaryMd.match(/^\*\*Evidence tag\*\*:[\s\S]*?(?=\n\*\*[^\n*]+\*\*:|\n### )/m)
  assert.ok(evTag, 'could not locate the `**Evidence tag**:` glossary entry in GLOSSARY.md')
  assert.match(
    norm(evTag[0]),
    /issue-derived\s+facts\s+use\s+`?\(verified:\s+issue\s+#N/i,
    'the GLOSSARY.md **Evidence tag** entry must carry the converged D4 clause ' +
      '("issue-derived facts use `(verified: issue #N (<date>))`") — correct this row to a ' +
      'sanctioned rewording, never revert to the retired connective',
  )
  // NEW-present, by construct: the **Done-when** entry carries the converged D5 connective.
  const doneWhen = glossaryMd.match(/^\*\*Done-when\*\*:[\s\S]*?(?=\n\*\*[^\n*]+\*\*:|\n### )/m)
  assert.ok(doneWhen, 'could not locate the `**Done-when**:` glossary entry in GLOSSARY.md')
  assert.match(
    norm(doneWhen[0]),
    /permitted\s+\(not\s+required\)\s+on\s+any\s+other\s+task;\s+otherwise/i,
    'the GLOSSARY.md **Done-when** entry must carry the converged D5 connective ' +
      '("permitted (not required) on any other task; otherwise `None — <basis>`")',
  )
  // NEW-present, ADR 0044 Decision item 4: the living ADR states both converged connectives.
  assert.ok(adr0044Body.length < adr0044.length, 'ADR 0044: the record sections were not removed — the body cannot be scoped (fail closed)')
  assert.ok(adr0044Body.length > 2000, 'ADR 0044: the body (records removed) did not extract (non-vacuity guard)')
  assert.ok(!/decision\s+records\s+are\s+excluded/i.test(norm(adr0044Body)),
    'ADR 0044 must not exempt decision records from the guard (ADR 0063 Decision 9 retired that premise)')
  assert.match(norm(adr0044Body), /issue-derived\s+facts\s+use\s+`?\(verified:\s+issue\s+#N/i,
    'ADR 0044 Decision item 4 must carry the converged D4 clause ("issue-derived facts use `(verified: issue #N (<date>))`")')
  assert.match(norm(adr0044Body), /permitted\s+\(not\s+required\)\s+on\s+any\s+other\s+task;\s+otherwise/i,
    'ADR 0044 Decision item 4 must carry the converged D5 connective ("permitted (not required) on any other task; otherwise")')
  // OLD-absent, the converged surfaces, ADR 0044's body and the router — the committed half of the both-directions gate.
  for (const [name, text] of [
    ['GLOSSARY.md', glossaryMd],
    ['CONTEXT.md', routerMd],
    ['skills/war-strategy/SKILL.md', warStrategySkillMd],
    ['skills/war-strategy/references/plan-interview.md', planInterviewMd],
    ['docs/adr/0044 body', adr0044Body],
  ]) {
    assert.doesNotMatch(
      norm(text),
      /issue-derived\s+claims\s+use\s+the\s+source\s+form/i,
      `${name} still carries the retired D4 connective ("issue-derived claims use the source ` +
        'form") — the converged wording is "issue-derived facts use `(verified: …)`" (#1498)',
    )
    assert.doesNotMatch(
      norm(text),
      /permitted\s+\(not\s+required\)\s+elsewhere\s+—\s+otherwise/i,
      `${name} still carries the retired D5 connective ("permitted (not required) elsewhere — ` +
        'otherwise") — the converged wording is "on any other task; otherwise" (#1498)',
    )
  }
})

// (D35) TOUCHED-DOC ACCURACY DUTY MIRROR (#1603) — the GLOSSARY.md **Touched-doc accuracy duty**
// glossary entry restates doctrine whose canonical operative home is `/war-strategy` §3 authoring
// rule 8 (with ADR 0025's touched-doc scope section, its 2026-08-19 Decision-log line, as the
// decision record). The entry landed with
// zero mechanical coverage — this row is the same-commit-family guard the file's own D26/D29
// precedent mandates (ADR 0025: a new mirror ships its drift guard). Extraction is BY CONSTRUCT
// on both surfaces — the bolded glossary term → next bolded term or `###` heading, and rule 8's
// numbered bullet → the next numbered rule or `##` heading — never a whole-file scan, because
// war-strategy/SKILL.md repeats this row's tokens OUTSIDE rule 8: at this task's base it carries
// three `de-mirror` hits and four `plan defect` hits, one and two of them outside rule 8 (a
// dated count snapshot), so a whole-file key would green with rule 8 itself deleted. It also
// carries two `explicitly defer` hits, both inside rule 8 itself — included for the full
// token-count picture, not as evidence of outside-rule-8 repetition. (The trichotomy's two
// OTHER homes — docs/adr/0025 and skills/war/references/touched-doc-accuracy.md — are not read by
// this row at all, and no End state of the source plan pins their tokens; the earlier "End states
// 3/10 pin elsewhere" citation was wrong on both counts: End state 3 pins the CANONICAL rule 8
// tokens through war-strategy-structure.test.sh, End state 10 pins the ADR 0044 amendment, and
// End state 7 is this row's own.) Keys are token-anchored `\s+`-wrapped forms, never sentence bytes —
// sanctioned rewording latitude on either surface must not false-red; a one-sided edit reds.
test('D35 — GLOSSARY.md **Touched-doc accuracy duty** entry mirrors war-strategy rule 8 on both surfaces (#1603)', () => {
  const entry = glossaryMd.match(
    /^\*\*Touched-doc accuracy duty\*\*:[\s\S]*?(?=\n\*\*[^\n*]+\*\*:|\n### )/m,
  )
  assert.ok(
    entry,
    'could not locate the `**Touched-doc accuracy duty**:` glossary entry in GLOSSARY.md ' +
      '(bolded term → next bolded term or `###` heading) — the extraction construct rotted',
  )
  assert.match(
    norm(entry[0]),
    /_Avoid_/,
    'the extracted **Touched-doc accuracy duty** entry must span its `_Avoid_` line — ' +
      'extraction truncated',
  )
  const rule8 = warStrategySkillMd.match(/^8\. \*\*Touched-doc fact[\s\S]*?(?=\n\d+\. \*\*|\n## )/m)
  assert.ok(
    rule8,
    'could not locate §3 authoring rule 8 (`8. **Touched-doc fact`) in ' +
      'skills/war-strategy/SKILL.md — the canonical home rotted; re-anchor BOTH surfaces together',
  )
  for (const [key, what] of [
    [/machine-readable\s+in-repo\s+source/i, 'the machine-readable-source scope clause'],
    [/never\s+prose\s+claims\s+generally/i, 'the never-prose-claims-generally scope limit'],
    [/de-mirror/i, 'the de-mirror arm of the trichotomy'],
    [/explicitly\s+defer/i, 'the explicitly-defer arm of the trichotomy'],
    [/plan\s+defect/i, 'the silent-restatement-is-a-plan-defect consequence'],
    [/touched-doc-accuracy\.md/, 'the pointer to the reference text'],
    [/2026-08-19/, "the ADR 0025 amendment date (the doctrine's decision record)"],
  ]) {
    for (const [surface, text] of [
      ['GLOSSARY.md **Touched-doc accuracy duty** entry (mirror)', norm(entry[0])],
      ['war-strategy SKILL.md rule 8 (canonical home)', norm(rule8[0])],
    ]) {
      assert.match(
        text,
        key,
        `${surface} must carry ${what} (ADR 0025 mirror registry, #1603). Correct this row to ` +
          'a sanctioned rewording, never drop the clause on one surface to make it pass',
      )
    }
  }
})

// (D36) THE EIGHT AUTHORING-SIDE-VERIFICATION GLOSSARY TERMS (plan 2026-08-24, Task 2.3) — each
// new glossary entry (now in GLOSSARY.md) restates doctrine whose canonical home is a war-strategy authoring
// surface (the interview doctrine, the strategy-verifier charter, or SKILL.md §2) — except the
// Evidence-artifacts-duty row, whose normative homes are the FILING surfaces and are bound here
// for the first time (#1652/#1676): ADR 0044's `### Evidence-duty home` section (the decision
// record), `/survey-corps` Step 0.3's issue template, and the clustered filing prompt's emission
// clause in `workflow-template.js`. That row shipped bound to the CONSUMPTION surface
// (plan-interview.md) with ONE generic section-name key, because its three normative homes landed
// a phase after the row — the recorded
// [[guard-duty-authored-in-an-earlier-phase-cannot-bind-a-normative-home-landing-in-a-later-phase]]
// lesson is this row's own history. The re-bind is what makes a deletion at any home red here.
// Per the recorded [[context-md-doctrine-mirror-can-land-without-a-skill-doc-contracts-drift-guard-row]]
// lesson a glossary mirror is guarded ONLY when its row is authored deliberately — these are
// those rows.
//
// Extraction is BY CONSTRUCT on BOTH sides (#1683 — D35's idiom; the canonical side was a
// whole-file scan until this task). Glossary side: the bolded term escaped, colon not required
// after the bold marker — exactly ONE of the eight headers carries a parenthesized token before
// its colon (`**Ratified-pin ledger** (`PIN-<n>`):`), a dated count measured at this task's base;
// the retired "two headers" claim was a miscount (#1653) — and every entry must span its own
// `_Avoid_` line (non-vacuity). Canonical side: each home names the SECTION, NUMBERED STEP or
// PROMPT LINE that owns the doctrine, and the extracted span is asserted strictly shorter than its
// file, so a construct regex that silently degrades into a whole-file match reds instead of
// greening a deleted clause.
//
// Keys are token-anchored `\s+`-wrapped `/…/i` forms. A key is MIRRORED by default — asserted on
// the glossary entry AND on its canonical span, so a one-sided edit reds. A key listed under
// `canonicalOnly` states procedure the glossary deliberately summarizes away (the glossary defines
// the term; the filing surfaces carry the steps) and is asserted on the canonical span alone —
// never dropped from that side to make a reword pass.
const D36_ROWS = [
  [
    'Run-history recon lane',
    [
      {
        name: 'references/plan-interview.md (Stage 0 — silent recon)',
        text: planInterviewMd,
        construct: /\*\*Stage 0 — silent recon\.\*\*[\s\S]*?(?=\n\*\*Stage 1)/,
        keys: [
          [/run\s+manifests/i, 'the run-manifests corpus class'],
          [/epic\s+phase\s+reports/i, 'the epic-phase-reports corpus class'],
          [/war-followup\s+corpus/i, 'the war-followup corpus class'],
          [/Evidence\s+artifacts[`*_]{0,4}\s+section/i, 'the issue-linked evidence-artifacts read'],
          [/fail-open/i, 'the fail-open posture'],
        ],
      },
    ],
  ],
  [
    'Strategy-verifier seat',
    [
      {
        // The charter's doctrine span — arming principle → refute charter → refute-flow bounds →
        // degraded modes, terminated at `## WAIVE semantics` (the WAIVE channel row's own home
        // below). The worked example and the leak-shape section sit outside it deliberately.
        name: 'references/strategy-verifier.md (arming principle → degraded modes)',
        text: verifierCharterMd,
        construct: /## The arming principle and its four arms[\s\S]*?(?=\n## WAIVE semantics)/,
        keys: [
          [/wrong\s+branch\s+surfaces\s+only\s+at\s+run\s+time/i, 'the arming principle sentence'],
          [/caught\s+by:/i, 'the `caught by:` half of the output contract'],
          [/NOTHING/, 'the `caught by: NOTHING` legal answer'],
          [/re-arms?\s+once/i, 'the amend-and-re-arm-once refute bound'],
          [/live\s+fork/i, 'the unresolved-refute = live-fork terminal'],
          [/corpus-empty/, 'the corpus-empty degraded stamp'],
          [/corpus-partial/, 'the corpus-partial degraded stamp'],
          [/unavailable/i, 'the unavailable degraded stamp'],
        ],
      },
    ],
  ],
  [
    'Ratified-pin ledger',
    [
      {
        name: 'references/plan-interview.md (## The ratified-pin ledger + the WAIVE channel)',
        text: planInterviewMd,
        construct: /## The ratified-pin ledger \+ the WAIVE channel[\s\S]*?(?=\n## )/,
        keys: [
          [
            /lands\s+in\s+the\s+artifact,\s+not\s+the\s+transcript/i,
            'the artifact-borne-state principle sentence (verbatim on both surfaces)',
          ],
          [/digits-only/i, 'the digits-only token grammar'],
          [/right-delimited/i, 'the right-delimited match rule'],
          [/letter\s+suffixes/i, 'the no-letter-suffixes rule'],
          [/landing-class\s+cell/i, 'the per-pin landing-class cell'],
          [/single-class\s+cell\s+covers\s+all\s+row\s+pins/i, 'the single-class-cell coverage rule'],
          [/enumerate-aloud/i, "gate 1's enumerate-aloud hard half of the inseparable pair"],
        ],
      },
    ],
  ],
  [
    'WAIVE channel',
    [
      {
        name: 'references/strategy-verifier.md (## WAIVE semantics)',
        text: verifierCharterMd,
        construct: /## WAIVE semantics \(the skip channel\)[\s\S]*?(?=\n## )/,
        keys: [
          [/operator\s+utterances/i, 'the skips-are-operator-utterances rule'],
          [/fired\s+arm/i, 'the fired-arming-arm row field'],
          [/armed-by-rule\s+unwaived/i, 'the AFK armed-by-rule-unwaived statement'],
          [/defect/i, 'the WAIVE-row-in-an-AFK-plan-is-a-defect consequence'],
          [/waive-rate-per-arm/i, 'the /war-review telemetry consumer'],
        ],
      },
    ],
  ],
  [
    // The re-bind (#1652/#1676): three normative homes, one row. The consumption surface
    // (plan-interview.md) is NOT read here — it is the **Run-history recon lane** row's home, and
    // binding the filing-side duty to it is what left the duty guarded by a single generic key.
    'Evidence-artifacts duty',
    [
      {
        name: 'docs/adr/0044 (### Evidence-duty home)',
        text: adr0044,
        construct: /### Evidence-duty home[\s\S]*?(?=\n#{2,3} )/,
        keys: [
          [/Evidence\s+artifacts[`*_]{0,4}\s+section/i, 'the `## Evidence artifacts` section name'],
          [/survey-corps/, 'the /survey-corps issue-template home'],
          [/clustered\s+filing\s+prompt/i, "the /war clustered filing prompt's emission home"],
          // The ADR side reads "the ADR records the decision" since the ADR 0063 fold; the glossary
          // mirror's "the ADR 0044 amendment records the decision" is a legacy dated citation (D27).
          [/(ADR|amendment)\s+records\s+the\s+decision/i, 'the ADR-records-the-decision division of labour'],
        ],
        canonicalOnly: [
          [
            /normative\s+where\s+their\s+authors\s+actually\s+work/i,
            'the evidence-duty-home rule (an ADR-only duty is invisible to every producer it binds)',
          ],
        ],
      },
      {
        name: 'skills/survey-corps/SKILL.md (Step 0.3 item 3 — Draft the issue)',
        text: surveyCorpsSkillMd,
        construct: /^3\. \*\*Draft the issue\.\*\*[\s\S]*?(?=\n\d+\. \*\*|\n## )/m,
        keys: [
          [/Evidence\s+artifacts[`*_]{0,4}\s+section/i, 'the required `## Evidence artifacts` section'],
          [/named\s+gap/i, 'the consumed-issue-without-the-section named gap'],
          [/never\s+a\s+blocker/i, 'the never-a-blocker consequence of that gap'],
        ],
        canonicalOnly: [
          [/never\s+empty/i, 'the never-empty rule (no readable evidence means the draft says why)'],
        ],
      },
      {
        // A one-line construct (D31's lead-in idiom): the emission clause is one `pt` template
        // line inside the file-followups dispatch, and the span assert below proves the extraction
        // narrowed to it rather than reading the whole engine template.
        name: 'skills/war/assets/workflow-template.js (clustered filing prompt — emission clause)',
        text: workflowTemplateSrc,
        construct: /^\s*\+ pt`EACH filed issue's body additionally ends with[^\n]*$/m,
        keys: [
          [/Evidence\s+artifacts[`*_\\]{0,4}\s+section/i, 'the `## Evidence artifacts` section name'],
        ],
        canonicalOnly: [
          [
            /ends\s+with\s+an\s+[\\`]{0,2}##\s+Evidence\s+artifacts/i,
            'the ends-with-the-section mandate on each filed issue body',
          ],
          [
            /copied\s+verbatim\s+from\s+the\s+candidate\s+rows/i,
            'the values-copied-verbatim rule (the filing agent never reconstructs evidence)',
          ],
        ],
      },
    ],
  ],
  [
    'Evidence consumed block',
    [
      {
        name: 'references/plan-interview.md (Stage 0 lane 2 — the run-history recon lane bullet)',
        text: planInterviewMd,
        construct: /^2\. \*\*The run-history recon lane\*\*[\s\S]*?(?=\n\d+\. \*\*|\n\n)/m,
        keys: [
          [/one\s+row\s+per\s+linked\s+artifact/i, 'the one-row-per-artifact form'],
          [/unread-with-reason/i, 'the read-or-unread-with-reason arm'],
          [/never\s+a\s+new\s+required\s+H2/i, 'the never-a-new-required-H2 law'],
        ],
      },
    ],
  ],
  [
    'Omittability probe',
    [
      {
        name: 'references/plan-interview.md (Stage 1 falsifier list — the omittability-probe bullet)',
        text: planInterviewMd,
        construct: /^- \*\*the omittability probe\*\*[\s\S]*?(?=\n- \*\*|\n\n)/m,
        keys: [
          [/omit\s+it\s+silently/i, 'the could-the-run-omit-it-silently question'],
          [/no\s+check\s+at\s+all/i, 'the outcome-with-no-check-at-all contrast'],
          [/delete-the-feature/i, "the delete-the-feature probe (the probe's dual)"],
        ],
      },
    ],
  ],
  [
    'Oracle duality',
    [
      {
        name: 'skills/war-strategy/SKILL.md §2 (the oracle-duality bullet)',
        text: warStrategySkillMd,
        construct: /^- \*\*Oracle duality \(#1628\):\*\*[\s\S]*?(?=\n- \*\*|\n## )/m,
        keys: [
          [/decisive\s+printed\s+token/i, 'the decisive-printed-token requirement'],
          [/exit\s+status/i, 'the in-addition-to-exit-status clause'],
          [/single-signal-oracle/i, "the advisory lint's single-signal-oracle rule name"],
        ],
      },
    ],
  ],
]
test('D36 — the eight authoring-side-verification GLOSSARY.md glossary terms mirror their canonical war-strategy surfaces', () => {
  for (const [term, canonicals] of D36_ROWS) {
    const t = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const block = glossaryMd.match(
      new RegExp(`^\\*\\*${t}\\*\\*[\\s\\S]*?(?=\\n\\*\\*[^\\n*]+\\*\\*|\\n### )`, 'm'),
    )
    assert.ok(
      block,
      `could not locate the \`**${term}**\` glossary entry in GLOSSARY.md (bolded term → next ` +
        'bolded term or `###` heading) — the extraction construct rotted',
    )
    assert.match(
      norm(block[0]),
      /_Avoid_/,
      `the extracted **${term}** entry must span its \`_Avoid_\` line — extraction truncated`,
    )
    const mirror = norm(block[0])
    for (const { name, text, construct, keys, canonicalOnly = [] } of canonicals) {
      const span = text.match(construct)
      assert.ok(
        span,
        `could not locate the canonical construct for **${term}** in ${name} ` +
          `(${construct}) — the extraction construct rotted; re-anchor BOTH surfaces together`,
      )
      // Non-vacuity of the narrowing itself (#1683): a construct that matched the whole file would
      // reinstate the whole-file scan this row replaced, silently.
      assert.ok(
        span[0].length > 0 && span[0].length < text.length,
        `the canonical construct for **${term}** in ${name} extracted the whole file (or nothing) ` +
          '— the span must be a proper construct, never a whole-file scan',
      )
      const canonical = norm(span[0])
      for (const [key, what] of keys) {
        for (const [surface, textUnderTest] of [
          [`GLOSSARY.md **${term}** entry (mirror)`, mirror],
          [`${name} (canonical home)`, canonical],
        ]) {
          assert.match(
            textUnderTest,
            key,
            `${surface} must carry ${what} (ADR 0025 mirror registry). Correct this row to a ` +
              'sanctioned rewording, never drop the clause on one surface to make it pass',
          )
        }
      }
      for (const [key, what] of canonicalOnly) {
        assert.match(
          canonical,
          key,
          `${name} (canonical home, **${term}**) must carry ${what} — the glossary summarizes it ` +
            'away by design, so this surface is its only anchor; correct this row to a sanctioned ' +
            'rewording, never drop the clause to make it pass',
        )
      }
    }
  }
})

// ── Ask-disposition rows (#1550; plan 2026-08-25-ask-disposition, Task 2.3) ──────────────────────
//
// DISCOVERED-GUARD CENSUS (D6 · PIN-6 · PIN-8), run at this task's base (the phase-2 integration
// tip) over the grep surface `**/*.test.mjs` + `**/*.test.sh` + `.tours/`, domain = guards
// anchored on the passages this task edits (CONTEXT.md (now GLOSSARY.md) **Disposition** / **Adjudication** /
// **Clean handoff** + the new glossary region; the CLAUDE.md Known-traps disposition bullet).
// Found (four-sentence floor): (1) D19 in this suite anchors the **Adjudication** `_Avoid_`
// provenance clause — extended in place by D19a above, same commit as the widening. (2)
// prompt-surface-budgets.test.mjs carried the CONTEXT.md (126,976 B at that base, now the GLOSSARY.md row) and CLAUDE.md (16,384 B)
// hard ceilings — D12's budget arbiter, exercised by this task's Done-when. (3) Tour step 2
// anchored CONTEXT.md (now GLOSSARY.md) at the Container/Contents heading — outside the edited region, retyped
// pattern-only by Task 2.5 and pinned in D39 below. (4) No `.test.sh` surface anchors any touched
// passage (refinery-surface, war-pipeline-structure, and lessons-learned-doc-contract read other
// regions — verified by token grep at base); the doc-cli-consistency and war-config `.test.mjs`
// suites were also read and likewise anchor other regions. Survey-derived
// straggler, listed per the slice: workflow-template.engine-1.test.mjs's 'handoff block (criterion 6)'
// test TITLE still enumerates the pre-widening seven-key handoff literal `{ tipSha, polish,
// absorbed, followUps, notes, endState, intentPresent }` — title prose only (its assertions are
// per-key and the ninth key is additive by guardrail: no exact-key validator exists), and its
// home is the engine suite outside this task's Files list.

// (D37) THE SEVEN ASK-DISPOSITION GLOSSARY TERMS — each new glossary entry (now in GLOSSARY.md) restates doctrine
// whose canonical home is ADR 0013's ask-disposition section (the decision record), the SKILL.md
// Checkpoint (the ruling-gate duties), or war-review's SKILL.md (the grind-measurement rows).
// Per the recorded [[context-md-doctrine-mirror-can-land-without-a-skill-doc-contracts-drift-guard-row]]
// lesson a glossary mirror is guarded ONLY when its row is authored deliberately — these are those
// rows, landing beside the mirrors' own task wave. D36's extraction idiom (term escaped, colon not
// required — several headers carry a parenthesized token before it); every entry must span its own
// `_Avoid_` line (non-vacuity); keys are token-anchored `\s+`-wrapped `/…/i` forms asserted on
// BOTH surfaces so sanctioned rewording latitude never false-reds and a one-sided edit reds. The
// two SKILL.md-homed terms assert their canonical half against the ASK-RULING-GATE BULLET itself
// (#1705), not the whole file and not the `## Checkpoint` region D41 extracts. The region was the
// row's first narrowing and it is not enough: the region's SIBLING follow-up-filing-floor bullet
// carries `consolidation` and the `file-followups` dispatch token, so the two Never-filed-unruled
// keys that name them pass with the ask-ruling-gate bullet DELETED — measured by scratch deletion
// at this task's base, not assumed. SKILL.md keeps one Checkpoint bullet per physical line, so the
// bullet is taken as the single line carrying the `**Ask ruling gate` bold lead-in, uniqueness
// asserted (D31's lead-in idiom). Whole-file keys are worse again: /absolute/i matches Gate-2's
// absolute `memoryLocalRoot` and /consolidation/i the filing floor.
test('D37 — the seven ask-disposition GLOSSARY.md glossary terms mirror their canonical homes (#1550)', () => {
  const checkpoint = skillMd.match(/^## Checkpoint[\s\S]*?(?=\n## )/m)
  assert.ok(
    checkpoint,
    'could not locate the `## Checkpoint` section in SKILL.md — construct rotted (D41 shares ' +
      'this extraction)',
  )
  // #1705: narrow from the region to the bullet that actually owns the two duties.
  const askGateLines = checkpoint[0].split('\n').filter((l) => l.includes('**Ask ruling gate'))
  assert.equal(
    askGateLines.length,
    1,
    'expected exactly one `**Ask ruling gate` lead-in line in the SKILL.md `## Checkpoint` ' +
      `region, found ${askGateLines.length} — the extraction construct rotted (the bullet moved ` +
      'out of Checkpoint, was duplicated, split across lines, or the lead-in was reworded)',
  )
  const askGate = askGateLines[0]
  for (const [term, canonicalName, canonicalText, keys] of [
    [
      'Ask disposition',
      'docs/adr/0013 (the `ask` disposition, folded 2026-08-25 section)',
      adr0013,
      [
        [/Minor\/Nit-only/i, 'the Minor/Nit-only scope'],
        [/by\s+construction/i, 'the by-construction basis of that scope'],
        [/severity\s+filter/i, 'the severity-filter reachability argument'],
        [/blockingOf/, 'the Critical/Major `blockingOf` contrast'],
        [/question\s+\+\s+fork/i, 'the mandatory question + fork field'],
      ],
    ],
    [
      'asks[] channel',
      'docs/adr/0013 (the `ask` disposition, folded 2026-08-25 section)',
      adr0013,
      [
        [/asks\[\]/, 'the `asks[]` record itself'],
        [/beside\s+`?minorsFiled`?/i, 'the beside-`minorsFiled` return placement'],
        [/lossy\s+ninth/i, 'the lossy ninth handoff key'],
        [/never\s+a\s+throw/i, "the demote() refusal's never-a-throw arm"],
        [/destroy\s+the\s+parked\s+records/i, 'the throw-would-destroy-the-parked-records rationale'],
      ],
    ],
    [
      'Ruled / unruled ask',
      'docs/adr/0013 (the `ask` disposition, folded 2026-08-25 section)',
      adr0013,
      [
        [/Lead-side/i, 'the ruled-ask Lead-side filing site'],
        [/filing\s+parity/i, 'the filing-parity duty'],
        [/dedup\s+against\s+engine-filed\s+rows/i, 'the dedup-against-engine-filed-rows half of parity'],
        [/adjudications?`?\s+rows?/i, 'the ruling-minted-as-adjudication-row contract'],
      ],
    ],
    [
      'Never-filed-unruled',
      'skills/war/SKILL.md (the ask-ruling-gate bullet)',
      askGate,
      [
        [/unruled\s+ask/i, 'the unruled-ask subject'],
        [/consolidation/i, 'the consolidation exclusion'],
        [/file-followups`?\s+dispatch/i, 'the file-followups-dispatch exclusion'],
        [/never\s+re-adds\s+one/i, 'the Lead-never-re-adds-one clause'],
      ],
    ],
    [
      'Strike-list ruling gate',
      'skills/war/SKILL.md (the ask-ruling-gate bullet)',
      askGate,
      [
        [/parked\s+asks\s+in\s+a\s+single\s+pass/i, 'the one-gate-single-pass form'],
        [/absolute/i, 'the absolute advance floor'],
        [/over\s+an\s+unruled\s+ask/i, 'the never-advance-over-an-unruled-ask floor statement'],
        [/hard\s+wait/i, "the floor's interactive binding (a hard wait)"],
        [/demotes?\s+to\s+follow-up\s+with\s+the\s+question\s+preserved/i, 'the `--afk` no-match demotion arm'],
        [/suppression\s+rows?\s+(?:is|are)\s+minted/i, 'the suppression-row minting rule'],
        [/operator\s+ruling/i, "the suppression rule's operator-ruling-only provenance"],
      ],
    ],
    [
      'Grind measurement',
      'skills/war-review/SKILL.md (grind-measurement row)',
      warReviewSkillMd,
      [
        [/phases\[\]\.dispatches\.fixRounds/, 'the terminal fixRounds source'],
        [/audit-round/i, "the filing site's audit-round field source"],
        [/`?minorsFiled`?\s+rationales/i, 'the `minorsFiled` rationales source'],
        [/round-level\s+attribution\s+does\s+not\s+exist/i, 'the named coarseness'],
      ],
    ],
    [
      'Failure-routing asymmetry',
      'skills/war-review/SKILL.md (grind-measurement row)',
      warReviewSkillMd,
      [
        [/#1664/, 'the tracked refinement issue'],
        [/instrumentation-first/i, 'the instrumentation-first routing arm'],
        [/per-round\s+`?auditLog`?\s+row/i, 'the per-round auditLog refinement shape'],
        [/no\s+grinding/i, 'the never-a-silent-"no grinding" contrast'],
      ],
    ],
  ]) {
    const t = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const block = glossaryMd.match(
      new RegExp(`^\\*\\*${t}\\*\\*[\\s\\S]*?(?=\\n\\*\\*[^\\n*]+\\*\\*|\\n### )`, 'm'),
    )
    assert.ok(
      block,
      `could not locate the \`**${term}**\` glossary entry in GLOSSARY.md (bolded term → next ` +
        'bolded term or `###` heading) — the extraction construct rotted',
    )
    assert.match(
      norm(block[0]),
      /_Avoid_/,
      `the extracted **${term}** entry must span its \`_Avoid_\` line — extraction truncated`,
    )
    for (const [key, what] of keys) {
      for (const [surface, text] of [
        [`GLOSSARY.md **${term}** entry (mirror)`, norm(block[0])],
        [`${canonicalName} (canonical home)`, norm(canonicalText)],
      ]) {
        assert.match(
          text,
          key,
          `${surface} must carry ${what} (ADR 0025 mirror registry, #1550). Correct this row to ` +
            'a sanctioned rewording, never drop the clause on one surface to make it pass',
        )
      }
    }
  }
})

// (D37a) THE WIDENED PRE-EXISTING ENTRIES (D6 discovery sites) — GLOSSARY.md's **Disposition** and
// **Clean handoff** entries and the CLAUDE.md Known-traps disposition bullet predate #1550 and were
// widened in place by this task; the D6 census records them as sitting OUTSIDE every discovered
// guard surface, so without this row End state 9's named check is green whether the widenings are
// present or reverted. Same idiom as D19a/D37: extraction BY CONSTRUCT with a tail non-vacuity
// assert, widened-form keys, and OLD-absent closed-phrasing keys (each closed literal verified
// present at the plan's implementation base `a60221a` and retired by this task — the absence
// asserts guard against a revert, never a never-present value; PIN-8).
test('D37a — the widened **Disposition**/**Clean handoff** entries and the CLAUDE.md Known-traps bullet carry the four-member shapes, closed phrasings retired (#1550)', () => {
  // GLOSSARY.md **Disposition** — four-member header, the in-diff absorb default with its ask-only
  // never-a-default tail (re-keyed by plan 2026-09-03-in-band-absorb-default Task 3.2 from the
  // retired `absorb` and `ask` are never defaults pair; the old-default-absent row guards the pair
  // absent), demote() ask refusal.
  const disposition = glossaryMd.match(/^\*\*Disposition\*\*[\s\S]*?(?=\n\*\*[^\n*]+\*\*|\n### )/m)
  assert.ok(
    disposition,
    'could not locate the `**Disposition**` glossary entry in GLOSSARY.md (bolded term → next ' +
      'bolded term or `###` heading) — the extraction construct rotted',
  )
  const d = norm(disposition[0])
  assert.match(
    d,
    /_Avoid_/,
    'the extracted **Disposition** entry must span its `_Avoid_` line — extraction truncated',
  )
  for (const [re, what] of [
    [/\(`absorb` \| `follow-up` \| `note` \| `ask`\)/, 'the four-member header'],
    [/fully specified Minor\/Nit defaults to `absorb`/, 'the in-diff absorb default'],
    [/`follow-up` needs a tag from the \*\*Barrier list\*\*/, 'the barrier-list cross-reference'],
    [/`ask` is never a default/, 'the ask-only never-a-default tail'],
    [/`demote\(\)`\s+refuses\s+an\s+ask/i, "the demote() ask refusal"],
    [/re-route\s+onto\s+`asks\[\]`/i, "the refusal's re-route-onto-`asks[]` arm"],
  ]) {
    assert.match(
      d,
      re,
      `the GLOSSARY.md **Disposition** entry must carry ${what} (#1550). Correct this row to a ` +
        'sanctioned rewording, never drop the widening to make it pass',
    )
  }
  // GLOSSARY.md **Clean handoff** — the `asks` key inside the handoff list, and the
  // parked-ask disposal arm.
  const handoff = glossaryMd.match(/^\*\*Clean handoff\*\*[\s\S]*?(?=\n\*\*[^\n*]+\*\*|\n### )/m)
  assert.ok(
    handoff,
    'could not locate the `**Clean handoff**` glossary entry in GLOSSARY.md — the extraction ' +
      'construct rotted',
  )
  const h = norm(handoff[0])
  assert.match(
    h,
    /_Avoid_/,
    'the extracted **Clean handoff** entry must span its `_Avoid_` line — extraction truncated',
  )
  assert.match(
    h,
    /\{ tipSha, polish, absorbed, followUps, asks, notes, endState, intentPresent, backstops, operatorNotes \}/,
    'the **Clean handoff** entry must render the handoff list with `asks` fifth (#1550) and `operatorNotes` last',
  )
  assert.match(
    h,
    /parked\s+as\s+an\s+ask\s+\(question\s+\+\s+fork/i,
    'the **Clean handoff** entry must carry the parked-ask (question + fork) disposal arm (#1550)',
  )
  // CLAUDE.md Known-traps disposition bullet — the four-member set + never-filed-unruled.
  const bullet = claudeMd.match(/^- Findings route by auditor-owned `disposition`.*$/m)
  assert.ok(
    bullet,
    'could not locate the Known-traps disposition bullet in CLAUDE.md (the `- Findings route by ' +
      'auditor-owned `disposition`` construct) — the extraction construct rotted',
  )
  const b = norm(bullet[0])
  assert.match(
    b,
    /ADR 0017/,
    'the extracted Known-traps bullet must span through its ADR 0017 tail — extraction truncated',
  )
  for (const [re, what] of [
    [/`absorb`\/`follow-up`\/`note`\/`ask`/, 'the four-member set'],
    [/fully specified Minor\/Nit defaults to `absorb`/, 'the in-diff absorb default'],
    [/`follow-up` needs a `barrier` tag/, 'the barrier-tag clause'],
    [/`ask` is never a default/, 'the ask-only never-a-default tail'],
    [/unruled `ask` is never filed/i, 'the never-filed-unruled law'],
    [/Checkpoint strike-list gate/i, 'the strike-list ruling site'],
  ]) {
    assert.match(
      b,
      re,
      `the CLAUDE.md Known-traps disposition bullet must carry ${what} (#1550). Correct this ` +
        'row to a sanctioned rewording, never drop the widening to make it pass',
    )
  }
  // OLD-absent closed phrasings (verified present at the plan base `a60221a`, retired by this
  // task; the asserts guard against a revert — PIN-8).
  assert.ok(
    !/\(`absorb` \| `follow-up` \| `note`\):/.test(glossaryMd),
    'the retired three-member **Disposition** header `(`absorb` | `follow-up` | `note`):` must ' +
      'be gone from GLOSSARY.md (OLD-absent; PIN-8)',
  )
  assert.ok(
    !/`absorb` is never a default/.test(norm(glossaryMd)),
    'the retired singular `absorb` is never a default literal must be gone from GLOSSARY.md — ' +
      'the current wording reads a fully specified Minor/Nit defaults to `absorb`; `ask` is ' +
      'never a default, which shares no substring with the retired form (OLD-absent, ' +
      'norm()-surface: the base literal wrapped across lines; PIN-8)',
  )
  assert.ok(
    !/followUps, notes/.test(norm(glossaryMd)),
    'the retired 8-key handoff-list fragment `followUps, notes` must be gone from GLOSSARY.md — ' +
      'the ninth `asks` key sits between them (OLD-absent; PIN-8)',
  )
  assert.ok(
    !/`absorb`\/`follow-up`\/`note`\)/.test(claudeMd),
    'the retired three-member set `(`absorb`/`follow-up`/`note`)` must be gone from CLAUDE.md ' +
      '(OLD-absent; PIN-8)',
  )
})

// (D38) THE ADR 0013 `ask` DISPOSITION SECTION + THE ADR 0012 POINTER (D5 · PIN-6). Under the
// living-ADR law (ADR 0063) the 2026-08-25 amendment folded into ADR 0013's `## Decision` as the
// date-free `### The \`ask\` disposition` section, with its dated Decision-log line, and the Channel-2
// deferral reads as current law: enacted in Decision 4 (#2269). ADR 0012's one-line 2026-08-25
// cross-reference folded into its Decision item 5, which links ADR 0013's file.
// Extraction is BY CONSTRUCT — the H3 heading to the NEXT `###` or `##` heading, so a sibling
// section cannot satisfy a key on this section's behalf.
test('D38 — ADR 0013 carries the folded ask-disposition section and ADR 0012 the pointer (#1550)', () => {
  const block = adr0013.match(/^### The `ask` disposition(?:(?!\n#{2,3} )[\s\S])*/m)
  assert.ok(
    block,
    'could not locate the `### The `ask` disposition` section in ADR 0013 — the extraction ' +
      'construct rotted (re-anchor this row to the section\'s heading, never delete it)',
  )
  const b = norm(block[0])
  for (const [re, what] of [
    [/fourth\s+disposition\s+member/i, 'the fourth-member widening'],
    [/Minor\/Nit-only/i, 'the Minor/Nit-only scope in plain sight (PIN-5)'],
    [/Never\s+filed\s+unruled/i, 'the never-filed-unruled law'],
    [/absolute\s+advance\s+floor/i, 'the absolute advance floor'],
    [/strike-list\s+gate/i, 'the one Checkpoint strike-list gate'],
    [/two\s+→\s+three/, 'the adjudication producer widening two → three'],
    [/#1664/, 'the channel-2 tracker'],
    [/enacted\s+in\s+Decision\s+4/i, 'the Channel-2 valve as current law (enacted in Decision 4, #2269)'],
  ]) {
    assert.match(
      b,
      re,
      `the ADR 0013 ask-disposition section must record ${what}. Correct this row to a sanctioned ` +
        'rewording of the section, never delete it to make a reword pass',
    )
  }
  // OLD-absent on the whole ADR: the deferral and the append-only closing are retired (ADR 0063).
  assert.doesNotMatch(norm(adr0013), /deferred\s+to\s+#1664,\s+not\s+enacted/i,
    'ADR 0013 still calls Channel 2 deferred — it is enacted in Decision 4 (#2269)')
  assert.doesNotMatch(norm(adr0013), /pre-existing\s+body\s+text\s+above\s+—\s+beyond/i,
    'ADR 0013 still carries an append-only "pre-existing body text above" closing sentence (retired by ADR 0063)')
  assert.match(adr0013, /^- 2026-08-25 · the `ask` disposition/m,
    "ADR 0013's Decision log must carry the dated 2026-08-25 line for the folded ask-disposition section")
  const item = adr0012.match(/^5\. \*\*The sweep consumes `absorb` rows only\.\*\*[^\n]*(?:\n {3}[^\n]*)*/m)
  assert.ok(
    item,
    'ADR 0012 must carry its Decision item 5 (the folded 2026-08-25 cross-reference) — the ' +
      'extraction construct rotted or the item was dropped',
  )
  assert.match(
    item[0],
    /0013-commanders-intent-and-disposition-routing\.md/,
    "ADR 0012's item 5 must link ADR 0013's file (the 0012↔0013 cross-ref guardrail, PIN-6)",
  )
  assert.ok(!/^\*Cross-reference \(/m.test(adr0012), 'ADR 0012 still carries a dated `*Cross-reference (…)*` line (folded by ADR 0063)')
})

// (D39) THE TOUR ARM (D10 · PIN-10) — tour step 8 is retyped to the disposition world, and every
// step Task 2.5 touched (steps 2, 4, 8 — located by title construct, never index) carries a
// pattern-only anchor: the installed player resolves `line` before `pattern`, so a raw `line` key
// beside a pattern is not decorative but actively re-rots the anchor; files under same-phase
// sibling edit are unsatisfiable at any base and are pattern-only by construction.
test('D39 — tour step 8 is retyped to the disposition ladder; touched steps carry pattern-only anchors (#1550, D10)', () => {
  const touched = [
    [/^2 ·/, 'GLOSSARY.md'],
    [/^4 ·/, 'skills/war/SKILL.md'],
    [/^8 ·/, 'skills/war/assets/workflow-template.js'],
  ]
  for (const [titleRe, file] of touched) {
    const step = tour.steps.find((s) => titleRe.test(s.title || ''))
    assert.ok(step, `could not find the tour step titled ${titleRe} — the title construct rotted`)
    assert.equal(step.file, file, `the ${titleRe} step must anchor into ${file}`)
    assert.equal(
      typeof step.pattern,
      'string',
      `the ${titleRe} step must carry a \`pattern\` anchor (D10 — pattern-only is the only protecting form)`,
    )
    assert.ok(
      !('line' in step),
      `the ${titleRe} step must NOT carry a raw \`line\` key — the player resolves line before pattern (D10)`,
    )
  }
  const step8 = tour.steps.find((s) => /^8 ·/.test(s.title || ''))
  assert.match(step8.pattern, /dispositionOf/, "step 8's pattern must anchor on `dispositionOf`")
  for (const [re, what] of [
    [/four-member/i, 'the four-member ladder'],
    [/precedes\s+the\s+absorb\s+chain/i, 'the ask-arm-precedes-absorb-chain order'],
    [/parkAsk/, 'the parkAsk parking mechanism'],
    [/question\s+\+\s+fork/i, 'the question + fork record'],
    [/strike-list/i, 'the Checkpoint strike-list gate'],
    [/never\s+filed\s+unruled/i, 'the never-filed-unruled law'],
    [/refuses?\W{1,3}an\s+ask/i, "demote()'s ask refusal"],
  ]) {
    assert.match(
      norm(step8.description),
      re,
      `tour step 8 must narrate ${what} (the disposition-world retype, #1550)`,
    )
  }
})

// (D40) SCHEMAS.MD ENUM-LINE PINS (D6 CLASS-1/CLASS-2) — the audit-outcome disposition enum line,
// the mandatory `ask` field row, the top-level `asks` return row, the ninth handoff `asks` row
// (ADDITIVE — no exact-key validator exists or is introduced, PIN-13), the widened
// GitHub-conventions routing sentence, and the member-naming adjudications producers paragraph
// (its count word dropped by plan 2026-11-08-doc-truth-drift-and-adr-hygiene T3.5, #2136). OLD-absent
// keys cite literals verified present at the plan's implementation base `a60221a` and retired at
// this task's base by merged dep Task 2.2 — each absence assert guards against a revert of that
// widening, never a never-present value (PIN-8): the pre-widening enum tail
// `"note" — auditor-owned` and the `**Two producers**` count literal.
//
// The never-filed-unruled key is CONSTRUCT-SCOPED (#1706), not whole-file: the phrase has TWO
// carriers in schemas.md — the `## GitHub conventions` routing bullet this row means, and the
// AuditVerdict `ask?` field comment far above it — so a whole-file key passes with the named
// GitHub-conventions clause deleted (measured by scratch deletion at this task's base, not
// assumed). The bullet is one physical line, extracted by its
// `- **Minor/Nit** findings route by **disposition**` lead-in.
test('D40 — schemas.md carries the widened enum/field/return/handoff/producer shapes, old literals retired (#1550)', () => {
  const routingBullet = schemasMd.match(
    /^- \*\*Minor\/Nit\*\* findings route by \*\*disposition\*\*[^\n]*$/m,
  )
  assert.ok(
    routingBullet,
    'could not locate the `## GitHub conventions` disposition-routing bullet in ' +
      'references/schemas.md (`- **Minor/Nit** findings route by **disposition**` lead-in) — the ' +
      'extraction construct rotted',
  )
  for (const [re, what] of [
    [/"absorb"\|"follow-up"\|"note"\|"ask"/, 'the four-member disposition enum comment'],
    [/ask\?,\s+\/\/ \{ question, fork \} — MANDATORY on a disposition:'ask' finding/, 'the mandatory ask field row (question+fork)'],
    [/asks: \[ \{ task, seat, sha, question, fork, finding \} \]/, 'the top-level return `asks` row (full finding kept)'],
    [/asks: \[ \{ task, seat, sha, question, fork, ruling\?, corroborators\?, citationPrefill\? \} \]/, 'the handoff ninth `asks` row (lossy projection, with the optional spread keys, D9/#2137)'],
    [/NINTH handoff key, ADDITIVE/, "the ninth key's additive law (no exact-key validator)"],
    [/refuses an ask/i, "demote()'s ask refusal in the routing sentence"],
    [/The set's \*\*producers\*\* are the plan's red-team report[^\n]*the Lead's own decompose-gate[^\n]*and the Checkpoint ask rulings/, 'the member-naming adjudications producers paragraph (no count word, #2136)'],
  ]) {
    assert.match(
      schemasMd,
      re,
      `references/schemas.md must carry ${what} (#1550). Correct this row to a sanctioned ` +
        'rewording, never drop the shape on this surface to make it pass',
    )
  }
  assert.match(
    routingBullet[0],
    /never filed unruled/i,
    'the `## GitHub conventions` disposition-routing bullet must carry the never-filed-unruled ' +
      'clause (#1550, #1706) — scoped to this bullet because the AuditVerdict `ask?` field comment ' +
      'carries the same phrase; correct this row to a sanctioned rewording, never widen the key ' +
      'back to the whole file to make it pass',
  )
  for (const [re, what] of [
    [/"note" — auditor-owned/, 'the pre-widening three-member enum tail'],
    [/\*\*Two producers\*\*/, 'the pre-widening producer count literal'],
    [/\*\*Three producers\*\*/, 'the retired producer count literal (T3.5, #2136)'],
    [/asks: \[ \{ task, seat, sha, question, fork \} \]/, 'the pre-D9 handoff `asks` key list without its optional keys (#2137)'],
  ]) {
    assert.ok(
      !re.test(schemasMd),
      `the retired literal ${re} (${what}) must be gone from references/schemas.md — OLD-absent, ` +
        'cited from the ask-disposition task base (PIN-8)',
    )
  }
})

// (D41) SKILL.MD CHECKPOINT + DECOMPOSE PINS (Task 2.1's duties, rule-7 deps edge) — the
// handoff-render pin covers the NINE-entry ORDER, not membership alone (D6: the `asks` entry sits
// in the operator-action cluster, adjacent to the follow-ups row; `Unexecuted backstops` renders
// as the mandatory ninth line after the parenthesized block); the ask ruling gate carries the
// absolute floor with its interactive binding, filing parity, and the `--afk` posture; the
// Decompose step-5 producer sentence is widened at BOTH edit sites (D5). OLD-absent keys cite
// literals verified present at the plan's implementation base `a60221a` and retired at this task's
// base by merged dep Task 2.1 — the absence asserts guard against a revert of that widening, never
// a never-present value (PIN-8): `the two producers above` and `` `absorb` is never defaulted ``.
// This test also carries the #1708 own-gh-write routing arm for the region's TWO Lead-side filing
// sites (the ask ruling gate and the sibling follow-up filing floor), pinned per bullet with its
// own OLD-absent literal — see the block comment beside it.
test('D41 — SKILL.md Checkpoint renders the 9-key handoff order and the ask ruling gate; Decompose producers widened at both sites (#1550)', () => {
  const checkpoint = skillMd.match(/^## Checkpoint[\s\S]*?(?=\n## )/m)
  assert.ok(checkpoint, 'could not locate the `## Checkpoint` section in SKILL.md — construct rotted')
  const cp = norm(checkpoint[0])
  // The 9-entry render ORDER — strictly monotonic positions, so a membership-only reshuffle reds.
  const ORDER = [
    'tipSha',
    'polish',
    'absorbed',
    'follow-ups filed',
    'asks parked',
    'notes',
    'End-state condition statuses',
    'intentPresent',
    'Unexecuted backstops',
  ]
  let last = -1
  for (const entry of ORDER) {
    const at = cp.indexOf(entry)
    assert.ok(at > last, `the Checkpoint handoff render must carry \`${entry}\` AFTER its predecessor — the 9-entry order is pinned (asks in the operator-action cluster, adjacent to the follow-ups row; D6)`)
    last = at
  }
  for (const [re, what] of [
    [/Ask ruling gate/i, 'the ask ruling gate bullet'],
    [/one gate rules all parked asks in a single pass/i, 'the one-gate single-pass form'],
    [/absolute/i, 'the absolute advance floor'],
    [/hard wait/i, 'the interactive binding (a hard wait)'],
    [/no severity, count, or staleness exception/i, 'the no-exception clause'],
    [/Ruled-ask filing parity/i, 'the filing-parity duty'],
    [/Evidence artifacts/i, "parity's Evidence-artifacts section"],
    [/third producer/i, 'the ruling-minted-as-third-producer clause'],
    [/never re-adds one/i, 'the Lead-never-re-adds-one clause'],
    // Re-keyed at in-band-absorb-default Task 6.1 (D13): the no-match arm now names its
    // `DEMOTE_REASONS` prefix; the afk-ask-prefix-pin row below pins the full sentence per bullet.
    [/files as a `follow-up` with `demote:ask-unruled-afk` on the body prefix line, question preserved/, 'the `--afk` no-match demotion arm (re-keyed to its DEMOTE_REASONS prefix, D13)'],
    [/provenance-marked/i, "the suppression row's provenance marking"],
  ]) {
    assert.match(cp, re, `the SKILL.md Checkpoint must carry ${what} (#1550, Task 2.1's duty pinned here per rule 7)`)
  }
  // (#1708) THE TWO LEAD-SIDE FILING SITES EACH EXECUTE AS THEIR OWN PREFLIGHTED gh-write, AFTER
  // the per-phase batch has closed — the ruled-ask filing site (this gate rules after that batch)
  // and the sibling follow-up filing floor (it fires at the Checkpoint, likewise after it). The
  // retired routing sent both writes INTO a batch that is already closed by the time either fires.
  // Extraction is PER BULLET, never region-wide: both bullets live in this same `## Checkpoint`
  // region and now share the `gh-write of its own` vocabulary, so a region key would match the
  // sibling and stay non-discriminating for the bullet it names (the recorded
  // [[region-scoped-drift-guard-can-stay-vacuous-when-a-sibling-construct-shares-vocabulary-in-the-same-region]]
  // lesson). Each extraction must span its own tail marker (D26's non-vacuity floor). The
  // OLD-absent key cites the retired literal `inside the preflighted per-phase gh-write batch`,
  // verified present TWICE at the plan's measurement base c8c22e5 and retired by this task — the
  // `## Per phase` section's own legitimate batch line reads `inside the same preflighted
  // per-phase gh-write batch` and is deliberately not matched (PIN-8).
  for (const [name, re, tail, tailWhat] of [
    ['the ask ruling gate bullet', /^- \*\*Ask ruling gate[\s\S]*?(?=\n- \*\*|\n## |$)/m, /never mints one/, 'its `--afk` suppression-row tail'],
    ['the follow-up filing floor bullet', /^- \*\*Follow-up filing floor[\s\S]*?(?=\n- \*\*|\n## |$)/m, /Never advance over a null/, 'its never-advance-over-a-null-issue tail'],
  ]) {
    const bullet = checkpoint[0].match(re)
    assert.ok(bullet, `could not locate ${name} in the \`## Checkpoint\` section — the extraction construct rotted (#1708)`)
    const b = norm(bullet[0])
    assert.match(b, tail, `the extracted ${name} must span ${tailWhat} — extraction truncated (non-vacuity floor)`)
    assert.match(
      b,
      /gh-write of its own/i,
      `${name} must route its Lead-side filing as its OWN gh-write, not into the per-phase batch (#1708)`,
    )
    assert.match(
      b,
      /gh-preflight\.sh/,
      `${name} must name its own \`gh-preflight.sh\` run — an own-site write carries no batch preflight (#1708)`,
    )
    assert.match(
      b,
      /(?:has already closed|has closed)/i,
      `${name} must state that the per-phase gh-write batch is already closed when this write fires (#1708)`,
    )
  }
  assert.ok(
    !/inside the preflighted per-phase gh-write batch/i.test(skillMd),
    'the retired `inside the preflighted per-phase gh-write batch` routing must be gone from ' +
      'SKILL.md (OLD-absent, base-verified at c8c22e5; the `## Per phase` batch line reads ' +
      '`inside the same preflighted per-phase gh-write batch` and is untouched; PIN-8, #1708)',
  )
  // Decompose step-5 producer widening — both edit sites of the one bullet (D5 · PIN-6).
  const s = norm(skillMd)
  assert.match(s, /the Checkpoint['’]s ask rulings/i, 'Decompose step 5 must enumerate the third producer (edit site 1)')
  assert.match(s, /three producers above/i, 'Decompose step 5 provenance discipline must count three producers (edit site 2)')
  assert.ok(!/two producers above/i.test(s), 'the retired `two producers above` literal must be gone from SKILL.md (OLD-absent, base-verified; PIN-8)')
  // The per-phase disposition sentence (the Audits bullet) — widened form, old default literal retired.
  assert.match(s, /decision-shaped Minor\/Nit only the operator can rule/i, 'the Audits bullet must carry the ask arm')
  // Re-keyed by plan 2026-09-03-in-band-absorb-default Task 3.2: the widened pair `absorb` and
  // `ask` are never defaulted retired with the in-diff absorb default (old-default-absent guards it).
  assert.match(s, /a fully specified one defaults to `absorb`, `phaseClose:true` outside the task diff/, 'the Audits bullet must carry the in-diff absorb default')
  assert.match(s, /needs a `barrier` tag/, 'the Audits bullet must carry the follow-up barrier-tag clause')
  assert.match(s, /`ask` is never a default/, 'the Audits bullet must carry the ask-only never-a-default tail')
  assert.ok(!/`absorb` is never defaulted/.test(s), 'the retired single-member `absorb` is never defaulted literal must be gone from SKILL.md (OLD-absent, base-verified; PIN-8)')
})

// (D42) TASK 2.2's REFERENCES SENTENCES (rule-7 deps edge) — design.md's row-7 enum and §18 ask
// clause, file-followups.md's ruled-ask parity text, the refiner card's parked-ask exclusion, and
// schemas.md's consolidation exclusion. OLD-absent cites the row-7 literal
// `absorb/follow-up/note — ADR 0013`, verified present at the plan's implementation base
// `a60221a` and retired at this task's base by merged dep Task 2.2 — the absence assert guards
// against a revert of that widening, never a never-present value (PIN-8).
test('D42 — the references mirrors carry the widened ask shapes; the closed row-7 literal is retired (#1550)', () => {
  for (const [name, text, re, what] of [
    ['references/design.md', designRefMd, /absorb\/follow-up\/note\/ask — ADR 0013, amended 2026-08-25/, 'the widened row-7 disposition enum with the amendment date'],
    ['references/design.md', designRefMd, /`ask` \(#1550, ADR 0013 amendment 2026-08-25/, "§18's ask clause with its provenance"],
    ['references/design.md', designRefMd, /refuses an ask/i, "§18's demote() ask-refusal clause"],
    ['references/design.md', designRefMd, /never filed unruled/i, "§18's never-filed-unruled law"],
    ['references/file-followups.md', fileFollowupsMd, /Ruled-ask filing parity/i, 'the canonical ruled-ask parity heading'],
    ['references/file-followups.md', fileFollowupsMd, /unruled ask is never filed/i, 'the never-filed-unruled statement'],
    ['references/file-followups.md', fileFollowupsMd, /Lead-side/, 'the ruled-ask Lead-side filing site'],
    ['agents/war-refiner.md', refinerCard, /a parked ask is never in the batch/i, "the file-followups dispatch's parked-ask exclusion"],
    ['references/schemas.md', schemasMd, /structurally excluded/i, "consolidation's structural asks exclusion"],
  ]) {
    assert.match(
      norm(text),
      re,
      `${name} must carry ${what} (#1550, Task 2.2's sentence pinned here per rule 7). Correct ` +
        'this row to a sanctioned rewording, never drop the clause to make it pass',
    )
  }
  assert.ok(
    !/absorb\/follow-up\/note — ADR 0013\)/.test(designRefMd),
    'the retired closed row-7 literal `absorb/follow-up/note — ADR 0013)` must be gone from ' +
      'references/design.md (OLD-absent, base-verified; PIN-8)',
  )
})

// (D43) THE RE-ENTRY / ABSORB-BUDGET BOUNDARY IN EVERY LIVING-DOC HOME (#1812, #1958; plan
// 2026-08-27-in-run-finding-resolution, D10 · Task 3; re-keyed by plan
// 2026-09-03-in-band-absorb-default, D5 · Task 2.2). The 2026-08-27 ADR 0013 amendment retired the
// ace ladder's budget-exhaustion stop condition in favour of budget-bounded re-entry bounded by the
// floor-retry reserve; the 2026-09-03 amendment retired THAT reserve (`fixRounds < roundLimit − 2`)
// in favour of the per-task absorb budget (`absorbRounds < run.absorbRounds`, PIN-7). #1812's drift
// was silent precisely because NO row carried the token, so each flip ships the guard: this row
// binds the CURRENT boundary prose on every LIVING doc home — SKILL.md's `--ace` bullet,
// GLOSSARY.md's **Ace bisection** glossary row, design.md §18's disposition-routing bullet, and
// schemas.md's `aced` comment (#1958) — plus the retired literals' absence on the surfaces that
// carried them (schemas.md never did, so it joins the per-home demote key only).
// The schemas.md home carries the scoped re-entry wording ADR 0013 names for it (the three
// wave-side sources re-enter under the budget; the merge-slot pin-transfer mismatch re-audit and
// the later sources route to the sweep instead), not the bisection remainder, so its row binds that
// wording on its own key set (`SCOPED_KEYS`) beside the shared arithmetic and re-entry keys.
//
// ADR 0013 is a living-doc home as well, with no exemption. The living-ADR law (ADR 0063) folded
// the dated 2026-08-20, 2026-08-27 and 2026-09-03 amendments into ADR 0013's Decision as current
// law, so the retired budget-exhaustion and reserve literals are OLD-absent there too, scoped to the
// ADR's body (`adr0013Body`): the Considered options and the Decision log are records that may name
// a retired rule, and Consequences and References are body. The final block below binds the folded
// `### The absorb budget` section to the same arithmetic and sweep route the other living-doc homes
// carry.
//
// Extraction is BY CONSTRUCT on every `HOMES` surface (the D35 idiom — never line numbers, which
// rot across the serial merge queue): the `--ace` bullet → next top-level `- **` bullet; the bolded
// glossary term → next bolded term or `###` heading; §18's disposition-routing bullet → next
// `- **` or `##` heading; the schemas.md `aced: [ { task, finding, sha } ]` line → the next
// two-space-indented ledger key. Each extraction must span its own tail marker (D26's non-vacuity
// floor — a truncated extraction reds instead of trivially passing). Keys are token-anchored `/…/i`
// forms, not sentence bytes: sanctioned rewording latitude on any home must not false-red; a
// one-sided edit (one home re-authored, another left on the retired boundary) reds.
test('D43 — the re-entry / absorb-budget boundary is present in every living-doc home and the retired budget-exhaustion and reserve literals are gone (#1812, #1958; reserve-retired)', () => {
  const BUDGET_KEYS = [
    [/re-entry/i, 'the budget-bounded re-entry token'],
    [/absorbRounds\s*<\s*run\.absorbRounds/, 'the budget arithmetic (`absorbRounds < run.absorbRounds`)'],
  ]
  const LADDER_KEYS = [
    [/absorb budget/i, 'the absorb-budget stop condition'],
    ...BUDGET_KEYS,
    // The three token keys above are all satisfied by a re-entry sentence ALONE, so a home can
    // carry them while stating the ladder's OPPOSITE semantics for the bisection remainder. The
    // engine's arm (`aceBisect`: `if (r.task.absorbRounds >= absorbRounds) … routeToSweep(f, …)`
    // over the still-queued subsets) routes those subsets to the phase-close sweep as absorbs —
    // never `follow-up`, never a demotion (D5: only a subset that failed its own re-audit
    // demotes). This key binds that arm's route: the budget stop must be stated as sending the
    // still-queued/remaining subsets to the sweep, in either clause order.
    [
      /(subsets still queued|still-queued subsets|remaining subsets)[\s\S]{0,160}?sweep|sweep[\s\S]{0,160}?(subsets still queued|still-queued subsets|remaining subsets)/i,
      'the bisection budget-stop sweep route (a spent absorb budget mid-bisection sends the ' +
        'still-queued subsets to the sweep as absorbs — never demotes them)',
    ],
  ]
  // The schemas.md home's scoped wording (ADR 0013 `### Budget-bounded ace re-entry…`: "A fourth
  // re-audit source never re-enters"): a fresh absorb born at a wave-side re-audit re-enters, and
  // the pin-transfer mismatch re-audit's absorbs route to the sweep instead.
  const SCOPED_KEYS = [
    ...BUDGET_KEYS,
    [/born at a wave-side re-audit/i, 'the wave-side re-entry source scope'],
    [/pin-transfer mismatch re-audit[\s\S]{0,240}?route to the sweep instead/i, 'the mismatch re-audit sweep route (never re-entry)'],
    // The budget stop on this home: the token keys above pass on a clause that demotes instead.
    [
      /spent budget routes[\s\S]{0,80}?sweep/i,
      'the spent-budget sweep route (a spent absorb budget routes the rows to the phase-close ' +
        'sweep as absorbs, never demotes them)',
    ],
  ]
  const HOMES = [
    [
      'skills/war/SKILL.md `--ace` bullet',
      skillMd.match(/^ {2}- \*\*`--ace`[\s\S]*?(?=\n- \*\*)/m),
      '`  - **`--ace`` → next top-level `- **` bullet',
      [/Residual rule/, 'its `Residual rule:` tail'],
      LADDER_KEYS,
    ],
    [
      'GLOSSARY.md **Ace bisection** glossary row',
      glossaryMd.match(/^\*\*Ace bisection\*\*:[\s\S]*?(?=\n\*\*[^\n*]+\*\*|\n### )/m),
      'bolded term → next bolded term or `###` heading',
      [/_Avoid_/, 'its `_Avoid_` line'],
      LADDER_KEYS,
    ],
    [
      'skills/war/references/design.md §18 disposition-routing bullet',
      designRefMd.match(/^- \*\*Disposition routing \(ADR 0013\)[\s\S]*?(?=\n- \*\*|\n## )/m),
      '`- **Disposition routing (ADR 0013)` → next `- **` or `##` heading',
      [/orchestrator backstop/, 'its orchestrator-backstop tail'],
      LADDER_KEYS,
    ],
    [
      'skills/war/references/schemas.md `aced` comment',
      schemasMd.match(/^ {2}aced: \[ \{ task, finding, sha \} \],[\s\S]*?(?=\n {2}[A-Za-z]\w*[:,])/m),
      '`  aced: [ { task, finding, sha } ],` → next two-space-indented ledger key',
      [/Canonical: `aceStage` \/ `aceBisect` \/ `aceReentry`/, 'its `aceStage` / `aceBisect` / `aceReentry` canonical tail'],
      SCOPED_KEYS,
    ],
  ]
  for (const [name, m, construct, [tail, tailWhat], keys] of HOMES) {
    assert.ok(m, `could not locate the ${name} (${construct}) — the extraction construct rotted`)
    const text = norm(m[0])
    assert.match(
      text,
      tail,
      `the extracted ${name} must span ${tailWhat} — extraction truncated (a short read would ` +
        'satisfy the keys below vacuously)',
    )
    for (const [key, what] of keys) {
      assert.match(
        text,
        key,
        `${name} must carry ${what} (#1812, ADR 0013 amendment 2026-09-03). Correct this row to a ` +
          'sanctioned rewording, never drop the clause on one home to make it pass',
      )
    }
    // The retired reserve-stop demote route, construct-scoped: a home that still says the
    // still-queued subsets DEMOTE states the pre-2026-09-03 arm. The key is forward-only
    // (phrase, then `demote` within 60 chars). At this task's cut base it reds on two homes:
    // CONTEXT.md's (now GLOSSARY.md's) "the remaining subsets demote to `follow-up`" and design.md's "the remaining
    // subsets demote straight to `follow-up`". SKILL.md's base placed `demote` AHEAD of the
    // phrase ("subsets demote (plus the subsets still queued when the floor-retry reserve stops
    // the ladder"), which this key does not match, so on SKILL.md it guards prospectively only
    // and the three positive keys above bind that home. Do not widen the key to the
    // `demote ... subsets still queued` direction: the re-authored SKILL.md bullet ("subsets
    // demote (subsets still queued at a spent budget ride to the sweep") would false-red.
    assert.ok(
      !/(subsets still queued|still-queued subsets|remaining subsets)[\s\S]{0,60}?demote/i.test(text),
      `${name} still states the retired reserve-stop demote arm (the still-queued subsets demote) — ` +
        'they ride to the sweep as absorbs now (D5, PIN-7)',
    )
  }
  // OLD-absent, whole-surface (End state 9's own form). The exhaustion literals were verified
  // present at the 2026-08-27 task's cut base — SKILL.md and CONTEXT.md each carried `exhaustion
  // demotes the remainder` once, design.md `budget-exhausted remainder` once — so these guard a
  // revert of that flip, never a never-present value (PIN-8). ADR 0013's body carried
  // `the remainder demotes on budget exhaustion` until the ADR 0063 fold; it is a home too now.
  assert.ok(adr0013Body.length > 2000, 'ADR 0013: the body (records removed) did not extract (non-vacuity guard)')
  for (const [name, text, literal] of [
    ['skills/war/SKILL.md', skillMd, 'exhaustion demotes the remainder'],
    ['GLOSSARY.md', glossaryMd, 'exhaustion demotes the remainder'],
    ['skills/war/references/design.md', designRefMd, 'budget-exhausted remainder'],
    ['docs/adr/0013 body', adr0013Body, 'the remainder demotes on budget exhaustion'],
    ['docs/adr/0013 body', adr0013Body, 'exhaustion demotes the remainder'],
  ]) {
    assert.ok(
      !norm(text).includes(literal),
      `the retired budget-exhaustion literal "${literal}" must be gone from ${name} ` +
        '(OLD-absent, base-verified; #1812, PIN-8) — the living docs carry the absorb budget now',
    )
  }
  // The ADR 0013 home, positive half: the folded `### The absorb budget` section (the 2026-09-03
  // amendment, ADR 0063) states the same arithmetic and the same bisection sweep route as the
  // LADDER_KEYS homes. Extract from the RAW text (norm() strips '#', so headings do not survive it),
  // heading to the next `###` or `##`, then normalize the span.
  const budget = adr0013.match(/^### The absorb budget(?:(?!\n#{2,3} )[\s\S])*/m)
  assert.ok(budget && budget[0].length > 200, 'ADR 0013: the `### The absorb budget` section did not extract (non-vacuity guard)')
  const b = norm(budget[0])
  assert.match(b, /absorbRounds\s*<\s*run\.absorbRounds/, 'ADR 0013 `### The absorb budget` must state the absorb-budget gate')
  assert.match(
    b,
    /(subsets still queued|still-queued subsets|still-queued \(never re-audited\) bisection subsets)[\s\S]{0,160}?(sweep|ride there)/i,
    'ADR 0013 `### The absorb budget` must send the still-queued bisection subsets to the sweep as absorbs (D5)',
  )
  assert.ok(
    !/(subsets still queued|still-queued subsets|remaining subsets)[\s\S]{0,60}?demote/i.test(norm(adr0013Body)),
    'ADR 0013 body still states the retired reserve-stop demote arm (the still-queued subsets demote)',
  )
  assert.match(adr0013, /^- 2026-09-03 · the absorb budget supersedes the floor-retry reserve/m,
    "ADR 0013's Decision log must carry the dated 2026-09-03 line for the folded absorb-budget section")
})

// (reserve-retired) THE `roundLimit − 2` RESERVE ARITHMETIC IS ABSENT FROM EVERY LIVING SURFACE
// (plan 2026-09-03-in-band-absorb-default, End state 5 · Task 2.2; PIN-7). OLD-absent, whole-surface,
// base-verified: at this task's cut base the reserve shape was present in SKILL.md's `--ace` bullet,
// CONTEXT.md's (now GLOSSARY.md's) **Ace bisection** and **Re-entry** rows, and design.md §18 (Task 2.2 re-authored
// them), and Task 2.1 had already retired it from `disposition-eligibility.md` widening 1, the
// `schemas.md` re-entry row, and the engine's seven comments plus its four emitted reserve-stop
// strings (two log() calls plus the demote() and routeToSweep() reason literals they guarded)
// (rule 7: this task's gate reads those three surfaces after the dep rebase). Two shapes
// are guarded: the arithmetic itself (`roundLimit − 2`, either minus glyph, any spacing, case-
// folded — the End-state check's own regex) and the retired token `floor-retry reserve` (the
// merge-floor retry LOOP keeps its `floor-retry` label — only the reserve compound is retired).
// ADR 0013's body is a home too since the living-ADR fold (ADR 0063 retired the
// append-only exemption); its Considered options and Decision log are records and may name the
// retired reserve.
test('reserve-retired — the roundLimit − 2 reserve arithmetic and the floor-retry-reserve token are absent from the living surfaces and the router (End state 5, PIN-7)', () => {
  for (const [name, text] of [
    ['docs/adr/0013 body', adr0013Body],
    ['skills/war/SKILL.md', skillMd],
    ['GLOSSARY.md', glossaryMd],
    ['CONTEXT.md', routerMd],
    ['skills/war/references/design.md', designRefMd],
    ['skills/war/references/disposition-eligibility.md', eligibilityRef],
    ['skills/war/references/schemas.md', schemasMd],
    ['skills/war/assets/workflow-template.js', workflowTemplateSrc],
  ]) {
    const t = norm(text)
    assert.ok(
      !/roundLimit\s*(?:−|-|–)\s*2/i.test(t),
      `${name} still carries the retired \`roundLimit − 2\` reserve arithmetic (OLD-absent, ` +
        'base-verified; End state 5, PIN-7) — the absorb budget `absorbRounds < run.absorbRounds` ' +
        'is the ace ladder\'s sole bound now',
    )
    assert.ok(
      !/floor-retry reserve/i.test(t),
      `${name} still names the retired \`floor-retry reserve\` (OLD-absent, base-verified; End ` +
        'state 5) — re-author to the absorb budget',
    )
  }
  // The positive half: the six surfaces carry the NEW arithmetic, so an emptied surface cannot
  // satisfy the absence asserts vacuously.
  for (const [name, text] of [
    ['skills/war/SKILL.md', skillMd],
    ['GLOSSARY.md', glossaryMd],
    ['skills/war/references/design.md', designRefMd],
    ['skills/war/references/disposition-eligibility.md', eligibilityRef],
    ['skills/war/references/schemas.md', schemasMd],
    ['skills/war/assets/workflow-template.js', workflowTemplateSrc],
  ]) {
    assert.match(
      norm(text),
      /absorbRounds\s*<\s*run\.absorbRounds/,
      `${name} must state the absorb-budget gate \`absorbRounds < run.absorbRounds\` (D5) — the ` +
        'retired-shape asserts above are only meaningful while the successor is present',
    )
  }
})

// (refiner-evict) THE `## Gate-failure classification` EVICTION (plan 2026-09-03-in-band-absorb-
// default, D12 · Task 2.1 moved it, Task 2.2 pins it; ADR 0042). Three rows: (a) the evicted body
// is present VERBATIM in skills/war/references/gate-failure-classification.md — extract by
// construct (the `## Gate-failure classification` heading → end of file, the section's only
// terminator there) and assert BYTE equality against the pinned SHA-256 of the pre-eviction card
// bytes (3,126 B, `git show e673850^:agents/war-refiner.md`, the section up to `## Gate contract`);
// a reword, a dropped bullet, or a re-flow reds here — an ADR 0042 eviction is a byte-identical
// move, and a sanctioned later edit re-pins the digest in the same commit with its rationale.
// (b) the card's trigger pointer is pinned — trigger + link, never a bare link (a pointer without
// a trigger is a defect, ADR 0042) — and the card no longer carries the body. (c) no
// `#gate-failure-classification` in-page anchor token survives in the card or the two references
// files that linked into it (case-insensitive): an in-page anchor cannot resolve into the moved
// section, so a surviving token is a dangling link.
// Sanctioned re-pin (#2485 D15, Task 5.1): the opening paragraph's "already gate-capable" premise was
// false (`_refinery` was never provisioned), so it now states that `_refinery` is provisioned at the
// phase topology barrier and re-provisioned by the tree rule before the base re-run. Pre-edit pin:
// 3,126 B, sha256 927b5e3345a883124bc7270a0f53349469b6c73267d0ed0ab58595c8418679ad.
const GATE_FAILURE_SECTION_SHA256 = 'e1a5fbd12c615702912ca2937dee8cb351e6b5a71337071c47754688b4901e1b'
test('refiner-evict (a) — the evicted `## Gate-failure classification` body is present verbatim in gate-failure-classification.md (extract and byte equality; ADR 0042, D12)', () => {
  const heading = '\n## Gate-failure classification\n'
  const at = gateFailureMd.indexOf(heading)
  assert.ok(at >= 0, 'gate-failure-classification.md lost its `## Gate-failure classification` heading')
  assert.equal(
    gateFailureMd.indexOf(heading, at + 1),
    -1,
    'expected exactly one `## Gate-failure classification` heading in gate-failure-classification.md',
  )
  const body = gateFailureMd.slice(at + 1)
  assert.ok(!/\n## /.test(body.slice(heading.length)), 'the evicted section must be the file\'s last `##` section (heading → end of file)')
  // Non-vacuity: the extraction spans the section's tail bullet.
  assert.match(body, /\*\*Debt reuse:\*\*/, 'the extracted section must span its `**Debt reuse:**` tail bullet')
  assert.equal(Buffer.byteLength(body, 'utf8'), 3482, 'the evicted section is 3,482 B (the pre-eviction card bytes plus the #2485 D15 `_refinery` provisioning edit)')
  assert.equal(
    createHash('sha256').update(body, 'utf8').digest('hex'),
    GATE_FAILURE_SECTION_SHA256,
    'the evicted `## Gate-failure classification` section must be byte-identical to the ' +
      'pre-eviction card text (ADR 0042 byte-identical move) — a sanctioned edit re-pins ' +
      'GATE_FAILURE_SECTION_SHA256 in this commit with its rationale',
  )
})
test('refiner-evict (b) — the refiner card keeps the fixed trigger pointer to gate-failure-classification.md and no longer carries the body', () => {
  assert.match(
    refinerCard,
    /when the gate is red, read \[gate-failure-classification\.md\]\(\$\{CLAUDE_PLUGIN_ROOT\}\/skills\/war\/references\/gate-failure-classification\.md\)/,
    'the card must carry the fixed trigger pointer "when the gate is red, read ' +
      '[gate-failure-classification.md](${CLAUDE_PLUGIN_ROOT}/skills/war/references/' +
      'gate-failure-classification.md)" (trigger + link; ADR 0042, D12)',
  )
  assert.match(
    refinerCard,
    /^## Gate-failure classification$/m,
    'the card keeps the `## Gate-failure classification` heading over the pointer',
  )
  for (const literal of ['Per-site classification base', 'Precondition-marker short-circuit', 'Debt reuse:']) {
    assert.ok(
      !refinerCard.includes(literal),
      `the card still carries the evicted body literal "${literal}" — the section lives in ` +
        'gate-failure-classification.md only (a duplicated body drifts)',
    )
  }
})
test('refiner-evict (c) — no `#gate-failure-classification` anchor token survives in the card, budget-raise-floor.md, or refiner-recovery.md', () => {
  for (const [name, text] of [
    ['agents/war-refiner.md', refinerCard],
    ['skills/war/references/budget-raise-floor.md', budgetRaiseFloorMd],
    ['skills/war/references/refiner-recovery.md', refinerRecoveryMd],
  ]) {
    assert.ok(
      !/#gate-failure-classification/i.test(text),
      `${name} still carries the retired in-page anchor token \`#gate-failure-classification\` — ` +
        'the section moved to skills/war/references/gate-failure-classification.md; re-key the link',
    )
    assert.match(
      text,
      /gate-failure-classification\.md/,
      `${name} must name the references home gate-failure-classification.md (the re-keyed link)`,
    )
  }
})

// (D44) THE INTENT-CEILING LATITUDE MIRROR (#1513) — GLOSSARY.md's **Intent ceiling / plan floor**
// glossary entry restates the `Mechanism latitude:` reading whose canonical decision record is
// ADR 0013's `### The latitude-clause reading` (the 2026-08-17 amendment, folded into the Decision by
// ADR 0063). The entry landed with no
// mechanical coverage of that half: D38 binds only the 2026-08-25 ask section, D43 the #1812
// reserve rows, and no other row reads this pair — so a rewrite of either surface alone shipped
// silent, which is exactly the [[context-md-doctrine-mirror-can-land-without-a-skill-doc-contracts-drift-guard-row]]
// class ADR 0025 makes a same-commit duty. The clause is a standing latitude fence every worker
// and auditor prompt threads, so the mirror is load-bearing at run time, not decorative.
//
// Extraction is BY CONSTRUCT on both surfaces (the D35 idiom): the bolded glossary term → next
// bolded term or `###` heading, and the section heading → the next `###` or `##` heading — never a
// whole-file scan, because ADR 0013 carries several routing sections and GLOSSARY.md's neighbouring
// **Disposition** entry shares this vocabulary. Each extraction must span its own tail marker (the
// `_Avoid_` line; the section's never-waives bullet) so a truncated read reds instead of passing
// vacuously. Anchor literals are copied from the post-plan-A, post-Phase-1-eviction tree — Phase 1
// Task 5 kept the latitude clause HOT in CONTEXT.md (now GLOSSARY.md), so these are live bytes, not evicted ones.
// Keys are token-anchored `\s+`-wrapped forms asserted on BOTH surfaces: a one-sided edit reds,
// and sanctioned rewording latitude on either surface must not false-red.
test("D44 — GLOSSARY.md **Intent ceiling / plan floor** mirrors ADR 0013's latitude-clause section (#1513)", () => {
  const entry = glossaryMd.match(
    /^\*\*Intent ceiling \/ plan floor\*\*[\s\S]*?(?=\n\*\*[^\n*]+\*\*|\n### )/m,
  )
  assert.ok(
    entry,
    'could not locate the `**Intent ceiling / plan floor**` glossary entry in GLOSSARY.md (bolded ' +
      'term → next bolded term or `###` heading) — the extraction construct rotted',
  )
  assert.match(
    norm(entry[0]),
    /_Avoid_/,
    'the extracted **Intent ceiling / plan floor** entry must span its `_Avoid_` line — ' +
      'extraction truncated',
  )
  const section = adr0013.match(
    /^### The latitude-clause reading[\s\S]*?(?=\n#{2,3} )/m,
  )
  assert.ok(
    section,
    "could not locate ADR 0013's `### The latitude-clause reading` section (the folded 2026-08-17 " +
      'amendment; heading → next `###` or `##` heading) — the canonical home rotted; re-anchor BOTH ' +
      'surfaces together',
  )
  const canonical = norm(section[0])
  assert.match(
    canonical,
    /never\s+waives\s+a\s+check,\s+gate,\s+or\s+backstop/i,
    'the extracted latitude-clause section must span its never-waives bullet — extraction truncated ' +
      '(a short read would satisfy the keys below vacuously)',
  )
  for (const [key, what] of [
    [/Mechanism\s+latitude/i, 'the `Mechanism latitude:` clause name'],
    [/Binding\s+guardrails/i, 'the paired `Binding guardrails:` list'],
    [/floor/i, 'the plan-slice-is-the-floor half of the pair'],
    [/ceiling/i, 'the intent-is-the-ceiling half of the pair'],
    [/contradicts\s+the\s+slice/i, 'the re-read of "contradicts the slice" against the guardrails'],
    [/in-band/i, 'the in-band reading of a licensed mechanism substitution'],
    [/End\s+states/i, 'the End-states half of the blocking floor'],
    [/never\s+waives\s+a\s+check,\s+gate,\s+or\s+backstop/i, 'the never-waives-a-check floor'],
    [/ADR[-\s]0017/i, 'the ADR 0017 citation carrying that floor'],
  ]) {
    for (const [surface, text] of [
      ['GLOSSARY.md **Intent ceiling / plan floor** entry (mirror)', norm(entry[0])],
      ['docs/adr/0013 `### The latitude-clause reading` (canonical home)', canonical],
    ]) {
      assert.match(
        text,
        key,
        `${surface} must carry ${what} (ADR 0025 mirror registry, #1513). Correct this row to a ` +
          'sanctioned rewording, never drop the clause on one surface to make it pass',
      )
    }
  }
})

// economy-ace-flip (2026-09-03 in-band-absorb-default Task 1.3, D14, PIN-16): the economy preset
// no longer pins `run.ace: false` — every preset inherits `DEFAULTS.run.ace` (true), and `run.ace`
// gates the per-task ace ladder only. Eight statements across five surfaces stated the old preset
// fact; all five are guarded below (Task 1.1 authored the war-room/SKILL.md and war-config.test.mjs
// rewrites). OLD-absent is LINE-SCOPED and case-folded: a single physical line holding `economy`,
// an `ace` token, and `off`/`false` is a hit — line scope reaches both README statements and both
// halves of war-room's one-line economy bullet, and never crosses a test boundary in
// war-config.test.mjs. README's defaults paragraph is kept as separate physical lines so
// `commitLearnings: false` never shares a line with the economy sentence; rejoining it false-reds
// the OLD-absent row.
const readmeMd = readFileSync(join(HERE, '..', '..', '..', 'README.md'), 'utf8')
const warRoomMd = readFileSync(join(HERE, '..', '..', 'war-room', 'SKILL.md'), 'utf8')
const warConfigTestSrc = readFileSync(join(HERE, 'war-config.test.mjs'), 'utf8')
const ECONOMY_ACE_FLIP_SURFACES = [
  ['README.md', readmeMd],
  ['skills/war/SKILL.md', skillMd],
  ['skills/war/references/schemas.md', schemasMd],
  ['skills/war-room/SKILL.md', warRoomMd],
  ['skills/war/assets/war-config.test.mjs', warConfigTestSrc],
]
// One physical line → OLD hit iff all three tokens co-occur on it (case-folded, token-bounded so
// `offer`/`falsehood` prose never false-reds and `preface`/`ace_diff_files` never counts as `ace`;
// a hyphenated `false-` compound does count, because the hyphen is a word boundary — and so does
// the `off` side: `trade-off` and `one-off` match `\boff\b` the same way, so a line pairing
// `economy`, `ace`, and `barrier:trade-off` is a hit).
const economyAceOffLines = (text) =>
  text
    .split('\n')
    .map((l, i) => [i + 1, l.toLowerCase()])
    .filter(([, l]) => /economy/.test(l) && /\bace\b/.test(l) && /\b(?:off|false)\b/.test(l))
    .map(([n]) => n)

test('economy-ace-flip — the line-scoped detector fires on the retired README/SKILL/schemas shapes (self-check)', () => {
  // Negative reference: five retired physical-line shapes (items 1, 2 and 4 are abridged from the
  // pre-flip README/SKILL lines, item 3 is the pre-flip schemas line with its indent dropped, item
  // 5 is item 1 in uppercase so the case-fold is exercised). Narrowing any clause drops a shape
  // from the expected [1, 2, 3, 4, 5] and reds this test. The second assert guards the `\bace\b`
  // token boundary; a dropped off/false clause only widens the detector.
  const retired = [
    '| `--ace` | no | on via config `run.ace` (economy preset: off) | Fix nits on the spot |',
    '  - **`--ace` (default on via `run.ace`; the economy preset pins it off).** With `run.ace`,',
    '  // ace = pre-merge auto-fix of absorb-disposition nits (default true; economy preset false);',
    'a solo roster, a 2-round budget, and ace off. `/war-room` only ever asks (economy)',
    '| --ACE | no | on via config run.ace (ECONOMY preset: OFF) |',
  ].join('\n')
  assert.deepEqual(economyAceOffLines(retired), [1, 2, 3, 4, 5])
  // And a lawful post-flip line — all three words present but `ace` only as a sub-token — is clean.
  assert.deepEqual(
    economyAceOffLines('economy: ace_diff_files stays off; the preface is false'),
    [],
  )
})

test('economy-ace-flip — OLD-absent: no surface carries a line pairing economy, an ace token, and off/false', () => {
  for (const [surface, text] of ECONOMY_ACE_FLIP_SURFACES) {
    const hits = economyAceOffLines(text)
    assert.deepEqual(
      hits,
      [],
      `${surface} line(s) ${hits.join(', ')} still state the retired "economy pins ace off" fact ` +
        '(D14, PIN-16) — every preset inherits run.ace on; rewrite the line, never drop this row ' +
        '(a README defaults-paragraph reflow also trips this: keep `commitLearnings: false` off ' +
        'the economy line — split the paragraph back)',
    )
  }
})

test('economy-ace-flip — NEW-present: every surface carries the inherited-on fact', () => {
  for (const [surface, text, key, what] of [
    ['README.md', readmeMd, /`--ace` \| no \| on via config `run\.ace` \(default `true`; every preset inherits it on\)/, 'the `--ace` row'],
    ['README.md', readmeMd, /`run\.ace` stays inherited on \(no preset pins the ace ladder/, 'the today\'s-defaults economy sentence'],
    ['skills/war/SKILL.md', skillMd, /\*\*`--ace` \(default on via `run\.ace`; every preset inherits it on\)\.\*\*/, 'the `--ace` bullet'],
    ['skills/war/references/schemas.md', schemasMd, /\/\/ ace = gates the per-task ace ladder only \(.*default true; every preset inherits it on\)/, 'the `ace` config comment'],
    ['skills/war-room/SKILL.md', warRoomMd, /\*\*economy\*\*[^\n]*`run\.ace` inherited on/, 'the economy preset bullet'],
    ['skills/war-room/SKILL.md', warRoomMd, /`run\.ace` \(bool[^\n]*default `true`\)/, 'the run.ace whitelist row'],
    ['skills/war/assets/war-config.test.mjs', warConfigTestSrc, /preset-ace-on/, 'the preset-ace-on census fixture'],
    ['skills/war/assets/war-config.test.mjs', warConfigTestSrc, /assert\.equal\(c\.run\.ace, true\)/, 'the economy-inherits assertion'],
  ]) {
    assert.match(
      text,
      key,
      `${surface} must carry ${what} stating run.ace is inherited on by every preset (D14, ` +
        'PIN-16). Correct this row to a sanctioned rewording, never delete it',
    )
  }
})

// (old-default-absent) THE RETIRED "ABSORB IS NEVER A DEFAULT" CONJUNCTIONS ARE ABSENT FROM THE
// LIVING SURFACES (plan 2026-09-03-in-band-absorb-default, End state 8 · Task 3.2; D1/D2). The
// in-diff `absorb` default retired three conjunction shapes, base-verified at this task's cut base:
// `absorb` and `ask` are never default* (CLAUDE.md, CONTEXT.md (now GLOSSARY.md), SKILL.md, design.md, the card,
// `schemas.md`, and the three `workflow-template.js` sites Task 3.1 rewrote — the `*` covers
// `defaults` and `defaulted`; rule 7: this row reads those last three surfaces after the dep
// rebase), `absorb` and `ask` never defaulted (gastown-design-params.md), and the zero-token-gap
// `absorb` is never a default (the ADR 0013 Decision 4 literal, which the ADR 0063 fold retired
// from ADR 0013's Decision text, and the earlier
// CONTEXT.md (now GLOSSARY.md) retirement D37a still pins — never present on the other surfaces at base, so
// its assert guards a first appearance, not a revert). Detection runs on a NORMALIZED
// surface — `//`/`>`/`#` line leaders stripped by `norm` BEFORE the join (so a phrase wrapped
// across a comment boundary flattens contiguous), then backticks and single and double quotes
// stripped, whitespace collapsed, case-folded — so a single-quoted engine comment (`'absorb' and
// 'ask' are NEVER defaulted`), a `//`-wrapped one, a wrapped Markdown line, or a benign re-case
// cannot evade it (the recorded [[lacks-case-sensitive-vs-has-i-presence-pin-asymmetry]] lesson).
// The lawful rewrite keeps an
// `ask`-only tail ("defaults to absorb; ask is never a default"), which shares no shape with the
// three retired forms — the self-check below proves both halves of the detector. ADR 0013's
// Decision text is a surface too: the living-ADR fold (ADR 0063) rewrote Decision 4's defaults in
// place, and its `### The in-diff absorb default and the barrier list` section is pinned in row (b).
const oldDefaultFlat = (s) => norm(s).replace(/[`'"]/g, '').replace(/\s+/g, ' ').toLowerCase()
const OLD_DEFAULT_SHAPES = [
  [/absorb and ask are never default/, '`absorb` and `ask` are never default*'],
  [/absorb and ask never defaulted/, '`absorb` and `ask` never defaulted'],
  [/absorb is never a default/, '`absorb` is never a default (zero-token gap)'],
]
const OLD_DEFAULT_SURFACES = [
  ['CLAUDE.md', claudeMd],
  ['GLOSSARY.md', glossaryMd],
  ['agents/war-auditor.md', auditorCard],
  ['skills/war/SKILL.md', skillMd],
  ['skills/war/assets/workflow-template.js', workflowTemplateSrc],
  ['skills/war/references/design.md', designRefMd],
  ['skills/war/references/gastown-design-params.md', gastownMd],
  ['skills/war/references/schemas.md', schemasMd],
  // ADR 0063: the ADR is a living home too. Its body only — Considered options records the
  // retired rule as a rejected option, and the Decision log is a record.
  ['docs/adr/0013 body', adr0013Body],
]
const oldDefaultHits = (text) => OLD_DEFAULT_SHAPES.filter(([re]) => re.test(oldDefaultFlat(text))).map(([, what]) => what)

test('old-default-absent (self-check) — the lawful rewrite passes and each single-quoted comment site reds on its own', () => {
  // Positive fixture: the sanctioned `ask`-only tail is not an OLD hit.
  assert.deepEqual(
    oldDefaultHits('A fully specified Minor/Nit defaults to `absorb`; `ask` is never a default.'),
    [],
    'the lawful rewrite "defaults to absorb; ask is never a default" must pass the detector',
  )
  // Negative fixtures: the two retired single-quoted workflow-template.js comment sites, each
  // asserted ALONE so each proves its own shape. Site 1 is the AUDIT_VERDICT schema comment with
  // the phrase deliberately wrapped across a `//` boundary (the real pre-3.1 line carried
  // `are never defaulted` on one physical line) — only the `norm` leader strip makes it fire.
  // Site 2 is the dispositionOf header as it read before Task 3.1, unwrapped and upper-cased —
  // quote-stripping and case-folding make it fire.
  const wrappedAuditVerdictSite = [
    "    // Disposition routing (ADR 0013): auditor-owned, orthogonal to severity. Omitted → severity default",
    "    // (Minor → follow-up, Nit → note; 'absorb' and 'ask' are never",
    "    // defaulted). phaseClose:true routes an absorb to the phase-close queue.",
    "    disposition: { enum: ['absorb', 'follow-up', 'note', 'ask'] },",
  ].join('\n')
  assert.deepEqual(
    oldDefaultHits(wrappedAuditVerdictSite),
    ['`absorb` and `ask` are never default*'],
    'a `//`-wrapped single-quoted AUDIT_VERDICT comment site must red on the detector (leader strip)',
  )
  const unwrappedDispositionOfSite = [
    "// Disposition classification (ADR 0013; ask member #1550): Defaults when omitted:",
    "// Minor → 'follow-up', Nit → 'note'; 'absorb' and 'ask' are NEVER defaulted — an ask exists only",
  ].join('\n')
  assert.deepEqual(
    oldDefaultHits(unwrappedDispositionOfSite),
    ['`absorb` and `ask` are never default*'],
    'the single-line upper-cased dispositionOf comment site must red on the detector (quote strip + case-fold)',
  )
  // Each shape fires on its own base-verified literal (no shape is dead).
  assert.deepEqual(oldDefaultHits('`absorb` and `ask` never defaulted (ADR 0013)'), ['`absorb` and `ask` never defaulted'])
  assert.deepEqual(oldDefaultHits('Nit → note; `absorb` is never a default.'), ['`absorb` is never a default (zero-token gap)'])
})

// (barrier-list) GLOSSARY.md's **Barrier list** glossary entry hand-spells all four BARRIER_TOKENS.
// The registry rows in workflow-template.engine-1.test.mjs bind the inline mirror, the auditor card, the
// eligibility doc, and the schemas.md row — this row binds the fifth hand copy to the canonical
// array literal in land-decision.mjs (ADR 0025 same-commit mirror duty; the recorded
// [[default-flip-must-audit-all-doc-surfaces]] class), extracted by construct (bolded term to
// the next bolded term or `###` heading), never by line number.
const landDecisionSrc = readFileSync(join(HERE, 'land-decision.mjs'), 'utf8')
test('barrier-list — the GLOSSARY.md **Barrier list** entry names every canonical BARRIER_TOKENS member', () => {
  const lit = landDecisionSrc.match(/export const BARRIER_TOKENS = (\[[^\]]+\])/)
  assert.ok(lit, 'could not locate the `export const BARRIER_TOKENS = [...]` literal in land-decision.mjs')
  const canonical = JSON.parse(lit[1].replace(/'/g, '"'))
  assert.equal(canonical.length, 4, 'BARRIER_TOKENS must carry exactly four members (PIN-1)')
  const entry = glossaryMd.match(/^\*\*Barrier list\*\*[\s\S]*?(?=\n\*\*[^\n*]+\*\*|\n### )/m)
  assert.ok(entry, 'could not locate the `**Barrier list**` glossary entry in GLOSSARY.md — the extraction construct rotted')
  const e = norm(entry[0])
  assert.match(e, /_Avoid_/, 'the extracted **Barrier list** entry must span its `_Avoid_` line — extraction truncated')
  const named = [...new Set(e.match(/barrier:[a-z-]+/g) || [])].sort()
  assert.deepEqual(
    named,
    [...canonical].sort(),
    'the GLOSSARY.md **Barrier list** entry must name exactly the canonical BARRIER_TOKENS members — ' +
      'update this glossary copy in the same commit as land-decision.mjs (ADR 0025)',
  )
  assert.match(
    e,
    /`barrier:rationale-comment` \(the fix removes or edits a `ponytail:`\/deliberate-mirror rationale line\)/,
    'the GLOSSARY.md barrier:rationale-comment gloss must keep the canonical `removes or edits` pair',
  )
})

test('old-default-absent (a) — the three retired conjunction shapes are absent from the living surfaces and the router after normalization (End state 8)', () => {
  for (const [name, text] of [...OLD_DEFAULT_SURFACES, ['CONTEXT.md', routerMd]]) {
    const hits = oldDefaultHits(text)
    assert.deepEqual(
      hits,
      [],
      `${name} still carries the retired ${hits.join(' / ')} wording (OLD-absent, base-verified; ` +
        'End state 8, D1/D2) — a fully specified Minor/Nit defaults to `absorb` now; only `ask` is ' +
        'never a default',
    )
  }
})

test('old-default-absent (b) — every living surface carries the in-diff absorb default and ADR 0013 carries the folded in-diff default section', () => {
  // The positive half: an emptied surface cannot satisfy the absence asserts vacuously.
  for (const [name, text] of OLD_DEFAULT_SURFACES) {
    assert.match(
      oldDefaultFlat(text),
      /defaults to absorb/,
      `${name} must state that a fully specified Minor/Nit defaults to absorb (D1/D2; End state 8) — ` +
        'the retired-shape asserts are only meaningful while the successor is present',
    )
  }
  // ADR 0013 also pins its folded section by construct: the date-free H3 through the next `###` or
  // `##` heading (the 2026-09-04 amendment, folded by ADR 0063), plus its dated Decision-log line.
  const block = adr0013.match(/^### The in-diff `absorb` default and the barrier list(?:(?!\n#{2,3} )[\s\S])*/m)
  assert.ok(block, 'ADR 0013 must carry the `### The in-diff `absorb` default and the barrier list` section (Task 3.2, folded)')
  const a = norm(block[0])
  for (const [re, what] of [
    [/defaults to `absorb`/, 'the in-diff absorb default'],
    [/`BARRIER_TOKENS`/, 'the barrier list name'],
    [/`barrier:release-slot`, `barrier:underspecified`, `barrier:rationale-comment`/, 'the three follow-up barriers'],
    [/`barrier:trade-off`/, 'the ask-route barrier'],
    [/scope argument is never a barrier/i, 'the scope-argument exclusion'],
  ]) {
    assert.match(a, re, `the ADR 0013 in-diff default section must carry ${what}`)
  }
  assert.match(adr0013, /^- 2026-09-04 · the in-diff `absorb` default and the barrier list/m,
    "ADR 0013's Decision log must carry the dated 2026-09-04 line for the folded in-diff default section")
  assert.ok(
    !/Nit → note; `absorb` is never a default\./.test(adr0013),
    "ADR 0013 Decision 4 still states the retired `absorb` is never a default clause — the fold rewrote it in place (ADR 0063)",
  )
})

// (demote-prefix-term) GLOSSARY.md's **Demote reason prefix** glossary entry hand-spells all
// DEMOTE_REASONS members (plan 2026-09-03-in-band-absorb-default, Task 4.2; D13, PIN-15). The
// registry rows in workflow-template.engine-1.test.mjs bind the inline mirror; this row binds the glossary
// copy to the canonical array literal in land-decision.mjs (ADR 0025 same-commit mirror duty),
// extracted by construct (bolded term to the next bolded term or `###` heading), never by line.
test('demote-prefix-term — the GLOSSARY.md **Demote reason prefix** entry names every canonical DEMOTE_REASONS member', () => {
  const lit = landDecisionSrc.match(/export const DEMOTE_REASONS = (\[[^\]]+\])/)
  assert.ok(lit, 'could not locate the `export const DEMOTE_REASONS = [...]` literal in land-decision.mjs')
  const canonical = JSON.parse(lit[1].replace(/'/g, '"'))
  assert.equal(canonical.length, 14, 'DEMOTE_REASONS must carry its ratified members (D13, #2630, steering D19)')
  const entry = glossaryMd.match(/^\*\*Demote reason prefix\*\* \(`DEMOTE_REASONS`\):[\s\S]*?(?=\n\*\*[^\n*]+\*\*|\n### )/m)
  assert.ok(entry, 'could not locate the `**Demote reason prefix**` glossary entry in GLOSSARY.md — the extraction construct rotted')
  const e = norm(entry[0])
  assert.match(e, /_Avoid_/, 'the extracted **Demote reason prefix** entry must span its `_Avoid_` line — extraction truncated')
  const named = [...new Set(e.match(/demote:[a-z-]+/g) || [])].sort()
  assert.deepEqual(
    named,
    [...canonical].sort(),
    'the GLOSSARY.md **Demote reason prefix** entry must name exactly the canonical DEMOTE_REASONS members — ' +
      'update this glossary copy in the same commit as land-decision.mjs (ADR 0025)',
  )
  for (const [re, what] of [
    [/`demote\(\)` validates every `follow-up` reason at runtime/, 'the runtime validation clause'],
    [/a miss prepends `demote:unclassified` with a loud log, never a throw/, 'the unclassified fallback'],
    [/an ace-off run route the row to the phase-close sweep instead of demoting/, 'the failed-attempt / ace-off sweep route (D14)'],
  ]) {
    assert.match(e, re, `the GLOSSARY.md **Demote reason prefix** entry must carry ${what} (D13/D14)`)
  }
})

// (unverified-triggers) GLOSSARY.md's **`unverified`** (End-state status) entry restates two engine
// literals it cannot de-mirror: the record-only artifact states the land-barrier endstate-check
// dispatch stamps (`intake_lint:`, `cmd_bytes_mismatch:`), which the END-STATE CHECK seat block names
// as `unverified` triggers (plan 2026-09-06-engine-and-audit-verdict-integrity, Task 10.2; D16,
// PIN-20, #1781). The canonical set is extracted from the engine's endstate build region — the
// ENDSTATE-CHECK DISPATCH build through the END-STATE CHECK seat block — as every backticked
// `<snake_case>:` artifact line, minus the per-artifact frame every row carries (`tip_sha:` first,
// `exit_code:` last — the gate-log stamp registry rows bind those). The region starts at the
// dispatch header, so `provision_red: <step> (exit <code>)` — stamped by `endstateProvisionClause`,
// built ABOVE the start anchor and interpolated into the same prompt — is outside the window by
// construction: it is a preamble note, not a record-only state. The residual this row does not see
// is a new record-only state added outside the window (or that clause hoisted below the anchor,
// which reds the `canonical.length` assert for a reason other than a third state), and a
// non-record-only backticked `<snake_case>:` token entering the window (a seat-block mention of
// `provision_red:`, say), which reds the same assert with a message that misnames the cause. The glossary
// row is extracted by construct (bolded term to the next bolded term or `###` heading), never by
// line (the demote-prefix-term idiom). The seat block's and the auditor card's own naming of the triggers ride
// workflow-template.engine-1.test.mjs's registry rows (Task 10.1); this row binds only the glossary copy.
test('unverified-triggers — the GLOSSARY.md **`unverified`** entry names exactly the engine\'s record-only endstate artifact states', () => {
  const start = workflowTemplateSrc.indexOf('ENDSTATE-CHECK DISPATCH for WAR phase')
  const end = workflowTemplateSrc.indexOf('if (mergedTasksForGateAudit.length > 0 || noteFixedTasks.size > 0)')
  assert.ok(start > 0 && end > start, 'could not locate the endstate build region (ENDSTATE-CHECK DISPATCH … END-STATE CHECK) in workflow-template.js — the extraction anchors rotted')
  const region = workflowTemplateSrc.slice(start, end)
  const FRAME = ['tip_sha', 'exit_code']
  const stamps = [...new Set([...region.matchAll(/`([a-z][a-z_]*_[a-z_]+):/g)].map((m) => m[1]))]
  for (const f of FRAME) {
    assert.ok(stamps.includes(f), `the endstate build must stamp \`${f}:\` on every artifact — the frame anchor rotted`)
  }
  const canonical = stamps.filter((t) => !FRAME.includes(t)).sort()
  assert.equal(canonical.length, 3, 'the endstate build must stamp exactly its three unverified artifact states (D16: intake_lint, cmd_bytes_mismatch; D28: tip_mismatch)')
  const entry = glossaryMd.match(/^\*\*`unverified`\*\* \(End-state status\):[\s\S]*?(?=\n\*\*[^\n*]+\*\*|\n### )/m)
  assert.ok(entry, 'could not locate the **`unverified`** (End-state status) glossary entry in GLOSSARY.md — the extraction construct rotted')
  const e = norm(entry[0])
  assert.match(e, /_Avoid_/, 'the extracted **`unverified`** entry must span its `_Avoid_` line — extraction truncated')
  const named = [...new Set([...e.matchAll(/`([a-z][a-z_]*_[a-z_]+):`/g)].map((m) => m[1]))].sort()
  assert.deepEqual(
    named,
    canonical,
    'the GLOSSARY.md **`unverified`** entry must name exactly the engine\'s record-only artifact states as `unverified` triggers — ' +
      'update this glossary copy in the same commit as the endstate build (D16, PIN-20)',
  )
  assert.match(e, /never `unmet` \(#1781\)/, 'the **`unverified`** entry must state that a record-only artifact is never attested `unmet` (#1781)')
})

// (gate-log-stamp-glossary) GLOSSARY.md's **Gate-log stamp** entry restates three engine literals it
// cannot de-mirror (plan 2026-09-06-engine-and-audit-verdict-integrity, Task 10.2 re-entry; D7/D8,
// PIN-11/PIN-12): the two stamp lines `GATE_LOG_STAMP` builds (`tip_sha:` first, `exit_code:` last)
// and the `GATE_LOG_UNTHREADED` fallback marker the evidence dispatch renders on an unthreaded
// `gate_log_path`. The gate-log-stamp registry rows in workflow-template.engine-1.test.mjs bind the engine
// build to the refiner card, and the `unverified-triggers` row above asserts the two stamp tokens
// only on the engine side (its FRAME), so nothing else watches this glossary copy — a rename of
// either stamp token or a rewording of the marker would leave it silently stale. Both literals are
// extracted from workflow-template.js by construct (the `const <NAME> = pt\`…\`` declaration — the
// stamp literal escapes its inner backticks, so the extraction stops at the first unescaped one),
// and the entry is extracted by the bolded-term-to-next-bolded-term idiom the `unverified-triggers`
// row uses, never by line. Two rows, one extractor: the stamp row asserts the entry names EXACTLY
// the backticked `<snake_case>:` tokens the stamp literal carries, and the marker row asserts the
// entry contains the marker text verbatim.
const gateLogStampEntry = () => {
  const entry = glossaryMd.match(/^\*\*Gate-log stamp\*\*:[\s\S]*?(?=\n\*\*[^\n*]+\*\*|\n### )/m)
  assert.ok(entry, 'could not locate the **Gate-log stamp** glossary entry in GLOSSARY.md — the extraction construct rotted')
  const e = norm(entry[0])
  assert.match(e, /_Avoid_/, 'the extracted **Gate-log stamp** entry must span its `_Avoid_` line — extraction truncated')
  return e
}
const ptConst = (name) => {
  const m = workflowTemplateSrc.match(new RegExp('^const ' + name + ' = pt`((?:[^`\\\\]|\\\\.)*)`', 'm'))
  assert.ok(m, `could not locate the \`const ${name} = pt\`…\`\` declaration in workflow-template.js — the extraction construct rotted`)
  return m[1]
}

test('gate-log-stamp-glossary — the GLOSSARY.md **Gate-log stamp** entry names exactly the `<snake_case>:` stamp tokens GATE_LOG_STAMP builds', () => {
  const stamp = ptConst('GATE_LOG_STAMP')
  const canonical = [...new Set([...stamp.matchAll(/`([a-z][a-z_]*_[a-z_]+):/g)].map((m) => m[1]))].sort()
  assert.deepEqual(canonical, ['exit_code', 'tip_sha'], 'GATE_LOG_STAMP must build exactly the two stamp lines (tip_sha: first, exit_code: last) — the engine literal rotted')
  const named = [...new Set([...gateLogStampEntry().matchAll(/`([a-z][a-z_]*_[a-z_]+):`/g)].map((m) => m[1]))].sort()
  assert.deepEqual(
    named,
    canonical,
    'the GLOSSARY.md **Gate-log stamp** entry must name exactly the stamp tokens GATE_LOG_STAMP builds — update this glossary copy in the same commit as the engine literal (D7, PIN-11)',
  )
})

test('gate-log-stamp-glossary — the GLOSSARY.md **Gate-log stamp** entry carries the GATE_LOG_UNTHREADED marker verbatim', () => {
  const marker = ptConst('GATE_LOG_UNTHREADED')
  assert.match(marker, /^\(gate_log_path unthreaded/, 'GATE_LOG_UNTHREADED must be the parenthesized unthreaded-path marker — the engine literal rotted')
  assert.ok(
    gateLogStampEntry().includes('`' + marker + '`'),
    `the GLOSSARY.md **Gate-log stamp** entry must quote the engine's unthreaded marker \`${marker}\` verbatim — update this glossary copy in the same commit as GATE_LOG_UNTHREADED (D8, PIN-12)`,
  )
})

// (ace-off-route) THE RETIRED "with `--ace` off every absorb demotes this way" RESIDUAL-RULE WORDING
// IS ABSENT FROM skills/war/SKILL.md (plan 2026-09-03-in-band-absorb-default, End state 12 · Task
// 4.2; D14, PIN-16). Base-verified at this task's cut base: the `--ace` bullet's Residual rule read
// "with `--ace` off every absorb demotes this way". With ace off a defaulted absorb now routes
// `phaseClose:true` to the sweep, and the sweep and the terminal pass run regardless. Detection runs
// on the NORMALIZED whole surface (line leaders stripped, backticks and quotes stripped, whitespace
// collapsed, case-folded — the same flattening `old-default-absent` uses) so a re-wrapped or re-cased
// copy cannot evade it. The positive half pins the D14 successor on the `--ace` bullet by construct.
const ACE_OFF_RETIRED = /with --ace off every absorb demotes this way/
const aceOffHits = (text) => ACE_OFF_RETIRED.test(oldDefaultFlat(text))

test('ace-off-route (self-check) — the detector fires on the retired Residual-rule literal and passes the D14 rewrite', () => {
  assert.equal(
    aceOffHits('(→ `follow-up`, logged — per subset under bisection; with `--ace` off every absorb demotes this way, and'),
    true,
    'the base-verified retired literal must red on the detector',
  )
  assert.equal(
    aceOffHits(['  - **`--ace`** ... with `--ace` off every', '    absorb DEMOTES this way'].join('\n')),
    true,
    'a wrapped, re-cased copy of the retired literal must red on the detector (leader strip + case-fold)',
  )
  assert.equal(
    aceOffHits('With `run.ace` off a defaulted absorb routes `phaseClose:true` to the sweep; the sweep and the terminal pass run regardless.'),
    false,
    'the D14 rewrite must pass the detector',
  )
})

test('ace-off-route — OLD-absent: skills/war/SKILL.md no longer says every absorb demotes with --ace off; NEW-present: the --ace bullet carries the D14 sweep route (End state 12)', () => {
  assert.equal(
    aceOffHits(skillMd),
    false,
    'skills/war/SKILL.md still carries the retired "with `--ace` off every absorb demotes this way" Residual-rule ' +
      'wording (OLD-absent, base-verified; End state 12, D14, PIN-16) — with ace off a defaulted absorb routes ' +
      'phaseClose:true to the sweep; rewrite the bullet, never drop this row',
  )
  assert.equal(
    aceOffHits(adr0013Body),
    false,
    'docs/adr/0013 body (records removed) still carries the retired "with `--ace` off every ' +
      'absorb demotes this way" Residual-rule wording — a living ADR states current law, so name the retired ' +
      'wording without spelling it',
  )
  const bullet = skillMd.match(/^ {2}- \*\*`--ace`[\s\S]*?(?=\n- \*\*)/m)
  assert.ok(bullet, 'could not locate the skills/war/SKILL.md `--ace` bullet (`  - **`--ace`` → next top-level `- **` bullet) — the extraction construct rotted')
  const b = norm(bullet[0])
  for (const [re, what] of [
    [/\*\*Residual rule:\*\*/, 'its `Residual rule:` tail'],
    [/With `run\.ace` off a defaulted absorb routes `phaseClose:true` to the sweep; the sweep and the terminal pass run regardless\./, 'the D14 ace-off sweep route'],
    [/→ `follow-up` with a `DEMOTE_REASONS` prefix, logged/, 'the DEMOTE_REASONS prefix on the demotion rung (PIN-15)'],
  ]) {
    assert.match(b, re, `the skills/war/SKILL.md \`--ace\` bullet must carry ${what} (D14/D13). Correct this row to a sanctioned rewording, never delete it`)
  }
})

// (adr-0013-phase-4) ADR 0013 carries the Phase 4 section — ace-off routing to the sweep and the
// demote-reason prefix — pinned by construct (the date-free H3 through the next `###` or `##`; the
// 2026-09-04 amendment, folded by ADR 0063). Its dated Decision-log line carries the folded title.
test('adr-0013-phase-4 — ADR 0013 carries the ace-off routing and demote-prefix section and its Decision-log line (Task 4.2)', () => {
  const block = adr0013.match(/^### Ace-off routing to the sweep and the demote-reason prefix(?:(?!\n#{2,3} )[\s\S])*/m)
  assert.ok(block, 'ADR 0013 must carry the `### Ace-off routing to the sweep and the demote-reason prefix` section (Task 4.2, folded)')
  const a = norm(block[0])
  for (const [re, what] of [
    [/`run\.ace` gates the per-task ace ladder only/, 'the run.ace scope clause (PIN-16)'],
    [/routes `phaseClose:true` to the phase-close sweep/, 'the ace-off sweep route (D14)'],
    [/the phase-close sweep and the terminal pass run regardless/, 'the sweep-and-terminal-pass-regardless clause'],
    [/"absorb requires --ace" demote arms in `workflow-template\.js` are retired/, 'the retired demote arms'],
    [/`DEMOTE_REASONS` prefix/, 'the demote-reason prefix (PIN-15)'],
    [/`demote:unclassified` \(itself a member\)/, 'the unclassified fallback'],
  ]) {
    assert.match(a, re, `the ADR 0013 Phase 4 section must carry ${what}`)
  }
  const lit = landDecisionSrc.match(/export const DEMOTE_REASONS = (\[[^\]]+\])/)
  assert.ok(lit, 'could not locate the `export const DEMOTE_REASONS = [...]` literal in land-decision.mjs')
  const canonical = JSON.parse(lit[1].replace(/'/g, '"'))
  assert.deepEqual(
    [...new Set(a.match(/demote:[a-z-]+/g) || [])].sort(),
    [...canonical].sort(),
    'the ADR 0013 Phase 4 section must enumerate exactly the canonical DEMOTE_REASONS members',
  )
  // The dated Decision-log line carries the folded title, so a legacy "ADR 0013 Amendment
  // (2026-09-04)" citation resolves under the dated citation form (ADR 0063).
  assert.match(adr0013, /^- 2026-09-04 · ace-off routing to the sweep and the demote-reason prefix/m,
    "ADR 0013's Decision log must carry the dated 2026-09-04 line for the folded Phase 4 section")
  // The Status line carries no currency clause after the fold (ADR 0063).
  // Sliced to the blank line that ends the wrapped Status paragraph, so a clause on any wrapped line reds.
  const statusStart = adr0013.indexOf('**Status:**')
  assert.ok(statusStart >= 0, "could not locate ADR 0013's `**Status:**` paragraph")
  const statusEnd = adr0013.indexOf('\n\n', statusStart)
  const status = norm(adr0013.slice(statusStart, statusEnd < 0 ? undefined : statusEnd))
  assert.ok(!/amended\s+2026-/.test(status), "ADR 0013's Status paragraph still carries a dated `amended` currency clause")
})

// (terminal-pass-term) GLOSSARY.md carries the Phase 5 glossary terms **Terminal pass** and
// **Carried queue** (plan 2026-09-03-in-band-absorb-default, Task 5.2; D3a/D3b), and the
// **sweep-raised finding** entry no longer claims "never aced, never re-queued" — on the merged arm
// a sweep-raised absorb joins the terminal pass (the retired merged-sweep demote arm's successor).
// Extracted by construct (bolded term to the next bolded term or `###` heading), never by line.
// ADR 0012's Decision item 4 names the terminal pass as that successor (the 2026-09-04
// cross-reference line, folded into the body by ADR 0063, with its dated Decision-log line).
test('terminal-pass-term — GLOSSARY.md carries **Terminal pass** and **Carried queue**, retires the sweep-raised never-re-queued sentence, and ADR 0012 names the successor (Task 5.2)', () => {
  const pick = (label, re) => {
    const m = glossaryMd.match(re)
    assert.ok(m, `could not locate the \`**${label}**\` glossary entry in GLOSSARY.md — the extraction construct rotted`)
    const e = norm(m[0])
    assert.match(e, /_Avoid_/, `the extracted **${label}** entry must span its \`_Avoid_\` line — extraction truncated`)
    return e
  }
  const tp = pick('Terminal pass', /^\*\*Terminal pass\*\*:[\s\S]*?(?=\n\*\*[^\n*]+\*\*|\n### )/m)
  for (const [re, what] of [
    [/one-hop ace commit plus one re-audit seat after the polish merge/, 'the one-hop definition (D3a)'],
    [/successor of the merged-sweep demote arm/, 'the successor clause (PIN-4)'],
    [/`aceEligible`/, 'the eligibility filter'],
    [/`Ace-Charge`/, 'the charge trailer'],
    [/forward-reverted/, 'the regression forward-revert'],
    [/`demote:terminal-pass`/, 'the final-phase demote prefix'],
    [/`run\.ace` off/, 'the ace-off convening clause (PIN-16)'],
    [/a second pass/, 'the one-pass-per-phase Avoid'],
  ]) assert.match(tp, re, `the GLOSSARY.md **Terminal pass** entry must carry ${what}`)
  const cq = pick('Carried queue', /^\*\*Carried queue\*\*:[\s\S]*?(?=\n\*\*[^\n*]+\*\*|\n### )/m)
  for (const [re, what] of [
    [/`carriedPhaseClose`/, 'the phase-return key (D3b)'],
    [/always present, `\[\]` when nothing was carried, so absence is never ambiguous/, 'the always-present empty-when-nothing-carried clause (a landed phase can carry)'],
    [/`args\.seededPhaseClose`/, 'the relaunch args key (PIN-5)'],
    [/held phase'?s whole queue/, 'the held-phase carry'],
    [/discarded sweep'?s absorbs/, 'the discard-arm carry'],
    [/non-final terminal pass'?s rows/, 'the terminal-pass carry'],
    [/approve trail never carries[^.]*`sweepApproved`[^.]*follow-up on any phase/, 'the approve-trail exception (`sweepApproved` demotes on any phase, #2247)'],
  ]) assert.match(cq, re, `the GLOSSARY.md **Carried queue** entry must carry ${what}`)
  // The two corrected carry-or-demote sentences (ace re-entry r3): the **Re-entry** budget-spent
  // route and the **Phase-close coherence sweep** discard clause each carry `carriedPhaseClose`
  // with its non-final qualifier. The lookahead is `**:`-anchored because the **Re-entry** body
  // opens a line with a bolded cross-reference (`**Absorb budget** (...)`) before its `_Avoid_`.
  const rr = pick('Re-entry', /^\*\*Re-entry\*\*:[\s\S]*?(?=\n\*\*[^\n*]+\*\*:|\n### )/m)
  assert.match(rr, /sweep-discard ⇒ carried on `carriedPhaseClose` \(non-final phase\) or `follow-up` \(final\)/, 'the GLOSSARY.md **Re-entry** entry must carry the budget-spent carry-or-demote route (`carriedPhaseClose`, non-final phase)')
  assert.match(rr, /approve trail \(`sweepApproved`[^)]*\), which demotes to `follow-up`\s+on any phase/, 'the GLOSSARY.md **Re-entry** entry must carry the approve-trail exception (#2247)')
  const pc = pick('Phase-close coherence sweep', /^\*\*Phase-close coherence sweep\*\*:[\s\S]*?(?=\n\*\*[^\n*]+\*\*:|\n### )/m)
  assert.match(pc, /queue carries on `carriedPhaseClose` \(non-final phase\) or demotes to follow-up \(final\)/, 'the GLOSSARY.md **Phase-close coherence sweep** entry must carry the discard-arm carry-or-demote clause (`carriedPhaseClose`, non-final phase)')
  assert.match(pc, /approve trail[^;]*`sweepApproved`[^;]*demotes to follow-up on any phase/, 'the GLOSSARY.md **Phase-close coherence sweep** entry must carry the approve-trail exception (#2247)')
  // The two sentences corrected at ace re-entry r3 (same revert-green rationale as the pair above):
  // the **Absorb budget** terminal-pass charge clause and the **Drain cause** carry route.
  const ab = pick('Absorb budget', /^\*\*Absorb budget\*\*:[\s\S]*?(?=\n\*\*[^\n*]+\*\*:|\n### )/m)
  assert.match(ab, /and the terminal pass, on the polish pseudo-task, telemetry only/, 'the GLOSSARY.md **Absorb budget** entry must charge the terminal pass on the polish pseudo-task, telemetry only')
  const dc = pick('Drain cause', /^\*\*Drain cause\*\*:[\s\S]*?(?=\n\*\*[^\n*]+\*\*:|\n### )/m)
  assert.match(dc, /carried on `carriedPhaseClose` on a non-final one/, 'the GLOSSARY.md **Drain cause** entry must carry the discard-route non-final carry clause (`carriedPhaseClose`)')
  // The retired sentence: OLD-absent on the sweep-raised entry, NEW-present in its place.
  const sr = glossaryMd.match(/^\*\*sweep-raised finding\*\*:[\s\S]*?(?=\n\*\*[^\n*]+\*\*|\n### )/m)
  assert.ok(sr, 'could not locate the `**sweep-raised finding**` glossary entry in GLOSSARY.md — the extraction construct rotted')
  const s = norm(sr[0])
  assert.doesNotMatch(s, /never aced, never re-queued/i, 'the GLOSSARY.md **sweep-raised finding** entry must retire "never aced, never re-queued" — a merged-arm absorb joins the terminal pass now (Task 5.2, PIN-4)')
  assert.match(s, /on the merged arm an absorb joins the terminal pass/, 'the GLOSSARY.md **sweep-raised finding** entry must carry the merged-arm terminal-pass route')
  assert.match(s, /on the discard arm it rides the carried queue \(non-final phase\) or demotes `demote:sweep-discarded`/, 'the GLOSSARY.md **sweep-raised finding** entry must carry the discard-arm carry-or-demote route')
  // ADR 0012: the successor, folded from its 2026-09-04 cross-reference line into Decision item 4
  // (ADR 0063), with the dated Decision-log line. Item 4 → item 5, by construct.
  const item4 = adr0012.match(/^4\. \*\*The terminal pass succeeds the merged-sweep demote arm\.\*\*[\s\S]*?(?=\n5\. \*\*)/m)
  assert.ok(item4, 'ADR 0012 must carry Decision item 4 naming the terminal pass (Task 5.2; folded 2026-09-04 cross-reference)')
  const it4 = norm(item4[0])
  for (const [re, what] of [
    [/merged-sweep demote arm[\s\S]*?is retired/, 'the retired-arm clause'],
    [/its successor is the terminal pass/, 'the successor clause'],
    [/once per phase/, 'the one-pass bound'],
    [/`carriedPhaseClose`/, 'the carry key'],
    [/2026-09-03-in-band-absorb-default\.md/, "the plan's file (the decision record it points at)"],
  ]) assert.match(it4, re, `ADR 0012 Decision item 4 must carry ${what}`)
  assert.match(adr0012, /^- 2026-09-04 · Cross-reference: the merged-sweep demote arm is retired/m,
    "ADR 0012's Decision log must carry the dated 2026-09-04 line for the folded cross-reference")
  assert.match(adr0012, /^- 2026-08-25 · Cross-reference: the routing taxonomy gains a fourth/m,
    "ADR 0012's Decision log must carry the dated 2026-08-25 line for the folded cross-reference")
})

// (sweep-exclusion-pin / lead-carry-pin / afk-ask-prefix-pin) THE LEAD LAUNCH AND RELAUNCH PROSE
// (plan 2026-09-03-in-band-absorb-default, End state 16 · Task 6.1; D3a/D3b/D6/D13, PIN-5/PIN-8).
// The engine reads `args.sweepExclude`, `args.seededPhaseClose`, and `args.finalPhase`; these rows
// pin the Lead-side duties that thread them. Extraction is construct-scoped (the launch paragraph,
// the Recovery-relaunch bullet, the Checkpoint ask-gate bullet), never whole-file, and every
// extraction spans its own tail marker (D26's non-vacuity floor). The new cold home
// `references/sweep-exclusion.md` is read directly (ADR 0042: the card carries the trigger
// pointer only, the body lives in references/).
const sweepExclusionMd = readFileSync(join(HERE, '..', 'references', 'sweep-exclusion.md'), 'utf8')

test('sweep-exclusion-pin — SKILL.md carries the ADR 0042 trigger pointer and sweep-exclusion.md carries the Lead duty (End state 16, D6, PIN-8)', () => {
  // The pointer sits in the per-phase launch paragraph (the one that threads the Workflow `args`),
  // in the fixed `when <trigger>, read references/<file>` shape (link form, as the card's siblings).
  const launch = skillMd.match(/^Run \*\*one Workflow per phase\*\*[^\n]*$/m)
  assert.ok(launch, 'could not locate the per-phase `Run **one Workflow per phase**` launch paragraph in SKILL.md — construct rotted')
  assert.match(launch[0], /as the Workflow `args`\./, 'the launch paragraph must span its `as the Workflow `args`.` marker — extraction truncated (non-vacuity floor)')
  assert.match(
    launch[0],
    /when launching under a campaign, read \[references\/sweep-exclusion\.md\]\(references\/sweep-exclusion\.md\)/i,
    'SKILL.md must carry the trigger pointer "when launching under a campaign, read [references/sweep-exclusion.md](references/sweep-exclusion.md)" in the launch paragraph (ADR 0042 shape; Task 6.1)',
  )
  // The card carries the pointer only — the duty body lives in references/ (no duplicated body).
  for (const literal of ['extractFilesFromPlanFile', 'campaign contention set empty for', 'no campaign contention set threaded']) {
    assert.ok(!skillMd.includes(literal), `SKILL.md carries the evicted-shape body literal "${literal}" — the duty lives in sweep-exclusion.md only (a duplicated body drifts)`)
  }
  const sx = norm(sweepExclusionMd)
  for (const [re, what] of [
    [/the exported `extractFilesFromPlanFile`/, 'the exported `extractFilesFromPlanFile` (campaign-ledger.mjs) as the footprint source'],
    [/import the function in a Node one-liner, do not add a verb/, 'the import-in-a-Node-one-liner instruction'],
    [/verb set is closed and stays so/, "the closed-verb-set clause (no new ledger CLI verb)"],
    [/import \{ extractFilesFromPlanFile \}|const \{ extractFilesFromPlanFile \} = await import\(/, 'the one-liner itself'],
    [/not this plan[^.]*not `landed`|\*\*not this plan\*\*[^.]*\*\*not `landed`\*\*/i, 'the entry filter (not this plan, not `landed`)'],
    [/\[\{ slug, files\[\], mode \}\]/, 'the `[{ slug, files[], mode }]` entry shape (late-defects PIN-22)'],
    [/Stored ledger `files` are the contention record, not this input/, 'the stored-`files`-are-not-this-input clause'],
    [/`campaign contention set empty for <n> entries`/, 'the empty-union log line'],
    [/`no campaign contention set threaded`/, 'the absent-ledger log line'],
    [/`sweepExcludeCount`/, 'the `sweepExcludeCount` manifest row'],
    [/`finalPhase`: the boolean threaded as `args\.finalPhase`[^;]*`null` when absent/, 'the `finalPhase` manifest row (null when absent)'],
  ]) assert.match(sx, re, `sweep-exclusion.md must carry ${what} (D6, PIN-8; Task 6.1)`)
  // schemas.md § Run manifest carries both rows inside the per-phase manifest block.
  const manifest = schemasMd.match(/^## Run manifest[\s\S]*?(?=\n## )/m)
  assert.ok(manifest, 'could not locate the `## Run manifest` section in schemas.md — construct rotted')
  const block = manifest[0].match(/```jsonc[\s\S]*?```/)
  assert.ok(block, 'the `## Run manifest` section lost its jsonc block')
  assert.match(block[0], /^\s*sweepExcludeCount: [^\n]*\| null,/m, 'the manifest jsonc block must carry the per-phase `sweepExcludeCount: … | null` row (PIN-8)')
  assert.match(block[0], /^\s*finalPhase: [^\n]*\| null,/m, 'the manifest jsonc block must carry the per-phase `finalPhase: … | null` row (D3a)')
  assert.match(norm(manifest[0]), /`sweepExcludeCount` \/ `finalPhase`[^.]*stamped at phase launch/, 'the `## Run manifest` section must carry the `sweepExcludeCount` / `finalPhase` stamp bullet')
  // schemas.md's own MUST-carry enumeration names the pair too (#2078 — deleting the two fields from
  // that bullet alone used to stay green while the comment below claimed either surface reds).
  const mustCarrySchemas = manifest[0].match(/^- \*\*MUST-carry\*\*[^\n]*$/m)
  assert.ok(mustCarrySchemas, 'could not locate the `- **MUST-carry**` bullet in schemas.md § Run manifest — construct rotted')
  assert.match(mustCarrySchemas[0], /`envelope` aggregates/, 'the schemas.md MUST-carry bullet must span its `envelope` aggregates tail — extraction truncated (non-vacuity floor)')
  for (const field of ['`sweepExcludeCount`', '`finalPhase`']) {
    assert.ok(mustCarrySchemas[0].includes(field), `the schemas.md MUST-carry bullet must list ${field} in the per-phase set (PIN-8; Task 6.1)`)
  }
  // run-manifest.md is the cold home of the per-stamp procedure (the mirror of the schemas.md rows):
  // its `At phase launch` bullet and its MUST-carry sentence must both name the pair, so a one-sided
  // revert of either surface reds here (phase-6 sweep finding: the cold home had no drift guard).
  const launchStamp = runManifestMd.match(/^- \*\*At phase launch\*\*[^\n]*$/m)
  assert.ok(launchStamp, 'could not locate the `- **At phase launch**` bullet in run-manifest.md — construct rotted')
  assert.match(launchStamp[0], /sweep-exclusion\.md/, 'the run-manifest.md `At phase launch` bullet must span its sweep-exclusion.md pointer tail — extraction truncated (non-vacuity floor)')
  for (const field of ['`sweepExcludeCount`', '`finalPhase`']) {
    assert.ok(launchStamp[0].includes(field), `the run-manifest.md \`At phase launch\` bullet must name ${field} as a launch-time stamp (PIN-8; Task 6.1)`)
  }
  const mustCarry = runManifestMd.match(/^Field names follow spec §4\.A[^\n]*$/m)
  assert.ok(mustCarry, 'could not locate the `Field names follow spec §4.A` MUST-carry sentence in run-manifest.md — construct rotted')
  assert.match(mustCarry[0], /\*\*top level\*\*/, 'the run-manifest.md MUST-carry sentence must span its `**top level**` tail — extraction truncated (non-vacuity floor)')
  for (const field of ['`sweepExcludeCount`', '`finalPhase`']) {
    assert.ok(mustCarry[0].includes(field), `the run-manifest.md MUST-carry sentence must list ${field} in the per-phase set (PIN-8; Task 6.1)`)
  }
  // The launch identity (#2485 D22, PIN-26): the three plugin fields ride the TOP-LEVEL list, the
  // tail after `**top level**`, so a name moved into the per-phase set reds here too.
  const topLevel = mustCarry[0].slice(mustCarry[0].indexOf('**top level**'))
  for (const field of ['`pluginRoot`', '`pluginVersion`', '`pluginSha`']) {
    assert.ok(topLevel.includes(field), `the run-manifest.md MUST-carry sentence must list ${field} on its top-level list (#2485 D22, PIN-26)`)
  }
  assert.match(topLevel, /optional, null-tolerated/, 'the run-manifest.md top-level list must mark the plugin fields optional and null-tolerated (the `workflowRunId` posture; #2485 D22)')
})

// (late-defect: exclusion mode doc) PIN-22: the sweep-exclusion.md one-liner writes mode "stacked" on
// every ledger entry, so a behavior row on a queued plan's file reaches the late-fix pass. The row reads
// the one-liner's `.map(` line inside the fenced bash block, so a one-liner that drops `mode` reds here
// even if the prose around it still names the mode.
test('late-defect: exclusion mode doc — the sweep-exclusion.md one-liner emits mode "stacked" on every entry, and the prose names the stacked/parallel split (PIN-22, D19)', () => {
  const block = sweepExclusionMd.match(/```bash\n([\s\S]*?)```/)
  assert.ok(block, 'could not locate the fenced bash one-liner in sweep-exclusion.md — construct rotted')
  assert.match(block[1], /console\.log\(JSON\.stringify\(out\)\)/, 'the bash block must span its console.log tail — extraction truncated (non-vacuity floor)')
  const map = block[1].match(/^\s*\.map\(\(p\) => \(\{[^\n]*\}\)\)$/m)
  assert.ok(map, 'could not locate the one-liner `.map((p) => ({ … }))` entry builder — construct rotted')
  assert.match(map[0], /slug: p\.slug, files: extractFilesFromPlanFile\(p\.plan\)/, 'the entry builder keeps slug and files')
  assert.match(map[0], /, mode: "stacked" \}\)\)$/, 'the entry builder must write mode: "stacked" on every entry (PIN-22)')
  const sx = norm(sweepExclusionMd)
  for (const [re, what] of [
    [/Each entry also carries `mode`: `stacked` or `parallel`/, 'the mode field sentence'],
    [/A `behavior` row on a stacked-owned file goes to the late-fix pass/, 'the stacked-owned behavior route'],
    [/A `cosmetic` or classless row on any listed file, stacked included, still demotes `demote:exclusion-set`/, 'the cosmetic route'],
    [/A hand-built entry with no `mode` reads `parallel`/, 'the absent-mode default'],
  ]) assert.match(sx, re, `sweep-exclusion.md must carry ${what} (D19, PIN-19)`)
  // Red proof by mutation: the same reads over a copy whose one-liner dropped mode.
  const dropped = block[1].replace(', mode: "stacked" }))', ' }))')
  assert.notEqual(dropped, block[1], 'the mutation target is the live one-liner')
  assert.ok(!/, mode: "stacked" \}\)\)$/m.test(dropped), 'the mutant one-liner fails the mode read')
})

test('lead-carry-pin — resume-and-recovery.md carries the relaunch carry steps: carriedPhaseClose → args.seededPhaseClose, finalPhase at every launch, the absorbCharges override, the transcript re-derivation residual (End state 16, D3a/D3b, PIN-5)', () => {
  // Per bullet, inside the `### Recovery relaunch` shared-mechanics list: the new bullet must span
  // its own tail marker (the re-derivation log line), so a truncated extraction reds here.
  const relaunch = resumeMd.match(/^### Recovery relaunch[\s\S]*?(?=\n### )/m)
  assert.ok(relaunch, 'could not locate the `### Recovery relaunch` section in resume-and-recovery.md — construct rotted')
  const bullet = relaunch[0].match(/^- \*\*Phase-close carry[\s\S]*?(?=\n- \*\*|\n\n)/m)
  assert.ok(bullet, 'could not locate the `- **Phase-close carry` bullet in the Recovery-relaunch shared mechanics — construct rotted')
  const b = norm(bullet[0])
  assert.match(b, /relaunch log names the re-derivation/, 'the Phase-close carry bullet must span its re-derivation tail — extraction truncated (non-vacuity floor)')
  for (const [re, what] of [
    [/`carriedPhaseClose`[^.]*landed or held/, "the every-phase-return clause (landed or held — a landed non-final phase can carry, D3a)"],
    [/Thread it \*\*verbatim\*\* into the next launch's `args\.seededPhaseClose`/, 'the verbatim `carriedPhaseClose` → `args.seededPhaseClose` threading step'],
    [/thread `args\.finalPhase` from the plan's phase count at \*\*every\*\* launch/, 'the `args.finalPhase`-at-every-launch sentence beside the seeding step'],
    [/Override `absorbCharges` through `args\.absorbCharges` \*\*only\*\* at a sanctioned relaunch/, 'the `absorbCharges`-override-only-at-a-sanctioned-relaunch note'],
    [/threw before returning has no phase return/, "the accepted residual's premise (a Workflow that threw has no phase return)"],
    [/re-derives the queue from the seats' audit verdicts in the run transcripts/, 'the transcript re-derivation residual'],
  ]) assert.match(b, re, `the resume-and-recovery.md Phase-close carry bullet must carry ${what} (Task 6.1)`)
})

test('afk-ask-prefix-pin — the SKILL.md Checkpoint `--afk` no-match arm files the unmatched ask as a follow-up with demote:ask-unruled-afk on the body prefix line, question preserved (End state 16, D13)', () => {
  const checkpoint = skillMd.match(/^## Checkpoint[\s\S]*?(?=\n## )/m)
  assert.ok(checkpoint, 'could not locate the `## Checkpoint` section in SKILL.md — construct rotted')
  // Per bullet (the ask ruling gate), spanning its `--afk` suppression-row tail — the D41 idiom.
  const bullet = checkpoint[0].match(/^- \*\*Ask ruling gate[\s\S]*?(?=\n- \*\*|\n## |$)/m)
  assert.ok(bullet, 'could not locate the ask ruling gate bullet in the `## Checkpoint` section — construct rotted')
  const b = norm(bullet[0])
  assert.match(b, /never mints one/, 'the ask ruling gate bullet must span its `--afk` suppression-row tail — extraction truncated (non-vacuity floor)')
  const posture = b.indexOf('`--afk` posture:')
  assert.ok(posture >= 0, 'the ask ruling gate bullet lost its `--afk` posture clause')
  const afk = b.slice(posture)
  assert.match(
    afk,
    /the unmatched ask files as a `follow-up` with `demote:ask-unruled-afk` on the body prefix line, question preserved/,
    'the Checkpoint `--afk` posture must carry the one no-match sentence: the unmatched ask files as a `follow-up` with `demote:ask-unruled-afk` on the body prefix line, question preserved (D13; Task 6.1)',
  )
  // The prefix is a DEMOTE_REASONS member (land-decision.mjs is canonical) — a misspelt prefix here
  // would file an issue the census cannot classify.
  const lit = landDecisionSrc.match(/export const DEMOTE_REASONS = (\[[^\]]+\])/)
  assert.ok(lit, 'could not locate the `export const DEMOTE_REASONS = [...]` literal in land-decision.mjs')
  assert.ok(JSON.parse(lit[1].replace(/'/g, '"')).includes('demote:ask-unruled-afk'), '`demote:ask-unruled-afk` must be a `DEMOTE_REASONS` member (land-decision.mjs)')
})

// (D17/D18/D19 — Task 11.2, #1989/#1664/#1914) THE SPLIT BOUNDARY ON THE DOCTRINE SURFACES. The
// OLD `one rebuttal round` wording is KEPT by the 2026-09-06 Q2 ruling, so the decisive assert is
// the NEW sentence present on both surfaces (0 hits at ffb3ab6), matched RAW so it holds exactly
// where the plan's `grep -c` form holds, plus the one OLD-absent leg on the sentence that DID
// change — the SKILL.md tail `rebuttal round** → resolve or escalate` (1 hit at ffb3ab6; it
// omitted the fix round; PIN-8). Each surface is extracted by construct, never by line.
test('D17 (2026-09-06 engine-and-audit-verdict-integrity plan) — the split boundary reads `rebuttal first, then fix round when all surviving blockers have a suggested_fix` on SKILL.md and design.md; the fix-less SKILL.md tail is retired (#1989, Task 11.2)', () => {
  const NEW = 'rebuttal first, then fix round when all surviving blockers have a suggested_fix'
  // skills/war/SKILL.md — the `- **Audits**` bullet.
  const audits = skillMd.match(/^- \*\*Audits\*\*[^\n]*/m)
  assert.ok(audits, 'could not locate the `- **Audits**` bullet in SKILL.md — construct rotted')
  assert.ok(audits[0].includes('**one rebuttal round**'), 'the Audits bullet must keep `**one rebuttal round**` (the 2026-09-06 Q2 ruling keeps the rebuttal)')
  assert.ok(audits[0].includes(NEW), `the Audits bullet must state \`${NEW}\` (0 hits at ffb3ab6; D17, PIN-29)`)
  assert.match(audits[0], /fix-less survivor escalates/, 'the Audits bullet must state that a fix-less survivor still escalates (D18)')
  assert.ok(
    !skillMd.includes('rebuttal round** → resolve or escalate'),
    'the OLD fix-less tail `rebuttal round** → resolve or escalate` must be gone from SKILL.md (OLD-absent, base-verified 1 hit at ffb3ab6; PIN-8)',
  )
  // skills/war/references/design.md — the `- **Auditors**` bullet and the row-12 table row.
  const auditors = designRefMd.match(/^- \*\*Auditors\*\*[^\n]*/m)
  assert.ok(auditors, 'could not locate the `- **Auditors**` bullet in design.md — construct rotted')
  assert.ok(auditors[0].includes('**one rebuttal round**'), 'the design.md Auditors bullet must keep `**one rebuttal round**`')
  assert.ok(auditors[0].includes(NEW), `the design.md Auditors bullet must state \`${NEW}\` (0 hits at ffb3ab6)`)
  const row12 = designRefMd.match(/^\| 12 \| Audit independence \|[^\n]*/m)
  assert.ok(row12, 'could not locate the `| 12 | Audit independence |` row in design.md — construct rotted')
  assert.ok(row12[0].includes('one rebuttal round'), 'the design.md row 12 must keep `one rebuttal round`')
  assert.ok(row12[0].includes(NEW), `the design.md row 12 must state \`${NEW}\` (0 hits at ffb3ab6)`)
  // The §4 step 3 and schemas.md gate-rule stragglers (survey-derived): the still-split-escalate arm is retired.
  assert.ok(!designRefMd.includes('still-split-escalate'), 'the retired `still-split-escalate` arm must be gone from design.md §4 step 3 (OLD-absent, base-verified 1 hit; PIN-8)')
  assert.ok(!schemasMd.includes('still-split (escalate)'), 'the retired `still-split (escalate)` arm must be gone from schemas.md’s gate rule (OLD-absent, base-verified 1 hit; PIN-8)')
  // GLOSSARY.md — the two Phase 11 glossary entries (bolded term → next bolded term or `###`).
  for (const [term, keys] of [
    ['Decision-forked finding', [[/escalate_reason/, 'the escalate_reason carrier'], [new RegExp(NEW), 'the D17 sentence'], [/never escalates/, 'the mechanical-never-escalates arm'], [/two-sided boundary/, 'the two-sided boundary name']]],
    ['Seat-conflict ask', [[/parkAsk/, 'the parkAsk route'], [/fix-now \/ follow-up-and-merge fork/, 'the ask fork'], [/strike-list gate/, 'the interactive ruling site'], [/#1914/, 'the source issue']]],
  ]) {
    const block = glossaryMd.match(new RegExp(`^\\*\\*${term}\\*\\*[\\s\\S]*?(?=\\n\\*\\*[^\\n*]+\\*\\*|\\n### )`, 'm'))
    assert.ok(block, `could not locate the \`**${term}**\` glossary entry in GLOSSARY.md — construct rotted (Task 11.2)`)
    for (const [re, what] of keys) assert.match(norm(block[0]), re, `GLOSSARY.md's **${term}** entry must carry ${what}`)
  }
  // The reconciled Lead arms: resume-and-recovery.md's plan-defect stop-here arm and war-review's grind row.
  assert.match(norm(resumeMd), /escalated\[\]` record carries a seat's `escalate_reason` \(a \*\*decision-forked\*\* blocking finding/, "resume-and-recovery.md's step-1 adjudication arm must read a seat's escalate_reason as plan-shaped (D18)")
  assert.match(norm(warReviewSkillMd), /Two-sided boundary/, "war-review's grind row must be re-pointed at the two-sided boundary (D18)")
  // ADR 0013 — Decision 4 edited in place (the living-ADR ruling) and the dated Decision-log line.
  // The key reads Decision 4 alone, extracted by its numbered item (#2266): the whole body would let
  // another section satisfy it.
  const d4 = adr0013Body.match(/\n4\. \*\*Findings route[\s\S]*?(?=\n5\. \*\*)/)
  assert.ok(d4, 'could not locate ADR 0013 Decision 4 (`4. **Findings route` → `5. **`) — the construct rotted (non-vacuity floor)')
  assert.ok(d4[0].length < adr0013Body.length, 'ADR 0013 Decision 4 extraction is the whole body — the item bound failed (non-vacuity floor)')
  assert.match(norm(d4[0]), /blockers ALL carry a concrete in-file `suggested_fix`/, "ADR 0013 Decision 4 must carry the in-place two-sided boundary (D17/D18/D19; no dated amendment)")
  assert.match(adr0013, /^## Decision log$/m, 'ADR 0013 must carry a `## Decision log` section (the 2026-09-06 living-ADR ruling)')
  assert.match(adr0013, /^- 2026-09-08 · Decision 4 edited in place/m, "ADR 0013's Decision log must carry the dated Task 11.2 line")
})

// (D17 sibling, Task 11.2 a6 re-entry; widened by #2276) The default roster's enumerated lens list
// is restated on design.md §4 step 3, README.md's **Audits** bullet and design.md decision row 16
// (Lens catalog). war-config.mjs's header rule: every prose surface restating a DEFAULTS value
// carries a pin row. This row binds each surface's list to `DEFAULTS.audit.roster` so a
// default-roster flip reds every doc (default-flip-must-audit-all-doc-surfaces).
test('D17 sibling — design.md §4 step 3, README.md Audits bullet and design.md row 16 restate DEFAULTS.audit.roster on all three surfaces (five lenses at deep)', () => {
  const cfg = DEFAULTS.audit.roster
  const lenses = cfg.map((r) => r.lens)
  assert.equal(cfg.length, 5, 'the surfaces say `five` — DEFAULTS.audit.roster must carry five entries')
  assert.ok(cfg.every((r) => r.depth === 'deep'), 'design.md §4 step 3 and README.md say `at `deep`` — every DEFAULTS.audit.roster entry must be depth `deep`')
  // design.md §4 step 3.
  const m = designRefMd.match(/The default roster is five seats \(([^)]+)\) at `deep`/)
  assert.ok(m, 'could not locate `The default roster is five seats (...) at `deep`` in design.md §4 step 3 — construct rotted')
  assert.deepEqual(m[1].split(' / ').map((l) => l.trim()), lenses, 'design.md §4 step 3\'s lens list must equal DEFAULTS.audit.roster in order (war-config.mjs)')
  // README.md — the `- **Audits** —` bullet (by construct: the bullet line), then its default-roster clause.
  const audits = readmeMd.match(/^\s*- \*\*Audits\*\* —[^\n]*/m)
  assert.ok(audits, 'could not locate the `- **Audits** —` bullet in README.md — construct rotted')
  const r = audits[0].match(/the default roster is the five-seat set in `DEFAULTS\.audit\.roster` \(([^)]+)\) at `deep`/)
  assert.ok(r, 'could not locate `the default roster is the five-seat set in `DEFAULTS.audit.roster` (...) at `deep`` in the README.md Audits bullet — construct rotted')
  assert.deepEqual(r[1].split(',').map((l) => l.trim().replace(/^`|`$/g, '')), lenses, 'the README.md Audits bullet\'s lens list must equal DEFAULTS.audit.roster in order (#2276)')
  // design.md decision row 16 (Lens catalog).
  const row16 = designRefMd.match(/^\| 16 \| Lens catalog \|[^\n]*/m)
  assert.ok(row16, 'could not locate the `| 16 | Lens catalog |` row in design.md — construct rotted')
  const d = row16[0].match(/the default five \(([^)]+)\)/)
  assert.ok(d, 'could not locate `the default five (...)` in design.md row 16 — construct rotted')
  assert.deepEqual(d[1].split('/').map((l) => l.trim()), lenses, 'design.md row 16\'s lens list must equal DEFAULTS.audit.roster in order (#2276)')
})

// (D20, Task 12.2 — release-slot eligibility by literal, not by file; #2000, PIN-24) The NEW rule
// lives INSIDE disposition-eligibility.md's absorb blockquote (the same block the write-footprint
// row extracts, so a blank line or a `- ` bullet before it would red that row), GLOSSARY.md carries
// the **Version-literal guard** entry de-mirrored to `RELEASE_SLOT_FILES` and
// `version-slots.test.mjs`, ADR 0013's Decision 5 is edited in place with a dated Decision-log line,
// and SKILL.md's `--ace` bullet drops its file-based routing clause. OLD-absent (rule 6, base
// `ffb3ab6`): the retired clause `or a release-slot filename routes to the` was present in the
// `--ace` bullet at the task base; the eligibility doc never carried a `touches no version/release
// slot` sentence there, so the decisive assert is the NEW rule beside the unchanged
// `barrier:release-slot` bullet. The barrier bullet itself stays byte-stable: `plugin.json` /
// `marketplace.json` only.
test('D20 — release-slot eligibility by literal: eligibility absorb block (its RELEASE_SLOT_FILES key scoped to the Release-slot eligibility sentence), GLOSSARY.md Version-literal guard and Disposition entries, ADR 0013 Decision 5 + log line, and the retired SKILL.md `--ace` routing clause', () => {
  const block = eligibilityRef.match(/`disposition:'absorb'`[\s\S]*?(?=\n\n|\n- )/)
  assert.ok(block, "could not locate the `disposition:'absorb'` block in disposition-eligibility.md — construct rotted")
  const b = norm(block[0])
  // #2288: the block's first paragraph already names `RELEASE_SLOT_FILES` (the orchestrator's
  // release-slot refusal), so a whole-block key passes even if the D20 sentence drops its de-mirror.
  // The key reads the first sentence after the bold `Release-slot eligibility by literal` label.
  const slot = b.match(/\*\*Release-slot eligibility by literal[^*]*\*\* ([\s\S]*?\.)(?= |$)/)
  assert.ok(slot, 'could not locate the `**Release-slot eligibility by literal …**` sentence inside the absorb blockquote — construct rotted (non-vacuity floor)')
  assert.match(slot[1], /refuse by filename/, 'the extracted Release-slot eligibility sentence must span its `refuse by filename` clause — extraction truncated (non-vacuity floor)')
  assert.match(slot[1], /`RELEASE_SLOT_FILES`/, 'the Release-slot eligibility sentence must name the de-mirrored basename source `RELEASE_SLOT_FILES` (D20, #2288)')
  for (const [re, what] of [
    [/version literal/i, 'the by-literal rule (`version literal`)'],
    [/`version-slots\.test\.mjs`/, 'the merge guard `version-slots.test.mjs`'],
    [/CHANGELOG head heading/, 'the CHANGELOG head-heading literal'],
    [/`## Status`/, 'the README `## Status` token'],
  ]) assert.match(b, re, `disposition-eligibility.md's absorb blockquote must carry ${what} (D20) — inside the block, never after a blank line or a bullet`)
  assert.match(b, /write footprint/i, 'the write-footprint sentence must stay inside the same absorb block (the D20 line lands beside it, not in a new paragraph)')
  const barrier = eligibilityRef.match(/^- `barrier:release-slot` — .*$/m)
  assert.ok(barrier, 'the `barrier:release-slot` bullet must stay in `## Barrier list`')
  assert.match(barrier[0], /`plugin\.json` \/ `marketplace\.json`/, 'the `barrier:release-slot` bullet names the two pure version-slot JSONs only (D20 leaves it unchanged)')
  assert.ok(!/README|CHANGELOG/.test(barrier[0]), 'the `barrier:release-slot` bullet must not widen to README/CHANGELOG (by-literal eligibility, PIN-24)')
  // GLOSSARY.md — the glossary entry, de-mirrored (names the source and the guard, never the basenames as a list).
  const entry = glossaryMd.match(/^\*\*Version-literal guard\*\*[\s\S]*?(?=\n\*\*[^\n*]+\*\*|\n### )/m)
  assert.ok(entry, 'could not locate the `**Version-literal guard**` glossary entry in GLOSSARY.md — construct rotted (Task 12.2)')
  const e = norm(entry[0])
  assert.match(e, /_Avoid_/, 'the extracted **Version-literal guard** entry must span its `_Avoid_` line — extraction truncated')
  for (const [re, what] of [
    [/`RELEASE_SLOT_FILES`/, 'the de-mirrored basename source'],
    [/version-slots\.test\.mjs/, 'the merge guard'],
    [/version literal/i, 'the by-literal rule'],
    [/ADR 0013/, 'the ADR pointer'],
  ]) assert.match(e, re, `GLOSSARY.md's **Version-literal guard** entry must carry ${what} (D20)`)
  // GLOSSARY.md **Disposition** — the scope widening #2660 asked for: the routing entry states the D20
  // rule and never routes a release-slot-adjacent absorb to the sweep (#2287).
  const disp = glossaryMd.match(/^\*\*Disposition\*\* \([^\n]*\):[\s\S]*?(?=\n\*\*[^\n*]+\*\*|\n### )/m)
  assert.ok(disp, 'could not locate the `**Disposition** (…):` glossary entry in GLOSSARY.md — construct rotted')
  const d = norm(disp[0])
  assert.match(d, /_Avoid_/, 'the extracted **Disposition** entry must span its `_Avoid_` line — extraction truncated')
  assert.match(d, /`RELEASE_SLOT_FILES` basenames refuse by filename/, "GLOSSARY.md's **Disposition** entry must state the D20 rule (only the `RELEASE_SLOT_FILES` basenames refuse by filename)")
  assert.doesNotMatch(norm(glossaryMd), /release-slot-adjacent/, 'GLOSSARY.md still routes a release-slot-adjacent absorb to the sweep (#2287, OLD-absent)')
  // ADR 0013 — Decision 5 edited in place (the living-ADR ruling) and the dated Decision-log line.
  assert.ok(adr0013Body.length < adr0013.length, "ADR 0013: the record sections were not removed — the body cannot be scoped (fail closed)")
  assert.ok(adr0013Body.length > 2000, 'ADR 0013: the body (records removed) did not extract (non-vacuity guard)')
  // The Decision 5 keys read Decision 5 alone, extracted by its numbered item (#2266).
  const d5 = adr0013Body.match(/\n5\. \*\*[\s\S]*?(?=\n6\. \*\*)/)
  assert.ok(d5, 'could not locate ADR 0013 Decision 5 (`5. **` → `6. **`) — the construct rotted (non-vacuity floor)')
  assert.ok(d5[0].length < adr0013Body.length, 'ADR 0013 Decision 5 extraction is the whole body — the item bound failed (non-vacuity floor)')
  const d5n = norm(d5[0])
  assert.match(d5n, /Release-slot eligibility is otherwise by literal, not by file/, 'ADR 0013 Decision 5 must carry the in-place by-literal rule (D20; no dated amendment)')
  assert.match(d5n, /`version-slots\.test\.mjs`/, 'ADR 0013 Decision 5 must name `version-slots.test.mjs` as the merge guard')
  assert.ok(!/README and other shared files route to the phase-close sweep instead of being refused/.test(d5n), "ADR 0013 Decision 5's retired file-based routing sentence must be gone (OLD-absent, in-place edit)")
  // OLD-absent keys keep the whole-body scope too: a narrow scope would let the retired sentence return elsewhere.
  assert.ok(!/README and other shared files route to the phase-close sweep instead of being refused/.test(norm(adr0013Body)), "ADR 0013's retired file-based routing sentence must be gone from the whole body, not only Decision 5 (OLD-absent)")
  assert.match(adr0013, /^- 2026-09-08 · Decision 5 edited in place/m, "ADR 0013's Decision log must carry the dated Task 12.2 line")
  // SKILL.md — the `--ace` bullet's file-based routing clause is retired (OLD-absent, present at ffb3ab6).
  assert.ok(!/or a release-slot filename routes to the/.test(norm(skillMd)), "skills/war/SKILL.md's `--ace` bullet must no longer route by release-slot filename (OLD-absent; D20)")
  assert.match(skillMd, /`phaseClose:true` routes to the \*\*phase-close queue\*\* instead/, "the `--ace` bullet keeps the `phaseClose:true` routing sentence without the filename arm")
})


test('#2300: canonical launch surfaces use the fresh-ID producer and never waive identity for explicit paths', () => {
  const skill = readFileSync(join(HERE, '../SKILL.md'), 'utf8')
  const identity = readFileSync(join(HERE, '../references/launch-identity.md'), 'utf8')
  assert.match(skill, /node "\$\{CLAUDE_PLUGIN_ROOT\}\/skills\/war\/assets\/new-run-id\.mjs"/)
  assert.match(identity, /new-run-id\.mjs/)
  assert.match(identity, /same-journal.*retains both ID and staged bytes/)
  assert.match(skill, /Explicit `branch`\+`worktree` waives only path derivation.*never `runId` or numeric `phase.id`/)
  assert.doesNotMatch(skill, /unless every task carries an explicit/)
  for (const file of ['../SKILL.md', '../references/run-manifest.md', '../references/staged-script.md',
    '../references/resume-and-recovery.md', '../references/schemas.md']) {
    const text = readFileSync(join(HERE, file), 'utf8')
    assert.match(text, /launch-identity\.md/, file + ' points to the canonical mint/persist/replay procedure')
    assert.doesNotMatch(text, /runId` = `<plan-slug>-<YYYY-MM-DD>/, file + ' cannot define a repeating fresh ID')
  }
  // ADR 0037 decision 3 states fresh execution identity in place (the 2026-09-11 amendment, folded by
  // ADR 0063): the UUID producer, and no date-based runId format.
  const decision3 = adr0037.match(/^3\. \*\*Write-if-absent[\s\S]*?(?=\n4\. \*\*)/m)
  assert.ok(decision3, 'could not locate ADR 0037 decision 3 (`3. **Write-if-absent` → `4. **`)')
  assert.match(decision3[0], /\*\*Fresh execution identity \(#2300\)\.\*\*[\s\S]*new-run-id\.mjs/)
  assert.doesNotMatch(decision3[0], /runId` is `<plan-slug>-<YYYY-MM-DD>`/, 'ADR 0037 decision 3 still states the retired date-based runId')
  assert.match(adr0037, /^- 2026-09-11 · fresh execution identity · #2300/m)
})


test('#2300: review selection treats legacy and UUID run IDs as opaque', () => {
  const review = readFileSync(join(HERE, '../../war-review/SKILL.md'), 'utf8')
  assert.doesNotMatch(review, /`runId` date/)
  assert.match(review, /ties broken by ascending ASCII filename order/)
})


// ---- #2545 parts 1 and 2: the Lead's seat model duty ----
// ADR 0056 lowered the auditor default on the condition that the Lead keeps opus on boundary-heavy
// seats. The duty rides Decompose step 2, where the Lead composes rosters. The boundary list keeps
// one home, the rule in design.md's Audit step, so step 2 points there and must not restate it.
const decomposeStep2 = () => {
  const m = skillMd.match(/^2\. Seed each task's \*\*roster\*\*.*$/m)
  assert.ok(m, 'could not locate Decompose step 2 in SKILL.md')
  return m[0]
}

test('#2545/#2534: Decompose step 2 carries the per-seat tier choice, the boundary floor, and the pointer to the boundary rule', () => {
  const step = decomposeStep2()
  assert.match(step, /Seat tier, under every policy \(ADR 0056, #2534\)/, 'the choice must bind every rosterPolicy, not only auto')
  assert.match(step, /pick each seat's `tier` the way you pick its lens and depth: `"low"` \(`agents\.auditor\.low`, else the auditor model\) for a routine seat, `"high"` \(`agents\.auditor\.high`\)/,
    'step 2 must give the Lead the choice of tier per seat, like lens and depth (#2534 ruling)')
  assert.match(step, /state the choice in a one-line rationale/, 'step 2 must put the choice in a rationale line under every policy')
  assert.match(step, /classify each seat as routine or boundary-heavy by the boundary rule in the Audit step of \[references\/design\.md\]\(references\/design\.md\)/,
    'step 2 must make the Lead classify each seat by the rule at its pointer to design.md')
  assert.match(step, /give each boundary-heavy seat `tier: "high"`, and if its resolved model \(its own `model`, else its tier's model\) still ranks below opus, set `model: "opus"`, explicit config pins included \(a `fable` tier stays\)/,
    'the boundary floor must raise a seat below opus, pins included, and must never lower a stronger tier')
  assert.match(step, /those seats on `tier: "high"`/, 'step 2 must name the tier a nominated widened seat runs on')
})

test('#2545 part 4: the approval gate roster proposal prints each seat\'s resolved model', () => {
  const m = skillMd.match(/^6\. Present the DAG.*$/m)
  assert.ok(m, 'could not locate Decompose step 6 in SKILL.md')
  assert.match(m[0], /The roster proposal prints each seat's lens, depth, tier and resolved model and effort \(its own `model`\/`effort`, else its tier's,/,
    'the gate must print the resolved model of every seat before approval')
  assert.match(m[0], /with a high tier below the auditor model shown as the auditor tier/, 'the gate print must follow the spawnSeat clamp (#2534)')
  assert.match(decomposeStep2(), /lifted to the auditor tier when it ranks below it/, 'step 2 must name the high-tier clamp')
})

test('#2545 part 3: SKILL.md relays the launch check boundary warning and never blocks on it', () => {
  assert.match(skillMd, /Relay each `warning:` line it prints to the operator: a task with a boundary signal and no seat at opus or above \(ADR 0056\)\. A warning never blocks dispatch\./,
    'the Lead must relay the warning, and the warning must stay advisory')
})

test('#2545: the boundary list has one home, design.md, and step 2 does not restate it', () => {
  const design = readFileSync(join(HERE, '../references/design.md'), 'utf8')
  const audit = design.match(/^3\. \*\*Audit \(per task\):\*\*.*$/m)
  assert.ok(audit, 'could not locate the Audit (per task) step in design.md')
  assert.match(audit[0], /boundary-heavy seat \(security, parsing, Git or filesystem, recovery or state-machine work\) `tier: "high"`, and `model: "opus"` too if its resolved model still ranks below opus/,
    'design.md must keep the boundary list and its opus routing in the Audit step')
  assert.match(audit[0], /Raise only a seat whose resolved model ranks below opus .*an explicit pin below opus rises, and a `fable` tier stays/,
    'design.md must state the rank condition, because a Lead reads this rule on its own')
  for (const term of ['security', 'parsing', 'filesystem', 'recovery', 'state-machine']) {
    assert.ok(!decomposeStep2().includes(term), 'step 2 restates the boundary list term: ' + term)
  }
})

// ---- #1776: the assert-args-complete cold prose ----
test('#1776: SKILL.md keeps the preflight invocation and a trigger pointer, and staged-script.md holds the cold prose', () => {
  const staged = readFileSync(join(HERE, '../references/staged-script.md'), 'utf8')
  assert.match(skillMd, /Run `node "\$\{CLAUDE_PLUGIN_ROOT\}\/skills\/war\/assets\/assert-args-complete\.mjs" <args-file>`/,
    'SKILL.md must keep the preflight invocation')
  assert.match(skillMd, /Dispatch only on exit 0; when it exits non-zero or you injected an approved stage into the staged script, read \[references\/staged-script\.md\]\(references\/staged-script\.md\)/,
    'SKILL.md must keep the stop rule and the trigger pointer')
  for (const moved of ['By default it reads the SHIPPED template', 're-run with `--template', 'Exit 0 ⇒ dispatch', 'exit 1 ⇒', 'exit 2 ⇒ a tooling error', 'This preflight is the belt']) {
    assert.ok(!skillMd.includes(moved), 'SKILL.md still carries the moved prose: ' + moved)
    assert.ok(staged.includes(moved), 'staged-script.md must carry the moved prose: ' + moved)
  }
})

// ---- #2534 item 23b: /snipe and /zero-in seats step down a rung ----
// The low and high rungs let the Lead step a lens down before it narrows the panel (operator ruling 2026-11-03).
test('#2534 item 23b: /snipe picks each seat rung and depth with its lens, and never pins one tier for every seat', () => {
  const snipe = readFileSync(join(HERE, '../../snipe/SKILL.md'), 'utf8')
  assert.ok(!snipe.includes('spawn with exactly that tier, never your own choice'), 'the one-tier rule is retired')
  assert.match(snipe, /`tiers\.high` equals `tier`, and `tiers\.low` is `agents\.snipe\.low`, clamped to the high rung/)
  assert.match(snipe, /Pick each seat's rung and depth with its lens: `tiers\.high` or `tiers\.low`, and `deep` or `neighbors`, with the choice in the same rationale/)
  assert.match(snipe, /A boundary-heavy seat \(the boundary rule in the Audit step of `skills\/war\/references\/design\.md`\) takes the high rung at `deep`/)
  assert.match(snipe, /Per-seat verdict line \(lens, rung, depth, verdict, and the model\/effort it ran at\)/, 'the report prints each seat model')
  assert.match(snipe, /depth: `<depth>`\./, 'the dispatched prompt carries the chosen depth')
  assert.match(snipe, /In a later `\/zero-in` round, its step-down ladder sets each lens's rung and depth/, 'round 1 of a /zero-in run uses the section 3 pick rule')
})

test('#2534 item 23b: /zero-in steps a quiet lens down one rung per round before it drops the seat', () => {
  const loop = readFileSync(join(HERE, '../../zero-in/SKILL.md'), 'utf8').split('## 4.')[1].split('## 5.')[0]
  assert.match(loop, /A lens that found a Critical, Major or Minor last round returns to or stays on the high rung at `deep`, and a round never drops it/)
  assert.match(loop, /A later round uses only the lenses the ladder keeps, so never refill a dropped seat with `auto`/, 'a dropped seat stays dropped')
  assert.match(loop, /a `named` lens steps down but stops at low at `neighbors`/, 'a named lens is never dropped')
  assert.match(loop, /A lens that found only Nits or nothing steps down one rung: high at `deep`, then low at `deep`, then low at `neighbors`, then dropped/)
  assert.doesNotMatch(loop, /uses fewer seats if the findings narrow/, 'the narrowing rule is retired')
  assert.match(loop, /In round 1, fill the other seats with `auto`/, 'the auto fill is scoped to round 1, beside the no-refill rule')
  assert.doesNotMatch(loop, /(^|\. )Fill the other seats with `auto`/m, 'no unscoped auto fill remains')
  assert.match(loop, /In a later round, that added `auto` seat runs at low at `neighbors` and is not a kept lens\. If its lens found a Critical, Major or Minor, that lens joins the kept lenses at high at `deep`/)
  assert.match(loop, /A quiet lens at high at `neighbors` steps to low at `neighbors`/, 'every start state has a next rung')
  assert.match(loop, /In a later round, pass the kept-lens count as `<seats>`, plus one for the added `auto` seat of a lone non-catalog lens/, 'a later round never asks /snipe for refill seats')
})

// ---- late-defect: doctrine (plan 2026-11-04-late-defects-fixed-in-run, Task 6.2, End state 11) ----
// The Lead's half of the late-defect contract: the objective (PIN-1), the carriedTasks → args.seededTasks
// thread (D9) and the behavior leg of the follow-up filing floor. The detail lives in
// references/late-defects.md behind trigger pointers (ADR 0042), so each row reads the operative
// surface for the binding sentence and the reference for the detail. Read lazily, so a missing file reds
// these rows with ENOENT and leaves the rest of the suite running.
const lateDefectsRead = () => readFileSync(join(HERE, '..', 'references', 'late-defects.md'), 'utf8')
const LATE_DEFECTS_POINTER = /read \[references\/late-defects\.md\]\(references\/late-defects\.md\)/
// The behavior leg of the floor, as one predicate, so the live bullet and the pre-change mutant run
// through the same reads: the leg names the projection, the behavior class, the retired sufficiency of a
// non-null issue, and both rulings.
const floorCoversBehavior = (b) =>
  /`handoff\.followUps\[\]` holds one entry per filed issue, and when an entry or any of its `merged\[\]` rows carries/.test(b) &&
  !/at the same index/.test(b) &&
  /`findingClass: 'behavior'`/.test(b) &&
  /a non-null `issue` alone no longer passes/.test(b) &&
  /fix-now \(a seeded task\)/.test(b) &&
  /accept-with-a-written-reason/.test(b)
const floorBullet = () => {
  const checkpoint = skillMd.match(/^## Checkpoint[\s\S]*?(?=\n## )/m)
  assert.ok(checkpoint, 'could not locate the SKILL.md `## Checkpoint` section — construct rotted')
  const bullet = checkpoint[0].match(/^- \*\*Follow-up filing floor[\s\S]*?(?=\n- \*\*|\n## |$)/m)
  assert.ok(bullet, 'could not locate the follow-up filing floor bullet in `## Checkpoint` — construct rotted')
  return norm(bullet[0])
}

test('late-defect: doctrine objective — SKILL.md states the run objective (PIN-1) over a trigger pointer, and late-defects.md carries it with the never-dropped rule', () => {
  const lead = skillMd.match(/^You are the \*\*Lead\*\*[\s\S]*?(?=\n## )/m)
  assert.ok(lead, 'could not locate the SKILL.md Lead preamble (from "You are the **Lead**" to the first `## `) — construct rotted')
  const obj = norm(lead[0]).match(/\*\*Objective \(PIN-1, ADR 0058\):\*\*[^\n]*?late-defects\.md\)\./)
  assert.ok(obj, 'the SKILL.md Lead preamble must carry the `**Objective (PIN-1, ADR 0058):**` paragraph ending in its late-defects.md pointer')
  for (const [re, what] of [
    [/a real behavior defect the run finds is fixed in the run, before land\./, 'the fixed-in-the-run objective'],
    [/If its fix rounds run out, it carries to the next phase or holds the final phase for your ruling\./, 'the carry-or-hold cap rule'],
    [/Filing it is the last resort, with a stated reason\./, 'the last-resort filing rule'],
    [/When a late defect is carried, held or filed, read \[references\/late-defects\.md\]/, 'the `when <trigger>, read` pointer'],
  ]) assert.match(obj[0], re, `the SKILL.md objective must carry ${what} (PIN-1)`)
  const ld = norm(lateDefectsRead())
  assert.match(ld, /A late defect is never dropped: it is fixed, carried, held or filed with a stated reason \(PIN-1\)\./, 'late-defects.md carries the never-dropped rule')
  assert.match(ld, /A cosmetic row, and a row with no `findingClass`, keep today's routes\./, 'late-defects.md scopes the objective to behavior rows')
})

test('late-defect: doctrine thread — SKILL.md threads carriedTasks as args.seededTasks beside the seededPhaseClose sentence, at every launch, and resume-and-recovery.md and late-defects.md carry the relaunch order (D9, PIN-9)', () => {
  const line = skillMd.split('\n').find(l => l.includes('verbatim as `args.seededPhaseClose`'))
  assert.ok(line, 'could not locate the SKILL.md `carriedPhaseClose` → `args.seededPhaseClose` sentence — construct rotted')
  const l = norm(line)
  const seeded = l.indexOf('verbatim as `args.seededPhaseClose`')
  const thread = l.search(/Thread the prior phase return's `carriedTasks` verbatim as `args\.seededTasks` at every launch, landed or held, plus each behavior follow-up you ruled fix-now/)
  assert.ok(thread > seeded, 'the carriedTasks → args.seededTasks thread must follow the seededPhaseClose sentence on the same per-phase launch line (D9)')
  assert.ok(thread - seeded < 400, 'the carriedTasks thread must sit next to the seededPhaseClose sentence, not elsewhere on the line')
  const relaunch = resumeMd.match(/^### Recovery relaunch[\s\S]*?(?=\n### )/m)
  assert.ok(relaunch, 'could not locate the `### Recovery relaunch` section in resume-and-recovery.md — construct rotted')
  const bullet = relaunch[0].match(/^- \*\*Task carry \(late-defects D9\/PIN-9\)\*\*[^\n]*/m)
  assert.ok(bullet, 'resume-and-recovery.md must carry the `- **Task carry (late-defects D9/PIN-9)**` bullet in the Recovery-relaunch mechanics')
  for (const [re, what] of [
    [/every phase return carries a top-level `carriedTasks` array, landed or held/, 'the every-return clause'],
    [/Thread it \*\*verbatim\*\* into the next launch's `args\.seededTasks`/, 'the verbatim thread'],
    [/keep the held launch's own `args\.seededTasks` rows first, in their order/, 'the relaunch order rule'],
    [/read \[late-defects\.md\]\(late-defects\.md\)/, 'the late-defects.md pointer'],
  ]) assert.match(norm(bullet[0]), re, `the resume-and-recovery.md Task carry bullet must carry ${what}`)
  const ld = norm(lateDefectsRead())
  assert.match(ld, /Thread it verbatim as the next launch's `args\.seededTasks`/, 'late-defects.md carries the thread')
  assert.match(ld, /so each seed derives the same branch/, 'late-defects.md gives the reason for the relaunch order')
  assert.match(ld, /Never edit a carried row\./, 'late-defects.md forbids editing a carried row')
})

test('late-defect: doctrine base check — the Lead reads each new seed at the launch base before it threads one, leaves out only a seed that it can prove needs no fix, and never checks a row whose position names its branch (#2950)', () => {
  const sec = lateDefectsRead().match(/^## The base check\n[\s\S]*?(?=\n## )/m)
  assert.ok(sec, 'late-defects.md must carry `## The base check`')
  const body = norm(sec[0])
  for (const [re, what] of [
    [/Before you thread a row that is new to this launch, check it against the launch base\./, 'the check before the launch'],
    [/A new row is a `carriedTasks` row, a follow-up you ruled fix-now, or a row you built for a `late-defect` hold you ruled fix-now, unless it is the held launch's own seed\./, 'the rows it covers'],
    [/`<base>` is the published working branch tip at the next phase's launch, and the integration branch tip at the relaunch of a held phase\. Run `git fetch origin` first\. Read the row's `file` with `git show <base>:<file>`, and find the construct that the row names\./, 'the base and the read'],
    [/Leave the row out only when you can show both: - The text at `<base>` does not have the defect that the row's `title` and `rationale` describe\. - You can name the commit that fixed it, from `git log <base> -- <file>`\./, 'both proofs'],
    [/If you cannot show both, thread the row\. A `merged\[\]` entry on a `carriedTasks` row is a second defect in the same file, so show both for each entry too\. If the row's own defect is fixed and an entry's is not, stop and ask the operator, also under `--afk`,/, 'the launch-on-doubt rule, for each folded defect too, and its stop'],
    [/A row with no `file` is always threaded\./, 'the fileless arm'],
    [/A row can also come from a polish, terminal or late-fix commit that never merged\. If the run transcripts show that commit and `git merge-base --is-ancestor <commit> <base>` exits 1, it replaces the second proof\./, 'the never-merged arm'],
    [/If the file or the construct is not at `<base>`, thread the row, unless the fixing commit removed the defect and did not move it, or the construct came only from the commit that never merged\./, 'the moved-construct arm'],
    [/The same check applies under `--afk`\./, 'the --afk arm'],
    [/A row you leave out is fixed, not dropped\. Write its `title`, its `file` and the commit that proves it into the ledger's phase `handoff` record of the phase that returned it, and into your phase report\. If that phase has no `handoff` record, write it into the ledger's phase record\./, 'the record'],
    [/If the row has a filed issue, comment there with the commit\. One issue can hold several rows, and some can come from an earlier phase or run\. Read the issue body and its comments, and close it only when every row filed to it is fixed\. Each of these is a gh-write, so run `gh-preflight\.sh` first\./, 'the issue rule'],
    [/Before a relaunch, never check the held launch's own rows, or a record's `seed` and `foldedSeeds` rows\./, 'the rows it never covers'],
    [/If such a row is already fixed and holds the relaunch too, stop and ask the operator, also under `--afk` \(operator ruling 2026-12-31\)\./, 'the stop for a held own seed'],
    [/If no row is left for a new seed-only phase, do not launch that phase\./, 'the empty seed-only phase'],
  ]) assert.match(body, re, `late-defects.md § The base check must carry ${what}`)
  const ld = norm(lateDefectsRead())
  assert.match(ld, /The one exception to the verbatim thread is a new row that \[the base check\]\(#the-base-check\) leaves out\./, 'the carry thread names its one exception')
  assert.match(ld, /close the issue when the seeded task merges and every other row filed to that issue is fixed, per the issue rule in § The base check\./, 'the fix-now ruling keeps a shared issue open')
  assert.match(ld, /belongs to another finding\. Run \[the base check\]\(#the-base-check\) on the finished copy before you thread it\./, 'the fix-now ruling runs the base check')
  assert.match(ld, /`severity`, `title`, `rationale`, `file`, `suggested_fix`, `task`, `findingClass: 'behavior'` and `planSlug`\. Run \[the base check\]\(#the-base-check\) on each row, except the held launch's own seed\. If it leaves out every row, relaunch anyway: the relaunch drains the held return's `carriedPhaseClose`, and no such row holds the phase again\./, 'the late-defect hold runs the base check, and still relaunches when no row is left')
  assert.match(ld, /Under `--afk` you rule it yourself, except where \[the base check\]\(#the-base-check\) says to stop and ask the operator: fix-now when/, 'the --afk ruling yields to the stop')
  assert.match(ld, /launched in the next phase from `args\.seededTasks`, unless the base check leaves it out\./, 'the glossary names the exception')
  const adr = norm(readFileSync(join(HERE, '..', '..', '..', 'docs', 'adr', '0058-late-defects-are-fixed-in-the-run.md'), 'utf8'))
  assert.match(adr, /as the next launch's `args\.seededTasks`, unless the base check shows that the launch base does not have the defect\./, 'ADR 0058 names the exception')
  const launch = norm(skillMd.split('\n').find(l => l.includes('verbatim as `args.seededTasks`')) || '')
  assert.match(launch, /plus each behavior follow-up you ruled fix-now \(`\[\]` when none\), less each new row already fixed at the launch base \(#2950\)/, 'the SKILL.md launch line names the exception to the verbatim thread')
  const carry = norm((resumeMd.match(/^- \*\*Task carry \(late-defects D9\/PIN-9\)\*\*[^\n]*/m) || [''])[0])
  assert.match(carry, /Before you thread a new row, check it against the launch base, per \[late-defects\.md\]\(late-defects\.md\) § The base check\./, 'the Task carry bullet points at the base check')
  const row = norm((schemasMd.match(/^Optional `seededTasks` [^\n]*/m) || [''])[0])
  assert.match(row, /less each new row the base check leaves out \(\[late-defects\.md\]\(late-defects\.md\) § The base check\)/, 'the schemas.md seededTasks row names the exception')
  const ret = norm((schemasMd.match(/^ {2}carriedTasks: \[[^\n]*/m) || [''])[0])
  assert.match(ret, /threads it as the next launch's `args\.seededTasks`, less each new row the base check leaves out \(late-defects\.md § The base check\)/, 'the schemas.md carriedTasks return row names the exception')
  const pass = norm(readFileSync(join(HERE, '..', 'references', 'late-fix-pass.md'), 'utf8'))
  assert.match(pass, /threads that row as the next launch's `args\.seededTasks`, unless the base check leaves it out \(\[late-defects\.md\]\(late-defects\.md\) § The base check\)/, 'late-fix-pass.md names the exception')
})

test('late-defect: doctrine floor — a behavior follow-up halts the DAG advance until the Lead rules fix-now or accept-with-a-written-reason, and the old non-null `issue` floor no longer covers a behavior row', () => {
  const b = floorBullet()
  assert.match(b, /Never advance over a null `issue`\./, 'the floor bullet must keep its null-issue rule (the cosmetic and classless leg)')
  assert.ok(floorCoversBehavior(b), 'the SKILL.md follow-up filing floor must carry the behavior leg: projection, class, "a non-null `issue` alone no longer passes", fix-now (a seeded task) and accept-with-a-written-reason')
  assert.match(b, /halt the advance until you rule/, 'the behavior leg halts the DAG advance')
  assert.match(b, /When ruling one, read \[references\/late-defects\.md\]/, 'the behavior leg points at late-defects.md in the `when <trigger>, read` shape')
  // Red proof: the pre-change floor — the bullet cut at its old null-issue tail — passes every row on a
  // non-null issue, so the same predicate must reject it.
  const old = b.slice(0, b.indexOf('Never advance over a null `issue`.') + 'Never advance over a null `issue`.'.length)
  assert.ok(old.length < b.length, 'the behavior leg follows the old null-issue tail (mutation target is live)')
  assert.ok(!floorCoversBehavior(old), 'the old non-null-`issue` floor must not read as covering a behavior row')
  const floorRaw = lateDefectsRead().match(/^## The behavior follow-up floor\n[\s\S]*?(?=\n## )/m)
  assert.ok(floorRaw, 'could not locate `## The behavior follow-up floor` in late-defects.md — construct rotted')
  const floor = [norm(floorRaw[0])]
  for (const [re, what] of [
    [/holds one entry per filed issue[\s\S]*not index-aligned with the top-level `minorsFiled\[\]`/, 'the per-issue grouping (D26)'],
    [/Read every entry and every `merged\[\]` row\./, 'the entry-and-merged read'],
    [/a non-null `issue` alone no longer passes the floor/, 'the retired sufficiency'],
    [/\*\*fix-now:\*\* the row becomes a seeded task\./, 'the fix-now ruling'],
    [/On the final phase there is no next phase, so launch one seed-only phase/, 'the final-phase fix-now launch'],
    [/\*\*accept-with-a-written-reason:\*\*/, 'the accept ruling'],
    [/A cosmetic or classless row passes on a non-null `issue`, as before\./, 'the unchanged cosmetic leg'],
    [/Under `--afk` you rule each row yourself/, 'the --afk self-ruling'],
  ]) assert.match(floor[0], re, `late-defects.md § The behavior follow-up floor must carry ${what}`)
})

test('late-defect: doctrine carve-out — each surface that taught a `note` as informational carries the behavior carve-out, and the old note-only sentence is gone (OLD-absent)', () => {
  const NEW = /a `behavior` note never stays a note/
  const sites = [
    ['SKILL.md § Audits', skillMd, /`note` \(phase report \+ servitor feed, never an issue\)/],
    ['design.md disposition routing', designRefMd, /`note` \(phase report \+ servitor feed, never an issue\)/],
    ['gastown-design-params.md severity + disposition', gastownMd, /`note` \(phase report \+ servitor feed, never an issue\)/],
    ['GLOSSARY.md **Disposition**', glossaryMd, /\(`note` — phase report \+ servitor feed\)/],
  ]
  for (const [where, text, old] of sites) {
    const t = norm(text)
    assert.doesNotMatch(t, old, `${where} still teaches a note as informational only (OLD-absent)`)
    const at = t.search(/`note` (?:\(|— )phase report \+ servitor feed/)
    assert.ok(at >= 0, `could not locate the ${where} note clause — construct rotted`)
    assert.match(t.slice(at, at + 260), NEW, `${where} must carry the behavior carve-out beside the note clause`)
  }
})

test('late-defect: doctrine glossary — GLOSSARY.md names the plan terms over a late-defects.md pointer and points at land-decision.mjs for FINDING_CLASSES and the reason list; late-defects.md holds each body', () => {
  const entry = glossaryMd.match(/^\*\*Late defect\*\*, \*\*Late-fix pass\*\*, \*\*Finding class\*\* \(`findingClass`\), \*\*Pre-ace probe\*\*, \*\*Seeded task\*\* \/ \*\*Carried task\*\*:[\s\S]*?(?=\n\*\*[^\n*]+\*\*|\n### )/m)
  assert.ok(entry, 'GLOSSARY.md must carry the late-defect glossary heading line naming all five terms')
  const e = norm(entry[0])
  assert.match(e, /_Avoid_/, 'the extracted entry must span its `_Avoid_` line — extraction truncated')
  assert.match(e, /read skills\/war\/references\/late-defects\.md/, 'the entry carries the late-defects.md trigger pointer')
  assert.match(e, /`FINDING_CLASSES`/, 'the entry names FINDING_CLASSES')
  assert.match(e, /`HARD_ESCALATION_REASONS`/, 'the entry names the reason list')
  assert.match(e, /`skills\/war\/assets\/land-decision\.mjs`/, 'the entry points at land-decision.mjs')
  assert.doesNotMatch(e, /'cosmetic'|`cosmetic`/, 'the entry never restates the class values (de-mirror)')
  const ld = lateDefectsRead()
  const g = ld.match(/^## Glossary[\s\S]*?(?=\n## )/m)
  assert.ok(g, 'could not locate `## Glossary` in late-defects.md — construct rotted')
  for (const term of ['Late defect', 'Late-fix pass', 'Finding class', 'Pre-ace probe', 'Seeded task', 'Carried task'])
    assert.match(g[0], new RegExp('\\*\\*' + term + '\\*\\*'), `late-defects.md § Glossary must define **${term}**`)
})

test('late-defect: doctrine ADR — ADR 0058 records the in-run fix and amends ADR 0012, 0013, 0026 and 0054 by reference', () => {
  const adr = readFileSync(join(HERE, '..', '..', '..', 'docs', 'adr', '0058-late-defects-are-fixed-in-the-run.md'), 'utf8')
  assert.match(adr, /^# Late defects are fixed in the run/m, 'the ADR title')
  assert.match(adr, /\*\*Status:\*\* accepted/, 'the ADR status')
  const amends = adr.match(/^## Amends by reference[\s\S]*?(?=\n## )/m)
  assert.ok(amends, 'ADR 0058 must carry an `## Amends by reference` section')
  for (const n of ['0012', '0013', '0026', '0054'])
    assert.match(amends[0], new RegExp('\\[ADR ' + n + '\\]\\(' + n + '-'), `ADR 0058 amends ADR ${n} by a link`)
})

// (learnings-publication-evict, #2635) THE GATE 2 PROMOTION EVICTION. skills/war/SKILL.md's Gate 2
// step 2 sub-steps (provision, copy, lint, commit, pre-push staged-file check, push, cleanup, marker
// stamp) and its CLAUDE.md pointer duty (then a step 3 bullet, now pointed at from step 2) run only when `memory.commitLearnings` is on (default
// off), so they moved byte for byte (ADR 0042 D3) into skills/war/references/learnings-publication.md.
// Each row's digest is the sha256 of the block's bytes in SKILL.md at base 6944d93, measured before
// the move, so it is an oracle independent of the destination file. A reword, a dropped bullet or a
// re-flow reds here. A sanctioned later edit re-pins the digest in the same commit, with its reason.
// Re-pinned for #2713 (plan 2026-11-08-doc-truth-drift-and-adr-hygiene T3.5, PIN-33): § Promotion
// steps gained the compare-before-the-copy bullet (the stale-local hold) and the copy and lint
// bullets name it, a disclosed post-eviction edit (the file header's `Post-eviction edits:`).
// Re-pinned for #2941: the provision bullet puts the plugin path in double quotes.
const PUBLICATION_EVICTIONS = [
  {
    section: '## Promotion steps (Gate 2 step 2)',
    bytes: 6639,
    sha256: 'cdf1e56803e079417768d60bdfd7cf223a27a35fdbc499170f2d9fb9e1cb1cbb',
    gone: ['Provision a transient publication worktree', 'Pre-push staged-file check', 'Neutralized-pair exemption', 'stamp each promoted local original'],
  },
  {
    section: '## CLAUDE.md pointer duty (Gate 2 step 2)',
    bytes: 885,
    sha256: '47f203b96fc48eb69eb3f8c23943810307ea473e81328af774afe96326879772',
    gone: ['**CLAUDE.md pointer duty (append-if-absent, same commit).**', 'The ratified pointer line, byte-identical', 'Durable engineering lessons live'],
  },
]
// The section body: the text after its heading's blank line, up to the next `## ` heading or EOF.
function publicationSection(text, heading) {
  const at = text.indexOf(`\n${heading}\n\n`)
  assert.ok(at >= 0, `learnings-publication.md lost its \`${heading}\` heading`)
  assert.equal(text.indexOf(`\n${heading}\n`, at + 1), -1, `expected exactly one \`${heading}\` heading`)
  const start = at + heading.length + 3
  const next = text.indexOf('\n## ', start)
  return text.slice(start, next === -1 ? undefined : next)
}
test('learnings-publication-evict (a) — each evicted Gate 2 block is in learnings-publication.md byte for byte (ADR 0042 D3, #2635)', () => {
  const text = publicationMd
  for (const row of PUBLICATION_EVICTIONS) {
    const body = publicationSection(text, row.section)
    assert.equal(Buffer.byteLength(body, 'utf8'), row.bytes, `${row.section}: the moved block is ${row.bytes} B`)
    assert.equal(
      createHash('sha256').update(body, 'utf8').digest('hex'),
      row.sha256,
      `${row.section}: the moved block must equal its pre-eviction SKILL.md bytes (ADR 0042 byte-identical move)`,
    )
  }
})
test('learnings-publication-evict (c) — the eviction file header sends a reader to Gate 2 steps 0 and 1 first and step 3 after (#2635)', () => {
  const header = publicationMd.slice(0, publicationMd.indexOf('\n## '))
  assert.match(header, /run Gate 2 steps 0 and 1 in `skills\/war\/SKILL\.md` first[^.]*, and step 3 \(render-index\) after\./,
    'a reader who reaches learnings-publication.md from the router must learn that steps 0, 1 and 3 stay in SKILL.md')
})
test('learnings-publication-evict (b) — SKILL.md no longer carries the moved blocks and points at them with a trigger (#2635)', () => {
  for (const row of PUBLICATION_EVICTIONS) {
    // Every non-empty moved line, trimmed of its indent, is absent, so no re-inlined bullet hides.
    const lines = publicationSection(publicationMd, row.section).split('\n').map((l) => l.trim()).filter(Boolean)
    assert.ok(lines.length > 0, `${row.section}: non-vacuity, the moved section has no lines`)
    for (const line of lines) {
      assert.ok(!skillMd.includes(line), `SKILL.md still carries a moved ${row.section} line: "${line.slice(0, 80)}"`)
    }
    for (const literal of row.gone) {
      assert.ok(!skillMd.includes(literal), `SKILL.md still carries the evicted literal "${literal}" — it lives in learnings-publication.md only`)
    }
  }
  const pointer = /when [^\n]*`(?:memory\.)?commitLearnings` is on[^\n]*, read \[references\/learnings-publication\.md\]\(references\/learnings-publication\.md\) \(§ /g
  const sites = skillMd.match(pointer) || []
  assert.equal(sites.length, PUBLICATION_EVICTIONS.length, 'SKILL.md needs one trigger pointer per evicted block (when <trigger>, read references/learnings-publication.md)')
  for (const row of PUBLICATION_EVICTIONS) {
    const name = row.section.replace(/^## /, '').replace(/ \(Gate 2 step \d\)$/, '')
    assert.ok(skillMd.includes(`read [references/learnings-publication.md](references/learnings-publication.md) (§ ${name})`), `no SKILL.md pointer names § ${name}`)
  }
})

// (PIN-9, plan 2026-11-08-auditor-and-worker-guard-habits seed-1) The GLOSSARY.md
// **Committed-tree grounding** entry called `git grep -F -e <token>` the auditor git guard's "one"
// admitted grep form. ADR 0029 Amendment 2026-11-08 widened the guard (several -e, -E, -A/-B/-C
// counts, a dash-led quoted -e value), so the count word taught a wrong rule. The phase-1 sweep
// fixed the same word in the G6 label but grepped hooks/ only, so this mirror survived. The entry
// now says "base" and cites both amendments. Extraction is by construct (bolded term to the next
// bolded term) so the old count word is asserted absent from this entry alone.
test('PIN-9 — GLOSSARY.md **Committed-tree grounding** calls git grep -F -e the base admitted grep form and cites both ADR 0029 amendments', () => {
  const block = glossaryMd.match(/^\*\*Committed-tree grounding\*\*:[\s\S]*?(?=\n\*\*[^\n*]+\*\*:)/m)
  assert.ok(block, 'could not locate the `**Committed-tree grounding**:` glossary term in GLOSSARY.md — the extraction construct rotted')
  assert.match(block[0], /`git grep -F -e <token>` is the auditor git guard's base admitted grep form/,
    'the entry must call `git grep -F -e <token>` the guard\'s BASE admitted grep form (the guard admits more forms since Amendment 2026-11-08)')
  assert.doesNotMatch(block[0], /one admitted grep form/,
    'the old count word "one admitted grep form" teaches a rule the widened guard no longer has')
  assert.match(block[0], /\[ADR 0029\]\(docs\/adr\/0029-capture-grounds-on-committed-tip\.md\), Amendments 2026-10-22\/11-08/,
    'the entry must keep the ADR 0029 link and name Amendments 2026-10-22 and 2026-11-08')
})

// (PIN-9, plan 2026-11-08-model-routing-and-prompt-byte-budgets seed-2) SKILL.md named `agents`,
// `audit` and `run` as the config-derived keys at two operative sites, and neither named `routing`.
// The only threading rule sat in references/model-routing.md, which the Lead reads only when it
// stamps a class or a worker tier. A config that sets only a sampled-review or floor value then
// reached no operative instruction. Both sites now name `routing` when set. Each site is extracted
// by construct (its section, then its sentence), so a `routing` mention elsewhere cannot satisfy a
// row. The sites carry no sub-key or value: model-routing.md stays the one home.
test('PIN-9 — SKILL.md names `routing` (when set) in Setup step 1 and in the per-phase Workflow args, with no sub-key or value', () => {
  const section = (heading) => {
    const start = skillMd.indexOf(`\n## ${heading}`)
    assert.ok(start >= 0, `could not locate the \`## ${heading}\` section in SKILL.md — the extraction construct rotted`)
    const end = skillMd.indexOf('\n## ', start + 1)
    return skillMd.slice(start, end < 0 ? undefined : end)
  }
  const setupStep = section('Setup').match(/^1\. \*\*Load the run config[^\n]*/m)
  assert.ok(setupStep, 'could not locate step 1 (**Load the run config**) under `## Setup` — the extraction construct rotted')
  const supplies = setupStep[0].match(/The resolved config supplies [^.]*\./)
  assert.ok(supplies, 'Setup step 1 must keep its "The resolved config supplies …." sentence')
  assert.equal(supplies[0],
    'The resolved config supplies `agents`, `audit`, `run`, `routing` when set, and any non-null `overrides`.',
    'Setup step 1 must name `routing` when set among the resolved config keys, beside `agents`, `audit` and `run`')

  const perPhase = section('Per phase')
  const argsList = perPhase.match(/\*\*`agents` \/ `audit` \/ `run`\*\*[^,]*from the resolved run config/)
  assert.ok(argsList, 'the `## Per phase` Workflow args list must keep its **`agents` / `audit` / `run`** … "from the resolved run config" clause')
  assert.equal(argsList[0],
    '**`agents` / `audit` / `run`** (and `routing` when set) from the resolved run config',
    'the per-phase Workflow args list must name `routing` (when set) beside `agents` / `audit` / `run`')

  for (const [name, site] of [['Setup step 1', supplies[0]], ['the per-phase args clause', argsList[0]]]) {
    assert.doesNotMatch(site, /routing\.|sampleOpusReview|aceEdit|opusFloor|classes/,
      `${name} must not restate a routing sub-key or value — references/model-routing.md is the one home`)
  }
})

// (PIN-2, PIN-27, PIN-37; plan 2026-11-08-doc-truth-drift-and-adr-hygiene Task 1.1, #2872) The
// living-ADR meta-ADR is found by slug, never by number: the number is assigned at land time, so
// two meta-ADRs after a renumber race must red here. Its `## Decision` section binds the three
// glossary terms, the three citation forms and the `retired:` form by extraction, and the cold
// glossary must define each term. The Decision-log line form is a regex: a line with the optional
// `failed because:` field and a line without it both pass, and a line that puts the field after
// `retired:` reds. The meta-ADR's own Decision log must use that form.
const DECISION_LOG_LINE =
  /^- \d{4}-\d{2}-\d{2} · (?!retired:|failed because:)[^·\n]+ · (?!retired:|failed because:)[^·\n]+(?: · failed because: [^·\n]+)?(?: · retired: docs\/adr\/[^\s·]+\.md @ [0-9a-f]{7,40})?$/
test('living-adr-terms — the meta-ADR resolves by slug to one file, and its Decision binds the terms, citation forms and log-line form', () => {
  const adrDir = join(HERE, '..', '..', '..', 'docs', 'adr')
  const matches = readdirSync(adrDir).filter((f) => /-living-adrs-git-is-the-archive\.md$/.test(f))
  assert.equal(matches.length, 1,
    `expected exactly one docs/adr/*-living-adrs-git-is-the-archive.md, found ${matches.length} — ` +
      'zero means the meta-ADR is missing; two means a renumber race left a duplicate')
  const adr = readFileSync(join(adrDir, matches[0]), 'utf8')
  const decision = adr.match(/^## Decision\n([\s\S]*?)(?=\n## |(?![\s\S]))/m)
  assert.ok(decision, 'the meta-ADR has no `## Decision` section — the extraction construct rotted')
  const body = norm(decision[1])
  assert.ok(body.trim().length > 0, 'the meta-ADR `## Decision` section is empty')
  const terms = ['Living ADR', 'Decision log', 'Sha-pinned citation']
  for (const key of [
    ...terms,
    'retired: docs/adr/<file> @ <sha>',
    'failed because: <one clause>',
    '## Considered options',
  ]) {
    assert.ok(body.includes(key), `the meta-ADR \`## Decision\` must name ${JSON.stringify(key)}`)
  }
  for (const form of ['bare', 'dated', 'sha-pinned']) {
    assert.match(body, new RegExp(`\\b${form} citation`, 'i'),
      `the meta-ADR \`## Decision\` must name the ${form} citation form`)
  }
  for (const word of ['introduced', 'record']) {
    assert.match(body, new RegExp(`\\b${word}\\b`), `the meta-ADR \`## Decision\` must carry the word "${word}"`)
  }
  const glossaryColdMd = readFileSync(join(HERE, '..', 'references', 'glossary-cold.md'), 'utf8')
  for (const term of terms) {
    assert.ok(glossaryColdMd.includes(`\n## ${term}\n`),
      `glossary-cold.md must carry a \`## ${term}\` heading for the living-ADR term`)
  }
  assert.match(glossaryMd, /\nwhen you edit or cite an ADR, read skills\/war\/references\/glossary-cold\.md\n/,
    'GLOSSARY.md must carry the living-ADR pointer row')

  // The log-line form: both shapes pass, the misordered field reds.
  const ok = '- 2026-11-11 · a rule flipped · issue #1850'
  assert.match(ok, DECISION_LOG_LINE, 'a line without the optional fields must pass')
  assert.match(`${ok} · failed because: it raced the merge`, DECISION_LOG_LINE,
    'a line with `failed because:` must pass')
  assert.match(`${ok} · failed because: it raced the merge · retired: docs/adr/0013-x.md @ abc1234`,
    DECISION_LOG_LINE, 'a line with `failed because:` before `retired:` must pass')
  assert.match(`${ok} · retired: docs/adr/0013-x.md @ abc1234`, DECISION_LOG_LINE,
    'a line with `retired:` alone must pass')
  assert.doesNotMatch(`${ok} · retired: docs/adr/0013-x.md @ abc1234 · failed because: it raced the merge`,
    DECISION_LOG_LINE, 'a line that puts `failed because:` after `retired:` must red')
  const log = adr.match(/^## Decision log\n([\s\S]*?)(?=\n## |(?![\s\S]))/m)
  assert.ok(log, 'the meta-ADR must carry its own `## Decision log`')
  const lines = log[1].split('\n').filter((l) => l.startsWith('- '))
  assert.ok(lines.length > 0, 'the meta-ADR Decision log has no lines')
  for (const line of lines) assert.match(line, DECISION_LOG_LINE, `meta-ADR Decision-log line breaks the form: ${line}`)
})

// (doc-truth-cold-terms) THE DOC-TRUTH BORN-COLD BODIES AND THEIR POINTER ROWS (plan 2026-11-08-doc-
// truth-drift-and-adr-hygiene, Task 3.5; End state 44). The No-fix sentinel, Reconciled follow-up,
// Polish claim, Net-zero clash range, Enforcement ladder and Least start bodies live only in
// glossary-cold.md. Each must resolve to exactly one `## <term>` heading whose body is non-empty and
// spans its _Avoid_ line. GLOSSARY.md must carry both pointer rows, each with its trigger, its
// destination and its first term at a line start. The ADR 0060 bodies must name ADR 0060.
test('doc-truth-cold-terms — each born-cold glossary body resolves once, and both GLOSSARY.md pointer rows keep their trigger', () => {
  const glossaryColdMd = readFileSync(join(HERE, '..', 'references', 'glossary-cold.md'), 'utf8')
  const rows = [
    { terms: ['No-fix sentinel', 'Reconciled follow-up', 'Polish claim', 'Net-zero clash range'],
      trigger: 'a fix-less finding, a reconciled row or a polish clash is in play' },
    { terms: ['Enforcement ladder', 'Least start'], adr: 'ADR 0060',
      trigger: 'you choose where a rule is enforced or what a seat starts with' },
  ]
  for (const { terms, trigger, adr } of rows) {
    for (const term of terms) {
      const heads = glossaryColdMd.split('\n').filter((l) => l === `## ${term}`)
      assert.equal(heads.length, 1, `glossary-cold.md must carry exactly one \`## ${term}\` heading, found ${heads.length}`)
      const esc = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const body = glossaryColdMd.match(new RegExp(`\\n## ${esc}\\n([\\s\\S]*?)(?=\\n## |(?![\\s\\S]))`))
      assert.ok(body && body[1].trim().length > 0, `glossary-cold.md \`## ${term}\` has an empty body`)
      assert.match(body[1], /\n_Avoid_: \S/, `glossary-cold.md \`## ${term}\` body must span its _Avoid_ line`)
      if (adr) assert.ok(body[1].includes(adr), `glossary-cold.md \`## ${term}\` body must name ${adr}`)
    }
    const row = `\n${terms.map((t) => `**${t}**`).join(' · ')}:\nwhen ${trigger}, read skills/war/references/glossary-cold.md\n`
    assert.ok(glossaryMd.includes(row), `GLOSSARY.md must carry the pointer row for ${terms.join(', ')} with its first term at a line start: ${JSON.stringify(row)}`)
  }
})

// (living-adr-fold) THE WHOLE ADR CORPUS IS IN THE LIVING FORM (plan 2026-11-08-doc-truth-drift-and-
// adr-hygiene, Task 2.1; End states 3, 4 and 36; A16, OD-1 ruled 2026-11-08: no exemption). It reads
// every `docs/adr/0*.md`, so an ADR a later plan lands with a dated amendment reds here. Three shapes
// are refused: an amendment heading at any level (`## Amendment (…)`, `### Addendum (…)`, an
// `## Amendments` container), a bold dated run-in paragraph (`**Amended …**`, an indented
// `**Amendment (…)**`, a bulleted `- **Correction (…)**`), and an ADR with no `## Decision log`.
// Every `retired:` field names its own ADR file and a hex sha (ADR 0063 Decision 2 and 3), and its
// line keeps the D2 form. Non-vacuity floor: the glob must read at least one ADR, and the refused
// shapes are proven to fire on fixtures.
const AMENDMENT_HEADING = /^#{2,} (Amendment|Addendum|Correction)s?\b/m
const AMENDMENT_RUN_IN = /^\s*(- )?\*\*(Amended|Amendment|Addendum|Correction)/m
test('living-adr-fold — no ADR carries an amendment heading or a bold dated run-in, and every ADR carries a Decision log', () => {
  // The detectors fire on the shapes they refuse (fixtures), and pass the living form.
  for (const bad of ['## Amendment (2026-08-25): x', '### Amendment (2026-08-25): x', '## Addendum — 2026-07-12: x',
    '## Correction (2026-08-20, #1266): x', '## Amendments']) {
    assert.match(bad, AMENDMENT_HEADING, `the heading detector must refuse ${JSON.stringify(bad)}`)
  }
  for (const bad of ['**Amended 2026-10-31 (0.21.25): x.**', '   **Amendment (2026-09-06, #2099):** x', '  - **Correction (2026-08-02, #1240):** x']) {
    assert.match(bad, AMENDMENT_RUN_IN, `the run-in detector must refuse ${JSON.stringify(bad)}`)
  }
  assert.doesNotMatch('### The latitude-clause reading\n\n**Living ADR.** x', AMENDMENT_HEADING)
  assert.doesNotMatch('**Living ADR.** x', AMENDMENT_RUN_IN)
  const adrDir = join(HERE, '..', '..', '..', 'docs', 'adr')
  const files = readdirSync(adrDir).filter((f) => /^0\d{3}-.+\.md$/.test(f)).sort()
  assert.ok(files.length >= 1, 'the docs/adr/0*.md glob read no ADR (non-vacuity floor)')
  for (const f of files) {
    const text = readFileSync(join(adrDir, f), 'utf8')
    const heading = text.match(AMENDMENT_HEADING)
    assert.ok(!heading, `docs/adr/${f} carries an amendment heading (${heading && heading[0]}) — fold it into the body as current law with a Decision-log line (ADR 0063)`)
    const runIn = text.match(AMENDMENT_RUN_IN)
    assert.ok(!runIn, `docs/adr/${f} carries a bold dated run-in (${runIn && runIn[0].trim()}) — fold it into the body as current law with a Decision-log line (ADR 0063)`)
    assert.match(text, /^## Decision log$/m, `docs/adr/${f} carries no \`## Decision log\` (ADR 0063 Decision 2)`)
    for (const line of text.split('\n').filter((l) => /^- \d{4}-\d{2}-\d{2} · .* · retired: /.test(l))) {
      assert.match(line, DECISION_LOG_LINE, `docs/adr/${f}: a Decision-log line with a retired: field breaks the D2 form: ${line}`)
      assert.ok(line.includes(` · retired: docs/adr/${f} @ `), `docs/adr/${f}: a retired: field must name its own ADR file: ${line}`)
    }
  }
})

// ---- Doc-truth pins (plan 2026-11-08-doc-truth-drift-and-adr-hygiene, Task 3.5) ----
//
// (D30, PIN-30 (2)–(4)) ENGINE-FACT PINS. Three facts schemas.md restates get an
// extraction-plus-equality row, never an absent-only grep: each row extracts its construct from
// workflowTemplateSrc (non-vacuity: the extraction matched) and asserts the schemas.md row names
// the same keys or shape, so either side rotting reds the pair. CITATION_MIN_LENGTH stays
// de-mirrored by name (the citation? row names the constant, never its value).
test('engine-fact-pin — ace label', () => {
  const m = workflowTemplateSrc.match(/const aceLabel = \(r, site\) => 'ace:' \+ site \+ ':' \+ r\.task\.id \+ ':a' \+ \(r\.task\.absorbRounds \+ 1\)/)
  assert.ok(m, 'could not extract `const aceLabel = (r, site) => \'ace:\' + site + \':\' + r.task.id + \':a\' + …` from workflow-template.js — the construct rotted (non-vacuity floor)')
  // The engine label is ace:<site>:<task>:a<n>; the doc must name the same segment order.
  assert.ok(schemasMd.includes('`ace:<site>:<task>:a<n>`'), 'schemas.md must name the ace dispatch label `ace:<site>:<task>:a<n>` the engine `aceLabel` mints (#2231)')
  assert.ok(!schemasMd.includes('`ace:<task>:a<n>`'), 'schemas.md still names the site-less ace label `ace:<task>:a<n>` (#2231, OLD-absent)')
  assert.ok(schemasMd.includes('`ace-gate:<task>:a<n>`'), 'schemas.md keeps the ace-gate label `ace-gate:<task>:a<n>` (no site segment)')
  // The `<site>` set: every site the engine passes to aceLabel must be named in the schemas.md sentence.
  const sites = [...new Set([...workflowTemplateSrc.matchAll(/aceLabel\(r, '(\w+)'\)/g)].map((x) => x[1]))]
  assert.ok(sites.length > 0, 'could not extract any `aceLabel(r, \'<site>\')` call site from workflow-template.js (non-vacuity floor)')
  const sentence = schemasMd.match(/ace dispatch labels carry it too \([^)]*\)/)
  assert.ok(sentence, 'could not locate the schemas.md `ace dispatch labels carry it too (…)` sentence — the construct rotted')
  for (const site of sites)
    assert.ok(sentence[0].includes('`' + site + '`'), `the schemas.md ace label sentence must name the \`${site}\` site the engine passes to aceLabel`)
})
test('engine-fact-pin — handoff asks keys', () => {
  const m = workflowTemplateSrc.match(/asks: asks\.map\(a => \(\{ ([^\n]*)\n((?:\s+\.\.\.\([^\n]*\n)+)/)
  assert.ok(m, 'could not extract the handoff `asks: asks.map(a => ({ … }))` projection from workflow-template.js — the construct rotted (non-vacuity floor)')
  const plain = [...m[1].matchAll(/(\w+): a\.\w+/g)].map((x) => x[1])
  const spread = [...m[2].matchAll(/\{ (\w+): a\.\w+ \}/g)].map((x) => x[1])
  assert.deepEqual(plain, ['task', 'seat', 'sha', 'question', 'fork'], 'the extracted projection must carry its plain keys — extraction truncated')
  assert.ok(spread.length >= 2, 'the extracted projection must carry its optional spread keys — extraction truncated')
  const row = schemasMd.match(/^ {4}asks: \[ \{ ([^}]*) \} \],/m)
  assert.ok(row, 'could not locate the handoff `asks: [ { … } ],` row in schemas.md — the construct rotted')
  const docKeys = row[1].split(',').map((k) => k.trim())
  assert.deepEqual(docKeys, [...plain, ...spread.map((k) => k + '?')], 'the schemas.md handoff `asks` key list must equal the engine projection: plain keys, then each optional spread key with `?` (D9, #2137)')
})
test('engine-fact-pin — citation keys', () => {
  const fn = workflowTemplateSrc.match(/const citationOf = f => \{[\s\S]*?\n\}/)
  assert.ok(fn, 'could not extract `const citationOf = f => { … }` from workflow-template.js — the construct rotted (non-vacuity floor)')
  // Capture the whole return literal, so a key the engine appends after `rationale` reds the deepEqual.
  const ret = fn[0].match(/return \{ (row: threadedRow[^\n]*) \}\n/)
  assert.ok(ret, "could not extract citationOf's `return { row: threadedRow, … }` literal — the construct rotted (non-vacuity floor)")
  const keys = ret[1].split(', ').map((k) => k.split(':')[0].trim())
  assert.deepEqual(keys, ['row', 'threadedRow', 'cited', 'rationale'], 'the extracted citationOf return keys — extraction truncated')
  const row = schemasMd.match(/^\s*citation\?,[^\n]*$/m)
  assert.ok(row, 'could not locate the AuditVerdict `citation?` row in schemas.md — the construct rotted')
  assert.ok(row[0].includes('{ ' + keys.join(', ') + ' }'), `the schemas.md \`citation?\` row must name the aced record keys { ${keys.join(', ')} } citationOf returns (D12, #2226)`)
  assert.ok(row[0].includes('`CITATION_MIN_LENGTH`'), 'the schemas.md `citation?` row names the floor by its constant `CITATION_MIN_LENGTH`, never its value (A5)')
  assert.ok(row[0].includes('`citationStamp`'), 'the schemas.md `citation?` row names `citationStamp` for the sweep-polish and terminal commit rows (D12)')
})

// (D32, PIN-32, #2682) The run manifest's per-phase task map is the `tasks` key valued from the
// ledger.json task-status enum. run-manifest.md § When, the Lead's stamp procedure, names the key
// and the enum in its on-phase-return bullet and points at schemas.md § Run manifest; no surface
// names the `taskStatuses` key a Lead once wrote. Extraction by H2, then by the bullet's lead-in.
test('manifest-tasks-key-and-enum', () => {
  const when = runManifestMd.match(/^## When — at phase boundaries[^\n]*\n[\s\S]*?(?=\n## )/m)
  assert.ok(when, 'could not locate `## When — at phase boundaries` in run-manifest.md — the construct rotted (non-vacuity floor)')
  const bullet = when[0].match(/^- \*\*On phase return\*\* —[^\n]*$/m)
  assert.ok(bullet, 'could not locate the `- **On phase return** —` bullet in run-manifest.md § When — the construct rotted (non-vacuity floor)')
  for (const token of ['`tasks`', '`merged`', 'never `landed`', 'schemas.md'])
    assert.ok(bullet[0].includes(token), `the run-manifest.md on-phase-return bullet must name ${token} (#2682)`)
  for (const [name, src] of [['run-manifest.md', runManifestMd], ['schemas.md', schemasMd]])
    assert.ok(!src.includes('taskStatuses'), `${name} must never name a \`taskStatuses\` key — the per-phase key is \`tasks\` (#2682)`)
  const vs = schemasMd.match(/^- \*\*`tasks` vs `land`\*\*[^\n]*$/m)
  assert.ok(vs, 'could not locate the schemas.md `tasks` vs `land` bullet — the construct rotted')
  assert.ok(vs[0].includes('`merged`'), 'the schemas.md `tasks` vs `land` bullet must name `merged`')
})

// (D33, PIN-33, #2713) THE GATE-2 STALE-LOCAL HOLD. § Promotion steps compares each same-slug
// pair before the copy, and a local copy the repo copy outgrew is held as stale-local, never
// promoted over newer repo text. ADR 0022 §(I) and the cold **Promotion** body say so (the
// GLOSSARY.md pointer row is unchanged). publicationSection's heading assert is the non-vacuity floor.
test('gate2-promotion-staleness-compare', () => {
  const steps = publicationSection(publicationMd, '## Promotion steps (Gate 2 step 2)')
  assert.ok(steps.length > 0, 'the § Promotion steps body is empty (non-vacuity floor)')
  for (const token of ['stale-local', 'diff <repo-file> <local-file>', 'overwrite-on-promote', 'flagged or stale-local'])
    assert.ok(steps.includes(token), `learnings-publication.md § Promotion steps must carry ${JSON.stringify(token)} (#2713)`)
  assert.ok(steps.indexOf('stale-local') < steps.indexOf('Copy the rest of the selection'), 'the compare runs BEFORE the copy bullet (#2713)')
  const adr0022 = readFileSync(join(HERE, '..', '..', '..', 'docs', 'adr', '0022-servitor-local-root-writes-gate-2-promotion.md'), 'utf8')
  const sectionI = adr0022.match(/^### \(I\) [^\n]*\n[\s\S]*?(?=\n##)/m)
  assert.ok(sectionI, 'could not locate ADR 0022 §(I) — the construct rotted (non-vacuity floor)')
  assert.ok(sectionI[0].includes('stale-local'), 'ADR 0022 §(I) must carry the stale-local hold (#2713)')
  assert.match(adr0022, /^- \d{4}-\d{2}-\d{2} · [^\n]*#2713/m, 'ADR 0022 must carry a Decision-log line citing #2713 (living-ADR form)')
  const coldMd = readFileSync(join(HERE, '..', 'references', 'glossary-cold.md'), 'utf8')
  const promotion = coldMd.match(/^## Promotion\n[\s\S]*?(?=\n## )/m)
  assert.ok(promotion, 'could not locate `## Promotion` in glossary-cold.md — the construct rotted (non-vacuity floor)')
  assert.ok(promotion[0].includes('stale-local'), 'the glossary-cold.md § Promotion body must carry the stale-local hold (#2713)')
})

// (D8, PIN-8, #2120) THE RELAUNCH DE-MIRROR. run-manifest.md § Relaunch is the one home of the
// relaunch rules. The home phrases are asserted present (the present half that keeps the absent
// half from passing vacuously), and the mirror phrases absent from the two mirrors, which keep a
// definition plus a pointer.
test('relaunch-de-mirror — the relaunch rules live only in run-manifest.md § Relaunch (D8, #2120)', () => {
  const home = runManifestMd.match(/^## Relaunch — [^\n]*\n[\s\S]*?(?=\n## )/m)
  assert.ok(home, 'could not locate `## Relaunch` in run-manifest.md — the construct rotted (non-vacuity floor)')
  for (const phrase of ['Dispatch counts are summed across attempts', 'overwrite `workflowRunId` + `transcriptDir` together', 'Archive the died attempt under `attempts[]`'])
    assert.ok(home[0].includes(phrase), `run-manifest.md § Relaunch must carry the home phrase ${JSON.stringify(phrase)}`)
  const schemasBullet = schemasMd.match(/^- \*\*Relaunch \(`attempts\[\]`\)\*\*[^\n]*$/m)
  assert.ok(schemasBullet, 'could not locate the schemas.md `- **Relaunch (`attempts[]`)**` bullet — the construct rotted (non-vacuity floor)')
  const coldMd = readFileSync(join(HERE, '..', 'references', 'glossary-cold.md'), 'utf8')
  const coldBody = coldMd.match(/^## Relaunch attempt\n[\s\S]*?(?=\n## |(?![\s\S]))/m)
  assert.ok(coldBody, 'could not locate `## Relaunch attempt` in glossary-cold.md — the construct rotted (non-vacuity floor)')
  for (const [name, mirror] of [['schemas.md Relaunch bullet', schemasBullet[0]], ['glossary-cold.md § Relaunch attempt', norm(coldBody[0])]]) {
    assert.match(mirror, /run-manifest\.md[^\n]*§ Relaunch/, `${name} must point at run-manifest.md § Relaunch`)
    for (const phrase of [/sums dispatch counts/i, /summed across attempts/i, /archives the died attempt/i])
      assert.doesNotMatch(mirror, phrase, `${name} restates the relaunch rule ${phrase} — it lives only in run-manifest.md § Relaunch (D8)`)
  }
})

// (PIN-18 glossary half, #2557; #2283; #2138) THE POSTURE, §18 AND CHECKPOINT PINS. The seat-conflict
// posture sentence sits on GLOSSARY **Seat-conflict ask** and ADR 0013 Decision 4; design.md §18
// states the D20 rule by its constant, never the retired sweep route; skills/war/SKILL.md names
// `corroborators` in both Checkpoint lists (the phase-report handoff render and the strike list).
test('doc-truth-pins — the seat-conflict posture, design.md §18 and the Checkpoint corroborators lists (#2557, #2283, #2138)', () => {
  const POSTURE = 'A seat conflict with no fix parks its ask and still holds the phase on purpose; a fixable blocker takes a fix round first'
  const entry = glossaryMd.match(/^\*\*Seat-conflict ask\*\* \(audit\):[\s\S]*?(?=\n\*\*[^\n*]+\*\*|\n### )/m)
  assert.ok(entry, 'could not locate the `**Seat-conflict ask** (audit):` entry in GLOSSARY.md — the construct rotted (non-vacuity floor)')
  assert.match(norm(entry[0]), /_Avoid_/, 'the extracted **Seat-conflict ask** entry must span its `_Avoid_` line — extraction truncated')
  assert.ok(norm(entry[0]).includes(POSTURE), 'GLOSSARY.md **Seat-conflict ask** must carry the posture sentence (#2557)')
  const decision = adr0013.match(/^## Decision\n[\s\S]*?(?=\n### |\n## )/m)
  assert.ok(decision, 'could not locate ADR 0013 `## Decision` — the construct rotted (non-vacuity floor)')
  // terminator: the next numbered item or the true end of the section (a bare `$` under `m` would
  // stop at the first line end)
  const d4 = decision[0].match(/^4\. [\s\S]*?(?=\n\d+\. |(?![\s\S]))/m)
  assert.ok(d4, 'could not locate ADR 0013 Decision 4 — the construct rotted (non-vacuity floor)')
  assert.ok(norm(d4[0]).includes(POSTURE), 'ADR 0013 Decision 4 must carry the posture sentence (#2557)')
  const s18 = designRefMd.match(/^## 18\. [^\n]*\n[\s\S]*?(?=\n## )/m)
  assert.ok(s18, 'could not locate design.md `## 18.` — the construct rotted (non-vacuity floor)')
  assert.ok(!/route to the sweep instead of being refused/i.test(norm(s18[0])), 'design.md §18 still routes README and other shared files to the sweep (#2283, OLD-absent)')
  assert.ok(s18[0].includes('RELEASE_SLOT_FILES'), 'design.md §18 must state the D20 rule by its constant `RELEASE_SLOT_FILES` (#2283)')
  const report = skillMd.match(/^Post a phase report — [^\n]*$/m)
  assert.ok(report, 'could not locate the SKILL.md `Post a phase report —` Checkpoint line — the construct rotted (non-vacuity floor)')
  assert.match(report[0], /asks parked \([^)]*`corroborators`/, 'the SKILL.md phase-report handoff render must list `corroborators` on the asks row (#2138)')
  const gate = skillMd.match(/^- \*\*Ask ruling gate — [^\n]*$/m)
  assert.ok(gate, 'could not locate the SKILL.md `- **Ask ruling gate —` bullet — the construct rotted (non-vacuity floor)')
  assert.match(gate[0], /strike list[^\n]*`corroborators`/, 'the SKILL.md Ask ruling gate strike list must render `corroborators` (#2138)')
})

// (End state 8, #2136, #2231, #2242, #2175) The stale schemas.md literals stay gone: the producer
// count, the site-less ace label, the future-tense clauses and the A4 hedge. The A4 hedge also
// stays out of resume-and-recovery.md (#2880).
test('doc-truth-pins — schemas.md carries none of the stale producer, ace-label, tense or hedge literals', () => {
  assert.ok(schemasMd.length > 100000, 'schemas.md did not read (non-vacuity floor)')
  for (const [re, what] of [
    [/Three producers/, 'the producer count (#2136)'],
    [/ace:<task>:a<n>/, 'the site-less ace label (#2231)'],
    [/absent until then/, 'the future-tense absence clause (#2242)'],
    [/A4 latitude/, 'the A4 hedge (#2175)'],
    [/produced once/, 'the future-tense producer clause (#2242)'],
  ]) assert.doesNotMatch(schemasMd, re, `schemas.md still carries ${what}`)
  assert.doesNotMatch(resumeMd, /A4 latitude/, 'resume-and-recovery.md still carries the A4 hedge (#2880, #2175)')
})

// ---- pst T1.5 (plan 2026-11-08-pipeline-skills-and-memory-tooling, PIN-14 to PIN-18, PIN-27 to
// PIN-32): /war-review counts what the engine emits, and the Lead stamps plan backstops. Every
// read joins whitespace runs to one space, so a re-wrapped phrase still matches, and every
// absent-pin is case-insensitive.
const wrJoined = (s) => s.replace(/\s+/g, ' ')
const wrSection = (n) => {
  const m = warReviewSkillMd.match(new RegExp(`^## ${n}\\. [\\s\\S]*?(?=^## ${n + 1}\\. )`, 'm'))
  assert.ok(m, `could not locate war-review § ${n} — construct rotted`)
  return m[0]
}
const wrRow = (label) => {
  const line = warReviewSkillMd.split('\n').find((l) => l.startsWith('| ' + label))
  assert.ok(line, `could not locate the war-review \`${label}\` table row — construct rotted`)
  return line
}
// One §4 bullet: from its `- **name**` opener to the next bullet or blank line, joined.
const wrBullet = (name) => {
  const s = wrSection(4)
  const i = s.indexOf('- **' + name + '**')
  assert.ok(i >= 0, `could not locate the war-review § 4 **${name}** row`)
  const rest = s.slice(i + 2)
  const end = rest.search(/\n- |\n\n/)
  return { at: i, text: wrJoined(end < 0 ? rest : rest.slice(0, end)) }
}

test('pst T1.5: § 2 carries the null-workflowRunId arm after the pinned basename sentence (PIN-14)', () => {
  const s = wrJoined(wrSection(2))
  const pinned = s.indexOf("basename is the harness run id, so it must equal the phase's `workflowRunId`")
  assert.ok(pinned >= 0, 'the pinned basename sentence is gone from § 2')
  const arm = s.indexOf('A `null` `workflowRunId` means no comparison')
  assert.ok(arm > pinned, '§ 2 must carry the null arm after the pinned basename sentence')
  assert.match(s.slice(arm), /^[^.]*mine `transcriptDir` as-is[^.]*never file the half-stamped relaunch row/, 'the null arm must mine `transcriptDir` as-is and never file the half-stamped row')
})

test('pst T1.5: the § 4 half-stamped relaunch row keeps its bold name and carries the null arm (PIN-14)', () => {
  const b = wrBullet('half-stamped relaunch').text
  assert.match(b, /A `null` `workflowRunId` means no comparison/, 'the half-stamped relaunch row must carry the null arm')
  assert.match(b, /never fires on that phase/, 'the half-stamped relaunch row must say it never fires on a null-id phase')
})

test('pst T1.5: the absorbRounds row names the site-form ace label and every engine site, ace-gate unchanged (PIN-15)', () => {
  const row = wrRow('absorbRounds spent per task')
  assert.ok(row.includes('`ace:<site>:<task>:a<n>`'), 'the absorbRounds row must name `ace:<site>:<task>:a<n>`')
  assert.ok(row.includes('`ace-gate:<task>:a<n>`'), 'the absorbRounds row must keep `ace-gate:<task>:a<n>`')
  const sites = [...new Set([...workflowTemplateSrc.matchAll(/aceLabel\(r, '(\w+)'\)/g)].map((x) => x[1]))]
  assert.ok(sites.length > 0, 'could not extract any aceLabel site from workflow-template.js (non-vacuity floor)')
  for (const site of sites) assert.ok(row.includes('`' + site + '`'), `the absorbRounds row must name the \`${site}\` ace site`)
})

test('pst T1.5: no war-review text names the site-less ace label (absent-pin, PIN-15)', () => {
  assert.doesNotMatch(wrJoined(warReviewSkillMd), /ace:<task>:a<n>/i, 'war-review/SKILL.md still names the site-less `ace:<task>:a<n>` label')
})

// Plan 2026-12-31-directory-build, Task 1.4 (PIN-14). The title carries no `#`: an End-state check greps it.
// Each pin is a full sentence, so a negated or shortened rule goes red.
test('war-review issue draft names no project, and WAR asks before it files', () => {
  const doc = readFileSync(join(HERE, '..', '..', 'war-review', 'references', 'offer-issue.md'), 'utf8')
  const steps = doc.split(/^(?=\d+\. )/m).slice(1).map(wrJoined)
  const at = (opener) => {
    const i = steps.findIndex((s) => s.includes(opener))
    assert.ok(i >= 0, `offer-issue.md: no step opens with ${opener}`)
    return i
  }
  const draft = at('**Draft one issue**'), show = at('**Show the drafted issue and the resolved target**')
  assert.ok(draft < show, 'the draft comes before the question')
  for (const [sentence, what] of [
    ['The issue is public, so these rules limit all that the title and the body take from the run:', 'the scope of the rules'],
    ["The title and the body leave out the plan path, the plan, project, branch and file names of the user's project, and quoted text from it.", 'what goes'],
    ['Replace each one with a neutral word, for example "the plan" or "task 6.1".', 'the neutral word'],
    ["Only these stay: random run ids, status words, counts, the operating system, the plugin version and WAR's own file names.", 'the closed list of what stays'],
    ["Anything else goes or becomes a neutral word: free-text reasons, issue numbers, commit ids and absolute paths of the user's repository.", 'all other evidence'],
    ['A scavenged or old run id contains the plan name, so write "a scavenged run" or "an old run".', 'the run id made from a plan name'],
    ["If the reviewed repository is WAR's own, the names stay, because they are the evidence.", "the exception for WAR's own repository"],
    ["It is WAR's own only when its `origin` remote is the target repo of step 2.", "how the step knows WAR's own repository"],
    ['The local review file keeps all names.', 'the local review file'],
  ]) assert.ok(steps[draft].includes(sentence), `the draft step must state ${what}: ${sentence}`)
  assert.ok(steps[show].includes('then file **only on explicit confirmation**. No confirmation → nothing is filed.'), 'the question must come before the filing')
})

test("pst T1.5: the grind row's regression signal excludes the engine's two named hold arms (PIN-16)", () => {
  const row = wrRow('grind measurement')
  for (const prefix of [
    'fix-less blocking finding survived the rebuttal or agreed-block panel',
    'post-rebuttal split or agreed-block panel with no blocking finding',
  ]) {
    assert.ok(workflowTemplateSrc.includes("'" + prefix), `workflow-template.js no longer opens a \`blocked\` text with "${prefix}" — re-quote the arm (A11)`)
    assert.ok(row.includes('`' + prefix + '`'), `the grind row must name the "${prefix}" hold arm`)
  }
  assert.match(row, /`blocked` text starts with neither/, 'the grind row must qualify the regression signal by the `blocked` text prefix')
})

test('pst T1.5: the trials row counts chosen and sweep rows beside the split with the PIN-17 clause (PIN-17)', () => {
  const row = wrRow('trials per merged plan')
  assert.ok(row.includes('row count = split sum + chosen count + sweep count'), 'the trials row must carry the PIN-17 clause literal')
  assert.ok(row.includes('#2452'), 'the trials row must cite #2452')
  assert.ok(row.includes('settled / inconclusive / infra-failed / declined'), 'the trials row must keep its split literal')
  assert.match(row, /chosen pair row is never counted as `settled`/, 'the trials row must say a chosen pair row is never `settled`')
})

test('pst T1.5: the trials row identifies a chosen pair row by the absence of `pair declined:`, since a declined pair row also carries `chosen:`', () => {
  const row = wrRow('trials per merged plan')
  // Oracle from the grammar's own home: the declined pair row form carries `chosen:` too.
  const forkTrials = readFileSync(join(HERE, '..', '..', 'war-strategy', 'references', 'fork-trials.md'), 'utf8')
  assert.ok(forkTrials.includes('`chosen: <design> (user) — pair declined: <reason>`'), 'fork-trials.md no longer gives a declined pair row a `chosen:` field; re-check the trials row predicate')
  assert.ok(row.includes('a chosen pair row (a pair row with no `pair declined:`)'), 'the trials row must identify a chosen pair row by the absence of `pair declined:`')
  assert.ok(!/chosen pair row \([^)]*carries `chosen:`/.test(row), 'a chosen pair row must not be identified by `chosen:`, which declined pair rows also carry')
})

test('pst T1.5: § 4 carries the unstamped phases row after half-stamped relaunch, read from workflow_run (PIN-27)', () => {
  const half = wrBullet('half-stamped relaunch')
  const row = wrBullet('unstamped phases')
  assert.ok(row.at > half.at, 'the unstamped phases row must sit after the half-stamped relaunch row')
  for (const key of ['`workflow_run`', '`workflowRunId`', 'fewer phase records than the ledger', 'record count and a field compare', 'reads no transcript', 'mid-run', '#2669'])
    assert.ok(row.text.includes(key), `the unstamped phases row must carry ${key}`)
  assert.match(row.text, /keeps `endedAt` null or a `land` hold while the ledger shows a later attempt of that phase or a later phase/, 'the unstamped phases row must carry the second fire arm (a null `endedAt` or a `land` hold beside a later ledger attempt or phase)')
  // The neighbouring row stays byte-identical.
  assert.ok(warReviewSkillMd.includes("- **unfinalized phase record** — a phase record missing `endedAt`, `tasks`, or `land` **although\n  the run ended or a later phase started** (evidence the phase-close stamp was skipped). This is a\n  deliberate killed-run discriminator: a run that died mid-phase leaves the run's own `endedAt`\n  null and starts no later phase, so the signal stays silent there — that death already surfaces\n  through the `held:*` / dropped-return signal classes above; this one fires only when a Lead\n  demonstrably outlived the phase and still skipped the close stamp.\n"), 'the unfinalized phase record row must stay byte-identical')
})

test("pst T1.5: Decompose step 4 stamps planFile on every source: 'plan' row (PIN-18)", () => {
  const m = skillMd.match(/^4\. \*\*Backstop extraction.*$/m)
  assert.ok(m, 'could not locate Decompose step 4 in skills/war/SKILL.md')
  assert.match(m[0], /`planFile: <this plan path>` on every `source: 'plan'` row/, "step 4 must stamp `planFile: <this plan path>` on every `source: 'plan'` row")
})

// The schemas.md handoff `backstops` Entry shape restates the engine's declared args.backstops
// shape. The oracle is the engine source: every `{ check, why, runner, ... }` shape literal in
// workflow-template.js, compared with whitespace removed. The Decompose step 4 line in SKILL.md keeps
// its shorter shape on purpose (that line may grow by the planFile sentence only), so it is not read here.
test('pst T1.5: the schemas.md backstops Entry shape equals the engine shape and names planFile (PIN-18)', () => {
  const squash = (s) => s.replace(/\s+/g, '')
  const line = schemasMd.split('\n').find((l) => /^\s*backstops \} \}\s+\/\/ /.test(l))
  assert.ok(line, 'could not locate the handoff `backstops` row in references/schemas.md')
  const entry = line.match(/Entry: (\{ check, why, runner,[^}]*\})/)
  assert.ok(entry, 'the handoff `backstops` row must carry an `Entry: { check, why, runner, ... }` shape')
  const engine = workflowTemplateSrc.match(/\{ check, why, runner, source:[^}]*\}/g) || []
  assert.ok(engine.length >= 1, 'could not locate the args.backstops shape literal in workflow-template.js')
  for (const shape of engine)
    assert.equal(squash(entry[1]), squash(shape), 'the schemas.md backstops Entry shape must equal the engine shape')
  assert.ok(entry[1].includes('planFile?'), 'the Entry shape must list the optional planFile key')
  assert.match(line, /'plan' = [^;]*carries the Lead-stamped `planFile`/, "the 'plan' arm must say the row carries the Lead-stamped planFile")
  assert.match(line, /an 'auto' row carries none/, "the row must say an 'auto' row carries no planFile")
})

test('pst T1.5: the token rows name the envelope a footprint and dedupe the mined consumption by message id (PIN-28)', () => {
  const s2 = wrJoined(wrSection(2))
  const row = wrRow('total tokens')
  for (const [src, label] of [[s2, '§ 2'], [row, 'the total tokens row']]) {
    assert.match(src, /\*\*footprint\*\*/, `${label} must label the envelope a **footprint**`)
    assert.match(src, /\*\*consumption\*\*/, `${label} must label the mined read **consumption**`)
    assert.match(src, /message id/, `${label} must deduplicate the mined read by message id`)
  }
  assert.match(s2, /sums every `attempts\[\]` entry's envelope plus the current attempt's/, '§ 2 must sum the attempts[] envelopes into the phase footprint')
  assert.match(s2, /n\/a \(mixed-source\)/, '§ 2 must keep the mixed-source rule')
  assert.match(s2, /renders `n\/a` when any of them is null or absent/, '§ 2 must render the footprint n/a when any attempt envelope is null')
  assert.doesNotMatch(wrJoined(warReviewSkillMd), /aggregates where present, otherwise Claude Code's transcript files/i, 'the retired envelope-or-transcript wording is back in § 0')
  assert.doesNotMatch(wrJoined(warReviewSkillMd), /authoritative non-transcript source/i, 'war-review still calls the envelope the authoritative non-transcript source')
})

test('pst T1.5: the sub-agents by role row renders n/a for a null count and names dispatch-count drift and the prefetch log (PIN-29)', () => {
  const row = wrRow('sub-agents by role')
  assert.match(row, /`dispatchCounts`/, 'the row must name the `dispatchCounts` object')
  assert.match(row, /renders \*\*`n\/a`\*\* for that role, never `0`/, 'a null or absent count must render n/a, never 0')
  assert.ok(row.includes('dispatch-count drift'), 'the row must name a disagreement dispatch-count drift')
  assert.match(row, /`queries-p\*\.jsonl` is the Lead's prefetch log, never a seat `memory_query` count/, 'the row must name queries-p*.jsonl as the prefetch log')
})

test('pst T1.5: under-stamped counters is named in the § 3 counter rows and as a § 4 row (PIN-30)', () => {
  for (const label of ['lessons written', 'issues filed']) {
    const row = wrRow(label)
    assert.ok(row.includes('under-stamped counters'), `the \`${label}\` row must fire the under-stamped counters row`)
    assert.match(row, /`handoff`|servitorResult/, `the \`${label}\` row must cross-check the run ledger`)
    assert.match(wrJoined(row), /renders the ledger count with the manifest figure in parentheses/, `the \`${label}\` row must render the ledger count with the manifest figure in parentheses`)
  }
  const unstamped = wrBullet('unstamped phases')
  const row = wrBullet('under-stamped counters')
  assert.ok(row.at > unstamped.at, 'the under-stamped counters row must sit after the unstamped phases row')
  assert.match(row.text, /both figures/, 'the under-stamped counters row must name both figures')
})

test('pst T1.5: § 1 follows supersedes and recoveryOf, and the ties-broken pin survives (PIN-31)', () => {
  const s = wrJoined(wrSection(1))
  assert.ok(s.includes('ties broken by ascending ASCII filename order'), 'the ties-broken pin is gone from § 1')
  for (const f of ['`supersedes`', '`recoveryOf`']) assert.ok(s.includes(f), `§ 1 must follow ${f}`)
  assert.match(s, /one row per manifest/, '§ 1 must render one row per chained manifest')
  assert.match(s, /copied stamp/, '§ 1 must report an equal `endedAt` as a copied stamp')
  assert.match(s, /copied stamp and render its wall-clock `n\/a`/, '§ 1 must render a copied stamp wall-clock as `n/a`')
})

test('pst T1.5: the trials row renders a declined fork and a zero split after the PIN-17 clause (PIN-32)', () => {
  const row = wrRow('trials per merged plan')
  const clause = row.indexOf('row count = split sum + chosen count + sweep count')
  assert.ok(clause >= 0, 'the PIN-17 clause is gone from the trials row')
  const fork = row.indexOf('`0 rows · 1 declined fork`')
  assert.ok(fork > clause, 'the trials row must render `0 rows · 1 declined fork` after the PIN-17 clause')
  assert.ok(row.indexOf('`0 / 0 / 0 / 0`') > clause, 'the trials row must render the `0 / 0 / 0 / 0` split after the PIN-17 clause')
  assert.match(row, /never `0 trials`/, 'the declined-fork arm must say never `0 trials`')
})

// (pst seed-1, #2926) README § Repository tests names the staged gate job. The `gate(node-staged)`
// literal is the job name repo-gate.mjs prints, so a rename on either side reds here.
test('pst seed-1: README § Repository tests names the gate(node-staged) job and its env flag (#2926)', () => {
  const m = readmeMd.match(/^## Repository tests\n[\s\S]*?(?=^## )/m)
  assert.ok(m, 'could not locate README `## Repository tests` — construct rotted')
  const s = m[0].replace(/\s+/g, ' ')
  assert.ok(s.includes('One more job, `gate(node-staged)`, reruns'), 'README § Repository tests must name the `gate(node-staged)` job')
  assert.ok(s.includes('`WAR_TEMPLATE_STRIPPED=1`'), 'README § Repository tests must name the staged job\'s `WAR_TEMPLATE_STRIPPED=1`')
  const gate = readFileSync(join(HERE, 'repo-gate.mjs'), 'utf8')
  assert.ok(gate.includes("'gate(node-staged)'"), 'repo-gate.mjs no longer names the `gate(node-staged)` job the README promises')
})

// (shell-floor-cold-terms) WAVE 10's STUB-LESS BORN-COLD BODIES (plan 2026-11-08-shell-floors-tests-
// and-lint, Task 2.5; End state 24). GLOSSARY.md had room under its advisory line for only the
// assert-submodules-ready pointer (pinned by D32), so these two bodies live in glossary-cold.md alone.
// Each must resolve to exactly one heading whose body is non-empty and spans its _Avoid_ line.
test('shell-floor-cold-terms — each stub-less born-cold shell-floor body resolves once and spans its _Avoid_ line', () => {
  const glossaryColdMd = readFileSync(join(HERE, '..', 'references', 'glossary-cold.md'), 'utf8')
  for (const term of ['`overrides.doneWhenPreamble`', 'Pending test-floor pattern']) {
    const heads = glossaryColdMd.split('\n').filter((l) => l === `## ${term}`)
    assert.equal(heads.length, 1, `glossary-cold.md must carry exactly one \`## ${term}\` heading, found ${heads.length}`)
    const esc = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const body = glossaryColdMd.match(new RegExp(`\\n## ${esc}\\n([\\s\\S]*?)(?=\\n## |(?![\\s\\S]))`))
    assert.ok(body && body[1].trim().length > 0, `glossary-cold.md \`## ${term}\` has an empty body`)
    assert.match(body[1], /\n_Avoid_: \S/, `glossary-cold.md \`## ${term}\` body must span its _Avoid_ line`)
  }
})

// ---- memory_query lookup moments in the planning and fix skills (ADR 0055) ----
test('memory_query: each planning and fix skill names its lookup moment, and /survey-corps keeps its mining rule', () => {
  const skill = p => norm(readFileSync(join(HERE, '..', '..', p), 'utf8'))
  for (const [p, re] of [
    ['war-strategy/references/plan-interview.md', /When a fork opens, here or in Stage 2, call the `memory_query` tool with the choice's words before you settle or ask it\./],
    ['war-strategy/SKILL.md', /Call the `memory_query` tool once for each main design choice in the draft, at most five, with the choice's words and files\. Raise a lesson that contradicts the draft as a gap\. Then run the \*\*gap review\*\*/],
    ['red-team/SKILL.md', /call the `memory_query` tool once for each of the riskiest claims in the plan, at most five, with the claim's words and files\. When a lesson bears on a claim, aim a bespoke probe at it\. The lesson is never the proof\. When `--repo` is not the session's project, pass only `repo` as `<--repo>\/docs\/learnings`, and no `local`\. Now derive probes:/],
    ['zero-in/SKILL.md', /2\. Before you edit, call the `memory_query` tool with the bug's words and the files in `direction`\. Then make the change\./],
    ['war-machine/SKILL.md', /before it drafts, calls the `memory_query` tool once for each main design choice in the spec, at most five, with the `local` and `repo` memory roots you put in its prompt;/],
    ['survey-corps/SKILL.md', /Before it writes, the agent calls the `memory_query` tool with the group's theme and files, and with the `local` and `repo` memory roots you put in its prompt\. An archived lesson can shape the spec\. It is never mined into an issue \(Step 0\) and never a `\(verified: …\)` source\./],
    ['survey-corps/SKILL.md', /Exclude `archive\/` in \*\*both\*\* roots/],
  ]) assert.match(skill(p), re, p)
})

// ---- steering-lead: the Lead's steps while a phase runs (plan 2026-12-30-steer-a-running-phase, Task 6.1) ----
// Each row reads one section of steering.md, so the same words in another section never pass it. The
// file is read lazily, so a missing file reds these rows alone.
const steeringSection = (heading) => {
  const text = '\n' + readRefDoc('steering.md')
  const at = text.indexOf(`\n## ${heading}\n`)
  assert.ok(at >= 0, `steering.md has no \`## ${heading}\` section`)
  const end = text.indexOf('\n## ', at + 1)
  return norm(text.slice(at, end < 0 ? undefined : end))
}
const steeringHas = (heading, rows) => {
  const s = steeringSection(heading)
  for (const [re, what] of rows) assert.match(s, re, `steering.md § ${heading}: ${what}`)
}
// The clauses stand in this order in the section.
const steeringOrder = (heading, parts) => {
  const s = steeringSection(heading)
  let last = -1
  for (const p of parts) {
    const at = s.indexOf(p, last + 1)
    assert.ok(at > last, `steering.md § ${heading}: \`${p}\` is missing or out of order`)
    last = at
  }
}
const lineWith = (text, mark) => text.split('\n').find(l => l.includes(mark)) ?? assert.fail(`no line holds \`${mark}\``)
const skillSection = (heading) => skillMd.match(new RegExp(`^## ${heading}[\\s\\S]*?(?=\\n## )`, 'm'))?.[0] ?? assert.fail(`SKILL.md has no \`## ${heading}\``)

test('steering-lead: each launch runs init first, passes the notes file and the key, and starts the watcher', () => {
  steeringHas('Launch', [
    [/Do these steps at every launch of a phase, a relaunch included\./, 'every launch'],
    [/Put `notesFile` and `noteKey` from its output into the launch arguments\./, 'both fields go into the arguments'],
    [/start the watcher as a background command/, 'the watcher runs in the background'],
    [/The phase then takes no notes\. This launch has no `<launch>`\. Start no watcher, and run no \*receipts\* and no \*close\* for it\. The close gate does not apply to it\./, 'a launch without notes has an exit from the close gate'],
  ])
  assert.match(lineWith(skillMd, 'Run **one Workflow per phase**'), /run `steer\.mjs init` first \(a replay runs none\)/, 'SKILL.md: a replay runs no init')
  steeringOrder('Launch', ['Before you assemble the launch arguments, run *init*', 'Put `notesFile`', 'Dispatch the phase.', '" watch --run'])
  steeringHas('Question', [[/^ ?Question 1\. Start the watcher again first\./, 'the watcher starts again after each question']])
})

test('steering-lead: init gets the plan file, the unattended flag and the claimed End states', () => {
  const init = lineWith(readRefDoc('steering.md'), 'steer.mjs" init')
  assert.match(init, / --plan-file </)
  assert.match(init, / --claimed </)
  steeringHas('Launch', [
    [/Always give `--plan-file`\./, 'the plan file at each launch'],
    [/Add `--afk` when `run\.afk` is true\./, 'the unattended flag'],
    [/Always give `--claimed`\. Its value is the numbers, in the intent of the plan, of the End states that this phase claims\. If the phase claims none, give `none`\./, 'the claimed End states'],
  ])
})

test('steering-lead: an unreadable journal gives a warning at once and the phase continues', () => {
  steeringHas('Launch', [[/cannot read the journal \(`EXIT\.unreadable`\)[^.]*: warn the operator at once and continue\. The phase runs on\. Start no new watcher\. The close report lists each question that was not shown\./, 'warn and continue']])
})

test('steering-lead: every list of launch arguments names notesFile, noteKey and endStateChanges', () => {
  const late = readRefDoc('late-defects.md')
  for (const [name, text] of [
    ['SKILL.md per-phase launch', lineWith(skillMd, 'Run **one Workflow per phase**')],
    ['resume-and-recovery.md machine-local resume', lineWith(resumeMd, 'Then take a fresh [Recovery relaunch]')],
    ['resume-and-recovery.md shared mechanics', lineWith(resumeMd, '- **Operator notes**')],
    ['resume-and-recovery.md relaunch check (a)', lineWith(resumeMd, '- **(a) Args**')],
    ['resume-and-recovery.md runbook step 4', lineWith(resumeMd, '4. **Relaunch as a sanctioned recovery relaunch.**')],
    ['late-defects.md seed-only phase', lineWith(late, 'launch one seed-only phase before Finish')],
    ['late-defects.md fix-now relaunch', lineWith(late, 'relaunch the held phase as a sanctioned recovery relaunch')],
  ]) for (const key of ['notesFile', 'noteKey', 'endStateChanges']) assert.ok(text.includes('`' + key + '`') || text.includes('`args.' + key + '`'), `${name} does not name ${key}`)
})

test('steering-lead: a question goes to a card, or to a print and a notification in an unattended run', () => {
  steeringOrder('Question', ['Start the watcher again first', 'Mark the session as waiting', 'If a push notification tool exists, send a notification', 'Ask with a question card'])
  steeringHas('Question', [
    [/Under `--afk` or in a campaign, never open a card\. Print the question and send the notification\. If no answer arrives, the `--afk` ask rule of the Checkpoint decides\./, 'the unattended arm'],
    [/A seat conflict needs a new audit, so no note can rule it\./, 'a seat conflict waits'],
  ])
})

test('steering-lead: a note holds only the own words of the operator, and the PR body lists each one that had no effect', () => {
  steeringHas('Note', [
    [/Write a note only from the operator's own words\./, 'own words'],
    [/This rule also holds under `--afk`\./, 'also unattended'],
    [/List each refused and each expired note, with its reason, in the phase report and in the PR body\./, 'the report and the PR body'],
  ])
  assert.match(norm(skillMd.slice(skillMd.indexOf('\n## Finish'))), /each refused and each expired operator note with its reason/, 'the Finish step lists them in the PR body')
})

test('steering-lead: an End-state change is committed first, kept by a local ref and pushed only at the Checkpoint', () => {
  steeringHas('End state', [
    [/Push nothing while the phase runs/, 'no push during the phase'],
    [/the plan commit of the last End-state note of this launch/, 'the base of the next change'],
    [/`git update-ref refs\/war\/notes\/<runId>\/<phase> <to>`/, 'the ref'],
    [/Never apply the commit of a refused or expired End-state note without the operator\./, 'no unapplied change'],
    [/If it prints a line, stop and tell the operator\./, 'a dirty launch checkout stops the Lead'],
    [/If § After a stop cut it, use that one\./, 'one worktree holds all plan changes'],
    [/Add and commit the other plan changes of this Checkpoint \(§ After a stop and § Late note\)\. If no commit sits above `origin\/<working>`, push nothing and go to step 5\. Else push from that worktree:/, 'no push without a new commit'],
    [/ 5\. Remove the worktree\./, 'the step after a skipped push'],
    [/Do steps 1 and 4 to 7 also when only a stop or a late note changed the plan, and for a stop answer that waits for \*close\* \(§ After a stop\)\./, 'a plan change without an End-state note is pushed too'],
  ])
  steeringOrder('End state', ['Push nothing while the phase runs', 'git worktree add --detach', 'git update-ref refs/war/notes/', 'At the Checkpoint', 'Cherry-pick the plan commit of each applied End-state note', '" land-advance <working>',
    'git update-ref -d refs/war/notes/', 'status --porcelain', 'merge --ff-only origin/<working>', 'confirm that it holds the new text'])
  const preflight = resumeMd.slice(resumeMd.indexOf('## Resume reconciliation pre-flight'), resumeMd.indexOf('## Checkpoint outcome handling'))
  for (const s of ['refs/war/notes/<runId>/<phase>', '<launch>.notes']) assert.ok(preflight.includes(s), `the resume pre-flight names ${s}`)
})

test('steering-lead: the Checkpoint merges the receipts, lists each note, records the rulings and runs close', () => {
  steeringOrder('Checkpoint', ['**Merge the receipts.**', '**List every note** in the phase report, with its text and its receipt.', '**Show a ruled ask as answered.**', '**Write each ruling of the phase as an adjudication row**',
    '**Route the rulings.**', '**After a stop**', '**Apply the End-state changes**', '**Move each expired note on**', '**Run *close*.**'])
  steeringHas('Checkpoint', [
    [/Never start an applied ruling again, as a task or as a dispatch\./, 'an applied ruling never runs twice'],
    [/A \*fix\* ruling that ended refused takes the existing route for a ruling that cannot run/, 'a refused fix'],
    [/A \*file\* ruling on a `behavior` row is the operator's written reason\./, 'a file ruling on a behavior row'],
    [/Copy `hotspot` from the `finding` of the parked ask \(the top-level `asks\[\]`\) into its `ruledAsks` record\./, 'a ruled performance question keeps its field'],
    [/Do not launch the next phase before it is green\./, 'close gates the next launch'],
    [/A launch without notes \(§ Launch\) has no \*receipts\*, no note list and no \*close\*\./, 'a launch without notes is exempt'],
    [/When no note expired, leave out `--moves`\./, 'close refuses a moves file that does not exist'],
    [/\*\*After a stop\*\*, do § After a stop\. If the launch also has an applied End-state note, the plan edit of the stop waits until \*close\* is green\./, 'the stop answer waits for close'],
    [/\*\*Apply the End-state changes\*\*, add the plan edits of § Late note, and move the launch checkout forward/, 'the task of a late note goes into the same push'],
  ])
  assert.match(floorBullet(), /A \*file\* ruling of an operator note is that written reason/)
  assert.match(norm(lateDefectsRead()), /A \*file\* ruling of an operator note on a `behavior` row is that written reason/)
})

test('steering-lead: after a stop the operator decides each End state that was not judged, and the relaunch leaves the task out', () => {
  steeringHas('After a stop', [
    [/Ask the operator about each End state that was not judged: drop it, change it, or move it to a later phase\. Never choose for the operator, also under `--afk`\./, 'the three answers'],
    [/Write the answer into the plan, in the throwaway worktree of the Checkpoint list of § End state and never in the launch checkout\./, 'the place of the plan edit'],
    [/Mark the stopped task and each of its dependents in the plan/, 'the mark in the plan'],
    [/The step \*Apply the End-state changes\* of § Checkpoint pushes the plan\. Relaunch \(§ Relaunch\) only after \*close\* is green\./, 'the push and close come before the relaunch'],
    [/If this launch also has an applied End-state note, do steps 2 and 3 only after \*close\* is green\. Then push them with steps 1 and 4 to 7 of the Checkpoint list of § End state\. The relaunch waits for that push too\./, 'a stop with an applied End-state note'],
  ])
  steeringHas('Relaunch', [
    [/Read the End states from the plan on `origin\/<working>`/, 'the End states come from the pushed plan'],
    [/leave out the stopped task and each of its dependents, and keep every other task of the phase\. This is the one exception to "pass the full original phase DAG"\./, 'the one exception'],
    [/for each applied End-state note, in the order of the notes, oldest first\. Take the fields from the note\. Then add a row for an End state that the operator changed/, 'the newest text of an End state is the last row'],
    [/changed at the Checkpoint after a stop\. For that row, `oldText` and `newText` are the whole End-state item before and after the change, `planCommit` is the commit that you pushed, and `planFile` is the plan path\./, 'the fields of a row without a note'],
    [/for each applied End-state note,[^|]*until the integration branch holds the new plan/, 'endStateChanges until the branch holds the plan'],
  ])
  // Each restatement of the row rule names the row of a stop answer, which has no note.
  const stopRow = /End-state notes?(?: in the copied run folder)? and (?:for|from) each End state that the operator changed after a stop/
  for (const mark of ['Then take a fresh [Recovery relaunch]', '- **Operator notes**', '- **(a) Args**'])
    assert.match(lineWith(resumeMd, mark), stopRow, `resume-and-recovery.md, ${mark}`)
  assert.match(lineWith(schemasMd, 'Optional `endStateChanges`'), /that notes made in an earlier launch and that the operator made after a stop/, 'schemas.md')
  const runbook = resumeMd.slice(resumeMd.indexOf('### Held-partial-phase recovery runbook'))
  const arm = runbook.indexOf('0. **An `operatorStop` row'), step1 = runbook.indexOf('1. **Adjudicate the escalation.**')
  assert.ok(arm > 0 && arm < step1, 'the arm for a stop stands before step 1')
  assert.match(runbook.slice(arm, step1), /the one exception to "pass the full original phase DAG"/)
  assert.match(lineWith(runbook, '4. **Relaunch as a sanctioned recovery relaunch.**'), /a stop in step 0 is the one exception/)
})

test('steering-lead: an expired note moves to a task, to one dispatch or back to the operator', () => {
  steeringHas('Late note', [
    [/make the note a small task of that phase, with its own `Done when`\. If a task of that phase already owns the file, add the note to that task\./, 'the next phase'],
    [/Write the new task and its `- Done when:` bullet into the plan, in the throwaway worktree of the Checkpoint list of § End state, after the cherry-picks and before the push\. The launch check refuses a `Done when` that the plan lacks\. A note that joins a task needs no new bullet\./, 'the plan holds the Done when of the new task'],
    [/\*\*The final phase:\*\* run one small dispatch after the land/, 'the final phase'],
    [/a late End-state change, a late stop, and on the final phase a note that is too large for one commit\./, 'back to the operator'],
    [/Each row has exactly one of `nextTask`, `dispatch` and `returned`, as text\./, 'the move row of close'],
  ])
})

test('steering-lead: SKILL.md points at each part of steering.md, and the three ask texts name the note', () => {
  for (const [heading, trigger] of [['Per phase', 'When launching a phase'], ['Per phase', 'When the watcher ends, or the operator sends a correction while a phase runs'], ['Checkpoint', 'When a phase returns']])
    assert.match(skillSection(heading), new RegExp(`${trigger}, read \\[references/steering\\.md\\]\\(references/steering\\.md\\)`), `${heading}: ${trigger}`)
  assert.match(lineWith(skillMd, 'When the watcher ends, or'), /\(§ Launch, § Question, § Note and § End state\)/, 'SKILL.md: § Launch holds the watcher endings')
  const byNote = /through a note (?:while|during) the phase/
  assert.match(lineWith(skillMd, '**Assemble, thread, and record'), byNote, 'SKILL.md, the adjudication producers')
  assert.match(lineWith(skillMd, '- **Audits** — '), byNote, 'SKILL.md, the Audits bullet')
  assert.match(lineWith(skillMd, '- **Ask ruling gate'), /An ask with a `ruling` was ruled by a note: show it as answered and do not ask it again\. Never start an applied ruling again, as a task or as a dispatch\./, 'SKILL.md, the strike-list gate')
  const eligibility = norm(readRefDoc('disposition-eligibility.md'))
  assert.match(eligibility.slice(eligibility.indexOf('Ask eligibility')), byNote, 'disposition-eligibility.md')
  assert.match(lineWith(readRefDoc('file-followups.md'), '**Ruled-ask filing parity'), byNote, 'file-followups.md')
})

test('steering-lead: the note kinds, rulings, endings and flags of steering.md are those of steer.mjs', async () => {
  const { NOTE_KINDS, RULINGS, RECEIPT_ENDINGS, EXIT, LIMITS, STATUS_FILE } = await import('./steer.mjs')
  const doc = readRefDoc('steering.md'), note = steeringSection('Note')
  const ticks = s => [...s.matchAll(/`([^`]+)`/g)].map(m => m[1])
  assert.deepEqual([...doc.matchAll(/^\| `([a-z-]+)` \|/gm)].map(m => m[1]), NOTE_KINDS)
  assert.deepEqual(ticks(/rule an open question: ([^|]*)\|/.exec(note)[1]), RULINGS)
  assert.deepEqual(ticks(/Each note ends ([^.]*)\./.exec(note)[1]), RECEIPT_ENDINGS)
  for (const m of doc.matchAll(/`EXIT\.(\w+)`/g)) assert.ok(Object.hasOwn(EXIT, m[1]), m[0])
  for (const v of [STATUS_FILE, LIMITS.noteChars.toLocaleString('en-US'), String(LIMITS.noteChars)]) assert.ok(!doc.includes(v), `steering.md names the export, not the value ${v}`)
  // The flags of each command line.
  const src = readFileSync(join(HERE, 'steer.mjs'), 'utf8'), seen = []
  for (const [, verb, rest] of doc.matchAll(/steer\.mjs" ([a-z]+) (.*)/g)) {
    const known = ticks(new RegExp(`^  ${verb}: \\[(.*)\\],$`, 'm').exec(src)[1].replaceAll("'", '`'))
    seen.push(verb)
    for (const [, flag] of rest.matchAll(/--([a-z-]+)/g)) assert.ok(known.includes(flag), `${verb} takes no --${flag}`)
  }
  assert.deepEqual(seen, ['init', 'watch', 'note', 'receipts', 'close'])
})
