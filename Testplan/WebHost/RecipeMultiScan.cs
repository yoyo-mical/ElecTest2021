using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.IO;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using System.Text.RegularExpressions;

namespace Testplan {
    public partial class Control {
        internal ARMCode WebScanScript;
        internal Func<bool> WebScanMeterConnected;
        internal int WebScanPoint;
        internal static string WebScanParameters;

        private void RunScopedScan() {
            int delay;
            if(arrstr.Length!=4 || !int.TryParse(arrstr[1],out delay) || delay<0 || delay>1000000 ||
               !new[]{"Lv","Flicker","-"}.Contains(arrstr[2]))
                throw new InvalidOperationException("模块扫描格式无效。");
            bool applyBest;
            var frames=ScopedScanCompiler.Prepare(arrstr[3],arrstr[2],out applyBest);
            if(arrstr[2]=="-"){
                if(!UART.sp.IsOpen)throw new InvalidOperationException("请先连接串口。");
                foreach(var frame in frames[0].Data)UART.WebWriteBytes(frame);
                if(delay>0)TimeDelay((uint)delay);
                return;
            }
            RunScanFrames(frames,delay,arrstr[2],applyBest);
        }

        private void RunMultiScan() {
            int delay;
            if((arrstr.Length<6||arrstr.Length>7) || !int.TryParse(arrstr[1],out delay) || delay<0 || delay>1000000 ||
               !new[]{"Lv","Flicker"}.Contains(arrstr[2]))
                throw new InvalidOperationException("多参数扫描格式无效。");
            string metric=arrstr[2], pattern=arrstr[3];
            var axes=arrstr[4].Split(',');
            var allowed=new[]{"VGH","VGL","VCOM","CKV","CKH","EQ","GRAY"};
            if(axes.Length!=axes.Distinct().Count() || axes.Any(a=>!allowed.Contains(a)) ||
               (axes.Contains("GRAY") ? !new[]{"00","01","07"}.Contains(pattern) : pattern!="-"))
                throw new InvalidOperationException("扫描参数或图案无效。");
            var values=arrstr[5].Split(';');
            if(values.Length>4096 || values.Any(v=>v.Length!=axes.Length*2 || !Regex.IsMatch(v,@"\A[0-9A-Fa-f]+\z")))
                throw new InvalidOperationException("测点值无效，最多4096点。");
            var modules=axes.Where(a=>a!="GRAY").ToArray();
            var compile=modules.Length==0?null:WebScanScript.WebPrepareCombinedScan(modules);
            var frames=values.Select(row=>{
                var codes=axes.Select((axis,index)=>new {axis,code=row.Substring(index*2,2).ToUpperInvariant()})
                    .ToDictionary(v=>v.axis,v=>v.code);
                string gray;
                var data=new List<byte[]>();
                if(compile!=null)data.Add(compile(codes));
                if(codes.TryGetValue("GRAY",out gray))data.Add(ScopedScanCompiler.PatternFrame(pattern,gray));
                var parameters=string.Join(" / ",axes.Select(axis=>axis=="GRAY"
                    ? "Pattern "+pattern+" 灰阶="+Convert.ToInt32(codes[axis],16)
                    : axis+"="+codes[axis]));
                return new ScanFrame {Data=data,Parameters=parameters};
            }).ToArray();
            RunScanFrames(frames,delay,metric);
        }

        private void RunScanFrames(ScanFrame[] frames,int delay,string metric,bool applyBest=false) {
            if(WebScanMeterConnected==null||!WebScanMeterConnected()||!UART.sp.IsOpen)
                throw new InvalidOperationException("请先连接串口和色度分析仪。");
            DataChart.CurrentTest="MultiScan "+metric;
            DataChart.ExpectedCount=frames.Length;
            DataChart.fs.intEdit(0);
            ScanFrame best=null;
            double bestValue=double.PositiveInfinity;
            try {
                for(int i=0;i<frames.Length;i++){
                    if(!WebCheckpoint())return;
                    WebScanPoint=i+1;
                    foreach(var frame in frames[i].Data)UART.WebWriteBytes(frame);
                    if(delay>0)TimeDelay((uint)delay);
                    if(!WebCheckpoint())return;
                    CA410.Measurement();
                    if(!CA410.webMeasurementAvailable)throw new InvalidOperationException("未取得有效的测量结果。");
                    double value=metric=="Lv"?CA410.Lv:CA410.FMAcheck=="true"?CA410.FMA:CA410.JEITA;
                    if(applyBest&&!double.IsNaN(value)&&!double.IsInfinity(value)&&value<bestValue) {
                        best=frames[i];
                        bestValue=value;
                    }
                    WebScanParameters=frames[i].Parameters;
                    DataChart.fs.intstrstrEdit(0,(i+1).ToString(CultureInfo.InvariantCulture),value.ToString("R",CultureInfo.CurrentCulture));
                }
                if(applyBest&&WebCheckpoint()) {
                    if(best==null)throw new InvalidOperationException("没有有效的 Flicker 测点，未下发最佳测点指令。");
                    foreach(var frame in best.Data)UART.WebWriteBytes(frame);
                }
            } finally {WebScanPoint=0;WebScanParameters=null;}
        }
    }

    internal sealed class ScanFrame {
        internal List<byte[]> Data;
        internal string Parameters;
    }

    internal static class ScopedScanCompiler {
        [DataContract]
        private sealed class ScopedScan {
            [DataMember(Name="labels")] public string[] labels;
            [DataMember(Name="template")] public string[] template;
            [DataMember(Name="values")] public string[] values;
            [DataMember(Name="gray")] public string gray;
            [DataMember(Name="applyBest")] public bool applyBest;
        }

        internal static ScanFrame[] Prepare(string payload,string metric,out bool applyBest) {
            if(payload.Length>360000)throw new InvalidOperationException("模块扫描内容过长。");
            ScopedScan scan;
            using(var stream=new MemoryStream(Convert.FromBase64String(payload)))
                scan=(ScopedScan)new DataContractJsonSerializer(typeof(ScopedScan)).ReadObject(stream);
            if(scan==null || scan.labels==null || scan.template==null || scan.values==null ||
               !new[]{"-","00","01","07"}.Contains(scan.gray) || scan.labels.Length>128 ||
               scan.labels.Any(string.IsNullOrWhiteSpace) || scan.labels.Distinct().Count()!=scan.labels.Length ||
               scan.values.Length<1 || scan.values.Length>4096)
                throw new InvalidOperationException("模块扫描内容无效。");
            bool gray=scan.gray!="-";
            applyBest=scan.applyBest;
            if(applyBest&&(metric!="Flicker"||scan.template.Length==0||
               !scan.labels.Any(label=>label.StartsWith("VCOM/",StringComparison.OrdinalIgnoreCase))))
                throw new InvalidOperationException("只有包含 Vcom 的 Flicker 扫描支持下发最佳测点。");
            int columns=scan.labels.Length+(gray?1:0);
            if(scan.values.Any(row=>row==null||row.Length!=columns*2||!Regex.IsMatch(row,@"\A[0-9A-F]*\z")) ||
               scan.template.Any(line=>line==null||!Regex.IsMatch(line,@"\A(?:[0-9A-Fa-f ]|@[0-9]{1,3}@)+\z")) ||
               scan.template.Sum(line=>line.Length)>8192 || (scan.template.Length==0&&!gray))
                throw new InvalidOperationException("模块指令或测点值无效。");
            if(metric=="-"&&(scan.values.Length!=1||gray))
                throw new InvalidOperationException("下发 Code 只支持一组值。");
            return scan.values.Select(row=>{
                var data=new List<byte[]>();
                if(scan.template.Length>0){
                    var hex=string.Concat(scan.template.Select(line=>{
                        var instruction=Regex.Replace(line,@"@([0-9]{1,3})@",match=>{
                            int index=int.Parse(match.Groups[1].Value,CultureInfo.InvariantCulture);
                            if(index>=scan.labels.Length)throw new InvalidOperationException("模块参数引用无效。");
                            return row.Substring(index*2,2);
                        });
                        return "0"+instruction.Replace(' ','0');
                    }));
                    if(hex.Length==0||hex.Length>2048||hex.Length%4!=0)
                        throw new InvalidOperationException("模块指令必须是完整的16位字，最多512字。");
                    data.Add(SerialPayload.Parse("AA01"+hex+"0F001248","HEX","none"));
                }
                if(gray)data.Add(PatternFrame(scan.gray,row.Substring(row.Length-2)));
                var parameters=string.Join(" / ",scan.labels.Select((label,i)=>label+"="+row.Substring(i*2,2)));
                if(gray)parameters+=(parameters.Length==0?"":" / ")+"灰阶="+Convert.ToInt32(row.Substring(row.Length-2),16);
                return new ScanFrame {Data=data,Parameters=parameters};
            }).ToArray();
        }

        internal static byte[] PatternFrame(string pattern,string gray) {
            string channels=pattern=="00"?"00"+gray+"00"+gray+"00"+gray:"00"+gray;
            return SerialPayload.Parse("AA0200"+pattern+channels+"0F001248","HEX","none");
        }

    }

    public partial class ARMCode {
        internal Func<Dictionary<string,string>,byte[]> WebPrepareCombinedScan(string[] names){
            WebPrepareModuleIndex();
            foreach(var name in names)
                if(!codeMarkDic.ContainsKey("//"+name)||!codeMarkDic.ContainsKey("//END"+name))
                    throw new InvalidOperationException("脚本缺少模块："+name);
            var source=Regex.Replace(richTextBox1.Text,@"/\*[\s\S]*?\*/",m=>new string('\n',m.Value.Count(c=>c=='\n')));
            if(source.Contains("/*")||source.Contains("*/"))throw new InvalidOperationException("块注释不完整。");
            var lines=source.Split('\n');
            var template=new List<string>();
            foreach(var name in names.OrderBy(n=>codeMarkDic["//"+n])){
                int before=template.Count;
                for(int i=codeMarkDic["//"+name]+1;i<codeMarkDic["//END"+name];i++){
                    string line=Regex.Replace(lines[i],@"//.*$","").Trim();
                    if(line.Length>0)template.Add(" "+Regex.Replace(line,@"\s+"," "));
                }
                if(!template.Skip(before).Any(line=>Regex.IsMatch(line,@" "+name+@"\b",RegexOptions.IgnoreCase)))
                    throw new InvalidOperationException("模块缺少可替换参数："+name);
            }
            return codes=>{
                string body=string.Concat(template.Select(line=>Regex.Replace(Regex.Replace(line,@" (VGH|VGL|VCOM|CKV|CKH|EQ)\b",m=>{
                    string value;
                    if(!codes.TryGetValue(m.Groups[1].Value.ToUpperInvariant(),out value))
                        throw new InvalidOperationException("模块引用未扫描的参数："+m.Groups[1].Value);
                    return "02"+value;
                },RegexOptions.IgnoreCase),@"\s","0")));
                if(body.Length>2048 || body.Length%4!=0)
                    throw new InvalidOperationException("联合下载内容必须是完整的16位字，最多512字。");
                return SerialPayload.Parse("AA01"+body+"0F001248","HEX","none");
            };
        }
    }
}
