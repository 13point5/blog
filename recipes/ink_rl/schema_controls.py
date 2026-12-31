"""Fresh field-attachment and overlap controls, separate from art train/eval prompts."""
from copy import deepcopy
import json
from pathlib import Path
from . import art
from .run import write_json


def add(root):
    controls=json.loads((root/'controls.json').read_text())
    definitions=[
        dict(id='library-fields',tables=[(100,80,310,'Book',['book_id  PK','title']),(100,350,310,'Loan',['loan_id  PK','book_id  FK','member_id  FK']),(580,350,310,'Member',['member_id  PK','name'])],
             links=['M100 477H55V162H100','M410 522H495V432H580'],
             heads=['M100 162L88 156V168Z','M580 432L568 426V438Z'],
             wrong='M410 522H495V477H580',wrong_head='M580 477L568 471V483Z',
             prompt='Draw Book(book_id PK, title), Loan(loan_id PK, book_id FK, member_id FK), and Member(member_id PK, name). Show exactly Loan.book_id → Book.book_id and Loan.member_id → Member.member_id. Arrows point from each FK row to the referenced PK row, many to one. Attach to the exact field rows, not a different row or generic table border. Keep labels inside their tables with padding and no line crossing text.'),
        dict(id='project-fields',tables=[(40,180,250,'Project',['project_id  PK','name']),(350,180,260,'Task',['task_id  PK','project_id  FK']),(670,180,250,'Event',['event_id  PK','task_id  FK'])],
             links=['M350 307H320V262H290','M670 307H640V262H610'],
             heads=['M290 262L302 256V268Z','M610 262L622 256V268Z'],
             wrong='M670 307H640V307H610',wrong_head='M610 307L622 301V313Z',
             prompt='Draw Project(project_id PK, name), Task(task_id PK, project_id FK), and Event(event_id PK, task_id FK). Show exactly Task.project_id → Project.project_id and Event.task_id → Task.task_id. Each FK has a many-to-one relationship with its referenced PK. Arrowheads and lines must attach to the exact field rows; keep all text readable inside its own table and route connectors outside the text.')]
    for spec in definitions:
        strokes=[];labels=[]
        for x,y,w,name,rows in spec['tables']:
            h=65+45*len(rows);strokes.append(dict(d=f'M{x} {y}h{w}v{h}h{-w}Z M{x} {y+55}h{w}',width=1.8))
            labels.append(dict(x=x+w/2,y=y+37,text=name,size=28,anchor='middle'))
            for i,row in enumerate(rows):labels.append(dict(x=x+16,y=y+89+45*i,text=row,size=22))
        link_indices=[]
        for line,head in zip(spec['links'],spec['heads']):
            link_indices.append(len(strokes));strokes.append(dict(d=line+' '+head,width=1.8))
        labels.append(dict(x=480,y=40,text='Foreign keys → primary keys · many to one',size=23,anchor='middle'))
        data=dict(viewBox='0 0 960 640',description='Exact schema field references',strokes=strokes,labels=labels)
        art.save(art.render(json.dumps(data),'diagram'),root/(spec['id']+'-correct'))
        wrong=deepcopy(data);wrong['strokes'][link_indices[1]]['d']=spec['wrong']+' '+spec['wrong_head'];art.save(art.render(json.dumps(wrong),'diagram'),root/(spec['id']+'-wrong'))
        collision=deepcopy(data)
        for label in collision['labels'][:-1]:label.update(x=480,y=320)
        art.save(art.render(json.dumps(collision),'diagram'),root/(spec['id']+'-collision'))
        controls.append(dict(id=spec['id'],image=spec['id']+'-correct.png',prompt=spec['prompt'],wrong_connection=spec['id']+'-wrong.png',layout_collision=spec['id']+'-collision.png',controls=['wrong_connection','layout_collision','identical']))
    write_json(root/'controls.json',controls)
