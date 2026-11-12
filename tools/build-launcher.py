"""Build the native x86 entry EXE with MinGW; no .NET or vendor DLLs needed to run it."""
from pathlib import Path
import argparse,os,subprocess,tempfile,shutil
r=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser();p.add_argument('--output',type=Path,required=True);a=p.parse_args()
compiler=os.environ.get('ELEC_MINGW_CC') or shutil.which('i686-w64-mingw32-gcc')
windres=os.environ.get('ELEC_MINGW_WINDRES') or shutil.which('i686-w64-mingw32-windres')
if not compiler or not windres:raise SystemExit('Set ELEC_MINGW_CC / ELEC_MINGW_WINDRES or install the x86 MinGW toolchain')
a.output.parent.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory(prefix='elec-launcher-') as tmp:
 res=Path(tmp)/'launcher.res'
 subprocess.run([windres,'--preprocessor='+compiler,'--preprocessor-arg=-E','--preprocessor-arg=-xc','--preprocessor-arg=-DRC_INVOKED','--codepage=65001','-I',str(r/'Testplan/Branding'),'-I',str(r/'Testplan'),'-i',str(r/'NativeLauncher/launcher.rc'),'-O','coff','-o',str(res)],check=True)
 subprocess.run([compiler,'-mwindows','-municode','-Os','-static','-static-libgcc','-Wl,--nxcompat,--dynamicbase,-s',str(r/'NativeLauncher/launcher.c'),str(res),'-luser32','-ladvapi32','-o',str(a.output)],check=True)
print('Built native entry:',a.output)
