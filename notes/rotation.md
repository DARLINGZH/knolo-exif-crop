# Clockwise portrait

For EXIF 6, display a stored W by H grid by turning it clockwise. The preview is H across and W down. A preview box [l,t,r,b) selects stored columns [t,b) and rows [H-r,H-l). A preview box with right edge 2 in a 5 by 3 source therefore starts on stored row 1. Use this only for stored pixels. Turn the selected patch clockwise to reproduce the preview.

For EXIF 8 the turn is counterclockwise. Select columns [W-b,W-t) and rows [l,r). Check the lower right pixel of the preview as a quick orientation test.

CropSix = rotate 90 degrees clockwise. CropEight = rotate 90 degrees counterclockwise.
