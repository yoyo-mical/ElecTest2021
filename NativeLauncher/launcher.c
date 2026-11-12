#ifndef UNICODE
#define UNICODE
#endif
#ifndef _UNICODE
#define _UNICODE
#endif
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <wchar.h>

#define CAPACITY 32768
static int fail(const wchar_t *message) {
    MessageBoxW(NULL,message,L"ElecTest2026",MB_OK|MB_ICONERROR);
    return 1;
}
static BOOL framework_ready(void) {
    HKEY key; DWORD release=0,size=sizeof(release),type=0;
    if(RegOpenKeyExW(HKEY_LOCAL_MACHINE,L"SOFTWARE\\Microsoft\\NET Framework Setup\\NDP\\v4\\Full",0,KEY_READ|KEY_WOW64_32KEY,&key)!=ERROR_SUCCESS)return FALSE;
    LONG result=RegQueryValueExW(key,L"Release",NULL,&type,(LPBYTE)&release,&size);
    RegCloseKey(key);
    return result==ERROR_SUCCESS&&type==REG_DWORD&&release>=528040;
}
int WINAPI wWinMain(HINSTANCE instance,HINSTANCE previous,PWSTR arguments,int show) {
    wchar_t root[CAPACITY],exe[CAPACITY],config[CAPACITY],message[1024];
    DWORD size=GetModuleFileNameW(NULL,root,CAPACITY);
    if(!size||size>=CAPACITY)return fail(L"无法获取程序目录。请完整解压后运行 ElecTest2026.exe。");
    wchar_t *last=wcsrchr(root,L'\\');
    if(!last)return fail(L"无法获取程序所在目录。");
    *last=L'\0';
    if(wcslen(root)+100>=CAPACITY)return fail(L"程序路径过长，请解压到较短的本地路径。");
    wcscpy(exe,root);wcscat(exe,L"\\程序及运行组件\\ElecTest2026.exe");
    wcscpy(config,root);wcscat(config,L"\\settings.json");
    DWORD attributes=GetFileAttributesW(exe);
    if(attributes==INVALID_FILE_ATTRIBUTES||(attributes&FILE_ATTRIBUTE_DIRECTORY))return fail(L"缺少“程序及运行组件”中的主程序。请完整解压使用包，不要只复制根目录的 EXE。");
    attributes=GetFileAttributesW(config);
    if(attributes==INVALID_FILE_ATTRIBUTES||(attributes&FILE_ATTRIBUTE_DIRECTORY))return fail(L"缺少根目录 settings.json。请恢复该文件，并在其中配置 licensePath。");
    if(!framework_ready())return fail(L"请先安装 Microsoft .NET Framework 4.8 或兼容更新版本，再运行 ElecTest2026。");
    STARTUPINFOW startup;PROCESS_INFORMATION process;
    ZeroMemory(&startup,sizeof(startup));startup.cb=sizeof(startup);ZeroMemory(&process,sizeof(process));
    // An explicit executable path handles spaces/Unicode safely without command-shell quoting.
    if(!CreateProcessW(exe,NULL,NULL,NULL,FALSE,0,NULL,root,&startup,&process)) {
        _snwprintf(message,1023,L"无法启动 ElecTest2026（Windows 错误 %lu）。请确认完整解压，并安装 .NET 4.8 及所需运行库。",GetLastError());message[1023]=0;
        return fail(message);
    }
    CloseHandle(process.hThread);
    if(WaitForSingleObject(process.hProcess,1500)==WAIT_OBJECT_0) {
        DWORD code=0;GetExitCodeProcess(process.hProcess,&code);CloseHandle(process.hProcess);
        if(code!=0){_snwprintf(message,1023,L"ElecTest2026 启动后退出（代码 0x%08lX）。请查看 %%LOCALAPPDATA%%\\ElecTest2026\\startup.log，或运行组件目录中的诊断工具。",code);message[1023]=0;return fail(message);}
        return 0;
    }
    CloseHandle(process.hProcess);return 0;
}
