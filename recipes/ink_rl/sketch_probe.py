"""Frozen style-correction calibration, distinct from training and held-out prompts."""
import argparse,asyncio,json,os
from pathlib import Path
import tinker
from tinker_cookbook.renderers import get_renderer
from tinker_cookbook.tokenizer_utils import get_tokenizer
from .run import preflight,sample,write_json
from .verifier import FREE_MODEL
from . import prompts

STYLE=' Use the simple outline-sketch style of the blog: thin slightly imperfect contours, open unshaded interiors, very few internal marks and generous blank cream paper. No engraving, hatching, realistic textures or elaborate shading. Keep a normal full-size composition, recognizable shapes and readable requested text.'
BRIEFS=[
 dict(id='sketch-fox',kind='illustration',domain='animals',subject='Fox at a stream',prompt='Draw a fox with one forepaw on a smooth stone beside a shallow stream. Include a fallen birch trunk behind it and a few ferns at the bank.'+STYLE),
 dict(id='sketch-cafe',kind='illustration',domain='cafes',subject='Cafe reading corner',prompt='Draw a cafe reading corner with a table by a tall window, an espresso cup and saucer, an open book, a coat on a chair and a trailing plant on a shelf. Suggest a distant counter and two quiet patrons with a few simple shapes.'+STYLE),
 dict(id='sketch-flowers',kind='illustration',domain='flowers',subject='Three irises',prompt='Draw exactly three flowering iris stems in a rounded vase on a table. Make the upright petals, drooping falls and long slender leaves recognizable. Vary the flower heights.'+STYLE),
 dict(id='sketch-owl',kind='illustration',domain='desk_setups',subject='Computer and owl',prompt='Draw an owl perched on two books beside a desktop computer showing a three-box flow diagram. Include a keyboard, mouse and a small tilted training-curve chart. A few little sparkle marks are welcome.'+STYLE),
 dict(id='sketch-book',kind='illustration',domain='books',subject='Open book',prompt='Draw an open book, with curved pages rising from the center spine, a visible cover edge and about four short curved reading lines on each page. Include three small sparkle marks around it.'+STYLE),
 dict(id='sketch-castle',kind='illustration',domain='hogwarts',subject='Hogwarts on a cliff',prompt='Draw Hogwarts as a castle of varied towers and pointed roofs on a cliff, with a bridge to the right, a crescent moon and simple fir-tree silhouettes along the lower edge. Include a small owl beside a sign reading HOGWARTS on the left.'+STYLE),
]
HINTS=[
 '',
 ' Plan the major silhouettes first. Use a few clean contours and only essential identifying marks; give every object open paper around it. Simplify supporting scenery.',
 ' Before writing, plan a balanced arrangement of recognizable simple shapes. Keep closed outlines clean, interiors mostly empty, and line width consistent. Check that parts connect naturally, overlaps read clearly and no important object is missing. Stop adding marks once the subject reads clearly. Use only allowed JSON fields; opacity stays between 0 and 1, and alt text stays under 250 characters.',
]

async def generate(root):
 items=[dict(b,id=b['id']+f'-hint{level}',brief_id=b['id'],level=level,judging_prompt=b['prompt'],prompt=b['prompt']+hint,seed=93200+n) for n,b in enumerate(BRIEFS) for level,hint in enumerate(HINTS)]
 plan=dict(kind='Simple blog sketch calibration after user style correction; no training',model=FREE_MODEL,items=items,samples=1,max_tokens=32768,temperature=1,effort=.7,system_prompts={k:prompts.system_prompt(k) for k in ('illustration','diagram')},development_briefs=['sketch-fox','sketch-cafe','sketch-owl'],validation_briefs=['sketch-flowers','sketch-book','sketch-castle'])
 if (root/'plan.json').exists() and json.loads((root/'plan.json').read_text())!=plan:raise ValueError('Frozen sketch plan changed')
 write_json(root/'plan.json',plan);write_json(root/'preflight.json',preflight())
 service=tinker.ServiceClient(display_name='simple-blog-sketch-calibration');sampler=await service.create_sampling_client(base_model=FREE_MODEL);renderer=get_renderer('tml_v0',get_tokenizer(FREE_MODEL));slots=asyncio.Semaphore(6);status='errored'
 async def one(item):
  if (root/item['id']/'base-00/record.json').exists():return
  async with slots:
   _,seqs,_,records=await sample(sampler,renderer,item,1,32768,item['seed'],root,'base')
   for seq,(folder,record) in zip(seqs,records):record.update(tokens=len(seq.tokens),kind=item['kind'],domain=item['domain'],hint_level=item['level']);write_json(folder/'record.json',record)
 try:await asyncio.gather(*(one(i) for i in items));status='success'
 finally:await service.close(status)
 records=[json.loads(p.read_text()) for p in root.glob('sketch-*/base-*/record.json')];write_json(root/'status.json',dict(status='complete',attempts=len(records),valid=sum(r['valid'] for r in records)))
 print(f"Finished {len(records)} attempts, {sum(r['valid'] for r in records)} valid",flush=True)

if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--out',type=Path,default=Path('art-runs/sketch-calibration-v2'));args=p.parse_args();os.environ['TINKER_API_KEY']=Path('/workspace/.secrets/tinker_api_key').read_text().strip();asyncio.run(generate(args.out))
