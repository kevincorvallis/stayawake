// JavaScript for Automation (JXA), run locally by macOS. All resources are embedded at build time.
ObjC.import('Cocoa');
ObjC.import('WebKit');
var mainWindow, fullView, compactView, updates, welcomeVisible=false;
var app, item, popup, browser, events, ticker, controller, preferences, service, activity;
var lastModel='', lastTitle='', ready=false, quitting=false, parentPID=0, ownerID=0, firstShow=true;
function unbox(value){try{return ObjC.unwrap(value);}catch(e){return null;}}
function decode(data){return unbox($.NSString.alloc.initWithDataEncoding(data,$.NSUTF8StringEncoding))||'';}
function epoch(){return Math.floor(Date.now()/1000);}
function shellLiteral(s){return "'"+s.replace(/'/g,"'\\''")+"'";}
function spawn(path,args,pipe){
  try{
    var t=$.NSTask.alloc.init;
    t.executableURL=$.NSURL.fileURLWithPath($(path));
    t.arguments=$(args);
    var out=pipe?$.NSPipe.pipe:null;
    t.standardInput=$.NSFileHandle.fileHandleWithNullDevice;
    t.standardOutput=pipe ? out : $.NSFileHandle.fileHandleWithNullDevice;
    t.standardError=$.NSFileHandle.fileHandleWithNullDevice;
    if(!t.launchAndReturnError(Ref()))return null;
    return {task:t,out:out};
  }catch(e){console.log('Task could not start: '+path+' '+e);return null;}
}
function running(p){return !!(p&&p.task.running);}
function terminate(p){try{if(running(p))p.task.terminate;}catch(e){}}
function collect(p){return decode(p.out.fileHandleForReading.readDataToEndOfFile).trim();}
function query(path,args){
  var p=spawn(path,args,true);
  if(!p)return null;
  var result=collect(p);
  p.task.waitUntilExit;
  return p.task.terminationStatus===0?result:null;
}
function checkBattery(){
  var batt=query('/usr/bin/pmset',['-g','batt']);
  if(!batt)return 'ERROR';
  var match=/InternalBattery[^%]*\s([0-9]{1,3})%;\s*discharging/.exec(batt);
  if(match)return Number(match[1])>100?'ERROR':Number(match[1])<=10?'LOW':'OK';
  return batt.indexOf('AC Power')!==-1?'OK':'ERROR';
}
// Avoid asking for approval if another tool already owns the setting.
// The privileged helper repeats this check under its own exclusive lock.
function checkOverride(){
  var text=query('/usr/bin/pmset',['-g']);
  if(!text)return 'ERROR';
  var line=/^\s*SleepDisabled\s+(\S+)/m.exec(text);
  if(line&&line[1]==='1')return 'BUSY';
  if(line?line[1]!=='0':!/^\s*sleep\s+\d+/m.test(text))return 'ERROR';
  if($.NSFileManager.defaultManager.fileExistsAtPath('/var/run/stayawake-v2.timer'))return 'BUSY';
  if($.NSFileManager.defaultManager.fileExistsAtPath('/var/run/stayawake-active.lock'))return 'LOCKED';
  return 'OK';
}
function readLid(){
  var report=query('/usr/sbin/ioreg',['-r','-k','AppleClamshellState','-d','1']);
  var match=/"AppleClamshellState"\s*=\s*(Yes|No)/.exec(report||'');
  return match?match[1]==='Yes':null;
}
function authorize(lang){
  var token=String(unbox($.NSUUID.UUID.UUIDString)).replace(/-/g,'').toLowerCase();
  if(!/^[0-9a-f]{32}$/.test(token)||!Number.isInteger(ownerID)||ownerID<=0||parentPID<2)return null;
  var cmd='/usr/bin/env -i PATH=/usr/bin:/bin:/usr/sbin:/sbin /bin/bash --noprofile --norc -c '+
    shellLiteral(HELPER_SOURCE)+' stayawake '+parentPID+' '+ownerID+' '+token;
  var prompt=lang==='ko'?'잠자기 방지 앱이 덮개를 닫아도 Mac을 깨어 있게 하려면 관리자 승인이 필요합니다.':'Stay Awake needs approval to keep your Mac awake with the lid closed.';
  var apple=['on run argv','with timeout of 30000000 seconds','try',
    'do shell script (item 1 of argv) with prompt (item 2 of argv) with administrator privileges',
    'return "ENDED"','on error msg number n','if n is -128 then return "DENIED"',
    'return "ERROR"','end try','end timeout','end run'].join('\n');
  var h=spawn('/usr/bin/osascript',['-l','AppleScript','-e',apple,cmd,prompt],true);
  if(h)h.dir='/var/run/stayawake-'+token;
  return h;
}
function readStatus(h){
  if(!h||!h.dir)return '';
  try{
    var f=$(h.dir+'/state');
    if(!$.NSFileManager.defaultManager.fileExistsAtPath(f))return '';
    return (unbox($.NSString.stringWithContentsOfFileEncodingError(f,$.NSUTF8StringEncoding,Ref()))||'').trim();
  }catch(e){return '';}
}
function request(h,line){
  if(!h||!h.dir||!/^[1-9][0-9]{0,17} (START|STOP|EXTEND|QUIT) [0-9]{1,5}\n$/.test(line))return false;
  var file;
  try{
    file=$.NSFileHandle.fileHandleForWritingAtPath($(h.dir+'/request'));
    if(!file||file.isNil())return false;
    file.truncateFileAtOffset(0);
    file.writeData($(line).dataUsingEncoding($.NSUTF8StringEncoding));
    return true;
  }catch(e){return false;}
  finally{try{if(file)file.closeFile;}catch(e){}}
}
function save(prefs){preferences.setObjectForKey($(JSON.stringify(prefs)),'settings');preferences.synchronize;}
function loadPrefs(){
  try{
    var saved=unbox(preferences.stringForKey('settings'));
    if(saved)return JSON.parse(saved);
  }catch(e){}
  var lang=String(unbox($.NSLocale.preferredLanguages.firstObject)||'en');
  return {lang:/^ko/i.test(lang)?'ko':'en',mins:120,closed:false};
}
var widgetDriver=null, lastWidget='', refreshWidget=0;
function loadWidget(){
  try{
    var path=unbox($.NSBundle.mainBundle.builtInPlugInsPath)+'/WidgetBridge.bundle';
    if(!$.NSFileManager.defaultManager.fileExistsAtPath($(path)))return;
    var plugin=$.NSBundle.bundleWithPath($(path));
    if(plugin.load)widgetDriver=plugin.principalClass.alloc.init;
  }catch(e){console.log('Widget module unavailable: '+String(e));}
}
function publishWidget(s,quit){
  if(!widgetDriver)return;
  try{
    var json=JSON.stringify(widgetState(s,quit));
    if(!quit&&json===lastWidget&&epoch()<refreshWidget)return;
    var ok=widgetDriver.publish($(json));
    lastWidget=json;
    refreshWidget=ok?(s.end?epoch()+300:Infinity):epoch()+30;
  }catch(e){widgetDriver=null;console.log('Widget update unavailable: '+String(e));}
}
function loadUpdates(){
  var bundle=$.NSBundle.mainBundle, driver=null, settings={};
  var current=unbox(bundle.objectForInfoDictionaryKey('CFBundleShortVersionString'))||'';
  try{
    var path=unbox(bundle.builtInPlugInsPath)+'/StayAwakeUpdates.bundle';
    if($.NSFileManager.defaultManager.fileExistsAtPath($(path))){
      var plugin=$.NSBundle.bundleWithPath($(path));
      if(plugin.load)driver=plugin.principalClass.alloc.init;
    }
  }catch(e){console.log('Update module unavailable: '+String(e));driver=null;}
  try{settings=JSON.parse(unbox(preferences.stringForKey('updates'))||'{}');}catch(e){}
  return new UpdatePolicy({
    now:epoch,current:current,quit:closeApp,
    status:function(){return driver?unbox(driver.status):'unavailable';},
    version:function(){return driver?unbox(driver.version):'';},
    check:function(){driver.lookUp;},
    install:function(quit){driver.installOnQuit(quit);},
    cancelable:function(){return !!driver.canCancel;},
    cancel:function(){driver.cancelDownload;},
    save:function(value){preferences.setObjectForKey($(JSON.stringify(value)),'updates');preferences.synchronize;}
  },settings);
}
function announce(title,description){
  var alert=$.NSAlert.alloc.init;
  alert.messageText=$(title);alert.informativeText=$(description);
  app.activateIgnoringOtherApps(true);alert.runModal;
}
function closeApp(){
  if(quitting)return;
  quitting=true;
  if(service)publishWidget(service.state,true);
  if(ticker)ticker.invalidate;
  if(activity)$.NSProcessInfo.processInfo.endActivity(activity);
  if(item)$.NSStatusBar.systemStatusBar.removeStatusItem(item);
  app.terminate(null);
}
function sleepDisplay(){
  var task=spawn('/usr/bin/pmset',['displaysleepnow'],false);
  if(task)task.task.waitUntilExit;
  if(!task||task.task.terminationStatus!==0){
    var ko=service.state.lang==='ko';
    announce(ko?'화면을 끌 수 없어요':'Display sleep unavailable',ko?'타이머는 계속 실행 중이에요.':'Your timer is still running.');
  }else if(popup.shown)popup.performClose(null);
}
function port(){
  return {now:epoch,authorize:authorize,read:readStatus,send:request,save:save,quit:closeApp,sleepDisplay:sleepDisplay,
    checkBattery:checkBattery,checkOverride:checkOverride,readLid:readLid,running:running,release:terminate,endHelper:terminate,result:collect,
    inhibit:function(n,screenOn){return spawn('/usr/bin/caffeinate',[screenOn?'-di':'-i','-t',String(n),'-w',String(parentPID)],false);}};
}
// Both presentations share one web view and one timer. Closing either
// leaves the status item and the timer alive.
function attach(host){
  browser.removeFromSuperview;
  browser.frame=host.bounds;
  host.addSubview(browser);
}
function showWindow(){
  if(popup.shown)popup.close;
  attach(fullView);
  app.activateIgnoringOtherApps(true);
  mainWindow.makeKeyAndOrderFront(item.button);
  publish(true);
  notifyScript('window.resetPanel()');
}
function show(){
  if(mainWindow.visible)mainWindow.orderOut(item.button);
  attach(compactView);
  app.activateIgnoringOtherApps(true);
  popup.showRelativeToRectOfViewPreferredEdge(item.button.bounds,item.button,1);
  publish(true);
  notifyScript('window.resetPanel()');
}
function notifyScript(js){browser.evaluateJavaScriptCompletionHandler($(js),function(result,error){});}
function publish(force){
  if(quitting||!service)return;
  var s=service.state, left=Math.max(0,s.end-epoch()), mins=Math.ceil(left/60);
  publishWidget(s,false);
  var ko=s.lang==='ko',live=s.code==='ACTIVE'||s.code==='ADDING',title='';
  if(live&&s.forever)title=' ∞';
  else if(live)title=' '+Math.floor(mins/60)+':'+('0'+mins%60).slice(-2);
  else if(['BUSY','LOCKED','LOW','LOST','RESTORE','ERROR','NOHELPER'].indexOf(s.code)>=0)title=' !';
  try{
    var needsActivity=live||s.code==='STARTING'||s.code==='STOPPING'||s.code==='AUTH';
    if(needsActivity&&!activity)activity=$.NSProcessInfo.processInfo.beginActivityWithOptionsReason($.NSActivityUserInitiatedAllowingIdleSystemSleep,'Stay Awake timer');
    else if(!needsActivity&&activity){$.NSProcessInfo.processInfo.endActivity(activity);activity=null;}
  }catch(e){activity=null;}
  var label=ko?'잠자기 방지':'Stay Awake';
  if(lastTitle!==title+s.lang){
    var sym=$.NSImage.imageWithSystemSymbolNameAccessibilityDescription(live?(s.screenOn?'display':'sun.max.fill'):'sun.horizon',label);
    if(sym && !sym.isNil()){sym.template=true;item.button.image=sym;item.button.imagePosition=2;}
    else title='☀︎'+title;
    mainWindow.title=$(label);
    item.button.title=$(title);
    var description=label+(live&&s.screenOn?(ko?' · 화면 켜짐':' · Screen on'):'')+(live&&s.forever?(ko?' · 중지할 때까지 계속':' · Awake until stopped'):title);
    item.button.toolTip=$(description);
    item.button.setAccessibilityLabel($(description));
    lastTitle=title+s.lang;
  }
  var json=JSON.stringify(Object.assign({},s,{update:updates.model(s),welcome:welcomeVisible}));
  if(ready&&(force||lastModel!==json)){
    notifyScript('window.applyNative('+json+')');
    lastModel=json;
  }
}
function tick(){
  if(!service||quitting)return;
  try{service.tick();updates.tick(service.state);publish(false);}
  catch(e){console.log('Timer update failed: '+String(e));}
}
function receive(msg){
  try{
    if(!msg.frameInfo.mainFrame)return;
    var body=unbox(msg.body);
    if(typeof body!=='string'||body.length>256)return;
    var m=JSON.parse(body);
    if(!m||typeof m.a!=='string')return;
    if(m.a==='init'){
      ready=true;
      if(firstShow){firstShow=false;showWindow();}
    }else if(m.a==='openWindow'){
      showWindow();
    }else if(m.a==='compact'){
      show();
    }else if(m.a==='welcomeDone'){
      welcomeVisible=false;preferences.setBoolForKey(true,'welcomeSeen');
    }else if(m.a==='showWelcome'&&updates.model(service.state).safe){
      welcomeVisible=true;service.accept({a:'prefs'});
    }else if(m.a==='releaseNotes'){
      $.NSWorkspace.sharedWorkspace.openURL($.NSURL.URLWithString('https://github.com/kevincorvallis/stayawake/releases'));
    }else if(!updates.handle(m,service.state))service.accept(m);
    publish(true);
  }catch(e){console.log('Panel action failed: '+String(e));}
}
function run(){
  try{
    app=$.NSApplication.sharedApplication;
    app.setActivationPolicy(1);
    parentPID=Number($.NSProcessInfo.processInfo.processIdentifier);
    ownerID=Number(query('/usr/bin/id',['-u']));
    preferences=$.NSUserDefaults.standardUserDefaults;
    welcomeVisible=!preferences.boolForKey('welcomeSeen')&&!unbox(preferences.stringForKey('settings'));
    service=new StayAwakeEngine(port(),loadPrefs());
    updates=loadUpdates();
    loadWidget();
    ObjC.registerSubclass({name:'StayAwakePanelEvents',superclass:'NSObject',methods:{
      'webViewWebContentProcessDidTerminate:':{types:['void',['id']],implementation:function(web){
        ready=false;lastModel='';web.loadHTMLStringBaseURL($(PANEL_DOCUMENT),$.NSURL.URLWithString("about:blank"));
      }},
      'togglePanel:':{types:['void',['id']],implementation:function(sender){if(popup.shown)popup.performClose(null);else show();}},
      'updateTimer:':{types:['void',['id']],implementation:function(sender){tick();}},
      'userContentController:didReceiveScriptMessage:':{types:['void',['id','id']],implementation:function(source,message){receive(message);}}
    }});
    events=$.StayAwakePanelEvents.alloc.init;
    item=$.NSStatusBar.systemStatusBar.statusItemWithLength(-1);
    item.button.target=events;
    item.button.action='togglePanel:';
    var userContent=$.WKUserContentController.alloc.init;
    userContent.addScriptMessageHandlerName(events,'stayawake');
    var cfg=$.WKWebViewConfiguration.alloc.init;
    cfg.userContentController=userContent;
    cfg.preferences.javaScriptCanOpenWindowsAutomatically=false;
    cfg.websiteDataStore=$.WKWebsiteDataStore.nonPersistentDataStore;
    browser=$.WKWebView.alloc.initWithFrameConfiguration($.NSMakeRect(0,0,364,484),cfg);
    browser.navigationDelegate=events;
    browser.allowsBackForwardNavigationGestures=false;
    controller=$.NSViewController.alloc.init;
    compactView=$.NSView.alloc.initWithFrame($.NSMakeRect(0,0,364,484));
    controller.view=compactView;
    var bounds=$.NSMakeRect(0,0,540,582);
    var style=$.NSWindowStyleMaskTitled|$.NSWindowStyleMaskClosable|$.NSWindowStyleMaskMiniaturizable;
    mainWindow=$.NSWindow.alloc.initWithContentRectStyleMaskBackingDefer(bounds,style,$.NSBackingStoreBuffered,false);
    mainWindow.releasedWhenClosed=false;
    fullView=$.NSView.alloc.initWithFrame(bounds);
    mainWindow.contentView=fullView;
    mainWindow.center;
    attach(fullView);
    popup=$.NSPopover.alloc.init;
    popup.contentViewController=controller;
    popup.contentSize=$.NSMakeSize(364,484);
    popup.behavior=1;
    publish(true);
    browser.loadHTMLStringBaseURL($(PANEL_DOCUMENT),$.NSURL.URLWithString("about:blank"));
    ticker=$.NSTimer.scheduledTimerWithTimeIntervalTargetSelectorUserInfoRepeats(1,events,'updateTimer:',null,true);
    if(!COMPILED_APPLET)app.run;
  }catch(e){
    announce('Stay Awake · 잠자기 방지','Could not open the timer. 타이머를 열 수 없어요.\n'+String(e));
    closeApp();
  }
}
function reopen(){if(mainWindow&&!quitting)showWindow();}
