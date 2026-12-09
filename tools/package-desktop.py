"""Package a flat verified component build into exactly three root entries."""
from pathlib import Path
import argparse,shutil,json,hashlib,zipfile
p=argparse.ArgumentParser();p.add_argument('--components',type=Path,required=True);p.add_argument('--launcher',type=Path,required=True);p.add_argument('--output',type=Path,required=True);p.add_argument('--zip',dest='zip_path',type=Path);p.add_argument('--release-notes',type=Path,default=Path(__file__).resolve().parents[1]/'docs/DESKTOP-R14-20261119.md');a=p.parse_args()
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
 if (src/name).is_file():shutil.copy2(src/name,(out if name=='project-config.json' else dst)/name)
project_source=src/'project-config.json'
shutil.copy2(project_source if project_source.is_file() else r/'Testplan/project-config.json',out/'project-config.json')
for file in (r/'tools/windows-diagnostics').iterdir():shutil.copy2(file,dst/file.name)
shutil.copyfile(r/'tools/trial-settings.json',out/'settings.json')
(dst/'使用说明.txt').write_text('''ElecTest2026 便携结构测试包

根目录包含项目配置 project-config.json，以及ElecTest2026.exe、settings.json、程序及运行组件。
完整解压到本地目录，双击根目录 ElecTest2026.exe；请勿单独移动该EXE或删除组件。
编辑根目录settings.json的licensePath指定真实名单；留空时在启动授权页选择。
相对路径以根目录为基准。Windows路径反斜杠在JSON字符串中需写成两个；也可用正斜杠。
例如相对路径：程序及运行组件/licenses/ElecTest2026.license.json
网络名单示例：//server/share/ElecTest2026.license.json
授权路径保存到根目录settings.json，启动检查后本次运行不重复校验。
仍需.NET Framework4.8、WebView2 Runtime、原厂驱动以及VC++2015–2022和VC++2010的x86运行库。
如有启动错误，可运行本目录START-DIAGNOSTIC.cmd；日志在%LOCALAPPDATA%\\ElecTest2026。
本包基于HTML35完整界面并同步r14：紧凑表头与统一外观设置、配方范围HEX、Goto统一从1开始、图案库预设自动填码、跨可见区域拖选复制、完整图表菜单、多模块Run Code确认及不再提示记忆。保留r13已完成的开机设备信息、Gamma从0扫描、精度与分组导出等功能。具体变化以本轮更新与验证.md为准。
原有功能包含：六面板完整布局与拖动、脚本模块和最新参数Run Code、配方校验及单按钮暂停继续、测量组选择删除撤销与多图叠加、44图案预览和受控发送、四主题及可调字号。3/4白框仅预览；黑白黑需设备验证。
新界面Delay毫秒使用DelayMs指令，旧Delay仍按秒；未导出数据仅在本次运行内存保留。
2K/4K和跨屏清晰度、真实设备/启动/保存窗口仍需Windows本机验证。
运行时保留主题和查看操作；支持安全边界暂停/继续和停止。正在执行的设备调用不被强行中断，需等待返回。
本包未签名，自动检查不代表Windows启动或仪器验收；具体更新及待验项见发布说明。
''',encoding='utf-8-sig')
shutil.copy2(a.release_notes,dst/'本轮更新与验证.md')
manifest={'layout':'root-entry-settings-components','rootEntries':['ElecTest2026.exe','settings.json',folder]+(['project-config.json'] if (out/'project-config.json').exists() else []),'licenseBase':'package root','files':{str(f.relative_to(out)).replace('\\','/'):hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(out.rglob('*')) if f.is_file()}}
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
