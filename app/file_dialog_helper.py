import sys
import os
import ctypes
from ctypes import wintypes

# Define the structure
class OPENFILENAMEW(ctypes.Structure):
    _fields_ = [
        ("lStructSize", wintypes.DWORD),
        ("hwndOwner", wintypes.HWND),
        ("hInstance", wintypes.HINSTANCE),
        ("lpstrFilter", wintypes.LPCWSTR),
        ("lpstrCustomFilter", wintypes.LPWSTR),
        ("nMaxCustFilter", wintypes.DWORD),
        ("nFilterIndex", wintypes.DWORD),
        ("lpstrFile", wintypes.LPWSTR),
        ("nMaxFile", wintypes.DWORD),
        ("lpstrFileTitle", wintypes.LPWSTR),
        ("nMaxFileTitle", wintypes.DWORD),
        ("lpstrInitialDir", wintypes.LPCWSTR),
        ("lpstrTitle", wintypes.LPCWSTR),
        ("Flags", wintypes.DWORD),
        ("nFileOffset", wintypes.WORD),
        ("nFileExtension", wintypes.WORD),
        ("lpstrDefExt", wintypes.LPCWSTR),
        ("lCustData", wintypes.LPARAM),
        ("lpfnHook", ctypes.c_void_p),
        ("lpTemplateName", wintypes.LPCWSTR),
        ("pvReserved", ctypes.c_void_p),
        ("dwReserved", wintypes.DWORD),
        ("flagsEx", wintypes.DWORD),
    ]

# Flags
OFN_PATHMUSTEXIST = 0x00000800
OFN_FILEMUSTEXIST = 0x00001000

WS_EX_TOPMOST = 0x00000008
WS_EX_TOOLWINDOW = 0x00000080
WS_POPUP = 0x80000000
WS_VISIBLE = 0x10000000
HWND_TOPMOST = wintypes.HWND(-1)
SWP_NOSIZE = 0x0001
SWP_NOMOVE = 0x0002
SWP_SHOWWINDOW = 0x0040

user32 = ctypes.windll.user32
kernel32 = ctypes.windll.kernel32

user32.CreateWindowExW.restype = wintypes.HWND
user32.CreateWindowExW.argtypes = [
    wintypes.DWORD, wintypes.LPCWSTR, wintypes.LPCWSTR, wintypes.DWORD,
    ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int,
    wintypes.HWND, wintypes.HMENU, wintypes.HINSTANCE, wintypes.LPVOID
]
user32.DestroyWindow.argtypes = [wintypes.HWND]
user32.GetForegroundWindow.restype = wintypes.HWND
user32.GetWindowRect.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.RECT)]
user32.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]
user32.GetWindowThreadProcessId.restype = wintypes.DWORD
user32.AttachThreadInput.argtypes = [wintypes.DWORD, wintypes.DWORD, wintypes.BOOL]
user32.SetWindowPos.argtypes = [
    wintypes.HWND, wintypes.HWND,
    ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int,
    wintypes.UINT
]
user32.SetForegroundWindow.argtypes = [wintypes.HWND]
user32.BringWindowToTop.argtypes = [wintypes.HWND]
user32.SetActiveWindow.argtypes = [wintypes.HWND]
user32.GetClassNameW.argtypes = [wintypes.HWND, wintypes.LPWSTR, ctypes.c_int]

WNDENUMPROC = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
user32.EnumWindows.argtypes = [WNDENUMPROC, wintypes.LPARAM]


def _force_foreground_and_topmost(hwnd):
    """対象ウィンドウを最前面（TopMost）かつフォアグラウンドに設定する"""
    if not hwnd:
        return
    fg_hwnd = user32.GetForegroundWindow()
    fg_thread = user32.GetWindowThreadProcessId(fg_hwnd, None) if fg_hwnd else 0
    cur_thread = kernel32.GetCurrentThreadId()
    attached = False
    if fg_thread and fg_thread != cur_thread:
        attached = bool(user32.AttachThreadInput(cur_thread, fg_thread, True))
    try:
        user32.SetWindowPos(
            hwnd, HWND_TOPMOST, 0, 0, 0, 0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_SHOWWINDOW
        )
        user32.keybd_event(0, 0, 0, 0)
        user32.SetForegroundWindow(hwnd)
        user32.BringWindowToTop(hwnd)
        user32.SetActiveWindow(hwnd)
    finally:
        if attached:
            user32.AttachThreadInput(cur_thread, fg_thread, False)


def _create_topmost_owner_window():
    """ファイルダイアログを最前面に表示するための不可視TopMostオーナーウィンドウを作成する"""
    x, y = 100, 100
    fg_hwnd = user32.GetForegroundWindow()
    if fg_hwnd:
        rect = wintypes.RECT()
        if user32.GetWindowRect(fg_hwnd, ctypes.byref(rect)):
            if rect.left > -30000 and rect.top > -30000:
                x = rect.left + 80
                y = rect.top + 80

    hwnd = user32.CreateWindowExW(
        WS_EX_TOPMOST | WS_EX_TOOLWINDOW,
        "STATIC",
        "",
        WS_POPUP | WS_VISIBLE,
        x, y, 0, 0,
        None, None, None, None
    )
    if hwnd:
        _force_foreground_and_topmost(hwnd)
    return hwnd


def _start_dialog_topmost_watcher(hwnd_owner):
    """ダイアログ生成を検知して確実に最前面・アクティブ化する監視スレッドを起動する"""
    import threading
    import time

    pid = os.getpid()

    def _watcher():
        for _ in range(50):
            time.sleep(0.03)
            found = []

            def _enum_cb(hwnd, _lparam):
                proc_id = wintypes.DWORD()
                user32.GetWindowThreadProcessId(hwnd, ctypes.byref(proc_id))
                if proc_id.value == pid and hwnd != hwnd_owner:
                    buf = ctypes.create_unicode_buffer(64)
                    user32.GetClassNameW(hwnd, buf, 64)
                    if buf.value == "#32770":
                        found.append(hwnd)
                return True

            user32.EnumWindows(WNDENUMPROC(_enum_cb), 0)
            if found:
                _force_foreground_and_topmost(found[0])
                return

    threading.Thread(target=_watcher, daemon=True).start()


def main():
    # Parse initial directory
    initialdir = sys.argv[1] if len(sys.argv) > 1 else ""
    if not initialdir or not os.path.isdir(initialdir):
        initialdir = os.path.expanduser("~")

    file_type = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] else "xlsx"
    if len(sys.argv) > 3 and sys.argv[3]:
        title = sys.argv[3]
    elif file_type.lower() == "csv":
        title = "インポートするCSVファイルを選択してください"
    elif file_type.lower() == "hagaki":
        title = "裏面デザインファイル(.hagaki)を選択してください"
    else:
        title = "住所録Excelファイルを選択してください"

    # Allocate buffer for file name
    max_path = 1024
    file_buffer = ctypes.create_unicode_buffer(max_path)
    
    # Filters must be null-separated and end with double nulls.
    # We use create_unicode_buffer and cast it to prevent ctypes from truncating the string.
    if file_type.lower() == "csv":
        filter_data = "CSV files (*.csv)\0*.csv\0All files (*.*)\0*.*\0\0"
    elif file_type.lower() == "hagaki":
        filter_data = "Hagaki design files (*.hagaki)\0*.hagaki\0All files (*.*)\0*.*\0\0"
    else:
        filter_data = "Excel files (*.xlsx, *.xls)\0*.xlsx;*.xls\0All files (*.*)\0*.*\0\0"
    filter_buffer = ctypes.create_unicode_buffer(filter_data)
    
    hwnd_owner = _create_topmost_owner_window()
    try:
        ofn = OPENFILENAMEW()
        ofn.lStructSize = ctypes.sizeof(OPENFILENAMEW)
        ofn.lpstrFilter = ctypes.cast(filter_buffer, wintypes.LPCWSTR)
        ofn.lpstrFile = ctypes.cast(file_buffer, wintypes.LPWSTR)
        ofn.nMaxFile = max_path
        ofn.lpstrTitle = title
        ofn.Flags = OFN_PATHMUSTEXIST | OFN_FILEMUSTEXIST
        ofn.lpstrInitialDir = initialdir
        ofn.hwndOwner = hwnd_owner or 0

        _start_dialog_topmost_watcher(hwnd_owner)

        # Call GetOpenFileNameW
        if ctypes.windll.comdlg32.GetOpenFileNameW(ctypes.byref(ofn)):
            selected_path = file_buffer.value
            if selected_path:
                sys.stdout.buffer.write(selected_path.encode('utf-8'))
    finally:
        if hwnd_owner:
            user32.DestroyWindow(hwnd_owner)

if __name__ == "__main__":
    main()
