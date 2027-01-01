---
name: git-diff-no-index-of-an-empty-file-exits-1-with-a-header-and-no-hunk
description: git diff --no-index of /dev/null and an empty file exits 1 with no hunk
metadata:
  node_type: memory
  type: project
  keywords:
    - git diff --no-index
    - read untracked file with git
    - empty file
    - exit code 1
    - new file mode
    - no hunk
    - war-helper read
    - notes-read
  provenance: agent-unverified
  slug: git-diff-no-index-of-an-empty-file-exits-1-with-a-header-and-no-hunk
  phase: 2026-12-30-steer-a-running-phase/phase-2 task 2.1
  tags:
    - git
    - helper
    - prompts
  created: 2026-12-31
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-01T06:25:51.852Z
---

A git-only seat such as `war-helper` can read an untracked file with `git diff --no-index --unified=0 /dev/null <path>`.

- Exit code 1 is normal for that command. It means that the two sides differ, not that git failed.
- An empty file also differs from `/dev/null`. Git prints a header with a `new file mode` line, prints no `@@` line, and exits 1.
- So never tell a seat that an empty file gives no output and exit code 0. The notes-read prompt first said that, and an empty notes file is its normal first read.
- "No `@@` line" alone does not separate an empty file from an error. Look for the `new file mode` line.

**Evidence.** Audit seats stated the output from knowledge of git and could not run it. One seat reports that the fix commit body 5843abcb states the `new file mode` header. The servitor has no shell and did not run it. Run the command once before you depend on the exact output.

The prompt is in `readNotes` in `skills/war/assets/workflow-template.js`. Since phase 3, it names a `new file mode` line with no `@@` line after it (read at landed tip 53a92024).

Related: [[the-operator-notes-engine-landed-with-known-residuals]].

> archived 2027-01-01: resolved — moved to archive
