using System;
using System.IO;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace Testplan {
    static class Program {
        [STAThread]
        static void Main() {
            // Keep the entrypoint free of WebView2/vendor type references so load failures are catchable.
            StartupDiagnostics.Write("Main entered; CLR=" + Environment.Version + "; x64=" + Environment.Is64BitProcess);
            AppDomain.CurrentDomain.UnhandledException += (s,e) => StartupDiagnostics.Write("Unhandled: " + e.ExceptionObject);
            try {
                NativeDpi.Initialize();
                Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
                Application.ThreadException += (s,e) => { StartupDiagnostics.Failure(e.Exception); Application.Exit(); };
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                RunWorkspace();
                StartupDiagnostics.Write("Application exited normally.");
            } catch (Exception ex) { StartupDiagnostics.Failure(ex); }
        }
        [MethodImpl(MethodImplOptions.NoInlining)]
        static void RunWorkspace() {
            StartupDiagnostics.Write("Creating workspace.");
            using (var form = new WebWorkspaceForm()) {
                StartupDiagnostics.Write("Workspace constructed; entering message loop.");
                Application.Run(form);
            }
        }
    }
    internal static class NativeDpi {
        [DllImport("user32.dll", SetLastError=true)]
        private static extern bool SetProcessDpiAwarenessContext(IntPtr context);
        [DllImport("user32.dll", SetLastError=true)]
        private static extern bool SetProcessDPIAware();
        [DllImport("user32.dll")]
        private static extern IntPtr GetThreadDpiAwarenessContext();
        [DllImport("user32.dll")]
        private static extern int GetAwarenessFromDpiAwarenessContext(IntPtr context);
        [DllImport("user32.dll")]
        private static extern bool AreDpiAwarenessContextsEqual(IntPtr first, IntPtr second);
        internal static void Initialize() {
            if(Environment.OSVersion.Platform!=PlatformID.Win32NT)return;
            try {
                // Must precede all WinForms windows. A manifest may already have set this;
                // access denied in that case is diagnostic, not a startup failure.
                bool applied=SetProcessDpiAwarenessContext(new IntPtr(-4));
                int error=applied?0:Marshal.GetLastWin32Error();
                var context=GetThreadDpiAwarenessContext();
                StartupDiagnostics.Write("DPI initialization: requested=PerMonitorV2; applied="+applied+
                    "; win32="+error+"; effectiveAwareness="+GetAwarenessFromDpiAwarenessContext(context)+
                    "; effectivePerMonitorV2="+AreDpiAwarenessContextsEqual(context,new IntPtr(-4)));
            } catch(EntryPointNotFoundException) {
                try { StartupDiagnostics.Write("DPI legacy fallback: "+SetProcessDPIAware()); }
                catch(Exception ex) { StartupDiagnostics.Write("DPI fallback: "+ex.Message); }
            } catch(Exception ex) { StartupDiagnostics.Write("DPI initialization: "+ex.Message); }
        }
        internal static void DescribeWindow(Form form) {
            try {
                var screen=Screen.FromHandle(form.Handle);
                StartupDiagnostics.Write("Display: DeviceDpi="+form.DeviceDpi+"; screen="+screen.Bounds+
                    "; workingArea="+screen.WorkingArea+"; client="+form.ClientSize);
            } catch(Exception ex) { StartupDiagnostics.Write("Display diagnostics: "+ex.Message); }
        }
    }
    internal static class StartupDiagnostics {
        internal static string LogPath {
            get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "ElecTest2026", "startup.log"); }
        }
        internal static void Write(string message) {
            try {
                Directory.CreateDirectory(Path.GetDirectoryName(LogPath));
                File.AppendAllText(LogPath, DateTime.UtcNow.ToString("o") + " " + message + Environment.NewLine);
            } catch { /* Diagnostic IO must not stop startup. */ }
        }
        internal static void Failure(Exception error) {
            Write(error.ToString());
            try { MessageBox.Show("程序启动或运行失败：\n" + error.Message + "\n\n请提供完整日志：\n" + LogPath,
                "ElecTest2026 启动诊断", MessageBoxButtons.OK, MessageBoxIcon.Error); } catch { }
        }
    }
}
