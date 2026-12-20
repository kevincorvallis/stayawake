// WidgetKit handles countdown ticks. Only send changes to the shared timer state.
function widgetState(s,quit){
  var live=!quit&&(s.code==='ACTIVE'||s.code==='ADDING');
  var check=!quit&&['LOW','LOST','ERROR','RESTORE','NOHELPER','LOCKED','BUSY'].indexOf(s.code)>=0;
  return {mode:live?(s.screenOn?'screen':s.closed?'closed':'standard'):check?'check':'idle',
    end:live?s.end:0,unlimited:live&&s.forever,korean:s.lang==='ko'};
}
if(typeof module!=='undefined')module.exports=widgetState;
