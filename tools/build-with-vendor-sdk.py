"""Cross-compile a Windows x86 test candidate against real vendor DLLs.
No SDK substitutes, source rewriting, or licensing overrides are permitted here.
Run under the project's Mono environment. Windows/hardware acceptance is separate.
"""
from pathlib import Path
import argparse,hashlib,json,os,shutil,subprocess,tempfile,datetime
import xml.etree.ElementTree as ET
p=argparse.ArgumentParser();p.add_argument('--vendor',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args()
r=Path(__file__).resolve().parents[1];src=r/'Testplan';vendor=a.vendor.resolve();out=a.output.resolve()
if out.exists():raise SystemExit('Output must be a new directory')
required=['Admesy.dll','CASDK2Net.dll','CASDK2.dll','CASDK2Calc.dll','CASDK2Comm.dll','CASDK2Socket.dll','CA200Srvr.dll','Interop.CA200SRVRLib.dll','libusbtmc.dll']
for name in required:
 if not (vendor/name).is_file():raise SystemExit('Missing '+name)
subprocess.run(['python3',str(r/'tools/generate-web-integrity.py'),'--check'],check=True)
subprocess.run(['python3',str(r/'tests/check-desktop-ui-sync.py')],check=True)
mono=os.environ.get('MONO','mono');mcs=Path(os.environ.get('MCS_EXE','/workspace/.elec-env/root/usr/lib/mono/4.5/mcs.exe'))
ns={'m':'http://schemas.microsoft.com/developer/msbuild/2003'};project=ET.parse(src/'ElecTest2026.csproj')
files=[src/e.attrib['Include'].replace('\\','/') for e in project.findall('.//m:Compile',ns)]
with tempfile.TemporaryDirectory(prefix='elec-real-sdk-') as work:
 work=Path(work);exe=work/'ElecTest2026.exe';resources=[]
 for e in project.findall('.//m:EmbeddedResource',ns):
  path=src/e.attrib['Include'].replace('\\','/')
  name='Testplan.'+'.'.join(path.relative_to(src).with_suffix('.resources').parts)
  target=work/name
  subprocess.run([mono,str(mcs.with_name('resgen.exe')),'/useSourcePath',str(path),str(target)],check=True,stdout=subprocess.DEVNULL)
  resources.append((target,name))
 refs=[str(vendor/'Admesy.dll'),str(vendor/'CASDK2Net.dll'),str(vendor/'Interop.CA200SRVRLib.dll')]
 for package in ['DockPanelSuite.3.0.6','DockPanelSuite.ThemeVS2015.3.0.6']:refs += [str(f) for f in (r/'packages'/package/'lib/net40').glob('*.dll')]
 refs += [str(r/'packages/Microsoft.Web.WebView2.1.0.4258.31/lib/net462'/n) for n in ['Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll']]
 refs += ['System.Windows.Forms','System.Drawing','System.Data','System.Configuration','System.Security','System.Runtime.Serialization','System.IO.Compression','System.IO.Compression.FileSystem','System.Xml.Linq','System.Core','Microsoft.CSharp','System.Windows.Forms.DataVisualization','System.Xml','System.Data.DataSetExtensions','System.Deployment']
 args=[mono,str(mcs),'-sdk:4.8','-target:winexe','-platform:x86','-optimize+','-debug-','-out:'+str(exe),'-win32manifest:'+str(src/'app.manifest'),'-win32icon:'+str(src/project.find('.//m:ApplicationIcon',ns).text.replace('\\','/'))]
 args+=['-r:'+f for f in refs]+['-resource:'+str(path)+','+name for path,name in resources]+[str(f) for f in files]
 subprocess.run(args,check=True)
 out.mkdir(parents=True)
 shutil.copy2(exe,out/exe.name)
 for f in refs:
  if Path(f).is_file():shutil.copy2(f,out/Path(f).name)
 for name in required:shutil.copy2(vendor/name,out/name)
 shutil.copy2(r/'packages/Microsoft.Web.WebView2.1.0.4258.31/runtimes/win-x86/native/WebView2Loader.dll',out/'WebView2Loader.dll')
 shutil.copy2(src/'app.config',out/'ElecTest2026.exe.config');shutil.copy2(src/'settings.json',out/'settings.json');shutil.copytree(src/'Web',out/'Web')
 manifest={'sourceCommit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=r,text=True).strip(),'builtUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'compiler':'Mono mcs; .NET Framework 4.8 reference assemblies','architecture':'x86','realVendorSdk':True,'sourceRewriting':False,'windowsValidated':False,'hardwareValidated':False,'publisherSigned':False,'vendor':{n:hashlib.sha256((vendor/n).read_bytes()).hexdigest() for n in required}}
 (out/'BUILD-INFO.json').write_text(json.dumps(manifest,indent=2)+'\n')
print('Built real-SDK Windows candidate:',out)
