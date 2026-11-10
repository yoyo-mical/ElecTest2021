# RGB 与 Gray 独立取值及真实串口路径

按用户确认的行为，RGB与Gray保留各自的输入值。RGB应用读取三个RGB数值；Gray应用只读取Gray，将它展开成三个相同的通道值交给原patterncode，再由原CodeSend和UART.HexSend执行SerialPort.Write。Gray不再写回RGB输入框，下一次RGB应用会重新读取原RGB三个值。

示例固定为纯色图案00，RGB输入128/0/0，Gray输入255：

| 应用操作 | 输出R/G/B | 串口HEX字节 |
|---|---|---|
| RGB | 128 / 0 / 0 | AA 02 00 00 00 80 00 00 00 00 0F 00 12 48 |
| Gray | 255 / 255 / 255 | AA 02 00 00 00 FF 00 FF 00 FF 0F 00 12 48 |
| RGB | 128 / 0 / 0 | AA 02 00 00 00 80 00 00 00 00 0F 00 12 48 |

三个操作后，两组输入始终为RGB=128/0/0、Gray=255。两者沿用原串口、图案号及协议格式；没有新增固件命令或修改发送/采样延时。

同时修正选图时的来源：即使没有鼠标悬停，点击图案或通过桥接选择图案也直接从sender取得PictureBox，解析其Tag；不使用上一次悬停对象。

验证命令：

```bash
source /workspace/.elec-env/activate.sh
python3 tests/check-invariants.py
python3 tests/check-web-backend.py --pattern-wire
ELEC_OBFUSCAR=/path/to/Obfuscar.Console.exe python3 tests/check-web-backend.py --pattern-wire
```

测试只在临时测试进程中打开操作系统PTY虚拟串口，用实际的C#处理方法及SerialPort.Write发送，在另一端接收原始字节，严格比对初始图案包及上述三个完整数据包，拒绝多余字节；同时检查两组输入不变。授权仍用临时测试密钥，生产公钥不改；无物理设备、没有SDK测量调用。普通回归不传--pattern-wire时不会打开虚拟串口。

真实原厂SDK编译亦通过，但Linux上的虚拟串口验证不等于Windows驱动/FPGA实测。公开网页仍是模拟发送。按用户确定的流程，本次只更新相关源码并验证，不重新分发桌面包；以前下载的EXE不会自动获得此修改。
