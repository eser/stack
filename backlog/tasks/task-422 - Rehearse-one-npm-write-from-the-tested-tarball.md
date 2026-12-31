---
id: TASK-422
title: Rehearse one npm write from the tested tarball
status: Done
assignee: []
created_date: '2026-12-30T19:08:32Z'
updated_date: '2026-12-31T00:55:58Z'
labels:
  - migration
  - eser
milestone: m-10
dependencies:
  - TASK-420
  - TASK-421
documentation:
  - docs/adr/0012-single-eser-package.md
ordinal: 425000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Build a dry-run release using local registry and asset fixtures. Parallelize independent builds and reuse checked outputs. Keep production publication disabled.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 An asset failure prevents publication. A simulated retry skips matching integrity, stops on mismatch and never rebuilds the tested tarball.
- [x] #2 Record elapsed and queue times against the baseline. Verify one npm write, offline installs, updater, Homebrew and Nix compatibility.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The offline publication fixture rejects a missing or corrupt payload, performs one simulated write, skips matching integrity and rejects mismatches. v5.1.0 started the first runner after 1 second and completed in 1876 seconds. Local preflight improved from 58.808 to 41.312 seconds. Hosted elapsed and queue times remain unmeasured for this revision.

Final host preflight took 31.290 seconds with warm caches. The tarball was 1327300 bytes. Offline npx read output matched the Go command byte for byte, install wrote two selected entries and updater, Homebrew and Nix dry runs passed. Validated the 16-target manifest with synthetic payloads and real host builds. Keep criterion 2 open pending a comparable GitHub Actions release run.

The [v6.0.0 full recovery run](https://github.com/eser/stack/actions/runs/52870485707) finished in 1,304 seconds including 6 seconds to the first runner. The [v5.1.0 baseline](https://github.com/eser/stack/actions/runs/44199951059) took 1,876 seconds including 1 second in queue. The successful run took 572 seconds less (30.5%). It reused the tested tarball, so this comparison does not establish a fresh-build speedup. From the first tag run to completion, 11,171 seconds elapsed including retries and fixes. The [first attempt](https://github.com/eser/stack/actions/runs/52845961361) waited 6,381 seconds for a runner during the GitHub Actions incident. The read-only job could not see the draft. Commit 7729b6a9 moved recovery to the release notes job. The [next run](https://github.com/eser/stack/actions/runs/52865559044) needed a retry of the noskills interrupt test and produced the tested archive. npm treated the bare relative path as a GitHub repository. Commit 671af64d supplied an explicit local path. The v6.0.0 tag stayed at 3531a32e.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Verified exactly one successful npm write for eser@6.0.0 with provenance. The registry latest tag resolves to 6.0.0. The 1,317,476-byte npm pack download matched the GitHub archive byte for byte and passed SHA-512 verification. A clean offline install added one package, loaded eser/core/streams, verified 16 assets and listed 18 skills. Both external consumers, the updater rehearsal, Homebrew and Nix passed. Nix hashes landed in 7390cec8.
<!-- SECTION:FINAL_SUMMARY:END -->
