# ElecTest2026

基于 ElecTest2021 升级的电性测试工具，署名 Design by Wuhao Studio。当前入口采用 **C# WinForms 宿主 + WebView2 HTML 界面**，复用已确认的设计与原 C# 业务操作。

- `ElecTest2026.sln`：.NET Framework 4.8 / x86。
- `Testplan/Web/`：正式本地界面，无演示数据或模拟设备连接。
- `Testplan/WebHost/`：浏览器宿主、固定操作桥接、原控件适配。
- `Testplan/Authorization/`：固定 ElecTest2026 产品的公共校验模块，仅含公钥。
- `design-preview/`：独立设计演示；`web-preview/`：浏览器桥接测试截图。
- [当前接入与构建说明](docs/WEBVIEW-INTEGRATION.md)。
- [桌面版更新清单](docs/DESKTOP-UPDATE-TRACKER.md)：记录网页版待同步功能、验收条件和发布状态；后续桌面更新先登记在此。
- [授权防篡改、混淆与签名发布](docs/RELEASE-HARDENING.md)。

已用用户提供的真实厂商 SDK 生成 Windows x86 本地测试候选包，测试包已按用户要求上传独立下载分支。当前环境没有 Windows 或仪器，尚未完成启动及硬件验收。授权管理工具继续由 Sim-Timing 环境维护。

[真实 SDK Windows 测试构建记录](docs/REAL-SDK-TEST-BUILD.md)：已用用户提供的原厂程序集完成交叉编译；Windows和硬件验收仍待完成。

[便携目录与统一图标](docs/PORTABLE-PACKAGE.md)：根目录仅保留ElecTest2026.exe、settings.json和程序及运行组件文件夹。

[授权提示与联系人配置](docs/AUTHORIZATION-NOTICE.md)：未授权弹窗参照Sim-Timing，账号/原因由系统与程序给出，联系人和说明从根settings.json读取。

[桌面测试包 r5 更新说明](docs/DESKTOP-R5-20261113.md)：已同步已确认的拖动、ASCII、颜色分组、Sheet 和主题，调整运行调度；Windows 与硬件仍需本机验收。
