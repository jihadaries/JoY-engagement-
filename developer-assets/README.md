# J & Y | Website developer asset handoff

## Confirmed creative decision

Jihad and Yasser approved the A5 initials monogram and B2 full-name composition on 17 December 2026. This supersedes the temporary-selection/pending-approval language in the accompanying developer brief and prototype. The brief and both prototype HTML files otherwise remain unmodified source references. The event is an engagement celebration on 22 January 2027; the intended invitation send window is 7–8 January 2027.

A5 is the primary symbol. Preserve the prominent ي, including its beginning curve, the smaller ج contained within it, one jeem dot and two yaa dots. Jihad is represented by sage on the left and Yasser by olive on the right, with emerald lettering for Yasser. B2 is the secondary full-name composition, جهاد وياسر, in emerald, with the approved circular/flowing structure. Do not substitute a font for the artwork.

## Recommended files

| File | Intended use |
| --- | --- |
| svg/A5-monogram.svg | Pure vector monochrome master in emerald. |
| svg/A5-monogram-two-tone.svg | Pure vector master in prototype colors: sage jeem and emerald yaa. |
| svg/B2-full-names.svg | Pure vector full-name master in emerald. |
| svg/A5-animation-ready.svg | A5 master aligned to the 344 × 303 coordinate space of the prototype, with addressable letter bodies, dots and optional reveal masks. No botanical PNGs in this SVG. |
| svg/A5-botanical-watercolor.svg | Preferred finished web composition. Vector lettering plus embedded transparent watercolor accents. |
| svg/B2-botanical-watercolor.svg | Preferred finished full-name web composition. Vector lettering plus embedded transparent watercolor accents. |
| svg/A5-botanical-flat-vector.svg, svg/B2-botanical-flat-vector.svg | Fully vector alternate versions with simplified flat botanical silhouettes, useful for lightweight motion, monochrome applications or print. |
| botanicals/mediterranean-landscape-original.png | Original 1536 × 1024 background PNG. |
| botanicals/mediterranean-landscape-prototype.webp | Optimized WebP actually used in the prototype. |
| botanicals/sage-leaf-1.png, sage-leaf-2.png, olive-leaf-1.png, olive-leaf-2.png | Exact transparent leaf sprites extracted from the prototype, 80 × 112. Preserve transparency. |
| botanicals/A5-sage-branch.png, A5-olive-branch.png | Transparent watercolor branches in A5 layout coordinates (344 × 303), as extracted from the prototype. |
| botanicals/B2-sage-branch.png, B2-olive-branch.png | Transparent watercolor branches isolated from the B2 prototype artwork (352 × 306). |
| svg/*-silhouette.svg | Flat vector silhouette counterparts to each individual leaf and branch. Their viewBoxes match the corresponding PNG. |
| references/ | Original calligraphy crops and full source sheets, approved pairing reference sheets, original prototype mark rasters and separated initial/dot rasters. Other options on the source sheets are reference only, not authorized alternatives. |
| prototype/ | Exact private HTML prototype and mobile preview HTML. The prototype uses fictional guests and browser-local storage only; it is not a production RSVP system. |
| docs/ | Developer brief with screen sequence, copy, RSVP, data model and acceptance requirements. |
| previews/ | Transparent high-resolution PNG renders of vector compositions, overview and approved pairing comparison. |

## SVG structure and animation

The standalone glyphs are filled closed cubic Bézier paths, with transparent canvases and no font dependencies, clipping to the source shape, or embedded bitmap lettering. They were traced from the high-resolution original source sheets, not retyped or redesigned. All botanical-watercolor SVGs deliberately contain painted PNG accents; for a strict all-vector output use the flat versions.

A5 glyph IDs:
- `yaa-body` (the complete outer body and opening curve)
- `yaa-dot-left`, `yaa-dot-right` (separate dots)
- `jeem-body` (inner glyph)
- `jeem-dot` (single dot)

The `A5-animation-ready.svg` viewBox is 0 0 344 303, matching the coordinate space of the prototype's final mark. Each of these IDs is an untransformed outer group for independent animation, with the high-resolution shape transformed inside it. The master SVGs instead use a tight 313 × 472 viewBox. The animation SVG preserves the prototype's `jInkMask`, `yInkMask`, `jInkTrace`, `yInkTrace`, `jFullInk` and `yFullInk` definitions. By default neither mask is applied: the mark renders in full. To animate, apply the mask to its corresponding outer group using `mask="url(#jInkMask)"` or `mask="url(#yInkMask)"` and vary stroke-dashoffset from 1 to 0 with pathLength=1. Set the full-ink rect opacity to 1 at completion to guarantee the precise outlined artwork is revealed. Fade/scale the dots separately. These are reveal guides, not alternate visible glyph paths; refine timing and guide coverage as needed. Do not draw the boundary outline as the calligraphic stroke.

B2 IDs represent visually connected components: `interlocked-outer-sweep-and-yasser-tail`, `jihad-joined-letters`, `yasser-yaa-and-alif`, `jihad-dal`, `jihad-jeem-dot`, `interior-flourish`, `yasser-yaa-dots`. Some calligraphic elements are connected or touch in the approved artwork. They intentionally remain joined as vector paths to preserve the silhouette and negative space; do not force a letter-by-letter split of B2 unless a new animation genuinely requires it.

Suggested behavior:
1. Keep continuous sage and olive paths integrated throughout the story, not a separate graphic block above the text. Use individual leaf sprites on stems with gentle organic motion.
2. During Jihad's chapter, the left sage twig grows into the jeem body and its single dot; text is to the right.
3. During Yasser's chapter, the right olive branch grows into the larger yaa and two dots; text alternates left.
4. At «حتى التقى الطريقان...» the two branches converge around the words and intertwine as the words resolve; the letters nest into A5. Keep a text-safe area and test mobile widths.
5. Resolve to the A5 watercolor composition. Show B2 in the event details and retain the same palette. Use the A5 flat vector or bare logo when the ornamental leaves would be too small.

Inline the SVG or import SVG components to address IDs from JS; an external <img> is suitable for static display only. Namespace IDs if inlining multiple instances, including masks and aria labels. For responsive scaling, preserve each viewBox and aspect ratio. Keep the SVGs accessible and provide reduced-motion/static art. Use the original HTML for behavioral reference, not production architecture.

Palette: sage #78947F; emerald #185844; muted olive #6B7F5B; forest #102F27; ivory #F2EBDD; antique gold #B08A4F. Preserve the sage/olive botanical roles; A5 lettering in the prototype is sage and emerald rather than sage and muted olive. The monochrome master remains available.

## Verification and scope

The calligraphy masters are true vector traces of the approved raster references, using cubic curves and preserving the original connected components and holes. The visual renders were compared against those source crops: binary silhouette overlap (intersection over union) was approximately 98.5% for A5 and 97.6% for B2 at the original crop size. This is not an assertion of perfect mathematical equivalence or professional calligrapher certification; small edge and curve differences are inherent in raster tracing. Review the vector proofs with the couple before production/print use, especially the thin tips and the B2 joined flourish. The original painting is retained for further hand refinement if needed.

The watercolor leaves are raster assets at their available source resolution; only their flat silhouette companions are vector. The background is supplied at the existing original resolution, not artificially upscaled. The archive does not contain real guest names, private guest lists, hosting credentials, or a live RSVP database. The exact time, venue, RSVP deadline, URL/domain and production backend are separate implementation decisions.
