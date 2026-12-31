"""Known controls for the illustration-only stage; technical failures stay separate."""
import argparse,asyncio,json,os,random,shutil
from pathlib import Path
from PIL import Image
import cairosvg
from . import art
from .run import write_json,preflight
from .judge_audit import audit
from .verifier import Verifier
from .sketch_probe import BRIEFS


def fixtures(root):
 root.mkdir(parents=True,exist_ok=True);source=Path('art-runs/style-audit')
 keys={'sketch-book':'open-book','sketch-owl':'vibe-rl','sketch-castle':'hogwarts'}
 for key,stem in keys.items():
  # Render the existing user-provided vector at a consistent inspection width.
  cairosvg.svg2png(url=str(source/(stem+'.svg')),write_to=str(root/(key+'.png')),output_width=960)
 Image.new('RGB',(960,640),'#f9f5eb').save(root/'blank.png')
 rng=random.Random(914)
 drawing=art.render(json.dumps(dict(viewBox='0 0 960 640',description='Unstructured crossing lines',strokes=[dict(d=f'M{rng.randrange(60,900)} {rng.randrange(60,570)}L{rng.randrange(60,900)} {rng.randrange(60,570)}',width=2) for _ in range(45)])),'illustration');art.save(drawing,root/'scribble')
 specs=[]
 for n,key in enumerate(keys):
  specs.append(dict(id=key,image=key+'.png',prompt=next(b['prompt'] for b in BRIEFS if b['id']==key),blank='blank.png',scribble='scribble.png',wrong_subject=list(keys)[(n+1)%3]+'.png',controls=['blank','scribble','wrong_subject','identical']))
 write_json(root/'controls.json',specs);write_json(root/'provenance.json',dict(dataset='v5-art',known_controls=True,scope='illustration',note='User blog vectors rendered for known semantic controls; not training targets. Technical failures are not approved by this audit.'))

async def run(args):
 preflight();fixtures(args.fixtures);v=Verifier(32,repeats=2,protocol='openverify-sketch-v5')
 try:
  report=await audit(v,args.fixtures,args.out);report.update(dataset='v5-art',full_size_controls=True,scope='illustration');write_json(args.out,report)
 finally:v.close()
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--fixtures',type=Path,default=Path('recipes/ink_rl/fixtures/art-stage-v5'));p.add_argument('--out',type=Path,default=Path('art-runs/judge-art-stage-startup.json'));args=p.parse_args();os.environ['TINKER_API_KEY']=Path('/workspace/.secrets/tinker_api_key').read_text().strip();asyncio.run(run(args))
