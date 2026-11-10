# 真实 SDK Windows 测试构建

2026-11-10 收到用户提供的 SKD.rar，解出9个原厂DLL和一个CASDK2.lib。用真实 CASDK2Net.dll 编译全部正式工程 Compile 项，未生成 SDK 替身、未改写源码、未修改共享公钥或名单格式。使用 Mono mcs / .NET Framework 4.8 引用程序集输出 Windows x86 WinExe，显式嵌入原 app.manifest、图标及9份资源。

程序集元数据验证：CASDK2Net 的 AssemblyVersion 是1.0.7332.25097；Admesy 的 AssemblyVersion 是1.1.0.0，均与原工程声明一致。Windows 文件属性中的产品/文件版本可以不同，不能据此认定程序集版本不符。

## 复现

在配置了 Mono/mcs/resgen 和 packages 的环境中：

```bash
source /workspace/.elec-env/activate.sh
python3 tools/build-with-vendor-sdk.py --vendor /path/to/real-sdk --output /path/to/new-output
```

脚本直接编译工程列出的正式源码，使用提供的 Interop.CA200SRVRLib.dll 作为引用，不在 Linux 调用 COM 类型库生成工具。硬件端仍需要原厂运行环境。脚本不会修改 Windows MSBuild 工程、设备指令或采样时序。

生成后按 security/obfuscar.xml 使用固定版本2.2.50混淆主EXE；原厂DLL保持原字节。保留混淆映射在私有构建目录，不放入下载包。测试包不包含发布者证书签名，没有声称已完成Windows或仪器验收。BUILD-INFO.json 记录源码基线、编译方式、SHA-256和验证状态。

## 已识别的原生运行依赖

- CASDK2Net.dll：VCRUNTIME140.dll、MSVCP140.dll及Universal CRT，即兼容的Microsoft Visual C++ 2015–2022 Redistributable **x86**。
- libusbtmc.dll：MSVCR100.dll，即Microsoft Visual C++ 2010 SP1 Redistributable **x86**。
- 其余所发现的非系统导入由包内CASDK2.dll、CASDK2Calc.dll、CASDK2Comm.dll、CASDK2Socket.dll提供。

包内NATIVE-IMPORTS.json为PE导入表检查结果，不是动态加载和驱动工作的证明。不要从不明来源下载同名系统DLL；运行库用微软官方安装程序，仪器驱动使用原厂安装程序。

## 本机验收

解压到独立本地目录，双击ElecTest2026.exe；无需安装Build Tools。保留Web目录及所有依赖。Windows需已有.NET Framework4.8、WebView2 Runtime、原厂SDK/驱动及上述x86 VC++运行库。启动后选择真实ElecTest2026名单；未附任何可用授权。仍是启动时校验、运行中不重复检查的产品策略。

先验证启动、授权页、DPI和界面，再确认旧软件释放设备，连接串口/仪器并测试实际指令和测量。Linux编译、静态资源核对、授权单元测试和桥接测试均不能替代Windows/WebView2/真实仪器验证。
