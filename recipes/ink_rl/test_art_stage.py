from argparse import Namespace
from .prompts import dataset
from .run import evaluation_config,evaluation_items
from .supervise import review_initial_audit
from .test_supervise_broad import supervisor,audit_report
from .verifier import protocol_hash


def test_stage_contains_only_art_and_preserves_scenarios():
    for split,count in [('train',384),('heldout',24)]:
        full=dataset(split,'v5');rows=dataset(split,'v5-art')
        assert len(rows)==count
        assert rows==[r for r in full if r['kind']=='illustration']
        assert len({r['domain'] for r in rows})==8


def test_filtered_baseline_keeps_original_sampling_seeds():
    args=Namespace(dataset='v5-art',seed=17,max_tokens=32768)
    cfg=evaluation_config(args);full=evaluation_items('v5')
    for item in cfg['prompts']:
        index=next(i for i,row in enumerate(full) if row['id']==item['id'])
        assert cfg['sampling_seeds'][item['id']]==17+index
    assert len(cfg['sampling_seeds'])==24
    assert len({r['domain'] for r in cfg['prompts'][:8]})==8


def test_art_only_approval_cannot_start_mixed_training(supervisor):
    s=supervisor;protocol='openverify-sketch-v5'
    report=audit_report();report.update(dataset='v5-art',scope='illustration',protocol=protocol,prompt_hash=protocol_hash(protocol))
    keep={'blank','scribble','wrong_subject','identical'}
    report['rows']=[r for r in report['rows'] if r['control'] in keep]
    report['comparisons']=report['api_calls']=len(report['rows'])
    assert review_initial_audit(report,protocol) is report
    s.config.update(dataset='v5',judge_protocol=protocol)
    from .supervise import write_json
    write_json(s.root/s.config['initial_audit'],report)
    state=s.tick()
    assert state['state']=='blocked'
    assert 'scope' in state['reason']
    assert not s.launched
