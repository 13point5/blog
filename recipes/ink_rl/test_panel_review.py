"""Verify blinding, order inversion and fail-closed review import."""
import json
from pathlib import Path
import pytest
from .panel_review import RUBRIC, prepare, aggregate
from .normal_probe import PREVIEW_BRIEFS
from .run import write_json


def packet_fixture(tmp_path):
    source=tmp_path/'source';out=tmp_path/'panel'
    write_json(source/'plan.json',{'items':PREVIEW_BRIEFS[:2]})
    from PIL import Image
    for item in PREVIEW_BRIEFS[:2]:
        for i in range(2):
            folder=source/item['id']/f'base-{i:02d}'
            write_json(folder/'record.json',{'valid':True})
            Image.new('RGB',(960,640),'white' if i else 'black').save(folder/'art.png')
    prepare(source,out)
    manifest=json.loads((out/'private-manifest.json').read_text())
    for reviewer,mapping in manifest['reviewers'].items():
        rows=[]
        for identifier,info in mapping.items():
            winner=info['expected'] if info['kind']=='control' else 0
            choice=winner if winner=='tie' else ('A' if info['order'][0]==winner else 'B')
            rows.append(dict(case_id=identifier,choice=choice,confidence='high',
                scores_a={k:3 for k in RUBRIC['dimensions']},scores_b={k:4 for k in RUBRIC['dimensions']},
                correctness_a='pass',correctness_b='pass',evidence=['Visible test fixture.']))
            rows[-1].update(layout_issues_a=[],layout_issues_b=[])
        write_json(out/f'reviewer-{reviewer}'/'review.json',dict(reviewer=reviewer,reviews=rows))
    return out,manifest


def test_packets_hide_identity_and_reverse_duplicate_order(tmp_path):
    out,manifest=packet_fixture(tmp_path)
    for reviewer,mapping in manifest['reviewers'].items():
        packet=json.loads((out/f'reviewer-{reviewer}'/'packet.json').read_text())
        for case in packet['cases']:
            assert set(case)=={'case_id','brief','image_a','image_b'}
            for name in ('image_a','image_b'):
                assert Path(case[name]).parent==out/f'reviewer-{reviewer}'
                assert Path(case[name]).is_file()
        original=next(v for v in mapping.values() if v['key']=='preview-reward')
        repeated=next(v for v in mapping.values() if v['kind']=='repeat')
        assert repeated['order']==original['order'][::-1]
    with pytest.raises(ValueError,match='fresh packet'):
        prepare(tmp_path/'source',out)


def test_aggregation_decodes_labels_before_comparing(tmp_path):
    out,manifest=packet_fixture(tmp_path)
    report=aggregate(out)
    assert report['agreement_pairs']==report['sample_pairs']==2
    assert report['training_updates']==0
    assert not report['heldout_model_evaluation']
    for reviewer,health in report['reviewer_checks'].items():
        assert health==dict(controls_correct=3,controls_total=3,order_consistent=True)
        assert report['reviews'][reviewer]['preview-reward']['choice']==0
        info=next(v for v in manifest['reviewers'][reviewer].values() if v['key']=='preview-reward')
        expected=3 if info['order'][0]==0 else 4
        assert report['reviews'][reviewer]['preview-reward']['candidates'][0]['weighted_score']==pytest.approx(expected)


def test_incomplete_or_invalid_review_is_rejected(tmp_path):
    out,_=packet_fixture(tmp_path);path=out/'reviewer-a'/'review.json'
    result=json.loads(path.read_text());original=json.loads(path.read_text())
    result['reviews'].pop();write_json(path,result)
    with pytest.raises(ValueError,match='Incomplete'):aggregate(out)
    original['reviews'][0]['scores_a']['fidelity']=float('nan');write_json(path,original)
    with pytest.raises(ValueError,match='Invalid reviewer scores'):aggregate(out)
