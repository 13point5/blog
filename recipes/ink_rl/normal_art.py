"""Full-size illustration/diagram data: paths, fills and escaped text, no code."""
from __future__ import annotations

import html
import io
import json
import math
import re

import cairosvg
import numpy as np
from PIL import Image
from svgpathtools import parse_path

WIDTH, HEIGHT = 960, 640
VIEWBOX = '0 0 960 640'
INK, PAPER = '#211f1c', '#f9f5eb'
COLOR = re.compile(r'#[0-9a-fA-F]{6}\Z')
PATH = re.compile(r'[MmZzLlHhVvCcSsQqTtAaEe0-9.,+\-\s]+\Z')
FONTS = {'serif': 'DejaVu Serif', 'sans': 'DejaVu Sans', 'mono': 'DejaVu Sans Mono'}


def system_prompt(kind):
    return '''You create simple, airy outline sketches for a literary technology blog.
Use clean, slightly imperfect thin contours, open unshaded interiors, and only a few defining
internal lines. Leave generous blank cream paper, like a hand-drawn book, computer-and-owl
sketch, or castle made from clear towers and a few windows. A complete scene can be simple.
Use a normal full-size composition with recognizable subjects and coherent proportions.
Avoid engraving, crosshatching, stippling, realistic material texture and elaborate shading.
Interpret requested detail as essential identifying shapes, not dense surface decoration.
Keep backgrounds economical. Technical figures retain every required value, label and connection.

Return ONLY one JSON object, with these fields:
{"viewBox":"0 0 960 640","description":"visual alt text","strokes":[
  {"d":"M60 80L300 80","width":1.8,"stroke":"#211f1c","fill":"none"}
],"labels":[{"x":60,"y":65,"text":"A label when needed","size":20,"anchor":"start","font":"serif"}]}

The canvas is 960 by 640. Compose for this full canvas with useful margins; do not draw a
miniature badge. A stroke may be a plain SVG path-data string (default width 1.8), or an object
with d, width, stroke, fill, opacity, and dash. Optional dash is a short list such as [7,5].
Use SVG path commands M L H V C S Q T A Z or lowercase; no markup or JavaScript. Paths draw in
array order. Closed filled paths can make silhouettes, shaded regions, arrowheads or diagram
nodes. Default ink is #211f1c on paper #f9f5eb; a restrained accent is allowed if it communicates
information. Typical contour widths are 1.5–3 units, thin and nearly uniform with slight handmade variation.
Use just a few short accent marks or small flat silhouettes; keep most interiors blank.
Do not fill space with hatching, fur strokes, wood grain, bark texture or tiny ornamental marks.

Text labels are real SVG text, never simulated with scribbles. Labels can use size 6–96,
anchor start/middle/end, font serif/sans/mono, weight normal/bold, and rotate 0, 90 or -90.
Newlines make multiple text lines. Use readable sizes, normally 24–30 for figure labels.
Write equations as readable Unicode (for example y = x²), not LaTeX commands.

For technical figures, reproduce the given data, axes, units, arrows, states, relationships,
tables and equations correctly. Use meaningful frames, legends and annotations where needed.
Size each container around its text with clear inner padding. Wrap labels or enlarge the
container rather than shrinking text to fit. Keep labels and equations from overlapping each
other, container borders, arrows or other lines. Route connectors around text and attach them
unambiguously to the correct node or table row. Keep all important text inside the canvas.
Do not replace factual content with a decorative approximation or invent measurements.
For illustrations, labels are optional; prioritize the requested subjects, setting and mood.
Do not put ratings, instructions or watermarks in the drawing.

Limits: at most 300 paths, 6,000 characters per path, 160 labels and 80,000 total JSON characters.
Description: keep alt text concise, normally under 250 characters (hard limit 800). Labels: at most 200 characters each. Use finite coordinates.
'''


def number(value, low, high, name):
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or not low <= value <= high:
        raise ValueError('invalid ' + name)
    return value


def color(value):
    if value not in ('none', INK, PAPER) and not (isinstance(value, str) and COLOR.fullmatch(value)):
        raise ValueError('invalid color')
    return value


def render(text, kind):
    from .art import Drawing
    if kind not in ('illustration', 'diagram'):
        raise ValueError('unknown full-size art kind')
    if len(text) > 80000:
        raise ValueError('drawing exceeds 80,000 characters')
    text=text.strip()
    if text.startswith('```json\n') and text.endswith('```'):
        text=text[8:-3].strip()
    data=json.loads(text)
    if not isinstance(data,dict) or not {'viewBox','description','strokes'} <= set(data) or set(data)-{'viewBox','description','strokes','labels'}:
        raise ValueError('expected viewBox, description, strokes and optional labels')
    if data['viewBox']!=VIEWBOX:
        raise ValueError('wrong full-size viewBox')
    if not isinstance(data['description'],str) or not 1<=len(data['description'])<=800:
        raise ValueError('description must be 1–800 characters')
    strokes,labels=data['strokes'],data.get('labels',[])
    if not isinstance(strokes,list) or not 1<=len(strokes)<=300:
        raise ValueError('expected 1–300 paths')
    if not isinstance(labels,list) or len(labels)>160:
        raise ValueError('invalid labels')
    elements=[];segments=0
    for stroke in strokes:
        obj={'d':stroke} if isinstance(stroke,str) else stroke
        if not isinstance(obj,dict) or set(obj)-{'d','width','stroke','fill','opacity','dash'}:
            raise ValueError('invalid path fields')
        d=obj.get('d')
        if not isinstance(d,str) or not 1<=len(d)<=6000 or not PATH.fullmatch(d) or d.lstrip()[0] not in 'Mm':
            raise ValueError('invalid path data')
        try:
            geometry=parse_path(d)
            if not 1<=len(geometry)<=500:
                raise ValueError('invalid path length')
            bounds=geometry.bbox();segments+=len(geometry)
        except Exception as exc:
            raise ValueError('unparseable geometry') from exc
        if segments>8000 or not all(math.isfinite(v) for v in bounds):
            raise ValueError('invalid geometry size')
        x0,x1,y0,y1=bounds
        # A small intentional bleed matches the existing Hogwarts landscape.
        if x0<-.05*WIDTH or x1>1.05*WIDTH or y0<-.05*HEIGHT or y1>1.05*HEIGHT:
            raise ValueError('geometry too far outside canvas')
        width=number(obj.get('width',1.8),0,32,'stroke width')
        opacity=number(obj.get('opacity',1),0,1,'opacity')
        stroke_color=color(obj.get('stroke',INK));fill=color(obj.get('fill','none'))
        dash=obj.get('dash',[])
        if not isinstance(dash,list) or len(dash)>8:
            raise ValueError('invalid dash pattern')
        for value in dash:number(value,.25,80,'dash length')
        dash_attr=(' stroke-dasharray="'+' '.join(map(str,dash))+'"') if dash else ''
        elements.append(f'<path d="{html.escape(d,quote=True)}" stroke="{stroke_color}" fill="{fill}" '
                        f'stroke-width="{width}" opacity="{opacity}"{dash_attr}/>')
    for label in labels:
        if not isinstance(label,dict) or not {'x','y','text'}<=set(label) or set(label)-{'x','y','text','size','anchor','font','weight','rotate'}:
            raise ValueError('invalid label fields')
        x=number(label['x'],0,WIDTH,'label x');y=number(label['y'],0,HEIGHT,'label y')
        size=number(label.get('size',24),6,96,'label size')
        value=label['text']
        if not isinstance(value,str) or not 1<=len(value)<=200 or any(ord(c)<32 and c not in '\n\t' for c in value):
            raise ValueError('invalid label text')
        anchor=label.get('anchor','start');font=label.get('font','serif');weight=label.get('weight','normal');rotate=label.get('rotate',0)
        if anchor not in ('start','middle','end') or font not in FONTS or weight not in ('normal','bold') or isinstance(rotate,bool) or rotate not in (0,90,-90):
            raise ValueError('invalid text style')
        lines=value.split('\n')
        body=''.join(f'<tspan x="{x}" dy="{0 if i==0 else size*1.2}">{html.escape(line)}</tspan>' for i,line in enumerate(lines))
        elements.append(f'<text x="{x}" y="{y}" font-family="{FONTS[font]}" font-size="{size}" '
                        f'font-weight="{weight}" text-anchor="{anchor}" fill="{INK}" '
                        f'transform="rotate({rotate} {x} {y})">{body}</text>')
    svg=(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VIEWBOX}" width="{WIDTH}" height="{HEIGHT}" role="img" overflow="hidden">'
         f'<title>{html.escape(data["description"])}</title><g stroke-linecap="round" stroke-linejoin="round">'+''.join(elements)+'</g></svg>')
    png=cairosvg.svg2png(bytestring=svg.encode(),background_color=PAPER)
    pixels=np.asarray(Image.open(io.BytesIO(png)).convert('RGB'))
    ink_fraction=float((pixels.mean(axis=2)<150).mean())
    if not .0005<=ink_fraction<=.85:
        raise ValueError('blank or excessively dense drawing')
    return Drawing(data,svg,png,ink_fraction)
