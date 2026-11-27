using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Runtime.Serialization;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;

namespace Testplan {
    [DataContract] internal sealed class WebBootInfo {
        [DataMember] public long revision,droppedBytes,configReads;
        [DataMember] public int session,bootCount;
        [DataMember] public bool connected,captured,bootStartSeen,ready,incomplete;
        [DataMember] public string port="",receivedUtc="";
        [DataMember] public Dictionary<string,string> fields=new Dictionary<string,string>();
        internal WebBootInfo Copy(){return new WebBootInfo{revision=revision,droppedBytes=droppedBytes,configReads=configReads,session=session,bootCount=bootCount,connected=connected,captured=captured,bootStartSeen=bootStartSeen,ready=ready,incomplete=incomplete,port=port,receivedUtc=receivedUtc,fields=new Dictionary<string,string>(fields)};}
    }

    // Incremental line parser. No device IO, UI access, timeout polling or replay of the RX window.
    internal sealed class BootInfoParser {
        internal const int MaxLine=4096;
        private readonly Decoder decoder=new UTF8Encoding(false,false).GetDecoder();
        private readonly StringBuilder line=new StringBuilder();
        private bool discardLine;
        private WebBootInfo info=new WebBootInfo();
        private static readonly TimeSpan MatchLimit=TimeSpan.FromMilliseconds(30);
        private static Regex Pattern(string text){return new Regex(text,RegexOptions.IgnoreCase|RegexOptions.CultureInvariant,MatchLimit);}
        private static readonly Regex Start=Pattern(@"\bEnter\s*:\s*Board_Init\s*\(\s*\)");
        private static readonly Regex Identity=Pattern(@"\b(Project|IC)\s*:\s*([A-Z0-9_.+\-]{1,128})(?=\s|$)");
        private static readonly Regex Firmware=Pattern(@"\bCODE\s+VERSION\s*:\s*([A-Z0-9_.+\-]{1,128})(?=\s|$)");
        private static readonly Regex Config=Pattern(@"^\s*\*\*##[A-Z0-9_.+\-]{1,128}\$([A-Z0-9_.+\-]{1,128})\$([A-Z0-9_.+\-]{1,128})\$([A-Z0-9_.+\-]{1,128})\$");
        private static readonly Regex Clock=Pattern(@"\bSystemCoreClock\s*=\s*(\d{1,12})\s*Hz\b");
        private static readonly Regex Gpu=Pattern(@"(?:\*#\*#|^)\s*ver\s+(0x[0-9A-F]{1,16})\b");
        private static readonly Regex TestMode=Pattern(@"(?:TEST\s+MODE\s*=|TEST\s+MODE\s+is)\s*([A-Z0-9_.+\-]{1,80})");
        private static readonly Regex PixelClock=Pattern(@"\bPCLK\s*=\s*(\d{1,12})(?![\w.])");
        private static readonly Regex Timing=Pattern(@"\b(HACT|VACT|HSW|VSW|HFP|VFP|HBP|VBP)\s*=\s*(?:0x([0-9A-F]{1,8})|(\d{1,8}))(?![\w.])(?:\s*\((\d{1,10})\))?(?![\w.(])");
        private static readonly Regex Refresh=Pattern(@"\bCurrent\s+fp\s*=\s*(\d{1,4}(?:\.\d{1,6})?)\s*Hz\b");
        private static readonly Regex Vcom=Pattern(@"\bRead\s+VCOMS?\s*=\s*(0x[0-9A-F]{1,8})\b");
        private static readonly Regex Voltage=Pattern(@"\bVCOM\s+voltage\s*=\s*([+\-]?\d{1,4}(?:\.\d{1,8})?)\s*V\b");
        private static readonly Regex Trim=Pattern(@"\bRead\s+VCOM_FLAG\s+trim_times\s+is\s+(\d{1,8})(?![\w.])");
        private static readonly Regex Otp=Pattern(@"\bOTP_TIMES\s+is\s+(\d{1,8})(?![\w.])");
        private static readonly Regex Pwm=Pattern(@"\bPWM_DUTY\s*=\s*(\d{1,10})(?![\w.])");
        private static readonly Regex Ready=Pattern(@"\*#\*#\s*SYSTEM\s+OK\s*#\*#\*");
        private static readonly string[] TimingKeys={"pclk","hact","vact","hsw","vsw","hfp","vfp","hbp","vbp","refreshReported"};
        internal long Revision {get{return info.revision;}}
        internal void MarkIncomplete(){info.incomplete=true;info.revision++;line.Clear();decoder.Reset();discardLine=true;}
        internal WebBootInfo Snapshot(){return info.Copy();}
        internal void Feed(byte[] bytes){
            var chars=new char[Encoding.UTF8.GetMaxCharCount(bytes.Length)];int count=decoder.GetChars(bytes,0,bytes.Length,chars,0,false);
            for(int i=0;i<count;i++){
                char c=chars[i];if(c=='\0')continue;
                if(c=='\r'||c=='\n'){
                    if(line.Length>0&&(!discardLine||Start.IsMatch(line.ToString())))Process(line.ToString());
                    line.Clear();discardLine=false;continue;
                }
                if(discardLine){if(line.Length>=MaxLine)line.Remove(0,MaxLine/2);line.Append(c);continue;}
                if(line.Length>=MaxLine){line.Clear();discardLine=true;info.incomplete=true;info.revision++;continue;}
                line.Append(c);
            }
        }
        private void Set(string key,string value){info.fields[key]=value;info.captured=true;info.receivedUtc=DateTime.UtcNow.ToString("o",CultureInfo.InvariantCulture);info.revision++;}
        private void NewBoot(bool explicitStart){int count=info.bootCount+(explicitStart?1:0);long revision=info.revision;info=new WebBootInfo{bootCount=count,bootStartSeen=explicitStart,configReads=info.configReads,revision=revision+1};}
        private void Process(string text){
            // Most test replies are not metadata: a bounded line, one pass, no full-log scan.
            if(Start.IsMatch(text)){NewBoot(true);return;}
            var config=Config.Match(text);
            if(config.Success){
                Set("project",config.Groups[1].Value);
                Set("ic",config.Groups[2].Value);
                Set("fw",config.Groups[3].Value);
                info.configReads++;
                return;
            }
            var identities=new Dictionary<string,string>();
            var firmware=Firmware.Match(text);if(firmware.Success)identities["fw"]=firmware.Groups[1].Value;
            foreach(Match identity in Identity.Matches(text))identities[identity.Groups[1].Value.Equals("IC",StringComparison.OrdinalIgnoreCase)?"ic":"project"]=identity.Groups[2].Value;
            if(identities.Any(pair=>info.fields.ContainsKey(pair.Key)&&info.fields[pair.Key]!=pair.Value))NewBoot(false);
            foreach(var pair in identities)Set(pair.Key,pair.Value);
            Match m;
            if((m=Clock.Match(text)).Success)Set("mcuHz",m.Groups[1].Value);
            if((m=Gpu.Match(text.Trim())).Success)Set("gpuVersion",m.Groups[1].Value);
            if((m=TestMode.Match(text)).Success)Set("testMode",m.Groups[1].Value.TrimEnd('.'));
            if(Regex.IsMatch(text,@"^\s*SD\s+Card\s+TEST_MODE\s*$",RegexOptions.IgnoreCase))Set("runMode","SD Card TEST_MODE");
            else if(Regex.IsMatch(text,@"\*#\*#\s*PG\s+mode\s*#\*#\*",RegexOptions.IgnoreCase))Set("runMode","PG mode");
            if(text.IndexOf("UPDATE TIMMING",StringComparison.OrdinalIgnoreCase)>=0||text.IndexOf("UPDATE TIMING",StringComparison.OrdinalIgnoreCase)>=0||text.IndexOf("UPDATE frame",StringComparison.OrdinalIgnoreCase)>=0){
                foreach(string key in TimingKeys)info.fields.Remove(key);info.revision++;
            }
            if((m=PixelClock.Match(text)).Success)Set("pclk",m.Groups[1].Value);
            foreach(Match timing in Timing.Matches(text)){
                long number;if(!long.TryParse(timing.Groups[2].Success?timing.Groups[2].Value:timing.Groups[3].Value,timing.Groups[2].Success?NumberStyles.HexNumber:NumberStyles.None,CultureInfo.InvariantCulture,out number)||number>1000000){info.incomplete=true;info.revision++;continue;}
                long printed;if(timing.Groups[4].Success&&(!long.TryParse(timing.Groups[4].Value,out printed)||printed!=number)){info.incomplete=true;info.revision++;continue;}
                Set(timing.Groups[1].Value.ToLowerInvariant(),number.ToString(CultureInfo.InvariantCulture));
            }
            if((m=Refresh.Match(text)).Success)Set("refreshReported",m.Groups[1].Value);
            if((m=Vcom.Match(text)).Success){
                uint value;if(uint.TryParse(m.Groups[1].Value.Substring(2),NumberStyles.HexNumber,CultureInfo.InvariantCulture,out value)){
                    string code="0x"+value.ToString("X4",CultureInfo.InvariantCulture),old;
                    if(info.fields.TryGetValue("vcom",out old)&&old!=code)info.fields.Remove("vcomVoltage");
                    Set("vcom",code);
                }
            }
            if((m=Voltage.Match(text)).Success)Set("vcomVoltage",m.Groups[1].Value);
            if((m=Trim.Match(text)).Success)Set("vcomTrimTimes",m.Groups[1].Value);
            if((m=Otp.Match(text)).Success)Set("otpTimes",m.Groups[1].Value);
            if((m=Pwm.Match(text)).Success)Set("pwmRaw",m.Groups[1].Value);
            if(Ready.IsMatch(text)){info.ready=true;info.revision++;}
        }
    }

    // DataReceived only queues a bounded copy. Regex/UTF-8 decoding run off the serial and UI threads.
    internal sealed class BootInfoCapture : IDisposable {
        internal const int QueueLimit=262144;
        private readonly object gate=new object();
        private readonly Queue<byte[]> queue=new Queue<byte[]>();
        private BootInfoParser parser=new BootInfoParser();
        private WebBootInfo snapshot=new WebBootInfo();
        private int generation,queuedBytes;
        private long revision,dropped;
        private bool scheduled,disposed,connected;
        private string port="";
        internal int Generation {get{lock(gate)return generation;}}
        internal void Connect(string name){Reset(true,name);}
        internal void Disconnect(){Reset(false,"");}
        private void Reset(bool value,string name){lock(gate){if(disposed)return;generation++;connected=value;port=name??"";queue.Clear();queuedBytes=0;dropped=0;parser=new BootInfoParser();snapshot=new WebBootInfo{connected=connected,port=port,session=generation,revision=++revision};}}
        internal void Enqueue(byte[] data,int token){
            if(data==null||data.Length==0)return;
            lock(gate){
                if(disposed||!connected||token!=generation)return;
                if(data.Length>QueueLimit||queuedBytes+data.Length>QueueLimit){
                    dropped+=queuedBytes+data.Length;queue.Clear();queuedBytes=0;parser=new BootInfoParser();parser.MarkIncomplete();snapshot=new WebBootInfo{connected=true,port=port,session=generation,revision=++revision,incomplete=true,droppedBytes=dropped};return;
                }
                var copy=new byte[data.Length];Buffer.BlockCopy(data,0,copy,0,data.Length);queue.Enqueue(copy);queuedBytes+=copy.Length;
                if(!scheduled){scheduled=true;ThreadPool.QueueUserWorkItem(Drain);}
            }
        }
        private void Drain(object unused){
            while(true){
                byte[] data;BootInfoParser current;int token;
                lock(gate){if(disposed||queue.Count==0){scheduled=false;return;}data=queue.Dequeue();queuedBytes-=data.Length;current=parser;token=generation;}
                long before=current.Revision;
                try{current.Feed(data);}catch(Exception){current.MarkIncomplete();}
                if(before==current.Revision)continue;
                var next=current.Snapshot();
                lock(gate){if(!disposed&&connected&&token==generation&&ReferenceEquals(current,parser)){
                    next.connected=true;next.port=port;next.session=token;next.revision=++revision;next.droppedBytes=dropped;snapshot=next;
                }}
            }
        }
        internal WebBootInfo Snapshot(){lock(gate)return snapshot.Copy();}
        public void Dispose(){lock(gate){disposed=true;connected=false;generation++;queue.Clear();queuedBytes=0;snapshot=new WebBootInfo{session=generation,revision=++revision};}}
    }
}
