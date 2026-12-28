"""Publish only curated metrics and validated drawing assets to the public Site."""
import argparse,hashlib,json,time
from pathlib import Path
import httpx
from .dashboard import collect,asset_path

def sync(root,url,token,known):
    headers={'Authorization':'Bearer '+token}
    with httpx.Client(timeout=60,follow_redirects=False) as client:
        # Historical runs stay on disk; the public dashboard tracks one job.
        for run,config in [('full','full-dashboard.json')]:
            if not (root/config).exists():continue
            state=collect(root,json.loads((root/config).read_text()))
            latest=state['step']
            state['training_rollouts']={k:v for k,v in state['training_rollouts'].items()
                if int(k)==1 or int(k)%8==0 or int(k)>=latest-1}
            assets={}
            def rewrite(value):
                if isinstance(value,dict):
                    for key,item in value.items():
                        if key=='image' and isinstance(item,str) and item.startswith('/assets/'):
                            path=asset_path(root,item.removeprefix('/assets/'))
                            if path:
                                content=path.read_bytes();name=hashlib.sha256(content).hexdigest()+path.suffix
                                value[key]='/assets/'+name
                                if name not in known:assets[name]=content
                        else:rewrite(item)
                elif isinstance(value,list):
                    for item in value:rewrite(item)
            rewrite(state)
            for name,content in assets.items():
                response=client.put(url+'/assets/'+name,headers=headers,content=content);response.raise_for_status();known.add(name)
            state['published_at']=time.time()
            response=client.put(url+'/api/state',params={'run':run},headers=headers,content=json.dumps(state,allow_nan=False));response.raise_for_status()
            print(f'Published {run}: step {latest}, {len(assets)} new drawing assets',flush=True)

def main():
    p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--url',required=True)
    p.add_argument('--token-file',type=Path,required=True);p.add_argument('--once',action='store_true');args=p.parse_args()
    known=set();token=args.token_file.read_text().strip()
    while True:
        try:sync(args.root.resolve(),args.url.rstrip('/'),token,known)
        except Exception as exc:
            print('Publication retry: '+type(exc).__name__,flush=True)
            if args.once:raise SystemExit(1)
        if args.once:break
        time.sleep(45)

if __name__=='__main__':main()
