# @nomark-ai/engine

## 0.3.0

### Patch Changes

- `nomark --version` prints the package version. It printed a hard-coded 0.1.0.

### Minor Changes

- 424beb6: Move to zod 4 (^4.6.6) to clear GHSA-mrhx-c7xc-m3w5, which has no zod 3 patch.
  The engine's exported schemas are now zod 4 types, so consumers on zod 3 must
  upgrade. Validation is stricter in a few places and never looser: `.int()`
  fields reject integers beyond ±(2^53 − 1), `z.number()` fields reject
  ±Infinity, and record fields reject class instances. Values produced by
  `JSON.parse` are unaffected, so ledger parsing and round trips are unchanged.
  
  mcp-import keeps accepting the same agent IDs as before (`z.guid()` in place
  of the stricter zod 4 `.uuid()`). Its advertised tool schemas no longer carry
  `additionalProperties: false`, and validation error wording changes; unknown
  keys are still stripped at runtime.
