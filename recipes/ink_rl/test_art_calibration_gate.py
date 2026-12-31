from copy import deepcopy
import pytest
from .supervise import review_art_calibration
from .judge_audit import JudgeAuditError
from .run import generation_prompt_hash
from .verifier import protocol_hash

PROTOCOL='openverify-sketch-v5'

def passing_report():
    return dict(passed=True,protocol=PROTOCOL,prompt_hash=protocol_hash(PROTOCOL),
        generation_prompt_hash=generation_prompt_hash(),api_calls=288,rejected_fraction=0,
        reviewer_checks={k:dict(controls_total=3,controls_correct=3,order_consistent=True) for k in ('a','b')},
        comparisons=[dict(key=str(i),split='validation' if i<5 else 'development',panel_choice=0,api_choice=0,reviewer_score_gaps=[1,1]) for i in range(12)])

def test_gate_accepts_current_blinded_evidence():
    r=passing_report();assert review_art_calibration(r,PROTOCOL) is r

@pytest.mark.parametrize('mutation',[
    lambda r:r.update(passed=False),
    lambda r:r.update(prompt_hash='old protocol'),
    lambda r:r.update(generation_prompt_hash='old detailed style'),
    lambda r:r['reviewer_checks']['b'].update(controls_correct=2),
    lambda r:r['reviewer_checks']['a'].update(order_consistent=False),
    lambda r:r.update(comparisons=r['comparisons'][:8]),
    lambda r:[row.update(api_choice=1) for row in r['comparisons'][:3]],
    lambda r:r.update(rejected_fraction=.02),
    lambda r:r.update(api_calls=12),
])
def test_passed_flag_cannot_bypass_evidence(mutation):
    r=passing_report();mutation(r)
    with pytest.raises(JudgeAuditError):review_art_calibration(r,PROTOCOL)
