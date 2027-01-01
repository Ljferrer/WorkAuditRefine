import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const SCRIPT = fileURLToPath(new URL('./flame.mjs', import.meta.url))

// A repository with one base commit and one commit that changes `src/hot file.mjs` and `src/cold.mjs`.
function repo(t, hotSource = 'export const hot = 1\n') {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'war-flame-')))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...args], { cwd: root, encoding: 'utf8' }).trim()
  git('init', '-q')
  fs.mkdirSync(path.join(root, 'src'))
  fs.writeFileSync(path.join(root, 'src/same.mjs'), 'export {}\n')
  fs.writeFileSync(path.join(root, 'src/gone.mjs'), 'export {}\n')
  git('add', '.')
  git('commit', '-qm', 'base')
  const base = git('rev-parse', 'HEAD')
  fs.writeFileSync(path.join(root, 'src/hot file.mjs'), hotSource)
  fs.writeFileSync(path.join(root, 'src/cold.mjs'), 'export {}\n')
  fs.rmSync(path.join(root, 'src/gone.mjs'))
  git('add', '-A')
  git('commit', '-qm', 'change')
  return { root, base, head: git('rev-parse', 'HEAD'), out: path.join(root, 'out') }
}

const run = (r, input, ...extra) =>
  spawnSync(process.execPath, [SCRIPT, input, '--base', r.base, '--out', r.out, ...extra], { cwd: r.root, encoding: 'utf8' })

function ranked(r, input, ...extra) {
  const p = run(r, input, ...extra)
  assert.equal(p.status, 0, p.stderr)
  const text = fs.readFileSync(path.join(r.out, 'ranked.txt'), 'utf8')
  assert.equal(p.stdout, text)
  return text.trimEnd().split('\n')
}

const rowOf = (lines, needle) => {
  const hits = lines.slice(1, -1).filter((l) => l.includes(needle))
  assert.equal(hits.length, 1, `one row for ${needle}:\n${lines.join('\n')}`)
  const m = hits[0].match(/([\d.]+) % +([\d.]+) ms +self +([\d.]+) ms/)
  assert.ok(m, hits[0])
  return { share: +m[1], ms: +m[2], self: +m[3], text: hits[0] }
}

const file = (r, name, text) => {
  const p = path.join(r.root, name)
  fs.writeFileSync(p, text)
  return p
}

function profile(r) {
  const node = (id, functionName, url, lineNumber, children = []) => ({ id, callFrame: { functionName, scriptId: '1', url, lineNumber, columnNumber: 0 }, hitCount: 0, children })
  const hot = pathToFileURL(path.join(r.root, 'src/hot file.mjs')).href
  return {
    nodes: [
      node(1, '(root)', '', -1, [2, 3, 9]),
      node(2, '(idle)', '', -1),
      node(3, 'run', 'node:internal/main', 4, [4]),
      node(4, '', hot, 0, [5, 6]),
      node(5, 'loop', hot, 9, [7]),
      node(6, 'spawnSync', 'node:internal/child_process', 99, [8]),
      node(7, 'loop', hot, 9),
      node(8, 'spawn', '', -1),
      node(9, 'boot', 'node:internal/bootstrap', 0),
    ],
    startTime: 1000,
    endTime: 101000,
    // In time order, each sample lasts until the next one. The last one lasts until endTime.
    // The negative delta puts sample 7 before sample 5 in the file, but after it in time.
    samples: [2, 7, 5, 8, 9],
    timeDeltas: [0, 50000, -10000, 30000, 25000],
  }
}

test('flame-fold: a .cpuprofile gives folded stacks in milliseconds with repository paths', (t) => {
  const r = repo(t)
  ranked(r, file(r, 'a.cpuprofile', JSON.stringify(profile(r))))
  assert.deepEqual(fs.readFileSync(path.join(r.out, 'stacks.folded'), 'utf8').trimEnd().split('\n').sort(), [
    '(idle) 40.000',
    'boot (node:internal/bootstrap:1) 5.000',
    'run (node:internal/main:5);(anonymous) (src/hot file.mjs:1);loop (src/hot file.mjs:10) 10.000',
    'run (node:internal/main:5);(anonymous) (src/hot file.mjs:1);loop (src/hot file.mjs:10);loop (src/hot file.mjs:10) 20.000',
    'run (node:internal/main:5);(anonymous) (src/hot file.mjs:1);spawnSync (node:internal/child_process:100);spawn 25.000',
  ])
})

test('flame-fold: the ranked list has the commit, the rows by width, and the coverage line last', (t) => {
  const r = repo(t)
  const lines = ranked(r, file(r, 'a.cpuprofile', JSON.stringify(profile(r))))
  assert.equal(lines[0], `Profiled commit: ${r.head}`)
  assert.equal(lines.at(-1), 'Coverage: the run reached 1 of 2 changed files: src/hot file.mjs. Not reached: src/cold.mjs')
  assert.match(lines[1], /\(anonymous\) {2}src\/hot file\.mjs:1$/)
  const { text: _a, ...top } = rowOf(lines, '(anonymous)')
  assert.deepEqual(top, { share: 55, ms: 55, self: 0 })
  // A recursive function counts once per stack.
  const { text: _b, ...loop } = rowOf(lines, 'src/hot file.mjs:10')
  assert.deepEqual(loop, { share: 30, ms: 30, self: 30 })
  assert.equal(rowOf(lines, '(idle)').ms, 40)
  assert.equal(rowOf(lines, '(child process)').ms, 25)
  assert.equal(rowOf(lines, '(outside the repository)').ms, 5)
  const widths = lines.slice(1, -1).map((l) => +l.match(/([\d.]+) ms/)[1])
  assert.deepEqual(widths, [...widths].sort((a, b) => b - a))
  assert.ok(!lines.join('\n').includes(r.root), 'no absolute path')
  // `spawn` has no position, and the stack above it has one.
  assert.ok(!lines.some((l) => l.includes('[no path]')), lines.join('\n'))
})

test('flame-fold: the copy for a viewer has whole microseconds on each line, and stderr names it', (t) => {
  const r = repo(t)
  const p = run(r, file(r, 'a.cpuprofile', JSON.stringify(profile(r))))
  assert.equal(p.status, 0, p.stderr)
  const copy = path.join(r.out, 'stacks.microseconds.folded')
  assert.ok(p.stderr.includes(copy), p.stderr)
  const read = (name) => fs.readFileSync(path.join(r.out, name), 'utf8').trimEnd().split('\n')
  // The line pattern of the speedscope importer. It skips a line that does not match.
  const viewer = read('stacks.microseconds.folded').map((l) => l.match(/^(.*) (\d+)$/))
  assert.ok(viewer.every(Boolean))
  const millis = read('stacks.folded').map((l) => l.match(/^(.*) (\d+\.\d{3})$/))
  assert.deepEqual(viewer.map((m) => [m[1], +m[2]]), millis.map((m) => [m[1], Math.round(+m[2] * 1000)]))
  assert.equal(viewer.reduce((sum, m) => sum + +m[2], 0), 100000)
  // A weight with a part of a microsecond is rounded, down and up.
  assert.equal(run(r, file(r, 'b.folded', 'a 1.0004\nb 1.0006\n')).status, 0)
  assert.equal(fs.readFileSync(copy, 'utf8'), 'a 1000\nb 1001\n')
})

test('flame-fold: a frame with no position gets a row only when it is a V8 pseudo frame or no frame is placed', (t) => {
  const r = repo(t)
  // An outside frame alone places the first stack, and a repository frame alone places the other two.
  const input = file(r, 'in.folded', 'boot (node:internal/bootstrap:1);nativeOnly 5\nf (src/same.mjs:1);nativeLeaf 5\nf (src/same.mjs:1);(garbage collector) 5\n')
  const lines = ranked(r, input)
  for (const name of ['nativeOnly', 'nativeLeaf']) assert.ok(!lines.some((l) => l.includes(name)), lines.join('\n'))
  assert.equal(rowOf(lines, '(garbage collector)').ms, 5)
})

test('flame-fold: idle and child process rows stay when the list is cut or their time is zero', (t) => {
  const r = repo(t)
  const wide = file(r, 'wide.folded', 'a 50\nb 40\nc 30\n(idle) 2\n')
  const lines = ranked(r, wide, '--top', '1')
  assert.equal(lines.length, 5)
  assert.equal(rowOf(lines, ' ms  a  ').ms, 50)
  assert.equal(rowOf(lines, '(idle)').ms, 2)
  assert.equal(rowOf(lines, '(child process)').ms, 0)
})

test('flame-fold: a folded file is read as it is, and its own output gives the same list', (t) => {
  const r = repo(t)
  const abs = path.join(r.root, 'src/hot file.mjs')
  const input = file(r, 'in.folded', `main (${abs}:3);wait (subprocess.py:1264) 7.5\r\nmain (${abs}:3);load (json/decoder.py:9) 2.5\n\n`)
  const lines = ranked(r, input)
  assert.equal(rowOf(lines, 'src/hot file.mjs:3').ms, 10)
  assert.equal(rowOf(lines, '(child process)').ms, 7.5)
  assert.ok(!lines.join('\n').includes('json/decoder.py'), 'a path that the repository does not hold is no repository row')
  assert.deepEqual(ranked(r, path.join(r.out, 'stacks.folded')), lines)
})

test('flame-fold: a repository file named subprocess.py is not a child process', (t) => {
  const r = repo(t)
  file(r, 'src/subprocess.py', '')
  const own = ranked(r, file(r, 'own.folded', 'f (src/subprocess.py:1) 5\n'))
  assert.equal(rowOf(own, 'src/subprocess.py:1').ms, 5)
  assert.equal(rowOf(own, '(child process)').ms, 0)
  // The Python library file still counts when a repository file of the same name calls it.
  const both = ranked(r, file(r, 'both.folded', 'f (src/subprocess.py:1) 5\nf (src/subprocess.py:1);wait (/usr/lib/python3/subprocess.py:9) 3\n'))
  assert.equal(rowOf(both, 'src/subprocess.py:1').ms, 8)
  assert.equal(rowOf(both, '(child process)').ms, 3)
})

test('flame-fold: the coverage line says so when the run reached no changed file', (t) => {
  const r = repo(t)
  const lines = ranked(r, file(r, 'in.folded', 'f (src/same.mjs:1) 5\n'))
  assert.equal(lines.at(-1), 'Coverage: the run reached 0 of 2 changed files. Not reached: src/cold.mjs, src/hot file.mjs')
})

test('flame-fold: --commit names the profiled commit and ends the range of changed files', (t) => {
  const r = repo(t)
  const input = file(r, 'in.folded', 'f (src/same.mjs:1) 5\n')
  // The base commit differs from HEAD, so a range that ends at HEAD reports the changed files of HEAD.
  for (const ref of [r.base, 'HEAD~1']) {
    const lines = ranked(r, input, '--commit', ref)
    assert.equal(lines[0], `Profiled commit: ${r.base}`, ref)
    assert.equal(lines.at(-1), 'Coverage: the run reached 0 of 0 changed files.', ref)
  }
})

test('flame-fold: --root names the repository when the script starts outside it', (t) => {
  const r = repo(t)
  const input = file(r, 'in.folded', 'f (src/same.mjs:1) 5\n')
  const inside = ranked(r, input)
  assert.equal(rowOf(inside, 'src/same.mjs:1').ms, 5)
  // The relative frame path exists only under the root, so the same list shows that the root resolves it.
  for (const root of [r.root, path.join(r.root, 'src')]) {
    const p = spawnSync(process.execPath, [SCRIPT, input, '--base', r.base, '--out', r.out, '--root', root], { cwd: os.tmpdir(), encoding: 'utf8' })
    assert.equal(p.status, 0, p.stderr)
    assert.equal(p.stdout, inside.join('\n') + '\n', root)
  }
})

test('flame-fold: unusable input exits 2 and writes nothing', (t) => {
  const r = repo(t)
  const bad = {
    'empty.folded': ['', /no stacks/],
    'text.folded': ['a;b 3\nno number here\n', /line 2/],
    'cut.cpuprofile': ['{"nodes": [', /JSON/],
    'none.cpuprofile': ['{"nodes": []}', /samples/],
    'zero.folded': ['a 0\n', /no time/],
  }
  for (const [name, [text, why]] of Object.entries(bad)) {
    const p = run(r, file(r, name, text))
    assert.equal(p.status, 2, name)
    assert.match(p.stderr, why, name)
  }
  const good = file(r, 'good.folded', 'a 1\n')
  assert.equal(run(r, good, '--top', '0').status, 2)
  assert.equal(run(r, good, '--commit', 'nowhere').status, 2)
  assert.equal(fs.existsSync(r.out), false)
})

test('flame-fold: a real profile shows the busy function, the child process and the idle time', (t) => {
  const r = repo(t, `import { spawnSync } from 'node:child_process'
function burn() { const end = Date.now() + 200; while (Date.now() < end); }
burn()
spawnSync(process.execPath, ['-e', 'setTimeout(() => {}, 300)'])
setTimeout(() => {}, 300)
`)
  const p = spawnSync(process.execPath, ['--cpu-prof', '--cpu-prof-dir=prof', 'src/hot file.mjs'], { cwd: r.root, encoding: 'utf8' })
  assert.equal(p.status, 0, p.stderr)
  const lines = ranked(r, path.join(r.root, 'prof', fs.readdirSync(path.join(r.root, 'prof'))[0]))
  assert.match(rowOf(lines, 'burn').text, /burn {2}src\/hot file\.mjs:2$/)
  assert.ok(rowOf(lines, 'burn').ms > 100)
  assert.ok(rowOf(lines, '(child process)').ms > 200)
  assert.ok(rowOf(lines, '(idle)').ms > 100)
})
