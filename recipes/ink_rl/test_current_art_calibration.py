import asyncio
import json

import pytest

from . import current_art_calibration as calibration


GATE=dict(minimum_consensus_pairs=10,minimum_validation_pairs=3,minimum_agreement=.8,
          minimum_validation_agreement=.8,maximum_rejected_fraction=.01)


def review_rows():
    return [dict(split='validation' if i<3 else 'development',agreement=i<8) for i in range(10)]


def evaluate(rows=None,health=None,calls=120,rejected=0,controls=True):
    return calibration.review_gate(review_rows() if rows is None else rows,
        {'a':dict(controls_correct=3,controls_total=3,order_consistent=True)} if health is None else health,
        {'passed':controls},calls,rejected,GATE)


def test_passing_threshold_does_not_replace_minimum_evidence():
    assert evaluate()['passed']
    assert not evaluate(rows=review_rows()[:5])['passed']


def test_validation_cannot_be_hidden_by_pooled_agreement():
    rows=review_rows();rows[0]['agreement']=False;rows[9]['agreement']=True
    result=evaluate(rows=rows)
    assert result['agreement']==.8 and not result['passed']
    assert not result['checks']['validation_agreement']


@pytest.mark.parametrize('health',[
    {},
    {'a':dict(controls_correct=2,controls_total=3,order_consistent=True)},
    {'a':dict(controls_correct=3,controls_total=3,order_consistent=False)},
])
def test_failed_or_missing_reviewers_block(health):
    assert not evaluate(health=health)['passed']


def test_api_failures_block():
    assert not evaluate(controls=False)['passed']
    assert not evaluate(calls=119)['passed']
    assert not evaluate(rejected=2)['passed']


def test_partial_grading_cannot_erase_request_history(tmp_path):
    (tmp_path/'grading-preflight.json').write_text('{}')
    with pytest.raises(ValueError,match='Prior grading attempt'):
        asyncio.run(calibration.grade(tmp_path,{}))


def test_frozen_plan_round_trip_and_change_detection(tmp_path,monkeypatch):
    checkpoint=tmp_path/'checkpoint.json'
    checkpoint.write_text(json.dumps(dict(step=4,config=dict(
        generation_prompt_hash=calibration.generation_prompt_hash(),
        judge_prompt_hash=calibration.protocol_hash(calibration.PROTOCOL)))))
    monkeypatch.setattr(calibration,'CHECKPOINT',checkpoint)
    root=tmp_path/'calibration';first=calibration.prepare(root)
    assert calibration.prepare(root)==first
    changed=json.loads((root/'plan.json').read_text());changed['seed']+=1
    (root/'plan.json').write_text(json.dumps(changed))
    with pytest.raises(ValueError,match='Frozen calibration plan differs'):
        calibration.prepare(root)
