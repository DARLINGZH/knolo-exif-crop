# Exclusive boundary

Use zero-based edge coordinates from the top left, with x increasing right and y down. The box [l,t,r,b) includes the left and top edges and excludes right and bottom. The last pixel in a 3 by 5 display occupies [2,4,3,5). A right edge of 3 is legal, but 3 is outside the valid column indices.

Reject empty, inverted, fractional and out-of-frame boxes. Map scaled previews to native edges before calling this helper. A pixel index x reflects to D-1-x. A vertical edge at x reflects to D-x. Mixing these conventions shifts the crop by one pixel.
