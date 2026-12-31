"""Public counts from frozen prompt manifests, separate from sampled drawings."""
from collections import Counter

THEMES = {
    'hogwarts':'Hogwarts', 'books':'Books', 'cafes':'Cafés', 'animals':'Animals',
    'flowers':'Flowers', 'desk_setups':'Desk setups', 'landscapes':'Landscapes',
    'scientific_objects':'Scientific objects', 'training_curves':'Training curves',
    'statecharts':'Statecharts', 'flowcharts':'Flowcharts',
    'system_architecture':'System design', 'databases':'Databases',
    'chip_design':'Chip design', 'mathematics':'Mathematics', 'geometry':'Geometry',
}


def summarize(splits, version, cards=()):
    """A prompt is counted once; training attempts and render success are separate."""
    if not splits or not all(isinstance(splits.get(s),list) for s in ('train','heldout')):
        return None
    train,heldout=splits['train'],splits['heldout']
    themes=[]
    domains={row.get('domain','uncategorized') for row in train+heldout}
    for domain in sorted(domains,key=lambda d:(list(THEMES).index(d) if d in THEMES else len(THEMES),d)):
        rows={split:[r for r in splits[split] if r.get('domain','uncategorized')==domain] for split in splits}
        kind=next((r.get('kind') for r in rows['train']+rows['heldout']),None)
        attempts=[c for c in cards if c.get('domain')==domain]
        themes.append(dict(id=domain,label=THEMES.get(domain,domain.replace('_',' ').title()),kind=kind,
            train=len(rows['train']),heldout=len(rows['heldout']),
            attempts=len(attempts),rendered=sum(bool(c.get('valid')) for c in attempts),
            examples=[r.get('subject',r.get('prompt','')) for r in rows['train'][:3]]))
    return dict(version=version,train=len(train),heldout=len(heldout),themes=themes,
        by_kind={s:dict(Counter(r.get('kind','unknown') for r in splits[s])) for s in ('train','heldout')},
        attempts=len(cards),rendered=sum(bool(c.get('valid')) for c in cards))
