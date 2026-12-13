# Normalized decoder

Ask which buffer the cropper receives. If the decoder already applied the orientation, crop that upright grid directly after undoing any preview-only reflection. Use tag 1 for the cropped result. Applying the original tag twice can move the subject or put the box outside the grid.

If you have stored pixels instead, tag 1 leaves the box alone, 2 reverses horizontal edges about width W, 4 reverses vertical edges about height H and 3 does both. Tags 5 through 8 exchange the dimensions. Even on square images, dimensions alone cannot tell you which buffer you have.

CropOne = identity. CropTwo = reflect horizontally. CropThree = rotate 180 degrees. CropFour = reflect vertically. These keys refer to stored pixels.
