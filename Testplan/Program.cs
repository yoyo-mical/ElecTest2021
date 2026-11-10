using System;
using System.IO;
using System.Runtime.CompilerServices;
using System.Windows.Forms;

namespace Testplan {
    static class Program {
        [STAThread]
        static void Main() {
            // Keep the entrypoint free of WebView2/vendor type references so load failures are catchable.
            StartupDiagnostics.Write("Main entered; CLR=" + Environment.Version + "; x64=" + Environment.Is64BitProcess);
            AppDomain.CurrentDomain.UnhandledException += (s,e) => StartupDiagnostics.Write("Unhandled: " + e.ExceptionObject);
            try {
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
