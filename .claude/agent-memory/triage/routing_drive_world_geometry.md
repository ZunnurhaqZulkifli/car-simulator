---
name: routing-drive-world-geometry
description: Routing lesson for drive.html world geometry the player must drive (ramps, U-turns, multi-level decks)
metadata:
  type: feedback
---

drive.html world geometry the player must drive (ramps, U-turns, multi-level decks) → deep built it; verifier FAIL on drivability (U-turn with the longest car); escalate fixed it by sizing from the steering model (2R + car width vs aisle) and proving it with a headless round-trip drive of the longest car

**Why:** build/deep first pass looked right but was not drivable by the longest car.
**How to apply:** route such tasks deep with the checks including a drive test, not just review.
