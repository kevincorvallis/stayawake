'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const UpdatePolicy=require('../update-policy.js');

const idle={code:'READY',authorized:false};
function fixture(mode){
  let now=1797740000, status='idle', saved;
  const calls=[];
  const policy=new UpdatePolicy({
    status:()=>status,version:()=>'2',current:'1',now:()=>now,save:s=>{saved=s;},
    check(){calls.push('check');status='checking';},
    install(quit){calls.push(quit?'auto':'install');status='installing';},
    quit(){calls.push('quit');},cancelable:()=>true,cancel(){calls.push('cancel');status='failed';}
  },{mode});
  return {
    calls,saved:()=>saved,model:(s=idle)=>policy.model(s),
    act:(a,s=idle,mode)=>policy.handle({a,mode},s),
    tick:(s=idle,t=0,next)=>{now+=t;if(next)status=next;policy.tick(s);}
  };
}
test('manual and unknown choices never call GitHub on their own',()=>{
  for(const mode of [undefined,'manual','unknown']){
    const f=fixture(mode);
    f.tick();f.tick(idle,86401);
    assert.deepEqual(f.calls,[]);
    f.act('checkUpdate');f.act('checkUpdate');
    assert.deepEqual(f.calls,['check']);
    f.tick(idle,1,'current');
    assert.equal(f.saved().checked,1797740000+86402);
    assert.equal(f.saved().mode,'manual');
  }
});
test('daily checks wait for idle and do not retry on every tick',()=>{
  const f=fixture('notify');
  f.tick({code:'ACTIVE'});assert.deepEqual(f.calls,[]);
  f.tick();f.tick(idle,10,'failed');f.tick(idle,86389);
  assert.deepEqual(f.calls,['check']);assert.equal(f.model().checked,0);
  f.tick(idle,1);f.tick(idle,1,'available');
  assert.equal(f.act('quit'),false);assert.deepEqual(f.calls,['check','check']);
  f.act('updateMode',idle,'manual');f.tick(idle,999999,'current');
  assert.equal(f.calls.length,2);
});
test('manual and automatic installs wait for a safe state',()=>{
  for(const code of ['ACTIVE','AUTH','ADDING','STOPPING','STARTING','RESTORE','NOHELPER','LOW','LOST','BUSY','ERROR','LOCKED','DENIED','READY']){
    const f=fixture('auto'),s={code,authorized:code==='READY',forever:true};
    f.tick();f.tick(s,1,'available');
    assert.equal(f.model(s).safe,false);
    assert.equal(f.act('installUpdate',s),true);
    assert.equal(f.act('quit',s),false);
    assert.deepEqual(f.calls,['check']);
  }
});
test('install blocks starts and cancels without starting a timer',()=>{
  const f=fixture('notify');
  f.tick();f.tick(idle,2,'available');
  f.act('installUpdate');
  assert.equal(f.act('start'),true);assert.equal(f.act('quit'),true);
  f.act('cancelUpdate');f.tick();
  assert.equal(f.act('start'),false);
  assert.deepEqual(f.calls,['check','install','cancel']);
});
test('automatic only installs on an idle quit and honors quit if the download fails',()=>{
  const f=fixture('auto');
  f.tick();f.tick(idle,1,'available');
  assert.deepEqual(f.calls,['check']);
  assert.equal(f.act('quit'),true);assert.equal(f.act('quit'),true);
  f.tick(idle,1,'failed');f.tick(idle,1);
  assert.deepEqual(f.calls,['check','auto','quit']);
});
test('a replaced release triggers a fresh check before another install',()=>{
  const f=fixture('notify');
  f.tick();f.tick(idle,2,'available');
  assert.equal(f.saved().pending,true);
  f.act('installUpdate');f.tick(idle,1,'changed');
  assert.deepEqual(f.calls,['check','install','check']);
  assert.equal(f.saved().pending,false);
  f.tick(idle,2,'available');
  assert.equal(f.model().status,'available');
  assert.equal(f.act('start'),false);
});
test('refresh an old candidate after a full day without restarting',()=>{
  const f=fixture('auto');
  f.tick();f.tick(idle,1,'available');
  f.tick({code:'ACTIVE'},86400);
  assert.deepEqual(f.calls,['check']);
  f.tick();
  assert.deepEqual(f.calls,['check','check']);
});
