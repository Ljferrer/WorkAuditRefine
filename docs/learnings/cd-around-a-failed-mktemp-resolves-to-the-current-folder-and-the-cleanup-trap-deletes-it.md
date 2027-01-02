---
name: cd-around-a-failed-mktemp-resolves-to-the-current-folder-and-the-cleanup-trap-deletes-it
description: Nesting mktemp -d inside cd can point a cleanup rm -rf at the repository. Check it first
metadata:
  node_type: memory
  type: project
  keywords:
    - mktemp
    - rm -rf
    - trap EXIT
    - cd empty string
    - pwd -P
    - temporary folder
    - test suite deletes checkout
    - data loss
  provenance: agent-unverified
  slug: cd-around-a-failed-mktemp-resolves-to-the-current-folder-and-the-cleanup-trap-deletes-it
  phase: 2026-12-31-directory-build/phase-2 (task 2.1)
  tags:
    - shell
    - tests
    - safety
  created: 2027-01-01
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-02T01:12:21.209Z
---

**Pattern.** A suite changes to the repository root. Then it runs `T="$(cd "$(mktemp -d)" && pwd -P)"` and sets `trap 'rm -rf "$T"' EXIT`.
If `mktemp -d` fails, it prints nothing, and the inner command becomes `cd ""`.
In bash, `cd ""` exits 0 and stays in the current folder. `T` is then the repository root, and the trap deletes the checkout.
`set -u` does not help, because `T` is set.

**Why the plain form is safer.** `T="$(mktemp -d)"` alone fails to an empty string, and `rm -rf ""` deletes nothing. The `cd ... && pwd -P` wrap turns the failure into a real path.

**Rule.** Use two steps, both before the trap:

```bash
T="$(mktemp -d)" && [ -n "$T" ] && [ -d "$T" ] || { echo '<suite>: mktemp failed' >&2; exit 1; }
T="$(cd "$T" && pwd -P)" && [ -n "$T" ] || exit 1
trap 'rm -rf "$T"' EXIT
```

**How to test it.** Copy the suite's own text, up to its trap line, into a scratch folder that stands for the repository. Run the copy with a stub `mktemp` first on PATH. Assert exit 1 and that a canary file is still there. Cover each case: fails, prints nothing, prints an absent path, prints a folder but fails.
The guard and its `T:` rows are in `.github/directory-build.test.sh`. Verify still present before acting.

**Evidence.** Audit finding resolved in a fix round before land, so this is a pattern and not a live instance. Two seats missed the error path in round 0, and a third seat found it. All seats judged the `cd ""` behavior from reading. None ran it, so the cause stays `agent-unverified`.

Related: [[failed-cd-in-a-compound-command-runs-the-rest-in-the-main-checkout]], [[a-lexical-prefix-check-before-rm-rf-follows-a-planted-parent-symlink]].
