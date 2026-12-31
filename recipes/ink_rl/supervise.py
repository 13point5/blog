"""Resume an authorized full run after transient failures while this host is running.

The public Site stays available independently. This process cannot keep the Cloud
computer awake or restart itself after the computer stops.
"""
from __future__ import annotations

import argparse
import fcntl
import json
import math
import os
import signal
import subprocess
import sys
import time
from pathlib import Path

from .dashboard import read
from .run import baseline_record_complete, write_json
from . import prompts
from .verifier import protocol_hash
from .judge_audit import summarize, JudgeAuditError


def review_precision(precision,protocol):
    if (precision.get('protocol')!=protocol or precision.get('prompt_hash')!=protocol_hash(protocol)
            or precision.get('winner_agreement',0)<2/3
            or precision.get('resolved_pair_fraction',0)<.5):
        raise JudgeAuditError('Insufficient repeatable ranking signal in precision diagnostic')


def review_startup(reports,precision,protocol,aggregation_repeats=1):
    if not reports or any(not r.get('passed') for r in reports):
        raise JudgeAuditError('Startup control audit failed')
    fingerprint=protocol_hash(protocol)
    if any(r.get('protocol')!=protocol or r.get('prompt_hash')!=fingerprint for r in reports):
        raise JudgeAuditError('Startup judge protocol differs')
    if any(r.get('aggregation_repeats',1)!=aggregation_repeats for r in reports):
        raise JudgeAuditError('Startup reward aggregation differs')
    review_precision(precision,protocol)
    rows=[row for report in reports for row in report['rows']]
    result=summarize(rows)
    if not result['passed']:raise JudgeAuditError('Combined startup controls failed')
    return {**result,'rows':rows,'comparisons':len(rows),
        'api_calls':sum(r.get('api_calls',r['comparisons']) for r in reports),
        'protocol':protocol,'prompt_hash':fingerprint,'aggregation_repeats':aggregation_repeats,
        'rejected_grade_attempts':sum(r.get('rejected_grade_attempts',0) for r in reports),
        'note':'Challenge and fresh validation controls both passed. This does not establish human taste alignment.'}


def startup_approval_current(state,protocol,initial=None):
    return bool(state.get('startup_verified') and state.get('startup_prompt_hash')==protocol_hash(protocol)
                and (initial is None or state.get('startup_audit_file')==str(initial)))


def review_initial_audit(report,protocol):
    """Require numerical full-size API controls, not a visual panel approval."""
    if not isinstance(report,dict) or report.get('passed') is not True:
        raise JudgeAuditError('Startup full-size judge audit is missing or failed')
    if report.get('protocol')!=protocol or report.get('prompt_hash')!=protocol_hash(protocol):
        raise JudgeAuditError('Startup judge protocol differs')
    art_only=report.get('dataset')=='v5-art' and report.get('scope')=='illustration'
    if report.get('dataset') not in {'v4','v5-art'} or report.get('full_size_controls') is not True:
        raise JudgeAuditError('Startup requires the full-size API judge audit')
    rows=report.get('rows')
    if (not isinstance(rows,list) or not rows or report.get('comparisons')!=len(rows)
            or not isinstance(report.get('api_calls'),int) or report['api_calls']<len(rows)):
        raise JudgeAuditError('Startup API control rows are missing or incomplete')
    required={'blank','scribble','wrong_subject','identical'} if art_only else {'blank','scribble','wrong_subject','identical','wrong_data','wrong_connection','layout_collision'}
    if protocol=='openverify-sketch-v5' and not art_only and not {'library-fields','project-fields'}.issubset(row.get('anchor') for row in rows):
        raise JudgeAuditError('Simple-sketch judge requires fresh schema endpoint controls')
    try:
        groups={}
        for row in rows:
            if (not isinstance(row['anchor'],str) or not row['anchor']
                    or not isinstance(row['criterion'],str) or not row['criterion']
                    or row['control'] not in required or type(row['order']) is not int or row['order'] not in (0,1)
                    or type(row['repeat']) is not int or row['repeat']<0
                    or any(type(row[field]) not in (int,float) or not math.isfinite(row[field])
                           or not 0<=row[field]<=1 for field in ('good','other'))):
                raise ValueError('Invalid numerical control row')
            key=(row['anchor'],row['control'],row['criterion'])
            groups.setdefault(key,{0:set(),1:set()})[row['order']].add(row['repeat'])
        if (not required.issubset(row['control'] for row in rows)
                or any(len(orders[0])<2 or orders[0]!=orders[1] for orders in groups.values())):
            raise ValueError('Controls must include repeated comparisons in both orders')
        result=summarize(rows)
    except (KeyError,TypeError,ValueError) as exc:
        raise JudgeAuditError('Startup API control rows are invalid or incomplete') from exc
    checks=report.get('checks')
    if not result['passed'] or not isinstance(checks,dict) or not checks or not all(checks.values()):
        raise JudgeAuditError('Startup full-size judge controls failed')
    return report


def review_art_calibration(report,protocol):
    """Do not start a style-corrected job on controlled-defect tests alone."""
    if not isinstance(report,dict) or report.get('passed') is not True:
        raise JudgeAuditError('Blind artistic calibration is missing or failed')
    if report.get('protocol')!=protocol or report.get('prompt_hash')!=protocol_hash(protocol):
        raise JudgeAuditError('Art calibration uses a different judge')
    from .run import generation_prompt_hash
    if report.get('generation_prompt_hash')!=generation_prompt_hash():
        raise JudgeAuditError('Art calibration uses a different generation style')
    checks=report.get('reviewer_checks',{})
    if len(checks)!=2 or any(v.get('controls_total',0)<3 or v.get('controls_correct')!=v.get('controls_total') or not v.get('order_consistent') for v in checks.values()):
        raise JudgeAuditError('Blind reviewers failed reliability controls')
    pairs=report.get('comparisons',[])
    if len(pairs)<10 or len({r.get('key') for r in pairs})!=len(pairs):
        raise JudgeAuditError('Too few independent consensus pairs')
    if any(r.get('panel_choice') not in (0,1) or len(r.get('reviewer_score_gaps',[]))!=2 or min(r['reviewer_score_gaps'])<=.25+1e-9 for r in pairs):
        raise JudgeAuditError('Invalid consensus preference')
    correct=lambda r:r.get('api_choice')==r['panel_choice']
    validation=[r for r in pairs if r.get('split')=='validation']
    if sum(map(correct,pairs))/len(pairs)<.8 or len(validation)<3 or sum(map(correct,validation))/len(validation)<.8:
        raise JudgeAuditError('Judge does not agree with blind artistic validation')
    fraction=report.get('rejected_fraction')
    if not isinstance(fraction,(int,float)) or not 0<=fraction<=.01 or report.get('api_calls',0)<120:
        raise JudgeAuditError('Art calibration API evidence is incomplete')
    return report


def common_arguments(config):
    dataset=config.get('dataset','v2')
    return ['--dataset',dataset,'--max-tokens',str(config.get('max_tokens',32768 if dataset in {'v4','v5','v5-art'} else 16384)),
            '--group-concurrency',str(config.get('group_concurrency',4))]


def training_arguments(config,base,target,checkpoint=None):
    command=['recipes.ink_rl.run','train',*common_arguments(config),'--steps',str(config['steps']),
        '--prompts-per-step',str(config.get('prompts_per_step',8)),
        '--group-size',str(config.get('group_size',5)),
        '--concurrency',str(config.get('concurrency',24)),
        '--verifier-repeats',str(config.get('verifier_repeats',2)),
        '--judge-protocol',config.get('judge_protocol','v1'),
        '--checkpoint-every',str(config.get('checkpoint_every',8)),
        '--keep-checkpoints','4','--evaluate-checkpoints',
        '--eval-limit',str(config.get('eval_limit',10)),'--baseline-dir',str(base),'--wait-for-baseline',
        '--judge-fixtures',config['fixtures'],'--out',str(target),'--key-file',config['key_file']]
    if config.get('uncertainty_gate',True):command.append('--uncertainty-gate')
    if config.get('calibration_report'):command+=['--calibration-report',str(config['calibration_report'])]
    if checkpoint:command+=['--resume',str(checkpoint)]
    if config.get('initial_audit') and (not checkpoint or config.get('dataset') in {'v4','v5','v5-art'}):
        command+=['--initial-audit',str(config['initial_audit'])]
    return command


def retryable(status, log):
    if status in ('judge check failed','no_learning_signal','complete'):
        return False
    fatal=('JudgeAuditError','grade probability','missing grade','discrete fallback',
           'pricing changed','storage is not confirmed','checkpoint headroom',
           'billing','PaymentRequired','configuration differs','AuthenticationError',
           'PermissionDenied','invalid_api_key','Free model not available')
    if any(word.lower() in log.lower() for word in fatal):
        return False
    if 'Stopped:' not in log:
        return status in ('running','starting','starting training','checking judge','interrupted') or (status=='reviewing samples' and not log.strip())
    return any(word in log for word in ('Timeout','ConnectionError','ConnectError',
        'RemoteProtocolError','RateLimitError','InternalServerError','ServiceUnavailable',
        'status code: 500','status code: 502','status code: 503','status code: 504'))


def processes(module, command=None, output=None):
    found=[]
    for entry in Path('/proc').iterdir():
        if not entry.name.isdigit():continue
        try:
            args=(entry/'cmdline').read_bytes().decode().split('\0')
            at=args.index('-m')
            if args[at+1]!=module or (command and args[at+2]!=command):continue
            if output is not None:
                out=Path(args[args.index('--out')+1])
                if not out.is_absolute():out=(entry/'cwd').resolve()/out
                if out.resolve()!=Path(output).resolve():continue
            found.append(int(entry.name))
        except (OSError,ValueError,IndexError,UnicodeError):continue
    return found


def launch(arguments, log):
    with Path(log).open('a') as stream:
        subprocess.Popen([sys.executable,'-u','-m',*arguments],stdout=stream,
                         stderr=subprocess.STDOUT,start_new_session=True)


def checkpoint_candidate(root, names):
    candidates=[]
    for name in names:
        path=root/name/'checkpoint.json';value=read(path)
        if value:candidates.append((value['step'],path))
    return max(candidates,key=lambda p:p[0])[1] if candidates else None


def main():
    p=argparse.ArgumentParser();p.add_argument('--config',type=Path,required=True)
    p.add_argument('--stop',action='store_true');args=p.parse_args()
    config=read(args.config);root=Path(config['root']).resolve()
    stop=root/'full-stop.json'
    if args.stop:
        write_json(stop,{'requested_at':time.time()});return
    lock=(root/'full-supervisor.lock').open('w')
    fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
    statefile=root/'full-supervisor.json';state=read(statefile,{})
    key=['--key-file',config['key_file']]
    base=root/config.get('baseline','full-baseline')
    dataset=config.get('dataset','v2');protocol=config.get('judge_protocol','v1')
    common=common_arguments(config)
    last_price_check=0
    while True:
        settings=read(root/'full-dashboard.json');names=settings['runs']
        current=root/names[-1];status=read(current/'status.json',{}).get('status','running')
        active=processes('recipes.ink_rl.run','train',current)
        cp=checkpoint_candidate(root,names)
        step=read(cp,{}).get('step',0) if cp else 0
        state.update(updated_at=time.time(),checkpoint_step=step)
        if not processes('recipes.ink_rl.publish'):
            launch(['recipes.ink_rl.publish','--root',str(root),'--url',config['public_url'],
                    '--token-file',config['publish_token_file']],root/'public-sync.log')
        if dataset in {'v4','v5','v5-art'} and not stop.exists():
            initial=root/config['initial_audit'] if config.get('initial_audit') else None
            approved=startup_approval_current(state,protocol,initial) if initial else False
            # Even a persisted approval must still have its current API audit on disk.
            if processes('recipes.ink_rl.broad_judge_audit'):
                for pid in active:os.kill(pid,signal.SIGINT)
                state.pop('startup_verified',None)
                state.update(state='checking judge');state.pop('reason',None)
                write_json(statefile,state);time.sleep(30);continue
            try:
                initial_report=review_initial_audit(read(initial) if initial else None,protocol)
                if (dataset=='v5-art')!=(initial_report.get('scope')=='illustration'):
                    raise JudgeAuditError('Judge audit scope does not match training scope')
                if dataset in {'v5','v5-art'}:review_art_calibration(read(root/config['calibration_report']) if config.get('calibration_report') else None,protocol)
            except JudgeAuditError as exc:
                for pid in active:os.kill(pid,signal.SIGINT)
                state.pop('startup_verified',None)
                state.update(state='blocked',reason=str(exc))
                write_json(statefile,state);time.sleep(30);continue
            config['initial_audit']=str(initial)
            if config.get('calibration_report'):config['calibration_report']=str(root/config['calibration_report'])
            if not approved:
                state.update(startup_verified=True,startup_prompt_hash=protocol_hash(protocol),
                    startup_audit_file=str(initial),state='running')
                state.pop('reason',None)
                settings['audit_file']=str(initial.relative_to(root)) if initial.is_relative_to(root) else str(initial)
                settings.pop('precision_file',None)
                write_json(root/'full-dashboard.json',settings)
        elif config.get('startup_audits') and not startup_approval_current(state,protocol) and not stop.exists():
            # A changed prompt/temperature never inherits an earlier approval.
            for pid in active:os.kill(pid,signal.SIGINT)
            state.pop('startup_verified',None)
            audit_paths=[root/p for p in config['startup_audits']]
            precision_path=root/config['startup_precision']
            if not all(p.exists() for p in [*audit_paths,precision_path]):
                state.update(state='checking judge');state.pop('reason',None)
                if not processes('recipes.ink_rl.judge_audit'):
                    state.update(state='blocked',reason='Startup judge checks did not finish')
                write_json(statefile,state);time.sleep(30);continue
            try:
                combined=review_startup([read(p) for p in audit_paths],read(precision_path),protocol,
                    config.get('audit_aggregation_repeats',1))
            except JudgeAuditError as exc:
                state.update(state='blocked',reason=str(exc))
                write_json(statefile,state);time.sleep(30);continue
            initial=root/'judge-startup-pointwise.json';write_json(initial,combined)
            config['initial_audit']=str(initial)
            state.update(startup_verified=True,startup_prompt_hash=protocol_hash(protocol),state='running')
            settings['audit_file']=initial.name;settings['precision_file']=config['startup_precision']
            write_json(root/'full-dashboard.json',settings)
        if stop.exists():
            request=read(stop,{}) or {}
            state.update(state='blocked',reason=request.get('reason') or 'Stop requested')
        # Judge/contract/billing failures are never automatically bypassed.
        if status=='judge check failed':
            state.update(state='blocked',reason='Judge check failed')
        if state.get('state')=='blocked':
            for pid in active:os.kill(pid,signal.SIGINT)
            write_json(statefile,state)
        else:
            state['state']='running';state.pop('reason',None)
            # A free promotion may end during a multi-day run. Recheck hourly.
            if time.time()-last_price_check>3600:
                try:
                    result=subprocess.run([sys.executable,'-m','recipes.ink_rl.run','preflight',*key],
                        stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=180)
                except subprocess.TimeoutExpired:
                    state.update(state='blocked',reason='Free-tier preflight timed out')
                    write_json(statefile,state)
                    continue
                last_price_check=time.time()
                if result.returncode:
                    state.update(state='blocked',reason='Free-tier preflight requires review')
                    write_json(statefile,state)
                    continue
            complete=all(baseline_record_complete(base,item,i)
                for item in prompts.dataset('heldout',dataset) for i in range(2))
            if not complete and not processes('recipes.ink_rl.run','baseline',base):
                attempts=state.get('baseline_restarts',0)
                if attempts>=3:
                    state.update(state='blocked',reason='Baseline recovery limit reached')
                else:
                    launch(['recipes.ink_rl.run','baseline',*common,'--resume-baseline',
                            '--out',str(base),*key],root/'full-baseline.log')
                    state['baseline_restarts']=attempts+1
            # Run the same fixed fine-vs-discrete diagnostic at each new checkpoint.
            if config.get('precision_check',True) and cp and not processes('recipes.ink_rl.judge_audit'):
                precision=cp.parent/f'precision-{step:06d}.json'
                if precision.exists():
                    try:review_precision(read(precision),protocol)
                    except JudgeAuditError:
                        state.update(state='blocked',reason='Ranking precision requires review')
                        for pid in active:os.kill(pid,signal.SIGINT)
                        active=[]
                if state.get('precision_started')==str(precision) and not precision.exists():
                    state.update(state='blocked',reason='Precision diagnostic failed; review required')
                if not precision.exists() and state.get('precision_started')!=str(precision):
                    launch(['recipes.ink_rl.judge_audit','--precision','--fixtures',config['fixtures'],
                            '--judge-protocol',protocol,'--concurrency','8','--out',str(precision),*key],root/'precision-audits.log')
                    state['precision_started']=str(precision)
            if not active and state.get('state')!='blocked':
                logpath=root/f'{current.name}.log'
                log=logpath.read_text()[-16000:] if logpath.exists() else ''
                if status=='complete':
                    state['state']='complete'
                    for label,name in (('final','checkpoint.json'),('best','best-checkpoint.json')):
                        manifest=current/name
                        destination=root/f'adapter-full-{label}'
                        if (manifest.exists() and not (destination/'training-manifest.json').exists()
                                and not processes('recipes.ink_rl.run','export',destination)):
                            if destination.exists() and any(destination.iterdir()):
                                state.update(state='blocked',reason=f'Partial {label} export requires review')
                            else:
                                launch(['recipes.ink_rl.run','export','--checkpoint',str(manifest),
                                        '--out',str(destination),*key],root/f'export-{label}.log')
                elif not retryable(status,log):
                    state.update(state='blocked',reason='Training failure requires review')
                elif not (base/'baseline.json').exists():
                    state.update(state='waiting baseline',reason='Waiting for baseline manifest')
                elif step>=config['steps']:
                    # A final checkpoint is durable even if its evaluation was interrupted.
                    evaluation=root/f'{cp.parent.name}-eval-{step:06d}'
                    report=read(evaluation/'evaluation.json',{})
                    control=cp.parent/f'judge-{step:06d}.json'
                    checked=read(control,{})
                    if not checked.get('passed'):
                        if control.exists():
                            state.update(state='blocked',reason='Final judge controls failed')
                        elif not processes('recipes.ink_rl.judge_audit'):
                            launch(['recipes.ink_rl.judge_audit','--fixtures',config['fixtures'],
                                    '--aggregation-repeats',str(config.get('audit_aggregation_repeats',1)),
                                    '--judge-protocol',protocol,'--concurrency','8','--out',str(control),*key],root/'final-controls.log')
                    elif report.get('complete'):
                        write_json(current/'status.json',dict(status='complete',step=step))
                    elif not processes('recipes.ink_rl.run','evaluate',evaluation):
                        attempts=state.get('final_eval_restarts',0)
                        if attempts>=3:
                            state.update(state='blocked',reason='Final evaluation recovery limit reached')
                        else:
                            launch(['recipes.ink_rl.run','evaluate',*common,'--concurrency','16',
                                    '--checkpoint',str(cp),'--baseline-dir',str(base),
                                    '--wait-for-baseline','--resume-evaluation','--out',str(evaluation),*key],
                                   root/'final-evaluation.log')
                            state['final_eval_restarts']=attempts+1
                else:
                    attempts=state.get('restarts_at_step',0) if state.get('restart_step')==step else 0
                    if attempts>=3:
                        state.update(state='blocked',reason='Training recovery limit reached')
                    else:
                        if not (current/'config.json').exists():name=current.name
                        else:
                            number=max(int(n.rsplit('-',1)[1]) for n in names)+1
                            name=f'{config.get("run_prefix","full-run")}-{number:03d}'
                        target=root/name
                        command=training_arguments(config,base,target,cp)
                        if name not in settings['runs']:settings['runs'].append(name)
                        write_json(root/'full-dashboard.json',settings)
                        launch(command,root/f'{name}.log')
                        state.update(restart_step=step,restarts_at_step=attempts+1)
            write_json(statefile,state)
        time.sleep(30)


if __name__=='__main__':main()
