"""Small, explicit subject-disjoint splits; held-out subjects never train."""

from .art import VIEWBOXES

TRAIN_SUBJECTS = (
    "an owl perched on three uneven books",
    "a vintage desktop computer with a branching flowchart on its screen",
    "an open notebook beside a fountain pen",
    "a winding path connecting three small towers",
    "two stacks of books joined by a little arched bridge",
    "a quill leaning out of an inkwell",
    "a telescope pointing toward three stars",
    "a small robot tending a potted plant",
    "a lantern lighting a closed book",
    "a winding staircase inside a narrow tower",
    "a teacup beside a pair of reading glasses",
    "an old key resting on a folded map",
    "a compass beside a small paper boat",
    "a magnifying glass over a tiny branching tree",
    "a tower with an arched window and crescent moon",
    "a mechanical hand holding a delicate feather",
    "a typewriter with a curling sheet of paper",
    "a balancing scale holding a book and a light bulb",
    "a small bookcase with one book leaning sideways",
    "a pocket watch with its chain loosely coiled",
    "three stepping stones crossing a little stream",
    "a gear partly covered by a climbing vine",
    "a folded paper crane beside a pencil",
    "an hourglass beside a sprouting seed",
)

HELDOUT_SUBJECTS = (
    "a lighthouse casting a beam over two waves",
    "a fox curled beneath an arching fern",
    "a hot air balloon carrying a tiny library",
    "a chess knight beside a branching railway track",
    "a violin leaning against an observatory dome",
    "a snail carrying a miniature cottage on its shell",
)


def dataset(split: str, version: str = "pilot") -> list[dict]:
    if split not in {"train", "heldout"}:
        raise ValueError("unknown split")
    if version not in {"pilot", "v2", "v3", "v4", "v5", "v5-art"}:
        raise ValueError("unknown dataset version")
    if version=='v5-art':
        from .art_prompts_v5 import dataset as artwork_dataset
        return [row for row in artwork_dataset(split) if row['kind']=='illustration']
    if version=='v5':
        from .art_prompts_v5 import dataset as artwork_dataset
        return artwork_dataset(split)
    if version=='v4':
        from .broad_prompts import dataset as broad_dataset
        return broad_dataset(split)
    subjects = TRAIN_SUBJECTS if split == "train" else HELDOUT_SUBJECTS
    if version in {"v2", "v3"}:
        from .subjects_v2 import TRAIN_ADDITIONS, HELDOUT_ADDITIONS
        subjects += TRAIN_ADDITIONS if split == "train" else HELDOUT_ADDITIONS
    rows = [dict(id=f"{split}-{i:02d}-{kind}", kind=kind, subject=subject,
                 prompt=f"Draw {subject}. Format: {kind}. " + (
                     "A wide, balanced editorial illustration with generous breathing room."
                     if kind == "cover" else
                     "A compact, simple icon that remains recognizable at 56 pixels."))
            for i, subject in enumerate(subjects) for kind in ('cover','icon')]
    if version=='v3':
        from .pinterest_prompts import enrich
        return enrich(rows,split)
    return rows


def system_prompt(kind: str) -> str:
    if kind in ('illustration','diagram'):
        from .normal_art import system_prompt as normal_system_prompt
        return normal_system_prompt(kind)
    return f'''You draw original pen-and-ink illustrations for a quiet literary technology blog.
Return ONLY one JSON object with exactly these fields:
{{"viewBox":"{VIEWBOXES[kind]}","description":"concise visual alt text","strokes":["SVG path data", "..."]}}

The site renders every path with no fill, round caps and joins, dark ink #211f1c
on warm paper #f9f5eb, and stroke width {2.2 if kind == "icon" else 2}.
Use only SVG path commands M L H V C S Q T A Z (or lowercase) and numeric coordinates.
No SVG markup, JavaScript, text elements, images, external resources, or colors in the output.
All paths must stay within the viewBox with a comfortable margin. Maximum 160 paths,
4,000 characters per path and 28,000 characters total. Description: at most 300 characters.

Make the requested objects recognizable with thoughtful proportions and spatial relationships.
Prefer slightly irregular curves, confident contours, sparse hatching and small intentional details.
Leave generous empty paper. Avoid frames, noisy scribbling, dense black areas and generic symbols
that lose the subject. Add whimsical bookish detail only when it supports the requested subject.
Use fewer, simpler strokes for icons. For covers, compose across the wide canvas instead of
crowding everything into its center. Do not draw lettering, ratings, instructions or watermarks.
'''
