using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;
namespace Testplan {
    public partial class UART {
        private static readonly object journalLock=new object();
        private static readonly Queue<WebSerialEntry> journal=new Queue<WebSerialEntry>();
        private static int journalBytes;
        private static long journalId;
        internal static bool WebJournalSummary;
        internal static string WebJournalMode="detail";
        internal static void WebJournal(string kind,byte[] bytes,string message=""){
            if(WebJournalMode=="off")return;bytes=bytes??new byte[0];var retained=WebJournalSummary||WebJournalMode=="summary"?new byte[0]:bytes.Take(4096).ToArray();
            lock(journalLock){while(journal.Count>0&&(journal.Count>=1000||journalBytes+retained.Length>1048576))journalBytes-=journal.Dequeue().bytes.Length;journal.Enqueue(new WebSerialEntry{id=++journalId,kind=kind,total=bytes.Length,bytes=retained.Select(b=>(int)b).ToArray(),message=message});journalBytes+=retained.Length;}
        }
        internal static List<WebSerialEntry> WebJournalSnapshot(){lock(journalLock)return journal.ToList();}
        internal static List<WebSerialEntry> WebJournalForUi(){var snapshot=WebJournalSnapshot();int budget=65536;var output=new List<WebSerialEntry>();foreach(var e in snapshot.Skip(Math.Max(0,snapshot.Count-100))){var data=e.bytes.Length<=budget?e.bytes:new int[0];budget-=data.Length;output.Add(new WebSerialEntry{id=e.id,kind=e.kind,total=e.total,bytes=data,message=e.message});}return output;}
        internal static string WebJournalCsv(){var csv=new StringBuilder("ID,Direction,Bytes,RetainedHEX\r\n");foreach(var e in WebJournalSnapshot())csv.AppendLine(e.id+","+e.kind+","+e.total+",\""+BitConverter.ToString(e.bytes.Select(b=>(byte)b).ToArray()).Replace('-',' ')+"\"");return csv.ToString();}
        internal static void WebWriteBytes(byte[] payload){if(!sp.IsOpen)throw new InvalidOperationException("串口未连接，未发送。");try{sp.Write(payload,0,payload.Length);WebJournal("TX",payload);}catch(Exception e){WebJournal("ERROR",new byte[0],e.Message);throw;}}
    }
}
