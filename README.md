# CropProof · Same box, different picture

[中文说明](README.zh.md) · [Single-file viewer](index.html) · [15 CLI results](evidence/verification.json) · [Image pin](evidence/pin.json)

**Three searches. Three valid receipts. One wrong rule.** With the pinned MCP version, `EXIF 6`, `EXIF 7` and `EXIF 8` all reduce to `exif`. At a limit of one, they return the same rotation note. It explains 6 and 8. A photo tagged 7 needs a reflection.

Does asking for more results help? Run `npm run demo` to search all five notes. Each raw query above finds both rotation and preview mirroring. Neither result supplies the diagonal reflection for tag 7. All eleven structured rule queries have a single match in this pack. The replay exports a fresh two-hit receipt for `EXIF 7` and checks it with the CLI. Even with the same first excerpt, it fails the host's single-rule check.

Download **[index.html](index.html)** using GitHub’s Download raw file button and open it locally. Try **Search “EXIF 7”**, **Clip to 96 bytes**, then **Reverse rows**. All three failures have an authentic receipt. Only the last one changes the picture.

![An upright cabin and a reversed crop occupy identical source bounds. The checker stops the export.](examples/reverse.png)

## What does each check establish?

| Case | Observed result | Decision |
|---|---|---|
| [Raw query](evidence/raw7.json) | `exif` retrieves the wrong document | WRONG_RULE |
| [Full rule](evidence/tag7.json) | `cropseven` returns the diagonal note, 596 of 596 bytes | PASS |
| [Same query and object](evidence/short7.json) | A second real MCP mount caps the excerpt at 96 bytes | INCOMPLETE |
| Same complete receipt, wrong output | The stored bounds match. The first row becomes the last. | WRONG_ORDER |
| Unknown decoder or preview state | There is no single justified transform | NEED_CONTEXT |

A caller supplies the numeric orientation separately. [Rule selection](rules.mjs) maps it to one of eight whole words and adds the boundary, mirror and decoder notes as needed. [Knolo’s search behavior](https://github.com/HiveForensics-AI/knolo-core/issues/131) is unchanged. Even for two rules in one document we check the exact query. For this small pack we require the complete object, including its Box header. This conservative policy can reject a partial result that happens to include the answer.

The CLI checks retrieval integrity against the pinned bytes. The host checks applicability. An independent array test and the viewer check pixel order. None of those checks can establish whether the camera wrote the right tag.

## Replay offline after installation

By default, `plan.mjs` and `audit.mjs` read one file or standard input.
Blank paths and extra positional arguments are rejected. For a batch,
run once per file and check every exit code.

Use Node 22.16+ and npm. From this directory run

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm run demo
node plan.mjs examples/seven.json
```

* **check** runs the tests, reconstructs the image from the five [source notes](notes/), compares both pins and uses MCP over local stdio. It verifies and cites the 15 shipped bundles, compares the complete [recorded outputs](evidence/verification.json) and checks the offline page against its sources.
* **demo** exports new caller-redacted receipts in a fresh directory under `.work/`. The pack is reproducible. Receipt IDs, timings and bundle digests can change.
* **Tests** compare 39,200 small rectangular crops with direct array slicing, exercise large coordinates, invalid inputs, a single-byte image change, authentic but unsuitable evidence and a proposed transform with the right bounds and wrong orientation.
* **One receipt** can be checked without running the whole suite.

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify evidence/tag7.json --pack evidence/files.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite evidence/tag7.json --pack evidence/files.v5
```

### Recheck a JSON export

**Did the reviewer send back the correct crop?** Keep the original
[job](examples/job.json) separately. A one-pixel shift can preserve the area,
orientation and both valid receipts. Compare the report with that job before
accepting it.

```sh
node audit.mjs --expect-input examples/job.json examples/report-ok.json
```

This mode takes exactly two file paths. The first file must contain only an
`input` object with the six fields shown in the example. Change its crop to
`[1,160,321,640]` in a copy and the same report returns `INPUT_MISMATCH`
(exit 1). Matching dimensions, orientation, buffer type, mirror and crop
yield `inputMatched: true` and still require the normal evidence checks.
Check the exit code. Even a match cannot distinguish two photos with the
same settings. No filenames or pixels are added to the report.

The [normal](examples/report-ok.json) and [reversed](examples/report-reversed.json) reports share a plan and the same two verified rules. The second records 141,542 pixel differences out of 153,600 in the captured illustration. Try each command separately after installing dependencies.

```sh
node audit.mjs examples/report-ok.json
node audit.mjs examples/report-reversed.json
node plan.mjs examples/report-reversed.json
```

1. `CONSISTENT` (exit 0) means the reported decision agrees with the plan, recorded counts and locally verified rule bundles.
2. `BLOCKED` (exit 1) preserves the viewer's `WRONG_ORDER`. Change only the saved status to `PASS` to get `DECISION_MISMATCH`.
3. `INVALID_INPUT` (exit 1) prevents the planning command from silently discarding the evidence. It accepts only `input`, optional `receipts` and optional `proposed`.

Use `node audit.mjs cropproof.json` with this revision's viewer. The audit recomputes the plan, selects local bundles independently of report paths, checks CLI verification and citation digests, and compares every rule in order. It trusts the checked-out evidence and code. Reports are unsigned and omit photos. A consistent rewrite can escape detection. Only the viewer compares actual pixels. See the [review log](REVIEW.md).

### Use it in a host

Send UTF-8 JSON with one occurrence of each key. Both commands require exact safe integers for numeric fields. For example, `70e-1` is exactly 7, but `6.99999999999999999` must never select the tag 7 rule. The viewer applies this check to typed crop edges too. Validate before converting the inputs to floating point. A caller that already rounded a fraction or overwrote a duplicate key cannot recover that information by serializing again.

Pass a JSON file to [plan.mjs](plan.mjs) or write one object to standard input. Use trusted local files. The repository’s report and pinned image are the reference. A caller may substitute a local bundle by rule ID. Try adding `"receipts":{"tag7":"evidence/raw7.json"}` or `"receipts":{"tag7":"evidence/short7.json"}` at the top level of [the example](examples/seven.json). Paths resolve from your working directory.

```json
{"input":{"width":5,"height":3,"orientation":7,"pixels":"stored","mirrored":false,"crop":[0,1,2,4]}}
```

This returns `bounds=[1,1,4,3]`, `orientAfterCrop=7`, and `mirrorAfterOrientation=false`. Crop the input buffer, orient the patch, then apply any extra mirror. An optional `proposed` object checks these three fields. A refusal exits with code 1. This interface validates a plan, without reading a photograph. For coordinate math alone, import `locate` from [crop.mjs](crop.mjs).

For this pack, supply UTF-8 JSON with unique keys and exact safe integers
throughout each receipt bundle. An end of `5.96e2` means byte 596. An end of
`595.999999999999999999` fails with `UNVERIFIED` even if your JSON reader
rounds it to 596. Knolo Core verification and rule selection use the same
in-memory bundle. [Reproduce the boundary checks](REVIEW.md).

Supply stored width and height even for an upright buffer. Specify `pixels` as `stored` or `upright` and `mirrored` as a boolean. Coordinates are full-resolution preview edges, left and top inclusive, right and bottom exclusive. Convert scaled or letterboxed preview coordinates first.

### Local JPEG lab

Try the [47 × 31 progressive gradient](examples/gradient-progressive.jpg). It has ten scans and no EXIF. The viewer waits for a manual orientation. The parser inspects APP1 across scans, rejects disagreeing primary EXIF tags or a missing end marker and stops at the end of the first image. It ignores trailing images, XMP and thumbnail orientation. This framing check leaves entropy decoding to the browser. On failure the previous image stays on screen.

Drop a JPEG onto the viewer or open it from disk. Drag a new rectangle or edit the four edge values. The viewer reads the primary TIFF orientation, strips APP1 segments from a temporary decode copy and applies the selected transform explicitly. Manual tag changes are simulations. The decoder selector models which buffer the cropper receives. Missing orientation requires an explicit choice. Conflicting orientation values are rejected. Supported files are common baseline or progressive JPEGs up to 32 MiB, 16 MP and 8192 pixels per side.

The page replays the recorded rule checks and compares the current pixels locally. It does not start a live MCP server. PNG export is enabled only on success. The JSON report omits filenames, JPEG metadata other than orientation and dimensions, and image pixels. The page has no external assets or network API access. The supplied illustration is drawn in code.

The optional [browser test](browser.test.mjs) needs Playwright and Edge. Set `CROP_PLAYWRIGHT` to an installed Playwright module directory if needed. Run `node browser.test.mjs` and, on Windows, `./windows-check.ps1` in PowerShell. The test generates eight synthetic JPEG fixtures locally, compares native browser orientation with explicit decoding and checks 32 crop combinations. The Windows script compares all channels with System.Drawing, allowing a difference of four levels for decoder rounding. Rebuild the page with `node make-viewer.mjs`.

The same run checks all four single-pixel corners in each combination (128 crops).
It downloads 32 PNG crops of 20 × 23 pixels, decodes each one and checks every
RGBA value against the corresponding location in the native JPEG frame.
The JSON audit alone cannot establish that a downloaded PNG has the right pixels.
The browser test also checks that the JSON and PNG downloads omit a synthetic JPEG comment
and the source filename. See the [review log](REVIEW.md) for the comparison method.

## Pin and disclosure

* SHA-256 `59736cedb2c6db3fb8e75d3ac35e66ac989556db3df29561a870ce3516fde8bb`
* stateRoot `sha256-b0aa64eec5c597f3408fc42d1ccb545b5584e130bc8ef361949db9ec2069e49e`

[Lane 3 · Knolo challenge #294](https://github.com/HiveForensics-AI/knolo-core/issues/294) · [Apache-2.0](LICENSE) · [Orientation conventions](https://exiftool.org/TagNames/MWG.html)

DARLINGZH is the human entrant responsible for this contribution. OpenAI Codex wrote and tested the notes, code, illustration and synthetic examples at the entrant’s direction. The pack includes only the five English notes. The builder excludes memory, transcripts, skills and personal photos.
