"""Pure native metadata parser/queue tests; no device or GUI dependencies."""
from pathlib import Path
import os,subprocess,tempfile,xml.etree.ElementTree as ET,shutil
r=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory(prefix='elec-boot-info-') as tmp:
 d=Path(tmp);exe=d/'BootInfoChecks.exe'
 subprocess.run(['mono',os.environ.get('MCS_EXE','/workspace/.elec-env/root/usr/lib/mono/4.5/mcs.exe'),'-sdk:4.8','-r:System.Core','-r:System.Runtime.Serialization','-out:'+str(exe),str(r/'Testplan/WebHost/BootInfoCapture.cs'),str(r/'Testplan/WebHost/BridgeModels.cs'),str(r/'tests/BootInfoChecks.cs')],check=True)
 if os.environ.get('ELEC_OBFUSCAR'):
  tree=ET.parse(r/'security/obfuscar.xml')
  for var in tree.getroot().findall('Var'):
   if var.get('name')=='InPath':var.set('value',str(d))
   if var.get('name')=='OutPath':var.set('value',str(d/'protected'))
  tree.getroot().find('Module').set('file',str(exe));tree.write(d/'obfuscar.xml')
  subprocess.run(['mono',os.environ['ELEC_OBFUSCAR'],str(d/'obfuscar.xml')],check=True,stdout=subprocess.DEVNULL)
  shutil.copy2(d/'protected'/exe.name,exe)
 subprocess.run(['mono',str(exe),str(r/'tests/fixtures/boot-info'),str(r/'artifacts/boot-info-source-review-20261117')],check=True,timeout=45)
