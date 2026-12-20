// All times in seconds. Port methods isolate macOS calls from timer logic.
function StayAwakeEngine(io, prefs) {
  var s={lang:prefs.lang==='ko'?'ko':'en',mins:validMinutes(prefs.mins)?prefs.mins:120,
    forever:false,started:0,closed:prefs.closed===true,screenOn:prefs.closed!==true&&prefs.screenOn===true,code:'READY',end:0,total:0,authorized:false,probe:'idle'};
  var hold=null, helper=null, pending=null, seq=0, seen='', nextCheck=0, queued=false, asked=0, probeAt=0, probeLast=0, closedSince=0;
  // Unlimited sessions renew short holds. If the app stops responding,
  // the system request or the helper deadline still expires on its own.
  var lease=180;
  function seconds(){return s.forever?lease:s.mins*60;}
  function validMinutes(n){return typeof n==='number' && isFinite(n) && n===Math.floor(n) && n>=1 && n<=1440;}
  function busy(){return ['ACTIVE','AUTH','STARTING','STOPPING','ADDING'].indexOf(s.code)>=0;}
  function finish(c){if(hold){io.release(hold);hold=null;}s.code=c;s.started=0;s.end=0;s.total=0;s.probe='idle';}
  function safeBattery(){
    var level=io.checkBattery();
    if(level==='LOW'||level==='ERROR'){finish(level);return false;}
    nextCheck=io.now()+10;return true;
  }
  function openStart(add){
    if(!safeBattery())return;
    var remaining=add?Math.max(1,s.end-io.now()):seconds();
    var length=add?Math.min(86400,remaining+900):remaining;
    var newer=io.inhibit(length,s.screenOn);
    if(!newer){if(!hold||s.forever)finish('ERROR');return;}
    if(!hold)s.started=io.now();
    if(hold)io.release(hold);
    hold=newer;s.total=add?s.total+length-remaining:length;
    s.code='ACTIVE';s.end=io.now()+length;
  }
  function disconnect(){
    if(helper&&!io.send(helper,(++seq)+' QUIT 0\n'))io.endHelper(helper);
    pending=null;queued=false;s.authorized=false;helper=null;finish('NOHELPER');
  }
  function write(command,n){
    var id=++seq;
    if(!io.send(helper,id+' '+command+' '+n+'\n')){
      disconnect();return false;
    }
    pending={id:id,op:command,at:io.now()};
    if(command==='EXTEND'&&s.forever)return true;
    s.code=({START:'STARTING',STOP:'STOPPING',EXTEND:'ADDING'})[command];
    return true;
  }
  function adminStart(){
    if(!safeBattery())return;
    if(io.checkOverride){
      var result=io.checkOverride();
      if(result!=='OK'){finish(result);return;}
    }
    if(helper&&s.authorized&&io.running(helper)){write('START',seconds());return;}
    if(helper&&io.running(helper)){finish('ERROR');return;}
    seq=0;seen='';s.authorized=false;queued=true;s.code='AUTH';
    asked=io.now();helper=io.authorize(s.lang);
    if(!helper){queued=false;finish('ERROR');}
  }
  function syncHelper(){
    if(!helper)return;
    if(!io.running(helper)){
      var err=io.result(helper);
      if(queued)finish(err==='DENIED'?'DENIED':'ERROR');
      else if(s.closed&&(pending||s.code==='ACTIVE'))finish('NOHELPER');
      helper=null;pending=null;queued=false;s.authorized=false;return;
    }
    if(queued&&io.now()-asked>180){
      io.endHelper(helper);helper=null;queued=false;finish('DENIED');return;
    }
    var line=io.read(helper);
    var m=/^(\d+) (READY|ACTIVE|STOPPED|FINISHED|LOW|BUSY|ERROR|LOST|RESTORE) (\d+)$/.exec(line);
    if(queued){
      if(line==='0 READY 0'){seen=line;s.authorized=true;queued=false;write('START',seconds());}
      return;
    }
    if(m && line!==seen && m[2]!=='READY' && +m[1]===seq && (s.closed || (pending&&pending.op==='STOP')) &&
        (m[2]!=='ACTIVE'||(+m[3]>0&&+m[3]<=io.now()+86401))){
      seen=line;
      if(m[2]==='ACTIVE'){
        if(!s.started)s.started=io.now();
        if(s.forever)s.total=0;
        else if(pending&&pending.op==='EXTEND')s.total+=Math.max(0,+m[3]-s.end);
        else if(!s.total)s.total=s.mins*60;
        s.end=+m[3];s.code='ACTIVE';
      }else if(m[2]!=='READY')finish(m[2]);
      pending=null;
    }
    if(pending && io.now()-pending.at>15)disconnect();
  }
  function probe(){
    if(s.probe!=='waiting'||s.code!=='ACTIVE')return;
    var t=io.now();
    if(t-probeLast<2)return;
    if(t-probeLast>5){s.probe='gap';return;}
    probeLast=t;
    var lid=io.readLid();
    if(lid===null){s.probe='unknown';return;}
    if(lid){
      if(!closedSince)closedSince=t;
      if(t-closedSince>=12){s.probe='pass';return;}
    }else closedSince=0;
    if(t-probeAt>=45)s.probe='unknown';
  }
  this.tick=function(){
    syncHelper();probe();
    if(hold){
      if(io.now()>=s.end)finish(s.forever?'ERROR':'FINISHED');
      else if(!io.running(hold))finish('ERROR');
      else if(s.forever&&s.end-io.now()<=lease/2)openStart(false);
      else if(io.now()>=nextCheck)safeBattery();
    }
    if(s.closed&&s.code==='ACTIVE'&&!pending){
      var remaining=s.end-io.now();
      if(remaining < -10)write('STOP',0);
      else if(s.forever&&remaining>0&&remaining<=lease/2)write('EXTEND',lease/2);
    }
    return s;
  };
  this.accept=function(m){
    if(!m||typeof m.a!=='string')return s;
    this.tick();
    if(m.a==='prefs'){
      if(m.lang==='en'||m.lang==='ko')s.lang=m.lang;
      if(!busy()){
        if(validMinutes(m.mins))s.mins=m.mins;
        if(typeof m.forever==='boolean')s.forever=m.forever;
        if(typeof m.closed==='boolean')s.closed=m.closed;
        if(typeof m.screenOn==='boolean')s.screenOn=m.screenOn;
        if(s.closed)s.screenOn=false;
        if(s.code!=='RESTORE'&&s.code!=='NOHELPER')s.code='READY';
      }
      io.save({lang:s.lang,mins:s.mins,closed:s.closed,screenOn:s.screenOn});
    }else if(m.a==='retry'&&s.code==='RESTORE'&&helper&&s.authorized){
      write('STOP',0);
    }else if(m.a==='start'&&!busy()){
      if(s.closed)adminStart();else openStart(false);
    }else if(m.a==='stop'&&s.code==='ACTIVE'){
      if(s.closed)write('STOP',0);else finish('STOPPED');
    }else if(m.a==='extend'&&!s.forever&&s.code==='ACTIVE'&&s.end-io.now()<=85500){
      if(s.closed)write('EXTEND',900);else openStart(true);
    }else if(m.a==='test'&&s.closed&&s.code==='ACTIVE'){
      if(s.probe==='waiting')s.probe='idle';
      else{probeAt=probeLast=io.now();closedSince=0;s.probe='waiting';}
    }else if(m.a==='display'&&s.code==='ACTIVE'&&!s.screenOn){
      io.sleepDisplay();
    }else if(m.a==='quit'){
      if(hold){io.release(hold);hold=null;}
      if(helper){
        if(queued)io.endHelper(helper);
        else io.send(helper,(++seq)+' QUIT 0\n');
      }
      io.quit();
    }
    return s;
  };
  this.state=s;
}
if(typeof module!=='undefined')module.exports=StayAwakeEngine;
