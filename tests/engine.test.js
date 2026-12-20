// Run with node --test tests/engine.test.js. All external I/O is simulated.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Engine = require('../engine.js');
const epoch = 1797750000;

function fixture(prefs = {}) {
  const io = {
    clock: epoch, battery: 'OK', commands: [], events: [], checks: [],
    prefs: [], helpers: [], holds: [], quits: 0,
    now() { return this.clock; },
    checkBattery() { this.checks.push(this.clock); return this.battery; },
    inhibit(seconds,screenOn) {
      this.screenOn=screenOn;
      this.events.push(['hold', seconds]);
      if (this.failHold) return null;
      const hold = {running: true, id: this.holds.length + 1, seconds};
      this.holds.push(hold);
      return hold;
    },
    release(hold) {
      assert.equal(hold.released, undefined, 'duplicate release');
      this.events.push(['release', hold.id]);
      hold.released = true;
      hold.running = false;
    },
    authorize(lang) {
      this.events.push(['authorize', lang]);
      if (this.failAuth) return null;
      const helper = {running: true, line: '', result: null};
      this.helpers.push(helper);
      return helper;
    },
    running(task) {return task.running;},
    result(helper) {return helper.result;},
    send(helper, line) {
      assert.equal(helper, this.helpers.at(-1));
      assert.match(line, /^[1-9]\d* (START|EXTEND|STOP|QUIT) \d+\n$/);
      this.commands.push(line);
      return !this.failSend;
    },
    read(helper) {return helper.line;},
    endHelper(helper) {
      this.events.push(['end']);
      helper.running = false;
    },
    sleepDisplay() {this.events.push(['display']);},
    save(value) {this.prefs.push({...value});},
    quit() {this.quits++;}
  };
  const engine = new Engine(io, prefs);
  const f = {
    io, state: engine.state,
    act(a, extra = {}) {return engine.accept({a, ...extra}).code;},
    tick(seconds = 0) {io.clock += seconds; return engine.tick().code;},
    status(line) {io.helpers.at(-1).line = line; return this.tick();},
    startClosed() {
      assert.equal(this.act('start'), 'AUTH');
      assert.equal(io.commands.length, 0);
      assert.equal(this.status('0 READY 0'), 'STARTING');
      assert.deepEqual(io.commands, ['1 START '+this.state.mins*60+'\n']);
      assert.equal(this.status('1 ACTIVE '+(io.clock+this.state.mins*60)), 'ACTIVE');
      return io.helpers.at(-1);
    }
  };
  return f;
}

test('defaults, duration bounds and explicit preferences do not start timers', () => {
  for (const mins of [null, -1, 0, 1441, 2.5, '60', NaN, Infinity]) {
    const f = fixture({mins, closed: 'yes', lang: 'fr'});
    assert.equal(f.state.mins, 120);
    assert.equal(f.state.lang, 'en');
    assert.equal(f.state.closed, false);
    assert.equal(f.tick(), 'READY');
    f.act('prefs', {lang:'ko', mins:1, closed:true,screenOn:false});
    f.act('prefs', {lang:'de', mins, closed:1});
    assert.deepEqual(f.io.prefs.at(-1), {lang:'ko', mins:1, closed:true,screenOn:false});
    assert.equal(f.act('stop'), 'READY');
    assert.equal(f.act('extend'), 'READY');
    assert.deepEqual(f.io.events, []);
    assert.deepEqual(f.io.commands, []);
  }
});

test('open lid defaults to two hours, extends seamlessly, expires and releases once', () => {
  const f = fixture();
  assert.equal(f.act('start'), 'ACTIVE');
  assert.equal(f.state.end, epoch + 7200);
  assert.equal(f.state.total, 7200);
  f.tick(300);
  assert.equal(f.act('extend'), 'ACTIVE');
  assert.equal(f.state.total, 8100);
  assert.equal(f.state.end, epoch + 8100);
  assert.deepEqual(f.io.events, [['hold',7200],['hold',7800],['release',1]]);
  assert.equal(f.tick(7799), 'ACTIVE');
  assert.equal(f.tick(1), 'FINISHED');
  assert.equal(f.tick(10), 'FINISHED');
  assert.equal(f.state.end, 0);
  assert.equal(f.state.total, 0);
  assert.deepEqual(f.io.events.at(-1), ['release',2]);
  assert.deepEqual(f.io.helpers, []);
});

test('open lid blocks changing mode or duration mid-hold and allows language changes', () => {
  const f = fixture({mins:60});
  f.act('start');
  f.act('start');
  f.act('prefs',{mins:120,closed:true,lang:'ko'});
  assert.deepEqual(f.io.prefs.at(-1), {lang:'ko',closed:false,mins:60,screenOn:false});
  assert.equal(f.act('stop'), 'STOPPED');
  assert.equal(f.act('stop'), 'STOPPED');
  assert.deepEqual(f.io.events, [['hold',3600],['release',1]]);
  f.act('prefs',{mins:120,closed:true});
  assert.equal(f.act('start'), 'AUTH');
  assert.deepEqual(f.io.events.at(-1), ['authorize','ko']);
});

test('24-hour cap applies to both timer modes, with 15-minute extension at the boundary', () => {
  for (const closed of [false,true]) {
    const f = fixture({closed, mins:1440});
    if (closed) f.startClosed(); else f.act('start');
    f.tick(899);
    assert.equal(f.act('extend'), 'ACTIVE');
    assert.equal(f.state.end, epoch+86400);
    assert.equal(f.io.commands.length, closed ? 1 : 0);
    assert.equal(f.io.holds.length, closed ? 0 : 1);
    f.tick(1);
    assert.equal(f.act('extend'), closed ? 'ADDING' : 'ACTIVE');
    if (closed) {
      assert.equal(f.io.commands.at(-1), '2 EXTEND 900\n');
      assert.equal(f.status('2 ACTIVE '+(epoch+87300)), 'ACTIVE');
    }
    assert.equal(f.state.end-f.io.now(), 86400);
  }
});

test('battery checks gate both starts and release an existing open hold at 10 seconds', () => {
  for (const problem of ['LOW','ERROR']) {
    for (const closed of [false,true]) {
      const f = fixture({closed});
      f.io.battery = problem;
      assert.equal(f.act('start'), problem);
      assert.deepEqual(f.io.events, []);
    }
    const f = fixture();
    f.act('start');
    f.io.battery = problem;
    assert.equal(f.tick(9), 'ACTIVE');
    assert.equal(f.tick(1), problem);
    assert.deepEqual(f.io.checks, [epoch, epoch+10]);
    assert.equal(f.io.holds[0].released, true);
  }
});

test('open hold failures leave no phantom hold and an unsuccessful extension retains the first hold', () => {
  const f = fixture();
  f.io.failHold = true;
  assert.equal(f.act('start'), 'ERROR');
  f.io.failHold = false;
  assert.equal(f.act('start'), 'ACTIVE');
  f.io.failHold = true;
  assert.equal(f.act('extend'), 'ACTIVE');
  assert.equal(f.state.end, epoch+7200);
  assert.equal(f.io.holds[0].released, undefined);
  f.io.holds[0].running = false;
  assert.equal(f.tick(), 'ERROR');
  assert.equal(f.io.holds[0].released, true);
  assert.equal(f.state.end, 0);
});

test('closed lid requires positive user action and a confirmed helper response before activation', () => {
  const f = fixture({closed:true,lang:'ko',mins:30});
  f.tick(20);
  assert.deepEqual(f.io.events, []);
  assert.equal(f.act('start'), 'AUTH');
  assert.equal(f.act('start'), 'AUTH');
  assert.deepEqual(f.io.events, [['authorize','ko']]);
  assert.equal(f.status('garbage'), 'AUTH');
  assert.equal(f.status('0 READY 0'), 'STARTING');
  assert.equal(f.tick(), 'STARTING');
  assert.deepEqual(f.io.commands, ['1 START 1800\n']);
  const end = f.io.clock + 1802;
  assert.equal(f.status('1 ACTIVE '+end), 'ACTIVE');
  assert.equal(f.state.end, end);
  assert.equal(f.state.authorized, true);
  assert.equal(f.act('extend'), 'ADDING');
  assert.equal(f.act('extend'), 'ADDING');
  assert.equal(f.status('1 ACTIVE '+(end-1)), 'ADDING');
  assert.equal(f.status('2 ACTIVE '+(end+900)), 'ACTIVE');
  assert.equal(f.tick(), 'ACTIVE');
  assert.equal(f.state.total, 2700);
  assert.equal(f.act('stop'), 'STOPPING');
  assert.equal(f.status('3 STOPPED 0'), 'STOPPED');
  assert.equal(f.state.end, 0);
  assert.equal(f.act('start'), 'STARTING');
  assert.equal(f.io.helpers.length, 1);
  assert.deepEqual(f.io.commands, ['1 START 1800\n','2 EXTEND 900\n','3 STOP 0\n','4 START 1800\n']);
  assert.deepEqual(f.io.holds, []);
});

test('all pending states gate preferences and duplicate starts', () => {
  const f = fixture({closed:true,mins:60});
  function check(code) {
    assert.equal(f.act('prefs',{closed:false,mins:420,lang:'ko'}), code);
    assert.equal(f.act('start'),code);
    assert.deepEqual(f.io.prefs.at(-1), {closed:true,mins:60,lang:'ko',screenOn:false});
  }
  f.act('start'); check('AUTH');
  f.status('0 READY 0'); check('STARTING');
  f.status('1 ACTIVE '+(epoch+3600)); check('ACTIVE');
  f.act('extend'); check('ADDING');
  f.status('2 ACTIVE '+(epoch+4500));
  f.act('stop'); check('STOPPING');
  assert.deepEqual(f.io.commands, ['1 START 3600\n','2 EXTEND 900\n','3 STOP 0\n']);
});

test('same-sequence updates reflect helper completion and safety events', () => {
  for (const code of ['FINISHED','LOW','LOST','ERROR','RESTORE']) {
    const f = fixture({closed:true});
    f.startClosed();
    assert.equal(f.status('1 '+code+' 0'),code);
    assert.equal(f.state.total,0);
    assert.equal(f.state.end,0);
    if (code === 'RESTORE') assert.equal(f.act('prefs',{lang:'ko'}),code);
  }
});

test('existing sleep override reports BUSY without an active timer', () => {
  const f = fixture({closed:true});
  f.act('start');
  f.status('0 READY 0');
  assert.equal(f.status('1 BUSY 0'),'BUSY');
  assert.equal(f.state.end,0);
  assert.equal(f.act('stop'),'BUSY');
  assert.deepEqual(f.io.commands, ['1 START 7200\n']);
});

test('authorization cancellation, launch failure and premature helper exit are distinct', () => {
  const f = fixture({closed:true});
  f.io.failAuth=true;
  assert.equal(f.act('start'),'ERROR');
  f.io.failAuth=false;
  for (const result of ['DENIED','FAIL']) {
    f.act('start');
    Object.assign(f.io.helpers.at(-1),{running:false,result});
    assert.equal(f.tick(),result==='DENIED'?'DENIED':'ERROR');
    assert.equal(f.state.authorized,false);
    assert.deepEqual(f.io.commands,[]);
  }
  const helper = f.startClosed();
  helper.running=false;
  assert.equal(f.tick(),'NOHELPER');
  assert.equal(f.state.authorized,false);
  assert.equal(f.act('prefs',{lang:'ko'}),'NOHELPER');
});

test('expired idle authorization is discarded and a new helper starts with sequence 1', () => {
  const f=fixture({closed:true});
  const first=f.startClosed();
  f.status('1 FINISHED 0');
  first.running=false;
  assert.equal(f.tick(900),'FINISHED');
  assert.equal(f.state.authorized,false);
  assert.equal(f.act('start'),'AUTH');
  assert.equal(f.status('0 READY 0'),'STARTING');
  assert.equal(f.io.helpers.length,2);
  assert.equal(f.io.commands.at(-1),'1 START 7200\n');
});

test('active helper expiry requests a stop after a grace period, then quits if unacknowledged', () => {
  const f=fixture({closed:true,mins:1});
  f.startClosed();
  assert.equal(f.tick(70),'ACTIVE');
  assert.equal(f.tick(1),'STOPPING');
  assert.equal(f.io.commands.at(-1),'2 STOP 0\n');
  assert.equal(f.tick(16),'NOHELPER');
  assert.equal(f.state.authorized,false);
  assert.equal(f.io.commands.at(-1),'3 QUIT 0\n');
});

test('timed-out start and failed stop cannot leave a successful timer status on screen', () => {
  const f=fixture({closed:true});
  f.act('start');
  f.status('0 READY 0');
  assert.equal(f.tick(16),'NOHELPER');
  assert.equal(f.io.commands.at(-1),'2 QUIT 0\n');
  const g=fixture({closed:true});
  g.startClosed();
  g.io.failSend=true;
  assert.equal(g.act('stop'),'NOHELPER');
  assert.equal(g.state.end,0);
  assert.ok(g.io.events.some(x=>x[0]==='end')||g.io.commands.at(-1).includes('QUIT'));
});

test('quit cleans up open hold, pending authorization and active helper', () => {
  const open=fixture();
  open.act('start'); open.act('quit');
  assert.equal(open.io.holds[0].released,true);
  const waiting=fixture({closed:true});
  waiting.act('start'); waiting.act('quit');
  assert.equal(waiting.io.helpers[0].running,false);
  const active=fixture({closed:true});
  active.startClosed(); active.act('quit');
  assert.equal(active.io.commands.at(-1),'2 QUIT 0\n');
  for (const f of [open,waiting,active]) assert.equal(f.io.quits,1);
});

test('an unresponsive authorization prompt is canceled after three minutes', () => {
  const f = fixture({closed:true});
  f.act('start');
  assert.equal(f.tick(179),'AUTH');
  assert.equal(f.tick(2),'DENIED');
  assert.equal(f.io.helpers[0].running,false);
  assert.equal(f.state.authorized,false);
  assert.deepEqual(f.io.commands,[]);
});

test('a malformed response cannot suppress the pending command timeout', () => {
  const f = fixture({closed:true});
  f.act('start');
  f.status('0 READY 0');
  assert.equal(f.status('1 ACTIVE bogus'),'STARTING');
  assert.equal(f.tick(16),'NOHELPER');
  assert.equal(f.io.commands.at(-1),'2 QUIT 0\n');
  assert.equal(f.state.authorized,false);
  assert.equal(f.status('1 ACTIVE '+(epoch+3600)),'NOHELPER');
});

test('failed extension attempts cleanup and invalidates the helper connection', () => {
  const f = fixture({closed:true});
  const helper = f.startClosed();
  f.io.failSend = true;
  assert.equal(f.act('extend'),'NOHELPER');
  assert.deepEqual(f.io.commands.slice(-2), ['2 EXTEND 900\n','3 QUIT 0\n']);
  assert.equal(helper.running,false);
  assert.equal(f.state.authorized,false);
  assert.equal(f.state.end,0);
});

test('display sleep is available only during a confirmed active timer and leaves its deadline intact', () => {
  for (const closed of [true,false]) {
    const f = fixture({closed});
    f.act('display');
    assert.deepEqual(f.io.events,[]);
    if (closed) f.startClosed(); else f.act('start');
    const end = f.state.end;
    assert.equal(f.act('display'),'ACTIVE');
    assert.equal(f.state.end,end);
    assert.deepEqual(f.io.events.at(-1),['display']);
    f.act('stop');
    f.act('display');
    assert.equal(f.io.events.filter(x=>x[0]==='display').length,1);
  }
});

test('fresh handshake is exact and late ticks accept an already completed hold',()=>{
  const f=fixture({closed:true});
  f.act('start');
  for (const invalid of ['5 ACTIVE 10009','1 ERROR 0','1 READY 0'])assert.equal(f.status(invalid),'AUTH');
  assert.equal(f.status('0 READY 0'),'STARTING');
  assert.equal(f.status('1 READY 0'),'STARTING');
  f.io.clock+=19;
  assert.equal(f.status('1 ACTIVE '+(epoch+7200)),'ACTIVE');
});
test('lid verification requires sustained samples and detects a missed interval',()=>{
  const f=fixture({closed:true});
  f.io.readLid=()=>true;
  f.startClosed();
  f.act('test');
  for(let i=0;i<6;i++)f.tick(2);
  assert.equal(f.state.probe,'waiting');
  f.tick(2); assert.equal(f.state.probe,'pass');
  f.act('test'); f.tick(8); assert.equal(f.state.probe,'gap');
  f.act('test'); f.io.readLid=()=>null; f.tick(2);assert.equal(f.state.probe,'unknown');
  f.act('test'); f.io.readLid=()=>false; for(let i=0;i<23;i++)f.tick(2); assert.equal(f.state.probe,'unknown');
  f.act('test'); f.act('test'); assert.equal(f.state.probe,'idle');
  f.act('test'); f.act('stop'); f.status('2 STOPPED 0'); assert.equal(f.state.probe,'idle');
});

test('check for another timer before requesting administrator approval', () => {
  for (const status of ['BUSY','ERROR','LOCKED']) {
    const f=fixture({closed:true});
    f.io.checkOverride=()=>status;
    assert.equal(f.act('start'),status);
    assert.equal(f.io.helpers.length,0);
    f.act('prefs',{closed:false});
    assert.equal(f.act('start'),'ACTIVE');
  }
});

test('retry only through the current authorized session after failed restoration', () => {
  const f=fixture({closed:true});
  f.startClosed();
  f.act('stop');
  assert.equal(f.status('2 RESTORE 0'),'RESTORE');
  assert.equal(f.act('retry'),'STOPPING');
  assert.equal(f.io.commands.at(-1),'3 STOP 0\n');
  assert.equal(f.status('3 STOPPED 0'),'STOPPED');
  assert.equal(f.act('retry'),'STOPPED');
  assert.equal(f.io.commands.length,3);
});

test('Until stopped is opt-in, keeps the last duration and does not survive relaunch', () => {
  const f=fixture({mins:30,forever:true});
  assert.equal(f.state.forever,false);
  f.act('prefs',{forever:true});
  assert.equal(f.state.forever,true);
  assert.deepEqual(f.io.prefs.at(-1),{lang:'en',mins:30,closed:false,screenOn:false});
  f.act('start');
  f.act('prefs',{forever:false,lang:'ko'});
  assert.equal(f.state.forever,true);
  assert.equal(f.state.lang,'ko');
  f.act('extend');
  assert.equal(f.io.holds.length,1);
  f.act('stop');
  f.act('prefs',{forever:false});
  f.act('start');
  assert.equal(f.io.holds.at(-1).seconds,1800);
});

test('unlimited sessions last beyond 48 hours without issuing an unbounded hold', () => {
  const f=fixture();
  f.act('prefs',{forever:true});
  f.act('start');
  const started=f.state.started;
  for(let i=0;i<2000;i++) {
    assert.equal(f.tick(90),'ACTIVE');
    assert.equal(f.io.holds.at(-1).seconds,180);
    assert.equal(f.io.holds.at(-2).released,true);
    assert.equal(f.state.started,started);
  }
  assert.equal(f.io.clock-started,180000);
  assert.equal(f.act('stop'),'STOPPED');
  assert.ok(f.io.holds.every(h=>h.released));
});

test('unlimited mode releases on low power, failed renewal, missed renewal or quit', () => {
  for(const problem of ['low','failure','late','quit']){
    const f=fixture();
    f.act('prefs',{forever:true});
    f.act('start');
    if(problem==='low'){f.io.battery='LOW';assert.equal(f.tick(10),'LOW');}
    if(problem==='failure'){f.io.failHold=true;assert.equal(f.tick(90),'ERROR');}
    if(problem==='late')assert.equal(f.tick(181),'ERROR');
    if(problem==='quit')f.act('quit');
    assert.equal(f.io.holds.length,1);
    assert.ok(f.io.holds[0].released);
  }
});

test('unlimited lid mode renews in one approved session and Stop wins during renewal', () => {
  const f=fixture({closed:true});
  f.act('prefs',{forever:true});
  assert.equal(f.act('start'),'AUTH');
  f.status('0 READY 0');
  assert.equal(f.io.commands[0],'1 START 180\n');
  f.status('1 ACTIVE '+(epoch+180));
  for(let seq=2;seq<=2002;seq++){
    assert.equal(f.tick(90),'ACTIVE');
    assert.equal(f.io.commands.at(-1),seq+' EXTEND 90\n');
    f.tick();
    assert.equal(f.io.commands.length,seq);
    if(seq<2002)f.status(seq+' ACTIVE '+(f.io.clock+180));
  }
  assert.equal(f.io.helpers.length,1);
  assert.equal(f.act('stop'),'STOPPING');
  assert.equal(f.io.commands.at(-1),'2003 STOP 0\n');
  assert.equal(f.status('2002 ACTIVE '+(f.io.clock+180)),'STOPPING');
  assert.equal(f.status('2003 STOPPED 0'),'STOPPED');
});

test('closed-lid mode respects a failed or unanswered automatic renewal', () => {
  for(const error of ['LOW','LOST','RESTORE','timeout']){
    const f=fixture({closed:true});
    f.act('prefs',{forever:true});
    f.act('start');
    f.status('0 READY 0');
    f.status('1 ACTIVE '+(epoch+180));
    f.tick(90);
    if(error==='timeout'){
      assert.equal(f.tick(16),'NOHELPER');
      assert.equal(f.io.commands.at(-1),'3 QUIT 0\n');
    }else assert.equal(f.status('2 '+error+' 0'),error);
    assert.equal(f.state.started,0);
  }
});


test('screen on keeps the display awake through extensions and renewals',()=>{
  for(const forever of [false,true]){
    const f=fixture({closed:true});
    f.act('prefs',{closed:false,screenOn:true,forever});
    assert.equal(f.io.prefs.at(-1).screenOn,true);
    assert.equal(f.act('start'),'ACTIVE');
    assert.equal(f.io.screenOn,true);
    f.act('display');
    assert.deepEqual(f.io.events,[['hold',forever?180:7200]]);
    f.act('prefs',{screenOn:false,closed:true});
    f.io.screenOn=false;
    if(forever)f.tick(90);else f.act('extend');
    assert.equal(f.io.screenOn,true);
    assert.equal(f.io.helpers.length,0);
    assert.equal(f.act('stop'),'STOPPED');
    assert.ok(f.io.holds.every(h=>h.released));
  }
});

test('screen on respects low battery, expiry, quit and exclusive lid choice',()=>{
  for(const action of ['low','expire','quit']){
    const f=fixture({mins:1,screenOn:true});
    f.act('start');
    assert.equal(f.io.screenOn,true);
    if(action==='low'){f.io.battery='LOW';assert.equal(f.tick(10),'LOW');}
    if(action==='expire')assert.equal(f.tick(60),'FINISHED');
    if(action==='quit')f.act('quit');
    assert.ok(f.io.holds[0].released);
  }
  const f=fixture({screenOn:true});
  f.act('prefs',{closed:true});
  assert.equal(f.state.screenOn,false);
  assert.equal(f.act('start'),'AUTH');
  assert.equal(f.io.holds.length,0);
});
