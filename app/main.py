import os
import sys
import time
import webbrowser
import threading
from fastapi import FastAPI, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, HTMLResponse, Response
from pydantic import BaseModel
import uvicorn
import markdown

# Adjust path to make sure local imports resolve correctly
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.excel_manager import load_contacts, save_contacts, get_default_year, get_current_file, set_current_file, rebuild_history, save_annual_history
from app.config import (
    load_settings, save_settings, AppSettings, FrontIllustration,
    FRONT_ILLUSTRATIONS_DIR, add_recent_file, get_recent_files,
)

_startup_settings = load_settings()
if _startup_settings.last_opened_file and os.path.exists(_startup_settings.last_opened_file):
    set_current_file(_startup_settings.last_opened_file)
    if not _startup_settings.recent_files:
        add_recent_file(_startup_settings.last_opened_file, "excel")
elif not os.path.exists(get_current_file()):
    set_current_file("")

app = FastAPI(title="年賀状宛名管理システム")

# Resolve template and asset directories
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
TEMPLATES_DIR = os.path.join(BASE_DIR, "templates")
ASSETS_DIR = os.path.join(BASE_DIR, "assets")

# Make sure folders exist
os.makedirs(TEMPLATES_DIR, exist_ok=True)
os.makedirs(ASSETS_DIR, exist_ok=True)

class ContactSaveRequest(BaseModel):
    contacts: list
    year: int

class AnnualHistorySaveRequest(BaseModel):
    updates_list: list

class FuriganaRequest(BaseModel):
    text: str

_kakasi_instance = None
_kakasi_lock = threading.Lock()

def _get_kakasi():
    global _kakasi_instance
    if _kakasi_instance is None:
        with _kakasi_lock:
            if _kakasi_instance is None:
                import pykakasi
                _kakasi_instance = pykakasi.kakasi()
    return _kakasi_instance

@app.post("/api/furigana")
def api_convert_furigana(req: FuriganaRequest):
    """漢字・ひらがな・半角カナを全角カタカナのフリガナに変換する"""
    text = (req.text or "").strip()
    if not text:
        return {"kana": "", "available": True}
    try:
        import jaconv
        kks = _get_kakasi()
        normalized = jaconv.h2z(text, kana=True, digit=False, ascii=False)
        items = kks.convert(normalized)
        kana = "".join(item.get("kana", "") for item in items)
        kana = jaconv.h2z(kana, kana=True, digit=False, ascii=False)
        kana = jaconv.hira2kata(kana)
        return {"kana": kana, "available": True}
    except ImportError:
        return {"kana": "", "available": False}
    except Exception as e:
        print(f"Furigana conversion error: {e}")
        return {"kana": "", "available": False, "error": str(e)}

# Serve static files (CSS, JS) from the templates folder
app.mount("/static", StaticFiles(directory=TEMPLATES_DIR), name="static")

# Serve assets (images, etc) from the assets folder
app.mount("/assets", StaticFiles(directory=ASSETS_DIR), name="assets")

# Project root directory
ROOT_DIR = os.path.dirname(BASE_DIR)
DOCS_DIR = os.path.join(ROOT_DIR, "docs")
os.makedirs(DOCS_DIR, exist_ok=True)
app.mount("/docs", StaticFiles(directory=DOCS_DIR), name="docs")

@app.get("/favicon.ico")
def serve_favicon():
    favicon_path = os.path.join(ASSETS_DIR, "favicon.ico")
    if os.path.exists(favicon_path):
        return FileResponse(favicon_path)
    raise HTTPException(status_code=404, detail="favicon.ico not found")

@app.get("/")
def read_root():
    return FileResponse(os.path.join(TEMPLATES_DIR, "index.html"))

def render_markdown_page(md_content: str, page_title: str, current_page: str = "manual") -> str:
    from markdown.extensions.toc import slugify_unicode
    html_content = markdown.markdown(md_content, extensions=["tables", "fenced_code", "toc"], extension_configs={'toc': {'slugify': slugify_unicode}})
    
    # Sub-nav buttons to switch between Manual, README, and Licenses
    nav_buttons = []
    if current_page != "manual":
        nav_buttons.append('<a href="/manual" class="px-3 py-1.5 text-xs bg-amber-950/60 hover:bg-amber-900/60 text-miyabi hover:text-amber-300 border border-amber-900/60 rounded-lg transition-all shadow-md">操作マニュアル</a>')
    if current_page != "readme":
        nav_buttons.append('<a href="/readme" class="px-3 py-1.5 text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white border border-gray-700 rounded-lg transition-all shadow-md">README (技術情報)</a>')
    if current_page != "licenses":
        nav_buttons.append('<a href="/licenses" class="px-3 py-1.5 text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white border border-gray-700 rounded-lg transition-all shadow-md">ライセンス情報</a>')
    nav_button = "\n                ".join(nav_buttons)
    
    base_tag = ''

    return f"""<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{page_title}</title>
    {base_tag}
    <link rel="icon" type="image/x-icon" href="/favicon.ico">
    <script src="/static/vendor/tailwindcss.js"></script>
    <script>
        tailwind.config = {{
            theme: {{
                extend: {{
                    colors: {{
                        washi: '#fdfcf7',
                        kurogane: '#1a1d24',
                        urushi: '#800000',
                        miyabi: '#cca43b',
                    }},
                    fontFamily: {{
                        sans: ['Yu Gothic UI', 'Meiryo', 'sans-serif'],
                    }}
                }}
            }}
        }}
    </script>
    <style>
        body {{
            font-family: 'Yu Gothic UI', 'Meiryo', sans-serif;
            background-color: #1a1d24; /* kurogane */
            color: #f3f4f6;
        }}
        .prose {{ color: #d1d5db; line-height: 1.75; font-size: 1rem; }}
        .prose h1, .prose h2, .prose h3, .prose h4, .prose h5, .prose h6 {{
            color: #cca43b; /* miyabi */
            font-weight: 700;
            border-bottom: 1px solid #374151;
            padding-bottom: 0.3em;
            margin-top: 1.75em;
            margin-bottom: 0.75em;
        }}
        .prose h1 {{ font-size: 1.875rem; margin-top: 0.5em; }}
        .prose h2 {{ font-size: 1.5rem; }}
        .prose h3 {{ font-size: 1.25rem; border-bottom: none; }}
        .prose h4 {{ font-size: 1.1rem; border-bottom: none; }}
        .prose p {{ margin-top: 0.75em; margin-bottom: 0.75em; }}
        .prose ul {{ list-style-type: disc; padding-left: 1.5em; margin: 0.75em 0; }}
        .prose ol {{ list-style-type: decimal; padding-left: 1.5em; margin: 0.75em 0; }}
        .prose li {{ margin: 0.35em 0; }}
        .prose strong {{ color: #f9fafb; font-weight: 700; }}
        .prose hr {{ border-color: #374151; margin: 2em 0; }}
        .prose blockquote {{
            border-left: 4px solid #cca43b;
            padding: 0.5rem 1rem;
            margin: 1em 0;
            background-color: rgba(0, 0, 0, 0.25);
            border-radius: 0 0.5rem 0.5rem 0;
            color: #e5e7eb;
        }}
        .prose a {{ color: #60a5fa; text-decoration: none; }}
        .prose a:hover {{ text-decoration: underline; }}
        .prose code {{
            color: #fca5a5;
            background-color: rgba(0,0,0,0.3);
            padding: 0.125rem 0.25rem;
            border-radius: 0.25rem;
            font-size: 0.9em;
        }}
        .prose pre {{
            background-color: rgba(0,0,0,0.5);
            border: 1px solid #374151;
            border-radius: 0.5rem;
            padding: 1rem;
            overflow-x: auto;
            margin: 1em 0;
        }}
        .prose pre code {{
            color: #d1d5db;
            background-color: transparent;
            padding: 0;
            font-size: 0.85em;
            line-height: 1.6;
        }}
        .prose table {{ border-collapse: collapse; width: 100%; margin: 1.25em 0; }}
        .prose th, .prose td {{ border: 1px solid #374151; padding: 0.5rem 0.75rem; text-align: left; }}
        .prose th {{ background-color: rgba(0,0,0,0.3); color: #e5e7eb; font-weight: 700; }}
        .prose img {{
            border-radius: 0.75rem;
            border: 1px solid #374151;
            box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.6);
            margin: 1.5rem auto;
            display: block;
            max-width: 100%;
        }}
    </style>
</head>
<body class="min-h-screen py-10 px-4">
    <div class="max-w-4xl mx-auto bg-gray-900 border border-gray-800 shadow-2xl rounded-xl overflow-hidden flex flex-col">
        <div class="px-6 py-4 border-b border-gray-800 bg-gradient-to-r from-gray-900 to-gray-800 flex justify-between items-center sticky top-0 z-10">
            <h1 class="text-xl font-bold tracking-wider text-miyabi flex items-center gap-2">
                {page_title}
            </h1>
            <div class="flex items-center gap-3">
                {nav_button}
                <button onclick="window.close(); setTimeout(() => window.history.back(), 100);" class="px-4 py-1.5 text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white border border-gray-700 rounded-lg transition-all shadow-md active:scale-95">
                    閉じる
                </button>
            </div>
        </div>
        <div class="p-8 overflow-y-auto">
            <div class="prose prose-invert prose-lg max-w-none">
                {html_content}
            </div>
        </div>
    </div>
</body>
</html>
"""

@app.get("/manual", response_class=HTMLResponse)
def read_manual():
    manual_path = os.path.join(DOCS_DIR, "manual.md")
    if not os.path.exists(manual_path):
        raise HTTPException(status_code=404, detail="操作マニュアル (manual.md) が見つかりません。")
        
    with open(manual_path, "r", encoding="utf-8") as f:
        md_content = f.read()
    md_content = md_content.replace("](images/", "](/docs/images/")
    md_content = md_content.replace("](licenses.md)", "](/licenses)")
        
    full_html = render_markdown_page(md_content, "操作マニュアル - 年賀状宛名管理", current_page="manual")
    return HTMLResponse(content=full_html)

@app.get("/readme", response_class=HTMLResponse)
def read_readme():
    readme_path = os.path.join(ROOT_DIR, "README.md")
    if not os.path.exists(readme_path):
        raise HTTPException(status_code=404, detail="README.md not found")
        
    with open(readme_path, "r", encoding="utf-8") as f:
        md_content = f.read()
        
    full_html = render_markdown_page(md_content, "ヘルプ - README", current_page="readme")
    return HTMLResponse(content=full_html)

@app.get("/licenses", response_class=HTMLResponse)
def read_licenses():
    licenses_path = os.path.join(DOCS_DIR, "licenses.md")
    if not os.path.exists(licenses_path):
        raise HTTPException(status_code=404, detail="ライセンス情報 (licenses.md) が見つかりません。")
        
    with open(licenses_path, "r", encoding="utf-8") as f:
        md_content = f.read()
        
    full_html = render_markdown_page(md_content, "ライセンス情報 - 年賀状宛名管理", current_page="licenses")
    return HTMLResponse(content=full_html)

@app.post("/api/quit")
def api_quit():
    def shutdown():
        time.sleep(1)
        # NOTE: デスクトップアプリ用途として、起動したコンソールおよびUvicornのバックエンドプロセスを
        # 確実に閉じるために意図的に os._exit(0) を使用しています。
        # 別スレッド内での sys.exit(0) だと該当スレッドのみ終了してUvicornメインプロセスや
        # コンソールウィンドウが残留してしまうためです。
        os._exit(0)

    threading.Thread(target=shutdown).start()
    return {"message": "Shutting down..."}

@app.get("/api/contacts")
def api_get_contacts(year: int = None):
    if year is None:
        year = get_default_year()
    res = load_contacts(year)
    if res.get("error"):
        raise HTTPException(status_code=500, detail=res["error"])
    return res

@app.post("/api/contacts")
def api_save_contacts(req: ContactSaveRequest):
    res = save_contacts(req.contacts, req.year)
    if not res.get("success"):
        raise HTTPException(status_code=500, detail=res["error"])
    return {"message": "Success"}

@app.post("/api/annual-history")
def api_save_annual_history(req: AnnualHistorySaveRequest):
    res = save_annual_history(req.updates_list)
    if not res.get("success"):
        raise HTTPException(status_code=500, detail=res.get("error", "Failed to save annual history"))
    return {"message": "Success"}

@app.get("/api/settings", response_model=AppSettings)
def api_get_settings():
    return load_settings()

@app.post("/api/settings")
def api_save_settings(settings: AppSettings):
    # フロントエンドから送られてくるファイル履歴系や表面イラスト設定は
    # サーバー側で保持している最新の値を引き継ぐ
    current_settings = load_settings()
    settings.last_opened_file = current_settings.last_opened_file
    settings.recent_files = current_settings.recent_files
    settings.recent_backside_files = current_settings.recent_backside_files
    settings.print_front_illustrations = current_settings.print_front_illustrations
    settings.front_illustrations = current_settings.front_illustrations
    settings.grid_columns_locked = current_settings.grid_columns_locked
    settings.grid_column_order = current_settings.grid_column_order

    success = save_settings(settings)
    if not success:
        raise HTTPException(status_code=500, detail="Failed to save settings")
    return {"message": "Success"}

class GridLayoutSaveRequest(BaseModel):
    grid_columns_locked: bool | None = None
    grid_column_order: list[str] | None = None

@app.post("/api/grid-layout")
def api_save_grid_layout(req: GridLayoutSaveRequest):
    """住所録グリッドの列固定フラグ・列順序を保存する"""
    settings = load_settings()
    if req.grid_columns_locked is not None:
        settings.grid_columns_locked = bool(req.grid_columns_locked)
    if req.grid_column_order is not None:
        settings.grid_column_order = [str(f) for f in req.grid_column_order if f]
    if not save_settings(settings):
        raise HTTPException(status_code=500, detail="グリッド列設定の保存に失敗しました。")
    return {
        "message": "Success",
        "grid_columns_locked": settings.grid_columns_locked,
        "grid_column_order": settings.grid_column_order,
    }


# =============================================================================
# 表面（宛名面）共通イラスト管理 API
# =============================================================================

class FrontIllustrationUploadRequest(BaseModel):
    name: str = ""
    data_url: str

class FrontIllustrationsSaveRequest(BaseModel):
    print_front_illustrations: bool = True
    items: list[FrontIllustration] = []

class FrontIllustrationsToggleRequest(BaseModel):
    enabled: bool

_ALLOWED_ILLUST_MIMES = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/gif": ".gif",
    "image/webp": ".webp",
    "image/svg+xml": ".svg",
    "image/bmp": ".bmp",
}

@app.post("/api/front-illustrations/upload")
def api_upload_front_illustration(req: FrontIllustrationUploadRequest):
    """Data URL形式の画像を受け取り、表面イラスト用フォルダに保存してメタデータを返す"""
    import base64
    import uuid

    data_url = (req.data_url or "").strip()
    if not data_url.startswith("data:") or "," not in data_url:
        raise HTTPException(status_code=400, detail="画像データの形式が不正です。")

    header, b64_data = data_url.split(",", 1)
    mime = header[5:].split(";")[0].strip().lower()
    ext = _ALLOWED_ILLUST_MIMES.get(mime)
    if not ext:
        raise HTTPException(status_code=400, detail=f"未対応の画像形式です: {mime}")

    try:
        raw_bytes = base64.b64decode(b64_data)
    except Exception:
        raise HTTPException(status_code=400, detail="画像データのデコードに失敗しました。")

    if len(raw_bytes) > 20 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="画像サイズが大きすぎます（上限20MB）。")

    os.makedirs(FRONT_ILLUSTRATIONS_DIR, exist_ok=True)
    illust_id = uuid.uuid4().hex[:12]
    filename = f"{illust_id}{ext}"
    filepath = os.path.join(FRONT_ILLUSTRATIONS_DIR, filename)

    try:
        with open(filepath, "wb") as f:
            f.write(raw_bytes)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"画像の保存に失敗しました: {e}")

    return {
        "id": illust_id,
        "name": (req.name or filename).strip(),
        "filename": filename,
        "url": f"/api/front-illustrations/image/{filename}",
    }

@app.get("/api/front-illustrations/image/{filename}")
def api_get_front_illustration_image(filename: str):
    """保存された表面イラスト画像を返す"""
    safe_name = os.path.basename(filename)
    if not safe_name or safe_name != filename:
        raise HTTPException(status_code=400, detail="不正なファイル名です。")
    filepath = os.path.join(FRONT_ILLUSTRATIONS_DIR, safe_name)
    if not os.path.isfile(filepath):
        raise HTTPException(status_code=404, detail="イラスト画像が見つかりません。")
    return FileResponse(filepath)

@app.put("/api/front-illustrations")
def api_save_front_illustrations(req: FrontIllustrationsSaveRequest):
    """表面イラストの配置一覧と印刷ON/OFF設定を保存し、未使用画像を整理する"""
    settings = load_settings()
    settings.print_front_illustrations = bool(req.print_front_illustrations)

    # 実在するファイルのみ保持（パストラバーサル防止）
    valid_items: list[FrontIllustration] = []
    used_filenames: set[str] = set()
    for item in req.items:
        safe_name = os.path.basename(item.filename)
        if not safe_name or safe_name != item.filename:
            continue
        if os.path.isfile(os.path.join(FRONT_ILLUSTRATIONS_DIR, safe_name)):
            valid_items.append(item)
            used_filenames.add(safe_name)

    settings.front_illustrations = valid_items
    if not save_settings(settings):
        raise HTTPException(status_code=500, detail="イラスト設定の保存に失敗しました。")

    # 未使用の画像ファイルをクリーンアップ
    try:
        if os.path.isdir(FRONT_ILLUSTRATIONS_DIR):
            for fname in os.listdir(FRONT_ILLUSTRATIONS_DIR):
                if fname not in used_filenames:
                    fpath = os.path.join(FRONT_ILLUSTRATIONS_DIR, fname)
                    if os.path.isfile(fpath):
                        try:
                            os.remove(fpath)
                        except OSError:
                            pass
    except Exception as e:
        print(f"Cleanup front illustrations warning: {e}")

    return {
        "message": "Success",
        "print_front_illustrations": settings.print_front_illustrations,
        "front_illustrations": [item.model_dump() for item in settings.front_illustrations],
    }

@app.post("/api/front-illustrations/toggle")
def api_toggle_front_illustrations(req: FrontIllustrationsToggleRequest):
    """表面イラストの印刷ON/OFFのみを即時保存する"""
    settings = load_settings()
    settings.print_front_illustrations = bool(req.enabled)
    if not save_settings(settings):
        raise HTTPException(status_code=500, detail="設定の保存に失敗しました。")
    return {"message": "Success", "print_front_illustrations": settings.print_front_illustrations}

@app.get("/api/file-path")
def api_get_file_path():
    """現在読み込まれているExcelファイルのパスを返す"""
    path = get_current_file()
    return {"path": path, "exists": os.path.exists(path) if path else False}

@app.get("/api/recent-files")
def api_get_recent_files():
    """過去に読み込んだ実在する住所録Excelファイルの候補（最大3件）を返す"""
    return {
        "files": get_recent_files("excel"),
        "current_file": get_current_file(),
    }

def _ensure_foreground_window_enabled():
    """Windows環境でダイアログ終了後に親ウィンドウが無効化されたままにならないよう有効化する"""
    if sys.platform == "win32":
        try:
            import ctypes
            hwnd = ctypes.windll.user32.GetForegroundWindow()
            if hwnd:
                ctypes.windll.user32.EnableWindow(hwnd, True)
        except Exception:
            pass

@app.post("/api/select-file")
def api_select_file():
    """OS標準のファイル選択ダイアログ（Win32 API）を別プロセスで開き、選択されたExcelファイルのパスを返す"""
    import subprocess
    
    current_file = get_current_file()
    initialdir = os.path.dirname(current_file) if current_file else os.path.expanduser("~")
    
    try:
        # Resolve helper script path
        helper_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "file_dialog_helper.py")
        
        # Execute helper script using the current python executable (no timeout to allow user to take their time)
        result = subprocess.run(
            [sys.executable, helper_path, initialdir],
            capture_output=True,
            check=True
        )
        
        # Output is expected to be UTF-8 encoded file path
        selected_path = result.stdout.decode('utf-8').strip()
        
        if selected_path and os.path.exists(selected_path):
            set_current_file(selected_path)
            add_recent_file(selected_path, "excel")
            return {"path": selected_path, "success": True}
    except Exception as e:
        print(f"File dialog subprocess error: {e}")
    finally:
        _ensure_foreground_window_enabled()
        
    return {"path": None, "success": False}

@app.post("/api/set-file")
def api_set_file(body: dict):
    """指定されたパスをカレントファイルとして設定する"""
    path = body.get("path", "")
    if path and os.path.isfile(path):
        set_current_file(path)
        add_recent_file(path, "excel")
        return {"success": True, "path": path}
    return {"success": False, "error": "ファイルが存在しません"}

@app.post("/api/export-template")
def api_export_template():
    """OS標準のファイル保存ダイアログ（Win32 API）を別プロセスで開き、テンプレートをコピーする"""
    import subprocess
    import shutil
    
    initialdir = os.path.expanduser("~")
    
    try:
        helper_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "file_save_dialog_helper.py")
        result = subprocess.run(
            [sys.executable, helper_path, initialdir],
            capture_output=True,
            check=True
        )
        selected_path = result.stdout.decode('utf-8').strip()
        
        if selected_path:
            template_src = os.path.join(ASSETS_DIR, "template.xlsx")
            if os.path.exists(template_src):
                shutil.copy2(template_src, selected_path)
                set_current_file(selected_path)
                add_recent_file(selected_path, "excel")
                return {"path": selected_path, "success": True}
            else:
                return {"path": None, "success": False, "error": "テンプレートファイルが見つかりません"}
    except Exception as e:
        print(f"File save dialog error: {e}")
        return {"path": None, "success": False, "error": str(e)}
    finally:
        _ensure_foreground_window_enabled()
        
    return {"path": None, "success": False}


@app.post("/api/create-address-book")
def api_create_address_book():
    """ネイティブ保存ダイアログを開き、指定された場所に空の新規住所録を作成する"""
    import subprocess
    from datetime import datetime
    from app.excel_manager import get_current_file, set_current_file, create_empty_address_book

    current_file = get_current_file()
    initialdir = os.path.dirname(current_file) if (current_file and os.path.exists(current_file)) else os.path.expanduser("~")

    now = datetime.now()
    default_name = f"住所録_{now.strftime('%Y%m%d')}.xlsx"
    title = "新規住所録ファイルの保存先を指定"

    try:
        helper_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "file_save_dialog_helper.py")
        result = subprocess.run(
            [sys.executable, helper_path, initialdir, default_name, "xlsx", title],
            capture_output=True,
            check=True
        )
        selected_path = result.stdout.decode('utf-8').strip()

        if not selected_path:
            return {"success": False, "cancelled": True}

        if not selected_path.lower().endswith(".xlsx"):
            selected_path += ".xlsx"

        res = create_empty_address_book(selected_path)
        if not res.get("success"):
            return {"success": False, "error": res.get("error", "新規住所録の作成に失敗しました")}

        set_current_file(selected_path)
        add_recent_file(selected_path, "excel")

        return {"success": True, "path": selected_path}
    except Exception as e:
        print(f"Error in api_create_address_book: {e}")
        return {"success": False, "error": str(e)}
    finally:
        _ensure_foreground_window_enabled()


class BatchUpdateRequest(BaseModel):
    ids: list
    field: str
    value: str
    year: int

class RebuildHistoryRequest(BaseModel):
    year: int

@app.post("/api/rebuild-history")
def api_rebuild_history(req: RebuildHistoryRequest):
    """履歴更新: 印刷対象年度より古い年度のデータから履歴列を再構築する"""
    res = rebuild_history(req.year)
    if not res.get("success"):
        raise HTTPException(status_code=500, detail=res["error"])
    return {"message": "Success", "updated_count": res.get("updated_count", 0)}

@app.post("/api/batch-update")
def api_batch_update(req: BatchUpdateRequest):
    """一括更新: 指定されたIDのレコードのフィールドを一括更新する"""
    from app.excel_manager import batch_update_records
    res = batch_update_records(req.ids, req.field, req.value, req.year)
    if not res.get("success"):
        raise HTTPException(status_code=500, detail=res["error"])
    return {"message": "Success", "updated_count": res.get("updated_count", 0)}

@app.get("/api/zipcloud/health")
def api_zipcloud_health():
    """zipcloud API へのオンライン疎通確認"""
    import urllib.request
    try:
        req = urllib.request.Request("https://zipcloud.ibsnet.co.jp/api/search?zipcode=1000001")
        with urllib.request.urlopen(req, timeout=3) as response:
            return {"online": response.status == 200}
    except Exception as e:
        print(f"zipcloud health check failed: {e}")
        return {"online": False}

@app.get("/api/zipcloud")
def api_zipcloud(zipcode: str):
    """zipcloud API のプロキシ（CORS回避のため）"""
    import urllib.request
    import json as json_mod
    try:
        url = f"https://zipcloud.ibsnet.co.jp/api/search?zipcode={zipcode}"
        req = urllib.request.Request(url)
        with urllib.request.urlopen(req, timeout=10) as response:
            body = response.read().decode("utf-8")
            return json_mod.loads(body)
    except Exception as e:
        print(f"zipcloud API error: {e}")
        return {"status": 500, "message": str(e), "results": None, "network_error": True}

class ZipSheetSaveRequest(BaseModel):
    records: list

@app.post("/api/save-zipcode-sheet")
def api_save_zipcode_sheet(req: ZipSheetSaveRequest):
    """zipcloud問い合わせ結果を新しいExcelシートとして保存する"""
    from app.excel_manager import save_zipcode_sheet
    res = save_zipcode_sheet(req.records)
    if not res.get("success"):
        raise HTTPException(status_code=500, detail=res["error"])
    return {"message": "Success", "sheet_name": res.get("sheet_name")}

class HistorySheetSaveRequest(BaseModel):
    records: list
    years: list

@app.post("/api/save-history-sheet")
def api_save_history_sheet(req: HistorySheetSaveRequest):
    """送受履歴の表データを新しいExcelシートとして保存する"""
    from app.excel_manager import save_history_sheet
    res = save_history_sheet(req.records, req.years)
    if not res.get("success"):
        raise HTTPException(status_code=500, detail=res["error"])
    return {"message": "Success", "sheet_name": res.get("sheet_name")}

class HistoryExportCsvRequest(BaseModel):
    records: list
    years: list

@app.post("/api/export-history-csv")
def api_export_history_csv(req: HistoryExportCsvRequest):
    """送受履歴の表データを保存先ダイアログで指定したCSVファイルとして保存する"""
    import subprocess
    from datetime import datetime
    from app.excel_manager import get_current_file, export_history_csv

    current_file = get_current_file()
    initialdir = os.path.dirname(current_file) if (current_file and os.path.exists(current_file)) else os.path.expanduser("~")

    now = datetime.now()
    timestamp = now.strftime("%Y%m%d%H%M")
    default_name = f"送受履歴データ_{timestamp}.csv"
    title = "送受履歴CSVの保存先を指定"

    try:
        helper_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "file_save_dialog_helper.py")
        result = subprocess.run(
            [sys.executable, helper_path, initialdir, default_name, "csv", title],
            capture_output=True,
            check=True
        )
        selected_path = result.stdout.decode('utf-8').strip()

        if not selected_path:
            return {"success": False, "cancelled": True}

        if not selected_path.lower().endswith(".csv"):
            selected_path += ".csv"

        res = export_history_csv(req.records, req.years, selected_path)
        if not res.get("success"):
            raise HTTPException(status_code=500, detail=res.get("error", "CSV出力に失敗しました"))
        return {"success": True, "path": selected_path}
    except HTTPException:
        raise
    except Exception as e:
        print(f"Export history CSV error: {e}")
        return {"success": False, "error": str(e)}
    finally:
        _ensure_foreground_window_enabled()

@app.post("/api/csv-import/select-file")
def api_csv_import_select_file():
    """ネイティブダイアログでCSVファイルを選択し、プレビュー用にデータをパースして返す"""
    import subprocess
    import csv
    import io
    from app.excel_manager import get_current_file

    current_file = get_current_file()
    initialdir = os.path.dirname(current_file) if (current_file and os.path.exists(current_file)) else os.path.expanduser("~")

    try:
        helper_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "file_dialog_helper.py")
        result = subprocess.run(
            [sys.executable, helper_path, initialdir, "csv", "インポートするCSVファイルを選択してください"],
            capture_output=True,
            check=True
        )
        selected_path = result.stdout.decode('utf-8').strip()

        if not selected_path:
            return {"success": False, "cancelled": True}

        if not os.path.exists(selected_path):
            return {"success": False, "error": "選択されたファイルが見つかりません"}

        # 文字コードを自動判定して読み込み
        encodings = ["utf-8-sig", "cp932", "shift_jis", "euc-jp", "utf-8"]
        content = None
        used_encoding = None

        for enc in encodings:
            try:
                with open(selected_path, "r", encoding=enc) as f:
                    content = f.read()
                    used_encoding = enc
                    break
            except (UnicodeDecodeError, LookupError):
                continue

        if content is None:
            return {"success": False, "error": "CSVファイルの文字コードを識別できませんでした"}

        # csvモジュールでパース
        reader = csv.reader(io.StringIO(content))
        raw_rows = []
        for row in reader:
            trimmed_row = [c.strip() for c in row]
            if any(cell != "" for cell in trimmed_row):
                raw_rows.append(trimmed_row)

        if not raw_rows:
            return {"success": False, "error": "CSVファイルに有効なデータが含まれていません"}

        # 列数を最大列数に揃える
        max_cols = max(len(r) for r in raw_rows)
        normalized_rows = [r + [""] * (max_cols - len(r)) for r in raw_rows]

        return {
            "success": True,
            "file_name": os.path.basename(selected_path),
            "file_path": selected_path,
            "total_rows": len(normalized_rows),
            "max_cols": max_cols,
            "rows": normalized_rows,
            "encoding": used_encoding
        }
    except Exception as e:
        print(f"CSV import select error: {e}")
        return {"success": False, "error": str(e)}
    finally:
        _ensure_foreground_window_enabled()

@app.get("/api/today-zipcode-data")
def api_today_zipcode_data():
    """本日の取得済み郵便番号データを返す"""
    from app.excel_manager import get_today_zipcode_data
    try:
        data = get_today_zipcode_data()
        return {"success": True, "data": data}
    except Exception as e:
        print(f"Error fetching today zipcode data: {e}")
        return {"success": False, "error": str(e)}


@app.get("/api/local-fonts")
def api_local_fonts():
    """ローカルPCにインストールされているフォントファミリー一覧を返す"""
    fonts = set()
    if sys.platform == "win32":
        import re
        import winreg

        style_suffix_re = re.compile(
            r"\s+(?:Bold Italic|Bold Oblique|SemiBold Italic|ExtraLight Italic|Light Italic|Medium Italic|"
            r"Bold|Italic|Oblique|Regular|Light|Medium|Semibold|SemiBold|Demibold|DemiBold|Thin|ExtraLight|UltraLight)$",
            re.IGNORECASE,
        )
        reg_paths = [
            (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts"),
            (winreg.HKEY_CURRENT_USER, r"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts"),
        ]
        for hive, subkey in reg_paths:
            try:
                with winreg.OpenKey(hive, subkey) as key:
                    count = winreg.QueryInfoKey(key)[1]
                    for i in range(count):
                        try:
                            raw_name, _, _ = winreg.EnumValue(key, i)
                        except OSError:
                            continue
                        # "(TrueType)", "(OpenType)" などの括弧表記を除去
                        cleaned = re.sub(r"\s*\([^)]*\)\s*", " ", raw_name).strip()
                        # TTC の "&" 区切りを分割
                        for part in cleaned.split("&"):
                            name = part.strip()
                            if not name:
                                continue
                            # スタイル語尾を除去してファミリー名に寄せる
                            base = style_suffix_re.sub("", name).strip()
                            if base:
                                fonts.add(base)
            except OSError:
                continue

    sorted_fonts = sorted(fonts, key=lambda s: s.lower())
    return {"success": True, "fonts": sorted_fonts}


def _ext_from_mime(mime: str) -> str:
    m = (mime or "").lower()
    if "png" in m:
        return "png"
    if "jpeg" in m or "jpg" in m:
        return "jpg"
    if "webp" in m:
        return "webp"
    if "gif" in m:
        return "gif"
    if "svg" in m:
        return "svg"
    if "bmp" in m:
        return "bmp"
    return "bin"


def _mime_from_ext(path: str) -> str:
    ext = os.path.splitext(path)[1].lower()
    return {
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".webp": "image/webp",
        ".gif": "image/gif",
        ".svg": "image/svg+xml",
        ".bmp": "image/bmp",
    }.get(ext, "application/octet-stream")


def _pack_backside_design(payload: dict) -> bytes:
    """裏面デザイン辞書と全画像データを .hagaki (ZIP) バイト列に変換する"""
    import base64
    import hashlib
    import io
    import json
    import re
    import zipfile

    data_url_re = re.compile(r"^data:(image/[a-zA-Z0-9.+-]+);base64,(.+)$", re.DOTALL)
    assets: dict[str, bytes] = {}
    hash_to_asset: dict[str, str] = {}

    def extract_images(node):
        if isinstance(node, dict):
            return {k: extract_images(v) for k, v in node.items()}
        if isinstance(node, list):
            return [extract_images(v) for v in node]
        if isinstance(node, str) and node.startswith("data:image/"):
            m = data_url_re.match(node)
            if m:
                mime, b64_data = m.group(1), m.group(2)
                try:
                    raw_bytes = base64.b64decode(b64_data)
                except Exception:
                    return node
                digest = hashlib.sha256(raw_bytes).hexdigest()[:16]
                if digest not in hash_to_asset:
                    ext = _ext_from_mime(mime)
                    asset_path = f"assets/img_{len(assets) + 1}_{digest[:8]}.{ext}"
                    assets[asset_path] = raw_bytes
                    hash_to_asset[digest] = asset_path
                return f"asset://{hash_to_asset[digest]}"
        return node

    packed_design = extract_images(payload)
    packed_design["packageFormat"] = "hagaki-zip-v1"

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("design.json", json.dumps(packed_design, ensure_ascii=False, indent=2).encode("utf-8"))
        for asset_path, raw_bytes in assets.items():
            # 既に圧縮済みの画像は ZIP_STORED で高速・効率よく格納
            zf.writestr(asset_path, raw_bytes, compress_type=zipfile.ZIP_STORED)

    return buf.getvalue()


def _unpack_backside_design(raw: bytes) -> dict:
    """画像内包 .hagaki (ZIP) バイト列を展開してデザインデータ辞書を返す"""
    import base64
    import io
    import json
    import zipfile

    if not raw:
        raise HTTPException(status_code=400, detail="ファイルが空です")

    buf = io.BytesIO(raw)
    if not zipfile.is_zipfile(buf):
        raise HTTPException(status_code=400, detail="有効な .hagaki デザインファイルではありません")

    buf.seek(0)
    try:
        with zipfile.ZipFile(buf, mode="r") as zf:
            if "design.json" not in zf.namelist():
                raise HTTPException(status_code=400, detail="デザイン定義 (design.json) が見つかりません")
            design = json.loads(zf.read("design.json").decode("utf-8"))
            asset_cache: dict[str, str] = {}

            def restore_images(node):
                if isinstance(node, dict):
                    return {k: restore_images(v) for k, v in node.items()}
                if isinstance(node, list):
                    return [restore_images(v) for v in node]
                if isinstance(node, str) and node.startswith("asset://"):
                    rel_path = node[len("asset://"):]
                    if rel_path not in asset_cache and rel_path in zf.namelist():
                        img_bytes = zf.read(rel_path)
                        mime = _mime_from_ext(rel_path)
                        b64 = base64.b64encode(img_bytes).decode("ascii")
                        asset_cache[rel_path] = f"data:{mime};base64,{b64}"
                    return asset_cache.get(rel_path, node)
                return node

            return restore_images(design)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"パッケージの展開に失敗しました: {e}")


def _get_backside_initial_dir() -> str:
    """裏面ダイアログの初期フォルダを決定する"""
    recent = get_recent_files("backside", limit=1)
    if recent and os.path.isdir(recent[0]["dir"]):
        return recent[0]["dir"]
    current_file = get_current_file()
    if current_file and os.path.exists(current_file):
        return os.path.dirname(current_file)
    return os.path.expanduser("~")


@app.post("/api/backside/pack")
async def api_backside_pack(request: Request):
    """裏面デザインと全画像データを1つの .hagaki (ZIP) パッケージにまとめる"""
    try:
        payload = await request.json()
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"不正なJSONデータです: {e}")

    content = _pack_backside_design(payload)
    return Response(
        content=content,
        media_type="application/octet-stream",
        headers={"Content-Disposition": 'attachment; filename="hagaki_backside.hagaki"'},
    )


@app.post("/api/backside/unpack")
async def api_backside_unpack(request: Request):
    """画像内包 .hagaki (ZIP) パッケージを展開してデザインデータを返す"""
    raw = await request.body()
    restored = _unpack_backside_design(raw)
    return {"success": True, "data": restored}


@app.get("/api/backside/recent-files")
def api_backside_recent_files():
    """過去に読み込んだ/保存した実在する裏面デザインファイル(.hagaki)の候補（最大3件）を返す"""
    return {"files": get_recent_files("backside")}


@app.post("/api/backside/select-file")
def api_backside_select_file():
    """OS標準のファイル選択ダイアログで .hagaki ファイルを選択し展開して返す"""
    import subprocess

    initialdir = _get_backside_initial_dir()
    try:
        helper_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "file_dialog_helper.py")
        result = subprocess.run(
            [sys.executable, helper_path, initialdir, "hagaki", "裏面デザインファイル(.hagaki)を選択してください"],
            capture_output=True,
            check=True,
        )
        selected_path = result.stdout.decode("utf-8").strip()
        if not selected_path:
            return {"success": False, "cancelled": True}
        if not os.path.isfile(selected_path):
            return {"success": False, "error": "選択されたファイルが見つかりません"}

        with open(selected_path, "rb") as f:
            raw = f.read()
        restored = _unpack_backside_design(raw)
        add_recent_file(selected_path, "backside")
        return {"success": True, "path": selected_path, "data": restored}
    except HTTPException as he:
        return {"success": False, "error": he.detail}
    except Exception as e:
        print(f"Backside select file error: {e}")
        return {"success": False, "error": str(e)}
    finally:
        _ensure_foreground_window_enabled()


@app.post("/api/backside/load-file")
def api_backside_load_file(body: dict):
    """指定されたパスの .hagaki ファイルを読み込んで展開して返す"""
    path = (body or {}).get("path", "")
    if not path or not os.path.isfile(path):
        # 存在しないパスが指定された場合は履歴からも掃除しておく
        get_recent_files("backside")
        raise HTTPException(status_code=404, detail="指定されたデザインファイルが見つかりません")

    with open(path, "rb") as f:
        raw = f.read()
    restored = _unpack_backside_design(raw)
    add_recent_file(path, "backside")
    return {"success": True, "path": path, "data": restored}


@app.post("/api/backside/save-to-file")
async def api_backside_save_to_file(request: Request):
    """OS標準の保存ダイアログで保存先を選び .hagaki パッケージを保存する"""
    import subprocess
    from datetime import datetime

    try:
        payload = await request.json()
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"不正なJSONデータです: {e}")

    initialdir = _get_backside_initial_dir()
    stamp = datetime.now().strftime("%Y%m%d_%H%M")
    default_name = f"hagaki_backside_{stamp}.hagaki"
    title = "裏面デザイン(.hagaki)の保存先を指定"

    try:
        helper_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "file_save_dialog_helper.py")
        result = subprocess.run(
            [sys.executable, helper_path, initialdir, default_name, "hagaki", title],
            capture_output=True,
            check=True,
        )
        selected_path = result.stdout.decode("utf-8").strip()
        if not selected_path:
            return {"success": False, "cancelled": True}

        if not selected_path.lower().endswith(".hagaki"):
            selected_path += ".hagaki"

        content = _pack_backside_design(payload)
        with open(selected_path, "wb") as f:
            f.write(content)

        add_recent_file(selected_path, "backside")
        return {"success": True, "path": selected_path}
    except Exception as e:
        print(f"Backside save file error: {e}")
        return {"success": False, "error": str(e)}
    finally:
        _ensure_foreground_window_enabled()


def hide_console_window():
    """Windows環境でコンソールウィンドウを非表示にする"""
    try:
        if sys.platform == "win32":
            import ctypes
            hwnd = ctypes.windll.kernel32.GetConsoleWindow()
            if hwnd != 0:
                ctypes.windll.user32.ShowWindow(hwnd, 0)  # 0 = SW_HIDE
    except Exception as e:
        print(f"Failed to hide console window: {e}")

def open_browser(hide_console: bool = False):
    time.sleep(1.5)
    webbrowser.open("http://127.0.0.1:8000")
    if hide_console:
        hide_console_window()

def parse_args(args=None):
    """コマンドライン引数を解析する"""
    import argparse
    parser = argparse.ArgumentParser(description="MiyabiAddressBookApp")
    parser.add_argument("--hide-console", action="store_true", help="起動後にコンソール画面を非表示にする")
    return parser.parse_args(args)

if __name__ == "__main__":
    args = parse_args()

    # Windows環境で --hide-console が指定されており、まだバックグラウンド化されていない場合
    if args.hide_console and sys.platform == "win32" and not os.environ.get("APP_HIDDEN"):
        import subprocess
        env = os.environ.copy()
        env["APP_HIDDEN"] = "1"
        
        # コンソールに一瞬メッセージを出してから自身をコンソール無しで再起動
        print("Starting server in background. The console will now close...")
        time.sleep(1)
        
        CREATE_NO_WINDOW = 0x08000000
        subprocess.Popen(
            [sys.executable] + sys.argv,
            env=env,
            creationflags=CREATE_NO_WINDOW
        )
        # 現在のプロセスを終了させることで親のバッチファイルも終了し、ウィンドウが閉じる
        sys.exit(0)

    threading.Thread(target=open_browser, args=(args.hide_console,), daemon=True).start()
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=False)



