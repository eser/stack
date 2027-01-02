---
id: TASK-460
title: Expose durable atomic writes and guarded reads
status: Done
assignee: []
created_date: '2027-01-02T13:04:36Z'
updated_date: '2027-01-02T13:21:48Z'
labels:
  - infrastructure
  - fsfx
  - P1
milestone: m-13
dependencies: []
priority: medium
ordinal: 463000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Provide filesystem operations with explicit platform adapters and documented durability semantics.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Cover regular files, maximum size, file identity, permissions and symlink handling with platform-specific tests.
- [x] #2 Test temporary-file cleanup, flush and rename failures, existing file preservation and sensitive buffer cleanup.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added fsfx.ReadGuarded and WriteAtomic. Reads require trusted parent directories. Unix syncs the directory after rename. Windows uses os.Rename and provides no directory durability guarantee. Tested on macOS and cross-compiled for Windows.
<!-- SECTION:FINAL_SUMMARY:END -->
