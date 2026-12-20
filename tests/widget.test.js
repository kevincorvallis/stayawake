const test = require('node:test');
const assert = require('node:assert/strict');
const widgetState = require('../widget/publish.js');

const session = {code:'ACTIVE',closed:false,screenOn:false,lang:'ko',end:1700056789,forever:false,authorized:true};
test('publish only the language, mode, deadline and unlimited flag',()=>{
  assert.deepEqual(widgetState(session),{mode:'standard',end:session.end,korean:true,unlimited:false});
  assert.equal(widgetState({...session,screenOn:true}).mode,'screen');
  assert.equal(widgetState({...session,closed:true,code:'ADDING'}).mode,'closed');
  assert.equal(widgetState({...session,forever:true}).unlimited,true);
  assert.equal(widgetState({...session,lang:'en'}).korean,false);
});
test('clear the widget when the timer no longer holds sleep',()=>{
  const idle={mode:'idle',end:0,korean:true,unlimited:false};
  for(const code of ['READY','STOPPED','FINISHED','AUTH','STARTING','STOPPING','DENIED']){
    assert.deepEqual(widgetState({...session,code,forever:true}),idle);
  }
  assert.deepEqual(widgetState(session,true),idle);
  for(const code of ['LOW','LOST','NOHELPER','LOCKED','BUSY','ERROR','RESTORE']){
    assert.deepEqual(widgetState({...session,code}),{...idle,mode:'check'});
  }
});
