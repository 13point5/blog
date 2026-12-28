import hashlib
import json

import pytest

from . import review_ledger as ledger


@pytest.fixture
def session(tmp_path):
    cases=[]
    for i in range(2):
        image=tmp_path/f'{i}.png';image.write_bytes(f'image-{i}'.encode())
        cases.append(dict(case_id=f'case-{i+1}',brief='Draw a book',image=str(image),image_sha256=hashlib.sha256(image.read_bytes()).hexdigest()))
    (tmp_path/'session.json').write_text(json.dumps(dict(cases=cases)))
    return tmp_path


def answer(current):
    return {**{k:current[k] for k in ('case_id','image_sha256','receipt')},
            'choice':'tie','observation_a':'A book.','observation_b':'A book.'}


def test_next_does_not_advance_before_commit(session):
    first=ledger.next_case(session)
    assert ledger.next_case(session)==first
    ledger.commit(session,answer(first))
    assert ledger.next_case(session)['case_id']=='case-2'


@pytest.mark.parametrize('field',['case_id','image_sha256','receipt'])
def test_cross_case_answer_is_rejected(session,field):
    current=ledger.next_case(session);row=answer(current);row[field]='wrong'
    with pytest.raises(ValueError,match='wrong'):ledger.commit(session,row)
    assert ledger.next_case(session)==current


def test_image_change_is_rejected(session):
    current=ledger.next_case(session)
    (session/'0.png').write_bytes(b'changed')
    with pytest.raises(ValueError,match='Image changed'):ledger.commit(session,answer(current))


def test_edited_history_is_rejected(session):
    current=ledger.next_case(session);ledger.commit(session,answer(current))
    path=session/'entries/001.json';row=json.loads(path.read_text());row['choice']='A';path.write_text(json.dumps(row))
    with pytest.raises(ValueError,match='history changed'):ledger.next_case(session)


def test_replay_cannot_overwrite_committed_entry(session):
    current=ledger.next_case(session);row=answer(current);ledger.commit(session,row)
    ledger.next_case(session)
    with pytest.raises(ValueError,match='wrong case_id'):ledger.commit(session,row)
    assert json.loads((session/'entries/001.json').read_text())['case_id']=='case-1'
