import fs from 'node:fs';
import {execFileSync} from 'node:child_process';

const run=(tool,...args)=>execFileSync(tool,args,{stdio:'inherit'});
function plist(path,values){
  fs.writeFileSync(path,JSON.stringify(values));
  run('/usr/bin/plutil','-convert','xml1',path);
}

function compile(target,source,extension){
  const slices=['arm64','x86_64'].map(arch=>{
    const output='build/'+source+'-'+arch;
    run('/usr/bin/xcrun','swiftc','-O','-warnings-as-errors','-parse-as-library',
      '-target',arch+'-apple-macos13.0',...(extension?['-application-extension']:['-emit-library','-Xlinker','-install_name','-Xlinker','@rpath/'+source]),
      'widget/TimerSnapshot.swift','widget/'+source+'.swift','-o',output);
    return output;
  });
  run('/usr/bin/lipo','-create',...slices,'-output',target);
}

export function embedWidget(app,identity){
  const root=app+'/Contents';
  const info=JSON.parse(execFileSync('/usr/bin/plutil',['-convert','json','-o','-',root+'/Info.plist']));
  const team=identity.match(/\(([A-Z0-9]{10})\)$/)?.[1];
  if(!team)throw Error('Use the full Developer ID Application identity including the team ID.');
  const group=team+'.'+info.CFBundleIdentifier+'.timer';
  const capabilities={'com.apple.security.application-groups':[group]};
  plist('build/host.entitlements',capabilities);
  plist('build/widget.entitlements',{...capabilities,'com.apple.security.app-sandbox':true});
  run('/usr/bin/plutil','-insert','TimerGroup','-string',group,root+'/Info.plist');
  for(const extension of [true,false]){
    const name=extension?'TimerWidget':'WidgetBridge';
    const path=root+'/PlugIns/'+name+(extension?'.appex':'.bundle');
    fs.mkdirSync(path+'/Contents/MacOS',{recursive:true});
    compile(path+'/Contents/MacOS/'+name,name,extension);
    plist(path+'/Contents/Info.plist',{
      CFBundleIdentifier:info.CFBundleIdentifier+'.'+name,
      CFBundleName:name,CFBundleDisplayName:'Stay Awake',CFBundleExecutable:name,
      CFBundleVersion:info.CFBundleVersion,CFBundleShortVersionString:info.CFBundleShortVersionString,
      LSMinimumSystemVersion:'13.0',CFBundleDevelopmentRegion:'en',
      ...(extension?{CFBundlePackageType:'XPC!',TimerGroup:group,CFBundleSupportedPlatforms:['MacOSX'],
        NSExtension:{NSExtensionPointIdentifier:'com.apple.widgetkit-extension'}}:
        {CFBundlePackageType:'BNDL',NSPrincipalClass:'StayAwakeWidgetBridge'})
    });
    if(extension){
      const dir=path+'/Contents/Resources';
      fs.mkdirSync(dir+'/ko.lproj',{recursive:true});
      fs.mkdirSync(dir+'/en.lproj',{recursive:true});
      fs.copyFileSync('assets/lake.jpg',dir+'/lake.jpg');
      for(const [lang,translation] of [['en','See your timer and open Stay Awake.'],['ko','남은 시간을 확인하고 잠자기 방지 앱을 여세요.']]){
        fs.writeFileSync(dir+'/'+lang+'.lproj/Localizable.strings','"See your timer and open Stay Awake." = "'+translation+'";\n');
      }
    }
    run('/usr/bin/codesign','--force','--timestamp','--options','runtime','--sign',identity,
      ...(extension?['--entitlements','build/widget.entitlements']:[]),path);
  }
}
