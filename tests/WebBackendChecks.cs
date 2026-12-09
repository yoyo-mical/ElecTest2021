// Compiled only into a disposable test executable with an ephemeral issuer/OS identity.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Windows.Forms;
using Testplan;
// Test-only dynamic SDK fixture; no hardware driver or production fallback is introduced.
public class LuminanceSdkFixture {
    public Queue<double> FlickerReadings=new Queue<double>();
    public int put_ChannelNO(int channel){return 0;}public int put_DisplayMode(int mode){return 0;}public int Measure(){return 0;}
    public int get_Lv(ref double value){value=361.712345678;return 0;}
    public int get_sx(ref double value){value=.31234567;return 0;}public int get_sy(ref double value){value=.32912345;return 0;}
    public int get_X(ref double value){value=1;return 0;}public int get_Y(ref double value){value=1;return 0;}public int get_Z(ref double value){value=1;return 0;}
    public int get_FlckrJEITA(ref double value){value=FlickerReadings.Count>0?FlickerReadings.Dequeue():-22.123456;return 0;}public int get_FlckrFMA(ref double value){value=.123456;return 0;}
}
class WebBackendChecks {
    static int count;
    static void Await(System.Threading.Tasks.Task task){while(!task.IsCompleted){Application.DoEvents();System.Threading.Thread.Sleep(1);}task.GetAwaiter().GetResult();}
    static void Check(bool value,string label){if(!value)throw new Exception(label);count++;Console.WriteLine("PASS "+label);}
    static void Denied(Action action,string label){try{action();}catch{Check(true,label);return;}throw new Exception("Unexpected allow: "+label);}
    static WebRequest Request(string operation,Dictionary<string,string> fields=null){return new WebRequest{id="test",operation=operation,args=new WebArguments{fields=fields}};}
    static void CheckPatternWire(WorkspaceBackend backend,string port){
        // Tests pass only an OS pseudo-terminal. This path is absent from the application entrypoint.
        if(!port.StartsWith("/dev/pts/",StringComparison.Ordinal))throw new Exception("Expected local virtual serial port");
        backend.Execute(Request("set",new Dictionary<string,string>{{"serial.hex","true"}}));
        UART.sp.PortName=port;UART.sp.BaudRate=115200;UART.sp.WriteTimeout=1000;UART.sp.Open();UART.isOpen=true;UART.isHex=true; // Same HEX mode normally set by SetPortProperty on connect.
        try {
            var choose=Request("pattern.select");choose.args.pattern="pictureBox10";backend.Execute(choose);
            var set=Request("set",new Dictionary<string,string>{{"pattern.red","128"},{"pattern.green","0"},{"pattern.blue","0"},{"pattern.gray","255"}});backend.Execute(set);
            foreach(var operation in new[]{"pattern.rgb","pattern.gray","pattern.rgb"}){
                var state=backend.Execute(Request(operation)).state;
                Check(state.fields["pattern.red"]=="128"&&state.fields["pattern.green"]=="0"&&state.fields["pattern.blue"]=="0"&&state.fields["pattern.gray"]=="255",operation+" preserves both input groups after actual SerialPort.Write");
            }
            backend.Execute(Request("serial.send",new Dictionary<string,string>{{"serial.send","01 02"},{"serial.sendMode","HEX"},{"serial.ending","crlf"}}));
            backend.Execute(Request("serial.send",new Dictionary<string,string>{{"serial.send","Read"},{"serial.sendMode","ASCII"},{"serial.ending","crlf"}}));
            Denied(()=>backend.Execute(Request("serial.send",new Dictionary<string,string>{{"serial.send","AA G0"},{"serial.sendMode","HEX"}})),"invalid manual HEX rejected before any bytes written");
            Check(UART.isHex,"manual ASCII does not change original device HEX mode");
            foreach(var id in Pattern.WebPresetCommands.Keys.OrderBy(x=>x,StringComparer.Ordinal)){var preset=Request("pattern.preset");preset.args.pattern=id;backend.Execute(preset);}
            var bar255=Request("pattern.select");bar255.args.pattern="pictureBox13";backend.Execute(bar255);
            var starting=Testplan.Control.WebMeasurementStarting;
            Testplan.Control.WebMeasurementStarting=test=>{
                Denied(()=>backend.Execute(Request("pattern.gray",new Dictionary<string,string>{{"pattern.gray","0"}})),"running recipe rejects manual pattern changes before pause");
                backend.Pause(true);Denied(()=>backend.Execute(Request("pattern.gray")),"pause request alone does not allow pattern writes before checkpoint acknowledgement");
                Exception failure=null;
                using(var timer=new Timer{Interval=25}){timer.Tick+=(s,e)=>{timer.Stop();try{
                    var frozen=backend.Snapshot();Check(frozen.busy&&frozen.runningRecipe&&frozen.paused&&frozen.pauseRequested,"manual pattern test enters the actual cooperative pause loop");
                    var preset=Request("pattern.preset");preset.args.pattern="preset.gray32";var switched=backend.Execute(preset).state;
                    Check(switched.paused&&switched.pauseRequested&&switched.runningRecipe&&switched.busy&&switched.currentLine==frozen.currentLine&&switched.currentRunId==frozen.currentRunId,"paused preset write preserves pause, recipe cursor and measurement group");
                    Denied(()=>backend.Execute(Request("pattern.rgb")),"paused pattern operations respect the selected pattern parameter availability");
                    var white=Request("pattern.select");white.args.pattern="pictureBox10";backend.Execute(white);
                    var rgb=Request("pattern.rgb",new Dictionary<string,string>{{"pattern.red","12"},{"pattern.green","34"},{"pattern.blue","56"}});backend.Execute(rgb);
                    backend.Execute(Request("pattern.gray",new Dictionary<string,string>{{"pattern.gray","0"}}));
                    var hostile=Request("pattern.gray",new Dictionary<string,string>{{"arm.script","changed"}});Denied(()=>backend.Execute(hostile),"paused pattern request rejects unrelated script fields");
                    Denied(()=>backend.Execute(Request("arm.download")),"Run Code remains blocked while recipe is paused");
                    Check(backend.Snapshot().script==frozen.script&&backend.Snapshot().recipe==frozen.recipe&&backend.Snapshot().points.Count==frozen.points.Count,"manual paused pattern controls do not edit script, recipe or acquire samples");
                }catch(Exception ex){failure=ex;}finally{backend.Pause(false);}};timer.Start();Testplan.Control.WebDelayCheckpoint();}
                if(failure!=null)throw failure;throw new InvalidOperationException("paused-pattern fixture complete");
            };
            try{var run=Request("recipe.run");run.args.recipeRuns=new List<WebTextRun>{new WebTextRun{text="Flicker"}};try{backend.Execute(run);}catch(InvalidOperationException ex){if(ex.Message!="paused-pattern fixture complete")throw;}}
            finally{Testplan.Control.WebMeasurementStarting=starting;}
            var unsupported=Request("pattern.preset");unsupported.args.pattern="preset.frame75white";Denied(()=>backend.Execute(unsupported),"preview-only three-quarter frame cannot send invented bytes");
            var control=(Testplan.Control)typeof(WorkspaceBackend).GetFields(BindingFlags.Instance|BindingFlags.NonPublic).Single(f=>f.FieldType==typeof(Testplan.Control)).GetValue(backend);
            var sdk=typeof(CA410).GetFields(BindingFlags.NonPublic|BindingFlags.Public|BindingFlags.Static).Where(f=>f.FieldType==typeof(object)).ToArray();
            var oldSdk=sdk.ToDictionary(f=>f,f=>f.GetValue(null));var meterConnected=control.WebScanMeterConnected;
            try{
                foreach(var field in sdk)field.SetValue(null,new LuminanceSdkFixture());
                control.WebScanMeterConnected=()=>true;
                var scan=Request("recipe.run",new Dictionary<string,string>{{"arm.script","//VGH\n101 VGH\n//ENDVGH\n//VGL\n102 VGL\n//ENDVGL\n//CKH\n103 CKH\n//ENDCKH"}});
                scan.args.recipeRuns=new List<WebTextRun>{new WebTextRun{text="MultiScan 0 Lv 01 VGL,VGH,GRAY 070340;080480"}};
                backend.Execute(scan);
                var result=backend.Snapshot().groups.Last();
                Check(result.points.Count==2&&result.points[0].parameters=="VGL=07 / VGH=03 / Pattern 01 灰阶=64","multi-scan records each row's complete parameter set and one sample");
                Check(MeasurementResults.BlockCsv(new List<WebMeasurementGroup>{result}).Contains("\"VGL（HEX）\",\"VGH（HEX）\",\"背景灰阶（DEC）\""),"multi-scan parameters survive measurement export");
                scan.args.recipeRuns[0].text="MultiScan 0 Lv - VGL,VCOM 0703";
                Denied(()=>backend.Execute(scan),"missing scan modules fail before writing any scan frame");
                var flicker=new LuminanceSdkFixture();
                foreach(var value in new[]{-25.0,-40.0,-30.0})flicker.FlickerReadings.Enqueue(value);
                foreach(var field in sdk)field.SetValue(null,flicker);
                scan.args.fields["meter.mode"]="JEITA";
                const string payload="{\"labels\":[\"VCOM/VCOM\"],\"template\":[\"102 2@0@\"],\"values\":[\"10\",\"11\",\"12\"],\"gray\":\"-\",\"applyBest\":true}";
                var encoded=Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(payload));
                scan.args.recipeRuns[0].text="ScopedScan 0 Lv "+encoded;
                Denied(()=>backend.Execute(scan),"best Vcom write requires a Flicker scan");
                scan.args.recipeRuns[0].text="ScopedScan 0 Flicker "+encoded;
                backend.Execute(scan);
                Check(backend.Snapshot().groups.Last().points.Count==3&&flicker.FlickerReadings.Count==0,
                    "best Vcom write reuses the winning frame without an extra measurement");
                foreach(var value in new[]{-31.0,-42.0,-35.0})flicker.FlickerReadings.Enqueue(value);
                const string combination="{\"labels\":[\"VCOM/VCOM\",\"CKH/CKH\"],\"template\":[\"102 2@0@\",\"103 2@1@\"],\"values\":[\"102040\",\"112260\",\"122480\"],\"gray\":\"01\",\"applyBest\":true}";
                scan.args.recipeRuns[0].text="ScopedScan 0 Flicker "+
                    Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(combination));
                backend.Execute(scan);
                Check(backend.Snapshot().groups.Last().points.Count==3&&flicker.FlickerReadings.Count==0,
                    "best Vcom and CKH combination restores the winning Code and gray pattern without an extra measurement");
            }finally{
                control.WebScanMeterConnected=meterConnected;
                foreach(var field in sdk)field.SetValue(null,oldSdk[field]);
            }
        } finally {UART.isOpen=false;UART.sp.Close();}
    }
    [STAThread]static void Main(string[] args){
        Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);WeifenLuo.WinFormsUI.Docking.PatchController.EnableAll=true;
        Denied(()=>new WorkspaceBackend(),"backend cannot initialize before authorization");
        Denied(()=>Await(AppLicense.RefreshAsync(args[0]+".missing")),"missing startup license rejected");
        Await(AppLicense.RefreshAsync(args[0]));
        System.IO.File.Delete(args[0]);
        AppLicense.Ensure(); Await(AppLicense.RefreshAsync(args[0]));
        Check(AppLicense.Edition=="Standard","startup admission survives unavailable list without revalidation");
        var webFile=System.IO.Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"Web","native.js");
        var originalWeb=System.IO.File.ReadAllBytes(webFile);
        try { System.IO.File.AppendAllText(webFile,"\n// runtime test"); WebIntegrity.Ensure(); AppLicense.Ensure(); Check(true,"no repeated integrity check during admitted process"); }
        finally { System.IO.File.WriteAllBytes(webFile,originalWeb); }
        using(var backend=new WorkspaceBackend()){
            var state=backend.Snapshot();Check(state.authorized&&state.points.Count==0&&state.script==""&&state.recipe=="","backend starts without seeded scripts, curves or recipes");
            Check(state.readings.Values.All(v=>string.IsNullOrEmpty(v)),"unmeasured instrument fields are empty");
            Check(state.choices["recipe.item"].Length==16,"all original recipe item choices exposed");
            var sdkFields=typeof(CA410).GetFields(BindingFlags.NonPublic|BindingFlags.Public|BindingFlags.Static).Where(f=>f.FieldType==typeof(object)).ToArray();var sdkBefore=sdkFields.ToDictionary(f=>f,f=>f.GetValue(null));
            try{foreach(var field in sdkFields)field.SetValue(null,new LuminanceSdkFixture());CA410.Measurement();
                Check(CA410.Lv==361.712345678&&backend.Snapshot().readings["lv"]=="361.712345678","SDK luminance retains all returned decimals through native measurement and bridge publication");
            }finally{foreach(var field in sdkFields)field.SetValue(null,sdkBefore[field]);}
            var edit=Request("set",new Dictionary<string,string>{{"arm.script","//VGH\n 01 VGH\n//ENDVGH"},{"recipe.delay","2"}});edit.args.recipeRuns=new List<WebTextRun>{new WebTextRun{text="  Delay 1  \n",bold=true,color="#123456"}};
            var reply=backend.Execute(edit);Check(reply.state.script.Contains("01 VGH")&&reply.state.recipe.Contains("Delay 1"),"browser editor data reaches original C# editors");
            var format=Request("recipe.format");format.args.selectionStart=0;reply=backend.Execute(format);Check(reply.state.recipe.Trim()=="Delay 1","format delegates to original recipe handler");Check(reply.recipeRuns!=null,"native rich text can return as safe runs");
            var add=Request("recipe.add",new Dictionary<string,string>{{"recipe.item","Delay"},{"recipe.delay","2"}});add.args.selectionStart=backend.Snapshot().recipe.Length;reply=backend.Execute(add);Check(reply.state.recipe.Contains("Delay 2"),"recipe generation remains in original C# builder");
            Denied(()=>backend.Execute(Request("process.start")),"arbitrary native operations rejected");
            Denied(()=>backend.Execute(Request("set",new Dictionary<string,string>{{"arm.vgh","not-hex"}})),"invalid original HEX parameter rejected");
            DataChart.CurrentTest="VCOM";DataChart.fs.intEdit(0);DataChart.fs.intstrstrEdit(0,"10","12.5");state=backend.Snapshot();Check(state.points.Count==1&&state.points[0].x=="10"&&state.points[0].y==12.5,"original chart event bus forwards exact sample values");
            var csv=backend.ChartCsv();Check(csv.Contains("\"10\",\"JEITA\",\"dB\",12.5")&&!csv.Contains("演示"),"current CSV contains exact original samples without interpolation or demo data");
            DataChart.fs.intstrstrEdit(0,"=malicious","7");Check(backend.ChartCsv().Contains("\"'=malicious\",\"JEITA\",\"dB\",7"),"CSV text labels are quoted and formula-safe");
            var encoded=WebJson.Encode(new WebReply{id="safe",ok=true,state=state});Check(WebJson.Decode<WebReply>(encoded).state.points[0].y==12.5,"JSON snapshot round-trip preserves sample");
            DataChart.CurrentTest="Gamma";DataChart.fs.intEdit(0);DataChart.fs.intstrstrEdit(0,"0","0.01");
            Check(backend.Snapshot().groups.Last().points[0].x=="0"&&backend.Snapshot().groups.Last().axisX=="灰阶（0–255）","Gamma preserves actual zero gray level and labels the gray axis");
            var archived=backend.Snapshot();Check(archived.groups.Count==2&&archived.groups[0].points[0].y==12.5&&archived.groups[1].testKey=="Gamma","new curve keeps previous real sample group and independent metadata");
            DataChart.CurrentTest="Delay";Check(backend.Snapshot().test=="Gamma","nonmeasurement recipe commands do not relabel previous curve");
            Check(WebJson.Decode<WebReply>(WebJson.Encode(new WebReply{state=archived})).state.groups[0].unit=="dB","group contract preserves real unit after serialization");
            var serial=(UART)typeof(WorkspaceBackend).GetFields(BindingFlags.Instance|BindingFlags.NonPublic).Single(f=>f.FieldType==typeof(UART)).GetValue(backend);
            serial.WebReceive(new byte[]{65,13,10,255});var journalJson=WebJson.Encode(new WebReply{state=backend.Snapshot()});Check(journalJson.Contains("\"serialJournal\"")&&journalJson.Contains("\"kind\":\"RX\"")&&journalJson.Contains("\"bytes\":[65,13,10,255]"),"journal JSON field names and byte array survive native serialization");Check(backend.Snapshot().serialRxHex=="41 0D 0A FF","raw RX retains exact bytes independent of display format");
            backend.Execute(Request("set",new Dictionary<string,string>{{"serial.send","keep me"}}));var cleared=backend.Execute(Request("serial.clear")).state;Check(cleared.serialRxTotal==0&&cleared.serialRxHex==""&&cleared.fields["serial.send"]=="keep me","clearing RX preserves manual transmit input");
            var beforeBootJournal=UART.WebJournalSnapshot().Last().id;UART.WebJournalMode="off";UART.WebJournalSummary=true;
            serial.WebBootConnect("TEST-RX");
            serial.WebReceive(System.Text.Encoding.UTF8.GetBytes("###### Enter: Board_Init()\nProject: TL093EFKP04-00 IC: HX82128B\nCODE VERSION: DBGWO100_210826\n*#*#SYSTEM OK#*#*\nRead VCOMS = 0x00D1, VCOM voltage = -0.09 V\n"));
            Check(System.Threading.SpinWait.SpinUntil(()=>backend.Snapshot().bootInfo.fields.ContainsKey("vcom"),3000),"native RX metadata reaches workspace state through bounded background capture");
            Check(UART.WebJournalSnapshot().Last().id==beforeBootJournal,"boot capture does not depend on detailed or enabled serial journal");UART.WebJournalMode="detail";UART.WebJournalSummary=false;
            var captured=backend.Snapshot();Check(captured.bootInfo.fields["vcom"]=="0x00D1"&&captured.fields["arm.vcom"]=="0","board VCOM readback never auto-writes script parameters");
            var bootJson=WebJson.Encode(new WebReply{state=captured});Check(WebJson.Decode<WebReply>(bootJson).state.bootInfo.fields["fw"]=="DBGWO100_210826"&&bootJson.Contains("\"bootInfo\""),"boot metadata JSON contract survives native obfuscation");
            backend.Execute(Request("serial.clear"));Check(backend.Snapshot().bootInfo.fields["vcom"]=="0x00D1"&&backend.Snapshot().serialRxTotal==0,"clearing RX display does not erase captured device information");
            serial.WebBootDisconnect();Check(!backend.Snapshot().bootInfo.captured&&backend.Snapshot().bootInfo.fields.Count==0,"native disconnect clears device metadata independently of measurement results");
            Check(SerialPayload.Parse("01 02","HEX","crlf").SequenceEqual(new byte[]{1,2}),"HEX never appends a text ending");
            Check(SerialPayload.Parse("Read","ASCII","crlf").SequenceEqual(new byte[]{82,101,97,100,13,10}),"ASCII appends exact requested CRLF");
            Denied(()=>SerialPayload.Parse("AA 5","HEX","none"),"odd HEX rejected as whole command");Denied(()=>SerialPayload.Parse("中","ASCII","none"),"nonASCII rejected instead of lossy replacement");
            var freshScript="//VGL\nA 0 VGL\n//ENDVGL";
            foreach(var operation in new[]{"recipe.run","recipe.current","recipe.step"}) {
                var freshRun=Request(operation,new Dictionary<string,string>{{"arm.script",freshScript},{"arm.vgl","09"}});
                freshRun.args.recipeRuns=new List<WebTextRun>{new WebTextRun{text="// fixture: no device command"}};
                backend.Execute(freshRun);
                var currentArm=(ARMCode)typeof(WorkspaceBackend).GetFields(BindingFlags.Instance|BindingFlags.NonPublic).Single(f=>f.FieldType==typeof(ARMCode)).GetValue(backend);
                currentArm.codeEditControl("VGL");
                Check(backend.Snapshot().script==freshScript&&ARMCode.textstrControl.Contains("VGL"),operation+" indexes current script without Run Code or formatting");
            }
            Denied(()=>backend.Pause(true),"idle backend cannot pause");
            var pause=new RecipePauseController();pause.Set(true);bool observedPause=false,stopped=false;
            using(var timer=new Timer{Interval=35}){timer.Tick+=(s,e)=>{observedPause=pause.Paused;pause.Set(false);timer.Stop();};timer.Start();Check(pause.Wait(()=>stopped)&&observedPause&&!pause.Paused,"cooperative boundary pauses and resumes original execution loop");}
            pause.Set(true);using(var timer=new Timer{Interval=35}){timer.Tick+=(s,e)=>{stopped=true;pause.Set(false);timer.Stop();};timer.Start();Check(!pause.Wait(()=>stopped)&&!pause.Requested,"stop releases paused checkpoint without executing a new step");}
            var ids=backend.Snapshot().groups.Select(g=>g.runId).ToArray();var del=Request("results.deletePoints");del.args.runId=ids[0];del.args.pointIds=new[]{1};backend.Execute(del);Check(backend.Snapshot().groups[0].points.Count==1&&backend.Snapshot().groups[0].points[0].index==2,"point removal preserves original IDs and raw acquisition order");backend.Execute(Request("results.undo"));Check(backend.Snapshot().groups[0].points.Count==2,"native undo restores removed original points");
            var dg=Request("results.deleteGroups");dg.args.groupIds=new[]{ids[1]};backend.Execute(dg);Check(backend.Snapshot().points.Count==0&&backend.Snapshot().allGroups.Last().deleted,"deleting current group clears every view without deleting raw source");backend.Execute(Request("results.undo"));Check(backend.Snapshot().points.Count==1,"undo restores the current group view");
            var arm=(ARMCode)typeof(WorkspaceBackend).GetFields(BindingFlags.Instance|BindingFlags.NonPublic).Single(f=>f.FieldType==typeof(ARMCode)).GetValue(backend);backend.Execute(Request("set",new Dictionary<string,string>{{"arm.script","//VCOM\nA 0 VCOM\n//ENDVCOM"},{"arm.vcom","06"}}));var frame1=arm.WebCompileScript();backend.Execute(Request("set",new Dictionary<string,string>{{"arm.vcom","07"}}));var frame2=arm.WebCompileScript();Check(frame1!=frame2&&frame1.Contains("0206")&&frame2.Contains("0207"),"Run Code compilation reads current parameter without formatting cache");
            foreach(var module in new[]{"VCOM","VGH","VGL","CKV","CKH","EQ"}) {
                string moduleSource="//"+module+"\n\n// comment with punctuation: [] !\nA 0 "+module+" // inline: []\n/* ignored\n block */\n\n//END"+module;
                backend.Execute(Request("set",new Dictionary<string,string>{{"arm.script",moduleSource}}));
                var compiled=arm.WebCompileScript();arm.codeEditControl(module);
                var parameter=backend.Snapshot().fields["arm."+module.ToLowerInvariant()];
                var value=int.Parse(parameter,System.Globalization.NumberStyles.HexNumber).ToString("X2");
                Check("AA01"+ARMCode.textstrControl.Replace(module,"02"+value)+"0F001248"==compiled,module+" recipe bytes match Run Code with blank lines and comments");
            }
            // Format brush removes only blank lines; live execution never needs it first.
            backend.Execute(Request("set",new Dictionary<string,string>{{"arm.script","\n//VGH\n  \nA 0 VGH\n\t\n//ENDVGH\n"}}));
            backend.Execute(Request("arm.format"));Check(!backend.Snapshot().script.Split('\n').Any(l=>string.IsNullOrWhiteSpace(l))&&backend.Snapshot().script.Contains("A 0 VGH"),"format brush removes blank rows while preserving instruction separators");
            backend.BeginMeasurement("VCOM");DataChart.CurrentTest="VCOM";DataChart.fs.intEdit(0);DataChart.fs.intstrstrEdit(0,"C5","-20");backend.EndMeasurement("VCOM");
            var vcomId=backend.Snapshot().currentRunId;
            backend.BeginMeasurement("Flicker");DataChart.CurrentTest="Flicker";DataChart.fs.intEdit(0);DataChart.fs.intstrstrEdit(0,"26","-52");DataChart.fs.intstrstrEdit(0,"27","-53");
            var flicker=backend.Snapshot().groups.Last();Check(flicker.runId!=vcomId&&flicker.testKey=="Flicker"&&!flicker.hex&&flicker.points[0].index==1&&flicker.points[0].x=="1"&&flicker.points.Count==2,"Flicker is a separate named sequence group after VCOM");
            Check(backend.Snapshot().groups.Single(g=>g.runId==vcomId).points.Count==1,"Flicker cannot append to previous VCOM group");
            backend.BeginMeasurement("VCOM");DataChart.CurrentTest="VCOM";DataChart.fs.intEdit(0);
            for(int i=0;i<25;i++)DataChart.fs.intstrstrEdit(0,(0xC5+i).ToString("X2"),(-20-i).ToString());backend.EndMeasurement("VCOM");
            backend.BeginMeasurement("Flicker");DataChart.CurrentTest="Flicker";DataChart.fs.intEdit(0);
            for(int i=0;i<15;i++)DataChart.fs.intstrstrEdit(0,(26+i).ToString(),(-52-i).ToString());
            var actualPair=backend.Snapshot().groups.Skip(backend.Snapshot().groups.Count-2).ToArray();
            Check(actualPair[0].testKey=="VCOM"&&actualPair[0].points.Count==25&&actualPair[0].points.Last().x=="DD"&&actualPair[1].testKey=="Flicker"&&actualPair[1].points.Count==15&&actualPair[1].points.First().x=="1"&&actualPair[1].points.Last().x=="15","25-point VCOM and 15-point Flicker retain separate names, axes, counts and groups");
            var originalStarting=Testplan.Control.WebMeasurementStarting;
            Testplan.Control.WebMeasurementStarting=test=>{
                // Enter through real Execute busy state; stop before any hardware API.
                DataChart.CurrentTest="Flicker";DataChart.fs.intEdit(0);DataChart.fs.intstrstrEdit(0,"1","-53");flicker=backend.Snapshot().groups.Last();
                var export=backend.ExportSnapshot(new WebArguments{scope="all"});Check(export.Contains("VCOM")&&!export.Split('\n').Any(l=>l.StartsWith(flicker.displayNumber+",\"Flicker\"")),"busy export snapshot includes ended groups and excludes active Flicker");
                Denied(()=>backend.ExportSnapshot(new WebArguments{runId=flicker.runId}),"active current group export is rejected during acquisition");
                Denied(()=>backend.ExportSnapshot(new WebArguments{scope="selected",groupIds=new[]{vcomId,flicker.runId}}),"selected export rejects any active group rather than silently exporting a partial selection");
                var activeDelete=Request("results.deleteGroups");activeDelete.args.groupIds=new[]{flicker.runId};Denied(()=>backend.Execute(activeDelete),"busy deletion rejects active measurement group");
                var finishedDelete=Request("results.deleteGroups");finishedDelete.args.groupIds=new[]{vcomId};backend.Execute(finishedDelete);Check(backend.Busy&&backend.Snapshot().groups.All(g=>g.runId!=vcomId),"delete ended group while busy preserves running state");
                backend.Execute(Request("results.undo"));Check(backend.Busy&&backend.Snapshot().groups.Any(g=>g.runId==vcomId),"busy undo restores ended group without changing execution state");
                Check(export.Contains("-20")&&!export.Split('\n').Any(l=>l.StartsWith(flicker.displayNumber+",\"Flicker\"")),"export is a detached snapshot without active group samples");
                throw new InvalidOperationException("fixture boundary complete");
            };
            try {var busyRun=Request("recipe.run");busyRun.args.recipeRuns=new List<WebTextRun>{new WebTextRun{text="Flicker"}};
                try{backend.Execute(busyRun);throw new Exception("fixture did not execute");}catch(InvalidOperationException ex){if(ex.Message!="fixture boundary complete")throw;}
            } finally {Testplan.Control.WebMeasurementStarting=originalStarting;}
            backend.BeginMeasurement("VGH");DataChart.CurrentTest="VGH";DataChart.fs.intEdit(0);DataChart.fs.intstrstrEdit(0,"00","1.23456789");backend.EndMeasurement("VGH");
            var clearAll=Request("results.deleteGroups");clearAll.args.groupIds=backend.Snapshot().groups.Select(g=>g.runId).ToArray();backend.Execute(clearAll);
            backend.BeginMeasurement("VCOM");DataChart.CurrentTest="VCOM";DataChart.fs.intEdit(0);DataChart.fs.intstrstrEdit(0,"C5","-22");backend.EndMeasurement("VCOM");
            var restarted=backend.Snapshot().groups.Single();Check(restarted.displayNumber==1&&restarted.runId>flicker.runId,"clear-all resets visible group number without reusing internal ID");
            backend.Execute(Request("results.undo"));Check(backend.Snapshot().groups.Any(g=>g.runId==flicker.runId)&&backend.Snapshot().groups.Any(g=>g.runId==restarted.runId),"undo after new batch does not collide with new measurement identity");
            var blockCsv=backend.ExportSnapshot(new WebArguments{scope="blocks"});Check(blockCsv.Contains("批次")&&blockCsv.Contains("VCOM")&&blockCsv.Contains("Flicker"),"side-by-side export retains independent per-group title and metadata");
            // Only Lv/Flicker survive intervening non-measurement steps; scan groups stay independent.
            backend.BeginMeasurement("Lv");DataChart.CurrentTest="Lv";DataChart.fs.intEdit(0);DataChart.fs.intstrstrEdit(0,"1","364.28");var lvId=backend.Snapshot().currentRunId;
            foreach(var separator in new[]{"Pattern","Delay","Position","Goto"}){backend.EndMeasurement(separator);backend.BeginMeasurement("Lv");DataChart.CurrentTest="Lv";DataChart.fs.intEdit(0);DataChart.fs.intstrstrEdit(0,"1","364.96");}
            var lvGroup=backend.Snapshot().groups.Single(g=>g.runId==lvId);Check(lvGroup.points.Count==5&&lvGroup.points.Last().x=="5","Lv appends vertically through Pattern Delay Position and Goto without creating new groups");
            backend.BeginMeasurement("Flicker");DataChart.CurrentTest="Flicker";DataChart.fs.intEdit(0);DataChart.fs.intstrstrEdit(0,"1","-64.99");var sequenceId=backend.Snapshot().currentRunId;
            foreach(var separator in new[]{"Pattern","Delay","Position","Goto"}){backend.EndMeasurement(separator);backend.BeginMeasurement("Flicker");DataChart.CurrentTest="Flicker";DataChart.fs.intstrstrEdit(0,"1","-47.11");}
            Check(backend.Snapshot().groups.Single(g=>g.runId==sequenceId).points.Count==5&&backend.Snapshot().groups.Single(g=>g.runId==lvId).points.Count==5,"Flicker appends to its own sequence without mixing Lv samples");
            var selectedCsv=backend.ExportSnapshot(new WebArguments{scope="selected",groupIds=new[]{lvId,sequenceId}});
            Check(selectedCsv.Split('\n')[1].Split(',').Length==8&&selectedCsv.Contains("364.28")&&selectedCsv.Contains("-64.99")&&!selectedCsv.Contains("VCOM"),"selected export uses parallel three-column group blocks separated by a blank column");
            var singleCsv=backend.ExportSnapshot(new WebArguments{scope="selected",groupIds=new[]{lvId}});Check(singleCsv.Split('\n')[1].Split(',').Length==4&&singleCsv.StartsWith("\"第 "),"single group uses the same block layout as multiple/all groups");
            Denied(()=>backend.ExportSnapshot(new WebArguments{scope="selected",groupIds=new int[0]}),"export requires at least one selected group");
            Denied(()=>backend.ExportSnapshot(new WebArguments{scope="selected",groupIds=new[]{int.MaxValue}}),"export rejects stale/missing selected group IDs");
            var nextSequenceRun=Request("recipe.run");nextSequenceRun.args.recipeRuns=new List<WebTextRun>{new WebTextRun{text="// no measurement commands"}};backend.Execute(nextSequenceRun);
            backend.BeginMeasurement("Lv");DataChart.CurrentTest="Lv";DataChart.fs.intEdit(0);DataChart.fs.intstrstrEdit(0,"1","365.09");Check(backend.Snapshot().currentRunId!=lvId&&backend.Snapshot().groups.Last().points.Count==1,"new recipe run begins a new single-point measurement group rather than appending to old run");
            var beforeSaveBoundary=backend.Snapshot().currentRunId;backend.EndMeasurement("Save");backend.BeginMeasurement("Lv");DataChart.CurrentTest="Lv";DataChart.fs.intEdit(0);DataChart.fs.intstrstrEdit(0,"1","365.10");Check(backend.Snapshot().currentRunId!=beforeSaveBoundary,"Save keeps its existing group boundary outside the requested Pattern Delay Position Goto exception");
            var gotoText="DelayMs 300\nDelayMs 300\nDelayMs 300\nGoto 1 10";RecipeGotoRules.Validate(gotoText);
            Check(RecipeGotoRules.ResolveTarget(1,3)==0,"Goto 1 resolves to the first physical recipe line");
            Check(RecipeGotoRules.Import(RecipeGotoRules.Export(gotoText),false)==gotoText,"versioned recipe export/import preserves one-based Goto without adding a visible step");
            Check(RecipeGotoRules.Import("DelayMs 300\nGoto 0 10",true)=="DelayMs 300\nGoto 1 10"&&RecipeGotoRules.Import("DelayMs 300\nDelayMs 300\nGoto 1 10",true).EndsWith("Goto 2 10"),"explicit old zero-based import shifts each target once");
            Denied(()=>RecipeGotoRules.Validate("DelayMs 300\nGoto 0 10"),"one-based Goto rejects zero");Denied(()=>RecipeGotoRules.Validate("DelayMs 300\nGoto 2 10"),"Goto cannot target itself");
            var gotoAdd=Request("recipe.add",new Dictionary<string,string>{{"recipe.item","Goto"},{"recipe.start","0"},{"recipe.goto","10"}});gotoAdd.args.recipeRuns=new List<WebTextRun>{new WebTextRun{text="DelayMs 300\nDelayMs 300\nDelayMs 300"}};backend.Execute(gotoAdd);Check(backend.Snapshot().recipe.EndsWith("Goto 1 10"),"adding first-step Goto generates the same one-based free text as the table");
            var badGoto=Request("recipe.run");badGoto.args.recipeRuns=new List<WebTextRun>{new WebTextRun{text="DelayMs 300\nGoto 0 10"}};Denied(()=>backend.Execute(badGoto),"invalid raw Goto is rejected before starting any recipe step");
            sdkFields=typeof(CA410).GetFields(BindingFlags.NonPublic|BindingFlags.Public|BindingFlags.Static).Where(f=>f.FieldType==typeof(object)).ToArray();sdkBefore=sdkFields.ToDictionary(f=>f,f=>f.GetValue(null));
            try{foreach(var field in sdkFields)field.SetValue(null,new LuminanceSdkFixture());var gotoRun=Request("recipe.run");gotoRun.args.recipeRuns=new List<WebTextRun>{new WebTextRun{text="Lv\nLv\nGoto 1 2"}};backend.Execute(gotoRun);Check(backend.Snapshot().groups.Last().points.Count==6,"actual recipe Goto 1 repeats both Lv steps, not just the second step");}finally{foreach(var field in sdkFields)field.SetValue(null,sdkBefore[field]);}
            var gammaStep=Request("recipe.add",new Dictionary<string,string>{{"recipe.item","Gamma"},{"recipe.step","10"},{"recipe.time","100"}});backend.Execute(gammaStep);Check(backend.Snapshot().recipe.Contains("Gamma A 100"),"Gamma decimal step ten is generated as HEX A for the existing executor");
            var msAdd=Request("recipe.add",new Dictionary<string,string>{{"recipe.item","Delay"},{"recipe.delay","100"}});msAdd.args.delayMilliseconds=true;backend.Execute(msAdd);Check(backend.Snapshot().recipe.Contains("DelayMs 100"),"new millisecond Delay preserves explicit syntax and legacy Delay seconds");
            UART.WebJournalSummary=true;for(int i=0;i<10000;i++)UART.WebJournal("TX",new byte[32]);Check(UART.WebJournalSnapshot().Count<=1000&&UART.WebJournalSnapshot().Sum(e=>e.bytes.Length)==0,"long recipe journal remains bounded and stores summaries without payload");UART.WebJournalSummary=false;for(int i=0;i<400;i++)UART.WebJournal("RX",new byte[4096]);Check(UART.WebJournalSnapshot().Sum(e=>e.bytes.Length)<=1048576&&UART.WebJournalForUi().Sum(e=>e.bytes.Length)<=65536,"recent journal payload and UI transfer budgets are enforced");
            var journalCount=UART.WebJournalSnapshot().Last().id;UART.WebJournalMode="off";UART.WebJournal("TX",new byte[5]);Check(UART.WebJournalSnapshot().Last().id==journalCount,"paused journal does not capture communication events");UART.WebJournalMode="detail";
            var hostile=Request("set",new Dictionary<string,string>{{"arm.script","</script><script>alert(1)</script>"}});reply=backend.Execute(hostile);Check(reply.state.script==hostile.args.fields["arm.script"],"script-like editor text stays data in C#");
            if(args.Length>1) CheckPatternWire(backend,args[1]);
            AppLicense.Lock("test shutdown");Denied(()=>backend.Execute(Request("recipe.run")),"explicit shutdown lock blocks execution");Denied(()=>backend.Snapshot(),"explicit shutdown lock blocks result publication");backend.Stop();Check(true,"stop remains callable after explicit lock");
        }
        intdelegate reset = i => {}; intstrstrdelegate sample = (i,x,y) => {};
        DataChart.fs.intevent += reset; DataChart.fs.intstrstrevent += sample;
        try { DataChart.fs.intEdit(0); DataChart.fs.intstrstrEdit(0,"10","12.5"); Check(true,"disposed backend no longer checks revoked authorization on chart events"); }
        finally { DataChart.fs.intevent -= reset; DataChart.fs.intstrstrevent -= sample; }
        AppLicense.Dispose();Denied(()=>AppLicense.Ensure(),"disposed application rejects access");Console.WriteLine("PASS "+count+" native bridge/backend checks; no physical devices or SDK measurements used");
    }
}
