using System;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.Linq;
using System.Windows.Forms;
using UiControl=System.Windows.Forms.Control;
namespace Testplan {
    internal sealed class RecipePauseController {
        internal bool Requested {get;private set;}
        internal bool Paused {get;private set;}
        internal void Set(bool value){Requested=value;}
        internal bool Wait(Func<bool> stopped){
            try{while(Requested&&!stopped()){Paused=true;Application.DoEvents();System.Threading.Thread.Sleep(10);}return !stopped();}
            finally{Paused=false;}
        }
    }
    internal static class WebFields {
        internal static void Read(WebState state,string name,UiControl control) {
            var number=control as NumericUpDown;var check=control as CheckBox;
            state.fields[name]=number!=null?(number.Hexadecimal?((int)number.Value).ToString("X",CultureInfo.InvariantCulture):number.Value.ToString(CultureInfo.InvariantCulture)):check!=null?check.Checked.ToString().ToLowerInvariant():control.Text;
            state.enabled[name]=control.Enabled;
            var choice=control as ComboBox;if(choice!=null)state.choices[name]=choice.Items.Cast<object>().Select(x=>x.ToString()).ToArray();
        }
        internal static void Apply(Dictionary<string,string> fields,string key,UiControl control) {
            if(fields==null||!fields.ContainsKey(key))return;
            var value=fields[key]??"";if(value.Length>200000)throw new InvalidOperationException("输入内容过长。");
            var number=control as NumericUpDown;var check=control as CheckBox;var choice=control as ComboBox;
            if(!control.Enabled)return;
            if(number!=null){decimal parsed;int hex;if(number.Hexadecimal){if(!int.TryParse(value.StartsWith("0x",StringComparison.OrdinalIgnoreCase)?value.Substring(2):value,NumberStyles.HexNumber,CultureInfo.InvariantCulture,out hex))throw new InvalidOperationException(key+" 需要 HEX 值。");parsed=hex;}else if(!decimal.TryParse(value,NumberStyles.Number,CultureInfo.InvariantCulture,out parsed))throw new InvalidOperationException(key+" 需要数值。");if(parsed<number.Minimum||parsed>number.Maximum)throw new InvalidOperationException(key+" 超出原控件允许范围。");number.Value=parsed;}
            else if(check!=null){if(value!="true"&&value!="false")throw new InvalidOperationException("复选状态无效。");check.Checked=value=="true";}
            else if(choice!=null){int index=choice.FindStringExact(value);if(index<0)throw new InvalidOperationException(key+" 选项无效。");choice.SelectedIndex=index;}
            else if(control.Text!=value)control.Text=value;
        }
    }
    public partial class UART {
        internal void WebDetach(){sp.DataReceived-=sp_DataReceived;}
        internal void WebInitialize(){UART_Load(this,EventArgs.Empty);WebScan();var handle=Handle;}
        internal void WebScan(){if(sp.IsOpen)throw new InvalidOperationException("请先关闭串口再刷新端口列表。");cbxComPort.Items.Clear();cbxComPort.Items.AddRange(System.IO.Ports.SerialPort.GetPortNames().OrderBy(x=>x).ToArray());if(cbxComPort.Items.Count>0)cbxComPort.SelectedIndex=0;}
        internal void WebRead(WebState state){state.serialConnected=sp.IsOpen;state.serialState=connectionState.Text;state.serialLog="";WebReadRx(state);WebFields.Read(state,"serial.port",cbxComPort);WebFields.Read(state,"serial.baud",cbxBaudRate);WebFields.Read(state,"serial.bits",cbxDataBits);WebFields.Read(state,"serial.stop",cbxStopBits);WebFields.Read(state,"serial.parity",cbxParity);state.fields["serial.send"]=tbxSendData.Text;state.fields["serial.hex"]=rbnSendHex.Checked.ToString().ToLowerInvariant();}
        internal void WebApply(Dictionary<string,string> fields){WebFields.Apply(fields,"serial.port",cbxComPort);WebFields.Apply(fields,"serial.baud",cbxBaudRate);WebFields.Apply(fields,"serial.bits",cbxDataBits);WebFields.Apply(fields,"serial.stop",cbxStopBits);WebFields.Apply(fields,"serial.parity",cbxParity);WebFields.Apply(fields,"serial.send",tbxSendData);if(fields!=null&&fields.ContainsKey("serial.hex")){if(fields["serial.hex"]!="true"&&fields["serial.hex"]!="false")throw new InvalidOperationException("串口显示模式无效。");rbnSendHex.Checked=fields["serial.hex"]=="true";rbnSendStr.Checked=!rbnSendHex.Checked;}}
        internal void WebAction(string operation){switch(operation){case "serial.connect":btnOpenCom_Click(btnOpenCom,EventArgs.Empty);break;case "serial.scan":WebScan();break;case "serial.send":throw new InvalidOperationException("发送必须携带独立格式参数。");case "serial.clear":WebClearRx();break;default:throw new InvalidOperationException("未知串口操作。");}}
    }
    public partial class CA410 {
        private static bool webMeasurementAvailable;
        internal void WebRead(WebState state){state.meterConnected=deviceState=="仪器已连接";state.meterState=deviceState;state.fields["meter.mode"]=radioButton2.Checked?"FMA":radioButton3.Checked?"JEITA":"Color";state.readings=new Dictionary<string,string>{{"lv",webMeasurementAvailable?Lv.ToString():""},{"sx",webMeasurementAvailable?sx.ToString():""},{"sy",webMeasurementAvailable?sy.ToString():""},{"x",webMeasurementAvailable?X.ToString():""},{"y",webMeasurementAvailable?Y.ToString():""},{"z",webMeasurementAvailable?Z.ToString():""},{"jeita",webMeasurementAvailable?JEITA.ToString():""},{"fma",webMeasurementAvailable?FMA.ToString():""}};}
        internal void WebApply(Dictionary<string,string> fields){if(fields!=null&&fields.ContainsKey("meter.mode")){var mode=fields["meter.mode"];if(mode!="Color"&&mode!="FMA"&&mode!="JEITA")throw new InvalidOperationException("测量模式无效。");radioButton1.Checked=mode=="Color";radioButton2.Checked=mode=="FMA";radioButton3.Checked=mode=="JEITA";}}
        internal void WebAction(string operation){switch(operation){case "meter.connect":button1_Click(button1,EventArgs.Empty);break;case "meter.disconnect":button4_Click(button4,EventArgs.Empty);break;case "meter.measure":button2_Click(button2,EventArgs.Empty);break;default:throw new InvalidOperationException("未知仪器操作。");}}
    }
    public partial class ARMCode {
        internal void WebDetach(){fs.strevent-=codeEditControl;fs.strevent1-=Bestvcomcode;fs.intintstrstrevent-=dataAdd;fs.intstrevent-=dataColAdd;fs.strstrevent-=saveCsv;}
        internal bool WebHasSheet {get{return dataGridView2.Columns.Count>0;}}
        internal void WebRead(WebState state){state.script=richTextBox1.Text;var values=new[]{numericUpDown1,numericUpDown2,numericUpDown3,numericUpDown4,numericUpDown5,numericUpDown6};var names=new[]{"vgh","vgl","vcom","ckv","ckh","eq"};for(int i=0;i<6;i++)WebFields.Read(state,"arm."+names[i],values[i]);state.sheetColumns=dataGridView2.Columns.Cast<DataGridViewColumn>().Select(c=>c.HeaderText).ToArray();foreach(DataGridViewRow row in dataGridView2.Rows)if(!row.IsNewRow)state.sheet.Add(row.Cells.Cast<DataGridViewCell>().Select(c=>Convert.ToString(c.Value)).ToArray());}
        internal void WebApply(Dictionary<string,string> fields){var values=new[]{numericUpDown1,numericUpDown2,numericUpDown3,numericUpDown4,numericUpDown5,numericUpDown6};var names=new[]{"vgh","vgl","vcom","ckv","ckh","eq"};for(int i=0;i<6;i++)WebFields.Apply(fields,"arm."+names[i],values[i]);WebFields.Apply(fields,"arm.script",richTextBox1);}
        internal void WebAction(string operation,WebArguments args){richTextBox1.Select(Math.Max(0,Math.Min(args.selectionStart,richTextBox1.TextLength)),Math.Max(0,Math.Min(args.selectionLength,richTextBox1.TextLength-Math.Max(0,Math.Min(args.selectionStart,richTextBox1.TextLength)))));switch(operation){case "arm.format":pictureBox1_Click(pictureBox1,EventArgs.Empty);break;case "arm.comment":pictureBox5_Click(pictureBox5,EventArgs.Empty);break;case "arm.download":pictureBox2_Click(pictureBox2,EventArgs.Empty);break;case "arm.clear":pictureBox4_Click(pictureBox4,EventArgs.Empty);break;case "sheet.export":pictureBox6_Click(pictureBox6,EventArgs.Empty);break;case "sheet.clear":pictureBox3_Click(pictureBox3,EventArgs.Empty);break;default:throw new InvalidOperationException("未知脚本操作。");}}
    }
    public partial class Control {
        internal void WebDetach(){fs.strevent-=patterntext;}
        internal void WebInitialize(){Control_Load(this,EventArgs.Empty);var handle=Handle;}
        internal void WebRead(WebState state){state.recipe=richTextBox1.Text;state.currentLine=currentLineNum;WebFields.Read(state,"recipe.item",comboBox1);WebFields.Read(state,"recipe.preset",comboBox2);WebFields.Read(state,"recipe.start",numericUpDown1);WebFields.Read(state,"recipe.end",numericUpDown2);WebFields.Read(state,"recipe.step",numericUpDown4);WebFields.Read(state,"recipe.delay",numericUpDown3);WebFields.Read(state,"recipe.time",numericUpDown5);WebFields.Read(state,"recipe.goto",numericUpDown6);WebFields.Read(state,"recipe.pattern",textBox1);WebFields.Read(state,"recipe.download",textBox3);WebFields.Read(state,"recipe.path",textBox2);WebFields.Read(state,"recipe.downcom",checkBox1);}
        internal void WebApply(WebArguments args){var fields=args.fields;WebFields.Apply(fields,"recipe.item",comboBox1);WebFields.Apply(fields,"recipe.preset",comboBox2);WebFields.Apply(fields,"recipe.start",numericUpDown1);WebFields.Apply(fields,"recipe.end",numericUpDown2);WebFields.Apply(fields,"recipe.step",numericUpDown4);WebFields.Apply(fields,"recipe.delay",numericUpDown3);WebFields.Apply(fields,"recipe.time",numericUpDown5);WebFields.Apply(fields,"recipe.goto",numericUpDown6);WebFields.Apply(fields,"recipe.pattern",textBox1);WebFields.Apply(fields,"recipe.download",textBox3);WebFields.Apply(fields,"recipe.path",textBox2);WebFields.Apply(fields,"recipe.downcom",checkBox1);
            if(args.recipeRuns!=null){if(args.recipeRuns.Count>10000||args.recipeRuns.Sum(r=>r==null||r.text==null?0:r.text.Length)>200000)throw new InvalidOperationException("配方过长。");foreach(var run in args.recipeRuns)if(run==null||run.text==null)throw new InvalidOperationException("配方格式无效。");var text=string.Concat(args.recipeRuns.Select(r=>r.text));if(text!=richTextBox1.Text||args.recipeRuns.Any(r=>r.bold||r.italic||!string.IsNullOrEmpty(r.color))){richTextBox1.Clear();foreach(var run in args.recipeRuns){richTextBox1.SelectionFont=new Font("Consolas",10f,(run.bold?FontStyle.Bold:FontStyle.Regular)|(run.italic?FontStyle.Italic:FontStyle.Regular));Color color=Color.Black;if(!string.IsNullOrEmpty(run.color)&&System.Text.RegularExpressions.Regex.IsMatch(run.color,"^#[0-9a-fA-F]{6}$"))color=ColorTranslator.FromHtml(run.color);richTextBox1.SelectionColor=color;richTextBox1.AppendText(run.text);}}}
        }
        internal List<WebTextRun> WebRichText(){var runs=new List<WebTextRun>();int start=richTextBox1.SelectionStart,length=richTextBox1.SelectionLength;var text=richTextBox1.Text;WebTextRun last=null;int runStart=0;for(int i=0;i<text.Length;i++){richTextBox1.Select(i,1);var font=richTextBox1.SelectionFont;var selectedColor=richTextBox1.SelectionColor;var color="#"+selectedColor.R.ToString("X2")+selectedColor.G.ToString("X2")+selectedColor.B.ToString("X2");if(last==null||last.bold!=(font!=null&&font.Bold)||last.italic!=(font!=null&&font.Italic)||last.color!=color){if(last!=null)last.text=text.Substring(runStart,i-runStart);runStart=i;last=new WebTextRun{text="",bold=font!=null&&font.Bold,italic=font!=null&&font.Italic,color=color};runs.Add(last);}}if(last!=null)last.text=text.Substring(runStart);richTextBox1.Select(start,length);return runs;}
        private readonly RecipePauseController pauseController=new RecipePauseController();
        internal bool WebPauseRequested {get{return pauseController.Requested;}}
        internal bool WebPaused {get{return pauseController.Paused;}}
        internal void WebSetPause(bool value){pauseController.Set(value);}
        private bool WebCheckpoint(){return pauseController.Wait(()=>ns1==1&&ns2==1&&ns3==1);}
        internal void WebStop(){pauseController.Set(false);ns1=ns2=ns3=1;}
        internal void WebAction(string operation,WebArguments args){richTextBox1.Select(Math.Max(0,Math.Min(args.selectionStart,richTextBox1.TextLength)),Math.Max(0,Math.Min(args.selectionLength,richTextBox1.TextLength-Math.Max(0,Math.Min(args.selectionStart,richTextBox1.TextLength)))));currentLineNum=richTextBox1.GetLineFromCharIndex(richTextBox1.SelectionStart);switch(operation){case "recipe.run":WebStop();pictureBox1_Click_1(pictureBox1,EventArgs.Empty);break;case "recipe.current":WebStop();pictureBox10_Click(pictureBox10,EventArgs.Empty);break;case "recipe.step":WebStop();pictureBox4_Click(pictureBox4,EventArgs.Empty);break;case "recipe.format":pictureBox2_Click(pictureBox2,EventArgs.Empty);break;case "recipe.add":pictureBox3_Click(pictureBox3,EventArgs.Empty);break;case "recipe.up":pictureBox8_Click(pictureBox8,EventArgs.Empty);break;case "recipe.down":pictureBox9_Click(pictureBox9,EventArgs.Empty);break;case "recipe.clear":pictureBox5_Click(pictureBox5,EventArgs.Empty);break;case "recipe.import":pictureBox6_Click(pictureBox6,EventArgs.Empty);break;case "recipe.export":pictureBox7_Click(pictureBox7,EventArgs.Empty);break;case "recipe.browse":button1_Click(button1,EventArgs.Empty);break;default:throw new InvalidOperationException("未知配方操作。");}}
    }
    public partial class Pattern {
        internal void WebRead(WebState state){WebFields.Read(state,"pattern.width",textBox1);WebFields.Read(state,"pattern.height",textBox2);WebFields.Read(state,"pattern.red",numericUpDown1);WebFields.Read(state,"pattern.green",numericUpDown2);WebFields.Read(state,"pattern.blue",numericUpDown3);WebFields.Read(state,"pattern.back",numericUpDown4);WebFields.Read(state,"pattern.gray",numericUpDown5);state.fields["pattern.selected"]=boxtemp!=null?boxtemp.Name:"";}
        internal void WebApply(Dictionary<string,string> fields){WebFields.Apply(fields,"pattern.width",textBox1);WebFields.Apply(fields,"pattern.height",textBox2);WebFields.Apply(fields,"pattern.red",numericUpDown1);WebFields.Apply(fields,"pattern.green",numericUpDown2);WebFields.Apply(fields,"pattern.blue",numericUpDown3);WebFields.Apply(fields,"pattern.back",numericUpDown4);WebFields.Apply(fields,"pattern.gray",numericUpDown5);}
        internal void WebAction(string operation,WebArguments args){if(operation=="pattern.select"){var image=patternLibrary.Controls.OfType<PictureBox>().SingleOrDefault(p=>p.Name==args.pattern);if(image==null)throw new InvalidOperationException("未知原图案。");pictureBox1_Click_1(image,EventArgs.Empty);}else if(operation=="pattern.rgb")label3_Click(label3,EventArgs.Empty);else if(operation=="pattern.gray")label7_Click(label7,EventArgs.Empty);else if(operation=="pattern.back")label6_Click(label6,EventArgs.Empty);else throw new InvalidOperationException("未知图案操作。");}
    }
}
