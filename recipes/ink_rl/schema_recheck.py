"""Regression on the actual schema pair that the earlier judge misranked."""
import asyncio,json,os
from pathlib import Path
from .verifier import Verifier,protocol_hash
from .run import preflight,write_json
from .normal_probe import PREVIEW_BRIEFS

async def run():
 preflight();v=Verifier(16,repeats=2,protocol='openverify-sketch-v5')
 try:
  images=[Path(f'art-runs/hint-calibration-v1/preview-database-hint{level}/base-01/art.png').read_bytes() for level in (0,2)]
  scores,rows=await v.score(next(r['prompt'] for r in PREVIEW_BRIEFS if r['id']=='preview-database'),images)
  semantic=[r for r in rows if r['criterion']=='Brief and semantic fidelity'];values=[sum(r['scores'][0 if r['a']==i else 1] for r in semantic)/len(semantic) for i in range(2)]
  result=dict(passed=scores[1]>scores[0]+.02 and values[1]>values[0]+.10,scores=scores,semantic_scores=values,
      protocol=v.protocol,prompt_hash=protocol_hash(v.protocol),calls=v.request_count,rejected=v.rejected_grades,rows=rows,
      note='Development regression discovered by two blind reviewers. Fresh library/project schemas validate transfer separately.')
  write_json(Path('art-runs/schema-regression-v5.json'),result);print(json.dumps({k:x for k,x in result.items() if k!='rows'}))
 finally:v.close()
if __name__=='__main__':
 os.environ['TINKER_API_KEY']=Path('/workspace/.secrets/tinker_api_key').read_text().strip();asyncio.run(run())
