// In-page assertions with an isolated WKScriptMessageHandler spy. No macOS I/O.
(async function(){
  const mode=getComputedStyle(document.body).backgroundColor.match(/\d+/)[0]<100?'dark':'light';
  const report={checks:0,errors:[],messages:0};
  function expect(value,label){
    report.checks++;
    if(!value&&!report.errors.includes(label)&&report.errors.length<12)report.errors.push(label);
  }
  const log=window.__log;
  const id=name=>document.getElementById(name);
  const click=name=>id(name).click();
  const text=name=>id(name).textContent.trim();
  const next=(a,name)=>{const n=log.length;click(name);expect(log.length===n+1&&log[n].a===a,name+' must send '+a);};
  const key=(name,k,shiftKey=false)=>id(name).dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true,shiftKey,cancelable:true}));
  const silent=(name)=>{const n=log.length;click(name);expect(log.length===n,name+' must not send a command');};
  const modeReady=(lang,closed=false)=>window.applyNative({lang,closed,code:'READY',authorized:false,total:7200,end:0,mins:120});
  const active=(closed=false,seconds=3600,total=7200)=>window.applyNative({code:'ACTIVE',closed,end:Math.floor(Date.now()/1000)+seconds,total,authorized:closed});
  const checkBox=(node,scope,name)=>{
    const r=node.getBoundingClientRect();
    if(r.width===0||r.height===0||getComputedStyle(node).visibility==='hidden')return;
    const label=node.id||node.className||node.tagName;
    expect(r.left>=scope.left-1&&r.right<=scope.right+1&&r.top>=scope.top-1&&r.bottom<=scope.bottom+1,name+' outside '+label);
    if(node.tagName!=='INPUT'&&node.clientWidth>0)expect(node.scrollWidth<=node.clientWidth+2&&node.scrollHeight<=node.clientHeight+2,name+' clips '+label);
  };
  function layout(name){
    const scope={top:0,left:0,right:innerWidth,bottom:innerHeight};
    const root=!id('welcome').hidden?id('welcome'):id('overlay').hidden?document.querySelector('main'):document.querySelector('.sheet');
    checkBox(root,scope,name);
    const r=root.getBoundingClientRect();
    for(const el of root.querySelectorAll('button,input,label,h1,h2,li,strong,small,p,header,footer,#phase,#runInfo,#battery,#lidHelp,#lidTitle,#brand,#caption,#probeHelp,#probeTitle,#tryTest'))checkBox(el,r,name);
    for(const el of root.querySelectorAll('button')){
      if(!el.offsetWidth||getComputedStyle(el).visibility==='hidden') continue;
      expect(el.textContent.trim()||el.getAttribute('aria-label'),name+' empty label '+el.id);
      if(!el.disabled){
        const b=el.getBoundingClientRect();
        const top=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
        expect(top&&top.closest('button')===el,name+' occluded '+el.id);
      }
    }
  }
  try{
    await document.fonts.ready;
    expect(log.length===1&&log[0].a==='init','bridge initializes once');
    const wide=innerWidth===540;
    if(wide)expect(id('lakeView').naturalWidth>0,'missing illustration');
    expect(wide?innerHeight===582:innerWidth===364&&innerHeight===484,'viewport '+innerWidth+'x'+innerHeight);
    expect(text('time')==='02:00:00','two hour default');
    for(const lang of ['ko','en']){
      const ko=lang==='ko',local=message=>ko?/[가-힣]/.test(message):!!message&&!/[가-힣]/.test(message);
      next('prefs',lang);
      expect(document.documentElement.lang===lang&&log.at(-1).lang===lang,'language '+lang);
      modeReady(lang);
      window.applyNative({welcome:true});
      expect(document.querySelector('main').inert&&local(text('tourTitle'))&&local(text('tourDone')),'welcome '+lang);
      expect(id('welcomeFox').src===id('lakeView').src,'welcome illustration');
      layout(lang+' first run');
      next('prefs',ko?'tourEn':'tourKo');
      expect(!local(text('tourTitle'))&&!id('welcome').hidden,'language inside tour');
      next('prefs',ko?'tourKo':'tourEn');
      next('welcomeDone',ko?'tourDone':'tourSkip');
      window.applyNative({welcome:false});
      expect(id('welcome').hidden&&!document.querySelector('main').inert,'exit welcome');
      window.applyNative({welcome:true});key('tourDone','Escape');
      expect(id('welcome').hidden&&log.at(-1).a==='welcomeDone','escape welcome');
      window.applyNative({welcome:false});
      expect(id(lang).getAttribute('aria-pressed')==='true','locale selection '+lang);
      for(const e of ['brand','lidHelp','lidTitle','main','quit','battery','caption','phase'])expect(local(text(e)),lang+' locale '+e);
      layout(lang+' ready');
      next('prefs','keepScreen');
      expect(log.at(-1).screenOn&&!log.at(-1).closed&&local(text('lidHelp')),'screen on selection');
      layout(lang+' screen on ready');
      next('start','main');active();
      expect(id('display').hidden&&!id('screenStatus').hidden&&local(text('screenStatus')),'screen hold status');
      expect(id('keepScreen').disabled&&id('normal').disabled,'no mode switch while active');
      layout(lang+' screen on active');
      next('stop','main');modeReady(lang);
      next('prefs','normal');
      expect(!log.at(-1).screenOn&&!log.at(-1).closed,'return to standard');
      const rail=id('presets').style;
      expect(rail.getPropertyValue('--choice')==='2'&&rail.getPropertyValue('--chosen')==='1','two hour highlight');
      silent('settings');
      for(const status of ['unavailable','idle','checking','failed','changed','current','available','installing']){
        const update={current:'0.9.1',version:'0.9.2',checked:1797740000,status,safe:false,mode:'manual'};
        window.applyNative({update});
        expect(local(text('dialogTitle'))&&local(text('updateStatus')),lang+' update '+status);
        layout(lang+' update '+status);
        expect(id('confirm').disabled===['unavailable','checking','available','installing'].includes(status),'safe action '+status);
        if(status==='idle'){
          for(const key of ['manual','notify','auto']){next('updateMode',key);expect(log.at(-1).mode===key,'mode '+key);}
          next('checkUpdate','confirm');
        }
        if(status==='available'){
          silent('confirm');next('releaseNotes','releaseNotes');
          window.applyNative({update:{...update,safe:true}});
          layout(lang+' update with tour');next('installUpdate','confirm');
        }
      }
      window.applyNative({update:{current:'0.9.2',status:'idle',mode:'manual'}});
      silent('cancel');
      expect(id('overlay').hidden&&!id('main').disabled,'return from updates');
      next(wide?'compact':'openWindow','openWindow');
      next('prefs','forever');
      expect(log.at(-1).forever===true&&text('time')==='∞'&&local(text('caption')),'select until stopped');
      expect(id('custom').getAttribute('aria-label').includes(dict[lang].pick),'custom time action has one label');
      expect(!id('time').closest('button')&&!id('caption').closest('button'),'no duplicate actions');
      expect(rail.getPropertyValue('--choice')==='4','unlimited highlight');
      layout(lang+' selected forever');
      next('start','main');
      window.applyNative({code:'ACTIVE',forever:true,started:Math.floor(Date.now()/1000)-65});
      expect(text('time')==='∞'&&text('runInfo').includes('00:01:0'),'elapsed time');
      expect(id('extend').hidden&&id('extend').disabled,'hide extension');
      expect(id('custom').hidden&&id('readout').getAttribute('aria-hidden')==='false','expose static time when active');
      layout(lang+' running forever');
      silent('extend');next('stop','main');
      window.applyNative({code:'STOPPED'});
      next('prefs','forever');
      expect(!log.at(-1).forever&&text('time')==='02:00:00','restore previous duration');
      next('prefs','forever');
      for(const m of [30,60,120,240]){
        const b=document.querySelector('[data-min="'+m+'"]');b.click();
        expect(log.at(-1).mins===m&&b.getAttribute('aria-pressed')==='true','preset '+m);
        expect(document.querySelectorAll('#presets [aria-pressed=true]').length===1,'exclusive preset');
      }
      next('prefs','plus');expect(log.at(-1).mins===255,'+15');
      next('prefs','minus');expect(log.at(-1).mins===240,'-15');
      id('custom').focus();silent('custom');
      expect(document.activeElement===id('hh')&&!id('overlay').hidden,'custom dialog initial focus');
      key('hh','Tab',true);expect(document.activeElement===id('confirm'),'wrap backward');
      key('confirm','Tab');expect(document.activeElement===id('hh'),'wrap forward');
      key('hh','Escape');expect(id('overlay').hidden&&document.activeElement===id('custom'),'escape and restore focus');
      silent('custom');window.resetPanel();
      expect(id('overlay').hidden&&document.activeElement===document.querySelector('main'),'no stale dialog or false language focus on reopen');
      silent('custom');
      for(const [h,m] of [[0,0],[-1,42],[25,0],[24,1],[1,60],[1,-1],[1.5,0],[0,1.5],['',22],[1,'']]){
        id('hh').value=h;id('mm').value=m;silent('confirm');
        const bad=h===''||!Number.isInteger(h)||h<0||h>24?'hh':'mm';
        expect(document.activeElement===id(bad)&&id(bad).getAttribute('aria-invalid')==='true',lang+' corrected field '+h+'/'+m);
        expect(text('error')!==text('message'),'specific error');
        expect(!id('error').hidden&&local(text('error'))&&!id('overlay').hidden,'reject '+h+'/'+m);
      }
      layout(lang+' validation');
      id('mm').dispatchEvent(new Event('input'));
      expect(id('error').hidden&&!id('mm').hasAttribute('aria-invalid'),'clear stale error');
      id('hh').value=24;id('mm').value=0;next('prefs','confirm');
      expect(rail.getPropertyValue('--chosen')==='0','no preset highlight for custom duration');
      expect(text('time')==='24:00:00'&&id('plus').disabled,'maximum');silent('plus');
      click('custom');id('hh').value=0;id('mm').value=1;key('mm','Enter');
      expect(log.at(-1).mins===1&&id('minus').disabled&&id('overlay').hidden,'minimum via Enter');silent('minus');
      modeReady(lang);
      next('start','main');
      active();layout(lang+' active');
      const beforeDouble=log.length;
      id('main').dispatchEvent(new MouseEvent('click',{detail:2}));
      expect(log.length===beforeDouble,'ignore second click on Start');
      expect(local(text('display'))&&local(text('extend'))&&local(text('runInfo')),'active text '+lang);
      expect(id('presets').hidden&&!id('running').hidden,'active controls');
      expect(Math.abs(parseFloat(id('progress').style.width)-50)<0.1,'elapsed');
      for(const k of ['custom','minus','plus','lid']){expect(id(k).disabled,'disabled '+k);silent(k);}
      next('display','display');next('extend','extend');
      active(false,86400,86400);
      expect(text('caption').startsWith(dict[lang].tomorrow),'show next day');
      expect(id('caption').getBoundingClientRect().width<=innerWidth,'caption fits');
      expect(id('extend').disabled,'disable over limit');silent('extend');layout(lang+' 24h');
      silent('quit');expect(document.activeElement===id('cancel'),'safe quit focus');expect(!id('overlay').hidden&&local(text('dialogTitle')),'quit prompt');layout(lang+' quit');
      silent('cancel');expect(id('overlay').hidden,'cancel quit');
      silent('quit');next('quit','confirm');
      next('stop','main');modeReady(lang);next('quit','quit');
      next('prefs','lid');expect(log.at(-1).closed&&id('lid').getAttribute('aria-pressed')==='true','closed preference');
      silent('main');expect(document.activeElement===id('cancel'),'safe approval focus');expect(local(text('message'))&&!id('overlay').hidden,'authorization sheet');layout(lang+' prompt');
      silent('cancel');expect(id('overlay').hidden,'cancel auth');
      silent('main');next('start','confirm');
      for(const code of ['AUTH','STARTING','STOPPING','ADDING']){
        window.applyNative({code});layout(lang+' '+code);
        expect(id('main').disabled&&id('lid').disabled,'busy '+code);silent('main');
      }
      active(true);layout(lang+' closed');
      expect(!id('testLid').hidden&&id('modes').hidden,'closed test available');
      for(const probe of ['idle','waiting','pass','gap','unknown']){
        window.applyNative({probe});
        layout(lang+' probe '+probe);
        expect(local(text('probeTitle'))&&local(text('probeHelp'))&&local(text('tryTest')),lang+' probe '+probe);
        if(['idle','waiting','pass'].includes(probe)){
          expect(text('probeTitle')===dict[lang].probeTitles[probe],lang+' specific test state '+probe);
          expect(/lock|잠[금길기]/i.test(text('probeHelp')),lang+' lock screen guidance '+probe);
        }
        expect(id('testLid').querySelector('use').getAttribute('href')===(probe==='pass'?'#lidPassed':'#laptop'),lang+' success icon '+probe);
        next('test','testLid');
      }
      silent('quit');
      window.applyNative({code:'FINISHED'});
      expect(id('overlay').hidden,'dismiss stale exit after expiry');
      active(true);
      next('stop','main');window.applyNative({code:'STOPPED',closed:true,authorized:true});
      next('start','main');expect(id('overlay').hidden,'reuse approval');
      window.applyNative({code:'FINISHED'});layout(lang+' finished');
      for(const code of ['LOW','BUSY','LOCKED','DENIED','ERROR','LOST','RESTORE','NOHELPER']){
        window.applyNative({closed:true,code});
        expect(!id('overlay').hidden&&local(text('dialogTitle'))&&local(text('message'))&&local(text('confirm')),lang+' '+code+' message');
        key('confirm','Escape');
        expect(!id('warning').hidden&&text('warning')===text('dialogTitle'),'persistent issue '+code);
        layout(lang+' dismissed '+code);
        silent('warning');expect(!id('overlay').hidden,'reopen issue '+code);
        if(['BUSY','LOCKED','DENIED','LOST'].includes(code)){
          layout(lang+' '+code);
          expect(!id('cancel').hidden&&text('confirm')===dict[lang].openLid,'offer open lid');
          silent('cancel');expect(state.closed,'cancel keeps mode');
          window.applyNative({code:'READY'});window.applyNative({code});
          next('prefs','confirm');expect(!log.at(-1).closed&&id('overlay').hidden,'change only the preference');
          continue;
        }
        expect(id('cancel').hidden===(code!=='RESTORE'||!state.authorized),'dismiss '+code);
        layout(lang+' '+code);if(code==='RESTORE'&&state.authorized)next('retry','confirm');else silent('confirm');expect(id('overlay').hidden,'dismiss '+code);
      }
      modeReady(lang);
      for (const i of [1,2]){
        next('start','main'); window.applyNative({code:'LOW'});
        expect(!id('overlay').hidden&&local(text('message')),lang+' low battery attempt '+i);
        if(!id('overlay').hidden)silent('confirm');
      }
      modeReady(lang);
    }
    // One accessible time value. Updating the seconds must not animate every digit.
    const time=id('time');
    setReadout('01:23:46');
    const stableHour=time.firstElementChild;
    setReadout('01:23:45');
    expect(time.children.length===8&&stableHour===time.firstElementChild,'retain unchanged digit nodes');
    expect(time.getAttribute('aria-label')==='01:23:45'&&text('time')==='01:23:45','one accessible value');
    expect(time.lastElementChild.classList.contains('roll')===(!document.hidden&&!reducedMotion.matches),'honor visibility and reduced motion');
    setReadout('∞');setReadout('02:00:00');
    expect(text('time')==='02:00:00'&&!time.querySelector('.roll'),'return from unlimited without stale digits');
    // Loop actions through the real timer engine with a mock device.
    const oldNow=Date.now;
    let clock=Math.floor(oldNow()/1000),low=false,displayOff=0,approvals=0;
    const records=[],helper={running:true,line:''};
    const io={
      now:()=>clock,
      checkBattery:()=>low?'LOW':'OK',
      save:()=>{},
      inhibit:()=>({running:true}),
      release:p=>{p.running=false;},
      running:p=>p.running,
      sleepDisplay:()=>{displayOff++;},
      authorize:()=>{approvals++;return helper;},
      send:(p,line)=>{records.push(line.trim());return true;},
      read:p=>p.line,
      readLid:()=>true,
      endHelper:p=>{p.running=false;},
      result:()=>null,
      quit:()=>{}
    };
    const engine=new StayAwakeEngine(io,{});
    Date.now=()=>clock*1000;
    function flush(t=0,reply=null){
      clock+=t;
      if(reply!==null)helper.line=reply;
      window.applyNative({...engine.tick()});
    }
    window.webkit.messageHandlers.stayawake.postMessage=body=>{
      const m=JSON.parse(body);
      log.push(m);
      window.applyNative({...engine.accept(m)});
    };
    flush();
    next('start','main');flush(5);
    expect(text('time')==='01:59:55','live countdown');
    next('prefs','ko');expect(text('time')==='01:59:55','language keeps active timer');
    next('extend','extend');expect(text('time')==='02:14:55','extension shown');
    next('display','display');expect(displayOff===1&&approvals===0,'no admin prompt for open mode');
    low=true;flush(10);
    expect(!id('overlay').hidden&&engine.state.code==='LOW','automatic battery cutoff');
    silent('confirm');low=false;
    next('prefs','lid');silent('main');next('start','confirm');
    expect(approvals===1&&engine.state.code==='AUTH','wait for approval');
    flush(1,'0 READY 0');expect(records.at(-1)==='1 START 7200','start after approval');
    flush(1,'1 ACTIVE '+(clock+7201));
    expect(!id('testLid').hidden,'closed lid test enabled after positive acknowledgment');
    next('test','testLid');flush(2);next('test','testLid');
    expect(engine.state.probe==='idle','cancel probe');
    next('test','testLid');flush(6);
    expect(engine.state.probe==='gap','detect sampling gap');
    next('test','testLid');for(let i=0;i<7;i++)flush(2);
    expect(engine.state.probe==='pass','continuous closed lid samples');
    next('stop','main');expect(records.at(-1)==='2 STOP 0','stop submitted');
    flush(1,'2 STOPPED 0');next('start','main');
    expect(records.at(-1)==='3 START 7200'&&approvals===1,'reuse live helper');
    flush(1,'3 ACTIVE '+(clock+7201));
    silent('quit');next('quit','confirm');expect(records.at(-1)==='4 QUIT 0','active quit');
    Date.now=oldNow;
  }catch(e){report.errors.push(String(e)+' at '+e.line);}
  report.messages=log.length;
  document.title='QA-'+mode+' '+JSON.stringify(report);
})();
