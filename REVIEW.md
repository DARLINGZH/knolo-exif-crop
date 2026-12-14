# CropProof review log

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
