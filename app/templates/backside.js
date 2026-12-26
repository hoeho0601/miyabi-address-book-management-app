/**
 * 裏面（通信面）デザインエディタ（Fabric.js ベース）
 * - 表面（宛名）/ 裏面（デザイン）切り替え
 * - はがき縦向き (100x148mm) / 横向き (148x100mm) 切り替え
 * - 縦書きテキスト（カスタム VerticalText）・横書きテキスト（IText）・画像配置
 * - 背景色 / 背景画像（cover / contain / stretch）
 * - Undo / Redo、キーボード操作、デザイン保存・読込 (.hagaki)、高解像度裏面印刷
 */
(function () {
    'use strict';

    // =========================================================================
    // 1. Fabric.js カスタム縦書きテキストクラス (fabric.VerticalText)
    // =========================================================================
    const ROTATE_CHARS = new Set([
        'ー', '－', '―', '─', '━', '〜', '～', '-', '–', '—',
        '（', '）', '(', ')', '「', '」', '『', '』', '【', '】',
        '〔', '〕', '〈', '〉', '《', '》', '[', ']', '{', '}',
        '…', '‥', '：', ':', '；', ';', '＝', '='
    ]);
    const PUNCTUATION_CHARS = new Set(['、', '。', '，', '．']);
    const SMALL_KANA_CHARS = new Set([
        'ぁ', 'ぃ', 'ぅ', 'ぇ', 'ぉ', 'っ', 'ゃ', 'ゅ', 'ょ', 'ゎ',
        'ァ', 'ィ', 'ゥ', 'ェ', 'ォ', 'ッ', 'ャ', 'ュ', 'ョ', 'ヮ', 'ヵ', 'ヶ'
    ]);

    function registerVerticalTextClass() {
        if (typeof fabric === 'undefined' || fabric.VerticalText) return;

        fabric.VerticalText = fabric.util.createClass(fabric.Object, {
            type: 'vertical-text',
            text: '',
            fontSize: 28,
            fontFamily: "'Yu Mincho', 'Hiragino Mincho ProN', serif",
            fill: '#1a1a1a',
            fontWeight: 'normal',
            fontStyle: 'normal',
            lineHeight: 1.35,
            charSpacing: 0.05,
            padding: 6,

            initialize: function (text, options) {
                options = options || {};
                this.callSuper('initialize', options);
                this.set('text', text != null ? String(text) : '');
                this._updateDimensions();
            },

            _getLines: function () {
                const raw = (this.text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
                const lines = raw.split('\n');
                return lines.length > 0 ? lines : [''];
            },

            _updateDimensions: function () {
                const lines = this._getLines();
                const fs = Number(this.fontSize) || 28;
                const colStep = fs * (Number(this.lineHeight) || 1.35);
                const charStep = fs * (1 + (Number(this.charSpacing) || 0.05));

                let maxChars = 1;
                for (let i = 0; i < lines.length; i++) {
                    const chars = Array.from(lines[i]);
                    if (chars.length > maxChars) maxChars = chars.length;
                }

                const width = Math.max(fs, (lines.length - 1) * colStep + fs);
                const height = Math.max(fs, (maxChars - 1) * charStep + fs);
                this.set({ width: width, height: height });
                this.setCoords();
            },

            set: function (key, value) {
                this.callSuper('set', key, value);
                const layoutKeys = ['text', 'fontSize', 'lineHeight', 'charSpacing', 'fontFamily', 'fontWeight', 'fontStyle'];
                let needsUpdate = false;
                if (typeof key === 'object' && key !== null) {
                    for (const k of layoutKeys) {
                        if (k in key) { needsUpdate = true; break; }
                    }
                } else if (layoutKeys.includes(key)) {
                    needsUpdate = true;
                }
                if (needsUpdate) {
                    this._updateDimensions();
                    this.dirty = true;
                }
                return this;
            },

            _render: function (ctx) {
                const lines = this._getLines();
                const fs = Number(this.fontSize) || 28;
                const colStep = fs * (Number(this.lineHeight) || 1.35);
                const charStep = fs * (1 + (Number(this.charSpacing) || 0.05));

                ctx.save();
                ctx.font = `${this.fontStyle || 'normal'} ${this.fontWeight || 'normal'} ${fs}px ${this.fontFamily || 'serif'}`;
                ctx.fillStyle = this.fill || '#1a1a1a';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';

                // 右端の列から左へ配置
                const startX = this.width / 2 - fs / 2;
                const startY = -this.height / 2 + fs / 2;

                for (let col = 0; col < lines.length; col++) {
                    const chars = Array.from(lines[col]);
                    const cx = startX - col * colStep;
                    for (let row = 0; row < chars.length; row++) {
                        const ch = chars[row];
                        if (ch === ' ' || ch === '　') continue;
                        const cy = startY + row * charStep;

                        ctx.save();
                        if (ROTATE_CHARS.has(ch)) {
                            ctx.translate(cx, cy);
                            ctx.rotate(Math.PI / 2);
                            ctx.fillText(ch, 0, 0);
                        } else if (PUNCTUATION_CHARS.has(ch)) {
                            ctx.fillText(ch, cx + fs * 0.55, cy - fs * 0.45);
                        } else if (SMALL_KANA_CHARS.has(ch)) {
                            ctx.fillText(ch, cx + fs * 0.12, cy - fs * 0.08);
                        } else {
                            ctx.fillText(ch, cx, cy);
                        }
                        ctx.restore();
                    }
                }
                ctx.restore();
            },

            toObject: function (propertiesToInclude) {
                return fabric.util.object.extend(this.callSuper('toObject', propertiesToInclude), {
                    text: this.get('text'),
                    fontSize: this.get('fontSize'),
                    fontFamily: this.get('fontFamily'),
                    fill: this.get('fill'),
                    fontWeight: this.get('fontWeight'),
                    fontStyle: this.get('fontStyle'),
                    lineHeight: this.get('lineHeight'),
                    charSpacing: this.get('charSpacing')
                });
            }
        });

        fabric.VerticalText.fromObject = function (object, callback) {
            const obj = new fabric.VerticalText(object.text || '', object);
            if (typeof callback === 'function') {
                callback(obj);
            }
            return obj;
        };
    }

    // =========================================================================
    // 2. 状態管理 & 定数
    // =========================================================================
    const DIMENSIONS = {
        portrait: { width: 400, height: 592, label: '100mm × 148mm（はがき縦）', pageSize: '100mm 148mm' },
        landscape: { width: 592, height: 400, label: '148mm × 100mm（はがき横）', pageSize: '148mm 100mm' }
    };
    const DEFAULT_BG_URL = '/assets/backside_default_bg.png';

    const state = {
        currentSide: 'front', // 'front' | 'back'
        initialized: false,
        canvas: null,
        orientation: 'portrait',
        backgroundFit: 'cover',
        backgroundDataUrl: null,
        safeMarginMm: 5,
        zoom: 1.0,
        senderDirection: 'horizontal',
        clipboard: null,
        pasteCount: 0,
        history: [],
        historyIndex: -1,
        isRestoringHistory: false,
        prevPreviewHidden: false
    };

    // DOM キャッシュ
    const $ = (id) => document.getElementById(id);

    // =========================================================================
    // 3. 表面 / 裏面 切り替え
    // =========================================================================
    function switchSide(side) {
        if (side === state.currentSide) return;
        state.currentSide = side;

        const btnFront = $('btn-side-front');
        const btnBack = $('btn-side-back');
        const frontHeaderControls = $('front-header-controls');
        const backHeaderControls = $('back-header-controls');
        const addressGridPane = $('address-grid-pane');
        const previewPane = $('postcard-preview-pane');
        const backsidePane = $('backside-editor-pane');

        const activeClass = 'flex items-center gap-1.5 h-full px-2.5 rounded-md text-xs font-bold leading-none transition-all bg-gray-700 text-white border border-gray-500/70 shadow-sm cursor-pointer whitespace-nowrap';
        const inactiveClass = 'flex items-center gap-1.5 h-full px-2.5 rounded-md text-xs font-bold leading-none transition-all text-gray-400 hover:text-gray-200 border border-transparent cursor-pointer whitespace-nowrap';

        const setIconAccent = (btn, active) => {
            if (!btn) return;
            const icon = btn.querySelector('svg, i');
            if (icon) icon.classList.toggle('text-miyabi', active);
        };

        if (side === 'back') {
            btnFront.className = inactiveClass;
            btnFront.setAttribute('aria-selected', 'false');
            setIconAccent(btnFront, false);
            btnBack.className = activeClass;
            btnBack.setAttribute('aria-selected', 'true');
            setIconAccent(btnBack, true);

            if (frontHeaderControls) frontHeaderControls.classList.add('hidden');
            if (backHeaderControls) backHeaderControls.classList.remove('hidden');
            if (addressGridPane) addressGridPane.classList.add('hidden');
            if (previewPane) {
                state.prevPreviewHidden = previewPane.classList.contains('hidden');
                previewPane.classList.add('hidden');
            }
            if (backsidePane) backsidePane.classList.remove('hidden');

            initBacksideEditorOnce();
            if (window.lucide) window.lucide.createIcons();
        } else {
            btnFront.className = activeClass;
            btnFront.setAttribute('aria-selected', 'true');
            setIconAccent(btnFront, true);
            btnBack.className = inactiveClass;
            btnBack.setAttribute('aria-selected', 'false');
            setIconAccent(btnBack, false);

            if (frontHeaderControls) frontHeaderControls.classList.remove('hidden');
            if (backHeaderControls) backHeaderControls.classList.add('hidden');
            if (addressGridPane) addressGridPane.classList.remove('hidden');
            if (previewPane && !state.prevPreviewHidden) {
                previewPane.classList.remove('hidden');
            }
            if (backsidePane) backsidePane.classList.add('hidden');

            // Tabulator 等のレイアウト再計算を促す
            setTimeout(() => window.dispatchEvent(new Event('resize')), 50);
        }
    }

    // =========================================================================
    // 4. 裏面エディタ初期化
    // =========================================================================
    function initBacksideEditorOnce() {
        if (state.initialized) return;
        if (typeof fabric === 'undefined') {
            alert('Fabric.js の読み込みに失敗しました。');
            return;
        }
        registerVerticalTextClass();

        const dim = DIMENSIONS[state.orientation];
        const canvas = new fabric.Canvas('backside-canvas', {
            width: dim.width,
            height: dim.height,
            backgroundColor: '#ffffff',
            preserveObjectStacking: true,
            selectionKey: ['ctrlKey', 'metaKey', 'shiftKey'],
            selectionColor: 'rgba(212, 175, 55, 0.15)',
            selectionBorderColor: '#d4af37',
            selectionLineWidth: 1.5
        });

        // 選択ハンドルの視認性を向上
        fabric.Object.prototype.set({
            transparentCorners: false,
            cornerColor: '#ffffff',
            cornerStrokeColor: '#d4af37',
            borderColor: '#d4af37',
            cornerSize: 9,
            cornerStyle: 'circle',
            borderDashArray: [4, 3]
        });

        state.canvas = canvas;
        state.initialized = true;

        bindCanvasEvents(canvas);
        bindUIEvents();
        loadLocalFonts(false);
        loadDefaultImageObject();
        updatePropertyPanel();
        updateZoomUI();
    }

    async function loadDefaultImageObject() {
        try {
            const res = await fetch(DEFAULT_BG_URL);
            if (!res.ok) {
                pushHistory();
                return;
            }
            const blob = await res.blob();
            const reader = new FileReader();
            reader.onload = (ev) => {
                fabric.Image.fromURL(ev.target.result, (img) => {
                    if (!img || !state.canvas) {
                        pushHistory();
                        return;
                    }
                    const cw = state.canvas.getWidth();
                    const ch = state.canvas.getHeight();
                    const iw = img.width || 1;
                    const ih = img.height || 1;
                    const scale = Math.min(cw / iw, ch / ih);

                    img.set({
                        left: cw / 2,
                        top: ch / 2,
                        originX: 'center',
                        originY: 'center',
                        scaleX: scale,
                        scaleY: scale
                    });
                    state.canvas.add(img);
                    state.canvas.renderAll();
                    state.history = [];
                    state.historyIndex = -1;
                    pushHistory();
                });
            };
            reader.readAsDataURL(blob);
        } catch (err) {
            console.warn('既定画像オブジェクトの読み込みに失敗:', err);
            pushHistory();
        }
    }

    // =========================================================================
    // 4.5. ローカルフォント一覧の取得・絞り込み
    // =========================================================================
    let cachedLocalFonts = [];

    function quoteFontFamily(name) {
        const escaped = String(name).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        return `'${escaped}', sans-serif`;
    }

    function renderLocalFontOptions(filterText = '') {
        const group = $('back-local-fonts-group');
        const select = $('select-back-font-family');
        if (!group || !select) return;

        const currentVal = select.value;
        const kw = (filterText || '').trim().toLowerCase();
        const filtered = kw
            ? cachedLocalFonts.filter((name) => name.toLowerCase().includes(kw))
            : cachedLocalFonts;

        group.innerHTML = '';
        group.label = `ローカルフォント（${filtered.length}件）`;

        const frag = document.createDocumentFragment();
        filtered.forEach((name) => {
            const opt = document.createElement('option');
            opt.value = quoteFontFamily(name);
            opt.textContent = name;
            opt.style.fontFamily = opt.value;
            frag.appendChild(opt);
        });
        group.appendChild(frag);

        // おすすめフォント側も絞り込み反映
        const presetGroup = select.querySelector('optgroup:first-of-type');
        if (presetGroup) {
            presetGroup.querySelectorAll('option').forEach((opt) => {
                const matched = !kw || opt.textContent.toLowerCase().includes(kw) || opt.value.toLowerCase().includes(kw);
                opt.hidden = !matched;
            });
        }

        // 元の選択値を維持
        if (currentVal && Array.from(select.options).some((o) => o.value === currentVal)) {
            select.value = currentVal;
        }
    }

    async function loadLocalFonts(useBrowserApiIfAvailable = false) {
        const statusEl = $('back-local-fonts-status');
        const group = $('back-local-fonts-group');
        if (group) group.label = 'ローカルフォント（読込中...）';
        if (statusEl) statusEl.textContent = 'PCのローカルフォントを読み込み中...';

        const fontSet = new Set();

        // 1. バックエンドAPI (/api/local-fonts) から Windows インストール済みフォントを取得
        try {
            const res = await fetch('/api/local-fonts');
            if (res.ok) {
                const data = await res.json();
                if (data && data.success && Array.isArray(data.fonts)) {
                    data.fonts.forEach((f) => { if (f) fontSet.add(f); });
                }
            }
        } catch (err) {
            console.warn('バックエンドからのローカルフォント取得に失敗:', err);
        }

        // 2. ユーザー操作時はブラウザの Local Font Access API (Chrome/Edge) も併用して日本語ファミリー名等を補完
        if (useBrowserApiIfAvailable && typeof window.queryLocalFonts === 'function') {
            try {
                const browserFonts = await window.queryLocalFonts();
                for (const f of browserFonts) {
                    if (f && f.family) fontSet.add(f.family);
                }
            } catch (err) {
                console.info('queryLocalFonts はスキップされました:', err);
            }
        }

        cachedLocalFonts = Array.from(fontSet).sort((a, b) => a.localeCompare(b, 'ja'));
        const filterInput = $('input-back-font-filter');
        renderLocalFontOptions(filterInput ? filterInput.value : '');

        if (statusEl) {
            statusEl.textContent = cachedLocalFonts.length > 0
                ? `PCのローカルフォント ${cachedLocalFonts.length} 件を利用可能`
                : 'ローカルフォントを取得できませんでした';
        }
        updatePropertyPanel();
    }

    // =========================================================================
    // 5. 履歴管理 (Undo / Redo)
    // =========================================================================
    const MAX_HISTORY = 30;

    function serializeCanvasState() {
        return JSON.stringify({
            orientation: state.orientation,
            backgroundFit: state.backgroundFit,
            backgroundDataUrl: state.backgroundDataUrl,
            canvas: state.canvas.toJSON()
        });
    }

    function pushHistory() {
        if (state.isRestoringHistory || !state.canvas) return;
        const snapshot = serializeCanvasState();
        if (state.historyIndex >= 0 && state.history[state.historyIndex] === snapshot) {
            return;
        }
        state.history = state.history.slice(0, state.historyIndex + 1);
        state.history.push(snapshot);
        if (state.history.length > MAX_HISTORY) {
            state.history.shift();
        }
        state.historyIndex = state.history.length - 1;
        updateHistoryButtons();
    }

    function restoreHistoryAt(index) {
        if (index < 0 || index >= state.history.length) return;
        state.isRestoringHistory = true;
        state.historyIndex = index;
        try {
            const data = JSON.parse(state.history[index]);
            applyDesignData(data, () => {
                state.isRestoringHistory = false;
                updateHistoryButtons();
                updatePropertyPanel();
            });
        } catch (err) {
            console.error('履歴復元に失敗:', err);
            state.isRestoringHistory = false;
        }
    }

    function updateHistoryButtons() {
        const btnUndo = $('btn-back-undo');
        const btnRedo = $('btn-back-redo');
        if (btnUndo) btnUndo.disabled = state.historyIndex <= 0;
        if (btnRedo) btnRedo.disabled = state.historyIndex >= state.history.length - 1;
    }

    // =========================================================================
    // 6. はがき向き・背景画像・オブジェクト操作
    // =========================================================================
    function setOrientation(orientation, recordHistory = true) {
        if (!DIMENSIONS[orientation] || !state.canvas) return;
        state.orientation = orientation;
        const dim = DIMENSIONS[orientation];

        state.canvas.setWidth(dim.width);
        state.canvas.setHeight(dim.height);

        const btnPortrait = $('btn-back-portrait');
        const btnLandscape = $('btn-back-landscape');
        const sizeLabel = $('back-size-label');

        const activeBtn = 'flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition-all bg-miyabi/20 border-miyabi text-miyabi cursor-pointer';
        const inactiveBtn = 'flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition-all bg-gray-900 border-gray-700 text-gray-300 hover:bg-gray-800 cursor-pointer';

        if (btnPortrait) btnPortrait.className = orientation === 'portrait' ? activeBtn : inactiveBtn;
        if (btnLandscape) btnLandscape.className = orientation === 'landscape' ? activeBtn : inactiveBtn;
        if (sizeLabel) sizeLabel.textContent = dim.label;

        // 背景画像があれば新しいサイズに合わせて再適用
        if (state.backgroundDataUrl) {
            applyBackgroundImage(state.backgroundDataUrl, state.backgroundFit, false);
        }

        // オブジェクトが画面外に完全に出ないよう中央寄りにクランプ
        state.canvas.getObjects().forEach((obj) => {
            if (obj.left > dim.width - 20) obj.set('left', Math.max(20, dim.width - 60));
            if (obj.top > dim.height - 20) obj.set('top', Math.max(20, dim.height - 60));
            obj.setCoords();
        });

        state.canvas.renderAll();
        if (recordHistory) pushHistory();
    }

    function applyBackgroundImage(dataUrl, fitMode, recordHistory = true) {
        if (!state.canvas) return;
        state.backgroundDataUrl = dataUrl;
        state.backgroundFit = fitMode || state.backgroundFit;

        const fitRow = $('back-bg-fit-row');
        const fitSelect = $('select-back-bg-fit');
        if (fitRow) {
            fitRow.classList.remove('hidden');
            fitRow.classList.add('flex');
        }
        if (fitSelect) fitSelect.value = state.backgroundFit;

        fabric.Image.fromURL(dataUrl, (img) => {
            if (!img || !state.canvas) return;
            const cw = state.canvas.getWidth();
            const ch = state.canvas.getHeight();
            const iw = img.width || 1;
            const ih = img.height || 1;

            let scaleX, scaleY;
            if (state.backgroundFit === 'stretch') {
                scaleX = cw / iw;
                scaleY = ch / ih;
            } else if (state.backgroundFit === 'contain') {
                const s = Math.min(cw / iw, ch / ih);
                scaleX = s;
                scaleY = s;
            } else {
                // cover
                const s = Math.max(cw / iw, ch / ih);
                scaleX = s;
                scaleY = s;
            }

            img.set({
                originX: 'center',
                originY: 'center',
                left: cw / 2,
                top: ch / 2,
                scaleX: scaleX,
                scaleY: scaleY
            });

            state.canvas.setBackgroundImage(img, () => {
                state.canvas.renderAll();
                if (recordHistory) pushHistory();
            });
        });
    }

    function clearBackgroundImage(recordHistory = true) {
        if (!state.canvas) return;
        state.backgroundDataUrl = null;
        const fitRow = $('back-bg-fit-row');
        if (fitRow) {
            fitRow.classList.add('hidden');
            fitRow.classList.remove('flex');
        }
        state.canvas.setBackgroundImage(null, () => {
            state.canvas.renderAll();
            if (recordHistory) pushHistory();
        });
    }

    function getInheritedTextStyle(defaultFontSize) {
        const defaultFont = "'Yu Mincho', 'Hiragino Mincho ProN', serif";
        if (!state.canvas) {
            return { fontFamily: defaultFont, fontSize: defaultFontSize };
        }

        let source = null;
        const active = state.canvas.getActiveObject();
        if (isTextObject(active)) {
            source = active;
        } else if (active && active.type === 'activeSelection' && typeof active.getObjects === 'function') {
            const objs = active.getObjects();
            for (let i = objs.length - 1; i >= 0; i--) {
                if (isTextObject(objs[i])) {
                    source = objs[i];
                    break;
                }
            }
        }

        if (!source) {
            const allObjs = state.canvas.getObjects();
            for (let i = allObjs.length - 1; i >= 0; i--) {
                if (isTextObject(allObjs[i])) {
                    source = allObjs[i];
                    break;
                }
            }
        }

        if (source) {
            return {
                fontFamily: source.fontFamily || defaultFont,
                fontSize: Math.max(8, Math.min(200, Math.round(Number(source.fontSize) || defaultFontSize)))
            };
        }
        return { fontFamily: defaultFont, fontSize: defaultFontSize };
    }

    function addVerticalText() {
        if (!state.canvas) return;
        const cw = state.canvas.getWidth();
        const ch = state.canvas.getHeight();
        const inherited = getInheritedTextStyle(28);
        const vtext = new fabric.VerticalText('謹賀新年\n本年もよろしく\nお願いいたします', {
            left: cw / 2,
            top: ch / 2,
            originX: 'center',
            originY: 'center',
            fontSize: inherited.fontSize,
            fontFamily: inherited.fontFamily,
            fill: '#1a1a1a',
            lineHeight: 1.4
        });
        state.canvas.add(vtext);
        state.canvas.setActiveObject(vtext);
        state.canvas.renderAll();
        pushHistory();
        updatePropertyPanel();
    }

    function addHorizontalText() {
        if (!state.canvas) return;
        const cw = state.canvas.getWidth();
        const ch = state.canvas.getHeight();
        const inherited = getInheritedTextStyle(22);
        const itext = new fabric.IText('あけましておめでとうございます', {
            left: cw / 2,
            top: ch / 2,
            originX: 'center',
            originY: 'center',
            fontSize: inherited.fontSize,
            fontFamily: inherited.fontFamily,
            fill: '#1a1a1a',
            lineHeight: 1.3
        });
        state.canvas.add(itext);
        state.canvas.setActiveObject(itext);
        state.canvas.renderAll();
        pushHistory();
        updatePropertyPanel();
    }

    // =========================================================================
    // 6.5. 差出人情報オブジェクト追加（横書き / 縦書き選択モーダル）
    // =========================================================================
    function formatVerticalSenderText(text) {
        if (!text) return '';
        const kanjiMap = {
            '0': '〇', '1': '一', '2': '二', '3': '三', '4': '四',
            '5': '五', '6': '六', '7': '七', '8': '八', '9': '九'
        };
        let res = String(text);
        res = res.replace(/[0-9０-９]/g, (ch) => {
            const d = ch.replace(/[０-９]/g, (m) => String.fromCharCode(m.charCodeAt(0) - 0xFEE0));
            return kanjiMap[d] || ch;
        });
        res = res.replace(/[-－ー﹣−‐ｰ]/g, 'ー');
        return res;
    }

    function updateSenderDirectionButtons(dir) {
        state.senderDirection = dir === 'vertical' ? 'vertical' : 'horizontal';
        const btnH = $('btn-back-sender-dir-horizontal');
        const btnV = $('btn-back-sender-dir-vertical');
        const activeCls = 'flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold border transition-all bg-miyabi/20 border-miyabi text-miyabi cursor-pointer';
        const inactiveCls = 'flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold border transition-all bg-gray-950/60 border-gray-700 text-gray-300 hover:bg-gray-800 cursor-pointer';
        if (btnH) btnH.className = state.senderDirection === 'horizontal' ? activeCls : inactiveCls;
        if (btnV) btnV.className = state.senderDirection === 'vertical' ? activeCls : inactiveCls;
    }

    function renderSenderFontOptions(filterText = '', selectedFont = null) {
        const group = $('back-sender-local-fonts-group');
        const select = $('select-back-sender-font');
        if (!group || !select) return;

        const currentVal = selectedFont || select.value;
        const kw = (filterText || '').trim().toLowerCase();
        const filtered = kw
            ? cachedLocalFonts.filter((name) => name.toLowerCase().includes(kw))
            : cachedLocalFonts;

        group.innerHTML = '';
        group.label = `ローカルフォント（${filtered.length}件）`;

        const frag = document.createDocumentFragment();
        filtered.forEach((name) => {
            const opt = document.createElement('option');
            opt.value = quoteFontFamily(name);
            opt.textContent = name;
            opt.style.fontFamily = opt.value;
            frag.appendChild(opt);
        });
        group.appendChild(frag);

        const presetGroup = select.querySelector('optgroup:first-of-type');
        if (presetGroup) {
            presetGroup.querySelectorAll('option').forEach((opt) => {
                const matched = !kw || opt.textContent.toLowerCase().includes(kw) || opt.value.toLowerCase().includes(kw);
                opt.hidden = !matched;
            });
        }

        if (currentVal && Array.from(select.options).some((o) => o.value === currentVal)) {
            select.value = currentVal;
        }
        updateSenderFontPreview();
    }

    function updateSenderFontPreview() {
        const select = $('select-back-sender-font');
        const preview = $('back-sender-font-preview');
        if (select && preview) {
            preview.style.fontFamily = select.value || "'Yu Mincho', 'Hiragino Mincho ProN', serif";
        }
    }

    async function openSenderInsertModal() {
        const modal = $('backside-sender-modal');
        if (!modal) return;

        // フォント候補を最新化し、既存テキストのフォントを初期選択
        const filterEl = $('input-back-sender-font-filter');
        if (filterEl) filterEl.value = '';
        renderSenderFontOptions('', getInheritedTextStyle(12).fontFamily);

        // 最新の設定から差出人情報を取得して入力欄にプリセット
        try {
            const res = await fetch('/api/settings');
            if (res.ok) {
                const settings = await res.json();
                const sender = (settings && settings.sender) || {};
                const zipEl = $('input-back-sender-zip');
                const addr1El = $('input-back-sender-addr1');
                const addr2El = $('input-back-sender-addr2');
                const nameEl = $('input-back-sender-name');
                const jointEl = $('input-back-sender-joint');
                if (zipEl && sender.zip_code != null) zipEl.value = sender.zip_code;
                if (addr1El && sender.address1 != null) addr1El.value = sender.address1;
                if (addr2El && sender.address2 != null) addr2El.value = sender.address2;
                if (nameEl && sender.name != null) nameEl.value = sender.name;
                if (jointEl && sender.joint_names != null) jointEl.value = sender.joint_names;
            }
        } catch (err) {
            console.warn('差出人設定の取得に失敗:', err);
        }

        updateSenderDirectionButtons(state.senderDirection);

        modal.style.display = 'flex';
        requestAnimationFrame(() => {
            modal.classList.remove('opacity-0', 'pointer-events-none');
            const inner = modal.querySelector('.modal-inner');
            if (inner) inner.classList.remove('scale-95');
        });
        if (window.lucide) window.lucide.createIcons();
    }

    function closeSenderInsertModal() {
        const modal = $('backside-sender-modal');
        if (!modal) return;
        modal.classList.add('opacity-0', 'pointer-events-none');
        const inner = modal.querySelector('.modal-inner');
        if (inner) inner.classList.add('scale-95');
        setTimeout(() => {
            if (modal.classList.contains('opacity-0')) {
                modal.style.display = 'none';
            }
        }, 200);
    }

    function formatVerticalZipStack(zip) {
        const cleaned = String(zip || '').trim().replace(/^〒\s*/, '');
        const half = cleaned.replace(/[０-９]/g, (m) => String.fromCharCode(m.charCodeAt(0) - 0xFEE0));
        const digits = half.replace(/[^0-9]/g, '');
        if (digits.length === 7) {
            return `〒\n${digits.slice(0, 3)}\n│\n${digits.slice(3)}`;
        }
        return cleaned ? `〒\n${half}` : '';
    }

    function addSenderObject() {
        if (!state.canvas) return;
        const zip = ($('input-back-sender-zip')?.value || '').trim();
        const addr1 = ($('input-back-sender-addr1')?.value || '').trim();
        const addr2 = ($('input-back-sender-addr2')?.value || '').trim();
        const tel = ($('input-back-sender-tel')?.value || '').trim();
        const name = ($('input-back-sender-name')?.value || '').trim();
        const joint = ($('input-back-sender-joint')?.value || '').trim();

        if (!zip && !addr1 && !addr2 && !tel && !name && !joint) {
            alert('差出人情報を1項目以上入力してください。');
            return;
        }

        const cw = state.canvas.getWidth();
        const ch = state.canvas.getHeight();
        const marginPx = (Number(state.safeMarginMm) || 5) * 4;
        const defaultFont = $('select-back-sender-font')?.value || getInheritedTextStyle(12).fontFamily;
        const createdObjects = [];

        if (state.senderDirection === 'vertical') {
            // ── 縦書きレイアウト（参考画像に忠実な上基準: 〒→住所1/2・TEL、氏名/連名は下揃え） ──
            const addrFontSize = 12;
            const nameFontSize = 18;
            const addrColGap = 16;
            const nameColGap = 24;

            const topY = 0;
            let cursorX = 0; // 右から左へ減少させる中心X座標
            let addrTopY = topY;
            let blockBottomY = topY;

            // 1. 右端列: 郵便番号（上端基準）＋ その直下に住所1
            let zipBottomY = topY;
            if (zip) {
                const zipText = formatVerticalZipStack(zip);
                const zipObj = new fabric.IText(zipText, {
                    originX: 'center',
                    originY: 'center',
                    fontSize: 9,
                    fontFamily: defaultFont,
                    fill: '#1a1a1a',
                    lineHeight: 0.95,
                    textAlign: 'center'
                });
                const zh = zipObj.height || 36;
                zipObj.set({
                    left: cursorX,
                    top: topY + zh / 2
                });
                zipObj.setCoords();
                createdObjects.push(zipObj);
                zipBottomY = topY + zh;
                addrTopY = zipBottomY + 6;
                blockBottomY = Math.max(blockBottomY, zipBottomY);
            }

            if (addr1) {
                const addr1Obj = new fabric.VerticalText(formatVerticalSenderText(addr1), {
                    originX: 'center',
                    originY: 'center',
                    fontSize: addrFontSize,
                    fontFamily: defaultFont,
                    fill: '#1a1a1a',
                    lineHeight: 1.35,
                    charSpacing: 0.04
                });
                const ah = addr1Obj.height || 0;
                addr1Obj.set({
                    left: cursorX,
                    top: addrTopY + ah / 2
                });
                addr1Obj.setCoords();
                createdObjects.push(addr1Obj);
                blockBottomY = Math.max(blockBottomY, addrTopY + ah);
            }

            if (addr1 || zip) {
                cursorX -= addrColGap;
            }

            // 2. 住所2（住所1と上端揃え）
            if (addr2) {
                const addr2Obj = new fabric.VerticalText(formatVerticalSenderText(addr2), {
                    originX: 'center',
                    originY: 'center',
                    fontSize: addrFontSize,
                    fontFamily: defaultFont,
                    fill: '#1a1a1a',
                    lineHeight: 1.35,
                    charSpacing: 0.04
                });
                const a2TopY = zip ? addrTopY : (topY + addrFontSize);
                const a2h = addr2Obj.height || 0;
                addr2Obj.set({
                    left: cursorX,
                    top: a2TopY + a2h / 2
                });
                addr2Obj.setCoords();
                createdObjects.push(addr2Obj);
                blockBottomY = Math.max(blockBottomY, a2TopY + a2h);
                cursorX -= addrColGap;
            }

            // 3. 電話番号（郵便番号の少し下から開始し、〒より上に飛び出さない）
            if (tel) {
                const telText = /^(tel|ＴＥＬ|電話)/i.test(tel)
                    ? formatVerticalSenderText(tel)
                    : `TEL ${formatVerticalSenderText(tel)}`;
                const telObj = new fabric.VerticalText(telText, {
                    originX: 'center',
                    originY: 'center',
                    fontSize: addrFontSize,
                    fontFamily: defaultFont,
                    fill: '#1a1a1a',
                    lineHeight: 1.35,
                    charSpacing: 0.04
                });
                const telTopY = zip ? Math.max(topY + 18, zipBottomY - 12) : (topY + addrFontSize);
                const th = telObj.height || 0;
                telObj.set({
                    left: cursorX,
                    top: telTopY + th / 2
                });
                telObj.setCoords();
                createdObjects.push(telObj);
                blockBottomY = Math.max(blockBottomY, telTopY + th);
                cursorX -= addrColGap;
            }

            // 4. 氏名（大きめフォント＋広めの字間で下端揃え）
            let nameObj = null;
            if (name) {
                if (createdObjects.length > 0) cursorX -= 8;
                const formattedName = name.replace(/[\s\u3000]+/g, '　');
                nameObj = new fabric.VerticalText(formattedName, {
                    originX: 'center',
                    originY: 'center',
                    fontSize: nameFontSize,
                    fontFamily: defaultFont,
                    fill: '#1a1a1a',
                    lineHeight: 1.4,
                    charSpacing: 0.28
                });
                // 氏名が郵便番号より上に飛び出さないよう下端を確保
                const nameBottomY = Math.max(blockBottomY, topY + (nameObj.height || 0) + 20);
                blockBottomY = nameBottomY;
                nameObj.set({
                    left: cursorX,
                    top: nameBottomY - (nameObj.height || 0) / 2
                });
                nameObj.setCoords();
                createdObjects.push(nameObj);
                cursorX -= nameColGap;
            }

            // 5. 連名（氏名の左隣に下端揃え）
            if (joint) {
                const jointList = joint.split(/[,、\s\u3000]+/).filter(Boolean);
                jointList.forEach((jName) => {
                    const jointObj = new fabric.VerticalText(jName, {
                        originX: 'center',
                        originY: 'center',
                        fontSize: nameFontSize,
                        fontFamily: defaultFont,
                        fill: '#1a1a1a',
                        lineHeight: 1.4,
                        charSpacing: 0.28
                    });
                    const jBottomY = Math.max(blockBottomY, topY + (jointObj.height || 0) + 20);
                    jointObj.set({
                        left: cursorX,
                        top: jBottomY - (jointObj.height || 0) / 2
                    });
                    jointObj.setCoords();
                    createdObjects.push(jointObj);
                    cursorX -= nameColGap;
                });
            }

            // 全体のバウンディングボックスを算出し、左下（余白ガイド内）へ配置
            let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
            createdObjects.forEach((obj) => {
                const halfW = (obj.width || 0) / 2;
                const halfH = (obj.height || 0) / 2;
                minX = Math.min(minX, obj.left - halfW);
                maxX = Math.max(maxX, obj.left + halfW);
                minY = Math.min(minY, obj.top - halfH);
                maxY = Math.max(maxY, obj.top + halfH);
            });

            const targetLeft = marginPx + 12;
            const targetBottom = ch - marginPx - 12;
            const shiftX = targetLeft - minX;
            const shiftY = targetBottom - maxY;

            createdObjects.forEach((obj) => {
                obj.set({
                    left: obj.left + shiftX,
                    top: obj.top + shiftY
                });
                obj.setCoords();
            });
        } else {
            // ── 横書きレイアウト（参考画像に忠実な中央揃え＋部品別オブジェクト） ──
            const addrFontSize = 12;
            const nameFontSize = 20;
            const cx = cw / 2;
            let cursorY = 0;

            // 1行目: 郵便番号 ＋ 住所1（左右に並べて全体中央揃え）
            const row1Objs = [];
            if (zip) {
                const zipText = zip.startsWith('〒') ? zip : `〒${zip}`;
                row1Objs.push(new fabric.IText(zipText, {
                    originX: 'center',
                    originY: 'center',
                    fontSize: addrFontSize,
                    fontFamily: defaultFont,
                    fill: '#1a1a1a'
                }));
            }
            if (addr1) {
                row1Objs.push(new fabric.IText(addr1, {
                    originX: 'center',
                    originY: 'center',
                    fontSize: addrFontSize,
                    fontFamily: defaultFont,
                    fill: '#1a1a1a'
                }));
            }
            if (row1Objs.length > 0) {
                const gap = 8;
                const totalW = row1Objs.reduce((acc, o) => acc + (o.width || 0), 0) + gap * (row1Objs.length - 1);
                const maxH = Math.max(...row1Objs.map((o) => o.height || addrFontSize));
                let curX = cx - totalW / 2;
                row1Objs.forEach((o) => {
                    const w = o.width || 0;
                    o.set({ left: curX + w / 2, top: cursorY + maxH / 2 });
                    o.setCoords();
                    createdObjects.push(o);
                    curX += w + gap;
                });
                cursorY += maxH + 5;
            }

            // 2行目: 住所2
            if (addr2) {
                const addr2Obj = new fabric.IText(addr2, {
                    originX: 'center',
                    originY: 'center',
                    fontSize: addrFontSize,
                    fontFamily: defaultFont,
                    fill: '#1a1a1a',
                    textAlign: 'center'
                });
                const h = addr2Obj.height || addrFontSize;
                addr2Obj.set({ left: cx, top: cursorY + h / 2 });
                addr2Obj.setCoords();
                createdObjects.push(addr2Obj);
                cursorY += h + 5;
            }

            // 3行目: TEL
            if (tel) {
                const telText = /^(tel|ＴＥＬ|電話)/i.test(tel) ? tel : `TEL ${tel}`;
                const telObj = new fabric.IText(telText, {
                    originX: 'center',
                    originY: 'center',
                    fontSize: addrFontSize,
                    fontFamily: defaultFont,
                    fill: '#1a1a1a',
                    textAlign: 'center'
                });
                const h = telObj.height || addrFontSize;
                telObj.set({ left: cx, top: cursorY + h / 2 });
                telObj.setCoords();
                createdObjects.push(telObj);
                cursorY += h + 7;
            }

            // 4行目: 氏名（大きめフォント＋広めの字間）＋ 連名（任意）
            const nameRowObjs = [];
            if (name) {
                const formattedName = name.replace(/[\s\u3000]+/g, '　');
                nameRowObjs.push(new fabric.IText(formattedName, {
                    originX: 'center',
                    originY: 'center',
                    fontSize: nameFontSize,
                    fontFamily: defaultFont,
                    fill: '#1a1a1a',
                    charSpacing: 200
                }));
            }
            if (joint) {
                const formattedJoint = joint.replace(/[,、\s\u3000]+/g, '　');
                nameRowObjs.push(new fabric.IText(formattedJoint, {
                    originX: 'center',
                    originY: 'center',
                    fontSize: nameFontSize,
                    fontFamily: defaultFont,
                    fill: '#1a1a1a',
                    charSpacing: 200
                }));
            }
            if (nameRowObjs.length > 0) {
                const gap = 16;
                const totalW = nameRowObjs.reduce((acc, o) => acc + (o.width || 0), 0) + gap * (nameRowObjs.length - 1);
                const maxH = Math.max(...nameRowObjs.map((o) => o.height || nameFontSize));
                let curX = cx - totalW / 2;
                nameRowObjs.forEach((o) => {
                    const w = o.width || 0;
                    o.set({ left: curX + w / 2, top: cursorY + maxH / 2 });
                    o.setCoords();
                    createdObjects.push(o);
                    curX += w + gap;
                });
                cursorY += maxH;
            }

            // 下中央（余白ガイド内）へ全体をシフト
            const targetBottom = ch - marginPx - 12;
            const shiftY = targetBottom - cursorY;
            createdObjects.forEach((obj) => {
                obj.set('top', obj.top + shiftY);
                obj.setCoords();
            });
        }

        // 全オブジェクトをキャンバスに追加し、まとめて選択状態にする
        state.canvas.discardActiveObject();
        createdObjects.forEach((obj) => state.canvas.add(obj));

        if (createdObjects.length === 1) {
            state.canvas.setActiveObject(createdObjects[0]);
        } else if (createdObjects.length > 1) {
            const selection = new fabric.ActiveSelection(createdObjects, {
                canvas: state.canvas
            });
            state.canvas.setActiveObject(selection);
        }

        state.canvas.requestRenderAll();
        pushHistory();
        updatePropertyPanel();
        closeSenderInsertModal();
    }

    function convertTextDirection(targetDir) {
        const active = state.canvas && state.canvas.getActiveObject();
        if (!active) return;
        const isVertical = active.type === 'vertical-text';
        const isHorizontal = active.type === 'i-text' || active.type === 'textbox' || active.type === 'text';
        if (!isVertical && !isHorizontal) return;
        if ((targetDir === 'vertical' && isVertical) || (targetDir === 'horizontal' && isHorizontal)) return;

        const center = active.getCenterPoint();
        const commonOpts = {
            left: center.x,
            top: center.y,
            originX: 'center',
            originY: 'center',
            fontSize: active.fontSize || 24,
            fontFamily: active.fontFamily || "'Yu Mincho', 'Hiragino Mincho ProN', serif",
            fill: active.fill || '#1a1a1a',
            fontWeight: active.fontWeight || 'normal',
            fontStyle: active.fontStyle || 'normal',
            lineHeight: active.lineHeight || 1.35,
            opacity: active.opacity != null ? active.opacity : 1,
            angle: active.angle || 0
        };

        const idx = state.canvas.getObjects().indexOf(active);
        const newObj = targetDir === 'vertical'
            ? new fabric.VerticalText(active.text || '', commonOpts)
            : new fabric.IText(active.text || '', commonOpts);

        state.canvas.remove(active);
        state.canvas.insertAt(newObj, Math.max(0, idx), false);
        state.canvas.setActiveObject(newObj);
        state.canvas.renderAll();
        pushHistory();
        updatePropertyPanel();
    }

    function addImageFromFile(file) {
        if (!file || !state.canvas) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            fabric.Image.fromURL(e.target.result, (img) => {
                if (!img) return;
                const cw = state.canvas.getWidth();
                const ch = state.canvas.getHeight();
                const maxW = cw * 0.65;
                const maxH = ch * 0.65;
                const scale = Math.min(1, maxW / (img.width || 1), maxH / (img.height || 1));

                img.set({
                    left: cw / 2,
                    top: ch / 2,
                    originX: 'center',
                    originY: 'center',
                    scaleX: scale,
                    scaleY: scale
                });
                state.canvas.add(img);
                state.canvas.setActiveObject(img);
                state.canvas.renderAll();
                pushHistory();
                updatePropertyPanel();
            });
        };
        reader.readAsDataURL(file);
    }

    function copyActiveObject() {
        const active = state.canvas && state.canvas.getActiveObject();
        if (!active) return;
        active.clone((cloned) => {
            state.clipboard = cloned;
            state.pasteCount = 0;
        });
    }

    function pasteClipboardObject() {
        if (!state.canvas || !state.clipboard) return;
        state.clipboard.clone((cloned) => {
            state.pasteCount += 1;
            const offset = 16 * state.pasteCount;
            state.canvas.discardActiveObject();
            cloned.set({
                left: (cloned.left || 0) + offset,
                top: (cloned.top || 0) + offset,
                evented: true
            });
            if (cloned.type === 'activeSelection') {
                cloned.canvas = state.canvas;
                cloned.forEachObject((obj) => state.canvas.add(obj));
                cloned.setCoords();
            } else {
                state.canvas.add(cloned);
            }
            state.canvas.setActiveObject(cloned);
            state.canvas.requestRenderAll();
            pushHistory();
            updatePropertyPanel();
        });
    }

    function duplicateActiveObject() {
        const active = state.canvas && state.canvas.getActiveObject();
        if (!active) return;
        active.clone((cloned) => {
            state.canvas.discardActiveObject();
            cloned.set({
                left: (active.left || 0) + 16,
                top: (active.top || 0) + 16,
                evented: true
            });
            if (cloned.type === 'activeSelection') {
                cloned.canvas = state.canvas;
                cloned.forEachObject((obj) => state.canvas.add(obj));
                cloned.setCoords();
            } else {
                state.canvas.add(cloned);
            }
            state.canvas.setActiveObject(cloned);
            state.canvas.requestRenderAll();
            pushHistory();
            updatePropertyPanel();
        });
    }

    function deleteActiveObject() {
        const active = state.canvas && state.canvas.getActiveObject();
        if (!active) return;
        if (active.type === 'activeSelection') {
            active.forEachObject((obj) => state.canvas.remove(obj));
        } else {
            state.canvas.remove(active);
        }
        state.canvas.discardActiveObject();
        state.canvas.requestRenderAll();
        pushHistory();
        updatePropertyPanel();
    }

    // =========================================================================
    // 7. プロパティパネル同期
    // =========================================================================
    function isTextObject(obj) {
        return obj && (obj.type === 'vertical-text' || obj.type === 'i-text' || obj.type === 'textbox' || obj.type === 'text');
    }

    function updatePropertyPanel() {
        const emptyEl = $('back-prop-empty');
        const activeEl = $('back-prop-active');
        const textSec = $('back-prop-text-section');
        const imgSec = $('back-prop-image-section');

        const active = state.canvas ? state.canvas.getActiveObject() : null;
        if (!active || active.type === 'activeSelection') {
            if (emptyEl) emptyEl.classList.remove('hidden');
            if (activeEl) activeEl.classList.add('hidden');
            return;
        }

        if (emptyEl) emptyEl.classList.add('hidden');
        if (activeEl) activeEl.classList.remove('hidden');

        // 共通: 不透明度
        const opacity = active.opacity != null ? active.opacity : 1;
        const opacityInput = $('input-back-opacity');
        const opacityVal = $('back-opacity-val');
        if (opacityInput) opacityInput.value = opacity;
        if (opacityVal) opacityVal.textContent = `${Math.round(opacity * 100)}%`;

        if (isTextObject(active)) {
            if (textSec) textSec.classList.remove('hidden');
            if (imgSec) imgSec.classList.add('hidden');

            const textInput = $('input-back-text-content');
            if (textInput && document.activeElement !== textInput) {
                textInput.value = active.text || '';
            }

            const isVert = active.type === 'vertical-text';
            const btnVert = $('btn-back-dir-vertical');
            const btnHoriz = $('btn-back-dir-horizontal');
            const activeDirCls = 'px-2 py-1.5 rounded text-xs font-bold border border-miyabi bg-miyabi/20 text-miyabi cursor-pointer';
            const inactiveDirCls = 'px-2 py-1.5 rounded text-xs font-semibold border border-gray-700 bg-gray-900 text-gray-300 hover:bg-gray-800 cursor-pointer';
            if (btnVert) btnVert.className = isVert ? activeDirCls : inactiveDirCls;
            if (btnHoriz) btnHoriz.className = !isVert ? activeDirCls : inactiveDirCls;

            const fontSelect = $('select-back-font-family');
            if (fontSelect) {
                const matched = Array.from(fontSelect.options).some((o) => o.value === active.fontFamily);
                if (matched) fontSelect.value = active.fontFamily;
            }

            const fontSizeInput = $('input-back-font-size');
            if (fontSizeInput) fontSizeInput.value = Math.round(active.fontSize || 24);

            const colorInput = $('input-back-text-color');
            if (colorInput && typeof active.fill === 'string' && active.fill.startsWith('#')) {
                colorInput.value = active.fill;
            }

            const isBold = active.fontWeight === 'bold' || Number(active.fontWeight) >= 700;
            const isItalic = active.fontStyle === 'italic';
            const btnBold = $('btn-back-bold');
            const btnItalic = $('btn-back-italic');
            if (btnBold) {
                btnBold.classList.toggle('border-miyabi', isBold);
                btnBold.classList.toggle('bg-miyabi/20', isBold);
                btnBold.classList.toggle('text-miyabi', isBold);
            }
            if (btnItalic) {
                btnItalic.classList.toggle('border-miyabi', isItalic);
                btnItalic.classList.toggle('bg-miyabi/20', isItalic);
                btnItalic.classList.toggle('text-miyabi', isItalic);
            }

            const lhInput = $('input-back-line-height');
            const lhVal = $('back-line-height-val');
            const lh = Number(active.lineHeight) || 1.3;
            if (lhInput) lhInput.value = lh;
            if (lhVal) lhVal.textContent = lh.toFixed(2);
        } else if (active.type === 'image') {
            if (textSec) textSec.classList.add('hidden');
            if (imgSec) imgSec.classList.remove('hidden');
        } else {
            if (textSec) textSec.classList.add('hidden');
            if (imgSec) imgSec.classList.add('hidden');
        }
    }

    // =========================================================================
    // 8. ズーム制御
    // =========================================================================
    function updateZoomUI() {
        const wrapper = $('back-canvas-zoom-wrapper');
        const label = $('back-zoom-label');
        if (wrapper) {
            wrapper.style.transform = `scale(${state.zoom})`;
        }
        if (label) {
            label.textContent = `${Math.round(state.zoom * 100)}%`;
        }
    }

    function updateSafeGuideUI() {
        const guide = $('back-safe-guide-overlay');
        const chk = $('chk-back-safe-guide');
        const input = $('input-back-safe-margin');
        const mm = Math.max(0, Math.min(30, Number(state.safeMarginMm) || 0));
        state.safeMarginMm = mm;
        if (input && Number(input.value) !== mm) {
            input.value = mm;
        }
        if (guide) {
            // キャンバス解像度は 4px = 1mm (400px = 100mm)
            guide.style.inset = `${mm * 4}px`;
            const visible = chk ? chk.checked : true;
            guide.classList.toggle('hidden', !visible || mm <= 0);
        }
    }

    // =========================================================================
    // 9. デザイン保存・読み込み (.hagaki 画像内包パッケージ)
    // =========================================================================
    function ensureImageObjectEmbedded(obj) {
        if (!obj) return;
        if (obj.type === 'image') {
            const currentSrc = typeof obj.getSrc === 'function' ? obj.getSrc() : obj.src;
            if (currentSrc && !currentSrc.startsWith('data:image/')) {
                const el = obj.getElement && obj.getElement();
                if (el && el.naturalWidth && el.naturalHeight) {
                    try {
                        const tmp = document.createElement('canvas');
                        tmp.width = el.naturalWidth;
                        tmp.height = el.naturalHeight;
                        tmp.getContext('2d').drawImage(el, 0, 0);
                        const dataUrl = tmp.toDataURL('image/png');
                        obj._originalElement && (obj._originalElement.src = dataUrl);
                        obj.set('src', dataUrl);
                    } catch (e) {
                        console.warn('画像のインライン化をスキップ:', e);
                    }
                }
            }
        } else if (obj.type === 'group' && typeof obj.getObjects === 'function') {
            obj.getObjects().forEach(ensureImageObjectEmbedded);
        }
    }

    async function saveDesignToFile() {
        if (!state.canvas) return;

        // キャンバス上の全画像が確実にインライン画像データになっていることを保証
        state.canvas.getObjects().forEach(ensureImageObjectEmbedded);
        if (state.canvas.backgroundImage) {
            ensureImageObjectEmbedded(state.canvas.backgroundImage);
        }

        const payload = {
            app: 'address-book-backside-design',
            version: 2,
            savedAt: new Date().toISOString(),
            orientation: state.orientation,
            backgroundFit: state.backgroundFit,
            backgroundDataUrl: state.backgroundDataUrl,
            safeMarginMm: state.safeMarginMm,
            canvas: state.canvas.toJSON()
        };

        const btnSave = $('btn-back-save-design');
        const origHtml = btnSave ? btnSave.innerHTML : '';
        if (btnSave) {
            btnSave.disabled = true;
            btnSave.innerHTML = '<span class="animate-pulse">保存中...</span>';
        }

        try {
            const res = await fetch('/api/backside/save-to-file', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (!res.ok) {
                const msg = await res.text();
                throw new Error(msg || `HTTP ${res.status}`);
            }
            const result = await res.json();
            if (result.cancelled) {
                return;
            }
            if (!result.success) {
                throw new Error(result.error || '保存に失敗しました');
            }
            alert(`デザインを保存しました。\n${result.path}`);
        } catch (err) {
            console.error('デザイン保存エラー:', err);
            alert('デザインパッケージの保存に失敗しました: ' + err.message);
        } finally {
            if (btnSave) {
                btnSave.disabled = false;
                btnSave.innerHTML = origHtml;
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        }
    }

    function applyDesignData(data, onComplete) {
        if (!data || !data.canvas || !state.canvas) {
            if (onComplete) onComplete();
            return;
        }
        const orientation = DIMENSIONS[data.orientation] ? data.orientation : 'portrait';
        state.orientation = orientation;
        state.backgroundFit = data.backgroundFit || 'cover';
        state.backgroundDataUrl = data.backgroundDataUrl || null;
        if (data.safeMarginMm != null && !Number.isNaN(Number(data.safeMarginMm))) {
            state.safeMarginMm = Number(data.safeMarginMm);
            updateSafeGuideUI();
        }

        const dim = DIMENSIONS[orientation];
        state.canvas.setWidth(dim.width);
        state.canvas.setHeight(dim.height);

        const btnPortrait = $('btn-back-portrait');
        const btnLandscape = $('btn-back-landscape');
        const sizeLabel = $('back-size-label');
        const activeBtn = 'flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition-all bg-miyabi/20 border-miyabi text-miyabi cursor-pointer';
        const inactiveBtn = 'flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition-all bg-gray-900 border-gray-700 text-gray-300 hover:bg-gray-800 cursor-pointer';
        if (btnPortrait) btnPortrait.className = orientation === 'portrait' ? activeBtn : inactiveBtn;
        if (btnLandscape) btnLandscape.className = orientation === 'landscape' ? activeBtn : inactiveBtn;
        if (sizeLabel) sizeLabel.textContent = dim.label;

        const fitRow = $('back-bg-fit-row');
        const fitSelect = $('select-back-bg-fit');
        if (fitRow) {
            if (state.backgroundDataUrl) {
                fitRow.classList.remove('hidden');
                fitRow.classList.add('flex');
            } else {
                fitRow.classList.add('hidden');
                fitRow.classList.remove('flex');
            }
        }
        if (fitSelect) fitSelect.value = state.backgroundFit;

        state.canvas.loadFromJSON(data.canvas, () => {
            const bgColorInput = $('input-back-bg-color');
            if (bgColorInput && typeof state.canvas.backgroundColor === 'string' && state.canvas.backgroundColor.startsWith('#')) {
                bgColorInput.value = state.canvas.backgroundColor;
            }
            state.canvas.renderAll();
            if (onComplete) onComplete();
        });
    }

    function showBacksideLoadModal(show) {
        const modal = $('backside-load-modal');
        if (!modal) return;
        const inner = modal.querySelector('.modal-inner');
        if (show) {
            modal.classList.remove('pointer-events-none', 'opacity-0');
            if (inner) inner.classList.remove('scale-95');
            loadRecentBacksideFiles();
        } else {
            modal.classList.add('pointer-events-none', 'opacity-0');
            if (inner) inner.classList.add('scale-95');
        }
    }

    async function loadRecentBacksideFiles() {
        const section = $('backside-recent-files-section');
        const listEl = $('backside-recent-files-list');
        if (!section || !listEl) return;

        try {
            const res = await fetch('/api/backside/recent-files');
            if (!res.ok) {
                section.classList.add('hidden');
                return;
            }
            const data = await res.json();
            const files = Array.isArray(data.files) ? data.files : [];
            listEl.innerHTML = '';

            if (files.length === 0) {
                section.classList.add('hidden');
                return;
            }

            files.forEach((item) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.title = item.path;
                btn.className = 'w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-xl bg-gray-950/70 hover:bg-gray-800/80 border border-gray-800 hover:border-amber-700/60 transition-all group cursor-pointer';

                const iconWrap = document.createElement('div');
                iconWrap.className = 'p-1.5 rounded-lg bg-amber-950/60 border border-amber-900/50 text-miyabi shrink-0';
                iconWrap.innerHTML = '<i data-lucide="file-archive" class="w-4 h-4"></i>';

                const textWrap = document.createElement('div');
                textWrap.className = 'min-w-0 flex-1';

                const nameEl = document.createElement('div');
                nameEl.className = 'text-xs font-bold text-gray-100 group-hover:text-white truncate';
                nameEl.textContent = item.name;

                const pathEl = document.createElement('div');
                pathEl.className = 'text-[11px] text-gray-500 truncate mt-0.5';
                pathEl.textContent = item.path;

                textWrap.appendChild(nameEl);
                textWrap.appendChild(pathEl);

                btn.appendChild(iconWrap);
                btn.appendChild(textWrap);

                btn.addEventListener('click', () => loadDesignFromPath(item.path, btn));
                listEl.appendChild(btn);
            });

            section.classList.remove('hidden');
            if (typeof lucide !== 'undefined') lucide.createIcons();
        } catch (err) {
            console.error('最近読み込んだデザイン一覧の取得エラー:', err);
            section.classList.add('hidden');
        }
    }

    function applyLoadedDesignResult(result) {
        if (!result || !result.success || !result.data || !result.data.canvas) {
            throw new Error('有効なデザインファイルではありません。');
        }
        state.isRestoringHistory = true;
        applyDesignData(result.data, () => {
            state.isRestoringHistory = false;
            pushHistory();
            updatePropertyPanel();
        });
    }

    async function loadDesignFromPath(filePath, btnEl) {
        if (!filePath || !state.canvas) return;
        if (btnEl) btnEl.disabled = true;
        try {
            const res = await fetch('/api/backside/load-file', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ path: filePath })
            });
            if (!res.ok) {
                let errMsg = `HTTP ${res.status}`;
                try {
                    const errJson = await res.json();
                    if (errJson && errJson.detail) errMsg = errJson.detail;
                } catch (_) { /* ignore */ }
                throw new Error(errMsg);
            }
            const result = await res.json();
            applyLoadedDesignResult(result);
            showBacksideLoadModal(false);
        } catch (err) {
            console.error('デザイン読み込みエラー:', err);
            alert('デザインファイルの読み込みに失敗しました: ' + err.message);
            await loadRecentBacksideFiles();
        } finally {
            if (btnEl) btnEl.disabled = false;
        }
    }

    async function selectBacksideDesignViaDialog() {
        const btn = $('btn-backside-load-select');
        const origHtml = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<span class="animate-pulse">選択中...</span>';
        }
        try {
            const res = await fetch('/api/backside/select-file', { method: 'POST' });
            const result = await res.json();
            if (result.cancelled) {
                return;
            }
            if (!result.success) {
                throw new Error(result.error || 'ファイルの読み込みに失敗しました');
            }
            applyLoadedDesignResult(result);
            showBacksideLoadModal(false);
        } catch (err) {
            console.error('デザイン選択エラー:', err);
            alert('デザインファイルの読み込みに失敗しました: ' + err.message);
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origHtml;
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        }
    }

    async function loadDesignFromFile(file) {
        if (!file || !state.canvas) return;
        try {
            const buffer = await file.arrayBuffer();
            const res = await fetch('/api/backside/unpack', {
                method: 'POST',
                headers: { 'Content-Type': 'application/octet-stream' },
                body: buffer
            });
            if (!res.ok) {
                let errMsg = `HTTP ${res.status}`;
                try {
                    const errJson = await res.json();
                    if (errJson && errJson.detail) errMsg = errJson.detail;
                } catch (_) { /* ignore */ }
                throw new Error(errMsg);
            }
            const result = await res.json();
            applyLoadedDesignResult(result);
        } catch (err) {
            console.error('デザイン読み込みエラー:', err);
            alert('デザインファイルの読み込みに失敗しました: ' + err.message);
        }
    }

    // =========================================================================
    // 10. 裏面印刷確認ダイアログ & 裏面印刷（300dpi相当の高解像度出力）
    // =========================================================================
    function openBacksidePrintConfirmModal() {
        const modal = $('backside-print-confirm-modal');
        if (!modal) {
            executePrintBackside();
            return;
        }
        const copiesInput = $('input-back-print-copies');
        const copies = Math.max(1, Math.min(200, parseInt(copiesInput ? copiesInput.value : '1', 10) || 1));
        if (copiesInput) copiesInput.value = copies;

        const dim = DIMENSIONS[state.orientation] || DIMENSIONS.portrait;
        const summary = $('back-print-confirm-summary');
        if (summary) {
            summary.textContent = `はがき裏面（${dim.label}）を ${copies} 枚印刷します。`;
        }

        modal.style.display = 'flex';
        requestAnimationFrame(() => {
            modal.classList.remove('opacity-0', 'pointer-events-none');
            const inner = modal.firstElementChild;
            if (inner) inner.classList.remove('scale-95');
        });
        if (window.lucide) window.lucide.createIcons();
    }

    function closeBacksidePrintConfirmModal() {
        const modal = $('backside-print-confirm-modal');
        if (!modal) return;
        modal.classList.add('opacity-0', 'pointer-events-none');
        const inner = modal.firstElementChild;
        if (inner) inner.classList.add('scale-95');
        setTimeout(() => {
            if (modal.classList.contains('opacity-0')) {
                modal.style.display = 'none';
            }
        }, 250);
    }

    function executePrintBackside() {
        if (!state.canvas) return;
        const copiesInput = $('input-back-print-copies');
        const copies = Math.max(1, Math.min(200, parseInt(copiesInput ? copiesInput.value : '1', 10) || 1));

        // 選択枠を解除してクリーンな画像を書き出す
        state.canvas.discardActiveObject();
        state.canvas.renderAll();

        const dataUrl = state.canvas.toDataURL({
            format: 'png',
            multiplier: 3, // 400x592 -> 1200x1776px (約305dpi)
            quality: 1
        });

        const container = $('print-backside-container');
        if (!container) return;
        container.innerHTML = '';

        for (let i = 0; i < copies; i++) {
            const page = document.createElement('div');
            page.className = `print-backside-page ${state.orientation}`;
            const img = document.createElement('img');
            img.src = dataUrl;
            img.alt = 'はがき裏面';
            page.appendChild(img);
            container.appendChild(page);
        }

        // 縦向き / 横向きに合わせた @page サイズを動的挿入
        let pageStyle = $('backside-print-page-style');
        if (!pageStyle) {
            pageStyle = document.createElement('style');
            pageStyle.id = 'backside-print-page-style';
            document.head.appendChild(pageStyle);
        }
        const dim = DIMENSIONS[state.orientation];
        pageStyle.textContent = `@media print { @page { size: ${dim.pageSize}; margin: 0; } }`;

        document.documentElement.classList.add('printing-backside');
        document.body.classList.add('printing-backside');

        const cleanup = () => {
            document.documentElement.classList.remove('printing-backside');
            document.body.classList.remove('printing-backside');
            if (pageStyle) pageStyle.textContent = '';
            container.innerHTML = '';
            window.removeEventListener('afterprint', cleanup);
        };
        window.addEventListener('afterprint', cleanup);

        // 画像デコード後に印刷ダイアログを開く
        const firstImg = container.querySelector('img');
        if (firstImg && !firstImg.complete) {
            firstImg.onload = () => window.print();
        } else {
            setTimeout(() => window.print(), 60);
        }
    }

    // =========================================================================
    // 11. イベントバインド
    // =========================================================================
    function bindCanvasEvents(canvas) {
        canvas.on('selection:created', updatePropertyPanel);
        canvas.on('selection:updated', updatePropertyPanel);
        canvas.on('selection:cleared', updatePropertyPanel);

        canvas.on('object:modified', () => {
            pushHistory();
            updatePropertyPanel();
        });

        canvas.on('text:changed', () => {
            updatePropertyPanel();
        });
        canvas.on('text:editing:exited', () => {
            pushHistory();
        });

        // 縦書きテキストをダブルクリックした時は右パネルのテキストエリアにフォーカス
        canvas.on('mouse:dblclick', (opt) => {
            if (opt.target && opt.target.type === 'vertical-text') {
                const textInput = $('input-back-text-content');
                if (textInput) {
                    textInput.focus();
                    textInput.select();
                }
            }
        });
    }

    function bindUIEvents() {
        // はがきの向き
        $('btn-back-portrait')?.addEventListener('click', () => setOrientation('portrait'));
        $('btn-back-landscape')?.addEventListener('click', () => setOrientation('landscape'));

        // オブジェクト追加
        $('btn-back-add-vtext')?.addEventListener('click', addVerticalText);
        $('btn-back-add-htext')?.addEventListener('click', addHorizontalText);
        $('btn-back-add-image')?.addEventListener('click', () => $('input-back-add-image')?.click());
        $('input-back-add-image')?.addEventListener('change', (e) => {
            const file = e.target.files && e.target.files[0];
            if (file) addImageFromFile(file);
            e.target.value = '';
        });

        // 差出人情報追加モーダル
        $('btn-back-add-sender')?.addEventListener('click', openSenderInsertModal);
        $('btn-back-sender-dir-horizontal')?.addEventListener('click', () => updateSenderDirectionButtons('horizontal'));
        $('btn-back-sender-dir-vertical')?.addEventListener('click', () => updateSenderDirectionButtons('vertical'));
        $('input-back-sender-font-filter')?.addEventListener('input', (e) => renderSenderFontOptions(e.target.value));
        $('select-back-sender-font')?.addEventListener('change', updateSenderFontPreview);
        $('btn-back-sender-close')?.addEventListener('click', closeSenderInsertModal);
        $('btn-back-sender-cancel')?.addEventListener('click', closeSenderInsertModal);
        $('btn-back-sender-insert')?.addEventListener('click', addSenderObject);
        $('backside-sender-modal')?.addEventListener('click', (e) => {
            if (e.target === $('backside-sender-modal')) {
                closeSenderInsertModal();
            }
        });

        // 背景色
        $('input-back-bg-color')?.addEventListener('input', (e) => {
            state.canvas.setBackgroundColor(e.target.value, () => state.canvas.renderAll());
        });
        $('input-back-bg-color')?.addEventListener('change', () => pushHistory());
        $('btn-back-bg-white')?.addEventListener('click', () => {
            const colorInput = $('input-back-bg-color');
            if (colorInput) colorInput.value = '#ffffff';
            state.canvas.setBackgroundColor('#ffffff', () => {
                state.canvas.renderAll();
                pushHistory();
            });
        });

        // 背景画像
        $('btn-back-bg-image')?.addEventListener('click', () => $('input-back-bg-image')?.click());
        $('input-back-bg-image')?.addEventListener('change', (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => applyBackgroundImage(ev.target.result, state.backgroundFit, true);
            reader.readAsDataURL(file);
            e.target.value = '';
        });
        $('btn-back-bg-clear')?.addEventListener('click', () => clearBackgroundImage(true));
        $('select-back-bg-fit')?.addEventListener('change', (e) => {
            if (state.backgroundDataUrl) {
                applyBackgroundImage(state.backgroundDataUrl, e.target.value, true);
            }
        });

        // 保存・読込・白紙にする（配置オブジェクトをすべて削除）
        $('btn-back-save-design')?.addEventListener('click', saveDesignToFile);
        $('btn-back-load-design')?.addEventListener('click', () => showBacksideLoadModal(true));
        $('btn-backside-load-select')?.addEventListener('click', selectBacksideDesignViaDialog);
        $('btn-backside-load-cancel')?.addEventListener('click', () => showBacksideLoadModal(false));
        $('backside-load-modal')?.addEventListener('click', (e) => {
            if (e.target === $('backside-load-modal')) {
                showBacksideLoadModal(false);
            }
        });
        $('input-back-load-design')?.addEventListener('change', (e) => {
            const file = e.target.files && e.target.files[0];
            if (file) loadDesignFromFile(file);
            e.target.value = '';
        });
        $('btn-back-clear-all')?.addEventListener('click', () => {
            if (!confirm('配置しているすべてのオブジェクトを削除してもよろしいですか？')) return;
            state.canvas.discardActiveObject();
            state.canvas.getObjects().slice().forEach((obj) => state.canvas.remove(obj));
            state.canvas.renderAll();
            pushHistory();
            updatePropertyPanel();
        });

        // 印刷（確認ダイアログ経由）
        $('btn-back-print')?.addEventListener('click', openBacksidePrintConfirmModal);
        $('btn-back-print-confirm-close')?.addEventListener('click', closeBacksidePrintConfirmModal);
        $('btn-back-print-confirm-cancel')?.addEventListener('click', closeBacksidePrintConfirmModal);
        $('btn-back-print-confirm-ok')?.addEventListener('click', () => {
            closeBacksidePrintConfirmModal();
            setTimeout(() => executePrintBackside(), 280);
        });
        $('backside-print-confirm-modal')?.addEventListener('click', (e) => {
            if (e.target === $('backside-print-confirm-modal')) {
                closeBacksidePrintConfirmModal();
            }
        });
        $('img-back-print-guide')?.addEventListener('click', (e) => {
            const lightbox = $('image-lightbox');
            const lightboxImg = $('lightbox-img');
            if (!lightbox || !lightboxImg) return;
            lightboxImg.src = e.target.src;
            lightboxImg.alt = e.target.alt || '';
            lightbox.style.display = 'flex';
            requestAnimationFrame(() => {
                lightbox.classList.remove('opacity-0', 'pointer-events-none');
            });
        });

        // Undo / Redo / ガイド / ズーム
        $('btn-back-undo')?.addEventListener('click', () => restoreHistoryAt(state.historyIndex - 1));
        $('btn-back-redo')?.addEventListener('click', () => restoreHistoryAt(state.historyIndex + 1));
        $('chk-back-safe-guide')?.addEventListener('change', () => updateSafeGuideUI());
        $('input-back-safe-margin')?.addEventListener('input', (e) => {
            state.safeMarginMm = Math.max(0, Math.min(30, Number(e.target.value) || 0));
            updateSafeGuideUI();
        });
        $('btn-back-zoom-in')?.addEventListener('click', () => {
            state.zoom = Math.min(1.6, +(state.zoom + 0.1).toFixed(2));
            updateZoomUI();
        });
        $('btn-back-zoom-out')?.addEventListener('click', () => {
            state.zoom = Math.max(0.5, +(state.zoom - 0.1).toFixed(2));
            updateZoomUI();
        });
        $('btn-back-zoom-reset')?.addEventListener('click', () => {
            state.zoom = 1.0;
            updateZoomUI();
        });

        // プロパティパネル: テキスト編集
        $('input-back-text-content')?.addEventListener('input', (e) => {
            const active = state.canvas.getActiveObject();
            if (!isTextObject(active)) return;
            active.set('text', e.target.value);
            state.canvas.renderAll();
        });
        $('input-back-text-content')?.addEventListener('change', () => pushHistory());

        $('btn-back-dir-vertical')?.addEventListener('click', () => convertTextDirection('vertical'));
        $('btn-back-dir-horizontal')?.addEventListener('click', () => convertTextDirection('horizontal'));

        $('select-back-font-family')?.addEventListener('change', (e) => {
            const active = state.canvas.getActiveObject();
            if (!isTextObject(active)) return;
            active.set('fontFamily', e.target.value);
            state.canvas.renderAll();
            pushHistory();
        });

        $('input-back-font-filter')?.addEventListener('input', (e) => {
            renderLocalFontOptions(e.target.value);
        });

        $('btn-back-load-local-fonts')?.addEventListener('click', () => {
            loadLocalFonts(true);
        });

        $('input-back-font-size')?.addEventListener('input', (e) => {
            const active = state.canvas.getActiveObject();
            if (!isTextObject(active)) return;
            const prevSize = Number(active.fontSize) || 24;
            const size = Math.max(8, Math.min(200, Number(e.target.value) || 24));
            if (active.styles && prevSize > 0 && size !== prevSize) {
                const ratio = size / prevSize;
                Object.keys(active.styles).forEach((lineKey) => {
                    const lineStyles = active.styles[lineKey];
                    if (!lineStyles) return;
                    Object.keys(lineStyles).forEach((charKey) => {
                        const st = lineStyles[charKey];
                        if (st && typeof st.fontSize === 'number') {
                            st.fontSize = Math.max(8, Math.min(200, Math.round(st.fontSize * ratio)));
                        }
                    });
                });
            }
            active.set('fontSize', size);
            state.canvas.renderAll();
        });
        $('input-back-font-size')?.addEventListener('change', () => pushHistory());

        $('input-back-text-color')?.addEventListener('input', (e) => {
            const active = state.canvas.getActiveObject();
            if (!isTextObject(active)) return;
            active.set('fill', e.target.value);
            state.canvas.renderAll();
        });
        $('input-back-text-color')?.addEventListener('change', () => pushHistory());

        $('btn-back-bold')?.addEventListener('click', () => {
            const active = state.canvas.getActiveObject();
            if (!isTextObject(active)) return;
            const isBold = active.fontWeight === 'bold' || Number(active.fontWeight) >= 700;
            active.set('fontWeight', isBold ? 'normal' : 'bold');
            state.canvas.renderAll();
            pushHistory();
            updatePropertyPanel();
        });

        $('btn-back-italic')?.addEventListener('click', () => {
            const active = state.canvas.getActiveObject();
            if (!isTextObject(active)) return;
            active.set('fontStyle', active.fontStyle === 'italic' ? 'normal' : 'italic');
            state.canvas.renderAll();
            pushHistory();
            updatePropertyPanel();
        });

        $('input-back-line-height')?.addEventListener('input', (e) => {
            const active = state.canvas.getActiveObject();
            if (!isTextObject(active)) return;
            const val = Number(e.target.value) || 1.3;
            active.set('lineHeight', val);
            const lhVal = $('back-line-height-val');
            if (lhVal) lhVal.textContent = val.toFixed(2);
            state.canvas.renderAll();
        });
        $('input-back-line-height')?.addEventListener('change', () => pushHistory());

        // 画像操作
        $('btn-back-flip-x')?.addEventListener('click', () => {
            const active = state.canvas.getActiveObject();
            if (!active) return;
            active.set('flipX', !active.flipX);
            state.canvas.renderAll();
            pushHistory();
        });
        $('btn-back-flip-y')?.addEventListener('click', () => {
            const active = state.canvas.getActiveObject();
            if (!active) return;
            active.set('flipY', !active.flipY);
            state.canvas.renderAll();
            pushHistory();
        });

        // 共通操作
        $('input-back-opacity')?.addEventListener('input', (e) => {
            const active = state.canvas.getActiveObject();
            if (!active) return;
            const val = Number(e.target.value);
            active.set('opacity', val);
            const label = $('back-opacity-val');
            if (label) label.textContent = `${Math.round(val * 100)}%`;
            state.canvas.renderAll();
        });
        $('input-back-opacity')?.addEventListener('change', () => pushHistory());

        $('btn-back-layer-front')?.addEventListener('click', () => {
            const active = state.canvas.getActiveObject();
            if (!active) return;
            state.canvas.bringToFront(active);
            state.canvas.renderAll();
            pushHistory();
        });
        $('btn-back-layer-forward')?.addEventListener('click', () => {
            const active = state.canvas.getActiveObject();
            if (!active) return;
            state.canvas.bringForward(active);
            state.canvas.renderAll();
            pushHistory();
        });
        $('btn-back-layer-backward')?.addEventListener('click', () => {
            const active = state.canvas.getActiveObject();
            if (!active) return;
            state.canvas.sendBackwards(active);
            state.canvas.renderAll();
            pushHistory();
        });
        $('btn-back-layer-back')?.addEventListener('click', () => {
            const active = state.canvas.getActiveObject();
            if (!active) return;
            state.canvas.sendToBack(active);
            state.canvas.renderAll();
            pushHistory();
        });

        $('btn-back-center-h')?.addEventListener('click', () => {
            const active = state.canvas.getActiveObject();
            if (!active) return;
            active.centerH();
            active.setCoords();
            state.canvas.renderAll();
            pushHistory();
        });
        $('btn-back-center-v')?.addEventListener('click', () => {
            const active = state.canvas.getActiveObject();
            if (!active) return;
            active.centerV();
            active.setCoords();
            state.canvas.renderAll();
            pushHistory();
        });

        $('btn-back-duplicate')?.addEventListener('click', duplicateActiveObject);
        $('btn-back-delete')?.addEventListener('click', deleteActiveObject);

        // キーボードショートカット（裏面モード中のみ有効）
        document.addEventListener('keydown', (e) => {
            if (state.currentSide !== 'back' || !state.canvas) return;
            const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
            if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
            const active = state.canvas.getActiveObject();
            if (active && active.isEditing) return;

            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
                e.preventDefault();
                if (e.shiftKey) {
                    restoreHistoryAt(state.historyIndex + 1);
                } else {
                    restoreHistoryAt(state.historyIndex - 1);
                }
            } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
                e.preventDefault();
                restoreHistoryAt(state.historyIndex + 1);
            } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
                if (active) {
                    e.preventDefault();
                    copyActiveObject();
                }
            } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
                if (state.clipboard) {
                    e.preventDefault();
                    pasteClipboardObject();
                }
            } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
                if (active) {
                    e.preventDefault();
                    duplicateActiveObject();
                }
            } else if (e.key === 'Delete' || e.key === 'Backspace') {
                if (active) {
                    e.preventDefault();
                    deleteActiveObject();
                }
            } else if (active && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
                e.preventDefault();
                const step = e.shiftKey ? 10 : 1;
                if (e.key === 'ArrowUp') active.set('top', active.top - step);
                if (e.key === 'ArrowDown') active.set('top', active.top + step);
                if (e.key === 'ArrowLeft') active.set('left', active.left - step);
                if (e.key === 'ArrowRight') active.set('left', active.left + step);
                active.setCoords();
                state.canvas.renderAll();
            }
        });
    }

    // =========================================================================
    // 12. 初期バインド
    // =========================================================================
    function initSwitcher() {
        $('btn-side-front')?.addEventListener('click', () => switchSide('front'));
        $('btn-side-back')?.addEventListener('click', () => switchSide('back'));
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initSwitcher);
    } else {
        initSwitcher();
    }
})();
