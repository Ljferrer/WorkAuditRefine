---
name: a-publish-test-that-reuses-one-checkout-cannot-red-a-missing-fetch-or-a-forced-push
description: A push test needs a pruned checkout and a racing push to prove fetch and no-force
metadata:
  node_type: memory
  type: project
  keywords:
    - git push test
    - force push
    - race
    - non-fast-forward
    - git fetch
    - git prune
    - fresh checkout
    - CI runner
    - git wrapper on PATH
  provenance: code-verified
  slug: a-publish-test-that-reuses-one-checkout-cannot-red-a-missing-fetch-or-a-forced-push
  phase: 2026-12-31-directory-build/phase-2 (task 2.1)
  tags:
    - tests
    - git
    - ci
  created: 2027-01-01
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-02T01:12:27.249Z
---

A test that publishes several times from one fixture checkout to a local bare remote hides two regressions.

**Missing fetch.** The checkout made the earlier commit, so it already holds the remote tip. If the script loses its `git fetch`, each row stays green. A CI runner has a fresh checkout without that tip, so the second release fails there.
Fix: after the first publish, run `git prune --expire=now` in the checkout. Then assert with `git cat-file -e` that the old tip is gone. The next publish must fetch. This works only when no ref in the checkout points at the commit.

**Forced push.** Each publish is a fast-forward, so an added `--force` or `+` refspec changes nothing.
Fix: put a `git` wrapper first on PATH for one run. On `push`, it adds a commit to the remote branch with `commit-tree` and `update-ref`, then runs the real git by absolute path. Assert that the publish fails and that the other commit is still the tip. This tests behavior, so it is better than a grep for `--force` in the source.

**Where.** `.github/directory-build.test.sh`: the row `DB3: the checkout does not hold the old tip`, and the `raced` function with its two DB5 rows. The code under test is `publish` in `.github/directory-build.mjs`. Found at landed tip `91440e49` in the run's `_refinery` worktree. Verify still present before acting.

Related: [[weak-test-assertion-passes-without-feature-being-exercised]].
