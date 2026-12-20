'use strict';
const $ = id => document.getElementById(id);
const native = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.stayawake;
let state={lang:'en',mins:120,closed:false,code:'READY',end:0,total:7200,authorized:false,pct:null}, dialog='', returning;
const dict={
  en:{forever:'Until stopped',always:'Always',elapsed:'elapsed',startAlways:'Keep awake',stopAlways:'Stop',brand:'Stay Awake',title:'Stay Awake',langs:'Language',pick:'Custom duration',less:'Subtract 15 minutes',more:'Add 15 minutes',presets:['30 min','1 hour','2 hours','4 hours'],lid:'Keep awake with lid closed',off:'You can turn off the display either way.',on:'macOS may ask for admin approval.',unlocked:'Admin approval is still active.',running:'Keep the lid open',onRun:'Your Mac keeps working with the display off.',retry:'Retry restoration',start:'Start timer',stop:'Stop timer',extend:'+15 min',screen:'Turn off display now',guard:'Stops at 10% battery',quit:'Quit',end:'Ends at ',remaining:'remaining',active:'Awake',ready:'Ready',done:'Timer finished',stopped:'Timer stopped',loading:'Starting…',approve:'Waiting for macOS…',stopping:'Stopping…',adding:'Extending…',notice:'Check settings',hh:'Hours',mm:'Minutes',hint:'Set a time from 1 minute to 24 hours.',cancel:'Cancel',save:'Set duration',ok:'Got it',exitTitle:'Stop the timer and quit?',exitMsg:'Stay Awake will release its sleep setting.',exit:'Stop and quit',about:'Keep working with the lid closed?',aboutText:'This experimental option changes sleep for the whole Mac. It may not work on every model. macOS may ask for approval. You can reuse it for 15 minutes after a timer ends.\n\nKeep your Mac on a hard, ventilated surface. Never run it inside a bag.',allow:'Continue',check:'Check closed-lid mode',probe:{idle:'Close the lid for 20 seconds after tapping Test.',waiting:'Close the lid for 20 seconds, then reopen it.',pass:'The timer kept running with the lid closed.',gap:'A gap was detected. The Mac may have slept.',unknown:'Could not confirm. Keep the lid open.'},tryTest:'Test',retest:'Retry',issues:{
    LOW:['Battery is low','Connect power before starting another timer. Stay Awake stops at 10% while on battery.'],
    LOCKED:['Another session has the lock','Quit any other copy of Stay Awake. If this persists, restart your Mac. You can still use the lid-open timer.'],
    BUSY:['Sleep already disabled','Another timer or a manual override is active. End it before starting a closed-lid timer.'],
    DENIED:['Approval canceled','The closed-lid timer did not start. You can still run a timer with the lid open.'],
    ERROR:['Couldn’t verify the timer','Check your Mac’s power settings. Closed-lid use may be unavailable on this Mac.'],
    LOST:['Sleep setting changed','macOS no longer reports the closed-lid override. Try again with the lid open.'],
    RESTORE:['Check sleep settings','Normal sleep could not be confirmed. If no other tool is keeping your Mac awake, run this in Terminal.\n\nsudo pmset -a disablesleep 0'],
    NOHELPER:['Timer connection lost','Check that sleep is allowed again with pmset -g in Terminal. If SleepDisabled is 1 and no other timer is running, use sudo pmset -a disablesleep 0.']
  }},
  ko:{forever:'중지할 때까지',always:'계속',elapsed:'경과',startAlways:'계속 깨어 있기',stopAlways:'중지',brand:'잠자기 방지',title:'잠자기 방지',langs:'언어',pick:'직접 설정',less:'15분 줄이기',more:'15분 늘리기',presets:['30분','1시간','2시간','4시간'],lid:'덮개를 닫아도 잠자기 방지',off:'이 옵션을 꺼도 화면만 끌 수 있어요.',on:'macOS에서 관리자 승인을 요청할 수 있어요.',unlocked:'관리자 승인이 아직 유효해요.',running:'덮개를 열어 두세요',onRun:'화면을 꺼도 Mac은 계속 작동해요.',retry:'다시 복원하기',start:'타이머 시작',stop:'타이머 중지',extend:'15분 추가',screen:'지금 화면 끄기',guard:'배터리 10%에서 자동 중지',quit:'종료',end:'종료 예정 ',remaining:'남음',active:'잠자기 방지 중',ready:'준비됨',done:'타이머 완료',stopped:'타이머 중지됨',loading:'시작 중…',approve:'관리자 승인 대기 중…',stopping:'중지 중…',adding:'시간 추가 중…',notice:'설정 확인 필요',hh:'시간',mm:'분',hint:'1분부터 24시간까지 설정할 수 있어요.',cancel:'취소',save:'시간 설정',ok:'확인',exitTitle:'타이머를 중지하고 종료할까요?',exitMsg:'잠자기 설정을 원래대로 되돌립니다.',exit:'중지 후 종료',about:'덮개를 닫아도 계속 실행할까요?',aboutText:'이 실험 기능은 Mac 전체의 잠자기 설정을 바꿔요. 모델에 따라 작동하지 않을 수 있어요. 관리자 승인이 필요할 수 있어요. 타이머가 끝난 뒤 15분 동안은 다시 승인하지 않아도 돼요.\n\n통풍이 잘되는 단단한 바닥에 Mac을 두세요. 가방 안에서는 실행하지 마세요.',allow:'계속',check:'덮개 닫기 테스트',probe:{idle:'테스트를 누르고 20초간 덮개를 닫아 보세요.',waiting:'덮개를 20초간 닫았다가 다시 열어 주세요.',pass:'덮개를 닫은 동안에도 타이머가 작동했어요.',gap:'실행이 잠시 멈췄어요. 잠자기 상태였을 수 있어요.',unknown:'확인할 수 없어요. 덮개를 열어 두세요.'},tryTest:'시작',retest:'재시도',issues:{
    LOW:['배터리가 부족해요','배터리 잔량이 10%가 되면 타이머가 멈춰요. 전원을 연결한 후 다시 시작하세요.'],
    LOCKED:['다른 세션이 사용 중이에요','다른 잠자기 방지 앱을 종료해 주세요. 문제가 계속되면 Mac을 재시동하세요. 덮개를 열어 두면 타이머를 쓸 수 있어요.'],
    BUSY:['잠자기 방지가 이미 켜져 있어요','다른 타이머나 수동 설정을 해제한 뒤 다시 시작하세요.'],
    DENIED:['승인이 취소됐어요','타이머를 시작하지 못했어요. 덮개를 열어 두면 승인 없이 사용할 수 있어요.'],
    ERROR:['타이머를 확인할 수 없어요','Mac의 전원 설정을 확인하세요. 이 Mac에서는 덮개를 닫고 사용하는 기능이 지원되지 않을 수 있어요.'],
    LOST:['잠자기 설정이 변경됐어요','덮개를 닫으면 Mac이 잠자기 상태가 될 수 있어요. 덮개를 열고 다시 시도하세요.'],
    RESTORE:['잠자기 설정을 확인하세요','설정이 복원됐는지 확인할 수 없어요. 다른 잠자기 방지 앱을 사용 중이지 않다면 터미널에서 아래 명령을 실행하세요.\n\nsudo pmset -a disablesleep 0'],
    NOHELPER:['타이머 연결이 끊겼어요','터미널에서 pmset -g로 확인하세요. SleepDisabled 값이 1이고 실행 중인 다른 타이머가 없다면 sudo pmset -a disablesleep 0을 실행하세요.']
  }}
};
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
  if(state.forever!==previous.forever || state.probe!==previous.probe || state.lang!==previous.lang || state.code!==previous.code || state.closed!==previous.closed || state.authorized!==previous.authorized || state.mins!==previous.mins || !document.documentElement.dataset.ready) render();
  if(tr().issues[state.code] && state.code!==previous.code) sheet('issue');
  if(dialog==='exit' && ['FINISHED','STOPPED'].includes(state.code)) dismiss();
  tick();
}
window.applyNative=present;
function tick(){
  const live=state.code==='ACTIVE'||state.code==='ADDING';
  const left=live ? Math.max(0,state.end-now()) : 60*state.mins;
  const text=state.forever?'∞':pad(Math.floor(left/3600))+':'+pad(Math.floor(left/60)%60)+':'+pad(left%60);
  if($('time').textContent!==text) $('time').textContent=text;
  const label=state.forever?tr().forever:live?text+' '+tr().remaining:tr().pick+' '+text;
  if($('time').getAttribute('aria-label')!==label)$('time').setAttribute('aria-label',label);
  if(state.forever){
    $('caption').textContent=tr().forever;
    const elapsed=Math.max(0,now()-(state.started||now()));
    $('runInfo').textContent=pad(Math.floor(elapsed/3600))+':'+pad(Math.floor(elapsed/60)%60)+':'+pad(elapsed%60)+' '+tr().elapsed;
  }else if(live) {
    const ratio=left/Math.max(1,state.total);
    $('progress').style.width=Math.min(100,100*ratio)+'%';
    $('runInfo').textContent=Math.min(100,Math.ceil(100*ratio))+'% '+tr().remaining;
    $('extend').disabled=state.code!=='ACTIVE'||left>85500;
    $('caption').textContent=tr().end+new Date(state.end*1000).toLocaleTimeString(state.lang==='ko'?'ko-KR':'en-US',{hour:'numeric',minute:'2-digit'});
  }
}
function render(){
  document.documentElement.dataset.ready='1';
  const t=tr(),live=['ACTIVE','ADDING'].includes(state.code),busy=['ADDING','AUTH','STARTING','STOPPING'].includes(state.code);
  const captions={ACTIVE:t.active,FINISHED:t.done,STOPPED:t.stopped,AUTH:t.approve,STARTING:t.loading,STOPPING:t.stopping,ADDING:t.adding,READY:t.ready};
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
  $('phase').textContent=captions[state.code]||t.notice;

  for(const k of ['time','detail','minus','plus','lid']) $(k).disabled=live||busy;
  $('minus').disabled ||=state.mins<=1;
  $('plus').disabled ||=state.mins>=1440;
  $('minus').setAttribute('aria-label',t.less);
  $('plus').setAttribute('aria-label',t.more);
  $('minus').style.visibility=$('plus').style.visibility=live||state.forever?'hidden':'visible';
  $('pen').style.display=live?'none':'';
  if(!live) $('caption').textContent=t.pick;
  $('detail').style.opacity=live?'.94':'';
  $('presets').hidden=live; $('running').hidden=!live;
  $('forever').innerHTML='∞ <span>'+t.always+'</span>';
  $('forever').title=t.forever;
  $('forever').setAttribute('aria-label',t.forever);
  $('forever').disabled=busy;
  $('forever').setAttribute('aria-pressed',String(!!state.forever));
  document.querySelectorAll('[data-min]').forEach((b,i)=>{
    b.textContent=t.presets[i]; b.disabled=busy; b.setAttribute('aria-pressed',String(!state.forever&&+b.dataset.min===state.mins));
  });
  const testing=live&&state.closed;
  $('lid').hidden=testing;
  $('testLid').hidden=!testing;
  $('testLid').disabled=busy;
  $('probeTitle').textContent=t.check;
  $('probeHelp').textContent=t.probe[state.probe||'idle'];
  $('tryTest').textContent=!state.probe||state.probe==='idle'?t.tryTest:state.probe==='waiting'?t.cancel:t.retest;
  $('lidTitle').textContent=live?t.running:t.lid;
  $('lid').classList.toggle('informational',live);
  $('lid').setAttribute('role',live?'group':'switch');
  $('lidHelp').textContent=!state.closed?(live?t.onRun:t.off):state.authorized?t.unlocked:t.on;
  if(live)$('lid').removeAttribute('aria-checked');
  else $('lid').setAttribute('aria-checked',String(state.closed));
  $('actionText').textContent=busy?captions[state.code]:state.forever?(live?t.stopAlways:t.startAlways):live?t.stop:t.start;
  $('mainIcon').setAttribute('href',live?'#stop':'#play');
  $('main').disabled=busy;
  $('extend').hidden=!live||!!state.forever;$('extend').disabled=!live||!!state.forever;$('extend').textContent=t.extend;
  $('display').lastElementChild.textContent=t.screen;$('display').disabled=busy;
  $('battery').textContent=t.guard;
  $('quit').lastElementChild.textContent=t.quit;
  tick();
}
function prefs(p){
  if(p.mins!==undefined)p.forever=false;
  present(p);
  send('prefs',{lang:state.lang,mins:state.mins,closed:state.closed,forever:!!state.forever});
}
function sheet(mode){
  const t=tr();dialog=mode;returning=document.activeElement;
  const messages={custom:[t.pick,t.hint,t.save],exit:[t.exitTitle,t.exitMsg,t.exit],auth:[t.about,t.aboutText,t.allow],issue:[...(t.issues[state.code]||t.issues.ERROR),t.ok]};
  const [title,body,cta]=messages[mode]; $('dialogTitle').textContent=title; $('message').textContent=body;
  $('error').hidden=true;$('inputs').hidden=mode!=='custom';
  $('hh').previousElementSibling.textContent=t.hh;$('mm').previousElementSibling.textContent=t.mm;
  $('hh').value=Math.floor(state.mins/60);$('mm').value=state.mins%60;
  $('cancel').textContent=t.cancel;$('cancel').hidden=mode==='issue';$('confirm').textContent=cta;
  if(mode==='issue'&&state.code==='RESTORE'&&state.authorized){
    $('confirm').textContent=t.retry;
    $('cancel').hidden=false;
  }
  $('overlay').hidden=false;
  if(mode==='custom') {$('hh').focus();$('hh').select()} else $('confirm').focus();
}
function dismiss(){dialog='';$('overlay').hidden=true;if(returning&&returning.focus)returning.focus();}
function confirmSheet(){
  const mode=dialog;
  if(mode==='custom'){
    const h=$('hh').valueAsNumber,m=$('mm').valueAsNumber;
    if(!Number.isInteger(h)||!Number.isInteger(m)||h<0||m<0||m>59||h*60+m<1||h*60+m>1440){$('error').textContent=tr().hint;$('error').hidden=false;return}
    prefs({mins:h*60+m});
  }
  dismiss();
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
$('time').onclick=$('detail').onclick=()=>sheet('custom');
for(const btn of document.querySelectorAll('[data-min]'))btn.onclick=()=>prefs({mins:+btn.dataset.min});
$('lid').onclick=()=>prefs({closed:!state.closed});
$('main').onclick=()=>{
  if(state.code==='ACTIVE')send('stop');
  else if(state.closed&&!state.authorized)sheet('auth');
  else send('start');
};
$('extend').onclick=()=>send('extend');
$('testLid').onclick=()=>send('test');
$('display').onclick=()=>send('display');
$('quit').onclick=()=>['ACTIVE','ADDING','AUTH','STARTING','STOPPING'].includes(state.code)?sheet('exit'):send('quit');
$('confirm').onclick=confirmSheet;
$('cancel').onclick=dismiss;
document.addEventListener('keydown',e=>{
 if(dialog&&e.key==='Escape'){e.preventDefault();dismiss();}
 if(dialog==='custom'&&e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();confirmSheet()}
 if(dialog&&e.key==='Tab'){const focusable=[...$('overlay').querySelectorAll('button,input')].filter(b=>b.offsetWidth);const i=focusable.indexOf(document.activeElement);e.preventDefault();focusable[(i+(e.shiftKey?-1:1)+focusable.length)%focusable.length].focus();}
});
render();setInterval(tick,500);
send('init');
