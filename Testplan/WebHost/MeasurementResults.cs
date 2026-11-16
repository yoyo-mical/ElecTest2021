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
        internal List<WebMeasurementGroup> Snapshot(bool includeDeleted=false){return Raw.Where(g=>includeDeleted||!deleted.Contains(g.runId)).Select(g=>new WebMeasurementGroup{runId=g.runId,testKey=g.testKey,title=g.title,metric=g.metric,unit=g.unit,axisX=g.axisX,hex=g.hex,decimals=g.decimals,expectedCount=g.expectedCount,sourcePointCount=g.points.Count,deleted=deleted.Contains(g.runId),points=deleted.Contains(g.runId)?new List<WebPoint>():g.points.Where(p=>!removed.ContainsKey(g.runId)||!removed[g.runId].Contains(p.index)).Select(p=>new WebPoint{index=p.index,x=p.x,y=p.y}).ToList()}).ToList();}
        internal void DeleteGroups(int[] ids){if(ids==null||ids.Length==0)throw new InvalidOperationException("请选择测量组。");if(ids.Any(id=>!Raw.Any(g=>g.runId==id)))throw new InvalidOperationException("测量组不存在。");Remember();foreach(int id in ids)deleted.Add(id);}
        internal void DeletePoints(int id,int[] ids){var g=Raw.SingleOrDefault(x=>x.runId==id);if(g==null||deleted.Contains(id)||ids==null||ids.Length==0||ids.Any(n=>!g.points.Any(p=>p.index==n)))throw new InvalidOperationException("测量点不存在。");Remember();if(!removed.ContainsKey(id))removed[id]=new HashSet<int>();foreach(int n in ids)removed[id].Add(n);}
        internal void Undo(){if(history.Count==0)throw new InvalidOperationException("没有可撤销的删除。");var last=history[history.Count-1];history.RemoveAt(history.Count-1);deleted=last.groups;removed=last.points;}
        private static string Cell(string value){value=value??"";if(value.Length>0&&"=+@-".IndexOf(value[0])>=0)value="'"+value;return "\""+value.Replace("\"","\"\"")+"\"";}
        internal string Csv(int? id){var groups=Snapshot();if(id.HasValue)groups=groups.Where(g=>g.runId==id.Value).ToList();if(groups.Count==0||!groups.Any(g=>g.points.Count>0))return "";var csv=new StringBuilder();csv.AppendLine("Group,Test,Index,Code,Metric,Unit,Value");foreach(var g in groups)foreach(var p in g.points)csv.AppendLine(g.runId+","+Cell(g.testKey)+","+p.index+","+Cell(p.x)+","+Cell(g.metric)+","+Cell(g.unit)+","+p.y.ToString("R",CultureInfo.InvariantCulture));return csv.ToString();}
    }
}
