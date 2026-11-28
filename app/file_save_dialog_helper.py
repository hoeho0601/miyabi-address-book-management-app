import sys
import os
import ctypes
from ctypes import wintypes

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

OFN_OVERWRITEPROMPT = 0x00000002

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from file_dialog_helper import (
    user32,
    _create_topmost_owner_window,
    _start_dialog_topmost_watcher,
)

def main():
    initialdir = sys.argv[1] if len(sys.argv) > 1 else ""
    if not initialdir or not os.path.isdir(initialdir):
        initialdir = os.path.expanduser("~")

    default_name = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] else "template.xlsx"
    file_type = sys.argv[3] if len(sys.argv) > 3 and sys.argv[3] else "xlsx"
    title = sys.argv[4] if len(sys.argv) > 4 and sys.argv[4] else "サンプル住所録の保存先を指定"

    max_path = 1024
    file_buffer = ctypes.create_unicode_buffer(default_name, max_path)
    
    if file_type.lower() == "csv":
        filter_data = "CSV files (*.csv)\0*.csv\0All files (*.*)\0*.*\0\0"
        def_ext_str = "csv"
    elif file_type.lower() == "hagaki":
        filter_data = "Hagaki design files (*.hagaki)\0*.hagaki\0All files (*.*)\0*.*\0\0"
        def_ext_str = "hagaki"
    else:
        filter_data = "Excel files (*.xlsx)\0*.xlsx\0All files (*.*)\0*.*\0\0"
        def_ext_str = "xlsx"

    filter_buffer = ctypes.create_unicode_buffer(filter_data)
    
    hwnd_owner = _create_topmost_owner_window()
    try:
        ofn = OPENFILENAMEW()
        ofn.lStructSize = ctypes.sizeof(OPENFILENAMEW)
        ofn.lpstrFilter = ctypes.cast(filter_buffer, wintypes.LPCWSTR)
        ofn.lpstrFile = ctypes.cast(file_buffer, wintypes.LPWSTR)
        ofn.nMaxFile = max_path
        ofn.lpstrTitle = title
        ofn.Flags = OFN_OVERWRITEPROMPT
        ofn.lpstrInitialDir = initialdir
        ofn.hwndOwner = hwnd_owner or 0
        
        def_ext = ctypes.create_unicode_buffer(def_ext_str)
        ofn.lpstrDefExt = ctypes.cast(def_ext, wintypes.LPCWSTR)

        _start_dialog_topmost_watcher(hwnd_owner)

        if ctypes.windll.comdlg32.GetSaveFileNameW(ctypes.byref(ofn)):
            selected_path = file_buffer.value
            if selected_path:
                sys.stdout.buffer.write(selected_path.encode('utf-8'))
    finally:
        if hwnd_owner:
            user32.DestroyWindow(hwnd_owner)

if __name__ == "__main__":
    main()
