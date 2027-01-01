# Offer the issue (friction only)

Only when the verdict is **friction found**:

1. **Draft one issue** — title + body carrying the friction rows with their evidence, the `runId`,
   and the **plugin version** (`version` from `${CLAUDE_PLUGIN_ROOT}/.claude-plugin/plugin.json`).
   Root-cause claims stay hypothesis-labeled per § 4. The issue is public, so these rules limit all
   that the title and the body take from the run:
   - The title and the body leave out the plan path, the plan, project, branch and file names of the
     user's project, and quoted text from it. Replace each one with a neutral word, for example
     "the plan" or "task 6.1".
   - Only these stay: random run ids, status words, counts, the operating system, the plugin version
     and WAR's own file names. Anything else goes or becomes a neutral word: free-text reasons, issue
     numbers, commit ids and absolute paths of the user's repository.
   - A scavenged or old run id contains the plan name, so write "a scavenged run" or "an old run".
   - If the reviewed repository is WAR's own, the names stay, because they are the evidence. It is
     WAR's own only when its `origin` remote is the target repo of step 2.
   - The local review file keeps all names.
2. **Resolve the target repo** from the installed plugin's own metadata — the `repository` slot of
   `${CLAUDE_PLUGIN_ROOT}/.claude-plugin/plugin.json`. If that slot is missing or unparseable,
   **ask the operator for a repo — never guess**.
3. **Show the drafted issue and the resolved target**, then file **only on explicit confirmation**.
   No confirmation → nothing is filed.
4. **gh-preflight before the write.** Before filing, run
   `bash "${CLAUDE_PLUGIN_ROOT}/skills/_shared/gh-preflight.sh" "<overrides.ghUser>"` (from the run
   config's `overrides.ghUser`; empty/unset ⇒ no-op exit 0).
