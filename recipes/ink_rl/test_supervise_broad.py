"""Supervisor startup and recovery contracts; all process/API work is mocked."""
from copy import deepcopy
from pathlib import Path
from types import SimpleNamespace

import pytest

from . import supervise
from .judge_audit import JudgeAuditError, summarize
from .verifier import protocol_hash


PROTOCOL = 'openverify-broad-v4'


def audit_report():
    rows=[dict(anchor='fixture',control=control,criterion='Subject fidelity',order=order,
               repeat=repeat,good=.9,other=.9 if control=='identical' else .1)
          for control in ('blank','scribble','wrong_subject','identical','wrong_data',
                          'wrong_connection','layout_collision')
          for order in (0,1) for repeat in range(2)]
    return dict(**summarize(rows),rows=rows,comparisons=len(rows),api_calls=len(rows),
                protocol=PROTOCOL,prompt_hash=protocol_hash(PROTOCOL),dataset='v4',full_size_controls=True)


def flag(command,name):
    return command[command.index(name)+1]


def test_training_profiles_preserve_legacy_defaults_and_configure_broad_run():
    config=dict(steps=64,fixtures='fixtures',key_file='key')
    legacy=supervise.training_arguments(config,Path('base'),Path('run'))
    assert [flag(legacy,name) for name in ('--dataset','--max-tokens','--prompts-per-step',
            '--group-size','--checkpoint-every','--eval-limit','--group-concurrency')]==['v2','16384','8','5','8','10','4']
    assert '--uncertainty-gate' in legacy
    broad={**config,'dataset':'v4','judge_protocol':PROTOCOL,'max_tokens':32768,
           'prompts_per_step':4,'group_size':3,'checkpoint_every':4,'eval_limit':8,
           'group_concurrency':2,'uncertainty_gate':False,'initial_audit':'audit.json'}
    command=supervise.training_arguments(broad,Path('base'),Path('run'),Path('checkpoint.json'))
    assert [flag(command,name) for name in ('--max-tokens','--prompts-per-step','--group-size',
            '--checkpoint-every','--eval-limit','--group-concurrency')]==['32768','4','3','4','8','2']
    assert '--uncertainty-gate' not in command
    assert flag(command,'--resume')=='checkpoint.json'
    assert flag(command,'--initial-audit')=='audit.json'
    assert flag(command,'--judge-protocol')==PROTOCOL
    assert '--judge-fixtures' in command and '--evaluate-checkpoints' in command
    assert flag(supervise.common_arguments({'dataset':'v4'}),'--max-tokens')=='32768'
    assert '--initial-audit' not in supervise.training_arguments(
        {**config,'initial_audit':'legacy-audit.json'},Path('base'),Path('run'),Path('checkpoint.json'))


def test_initial_audit_requires_current_api_controls_and_discrimination():
    report=audit_report()
    assert supervise.review_initial_audit(report,PROTOCOL) is report
    variants=[None,{**report,'passed':False},{**report,'protocol':'openverify-ink-v3'},
              {**report,'prompt_hash':'stale'},{**report,'full_size_controls':False},
              {**report,'rows':[]},{**report,'api_calls':0},
              {**report,'checks':{'repeatability':False}},
              dict(passed=True,protocol=PROTOCOL,prompt_hash=protocol_hash(PROTOCOL),
                   review_type='blind visual panel',reviewers=['a','b'])]
    no_discrimination=deepcopy(report)
    for row in no_discrimination['rows']:row['other']=row['good']
    variants.append(no_discrimination)
    nonfinite=deepcopy(report);nonfinite['rows'][0]['good']=float('nan');variants.append(nonfinite)
    missing_order=deepcopy(report)
    for row in missing_order['rows']:row['order']=0
    variants.append(missing_order)
    missing_control=deepcopy(report)
    missing_control['rows']=[r for r in report['rows'] if r['control']!='wrong_data']
    missing_control['comparisons']=len(missing_control['rows']);variants.append(missing_control)
    for changed in variants:
        with pytest.raises(JudgeAuditError):supervise.review_initial_audit(changed,PROTOCOL)


class EndTick(Exception):
    pass


@pytest.fixture
def supervisor(tmp_path,monkeypatch):
    root=tmp_path/'art-runs';root.mkdir()
    current=root/'broad-run-001';current.mkdir()
    base=root/'broad-baseline';base.mkdir()
    config=dict(root=str(root),key_file='unused-key',baseline=base.name,steps=64,
        dataset='v4',judge_protocol=PROTOCOL,max_tokens=32768,checkpoint_every=4,
        group_size=5,prompts_per_step=4,eval_limit=8,group_concurrency=4,
        uncertainty_gate=False,precision_check=False,fixtures='broad-fixtures',
        initial_audit='judge-broad-startup.json',public_url='https://example.invalid',
        publish_token_file='unused-publish-token')
    supervise.write_json(root/'full-dashboard.json',{'runs':[current.name]})
    supervise.write_json(base/'baseline.json',{})
    supervise.write_json(current/'status.json',{'status':'reviewing samples'})
    supervise.write_json(root/config['initial_audit'],audit_report())
    control=SimpleNamespace(root=root,current=current,base=base,config=config,
        launched=[],preflights=[],killed=[],audit_running=False,train_active=False,
        baseline_active=True,baseline_complete=False)
    def processes(module,command=None,output=None):
        if module=='recipes.ink_rl.publish':return [900]
        if module=='recipes.ink_rl.broad_judge_audit':return [901] if control.audit_running else []
        if module=='recipes.ink_rl.run' and command=='train':return [902] if control.train_active else []
        if module=='recipes.ink_rl.run' and command=='baseline':return [903] if control.baseline_active else []
        return []
    def preflight(command,**kwargs):
        control.preflights.append(command)
        return SimpleNamespace(returncode=0)
    def sleep(_):raise EndTick
    monkeypatch.setattr(supervise,'processes',processes)
    monkeypatch.setattr(supervise,'launch',lambda command,log:control.launched.append(command))
    monkeypatch.setattr(supervise.os,'kill',lambda pid,sig:control.killed.append(pid))
    monkeypatch.setattr(supervise.subprocess,'run',preflight)
    monkeypatch.setattr(supervise.time,'sleep',sleep)
    monkeypatch.setattr(supervise.time,'time',lambda:7200)
    monkeypatch.setattr(supervise.prompts,'dataset',lambda *args:[{'id':'heldout'}])
    monkeypatch.setattr(supervise,'baseline_record_complete',lambda *args:control.baseline_complete)
    def tick():
        path=root/'supervisor-config.json';supervise.write_json(path,control.config)
        monkeypatch.setattr(supervise.sys,'argv',['supervise','--config',str(path)])
        with pytest.raises(EndTick):supervise.main()
        return supervise.read(root/'full-supervisor.json')
    control.tick=tick
    return control


@pytest.mark.parametrize('audit_exists',[False,True])
def test_active_broad_audit_waits_without_preflight_or_training(supervisor,audit_exists):
    s=supervisor;s.audit_running=True;s.train_active=True
    if not audit_exists:(s.root/s.config['initial_audit']).unlink()
    state=s.tick()
    assert state['state']=='checking judge' and not state.get('startup_verified')
    assert not s.preflights and not s.launched and s.killed==[902]


@pytest.mark.parametrize('failure',['missing','failed','stale','panel'])
def test_missing_or_invalid_audit_blocks_even_with_persisted_approval(supervisor,failure):
    s=supervisor;initial=s.root/s.config['initial_audit']
    supervise.write_json(s.root/'full-supervisor.json',dict(startup_verified=True,
        startup_prompt_hash=protocol_hash(PROTOCOL),startup_audit_file=str(initial),state='running'))
    if failure=='missing':initial.unlink()
    else:
        report=audit_report()
        if failure=='failed':report['passed']=False
        elif failure=='stale':report['prompt_hash']='old'
        else:report={'passed':True,'protocol':PROTOCOL,'prompt_hash':protocol_hash(PROTOCOL)}
        supervise.write_json(initial,report)
    state=s.tick()
    assert state['state']=='blocked' and not state.get('startup_verified')
    assert not s.preflights and not s.launched


def test_current_audit_replaces_old_approval_and_starts_before_baseline_finishes(supervisor):
    s=supervisor
    supervise.write_json(s.root/'full-supervisor.json',dict(state='blocked',reason='Old precision failed',
        startup_verified=True,startup_prompt_hash='old'))
    s.config['startup_audits']=['old-control.json']  # v4 uses only initial_audit.
    state=s.tick()
    assert state['state']=='running' and state['startup_verified'] and 'reason' not in state
    assert state['startup_prompt_hash']==protocol_hash(PROTOCOL)
    assert len(s.preflights)==1
    command,=s.launched
    assert command[:2]==['recipes.ink_rl.run','train']
    assert flag(command,'--initial-audit')==str(s.root/s.config['initial_audit'])
    assert state['restarts_at_step']==1 and not s.baseline_complete


def test_training_waits_only_for_baseline_manifest(supervisor):
    s=supervisor;s.baseline_active=False;(s.base/'baseline.json').unlink()
    state=s.tick()
    assert state['state']=='waiting baseline' and not state.get('restarts_at_step')
    baseline,=s.launched
    assert baseline[:2]==['recipes.ink_rl.run','baseline']
    assert flag(baseline,'--max-tokens')=='32768' and flag(baseline,'--group-concurrency')=='4'
    supervise.write_json(s.base/'baseline.json',{});s.baseline_active=True;s.launched.clear()
    assert s.tick()['state']=='running'
    assert s.launched[0][:2]==['recipes.ink_rl.run','train']


def test_disabled_precision_does_not_read_or_launch_old_diagnostic_on_resume(supervisor):
    s=supervisor;checkpoint=s.current/'checkpoint.json'
    supervise.write_json(checkpoint,{'step':4})
    supervise.write_json(s.current/'precision-000004.json',{'passed':False})
    state=s.tick()
    assert state['state']=='running'
    command,=s.launched
    assert command[:2]==['recipes.ink_rl.run','train']
    assert flag(command,'--resume')==str(checkpoint)
    assert flag(command,'--initial-audit')==str(s.root/s.config['initial_audit'])


def test_precision_check_still_defaults_on_for_legacy_runs(supervisor):
    s=supervisor;s.config.update(dataset='v2',judge_protocol='v1');s.config.pop('precision_check')
    supervise.write_json(s.current/'checkpoint.json',{'step':4})
    s.tick()
    assert any(c[:2]==['recipes.ink_rl.judge_audit','--precision'] for c in s.launched)


def test_training_recovery_stays_bounded(supervisor):
    s=supervisor
    supervise.write_json(s.root/'full-supervisor.json',dict(restart_step=0,restarts_at_step=3))
    state=s.tick()
    assert state['state']=='blocked' and state['reason']=='Training recovery limit reached'
    assert not s.launched


def test_final_checkpoint_recovery_keeps_control_audit_and_full_evaluation(supervisor):
    s=supervisor;checkpoint=s.current/'checkpoint.json'
    supervise.write_json(checkpoint,{'step':64})
    s.tick()
    controls,=s.launched
    assert controls[:2]==['recipes.ink_rl.judge_audit','--fixtures']
    assert flag(controls,'--judge-protocol')==PROTOCOL
    assert flag(controls,'--out')==str(s.current/'judge-000064.json')
    supervise.write_json(s.current/'judge-000064.json',{'passed':True});s.launched.clear()
    s.tick()
    evaluate,=s.launched
    assert evaluate[:2]==['recipes.ink_rl.run','evaluate']
    assert flag(evaluate,'--checkpoint')==str(checkpoint)
    assert flag(evaluate,'--group-concurrency')=='4' and flag(evaluate,'--max-tokens')=='32768'
    assert '--resume-evaluation' in evaluate and '--eval-limit' not in evaluate


def test_new_start_state_is_launchable_but_judge_failures_are_not():
    from .supervise import retryable
    assert retryable('starting','')
    assert retryable('starting training','')
    assert not retryable('judge check failed','')
    assert not retryable('starting','Stopped: JudgeAuditError: controls failed')
