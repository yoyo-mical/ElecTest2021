using System;
using System.IO;

namespace Testplan {
    internal static class PackageLayout {
        internal const string ComponentsDirectory = "程序及运行组件";
        internal static string RootFor(string applicationDirectory) {
            var full = Path.GetFullPath(applicationDirectory);
            var pathRoot = Path.GetPathRoot(full);
            if (full.Length > pathRoot.Length) full = full.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
            var directory = new DirectoryInfo(full);
            if (string.Equals(directory.Name, ComponentsDirectory, StringComparison.OrdinalIgnoreCase)) {
                if (directory.Parent == null) throw new IOException("程序组件目录缺少上级目录。");
                return directory.Parent.FullName;
            }
            return directory.FullName; // Existing flat packages remain supported.
        }
        internal static string Root { get { return RootFor(AppDomain.CurrentDomain.BaseDirectory); } }
        internal static string ConfigPath { get { return Path.Combine(Root, "settings.json"); } }
        internal static string ResolveLicensePath(string path) {
            return Path.GetFullPath(Path.IsPathRooted(path) ? path : Path.Combine(Root, path));
        }
    }
}
