using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading;
using Testplan;
class BootInfoChecks {
    static int checks;
    static void Check(bool value,string label){if(!value)throw new Exception(label);checks++;Console.WriteLine("PASS "+label);}
    static byte[] Bytes(string text){return Encoding.UTF8.GetBytes(text.Replace("\\x00","\0"));}
    static string Signature(WebBootInfo info){return string.Join(";",info.fields.OrderBy(p=>p.Key).Select(p=>p.Key+"="+p.Value));}
    static BootInfoParser Parse(byte[] input,int seed){var p=new BootInfoParser();var random=new Random(seed);for(int i=0;i<input.Length;){int n=seed<0?1:Math.Min(input.Length-i,random.Next(1,80));var part=new byte[n];Buffer.BlockCopy(input,i,part,0,n);p.Feed(part);i+=n;}return p;}
    static void Wait(Func<bool> value,string label){Check(SpinWait.SpinUntil(value,5000),label);}
    static void Main(string[] args){
        var a=Bytes(File.ReadAllText(Path.Combine(args[0],"board-a.txt")));var b=Bytes(File.ReadAllText(Path.Combine(args[0],"board-b.txt")));
        var first=Parse(a,-1).Snapshot();var second=Parse(b,-1).Snapshot();
        Check(first.fields["project"]=="TL093EFKP04-00"&&first.fields["ic"]=="HX82128B"&&first.fields["fw"]=="DBGWO100_210826","first board identity is explicit, file-name IC strings do not override it");
        Check(first.fields["mcuHz"]=="120000000"&&first.fields["vcom"]=="0x00D1"&&first.fields["vcomVoltage"]=="-0.09"&&first.fields["vcomTrimTimes"]=="2","first board captures data after SYSTEM OK, including VCOM and trim count");
        Check(!first.fields.ContainsKey("pclk")&&!first.fields.ContainsKey("hact")&&!first.fields.ContainsKey("otpTimes"),"first board never invents video timing or OTP from unrelated lines");
        Check(first.fields["testMode"]=="else_OTP"&&first.fields["pwmRaw"]=="80","first board test mode and PWM remain raw values");
        Check(second.fields["fw"]=="TE291XVKS01-00_V1P0"&&!second.fields.ContainsKey("project")&&!second.fields.ContainsKey("ic"),"second board keeps compound firmware intact without guessing model or IC");
        Check(second.fields["gpuVersion"]=="0x7A1CB604"&&second.fields["testMode"]=="ET1_V1P0"&&second.fields["runMode"]=="SD Card TEST_MODE","second board GPU version and modes are separate fields");
        Check(second.fields["vcom"]=="0x0000"&&second.fields["otpTimes"]=="0"&&!second.fields.ContainsKey("vcomVoltage")&&!second.fields.ContainsKey("vcomTrimTimes"),"valid zero VCOM/OTP are not missing and unknown voltage/trim stay absent");
        Check(second.fields["pclk"]=="303710000"&&second.fields["hact"]=="2880"&&second.fields["vact"]=="1620"&&second.fields["hfp"]=="114"&&second.fields["vfp"]=="22"&&second.fields["refreshReported"]=="59","second board video timing uses exact decimal/hex values and reported refresh");
        Check(first.bootStartSeen&&first.ready&&second.bootStartSeen&&second.ready&&first.bootCount==1&&second.bootCount==1,"both startup formats are recognized; ICInit later does not reset the boot");
        for(int seed=0;seed<40;seed++){
            if(Signature(Parse(a,seed).Snapshot())!=Signature(first)||Signature(Parse(b,seed).Snapshot())!=Signature(second))throw new Exception("random split "+seed);
        }Check(true,"40 random segmentations and byte-by-byte UTF8 match whole-log results");
        var partial=new BootInfoParser();partial.Feed(Bytes("CODE VERSION: TE291XVKS01-00_V1P0\r\nRead vcom = 0x0000\r\n"));Check(partial.Snapshot().captured&&!partial.Snapshot().bootStartSeen&&partial.Snapshot().fields["vcom"]=="0x0000","late partial capture is usable without claiming a known boot start");
        partial.Feed(Bytes("###### Enter: vFunc_ICInit()\nCurData = 0x0201\n*#*#SYSTEM OK#*#*\n"));Check(partial.Snapshot().bootCount==0&&partial.Snapshot().fields.ContainsKey("fw"),"normal code replies never masquerade as Board_Init");
        partial.Feed(Bytes("###### Enter : Board_Init ( ) (board_conf.c)\n"));Check(partial.Snapshot().bootCount==1&&partial.Snapshot().fields.Count==0&&!partial.Snapshot().ready,"new explicit boot immediately invalidates all old metadata");
        partial.Feed(b);Check(!partial.Snapshot().fields.ContainsKey("project")&&partial.Snapshot().bootCount==2,"another board cannot inherit project/IC from an earlier boot");
        var noEnd=new BootInfoParser();noEnd.Feed(Bytes("CODE VERSION: DBGWO100_"));Check(!noEnd.Snapshot().captured,"incomplete lines do not publish premature partial version values");noEnd.Feed(Bytes("210826\r"));Check(noEnd.Snapshot().fields["fw"]=="DBGWO100_210826","CR-only line termination flushes exact metadata");
        var config=Parse(Bytes("PCLK = 303710000\nCODE VERSION: OLD\n**##Himax$TL093EFKP04-00$HX82128B$DBGWO100_210826$\n*#*#ACK#*#*\n"),-1).Snapshot();
        Check(config.configReads==1&&config.fields["project"]=="TL093EFKP04-00"&&config.fields["ic"]=="HX82128B"&&config.fields["fw"]=="DBGWO100_210826"&&config.fields["pclk"]=="303710000","fragmented AA03 identity refresh preserves boot timing");
        var mismatch=new BootInfoParser();mismatch.Feed(Bytes("HACT = 0x0B40(9999)\n"));Check(mismatch.Snapshot().incomplete&&!mismatch.Snapshot().fields.ContainsKey("hact"),"conflicting hex/decimal timing is not silently accepted");
        var bounded=new BootInfoParser();bounded.Feed(Bytes(new string('X',BootInfoParser.MaxLine+10000)+"\nCODE VERSION: OK_V1\n"));Check(bounded.Snapshot().incomplete&&bounded.Snapshot().fields["fw"]=="OK_V1","overlong lines are bounded and later valid lines still parse");
        var change=Parse(a,2);change.Feed(Bytes("Read VCOMS = 0x00D2\n"));Check(change.Snapshot().fields["vcom"]=="0x00D2"&&!change.Snapshot().fields.ContainsKey("vcomVoltage"),"a new code cannot retain voltage from a previous VCOM value");
        change.Feed(Bytes("CODE VERSION: NEW_V2\n"));Check(change.Snapshot().fields.Count==1&&!change.Snapshot().bootStartSeen,"identity change without startup anchor invalidates old board fields conservatively");
        var identityLine=Parse(a,2);identityLine.Feed(Bytes("Project: TL093EFKP04-00 IC: NEW_IC\n"));Check(identityLine.Snapshot().fields.ContainsKey("project")&&identityLine.Snapshot().fields["ic"]=="NEW_IC"&&!identityLine.Snapshot().fields.ContainsKey("fw"),"identity changes preserve all sibling fields reported on the same line");
        var recovery=new BootInfoParser();recovery.MarkIncomplete();recovery.Feed(Bytes("###### Enter: Board_Init()\nCODE VERSION: RECOVERY\n"));Check(recovery.Snapshot().bootStartSeen&&!recovery.Snapshot().incomplete,"explicit boot immediately after dropped data restores synchronization without a leading newline");
        var malformed=new BootInfoParser();malformed.Feed(Bytes("HACT=2880junk\nVACT=0x000000654\nPCLK=303710000.5\nOTP_TIMES is 1.5\n"));Check(malformed.Snapshot().fields.Count==0,"malformed numeric tokens cannot be accepted as truncated valid values");
        var frame=Parse(b,2);frame.Feed(Bytes("*#*#UPDATE frame#*#*\nHACT=0x0780(1920)\n"));Check(frame.Snapshot().fields["hact"]=="1920"&&!frame.Snapshot().fields.ContainsKey("pclk")&&!frame.Snapshot().fields.ContainsKey("vact"),"new partial frame timing cannot combine with old pixel clock or vertical data");
        using(var capture=new BootInfoCapture()){
            Check(!capture.Snapshot().connected&&!capture.Snapshot().captured,"capture starts disconnected with no guessed metadata");capture.Connect("COM1");int old=capture.Generation;
            var watch=Stopwatch.StartNew();for(int i=0;i<200;i++)capture.Enqueue(Bytes("normal reply\r\n"),old);watch.Stop();Console.WriteLine("INFO 200 enqueue calls: "+watch.ElapsedMilliseconds+" ms (server measurement, not hardware timing)");
            capture.Enqueue(a,old);Wait(()=>capture.Snapshot().fields.ContainsKey("vcom"),"event-driven worker captures bytes without a UI poll or query");
            var detached=capture.Snapshot();detached.fields["fw"]="changed outside";Check(capture.Snapshot().fields["fw"]!="changed outside","UI snapshots cannot mutate capture state");
            capture.Connect("COM2");capture.Enqueue(a,old);Thread.Sleep(20);Check(!capture.Snapshot().captured,"queued old-session packets cannot populate a newly connected device");
            capture.Enqueue(b,capture.Generation);Wait(()=>capture.Snapshot().fields.ContainsKey("vcom"),"new connection captures its own firmware and zero VCOM");Check(capture.Snapshot().port=="COM2"&&!capture.Snapshot().fields.ContainsKey("project"),"new connection does not inherit previous model/IC");
            capture.Disconnect();Check(!capture.Snapshot().connected&&!capture.Snapshot().captured&&capture.Snapshot().fields.Count==0,"disconnect removes current identity immediately");capture.Enqueue(a,old);Check(!capture.Snapshot().captured,"late RX after disconnect is ignored by metadata only");
            capture.Connect("COM3");capture.Enqueue(new byte[BootInfoCapture.QueueLimit+1],capture.Generation);Check(capture.Snapshot().incomplete&&capture.Snapshot().droppedBytes>0&&!capture.Snapshot().captured,"queue overload is bounded and explicitly incomplete rather than blocking communication");
            capture.Enqueue(Bytes("###### Enter: Board_Init()\nCODE VERSION: RECOVERED_BOOT\n"),capture.Generation);Wait(()=>capture.Snapshot().bootStartSeen&&capture.Snapshot().fields.ContainsKey("fw"),"capture queue overflow recovers a fresh boot marker without an extra newline");
            capture.Enqueue(Bytes("\nCODE VERSION: RECOVERED_V1\n"),capture.Generation);Wait(()=>capture.Snapshot().fields.ContainsKey("fw"),"capture recovers on later data after an overload without a retry loop");
        }
        var json=WebJson.Encode(new WebReply{state=new WebState{bootInfo=second}});var decoded=WebJson.Decode<WebReply>(json).state.bootInfo;
        Check(decoded.fields["vcom"]=="0x0000"&&json.Contains("\"bootInfo\"")&&json.Contains("\"bootStartSeen\""),"native JSON contract retains exact metadata field names and valid zeros");
        if(args.Length>1){Directory.CreateDirectory(args[1]);File.WriteAllText(Path.Combine(args[1],"board-a.json"),WebJson.Encode(first));File.WriteAllText(Path.Combine(args[1],"board-b.json"),WebJson.Encode(second));}
        Console.WriteLine("PASS "+checks+" boot-info checks; no device writes, resets or serial-port ownership in parser/capture");
    }
}
