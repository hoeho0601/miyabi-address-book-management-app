# ライセンス情報（サードパーティソフトウェア）

本アプリケーション「年賀状宛名管理 & はがき印刷」では、以下のオープンソースソフトウェア（OSS）を使用しています。  
各ソフトウェアの著作権表示およびライセンス条文は以下のとおりです。

---

## 1. 同梱フロントエンドライブラリ

オフライン環境での動作に対応するため、以下のライブラリをアプリケーション内に同梱しています（`app/templates/vendor/`）。

| ライブラリ名 | バージョン | ライセンス | 公式サイト / リポジトリ |
|---|---|---|---|
| **Tailwind CSS** | 3.4.17 | MIT License | https://tailwindcss.com/ |
| **Tabulator** (`tabulator-tables`) | 5.6.1 | MIT License | https://tabulator.info/ |
| **Lucide Icons** (`lucide`) | 1.77.0 | ISC License (一部 MIT License) | https://lucide.dev/ |
| **Fabric.js** (`fabric`) | 5.3.1 | MIT License | http://fabricjs.com/ |

---

### Tailwind CSS (v3.4.17)

```text
MIT License

Copyright (c) Tailwind Labs, Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

### Tabulator (v5.6.1)

```text
The MIT License (MIT)

Copyright (c) 2015-2024 Oli Folkerd

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

### Lucide Icons (v1.77.0)

```text
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

### Fabric.js (v5.3.1)

```text
The MIT License

Copyright (c) 2008-2015 Printio (Juriy Zaytsev, Maxim Chernyak)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

---

## 2. バックエンド・ランタイム（Python パッケージ）

本アプリケーションのバックエンドおよび配布用ランタイムでは、以下のオープンソースソフトウェアを使用しています。

| ソフトウェア / パッケージ | ライセンス | 用途 |
|---|---|---|
| **Python** | PSF License Version 2 | 実行ランタイム |
| **FastAPI** | MIT License | ローカルWebサーバー / APIフレームワーク |
| **Uvicorn** | BSD 3-Clause License | ASGI サーバー |
| **openpyxl** | MIT License | Excel（`.xlsx`）ファイルの読み書き |
| **Pydantic** | MIT License | データバリデーション・設定管理 |
| **Python-Markdown** | BSD 3-Clause License | マニュアル・ライセンスページのHTML変換 |
| **pykakasi** | GNU General Public License v3.0 or later (GPL-3.0-or-later) | 漢字・かなから全角カタカナへのフリガナ自動変換 |
| **jaconv** | MIT License | 全角・半角カナ／ひらがな・カタカナ変換（`pykakasi` 依存） |
| **Deprecated** | MIT License | 非推奨API管理（`pykakasi` 依存） |
| **wrapt** | BSD 2-Clause License | デコレータ・プロキシ支援（`Deprecated` 依存） |

> [!NOTE]
> `pykakasi` は **GNU General Public License v3.0 or later (GPL-3.0-or-later)** ライセンスで提供されています（Copyright (c) Hiroshi Miura / ソースコード: https://codeberg.org/miurahr/pykakasi ）。

---

## 3. 本アプリケーションのライセンスおよびソースコード

本アプリケーション（`miyabi-address-book-management-app`）は、GPL-3.0-or-later ライセンスのライブラリ（`pykakasi`）を含むため、**GNU General Public License v3.0 or later (GPL-3.0-or-later)** に準拠して公開・配布されます。

* **ソースコードリポジトリ**: https://github.com/hoeho0601/miyabi-address-book-management-app
* **GPL v3.0 ライセンス原文**: https://www.gnu.org/licenses/gpl-3.0.html
* 配布パッケージ（ポータブル版・インストーラー版）内にも `app/` 配下のソースコードおよび本ライセンス情報（`docs/licenses.md`）を同梱しています。
