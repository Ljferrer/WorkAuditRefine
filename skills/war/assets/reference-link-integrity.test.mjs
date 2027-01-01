// reference-link-integrity.test.mjs — durable link-resolution + retired-citation +
// header-truth + revert-doctrine + step-4-citation + D3-fallback sweep over the prose
// surfaces that carry references/ pointers: the SCAN_DIRS directories plus README.md, the
// root-level file entry that joined in 2026-08-25-doc-truth-and-drift-guard-debt Phase 2
// (#1673) (plan 2026-08-02-references-pointer-link-truth Task 1.3;
// source spec docs/specs/2026-08-02-references-pointer-link-truth-design.md §4.6, and the
// mechanical homes for that plan's End states 4-6; hardened by plan
// 2026-08-06-references-pointer-integrity Task 1.1 — anchored-form resolution,
// whitespace-tolerant retirement patterns, fail-closed headerRegion, #1277 presence arm).
//
// Why a NEW sibling file rather than a skill-doc-contracts.test.mjs block: the spec
// sanctions either ("or sibling"); a separate file keeps this guard file-disjoint from the
// concurrent campaign plans that own skill-doc-contracts.test.mjs and
// workflow-template.engine-1.test.mjs. Auto-discovered by `node --test 'skills/**/*.test.mjs'` — no
// wiring needed.
//
// Self-match note (the coupling-comment lesson — a comment that restates a sweep's own
// pattern bytes becomes a hit for that sweep): the scans below read ONLY *.md files —
// those under agents/ and skills/war/references/, plus the named root-level README.md.
// This file is a .mjs under skills/war/assets/, so neither its pattern literals nor the
// carrier names quoted in these comments can ever be counted by the sweeps they document.
//
// Root is resolved from import.meta.url — NEVER process.cwd() (the suite's standing idiom:
// a subagent's cwd is the main repo and resets between bash calls).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)); // skills/war/assets
const REPO_ROOT = join(HERE, '..', '..', '..');

// Directory SCAN, never a hand-enumerated file list: a renamed or added surface must widen
// this sweep, never silently narrow it (the enumerated-destination existsSync fail-open
// lesson — an enumerated list turns a rename into a quietly skipped file).
const AGENTS_DIR = 'agents';
const REFERENCES_DIR = 'skills/war/references';
const SCAN_DIRS = [AGENTS_DIR, REFERENCES_DIR];

// README.md joins the same sweep (#1673) as a root-level FILE entry, not a scan directory:
// the repo root holds unrelated non-prose files, so scanning it as a directory would widen
// this sweep far past the prose surfaces it guards. The directory-scan design above is
// preserved untouched — SCAN_DIRS still scans, and each named root-level file below is
// resolved repo-root-relative and joins SCANNED alongside the scanned directories. A second
// root-level prose surface joins by name here (UNION extension), never by widening SCAN_DIRS.
const ROOT_DIR = '.';
const SCAN_FILES = ['README.md'];

// Every scan UNIT — the SCAN_DIRS directories plus the root-level file entry. The non-vacuity
// floors below iterate this, not SCAN_DIRS, so a README that stops contributing a resolvable
// link reds here instead of passing as "no dead links".
const SCAN_UNITS = [...SCAN_DIRS, ROOT_DIR];

function scan(dir) {
  return readdirSync(join(REPO_ROOT, dir))
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => ({
      dir,
      rel: `${dir}/${f}`,
      abs: join(REPO_ROOT, dir, f),
      text: readFileSync(join(REPO_ROOT, dir, f), 'utf8'),
    }));
}

function scanFile(rel) {
  const abs = join(REPO_ROOT, rel);
  return { dir: ROOT_DIR, rel, abs, text: readFileSync(abs, 'utf8') };
}

const SCANNED = [...SCAN_DIRS.flatMap(scan), ...SCAN_FILES.map(scanFile)];

// --- Construct extraction ----------------------------------------------------------
// Shared by the header-truth and revert-doctrine arms. Anchored on headings, never on line
// numbers — line numbers rot across the serial merge queue.

/**
 * Text preceding the file's first `## ` heading. Returns null for a document with no `## `
 * heading — fail CLOSED (#1275 secondary), so a heading-stripped file surfaces as a loud
 * per-file assertion at the call site instead of silently widening the "header" to the
 * entire document and letting body prose satisfy a header-scoped check. Every call site
 * asserts non-null, naming the file it read.
 */
function headerRegion(text) {
  const m = /^## /m.exec(text);
  return m ? text.slice(0, m.index) : null;
}

/**
 * Region from the first `## ` heading matching `headingRe` (pass a NON-global regex — a
 * /g/ regex would carry lastIndex state across lines) through the next `## ` heading or
 * EOF. Returns null when no heading matches, so callers can assert the section was found
 * instead of passing an empty region through a keyword loop that would vacuously succeed.
 */
function sectionByHeading(text, headingRe) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => l.startsWith('## ') && headingRe.test(l));
  if (start === -1) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (lines[i].startsWith('## ')) {
      end = i;
      break;
    }
  }
  return lines.slice(start, end).join('\n');
}

test('reference link integrity — headerRegion fails closed on a heading-less document (synthetic fixtures)', () => {
  // Committed lock for the fail-closed flip (Task 1.1(c)): every file in the live scanned
  // corpus carries a `## ` heading, so without these synthetic fixtures the null branch
  // would be committed yet unobservable on the committed corpus — the wrapped-control
  // discipline (D7), applied to the extraction axis.
  assert.equal(
    headerRegion('a document with a title line\nand prose, but no h2 heading anywhere\n'),
    null,
    'fail-closed lock — headerRegion must return null for a document with no "## " heading',
  );
  assert.equal(
    headerRegion('preamble line\n## first heading\nbody\n'),
    'preamble line\n',
    'non-null control — headerRegion must return exactly the text before the first "## " heading',
  );
});

// --- Arm 1: link resolution ---------------------------------------------------------
// Inline links in the `](target)` form, with markdown's optional `"title"` suffix.
// Reference-style links (`[text][label]`) are deliberately out of scope: none exist in the
// scanned set, and the resolution question they raise belongs to the link DEFINITION.
const LINK_TARGET = /\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const LINK_OPEN = /\]\(/g;

// The ratified agent-card pointer FAMILY shape is plugin-root-anchored (the supersession
// ADR, cited by slug — agent-card-pointer-skeleton-plugin-root-anchored — never by number:
// the ADR lands in this same wave, so no number is knowable here). The prefix is spelled as
// a plain single-quoted string, NEVER inside a JS template literal — there the placeholder
// would interpolate; here it is data (D6).
const PLUGIN_ROOT_PREFIX = '${CLAUDE_PLUGIN_ROOT}/';

/**
 * Permitted resolution roots for one link target — the resolver states TOLERANCE (D6),
 * deliberately not shape: a file-relative target resolves from the carrying file's own
 * directory (for a root-level file entry that directory IS the repo root, so its relative
 * targets resolve repo-root-relative); an agents/ target additionally resolves repo-root-relative; and a target
 * beginning with the literal plugin-root placeholder resolves its remainder against
 * REPO_ROOT (plugin root ≡ repo root in this repo), from any scanned file, dir or
 * root-level entry alike. Link SHAPE
 * enforcement stays per-card in workflow-template.engine-1.test.mjs — a scan-wide shape assert here
 * is out of this sweep's scope.
 */
function resolutionRoots(file, target) {
  if (target.startsWith(PLUGIN_ROOT_PREFIX)) {
    return { roots: [REPO_ROOT], rel: target.slice(PLUGIN_ROOT_PREFIX.length) };
  }
  return {
    roots: file.dir === AGENTS_DIR ? [dirname(file.abs), REPO_ROOT] : [dirname(file.abs)],
    rel: target,
  };
}

test('reference link integrity — every markdown link target on every scanned prose surface (agents/, skills/war/references/, README.md) resolves to a real file', () => {
  // Non-vacuity floor: an empty scan would satisfy every assert below without checking
  // anything (delete-the-feature test: the sweep must be observably running).
  for (const dir of SCAN_UNITS) {
    assert.ok(
      SCANNED.some((f) => f.dir === dir),
      `scan unit ${dir} found no *.md files — every assert in this suite would pass vacuously`,
    );
  }

  // Positive control (non-vacuity, the D7 control discipline): the anchored form must
  // resolve here and now, BEFORE any scanned card carries it — a broken prefix literal
  // would otherwise first surface as a confusing dead-link red at the card-flip task's
  // merge. Probe target: this suite file itself, which always exists.
  // The probe target is spelled as LITERAL BYTES, never `PLUGIN_ROOT_PREFIX + ...` (#1542):
  // round-tripping the constant through the resolver it feeds made this control
  // self-satisfied — any edit to the constant moved probe and expectation together and the
  // control stayed green. The constant's own bytes are asserted first, so a changed prefix
  // reds here by name.
  assert.equal(
    PLUGIN_ROOT_PREFIX,
    '${CLAUDE_PLUGIN_ROOT}/',
    'anchored-form control failed — PLUGIN_ROOT_PREFIX no longer holds the ratified plugin-root placeholder bytes',
  );
  const anchoredProbe = resolutionRoots(
    { dir: REFERENCES_DIR, abs: join(REPO_ROOT, REFERENCES_DIR, 'auditor-teach.md') },
    '${CLAUDE_PLUGIN_ROOT}/skills/war/assets/reference-link-integrity.test.mjs',
  );
  assert.deepEqual(
    anchoredProbe,
    { roots: [REPO_ROOT], rel: 'skills/war/assets/reference-link-integrity.test.mjs' },
    'anchored-form control failed — a plugin-root-anchored target must resolve its remainder against REPO_ROOT alone',
  );
  assert.ok(
    existsSync(resolve(anchoredProbe.roots[0], anchoredProbe.rel)),
    'anchored-form control failed — the probe remainder did not resolve to a real file under REPO_ROOT',
  );

  const dead = [];
  const resolvedPerDir = new Map(SCAN_UNITS.map((d) => [d, 0]));

  for (const file of SCANNED) {
    const targets = [...file.text.matchAll(LINK_TARGET)].map((m) => m[1]);
    // Parse completeness — fail CLOSED rather than silently skipping a link form the
    // extractor does not recognise (the same silent-narrowing hazard the directory scan
    // above closes for files). If a legitimate NON-link `](` ever lands in a scanned .md
    // (inside a fenced code block, say), widen the extractor or except that case
    // explicitly here; deleting this check would reopen the hazard, not fix it.
    const opens = (file.text.match(LINK_OPEN) || []).length;
    assert.equal(
      targets.length,
      opens,
      `${file.rel}: the link extractor parsed ${targets.length} of ${opens} '](' occurrences — an unrecognised link form would be swept silently`,
    );

    for (const raw of targets) {
      if (raw.startsWith('#')) continue; // in-page anchor
      if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) continue; // absolute URL, any scheme
      const target = raw.split('#')[0]; // strip the #fragment suffix
      if (!target) continue;
      // RESOLUTION-ONLY, deliberately not a shape assert — resolutionRoots() above states
      // the resolver's tolerance: file-relative, repo-root-relative, and plugin-root-
      // anchored targets ALL resolve. Accepted looseness, recorded rather than engineered
      // away: a dead agents/ link could coincidentally resolve under another permitted
      // root. Every permitted root is inside the repo, so any resolution is a real file,
      // and per-shape enumeration would reintroduce the enumerated-list fail-open hazard
      // this scan exists to avoid.
      const { roots, rel } = resolutionRoots(file, target);
      if (roots.some((r) => existsSync(resolve(r, rel)))) {
        resolvedPerDir.set(file.dir, resolvedPerDir.get(file.dir) + 1);
      } else {
        dead.push(`${file.rel} -> ${raw}`);
      }
    }
  }

  // Second non-vacuity floor: each root must have contributed at least one resolvable
  // target, so an extractor that stopped matching cannot pass as "no dead links".
  for (const dir of SCAN_UNITS) {
    assert.ok(
      resolvedPerDir.get(dir) > 0,
      `no resolvable markdown link target found under ${dir}/ — the resolution arm did not actually run`,
    );
  }
  // Custom message suppresses node:assert's generated diff, so the delta is interpolated by
  // hand (the assert-deepEqual-custom-message lesson).
  assert.deepEqual(
    dead,
    [],
    `dead markdown link target(s) — each resolves under neither permitted root:\n  ${dead.join('\n  ')}`,
  );
});

// --- Arm 2: the retired citation form ------------------------------------------------
// The retired form is ONE parenthetical carrying both `SKILL.md` and the
// co-source-of-truth phrase — the dangling citation that named SKILL.md as the home of
// doctrine which had already moved to submodule-flows.md.
//
// Keyed on the CITATION FORM, never the bare phrase (the backstop-retirement-grep
// false-red lesson: sweep for the retired form, never for a substring the sanctioned
// replacement also carries). The carriers of the bare phrase listed here are ratified and
// must stay unflagged:
//   1. submodule-flows.md's own "Resume — submodule remote as co-source-of-truth" section
//      heading and body — the doctrine's real home;
//   2. design.md's co-source-of-truth paragraph;
//   3. auditor-teach.md's Gitlink-bump pin-validity step-4 replacement citation, which
//      pairs `submodule-flows.md` — never SKILL.md — with the phrase.
// BOTH token orders are covered (red-team adjudication 6, 2026-08-03: a single-order guard
// false-negates on a reversed-order reintroduction of the identical dangling citation), and
// the match is case-insensitive. Keeping the match scoped inside one parenthetical is what
// leaves the sanctioned carriers above green.
const RETIRED_CITATION = /\([^)]*(?:SKILL\.md[^)]*co-source-of-truth|co-source-of-truth[^)]*SKILL\.md)[^)]*\)/gi;

test('reference link integrity — the retired SKILL.md co-source-of-truth citation form is absent from every scanned prose surface', () => {
  // Positive control (non-vacuity): the pattern must still FIRE, in both token orders,
  // against synthetic literals of the retired form — a negative-only assert would stay
  // permanently, silently green after a stray escape or renamed token broke the pattern.
  // Safe from self-match: these literals live in this .mjs and the sweeps read only *.md
  // (see the self-match note atop this file). Matched through a NON-global copy —
  // RETIRED_CITATION carries /g/, and RegExp.prototype.test's lastIndex state would leak
  // across the controls and into the matchAll scan below (matchAll clones inherit
  // lastIndex).
  const CITATION_ONCE = new RegExp(RETIRED_CITATION.source, RETIRED_CITATION.flags.replace('g', ''));
  for (const control of [
    '(prompt-surface simplification; see SKILL.md, submodule co-source-of-truth)',
    '(prompt-surface simplification; see submodule co-source-of-truth, SKILL.md)',
  ]) {
    assert.match(
      control,
      CITATION_ONCE,
      `positive control failed — RETIRED_CITATION no longer matches the retired citation form: ${control}`,
    );
  }

  const hits = [];
  for (const file of SCANNED) {
    for (const m of file.text.matchAll(RETIRED_CITATION)) hits.push(`${file.rel}: ${m[0]}`);
  }
  assert.deepEqual(
    hits,
    [],
    `retired citation form (SKILL.md + the co-source-of-truth phrase inside one parenthetical) — cite submodule-flows.md's own section instead:\n  ${hits.join('\n  ')}`,
  );
});

// --- Arm 3: header truth --------------------------------------------------------------
// EVERY live eviction destination under skills/war/references/ whose header makes the
// byte-identity claim — each one's header must carry that claim qualified "at eviction
// time" (destinations that make no such claim, e.g. file-followups.md, sit in
// QUALIFIED_HEADERS_EXEMPT below instead). The list is a UNION that only
// ever grows: a new eviction destination joins it on creation, and an existing destination
// found unlisted joins it in the same touch that notices the gap (the directory-scan census
// below reds a file that joins neither this list nor its exemption table). Read by direct
// readFileSync and NOT filtered out of the scan results: fail-closed, so a rename throws
// ENOENT loudly instead of narrowing the check to whatever files still happen to match.
const QUALIFIED_HEADERS = [
  'resume-and-recovery.md',
  'submodule-flows.md',
  'worker-servitor-edges.md',
  'auditor-teach.md',
  'glossary-cold.md',
  // ask-disposition Task 1.1: the war-auditor.md eligibility-blockquote eviction destination
  // (joined on creation per the UNION-extension precedent above).
  'disposition-eligibility.md',
  // engine-reliability Phase 2 Task 2 polish: the agents/war-refiner.md Budget-Raise
  // byte-funding eviction destination (joined per the UNION-extension precedent above),
  // plus refiner-recovery.md — a pre-existing eviction destination whose header already
  // carried the qualifier but was unlisted (sibling gap closed in the same touch).
  'budget-raise-floor.md',
  'refiner-recovery.md',
  // in-run-finding-resolution Phase 3 Task 2 completion: the skills/war/SKILL.md
  // Run-manifest per-stamp field-detail eviction destination, byte-funding the card's
  // 56 B of remaining headroom (joined on creation per the UNION-extension precedent above).
  'run-manifest.md',
  // doc-truth-and-drift-guard-debt Phase 2 Task 1 (#1538/#1535/#1446): two pre-existing
  // SKILL.md eviction destinations that were never listed. Both headers were qualified "at
  // eviction time" in this same touch — pin-after-fix, never a guard authored from issue text.
  'setup.md',
  'docker-gate.md',
  // in-band-absorb-default Phase 3 polish: the agents/war-auditor.md execution-evidence checklist
  // eviction destination (D16, created at Phase 3 Task 1 and found unlisted — the same arm as
  // setup.md/docker-gate.md above: a destination joins in the touch that notices the gap), plus
  // gate-failure-classification.md — the Phase 2 agents/war-refiner.md eviction (D12), likewise
  // unlisted at creation; both headers were qualified "at eviction time" in this touch (#2047).
  'gate-audit-checklist.md',
  'gate-failure-classification.md',
  // #2099 emergency patch (0.21.12): the skills/war/SKILL.md staging-step eviction destination
  // (resume/restage/stage-failure doctrine plus the new comment-strip section), joined on creation.
  'staged-script.md',
  // engine-and-audit-verdict-integrity Phase 11 Task 11.2: the skills/war/SKILL.md §Audits
  // default-roster sentence's eviction destination (byte-funding the D17 boundary sentence),
  // joined on eviction per the UNION-extension precedent above.
  'design.md',
  // blocked-ace-and-merge-provenance Task 2.1 (#2485): the agents/war-refiner.md merge-task eviction
  // destination behind the card's "when merging a task" pointer, joined on creation.
  'merge-provenance.md',
  // 2026-10-27-memory-query-mcp-tool Task 1.3: the agents/war-auditor.md `## Pin transfer (#1913)` body's
  // eviction destination (byte-funding the card's memory_query tools: entry, PIN-5), joined on creation.
  'pin-transfer.md',
  // #2545: the skills/war/SKILL.md retired-token sweep eviction destination, joined on creation.
  'retired-token-sweep.md',
  // 2026-11-04-late-defects-fixed-in-run Task 2.1: the agents/war-auditor.md stale-looking-but-correct
  // calibration block's eviction destination (byte-funding the card's findingClass sentences), joined on creation.
  'finding-class.md',
  // 2026-11-04-late-defects-fixed-in-run Task 6.2: the CONTEXT.md Exclusion set and Terminal pass
  // behavior-row passages' eviction destination (byte-funding the late-defect glossary entry), joined on creation.
  'late-defects.md',
  // #2635: the skills/war/SKILL.md Gate 2 promotion eviction destination, joined on creation.
  'learnings-publication.md',
];

// The directory-scan census over QUALIFIED_HEADERS (#2089, PIN-11): every *.md file under
// skills/war/references/ is either listed above or exempt below with its reason. A new file
// that joins neither reds the census, so an unlisted eviction destination can no longer
// narrow the header-truth arm by omission. Each reason says why the file carries no
// byte-identity claim for the arm to check.
const QUALIFIED_HEADERS_EXEMPT = new Map([
  ['artifact-evidence-lead.md', 'born cold: the Lead side of the REA evidence gate, never moved off a card'],
  ['backward-chain-audit.md', 'born cold: its rules section rides byte-equal in the dispatched prompt, pinned by the engine fixture, not moved off a card'],
  ['backward-chain-examples.md', 'born cold: an examples bank read by pointer, never moved off a card'],
  ['backward-chain-fix.md', 'born cold: its rules section rides byte-equal in the dispatched prompt, pinned by the engine fixture, not moved off a card'],
  ['backward-chain-worker.md', 'born cold: its rules section rides byte-equal in the dispatched prompt, pinned by the engine fixture, not moved off a card'],
  ['budget-rebaseline.md', 'born cold: the operator re-baseline pass, never moved off a card'],
  ['file-followups.md', 'moved off agents/war-refiner.md under ADR 0042, but its header makes no byte-identity claim (the dispatched prompt carries the instructions verbatim), so there is no claim to qualify'],
  ['fix-round-doctrine.md', 'born cold: the canonical home by the #2097 ruling, its rules section pinned byte-equal by the engine fixture'],
  ['flame-graph.md', 'born cold: the flame graph rules for the worker and the performance auditor, never moved off a card'],
  ['gastown-design-params.md', 'born cold: a design-parameter record, never moved off a card'],
  ['late-fix-pass.md', 'born cold: no eviction (see Arm 8 below)'],
  ['launch-identity.md', 'born cold: the Lead run-id doctrine, never moved off a card'],
  ['model-routing.md', 'born cold: the routing doc home (ADR 0062), never moved off a card'],
  ['schemas.md', 'born cold: the WAR data contracts, never moved off a card'],
  ['steering.md', 'born cold: the Lead steps while a phase runs, never moved off a card'],
  ['sweep-exclusion.md', 'born cold: an unbudgeted cold home for a Lead duty, never moved off a card'],
  ['touched-doc-accuracy.md', 'born cold: the touched-doc trichotomy, never moved off a card'],
]);

test('reference link integrity — QUALIFIED_HEADERS directory-scan census: every skills/war/references/*.md file is listed or exempt with a reason', () => {
  const onDisk = readdirSync(join(REPO_ROOT, REFERENCES_DIR)).filter((f) => f.endsWith('.md')).sort();
  assert.ok(onDisk.length > 0, `${REFERENCES_DIR}/ holds no *.md file — the census scanned nothing`);
  const listed = new Set(QUALIFIED_HEADERS);
  const both = [...QUALIFIED_HEADERS_EXEMPT.keys()].filter((f) => listed.has(f));
  assert.deepEqual(both, [], `a file is both in QUALIFIED_HEADERS and exempt — pick one:\n  ${both.join('\n  ')}`);
  const stale = [...QUALIFIED_HEADERS_EXEMPT.keys()].filter((f) => !onDisk.includes(f));
  assert.deepEqual(stale, [], `exempt file(s) no longer on disk — drop the row:\n  ${stale.join('\n  ')}`);
  for (const [f, reason] of QUALIFIED_HEADERS_EXEMPT) {
    assert.ok(typeof reason === 'string' && reason.trim().length > 0, `${f}: an exemption row needs its reason`);
  }
  const remainder = onDisk.filter((f) => !listed.has(f) && !QUALIFIED_HEADERS_EXEMPT.has(f));
  assert.deepEqual(
    remainder,
    [],
    `${REFERENCES_DIR}/ file(s) in neither QUALIFIED_HEADERS nor its exemption table — an eviction destination joins QUALIFIED_HEADERS, any other file joins the exemption table with its reason:\n  ${remainder.join('\n  ')}`,
  );
});

test('reference link integrity — the re-basing caveat and the no-path-form claim are retired everywhere, and every re-qualified header says "at eviction time"', () => {
  // OLD-absent half. A default flip is only landed when the retired wording is gone from
  // every surface, not merely replaced on the files this pass touched — so the sweep runs
  // over the whole scanned set (a superset of the mandated skills/war/references/ scope).
  //
  // Keyed CASE-INSENSITIVE and WHITESPACE-TOLERANT (`\s+` between every word, #1275): the
  // sentence-initial capitalised anchor is the recorded sentence-case false-negative class
  // (red-team adjudication 1, 2026-08-03 — reproduced, a lowercase mid-sentence
  // reintroduction left an equivalent guard fully green while the retired doctrine was
  // live), and a hard-wrapped reintroduction — the phrase broken across a line break — is
  // the wrap false-negative class a single-line pattern misses. The hand grep floor for
  // the same fact is `grep -rinF`, never `grep -rn` — and it is a COMPLETENESS FLOOR
  // ONLY: grep is line-based and cannot see a wrapped reintroduction at all, so a clean
  // hand grep never overrides this arm; the suite regex is the authority.
  const RETIRED_REBASING_CAVEAT = /link\s+paths\s+inside\s+the\s+moved\s+blocks/i;
  // Positive controls (non-vacuity), one per axis: the single-line form, and the wrapped
  // form carrying an embedded newline INSIDE the phrase — so the pattern's literality and
  // its whitespace tolerance are each observably load-bearing. Safe from self-match: these
  // literals live in this .mjs and the sweeps read only *.md (see the self-match note atop
  // this file); no /g/ here, so a direct assert.match is stateless.
  assert.match(
    'Relative link paths inside the moved blocks are likewise written relative to X',
    RETIRED_REBASING_CAVEAT,
    'single-line positive control failed — RETIRED_REBASING_CAVEAT no longer matches the retired caveat form',
  );
  assert.match(
    'Relative link paths\ninside the moved blocks are likewise written relative to X',
    RETIRED_REBASING_CAVEAT,
    'wrapped positive control failed — RETIRED_REBASING_CAVEAT no longer matches a line-wrapped reintroduction of the retired caveat',
  );
  const offenders = SCANNED.filter((f) => RETIRED_REBASING_CAVEAT.test(f.text)).map((f) => f.rel);
  assert.deepEqual(
    offenders,
    [],
    `retired re-basing caveat — no header may still instruct readers to mentally re-base an evicted block's relative links; rewrite the targets instead:\n  ${offenders.join('\n  ')}`,
  );

  // NEW-present half, scoped to the HEADER REGION of each named file — the text before its
  // first `## ` heading — never a whole-file substring check (red-team adjudication 4,
  // 2026-08-03: a whole-file check is satisfiable by body prose anywhere in the file,
  // including sections appended long after the header's claim was written). Case-insensitive
  // so retitling the qualification to a sentence-initial `**At eviction time**,` cannot
  // false-RED, and whitespace-tolerant so a reflowed qualification cannot either — with
  // the same one-control-per-axis discipline as the retirement patterns.
  const EVICTION_TIME_QUALIFIER = /at\s+eviction\s+time/i;
  assert.match(
    'byte-identical to its pre-eviction card text at eviction time',
    EVICTION_TIME_QUALIFIER,
    'single-line positive control failed — EVICTION_TIME_QUALIFIER no longer matches the qualification',
  );
  assert.match(
    'byte-identical to its pre-eviction card text at\neviction time',
    EVICTION_TIME_QUALIFIER,
    'wrapped positive control failed — EVICTION_TIME_QUALIFIER no longer matches a line-wrapped qualification',
  );

  // THIRD retirement pattern (End state 13's suite regex of record, added by /red-team
  // round 1): the retired cross-repo claim. Same axes, same controls — but scanned over the
  // WHOLE TEXT of every scanned file (#1677), the same scope RETIRED_REBASING_CAVEAT above
  // takes. A header-region scope let the identical retired claim survive anywhere below the
  // first '## ' heading, in exactly the files this arm reads.
  const RETIRED_NO_PATH_FORM_CLAIM = /no\s+path\s+form\s+resolves/i;
  assert.match(
    'On a foreign target repo no path form resolves this file at all',
    RETIRED_NO_PATH_FORM_CLAIM,
    'single-line positive control failed — RETIRED_NO_PATH_FORM_CLAIM no longer matches the retired claim',
  );
  assert.match(
    'On a foreign target repo no path\nform resolves this file at all',
    RETIRED_NO_PATH_FORM_CLAIM,
    'wrapped positive control failed — RETIRED_NO_PATH_FORM_CLAIM no longer matches a line-wrapped reintroduction of the retired claim',
  );

  const noPathFormCarriers = SCANNED.filter((f) => RETIRED_NO_PATH_FORM_CLAIM.test(f.text)).map(
    (f) => f.rel,
  );

  for (const name of QUALIFIED_HEADERS) {
    const header = headerRegion(readFileSync(join(REPO_ROOT, REFERENCES_DIR, name), 'utf8'));
    assert.ok(
      header !== null,
      `${REFERENCES_DIR}/${name}: no '## ' heading found — headerRegion fails closed, and a header-scoped check cannot run over a heading-less file`,
    );
    assert.match(
      header,
      EVICTION_TIME_QUALIFIER,
      `${REFERENCES_DIR}/${name}: the header's byte-identity claim is not qualified "at eviction time" (checked in the header region — the text before the file's first '## ' heading)`,
    );
  }
  // Exemption retired (Task 1.4's own edit, closing the C7 intermediate pin): the claim's
  // last live carrier — worker-servitor-edges.md's header — was re-truthed to the
  // plugin-root-anchored seat-capability matrix (ADR 0047), so the pattern holds at zero
  // carriers across every scanned file, body prose included.
  assert.deepEqual(
    noPathFormCarriers,
    [],
    `retired no-path-form claim reintroduced in a scanned file:\n  ${noPathFormCarriers.join('\n  ')}`,
  );
});

// --- Arm 4: the phase-close revert doctrine ------------------------------------------

test('reference link integrity — resume-and-recovery.md carries the phase-close-polish-revert doctrine as a locatable construct', () => {
  const text = readFileSync(join(REPO_ROOT, REFERENCES_DIR, 'resume-and-recovery.md'), 'utf8');
  // Located by HEADING, tolerant of its exact wording (the plan left the heading text to the
  // authoring worker's judgment) — and asserted non-vacuously: a renamed or deleted section
  // fails here rather than feeding an empty region to the keyword loop below.
  const section = sectionByHeading(text, /phase-close.*revert/i);
  assert.ok(
    section !== null,
    `${REFERENCES_DIR}/resume-and-recovery.md: no top-level '## ' heading matching the phase-close revert doctrine section was found`,
  );

  assert.match(
    section,
    /^\**Trigger:/m,
    `${REFERENCES_DIR}/resume-and-recovery.md revert-doctrine section: no line-initial 'Trigger:' line (ADR 0042's trigger shape)`,
  );

  // Duty keywords by construct, never by line number, each labelled so a failure names the
  // duty that went missing rather than a raw pattern.
  const DUTIES = [
    ['the not-a-moved-block provenance token', /not a moved block/i],
    ['the added-post-eviction provenance note', /post-eviction/i],
    ['duty 1 — run the gate at the reverted commit', /gate at the reverted commit/i],
    ['duty 2 — the green-by-deletion diff', /green-by-deletion/i],
    ['duty 3 — re-land with a real rationale', /rationale/i],
    ['duty 3 — naming which findings are re-opened', /re-?opened/i],
    ['duty 4 — the fix-set comparison', /fix-set/i],
    ['duty 4 — compared by finding title/file', /title\/file/i],
  ];
  for (const [label, pattern] of DUTIES) {
    assert.match(
      section,
      pattern,
      `${REFERENCES_DIR}/resume-and-recovery.md revert-doctrine section is missing ${label}`,
    );
  }
});

// --- Arm 5: the step-4 citation (#1277) ----------------------------------------------
// auditor-teach.md's Gitlink-bump pin-validity step 4 cites its doctrine's real home by
// backticked filename + quoted section name. This arm re-derives that citation from the
// live prose and proves each half, so a renamed cited file, a renamed cited section
// heading, or a header that stops naming the file reds here instead of leaving the
// citation dangling.

test('reference link integrity — the step-4 citation in auditor-teach.md resolves: cited file, cited section heading, and header mention', () => {
  const teachRel = `${REFERENCES_DIR}/auditor-teach.md`;
  const teachText = readFileSync(join(REPO_ROOT, REFERENCES_DIR, 'auditor-teach.md'), 'utf8');

  const section = sectionByHeading(teachText, /gitlink-bump.*pin-validity/i);
  assert.ok(
    section !== null,
    `${teachRel}: no '## ' heading matching the Gitlink-bump pin-validity lens was found — the step-4 citation cannot be located`,
  );

  // Step 4 is the section's numbered list item beginning `4.` — located by construct,
  // never by line number, and spanning to the next numbered item or the section's end so a
  // hard-wrapped step body stays in scope.
  const lines = section.split('\n');
  const start = lines.findIndex((l) => /^4\.\s/.test(l));
  assert.ok(
    start !== -1,
    `${teachRel}: the pin-validity lens has no step 4 — the step-4 citation cannot be extracted (fail closed, never a skip)`,
  );
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^\d+\.\s/.test(lines[i])) {
      end = i;
      break;
    }
  }
  const step4 = lines.slice(start, end).join('\n');

  // The citation shape: (`<file>`, section "<name>") — backticked filename + quoted
  // section name inside one parenthetical. FAIL CLOSED on a parse miss (the
  // enumerated-destination existsSync fail-open lesson: an absent citation is an assertion
  // failure, never a skip). `\s` tolerance between the tokens, so a hard wrap inside the
  // citation cannot evade extraction.
  const CITATION = /\(`([^`]+)`,\s*section\s+"([^"]+)"\)/;
  const cited = CITATION.exec(step4);
  assert.ok(
    cited !== null,
    `${teachRel}: the step-4 citation shape (\`file\`, section "name") parsed to nothing — the citation is absent or malformed (fail closed)`,
  );
  const [, citedFile, citedSection] = cited;

  const citedAbs = join(REPO_ROOT, REFERENCES_DIR, citedFile);
  assert.ok(
    existsSync(citedAbs),
    `${teachRel}: the step-4 citation names ${citedFile}, which does not exist under ${REFERENCES_DIR}/`,
  );

  const citedHeadings = readFileSync(citedAbs, 'utf8')
    .split('\n')
    .filter((l) => l.startsWith('## '));
  assert.ok(
    citedHeadings.some((h) => h.includes(citedSection)),
    `${REFERENCES_DIR}/${citedFile}: no '## ' heading contains the step-4 citation's quoted section name "${citedSection}" — the citation dangles`,
  );

  const teachHeader = headerRegion(teachText);
  assert.ok(
    teachHeader !== null,
    `${teachRel}: no '## ' heading found — headerRegion fails closed, and the header-mention half of the step-4 citation check cannot run`,
  );
  assert.ok(
    teachHeader.includes(citedFile),
    `${teachRel}: the header region no longer mentions ${citedFile} — the step-4 citation's repaired-home note went stale`,
  );
});

// --- Arm 6: the D3 plugin-repo fallback sentence (#1539) -----------------------------
// Phase 1 requalified the D3 fallback: the placeholder-stripping fallback is conditioned on
// the repo under review being the plugin itself. Every seat card states it in one sentence,
// and this arm pins those bytes against the merged wording so a partial requalification —
// one card reworded, the others left stale — reds instead of drifting silently.

// Copied from the merged tree, byte for byte. Spelled as a plain SINGLE-QUOTED string and
// compared with String.prototype.includes — grep -F semantics, never a regex and never a
// template literal: the sentence carries `${CLAUDE_PLUGIN_ROOT}` twice, which a template
// literal would interpolate and a regex would read as an anchor plus a character class (D6).
const D3_FALLBACK_SENTENCE =
  "If a pointer's ${CLAUDE_PLUGIN_ROOT} placeholder arrives unexpanded and the repo under review is the plugin itself, strip the ${CLAUDE_PLUGIN_ROOT}/ prefix and resolve repo-relative.";

test('reference link integrity — every agents/ seat card carries the plugin-repo-conditioned D3 fallback sentence verbatim', () => {
  const cards = SCANNED.filter((f) => f.dir === AGENTS_DIR);
  // Non-vacuity floor, stated as a MINIMUM rather than a roster snapshot: the floor is the card
  // count when the arm was written, and every later seat card must carry the sentence too — an
  // exact-count census would turn adding a seat into a red here rather than into the
  // missing-sentence red below.
  assert.ok(
    cards.length >= 5,
    `only ${cards.length} card(s) found under ${AGENTS_DIR}/ — the seat-card D3 sweep did not actually run`,
  );

  const missing = cards.filter((f) => !f.text.includes(D3_FALLBACK_SENTENCE)).map((f) => f.rel);
  assert.deepEqual(
    missing,
    [],
    `seat card(s) missing the merged D3 fallback sentence verbatim — requalify every card in one touch, never one at a time:\n  ${missing.join('\n  ')}`,
  );
});

// --- Arm 7: the #2115 refiner-card headroom evictions (ADR 0042, PIN-5) --------------
// engine-and-audit-verdict-integrity Task 1.1 moved four tier-2 blocks off agents/war-refiner.md
// byte-identical: the `## Diff probe` body and the `## merge-task` two-worktree paragraph into
// refiner-recovery.md (each under its own `##` heading), the `### Submodule phase` routing tail
// into refiner-recovery.md's `## Submodule land arms (2A / 2B)` section, and the `## Gate
// contract` middle sentences into budget-raise-floor.md's evicted Gate-contract section (the
// card's existing pointer to that section already covers them). That Gate-contract block was deleted
// 2026-11-10 (#2119) as a duplicate of the section's full paragraph, and its row went with it. The
// § Land-barrier endstate-check steps eviction (#2156) holds a row here too. Each moved block is pinned by
// SHA-256 of its pre-eviction card bytes (`git show 5da801f:agents/war-refiner.md`); the card
// keeps a trigger pointer per block and none of the moved bodies. A sanctioned later edit
// re-pins the digest in the same commit with its rationale (the #2622 and #2786 rows below).
const sha256 = (s) => createHash('sha256').update(s, 'utf8').digest('hex');
const refinerCardText = readFileSync(join(REPO_ROOT, 'agents/war-refiner.md'), 'utf8');
const refinerRecoveryText = readFileSync(join(REPO_ROOT, 'skills/war/references/refiner-recovery.md'), 'utf8');
const budgetRaiseFloorText = readFileSync(join(REPO_ROOT, 'skills/war/references/budget-raise-floor.md'), 'utf8');
// Section body by construct: `## <heading>` → next `## ` or EOF; the body follows the
// heading and its `Trigger:` line (two blank-line-separated paragraphs in).
function evictedSectionBody(text, heading) {
  const at = text.indexOf(`\n${heading}\n`);
  assert.ok(at >= 0, `refiner-recovery.md lost its \`${heading}\` heading`);
  const next = text.indexOf('\n## ', at + 1);
  const section = next < 0 ? text.slice(at + 1) : text.slice(at + 1, next);
  const parts = section.split('\n\n');
  assert.ok(parts.length >= 3 && /^Trigger:/.test(parts[1]), `\`${heading}\` must carry a Trigger: line before its body`);
  return parts.slice(2).join('\n\n').replace(/\n+$/, '');
}
const EVICTED_2115 = [
  ['refiner-recovery.md § Diff probe', () => evictedSectionBody(refinerRecoveryText, '## Diff probe'),
    // Re-pinned for #2622 (operator ruling 2026-11-08): the body names the late-fix round probe.
    // Precedent: a46c4f09 re-pinned this row for ADR 0057.
    1083, 'c68fa4aa271abc19e1824182ea42eb9840436b9a8c7103670047545285ac2bf5'],
  ['refiner-recovery.md § merge-task two-worktree split', () => evictedSectionBody(refinerRecoveryText, '## merge-task two-worktree split'),
    373, '2fe2c5679e6e35e823317680184ed17ce3110675fbc0cde0e78094243af085cf'],
  ['refiner-recovery.md § Submodule land arms routing tail', () => {
    const m = refinerRecoveryText.match(/^Routing \(the card's `### Submodule phase` tail, evicted #2115\): (.*)$/m);
    assert.ok(m, 'refiner-recovery.md lost the `Routing (…evicted #2115): ` lead-in under ## Submodule land arms (2A / 2B)');
    return m[1];
  }, 594, '6a05868441fb8d1435d36ce859c4796ed46e81618e57caeed0e07fbd8a4a3b5a'],
  // 2026-11-10 (#2119, plan 2026-11-08-model-routing-and-prompt-byte-budgets Task 1.2): the former
  // Gate-contract row, budget-raise-floor.md's blockquote of the card's condensed Gate-contract
  // sentences, is gone. The full Gate-contract paragraph above it already states every rule the blockquote held.
  // Joined by plan 2026-11-08-shell-floors-tests-and-lint T1.10 (#2172, #2173): the card's endstate-check
  // steps, evicted by engine-and-audit-verdict-integrity Task 5.1 (#2156).
  ['refiner-recovery.md § Land-barrier endstate-check steps', () => evictedSectionBody(refinerRecoveryText, '## Land-barrier endstate-check steps'),
    // Re-pinned for #2786 (refiner-recovery.md's Post-eviction edits list): step 4 **Statement boundaries**
    // and step 5 **Expected tip** were edited after the eviction, so the row pins the bytes at the T1.10 base (75a1ad32).
    2569, '72cee0354ac49566010ca7f26badb1271db716fb289c6969ae24cb24965ced26'],
];

test('reference link integrity — the #2115 refiner-card evictions landed byte-identical at their references/ homes (ADR 0042, PIN-5)', () => {
  assert.equal(EVICTED_2115.length, 4, 'the #2115 eviction census lists the four remaining moved blocks — an emptied list would pass vacuously');
  assert.ok(!/^> Run it \*\*verbatim\*\*/m.test(budgetRaiseFloorText), 'budget-raise-floor.md must not carry the deleted Gate-contract blockquote (#2119)');
  for (const [name, extract, bytes, digest] of EVICTED_2115) {
    const body = extract();
    assert.equal(Buffer.byteLength(body, 'utf8'), bytes, `${name}: the moved block is ${bytes} B (pre-eviction card bytes, or the re-pinned bytes of a sanctioned post-eviction edit: #2622, #2786)`);
    assert.equal(sha256(body), digest, `${name}: the moved block must be byte-identical to its pre-eviction card text (ADR 0042) — a sanctioned edit re-pins the digest here with its rationale`);
  }
});

test('reference link integrity — the refiner card keeps a trigger pointer per #2115 eviction and none of the moved bodies', () => {
  // Plain-text plugin-root pointers (the gate-failure-classification.md precedent): the card's
  // markdown-link census of refiner-recovery.md pointers (`recoveryTriggers` in
  // workflow-template.recovery.test.mjs) pins the named trigger destinations, so the Diff probe and
  // merge-task pointers are trigger + bare path, never a `](…)` link. Pinned with String.includes — the
  // pointer carries `${CLAUDE_PLUGIN_ROOT}`, which a template literal would interpolate.
  for (const pointer of [
    'When dispatched a diff-probe run, read ${CLAUDE_PLUGIN_ROOT}/skills/war/references/refiner-recovery.md (§ Diff probe).',
    'Before you rebase the task branch, read ${CLAUDE_PLUGIN_ROOT}/skills/war/references/refiner-recovery.md (§ merge-task two-worktree split).',
    '(§ Submodule phase — 2A / § Submodule phase — 2B).',
    'Before you run the gate, read [budget-raise-floor.md](${CLAUDE_PLUGIN_ROOT}/skills/war/references/budget-raise-floor.md) (§ the evicted Gate-contract block).',
  ]) {
    assert.ok(refinerCardText.includes(pointer), `war-refiner.md must carry the trigger pointer: ${pointer}`);
  }
  for (const literal of ['`diff-probe:<taskId>`', 'inherently split across two worktrees', 'submodLandNote', 'Run it **verbatim** for every merge-task']) {
    assert.ok(!refinerCardText.includes(literal), `war-refiner.md still carries the evicted body literal "${literal}" — the block lives in references/ only (a duplicated body drifts)`);
  }
  // The pinned Gate-contract sentence stays on the card (war-config.test.mjs's all-runners pin).
  assert.ok(refinerCardText.includes('covering all runners). Before you run the gate'), 'the card keeps the resolved-gate all-runners sentence directly before its budget-raise-floor pointer');
});

// --- Arm 7b: the packaging-floor branches eviction (plan 2026-11-08-shell-floors-tests-and-lint T2.1) ---
// The four merge-task step-5 exit bullets moved byte-identical from agents/war-refiner.md into
// budget-raise-floor.md (ADR 0042, PIN-22) to fund the card's --pending-pattern, preamble and
// exit_code: sentences. Pinned by SHA-256 of the pre-eviction card bytes (`git show 4bca2722:agents/war-refiner.md`).
// Its own array: EVICTED_2115 is the #2115 census and never grows here.
const EVICTED_PACKAGING_BRANCHES = [
  ['budget-raise-floor.md § the packaging-floor branches',
    () => evictedSectionBody(budgetRaiseFloorText, '## Evicted: § merge-task step 5 — the packaging-floor branches'),
    689, '3c82493b86a9317c6ae8ed2b7e39c3c1228376b793ad90184b9de1f0d2a00adf'],
];

test('reference link integrity — the packaging-floor branches landed byte-identical in budget-raise-floor.md and the card keeps only a trigger pointer (ADR 0042, PIN-22)', () => {
  assert.equal(EVICTED_PACKAGING_BRANCHES.length, 1, 'the packaging-floor eviction census lists its one moved block — an emptied list would pass vacuously');
  for (const [name, extract, bytes, digest] of EVICTED_PACKAGING_BRANCHES) {
    const body = extract();
    assert.equal(Buffer.byteLength(body, 'utf8'), bytes, `${name}: the moved block is ${bytes} B (pre-eviction card bytes)`);
    assert.equal(sha256(body), digest, `${name}: the moved block must be byte-identical to its pre-eviction card text (ADR 0042)`);
  }
  assert.ok(refinerCardText.includes('When it exits, read [budget-raise-floor.md](${CLAUDE_PLUGIN_ROOT}/skills/war/references/budget-raise-floor.md) (§ the evicted packaging-floor branches).'),
    'war-refiner.md step 5 must carry the packaging-floor trigger pointer');
  assert.ok(!refinerCardText.includes("a Dockerfile's enumerated COPYs miss"), 'war-refiner.md still carries the evicted packaging-floor exit-1 bullet — the block lives in budget-raise-floor.md only');
});

// --- Arm 6: the auditor-card pin-transfer eviction (2026-10-27-memory-query-mcp-tool Task 1.3) ----
// The `## Pin transfer (#1913)` body moved byte-identical from agents/war-auditor.md into
// pin-transfer.md to fund the card's memory_query `tools:` entry (PIN-5, ADR 0042). The digest pins
// the moved body (the text after its `## Pin transfer (#1913)` heading, trailing blank line included —
// 1,594 B at eviction, card lines 138-145 @ 68160232); a sanctioned edit re-pins it here with its rationale.
// Re-pinned (#2485 merge of master into PR #2529): the re-running-seat duty paragraph names the tip probe
// as the claimant and the `git diff --no-renames --name-only` read, the text #2485 Phase 1 wrote on the card.
// Re-pinned (late-defects phase 6 polish): the closing no-approval rule names its one exception, the ace base gate
// (aceBaseIds, PIN-10), because Phase 5 lets an ace tip proceed when its only reds were red at the pre-ace tip.
test('reference link integrity — the auditor-card pin-transfer block landed byte-identical in pin-transfer.md and the card keeps a trigger pointer, not the body', () => {
  const text = readFileSync(join(REPO_ROOT, REFERENCES_DIR, 'pin-transfer.md'), 'utf8');
  const heading = '## Pin transfer (#1913)\n';
  const at = text.indexOf(`\n${heading}`);
  assert.ok(at >= 0, 'pin-transfer.md lost its `## Pin transfer (#1913)` heading');
  const body = text.slice(at + 1 + heading.length);
  assert.equal(Buffer.byteLength(body, 'utf8'), 1754, 'the moved block is 1,754 B (the eviction body with the #2485 duty paragraph and the ace base gate exception)');
  assert.equal(sha256(body), 'da9bf6c9211f3f8655528ca05992d5f6c05b6a441b66ee4de2abef6b9878a08b',
    'the moved block must be byte-identical to its pre-eviction card text (ADR 0042) — a sanctioned edit re-pins the digest here with its rationale');
  const auditorCard = readFileSync(join(REPO_ROOT, 'agents/war-auditor.md'), 'utf8');
  assert.ok(auditorCard.includes(', read [pin-transfer.md](${CLAUDE_PLUGIN_ROOT}/skills/war/references/pin-transfer.md)'),
    'war-auditor.md carries the `when <trigger>, read [pin-transfer.md](${CLAUDE_PLUGIN_ROOT}/…)` pointer');
  for (const literal of ['**Seat-approval transfer.**', '**Rebase pin transfer.**', 'Two duties follow when you are a re-running seat']) {
    assert.ok(!auditorCard.includes(literal), `war-auditor.md still carries the evicted body literal "${literal}" — the block lives in references/ only (a duplicated body drifts)`);
  }
});

// --- Arm 7: the auditor-card calibration eviction (2026-11-04-late-defects-fixed-in-run Task 2.1) ----
// The `### Stale-looking-but-correct calibration` block (heading through its trailing blank line,
// 2,516 B, card @ cb7ce6c9) moved byte-identical from agents/war-auditor.md into finding-class.md to
// fund the card's findingClass and slice-pin sentences (ADR 0042). The moved block ends the file, so
// the digest pins the text from its heading to end-of-file; a sanctioned edit re-pins it here.
test('late-defect: class eviction — the calibration block landed byte-identical in finding-class.md and the card keeps its heading over a trigger pointer, not the body', () => {
  const text = readFileSync(join(REPO_ROOT, REFERENCES_DIR, 'finding-class.md'), 'utf8');
  const heading = '### Stale-looking-but-correct calibration\n';
  const at = text.indexOf(`\n${heading}`);
  assert.ok(at >= 0, 'finding-class.md lost its `### Stale-looking-but-correct calibration` heading');
  const block = text.slice(at + 1);
  assert.equal(Buffer.byteLength(block, 'utf8'), 2516, 'the moved block is 2,516 B (heading through the trailing blank line)');
  assert.equal(sha256(block), 'cbe737edc440924322b1653adb1489088cbdc29375f4808fbc7291b76cb13418',
    'the moved block must be byte-identical to its pre-eviction card text (ADR 0042) — a sanctioned edit re-pins the digest here with its rationale');
  const auditorCard = readFileSync(join(REPO_ROOT, 'agents/war-auditor.md'), 'utf8');
  assert.ok(auditorCard.includes(heading), 'the card keeps the `### Stale-looking-but-correct calibration` heading');
  assert.match(auditorCard, /When you set `findingClass` on a Minor or Nit, or a candidate finding reads as drifted[^\n]*, read \[finding-class\.md\]\(\$\{CLAUDE_PLUGIN_ROOT\}\/skills\/war\/references\/finding-class\.md\)/,
    'war-auditor.md carries the `when <trigger>, read [finding-class.md](${CLAUDE_PLUGIN_ROOT}/…)` pointer');
  for (const literal of ['Five authoring patterns read as drifted', '**Literal-vs-candidate drift.**', '**Deliberately-unwired marker.**']) {
    assert.ok(!auditorCard.includes(literal), `war-auditor.md still carries the evicted body literal "${literal}" — the block lives in references/ only (a duplicated body drifts)`);
  }
});

// --- Arm 8: the late-fix pass doctrine home (2026-11-04-late-defects-fixed-in-run Task 3.1) ----
// late-fix-pass.md is born cold (no eviction, so no QUALIFIED_HEADERS row): the refiner card's
// late-fix worktree flavor points at it in the `when <trigger>, read <file>` shape, the dispatched
// provision carries the same dispatchKind, and the file names the hold's canonical export.
test('late-defect: hold — the refiner card points at late-fix-pass.md in the when <trigger>, read shape, and the file resolves and names its canonical homes', () => {
  const card = readFileSync(join(REPO_ROOT, 'agents/war-refiner.md'), 'utf8');
  assert.match(card, /\*\*Late-fix worktree — `dispatchKind: late-fix-worktree`\*\*[^\n]*When dispatched for the late-fix pass, read \[late-fix-pass\.md\]\(\$\{CLAUDE_PLUGIN_ROOT\}\/skills\/war\/references\/late-fix-pass\.md\)/,
    'the card flavor carries the plugin-root-anchored trigger pointer');
  const doc = join(REPO_ROOT, REFERENCES_DIR, 'late-fix-pass.md');
  assert.ok(existsSync(doc), 'late-fix-pass.md exists');
  const text = readFileSync(doc, 'utf8');
  for (const literal of ['Late-Fix: <task id>:<n>', 'late-fix-worktree', 'carriedTasks[]', "reason: 'late-defect'", '../assets/land-decision.mjs']) {
    assert.ok(text.includes(literal), `late-fix-pass.md names ${literal}`);
  }
});

// --- Arm 9: the Lead's late-defect doctrine home (2026-11-04-late-defects-fixed-in-run Task 6.2) ----
// late-defects.md is born cold for its Lead doctrine and an eviction destination for CONTEXT.md
// passages (the Exclusion set and Terminal pass behavior-row sentences, CONTEXT.md @ 5d15665d, now GLOSSARY.md), moved to
// fund the late-defect glossary entry (ADR 0042). Each passage sits under its own `###` heading and one
// provenance line; the digest pins the passage bytes, so a sanctioned edit re-pins it here.
test('late-defect: doctrine eviction — SKILL.md points at late-defects.md in the when <trigger>, read shape, and the CONTEXT.md (now GLOSSARY.md) passages landed byte-identical with a pointer left behind', () => {
  const skill = readFileSync(join(REPO_ROOT, 'skills/war/SKILL.md'), 'utf8');
  for (const trigger of ['When a late defect is carried, held or filed', 'when threading one', 'When ruling one'])
    assert.ok(skill.includes(`${trigger}, read [references/late-defects.md](references/late-defects.md)`),
      `SKILL.md carries the "${trigger}, read [references/late-defects.md](…)" pointer`);
  const doc = join(REPO_ROOT, REFERENCES_DIR, 'late-defects.md');
  assert.ok(existsSync(doc), 'late-defects.md exists');
  const text = readFileSync(doc, 'utf8');
  for (const literal of ['carriedTasks', 'args.seededTasks', "reason: 'late-defect'", '../assets/land-decision.mjs', 'FINDING_CLASSES'])
    assert.ok(text.includes(literal), `late-defects.md names ${literal}`);
  const context = readFileSync(join(REPO_ROOT, 'GLOSSARY.md'), 'utf8');
  for (const [heading, bytes, digest, pointer] of [
    ['### Exclusion set — the behavior-row sort', 381, '9e8839092a447c4f40105329845ba3436932a478b19242c09f3d71949a4c6243',
      '`behavior` row never reaches this set: when sorting one, read skills/war/references/late-defects.md.'],
    // Re-pinned for #2624 (operator ruling 2026-11-08): the passage adds that a row with no fix on a named file parks as an ask.
    ['### Terminal pass — a seat-raised behavior row', 287, '3ac4b382feacc3b65daf2ba0bf8ff22c1d6f17de3308ea977bdef2bae10c9142',
      'When a seat raises a `behavior` row,\nread skills/war/references/late-defects.md.'],
  ]) {
    const at = text.indexOf(`\n${heading}\n\n`);
    assert.ok(at >= 0, `late-defects.md lost its \`${heading}\` heading`);
    const after = text.slice(at + heading.length + 3);
    const body = after.slice(after.indexOf('\n\n') + 2);
    const passage = body.slice(0, bytes);
    assert.equal(sha256(passage), digest, `${heading}: the moved passage must be byte-identical to its pre-eviction CONTEXT.md text (ADR 0042)`);
    assert.ok(!context.includes(passage), `GLOSSARY.md still carries the passage moved under ${heading} (a duplicated body drifts)`);
    assert.ok(context.includes(pointer), `GLOSSARY.md keeps the trigger pointer in place of the passage moved under ${heading}`);
  }
});
