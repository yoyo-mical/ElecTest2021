using System;
using System.Globalization;
using System.Text.RegularExpressions;
namespace Testplan {
    internal static class RecipeGotoRules {
        internal const string Marker="// ElecTest2026 Recipe; GotoBase=1";
        internal static bool HasMarker(string text){return (text??"").TrimStart('\uFEFF').StartsWith(Marker,StringComparison.Ordinal);}
        internal static bool HasGoto(string text){return Regex.IsMatch(text??"",@"^\s*Goto\b",RegexOptions.Multiline|RegexOptions.IgnoreCase);}
        internal static int ResolveTarget(int step,int gotoIndex){if(step<1||step>gotoIndex)throw new InvalidOperationException("Goto起始步骤必须从1开始，并指向本条Goto之前的步骤。");return step-1;}
        internal static void Validate(string text){var lines=(text??"").Replace("\r","").Split('\n');for(int i=0;i<lines.Length;i++){
            if(!Regex.IsMatch(lines[i],@"^\s*Goto\b",RegexOptions.IgnoreCase))continue;
            var parts=Regex.Split(lines[i].Trim(),@"\s+");int step,count;
            if(parts.Length!=3||!int.TryParse(parts[1],NumberStyles.None,CultureInfo.InvariantCulture,out step)||!int.TryParse(parts[2],NumberStyles.None,CultureInfo.InvariantCulture,out count)||count<0||count>3000)throw new InvalidOperationException("第"+(i+1)+"步Goto格式应为：Goto 起始步骤 重复次数（0–3000）。");
            try{ResolveTarget(step,i);}catch(InvalidOperationException e){throw new InvalidOperationException("第"+(i+1)+"步："+e.Message);}
        }}
        internal static string Import(string text,bool legacyZeroBased){text=(text??"").TrimStart('\uFEFF');if(HasMarker(text)){int end=text.IndexOf('\n');text=end<0?"":text.Substring(end+1);legacyZeroBased=false;}
            if(legacyZeroBased)text=Regex.Replace(text,@"^(\s*Goto\s+)(\d+)(?=\s)",m=>m.Groups[1].Value+(int.Parse(m.Groups[2].Value,CultureInfo.InvariantCulture)+1).ToString(CultureInfo.InvariantCulture),RegexOptions.Multiline|RegexOptions.IgnoreCase);
            Validate(text);return text;
        }
        internal static string Export(string text){Validate(text);return Marker+Environment.NewLine+(text??"");}
    }
}
