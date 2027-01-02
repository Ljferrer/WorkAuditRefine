#!/usr/bin/env bash
# directory-build.mjs: what the build holds (DB1, DB2), what publish does (DB3 to DB5), and that the
# build works like the source (DB6). The build is made from HEAD, so commit before you run this.
# bash-3.2-safe, cwd-independent. Every write goes to a temporary folder outside the repository.
set -u

HERE="$(cd "$(dirname "$0")" && pwd -P)"
TOOL="$HERE/directory-build.mjs"
unset $(git rev-parse --local-env-vars)
cd "$HERE/.." || exit 1

# The trap deletes T, so the suite stops here unless T is a new folder. `cd ""` stays in the repository.
T="$(mktemp -d)" && [ -n "$T" ] && [ -d "$T" ] || { echo 'directory-build.test: mktemp failed' >&2; exit 1; }
T="$(cd "$T" && pwd -P)" && [ -n "$T" ] || exit 1
trap 'rm -rf "$T"' EXIT

fails=0
n=0
pass() { n=$((n + 1)); printf 'ok %d - %s\n' "$n" "$1"; }
fail() { n=$((n + 1)); fails=$((fails + 1)); printf 'FAIL %d - %s\n' "$n" "$1"; sed 's/^/  /' "$T/log"; }
# row <text> <command...>: the command must exit 0.
# red <text> <reason> <command...>: the command must exit 1 and print the reason.
row() { local text="$1"; shift; if "$@" >"$T/log" 2>&1; then pass "$text"; else fail "$text"; fi; }
red() {
  local text="$1" reason="$2" rc; shift 2
  "$@" >"$T/log" 2>&1; rc=$?
  if [ "$rc" -eq 1 ] && grep -qF -- "$reason" "$T/log"; then pass "$text"; else fail "$text"; fi
}

# --- The temporary folder: with no new folder from mktemp, the suite stops before its trap ---
# <G>/root/.github/head.sh is this suite up to its trap line, so <G>/root stands for the repository.
G="$T/guard"
mkdir -p "$G/root/.github" "$G/bin" "$G/kept" "$G/locked"
sed -n '1,/^trap /p' "$HERE/${0##*/}" >"$G/root/.github/head.sh"
: >"$G/root/canary"
chmod 000 "$G/locked"
# head_with <mktemp body>: run the head with a mktemp that has this body
head_with() {
  printf '#!/bin/sh\n%s\n' "$1" >"$G/bin/mktemp"; chmod +x "$G/bin/mktemp"
  PATH="$G/bin:$PATH" bash "$G/root/.github/head.sh"
}
# stops <mktemp body>: the head exits 1 and deletes nothing
stops() { head_with "$1"; [ $? -eq 1 ] && [ -e "$G/root/canary" ] && [ -d "$G/kept" ]; }
# cleans: the head reaches its trap, which deletes the new folder and nothing else
cleans() { head_with "mkdir '$G/new' && echo '$G/new'" && [ ! -e "$G/new" ] && [ -e "$G/root/canary" ]; }
row 'T: with a new folder, the head reaches its trap and deletes only that folder' cleans
row 'T: a mktemp that fails and prints nothing stops the suite' stops 'exit 1'
row 'T: a mktemp that exits 0 and prints nothing stops the suite' stops 'exit 0'
row 'T: a mktemp that prints a path with no folder stops the suite' stops "echo '$G/none'"
row 'T: a mktemp that fails and prints a folder stops the suite' stops "echo '$G/kept'; exit 1"
if [ "$(id -u)" -ne 0 ]; then
  row 'T: a folder that cd cannot enter stops the suite' stops "echo '$G/locked'"
fi
chmod 700 "$G/locked"
red 'T: the stop names its cause' 'directory-build.test: mktemp failed' head_with 'exit 1'

# ---------------------------------------------------------------------------
# The judge. It has its own rules and shares no code with the build script.
#   files <build>: DB1    links <build>: DB2    runs <build>: DB6
# <T>/src is the source at HEAD, and <T>/tree is its `git ls-tree`.
# ---------------------------------------------------------------------------
cat >"$T/judge.mjs" <<'JUDGE'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { basename, dirname, join, posix } from 'node:path'
const [T, sha, check, build] = process.argv.slice(2)
const src = join(T, 'src'), problems = []
const bad = text => problems.push(text)
const walk = (dir, at = '') => readdirSync(join(dir, at), { withFileTypes: true })
  .flatMap(e => (e.isDirectory() ? walk(dir, posix.join(at, e.name)) : [posix.join(at, e.name)]))
const read = (root, file) => readFileSync(join(root, file))
const placeholder = text => /[…<]/.test(text)

function files() {
  const roots = ['.claude-plugin/plugin.json', '.claude-plugin/icon.png', 'hooks/', 'skills/', 'agents/', 'docs/adr/', 'docs/seed/', 'README.md', 'PRIVACY.md', 'GLOSSARY.md', 'LICENSE']
  const left = f => f.endsWith('.test.mjs') || f.endsWith('.test.sh') || basename(f).includes('.test-harness.') || dirname(f).split('/').includes('fixtures')
  const want = new Map()
  for (const line of readFileSync(join(T, 'tree'), 'utf8').split('\0').filter(Boolean)) {
    const [meta, file] = line.split('\t')
    if (roots.some(r => (r.endsWith('/') ? file.startsWith(r) : file === r)) && !left(file)) want.set(file, meta.startsWith('100755'))
  }
  if (want.size < 400 || !want.has('hooks/assert-test-in-diff.sh') && !want.has('skills/war/assets/assert-test-in-diff.sh')) bad('the expected list is too small')
  const have = walk(build)
  for (const f of have) if (!want.has(f)) bad(`extra file: ${f}`)
  const LINK = /(\]\(|\]:\s+|href="|src=")([^)\s"]+)/
  for (const [f, executable] of want) {
    if (!have.includes(f)) { bad(`no file: ${f}`); continue }
    if (!!(statSync(join(build, f)).mode & 0o111) !== executable) bad(`wrong mode: ${f}`)
    if (read(src, f).equals(read(build, f))) continue
    if (!f.endsWith('.md')) { bad(`wrong bytes: ${f}`); continue }
    // In a split by LINK, each third piece is a link target. Only those may differ.
    const a = read(src, f).toString().split(LINK), b = read(build, f).toString().split(LINK)
    if (a.length !== b.length) { bad(`wrong text: ${f}`); continue }
    a.forEach((was, i) => {
      if (was === b[i]) return
      if (i % 3 !== 2) { bad(`wrong text: ${f}`); return }
      const [path, ...anchor] = was.split('#'), target = posix.join(posix.dirname(f), path).replace(/\/$/, '')
      const kind = existsSync(join(src, target)) && statSync(join(src, target)).isDirectory() ? 'tree' : 'blob'
      const url = [`https://github.com/Ljferrer/WorkAuditRefine/${kind}/${sha}/${target}`, ...anchor].join('#')
      if (b[i] !== url || !existsSync(join(src, target)) || existsSync(join(build, target))) bad(`wrong link change in ${f}: ${was} -> ${b[i]}`)
    })
  }
}

function links() {
  const all = walk(build)
  if (all.length > 512) bad(`${all.length} files`)
  let seen = 0
  for (const f of all.filter(f => f.endsWith('.md'))) {
    let fence = false
    for (const line of read(build, f).toString().split('\n')) {
      if (/^\s*(```|~~~)/.test(line)) fence = !fence
      if (fence) continue
      for (const [, target] of line.matchAll(/\]\(([^)\s#]+)[^)]*\)/g)) {
        if (/^[a-z]+:/i.test(target) || placeholder(target)) continue
        seen++
        const root = '${CLAUDE_PLUGIN_ROOT}/'
        const path = target.startsWith(root) ? target.slice(root.length) : posix.join(posix.dirname(f), target)
        if (path.startsWith('..') || !existsSync(join(build, path))) bad(`dead link in ${f}: ${target}`)
      }
    }
  }
  if (seen < 100) bad(`only ${seen} links seen`)
  console.log(`${all.length} files, ${seen} relative links`)
}

function runs() {
  // Each import and each plugin-root path of a runtime file is in the build.
  let imports = 0, paths = 0
  for (const f of walk(build).filter(f => /\.(mjs|js|sh|py|json|md)$/.test(f))) {
    const text = read(build, f).toString()
    if (/\.m?js$/.test(f)) {
      for (const [, to] of text.matchAll(/(?:\bfrom\s+|\bimport\s*\(?\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) {
        imports++
        if (!existsSync(join(build, dirname(f), to))) bad(`dead import in ${f}: ${to}`)
      }
    }
    for (const [, raw] of text.matchAll(/\$\{?CLAUDE_PLUGIN_ROOT\}?\/([^\s"'`)\\|,;:*]*)/g)) {
      if (placeholder(raw)) continue
      paths++
      if (!existsSync(join(build, raw.replace(/\.$/, '')))) bad(`dead plugin path in ${f}: ${raw}`)
    }
  }
  if (imports < 5 || paths < 100) bad(`only ${imports} imports and ${paths} plugin paths seen`)

  // Each side gets the same new project, home and environment, so only the plugin root differs.
  const proj = join(T, 'run/proj'), home = join(T, 'run/home'), tmp = join(T, 'run/tmp')
  function run(root, command, input) {
    rmSync(join(T, 'run'), { recursive: true, force: true })
    for (const d of [home, tmp]) mkdirSync(d, { recursive: true })
    cpSync(join(T, 'proj'), proj, { recursive: true })
    const r = spawnSync('bash', ['-c', command], {
      cwd: proj, input, encoding: 'utf8', timeout: 60000,
      env: { PATH: process.env.PATH, HOME: home, TMPDIR: tmp, CLAUDE_PLUGIN_ROOT: root, CLAUDE_PROJECT_DIR: proj },
    })
    // The plugin root, a process id and the clock differ between two good runs.
    const clean = s => s.replaceAll(root, '<root>').replace(/\(node:\d+\)/g, '(node)')
      .replace(/\b\d{8}T\d{6}Z|\b\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z/g, '<time>')
    return { code: r.status ?? r.signal, text: clean(r.stdout) + clean(r.stderr) }
  }
  function same(name, command, input, token = '') {
    const a = run(src, command, input), b = run(build, command, input)
    if (a.code === 126 || a.code === 127 || typeof a.code !== 'number') bad(`${name}: the source gives exit ${a.code}: ${a.text}`)
    if (!a.text.includes(token)) bad(`${name}: the source does not print "${token}": ${a.text.slice(0, 2000)}`)
    if (a.code !== b.code || a.text !== b.text) bad(`${name}: source exit ${a.code}, build exit ${b.code}\n--- source\n${a.text.slice(0, 2000)}\n--- build\n${b.text.slice(0, 2000)}`)
    return a.text
  }

  // Hooks: each command, once as the main session and once as an auditor.
  const TOOLS = {
    Write: { file_path: join(proj, 'note.md'), content: '# A note\n\nThis is very unique.\n' }, Bash: { command: 'git push' },
    Read: { file_path: join(proj, 'note.md') }, StructuredOutput: { verdict: 'approve' }, mcp: { query: 'zebra' },
  }
  let printed = '', hooks = 0
  for (const [event, groups] of Object.entries(JSON.parse(read(build, 'hooks/hooks.json')).hooks)) {
    for (const { matcher = '', hooks: list } of groups) {
      const tool = Object.keys(TOOLS).find(t => matcher.includes(t))
      for (const { command } of list) {
        for (const agent of [undefined, 'work-audit-refine:war-auditor']) {
          hooks++
          printed += same(`hook ${event} ${matcher} ${command}`, command, JSON.stringify({
            hook_event_name: event, session_id: 's1', cwd: proj, source: 'resume', prompt: 'why does this fail?', last_assistant_message: 'It works.',
            tool_name: tool === 'mcp' ? 'mcp__other__tool' : tool, tool_input: TOOLS[tool], tool_response: {}, ...(agent && { agent_type: agent, agent_id: 'a1' }),
          }))
        }
      }
    }
  }
  if (hooks < 30) bad(`only ${hooks} hook runs`)
  for (const token of ['REPLY STANDARD', 'SEAT EDITION', 'DENIED']) if (!printed.includes(token)) bad(`no hook prints "${token}"`)

  // The main command-line tools: [path under skills/, arguments, a text that the source prints, input].
  const CLI = [
    ['_shared/war-memory.mjs', 'query zebra --repo lessons', 'zebra-lesson'],
    ['_shared/war-memory.mjs', 'lint lessons', 'clean'],
    ['_shared/war-memory.mjs', 'render-index --local mem --repo lessons && cat mem/MEMORY.md', 'zebra-lesson'],
    ['_shared/gh-preflight.sh', 'someone', 'gh-preflight'],
    ['lessons-learned/assets/seed-pack.mjs', 'verify "$CLAUDE_PLUGIN_ROOT/docs/seed"', 'seed'],
    ['lessons-learned/assets/safe-swap.sh', 'stage mem && ls mem.staging', 'zebra-lesson'],
    ['red-team/assets/red-team-gate.mjs', '--stdin', '{', '[]'],
    ['red-team/assets/assert-no-repo-escape.sh', '--snapshot', ''],
    ['snipe/assets/snipe-args.mjs', 'main..task', '{'],
    ['zero-in/assets/zero-in-args.mjs', '', 'roundCap', 'make it fast'],
    ['war-campaign/assets/campaign-ledger.mjs', 'init plan.md', '"created"'],
    ['war-campaign/assets/snap-shared-docs.sh', '', 'usage'],
    ['war-strategy/assets/plan-literal-lint.mjs', 'plan.md', 'plan.md'],
    ['war/assets/war-config.mjs', '--preset balanced --fill-defaults', 'roundLimit'],
    ['war/assets/war-config.mjs', "--resolve-gate 'node --test x'", '.test.sh'],
    ['war/assets/stage-workflow.mjs', '"$CLAUDE_PLUGIN_ROOT/skills/war/assets/workflow-template.js" staged plan 1 && cat staged/* | cksum', 'staged'],
    ['war/assets/assert-args-complete.mjs', '-', 'assert-args-complete', '{}'],
    ['war/assets/steer.mjs', 'status', ''],
    ['war/assets/flame.mjs', '', 'usage'],
    ['war/assets/target-artifacts.mjs', 'plan.md', ''],
    ['war/assets/new-run-id.mjs', '| wc -c', '37'],
    ['war/assets/repo-gate.mjs', '| grep "^Gate workers"', 'Gate workers'],
    ['war/assets/assert-test-in-diff.sh', 'main task', ''],
    ['war/assets/assert-packaging-in-diff.sh', 'main task', ''],
    ['war/assets/assert-no-submodule-mutation.sh', 'main task', ''],
    ['war/assets/assert-budget-raise-cited.sh', 'main task', ''],
    ['war/assets/assert-guard-specificity-in-diff.sh', 'main task', ''],
    ['war/assets/assert-done-when.sh', '. --cmd-file done.txt', ''],
    ['war/assets/assert-issues-filed.sh', '', 'usage'],
    ['war/assets/gate-pin-status.sh', 'main task', ''],
    ['war/assets/task-integrated.sh', 'task main main', ''],
    ['war/assets/provision-worktrees.sh', '', 'provision-worktrees'],
  ]
  for (const [tool, args, token, input = ''] of CLI) {
    same(`${tool} ${args}`, `${tool.endsWith('.sh') ? 'bash' : 'node'} "$CLAUDE_PLUGIN_ROOT/skills/${tool}" ${args}`, input, token)
  }

  // The MCP server, started as the manifest says.
  const { command, args } = JSON.parse(read(build, '.claude-plugin/plugin.json')).mcpServers['war-memory']
  const calls = [
    ['initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 't', version: '1' } }, 'serverInfo'],
    ['tools/list', {}, 'memory_query'],
    ['tools/call', { name: 'memory_query', arguments: { query: 'zebra', repo: join(proj, 'lessons') } }, 'zebra-lesson'],
  ]
  const input = calls.map(([method, params], i) => JSON.stringify({ jsonrpc: '2.0', id: i + 1, method, params }) + '\n').join('')
  const replies = same('the MCP server', [command, ...args.map(a => `"${a}"`)].join(' '), input).trim().split('\n')
  calls.forEach(([method, , token], i) => {
    if (!replies.some(r => r.includes(`"id":${i + 1}`) && r.includes('"result"') && r.includes(token))) bad(`${method}: no "${token}" in the reply`)
  })
  console.log(`${imports} imports, ${paths} plugin paths, ${hooks} hook runs, ${CLI.length} tool runs`)
}

;({ files, links, runs })[check]()
problems.forEach(p => console.log(p))
process.exit(problems.length ? 1 : 0)
JUDGE

SHA="$(git rev-parse HEAD)"
judge() { node "$T/judge.mjs" "$T" "$SHA" "$@"; }
git ls-tree -r -z HEAD >"$T/tree"
mkdir "$T/src" "$T/home" "$T/bin"
git archive HEAD | tar -xf - -C "$T/src"
# The real node comes first on PATH: a version-manager wrapper needs the real HOME.
ln -s "$(node -p process.execPath)" "$T/bin/node"
export PATH="$T/bin:$PATH"

row 'DB1: the build of this repository completes' node "$TOOL" build "$T/build"
# mutant <name>: a new copy of the build, to break in one place
mutant() { rm -rf "$T/mutant"; cp -Rp "$T/build" "$T/mutant"; }

# --- DB1: files, modes and bytes ---
row 'DB1: each runtime file is there with its mode and bytes, and nothing else' judge files "$T/build"
mutant; printf 'x' >>"$T/mutant/hooks/hooks.json"
red 'DB1: one changed byte fails' 'wrong bytes: hooks/hooks.json' judge files "$T/mutant"
mutant; printf 'x' >>"$T/mutant/README.md"
red 'DB1: one changed byte in a Markdown file fails' 'wrong text: README.md' judge files "$T/mutant"
mutant; chmod -x "$T/mutant/hooks/validate-auditor-git.sh"
red 'DB1: a lost file mode fails' 'wrong mode: hooks/validate-auditor-git.sh' judge files "$T/mutant"
mutant; : >"$T/mutant/hooks/new.test.sh"
red 'DB1: an extra file fails' 'extra file: hooks/new.test.sh' judge files "$T/mutant"
mutant; rm "$T/mutant/skills/war/assets/assert-test-in-diff.sh"
red 'DB1: a missing runtime file fails' 'no file: skills/war/assets/assert-test-in-diff.sh' judge files "$T/mutant"
mutant
node -e 'const fs = require("fs"), [f, sha] = process.argv.slice(1), t = fs.readFileSync(f, "utf8")
fs.writeFileSync(f, t.replace("](GLOSSARY.md)", `](https://github.com/Ljferrer/WorkAuditRefine/blob/${sha}/GLOSSARY.md)`))' "$T/mutant/README.md" "$SHA"
red 'DB1: a changed link to a file that is in the build fails' 'wrong link change in README.md' judge files "$T/mutant"
red 'DB1: a build does not write into a folder with files' 'is not empty' node "$TOOL" build "$T/build"

# --- DB2: count and links ---
row 'DB2: at most 512 files, and no relative link to a missing file' judge links "$T/build"
mutant; printf '\n[x](no-such-file.md)\n' >>"$T/mutant/README.md"
red 'DB2: a dead link in the build fails' 'dead link in README.md' judge links "$T/mutant"

# A small repository drives the other cases of the script.
export GIT_CONFIG_NOSYSTEM=1
F="$T/repo"
mkdir -p "$F/.claude-plugin" "$F/hooks" "$F/docs/plans" "$F/docs/adr"
git init -q "$F"
git -C "$F" config user.useConfigOnly true
commit() { HOME="$T/home" git -C "$F" add -Af . && HOME="$T/home" git -C "$F" -c user.name=t -c user.email=t@example.com commit -q --allow-empty -m x; }
version() { printf '{"name":"x","version":"%s","repository":"https://example.com/r"}\n' "$1" >"$F/.claude-plugin/plugin.json"; }
build() { rm -rf "$T/out"; (cd "$F" && HOME="$T/home" node "$TOOL" build "$T/out"); }
version 0.9.0
printf 'b.sh\n' >"$F/hooks/.gitignore"
printf '#!/bin/sh\n' >"$F/hooks/b.sh"; chmod +x "$F/hooks/b.sh"
printf 'p\n' >"$F/docs/plans/p.md"
printf 'a\n' >"$F/docs/adr/a.md"
cat >"$F/README.md" <<'EOF'
[out](docs/plans/p.md#part) and [`code`](docs/plans/) and [in](docs/adr/a.md) and [dir](docs/adr)
[root](${CLAUDE_PLUGIN_ROOT}/hooks/b.sh) [web](https://example.com/x) [here](#part) [e1](docs/….md) [e2](docs/<file>.md)
`[span](docs/plans/p.md)` ``a ` [b](gone.md)``
[r]: docs/plans/p.md
<a href="docs/plans/p.md">h</a> <img src="docs/plans/p.md">
````text
[fence](docs/plans/p.md)
```
[fence](gone.md)
````

one ` tick

[p](docs/plans/p.md) and one ` tick
[^n]: gone.md
~~~
[fence](gone.md)
~~~

> ~~~
> [fence](gone.md)
> ~~~

~~~
~~~ x
[fence](gone.md)
~~~

[pr](//example.com/x)

\` [q](docs/plans/p.md) \`

``x` [b](gone.md) `

`x`` [b](gone.md) `

```x```
[s](docs/plans/p.md)

   [i]: docs/plans/p.md

`wrapped
[b](gone.md)`

~~~
```
[fence](gone.md)
~~~

    [j]: gone.md

[a] and [b]: gone.md

[up](HTTPS://example.com/x) <a xhref="gone.md">h</a>

~~x
``x
[u](docs/plans/p.md)

  ```

  [fence](gone.md)
  ```

[]: gone.md

[sc](a1+b.c-d:x)

[an](docs//x:y/../plans/p.md)
[rs](/docs/plans/p.md)
[d](1:y/../docs/plans/p.md)
[o](c:x)
[rn](${CLAUDE_PLUGIN_ROOT}/hooks/./b.sh)
EOF
# printf keeps the tabs and the trailing blanks that an editor can change.
printf '\n[k]:\t docs/plans/p.md\n' >>"$F/README.md"
printf '\n~~~\n~~~~ \n\none \140 tick\n \t\n[t](docs/plans/p.md) and one \140 tick\n' >>"$F/README.md"
commit
FSHA="$(git -C "$F" rev-parse HEAD)"
sed -e "s|(docs/plans/p.md#part)|(https://example.com/r/blob/$FSHA/docs/plans/p.md#part)|" \
    -e "s|(docs/plans/)|(https://example.com/r/tree/$FSHA/docs/plans)|" \
    -e "s|^\[r\]: docs/plans/p.md|[r]: https://example.com/r/blob/$FSHA/docs/plans/p.md|" \
    -e "s|^\[p\](docs/plans/p.md)|[p](https://example.com/r/blob/$FSHA/docs/plans/p.md)|" \
    -e "s|\[q\](docs/plans/p.md)|[q](https://example.com/r/blob/$FSHA/docs/plans/p.md)|" \
    -e "s|^\[s\](docs/plans/p.md)|[s](https://example.com/r/blob/$FSHA/docs/plans/p.md)|" \
    -e "s|^\[t\](docs/plans/p.md)|[t](https://example.com/r/blob/$FSHA/docs/plans/p.md)|" \
    -e "s|^\[u\](docs/plans/p.md)|[u](https://example.com/r/blob/$FSHA/docs/plans/p.md)|" \
    -e "s|^\(\[k\]:[[:blank:]]*\)docs/plans/p.md|\1https://example.com/r/blob/$FSHA/docs/plans/p.md|" \
    -e "s|^   \[i\]: docs/plans/p.md|   [i]: https://example.com/r/blob/$FSHA/docs/plans/p.md|" \
    -e "s|^\[an\](docs//x:y/\.\./plans/p.md)|[an](https://example.com/r/blob/$FSHA/docs/plans/p.md)|" \
    -e "s|^\[rs\](/docs/plans/p.md)|[rs](https://example.com/r/blob/$FSHA/docs/plans/p.md)|" \
    -e "s|^\[d\](1:y/\.\./docs/plans/p.md)|[d](https://example.com/r/blob/$FSHA/docs/plans/p.md)|" \
    -e "s|=\"docs/plans/p.md\"|=\"https://example.com/r/blob/$FSHA/docs/plans/p.md\"|g" "$F/README.md" >"$T/want.md"
row 'DB2: a build with no PRIVACY.md completes' build
row 'DB2: only the links to files outside the build change' diff "$T/want.md" "$T/out/README.md"

dead() { printf '%s\n' "$1" >"$F/docs/adr/a.md"; commit; build; }
red 'DB2: a link to a file that exists nowhere fails the build' 'docs/adr/a.md -> gone.md' dead '[x](gone.md)'
red 'DB2: a dead reference link fails the build' 'docs/adr/a.md -> gone.md' dead '[x]: gone.md'
red 'DB2: a dead HTML link fails the build' 'docs/adr/a.md -> gone.md' dead '<a href="gone.md">x</a>'
red 'DB2: a dead plugin-root link fails the build' '/hooks/gone.sh' dead '[x](${CLAUDE_PLUGIN_ROOT}/hooks/gone.sh)'
red 'DB2: a plugin-root link to a file outside the build fails the build' '/docs/plans/p.md' dead '[x](${CLAUDE_PLUGIN_ROOT}/docs/plans/p.md)'
printf 'a\n' >"$F/docs/adr/a.md"; commit; build >/dev/null
i="$(find "$T/out" -type f | wc -l)"
mkdir "$F/skills"
while [ "$i" -lt 512 ]; do i=$((i + 1)); : >"$F/skills/$i"; done
commit
row 'DB2: 512 files build' build
: >"$F/skills/513"; commit
red 'DB2: 513 files fail the build' 'the build has 513 files' build
rm -r "$F/skills"; commit
ln -s a.md "$F/docs/adr/link.md"; commit
red 'DB1: a symlink under an included folder fails the build' 'not a regular file' build
rm "$F/docs/adr/link.md"; commit
rm "$F/.claude-plugin/plugin.json"; commit
red 'DB1: a HEAD with no manifest fails the build' 'HEAD has no' build
version 0.9.0; commit

# --- DB3 to DB5: publish to a local bare remote, with a stub for claude ---
R="$T/remote.git"
git init -q --bare "$R"
cat >"$T/bin/claude" <<EOF
#!/bin/sh
printf '%s\n' "\$*" >"$T/claude.args"
exit "\$(cat "$T/claude.rc")"
EOF
printf '#!/bin/sh\nexit 1\n' >"$T/bin/gh"
chmod +x "$T/bin/claude" "$T/bin/gh"
echo 0 >"$T/claude.rc"
publish() { (cd "$F" && HOME="$T/home" node "$TOOL" publish "$T/out" "$R"); }
release() { version "$1" && commit && build && publish; }
refs() { git -C "$R" for-each-ref; }
tip() { git -C "$R" rev-parse "${1:-directory}"; }
commits() { git -C "$R" rev-list --count directory; }
is() { [ "$1" = "$2" ] || { printf 'got: %s\nwant: %s\n' "$1" "$2"; return 1; }; }
same_tree() { # the tip holds each file of the build with its mode, one ignored file included
  rm -rf "$T/tip" && mkdir "$T/tip" && git -C "$R" archive directory | tar -xf - -C "$T/tip" &&
    diff -r "$T/out" "$T/tip" && [ -x "$T/tip/hooks/b.sh" ]
}

row 'DB3: the first publish completes' release 0.9.0
row 'DB3: it makes the absent branch with one root commit' is "$(commits)" 1
row 'DB3: the branch holds the build' same_tree
row 'DB3: the strict directory check runs on the build' is "$(cat "$T/claude.args")" "plugin validate $T/out --profile directory --strict"
first="$(tip)"
# A runner has a fresh checkout without the old tip, so the next publish must fetch it.
git -C "$F" prune --expire=now
gone() { ! git -C "$F" cat-file -e "$first" 2>/dev/null; }
row 'DB3: the checkout does not hold the old tip' gone
row 'DB3: 0.10.0 is above 0.9.0' release 0.10.0
row 'DB3: it adds one commit on the old tip' is "$(commits) $(tip directory^)" "2 $first"
row 'DB3: the branch holds the new build' same_tree

before="$(refs)"
row 'DB4: an equal version exits 0' release 0.10.0
row 'DB4: an equal version adds no commit' is "$(refs)" "$before"
row 'DB4: an older version exits 0' release 0.9.9
row 'DB4: an older version adds no commit' is "$(refs)" "$before"

echo 1 >"$T/claude.rc"
red 'DB5: a failed check fails the publish' 'claude plugin validate' release 0.11.0
row 'DB5: a failed check pushes nothing' is "$(refs)" "$before"
echo 0 >"$T/claude.rc"
red 'DB5: a version that is not x.y.z fails the publish' 'no x.y.z version' release 0.11.0-rc.1
row 'DB5: a version that is not x.y.z pushes nothing' is "$(refs)" "$before"
red 'DB5: a publish with no remote prints the usage' 'usage: directory-build.mjs' node "$TOOL" publish "$T/out"
# This git adds a commit to the branch just before the push. A forced push would drop that commit.
real="$(command -v git)"; mkdir "$T/race"
cat >"$T/race/git" <<EOF
#!/bin/sh
if [ "\$1" = push ]; then
  c=\$("$real" -C "$R" -c user.name=o -c user.email=o@example.com commit-tree 'directory^{tree}' -p directory -m race) && "$real" -C "$R" update-ref refs/heads/directory "\$c"
fi
exec "$real" "\$@"
EOF
chmod +x "$T/race/git"
version 0.12.0; commit; build >/dev/null
raced() { (cd "$F" && PATH="$T/race:$PATH" HOME="$T/home" node "$TOOL" publish "$T/out" "$R"); }
red 'DB5: a branch that moved refuses the push' 'git push' raced
row 'DB5: the other commit stays at the tip' is "$(git -C "$R" log -1 --format=%s directory)" race

# --- DB6: the build works like the source ---
P="$T/proj"
mkdir -p "$P/lessons" "$P/mem"
cat >"$P/lessons/zebra-lesson.md" <<'EOF'
---
name: zebra-lesson
description: A zebra has stripes
metadata:
  type: project
  provenance: code-verified
  keywords: [zebra]
---
A zebra has stripes.
EOF
cp "$P/lessons/zebra-lesson.md" "$P/mem/"
printf '# Memory\n' >"$P/mem/MEMORY.md"
printf '# A plan\n\n### Task 1.1: x\n- Files: `a.test.sh`\n- Gate: run lines 10-20\n' >"$P/plan.md"
printf '# A note\n\nThis is very unique.\n' >"$P/note.md"
printf 'true\n' >"$P/done.txt"
git init -q "$P"
git -C "$P" symbolic-ref HEAD refs/heads/main
git -C "$P" config user.name t
git -C "$P" config user.email t@example.com
git -C "$P" add -A && git -C "$P" commit -qm base
git -C "$P" checkout -qb task
printf 'true\n' >"$P/a.test.sh"
git -C "$P" add -A && git -C "$P" commit -qm task
git -C "$P" checkout -q main

mutant
row 'DB6: hooks, tools and the MCP server give the results of the source' judge runs "$T/mutant"
mutant; rm "$T/mutant/skills/_shared/war-memory.mjs" "$T/mutant/skills/war/references/finding-class.md"
red 'DB6: a build without one runtime module fails' 'the MCP server: source exit' judge runs "$T/mutant"
cp "$T/log" "$T/db6.log"
row 'DB6: the missing module is a dead import' grep -q 'dead import in .*war-memory\.mjs' "$T/db6.log"
row 'DB6: the missing reference is a dead plugin path' grep -q 'dead plugin path in .*finding-class\.md' "$T/db6.log"

if [ "$fails" -gt 0 ]; then printf '%d of %d rows failed\n' "$fails" "$n"; exit 1; fi
printf '%d rows passed\n' "$n"
