"""Sequential image reviews with case-bound entries the CLI cannot overwrite."""
import argparse
import fcntl
import hashlib
import json
import secrets
import time
from contextlib import contextmanager
from pathlib import Path


def digest(value):
    return hashlib.sha256(json.dumps(value,sort_keys=True,separators=(',',':')).encode()).hexdigest()


def read(path):
    return json.loads(path.read_text())


def save(path,value):
    temporary=path.with_suffix(path.suffix+'.tmp')
    temporary.write_text(json.dumps(value,indent=2)+'\n')
    temporary.replace(path)


@contextmanager
def locked(root):
    with (root/'session.lock').open('a') as stream:
        fcntl.flock(stream,fcntl.LOCK_EX)
        yield


def entries(root,session):
    rows=[];previous=None
    for index,case in enumerate(session['cases']):
        path=root/'entries'/f'{index+1:03d}.json'
        if not path.exists():break
        row=read(path);payload={k:v for k,v in row.items() if k!='entry_digest'}
        if row['case_id']!=case['case_id'] or row['index']!=index or row['previous_digest']!=previous or digest(payload)!=row['entry_digest']:
            raise ValueError('Review history changed or has an invalid case binding')
        if row['image_sha256']!=case['image_sha256']:
            raise ValueError('Committed image does not match the session')
        rows.append(row);previous=row['entry_digest']
    if len(list((root/'entries').glob('*.json')))!=len(rows):
        raise ValueError('Review history contains skipped or extra cases')
    return rows


def next_case(root):
    with locked(root):
        session=read(root/'session.json');rows=entries(root,session)
        if len(rows)==len(session['cases']):return dict(complete=True,committed=len(rows))
        case=session['cases'][len(rows)]
        if hashlib.sha256(Path(case['image']).read_bytes()).hexdigest()!=case['image_sha256']:
            raise ValueError('Current image bytes changed')
        path=root/'pending.json'
        if path.exists():
            pending=read(path)
            if pending['case_id']!=case['case_id'] or pending['index']!=len(rows):
                raise ValueError('Pending case does not match committed history')
        else:
            pending=dict(case_id=case['case_id'],index=len(rows),receipt=secrets.token_hex(16),issued_at=time.time())
            save(path,pending)
        return dict(complete=False,case_id=case['case_id'],brief=case['brief'],image=case['image'],
                    image_sha256=case['image_sha256'],receipt=pending['receipt'],
                    instruction='Inspect this image now and commit this case before requesting another. Do not revise earlier entries.')


def commit(root,answer):
    with locked(root):
        session=read(root/'session.json');rows=entries(root,session)
        if len(rows)==len(session['cases']):raise ValueError('Session is already complete')
        case=session['cases'][len(rows)];pending=read(root/'pending.json')
        for field,expected in [('case_id',case['case_id']),('image_sha256',case['image_sha256']),('receipt',pending['receipt'])]:
            if answer.get(field)!=expected:raise ValueError('Answer has the wrong '+field)
        if hashlib.sha256(Path(case['image']).read_bytes()).hexdigest()!=case['image_sha256']:
            raise ValueError('Image changed after dispatch')
        if answer.get('choice') not in ('A','B','tie','abstain'):
            raise ValueError('Invalid choice')
        for field in ('observation_a','observation_b'):
            if not isinstance(answer.get(field),str) or not 1<=len(answer[field])<=600:
                raise ValueError('Provide a concise visible observation for both panels')
        row={k:answer[k] for k in ('case_id','image_sha256','receipt','choice','observation_a','observation_b')}
        row.update(index=len(rows),issued_at=pending['issued_at'],committed_at=time.time(),
                   previous_digest=rows[-1]['entry_digest'] if rows else None)
        row['entry_digest']=digest(row)
        path=root/'entries'/f'{len(rows)+1:03d}.json';path.parent.mkdir(exist_ok=True)
        with path.open('x') as stream:stream.write(json.dumps(row,indent=2)+'\n')
        (root/'pending.json').unlink()
        return dict(committed=case['case_id'],entries=len(rows)+1,total=len(session['cases']))


def main():
    parser=argparse.ArgumentParser();parser.add_argument('command',choices=['next','commit','verify'])
    parser.add_argument('--session',type=Path,required=True);parser.add_argument('--input',type=Path)
    args=parser.parse_args()
    if args.command=='next':result=next_case(args.session)
    elif args.command=='commit':
        if args.input is None:parser.error('commit requires --input')
        result=commit(args.session,read(args.input))
    else:
        with locked(args.session):
            session=read(args.session/'session.json');rows=entries(args.session,session)
            result=dict(committed=len(rows),total=len(session['cases']),complete=len(rows)==len(session['cases']))
    print(json.dumps(result,indent=2))


if __name__=='__main__':main()
