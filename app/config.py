import os
import json
from pydantic import BaseModel, Field

APP_NAME = "MiyabiAddressBookApp"
APPDATA_DIR = os.getenv('APPDATA', os.path.expanduser("~"))
CONFIG_DIR = os.path.join(APPDATA_DIR, f"{APP_NAME}_Data")
os.makedirs(CONFIG_DIR, exist_ok=True)
FRONT_ILLUSTRATIONS_DIR = os.path.join(CONFIG_DIR, "front_illustrations")
os.makedirs(FRONT_ILLUSTRATIONS_DIR, exist_ok=True)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ASSETS_DIR = os.path.join(BASE_DIR, "assets")

SETTINGS_FILE = os.path.join(CONFIG_DIR, "settings.json")
OLD_SETTINGS_FILE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "settings.json")

class SenderInfo(BaseModel):
    zip_code: str = Field(default="", description="郵便番号")
    address1: str = Field(default="", description="住所1")
    address2: str = Field(default="", description="住所2")
    name: str = Field(default="", description="差出人氏名")
    joint_names: str = Field(default="", description="連名（差出人の名前の左隣に表示）")
    print_sender: bool = Field(default=True, description="差出人を印刷するかどうか")

class ZipSettings(BaseModel):
    font_size: float = Field(default=22.0, description="フォントサイズ (px)")
    letter_spacing: float = Field(default=6.8, description="文字間隔/ピッチ (mm)")
    top: float = Field(default=17.0, description="上からの位置 (mm)")
    left: float = Field(default=44.5, description="左からの位置 (mm)")

class SenderZipSettings(BaseModel):
    font_size: float = Field(default=14.0, description="フォントサイズ (px)")
    letter_spacing: float = Field(default=4.0, description="文字間隔/ピッチ (mm)")
    top: float = Field(default=123.0, description="上からの位置 (mm)")
    left: float = Field(default=5.7, description="左からの位置 (mm)")

class PageOffset(BaseModel):
    top: float = Field(default=0.0, description="上方向のズレ補正 (mm)")
    left: float = Field(default=0.0, description="左方向のズレ補正 (mm)")

class FrontIllustration(BaseModel):
    id: str = Field(description="イラスト固有ID")
    name: str = Field(default="", description="元のファイル名")
    filename: str = Field(description="保存された画像ファイル名")
    left: float = Field(default=10.0, description="左からの位置 (mm)")
    top: float = Field(default=10.0, description="上からの位置 (mm)")
    width: float = Field(default=30.0, description="幅 (mm)")
    height: float = Field(default=30.0, description="高さ (mm)")
    angle: float = Field(default=0.0, description="回転角度 (度)")
    opacity: float = Field(default=1.0, description="不透明度 (0.0〜1.0)")
    flip_x: bool = Field(default=False, description="左右反転")
    flip_y: bool = Field(default=False, description="上下反転")

class AppSettings(BaseModel):
    last_opened_file: str = Field(default="", description="前回開いたExcelファイルのパス")
    recent_files: list[str] = Field(default_factory=list, description="過去に開いた住所録Excelファイルのパス履歴（新しい順）")
    recent_backside_files: list[str] = Field(default_factory=list, description="過去に読み込んだ裏面デザインファイル(.hagaki)のパス履歴（新しい順）")
    sender: SenderInfo = Field(default_factory=SenderInfo)
    recipient_zip: ZipSettings = Field(default_factory=ZipSettings)
    sender_zip: SenderZipSettings = Field(default_factory=SenderZipSettings)
    page_offset: PageOffset = Field(default_factory=PageOffset)
    postcard_font: str = Field(default="", description="はがき宛名面のフォント名（空=デフォルトフォントスタック）")
    postcard_font_weight: int = Field(default=500, description="はがき宛名面のフォントの太さ（400/500/700/900）")
    print_front_illustrations: bool = Field(default=True, description="表面のイラストを印刷・表示するかどうか")
    front_illustrations: list[FrontIllustration] = Field(default_factory=list, description="表面（宛名面）の共通イラスト一覧")
    grid_columns_locked: bool = Field(default=True, description="住所録グリッドの列順を固定するかどうか")
    grid_column_order: list[str] = Field(default_factory=list, description="住所録グリッドの列順序（氏名以外のフィールド名一覧）")

MAX_RECENT_FILES_STORED = 10
MAX_RECENT_FILES_DISPLAY = 3


def _normalize_path(path: str) -> str:
    if not path:
        return ""
    return os.path.normpath(os.path.abspath(path))


def add_recent_file(path: str, kind: str = "excel") -> list[str]:
    """指定されたファイルパスを履歴の先頭に追加して設定を保存する"""
    if not path:
        return []
    norm_path = _normalize_path(path)
    norm_key = os.path.normcase(norm_path)

    settings = load_settings()
    attr = "recent_backside_files" if kind == "backside" else "recent_files"
    existing = getattr(settings, attr, []) or []

    updated = [norm_path]
    seen = {norm_key}
    for p in existing:
        if not p:
            continue
        np = _normalize_path(p)
        nk = os.path.normcase(np)
        if nk not in seen:
            seen.add(nk)
            updated.append(np)
        if len(updated) >= MAX_RECENT_FILES_STORED:
            break

    setattr(settings, attr, updated)
    if kind == "excel":
        settings.last_opened_file = norm_path
    save_settings(settings)
    return updated


def get_recent_files(kind: str = "excel", limit: int = MAX_RECENT_FILES_DISPLAY) -> list[dict]:
    """実在する過去ファイル履歴を新しい順で最大 limit 件返す。存在しないパスは除外する。"""
    settings = load_settings()
    attr = "recent_backside_files" if kind == "backside" else "recent_files"
    raw_list = list(getattr(settings, attr, []) or [])

    # 既存の last_opened_file が履歴に未登録の場合は先頭候補として補完
    if kind == "excel" and settings.last_opened_file:
        last_norm = _normalize_path(settings.last_opened_file)
        if os.path.normcase(last_norm) not in {os.path.normcase(_normalize_path(p)) for p in raw_list if p}:
            raw_list.insert(0, last_norm)

    valid_paths: list[str] = []
    seen: set[str] = set()
    changed = False

    for p in raw_list:
        if not p:
            changed = True
            continue
        np = _normalize_path(p)
        nk = os.path.normcase(np)
        if nk in seen:
            changed = True
            continue
        if os.path.isfile(np):
            seen.add(nk)
            valid_paths.append(np)
        else:
            changed = True

    if changed or valid_paths != (getattr(settings, attr, []) or []):
        setattr(settings, attr, valid_paths[:MAX_RECENT_FILES_STORED])
        save_settings(settings)

    return [
        {
            "path": p,
            "name": os.path.basename(p),
            "dir": os.path.dirname(p),
        }
        for p in valid_paths[:limit]
    ]

def _migrate_settings_if_needed():
    if os.path.exists(SETTINGS_FILE):
        return

    if os.path.exists(OLD_SETTINGS_FILE):
        try:
            import shutil
            shutil.copy2(OLD_SETTINGS_FILE, SETTINGS_FILE)
        except Exception as e:
            print(f"Failed to migrate settings from {OLD_SETTINGS_FILE}: {e}")

def load_settings() -> AppSettings:
    """Load settings from JSON file. Returns default settings if file doesn't exist."""
    _migrate_settings_if_needed()
    
    if not os.path.exists(SETTINGS_FILE):
        default_settings = AppSettings()
        save_settings(default_settings)
        return default_settings
    
    try:
        with open(SETTINGS_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
            
        settings = AppSettings.model_validate(data)
        
        # Check if there are any new fields or missing keys in the loaded data
        # If the dumped model data is different from what we read, save the updated settings
        # Ensure dumping uses python primitives (mode="json")
        dumped_data = json.loads(settings.model_dump_json())
        if data != dumped_data:
            save_settings(settings)
            
        return settings
    except Exception as e:
        print(f"Error loading settings: {e}. Using defaults.")
        return AppSettings()

def save_settings(settings: AppSettings) -> bool:
    """Save settings to JSON file."""
    try:
        with open(SETTINGS_FILE, "w", encoding="utf-8") as f:
            # Pydantic v2 dump to dict then json
            json.dump(settings.model_dump(), f, ensure_ascii=False, indent=2)
        return True
    except Exception as e:
        print(f"Error saving settings: {e}")
        return False
