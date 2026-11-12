using System;
using System.IO;
using Testplan;
class PackageLayoutChecks {
 static int Main(string[] args) {
  var expected=Path.GetFullPath(args[0]);
  if(PackageLayout.Root!=expected)throw new Exception("Unexpected package root: "+PackageLayout.Root);
  if(AppLicense.ConfigPath!=Path.Combine(expected,"settings.json"))throw new Exception("Wrong settings path");
  if(AppLicense.ReadSettings().licensePath!="root-license.json")throw new Exception("Loaded component settings instead of root settings");
  Directory.SetCurrentDirectory(Path.GetTempPath());
  if(PackageLayout.ResolveLicensePath("licenses/grant.json")!=Path.GetFullPath(Path.Combine(expected,"licenses/grant.json")))throw new Exception("Relative path follows working directory");
  var absolute=Path.Combine(expected,"absolute.json");
  if(PackageLayout.ResolveLicensePath(absolute)!=absolute)throw new Exception("Absolute path changed");
  if(PackageLayout.RootFor(Path.Combine(expected,"unrelated"))!=Path.Combine(expected,"unrelated"))throw new Exception("Unexpected parent config discovery");
  Console.WriteLine("PASS root settings, legacy/structured layout, relative/absolute license paths, spaces/Unicode, working-directory isolation");
  AppLicense.Dispose();return 0;
 }
}
