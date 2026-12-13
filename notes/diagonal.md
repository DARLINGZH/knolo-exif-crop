# Diagonal reflection

Tags 5 and 7 both exchange the dimensions. Tag 5 reflects across the main diagonal, taking [l,t,r,b) to stored [t,l,b,r). Tag 7 reflects across the opposite diagonal, taking it to [W-b,H-r,W-t,H-l). Apply the same tag to the extracted pixels to obtain the visible order.

Compare tags 6 and 7 on a 5 by 3 grid with preview box [0,1,2,4). Both select [1,1,4,3) in storage. The rows in their displayed patches run in opposite orders. Comparing just the bounds would miss that error.

CropFive = transpose. CropSeven = transverse.
