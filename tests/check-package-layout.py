from pathlib import Path
import os,subprocess,tempfile,json,shutil,xml.etree.ElementTree as ET
r=Path(__file__).resolve().parents[1];src=r/'Testplan/Authorization'
with tempfile.TemporaryDirectory(prefix='elec-layout-') as tmp:
 d=Path(tmp)
 for structured in [False,True]:
  root=d/('Unicode 空格目录 '+str(structured));base=root/'程序及运行组件' if structured else root;base.mkdir(parents=True)
  (root/'settings.json').write_text(json.dumps({'licensePath':'root-license.json'}))
  if structured:(base/'settings.json').write_text(json.dumps({'licensePath':'WRONG-component-license.json'}))
  files=[r/'tests/PackageLayoutChecks.cs']+list(src.glob('*.cs'))+list((src/'Shared').glob('*.cs'))
  args=['mono',os.environ.get('MCS_EXE','/workspace/.elec-env/root/usr/lib/mono/4.5/mcs.exe'),'-sdk:4.8','-out:'+str(base/'Checks.exe'),'-r:System.Core','-r:System.Security','-r:System.Runtime.Serialization','-r:System.Windows.Forms']
  subprocess.run(args+[str(p) for p in files],check=True)
  if os.environ.get('ELEC_OBFUSCAR'):
   tree=ET.parse(r/'security/obfuscar.xml')
   for var in tree.getroot().findall('Var'):
    if var.attrib['name']=='InPath':var.set('value',str(base))
    if var.attrib['name']=='OutPath':var.set('value',str(root/'private-obfuscated'))
   tree.getroot().find('Module').set('file',str(base/'Checks.exe'))
   config=root/'obfuscar.xml';tree.write(config)
   subprocess.run(['mono',os.environ['ELEC_OBFUSCAR'],str(config)],check=True,stdout=subprocess.DEVNULL)
   shutil.copy2(root/'private-obfuscated/Checks.exe',base/'Checks.exe')
  subprocess.run(['mono',str(base/'Checks.exe'),str(root)],check=True)
