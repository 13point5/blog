"""Prepare blinded simple-style candidates alongside original blog/detailed references."""
import argparse,json,shutil
from pathlib import Path
from PIL import Image
from .hint_calibration import write_packets
from .panel_review import chart_fixture
from .normal_probe import PREVIEW_BRIEFS
from .run import write_json


def prepare(source,root):
 if (root/'private-manifest.json').exists():raise ValueError('Packet already frozen')
 plan=json.loads((source/'plan.json').read_text());briefs={i['brief_id']:i for i in plan['items']};cases=[]
 refs={'sketch-fox':'hint-calibration-v1/references/preview-animal.png','sketch-cafe':'hint-calibration-v1/references/preview-cafe.png','sketch-flowers':'hint-calibration-v1/references/preview-flowers.png','sketch-owl':'style-audit/vibe-rl.png','sketch-book':'style-audit/open-book.png','sketch-castle':'style-audit/hogwarts.png'}
 for key,item in briefs.items():
  candidates=[]
  for level in range(3):
   folder=source/f'{key}-hint{level}'/'base-00';record=json.loads((folder/'record.json').read_text());path=folder/'art.png'
   if not record['valid']:
    path=root/'invalid'/f'{key}-{level}.png';path.parent.mkdir(parents=True,exist_ok=True);Image.new('RGB',(960,640),'#f9f5eb').save(path)
   candidates.append(dict(path=str(path.resolve()),valid=record['valid'],level=level,sample=0))
  candidates.append(dict(path=str((source.parent/refs[key]).resolve()),valid=True,level='reference',sample=0))
  for n,(a,b) in enumerate([(0,1),(1,2),(0,2),(2,3)]):
   cases.append(dict(key=f'{key}-pair{n}',brief=item['judging_prompt'],brief_id=key,kind='sample',
    split='validation' if key in plan['validation_briefs'] else 'development',images=[candidates[a]['path'],candidates[b]['path']],candidates=[candidates[a],candidates[b]],expected=None))
 fixtures=root/'fixtures';fixtures.mkdir(parents=True,exist_ok=True);correct=chart_fixture(fixtures);wrong=chart_fixture(fixtures,True);blank=fixtures/'blank.png';Image.new('RGB',(960,640),'#f9f5eb').save(blank)
 for name,pair,answer in [('data',[correct,wrong],0),('blank',[correct,blank],0),('identical',[correct,correct],'tie')]:
  cases.append(dict(key='control-'+name,kind='control',brief=PREVIEW_BRIEFS[0]['prompt'],images=[str(p.resolve()) for p in pair],expected=answer))
 cases.append(dict(cases[0],key='repeat-order',kind='repeat',repeat_of=cases[0]['key']))
 write_packets(source,root,cases)
 write_json(source/'references.json',dict(refs=refs,note='User blog references and generated detailed alternatives; all are blinded candidates, none receive automatic quality labels.'))

if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--source',type=Path,default=Path('art-runs/sketch-calibration-v2'));p.add_argument('--panel',type=Path,default=Path('art-runs/sketch-panel-v2'));args=p.parse_args();prepare(args.source,args.panel)
