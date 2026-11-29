using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Globalization;
namespace Testplan {
    // Raw acquisition is append-only; editing only changes bounded, undoable masks.
    internal sealed class MeasurementResults {
        internal readonly List<WebMeasurementGroup> Raw=new List<WebMeasurementGroup>();
        private HashSet<int> deleted=new HashSet<int>();
        private Dictionary<int,HashSet<int>> removed=new Dictionary<int,HashSet<int>>();
        private sealed class Edit {internal HashSet<int> groups;internal Dictionary<int,HashSet<int>> points;}
        private readonly List<Edit> history=new List<Edit>();
        internal bool IsDeleted(int id){return deleted.Contains(id);}
        internal int UndoCount {get{return history.Count;}}
        private void Remember(){history.Add(new Edit{groups=new HashSet<int>(deleted),points=removed.ToDictionary(k=>k.Key,k=>new HashSet<int>(k.Value))});if(history.Count>20)history.RemoveAt(0);}
        internal List<WebMeasurementGroup> Snapshot(bool includeDeleted=false){return Raw.Where(g=>includeDeleted||!deleted.Contains(g.runId)).Select(g=>new WebMeasurementGroup{runId=g.runId,displayNumber=g.displayNumber,batch=g.batch,completed=g.completed,testKey=g.testKey,title=g.title,metric=g.metric,unit=g.unit,axisX=g.axisX,hex=g.hex,decimals=g.decimals,expectedCount=g.expectedCount,sourcePointCount=g.points.Count,deleted=deleted.Contains(g.runId),points=deleted.Contains(g.runId)?new List<WebPoint>():g.points.Where(p=>!removed.ContainsKey(g.runId)||!removed[g.runId].Contains(p.index)).Select(p=>new WebPoint{index=p.index,x=p.x,y=p.y,parameters=p.parameters}).ToList()}).ToList();}
        internal void DeleteGroups(int[] ids){if(ids==null||ids.Length==0)throw new InvalidOperationException("请选择测量组。");if(ids.Any(id=>!Raw.Any(g=>g.runId==id)))throw new InvalidOperationException("测量组不存在。");if(ids.Any(id=>Raw.Any(g=>g.runId==id&&!g.completed)))throw new InvalidOperationException("正在采集的组不能删除，请选择已结束的组。");Remember();foreach(int id in ids)deleted.Add(id);}
        internal void DeletePoints(int id,int[] ids){var g=Raw.SingleOrDefault(x=>x.runId==id);if(g==null||deleted.Contains(id)||ids==null||ids.Length==0||ids.Any(n=>!g.points.Any(p=>p.index==n)))throw new InvalidOperationException("测量点不存在。");if(!g.completed)throw new InvalidOperationException("正在采集的组不能删除测量点。");Remember();if(!removed.ContainsKey(id))removed[id]=new HashSet<int>();foreach(int n in ids)removed[id].Add(n);}
        internal void Undo(){if(history.Count==0)throw new InvalidOperationException("没有可撤销的删除。");var last=history[history.Count-1];if(Raw.Any(g=>!g.completed&&(deleted.Contains(g.runId)!=last.groups.Contains(g.runId)||!PointsEqual(g.runId,last.points))))throw new InvalidOperationException("本次撤销涉及正在采集的组，请等待该组结束。");history.RemoveAt(history.Count-1);deleted=last.groups;removed=last.points;}
        private bool PointsEqual(int id,Dictionary<int,HashSet<int>> other){HashSet<int> a,b;return (removed.TryGetValue(id,out a)?a:new HashSet<int>()).SetEquals(other.TryGetValue(id,out b)?b:new HashSet<int>());}
        private static string Cell(string value){value=value??"";if(value.Length>0&&"=+@-".IndexOf(value[0])>=0)value="'"+value;return "\""+value.Replace("\"","\"\"")+"\"";}
        internal string Csv(int? id){return ToCsv(Snapshot().Where(g=>!id.HasValue||g.runId==id.Value).ToList());}
        internal static string ToCsv(List<WebMeasurementGroup> groups){if(!groups.Any(g=>g.points.Count>0))return "";var csv=new StringBuilder();csv.AppendLine("Group,Test,Index,Code,Metric,Unit,Value,Batch");foreach(var g in groups)foreach(var p in g.points)csv.AppendLine((g.displayNumber>0?g.displayNumber:g.runId)+","+Cell(g.testKey)+","+p.index+","+Cell(p.x)+","+Cell(g.metric)+","+Cell(g.unit)+","+p.y.ToString("R",CultureInfo.InvariantCulture)+","+g.batch);return csv.ToString();}
        private static Dictionary<string,string> Parameters(WebPoint point){
            var values=new Dictionary<string,string>();
            foreach(var part in (point.parameters??"").Split(new[]{" / "},StringSplitOptions.None)){
                int i=part.IndexOf('=');
                if(i<1)continue;
                var axis=part.Substring(0,i);
                var name=axis=="Pattern 00 灰阶"?"纯色灰阶（DEC）":axis.StartsWith("Pattern ",StringComparison.Ordinal)?"背景灰阶（DEC）":axis+"（HEX）";
                values[name]=part.Substring(i+1);
            }
            return values;
        }
        internal static string BlockCsv(List<WebMeasurementGroup> groups){
            if(!groups.Any(g=>g.points.Count>0))return "";
            var columns=groups.Select(g=>g.points.SelectMany(p=>Parameters(p).Keys).Distinct().ToArray()).ToArray();
            var csv=new StringBuilder();
            csv.AppendLine(string.Join(",",groups.SelectMany((g,i)=>new[]{Cell("第 "+g.displayNumber+" 组 · "+g.testKey+" · 批次 "+g.batch)}.Concat(new string[columns[i].Length+(columns[i].Length>0?2:3)]))));
            csv.AppendLine(string.Join(",",groups.SelectMany((g,i)=>columns[i].Length>0
                ? new[]{"Index"}.Concat(columns[i].Select(Cell)).Concat(new[]{Cell(g.metric+" / "+g.unit),""})
                : new[]{"Index",Cell(g.axisX),Cell(g.metric+" / "+g.unit),""})));
            for(int index=0;index<groups.Max(g=>g.points.Count);index++){
                csv.AppendLine(string.Join(",",groups.SelectMany((g,i)=>{
                    var axes=columns[i];
                    if(index>=g.points.Count)return new string[axes.Length+(axes.Length>0?3:4)];
                    var point=g.points[index];
                    var values=Parameters(point);
                    IEnumerable<string> cells=axes.Length>0?axes.Select(axis=>Cell(values.ContainsKey(axis)?values[axis]:"")):new[]{Cell(point.x)};
                    return new[]{point.index.ToString(CultureInfo.InvariantCulture)}.Concat(cells).Concat(new[]{point.y.ToString("R",CultureInfo.InvariantCulture),""});
                })));
            }
            return csv.ToString();
        }
    }
}
