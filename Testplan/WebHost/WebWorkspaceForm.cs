using System;
using System.Drawing;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
namespace Testplan {
    public sealed class WebWorkspaceForm : Form {
        internal const string AppUrl="https://electest.local/index.html";
        private WebView2 browser;
        private WorkspaceBackend backend;
        private readonly Timer stateTimer=new Timer{Interval=500};
        private string path="",lastError="";
        private LicenseSettings licenseSettings = new LicenseSettings();
        private bool closed,refreshing,ready,authorized,projectDialogOpen,operationQueued,cancelQueued,closeApproved,closePending,closePrompt;
        private readonly Label failure=new Label{Dock=DockStyle.Fill,TextAlign=ContentAlignment.MiddleCenter,Visible=false,Padding=new Padding(30)};
        public WebWorkspaceForm(){
            Text="ElecTest2026 · Design by Wuhao Studio";Font=new Font("Segoe UI",9f);AutoScaleMode=AutoScaleMode.Dpi;AutoScaleDimensions=new SizeF(96,96);MinimumSize=new Size(900,650);Size=new Size(1600,980);StartPosition=FormStartPosition.CenterScreen;
            var work=Screen.FromControl(this).WorkingArea;Size=new Size(Math.Min(1600,work.Width),Math.Min(980,work.Height));
            try{Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);}catch(Exception ex){StartupDiagnostics.Write("Icon loading: "+ex.Message);}
            Controls.Add(failure);AppLicense.Locked+=OnLocked;
            Shown+=async(s,e)=>await StartBrowser();
            stateTimer.Tick+=(s,e)=>{PushState();if(closePending&&!Working)Close();};
            FormClosing+=ConfirmClosing;
            FormClosed+=(s,e)=>{closed=true;stateTimer.Dispose();AppLicense.Locked-=OnLocked;if(backend!=null)backend.Dispose();AppLicense.Dispose();if(browser!=null)browser.Dispose();};
        }
        protected override void OnShown(EventArgs e) {
            base.OnShown(e);
            NativeDpi.DescribeWindow(this);
        }
        protected override void OnDpiChanged(DpiChangedEventArgs e) {
            base.OnDpiChanged(e);
            // Let WinForms/WebView2 resize natively; never scale the whole page as a bitmap.
            NativeDpi.DescribeWindow(this);
            if(browser!=null)browser.PerformLayout();
        }
        private bool Working {get{return operationQueued||(backend!=null&&backend.Busy);}}
        private void ConfirmClosing(object sender,FormClosingEventArgs e){
            if(closeApproved){if(Working){e.Cancel=true;closePending=true;cancelQueued=true;if(backend!=null)backend.Stop();}return;}
            e.Cancel=true;if(closePrompt)return;closePrompt=true;
            bool accepted;
            try{accepted=MessageBox.Show(this,"确认退出 ElecTest2026？\n\n"+(Working?"当前操作正在进行。确认后将请求停止，等待本次设备步骤安全返回后退出。\n\n":"")+"未保存的编辑和测量记录不会自动保留。", "ElecTest2026 · 退出确认",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)==DialogResult.Yes;}
            finally{closePrompt=false;}
            if(!accepted)return;
            closeApproved=true;closePending=true;cancelQueued=true;if(backend!=null)backend.Stop();
            lastError="正在等待当前步骤结束后退出。";PushState();if(!Working)BeginInvoke(new Action(Close));
        }
        private async Task StartBrowser(){
            StartupDiagnostics.Write("Starting WebView2 initialization.");
            try{
                WebIntegrity.Ensure();
                StartupDiagnostics.Write("Web integrity passed.");
                licenseSettings=AppLicense.ReadSettings();
                path=licenseSettings.licensePath;
                try{await RefreshAuthorization(path,false);}catch(Exception ex){lastError=ex.Message;}
                var assets=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"Web");
                if(!File.Exists(Path.Combine(assets,"index.html")))throw new IOException("缺少 Web 界面文件，请完整解压程序包。");
                string userData=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ElecTest2026","WebView2");
                Exception last=null;
                foreach(var runtime in BrowserRuntime.Candidates(AppDomain.CurrentDomain.BaseDirectory)){
                    var view=new WebView2{Dock=DockStyle.Fill};Controls.Add(view);
                    try{var environment=await BrowserRuntime.Create(runtime,userData);await view.EnsureCoreWebView2Async(environment);browser=view;last=null;break;}
                    catch(Exception ex){StartupDiagnostics.Write("WebView2 runtime attempt failed: "+ex);last=ex;Controls.Remove(view);view.Dispose();}
                }
                if(last!=null||browser==null)throw new InvalidOperationException("无法启动 WebView2。请安装 Microsoft Edge WebView2 Runtime，或随包提供完整 x86 WebView2Runtime 目录。",last);
                browser.ZoomFactor=InterfaceScale.Factor(licenseSettings.uiScale);var core=browser.CoreWebView2;

                core.Settings.AreDevToolsEnabled=false;core.Settings.AreDefaultContextMenusEnabled=false;core.Settings.IsStatusBarEnabled=false;core.Settings.AreHostObjectsAllowed=false;core.Settings.IsZoomControlEnabled=false;
                core.SetVirtualHostNameToFolderMapping("electest.local",assets,CoreWebView2HostResourceAccessKind.DenyCors);
                core.NavigationStarting+=(s,e)=>{if(e.Uri!=AppUrl)e.Cancel=true;};
                core.NewWindowRequested+=(s,e)=>e.Handled=true;
                core.PermissionRequested+=(s,e)=>e.State=CoreWebView2PermissionState.Deny;
                core.DownloadStarting+=(s,e)=>e.Cancel=true; // Only the original C# export/save paths may write user files.
                core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
                core.WebResourceRequested+=(s,e)=>{Uri uri;if(!Uri.TryCreate(e.Request.Uri,UriKind.Absolute,out uri)||uri.Scheme!="https"||uri.Host!="electest.local"){e.Response=core.Environment.CreateWebResourceResponse(new MemoryStream(),403,"Forbidden","");}};
                core.WebMessageReceived+=OnMessage;
                core.NavigationCompleted+=(s,e)=>{ready=e.IsSuccess;if(e.IsSuccess)browser.ZoomFactor=InterfaceScale.Factor(licenseSettings.uiScale);if(!ready)ShowFailure("本地界面加载失败："+e.WebErrorStatus);};
                StartupDiagnostics.Write("WebView2 ready; navigating local interface.");
                core.Navigate(AppUrl);browser.BringToFront();stateTimer.Start();
            }catch(Exception ex){StartupDiagnostics.Write(ex.ToString());ShowAuthorizationNotice(ex.Message,"ElecTest2026 · 启动未完成");ShowFailure(ex.Message+(ex.InnerException!=null?"\n"+ex.InnerException.Message:""));}
        }
        private void ShowFailure(string message){failure.Text=message;failure.Visible=true;failure.BringToFront();}
        private async Task RefreshAuthorization(string newPath,bool save){
            if(authorized)return; // Startup-only policy; no revalidation while running.
            if(refreshing)throw new InvalidOperationException("授权检查正在进行。");
            if(backend!=null&&backend.Busy)throw new InvalidOperationException("请先停止配方再检查授权。");
            refreshing=true;
            bool licenseChecked=false;
            try{licenseSettings=AppLicense.ReadSettings();await AppLicense.RefreshAsync(newPath);licenseChecked=true;if(closed)return;if(save)AppLicense.SavePath(newPath);if(backend==null)backend=new WorkspaceBackend();authorized=true;path=newPath;lastError="";}
            catch(Exception ex){
                AppLicense.Lock(ex.Message);
                var detail=licenseChecked?"授权校验已通过，但程序初始化未完成：\n"+ex.Message:ex.Message;
                ShowAuthorizationNotice(detail,licenseChecked?"ElecTest2026 · 启动未完成":LicenseNotice.FailureTitle);
                throw;
            }
            finally{refreshing=false;}
        }
        private static string DisplayAccount(){try{return AppLicense.Account;}catch{return "未知";}}
        private void ShowAuthorizationNotice(string reason,string title){
            MessageBox.Show(this,LicenseNotice.Format(DisplayAccount(),reason,licenseSettings),title,MessageBoxButtons.OK,MessageBoxIcon.Warning);
        }
        private WebState State(){
            if(authorized&&backend!=null){try{var state=backend.Snapshot();state.uiScale=licenseSettings.uiScale;state.configuredPath=path;state.error=lastError;state.administrator=licenseSettings.administrator;state.contact=licenseSettings.contact;return state;}catch(Exception ex){lastError=ex.Message;}}
            return new WebState{authorized=false,uiScale=licenseSettings.uiScale,configuredPath=path,error=lastError,account=DisplayAccount(),administrator=licenseSettings.administrator,contact=licenseSettings.contact};
        }
        private void Post(WebReply reply){if(!closed&&ready&&browser!=null&&browser.CoreWebView2!=null)browser.CoreWebView2.PostWebMessageAsJson(WebJson.Encode(reply));}
        private void PushState(){Post(new WebReply{type="state",ok=true,state=State()});}
        private void OnLocked(string reason){authorized=false;lastError=reason;if(backend!=null)backend.Stop();if(InvokeRequired){BeginInvoke(new Action(PushState));}else PushState();}
        private bool resultExportOpen;
        private Task SaveResultSnapshot(string csv){
            if(resultExportOpen)throw new InvalidOperationException("已有导出窗口，请先完成该次导出。");
            resultExportOpen=true;var completion=new TaskCompletionSource<bool>();
            // This STA owns only the dialog and immutable snapshot, never controls or devices.
            var worker=new System.Threading.Thread(()=>{
                try {using(var dialog=new SaveFileDialog{Filter="CSV files (*.csv)|*.csv",FileName="ElecTest2026-results.csv",DefaultExt="csv",AddExtension=true}){
                    if(dialog.ShowDialog()==DialogResult.OK)File.WriteAllText(dialog.FileName,csv,new System.Text.UTF8Encoding(true));
                }completion.SetResult(true);}catch(Exception ex){completion.SetException(ex);}
            });worker.IsBackground=true;worker.SetApartmentState(System.Threading.ApartmentState.STA);worker.Start();
            return FinishExport(completion.Task);
        }
        private async Task FinishExport(Task task){try{await task;}finally{resultExportOpen=false;}}
        private string projectPath=Path.Combine(PackageLayout.Root,"project-config.json");
        private string candidatePath,candidateText,loadedText;
        private static string ReadProject(string file){
            if(!File.Exists(file))return null;
            if(new FileInfo(file).Length>4*1024*1024)throw new IOException("项目文件超过 4 MB。");
            return File.ReadAllText(file);
        }
        private WebReply HandleProject(WebRequest request){
            var reply=new WebReply{id=request.id,ok=true};
            switch(request.operation){
            case "project.load":
                candidatePath=projectPath;
                candidateText=ReadProject(projectPath);
                reply.path=candidatePath;reply.projectJson=candidateText;break;
            case "project.pick":
                using(var dialog=new OpenFileDialog{Filter="项目配置 JSON|*.json"}){
                    if(dialog.ShowDialog(this)!=DialogResult.OK)break;
                    candidatePath=dialog.FileName;candidateText=ReadProject(candidatePath);
                    reply.path=candidatePath;reply.projectJson=candidateText;
                }
                break;
            case "project.activate":
                if(candidatePath==null||request.args.path!=candidatePath)throw new IOException("请重新打开项目文件。");
                projectPath=candidatePath;loadedText=candidateText;candidatePath=null;break;
            case "project.write":
                var text=request.args.text;
                if(String.IsNullOrEmpty(text)||System.Text.Encoding.UTF8.GetByteCount(text)>4*1024*1024)throw new IOException("项目配置大小无效。");
                var temp=projectPath+"."+Guid.NewGuid().ToString("N")+".tmp";
                try{
                    using(var guard=new FileStream(projectPath+".lock",FileMode.OpenOrCreate,FileAccess.Write,FileShare.None,1,FileOptions.DeleteOnClose)){
                        if(ReadProject(projectPath)!=loadedText)throw new IOException("配置文件已在外部修改，请重新加载后保存。");
                        File.WriteAllText(temp,text,new System.Text.UTF8Encoding(false));
                        if(File.Exists(projectPath))File.Replace(temp,projectPath,projectPath+".bak");
                        else File.Move(temp,projectPath);
                        loadedText=text;
                    }
                }finally{if(File.Exists(temp))File.Delete(temp);}
                break;
            default:throw new InvalidOperationException("未知项目操作。");
            }
            return reply;
        }
        private async void OnMessage(object sender,CoreWebView2WebMessageReceivedEventArgs e){
            if(e.Source!=AppUrl||closed)return;
            ready=true;
            WebRequest request=null;
            try{
                var json=e.TryGetWebMessageAsString();if(json==null||json.Length>12*1024*1024)throw new InvalidOperationException("本机请求过大。");
                request=WebJson.Decode<WebRequest>(json);if(request==null||string.IsNullOrEmpty(request.id)||request.id.Length>80||string.IsNullOrEmpty(request.operation))throw new InvalidOperationException("本机请求无效。");
                var args=request.args??new WebArguments();
                if(request.operation=="hello"){Post(new WebReply{id=request.id,ok=true,state=State()});return;}
                if(request.operation=="authorize"){await RefreshAuthorization(args.path??path,args.savePath);Post(new WebReply{id=request.id,ok=true,state=State()});return;}
                if(request.operation=="stop"){if(operationQueued)cancelQueued=true;if(backend!=null)backend.Stop();Post(new WebReply{id=request.id,ok=true,state=State()});return;}
                if(request.operation=="disconnect"){if(backend!=null){if(backend.Busy){backend.Stop();throw new InvalidOperationException("停止请求已提交；请待当前设备调用返回后再次断开。");}backend.Disconnect();}Post(new WebReply{id=request.id,ok=true,state=State()});return;}
                if(request.operation=="exit"){Post(new WebReply{id=request.id,ok=true,state=State()});BeginInvoke(new Action(Close));return;}
                if(request.operation=="pause"||request.operation=="resume"){AppLicense.Ensure();if(backend==null)throw new InvalidOperationException("尚未初始化。");backend.Pause(request.operation=="pause");Post(new WebReply{id=request.id,ok=true,state=State()});return;}
                AppLicense.Ensure();if(backend==null)throw new UnauthorizedAccessException("请先完成授权检查。");
                if(request.operation.StartsWith("project.",StringComparison.Ordinal)){
                    if(backend.Busy||operationQueued||projectDialogOpen)throw new InvalidOperationException("请先完成当前操作。");
                    projectDialogOpen=true;
                    try{
                        await Task.Yield();
                        if(!closed)Post(HandleProject(request));
                    }finally{projectDialogOpen=false;}
                    return;
                }
                if(request.operation=="clipboard.copy"){if((args.text??"").Length>300000)throw new InvalidOperationException("复制内容过长。");if(!string.IsNullOrEmpty(args.text))Clipboard.SetText(args.text);Post(new WebReply{id=request.id,ok=true,state=State()});return;}
                if(request.operation=="ui.scale") { InterfaceScale.Factor(args.uiScale);AppLicense.SaveUiScale(args.uiScale);licenseSettings.uiScale=args.uiScale;browser.ZoomFactor=InterfaceScale.Factor(args.uiScale);Post(new WebReply{id=request.id,ok=true,state=State()});return; }
                if(request.operation=="recipe.browse"){if(backend.Busy)throw new InvalidOperationException("运行时不能选择文件。");string chosen=null;if(args.scope=="save"){using(var dialog=new FolderBrowserDialog())if(dialog.ShowDialog(this)==DialogResult.OK)chosen=dialog.SelectedPath;}else{using(var dialog=new OpenFileDialog{Filter="脚本文件|*.txt;*.arm|所有文件|*.*"})if(dialog.ShowDialog(this)==DialogResult.OK)chosen=dialog.FileName;}Post(new WebReply{id=request.id,ok=true,path=chosen,state=State()});return;}
                if(request.operation=="results.export"){
                    var csv=backend.ExportSnapshot(args);if(string.IsNullOrEmpty(csv))throw new InvalidOperationException("没有可导出的已结束测量数据。");
                    await SaveResultSnapshot(csv);Post(new WebReply{id=request.id,ok=true,state=State()});return;
                }
                if(WorkspaceBackend.ResultEdit(request.operation)){Post(backend.Execute(request));return;}
                if(backend.Busy&&WorkspaceBackend.IsPatternOperation(request.operation)){
                    var pausedRequest=request;
                    BeginInvoke(new Action(()=>{if(closed)return;try{Post(backend.ExecutePausedPattern(pausedRequest));}catch(Exception ex){Post(new WebReply{id=pausedRequest.id,ok=false,error=ex.Message,state=State()});}}));return;
                }
                if(operationQueued||backend.Busy)throw new InvalidOperationException("当前操作仍在执行，请先停止或等待返回。");
                // Unwind WebView2's message callback before running legacy STA code.
                // DoEvents in the original flow can then deliver later stop messages.
                operationQueued=true;cancelQueued=false;
                var scheduled=request;
                BeginInvoke(new Action(()=>{
                    operationQueued=false;
                    if(closed)return;
                    if(cancelQueued){cancelQueued=false;Post(new WebReply{id=scheduled.id,ok=true,state=State()});if(closePending)BeginInvoke(new Action(Close));return;}
                    try{Post(backend.Execute(scheduled,this));}
                    catch(Exception ex){Post(new WebReply{id=scheduled.id,ok=false,error=ex.Message,state=State()});}
                    if(closePending)BeginInvoke(new Action(Close));
                }));
            }catch(Exception ex){
                if(request!=null&&request.operation.StartsWith("project.",StringComparison.Ordinal))StartupDiagnostics.Write(request.operation+": "+ex);
                Post(new WebReply{id=request!=null?request.id:"",ok=false,error=ex.Message,state=State()});
            }
        }
    }
}
