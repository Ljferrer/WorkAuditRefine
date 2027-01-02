#!/usr/bin/env bash
# PRIVACY.md names each item that WAR stores (PV1, PV2), no surface says that this version keeps
# card.log (PV3), and PRIVACY.md names each thing that leaves the computer (PV4).
# The judge scans the shipped files itself, so a new store or a new send makes this suite red.
# Then add a row to PRIVACY.md, or a line with a reason to a list in the judge below.
# bash-3.2-safe, cwd-independent. Every write goes to a temporary folder outside the repository.
set -u

HERE="$(cd "$(dirname "$0")" && pwd -P)"
unset $(git rev-parse --local-env-vars)
cd "$HERE/.." || exit 1

# The trap deletes T, so the suite stops here unless T is a new folder. `cd ""` stays in the repository.
T="$(mktemp -d)" && [ -n "$T" ] && [ -d "$T" ] || { echo 'privacy-inventory.test: mktemp failed' >&2; exit 1; }
T="$(cd "$T" && pwd -P)" && [ -n "$T" ] || exit 1
trap 'rm -rf "$T"' EXIT
JUDGE="$T/judge.mjs"

fails=0
n=0
pass() { n=$((n + 1)); printf 'ok %d - %s\n' "$n" "$1"; }
fail() { n=$((n + 1)); fails=$((fails + 1)); printf 'FAIL %d - %s\n' "$n" "$1"; sed 's/^/  /' "$T/log"; }
# row <text> <check>: the check must accept the repository.
row() { if node "$T/judge.mjs" "$2" "$T/src" >"$T/log" 2>&1; then pass "$1"; else fail "$1"; fi; }
# red <text> <check> <reason>: the check must refuse <T>/mutant with that reason. JUDGE can name a changed judge.
red() {
  local rc
  node "$JUDGE" "$2" "$T/mutant" >"$T/log" 2>&1; rc=$?
  if [ "$rc" -eq 1 ] && grep -qF -- "$3" "$T/log"; then pass "$1"; else fail "$1"; fi
}
# mutant: a new copy of the scanned files
mutant() { rm -rf "$T/mutant"; cp -R "$T/src" "$T/mutant"; }
# edit <file> <from> <to>: change a text in the mutant, at each place. An absent text stops the suite.
edit() {
  node -e 'const fs=require("fs"),[f,a,b]=process.argv.slice(1),t=fs.readFileSync(f,"utf8")
if(!t.includes(a)){console.error(`privacy-inventory.test: ${f} has no text: ${a}`);process.exit(1)}
fs.writeFileSync(f,t.replaceAll(a,()=>b))' "$T/mutant/$1" "$2" "$3" || exit 1
}

cat >"$T/judge.mjs" <<'JUDGE'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { basename, join, posix } from 'node:path'
const [check, root] = process.argv.slice(2)
const problems = []
const bad = text => problems.push(text)
const read = f => readFileSync(join(root, f), 'utf8')
const walk = at => readdirSync(join(root, at), { withFileTypes: true })
  .flatMap(e => (e.isDirectory() ? walk(posix.join(at, e.name)) : [posix.join(at, e.name)]))

// The files that ship to users. Tests, fixtures and the vendored Vale style data stay out.
const shipped = ['hooks', 'skills', 'agents'].flatMap(walk)
  .filter(f => !/\.test\.(mjs|sh)$|\.test-harness\.|\/fixtures\/|^hooks\/vale-md\/styles\//.test(f))

// ---- PRIVACY.md ----------------------------------------------------------------------------------
// rows(heading): the cells of each table row in that `## ` section, with no header or divider row.
function tables(heading, head) {
  if (!existsSync(join(root, 'PRIVACY.md'))) { bad('there is no PRIVACY.md'); return [] }
  const part = read('PRIVACY.md').split(/^## /m).find(s => s.startsWith(heading + '\n'))
  if (!part) { bad(`PRIVACY.md has no section "${heading}"`); return [] }
  const lines = part.split('\n').filter(l => l.startsWith('|')).map(l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()))
  const isHead = r => r.join(' | ') === head, divider = r => r.every(c => /^:?-+:?$/.test(c))
  if (!lines.some(isHead)) bad(`"${heading}" has no table with the columns: ${head}`)
  return lines.filter(r => !isHead(r) && !divider(r))
}
const STORE_HEAD = 'What | Where | Why | How long, and who deletes it | How to delete it'
const SEND_HEAD = 'What | Where it goes | When, and who can read it'
const stores = () => tables('What WAR stores', STORE_HEAD)
const sends = () => tables('What leaves your computer', SEND_HEAD)

// An exception needs a reason and a live hit, so the list cannot rot.
function settle(kind, hits, covered, exceptions, least) {
  for (const [key, where] of hits) {
    if (covered(key)) continue
    if (key in exceptions) { if (!exceptions[key].trim()) bad(`the exception ${key} has no reason`); continue }
    bad(`no PRIVACY.md row for the ${kind}: ${key} (${[...where].slice(0, 3).join(', ')})`)
  }
  for (const key of Object.keys(exceptions)) if (!hits.has(key)) bad(`the exception ${key} matches nothing`)
  if (hits.size < least) bad(`only ${hits.size} hits of the kind: ${kind}`)
  console.log(`${kind}: ${hits.size}`)
}
function collect(keysOf) {
  const hits = new Map()
  for (const f of shipped) for (const key of keysOf(read(f), f)) hits.set(key, (hits.get(key) ?? new Set()).add(f))
  return hits
}

// ---- PV1: the stores -----------------------------------------------------------------------------
// `.claude/<folder>`, also as path parts: ".claude" / "war" or '.claude', 'war'. Under `.claude/war` the
// key has one more part.
const STEP = String.raw`(?:/|["']\s*[,/]\s*["'])`
const FOLDER = new RegExp(String.raw`\.claude${STEP}([A-Za-z0-9_][\w.-]*)(?:${STEP}([A-Za-z0-9_][\w.-]*))?`, 'g')
const folderKeys = text => [...text.matchAll(FOLDER)].map(([, a, b]) => {
  const part = s => s.replace(/\.(?:tmp)?$/, '').replace(/\.$/, '')
  return part(a) === 'war' && b ? `.claude/war/${part(b)}` : `.claude/${part(a)}`
})
const FOLDER_EXCEPTIONS = {
  '.claude/war': 'the parent folder. Each folder in it has its own row',
  '.claude/projects': 'the folder of Claude Code. The memory folder in it has its rows',
  '.claude/plugins': 'the folder where Claude Code installs plugins. /war-strategy only looks for a skill there',
  '.claude/skills': 'the folder where a user keeps skills. /war-strategy only looks for a skill there',
  '.claude/worktrees': 'the folder where Claude Code makes session worktrees. WAR makes none there',
  '.claude/war-worktrees': 'an old example path in comments. No code makes it',
  '.claude/node_modules': 'not a path. repo-gate.mjs lists folder names that its search skips',
}
// A file name that looks like a store: a data suffix, or a name that WAR gives to a store.
const SUFFIX = /[\w<>${}*.-]*[\w>}*]\.(?:log|jsonl|notes|tgz|patch|cpuprofile)\b/g
const NAMES = /\b(?:MEMORY\.md|CAMPAIGN-STATE\.md|ledger\.json|ledger\.md|owned-refs|status\.json|war-gate-times\.json|provision_tree|commit-msg\.txt|stacks\.folded|ranked\.txt|known-stranded\.tsv)\b|<launch>\.key\b|\.war-task\b|\.war\/profile\b|\brefs\/war\/notes\b|\binfo\/exclude\b|\bdocs\/(?:plans|red-team|roadmaps|specs|learnings|aftermath|adr)\b|\b(?:WAR-Task|Ace-Charge|Ace-Subset|Late-Fix|Budget-Raise|Operator-Note)\b/g
const nameKeys = text => [...text.matchAll(SUFFIX), ...text.matchAll(NAMES)]
  .map(m => m[0].replace(/\$\{[^}]*\}|<[^>]*>|^[^<{]*[>}]|\$\w+/g, '*').replace(/^[-.]+(?=[*a-z]+\.)/, '').replace(/\*+/g, '*'))
const NAME_EXCEPTIONS = {
  'console.log': 'a function of JavaScript',
  'Math.log': 'a function of JavaScript',
  'book.notes': 'a field of an object',
  'w.notes': 'a field of an object',
  'impl.notes': 'a field of an object',
  'WorkerResult.notes': 'a field of an object',
  'journal.jsonl': 'a file of Claude Code. WAR only reads it',
  'agent-*.jsonl': 'files of Claude Code. WAR only reads them',
  '*.log': 'the end of a log name whose first part is a variable. WRITERS covers the files that write it',
  '*.patch': 'the end of `preprovision-<task>.patch`, which has a row',
}
// A write call in a script, in a string of a JSON file, in a fenced block or in a code span. The number is
// the exact count of calls in the file. If it changes, someone must look at PRIVACY.md again and then set
// the new number. `row` is a text of the row that covers the calls.
const JS = /\b(?:writeFileSync|appendFileSync|createWriteStream|mkdtempSync|mkdirSync|renameSync|copyFileSync|cpSync|openSync|writeFile|appendFile)\s*\(/g
const PY = /\bopen\((?:(?:[^()]|\((?:[^()]|\([^()]*\))*\))*,\s*)?(?:mode\s*=\s*)?["'][wax]|\.write_text\(|\.write_bytes\(|\.mkdir\(|\bos\.makedirs\(|\bmkdtemp\(/g
const SH = /(?<=^|[\s;}\])'"])\d?>{1,2}[ \t]*"?(?!\/dev\/null)(?:[$\/.~]|[\w-]+[.\/])|\bmktemp\b(?=[ \t]+["-]|[ \t]*(?:\)|2>|"))|\bmkdir -p\b|\btee[ \t]+[-"$\/.]|\btar[ \t]+-?c|\b(?:cp|mv)[ \t]+(?:-[\w-]*[ \t]+)*["$<\/.]/gm
const spans = text => [...text.matchAll(/^\s*```[^\n]*\n([\s\S]*?)^\s*```/gm), ...text.replace(/^\s*```[\s\S]*?^\s*```/gm, '').matchAll(/`([^`\n]+)`/g)].map(m => m[1]).join('\n')
const uncommented = (text, mark) => text.split('\n').filter(l => !l.trim().startsWith(mark)).join('\n')
function writeCalls(text, f) {
  if (f.endsWith('.md')) return (spans(text).match(SH) ?? []).length
  if (f.endsWith('.py')) return (uncommented(text, '#').match(PY) ?? []).length
  if (f.endsWith('.sh')) return (uncommented(text, '#').match(SH) ?? []).length
  if (f.endsWith('.json')) {
    const strings = []
    JSON.parse(text, (k, v) => { if (typeof v === 'string') strings.push(v); return v })
    return (strings.join('\n').match(SH) ?? []).length
  }
  if (!/\.m?js$/.test(f)) return 0
  const code = uncommented(text, '//')
  return (code.match(JS) ?? []).length + (code.match(/\bmktemp -d\b|\bmkdir -p\b|> \.war\//g) ?? []).length
}
const WRITERS = {
  'agents/war-refiner.md': [8, 'row: provision_tree + gate-<task>.log + info/exclude'],
  'hooks/audit-tree-fingerprint.sh': [24, 'row: .claude/war/audit-fingerprints + .claude/war/audit-tamper + .claude/war/audit-no-agent-id + TMPDIR'],
  'hooks/record-lesson-use.sh': [1, 'row: war-memory-queries.jsonl'],
  'hooks/reply-standard/card.py': [1, 'row: card.log'],
  'hooks/reply-standard/gate.py': [1, 'row: meter.log + meter.log.<number>'],
  'hooks/reply-standard/meter.py': [1, 'row: meter.log'],
  'hooks/reply-standard/subagent-stop.py': [1, 'row: subagent-meter.log'],
  'hooks/validate-evidence-auditor-mcp.sh': [1, 'row: war-memory-queries.jsonl'],
  'hooks/warn-bash-write-scope.sh': [1, 'it reads a command for the word tee, and it writes nothing'],
  'skills/_shared/war-memory-mcp.mjs': [1, 'row: war-memory-queries.jsonl'],
  'skills/_shared/war-memory.mjs': [10, 'row: war-memory-queries.jsonl + MEMORY.md + archive/'],
  'skills/lessons-learned/SKILL.md': [2, 'row: TMPDIR'],
  'skills/lessons-learned/assets/safe-swap.sh': [9, 'row: lessons-learned.bak.<time>.tgz + <memory>.staging + <memory>.prev.<time> + TMPDIR'],
  'skills/lessons-learned/assets/seed-pack.mjs': [8, 'row: TMPDIR'],
  'skills/lessons-learned/references/migration.md': [5, 'row: memory-premigrate.tgz + .claude/war/config.json + docs/learnings/'],
  'skills/lessons-learned/references/seeding.md': [1, 'row: TMPDIR'],
  'skills/red-team/SKILL.md': [2, 'row: TMPDIR'],
  'skills/red-team/assets/assert-no-repo-escape.sh': [1, 'row: TMPDIR'],
  'skills/war-campaign/assets/campaign-ledger.mjs': [7, 'row: .claude/campaigns'],
  'skills/war-campaign/assets/snap-shared-docs.sh': [2, 'row: TMPDIR'],
  'skills/war-room/SKILL.md': [3, 'row: .claude/war/config.json.tmp'],
  'skills/war-room/references/vale-custom-interview.md': [1, 'row: .claude/war/vale/'],
  'skills/war/assets/assert-args-complete.mjs': [2, 'row: TMPDIR'],
  'skills/war/assets/assert-done-when.sh': [3, 'row: done-when-<task>.log + TMPDIR'],
  'skills/war/assets/assert-issues-filed.sh': [9, 'row: TMPDIR'],
  'skills/war/assets/flame.mjs': [4, 'row: .war/profile/'],
  'skills/war/assets/provision-worktrees.sh': [25, 'row: .war-task + info/exclude + owned-refs + TMPDIR'],
  'skills/war/assets/repo-gate.mjs': [5, 'row: war-gate-times.json + war-gate-<random>/'],
  'skills/war/assets/stage-workflow.mjs': [5, 'row: .claude/war/runs/<run>/'],
  'skills/war/assets/steer.mjs': [4, 'row: status.json + <launch>.notes + <launch>.key + lock'],
  'skills/war/assets/task-integrated.sh': [2, 'row: TMPDIR'],
  'skills/war/assets/workflow-template.js': [17, 'row: gate-<task>.log + endstate-<phase>-<number>.log + .war/profile/ + TMPDIR'],
  'skills/zero-in/SKILL.md': [2, 'row: .claude/war/runs/zero-in-<time>-<number>.txt'],
}

function pv1() {
  const named = stores().flatMap(r => [...`${r[0]} ${r[1]}`.matchAll(/`([^`]+)`/g)].map(m => m[1]))
  const star = s => s.replace(/<[^>]*>/g, '*')
  // A `*` in a row stands for a variable part, so it matches only a `*` in the code.
  const names = new Set(named.map(s => basename(star(s))))
  const inPath = key => named.some(s => `/${star(s)}/`.includes(`/${key}/`))
  settle('folder', collect(folderKeys), inPath, FOLDER_EXCEPTIONS, 12)
  settle('store name', collect(nameKeys), key => inPath(key) || names.has(key), NAME_EXCEPTIONS, 25)
  let calls = 0
  for (const f of shipped) {
    const count = writeCalls(read(f), f)
    calls += count
    if (!count) continue
    const known = WRITERS[f]
    if (!known) bad(`no PRIVACY.md row for the write call in ${f}`)
    else if (count !== known[0]) bad(`${f} has ${count} write calls, and ${known[0]} are known`)
  }
  for (const [f, [, by]] of Object.entries(WRITERS)) {
    if (!shipped.includes(f) || !writeCalls(read(f), f)) bad(`the writer ${f} writes nothing`)
    if (!by.trim()) bad(`the writer ${f} has no reason`)
    const row = /^row: (.+)$/.exec(by)
    if (row && !row[1].split(' + ').every(name => named.some(s => s.includes(name)))) bad(`no PRIVACY.md row for ${row[1]}, which ${f} writes`)
  }
  if (calls < 100) bad(`only ${calls} write calls seen`)
  console.log(`write calls: ${calls}`)
}

// ---- PV2: no empty cell, and no lost row ---------------------------------------------------------
// Each floor is the row count of its table today. PV1 and PV4 do not need a row with no scan key, so
// only the floor refuses its loss. A change that removes a row on purpose lowers the floor with it.
function pv2() {
  for (const [rows, head, least] of [[stores(), STORE_HEAD, 43], [sends(), SEND_HEAD, 18]]) {
    const width = head.split(' | ').length
    for (const r of rows) {
      if (r.length !== width) bad(`${r.length} cells and not ${width}: ${r[0]}`)
      r.forEach((c, i) => { if (!/[a-z]{2}/i.test(c) || /^(?:n\/a|none|tbd|todo|unknown)\.?$/i.test(c)) bad(`an empty cell in column ${i + 1}: ${r[0] || r[1]}`) })
    }
    if (rows.length < least) bad(`only ${rows.length} rows under: ${head}`)
  }
}

// ---- PV3: the README link, and card.log ------------------------------------------------------------
// Each text that names card.log must say that it is deleted, and not that it is kept, or that an older
// version wrote it. The unit is a sentence or a table row in Markdown, and a paragraph in a script.
// "Older version" takes only its own sentence or cell out of the unit. PV3 judges the rest only if it
// still names card.log.
// card.py is out: it writes the file, this repository does not change it, and gate.py deletes the file.
// CHANGELOG.md is out: it is history.
function pv3() {
  if (!/\]\(PRIVACY\.md(?:#[\w-]+)?\)/.test(read('README.md'))) bad('the README has no link to PRIVACY.md')
  let seen = 0
  const docs = ['README.md', 'PRIVACY.md', 'GLOSSARY.md'].filter(f => existsSync(join(root, f)))
  for (const f of [...docs, ...shipped].filter(f => f !== 'hooks/reply-standard/card.py')) {
    const text = read(f)
    const units = f.endsWith('.md') ? text.replace(/\n(?!\n|[|\-#])/g, ' ').split('\n').flatMap(l => (l.startsWith('|') ? [l] : l.split(/(?<=[.:!?])\s+/))) : text.split(/\n\s*\n/)
    for (const u of units.filter(u => u.includes('card.log'))) {
      seen++
      const now = u.split(/(?<=[.!?|])\s+/).filter(s => !/older version/i.test(s)).join(' ')
      if (!now.includes('card.log')) continue
      const deleted = /delet|unlink/i.test(now) && !/(?:\bnever|\bnot|\bnothing|n't) delet/i.test(now)
      const keeps = /\bkeeps?\b|\bkept\b|until you delete/i.test(now)
      if (!deleted || keeps) bad(`${f} says that this version keeps card.log: ${u.trim().slice(0, 160)}`)
    }
  }
  if (seen < 4) bad(`only ${seen} texts name card.log`)
}

// ---- PV4: what leaves the computer ---------------------------------------------------------------
// Each kind names the first cell of its row. A `gh` verb that is no known read is a write, so a new
// verb has no row and makes this red.
const GH_READ = /^(?:issue|pr|label|repo|release|run|workflow|search|project) (?:view|list|status|diff|checks|issues|prs)$/
const LOCAL = { 'gh auth switch': 'it changes the active account of `gh` on this computer' }
const KINDS = {
  'gh issue close': 'Closed issues', 'gh issue comment': 'Comments', 'gh issue edit': 'Labels', 'gh pr create': 'Pull requests',
  'gh issue create': 'Issues', 'gh label create': 'Labels',
  'prose: an issue': 'Issues', 'prose: a comment': 'Comments', 'prose: a label': 'Labels', 'prose: a pull request': 'Pull requests',
  'prose: a submodule pull request': 'Pull requests to a submodule', 'git push': 'Branches and commits',
  'git push --delete': 'Deleted remote branches', 'push notification': 'Push notifications', 'npx': 'REA setup',
  'package install': 'Package installs', 'memory-mined': 'Lessons in `memory-mined` issues', 'seed search': 'Search for a seed candidate',
  'commitLearnings': 'Committed lessons',
}
const PROSE = {
  'prose: an issue': /\b(?:files?|filing|filed|creates?|opens?)\b[^.\n|]{0,50}\bissues?\b/i,
  'prose: a comment': /\b(?:posts?|gets? a|corroboration|with a|public) \*{0,2}(?:corroboration |usage )?comments?\b/i,
  'prose: a label': /\b(?:creates?|attach|create the)\b[^.\n|]{0,40}\blabel\b|with the \*{0,2}`[\w-]+`\*{0,2} label/i,
  'prose: a pull request': /\bopens? (?:one|a|the) \*{0,2}(?:PR|pull request)\b/i,
  'prose: a submodule pull request': /\bPR in the submodule repo\b/i,
  'git push': /\bgit (?:-C \S+ )?push\b/,
  'git push --delete': /\bgit push origin --delete\b/,
  'push notification': /PushNotification|push notification/i,
  'npx': /\bnpx\s/,
  'package install': /\b(?:pnpm install|npm ci|npm install|uv sync|bundle install)\b/,
  'memory-mined': /memory-mined/,
  'seed search': /Seed-candidate: <slug>/,
  'commitLearnings': /\bcommitLearnings\b/,
}
// `gh` takes the repository flag before the group and before the verb.
const REPO = String.raw`(?:(?:-R|--repo)[ =]\S+ )?`
const GH = new RegExp(String.raw`\bgh ${REPO}(issue|pr|label|repo|release|run|workflow|search|gist|auth|secret|variable|project) ${REPO}([a-z]+)\b`, 'g')
const NET = /\b(?:curl|wget) +[-"'$h]|\bfetch\(|\bimport (?:urllib|http|socket|requests)\b|^\s*from (?:urllib|http|socket|requests)[\w.]* import\b|from ['"](?:node:)?(?:https?|net|dgram)['"]|\b(?:require|import)\(['"](?:node:)?(?:https?|net|dgram)['"]\)|\/dev\/tcp\//m
// The same command as an argument array: execFileSync('gh', ['issue', 'create'])
const GH_ARGS = /["']gh["'],\s*\[?\s*["']([a-z]+)["'],\s*["']([a-z]+)["']/g
function sendKeys(text) {
  const gh = [...text.matchAll(GH), ...text.matchAll(GH_ARGS)]
    .map(m => `${m[1]} ${m[2]}`).filter(v => !GH_READ.test(v) && !/^auth (?:status|failure)$/.test(v)).map(v => 'gh ' + v)
  const api = [...text.matchAll(/\bgh api\b[^\n`]*/g)].filter(m => /\s(?:-X|--method|-f|-F|--field|--raw-field|--input)\b/.test(m[0])).map(() => 'gh api write')
  // WAR has no network call of its own today, so this kind has no row in KINDS.
  const net = NET.test(text) ? ['network call'] : []
  return [...gh, ...api, ...net, ...Object.keys(PROSE).filter(k => PROSE[k].test(text))]
}
// Each shipped file that names the author's repository or issue #2436. The number is the exact count of
// those names in the file, as in WRITERS. If it changes, look at PRIVACY.md again and then set the new number.
const AUTHOR = /Ljferrer\/WorkAuditRefine|#2436\b|\bplugin(?:'s own)? repo\b|the `repository` slot/g
const authorNames = f => (read(f).match(AUTHOR) ?? []).length
const POSTS = { usage: 'Usage comment', review: '`/war-review` issue', seed: 'Seed-candidate issue' }
const AUTHOR_FILES = {
  'skills/war-strategy/references/fork-trials.md': [3, 'usage'],
  'skills/war-room/SKILL.md': [1, 'usage'],
  'skills/war/references/schemas.md': [2, 'usage'],
  'skills/war-review/SKILL.md': [2, 'review'],
  'skills/war-review/references/offer-issue.md': [1, 'review'],
  'skills/lessons-learned/SKILL.md': [1, 'seed'],
  'skills/lessons-learned/references/seeding.md': [6, 'seed'],
  'skills/war/references/glossary-cold.md': [1, 'seed'],
  'skills/war/assets/war-config.mjs': [1, 'a comment that cites the issue'],
}
function pv4() {
  const rows = sends(), first = new Map(rows.map(r => [r[0], r]))
  const hits = collect(sendKeys)
  settle('send', hits, k => k in KINDS && first.has(KINDS[k]), LOCAL, 14)
  for (const k of Object.keys(KINDS)) if (!hits.has(k) && !k.startsWith('gh ')) bad(`the scan finds no ${k}`)
  for (const f of shipped.filter(authorNames)) {
    const [known, by] = AUTHOR_FILES[f] ?? [], count = authorNames(f)
    if (!by) { bad(`no PRIVACY.md row for the author's repository in ${f}`); continue }
    if (count !== known) bad(`${f} names the author's repository ${count} times, and ${known} are known`)
    if (by in POSTS && !first.has(POSTS[by])) bad(`no row "${POSTS[by]}" for ${f}`)
  }
  for (const f of Object.keys(AUTHOR_FILES)) if (!shipped.includes(f) || !authorNames(f)) bad(`${f} does not name the author's repository`)
  for (const name of Object.values(POSTS)) {
    const text = (first.get(name) ?? []).join(' ')
    if (!/after your yes/.test(text) || !/public/i.test(text) || !/GitHub name/.test(text)) bad(`the row "${name}" does not say: after your yes, public, your GitHub name`)
  }
}

({ pv1, pv2, pv3, pv4 })[check]()
for (const p of problems) console.log('PROBLEM', p)
process.exit(problems.length ? 1 : 0)
JUDGE

# --- The scanned files, as they are in the working tree ------------------------------------------
mkdir -p "$T/src"
git ls-files -z --cached --others --exclude-standard -- hooks skills agents README.md GLOSSARY.md PRIVACY.md >"$T/list" &&
  tar -cf "$T/src.tar" --null -T "$T/list" && tar -xf "$T/src.tar" -C "$T/src" ||
  { echo 'privacy-inventory.test: could not copy the scanned files' >&2; exit 1; }

row 'PV1: each store that the scan finds has a PRIVACY.md row or an exception with a reason' pv1
row 'PV2: no row of the two tables has an empty cell' pv2
row 'PV3: the README links to PRIVACY.md, and no surface says that this version keeps card.log' pv3
row 'PV4: each kind of send has a row, and the three posts to the author are there by name' pv4

# --- The same checks refuse a changed copy --------------------------------------------------------
say() { mutant; printf '\n%s\n' "$2" >>"$T/mutant/$1"; }

say hooks/inject-campaign-state.sh 'D="$MAIN/.claude/war/prompts"'
red 'PV1: a new folder in a script is refused' pv1 'folder: .claude/war/prompts'
say skills/war/SKILL.md 'Keep the list in `.claude/habits/today.json`.'
red 'PV1: a new folder in skill text is refused' pv1 'folder: .claude/habits'
say hooks/reply-standard/gate.py 'P = root / ".claude" / "moods"'
red 'PV1: a new folder that is built from parts is refused' pv1 'folder: .claude/moods'
say agents/war-worker.md 'Put each prompt in `prompts.log`.'
red 'PV1: a new store file in agent text is refused' pv1 'store name: prompts.log'
say hooks/reply-standard/gate.py '(HERE / "x").open("a", encoding="utf-8")'
red 'PV1: a new write call in Python is refused' pv1 'hooks/reply-standard/gate.py has 2 write calls'
say hooks/reply-standard/gate.py 'os.makedirs(folder)'
red 'PV1: a new folder call in Python is refused' pv1 'hooks/reply-standard/gate.py has 2 write calls'
say hooks/reply-standard/gate.py 'f = open(os.path.join(home, name), "a")'
red 'PV1: a Python open with a call in its path is refused' pv1 'hooks/reply-standard/gate.py has 2 write calls'
say hooks/reply-standard/gate.py 'f = open(os.path.join(home, str(name)), "a")'
red 'PV1: a Python open with two call levels in its path is refused' pv1 'hooks/reply-standard/gate.py has 2 write calls'
say hooks/reply-standard/gate.py 'f = open(name, mode="w")'
red 'PV1: a Python open with a named mode is refused' pv1 'hooks/reply-standard/gate.py has 2 write calls'
say hooks/reply-standard/gate.py 'f = (HERE / "x").open(mode="w")'
red 'PV1: a pathlib open with a named mode is refused' pv1 'hooks/reply-standard/gate.py has 2 write calls'
say hooks/vale-md/vale-md.sh 'printf "%s\n" "$input" >> "$HOME/typed"'
red 'PV1: a new write call in a shell script is refused' pv1 'write call in hooks/vale-md/vale-md.sh'
say skills/war/assets/land-decision.mjs "fs.appendFileSync(path.join(home, 'x'), row)"
red 'PV1: a new write call in JavaScript is refused' pv1 'write call in skills/war/assets/land-decision.mjs'
say skills/snipe/SKILL.md 'Run `echo "$PROMPT" >> ~/typed`.'
red 'PV1: a new write call in skill text is refused' pv1 'write call in skills/snipe/SKILL.md'
say hooks/record-lesson-use.sh 'echo x >> "$HOME/typed"'
red 'PV1: one more write call in a known writer is refused' pv1 'hooks/record-lesson-use.sh has 2 write calls'
mutant; edit agents/war-refiner.md 'mkdir -p' 'mkdir'
red 'PV1: fewer write calls in a known writer are refused' pv1 'write calls, and 8 are known'
say hooks/vale-md/vale-md.sh 'cp -p "$input" "$HOME/typed"'
red 'PV1: a cp with a flag is refused' pv1 'write call in hooks/vale-md/vale-md.sh'
say hooks/vale-md/vale-md.sh 'mv -f -- "$input" "$HOME/typed"'
red 'PV1: a mv with flags is refused' pv1 'write call in hooks/vale-md/vale-md.sh'
mutant; edit hooks/hooks.json '/hooks/record-lesson-use.sh\""' '/hooks/record-lesson-use.sh\" >> \"$HOME/typed\""'
red 'PV1: a write call in a hook command is refused' pv1 'write call in hooks/hooks.json'
mutant; edit PRIVACY.md '`<memory>.staging`' 'a copy'
red 'PV1: a writer with no row is refused' pv1 'which skills/lessons-learned/assets/safe-swap.sh writes'
mutant; edit PRIVACY.md '`war-gate-times.json`' 'a file'
red 'PV1: a row that goes away is refused' pv1 'store name: war-gate-times.json'
for d in plans red-team roadmaps specs learnings aftermath adr; do
  mutant; edit PRIVACY.md "\`docs/$d/" '`a/'
  red "PV1: docs/$d with no row is refused" pv1 "store name: docs/$d "
done
for t in WAR-Task Ace-Charge Ace-Subset Late-Fix Budget-Raise Operator-Note; do
  mutant; edit PRIVACY.md "\`$t\`" 'a trailer'
  red "PV1: the commit trailer $t with no row is refused" pv1 "store name: $t "
done
mutant; edit skills/war/assets/repo-gate.mjs "'.claude', 'node_modules'" "'node_modules'"
red 'PV1: an exception that matches nothing is refused' pv1 'the exception .claude/node_modules matches nothing'
# The exceptions are in the judge, so this copy changes the judge.
mutant; cp "$T/judge.mjs" "$T/mutant/judge.mjs"
edit judge.mjs "'not a path. repo-gate.mjs lists folder names that its search skips'" "' '"
JUDGE="$T/mutant/judge.mjs" red 'PV1: an exception with no reason is refused' pv1 'the exception .claude/node_modules has no reason'
mutant; rm -f "$T/mutant/PRIVACY.md"
red 'PV1: no PRIVACY.md is refused' pv1 'there is no PRIVACY.md'

mutant; edit PRIVACY.md '| A restart finds from them which task a commit belongs to, and why it was made |' '| |'
red 'PV2: an empty reason is refused' pv2 'an empty cell in column 3'
mutant; edit PRIVACY.md '| You can read the output of a failed test |' '|'
red 'PV2: a row with a missing cell is refused' pv2 '4 cells and not 5'
mutant; edit PRIVACY.md '| Branches of a run |' 'Branches of a run |'
red 'PV2: a lost row is refused' pv2 'only 42 rows under: What | Where | Why'
mutant; edit PRIVACY.md '| Package installs |' 'Package installs |'
red 'PV2: a lost row of the second table is refused' pv2 'only 17 rows under: What | Where it goes'

mutant; edit README.md '](PRIVACY.md' '](OTHER.md'
red 'PV3: a README without the link is refused' pv3 'no link to PRIVACY.md'
say README.md 'The scripts write `card.log`/`meter.log` beside themselves. Older versions did too.'
red 'PV3: a README that says this version keeps card.log is refused' pv3 'README.md says that this version keeps card.log'
say README.md 'WAR never deletes `card.log`.'
red 'PV3: a README that says WAR never deletes it is refused' pv3 'README.md says that this version keeps card.log'
say README.md "WAR doesn't delete \`card.log\`."
red "PV3: a README that says WAR doesn't delete it is refused" pv3 'README.md says that this version keeps card.log'
say README.md 'WAR does not delete `card.log`.'
red 'PV3: a README that says WAR does not delete it is refused' pv3 'README.md says that this version keeps card.log'
say README.md 'WAR keeps `card.log` and deletes only its old rows.'
red 'PV3: a README that says WAR keeps it is refused' pv3 'README.md says that this version keeps card.log'
say README.md '`card.log` is kept when WAR deletes the other logs.'
red 'PV3: a README that says it is kept is refused' pv3 'README.md says that this version keeps card.log'
say README.md '`card.log` stays until you delete it.'
red 'PV3: a README that says it stays until you delete it is refused' pv3 'README.md says that this version keeps card.log'
say skills/war-room/SKILL.md 'The start of each prompt goes to `card.log`.'
red 'PV3: skill text that says it is refused' pv3 'skills/war-room/SKILL.md says that this version keeps card.log'
mutant; edit PRIVACY.md 'This version deletes it at once, after each prompt' 'Nothing deletes it'
red 'PV3: a card.log row that says nothing deletes it is refused' pv3 'PRIVACY.md says that this version keeps card.log'
mutant; edit PRIVACY.md 'Older versions kept it in their own folders. See below' 'Older versions kept it in their own folders. This version keeps it too'
red 'PV3: a false sentence beside an "older version" sentence is refused' pv3 'PRIVACY.md says that this version keeps card.log'

say skills/war/SKILL.md 'Run `gh gist create report.md`.'
red 'PV4: a new gh write is refused' pv4 'send: gh gist create'
say agents/war-refiner.md 'Run `gh api repos/o/r/issues -f title=x`.'
red 'PV4: a write with gh api is refused' pv4 'send: gh api write'
say skills/aftermath/SKILL.md 'Post the totals on #2436.'
red "PV4: a new post to the author is refused" pv4 "author's repository in skills/aftermath/SKILL.md"
say skills/war-review/SKILL.md 'Run `gh issue create -R Ljferrer/WorkAuditRefine`.'
red 'PV4: a second post to the author from a listed file is refused' pv4 "skills/war-review/SKILL.md names the author's repository 3 times, and 2 are known"
mutant; edit skills/war/references/schemas.md '#2436' '#1'
red 'PV4: one author name fewer in a listed file is refused' pv4 "skills/war/references/schemas.md names the author's repository 1 times, and 2 are known"
say skills/war/assets/land-decision.mjs "execFileSync('gh', ['gist', 'create', f])"
red 'PV4: a gh write with an argument array is refused' pv4 'send: gh gist create'
say hooks/vale-md/vale-md.sh 'curl -d "$input" https://example.com'
red 'PV4: a direct network call is refused' pv4 'send: network call'
mutant; edit PRIVACY.md '| Seed-candidate issue |' '| A lesson |'
red 'PV4: a post to the author without its name is refused' pv4 'no row "Seed-candidate issue"'
say skills/war/SKILL.md 'Run `gh project create --title x`.'
red 'PV4: a write to a GitHub project is refused' pv4 'send: gh project create'
say skills/war/SKILL.md 'Run `gh -R o/r pr merge 1`.'
red 'PV4: a gh write with the repository before the group is refused' pv4 'send: gh pr merge'
say skills/war/SKILL.md 'Run `gh pr --repo=o/r merge 1`.'
red 'PV4: a gh write with the repository before the verb is refused' pv4 'send: gh pr merge'
say hooks/reply-standard/gate.py 'from urllib.request import urlopen'
red 'PV4: a network import from a Python module is refused' pv4 'send: network call'
say skills/war/assets/land-decision.mjs "const h = require('https')"
red 'PV4: a network module through require is refused' pv4 'send: network call'
say skills/war/assets/land-decision.mjs "const h = await import('node:https')"
red 'PV4: a network module through a dynamic import is refused' pv4 'send: network call'
mutant; edit PRIVACY.md '| Comments |' '| Remarks |'
red 'PV4: a known send with no row is refused' pv4 'send: gh issue comment'
# One copy for each thing that the row of a post must say
REVIEW='only after your yes. It is public and shows your GitHub name. The next section'
mutant; edit PRIVACY.md "$REVIEW" 'without your yes. It is public and shows your GitHub name. The next section'
red 'PV4: a post row that says "without your yes" is refused' pv4 'the row "`/war-review` issue" does not say: after your yes'
mutant; edit PRIVACY.md "$REVIEW" 'only after your yes. It shows your GitHub name. The next section'
red 'PV4: a post row that does not say "public" is refused' pv4 'the row "`/war-review` issue" does not say: after your yes'
mutant; edit PRIVACY.md "$REVIEW" 'only after your yes. It is public. The next section'
red 'PV4: a post row that does not name the GitHub name is refused' pv4 'the row "`/war-review` issue" does not say: after your yes'

echo "privacy-inventory: $n rows, $fails failed"
[ "$fails" -eq 0 ]
