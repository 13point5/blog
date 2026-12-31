"""Frozen assistance-level screen. Judge the original brief, never the hint label."""
import argparse,asyncio,json,os
from pathlib import Path
import tinker
from tinker_cookbook.renderers import get_renderer
from tinker_cookbook.tokenizer_utils import get_tokenizer
from .run import preflight,sample,write_json
from .normal_probe import PREVIEW_BRIEFS
from .verifier import FREE_MODEL
from . import prompts

BRIEFS=[next(x for x in PREVIEW_BRIEFS if x['id']==key) for key in
        ('preview-animal','preview-cafe','preview-reward','preview-database')]
BRIEFS.append(dict(id='preview-flowers',domain='flowers',kind='illustration',subject='Three irises in a ceramic vase',
    prompt='Draw a natural, elegant pen-and-ink still life of exactly three flowering iris stems in a rounded ceramic vase on a wooden table. Show the upright petals and drooping falls that make irises recognizable, long slender leaves, and a soft cast shadow on the tabletop. The stems should emerge convincingly from the vase opening; vary the flower heights and angles. Use expressive fine contours, selective hatching and open warm paper, with believable proportions and no text or border.'))
HINTS={
'preview-animal':[
 'Plan a foreground fox, a low stream behind its paws, and a background birch. Keep the fox silhouette continuous and the scene natural. Use selective fur strokes, not geometric block limbs.',
 'Construct the fox as connected flowing chest, shoulder, flank and haunch contours. Show four anatomically plausible limbs with joints and tapered paws; one front paw rests on a rounded stone. A long full tail curves behind the body, tapering to a distinct tip. Use a narrow muzzle, pointed ears, fine directional fur strokes and fern fronds. Layer the far birch behind the fox and stream with small bark marks. Avoid rectangles for anatomy and avoid large flat color bands.'],
'preview-cafe':[
 'Lay out a coherent foreground table and chair, a tall window to one side, a shelf with a trailing plant above, and a counter with distant patrons. Separate overlapping objects so their forms stay readable.',
 'Use a table surface with consistent receding edges and legs. Construct a cup with nested ellipses, a saucer and a curved handle; the open book needs a center gutter, two curved page blocks and a few fine page lines. Fold the coat around the chair back with believable drape. Put small people behind a counter in the distance, leaving breathing room around the foreground still life. Use restrained fine hatching for cast shadows rather than filling every object.'],
'preview-reward':[
 'Reserve a large central plotting rectangle. Place tick labels outside the axes, legend above the data and caption below. Map each value linearly; keep both series distinct.',
 'Use plot bounds x=150..850 for updates0..400 and y=500..100 for rewards0..1, so x=150+1.75*update and y=500-400*reward. Training points are (150,460),(325,360),(500,252),(675,180),(850,140). Held-out points are (150,460),(325,388),(500,304),(675,260),(850,268). Use visible markers; keep dashed held-out separate from the solid training line. Put axes/ticks and legend in reserved margins, never across data or each other.'],
'preview-database':[
 'Use three spacious table containers. Reserve distinct row bands for column names, label PK/FK clearly, and route each relationship from the exact foreign-key row to the referenced primary-key row.',
 'Arrange User at the left, Post at the upper right and Comment at the lower right. Give each row at least36units of height and each box enough width for the longest name at24-unit font. Draw exactly Post.author_id to User.user_id, Comment.post_id to Post.post_id, and Comment.user_id to User.user_id. Route the last relation around the outside if needed. Keep every label inside its box with padding; keep connectors out of text and distinguish arrowheads/cardinality markers clearly.'],
'preview-flowers':[
 'Draw three separate iris flowers at varied heights, connected by stems into the vase. Use the characteristic upright petals and drooping falls; keep the vase opening and stem junctions believable.',
 'Plan one high central bloom, one lower left-facing bloom and one mid-height right-facing bloom. Each iris needs broad gently folded upright standards and three drooping falls with fine vein marks. Connect each bloom to a tapering stem entering a visible elliptical vase opening. Place long blade leaves between the stems without covering the flower heads. Build the ceramic vase from curved shoulders and a rounded base with subtle hatching on one side, plus a cast shadow consistent with one light direction.']}
FORMAT_HINT='Before returning JSON, ensure paths parse, numeric opacity is between0and1, every label uses only x,y,text,size,anchor,font,weight,rotate, and description is a short one-sentence alt text under300characters. Use fewer well-designed paths when needed to finish within the token budget; avoid prose in the response.'

async def generate(args):
    items=[]
    for n,brief in enumerate(BRIEFS):
        for level in range(3):
            extra='' if level==0 else HINTS[brief['id']][level-1]+' '+FORMAT_HINT
            items.append(dict(brief,id=brief['id']+f'-hint{level}',brief_id=brief['id'],level=level,
                              prompt=brief['prompt']+('\nGuidance: '+extra if extra else ''),judging_prompt=brief['prompt'],seed=88000+n))
    plan=dict(kind='hint-assisted calibration, not training',model=FREE_MODEL,max_tokens=32768,samples=2,
        temperature=1,effort=.7,items=items,system_prompts={k:prompts.system_prompt(k) for k in ('diagram','illustration')},
        development_briefs=['preview-animal','preview-cafe','preview-reward'],validation_briefs=['preview-flowers','preview-database'],
        note='Hints are experimental inputs, not quality labels. Same brief and generation seeds across levels. Failed attempts remain in the sample. References need independent visual validation.')
    if (args.out/'plan.json').exists() and json.loads((args.out/'plan.json').read_text())!=plan:raise ValueError('Frozen hint plan changed')
    write_json(args.out/'plan.json',plan);write_json(args.out/'preflight.json',preflight())
    service=tinker.ServiceClient(display_name='ink-hint-judge-calibration')
    sampler=await service.create_sampling_client(base_model=FREE_MODEL)
    renderer=get_renderer('tml_v0',get_tokenizer(FREE_MODEL));slots=asyncio.Semaphore(5);status='errored'
    async def one(item):
        missing=[i for i in range(2) if not (args.out/item['id']/f'base-{i:02d}/record.json').exists()]
        if not missing:return
        async with slots:
            _,seqs,_,records=await sample(sampler,renderer,item,2,32768,item['seed'],args.out,'base',indices=missing)
            for seq,(folder,record) in zip(seqs,records):
                record.update(tokens=len(seq.tokens),kind=item['kind'],domain=item['domain'],hint_level=item['level'])
                write_json(folder/'record.json',record)
    try:await asyncio.gather(*(one(item) for item in items));status='success'
    finally:await service.close(status)
    records=[json.loads(p.read_text()) for p in args.out.glob('preview-*/base-*/record.json')]
    write_json(args.out/'status.json',dict(status='complete',drawings=len(records),valid=sum(r['valid'] for r in records)))
    print(json.dumps({'drawings':len(records),'valid':sum(r['valid'] for r in records)}))

def main():
    p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);p.add_argument('--key-file',type=Path,default=Path('/workspace/.secrets/tinker_api_key'));args=p.parse_args()
    os.environ['TINKER_API_KEY']=args.key_file.read_text().strip();asyncio.run(generate(args))
if __name__=='__main__':main()
