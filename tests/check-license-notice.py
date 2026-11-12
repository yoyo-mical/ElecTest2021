from pathlib import Path
import os,subprocess,tempfile
r=Path(__file__).resolve().parents[1];src=r/'Testplan/Authorization'
with tempfile.TemporaryDirectory(prefix='elec-notice-') as tmp:
 exe=Path(tmp)/'Check.exe'
 args=['mono',os.environ.get('MCS_EXE','/workspace/.elec-env/root/usr/lib/mono/4.5/mcs.exe'),'-sdk:4.8','-out:'+str(exe),'-r:System.Core','-r:System.Security','-r:System.Runtime.Serialization','-r:System.Windows.Forms']
 subprocess.run(args+[str(r/'tests/LicenseNoticeChecks.cs')]+[str(p) for p in src.rglob('*.cs')],check=True)
 subprocess.run(['mono',str(exe)],check=True)
