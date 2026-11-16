using System;
namespace Testplan {
    // User-selected Chromium page zoom, independent from Windows monitor DPI and font preference.
    internal static class InterfaceScale {
        internal static readonly int[] Choices={100,115,125,150,175,200};
        internal static bool IsSupported(int value){return Array.IndexOf(Choices,value)>=0;}
        internal static int Normalize(int value){return IsSupported(value)?value:100;}
        internal static double Factor(int value){if(!IsSupported(value))throw new ArgumentOutOfRangeException("uiScale","界面缩放可选100/115/125/150/175/200%。");return value/100.0;}
    }
}
