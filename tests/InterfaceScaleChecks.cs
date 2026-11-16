using System;
using SharedAuthorization;
using Testplan;
class InterfaceScaleChecks {
 static void Main(){
  var old=LicenseSettings.Normalize(JsonCodec.Deserialize<LicenseSettings>("{\"licensePath\":\"old-license.json\",\"administrator\":\"Admin\",\"contact\":\"Contact\"}"));
  if(old.uiScale!=100||old.licensePath!="old-license.json")throw new Exception("Old settings compatibility");
  var adjusted=LicenseSettings.Normalize(JsonCodec.Deserialize<LicenseSettings>("{\"licensePath\":\"share/license.json\",\"uiScale\":125,\"administrator\":\"Admin\",\"contact\":\"Contact\"}"));
  var restored=LicenseSettings.Normalize(JsonCodec.Deserialize<LicenseSettings>(JsonCodec.Serialize(adjusted)));
  if(restored.uiScale!=125||restored.licensePath!=adjusted.licensePath||restored.administrator!="Admin"||restored.contact!="Contact"||Math.Abs(InterfaceScale.Factor(restored.uiScale)-1.25)>1e-12)throw new Exception("Scale persistence must preserve license/contact settings");
  foreach(var n in new[]{-100,0,1,124,9999}){var bad=LicenseSettings.Normalize(JsonCodec.Deserialize<LicenseSettings>("{\"uiScale\":"+n+"}"));if(bad.uiScale!=100)throw new Exception("Invalid settings fallback");bool denied=false;try{InterfaceScale.Factor(n);}catch(ArgumentOutOfRangeException){denied=true;}if(!denied)throw new Exception("Out of allowlist scale accepted");}
  Console.WriteLine("PASS legacy settings default, 125% roundtrip with unchanged license/contact, invalid stored fallback and invalid native zoom rejection");
 }
}
