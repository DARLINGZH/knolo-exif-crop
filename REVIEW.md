# CropProof review log

## 2026-12-17 · Does the verdict describe the value still being typed?

In the initial illustration, replace the left edge of 0 with 400 and keep
focus in the field. The right edge is 320. Edge still showed PASS, a JSON
trace for 0 and two enabled export controls until Enter or focus loss.
The first new browser assertion reproduced this stale verdict. The test
did not establish that a click would download an incorrect file.

The viewer now checks each input event against the existing preview.
An empty field, an inverted box or a fraction that rounds to an integer
immediately clears the old trace and disables both exports. A valid edit
updates the trace while the field has focus. Leaving the editor's text
alone during redraw also lets a user finish typing `10e-1`.

The Edge regression checks those three invalid edits, recovery to 12
and character-by-character exponent input. All passed, along with the
128 corner crops, 384 adjacent crops and eight Windows decoder comparisons.

## 2026-12-17 · Do adjacent crops leave a gap?

Two neighboring crops can look correct even when they reuse the same
row of a flat sky. The browser test now splits the preview into twelve
uneven rectangles with shared edges and one-pixel strips. It counts
visits to the source pixels using the input bounds shown by the viewer.
Every source pixel must occur exactly once. A separate comparison checks
each output channel against the browser's native JPEG decode, applying
the preview mirror to the reference coordinates.

Run `node browser.test.mjs` with Playwright and Edge installed. On Windows,
all 384 tiles passed across eight EXIF orientations, two buffer layouts
and two mirror settings. The 47 × 31 fixture gave 46,624 pixel comparisons
across 32 frames. The existing 32 PNG downloads and 128 corner crops also
passed. The Windows decoder agreed on all eight reference frames with
maximum channel difference zero. The tile checks read the output canvas
directly. They do not save 384 separate files.

`npm run check` and `npm run demo` passed locally. This extends the
browser tests only. The viewer, V5 image and 15 saved receipts are unchanged.

## 2026-12-16 · Can a larger search limit recover the missing rule?

The previous replay asked for one hit. That showed the first result but
left open whether the correct note was second. With MCP 0.2.4 and a
limit of five, each of `EXIF 6`, `EXIF 7` and `EXIF 8` returned two full
matches, rotation and preview mirror. The diagonal note was absent.
The eight tag keys and the three supporting queries each returned just
their intended note in the same five-object image.

Both `npm run check` and `npm run demo` now exercise those 14 searches.
The replay exports, redacts, verifies and cites a fresh two-hit receipt
for `EXIF 7`. The query, match mode, pin and first byte range equal the
one-hit control. When each receipt is checked against the raw query's own
expected rotation note, the control passes and the wider receipt yields
`WRONG_RULE`. Against the actual tag 7 requirement, even the one-hit
control fails. This separates the number of results from the choice of
rule. Both commands passed locally, including all 14 unit tests. The new
receipt stays in the local run directory. The 15 shipped bundles and
image pin are unchanged.

## 2026-12-16 · Check the pixels in the downloaded PNG

The browser test checked the viewer's canvas and the size of one PNG.
As a negative control, I copied the output canvas at encoding time and
flipped one bit in the red channel at (9, 11) on the copy. The viewer
still showed the correct image. The previous test passed the altered file.
This was a gap in test coverage. I found no corruption in the viewer.

The browser test now downloads a 20 × 23 crop for every combination of
eight EXIF orientations, two buffer layouts and two mirror settings.
It decodes each PNG into a fresh canvas and compares all 14,720 pixels
with the native JPEG reference, using a separate coordinate calculation
for reflection. The same negative control failed at (9, 11) on the first
download, with a red value of 178 where 50 was expected. The control
was confined to the local test session. The viewer, pack and receipts
are unchanged. Run `node browser.test.mjs` with Edge and Playwright to
check the real downloads. All 32 passed in Edge on Windows. The separate
Windows decoder matched the eight source frames with zero channel difference.
The JSON audit still reports `pixelsVerified: false`.

## 2026-12-16 · Discard interrupted crop gestures

In an offline Edge touch session, I started with the illustration's
`[0,160,320,640]` crop, dragged a new rectangle and sent a touch cancellation
before release. The viewer accepted the unfinished rectangle and enabled PNG
and report export. Repeating this with an invalid left edge of
`1.0000000000000000001` also changed the verdict from INVALID_INPUT to PASS.

The moving outline now previews the drag. Only release of the initiating
pointer applies the rectangle. Both exports stay disabled during the gesture.
Cancellation, lost capture and window focus loss discard the preview. A new
edit supersedes the drag. The image pin and receipt files are unchanged.

The Edge integration test sends touch cancellation on both starting jobs
and compares the fields, selection, verdict, report text and export controls
before and after. It also releases mouse capture mid-drag, then completes a
fresh drag. These checks passed on Windows. The independent Windows decoder
matched all eight synthetic orientation fixtures with zero channel difference.
The touch events were emulated in a desktop browser.

## 2026-12-16 · Keep the user's crop when leaving a fault demo

With the illustration open, set the left edge to 400 while the right edge
is 320. Enter a fault demo, return to the normal view and change only the
top edge to 161. Previously the fields showed the demo's left edge of 0.
Editing the top edge silently accepted a different crop and enabled both
exports. The same thing happened with a fractional edge that rounded to
an integer in JavaScript.

The viewer now restores the field text and limits along with the original
coordinates. Invalid input keeps both exports disabled until the user
corrects it. The offline browser test covers a reversed interval, a rounded
fraction and an empty field across the three demos. It checks the final
report after correction and also switches languages during a delayed JPEG
read and after a decode error. Both messages now follow the selected
language. The knowledge image, receipts and coordinate formulas are unchanged.

## 2026-12-15 · Which verified receipts can substitute for one another?

The previous direction test repeated 64 tag pairs for four display settings.
It left substitutions involving the mirror, decoder and boundary rules
partly untested. The new test tries every stored receipt against each of
the eleven rule requests. It keeps the 32 display checks separate.

| Result | Pairs | Example |
| --- | ---: | --- |
| PASS | 11 | The mirror request gets the mirror receipt. |
| INCOMPLETE | 1 | The tag 7 request gets 96 of the required 596 bytes. |
| WRONG_RULE | 153 | A decoder receipt and a tag 1 receipt identify the same note but answer different queries. |

Run `npm run check` to reproduce all 165 comparisons and independently
verify and cite the 15 saved bundles. The request comes from the host.
Receipt verification alone cannot determine which rule the host needed.
These counts describe this fixed set of examples, not a real-world error rate.

## 2026-12-15 · A crop touching the left edge

At `0ad525a`, replacing the left edge in `examples/job.json` with `-0`
made `node audit.mjs --expect-input examples/job.json examples/report-ok.json`
return `INPUT_MISMATCH`. JavaScript preserves the sign during parsing but
exports either zero as `0`. Both edges refer to the same pixel.

The auditor now treats signed zeros alike in input crop coordinates only,
after validating the original number tokens. The CLI tests write literal
`-0.0` in the job and `-0` in the report in separate runs. Each matches.
The tiny nonzero value `-1e-400` remains invalid on either side, a one-pixel
shift still fails, and a matched reversed report remains blocked.

Local checks passed with `npm run check`, `npm run demo`, the four Edge
report downloads and all eight Windows decoder cases. The five notes,
V5 pack and recorded receipt bytes are unchanged.

## 2026-12-15 · Can the right receipts accompany the wrong crop?

At `f1b3ff3`, I checked two reports based on the built-in illustration.
Moving the display rectangle one pixel right, from [0,160,320,640] to
[1,160,321,640], moved the stored bounds from [160,160,640,480] to
[160,159,640,479]. The count stayed at 153,600 and the same two verified
rules applied. Both reports returned CONSISTENT when checked separately.
That checks internal agreement but cannot identify a stale handoff.

The optional [job comparison](README.md#recheck-a-json-export) now checks
the six input fields against a separately retained job before the usual
report audit. It rejects the adjacent crop with INPUT_MISMATCH. A matching
job paired with reversed rows still returns BLOCKED. The regression test
also checks malformed, repeated and unexpected fields and extra arguments.
The caller must preserve the original job. Identical crop instructions on
different photos remain indistinguishable. Reports carry no image digest.

Windows verification covered 13 test groups, the pinned five-note pack,
15 receipt lookups and the offline viewer. All eight independent orientation
comparisons had a maximum channel difference of zero. Pack and viewer bytes
are unchanged. OpenAI Codex implemented and tested this update for DARLINGZH.

## 2026-12-14 · A byte boundary that rounded up

The diagonal note contains 596 bytes. In a local copy of the tag 7 bundle,
changing the end to `595.999999999999999999` still yielded PASS. The JSON
decoder rounded the fractional value to 596 before the planner checked the
range. A repeated end of 96 followed by 596 also passed. A consumer keeping
the first value would have seen a short excerpt.

The planner now decodes each bundle once with fatal UTF-8 errors and checks
the JSON spelling with the same integer and unique-key rules as the request.
It gives that object to Knolo Core 6.2.5 and uses the same object for rule
selection. The dependency was already locked at that version. This avoids
opening the path again between verification and the host decision. The
separate CLI verify and cite replay remains part of `npm run check`.

Run `node --test --test-name-pattern="supplied receipt" lab.test.mjs`.
The rounded end, a nonzero start rounded to zero, repeated end, escaped
duplicate query and invalid UTF-8 now produce UNVERIFIED without a plan.
The equivalent spelling `5.96e2` still passes. These checks concern the
representation of this pack's evidence. They cannot authenticate a photo
or establish who created a receipt. OpenAI Codex implemented and tested
the change for DARLINGZH.

## 2026-12-14 · Four corners and two downloads

The previous browser test checked one interior rectangle per combination.
An off-by-one at the last row or column can pass that test. We now crop
one pixel from each corner for eight EXIF tags, two input buffers and both
mirror settings. Each RGBA value is compared with the corresponding pixel
of a frame checked against the browser's native JPEG orientation. The test
reflects the reference column itself, independently of the crop planner.

The upload includes a synthetic JPEG comment. Both downloaded files must
omit the comment marker and the source filename and use fixed output names.
This sample checks for accidental metadata carryover. It cannot hide
identifying details visible in the pixels themselves.

Run `node browser.test.mjs` with Playwright and Edge, then
`./windows-check.ps1` on Windows. All 128 corners and both download checks
passed locally. The eight decoded frames had zero maximum channel difference
against System.Drawing. No viewer, receipt or image pin changed. OpenAI Codex
prepared and tested these cases for DARLINGZH.

## 2026-12-14 · Two reports, one misleading success

At `b6c4903`, running `node audit.mjs examples/report-ok.json examples/report-reversed.json`
returned `CONSISTENT` and exit 0. The second file alone returned `BLOCKED`.
The planner also accepted a valid request followed by an ignored report.
Both commands silently switched to stdin when a wrapper supplied an empty path.

The commands now require one nonblank file argument or no arguments for stdin.
An ambiguous invocation exits 1 before reading any input. A batch caller should
invoke the CLI once per file and collect every outcome.

Run `node --test --test-name-pattern="each CLI" lab.test.mjs` for the regression.
It checks both commands with a single path, stdin, two different files, a
repeated path, an empty path and whitespace. All twelve cases passed locally.
The image, receipts and viewer are unchanged. OpenAI Codex implemented and
tested this change for DARLINGZH.

## 2026-12-14 · A second orientation after the first scan

At `543f0f7`, a synthetic JPEG with primary orientation 7 and a conflicting orientation 6 immediately before the end marker opened in Edge as EXIF 7 with a green PASS. The parser stopped at the first scan header, so the second APP1 reached the decoder unchecked. A missing end marker also passed the parser, although Edge refused that particular incomplete file. A test for truncated files had accidentally reused the oversized fixture's bytes through a shared Buffer slice.

The parser now follows scan boundaries through the first end marker, including stuffed bytes, restart markers and progressive scans. It removes APP1 segments from the decode copy, rejects conflicting primary orientations and leaves the previous image untouched on failure. The truncation test first proves the complete input works, then requires a framing error at every shorter prefix.

The [progressive fixture](examples/gradient-progressive.jpg) is an original 47 × 31 RGB gradient, with channels `5*x`, `7*y` and `2*(x+2*y)` at zero-based coordinates. It was encoded from a binary PPM using `cjpeg -progressive -restart 2B`. It has ten scans, 56 restart markers and no EXIF. Tests insert matching and conflicting tags before the second scan. The committed fixture needs no encoder for replay.

Run `node --test --test-name-pattern="JPEG|multi-scan" lab.test.mjs` and the optional Edge test from the README. The two matching tags preserved the clean image bytes and the browser matched the native single-tag reference. The conflict and incomplete file were refused. A downloaded JPEG report also passed the separate audit with tag, boundary, mirror and decoder rules. The browser still handles compressed pixel decoding. The checks cover the first JPEG image and its primary EXIF orientation, excluding XMP, thumbnail orientation and any appended image. Pack and pin unchanged. OpenAI Codex prepared and tested this revision for DARLINGZH.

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
