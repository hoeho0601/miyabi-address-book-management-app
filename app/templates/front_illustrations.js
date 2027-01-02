/**
 * 表面（宛名面）共通イラスト管理・編集モーダル（Fabric.js ベース）
 * - 全宛先共通で、郵便番号・住所・宛名・差出人より最背面に配置
 * - 複数イラストの追加・ドラッグ移動・拡大縮小・回転・不透明度・重なり順調整
 * - プレビューの印刷ON/OFFチェックボックス連携
 */
(function () {
    'use strict';

    const POSTCARD_W_MM = 100;
    const POSTCARD_H_MM = 148;
    const PX_PER_MM = 3.25; // 325px x 481px (exact 100:148 ratio)
    const CANVAS_W = Math.round(POSTCARD_W_MM * PX_PER_MM);
    const CANVAS_H = Math.round(POSTCARD_H_MM * PX_PER_MM);

    let canvas = null;
    let isModalOpen = false;
    let isSyncingProps = false;

    function getSettings() {
        return (typeof state !== 'undefined' && state && state.settings) ? state.settings : null;
    }

    function getIllustrationsList(settings) {
        const s = settings || getSettings();
        if (!s || !Array.isArray(s.front_illustrations)) return [];
        return s.front_illustrations;
    }

    function isPrintEnabled(settings) {
        const s = settings || getSettings();
        if (!s) return true;
        return s.print_front_illustrations !== false;
    }

    function getImageUrl(filename) {
        return `/api/front-illustrations/image/${encodeURIComponent(filename)}`;
    }

    // =========================================================================
    // 1. プレビュー＆印刷レイヤー描画（最背面 z-index: 1）
    // =========================================================================
    function createIllustrationImgElement(item) {
        const img = document.createElement('img');
        img.src = getImageUrl(item.filename);
        img.alt = item.name || '表面イラスト';
        img.style.position = 'absolute';
        img.style.left = `${Number(item.left || 0).toFixed(2)}mm`;
        img.style.top = `${Number(item.top || 0).toFixed(2)}mm`;
        img.style.width = `${Number(item.width || 30).toFixed(2)}mm`;
        img.style.height = `${Number(item.height || 30).toFixed(2)}mm`;
        img.style.maxWidth = 'none';
        img.style.maxHeight = 'none';
        img.style.objectFit = 'fill';
        img.style.pointerEvents = 'none';
        img.style.userSelect = 'none';
        img.style.opacity = String(item.opacity != null ? item.opacity : 1);
        img.style.transformOrigin = 'center center';
        const transforms = [];
        const angle = Number(item.angle || 0);
        if (angle !== 0) {
            transforms.push(`rotate(${angle.toFixed(2)}deg)`);
        }
        const sx = item.flip_x ? -1 : 1;
        const sy = item.flip_y ? -1 : 1;
        if (sx !== 1 || sy !== 1) {
            transforms.push(`scale(${sx}, ${sy})`);
        }
        if (transforms.length > 0) {
            img.style.transform = transforms.join(' ');
        }
        return img;
    }

    function renderPreview() {
        const container = document.getElementById('preview-front-illustrations');
        if (!container) return;

        const s = getSettings();
        const items = getIllustrationsList(s);
        const enabled = isPrintEnabled(s);

        // Update count badge
        const badge = document.getElementById('front-illust-count-badge');
        if (badge) {
            if (items.length > 0) {
                badge.textContent = String(items.length);
                badge.classList.remove('hidden');
            } else {
                badge.classList.add('hidden');
            }
        }

        container.innerHTML = '';
        if (!enabled || items.length === 0) {
            container.style.display = 'none';
            return;
        }

        container.style.display = 'block';
        items.forEach(item => {
            container.appendChild(createIllustrationImgElement(item));
        });
    }

    function buildPrintLayer(settings) {
        const s = settings || getSettings();
        const items = getIllustrationsList(s);
        if (!isPrintEnabled(s) || items.length === 0) {
            return null;
        }

        const layer = document.createElement('div');
        layer.className = 'front-illustrations-layer absolute inset-0 overflow-hidden pointer-events-none';
        layer.style.zIndex = '1';

        items.forEach(item => {
            layer.appendChild(createIllustrationImgElement(item));
        });
        return layer;
    }

    function syncCheckbox() {
        const chk = document.getElementById('chk-print-front-illustrations');
        if (!chk) return;
        chk.checked = isPrintEnabled();
    }

    // =========================================================================
    // 2. 宛名ガイドオーバーレイ（現在プレビュー中の文字を最前面に半透過ではなく実寸ミラー）
    // =========================================================================
    function refreshTextGuideOverlay() {
        const guideEl = document.getElementById('front-illust-text-guide');
        const guideChk = document.getElementById('chk-front-illust-text-guide');
        if (!guideEl) return;

        if (guideChk && !guideChk.checked) {
            guideEl.style.display = 'none';
            return;
        }
        guideEl.style.display = 'block';
        guideEl.innerHTML = '';

        const previewContainer = document.getElementById('postcard-preview-container');
        if (!previewContainer) return;

        // 100mm x 148mm の実寸ラッパーを作成し、350px x 518px に正確にスケール
        const inner = document.createElement('div');
        inner.style.position = 'absolute';
        inner.style.left = '0';
        inner.style.top = '0';
        inner.style.width = `${POSTCARD_W_MM}mm`;
        inner.style.height = `${POSTCARD_H_MM}mm`;
        inner.style.transformOrigin = 'top left';
        inner.style.pointerEvents = 'none';
        inner.style.paddingTop = previewContainer.style.paddingTop || '0mm';
        inner.style.paddingLeft = previewContainer.style.paddingLeft || '0mm';

        const textLayerIds = [
            'preview-recipient-zip',
            'preview-recipient-address',
            'preview-recipient-names',
            'preview-sender-container',
        ];
        textLayerIds.forEach(id => {
            const src = document.getElementById(id);
            if (!src) return;
            const clone = src.cloneNode(true);
            clone.removeAttribute('id');
            clone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
            clone.style.pointerEvents = 'none';
            inner.appendChild(clone);
        });

        guideEl.appendChild(inner);

        // offsetWidth は親モーダルの scale-95 トランジションの影響を受けないため、正確な実寸幅からスケールを計算
        const measuredW = inner.offsetWidth || (POSTCARD_W_MM * 96 / 25.4);
        const scale = CANVAS_W / measuredW;
        inner.style.transform = `scale(${scale})`;
    }

    // =========================================================================
    // 3. Fabric.js キャンバス初期化＆オブジェクト操作
    // =========================================================================
    function ensureCanvas() {
        if (canvas) return canvas;
        if (typeof fabric === 'undefined') {
            console.error('Fabric.js is not loaded.');
            return null;
        }

        canvas = new fabric.Canvas('front-illust-canvas', {
            width: CANVAS_W,
            height: CANVAS_H,
            backgroundColor: 'transparent',
            preserveObjectStacking: true,
            selection: true,
        });

        // 選択時のコントロールスタイルをアプリテーマに合わせる
        fabric.Object.prototype.transparentCorners = false;

        canvas.on('selection:created', updatePropPanel);
        canvas.on('selection:updated', updatePropPanel);
        canvas.on('selection:cleared', updatePropPanel);
        canvas.on('object:modified', () => {
            updatePropPanel();
            renderModalList();
        });
        canvas.on('object:rotating', updatePropPanel);

        return canvas;
    }

    function loadFabricImage(url) {
        return new Promise((resolve, reject) => {
            fabric.Image.fromURL(
                url,
                img => {
                    if (!img || !img.width) {
                        reject(new Error('画像の読み込みに失敗しました'));
                        return;
                    }
                    resolve(img);
                },
                { crossOrigin: 'anonymous' }
            );
        });
    }

    async function addItemToCanvas(item, selectAfter = false) {
        const c = ensureCanvas();
        if (!c) return null;

        try {
            const img = await loadFabricImage(getImageUrl(item.filename));
            const widthPx = (Number(item.width) || 30) * PX_PER_MM;
            const heightPx = (Number(item.height) || 30) * PX_PER_MM;
            const leftMm = Number(item.left) || 0;
            const topMm = Number(item.top) || 0;

            img.set({
                originX: 'center',
                originY: 'center',
                left: (leftMm + (Number(item.width) || 30) / 2) * PX_PER_MM,
                top: (topMm + (Number(item.height) || 30) / 2) * PX_PER_MM,
                scaleX: widthPx / img.width,
                scaleY: heightPx / img.height,
                angle: Number(item.angle) || 0,
                opacity: item.opacity != null ? Number(item.opacity) : 1,
                flipX: Boolean(item.flip_x),
                flipY: Boolean(item.flip_y),
                cornerColor: '#cca43b',
                cornerStrokeColor: '#111317',
                borderColor: '#cca43b',
                cornerSize: 9,
                padding: 4,
            });
            img._illustMeta = {
                id: item.id,
                name: item.name || item.filename,
                filename: item.filename,
            };

            c.add(img);
            if (selectAfter) {
                c.setActiveObject(img);
            }
            c.requestRenderAll();
            return img;
        } catch (err) {
            console.error('Failed to load front illustration:', item.filename, err);
            return null;
        }
    }

    function serializeCanvasItems() {
        if (!canvas) return [];
        // 複数選択(ActiveSelection)中の相対座標を絶対座標へ確定させる
        if (canvas.getActiveObject()) {
            canvas.discardActiveObject();
            canvas.requestRenderAll();
        }
        const objs = canvas.getObjects();
        return objs
            .filter(obj => obj && obj._illustMeta && obj._illustMeta.filename)
            .map(obj => {
                const wPx = obj.getScaledWidth();
                const hPx = obj.getScaledHeight();
                const widthMm = Math.max(1, wPx / PX_PER_MM);
                const heightMm = Math.max(1, hPx / PX_PER_MM);
                const leftMm = (obj.left - wPx / 2) / PX_PER_MM;
                const topMm = (obj.top - hPx / 2) / PX_PER_MM;
                let angle = Number(obj.angle || 0);
                // Normalize angle to [-180, 180]
                angle = ((angle + 180) % 360 + 360) % 360 - 180;

                return {
                    id: obj._illustMeta.id,
                    name: obj._illustMeta.name,
                    filename: obj._illustMeta.filename,
                    left: Number(leftMm.toFixed(2)),
                    top: Number(topMm.toFixed(2)),
                    width: Number(widthMm.toFixed(2)),
                    height: Number(heightMm.toFixed(2)),
                    angle: Number(angle.toFixed(2)),
                    opacity: Number((obj.opacity != null ? obj.opacity : 1).toFixed(2)),
                    flip_x: Boolean(obj.flipX),
                    flip_y: Boolean(obj.flipY),
                };
            });
    }

    function updatePropPanel() {
        const panel = document.getElementById('front-illust-prop-panel');
        if (!panel || !canvas) return;

        const active = canvas.getActiveObject();
        if (!active || !active._illustMeta) {
            panel.classList.add('hidden');
            highlightListItem(null);
            return;
        }

        isSyncingProps = true;
        panel.classList.remove('hidden');

        const nameEl = document.getElementById('front-illust-selected-name');
        if (nameEl) nameEl.textContent = active._illustMeta.name || 'イラスト';

        const opacityPct = Math.round((active.opacity != null ? active.opacity : 1) * 100);
        const opSlider = document.getElementById('front-illust-opacity');
        const opVal = document.getElementById('front-illust-opacity-val');
        if (opSlider) opSlider.value = String(opacityPct);
        if (opVal) opVal.textContent = `${opacityPct}%`;

        let angle = Math.round(active.angle || 0);
        angle = ((angle + 180) % 360 + 360) % 360 - 180;
        const angSlider = document.getElementById('front-illust-angle');
        const angVal = document.getElementById('front-illust-angle-val');
        if (angSlider) angSlider.value = String(angle);
        if (angVal) angVal.textContent = `${angle}°`;

        updateFlipButtonState('btn-front-illust-flip-x', Boolean(active.flipX));
        updateFlipButtonState('btn-front-illust-flip-y', Boolean(active.flipY));

        highlightListItem(active._illustMeta.id);
        isSyncingProps = false;
    }

    function updateFlipButtonState(btnId, isActive) {
        const btn = document.getElementById(btnId);
        if (!btn) return;
        if (isActive) {
            btn.classList.add('bg-miyabi/20', 'border-miyabi', 'text-miyabi');
            btn.classList.remove('bg-gray-800', 'border-gray-700', 'text-gray-200');
        } else {
            btn.classList.remove('bg-miyabi/20', 'border-miyabi', 'text-miyabi');
            btn.classList.add('bg-gray-800', 'border-gray-700', 'text-gray-200');
        }
    }

    function highlightListItem(selectedId) {
        const listEl = document.getElementById('front-illust-list');
        if (!listEl) return;
        listEl.querySelectorAll('[data-illust-id]').forEach(row => {
            const isSelected = selectedId && row.getAttribute('data-illust-id') === selectedId;
            if (isSelected) {
                row.classList.add('border-miyabi', 'bg-amber-950/30');
                row.classList.remove('border-gray-800', 'bg-gray-900/70');
            } else {
                row.classList.remove('border-miyabi', 'bg-amber-950/30');
                row.classList.add('border-gray-800', 'bg-gray-900/70');
            }
        });
    }

    function renderModalList() {
        const listEl = document.getElementById('front-illust-list');
        const countEl = document.getElementById('front-illust-list-count');
        const clearBtn = document.getElementById('btn-front-illust-clear-all');
        if (!listEl || !canvas) return;

        const objs = canvas.getObjects().filter(o => o && o._illustMeta);
        if (countEl) countEl.textContent = String(objs.length);
        if (clearBtn) {
            clearBtn.classList.toggle('hidden', objs.length === 0);
        }

        const active = canvas.getActiveObject();
        const activeId = active && active._illustMeta ? active._illustMeta.id : null;

        listEl.innerHTML = '';
        if (objs.length === 0) {
            listEl.innerHTML = `
                <div class="text-center py-6 px-3 rounded-xl border border-dashed border-gray-800 text-xs text-gray-500">
                    イラストはまだ追加されていません。<br>上の「イラストを追加」ボタンから画像を選択してください。
                </div>
            `;
            return;
        }

        // 上にあるものほどリストの上に来るように逆順表示
        [...objs].reverse().forEach(obj => {
            const meta = obj._illustMeta;
            const isSelected = meta.id === activeId;
            const row = document.createElement('div');
            row.setAttribute('data-illust-id', meta.id);
            row.className = `flex items-center gap-2.5 p-2 rounded-xl border transition-all cursor-pointer ${
                isSelected
                    ? 'border-miyabi bg-amber-950/30'
                    : 'border-gray-800 bg-gray-900/70 hover:border-gray-700'
            }`;

            const thumb = document.createElement('img');
            thumb.src = getImageUrl(meta.filename);
            thumb.alt = meta.name;
            thumb.className = 'w-9 h-9 rounded-lg object-contain bg-washi/90 border border-gray-700 shrink-0 p-0.5';

            const nameSpan = document.createElement('span');
            nameSpan.className = 'flex-1 min-w-0 text-xs text-gray-200 truncate';
            nameSpan.textContent = meta.name;
            nameSpan.title = meta.name;

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'p-1 rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-950/40 transition-colors cursor-pointer shrink-0';
            delBtn.title = 'このイラストを削除';
            delBtn.innerHTML = '<i data-lucide="trash-2" class="w-3.5 h-3.5"></i>';
            delBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                canvas.remove(obj);
                canvas.discardActiveObject();
                canvas.requestRenderAll();
                updatePropPanel();
                renderModalList();
            });

            row.addEventListener('click', () => {
                canvas.setActiveObject(obj);
                canvas.requestRenderAll();
                updatePropPanel();
            });

            row.appendChild(thumb);
            row.appendChild(nameSpan);
            row.appendChild(delBtn);
            listEl.appendChild(row);
        });

        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }
    }

    // =========================================================================
    // 4. ファイルアップロード＆追加
    // =========================================================================
    function readFileAsDataURL(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(new Error('ファイルの読み込みに失敗しました'));
            reader.readAsDataURL(file);
        });
    }

    function getNaturalImageSize(dataUrl) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => resolve({ width: img.naturalWidth || 100, height: img.naturalHeight || 100 });
            img.onerror = () => resolve({ width: 100, height: 100 });
            img.src = dataUrl;
        });
    }

    async function handleFilesSelected(fileList) {
        const files = Array.from(fileList || []);
        if (files.length === 0) return;

        const c = ensureCanvas();
        if (!c) return;

        const existingCount = c.getObjects().length;

        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            try {
                const dataUrl = await readFileAsDataURL(file);
                const natural = await getNaturalImageSize(dataUrl);

                const res = await fetch('/api/front-illustrations/upload', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        name: file.name,
                        data_url: dataUrl,
                    }),
                });
                if (!res.ok) {
                    const errData = await res.json().catch(() => ({}));
                    alert(`「${file.name}」の追加に失敗しました: ${errData.detail || res.statusText}`);
                    continue;
                }
                const uploaded = await res.json();

                // 初期サイズ: 最大辺 35mm にアスペクト比維持で収める
                const maxDimMm = 35;
                let wMm = maxDimMm;
                let hMm = maxDimMm;
                if (natural.width >= natural.height) {
                    hMm = Math.max(5, maxDimMm * (natural.height / natural.width));
                } else {
                    wMm = Math.max(5, maxDimMm * (natural.width / natural.height));
                }

                // 複数追加時は少しずつずらして中央付近に配置
                const offsetMm = ((existingCount + i) % 5) * 4;
                const item = {
                    id: uploaded.id,
                    name: uploaded.name,
                    filename: uploaded.filename,
                    left: Math.min(POSTCARD_W_MM - wMm - 2, (POSTCARD_W_MM - wMm) / 2 + offsetMm),
                    top: Math.min(POSTCARD_H_MM - hMm - 2, (POSTCARD_H_MM - hMm) / 2 + offsetMm),
                    width: Number(wMm.toFixed(2)),
                    height: Number(hMm.toFixed(2)),
                    angle: 0,
                    opacity: 1.0,
                    flip_x: false,
                    flip_y: false,
                };

                await addItemToCanvas(item, i === files.length - 1);
            } catch (err) {
                console.error('Upload front illustration error:', err);
                alert(`「${file.name}」の読み込み中にエラーが発生しました。`);
            }
        }

        updatePropPanel();
        renderModalList();
    }

    // =========================================================================
    // 5. モーダル開閉＆保存
    // =========================================================================
    async function openModal() {
        const modal = document.getElementById('front-illust-modal');
        if (!modal) return;

        isModalOpen = true;
        modal.classList.remove('pointer-events-none', 'opacity-0');
        const inner = modal.querySelector('.modal-inner');
        if (inner) inner.classList.remove('scale-95');

        const c = ensureCanvas();
        if (c) {
            c.clear();
            const items = getIllustrationsList();
            for (const item of items) {
                await addItemToCanvas(item, false);
            }
            c.discardActiveObject();
            c.requestRenderAll();
        }

        // モーダル表示後に宛名ガイドのスケールとキャンバスのオフセットを再計算
        requestAnimationFrame(() => {
            refreshTextGuideOverlay();
            if (canvas) canvas.calcOffset();
        });
        setTimeout(() => {
            if (isModalOpen && canvas) canvas.calcOffset();
        }, 320);

        updatePropPanel();
        renderModalList();

        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }
    }

    function closeModal() {
        const modal = document.getElementById('front-illust-modal');
        if (!modal) return;

        isModalOpen = false;
        modal.classList.add('pointer-events-none', 'opacity-0');
        const inner = modal.querySelector('.modal-inner');
        if (inner) inner.classList.add('scale-95');
    }

    async function saveModal() {
        const items = serializeCanvasItems();
        const s = getSettings();
        // イラストを1枚以上保存したときは、現在OFFでなければONを維持（既存値を尊重）
        const printEnabled = isPrintEnabled(s);

        const saveBtn = document.getElementById('btn-front-illust-save');
        if (saveBtn) saveBtn.disabled = true;

        try {
            const res = await fetch('/api/front-illustrations', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    print_front_illustrations: printEnabled,
                    items: items,
                }),
            });
            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                alert(`保存に失敗しました: ${errData.detail || res.statusText}`);
                return;
            }
            const data = await res.json();
            if (s) {
                s.print_front_illustrations = data.print_front_illustrations;
                s.front_illustrations = data.front_illustrations || [];
            }
            syncCheckbox();
            renderPreview();
            closeModal();
        } catch (err) {
            console.error('Save front illustrations error:', err);
            alert('通信エラーにより保存に失敗しました。');
        } finally {
            if (saveBtn) saveBtn.disabled = false;
        }
    }

    // =========================================================================
    // 6. イベントバインド
    // =========================================================================
    function initEvents() {
        // プレビュー上の「イラスト印刷」チェックボックス
        const printChk = document.getElementById('chk-print-front-illustrations');
        if (printChk) {
            printChk.addEventListener('change', async () => {
                const enabled = printChk.checked;
                const s = getSettings();
                if (s) {
                    s.print_front_illustrations = enabled;
                }
                renderPreview();

                try {
                    await fetch('/api/front-illustrations/toggle', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ enabled }),
                    });
                } catch (err) {
                    console.error('Toggle front illustrations error:', err);
                }
            });
        }

        // モーダルを開くボタン
        document.getElementById('btn-open-front-illust-modal')?.addEventListener('click', openModal);
        document.getElementById('btn-front-illust-close')?.addEventListener('click', closeModal);
        document.getElementById('btn-front-illust-cancel')?.addEventListener('click', closeModal);
        document.getElementById('btn-front-illust-save')?.addEventListener('click', saveModal);

        // 宛名ガイド表示トグル
        document.getElementById('chk-front-illust-text-guide')?.addEventListener('change', refreshTextGuideOverlay);

        // ファイル選択
        const fileInput = document.getElementById('front-illust-file-input');
        document.getElementById('btn-front-illust-add')?.addEventListener('click', () => {
            if (fileInput) {
                fileInput.value = '';
                fileInput.click();
            }
        });
        fileInput?.addEventListener('change', (e) => {
            handleFilesSelected(e.target.files);
        });

        // 不透明度スライダー
        document.getElementById('front-illust-opacity')?.addEventListener('input', (e) => {
            if (isSyncingProps || !canvas) return;
            const active = canvas.getActiveObject();
            if (!active) return;
            const pct = Number(e.target.value);
            active.set('opacity', pct / 100);
            const valEl = document.getElementById('front-illust-opacity-val');
            if (valEl) valEl.textContent = `${pct}%`;
            canvas.requestRenderAll();
        });

        // 回転スライダー
        document.getElementById('front-illust-angle')?.addEventListener('input', (e) => {
            if (isSyncingProps || !canvas) return;
            const active = canvas.getActiveObject();
            if (!active) return;
            const deg = Number(e.target.value);
            active.rotate(deg);
            active.setCoords();
            const valEl = document.getElementById('front-illust-angle-val');
            if (valEl) valEl.textContent = `${deg}°`;
            canvas.requestRenderAll();
        });

        // 回転リセット
        document.getElementById('btn-front-illust-angle-reset')?.addEventListener('click', () => {
            if (!canvas) return;
            const active = canvas.getActiveObject();
            if (!active) return;
            active.rotate(0);
            active.setCoords();
            canvas.requestRenderAll();
            updatePropPanel();
        });

        // 反転（左右・上下）
        document.getElementById('btn-front-illust-flip-x')?.addEventListener('click', () => {
            if (!canvas) return;
            const active = canvas.getActiveObject();
            if (!active) return;
            active.set('flipX', !active.flipX);
            canvas.requestRenderAll();
            updatePropPanel();
        });
        document.getElementById('btn-front-illust-flip-y')?.addEventListener('click', () => {
            if (!canvas) return;
            const active = canvas.getActiveObject();
            if (!active) return;
            active.set('flipY', !active.flipY);
            canvas.requestRenderAll();
            updatePropPanel();
        });

        // 重なり順（イラスト同士）
        document.getElementById('btn-front-illust-bring-forward')?.addEventListener('click', () => {
            if (!canvas) return;
            const active = canvas.getActiveObject();
            if (!active) return;
            canvas.bringForward(active);
            canvas.requestRenderAll();
            renderModalList();
        });
        document.getElementById('btn-front-illust-send-backward')?.addEventListener('click', () => {
            if (!canvas) return;
            const active = canvas.getActiveObject();
            if (!active) return;
            canvas.sendBackwards(active);
            canvas.requestRenderAll();
            renderModalList();
        });

        // 選択中イラスト削除
        document.getElementById('btn-front-illust-delete-selected')?.addEventListener('click', () => {
            if (!canvas) return;
            const active = canvas.getActiveObject();
            if (!active) return;
            canvas.remove(active);
            canvas.discardActiveObject();
            canvas.requestRenderAll();
            updatePropPanel();
            renderModalList();
        });

        // すべて削除
        document.getElementById('btn-front-illust-clear-all')?.addEventListener('click', () => {
            if (!canvas) return;
            if (!confirm('配置済みの表面イラストをすべて削除しますか？')) return;
            canvas.clear();
            canvas.requestRenderAll();
            updatePropPanel();
            renderModalList();
        });

        // モーダル表示中の Delete / Backspace キーで選択中イラストを削除
        document.addEventListener('keydown', (e) => {
            if (!isModalOpen || !canvas) return;
            if (e.key === 'Escape') {
                closeModal();
                return;
            }
            if (e.key === 'Delete' || e.key === 'Backspace') {
                const tag = (document.activeElement && document.activeElement.tagName) || '';
                if (tag === 'INPUT' || tag === 'TEXTAREA') return;
                const active = canvas.getActiveObject();
                if (active) {
                    e.preventDefault();
                    canvas.remove(active);
                    canvas.discardActiveObject();
                    canvas.requestRenderAll();
                    updatePropPanel();
                    renderModalList();
                }
            }
        });
    }

    // グローバル公開
    window.FrontIllustrations = {
        renderPreview,
        buildPrintLayer,
        syncCheckbox,
        openModal,
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initEvents);
    } else {
        initEvents();
    }
})();
