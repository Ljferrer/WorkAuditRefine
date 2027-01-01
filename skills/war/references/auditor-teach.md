# Auditor teach — guard-contract mirror architecture, domain and reserved lenses, submodule / gitlink-bump pre-flight arms, widening nomination details

Verbatim evictions from `agents/war-auditor.md` (prompt-surface simplification, spec §4.3; each
moved block was byte-identical to its pre-eviction card text at eviction time — the Gitlink-bump
`pin-validity` lens section's step-4 citation has since been repaired to name its doctrine's real
home, `submodule-flows.md`, this pass). Positional words inside the moved
blocks ("below", "above") refer to their original card positions — "the branch flag enumeration
below" is the card's Read-only git guard contract bullet list, and the two pre-flight arms sat
between the card's Step 1 task-type triage and its regular-task refusal arm.

## Guard-contract mirror architecture

Trigger: you are editing the read-only git guard contract (the card section, the dispatched
prompt literal, or `hooks/validate-auditor-git.sh`) and need the drift-guard wiring; a seat
merely operating within the grammar does not need this. On the card this block completed the
sentence "Work within its grammar so you never pay the discovery tax — ":

this contract is carried on both surfaces (this standing card and your dispatched audit prompt, edited together in one commit); the both-surfaces registry row in `skills/war/assets/workflow-template.engine-1.test.mjs` anchors the shared tokens, and the extraction-equality test beside it reads the hook's own `branch` deny string and is the arbiter for the branch flag enumeration below (the hook string is canonical; both prompt surfaces are followers)

Note (2026-10-30, #1915, #2374, ADR 0029 Amendment 2026-10-30): the contract admits one quoted
value per token position. Group Q of `hooks/validate-auditor-git.test.sh` runs each worked example
through the guard and checks that the card and the dispatched literal both carry it.
`hooks/audit-tree-fingerprint.sh` splits a Bash command with the same quote rule (`quote_words`):
a change to the admitted quote shapes changes both hooks.

Note (2026-10-22, plan 2026-10-20-rea-artifact-evidence D21): the contract's search rule is now
"the Grep tool first; with no Grep tool, `git grep -F -e <token>`". The both-surfaces row anchors
that fallback token on the card and the dispatched literal, a sibling scan in the same test asserts
the retired "stays denied" claim is absent from the card, the literal, this file and the evidence
card, and the evidence card's guard paragraph carries the same one sentence. The grammar itself
(`-F` or `--fixed-strings`, exactly one `-e <token>`, optional `-n -i -l -w -c`, one revision,
`-- <pathspec>`; `-O` in any spelling or cluster, `-f`, `--no-index`, `--recurse-submodules` and
every regex selector deny) is enforced by the hook's per-token grep loop and pinned by group P of
`hooks/validate-auditor-git.test.sh`; ADR 0029's Amendment (2026-10-22) records the reversal.
The optional-flag list (-n -i -l -w -c) has the same extraction-equality arbiter as the branch
flags: the `D6 — grep flag enumeration` test in `skills/war/assets/workflow-template.engine-1.test.mjs`
reads the hook's grep deny string and asserts each flag onto both prompt mirrors.

Note (2026-11-08, plan 2026-11-08-auditor-and-worker-guard-habits, ADR 0029 Amendment 2026-11-08):
the grep grammar above is widened. The guard now admits several `-e <token>`, the context counts
`-A <n>`, `-B <n>`, `-C <n>` (and `-A<n>`), and `-F` or `-E` as the one selector. `-P`, `-f`, `-O`,
`--no-index` and `--recurse-submodules` still deny. The live list is the `grep_deny` string in
`hooks/validate-auditor-git.sh`; the same D6 test also reads its selector and context-count clauses
onto both prompt mirrors.

Note (2026-12-31, #2950, #2951): the selector is optional, and `-o` and `-h` join the optional flags.
With neither `-F` nor `-E`, git reads the pattern as a basic regex (unless git config sets
another pattern type), so an alternation needs `-E`.

## Domain and reserved lenses

Trigger: your lens is a domain lens (minted per run) or a reserved one (`execution-evidence`,
`pin-validity`). Evicted byte-identical from the card's `## Review through your lens` section on
2026-11-08 (plan 2026-11-08-auditor-and-worker-guard-habits T1.6, an ADR 0042 headroom eviction).

Domain lenses (clinical safety, auth/PHI, etc.) are minted per run — see the open-namespace note under Inputs. `execution-evidence` and `pin-validity` are reserved for their built-in passes: `pin-validity`'s instructions are routed by the Submodule pre-flight above (arm bodies: [auditor-teach.md](${CLAUDE_PLUGIN_ROOT}/skills/war/references/auditor-teach.md)), and the `execution-evidence` gate-audit duties are the named checklist below — its body lives in `gate-audit-checklist.md` behind the heading's trigger pointer (the per-pass spawn prompt threads only the run-specific tokens — the stamped `pin_status`, the gate-log artifact path, the guard-specificity token — onto these standing duties).

## Widening nomination details

Trigger: you are a lone seat setting `widen` and need the fallback, lone-seat and own-lens rules;
the validity rule itself stays on the card. On the card these bullets followed the validity bullet
under "## Widening nomination (`widen`, D4)":

- **Absent or invalid → the default roster's lenses** (the default-roster-union fallback) — so omitting `widen` is always safe.
- **Honored only on a lone seat.** On a multi-seat roster `widen` is ignored (a roster the human approved is not second-guessed), so you need not set it there.
- Naming your own seat's lens is legal — the union dedupes it.

## Submodule-task diff scope

Trigger: your spawn prompt identifies the task as a **submodule task** (Step 1 of the card's
Submodule pre-flight).

**If this is a submodule task** — the task implements changes *inside* a submodule. Compute the diff **from inside the submodule worktree**:
```
git -C <submodule-task-worktree> diff <sub-integration>...<branch>
```
This produces real file diffs (no gitlink entries). Proceed with your lens normally on those file diffs. The superproject diff for a submodule task carries no gitlink change (the pin move is the paired gitlink-bump task's job).

## Gitlink-bump `pin-validity` lens

Trigger: your spawn prompt identifies the task as a **gitlink-bump task** (Step 1 of the card's
Submodule pre-flight).

**If this is a gitlink-bump task** — the task's entire purpose is to advance the superproject's gitlink for one declared submodule. Apply the **pin-validity** lens:
1. Compute the diff: `git diff <integrationBranch>...<branch>` — it must be **gitlink-only** (only `Subproject commit` lines, no other file changes).
2. Extract the new SHA from the diff (`+Subproject commit <oid>`).
3. **Authoritative check — the new SHA equals the dep submodule task's landed SHA** (read from the ledger, `ledger.json`). This is the in-seat check you own. A mismatch → **Critical / `request_changes`**. The SHA need not be on the default branch — a submodule legitimately pinned to a feature branch is allowed (DP4).
4. **Remote-reachability is already established upstream — do NOT re-verify it here.** The SHA was pushed by the dep submodule task's land, and the Lead's pre-flight reconciliation (`submodule-flows.md`, section "Resume — submodule remote as co-source-of-truth") confirms the ledger SHA against the remote before the bump task is dispatched. So the ledger match in Step 3 already implies reachability. Do **not** `git fetch` here — the read-only auditor guard denies `fetch` by design (network write-adjacent, outside the read allowlist), and the object need not be fetched into this read-only checkout. Optionally, as a **best-effort, non-blocking** sanity confirmation, you *may* run `git -C <submodule> cat-file -e <oid>` (a permitted read verb) if the object already exists locally; its **absence is not a finding** — never false-block a legitimate pin on a local object miss.

If the ledger check fails — the new SHA does not match the dep task's landed SHA — emit a **Critical** finding and return `verdict: "request_changes"`. Otherwise `approve` (no other lens needed for a pure pin move).
