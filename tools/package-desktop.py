"""Package a flat verified component build into exactly three root entries."""
from pathlib import Path
import argparse,shutil,json,hashlib,zipfile
p=argparse.ArgumentParser();p.add_argument('--components',type=Path,required=True);p.add_argument('--launcher',type=Path,required=True);p.add_argument('--output',type=Path,required=True);p.add_argument('--zip',dest='zip_path',type=Path);a=p.parse_args()
r=Path(__file__).resolve().parents[1];src=a.components.resolve();out=a.output.resolve();folder='程序及运行组件'
if out.exists():raise SystemExit('Output must be a new directory')
files=['ElecTest2026.exe','ElecTest2026.exe.config','Admesy.dll','CASDK2Net.dll','CASDK2.dll','CASDK2Calc.dll','CASDK2Comm.dll','CASDK2Socket.dll','CA200Srvr.dll','Interop.CA200SRVRLib.dll','libusbtmc.dll','WebView2Loader.dll','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WeifenLuo.WinFormsUI.Docking.dll','WeifenLuo.WinFormsUI.Docking.ThemeVS2015.dll']
for name in files:
 if not (src/name).is_file():raise SystemExit('Missing component: '+name)
if not a.launcher.is_file() or not (src/'Web/index.html').is_file():raise SystemExit('Missing launcher or Web directory')
dst=out/folder;dst.mkdir(parents=True)
shutil.copy2(a.launcher,out/'ElecTest2026.exe')
for name in files:shutil.copy2(src/name,dst/name)
shutil.copytree(src/'Web',dst/'Web')
if (src/'WebView2Runtime').is_dir():shutil.copytree(src/'WebView2Runtime',dst/'WebView2Runtime')
for name in ['BUILD-INFO.json','NATIVE-IMPORTS.json']:
 if (src/name).is_file():shutil.copy2(src/name,dst/name)
for file in (r/'tools/windows-diagnostics').iterdir():shutil.copy2(file,dst/file.name)
(out/'settings.json').write_text(json.dumps({'licensePath':'','administrator':'Wuhao Studio','contact':'请飞书联系吴浩开通 ElecTest2026 权限'},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
(dst/'使用说明.txt').write_text('''ElecTest2026 便携结构测试包

根目录只保留：ElecTest2026.exe、settings.json、程序及运行组件。
完整解压到本地目录，双击根目录 ElecTest2026.exe；请勿单独移动该EXE或删除组件。
编辑根目录settings.json的licensePath指定真实名单；留空时在启动授权页选择。
相对路径以根目录为基准。Windows路径反斜杠在JSON字符串中需写成两个；也可用正斜杠。
例如相对路径：程序及运行组件/licenses/ElecTest2026.license.json
网络名单示例：//server/share/ElecTest2026.license.json
授权路径保存到根目录settings.json，启动检查后本次运行不重复校验。
仍需.NET Framework4.8、WebView2 Runtime、原厂驱动以及VC++2015–2022和VC++2010的x86运行库。
如有启动错误，可运行本目录START-DIAGNOSTIC.cmd；日志在%LOCALAPPDATA%\\ElecTest2026。
本包已同步r7：按钮颜色统一、移除输出分辨率、参考图案顺序；三处分隔拖动、独立串口收发、RGB/Gray、测量结果多视图、脚本指令表及退出确认。
运行时保留主题和查看操作；支持安全边界暂停/继续和停止。正在执行的设备调用不被强行中断，需等待返回。
本包未签名，自动检查不代表Windows启动或仪器验收；具体更新及待验项见发布说明。
''',encoding='utf-8-sig')
shutil.copy2(r/'docs/DESKTOP-R7-20261113.md',dst/'本轮更新与验证.md')
manifest={'layout':'root-entry-settings-components','rootEntries':['ElecTest2026.exe','settings.json',folder],'licenseBase':'package root','files':{str(f.relative_to(out)).replace('\\','/'):hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(out.rglob('*')) if f.is_file()}}
(dst/'PACKAGE-INFO.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
assert sorted(f.name for f in out.iterdir())==sorted(manifest['rootEntries'])
if a.zip_path:
 a.zip_path.parent.mkdir(parents=True,exist_ok=True)
 with zipfile.ZipFile(a.zip_path,'w',zipfile.ZIP_DEFLATED) as z:
  for f in sorted(out.rglob('*')):
   if f.is_file():z.write(f,out.name+'/'+f.relative_to(out).as_posix())
 with zipfile.ZipFile(a.zip_path) as z:assert z.testzip() is None
 print('ZIP:',a.zip_path,'bytes:',a.zip_path.stat().st_size)
print('Package root:',out)
