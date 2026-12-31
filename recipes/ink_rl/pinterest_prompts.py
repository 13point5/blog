"""Original brief modifiers inferred from visually inspected Pinterest references.

These are interpretations of visible features, not recovered original prompts.
Images are not copied into the generated site art or served by the dashboard.
The two reference banks stay disjoint, as do the underlying subject splits.
"""

TRAIN_REFERENCES = (
    ('owl_books','https://es.pinterest.com/pin/795518721716656011/',
     'Layer the requested forms with clear overlap and a stable grounding line. Use a few short contour-following marks at overlaps; keep the outer paper open.',
     'Keep the main silhouette and one meaningful overlap; remove feather-like or surface texture that would blur at icon size.'),
    ('owl_bookplate','https://www.pinterest.com/lynnrr06/owl-illustrations/',
     'Arrange the requested forms into a readable bookish vignette with a clear foreground and background hierarchy. Use slightly irregular contours and restrained repeated detail. Keep the background unfilled and omit borders and lettering.',
     'Make a compact emblem from the requested forms with clear foreground overlap, open paper between parts, and no frame or lettering.'),
    ('teapot_house','https://in.pinterest.com/pin/807692514454271909/',
     'Keep the subject immediately recognizable, then emphasize one playful relationship already in the brief. Use a few deliberate small details and broad empty regions instead of filling every surface with ornament.',
     'Express the whimsical relationship through two or three large readable forms. Omit tiny decorative patterns and preserve the defining silhouette.'),
    ('pouring_tea','https://www.pinterest.com/pin/teapot-pouring-water-into-a-cup-drawing--2040762326573804/',
     'Give the requested forms a gentle diagonal gesture. Keep any action or connection visible across an open gap. Concentrate a few short texture marks near contact points, leaving most surfaces blank.',
     'Use a clear diagonal gesture and one readable connection or overlap from the brief. Use contours rather than dotted surface texture.'),
    ('leaf_hatching','https://www.pinterest.com/pin/botanical-pen-ink-drawing-fineliner-art--1266706135302846/',
     'Let a few parallel hatch marks follow the curvature of the requested forms. Place hatching in selected shadow pockets, with clean light contours elsewhere and abundant unmarked paper.',
     'Follow the shape with a clean contour and at most a few interior directional marks. Keep adjacent parts separated by visible paper.'),
    ('oak_leaf','https://www.pinterest.com/pin/450219293989342118/',
     'Make the main structural axis and distinctive outer shape clear. Use directional strokes that explain form, not uniform decorative texture. Leave a generous margin around the subject.',
     'Prioritize the characteristic outer shape and one structural interior line. Keep details sparse enough to read at actual icon size.'),
    ('fern_contour','https://au.pinterest.com/pin/447193437998855656/',
     'Use flowing contours and a slightly irregular rhythm for repeated parts. Let changes in spacing and angle feel drawn by hand; leave most interiors open rather than shaded.',
     'Use a small number of smooth, slightly irregular contours and clear spacing between repeated parts. Avoid dense shading.'),
)

HELDOUT_REFERENCES = (
    ('snail_cottage','https://www.pinterest.com/pin/art-by-kaari-selven-on-instagram-little-mushroom-snail-house-another-dream-house-to-live-in-in-2025--122652789845672731/',
     'Make the requested combination of forms physically coherent, with a clear support or contact point and a distinct silhouette. Use a few curved contour marks to explain volume, keeping the surrounding paper empty.',
     'Keep the defining combined silhouette and one clear support or contact point. Reduce texture to a few essential marks.'),
    ('lighthouse_sparse','https://www.pinterest.com/pin/lighthouse-iv-art-print-unframed-ink-sketch-coastal-beach-art-lighthouse-sketch-giclee-print-minimalist-ocean-art-beach-house-art-etsy--872853971511937019/',
     'Use an airy, slightly off-center composition with long quiet contours and only a few short texture accents. Let empty space balance the requested subject.',
     'Use a quiet, simple silhouette with only the defining openings or interior marks. Let empty paper separate all small parts.'),
    ('snail_city','https://www.pinterest.com/pin/logo-in-2025--3025924745913363/',
     'Organize the requested forms around one clear curving structure. Make overlaps and connections intelligible before adding a small amount of rhythmic detail. Keep decorative density low.',
     'Make the main curve and recognizable attached forms clear with sparse contours. Omit tiny repeated ornament.'),
    ('lighthouse_rocks','https://br.pinterest.com/pin/8585055530335158/',
     'Contrast a calm main contour with a few short angular accents where the subject touches its support. Keep the focal form distinct and leave a large quiet area of paper.',
     'Use a clear focal silhouette, one small grounding cue, and very few angular texture marks.'),
    ('lighthouse_boat','https://in.pinterest.com/pin/1108589264511846822/',
     'Balance the larger requested form with a smaller requested detail or open space. Make foreground overlap and depth clear through sparse contours and short directional hatching.',
     'Separate the larger and smaller requested forms with visible paper. Use only the contour and a few defining details.'),
)


def enrich(rows,split):
    bank=TRAIN_REFERENCES if split=='train' else HELDOUT_REFERENCES
    result=[]
    for i,row in enumerate(rows):
        reference=bank[(i//2)%len(bank)]
        modifier=reference[2 if row['kind']=='cover' else 3]
        result.append({**row,'prompt':row['prompt']+' '+modifier,
                       'style_reference':reference[0],'source_url':reference[1]})
    return result
