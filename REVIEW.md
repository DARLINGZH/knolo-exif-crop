# CropProof review log

## 2026-12-14 · Which number selected this rule?

At `dd258b4`, the planner accepted the raw orientation `6.99999999999999999` as 7 and the edge `1.0000000000000000001` as 1. Edge also accepted that fractional coordinate. In a normal report, replacing a zero difference count with `1e-400` still yielded `CONSISTENT`. All three conversions lost information before validation. The two CLIs also accepted duplicate orientation or status fields by silently retaining the last value.

The planner and report auditor now reject repeated keys, including escaped equivalents, and check original numeric tokens for exact integer values. The viewer shares the integer check. Exact forms such as `10e-1` remain valid. This works on the supplied text and cannot undo a prior conversion by another application. It does not change the five notes or the V5 pin.

Run `node --test --test-name-pattern="raw JSON" lab.test.mjs` for all five CLI regressions plus exact decimal, exponent and string controls. The optional browser test checks both typed edges and two overlapping reads completed out of order, with and without a reset. A superseded read now exits before decoding. On Windows, the six previously accepted cases were rejected after the change. The asynchronous cases preserved the newer selection or reset, and all eight synthetic JPEGs still matched System.Drawing.

Review context includes [Cutphase](https://github.com/oufei0508/cutphase/blob/83f705f9306b2d78b398a7d87db65834c1e09a20/phase.test.mjs), [Go map replay](https://github.com/zhelimeiyouren111/knolo-map-replay) and the upstream [boolean validation review](https://github.com/HiveForensics-AI/knolo-core/pull/621). The fixes and fixtures are local to CropProof, produced and tested by OpenAI Codex for DARLINGZH.

## 2026-12-14 · Can a failed export turn green?

[Challenge rules](https://github.com/HiveForensics-AI/knolo-core/issues/294) · [Maintainer clarification](https://github.com/HiveForensics-AI/knolo-core/issues/294#issuecomment-7480483243) · [Original entry](https://github.com/HiveForensics-AI/knolo-core/issues/294#issuecomment-7658340389)

The Lane 3 review covers the open pack, pin, local MCP replay, CLI verification and citations, license, AI disclosure and host behavior. Two useful questions came from reading [Paint Check](https://github.com/HiveForensics-AI/knolo-core/issues/294#issuecomment-7676732431) and [Last Transfer](https://github.com/HiveForensics-AI/knolo-core/issues/294#issuecomment-7675970316). Does the evidence apply to the selected state? What happens if a required receipt disappears?

### Reproduction and change

At local revision `a0bd95e`, export JSON from each of the three failure modes. Pass the file to `node plan.mjs`. All three yielded `PASS` and exit 0. The planner read only the nested input and silently supplied its default receipts. It discarded the original decision. This affects the CropProof handoff. Knolo verified the original retrieval correctly.

The planner now rejects reports, unexpected fields and malformed receipt maps. The dedicated audit checks local evidence, plan, counts and decision. The viewer also disables both exports while another JPEG is being read, even if a control causes a redraw.

| Saved report | Planner now | Auditor now |
|---|---|---|
| Correct rule | INVALID_INPUT | CONSISTENT |
| Search EXIF 7 | INVALID_INPUT | BLOCKED · WRONG_RULE |
| Clip to 96 bytes | INVALID_INPUT | BLOCKED · INCOMPLETE |
| Reverse rows | INVALID_INPUT | BLOCKED · WRONG_ORDER |

### Replay

Follow [setup and commands](README.md#replay-offline-after-installation). Run `npm run check` to exercise both [saved exports](examples/), a dropped rule, swapped rules, changed citation digest, inconsistent counts, edited status and wrong transform. Run `npm run demo` for fresh redacted receipts. The V5 [pin](evidence/pin.json) matches the previous local revision. These changes affect the host only.

Local verification on Windows with Node 24.16.0 covered 8 test groups, 39,200 rectangle cases and 15 verified and cited receipts. The optional Edge run tested four downloaded reports through both commands, pending-file export blocking, eight synthetic JPEG orientations and 32 buffer/mirror combinations. The Windows decoder's maximum channel difference was zero on these fixtures.

The JSON report contains no pixels. A consistent report does not authenticate a photo, its metadata or a claim about an unseen output. A user can rewrite an unsigned report consistently. Use the viewer to compare the actual image. OpenAI Codex implemented and tested this revision for DARLINGZH.
