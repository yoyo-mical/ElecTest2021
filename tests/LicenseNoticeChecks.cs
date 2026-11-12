using System;
using SharedAuthorization;
using Testplan;
class LicenseNoticeChecks {
 static void Main(){
  var settings=JsonCodec.Deserialize<LicenseSettings>("{\"licensePath\":\"licenses/electrical.json\",\"administrator\":\"Team Admin\",\"contact\":\"Email: test@example.invalid\\n仅作为测试\"}");
  var notice=LicenseNotice.Format("TEST-PC\\user","账号未授权或已停用。",settings);
  if(!notice.Contains("Windows 账号：TEST-PC\\user")||!notice.Contains("联系人：Team Admin")||!notice.Contains("账号未授权或已停用。")||!notice.Contains("Email: test@example.invalid\n仅作为测试")||!notice.Contains("请重新打开程序"))throw new Exception("Notice content mismatch");
  foreach(var raw in new[]{"{}","{\"administrator\":null,\"contact\":\"  \"}"}){
   var normalized=LicenseSettings.Normalize(JsonCodec.Deserialize<LicenseSettings>(raw));
   if(normalized.administrator!="Wuhao Studio"||normalized.licensePath!=""||string.IsNullOrWhiteSpace(normalized.contact))throw new Exception("Missing-field defaults lost");
  }
  if(!LicenseNotice.Format("", "授权已到期。",null).Contains("Windows 账号：未知"))throw new Exception("Unknown account fallback");
  var hostile=JsonCodec.Deserialize<LicenseSettings>("{\"product\":\"SimTimingTools\",\"authorized\":true,\"administrator\":\"<script>text</script>\"}");
  if(!LicenseNotice.Format("TEST","拒绝",hostile).Contains("<script>text</script>"))throw new Exception("Presentation text changed");
  bool denied=false;try{AppLicense.Ensure();}catch(UnauthorizedAccessException){denied=true;}
  if(!denied)throw new Exception("Presentation config must not authorize operations");
  Console.WriteLine("PASS Sim-style account/reason/contact/restart message, JSON defaults, multiline text, unknown-account fallback, config cannot grant access");
 }
}
