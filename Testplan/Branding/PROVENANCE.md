# ElecTest2026 图标

2026-11-18 用户确认采用C方案简化版：纯色蓝色圆角底、白色芯片框与侧边引脚、RGB三色竖条。去掉原候选图中的渐变、高光、阴影和曲线，采用独立纯色SVG几何图形，非第三方商标。

`ElecTest2026.svg`是可编辑矢量源；桌面HTML使用同源生成的`Web/brand-icon.svg`。`tools/render-app-icon.py`通过本地Chromium渲染512px主图，再仅作格式/尺寸转换生成256px PNG和多尺寸ICO；不涉及安装包生成。依赖Playwright、Chromium和Pillow。

`ElecTest2026.ico`含16、20、24、32、40、48、64、96、128、256px帧。项目ApplicationIcon仍指向该文件；入口EXE和主程序继续采用同一ICO，主窗口加载EXE关联图标。没有增加托盘驻留行为。

本次仅更新源码/资源并验证编译，未打包或上传。既有r12下载包保持原样，Windows资源管理器/任务栏的实际缓存刷新需在后续新包验证。
