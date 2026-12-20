'use strict';
const $ = id => document.getElementById(id);
const native = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.stayawake;
let state={lang:'en',mins:120,closed:false,screenOn:false,code:'READY',end:0,total:7200,authorized:false,pct:null}, dialog='', returning;
const dict={
  en:{forever:'No time limit',always:'Always',elapsed:'elapsed',startAlways:'Keep awake',stopAlways:'Stop',brand:'Stay Awake',title:'Stay Awake',langs:'Language',pick:'Custom duration',less:'Subtract 15 minutes',more:'Add 15 minutes',presets:['30 min','1 hour','2 hours','4 hours'],modes:'Sleep options',normal:'Standard',keepScreen:'Screen on',lid:'Lid closed',off:'Leave the lid open. The screen can turn off.',on:'Experimental. macOS may ask for approval.',unlocked:'Experimental. Admin approval is still active.',lit:'Keep the lid open. macOS can still lock the screen.',litNow:'Screen stays on',litHelp:'Idle display sleep is off. Lock settings still apply.',running:'Keep the lid open',onRun:'Your Mac keeps working with the display off.',retry:'Retry restoration',start:'Start timer',stop:'Stop timer',extend:'+15 min',screen:'Turn off display now',guard:'Stops at 10% battery',quit:'Quit',end:'Ends at ',remaining:'remaining',active:'Awake',ready:'Ready',done:'Timer finished',stopped:'Timer stopped',loading:'Starting…',approve:'Waiting for macOS…',stopping:'Stopping…',adding:'Extending…',notice:'Check settings',hh:'Hours',mm:'Minutes',hint:'Choose a duration from 1 minute to 24 hours.',badHours:'Enter a whole number from 0 to 24.',badMinutes:'Enter a whole number from 0 to 59.',tooLong:'At 24 hours, set minutes to 0.',zero:'Enter at least 1 minute.',openLid:'Use with lid open',tomorrow:'Ends tomorrow at ',cancel:'Cancel',save:'Set duration',ok:'Got it',exitTitle:'Stop the timer and quit?',exitMsg:'Stay Awake will release its sleep setting.',exit:'Stop and quit',about:'Keep working with the lid closed?',aboutText:'Your screen can still go dark and lock while your Mac works.\n\nThis experimental setting affects the whole Mac and may not work on every model. macOS may ask for approval. It lasts for 15 minutes after the timer ends.\n\nKeep your Mac on a hard, ventilated surface. Never run it inside a bag.',allow:'Continue',check:'Check closed-lid mode',probeTitles:{idle:'Closed-lid mode is on',waiting:'Close the lid for 20 seconds',pass:'Your Mac stayed awake'},probe:{idle:'Your screen can still go dark and lock.',waiting:'Reopen it and unlock your Mac to see the result.',pass:'The timer ran with the lid closed. A lock screen is normal.',gap:'A gap was detected. The Mac may have slept.',unknown:'Could not confirm. Keep the lid open.'},tryTest:'Test',retest:'Retry',issues:{
    LOW:['Battery is low','Connect power before starting another timer. Stay Awake stops at 10% while on battery.'],
    LOCKED:['Another session has the lock','Quit any other copy of Stay Awake. If this persists, restart your Mac. You can still use the lid-open timer.'],
    BUSY:['Sleep already disabled','Another timer or setting already keeps this Mac awake. Leave it as is and use Stay Awake with the lid open.'],
    DENIED:['Approval canceled','The closed-lid timer did not start. You can still run a timer with the lid open.'],
    ERROR:['Couldn’t verify the timer','Check your Mac’s power settings. Closed-lid use may be unavailable on this Mac.'],
    LOST:['Sleep setting changed','Keep the lid open. Another app or power policy may have restored sleep. This timer has stopped.'],
    RESTORE:['Check sleep settings','Normal sleep could not be confirmed. If no other tool is keeping your Mac awake, run this in Terminal.\n\nsudo pmset -a disablesleep 0'],
    NOHELPER:['Timer connection lost','Check that sleep is allowed again with pmset -g in Terminal. If SleepDisabled is 1 and no other timer is running, use sudo pmset -a disablesleep 0.']
  }},
  ko:{forever:'시간 제한 없음',always:'계속',elapsed:'경과',startAlways:'계속 깨어 있기',stopAlways:'중지',brand:'잠자기 방지',title:'잠자기 방지',langs:'언어',pick:'직접 설정',less:'15분 줄이기',more:'15분 늘리기',presets:['30분','1시간','2시간','4시간'],modes:'잠자기 설정',normal:'기본',keepScreen:'화면 켜기',lid:'덮개 닫기',off:'덮개를 열어 두세요. 화면은 꺼질 수 있어요.',on:'실험 기능이에요. 관리자 승인이 필요할 수 있어요.',unlocked:'실험 기능이에요. 관리자 승인이 아직 유효해요.',lit:'덮개를 열어 두세요. 화면이 잠길 수는 있어요.',litNow:'화면 켜짐 유지 중',litHelp:'화면 꺼짐만 막아요. 잠금 설정은 그대로예요.',running:'덮개를 열어 두세요',onRun:'화면을 꺼도 Mac은 계속 작동해요.',retry:'다시 복원하기',start:'타이머 시작',stop:'타이머 중지',extend:'15분 추가',screen:'지금 화면 끄기',guard:'배터리 10%에서 자동 중지',quit:'종료',end:'종료 예정 ',remaining:'남음',active:'잠자기 방지 중',ready:'준비됨',done:'타이머 완료',stopped:'타이머 중지됨',loading:'시작 중…',approve:'관리자 승인 대기 중…',stopping:'중지 중…',adding:'시간 추가 중…',notice:'설정 확인 필요',hh:'시간',mm:'분',hint:'1분부터 24시간까지 설정할 수 있어요.',badHours:'시간은 0부터 24까지 정수로 입력하세요.',badMinutes:'분은 0부터 59까지 정수로 입력하세요.',tooLong:'24시간을 선택하면 분은 0으로 설정하세요.',zero:'1분 이상 입력하세요.',openLid:'덮개를 열고 사용',tomorrow:'내일 종료 예정 ',cancel:'취소',save:'시간 설정',ok:'확인',exitTitle:'타이머를 중지하고 종료할까요?',exitMsg:'잠자기 설정을 원래대로 되돌립니다.',exit:'중지 후 종료',about:'덮개를 닫아도 계속 실행할까요?',aboutText:'화면이 꺼지거나 잠겨도 Mac은 계속 작동해요.\n\n이 실험 기능은 Mac 전체의 잠자기 설정을 바꿔요. 기종에 따라 작동하지 않을 수 있어요. 관리자 승인은 타이머가 끝난 뒤 15분간 유효해요.\n\n통풍이 잘되는 단단한 바닥에 Mac을 두세요. 가방 안에서는 실행하지 마세요.',allow:'계속',check:'덮개 닫기 테스트',probeTitles:{idle:'덮개를 닫아도 잠자기 방지 중',waiting:'덮개를 20초 동안 닫아 주세요',pass:'Mac이 잠들지 않았어요'},probe:{idle:'화면은 평소처럼 꺼지거나 잠길 수 있어요.',waiting:'덮개를 열고 잠금을 풀면 결과를 볼 수 있어요.',pass:'덮개를 닫아도 타이머가 계속 작동했어요. 화면이 잠기는 건 정상이에요.',gap:'실행이 잠시 멈췄어요. 잠자기 상태였을 수 있어요.',unknown:'확인할 수 없어요. 덮개를 열어 두세요.'},tryTest:'테스트',retest:'재시도',issues:{
    LOW:['배터리가 부족해요','배터리 잔량이 10%가 되면 타이머가 멈춰요. 전원을 연결한 후 다시 시작하세요.'],
    LOCKED:['다른 세션이 사용 중이에요','다른 잠자기 방지 앱을 종료해 주세요. 문제가 계속되면 Mac을 재시동하세요. 덮개를 열어 두면 타이머를 쓸 수 있어요.'],
    BUSY:['잠자기 방지가 이미 켜져 있어요','다른 타이머나 설정이 잠자기를 막고 있어요. 기존 설정을 유지하고 덮개를 연 채 사용할 수 있어요.'],
    DENIED:['승인이 취소됐어요','타이머를 시작하지 못했어요. 덮개를 열어 두면 승인 없이 사용할 수 있어요.'],
    ERROR:['타이머를 확인할 수 없어요','Mac의 전원 설정을 확인하세요. 이 Mac에서는 덮개를 닫고 사용하는 기능이 지원되지 않을 수 있어요.'],
    LOST:['잠자기 설정이 변경됐어요','덮개를 열어 두세요. 다른 앱이나 전원 설정이 잠자기를 다시 허용한 것 같아요. 타이머가 멈췄어요.'],
    RESTORE:['잠자기 설정을 확인하세요','설정이 복원됐는지 확인할 수 없어요. 다른 잠자기 방지 앱을 사용 중이지 않다면 터미널에서 아래 명령을 실행하세요.\n\nsudo pmset -a disablesleep 0'],
    NOHELPER:['타이머 연결이 끊겼어요','터미널에서 pmset -g로 확인하세요. SleepDisabled 값이 1이고 실행 중인 다른 타이머가 없다면 sudo pmset -a disablesleep 0을 실행하세요.']
  }}
};
const tourCopy={
  en:{title:'Screen off. Mac awake.',skip:'Skip',done:'Show my timer',again:'Quick tour',
    steps:[['Choose how long','Start with two hours or choose ∞ for no time limit.'],
      ['Turn off just the display','Leave the lid open. Start the timer, then click “Turn off display now”. Your Mac keeps working.'],
      ['Find the sun in the menu bar','Closing the window keeps the timer running. Click the sun to check the time or stop.']]},
  ko:{title:'화면만 끄고 계속 작업해요',skip:'건너뛰기',done:'타이머 보기',again:'사용법 보기',
    steps:[['시간을 선택하세요','기본은 2시간이에요. 시간 제한 없이 쓰려면 ∞를 고르세요.'],
      ['화면만 끄세요','덮개를 열어 둔 채 타이머를 시작하고 ‘지금 화면 끄기’를 누르세요. Mac은 계속 작동해요.'],
      ['메뉴 막대에서 해 모양을 찾으세요','창을 닫아도 타이머는 계속 작동해요. 해 모양을 누르면 남은 시간을 보거나 중지할 수 있어요.']]}
};
function welcome(show){
  const first=$('welcome').hidden;
  $('welcome').hidden=!show;
  const main=document.querySelector('main');
  main.inert=show;
  if(!show){if(!first)main.focus();return;}
  const t=tourCopy[state.lang];
  $('welcomeFox').src=$('lakeView').src;
  $('tourTitle').textContent=t.title;
  $('tourDone').textContent=t.done;
  $('tourSkip').textContent=t.skip;
  $('tourGuard').textContent=tr().guard;
  $('tourLang').setAttribute('aria-label',tr().langs);
  $('tourEn').setAttribute('aria-pressed',String(state.lang==='en'));
  $('tourKo').setAttribute('aria-pressed',String(state.lang==='ko'));
  document.querySelectorAll('#welcome li').forEach((li,i)=>{
    li.querySelector('strong').textContent=t.steps[i][0];
    li.querySelector('small').textContent=t.steps[i][1];
  });
  if(first)$('tourTitle').focus();
}
function finishTour(){welcome(false);send('welcomeDone');}
const updateCopy={
  en:{title:'Updates',manual:['Manual','Check only when I ask.'],notify:['Notify me','Check daily. Ask before installing.'],auto:['Automatic on Quit','Check daily. Use the Quit button to install when the timer and approval have ended.'],
    changed:'The release changed. Check again.',privacy:'Checks contact GitHub. Stay Awake sends no analytics.',idle:'Ready to check.',checking:'Checking for updates…',current:'You have the latest version.',available:'Update available',installing:'Installing…',failed:'Could not update. Check your connection and try again.',unavailable:'This build does not support updates.',
    wait:'Wait for the timer and approval to end.',checked:'Last checked',notes:'See changes on GitHub',install:'Install and reopen',check:'Check now',close:'Done',menu:'Close this window and the timer stays in the menu bar.',lock:'Your Mac keeps working when the screen locks.'},
  ko:{title:'업데이트',manual:['직접 확인','원할 때만 확인해요.'],notify:['알림 받기','매일 확인하고 설치 전에 물어봐요.'],auto:['종료 시 자동 업데이트','매일 확인해요. 타이머와 관리자 승인이 끝난 뒤 종료 버튼을 누르면 설치해요.'],
    changed:'배포 버전이 바뀌었어요. 다시 확인해 주세요.',privacy:'GitHub에서 확인해요. 사용 기록은 보내지 않아요.',idle:'업데이트를 확인할 수 있어요.',checking:'업데이트 확인 중…',current:'최신 버전이에요.',available:'새 버전이 있어요',installing:'설치 중…',failed:'업데이트할 수 없어요. 인터넷 연결을 확인하고 다시 시도하세요.',unavailable:'이 버전에서는 업데이트를 지원하지 않아요.',
    wait:'타이머와 관리자 승인이 끝나면 설치할 수 있어요.',checked:'마지막 확인',notes:'GitHub에서 변경 사항 보기',install:'설치 후 다시 열기',check:'지금 확인',close:'닫기',menu:'창을 닫아도 메뉴 막대에서 타이머가 계속 작동해요.',lock:'화면이 잠겨도 Mac은 계속 작동해요.'}
};
function updatesUI(){
  const u=state.update||{mode:'manual',status:'unavailable'},t=updateCopy[state.lang];
  const found=u.status==='available',installing=u.status==='installing',offline=u.status==='unavailable';
  $('settings').title=found?t.available:t.title;
  $('settings').setAttribute('aria-label',found?t.title+' · '+t.available:t.title);
  $('settings').classList.toggle('available',found);
  if(installing){
    $('main').disabled=true;
    $('actionText').textContent=t.installing;
    if(!dialog)sheet('updates');
  }
  if(found&&u.safe&&u.mode==='auto')$('quit').title=state.lang==='ko'?'업데이트 후 종료':'Update and quit';
  else $('quit').removeAttribute('title');
  if(dialog!=='updates')return;
  $('dialogTitle').textContent=t.title+(u.current?' · '+u.current:'');
  $('message').textContent=t.privacy;
  for(const key of ['manual','notify','auto']){
    const button=$(key);
    button.disabled=offline||installing;
    button.setAttribute('aria-pressed',String(u.mode===key));
    const name=document.createElement('span'),hint=document.createElement('small');
    name.textContent=t[key][0];hint.textContent=t[key][1];
    name.appendChild(hint);button.replaceChildren(name);
  }
  $('tourAgain').textContent=tourCopy[state.lang].again;
  $('tourAgain').hidden=installing||!u.safe;
  $('releaseNotes').hidden=!found;
  $('releaseNotes').textContent=t.notes;
  $('updateStatus').textContent=found?t.available+' · '+u.version+(u.safe?'':' — '+t.wait):t[u.status];
  $('lastChecked').textContent=u.checked?t.checked+' · '+new Date(u.checked*1000).toLocaleString(state.lang==='ko'?'ko-KR':'en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'';
  $('confirm').textContent=found?t.install:installing?tr().cancel:t.check;
  $('confirm').disabled=offline||u.status==='checking'||(found&&!u.safe)||(installing&&!u.cancelable);
  $('cancel').textContent=t.close;
}
const pad=n=>String(n).padStart(2,'0');
const now=()=>Math.floor(Date.now()/1000);
const tr=()=>dict[state.lang]||dict.en;
function send(a,extras={}){
  if((a==='start'||a==='retry') && tr().issues[state.code]) present({code:'READY'});
  const msg={a,...extras};
  if(native) native.postMessage(JSON.stringify(msg));
  else if(typeof window.demoReceive==='function') window.demoReceive(msg);
}
function present(next){
  const previous=state; state=Object.assign({},state,next);
  if(JSON.stringify(state.update)!==JSON.stringify(previous.update)||state.forever!==previous.forever || state.probe!==previous.probe || state.lang!==previous.lang || state.code!==previous.code || state.closed!==previous.closed || state.screenOn!==previous.screenOn || state.authorized!==previous.authorized || state.mins!==previous.mins || !document.documentElement.dataset.ready) render();
  if(next.welcome!==undefined)welcome(!!state.welcome&&state.code==='READY');
  if(tr().issues[state.code] && state.code!==previous.code) sheet('issue');
  if(dialog==='exit' && ['FINISHED','STOPPED'].includes(state.code)) dismiss();
  tick();
}
window.applyNative=present;
// Animate only the digits that change. Keep one readable value for VoiceOver.
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
// Never leave a transition paused between two values when a window reopens.
function syncVisibility(){
  document.documentElement.toggleAttribute('data-still',document.hidden);
  if(document.hidden||reducedMotion.matches){
    $('time').querySelectorAll('.roll').forEach(slot=>slot.classList.remove('roll'));
  }
}
document.addEventListener('visibilitychange',syncVisibility);
reducedMotion.addEventListener('change',syncVisibility);
syncVisibility();
function setReadout(value){
  const time=$('time'),previous=time.textContent;
  if(previous===value&&time.hasAttribute('aria-label'))return;
  time.setAttribute('role','timer');
  time.setAttribute('aria-label',value);
  if(value==='∞'){time.textContent=value;return;}
  const roll=!document.hidden&&!reducedMotion.matches&&previous.length===value.length;
  const travel=previous>value?'-100%':'100%';
  if(time.children.length!==value.length)time.replaceChildren();
  Array.from(value).forEach((digit,index)=>{
    const oldSlot=time.children[index];
    if(oldSlot&&previous[index]===digit)return;
    const slot=document.createElement('span'),number=document.createElement('i');
    slot.className='figure';
    slot.setAttribute('aria-hidden','true');
    if(digit===':')number.className='colon';
    if(roll&&previous[index]!==digit){
      number.dataset.old=previous[index];
      number.style.setProperty('--travel',travel);
      slot.classList.add('roll');
    }
    number.textContent=digit;
    slot.appendChild(number);
    if(oldSlot)oldSlot.replaceWith(slot);else time.appendChild(slot);
  });
}
function tick(){
  const live=state.code==='ACTIVE'||state.code==='ADDING';
  const left=live ? Math.max(0,state.end-now()) : 60*state.mins;
  const text=state.forever?'∞':pad(Math.floor(left/3600))+':'+pad(Math.floor(left/60)%60)+':'+pad(left%60);
  setReadout(text);
  if(!live){
    const label=tr().pick+' · '+(state.forever?tr().forever:text);
    if($('custom').getAttribute('aria-label')!==label)$('custom').setAttribute('aria-label',label);
  }
  if(state.forever){
    $('caption').textContent=tr().forever;
    const elapsed=Math.max(0,now()-(state.started||now()));
    $('runInfo').textContent=pad(Math.floor(elapsed/3600))+':'+pad(Math.floor(elapsed/60)%60)+':'+pad(elapsed%60)+' '+tr().elapsed;
  }else if(live) {
    const ratio=left/Math.max(1,state.total);
    $('progress').style.width=Math.min(100,100*ratio)+'%';
    $('runInfo').textContent=Math.min(100,Math.ceil(100*ratio))+'% '+tr().remaining;
    $('extend').disabled=state.code!=='ACTIVE'||left>85500;
    const end=new Date(state.end*1000);
    const prefix=end.toDateString()===new Date(Date.now()).toDateString()?tr().end:tr().tomorrow;
    $('caption').textContent=prefix+end.toLocaleTimeString(state.lang==='ko'?'ko-KR':'en-US',{hour:'numeric',minute:'2-digit'});
  }
}
function render(){
  document.documentElement.dataset.ready='1';
  const t=tr(),live=['ACTIVE','ADDING'].includes(state.code),busy=['ADDING','AUTH','STARTING','STOPPING'].includes(state.code);
  const captions={ACTIVE:t.active,FINISHED:t.done,STOPPED:t.stopped,AUTH:t.approve,STARTING:state.closed?(state.lang==='ko'?'확인 중… 덮개를 열어 두세요':'Checking… Keep the lid open'):t.loading,STOPPING:t.stopping,ADDING:t.adding,READY:t.ready};
  document.title=t.title;document.documentElement.lang=state.lang;
  document.body.classList.toggle('active',live);
  document.body.classList.toggle('unlimited',!!state.forever);
  document.body.classList.toggle('issue',!!t.issues[state.code]);
  $('brand').textContent=t.brand;
  const openTitle=wide.matches?(state.lang==='ko'?'메뉴 막대에서 보기':'Show in menu bar'):(state.lang==='ko'?'큰 창 열기':'Open full window');
  $('expandIcon').setAttribute('d',wide.matches?'M3 3l7 7m-6 0h6V4m11 17-7-7m6 0h-6v6':'M14 4h6v6m0-6-8 8m-2-7H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5');
  $('openWindow').title=openTitle;
  $('openWindow').setAttribute('aria-label',openTitle);
  $('langs').setAttribute('aria-label',t.langs);
  for (const l of ['en','ko']) $(l).setAttribute('aria-pressed',String(state.lang===l));
  const issue=t.issues[state.code];
  $('phaseLabel').textContent=issue?'':captions[state.code]||t.notice;
  $('warning').hidden=!issue;
  $('warning').textContent=issue?issue[0]:'';

  $('custom').hidden=live||busy;
  $('readout').setAttribute('aria-hidden',String(!live&&!busy));
  $('detail').setAttribute('aria-hidden',String(!live&&!busy));
  for(const k of ['custom','minus','plus','normal','keepScreen','lid']) $(k).disabled=live||busy;
  $('minus').disabled ||=state.mins<=1;
  $('plus').disabled ||=state.mins>=1440;
  $('minus').setAttribute('aria-label',t.less);
  $('plus').setAttribute('aria-label',t.more);
  $('minus').style.visibility=$('plus').style.visibility=live||state.forever?'hidden':'visible';
  $('pen').style.display=live?'none':'';
  if(!live) $('caption').textContent=t.pick;

  $('presets').hidden=live; $('running').hidden=!live;
  $('forever').innerHTML='∞ <span>'+t.always+'</span>';
  $('forever').title=t.forever;
  $('forever').setAttribute('aria-label',t.forever);
  $('forever').disabled=busy;
  $('forever').setAttribute('aria-pressed',String(!!state.forever));
  document.querySelectorAll('[data-min]').forEach((b,i)=>{
    b.textContent=t.presets[i]; b.disabled=busy; b.setAttribute('aria-pressed',String(!state.forever&&+b.dataset.min===state.mins));
  });
  const presets=$('presets'),selected=presets.querySelector('[aria-pressed=true]');
  presets.style.setProperty('--chosen',selected?'1':'0');
  if(selected)presets.style.setProperty('--choice',String(Array.from(presets.children).indexOf(selected)));
  const testing=live&&state.closed;
  $('testLid').classList.toggle('passed',testing&&state.probe==='pass');
  $('modes').hidden=live;
  $('modes').setAttribute('aria-label',t.modes);
  $('openInfo').hidden=!live||state.closed;
  $('testLid').hidden=!testing;
  $('testLid').disabled=busy;
  $('probeTitle').textContent=t.probeTitles[state.probe||'idle']||t.check;
  $('testLid').querySelector('use').setAttribute('href',state.probe==='pass'?'#lidPassed':'#laptop');
  $('probeHelp').textContent=t.probe[state.probe||'idle'];
  $('tryTest').textContent=!state.probe||state.probe==='idle'?t.tryTest:state.probe==='waiting'?t.cancel:t.retest;
  const selectedMode=state.closed?'lid':state.screenOn?'keepScreen':'normal';
  for(const id of ['normal','keepScreen','lid']){
    $(id).lastElementChild.textContent=t[id];
    $(id).setAttribute('aria-pressed',String(id===selectedMode));
  }
  $('lidHelp').textContent=state.closed?(state.authorized?t.unlocked:t.on):state.screenOn?t.lit:t.off;
  $('openInfo').querySelector('strong').textContent=t.running;
  $('openInfo').querySelector('small').textContent=state.screenOn?t.litHelp:wide.matches?updateCopy[state.lang].menu:t.onRun;
  $('display').hidden=!!state.screenOn;
  $('screenStatus').hidden=!state.screenOn;
  $('screenStatus').lastElementChild.textContent=t.litNow;
  $('actionText').textContent=busy?captions[state.code]:state.forever?(live?t.stopAlways:t.startAlways):live?t.stop:t.start;
  $('mainIcon').setAttribute('href',live?'#stop':'#play');
  $('main').disabled=busy;
  $('extend').hidden=!live||!!state.forever;$('extend').disabled=!live||!!state.forever;$('extend').textContent=t.extend;
  $('display').lastElementChild.textContent=t.screen;$('display').disabled=busy;
  $('battery').textContent=t.guard;
  $('quit').lastElementChild.textContent=t.quit;
  const copy=updateCopy[state.lang];
  $('display').title=copy.lock;
  updatesUI();
  tick();
}
function prefs(p){
  if(p.mins!==undefined)p.forever=false;
  present(p);
  send('prefs',{lang:state.lang,mins:state.mins,closed:state.closed,screenOn:!!state.screenOn,forever:!!state.forever});
}
function canUseOpenLid(){
  return state.closed&&['BUSY','LOCKED','DENIED','LOST'].includes(state.code);
}
function clearError(){
  $('error').hidden=true;
  for(const key of ['hh','mm']){
    $(key).removeAttribute('aria-invalid');
    $(key).removeAttribute('aria-describedby');
  }
}
function invalid(field,reason){
  clearError();
  $('error').textContent=reason;$('error').hidden=false;
  $(field).setAttribute('aria-invalid','true');
  $(field).setAttribute('aria-describedby','error');
  $(field).focus();$(field).select();
}
function sheet(mode){
  const t=tr();dialog=mode;returning=document.activeElement;
  const messages={updates:['','',''],custom:[t.pick,t.hint,t.save],exit:[t.exitTitle,t.exitMsg,t.exit],auth:[t.about,t.aboutText,t.allow],issue:[...(t.issues[state.code]||t.issues.ERROR),t.ok]};
  const [title,body,cta]=messages[mode]; $('dialogTitle').textContent=title; $('message').textContent=body;
  $('confirm').disabled=false;$('updateFields').hidden=mode!=='updates';
  clearError();$('inputs').hidden=mode!=='custom';
  $('hh').previousElementSibling.textContent=t.hh;$('mm').previousElementSibling.textContent=t.mm;
  $('hh').value=Math.floor(state.mins/60);$('mm').value=state.mins%60;
  $('cancel').textContent=t.cancel;$('cancel').hidden=mode==='issue';$('confirm').textContent=cta;
  if(mode==='issue'&&canUseOpenLid()){
    $('confirm').textContent=t.openLid;
    $('cancel').hidden=false;
  }
  if(mode==='issue'&&state.code==='RESTORE'&&state.authorized){
    $('confirm').textContent=t.retry;
    $('cancel').hidden=false;
  }
  $('overlay').hidden=false;
  if(mode==='updates'){updatesUI();$('cancel').focus();return;}
  if(mode==='custom'){$('hh').focus();$('hh').select()}
  else if(mode==='auth'||mode==='exit')$('cancel').focus();
  else $('confirm').focus();
}
function dismiss(){dialog='';$('overlay').hidden=true;if(returning&&returning.focus)returning.focus();}
function confirmSheet(){
  const mode=dialog;
  if(mode==='updates'){
    if($('confirm').disabled)return;
    $('cancel').focus();
    const status=state.update.status;
    send(status==='available'?'installUpdate':status==='installing'?'cancelUpdate':'checkUpdate');
    return;
  }
  if(mode==='custom'){
    const h=$('hh').valueAsNumber,m=$('mm').valueAsNumber;
    if(!Number.isInteger(h)||h<0||h>24)return invalid('hh',tr().badHours);
    if(!Number.isInteger(m)||m<0||m>59)return invalid('mm',tr().badMinutes);
    if(h===24&&m>0)return invalid('mm',tr().tooLong);
    if(h===0&&m===0)return invalid('mm',tr().zero);
    prefs({mins:h*60+m});
  }
  dismiss();
  if(mode==='issue'&&canUseOpenLid())prefs({closed:false});
  if(mode==='auth') send('start');
  if(mode==='exit') send('quit');
  if(mode==='issue'&&state.code==='RESTORE'&&state.authorized)send('retry');
}
const wide=matchMedia('(min-width:480px)');
wide.addEventListener('change',render);
$('openWindow').onclick=()=>send(wide.matches?'compact':'openWindow');
$('forever').onclick=()=>prefs({forever:!state.forever});
$('en').onclick=()=>prefs({lang:'en'});$('ko').onclick=()=>prefs({lang:'ko'});
$('minus').onclick=()=>prefs({mins:Math.max(1,state.mins-15)});
$('plus').onclick=()=>prefs({mins:Math.min(1440,state.mins+15)});
$('custom').onclick=()=>{$('custom').focus();sheet('custom')};
for(const btn of document.querySelectorAll('[data-min]'))btn.onclick=()=>prefs({mins:+btn.dataset.min});
$('normal').onclick=()=>prefs({closed:false,screenOn:false});
$('keepScreen').onclick=()=>prefs({closed:false,screenOn:true});
$('lid').onclick=()=>prefs({closed:true,screenOn:false});
$('main').onclick=event=>{
  // A double-click on Start must not immediately stop the new timer.
  if(event.detail>1)return;
  if(state.code==='ACTIVE')send('stop');
  else if(state.closed&&!state.authorized)sheet('auth');
  else send('start');
};
$('extend').onclick=()=>send('extend');
$('testLid').onclick=()=>send('test');
$('display').onclick=()=>send('display');
$('quit').onclick=()=>['ACTIVE','ADDING','AUTH','STARTING','STOPPING'].includes(state.code)?sheet('exit'):send('quit');
$('tourEn').onclick=()=>{prefs({lang:'en'});welcome(true);};
$('tourKo').onclick=()=>{prefs({lang:'ko'});welcome(true);};
$('tourSkip').onclick=$('tourDone').onclick=finishTour;
$('tourAgain').onclick=()=>{dismiss();send('showWelcome');};
$('settings').onclick=()=>sheet('updates');
for(const mode of ['manual','notify','auto'])$(mode).onclick=()=>send('updateMode',{mode});
$('releaseNotes').onclick=()=>send('releaseNotes');
$('warning').onclick=()=>sheet('issue');
$('hh').oninput=$('mm').oninput=clearError;
$('confirm').onclick=confirmSheet;
$('cancel').onclick=dismiss;
document.addEventListener('keydown',e=>{
 if(!$('welcome').hidden&&e.key==='Escape'){e.preventDefault();finishTour();return;}
 if(dialog&&e.key==='Escape'){e.preventDefault();dismiss();}
 if(dialog==='custom'&&e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();confirmSheet()}
 if(dialog&&e.key==='Tab'){const focusable=[...$('overlay').querySelectorAll('button,input')].filter(b=>b.offsetWidth&&!b.disabled);const i=focusable.indexOf(document.activeElement);e.preventDefault();focusable[(i+(e.shiftKey?-1:1)+focusable.length)%focusable.length].focus();}
});
window.resetPanel=()=>{
  if(dialog==='custom'||dialog==='auth'||dialog==='exit')dismiss();
  if(!$('welcome').hidden)$('tourTitle').focus();
  else if(!dialog)document.querySelector('main').focus();
};
render();setInterval(tick,500);
send('init');
