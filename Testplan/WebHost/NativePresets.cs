using System;
using System.Collections.Generic;
namespace Testplan {
    public partial class Pattern {
        // Reviewed allowlist from FPGA PDF / UART workbook. No browser-provided command bytes.
        internal static readonly Dictionary<string,string> WebPresetCommands=new Dictionary<string,string>{
            {"preset.gray64","AA0200000040004000400F001248"},
            {"preset.gray32","AA0200000020002000200F001248"},
            {"preset.r100","AA0200000064000000000F001248"},
            {"preset.g100","AA0200000000006400000F001248"},
            {"preset.b100","AA0200000000000000640F001248"},
            {"preset.bar127","AA020045007F00000F001248"},
            {"preset.bar64","AA020045004000000F001248"},
            {"preset.halfblack","AA02005E007F00000F001248"},
            {"preset.halfwhite","AA02005E007F00FF0F001248"},
            {"preset.chess8x6","AA02004D0F001248"},
            {"preset.blackwhiteblack","AA02007E000000FF00000F001248"},
        };
        private string webSelectedPreset="";
        internal void WebPreset(string id){string command;if(id==null||!WebPresetCommands.TryGetValue(id,out command))throw new InvalidOperationException("该图案没有已确认的发送映射，仅可预览。");UART.WebWriteBytes(SerialPayload.Parse(command,"HEX","none"));webSelectedPreset=id;}
    }
}
