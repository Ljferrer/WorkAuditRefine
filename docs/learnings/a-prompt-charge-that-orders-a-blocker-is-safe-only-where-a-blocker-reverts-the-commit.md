---
name: a-prompt-charge-that-orders-a-blocker-is-safe-only-where-a-blocker-reverts-the-commit
description: An audit charge that orders a Major can hold the task if the audit loop gets it
metadata:
  node_type: memory
  type: project
  keywords:
    - audit charge
    - is a Major
    - never holds a phase
    - auditRound extra clause
    - hotspotAuditClause
    - capSpent
    - reuse prompt clause
    - exemption by field
  provenance: code-verified
  slug: a-prompt-charge-that-orders-a-blocker-is-safe-only-where-a-blocker-reverts-the-commit
  phase: 2026-12-30-steer-a-running-phase/phase-5 task 5.1
  tags:
    - audit
    - prompts
    - workflow-template
  created: 2027-01-01
  originSessionId: 47b94fac-63eb-48ca-9ec1-a7ed4c94c851
  modified: 2027-01-01T14:20:56.227Z
---

**Pattern.** The same charge text has a different effect at each audit site.
- At the ace re-audit a blocker reverts the commit. At the sweep panel it discards the sweep. Neither holds the task.
- In the audit loop a blocker takes a fix round. It holds the task if the round limit is spent or the blocker stays unchanged.

**What happened.** `hotspotAuditClause` in `skills/war/assets/workflow-template.js` ends with "A gain that is not larger than the spread is a Major." A fix round passed it to the audit loop also. Two seats then traced a hold that the plan forbids ("No hot spot holds a phase").
The hot spot limit (`spentHotspots`, `endHotspots`) reads only rows with a `hotspot` field. `judgeHotspots` removes that field from every lens except performance. So a Major that another lens raises because of the charge is outside the limit.
The change was reverted before land. This is a pattern, not a live defect.

**Rules.**
- Before you reuse a charge at another audit site, ask what a blocker does there.
- If a rule says that a class of finding never holds, check that no prompt orders a blocker of that class without the field that the exemption reads.
- For the audit loop, use a variant of the text that orders a Minor with disposition `note`. Keep "the output must stay the same" on every path.
- A test that matches only the heading of a charge cannot see this. Assert the sentences too.

Locate-cue (verify still present before acting): `hotspotAuditClause`, `judgeHotspots` and `endHotspots`, read at 56366fa4, which has the tree of landed tip a627ac3a. The gap that stays open is in [[the-hot-spot-engine-landed-with-known-proof-gaps]].
