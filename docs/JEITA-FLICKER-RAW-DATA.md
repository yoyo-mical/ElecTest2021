# JEITA Flicker：源码与raw data核对（2026-11-14）

## 当前实际流程

Testplan/CA410.cs的Measurement()依次以Lvxy、JEITA、FMA模式分别调用Measure()。JEITA用get_FlckrJEITA(ref JEITA)读取仪器/SDK已计算结果，再Math.Round到2位；项目没有自行FFT或计算JEITA的代码。彩色测量的Lv与JEITA分属不同次Measure，不能认为显示的Lv就是该次JEITA波形的DC值。

WaveformMeasurement()仅有定义，搜索所有项目C#未找到调用处。该辅助示例设置MODE_Waveform2，samplingcount=11（代码注释2048点；厂商通信文档也说明指数11对应2048）、samplinginterval=1、sensor=1（代码注释Y），随后Measure并读GetFlickerDerivedParams/GetSpectrum/get_PeakFrequency，以及get_WaveformDataNumber/GetWaveformData。GetWaveformData使用波形数组、加权波形数组、点数和测量时间，示例按T/N计算时间步。当前未接界面、未导出；不得把未执行示例参数宣称为正在使用的JEITA采样条件。interval=1不能未经SDK定义就说成1ms。

## raw data与帧的区别

探头在一段时间内对受光信号重复采样。可用于分析的是按时间排列的亮度/受光信号值序列，加上N、时间间隔或采样率、总时间、传感器、同步/滤波等条件；不一定是ADC原始码，SDK输出单位需依其文档核对。采样频率不是显示刷新率，一帧可以包含多个采样点，不能据屏幕60Hz推断仪器只采60个点/秒。当前单次Lv读数无法还原亮度随时间波动。

## JEITA定义

依据Konica Minolta CA-410技术资料KMSE-AA1J-TN-02J第28–32印刷页（PDF页29–33）：采样、窗口处理/FFT、频率响应加权、选择加权后最强非零频率分量、以DC功率归一化。

F_JEITA = 10*log10(P_AC,max / P_DC) [dB]

这里P是经相应权重后的功率谱值，AC选加权后最强单个非零频率成分，不是所有AC求和，不是直接取原波形峰谷差，也不是必然选刷新率。按该手册双边FFT幅值的约定，可写成20*log10(sqrt(2)*weight(k)*abs(FFT(k))/(weight(0)*abs(FFT(0))))。换用单边/不同归一化的FFT，必须调整幅度约定，不能重复乘2或sqrt(2)。例如功率比1e-4对应-40dB，仅为解释数值，不是本机实测。

## 可获取性与后续限制

源码表明所用SDK提供波形及频谱API，具备接入线索，不代表已验证当前探头、驱动版本或所有模式支持，也不代表JEITA完成后不改模式就能直接读取同一缓存。辅助函数切Waveform模式并新增Measure，直接插入会改变现有采样时序，本轮不执行。

若后续做raw查看，应以明确的专项测量/另行确认的采样策略接入，验证同一次采样的数组、实际N/T、频率轴、峰值频率、频谱dB、窗口/滤波/权重/模式与仪器JEITA读数的对应关系。仅有波形未必能精确复算厂商值；需匹配处理条件。SetJEITASensitivity()同样只有定义，当前代码未调用，不能据其EyeSensitivity.txt路径假定运行时用了该权重。

## 资料

- Konica Minolta CA-410技术资料，https://www.konicaminolta.jp/instruments/media/ca410_jp_ver2.pdf ，式1-7-5/1-7-6及处理流程。
- CA-410通信规格，https://www.konicaminolta.jp/instruments/media/ca-410_communicationspecifications_jpn.pdf ，采样数指数定义；SDK参数仍须对照版本核验。

本记录为源码与公开资料核对；未进行Windows/仪器验证，未更改C#测量流程。
