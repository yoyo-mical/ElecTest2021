# 便携目录与统一图标

按用户指定的Sim-Timing桌面分发方式，ElecTest根目录只有三项：

```text
ElecTest2026.exe
settings.json
程序及运行组件/
```

入口程序直接命名为ElecTest2026.exe，内嵌产品图标，无“启动工具”别名。它是小型原生x86程序，仅依赖Windows自带库，检查主程序、根配置和.NET4.8环境后以明确路径启动组件目录中的托管主程序，支持中文及带空格路径。主程序本身仍执行原有启动授权校验，入口不提供绕过。

settings.json的licensePath默认空白，由用户填写或在授权页选择。相对路径以包的根目录为基准，绝对路径及UNC路径沿用原处理。保存路径也写根settings.json。不要把配置复制到组件目录；直接双击组件中的主程序同样使用根配置。旧平铺目录继续读取EXE旁settings.json。

所有DLL、Web文件、可选Fixed Version WebView2Runtime、构建信息与诊断工具均在组件目录。授权名单不是程序自带文件，也不会把实际名单或用户现有配置打进分发包。可把名单放在网络共享或组件目录的licenses子目录，并在根配置中指定路径。

新ET图标实际参考STG的深蓝圆角底和白色几何字标，由图像生成工具生成主图，导出七尺寸ICO。入口和主程序使用同一ICO，主窗口显式加载关联图标以显示于窗口及任务栏；桌面请创建根EXE的快捷方式，不要单独复制入口EXE。本次未新增系统托盘驻留功能。

## 构建与打包

先按真实SDK构建流程生成扁平的组件构建目录，完成混淆；提供x86 MinGW编译工具后构建原生入口：

```bash
ELEC_MINGW_CC=/path/to/i686-w64-mingw32-gcc \
ELEC_MINGW_WINDRES=/path/to/i686-w64-mingw32-windres \
python3 tools/build-launcher.py --output /path/to/entry/ElecTest2026.exe
python3 tools/package-desktop.py --components /path/to/components-build \
  --launcher /path/to/entry/ElecTest2026.exe --output /path/to/new-package \
  --zip /path/to/package.zip
python3 tests/check-desktop-package.py /path/to/new-package
```

Windows受保护发布脚本build-protected.ps1现在要求LauncherExe，分别签名主程序及入口，再生成三项根目录结构。它需要真实厂商组件和代码签名证书。当前结构/图标候选包未签名，未做Windows启动或硬件验收。

## 验证

- check-package-layout.py：扁平/三项布局、根配置优先、中文/空格目录、相对/绝对路径、当前工作目录隔离；可设置ELEC_OBFUSCAR验证混淆后的路径逻辑。
- check-desktop-package.py：根目录恰好三项、原生x86入口、托管x86主程序、两个EXE七尺寸图标与ICO逐字节一致、根目录唯一配置、SHA256清单、不含源码/PDB/混淆映射。
- 现有后端和虚拟串口回归通过；原协议和延时表达式保持不变。

本次交付只整理结构和图标，并保留当前桌面源码已有功能。公开HTML站点后续确认的功能仍按约定统一接入桌面，不把这个候选包称为全部网页功能迁移完成的正式版。

授权失败弹窗和可配置联系人说明见[授权提示](AUTHORIZATION-NOTICE.md)，可在根settings.json中设置administrator与contact。
