# Same box, different picture

A Knolo Lane 3 pack for agents that translate a photo preview selection into source pixel coordinates. Compare EXIF 6 and 7 on this 5 × 3 synthetic grid. A selection from (0, 1) to (2, 4) covers the same six stored pixels in both cases. Their **display order changes**.

```text
     stored                  6         7
    A B C D E              L G       N I
    F G H I J              M H       M H
    K L M N O              N I       L G
```

A bounds check alone would pass either answer. The lab tests the ordered pixel arrays. It also shows why an agent should bind a verified search receipt to the specific transformation it used.

## Replay

Download [index.html](index.html) using GitHub’s **Download raw file** button and open it locally. Switch between the first two examples and watch the top-left pixel change from L to N while the source box stays fixed. The single file works offline and displays all five recorded receipts. Rebuild it with `node make-viewer.mjs` or compare it with the source using `node make-viewer.mjs --check`.

Use Node.js 22.16 or later and npm. Run from this folder. The command-line checks were exercised with Node 24.16.0 on Windows.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run verify
npm run demo
```

Only installation needs the npm registry. The geometry tests also run with just `node --test crop.test.mjs`, without npm dependencies.

* **test** checks all 39,200 valid rectangles across widths and heights 1–5, all eight EXIF tags, two buffer states and two preview modes. An independent reference rotates and flips arrays before slicing. Additional checks exercise examples, bad dimensions, invalid tags, empty rectangles and other invalid inputs.
* **verify** rebuilds the five notes in isolation, compares both pins, mounts the shipped image via a local stdio MCP server, retrieves the expected source for each case and checks the five shipped bundles with Knolo CLI. The full `verify` and `cite` outputs must match [the published report](evidence/verification.json). Two negative controls reject a valid receipt under the wrong example and a one-byte change to the image.
* **demo** builds and exports a fresh pack, mounts it via MCP and creates fresh caller-redacted receipts. Audit data, temporary configuration and new outputs stay in a separate run directory under `.work/`. The command prints its location. Fresh receipts have their own identifiers, durations and digests. The pack bytes must match the shipped pin.

## Using the rules

Pass the original stored width, height and integer tag, even for an upright buffer. Specify the crop on the full-resolution preview with x increasing rightward and y increasing downward. Left and top are inclusive. Right and bottom are exclusive.

```js
import { locate } from './crop.mjs';
const plan = locate({
  width: 5, height: 3, orientation: 6,
  crop: [0, 1, 2, 4], pixels: 'stored', mirrored: false
});
// plan.bounds = [1,1,4,3]
// Crop the source, apply plan.orientAfterCrop, then mirror horizontally
// if plan.mirrorAfterOrientation is true to match the preview.
```

The manual contract is deliberate. An agent must check whether decoding already applied EXIF and whether a preview widget added a separate mirror. Coordinates must already be in native display pixels. This example does not read photo files, inspect metadata, resample a thumbnail, infer CSS letterboxing or model perspective correction.

| MCP query | Decision | Redacted evidence |
|---|---|---|
| clockwise portrait | Undo the quarter turn | [rotation](evidence/rotation.json) |
| diagonal reflection | Distinguish tag 7 from tag 6 | [diagonal](evidence/diagonal.json) |
| selfie overlay | Undo a widget flip first | [mirror](evidence/mirror.json) |
| normalized decoder | Avoid applying the tag twice | [decoder](evidence/decoder.json) |
| exclusive boundary | Keep the last pixel in frame | [edges](evidence/edges.json) |

To check just one receipt against the [local image](evidence/files.v5), run

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify evidence/diagonal.json --pack evidence/files.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite evidence/diagonal.json --pack evidence/files.v5
```

The portable receipt establishes retrieval integrity. The independent array tests evaluate geometry. The receipt alone cannot establish that input metadata, the knowledge note or a crop decision is correct.

## Pin and provenance

* SHA-256 `5d97d1017e9c26abab5db80cc52b3c131aa5faab09bfd6d3f315e5b47fe65889`
* State root `sha256-22bd0e8c5e05f58f00fe88deec1393884a7bc8b178ec48a892d4ce84bb4d52b6`
* [Pin](evidence/pin.json) · [Sources](notes/) · [Replay program](replay.mjs) · [Tests](crop.test.mjs)

The image contains five original English notes, each retrieved as a single chunk. The builder stages only those notes. Skills, transcripts and memory have empty roots. The queries are public and the caller identity is redacted. All image examples are synthetic arrays of labels. The [ExifTool tag reference](https://exiftool.org/TagNames/MWG.html) provides the orientation conventions.

[DARLINGZH](https://github.com/DARLINGZH) is the human entrant for [Knolo challenge #294](https://github.com/HiveForensics-AI/knolo-core/issues/294) and takes responsibility for this [Apache-2.0](LICENSE) contribution. OpenAI Codex wrote the notes, synthetic examples and code, ran the checks and prepared the submission at the entrant’s direction.
