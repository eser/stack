---
id: m-12
title: "M12 Go-first implementation consolidation"
---

## Description

Consolidate shared operations behind public Go and TypeScript ports. Preserve offline features and all public import paths, including JavaScript generators and custom adapters. Measure the proposed net reduction of 10000 JS and TS lines against f84fb491 without sacrificing behavior or adding npm dependencies.
