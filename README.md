# ElecTest2026 便携桌面包

## ElecTest2026 Windows x86 试用版 · 2026-12-11 r1

[下载 Windows x86 试用包](https://raw.githubusercontent.com/yoyo-mical/ElecTest2021/desktop-downloads/ElecTest2026-desktop-trial-20261211-r1.zip) · 约 4.2 MB

源码基线为 `88bd4582971b83330a6c70e5ccbeecba5038a5a6`。

- 恢复测试图案切换与扫描后下发最佳 Vcom。分段扫描支持各段单独选择生成方式。
- Recipe 步骤表支持复制和粘贴，运行时跟随当前步骤。模板导入支持唯一匹配的同类 Code，测试项目下拉菜单支持全选和再次点击取消全选。
- 测试图案支持自定义分类、排序和另存为图案，并修正深色主题下的文字对比度和紧凑面板的数字显示。另存的图案可以在测试图案面板一键应用。
- 调整长项目名称的显示，并将「深海蓝」改名为「幽夜星蓝」。

完整解压后运行根目录的 `ElecTest2026.exe`。使用真实厂商 SDK 编译的 Windows x86 主程序，已通过 Obfuscar 处理。启动入口沿用上一试用包的同版原生程序。需要 .NET Framework 4.8、WebView2 Runtime、厂商驱动、相应的 x86 VC++ 运行库和有效授权名单。

已通过界面资源完整性、图案管理、Recipe 步骤复制与跟随、模板导入和分段扫描专项检查。试用包未签名，尚未在 Windows WebView2 和真实仪器上验收。

ZIP SHA-256：`9da3c913523a9d1a7134f777cc8211856b949721a61deec72f9caef42b1864b9`

---

历史版本下载：[下载r14修订包](https://raw.githubusercontent.com/yoyo-mical/ElecTest2021/desktop-downloads/ElecTest2026-desktop-20261119-r14.zip) · 3,114,654字节（约3.11 MB）。同名r14已替换：设备信息FW明确为ARM驱动程序，表头取消FW。

该历史版本 SHA-256：`745b0607a254c9364f9f6135c890c3765ce36924bde40ad7fdf6083b629ee803`

# ElecTest2026 桌面版 r14 — 2026-11-19

用户已授权本轮打包并提供下载。本版以r13为基线，合并2026-11-19已确认修改，旧r13保留。

## 本轮更新

| 项目 | 本版内容 |
| --- | --- |
| 表头 | 无保存偏好时默认时尚暗黑；主题、字体、界面缩放合并进外观设置；移除等待连接与退出；署名同行，压缩表头高度 |
| 配方HEX | 起始、结束、步长大写HEX输入显示；支持0x/小写、上下加减，原生数值桥正确转换；时间/Goto仍十进制 |
| 复制数据 | 当前组、全部组及图加表拖选到边缘时自动滚动，可继续选择屏幕外数据；松手停止；选区Ctrl+C不带表头 |
| 图表菜单 | 三个点菜单改连线、缩放、横轴顺序分行布局，不裁切；删除底部说明 |
| Goto | 步骤表、自由文本和实际执行统一第一步从1开始；Goto 1 10跳回第1步重复10次；非法目标执行前阻止 |
| 配方导入导出 | 新导出文件携带GotoBase=1头并在导入时剥离；无编号版本且含Goto的旧文件须明确选旧0起算转换或1起算保持，避免静默误跳步 |
| Pattern预设 | 配方下拉与44项测试图案库同源名称/顺序/代码；43项可用代码选择即填入，保留自定义和步骤回填；仅预览项不可添加；选择不立即发送 |
| Run Code提醒 | 两个及以上参数模块/引用手动下发前一次弹窗列当前HEX值；取消/Escape不发送，确认才下发；不再提示确认后记忆，三个点中可恢复；单模块和配方不增加提醒 |

Run Code仍保持原替换与整份下发逻辑，弹窗中参数值不代表设备默认值。“未设置/恢复设备默认值”继续待规则确认，未实施。勾选不再提示后会跳过后续多模块提醒，可通过脚本编辑展开区恢复。

## 使用

完整解压到新目录，双击根目录ElecTest2026.exe；根目录仍为启动EXE、settings.json、程序及运行组件三项。原厂驱动、.NET Framework4.8、VC++ x86依赖及WebView2 Runtime需求不变，本ZIP不附带WebView2。手动固定运行时目录：程序及运行组件/WebView2Runtime/msedgewebview2.exe。

本机持久界面设置可沿用，因此已保存的主题不会被强制重置。新包仍采用未签名便携测试包形式。未改授权名单、密钥或增加测试授权。

## 验证边界

本轮变更均有对应自动检查；发布前复核混淆后后台/虚拟串口、开机信息、界面各项及资源完整性，再使用真实厂商SDK编译和Obfuscar保护，最终核对ZIP结构和SHA256。具体最终结果在发布记录补充。

自动回归不代替Windows物理设备验收；真实串口/仪器、2K/4K跨屏、Windows剪贴板/文件窗口仍需本机确认。提醒功能不读取或恢复设备默认值，不改变配方扫描时序。


## 出包前检查结果

- 混淆后的107项后台/原生桥检查、真实虚拟串口字节、36项开机捕获检查通过。
- 本轮七项专项界面检查与r12/实时滚动/设备信息/整体缩放/曲线坐标回归通过；Run Code确认逻辑覆盖取消、Escape、不再提示跨加载记忆及恢复。
- 真实厂商SDK编译0错误、17条既有警告；源码提交38d35c8；Obfuscar 2.2.50（HideStrings=false）保护完成，私有映射不随包发布。
- 原生x86启动器重新构建，与主程序继续使用同源RGB芯片图标。


## 首次发布记录（已由同名r14修订包替换）

- 构建源码：38d35c8c6c7d5ba5781ba2fa6e741fec9782dd63；真实SDK、x86、Obfuscar保护。
- 最终ZIP实际解压核对三项根目录、原生/托管x86入口、同源图标、Web同步、SHA256清单及无源码/PDB/私有映射通过。
- 下载分支提交：aad83b9，旧r13及其它历史包保留。
- 文件：ElecTest2026-desktop-20261119-r14.zip；3,113,780字节（约3.11 MB / 2.97 MiB）。
- SHA256：ead5bc604caed4a7da2ee1c970b94e6b5dde98e97232b20688cfae7ded6e98b5。
- 下载：https://raw.githubusercontent.com/yoyo-mical/ElecTest2021/desktop-downloads/ElecTest2026-desktop-20261119-r14.zip
- 校验：https://raw.githubusercontent.com/yoyo-mical/ElecTest2021/desktop-downloads/ElecTest2026-desktop-20261119-r14.zip.sha256

已匿名回下载公开地址，大小与SHA256同本地最终ZIP一致。私有混淆文件仅留本地artifacts/private-obfuscation-20261119-r14，未上传源码分支或私有映射。


## r14同名修订 — ARM驱动程序FW标注

用户确认开机CODE VERSION为ARM驱动程序FW，并明确授权保持r14版本号、替换同名下载文件。设备信息弹窗改为“ARM 驱动程序 FW”，主界面表头移除FW，仅按捕获显示Project和IC；只有FW时表头不占位，仍可从设备信息查看。日志提取、原始值和设备指令不变。

此修订沿用原r14全部功能；针对两类日志的弹窗/表头、缺失和零值、实时更新、主题及布局验证通过，重新构建实际SDK程序及保护、核对最终ZIP后替换。上方首次发布的大小/哈希仅为历史记录，以随包同名.sha256及下方修订发布记录为准。

## 历史版本

- [ElecTest2026-desktop-20261116-r10.zip](ElecTest2026-desktop-20261116-r10.zip)
- [ElecTest2026-desktop-20261116-r11.zip](ElecTest2026-desktop-20261116-r11.zip)
- [ElecTest2026-desktop-20261116-r12.zip](ElecTest2026-desktop-20261116-r12.zip)
- [ElecTest2026-desktop-20261116-r8.zip](ElecTest2026-desktop-20261116-r8.zip)
- [ElecTest2026-desktop-20261116-r9.zip](ElecTest2026-desktop-20261116-r9.zip)
- [ElecTest2026-desktop-20261118-r13.zip](ElecTest2026-desktop-20261118-r13.zip)
