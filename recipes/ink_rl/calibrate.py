"""Compare the pinned upstream prompt with the ink adaptation on fixed images.

Upstream code is loaded from a separate reviewed checkout, never vendored here.
Both arms use the explicitly free Inkling model, low effort, 8192 tokens,
448-pixel images, A–T expected grades, A–J pointwise grades and four pair passes.
"""
import argparse
import asyncio
import hashlib
import importlib.util
import json
import os
import subprocess
import sys
from pathlib import Path

from llm_verifier import fine_grained_reward as fgr
from .verifier import Verifier, FREE_MODEL, Scores, expected_score, grade_details, fitted_png, protocol_hash
from .judge_audit import audit, precision_audit, JudgeAuditError
from .run import preflight,write_json

UPSTREAM_COMMIT='218f586e784bc771a0f6c7fcf0b33d8ded868d37'


def load_upstream(path):
    actual=subprocess.check_output(['git','-C',str(path),'rev-parse','HEAD'],text=True).strip()
    if actual!=UPSTREAM_COMMIT:raise ValueError('upstream checkout differs from reviewed commit')
    spec=importlib.util.spec_from_file_location('openverify_prompt_reference',Path(path)/'verifier.py')
    module=importlib.util.module_from_spec(spec);sys.modules[spec.name]=module;spec.loader.exec_module(module)
    return module


class OriginalVerifier(Verifier):
    def __init__(self,upstream,concurrency):
        super().__init__(concurrency,repeats=2,protocol='openverify-ink-v2')
        self.upstream=upstream;self.protocol='openverify-original';self.criteria=upstream.DEFAULT_CRITERIA

    def compare(self,request,first,second,criterion):
        name,description=criterion;upstream=self.upstream
        prompt=fgr.build_prompt(request,upstream.SLOT_A,upstream.SLOT_B,
            dict(name=name,description=description),upstream.pairwise_note(20),n_images=2)
        text,tokens,probs=fgr.call_deepseek(self.client,prompt,model=FREE_MODEL,
                                          images=[fitted_png(p,448) for p in (first,second)])
        tags=('<score_A>','<score_B>');details=[grade_details(tokens,probs,t) for t in tags]
        return Scores([expected_score(text,tokens,probs,t) for t in tags],
                      [v[0] for v in details],[v[1] for v in details])

    def discrete_score(self,request,image,criterion):
        text,_,_=fgr.call_deepseek(self.client,self.upstream.absolute_prompt(request,criterion),
                                  model=FREE_MODEL,images=[fitted_png(image,448)])
        score=self.upstream.extract_letter_score(text)
        if score is None:raise ValueError('upstream absolute prompt returned no valid A-J grade')
        return score


async def execute(args):
    upstream=load_upstream(args.upstream);root=Path(args.out);root.mkdir(parents=True,exist_ok=True)
    write_json(root/'protocol.json',dict(upstream_commit=UPSTREAM_COMMIT,model=FREE_MODEL,
        effort='low',max_tokens=8192,temperature=1,image_size=448,pair_passes=4,
        fine_scale='A-T expected probability',pointwise_scale='A-J sampled letter',
        ink_prompt_hash=protocol_hash('openverify-ink-v2'),
        controls_sha256=hashlib.sha256((args.fixtures/'controls.json').read_bytes()).hexdigest(),
        precision_sha256=hashlib.sha256((args.fixtures/'precision.json').read_bytes()).hexdigest(),
        note='Watercolor wording is the literal upstream arm; ink wording is the site adaptation.'))
    for name in ('original','ink'):
        judge=OriginalVerifier(upstream,args.concurrency) if name=='original' else Verifier(
            args.concurrency,repeats=2,protocol='openverify-ink-v2')
        try:
            control=root/f'{name}-controls.json'
            if not control.exists():
                try:await audit(judge,args.fixtures,control)
                except JudgeAuditError:pass  # Preserve and compare a failed arm; never turn it into a pass.
            precision=root/f'{name}-precision.json'
            if not precision.exists():await precision_audit(judge,args.fixtures,precision)
        finally:judge.close()
    summary={name:dict(controls=json.loads((root/f'{name}-controls.json').read_text()),
                       precision=json.loads((root/f'{name}-precision.json').read_text()))
             for name in ('original','ink')}
    for arm in summary.values():arm['controls'].pop('rows',None)
    write_json(root/'comparison.json',summary)


def main():
    p=argparse.ArgumentParser();p.add_argument('--upstream',type=Path,required=True)
    p.add_argument('--fixtures',type=Path,required=True);p.add_argument('--out',type=Path,required=True)
    p.add_argument('--key-file',type=Path,required=True);p.add_argument('--concurrency',type=int,default=16)
    args=p.parse_args();os.environ['TINKER_API_KEY']=args.key_file.read_text().strip()
    preflight();asyncio.run(execute(args))


if __name__=='__main__':main()
