---
name: the-directory-build-suite-reads-head-and-makes-the-gate-red-for-changes-far-from-it
description: "The directory-build suite tests HEAD, and a dead link or new root folder can break it"
metadata:
  node_type: memory
  type: project
  keywords:
    - directory build
    - plugin directory
    - directory-build.mjs
    - INCLUDE list
    - 512 files
    - dead link
    - slim copy
    - uncommitted change
    - repo gate red
  provenance: code-verified
  slug: the-directory-build-suite-reads-head-and-makes-the-gate-red-for-changes-far-from-it
  phase: 2026-12-31-directory-build/phase-2 (task 2.1)
  tags:
    - gate
    - release
    - build
  created: 2027-01-01
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-02T03:48:04.848Z
---

`.github/directory-build.test.sh` runs in the repository gate. It builds the slim plugin copy and compares it with the source.

- **It reads HEAD, not the working tree.** Commit before you run it. An uncommitted fix to a shipped file does not change the result. The build script itself runs from the working tree.
- **A dead link in a shipped Markdown file fails the build.** This covers `skills/`, `agents/`, `hooks/`, `docs/adr/`, `docs/seed/` and the root documents. A relative link to a tracked file outside the build becomes a GitHub link. A `${CLAUDE_PLUGIN_ROOT}` link to such a file fails, because an installed plugin does not have it.
- **The included paths are a fixed list.** A new top-level runtime folder is not shipped until you add it in two places: `INCLUDE` in `.github/directory-build.mjs`, and `roots` in the judge's `files()` in the suite. The two share no code on purpose. If both miss the folder, the DB1 rows stay green. Only a literal plugin-root path to it, or a changed run result, can make DB6 red.
- **The build has a limit of 512 files** (`MAX_FILES`). A tracked symlink in an included folder is refused.
- **DB6 compares hook and tool output from the source and from the build.** It masks only the plugin root, the Node process id and timestamps. Other output that varies between runs, such as a random id, makes it red. Mask it in `clean`, or do not print it.
- **Some link-rewrite rules have no fixture input.** No line of the fixture `README.md` has a `//host` link, a quoted fence (`> ~~~`), an escaped backtick, or a fence line with trailing text inside a fence. If you change `CODE_OR_LINK` or `mapLinks`, add the input first, because the DB2 rows stay green without it. The phase 3 polish that added other inputs was discarded (see [[repo-gate-termination-test-can-red-once-on-a-killgroup-eperm-under-full-gate-load]]). Read at landed tip `a80e6033`.

Found at landed tip `91440e49` in the run's `_refinery` worktree. Verify still present before acting.
