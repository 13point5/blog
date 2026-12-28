"""Read private human votes without running a model or changing any training gate."""
import hashlib
import json
from collections import defaultdict
from pathlib import Path

import httpx


def main():
    root = Path('/workspace/blog/art-runs/human-preferences-v1')
    manifest = json.loads((root / 'private-manifest.json').read_text())
    token = Path('/workspace/.secrets/ink_dashboard_ingest_token').read_text().strip()
    with httpx.Client(timeout=30, follow_redirects=False) as client:
        response = client.get('https://ink-lab-training.safe-goby-3186.chatgpt.site/api/review/admin',
                              headers={'Authorization': 'Bearer ' + token})
        response.raise_for_status()
        exported = response.json()
    if exported['packet_id'] != manifest['id'] or exported.get('truncated'):
        raise ValueError('Unexpected packet or incomplete export; do not infer completion.')
    raw = json.dumps(exported, sort_keys=True, separators=(',', ':')).encode()
    digest = hashlib.sha256(raw).hexdigest()
    snapshots = root / 'vote-snapshots'
    snapshots.mkdir(exist_ok=True)
    snapshot = snapshots / (digest + '.json')
    if not snapshot.exists():
        snapshot.write_bytes(raw + b'\n')
        snapshot.chmod(0o600)
    cases = {c['id']: c for c in manifest['cases']}
    by_user = defaultdict(list)
    for event in exported['events']:
        if event['case_id'] not in cases:
            raise ValueError('Vote references an unknown case')
        by_user[event['user_id']].append(event)
    reviewers = []
    for user, events in by_user.items():
        first, latest = {}, {}
        for event in sorted(events, key=lambda v: v['sequence']):
            first.setdefault(event['case_id'], event)
            latest[event['case_id']] = event
        checks = []
        for c in manifest['cases']:
            if c['kind'] != 'control':
                continue
            expected = c['expected'] if isinstance(c['expected'], str) else ('A' if c['order'][0] == c['expected'] else 'B')
            checks.append(dict(case_id=c['id'], expected=expected,
                               first_choice=first.get(c['id'], {}).get('choice'),
                               latest_choice=latest.get(c['id'], {}).get('choice'),
                               first_correct=first.get(c['id'], {}).get('choice') == expected,
                               latest_correct=latest.get(c['id'], {}).get('choice') == expected))
        reviewers.append(dict(review_code=user[:8], user_id=user, answered=len(latest), total=len(cases),
                              complete=len(latest) == len(cases), skipped=sum(v['choice'] == 'skip' for v in latest.values()),
                              artwork_answered=sum(cases[k]['kind'] == 'artwork' for k in latest),
                              control_checks=checks, all_controls_correct=all(c['first_correct'] and c['latest_correct'] for c in checks),
                              revision_events=len(events)-len(latest)))
    report = dict(packet_id=manifest['id'], snapshot=str(snapshot), event_count=len(exported['events']),
                  reviewers=reviewers, split='development_only', artistic_alignment_measured=False,
                  training_resume_approved=False, tinker_api_calls=0,
                  note='Keep reviewers separate. Inspect failed or revised controls. Do not infer held-out alignment or clear the stop latch from these development preferences.')
    (root / 'human-report.json').write_text(json.dumps(report, indent=2) + '\n')
    (root / 'human-report.json').chmod(0o600)
    print(json.dumps(dict(packet=manifest['id'], event_count=len(exported['events']),
                          reviewers=[{k:r[k] for k in ['review_code','answered','total','complete','skipped','all_controls_correct']} for r in reviewers],
                          training_resume_approved=False)))


if __name__ == '__main__':
    main()
