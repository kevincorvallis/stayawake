// Only the native process can grant the updater permission to replace the app.
function UpdatePolicy(device, settings) {
  var mode=['notify','auto'].indexOf(settings.mode)>=0?settings.mode:'manual';
  var attempted=Number(settings.attempted)||0, checked=Number(settings.checked)||0;
  var status=device.status(), afterQuit=false, pending=!!settings.pending;
  function persist(){device.save({mode:mode,attempted:attempted,checked:checked,pending:pending});}
  function idle(timer){
    return !timer.authorized && ['READY','FINISHED','STOPPED'].indexOf(timer.code)>=0;
  }
  function refresh(){
    var next=device.status();
    if(status!==next && (next==='current'||next==='available')){
      pending=next==='available';checked=device.now();persist();
    } else if(status!==next&&next==='changed'){
      pending=false;attempted=0;persist();
    }
    status=next;
  }
  function check(){
    if(['idle','current','failed','available','changed'].indexOf(status)<0)return;
    pending=false;attempted=device.now();persist();device.check();refresh();
  }
  this.tick=function(timer){
    refresh();
    if(afterQuit && status!=='installing'){afterQuit=false;device.quit();return;}
    if(mode!=='manual' && idle(timer) && (pending&&status==='idle'||device.now()<attempted||device.now()-attempted>=86400))check();
  };
  this.handle=function(msg,timer){
    refresh();
    if(status==='installing'){
      if(msg.a==='cancelUpdate')device.cancel();
      return true;
    }
    if(msg.a==='updateMode'){
      if(['manual','notify','auto'].indexOf(msg.mode)>=0){mode=msg.mode;persist();}
      return true;
    }
    if(msg.a==='checkUpdate'){check();return true;}
    var automatic=msg.a==='quit'&&mode==='auto';
    if(msg.a==='installUpdate'||automatic){
      if(status==='available'&&idle(timer)){
        device.install(automatic);refresh();
        if(status==='installing'){afterQuit=automatic;return true;}
      }
      return !automatic;
    }
    return false;
  };
  this.model=function(timer){
    return {mode:mode,status:status,current:device.current,version:device.version(),
      checked:checked,safe:idle(timer),cancelable:status==='installing'&&device.cancelable()};
  };
}
if(typeof module!=='undefined')module.exports=UpdatePolicy;
