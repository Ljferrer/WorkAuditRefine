---
name: a-content-id-of-e69de29-means-the-identity-pipe-read-nothing-not-that-the-merge-is-wrong
description: "A content_id of e69de29 in a merge proof means an empty pipe, not a bad merge"
metadata:
  node_type: memory
  type: project
  keywords:
    - e69de29bb2d1d6434b8b29ae775ad8c2e48c5391
    - empty blob hash
    - content_id mismatch
    - git-confirmation unresolved
    - git-reconciled merged
    - hash-object --stdin
    - identityCmd
    - confirmMerge
  provenance: code-verified
  slug: a-content-id-of-e69de29-means-the-identity-pipe-read-nothing-not-that-the-merge-is-wrong
  phase: 2026-12-31-directory-build/phase-1 (task 1.4)
  tags:
    - engine
    - git
    - merge-confirmation
  created: 2027-01-01
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-02T03:48:02.215Z
---

# A content_id of e69de29 means the identity pipe read nothing

**Fact.** `e69de29bb2d1d6434b8b29ae775ad8c2e48c5391` is the Git hash of an empty blob.
`git hash-object --stdin` prints it and exits 0 when its input is empty.
`identityCmd` in `skills/war/assets/workflow-template.js` pipes `git diff --raw` into that command without `pipefail`.
The prompt asks the helper to treat a `fatal:` on stderr as a Git error. No engine check rejects the empty hash.
`fullSha` accepts the value, so the engine sees only a content mismatch.

**What happened.** The merge confirmation of task 1.4 returned this content_id.
The patch_id, parents, trees and trailer in the same reply were all correct.
The engine logged `git-confirmation:unresolved` and started a reconciliation.
The reconciliation computed the expected content_id, made no second merge, and logged `git-reconciled:merged`.
The cost was one more refiner dispatch and one more full gate run.

**Recurrence (phase 3, p3-latefix-1).** The same hash came back for a fast-forwarded late fix with a correct patch_id.
The reconciliation again logged `git-reconciled:merged`, at the cost of one more dispatch and one more full gate.
So it is not limited to merge commits or to one task.

**Rule.** If a proof holds this hash and the patch_id is not empty, suspect the relay before the merge.
Read the next `git-reconciled` row before you repair anything by hand.
The result is fail-safe: a wrong hash costs a retry and never confirms a merge.

**Not established.** The audit log does not show why the pipe was empty.
Two hypotheses fit: the left side failed and the helper ignored its stderr, or the helper passed the same commit as both revisions.

**Possible fix.** Reject the empty-blob hash as a Git error when patch_id is not empty, then repeat only the read-only confirmation.

**Locate.** See `identityCmd`, `identityFatal` and `confirmMerge` in `skills/war/assets/workflow-template.js` (verify still present before acting, read at landed tip 26c183e2).

Related: [[a-git-accepts-check-over-a-pipe-row-needs-pipefail-or-it-checks-only-the-right-side]].
