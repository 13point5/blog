"""Validate drawing data and rasterize it without executing model-written code."""

from __future__ import annotations

import html
import io
import json
import math
import re
from dataclasses import dataclass
from pathlib import Path

import cairosvg
import numpy as np
from PIL import Image
from svgpathtools import parse_path

PAPER = "#f9f5eb"
INK = "#211f1c"
VIEWBOXES = {"cover": "0 0 660 246", "icon": "0 0 56 56",
             "illustration": "0 0 960 640", "diagram": "0 0 960 640"}
PATH_CHARS = re.compile(r"[MmZzLlHhVvCcSsQqTtAaEe0-9.,+\-\s]+\Z")


@dataclass
class Drawing:
    data: dict
    svg: str
    png: bytes
    ink_fraction: float


def render(text: str, kind: str) -> Drawing:
    """Only path data is accepted, never arbitrary SVG/HTML/JavaScript."""
    if kind in ('illustration','diagram'):
        from .normal_art import render as render_normal
        return render_normal(text,kind)
    if len(text) > 28000:
        raise ValueError("drawing exceeds 28,000 characters")
    text = text.strip()
    if text.startswith("```json\n") and text.endswith("```"):
        text = text[8:-3].strip()
    data = json.loads(text)
    if not isinstance(data, dict) or set(data) != {"viewBox", "strokes", "description"}:
        raise ValueError("expected viewBox, strokes, description only")
    if data["viewBox"] != VIEWBOXES[kind]:
        raise ValueError("wrong viewBox")
    description, strokes = data["description"], data["strokes"]
    if not isinstance(description, str) or not 1 <= len(description) <= 300:
        raise ValueError("description must be 1–300 characters")
    if not isinstance(strokes, list) or not 1 <= len(strokes) <= 160:
        raise ValueError("expected 1–160 SVG paths")
    width, height = map(int, data["viewBox"].split()[2:])
    for d in strokes:
        if (not isinstance(d, str) or not 1 <= len(d) <= 4000
                or not PATH_CHARS.fullmatch(d) or d.lstrip()[0] not in "Mm"):
            raise ValueError("invalid SVG path characters or size")
        try:
            path = parse_path(d)
            if not 1 <= len(path) <= 500:
                raise ValueError("empty or over-complex path")
            x0, x1, y0, y1 = path.bbox()
        except Exception as exc:
            raise ValueError("unparseable SVG geometry") from exc
        if not all(math.isfinite(x) for x in (x0, x1, y0, y1)):
            raise ValueError("non-finite geometry")
        if x0 < 0 or y0 < 0 or x1 > width or y1 > height:
            raise ValueError("geometry outside viewBox")
    stroke_width = 2.2 if kind == "icon" else 2
    paths = "".join(f'<path d="{html.escape(d, quote=True)}"/>' for d in strokes)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{data["viewBox"]}" '
           f'width="{width}" height="{height}" role="img">'
           f'<title>{html.escape(description)}</title>'
           f'<g fill="none" stroke="{INK}" stroke-width="{stroke_width}" '
           f'stroke-linecap="round" stroke-linejoin="round">{paths}</g></svg>')
    # Icons are enlarged for visual judging; covers retain their native aspect ratio.
    scale = 4 if kind == "icon" else 1
    png = cairosvg.svg2png(bytestring=svg.encode(), background_color=PAPER,
                          output_width=width * scale, output_height=height * scale)
    pixels = np.asarray(Image.open(io.BytesIO(png)).convert("RGB"))
    ink_fraction = float((pixels.mean(axis=2) < 150).mean())
    if not 0.002 <= ink_fraction <= 0.45:
        raise ValueError("blank or excessively dense drawing")
    return Drawing(data, svg, png, ink_fraction)


def save(drawing: Drawing, stem: Path) -> None:
    stem.parent.mkdir(parents=True, exist_ok=True)
    stem.with_suffix(".json").write_text(json.dumps(drawing.data, indent=2) + "\n")
    stem.with_suffix(".svg").write_text(drawing.svg)
    stem.with_suffix(".png").write_bytes(drawing.png)
