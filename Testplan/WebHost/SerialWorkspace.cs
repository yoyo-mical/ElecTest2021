using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
namespace Testplan {
    internal static class SerialPayload {
        internal static byte[] Parse(string text,string mode,string ending){
            if(string.IsNullOrWhiteSpace(text))throw new InvalidOperationException("请输入发送内容。");
            if(text.Length>100000)throw new InvalidOperationException("发送内容过长。");
            if(mode=="HEX"){
                var result=new List<byte>();
                foreach(var part in Regex.Split(text.Trim(),@"[\s,;]+")){
                    var token=part;if(token.StartsWith("0x",StringComparison.OrdinalIgnoreCase)){if(token.Length!=4)throw new InvalidOperationException("0x 后需要两位 HEX。");token=token.Substring(2);}
                    if(token.Length%2!=0||!Regex.IsMatch(token,@"\A[0-9a-fA-F]+\z"))throw new InvalidOperationException("HEX 每字节需要两位，整条指令未发送。");
                    for(int i=0;i<token.Length;i+=2)result.Add(byte.Parse(token.Substring(i,2),NumberStyles.HexNumber,CultureInfo.InvariantCulture));
                }
                return result.ToArray();
            }
            if(mode!="ASCII")throw new InvalidOperationException("未知发送格式。");
            if(text.Any(c=>c>127))throw new InvalidOperationException("文本发送仅接受 ASCII 字符。");
            string suffix;switch(ending??"none"){case "none":suffix="";break;case "cr":suffix="\r";break;case "lf":suffix="\n";break;case "crlf":suffix="\r\n";break;default:throw new InvalidOperationException("未知文本结尾。");}
            return Encoding.ASCII.GetBytes(text+suffix);
        }
    }
    public partial class UART {
        private readonly BootInfoCapture webBootInfo=new BootInfoCapture();
        internal void WebBootConnect(string port){webBootInfo.Connect(port);}
        internal void WebBootDisconnect(){webBootInfo.Disconnect();}
        private readonly object webRxLock=new object();
        private readonly List<byte> webRx=new List<byte>();
        private long webRxTotal;
        private const int WebRxLimit=65536;
        internal void WebReceive(byte[] bytes){WebReceive(bytes,webBootInfo.Generation);}
        internal void WebReceive(byte[] bytes,int bootGeneration){webBootInfo.Enqueue(bytes,bootGeneration);WebJournal("RX",bytes);lock(webRxLock){webRxTotal+=bytes.Length;if(bytes.Length>=WebRxLimit){webRx.Clear();webRx.AddRange(bytes.Skip(bytes.Length-WebRxLimit));}else{int excess=webRx.Count+bytes.Length-WebRxLimit;if(excess>0)webRx.RemoveRange(0,excess);webRx.AddRange(bytes);}}}
        internal void WebReadRx(WebState state){state.bootInfo=webBootInfo.Snapshot();lock(webRxLock){state.serialJournal=WebJournalForUi();state.serialRxHex=BitConverter.ToString(webRx.ToArray()).Replace('-',' ');state.serialRxTotal=webRxTotal;state.serialRxDropped=webRxTotal-webRx.Count;}}
        internal void WebClearRx(){lock(webRxLock){webRx.Clear();webRxTotal=0;}tbxRecvData.Clear();RecvDataTextL="";}
        internal void WebReadDeviceInfo(){
            if(!sp.IsOpen)throw new InvalidOperationException("请先连接串口。");
            var payload=new byte[]{0xAA,0x03,0x0F,0x00,0x12,0x48};
            WebWriteBytes(payload);
            cntSend+=payload.Length;
        }
        internal void WebSend(WebArguments args){
            var fields=args.fields??new Dictionary<string,string>();string text,mode,ending;
            fields.TryGetValue("serial.send",out text);fields.TryGetValue("serial.sendMode",out mode);fields.TryGetValue("serial.ending",out ending);
            var payload=SerialPayload.Parse(text??tbxSendData.Text,mode??"HEX",ending??"none");
            if(!sp.IsOpen)throw new InvalidOperationException("串口未连接，未发送。");
            // Manual send format never changes UART.isHex used by the original recipe/ARM paths.
            WebWriteBytes(payload);cntSend+=payload.Length;
        }
    }
}
