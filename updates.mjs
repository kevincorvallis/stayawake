// A local, ad hoc build stays offline. Only signed builds embed Sparkle.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';

const base='build/sparkle';
const archive='Sparkle-2.11.0.tar.xz';
const expected='34940e60a4f8a0b1c3bcbb8a6ecc15a0708b55d0b667e9a3bfc732df354bb89e';
const run=(tool,...args)=>execFileSync(tool,args,{stdio:'inherit'});

export function prepareSparkle(){
  fs.mkdirSync(base,{recursive:true});
  const path=base+'/'+archive;
  if(!fs.existsSync(path))run('/usr/bin/curl','-fsSL','--proto','=https','--retry','3','-o',path,
    'https://github.com/sparkle-project/Sparkle/releases/download/2.11.0/'+archive);
  if(createHash('sha256').update(fs.readFileSync(path)).digest('hex')!==expected)
    throw Error('Unexpected Sparkle download. Remove the cached archive and retry.');
  run('/usr/bin/tar','-xf',path,'-C',base,'Sparkle.framework','LICENSE','bin');
}

function compile(path){
  run('/usr/bin/clang','-fobjc-arc','-Wall','-Werror','-arch','arm64','-arch','x86_64',
    '-mmacosx-version-min=13.0','-F'+base,'-framework','Sparkle','-framework','Foundation',
    '-framework','AppKit','-Wl,-rpath,@executable_path/../Frameworks','-bundle','Updater.m','-o',path);
}

export function embedUpdater(app,identity){
  prepareSparkle();
  const sign=path=>run('/usr/bin/codesign','--force','--timestamp','--options','runtime','--sign',identity,path);
  const contents=app+'/Contents', fw=contents+'/Frameworks/Sparkle.framework';
  const plugin=contents+'/PlugIns/StayAwakeUpdates.bundle';
  fs.mkdirSync(contents+'/Frameworks',{recursive:true});
  run('/usr/bin/ditto',base+'/Sparkle.framework',fw);
  fs.copyFileSync(base+'/LICENSE',contents+'/Resources/Sparkle-LICENSE.txt');
  for(const item of ['XPCServices/Downloader.xpc','XPCServices/Installer.xpc','Autoupdate','Updater.app'])
    sign(fw+'/Versions/B/'+item);
  sign(fw);
  fs.mkdirSync(plugin+'/Contents/MacOS',{recursive:true});
  compile(plugin+'/Contents/MacOS/StayAwakeUpdates');
  fs.writeFileSync(plugin+'/Contents/Info.plist',JSON.stringify({
    CFBundleExecutable:'StayAwakeUpdates',CFBundlePackageType:'BNDL',CFBundleVersion:'1',
    CFBundleIdentifier:'app.stayawake.localtimer.updates',NSPrincipalClass:'StayAwakeUpdater'
  }));
  run('/usr/bin/plutil','-convert','xml1',plugin+'/Contents/Info.plist');
  sign(plugin);
  for(const [key,value] of Object.entries({
    SUFeedURL:'https://raw.githubusercontent.com/kevincorvallis/stayawake/main/updates/appcast.xml',
    SUPublicEDKey:'QmZNd1ic7bw4qmDQExHeCMrA+tyGBcn4329FqyLJ3I4=',
    SURequireSignedFeed:true,SUVerifyUpdateBeforeExtraction:true,SUEnableAutomaticChecks:false,
    SUAutomaticallyUpdate:false,SUEnableSystemProfiling:false
  }))run('/usr/bin/plutil','-insert',key,typeof value==='boolean'?'-bool':'-string',String(value),contents+'/Info.plist');
}

if(process.argv.includes('--test-updater')){
  prepareSparkle();
  compile('build/testBridge');
}
