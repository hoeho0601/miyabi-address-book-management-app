import os
import re
from datetime import datetime
import openpyxl
import threading

# Excelファイルアクセス用ロック
excel_lock = threading.Lock()

def _safe_save_workbook(wb, excel_file: str):
    temp_file = excel_file + ".tmp"
    try:
        wb.save(temp_file)
    except Exception as e:
        if os.path.exists(temp_file):
            try:
                os.remove(temp_file)
            except OSError:
                pass
        raise e
    os.replace(temp_file, excel_file)

# Default Excel file path (used if no file is selected at startup)
DEFAULT_EXCEL_FILE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "21621_nengajou_juushoroku2.xlsx")

# Currently loaded file path (can be changed via select_file)
CURRENT_FILE = DEFAULT_EXCEL_FILE
_current_file_lock = threading.Lock()

def get_current_file() -> str:
    with _current_file_lock:
        return CURRENT_FILE

def set_current_file(path: str):
    global CURRENT_FILE
    with _current_file_lock:
        CURRENT_FILE = path

def get_default_year() -> int:
    """
    Get the default year based on the current system date.
    Rule: Feb 2025 to Jan 2026 -> 2026.
    So, if Month >= 2, year = CurrentYear + 1. If Month == 1, year = CurrentYear.
    """
    now = datetime.now()
    if now.month >= 2:
        return now.year + 1
    else:
        return now.year

# ---------------------------------------------------------------------------
# 年度管理シート ヘルパー
# 年度管理シートの列構成: 管理番号 | 年度 | 送付状況 | 受取状況
# 管理番号は住所録シートの「管理番号」カラムと紐づく
# ---------------------------------------------------------------------------
ANNUAL_SHEET_NAME = "年度管理"
MGMT_ID_COLUMN = "管理番号"

def _load_annual_sheet(wb) -> dict:
    """
    年度管理シートを読み込み、{(管理番号, 年度): {send_status, receive_status}} の辞書を返す。
    シートが存在しない場合は空辞書を返す。
    """
    if ANNUAL_SHEET_NAME not in wb.sheetnames:
        return {}

    ws = wb[ANNUAL_SHEET_NAME]
    data = {}
    for r in range(2, ws.max_row + 1):
        mgmt_id = ws.cell(row=r, column=1).value
        year_val = ws.cell(row=r, column=2).value
        send_status = ws.cell(row=r, column=3).value
        receive_status = ws.cell(row=r, column=4).value

        if mgmt_id is None or year_val is None:
            continue
        try:
            key = (int(mgmt_id), int(year_val))
            data[key] = {
                "send_status": str(send_status).strip() if send_status is not None else "",
                "receive_status": str(receive_status).strip() if receive_status is not None else ""
            }
        except (ValueError, TypeError):
            continue
    return data

def _get_sheet_styles() -> dict:
    """テンプレート・出力シート共通のopenpyxlスタイルオブジェクトを生成して返す。"""
    from openpyxl.styles import Font, PatternFill, Border, Side, Alignment
    header_side = Side(style="thin", color="4B5563")
    header_bottom = Side(style="medium", color="CCA43B")
    data_side = Side(style="thin", color="D1D5DB")
    return {
        "header_font": Font(name="Yu Gothic UI", size=10.5, bold=True, color="FFFFFF"),
        "data_font": Font(name="Yu Gothic UI", size=10, bold=False, color="111827"),
        "green_bold_font": Font(name="Yu Gothic UI", size=10, bold=True, color="15803D"),
        "blue_bold_font": Font(name="Yu Gothic UI", size=10, bold=True, color="1D4ED8"),
        "slate_bold_font": Font(name="Yu Gothic UI", size=10, bold=True, color="4B5563"),
        "red_bold_font": Font(name="Yu Gothic UI", size=10, bold=True, color="DC2626"),
        "header_fill": PatternFill(start_color="1F2937", end_color="1F2937", fill_type="solid"),
        "even_fill": PatternFill(start_color="FFFFFF", end_color="FFFFFF", fill_type="solid"),
        "odd_fill": PatternFill(start_color="F8FAFC", end_color="F8FAFC", fill_type="solid"),
        "header_border": Border(left=header_side, right=header_side, top=header_side, bottom=header_bottom),
        "data_border": Border(left=data_side, right=data_side, top=data_side, bottom=data_side),
        "header_align": Alignment(horizontal="center", vertical="center", wrap_text=True),
        "center_align": Alignment(horizontal="center", vertical="center"),
        "left_align": Alignment(horizontal="left", vertical="center"),
    }


def _apply_table_style(ws, width_map: dict, default_width: int, center_cols: set, font_resolver=None):
    """ヘッダー・ゼブラ背景・罫線・列幅・枠固定・オートフィルタをシートに適用する。"""
    from openpyxl.utils import get_column_letter
    if ws.max_column == 0 or ws.max_row == 0:
        return

    headers = [str(ws.cell(row=1, column=c).value or "").strip() for c in range(1, ws.max_column + 1)]
    if not any(headers):
        return

    styles = _get_sheet_styles()
    ws.row_dimensions[1].height = 26

    for c_idx, h in enumerate(headers, 1):
        cell = ws.cell(row=1, column=c_idx)
        cell.font = styles["header_font"]
        cell.fill = styles["header_fill"]
        cell.border = styles["header_border"]
        cell.alignment = styles["header_align"]
        ws.column_dimensions[get_column_letter(c_idx)].width = width_map.get(h, default_width)

    for r_idx in range(2, ws.max_row + 1):
        ws.row_dimensions[r_idx].height = 22
        row_fill = styles["even_fill"] if r_idx % 2 == 0 else styles["odd_fill"]
        for c_idx, h in enumerate(headers, 1):
            cell = ws.cell(row=r_idx, column=c_idx)
            cell.fill = row_fill
            cell.border = styles["data_border"]
            cell.alignment = styles["center_align"] if h in center_cols else styles["left_align"]
            val_str = str(cell.value).strip() if cell.value is not None else ""
            cell.font = font_resolver(h, val_str, styles) if font_resolver else styles["data_font"]

    ws.freeze_panes = "A2"
    ws.auto_filter.ref = f"A1:{get_column_letter(len(headers))}{ws.max_row}"


def _split_name_or_kana(val) -> tuple:
    """空白（半角・全角スペース）で氏と名に分割する。"""
    s = str(val).strip() if val is not None else ""
    if not s:
        return "", ""
    parts = re.split(r"[\s\u3000]+", s, maxsplit=1)
    if len(parts) == 2:
        return parts[0].strip(), parts[1].strip()
    return parts[0].strip(), ""


def _join_name_or_kana(last_val, first_val) -> str:
    """氏と名を半角スペース1つで結合する。"""
    l = str(last_val).strip() if last_val is not None else ""
    f = str(first_val).strip() if first_val is not None else ""
    return " ".join(p for p in (l, f) if p)


def _style_address_sheet(ws):
    """住所録シートのセル書式を整備する。"""
    width_map = {
        "管理番号": 10,
        "氏": 12,
        "名": 12,
        "フリガナ（氏）": 14,
        "フリガナ（名）": 14,
        "氏名": 20,
        "フリガナ": 22,
        "連名": 12,
        "敬称": 8,
        "会社名": 22,
        "部署名": 18,
        "郵便番号": 13,
        "住所1": 28,
        "住所2": 22,
        "電話番号": 16,
        "印刷指定": 10,
        "履歴": 34,
        "送付停止": 10,
        "備考": 20,
    }
    center_cols = {"管理番号", "敬称", "郵便番号", "電話番号", "印刷指定", "送付停止"}

    def font_resolver(header, val_str, styles):
        if header == "印刷指定" and val_str == "○":
            return styles["green_bold_font"]
        if header == "送付停止" and val_str == "停止":
            return styles["red_bold_font"]
        return styles["data_font"]

    _apply_table_style(ws, width_map, 15, center_cols, font_resolver)


def _style_annual_sheet(ws):
    """年度管理シートのセル書式を整備する。"""
    width_map = {
        "管理番号": 12,
        "年度": 10,
        "送付状況": 12,
        "受取状況": 12,
    }
    center_cols = {"管理番号", "年度", "送付状況", "受取状況"}

    def font_resolver(header, val_str, styles):
        if header == "送付状況" and val_str == "送":
            return styles["blue_bold_font"]
        if header == "受取状況" and val_str == "受":
            return styles["green_bold_font"]
        if header in ("送付状況", "受取状況") and val_str in ("喪送", "喪受"):
            return styles["slate_bold_font"]
        return styles["data_font"]

    _apply_table_style(ws, width_map, 12, center_cols, font_resolver)


def _style_zipcode_sheet(ws):
    """郵便番号データシートのセル書式を整備する。"""
    width_map = {
        "郵便番号": 13,
        "都道府県": 12,
        "市区町村": 18,
        "町域": 24,
        "住所": 40,
    }
    _apply_table_style(ws, width_map, 16, {"郵便番号"})


def _ensure_annual_sheet(wb):
    """年度管理シートが存在しない場合は作成してヘッダを設定する。"""
    if ANNUAL_SHEET_NAME not in wb.sheetnames:
        ws = wb.create_sheet(ANNUAL_SHEET_NAME)
        ws.cell(row=1, column=1, value="管理番号")
        ws.cell(row=1, column=2, value="年度")
        ws.cell(row=1, column=3, value="送付状況")
        ws.cell(row=1, column=4, value="受取状況")
    return wb[ANNUAL_SHEET_NAME]

def _save_annual_sheet(wb, annual_updates: dict):
    """
    annual_updates: {(管理番号, 年度): {send_status, receive_status}}
    既存の年度管理シートに上書き・追記する。
    """
    ws = _ensure_annual_sheet(wb)

    # 既存データを読み込む
    existing = {}
    for r in range(2, ws.max_row + 1):
        mgmt_id = ws.cell(row=r, column=1).value
        year_val = ws.cell(row=r, column=2).value
        if mgmt_id is None or year_val is None:
            continue
        try:
            key = (int(mgmt_id), int(year_val))
            existing[key] = r
        except (ValueError, TypeError):
            continue

    # 次に書き込む行番号（既存行の最大値+1、なければ2）
    next_row = ws.max_row + 1 if ws.max_row >= 1 else 2

    for key, vals in annual_updates.items():
        if key in existing:
            row_idx = existing[key]
        else:
            row_idx = next_row
            next_row += 1  # 複数新規行がある場合のためにインクリメント

        ws.cell(row=row_idx, column=1, value=key[0])
        ws.cell(row=row_idx, column=2, value=key[1])
        ws.cell(row=row_idx, column=3, value=vals.get("send_status") if vals.get("send_status") is not None else None)
        ws.cell(row=row_idx, column=4, value=vals.get("receive_status") if vals.get("receive_status") is not None else None)

    _style_annual_sheet(ws)

def parse_history(original_history: str, annual_data: dict) -> str:
    """
    Merge the original static history string and the dynamically computed history
    from annual data columns, returning a clean, sorted, comma-separated history string.
    """
    history_items = set()

    # 1. Parse original history (e.g. "2020年喪中受取,2021年送付")
    if original_history:
        parts = re.split(r'[,\s]+', str(original_history).strip())
        for p in parts:
            if p:
                history_items.add(p)

    # 2. Add dynamic history from other years
    for yr, stats in annual_data.items():
        send = stats.get('send_status', '')
        recv = stats.get('receive_status', '')
        if send == '送':
            history_items.add(f"{yr}年送付")
        elif send == '喪送':
            history_items.add(f"{yr}年喪中送付")
        if recv == '喪受':
            history_items.add(f"{yr}年喪中受取")
        elif recv == '受':
            history_items.add(f"{yr}年受取")

    def extract_year_key(item):
        m = re.search(r'(\d{4})', item)
        if m:
            return int(m.group(1))
        return 0

    sorted_items = sorted(list(history_items), key=extract_year_key, reverse=True)
    return ",".join(sorted_items)


def _load_mgmt_id_map(ws, headers: list, col_indices: dict) -> dict:
    """
    住所録シートから (行番号 -> 管理番号) のマッピングを読み取る。
    「管理番号」カラムが存在する場合はそれを使い、
    存在しない場合は行番号を管理番号として使う（後方互換）。
    """
    mgmt_map = {}
    if MGMT_ID_COLUMN in col_indices:
        col_idx = col_indices[MGMT_ID_COLUMN]
        for r in range(2, ws.max_row + 1):
            val = ws.cell(row=r, column=col_idx).value
            if val is not None:
                try:
                    mgmt_map[r] = int(val)
                except (ValueError, TypeError):
                    mgmt_map[r] = r  # fallback
            else:
                mgmt_map[r] = r  # fallback: no value, use row number
    else:
        # 後方互換: 管理番号カラムがない場合は行番号を管理番号とする
        for r in range(2, ws.max_row + 1):
            mgmt_map[r] = r
    return mgmt_map


def _get_max_mgmt_id(ws, col_indices: dict) -> int:
    """
    住所録シートの「管理番号」カラムから最大の管理番号を取得する。
    カラムが存在しない場合は最終行番号を返す。
    """
    max_id = 0
    if MGMT_ID_COLUMN in col_indices:
        col_idx = col_indices[MGMT_ID_COLUMN]
        for r in range(2, ws.max_row + 1):
            val = ws.cell(row=r, column=col_idx).value
            if val is not None:
                try:
                    max_id = max(max_id, int(val))
                except (ValueError, TypeError):
                    pass
    if max_id == 0:
        max_id = ws.max_row  # fallback: use max row number
    return max_id


def load_contacts(target_year: int, file_path: str = None) -> dict:
    with excel_lock:
        return _load_contacts_impl(target_year, file_path)

def _load_contacts_impl(target_year: int, file_path: str = None) -> dict:
    """
    Load contacts from the Excel sheet.
    Organizes data by target_year, reads send_status/receive_status from 年度管理 sheet.
    """
    excel_file = file_path or CURRENT_FILE

    if not excel_file or not os.path.exists(excel_file):
        return {"contacts": [], "available_years": [target_year], "error": "Excelファイルが見つかりません"}

    try:
        wb = openpyxl.load_workbook(excel_file, data_only=True)
        if '住所録' not in wb.sheetnames:
            return {"contacts": [], "available_years": [target_year], "error": "'住所録' シートが見つかりません"}

        ws = wb['住所録']

        # Read header row
        headers = [ws.cell(row=1, column=c).value for c in range(1, ws.max_column + 1)]
        headers = [str(h).strip() if h is not None else f"Column{i}" for i, h in enumerate(headers, 1)]

        col_indices = {h: i for i, h in enumerate(headers, 1)}

        # 管理番号のマッピングを読み込む
        mgmt_id_map = _load_mgmt_id_map(ws, headers, col_indices)

        # Detect available years from old-style column headers (backward compat)
        detected_years = set()
        for h in headers:
            m = re.match(r'^(印刷指定)_(\d{4})$', h)
            if m:
                detected_years.add(int(m.group(2)))

        # Also collect years from 年度管理 sheet
        annual_sheet_data = _load_annual_sheet(wb)
        for (mgmt_id, yr) in annual_sheet_data.keys():
            detected_years.add(yr)

        current_def = get_default_year()
        available_years = sorted(list(detected_years | {target_year, current_def, current_def - 1, current_def + 1}))

        contacts = []

        base_cols = {
            "co_recipient": "連名",
            "honorific": "敬称",
            "company": "会社名",
            "department": "部署名",
            "zip_code": "郵便番号",
            "address1": "住所1",
            "address2": "住所2",
            "phone": "電話番号",
            "history": "履歴",
            "stop_sending": "送付停止",
            "notes": "備考"
        }

        # ヘッダ名の揺らぎ（空白・全半角括弧など）も吸収して列を特定する
        def _find_col(candidates):
            for cand in candidates:
                if cand in col_indices:
                    return col_indices[cand]
            # 空白除去した比較でフォールバック
            norm_map = {re.sub(r"[\s\u3000]+", "", h): idx for h, idx in col_indices.items()}
            for cand in candidates:
                nc = re.sub(r"[\s\u3000]+", "", cand)
                if nc in norm_map:
                    return norm_map[nc]
            return None

        ln_idx = _find_col(["氏", "姓"])
        fn_idx = _find_col(["名"])
        legacy_name_idx = _find_col(["氏名", "お名前", "名前", "宛名"])
        lk_idx = _find_col(["フリガナ（氏）", "フリガナ(氏)", "フリガナ（姓）", "フリガナ(姓)", "氏フリガナ", "セイ"])
        fk_idx = _find_col(["フリガナ（名）", "フリガナ(名)", "名フリガナ", "メイ"])
        legacy_kana_idx = _find_col(["フリガナ", "ふりがな", "カナ", "かな"])

        for r in range(2, ws.max_row + 1):
            row_cells = [ws.cell(row=r, column=c).value for c in range(1, ws.max_column + 1)]
            if not any(v is not None for v in row_cells):
                continue

            # 管理番号をマッピングから取得（なければ行番号）
            mgmt_id = mgmt_id_map.get(r, r)
            contact = {"id": mgmt_id}

            # 氏・名（新形式優先、行単位で空なら旧形式「氏名」から空白分割して補完）
            last_name = str(ws.cell(row=r, column=ln_idx).value).strip() if ln_idx and ws.cell(row=r, column=ln_idx).value is not None else ""
            first_name = str(ws.cell(row=r, column=fn_idx).value).strip() if fn_idx and ws.cell(row=r, column=fn_idx).value is not None else ""
            if not last_name and not first_name and legacy_name_idx:
                raw_name = ws.cell(row=r, column=legacy_name_idx).value
                last_name, first_name = _split_name_or_kana(raw_name)

            # フリガナ（氏）・フリガナ（名）（新形式優先、行単位で空なら旧形式「フリガナ」から空白分割して補完）
            last_name_kana = str(ws.cell(row=r, column=lk_idx).value).strip() if lk_idx and ws.cell(row=r, column=lk_idx).value is not None else ""
            first_name_kana = str(ws.cell(row=r, column=fk_idx).value).strip() if fk_idx and ws.cell(row=r, column=fk_idx).value is not None else ""
            if not last_name_kana and not first_name_kana and legacy_kana_idx:
                raw_kana = ws.cell(row=r, column=legacy_kana_idx).value
                last_name_kana, first_name_kana = _split_name_or_kana(raw_kana)

            contact["last_name"] = last_name
            contact["first_name"] = first_name
            contact["last_name_kana"] = last_name_kana
            contact["first_name_kana"] = first_name_kana
            contact["name"] = _join_name_or_kana(last_name, first_name)
            contact["kana"] = _join_name_or_kana(last_name_kana, first_name_kana)

            for key, col_name in base_cols.items():
                col_idx = col_indices.get(col_name)
                val = ws.cell(row=r, column=col_idx).value if col_idx else None
                contact[key] = str(val).strip() if val is not None else ""

            # --- 年度管理シートから送付状況・受取状況を取得 ---
            annual_key = (mgmt_id, target_year)
            annual_vals = annual_sheet_data.get(annual_key, {})
            send_status = annual_vals.get("send_status", "")
            receive_status = annual_vals.get("receive_status", "")

            # 印刷指定 (住所録シートのみ)
            target_print_col = f"印刷指定_{target_year}"
            if target_print_col in col_indices:
                print_target = ws.cell(row=r, column=col_indices[target_print_col]).value
            else:
                print_target = ws.cell(row=r, column=col_indices.get("印刷指定")).value if col_indices.get("印刷指定") and target_year == current_def else None

            contact["print_target"] = str(print_target).strip() if print_target is not None else ""
            contact["send_status"] = send_status
            contact["receive_status"] = receive_status

            # Build history from past years (年度管理シート)
            past_annual_data = {}
            all_annual_data = {}
            for yr in available_years:
                ak = (mgmt_id, yr)
                if ak in annual_sheet_data:
                    all_annual_data[yr] = annual_sheet_data[ak]
                    if yr < target_year:
                        past_annual_data[yr] = annual_sheet_data[ak]

            original_history_val = contact["history"]
            contact["history"] = parse_history(original_history_val, past_annual_data)
            contact["_original_history"] = original_history_val
            contact["annual_data"] = all_annual_data

            contacts.append(contact)

        wb.close()
        return {
            "contacts": contacts,
            "available_years": available_years,
            "error": None,
            "file_path": excel_file
        }
    except Exception as e:
        print(f"Error loading contacts: {e}")
        return {"contacts": [], "available_years": [target_year], "error": str(e)}


def save_contacts(contacts_data: list, target_year: int, file_path: str = None) -> dict:
    with excel_lock:
        return _save_contacts_impl(contacts_data, target_year, file_path)

def _save_contacts_impl(contacts_data: list, target_year: int, file_path: str = None) -> dict:
    """
    Rewrite the Excel file with the updated contact list.
    Writes send_status/receive_status to the 年度管理 sheet.
    管理番号を住所録シートに保存し、新規行には自動採番する。
    """
    excel_file = file_path or CURRENT_FILE

    if not excel_file or not os.path.exists(excel_file):
        return {"success": False, "error": "Excelファイルが見つかりません"}

    try:
        wb = openpyxl.load_workbook(excel_file)
        if '住所録' not in wb.sheetnames:
            return {"success": False, "error": "'住所録' シートが見つかりません"}

        ws = wb['住所録']

        orig_headers = [ws.cell(row=1, column=c).value for c in range(1, ws.max_column + 1)]
        orig_headers = [str(h).strip() if h is not None else "" for h in orig_headers]

        # 管理番号を先頭に追加した base_headers（氏・名・フリガナ氏・フリガナ名の4列形式）
        base_headers = [
            MGMT_ID_COLUMN,
            '氏', '名', 'フリガナ（氏）', 'フリガナ（名）', '連名', '敬称',
            '会社名', '部署名', '郵便番号', '住所1', '住所2',
            '電話番号', '印刷指定', '履歴', '送付停止', '備考'
        ]

        # Keep any existing year-suffixed columns for backward compat
        # Exclude legacy columns that are now managed by the 年度管理 sheet or migrated to 4-column names.
        legacy_pattern = re.compile(r'^(印刷状況|喪中をもらった)_\d{4}$')
        other_headers = []
        for h in orig_headers:
            if h and h not in base_headers and h not in ('氏名', 'フリガナ', '姓', '喪中をもらった', '印刷状況', '送付状況', '受取状況', MGMT_ID_COLUMN):
                if not legacy_pattern.match(h):
                    other_headers.append(h)

        final_headers = base_headers + sorted(set(other_headers))
        col_mappings = {h: i for i, h in enumerate(final_headers, 1)}

        # Preserve other-year annual data (old-style columns)
        def get_row_key(row_idx):
            if '氏' in orig_headers or '名' in orig_headers:
                ln = ws.cell(row=row_idx, column=orig_headers.index('氏') + 1).value if '氏' in orig_headers else ""
                fn = ws.cell(row=row_idx, column=orig_headers.index('名') + 1).value if '名' in orig_headers else ""
                name = _join_name_or_kana(ln, fn)
            else:
                raw_n = ws.cell(row=row_idx, column=orig_headers.index('氏名') + 1).value if '氏名' in orig_headers else ""
                ln, fn = _split_name_or_kana(raw_n)
                name = _join_name_or_kana(ln, fn)
            zip_c = ws.cell(row=row_idx, column=orig_headers.index('郵便番号') + 1).value if '郵便番号' in orig_headers else ""
            phone = ws.cell(row=row_idx, column=orig_headers.index('電話番号') + 1).value if '電話番号' in orig_headers else ""
            return f"{name}|{zip_c}|{phone}"

        existing_other_years_data = {}
        for r in range(2, ws.max_row + 1):
            key = get_row_key(r)
            row_data = {}
            for h in other_headers:
                if h in orig_headers:
                    val = ws.cell(row=r, column=orig_headers.index(h) + 1).value
                    if val is not None:
                        row_data[h] = val
            existing_other_years_data[key] = row_data

        # 既存管理番号の最大値を取得（新規行の採番用）
        orig_col_indices = {h: i for i, h in enumerate(orig_headers, 1)}
        current_max_mgmt_id = _get_max_mgmt_id(ws, orig_col_indices)
        next_mgmt_id = current_max_mgmt_id + 1

        ws.delete_rows(2, ws.max_row + 1)

        for idx, h in enumerate(final_headers, 1):
            ws.cell(row=1, column=idx, value=h)

        base_col_keys = {
            "氏": "last_name",
            "名": "first_name",
            "フリガナ（氏）": "last_name_kana",
            "フリガナ（名）": "first_name_kana",
            "連名": "co_recipient",
            "敬称": "honorific",
            "会社名": "company",
            "部署名": "department",
            "郵便番号": "zip_code",
            "住所1": "address1",
            "住所2": "address2",
            "電話番号": "phone",
            "履歴": "_original_history",
            "送付停止": "stop_sending",
            "備考": "notes"
        }

        # Prepare annual sheet updates
        annual_updates = {}

        for idx, contact in enumerate(contacts_data, 2):
            # --- 管理番号の決定 ---
            raw_id = contact.get("id")
            mgmt_id = None

            if raw_id is not None:
                # 一時ID（"new_" で始まる）の場合は新規採番
                if isinstance(raw_id, str) and raw_id.startswith("new_"):
                    mgmt_id = next_mgmt_id
                    next_mgmt_id += 1
                    contact["id"] = mgmt_id  # メモリ上の contact も更新
                else:
                    try:
                        mgmt_id = int(raw_id)
                    except (ValueError, TypeError):
                        mgmt_id = next_mgmt_id
                        next_mgmt_id += 1
                        contact["id"] = mgmt_id
            else:
                mgmt_id = next_mgmt_id
                next_mgmt_id += 1
                contact["id"] = mgmt_id

            # 管理番号を住所録シートに書き込む
            ws.cell(row=idx, column=col_mappings[MGMT_ID_COLUMN], value=mgmt_id)

            # 氏・名・フリガナのフォールバック補完（空文字や旧形式クライアントからの保存でも氏名が消えないようにする）
            if not str(contact.get("last_name") or "").strip() and not str(contact.get("first_name") or "").strip() and str(contact.get("name") or "").strip():
                ln, fn = _split_name_or_kana(contact.get("name"))
                contact["last_name"] = ln
                contact["first_name"] = fn
            if not str(contact.get("last_name_kana") or "").strip() and not str(contact.get("first_name_kana") or "").strip() and str(contact.get("kana") or "").strip():
                lk, fk = _split_name_or_kana(contact.get("kana"))
                contact["last_name_kana"] = lk
                contact["first_name_kana"] = fk

            # 他のカラムを書き込む
            for col_name, key in base_col_keys.items():
                val = contact.get(key, "")
                if key == "_original_history" and val == "":
                    val = contact.get("history", "")
                ws.cell(row=idx, column=col_mappings[col_name], value=val if val != "" else None)

            # 印刷指定 (住所録シートに残す)
            print_target_val = contact.get("print_target")
            if "印刷指定" in col_mappings:
                ws.cell(row=idx, column=col_mappings["印刷指定"],
                        value=print_target_val if print_target_val else None)

            # Old-style other years columns
            full_name_key = _join_name_or_kana(contact.get("last_name", ""), contact.get("first_name", ""))
            comp_key = f"{full_name_key}|{contact.get('zip_code')}|{contact.get('phone')}"
            other_data = existing_other_years_data.get(comp_key, {})
            for h in other_headers:
                val = other_data.get(h)
                ws.cell(row=idx, column=col_mappings[h], value=val)

            # --- 年度管理シートへ送付状況・受取状況を書き込む ---
            # target_year を使って正しい年度の行に書き込む
            annual_updates[(mgmt_id, target_year)] = {
                "send_status": contact.get("send_status", ""),
                "receive_status": contact.get("receive_status", "")
            }

        # Write 年度管理 sheet (also styles 年度管理)
        _save_annual_sheet(wb, annual_updates)

        # Style 住所録 sheet
        _style_address_sheet(ws)

        # Remove table definitions from worksheets to prevent Excel corruption
        # openpyxl does not properly update table references after row manipulation
        for sheet_name in wb.sheetnames:
            sheet = wb[sheet_name]
            if sheet._tables:
                sheet._tables = {}

        _safe_save_workbook(wb, excel_file)
        wb.close()
        return {"success": True, "error": None}
    except PermissionError as e:
        print(f"PermissionError saving contacts: {e}")
        return {"success": False, "error": "ファイルが他で開かれています。開いている場合は閉じてから再度保存ボタンを押下してください。"}
    except Exception as e:
        print(f"Error saving contacts: {e}")
        return {"success": False, "error": str(e)}


def get_today_zipcode_data() -> dict:
    with excel_lock:
        return _get_today_zipcode_data_impl()

def _get_today_zipcode_data_impl() -> dict:
    """
    当日の日付(YYYYMMDD)に合致する「郵便番号データ_YYYYMMDD*」シートを探し、
    最も新しいシートの内容を読み込んで返す。
    返り値は { zipcode(ハイフンなし): [{address1, address2, address3}, ...], ... } の形式。
    存在しない場合は {} を返す。
    """
    excel_file = CURRENT_FILE
    if not excel_file or not os.path.exists(excel_file):
        return {}
    
    now = datetime.now()
    today_prefix = f"郵便番号データ_{now.strftime('%Y%m%d')}"

    try:
        wb = openpyxl.load_workbook(excel_file, data_only=True, read_only=True)
        # 条件に合致するシートを抽出し、文字列降順（＝最新順）でソート
        candidate_sheets = sorted([s for s in wb.sheetnames if s.startswith(today_prefix)], reverse=True)
        
        if not candidate_sheets:
            wb.close()
            return {}
        
        target_sheet_name = candidate_sheets[0]
        ws = wb[target_sheet_name]
        
        data = {}
        # ヘッダー行をスキップ（min_row=2）
        for row in ws.iter_rows(min_row=2, values_only=True):
            if not row or not row[0]:
                continue
            
            # zipcode, address1, address2, address3, full_address
            zipcode = str(row[0]).replace("-", "").strip()
            address1 = str(row[1] or "").strip()
            address2 = str(row[2] or "").strip()
            address3 = str(row[3] or "").strip()
            
            if zipcode not in data:
                data[zipcode] = []
            
            data[zipcode].append({
                "address1": address1,
                "address2": address2,
                "address3": address3,
                "zipcode": row[0] # zipcloud APIの形式に合わせて一応セットしておく
            })
            
        wb.close()
        return data
    except Exception as e:
        print(f"Error reading today zipcode data: {e}")
        return {}


def save_annual_history(updates_list: list, file_path: str = None) -> dict:
    """
    Save multiple years of history updates directly to the 年度管理 sheet.
    updates_list format: [{"id": int, "updates": { year_str: {"send_status": str, "receive_status": str} }}]
    """
    with excel_lock:
        excel_file = file_path or CURRENT_FILE
        if not excel_file or not os.path.exists(excel_file):
            return {"success": False, "error": "Excelファイルが見つかりません"}

        try:
            wb = openpyxl.load_workbook(excel_file)
            annual_updates = {}
            for item in updates_list:
                mgmt_id = item.get("id")
                if not mgmt_id:
                    continue
                
                # Try to parse id safely
                try:
                    mgmt_id = int(mgmt_id)
                except ValueError:
                    pass
                
                updates = item.get("updates", {})
                for yr_str, stats in updates.items():
                    try:
                        yr_int = int(yr_str)
                        annual_updates[(mgmt_id, yr_int)] = stats
                    except ValueError:
                        pass
            
            _save_annual_sheet(wb, annual_updates)

            if "住所録" in wb.sheetnames:
                ws = wb["住所録"]
                headers = [ws.cell(row=1, column=c).value for c in range(1, ws.max_column + 1)]
                headers = [str(h).strip() if h is not None else "" for h in headers]
                col_indices = {h: i for i, h in enumerate(headers, 1)}
                
                mgmt_id_map = _load_mgmt_id_map(ws, headers, col_indices)
                reverse_mgmt_map = {v: k for k, v in mgmt_id_map.items()}
                
                stop_sending_col = col_indices.get("送付停止")
                if stop_sending_col:
                    for item in updates_list:
                        if "stop_sending" in item:
                            mgmt_id = item.get("id")
                            if not mgmt_id: continue
                            try: mgmt_id = int(mgmt_id)
                            except: pass
                            if mgmt_id in reverse_mgmt_map:
                                row_num = reverse_mgmt_map[mgmt_id]
                                val = item["stop_sending"]
                                ws.cell(row=row_num, column=stop_sending_col, value=val if val else None)

            # Remove table definitions to prevent Excel corruption
            for sheet_name in wb.sheetnames:
                sheet = wb[sheet_name]
                if sheet._tables:
                    sheet._tables = {}

            _safe_save_workbook(wb, excel_file)
            wb.close()
            return {"success": True, "error": None}
        except PermissionError as e:
            print(f"PermissionError saving annual history: {e}")
            return {"success": False, "error": "ファイルが他で開かれています。閉じてから再度保存してください。"}
        except Exception as e:
            print(f"Error saving annual history: {e}")
            return {"success": False, "error": str(e)}



def rebuild_history(target_year: int, file_path: str = None) -> dict:
    with excel_lock:
        return _rebuild_history_impl(target_year, file_path)

def _import_history_from_sheet(wb):
    sheet_name = "送受履歴取り込み"
    if sheet_name not in wb.sheetnames:
        return
    
    ws_import = wb[sheet_name]
    
    if "住所録" not in wb.sheetnames:
        return
    ws_address = wb["住所録"]
    
    # 住所録から 氏名・住所 -> 管理番号 のマップを作る
    addr_headers = [ws_address.cell(row=1, column=c).value for c in range(1, ws_address.max_column + 1)]
    addr_headers = [str(h).strip() if h is not None else "" for h in addr_headers]
    col_indices = {h: i for i, h in enumerate(addr_headers, 1)}
    mgmt_id_map = _load_mgmt_id_map(ws_address, addr_headers, col_indices)
    
    name_col = col_indices.get("氏名")
    last_name_col = col_indices.get("氏")
    first_name_col = col_indices.get("名")
    addr1_col = col_indices.get("住所1")
    addr2_col = col_indices.get("住所2")
    
    def normalize(text):
        if not text: return ""
        return str(text).replace(" ", "").replace("　", "").strip()

    person_to_mgmt = {}
    if name_col or last_name_col or first_name_col:
        for r in range(2, ws_address.max_row + 1):
            mgmt_id = mgmt_id_map.get(r, r)
            if last_name_col or first_name_col:
                ln_val = ws_address.cell(row=r, column=last_name_col).value if last_name_col else ""
                fn_val = ws_address.cell(row=r, column=first_name_col).value if first_name_col else ""
                name_val = _join_name_or_kana(ln_val, fn_val)
            else:
                name_val = ws_address.cell(row=r, column=name_col).value
            addr1_val = ws_address.cell(row=r, column=addr1_col).value if addr1_col else ""
            addr2_val = ws_address.cell(row=r, column=addr2_col).value if addr2_col else ""
            n_name = normalize(name_val)
            n_addr = normalize(addr1_val) + normalize(addr2_val)
            if n_name:
                person_to_mgmt[(n_name, n_addr)] = mgmt_id

    # 送受履歴取り込みシートの列を解析 (7行目と8行目)
    max_col = ws_import.max_column
    name_import_col = None
    addr_import_col = None
    status_cols = []
    
    for c in range(1, max_col + 1):
        year_val = ws_import.cell(row=7, column=c).value
        col_name = ws_import.cell(row=8, column=c).value
        col_name_str = str(col_name).strip() if col_name else ""
        
        if col_name_str == "氏名":
            name_import_col = c
        elif col_name_str == "住所":
            addr_import_col = c
        elif col_name_str == "送付状況":
            try:
                y = int(year_val)
                status_cols.append((y, "send_status", c))
            except (ValueError, TypeError):
                pass
        elif col_name_str == "受取状況":
            try:
                y = int(year_val)
                status_cols.append((y, "receive_status", c))
            except (ValueError, TypeError):
                pass
                
    if not name_import_col or not addr_import_col:
        return

    # データを読み込み、年度管理シートへ更新・追加
    annual_updates = {}
    rows_to_delete = []
    
    max_row = ws_import.max_row
    for r in range(9, max_row + 1):
        i_name = ws_import.cell(row=r, column=name_import_col).value
        i_addr = ws_import.cell(row=r, column=addr_import_col).value
        
        # 空行の場合はスキップ
        if i_name is None and i_addr is None and not any(ws_import.cell(row=r, column=c).value is not None for _, _, c in status_cols):
            continue

        n_name = normalize(i_name)
        n_addr = normalize(i_addr)
        
        if not n_name:
            continue
            
        match_id = None
        if (n_name, n_addr) in person_to_mgmt:
            match_id = person_to_mgmt[(n_name, n_addr)]
        else:
            for (p_name, p_addr), m_id in person_to_mgmt.items():
                if p_name == n_name:
                    if (n_addr and n_addr in p_addr) or (p_addr and p_addr in n_addr):
                        match_id = m_id
                        break
        
        if match_id is not None:
            updated = False
            for y, status_type, c in status_cols:
                val = ws_import.cell(row=r, column=c).value
                if val is not None and str(val).strip() != "":
                    key = (match_id, y)
                    if key not in annual_updates:
                        annual_updates[key] = {}
                    annual_updates[key][status_type] = str(val).strip()
                    updated = True
            
            # 更新対象のデータがあった、または送付・受取データが空でも氏名・住所が一致していれば行を処理したとみなして削除対象にする
            if updated or any(ws_import.cell(row=r, column=c).value is not None for _, _, c in status_cols):
                 rows_to_delete.append(r)
            elif not any(ws_import.cell(row=r, column=c).value is not None for _, _, c in status_cols):
                 rows_to_delete.append(r)
                
    if annual_updates:
        _save_annual_sheet(wb, annual_updates)
        
    for r in sorted(rows_to_delete, reverse=True):
        ws_import.delete_rows(r, 1)

def _rebuild_history_impl(target_year: int, file_path: str = None) -> dict:
    """
    印刷対象年度より古い年度のデータを年度管理シートから取得し、
    住所録シートの「履歴」列を再構築して更新する。
    """
    excel_file = file_path or CURRENT_FILE
    if not excel_file or not os.path.exists(excel_file):
        return {"success": False, "error": "Excelファイルが見つかりません"}

    try:
        wb = openpyxl.load_workbook(excel_file)
        if "住所録" not in wb.sheetnames:
            wb.close()
            return {"success": False, "error": "住所録 シートが見つかりません"}

        ws = wb["住所録"]

        # ヘッダ行の読み取り
        headers = [ws.cell(row=1, column=c).value for c in range(1, ws.max_column + 1)]
        headers = [str(h).strip() if h is not None else "" for h in headers]
        col_indices = {h: i for i, h in enumerate(headers, 1)}

        # 管理番号マッピング
        mgmt_id_map = _load_mgmt_id_map(ws, headers, col_indices)

        # 送受履歴取り込みシートから年度管理シートへデータを取り込む
        _import_history_from_sheet(wb)

        # 年度管理シートの全データを読み込み
        annual_sheet_data = _load_annual_sheet(wb)

        # 履歴カラムのインデックスを取得
        if "履歴" not in col_indices:
            wb.close()
            return {"success": False, "error": "履歴 カラムが見つかりません"}

        history_col = col_indices["履歴"]

        # 過去の年度を収集（target_year未満の年度）
        past_years = set()
        for (mgmt_id, yr) in annual_sheet_data.keys():
            if yr < target_year:
                past_years.add(yr)

        updated_count = 0

        for r in range(2, ws.max_row + 1):
            row_cells = [ws.cell(row=r, column=c).value for c in range(1, ws.max_column + 1)]
            if not any(v is not None for v in row_cells):
                continue

            mgmt_id = mgmt_id_map.get(r, r)

            # この管理番号の過去年度データを収集
            past_annual_data = {}
            for yr in past_years:
                ak = (mgmt_id, yr)
                if ak in annual_sheet_data:
                    past_annual_data[yr] = annual_sheet_data[ak]

            # 履歴を再構築（original_historyは空文字列を渡し、年度管理シートのデータのみから完全再構築する）
            new_history = parse_history("", past_annual_data)

            # 更新が必要な場合のみ書き込み
            current_val = ws.cell(row=r, column=history_col).value
            current_str = str(current_val).strip() if current_val is not None else ""
            if current_str != new_history:
                ws.cell(row=r, column=history_col, value=new_history if new_history else None)
                updated_count += 1

        # Remove table definitions
        for sheet_name in wb.sheetnames:
            sheet = wb[sheet_name]
            if sheet._tables:
                sheet._tables = {}

        _safe_save_workbook(wb, excel_file)
        wb.close()
        return {"success": True, "updated_count": updated_count}

    except PermissionError as e:
        print(f"PermissionError rebuilding history: {e}")
        return {"success": False, "error": "ファイルが他で開かれています。開いている場合は閉じてから再度実行してください。"}
    except Exception as e:
        print(f"Error rebuilding history: {e}")
        return {"success": False, "error": str(e)}


def batch_update_records(ids: list, field: str, value: str, target_year: int) -> dict:
    with excel_lock:
        return _batch_update_records_impl(ids, field, value, target_year)

def _batch_update_records_impl(ids: list, field: str, value: str, target_year: int) -> dict:
    """
    指定されたIDのレコードに対して、指定されたフィールドの値を一括更新する。
    Excelファイルを直接更新する。
    field は "print_target", "send_status", "receive_status" のいずれか。
    value は "送", "喪送", "喪受", "受", "" など。
    """
    valid_fields = {"print_target", "send_status", "receive_status"}
    if field not in valid_fields:
        return {"success": False, "error": f"無効なフィールドです: {field}"}

    excel_file = CURRENT_FILE
    if not excel_file or not os.path.exists(excel_file):
        return {"success": False, "error": "Excelファイルが見つかりません"}

    try:
        wb = openpyxl.load_workbook(excel_file)
        if "住所録" not in wb.sheetnames:
            wb.close()
            return {"success": False, "error": "住所録 シートが見つかりません"}

        ws = wb["住所録"]

        # Read headers
        headers = [ws.cell(row=1, column=c).value for c in range(1, ws.max_column + 1)]
        headers = [str(h).strip() if h is not None else "" for h in headers]
        col_indices = {h: i for i, h in enumerate(headers, 1)}

        # 管理番号マッピング
        mgmt_id_map = _load_mgmt_id_map(ws, headers, col_indices)
        reverse_mgmt_map = {}
        for row_num, mgmt_id in mgmt_id_map.items():
            reverse_mgmt_map[mgmt_id] = row_num

        updated_count = 0
        id_set = set(ids)

        if field == "print_target":
            # 印刷指定は住所録シートの「印刷指定」カラムに直接書き込む
            target_col = None
            target_col_name = f"印刷指定_{target_year}"
            if target_col_name in col_indices:
                target_col = col_indices[target_col_name]
            elif "印刷指定" in col_indices:
                target_col = col_indices["印刷指定"]

            if target_col:
                for mgmt_id in id_set:
                    if mgmt_id in reverse_mgmt_map:
                        row_num = reverse_mgmt_map[mgmt_id]
                        ws.cell(row=row_num, column=target_col, value=value if value else None)
                        updated_count += 1
            else:
                wb.close()
                return {"success": False, "error": "印刷指定 カラムが見つかりません"}

        elif field in ("send_status", "receive_status"):
            # 年度管理シートの読み込み
            annual_sheet_data = _load_annual_sheet(wb)
            annual_updates = {}

            for mgmt_id in id_set:
                annual_key = (int(mgmt_id), target_year)
                existing = annual_sheet_data.get(annual_key, {})
                existing[field] = value
                annual_updates[annual_key] = existing
                updated_count += 1

            _save_annual_sheet(wb, annual_updates)

        # Remove table definitions
        for sheet_name in wb.sheetnames:
            sheet = wb[sheet_name]
            if sheet._tables:
                sheet._tables = {}

        _safe_save_workbook(wb, excel_file)
        wb.close()
        return {"success": True, "updated_count": updated_count}
    except PermissionError as e:
        print(f"PermissionError batch updating records: {e}")
        return {"success": False, "error": "ファイルが他で開かれています。開いている場合は閉じてから再度保存ボタンを押下してください。"}
    except Exception as e:
        print(f"Error batch updating records: {e}")
        return {"success": False, "error": str(e)}


def save_zipcode_sheet(zip_records: list) -> dict:
    with excel_lock:
        return _save_zipcode_sheet_impl(zip_records)

def _save_zipcode_sheet_impl(zip_records: list) -> dict:
    """
    zipcloud APIの問い合わせ結果のリストを現在開いているExcelファイルに新しいシートとして追加保存する。
    シート名: 郵便番号データ_YYYYMMDDhhmm
    """
    excel_file = CURRENT_FILE
    if not excel_file or not os.path.exists(excel_file):
        return {"success": False, "error": "Excelファイルが見つかりません"}

    now = datetime.now()
    timestamp = now.strftime("%Y%m%d%H%M")
    sheet_name = f"郵便番号データ_{timestamp}"

    try:
        wb = openpyxl.load_workbook(excel_file)

        # 同名シートが存在する場合は末尾に枝番
        base_name = sheet_name
        counter = 1
        while sheet_name in wb.sheetnames:
            sheet_name = f"{base_name}_{counter}"
            counter += 1

        ws = wb.create_sheet(title=sheet_name)

        # ヘッダー書き込み
        headers = ["郵便番号", "都道府県", "市区町村", "町域", "住所"]
        ws.append(headers)

        # データ書き込み
        for item in zip_records:
            zipcode = item.get("zipcode", "")
            address1 = item.get("address1", "")
            address2 = item.get("address2", "")
            address3 = item.get("address3", "")
            full_address = item.get("full_address", "")
            ws.append([zipcode, address1, address2, address3, full_address])

        # 郵便番号データシートの書式整備
        _style_zipcode_sheet(ws)

        # テーブル定義の削除（openpyxl保存時の破損防止）
        for s in wb.sheetnames:
            if wb[s]._tables:
                wb[s]._tables = {}

        _safe_save_workbook(wb, excel_file)
        wb.close()
        return {"success": True, "sheet_name": sheet_name}
    except PermissionError:
        return {"success": False, "error": "ファイルが他で開かれています。開いている場合は閉じてから再度保存ボタンを押下してください。"}
    except Exception as e:
        print(f"Error saving zipcode sheet: {e}")
        return {"success": False, "error": str(e)}


def save_history_sheet(records: list, years: list) -> dict:
    with excel_lock:
        return _save_history_sheet_impl(records, years)

def _save_history_sheet_impl(records: list, years: list) -> dict:
    """
    送受履歴データを現在開いているExcelファイルに新しいシートとして追加保存する。
    シート名: 送受履歴データ_YYYYMMDDhhmm
    """
    from openpyxl.styles import PatternFill, Border, Side, Alignment, Font

    excel_file = CURRENT_FILE
    if not excel_file or not os.path.exists(excel_file):
        return {"success": False, "error": "Excelファイルが見つかりません"}

    now = datetime.now()
    timestamp = now.strftime("%Y%m%d%H%M")
    sheet_name = f"送受履歴データ_{timestamp}"

    try:
        wb = openpyxl.load_workbook(excel_file)

        # 同名シートが存在する場合は末尾に枝番
        base_name = sheet_name
        counter = 1
        while sheet_name in wb.sheetnames:
            sheet_name = f"{base_name}_{counter}"
            counter += 1

        ws = wb.create_sheet(title=sheet_name)

        # ヘッダー書き込み
        headers = ["No.", "氏名", "〒", "住所", "送付停止"]
        # years is expected to be sorted descending
        for y in years:
            headers.append(f"{y}年_送付状況")
            headers.append(f"{y}年_受取状況")
        
        ws.append(headers)

        # ヘッダーのスタイル設定
        header_fill = PatternFill(start_color="1F2937", end_color="1F2937", fill_type="solid")
        header_font = Font(color="FFFFFF", bold=True)
        thin_border = Border(left=Side(style='thin'), right=Side(style='thin'), top=Side(style='thin'), bottom=Side(style='thin'))
        center_alignment = Alignment(horizontal='center', vertical='center')

        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=1, column=col_idx)
            cell.fill = header_fill
            cell.font = header_font
            cell.border = thin_border
            cell.alignment = center_alignment

        # データ書き込みとスタイル設定
        for r_idx, item in enumerate(records, start=2):
            row_data = [
                item.get("id", ""),
                item.get("name", ""),
                item.get("zip_code", ""),
                item.get("address", ""),
                item.get("stop_sending", "")
            ]
            for y in years:
                row_data.append(item.get(f"send_{y}", ""))
                row_data.append(item.get(f"recv_{y}", ""))
            
            ws.append(row_data)

            # データ行のスタイル（罫線）
            for c_idx in range(1, len(row_data) + 1):
                cell = ws.cell(row=r_idx, column=c_idx)
                cell.border = thin_border

        # 列幅の自動調整（簡易的）
        for col in ws.columns:
            max_length = 0
            column = col[0].column_letter # Get the column name
            for cell in col:
                try: # Necessary to avoid error on empty cells
                    if len(str(cell.value)) > max_length:
                        max_length = len(cell.value)
                except:
                    pass
            adjusted_width = (max_length + 2) * 1.5
            # 幅の制限（大きすぎないように）
            if adjusted_width > 50:
                adjusted_width = 50
            elif adjusted_width < 10:
                adjusted_width = 10
            ws.column_dimensions[column].width = adjusted_width

        # テーブル定義の削除（openpyxl保存時の破損防止）
        for s in wb.sheetnames:
            if wb[s]._tables:
                wb[s]._tables = {}

        _safe_save_workbook(wb, excel_file)
        wb.close()
        return {"success": True, "sheet_name": sheet_name}
    except PermissionError:
        return {"success": False, "error": "ファイルが他で開かれています。開いている場合は閉じてから再度保存ボタンを押下してください。"}
    except Exception as e:
        print(f"Error saving history sheet: {e}")
        return {"success": False, "error": str(e)}


def export_history_csv(records: list, years: list, file_path: str) -> dict:
    """
    送受履歴データを指定されたパスにCSV形式で保存する。
    住所録内の基本項目（印刷指定、送付状況、受取状況、備考など）も含める。
    """
    import csv

    try:
        headers = [
            "No.",
            "氏",
            "名",
            "フリガナ（氏）",
            "フリガナ（名）",
            "連名",
            "敬称",
            "会社名",
            "部署名",
            "郵便番号",
            "住所1",
            "住所2",
            "住所",
            "印刷指定",
            "送付状況",
            "受取状況",
            "送付停止",
            "電話番号",
            "備考",
        ]
        for y in years:
            headers.append(f"{y}年_送付状況")
            headers.append(f"{y}年_受取状況")

        with open(file_path, mode="w", encoding="utf-8-sig", newline="") as f:
            writer = csv.writer(f)
            writer.writerow(headers)

            for item in records:
                addr1 = item.get("address1", "")
                addr2 = item.get("address2", "")
                addr = item.get("address", "")
                if not addr and (addr1 or addr2):
                    addr = f"{addr1} {addr2}".strip()

                val_pt = item.get("print_target", "")
                if val_pt is True:
                    val_pt = "○"
                elif val_pt is False or val_pt is None:
                    val_pt = ""

                last_name = item.get("last_name")
                first_name = item.get("first_name")
                if last_name is None and first_name is None:
                    last_name, first_name = _split_name_or_kana(item.get("name", ""))
                last_name_kana = item.get("last_name_kana")
                first_name_kana = item.get("first_name_kana")
                if last_name_kana is None and first_name_kana is None:
                    last_name_kana, first_name_kana = _split_name_or_kana(item.get("kana", ""))

                row_data = [
                    item.get("id", ""),
                    last_name or "",
                    first_name or "",
                    last_name_kana or "",
                    first_name_kana or "",
                    item.get("co_recipient", ""),
                    item.get("honorific", ""),
                    item.get("company", ""),
                    item.get("department", ""),
                    item.get("zip_code", ""),
                    addr1,
                    addr2,
                    addr,
                    val_pt,
                    item.get("send_status", ""),
                    item.get("receive_status", ""),
                    item.get("stop_sending", ""),
                    item.get("phone", ""),
                    item.get("notes", ""),
                ]
                for y in years:
                    row_data.append(item.get(f"send_{y}", ""))
                    row_data.append(item.get(f"recv_{y}", ""))
                writer.writerow(row_data)

        return {"success": True, "path": file_path}
    except PermissionError:
        return {"success": False, "error": "ファイルが他で開かれています。開いている場合は閉じてから再度保存してください。"}
    except Exception as e:
        print(f"Error exporting history CSV: {e}")
        return {"success": False, "error": str(e)}


def create_empty_address_book(file_path: str) -> dict:
    """
    テンプレートファイルをベースに、データ行をクリアした空の新規住所録Excelファイルを作成する。
    """
    import os
    import openpyxl
    from app.config import ASSETS_DIR

    template_src = os.path.join(ASSETS_DIR, "template.xlsx")
    if not os.path.exists(template_src):
        return {"success": False, "error": "テンプレートファイルが見つかりません"}

    try:
        wb = openpyxl.load_workbook(template_src)
        if "住所録" in wb.sheetnames:
            ws = wb["住所録"]
            if ws.max_row > 1:
                ws.delete_rows(2, ws.max_row - 1)

        if "年度管理" in wb.sheetnames:
            ws_annual = wb["年度管理"]
            if ws_annual.max_row > 1:
                ws_annual.delete_rows(2, ws_annual.max_row - 1)

        wb.save(file_path)
        wb.close()
        return {"success": True, "path": file_path}
    except PermissionError:
        return {"success": False, "error": "ファイルが他で開かれています。開いている場合は閉じてから再度お試しください。"}
    except Exception as e:
        print(f"Error creating empty address book: {e}")
        return {"success": False, "error": str(e)}




