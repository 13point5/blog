"""Generate a fixed full-size preview for blind subagent review; no training."""
import argparse
import asyncio
import json
import os
from pathlib import Path
import tinker
from tinker_cookbook.renderers import get_renderer
from tinker_cookbook.tokenizer_utils import get_tokenizer
from .run import preflight, sample, write_json
from .verifier import FREE_MODEL
from . import prompts

PREVIEW_BRIEFS = [
    dict(id='preview-reward',domain='training_curves',kind='diagram',subject='Training and held-out reward',
         prompt='Draw a full-size, precise pen-and-ink line chart of this synthetic training run. Horizontal axis: Update, from 0 to 400; vertical axis: Mean reward, from 0 to 1. Updates are [0,100,200,300,400]. Training values are [0.10,0.35,0.62,0.80,0.90]. Held-out values are [0.10,0.28,0.49,0.60,0.58]. Use a solid training line and dashed held-out line, visible point markers, labeled ticks and a clear legend. The final held-out segment must decline slightly while training keeps increasing. Caption it as synthetic example data. Keep the plot readable and give it the restrained ink character of the blog.'),
    dict(id='preview-states',domain='statecharts',kind='diagram',subject='Training job statechart',
         prompt='Draw a readable full-size statechart for a training job, with exactly these five states: Queued, Running, Paused, Completed, Failed. An initial dot points to Queued. Draw these directed transitions with their labels: Queued → Running (start); Running → Paused (pause); Paused → Running (resume); Running → Completed (finish); Running → Failed (error); Failed → Queued (retry). Completed is the terminal state. Route the pause/resume arrows separately so both directions and labels are unambiguous. Use tidy ink outlines, clear real text, and ample room for the connections.'),
    dict(id='preview-database',domain='databases',kind='diagram',subject='Blog database schema',
         prompt='Draw an accurate, full-size relational schema for a blog. Three tables: User(user_id PK, name); Post(post_id PK, author_id FK, title); Comment(comment_id PK, post_id FK, user_id FK, body). Show precisely these foreign-key relationships: Post.author_id → User.user_id; Comment.post_id → Post.post_id; Comment.user_id → User.user_id. Each relationship is many-to-one from the foreign-key table to its referenced table. Use readable column names, distinct PK/FK markers, and lines that attach to the correct columns. A clear ink technical figure, not a decorative collection of boxes.'),
    dict(id='preview-geometry',domain='geometry',kind='diagram',subject='Circumcircle of a right triangle',
         prompt='Draw a geometrically accurate labeled figure of the right triangle A=(0,0), B=(4,0), C=(0,3). Keep the same horizontal and vertical scale. Label AB=4, AC=3, BC=5 and mark the right angle at A. Draw the circle through all three vertices, with center O=(2,1.5), the midpoint of BC. Show one radius and label R=2.5. Separate labels from the lines. Use precise light construction lines and a clear main triangle in the blog’s ink style; the circle must actually pass through A, B and C.'),
    dict(id='preview-hogwarts',domain='hogwarts',kind='illustration',subject='A morning at Hogwarts',
         prompt='Draw a detailed pen-and-ink morning at Hogwarts, seen through a foreground stone archway. Two students carrying books cross a courtyard, an owl perches on a balustrade, and tall castle towers rise beyond. Give the masonry, windows, robes and courtyard convincing proportions and depth. Let a few sunlit surfaces remain open paper; use selective hatching and dark silhouettes to establish the foreground. Make a complete atmospheric illustration like the larger artwork on a literary technology blog.'),
    dict(id='preview-cafe',domain='cafes',kind='illustration',subject='Reading by a cafe window',
         prompt='Draw a full scene inside a book-filled cafe: a wooden table beside a tall window, an espresso cup and saucer, an open novel, a loosely folded coat on a chair, and a trailing plant on a high shelf. Beyond the table, show a counter and a few quiet patrons. Use natural perspective, recognizable objects, overlapping planes, gentle human irregularity and selective fine hatching. The mood is calm afternoon reading, with warm paper carrying the light.'),
    dict(id='preview-animal',domain='animals',kind='illustration',subject='A fox by a woodland stream',
         prompt='Draw a fox pausing beside a shallow woodland stream, with one forepaw on a smooth stone. A fallen birch trunk crosses the background; ferns and grasses frame the bank, and the water reflects fragments of branches. Show believable fox anatomy and fur direction, clear spatial relationships, and a natural woodland setting. Use expressive pen contours and chosen areas of hatching rather than reducing the fox to a symbol.'),
    dict(id='preview-desk',domain='desk_setups',kind='illustration',subject='A researcher’s working desk',
         prompt='Draw a thoughtful, lived-in research desk: a monitor showing two simple training curves, a mechanical keyboard, an open notebook with a few real mathematical symbols, a pencil, a magnifying glass, and a small vase holding three irises. Put shelves and a reading lamp in the background. Make the objects distinct and the perspective coherent; give the flowers identifiable petals and leaves. Use the detailed, slightly whimsical ink character of the blog’s larger drawings, with controlled contours and selective shadow.'),
]


async def generate(root,max_tokens=32768):
    plan=dict(dataset='v4-preview',model=FREE_MODEL,seed=73022,max_tokens=max_tokens,
              samples_per_brief=2,items=PREVIEW_BRIEFS,
              system_prompts={kind:prompts.system_prompt(kind) for kind in ('diagram','illustration')},
              note='Calibration preview briefs, not held-out model evaluation; no optimizer updates.')
    if (root/'plan.json').exists() and json.loads((root/'plan.json').read_text())!=plan:
        raise ValueError('Preview plan changed after generation')
    write_json(root/'plan.json',plan)
    write_json(root/'preflight.json',preflight())
    service=tinker.ServiceClient(display_name='normal-ink-preview-v4')
    sampler=await service.create_sampling_client(base_model=FREE_MODEL)
    renderer=get_renderer('tml_v0',get_tokenizer(FREE_MODEL))
    limit=asyncio.Semaphore(4)
    async def one(index,item):
        missing=[i for i in range(2) if not (root/item['id']/f'base-{i:02d}'/'record.json').exists()]
        if not missing:return
        async with limit:
            _,sequences,_,records=await sample(sampler,renderer,item,2,max_tokens,73022+index,root,'base',indices=missing)
            for sequence,(folder,record) in zip(sequences,records):
                record.update(tokens=len(sequence.tokens),domain=item['domain'],kind=item['kind'])
                write_json(folder/'record.json',record)
    try:
        await asyncio.gather(*(one(i,item) for i,item in enumerate(PREVIEW_BRIEFS)))
    finally:
        await service.close('success')
    records=[json.loads(p.read_text()) for p in root.glob('preview-*/base-*/record.json')]
    write_json(root/'status.json',dict(status='complete',drawings=len(records),valid=sum(r['valid'] for r in records)))
    print(f'Preview complete: {sum(r["valid"] for r in records)}/{len(records)} valid',flush=True)


def main():
    p=argparse.ArgumentParser();p.add_argument('--out',type=Path,default=Path('art-runs/broad-preview-v4'))
    p.add_argument('--max-tokens',type=int,default=32768)
    p.add_argument('--key-file',type=Path,default=Path('/workspace/.secrets/tinker_api_key'))
    args=p.parse_args();os.environ['TINKER_API_KEY']=args.key_file.read_text().strip()
    if not 512<=args.max_tokens<=32768:p.error('max tokens must be 512–32768')
    asyncio.run(generate(args.out,args.max_tokens))


if __name__=='__main__':main()
