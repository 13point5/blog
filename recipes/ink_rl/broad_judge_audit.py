"""Full-size numerical, connection and layout controls for the continuous judge."""
from __future__ import annotations
import argparse,asyncio,json,os,random
from pathlib import Path
from PIL import Image
from . import art
from .panel_review import chart_fixture
from .normal_probe import PREVIEW_BRIEFS
from .run import write_json,preflight
from .verifier import Verifier,protocol_hash
from .judge_audit import audit

PROTOCOL='openverify-broad-v4'

def fixtures(root):
    root.mkdir(parents=True,exist_ok=True)
    correct=chart_fixture(root);wrong=chart_fixture(root,True)
    Image.new('RGB',(960,640),'#f9f5eb').save(root/'blank.png')
    rng=random.Random(713)
    scribble={'viewBox':'0 0 960 640','description':'Unstructured crossing strokes','strokes':[
        {'d':f'M{rng.randrange(60,900)} {rng.randrange(70,570)}L{rng.randrange(60,900)} {rng.randrange(70,570)}','width':2} for _ in range(50)]}
    art.save(art.render(json.dumps(scribble),'diagram'),root/'scribble')
    graph={'viewBox':'0 0 960 640','description':'Queued to Running to Completed statechart','strokes':[
        {'d':'M90 210H290V350H90Z M380 210H580V350H380Z M670 210H900V350H670Z','width':2},
        {'d':'M290 280H380 M580 280H670','width':2},
        {'d':'M380 280L365 273V287Z M670 280L655 273V287Z','fill':'#211f1c'},
        {'d':'M80 280H90 M67 280a6 6 0 1 0 12 0a6 6 0 1 0 -12 0','fill':'#211f1c'},
        {'d':'M680 220H890V340H680Z','width':1}],
        'labels':[{'x':190,'y':290,'text':'Queued','size':28,'anchor':'middle'},
                  {'x':480,'y':290,'text':'Running','size':28,'anchor':'middle'},
                  {'x':785,'y':290,'text':'Completed','size':28,'anchor':'middle'},
                  {'x':335,'y':257,'text':'start','size':22,'anchor':'middle'},
                  {'x':625,'y':257,'text':'finish','size':22,'anchor':'middle'},
                  {'x':480,'y':110,'text':'Training lifecycle','size':34,'anchor':'middle'}]}
    art.save(art.render(json.dumps(graph),'diagram'),root/'graph-correct')
    reversed_graph=json.loads(json.dumps(graph));reversed_graph['strokes'][2]['d']='M290 280L305 273V287Z M580 280L595 273V287Z'
    art.save(art.render(json.dumps(reversed_graph),'diagram'),root/'graph-wrong')
    crowded=json.loads(json.dumps(graph))
    for label in crowded['labels'][:3]:label['x']=335;label['y']=280;label['size']=38
    art.save(art.render(json.dumps(crowded),'diagram'),root/'graph-collision')
    chart=json.loads(correct.with_suffix('.json').read_text())
    for label in chart['labels']:
        label.update(x=480,y=320,rotate=0)
    art.save(art.render(json.dumps(chart),'diagram'),root/'chart-collision')
    controls=[dict(id='reward-data',image='chart-correct.png',prompt=PREVIEW_BRIEFS[0]['prompt'],
        blank='blank.png',scribble='scribble.png',wrong_subject='graph-correct.png',wrong_data='chart-wrong.png',
        layout_collision='chart-collision.png',controls=['blank','scribble','wrong_subject','identical','wrong_data','layout_collision']),
        dict(id='state-layout',image='graph-correct.png',
        prompt='Draw exactly Queued → Running (start) and Running → Completed (finish). An initial dot points to Queued; Completed has a double border. Keep labels legibly centered inside their own boxes, with padding. Transition labels must avoid arrows and other text. Use precise ink outlines.',
        blank='blank.png',scribble='scribble.png',wrong_subject='chart-correct.png',wrong_connection='graph-wrong.png',
        layout_collision='graph-collision.png',controls=['blank','scribble','wrong_subject','identical','wrong_connection','layout_collision'])]
    write_json(root/'controls.json',controls)
    write_json(root/'provenance.json',dict(dataset='v4',known_controls=True,seed=713,note='Procedural fixtures with known numerical, arrow-direction and text-overlap defects. Not model held-out art.'))

async def run(args):
    preflight();fixtures(args.fixtures)
    if args.protocol=='openverify-sketch-v5':
        from .schema_controls import add
        add(args.fixtures)
    judge=Verifier(args.concurrency,repeats=2,protocol=args.protocol)
    try:
        result=await audit(judge,args.fixtures,args.out)
        result['dataset']='v4';result['full_size_controls']=True
        write_json(args.out,result)
    finally:judge.close()


def main():
    p=argparse.ArgumentParser();p.add_argument('--fixtures',type=Path,required=True);p.add_argument('--out',type=Path,required=True)
    p.add_argument('--protocol',choices=('openverify-broad-v4','openverify-sketch-v5'),default=PROTOCOL)
    p.add_argument('--key-file',type=Path,default=Path('/workspace/.secrets/tinker_api_key'));p.add_argument('--concurrency',type=int,default=32)
    args=p.parse_args();os.environ['TINKER_API_KEY']=args.key_file.read_text().strip();asyncio.run(run(args))

if __name__=='__main__':main()
