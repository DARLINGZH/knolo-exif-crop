# CropProof · 同一块裁剪框，不同的画面

[English](README.md) · [离线实验室](index.html) · [15 组回执验证及引用输出](evidence/verification.json) · [知识包指纹](evidence/pin.json)

把 `EXIF 6`、`EXIF 7` 和 `EXIF 8` 分别交给项目锁定的 Knolo MCP 检索器，只取第一条结果。三次检索都只保留了 `exif`，返回同一篇介绍方向 6 和 8 的旋转笔记。三份回执全部有效，方向 7 需要的对角反射规则却在另一篇笔记里。

## 亲手试一次

可用[渐进式合成图](examples/gradient-progressive.jpg)测试。它有十次扫描，不含 EXIF，需手动指定方向。解析器检查扫描之间的 APP1，遇到主图 EXIF 方向冲突、缺少结束标记时拒绝载入，保留上一张图。只解码首张图，不采用 XMP 或缩略图的方向。压缩图像内容由浏览器解码。

下载 [index.html](index.html) 后用浏览器打开。页面可在中英文之间切换，不依赖网络。

| 场景 | 可以观察到的结果 |
|---|---|
| 正确规则 | 根据方向 7 选择 `cropseven`，返回完整的 596 字节，允许保存 |
| 搜索 EXIF 7 | [原始回执](evidence/raw7.json)真实有效，引用的规则不适用 |
| 截断至 96 字节 | [第二次挂载](evidence/short7.json)找到了同一条规则，但没有返回完整内容 |
| 颠倒行序 | 规则和坐标正确，输出像素与预览不一致，禁止保存 |

这里要求回执覆盖完整笔记，含 Box 文件头。因此即便片段恰好包含答案，仍可能被保守拒绝。完整回执也无法保证相机写入的方向标签一定正确。

![方向 7 的顺序反例](examples/reverse.png)

可拖入本地 JPEG，拖动裁剪框或输入左、上、右、下四个边界。页面读取主图 EXIF 方向，从临时副本中移除 APP1 后解码，再按所选方向绘制。可模拟解码器已经校正方向、自拍预览镜像等情况。手动切换方向不修改原文件。无标签时需手动指定，冲突标签会被拒绝。

支持常见基线或渐进式 JPEG，最大 32 MiB、1600 万像素、单边 8192 像素。页面回放已验证的规则记录，实时逐像素比较当前选区。它不会在浏览器里启动 MCP。保存 PNG 需要通过检查。JSON 报告不含原图、文件名或位置数据，但会包含方向、尺寸与选区。

## 在本机重放

`plan.mjs` 和 `audit.mjs` 默认每次只检查一个对象。不传参数时读取标准输入，传一个文件路径时只读取该文件。空白路径或多余的位置参数会被拒绝。批量检查请逐个文件运行并核对每次的退出码。

**怎样识别上一张裁剪任务的报告？** 向右平移一个像素后，面积、方向和两条有效回执都可能不变。请单独保留原始[任务文件](examples/job.json)，用以下命令与报告比对。

```sh
node audit.mjs --expect-input examples/job.json examples/report-ok.json
```

该模式只接受两个文件路径。任务文件只能有一个 `input` 对象，六个字段见示例。把任务副本的裁剪框改为 `[1,160,321,640]`，原报告会返回 `INPUT_MISMATCH` 和退出码 1。尺寸、方向、像素缓冲区类型、镜像及裁剪框均匹配时，`inputMatched` 为真，仍须通过原有证据检查。请核对退出码。此功能无法区分参数相同的两张照片，报告中也不增加文件名或像素。

命令行读取 UTF-8 JSON，每个对象内的字段名须唯一。数值必须精确表示安全整数。例如 `70e-1` 正好等于 7，可以接受。方向值 `6.99999999999999999` 会被拒绝，即使转换成浮点数后等于 7。网页输入的裁剪边界也会检查原始数值。如果上游已做过舍入或覆盖了同名字段，重新序列化后无法恢复这些信息。

使用 Node.js 22.16 或更高版本及 npm。只在首次安装时需要访问 npm 仓库。

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm run demo
node plan.mjs examples/seven.json
```

- `check` 运行测试，从 5 篇英文笔记重建知识包，核对 SHA-256 和状态根，运行本地 MCP 检索并验证 15 份回执、引用输出和离线页。几何测试覆盖 39,200 组非空整数裁剪框。
- `demo` 在独立的 `.work/` 子目录生成新的脱敏回执。每次回执的编号、耗时和摘要可能不同，知识包应逐字节一致。
- `plan.mjs` 接收一个 JSON 文件或标准输入，输出裁剪方案和证据编号，拒绝时退出码为 1。该命令检查方案，不读取照片。仅使用可信的本地文件。
- 自带和外部回执使用相同的校验规则。请使用 UTF-8 JSON，字段名不能重复，所有数值必须精确表示安全整数。比如 `5.96e2` 表示 596，可以作为字节终点。若写成 `595.999999999999999999`，程序会返回 `UNVERIFIED` 并且不输出裁剪方案。Knolo 验证和规则匹配共享同一次读取的回执。

输入示例可见 [seven.json](examples/seven.json)。宽高始终填写原文件存储尺寸。坐标使用预览原生像素，左、上包含，右、下排除。先去除控件缩放和留白。明确填写 `pixels` 为 `stored` 或 `upright`，并用布尔值 `mirrored` 指示是否存在额外镜像。方向、缓冲区状态和镜像信息缺失时会停止计算。

例子的输出区域为 `[1,1,4,3]`。先在输入缓冲区裁剪，再按方向 7 变换，最后按需要执行额外镜像。将示例顶层的 `proposed.orientAfterCrop` 改成 6 可以测试错误变换。在顶层加入 `"receipts":{"tag7":"evidence/short7.json"}` 可重放证据不完整的情况。回执的相对路径从当前工作目录解析。

### 复核导出的 JSON 报告

[正常报告](examples/report-ok.json)和[倒序报告](examples/report-reversed.json)的裁剪方案和两份规则回执相同。后者在示例图的 153,600 个像素中记录了 141,542 个差异。安装依赖后分别执行下列命令。

| 命令 | 预期结果 |
|---|---|
| `node audit.mjs examples/report-ok.json` | `CONSISTENT`，退出码 0，表示记录内部一致 |
| `node audit.mjs examples/report-reversed.json` | `BLOCKED`，退出码 1，保留原先的 `WRONG_ORDER` 判定 |
| `node plan.mjs examples/report-reversed.json` | `INVALID_INPUT`，退出码 1，禁止将报告误当成新请求 |

把倒序报告的状态单独改成 `PASS` 会得到 `DECISION_MISMATCH`。可用 `node audit.mjs cropproof.json` 复核本版页面导出的文件。程序根据输入重新计算方案，自行选择本地回执并核对验证结果、引用摘要、规则顺序和差异计数。报告不含原图，也没有签名。若有人把所有相关字段一并改写为自洽的内容，程序可能无法识别。只有页面实际比较了像素。详见[审查记录](REVIEW.md)。

### 可选浏览器和 Windows 测试

安装 Edge 和 Playwright 后运行 `node browser.test.mjs`。如果 Playwright 不在模块搜索路径，可将 `CROP_PLAYWRIGHT` 指向已安装的 Playwright 模块目录。测试在本机生成 8 个合成 JPEG，验证方向、32 个裁剪组合、拖放、导出、手机和桌面布局。在 Windows PowerShell 中继续执行 `./windows-check.ps1`，使用 System.Drawing 独立解码，允许每个通道最多 4 级舍入差异。

浏览器测试还会在每个组合的四个角各裁剪一个像素，共检查 128 次，并核实下载的 JSON 和 PNG 没有携带样本中的 JPEG 注释标记或源文件名。照片画面本身仍可能包含可识别的信息。

[指纹与完整说明](README.md) · [Apache-2.0](LICENSE) · [Knolo 挑战 #294](https://github.com/HiveForensics-AI/knolo-core/issues/294)

DARLINGZH 是负责投稿的真人参赛者。OpenAI Codex 受其委托制作和测试了知识笔记、代码、插图与合成样例。知识包不包含私人照片、对话、技能或记忆。
