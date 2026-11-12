using System;

namespace Testplan {
    // Presentation only: settings cannot change the product, key or authorization decision.
    internal static class LicenseNotice {
        internal const string FailureTitle = "ElecTest2026 · 授权未通过";
        internal static string Format(string account, string reason, LicenseSettings settings) {
            settings = LicenseSettings.Normalize(settings);
            return "Windows 账号：" + (string.IsNullOrWhiteSpace(account) ? "未知" : account) +
                "\n\n" + reason + "\n\n联系人：" + settings.administrator + "\n" + settings.contact +
                "\n\n修改配置或开通权限后，请重新打开程序。";
        }
    }
}
