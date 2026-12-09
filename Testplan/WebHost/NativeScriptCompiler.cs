using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
namespace Testplan {
    public partial class ARMCode {
        internal static Func<string> WebResultsCsv;
        internal void WebPrepareModuleIndex(){
            codeMarkDic.Clear();string open=null;var seen=new HashSet<string>();
            for(int i=0;i<richTextBox1.Lines.Length;i++){var m=Regex.Match(richTextBox1.Lines[i].Trim(),@"^//(END)?(VGH|VGL|VCOM|CKV|CKH|EQ)$",RegexOptions.IgnoreCase);if(!m.Success)continue;var name=m.Groups[2].Value.ToUpperInvariant();var marker="//"+(m.Groups[1].Success?"END":"")+name;if(!m.Groups[1].Success){if(open!=null||!seen.Add(name))throw new InvalidOperationException("模块重复或嵌套："+name);open=name;}else{if(open!=name)throw new InvalidOperationException("模块结束标记不匹配："+name);open=null;}codeMarkDic.Add(marker,i);}if(open!=null)throw new InvalidOperationException(open+" 缺少结束标记。");
        }
        internal string WebCompileModuleTemplate(string name){
            name=(name??"").ToUpperInvariant();WebPrepareModuleIndex();
            int start,end;if(!codeMarkDic.TryGetValue("//"+name,out start)||!codeMarkDic.TryGetValue("//END"+name,out end))throw new InvalidOperationException("脚本缺少模块："+name);
            // Preserve line numbers while removing block comments, including multiline ones.
            var source=Regex.Replace(richTextBox1.Text,@"/\*[\s\S]*?\*/",m=>new string('\n',m.Value.Count(c=>c=='\n')));
            if(source.Contains("/*")||source.Contains("*/"))throw new InvalidOperationException("块注释不完整。");
            var lines=source.Split('\n');var output=new System.Text.StringBuilder();
            var parameters=new Dictionary<string,int>{{"VGH",(int)numericUpDown1.Value},{"VGL",(int)numericUpDown2.Value},{"VCOM",(int)numericUpDown3.Value},{"CKV",(int)numericUpDown4.Value},{"CKH",(int)numericUpDown5.Value},{"EQ",(int)numericUpDown6.Value}};
            for(int i=start+1;i<end;i++){
                var raw=Regex.Replace(lines[i],@"//.*$","").Trim();if(raw.Length==0)continue;
                raw=" "+Regex.Replace(raw,@"\s+"," ");
                raw=Regex.Replace(raw,@" (VGH|VGL|VCOM|CKV|CKH|EQ)\b",m=>m.Groups[1].Value.ToUpperInvariant()==name?name:"02"+parameters[m.Groups[1].Value.ToUpperInvariant()].ToString("X2"),RegexOptions.IgnoreCase);
                var hex=Regex.Replace(raw,@"\s","0").ToUpperInvariant();var check=hex.Replace(name,"0200");
                if(check.Length%2!=0||!Regex.IsMatch(check,@"\A[0-9A-F]+\z"))throw new InvalidOperationException(name+" 模块第 "+(i+1)+" 行不是完整HEX字节。");
                output.Append(hex);
            }
            if(output.Length==0)throw new InvalidOperationException(name+" 模块无有效指令。");
            if(output.Length>199988)throw new InvalidOperationException("模块脚本过长。");
            return output.ToString();
        }
        internal string WebCompileScript(string[] modules=null){
            if(richTextBox1.Text.Length>100000)throw new InvalidOperationException("脚本最多100000字符。");
            var parameters=new Dictionary<string,int>{{"VGH",(int)numericUpDown1.Value},{"VGL",(int)numericUpDown2.Value},{"VCOM",(int)numericUpDown3.Value},{"CKV",(int)numericUpDown4.Value},{"CKH",(int)numericUpDown5.Value},{"EQ",(int)numericUpDown6.Value}};
            var source=Regex.Replace(richTextBox1.Text,@"/\*[\s\S]*?\*/","");
            if(source.Contains("/*")||source.Contains("*/"))throw new InvalidOperationException("块注释不完整。");
            WebPrepareModuleIndex();
            var selected=modules==null?null:new HashSet<string>(modules,StringComparer.Ordinal);
            if(selected!=null&&(selected.Count==0||selected.Any(name=>!parameters.ContainsKey(name)||!codeMarkDic.ContainsKey("//"+name))))
                throw new InvalidOperationException("下发模块无效。");
            var output=new System.Text.StringBuilder();
            string owner=null;int line=0;
            foreach(var original in source.Split('\n')){
                line++;
                var marker=Regex.Match(original.Trim(),@"^//(END)?(VGH|VGL|VCOM|CKV|CKH|EQ)$",RegexOptions.IgnoreCase);
                if(marker.Success)owner=marker.Groups[1].Success?null:marker.Groups[2].Value.ToUpperInvariant();
                var raw=Regex.Replace(original,@"//.*$","").Trim();
                if(raw.Length==0)continue;
                if(selected!=null){
                    if(owner==null)throw new InvalidOperationException("脚本包含模块外指令，需整组下发。");
                    if(!selected.Contains(owner))continue;
                }
                raw=" "+Regex.Replace(raw,@"\s+"," ");
                raw=Regex.Replace(raw,@" (VGH|VGL|VCOM|CKV|CKH|EQ)\b",m=>{
                    var name=m.Groups[1].Value.ToUpperInvariant();
                    if(selected!=null&&!selected.Contains(name))throw new InvalidOperationException("下发模块引用了未选择的参数："+name);
                    return "02"+parameters[name].ToString("X2");
                },RegexOptions.IgnoreCase);
                var hex=Regex.Replace(raw,@"\s","0").ToUpperInvariant();
                if(hex.Length%2!=0||!Regex.IsMatch(hex,@"\A[0-9A-F]+\z"))throw new InvalidOperationException("第 "+line+" 行不是完整HEX字节。");
                output.Append(hex);
            }
            if(output.Length==0)throw new InvalidOperationException("脚本无有效指令。");
            if(output.Length>199988)throw new InvalidOperationException("脚本过长。");
            return "AA01"+output+"0F001248";
        }
        internal void WebDownloadResolved(string script){
            if(script.Length>100000)throw new InvalidOperationException("脚本最多100000字符。");
            var output=new System.Text.StringBuilder();
            foreach(var line in script.Split('\n')){
                var text=line.Trim();
                if(text.Length==0)continue;
                if(!Regex.IsMatch(text,@"\A[0-9A-Fa-f]+(?: [0-9A-Fa-f]+)*\z"))
                    throw new InvalidOperationException("下发指令包含无效的 HEX 值。");
                var hex="0"+text.Replace(' ','0');
                if(hex.Length%2!=0)throw new InvalidOperationException("下发指令不是完整 HEX 字节。");
                output.Append(hex);
            }
            if(output.Length==0||output.Length>199988)throw new InvalidOperationException("下发脚本为空或过长。");
            UART.WebWriteBytes(SerialPayload.Parse("AA01"+output+"0F001248","HEX","none"));
        }
        internal void WebDownloadLatest(string[] modules=null){var frame=WebCompileScript(modules);UART.WebWriteBytes(SerialPayload.Parse(frame,"HEX","none"));}
        internal static string WebFormatScript(string text){
            var cleaned=Regex.Replace(text,@"/\*[\s\S]*?(?:\*/|$)|//[^\r\n]*|[^/\r\n]+|/(?![/*])",match=>{
                var segment=match.Value;
                if(segment.StartsWith("//",StringComparison.Ordinal)||segment.StartsWith("/*",StringComparison.Ordinal))return segment;
                segment=Regex.Replace(segment,@"[０-９Ａ-Ｆａ-ｆＸｘ]",m=>((char)(m.Value[0]-0xFEE0)).ToString());
                segment=Regex.Replace(segment,@"\{\{[a-z][\w]*\}\}|[""'“”‘’＂＇,，、;；{}｛｝\[\]［］()（）]",m=>m.Value.StartsWith("{{")?m.Value:" ",RegexOptions.IgnoreCase);
                segment=Regex.Replace(segment,@"\b0x(?=[0-9a-f]+(?=\s|$))","",RegexOptions.IgnoreCase);
                return Regex.Replace(segment,@"[^\S\r\n]+"," ");
            });
            return string.Join("\n",cleaned.Split('\n').Select(line=>line.Trim()).Where(line=>line.Length>0));
        }
        internal void WebFormatOnly(){richTextBox1.Text=WebFormatScript(richTextBox1.Text);}
        internal void WebCommentProtected(){int a=richTextBox1.SelectionStart,b=a+richTextBox1.SelectionLength;string text=richTextBox1.Text;int start=text.LastIndexOf('\n',Math.Max(0,a-1))+1,end=text.IndexOf('\n',Math.Min(text.Length,b));if(end<0)end=text.Length;var lines=text.Substring(start,end-start).Split('\n');Func<string,bool> marker=l=>Regex.IsMatch(l.Trim(),@"^//(END)?(VGH|VGL|VCOM|CKV|CKH|EQ)$",RegexOptions.IgnoreCase);var eligible=lines.Where(l=>l.Trim().Length>0&&!marker(l)).ToArray();bool remove=eligible.Length>0&&eligible.All(l=>l.TrimStart().StartsWith("//"));var replacement=string.Join("\n",lines.Select(l=>l.Trim().Length==0||marker(l)?l:remove?Regex.Replace(l,@"^(\s*)//","$1"):"//"+l));richTextBox1.Select(start,end-start);richTextBox1.SelectedText=replacement;}
    }
}
