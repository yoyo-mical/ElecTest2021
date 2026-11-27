using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.RegularExpressions;

namespace Testplan {
    public partial class Control {
        internal ARMCode WebScanScript;
        internal Func<bool> WebScanMeterConnected;
        internal int WebScanPoint;
        internal static string WebScanParameters;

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
            if(WebScanMeterConnected==null||!WebScanMeterConnected()||!UART.sp.IsOpen)
                throw new InvalidOperationException("请先连接串口和色度分析仪。");
            var frames=values.Select(row=>{
                var codes=axes.Select((axis,index)=>new {axis,code=row.Substring(index*2,2).ToUpperInvariant()})
                    .ToDictionary(v=>v.axis,v=>v.code);
                string gray;
                var data=new List<byte[]>();
                if(compile!=null)data.Add(compile(codes));
                if(codes.TryGetValue("GRAY",out gray)){
                    string channels=pattern=="00"?"00"+gray+"00"+gray+"00"+gray:"00"+gray;
                    data.Add(SerialPayload.Parse("AA0200"+pattern+channels+"0F001248","HEX","none"));
                }
                var parameters=string.Join(" / ",axes.Select(axis=>axis=="GRAY"
                    ? "Pattern "+pattern+" 灰阶="+Convert.ToInt32(codes[axis],16)
                    : axis+"="+codes[axis]));
                return new {data,parameters};
            }).ToArray();
            DataChart.CurrentTest="MultiScan "+metric;
            DataChart.ExpectedCount=frames.Length;
            DataChart.fs.intEdit(0);
            try {
                for(int i=0;i<frames.Length;i++){
                    if(!WebCheckpoint())break;
                    WebScanPoint=i+1;
                    foreach(var frame in frames[i].data)UART.WebWriteBytes(frame);
                    if(delay>0)TimeDelay((uint)delay);
                    if(!WebCheckpoint())break;
                    CA410.Measurement();
                    if(!CA410.webMeasurementAvailable)throw new InvalidOperationException("未取得有效的测量结果。");
                    double value=metric=="Lv"?CA410.Lv:CA410.FMAcheck=="true"?CA410.FMA:CA410.JEITA;
                    WebScanParameters=frames[i].parameters;
                    DataChart.fs.intstrstrEdit(0,(i+1).ToString(CultureInfo.InvariantCulture),value.ToString("R",CultureInfo.CurrentCulture));
                }
            } finally {WebScanPoint=0;WebScanParameters=null;}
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
