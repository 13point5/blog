"""Full-size text/geometry boundaries and compatibility with frozen old splits."""
import json
import pytest
from . import art, prompts


def figure(**changes):
    data=dict(viewBox='0 0 960 640',description='A labeled plot.',
        strokes=[{'d':'M80 70V540H890','width':2},
                 {'d':'M80 490L350 320L620 250L890 190','width':2.5,'dash':[7,4]},
                 {'d':'M870 185L890 190L875 205Z','fill':'#211f1c','opacity':.8}],
        labels=[{'x':480,'y':590,'text':'Step <script> & reward\nValidation','size':24,
                 'anchor':'middle','font':'sans'},
                {'x':36,'y':310,'text':'Reward','size':24,'rotate':-90,'anchor':'middle'}])
    return {**data,**changes}


def test_full_size_art_renders_labels_fill_and_varied_paths_without_markup_execution():
    drawing=art.render(json.dumps(figure()),'diagram')
    assert drawing.png.startswith(b'\x89PNG')
    assert 'width="960" height="640"' in drawing.svg
    assert '<script>' not in drawing.svg and '&lt;script&gt;' in drawing.svg
    assert 'stroke-dasharray="7 4"' in drawing.svg and '<tspan' in drawing.svg
    assert .001<drawing.ink_fraction<.2


@pytest.mark.parametrize('changes',[
    {'labels':[{'x':100,'y':100,'text':'x','href':'https://example.test'}]},
    {'labels':[{'x':float('nan'),'y':100,'text':'x'}]},
    {'labels':[{'x':100,'y':100,'text':'x','size':100000}]},
    {'strokes':[{'d':'M10 10L200 200','stroke':'url(https://example.test)'}]},
    {'strokes':[{'d':'M10 10L200 200','width':float('inf')}]},
    {'strokes':[{'d':'M10 10L200 200','onload':'alert(1)'}]},
    {'strokes':['M-1000 -1000L2000 2000']},
    {'strokes':['M10 10L10.01 10.01'],'labels':[]},
])
def test_rejects_unsafe_or_invalid_normal_figures(changes):
    with pytest.raises(ValueError):art.render(json.dumps(figure(**changes)),'illustration')


def test_small_intentional_canvas_bleed_is_supported():
    data=figure(strokes=['M50 620L100 655L150 620Z'])
    assert art.render(json.dumps(data),'illustration').png


def test_new_kinds_do_not_change_frozen_old_prompt_counts():
    for version,counts in [('pilot',(48,12)),('v2',(256,50)),('v3',(256,50))]:
        rows=[prompts.dataset(split,version) for split in ('train','heldout')]
        assert tuple(map(len,rows))==counts
        assert {item['kind'] for split in rows for item in split}=={'cover','icon'}
