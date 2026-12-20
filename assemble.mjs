// Assemble the timer locally. Signed releases also embed the verified update framework.
// On macOS, "node assemble.mjs --app" asks osacompile to make a development applet.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import {embedWidget} from './widget/build.mjs';
import {embedUpdater} from './updates.mjs';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const read=path=>fs.readFileSync(path,'utf8');
const wantApp=process.argv.includes('--app');
const panel=read('panel.html')
  .replace('FOX_JPEG',fs.readFileSync('assets/lake.jpg').toString('base64'))
  .replace('/*INLINE_CONTROLLER*/',()=>read('panel.js'));
const helper=read('helper.sh');
const bundle=[
  'var COMPILED_APPLET = '+wantApp+';',
  'var PANEL_DOCUMENT = '+JSON.stringify(panel)+';',
  'var HELPER_SOURCE = '+JSON.stringify(helper)+';',
  read('engine.js'),read('update-policy.js'),read('widget/publish.js'),read('mac.js')
].join('\n');
if(panel.includes('/*INLINE_CONTROLLER*/') || !panel.includes('window.applyNative'))throw Error('Missing panel controller');
new vm.Script(bundle);
fs.mkdirSync('build',{recursive:true});
fs.writeFileSync('build/StayAwake.js',bundle);
console.log('Assembled build/StayAwake.js');
if(wantApp){
  if(process.platform!=='darwin')throw Error('Compiling the app requires macOS.');
  const out='build/Stay Awake.app';
  if(fs.existsSync(out))throw Error('Move the previous development app out of build first.');
  const run=(exe,...args)=>execFileSync(exe,args,{stdio:'inherit'});
  run('/usr/bin/osacompile','-l','JavaScript','-s','-o',out,'build/StayAwake.js');
  const plist=out+'/Contents/Info.plist';
  const resources=out+'/Contents/Resources';
  const iconset='build/StayAwake.iconset';
  fs.mkdirSync(iconset,{recursive:true});
  for(const size of [16,32,128,256,512]){
    for(const scale of [1,2]){
      const file=iconset+'/icon_'+size+'x'+size+(scale===2?'@2x':'')+'.png';
      execFileSync('/usr/bin/sips',['-z',String(size*scale),String(size*scale),'assets/icon.png','--out',file]);
    }
  }
  run('/usr/bin/iconutil','-c','icns',iconset,'-o',resources+'/StayAwake.icns');
  for(const file of ['Assets.car','applet.icns'])fs.rmSync(resources+'/'+file,{force:true});
  const info=JSON.parse(execFileSync('/usr/bin/plutil',['-convert','json','-o','-',plist]));
  for(const key of Object.keys(info)){
    if(key.endsWith('UsageDescription')||key==='CFBundleIconName'||key==='LSMinimumSystemVersionByArchitecture')
      run('/usr/bin/plutil','-remove',key,plist);
  }
  for (const [key,type,value] of [
    ['CFBundleIconFile','string','StayAwake.icns'],
    ['CFBundleShortVersionString','string','0.9.5'],
    ['CFBundleVersion','string','7'],
    ['LSMinimumSystemVersion','string','13.0'],
    ['LSMultipleInstancesProhibited','bool','true'],
    ['NSSystemAdministrationUsageDescription','string','Only closed-lid timers need approval to change sleep temporarily.'],
    ['LSUIElement','bool','true'],['CFBundleIdentifier','string','app.stayawake.localtimer'],['CFBundleDisplayName','string','Stay Awake']]) {
    const cmd='Set :'+key+' '+value;
    try {execFileSync('/usr/libexec/PlistBuddy',['-c',cmd,plist],{stdio:'pipe'});}
    catch {run('/usr/libexec/PlistBuddy','-c','Add :'+key+' '+type+' '+value,plist);}
  }
  run('/usr/bin/plutil','-lint',plist);
  const identity=process.env.STAYAWAKE_SIGN_IDENTITY;
  if(identity){embedUpdater(out,identity);embedWidget(out,identity);}
  run('/usr/bin/codesign','--force','--options','runtime',...(identity?['--timestamp','--entitlements','build/host.entitlements']:[]),'--sign',identity||'-',out);
  run('/usr/bin/codesign','--verify','--strict',out);
  if(!identity)console.log('Local development app built. This is an ad hoc signature, not Developer ID or notarization.');
}
