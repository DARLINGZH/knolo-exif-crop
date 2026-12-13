# Compare the eight generated fixtures with an independent decoder.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$operations = @('RotateNoneFlipNone','RotateNoneFlipX','Rotate180FlipNone','RotateNoneFlipY',
    'Rotate90FlipX','Rotate90FlipNone','Rotate270FlipX','Rotate270FlipNone')
foreach ($tag in 1..8) {
    $base = Join-Path $PSScriptRoot ".work/orientation-$tag"
    $img = [System.Drawing.Bitmap]::FromFile("$base.jpg")
    try {
        if ($img.GetPropertyItem(274).Value[0] -ne $tag) {throw "Metadata mismatch for $tag"}
        $img.RotateFlip([System.Drawing.RotateFlipType]$operations[$tag-1])
        $rgba = [IO.File]::ReadAllBytes("$base.rgba")
        if ($img.Width*$img.Height*4 -ne $rgba.Length) {throw "Size mismatch for $tag"}
        $max = 0
        for ($y=0; $y -lt $img.Height; $y++) {
            for ($x=0; $x -lt $img.Width; $x++) {
                $pixel = $img.GetPixel($x,$y)
                $index = 4*($y*$img.Width+$x)
                foreach ($channel in @($pixel.R,$pixel.G,$pixel.B,$pixel.A)) {
                    $max = [Math]::Max([int]$max,[Math]::Abs([int]$channel-[int]$rgba[$index]))
                    $index++
                }
            }
        }
        Write-Output "EXIF $tag, $($img.Width) x $($img.Height), maximum channel difference $max"
        if ($max -gt 4) {throw "Pixel discrepancy for $tag"}
    } finally {$img.Dispose()}
}
