from pathlib import Path
import tempfile,subprocess,os
r=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory(prefix='elec-interface-scale-') as tmp:
 exe=Path(tmp)/'Check.exe';files=[r/'tests/InterfaceScaleChecks.cs',*list((r/'Testplan/Authorization').rglob('*.cs'))]
 subprocess.run(['mono',os.environ.get('MCS_EXE','/workspace/.elec-env/root/usr/lib/mono/4.5/mcs.exe'),'-sdk:4.8','-out:'+str(exe),'-r:System.Core','-r:System.Security','-r:System.Runtime.Serialization','-r:System.Windows.Forms',*[str(p) for p in files]],check=True)
 subprocess.run(['mono',str(exe)],check=True)
