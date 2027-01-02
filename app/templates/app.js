// Application State
let state = {
    contacts: [],
    availableYears: [],
    currentYear: null,
    selectedContactId: null,
    settings: null,
    table: null,
    currentFilePath: null
};

// ── Font Candidates ──────────────────────────────────────────
const DEFAULT_FONT_STACK = "'HG行書体', 'HGGyoshotai', 'HG正楷書体-PRO', 'EPSON 行書体Ｍ', 'EPSON 正楷書体Ｍ', 'Noto Serif JP', serif";

const FONT_CANDIDATES = [
    { value: "", label: "デフォルト（HG行書体 → EPSON 行書体Ｍ → Noto Serif）", css: DEFAULT_FONT_STACK, type: "default" },
    { value: "HG行書体", label: "HG行書体", css: "'HG行書体', 'HGGyoshotai', serif", type: "local" },
    { value: "HG正楷書体-PRO", label: "HG正楷書体-PRO", css: "'HG正楷書体-PRO', serif", type: "local" },
    { value: "EPSON 行書体Ｍ", label: "EPSON 行書体Ｍ", css: "'EPSON 行書体Ｍ', serif", type: "local" },
    { value: "EPSON 正楷書体Ｍ", label: "EPSON 正楷書体Ｍ", css: "'EPSON 正楷書体Ｍ', serif", type: "local" },
    { value: "Noto Sans JP", label: "Noto Sans Japanese", css: "'Noto Sans JP', sans-serif", type: "google" },
    { value: "Noto Serif JP", label: "Noto Serif Japanese", css: "'Noto Serif JP', serif", type: "google" },
    { value: "Shippori Mincho", label: "Shippori Mincho", css: "'Shippori Mincho', serif", type: "google" },
    { value: "Shippori Mincho B1", label: "Shippori Mincho B1", css: "'Shippori Mincho B1', serif", type: "google" },
    { value: "Klee One", label: "Klee One", css: "'Klee One', cursive", type: "google" },
    { value: "Yuji Syuku", label: "Yuji Syuku", css: "'Yuji Syuku', serif", type: "google" },
    { value: "Yuji Mai", label: "Yuji Mai", css: "'Yuji Mai', serif", type: "google" },
];

/**
 * Check whether a local font is available on the user's system.
 * Uses the Canvas measurement trick as a reliable fallback.
 */
function isFontAvailable(fontName) {
    // Try the modern API first
    try {
        if (document.fonts && document.fonts.check) {
            const result = document.fonts.check(`16px '${fontName}'`);
            // check() can be unreliable for local fonts not yet loaded,
            // so we also use the canvas fallback below.
        }
    } catch (_) { /* ignore */ }

    // Canvas measurement fallback — compare rendered width against known fallbacks
    const testStr = "旧年中はお世話になりました。ABCDEFghijklmn";
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const fallbacks = ["monospace", "sans-serif", "serif"];
    for (const fb of fallbacks) {
        ctx.font = `72px ${fb}`;
        const fallbackWidth = ctx.measureText(testStr).width;
        ctx.font = `72px '${fontName}', ${fb}`;
        const testWidth = ctx.measureText(testStr).width;
        if (testWidth !== fallbackWidth) return true;
    }
    return false;
}

/**
 * Build the font radio-button list inside #font-options-list.
 * Called once when the settings modal opens.
 */
function buildFontOptionsUI(selectedValue) {
    const container = document.getElementById("font-options-list");
    container.innerHTML = "";

    for (const font of FONT_CANDIDATES) {
        const available = font.type !== "local" || isFontAvailable(font.value);
        const isChecked = (font.value === selectedValue) || (font.value === "" && !selectedValue);

        const wrapper = document.createElement("label");
        wrapper.className = `flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer ${!available ? "opacity-40 cursor-not-allowed border-gray-800 bg-gray-950/20" :
            isChecked ? "border-miyabi bg-miyabi/10" :
                "border-gray-800 bg-gray-950/40 hover:border-gray-600"
            }`;

        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = "postcard-font";
        radio.value = font.value;
        radio.disabled = !available;
        radio.checked = isChecked;
        radio.className = "accent-miyabi w-4 h-4 shrink-0";

        // Highlight wrapper on change
        radio.addEventListener("change", () => {
            container.querySelectorAll("label").forEach(l => {
                l.classList.remove("border-miyabi", "bg-miyabi/10");
                l.classList.add("border-gray-800", "bg-gray-950/40");
            });
            wrapper.classList.remove("border-gray-800", "bg-gray-950/40");
            wrapper.classList.add("border-miyabi", "bg-miyabi/10");

            // Unstyle custom font wrapper
            const customWrapper = document.getElementById("custom-font-wrapper");
            if (customWrapper) {
                customWrapper.classList.remove("border-miyabi", "bg-miyabi/10");
                customWrapper.classList.add("border-gray-800", "bg-gray-950/40");
            }

            // Live-preview font change
            const chosen = FONT_CANDIDATES.find(f => f.value === radio.value);
            if (chosen) {
                document.documentElement.style.setProperty("--postcard-font", chosen.css);
            }
        });

        const info = document.createElement("div");
        info.className = "flex-1 min-w-0";

        const nameRow = document.createElement("div");
        nameRow.className = "flex items-center gap-2";

        const nameSpan = document.createElement("span");
        nameSpan.className = "text-xs font-bold text-white";
        nameSpan.textContent = font.label;

        nameRow.appendChild(nameSpan);

        // Badge
        if (font.type === "local") {
            const badge = document.createElement("span");
            if (available) {
                badge.className = "text-[10px] px-1.5 py-0.5 rounded bg-green-900/40 text-green-400 border border-green-800/50";
                badge.textContent = "インストール済";
            } else {
                badge.className = "text-[10px] px-1.5 py-0.5 rounded bg-red-900/30 text-red-400 border border-red-800/50";
                badge.textContent = "未インストール";
            }
            nameRow.appendChild(badge);
        } else if (font.type === "google") {
            const badge = document.createElement("span");
            badge.className = "text-[10px] px-1.5 py-0.5 rounded bg-blue-900/30 text-blue-400 border border-blue-800/50";
            badge.textContent = "Google Fonts";
            nameRow.appendChild(badge);
        }

        info.appendChild(nameRow);

        // Preview text
        const preview = document.createElement("span");
        preview.className = "block text-sm text-gray-400 mt-1 truncate";
        preview.style.fontFamily = font.css;
        preview.textContent = "旧年中はお世話になりました。";
        info.appendChild(preview);

        wrapper.appendChild(radio);
        wrapper.appendChild(info);
        container.appendChild(wrapper);
    }
}

// ── Font Weight Options ──────────────────────────────────────
const FONT_WEIGHT_CANDIDATES = [
    { label: "細め", value: 400 },
    { label: "通常", value: 500 },
    { label: "やや太め", value: 700 },
    { label: "太め", value: 900 },
];

/**
 * Build the font-weight radio-button list inside #font-weight-options.
 */
function buildFontWeightOptionsUI(selectedValue) {
    const container = document.getElementById("font-weight-options");
    if (!container) return;
    container.innerHTML = "";

    const currentWeight = selectedValue || 500;

    for (const fw of FONT_WEIGHT_CANDIDATES) {
        const isChecked = fw.value === currentWeight;

        const label = document.createElement("label");
        label.className = `flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-all ${isChecked
            ? "border-miyabi bg-miyabi/10 text-miyabi"
            : "border-gray-800 bg-gray-950/40 text-gray-400 hover:border-gray-600 hover:text-white"
            }`;

        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = "postcard-font-weight";
        radio.value = fw.value;
        radio.checked = isChecked;
        radio.className = "sr-only";

        radio.addEventListener("change", () => {
            // Update all label styles
            container.querySelectorAll("label").forEach(l => {
                l.classList.remove("border-miyabi", "bg-miyabi/10", "text-miyabi");
                l.classList.add("border-gray-800", "bg-gray-950/40", "text-gray-400");
            });
            label.classList.remove("border-gray-800", "bg-gray-950/40", "text-gray-400");
            label.classList.add("border-miyabi", "bg-miyabi/10", "text-miyabi");

            // Live-preview font weight change
            document.documentElement.style.setProperty("--postcard-font-weight", String(fw.value));
        });

        const nameSpan = document.createElement("span");
        nameSpan.textContent = fw.label;

        const weightSpan = document.createElement("span");
        weightSpan.className = "text-[10px] opacity-60 font-normal";
        weightSpan.textContent = fw.value;

        label.appendChild(radio);
        label.appendChild(nameSpan);
        label.appendChild(weightSpan);
        container.appendChild(label);
    }
}

// ── Custom Local Font Logic ──────────────────────────────────
let customFontUIInitialized = false;

function setupCustomFontUI(selectedValue) {
    const wrapper = document.getElementById("custom-font-wrapper");
    const radio = document.getElementById("radio-custom-font");
    const select = document.getElementById("custom-font-select");
    const btnLoad = document.getElementById("btn-load-local-fonts");
    const preview = document.getElementById("custom-font-preview");

    // Initialize event listeners only once
    if (!customFontUIInitialized) {
        customFontUIInitialized = true;

        btnLoad.addEventListener("click", async (e) => {
            e.preventDefault();
            try {
                if (!("queryLocalFonts" in window)) {
                    alert("お使いのブラウザはローカルフォントの読み込みに対応していません。(Chrome/Edge等の最新版をご利用ください)");
                    return;
                }
                btnLoad.textContent = "読み込み中...";
                btnLoad.disabled = true;

                const fonts = await window.queryLocalFonts();

                // Extract unique font families
                const familySet = new Set();
                for (const f of fonts) {
                    familySet.add(f.family);
                }
                const loadedCustomFonts = Array.from(familySet).sort();

                // Populate select
                const currentVal = select.value || radio.value;
                select.innerHTML = '<option value="" disabled>フォントを選択してください...</option>';
                for (const family of loadedCustomFonts) {
                    const opt = document.createElement("option");
                    opt.value = family;
                    opt.textContent = family;
                    if (currentVal === family) opt.selected = true;
                    select.appendChild(opt);
                }

                select.classList.remove("hidden");
                select.disabled = false;
                btnLoad.textContent = "再読み込み";
                btnLoad.disabled = false;
            } catch (err) {
                console.error(err);
                alert("フォントへのアクセスが拒否されたか、エラーが発生しました。");
                btnLoad.textContent = "一覧を読み込む";
                btnLoad.disabled = false;
            }
        });

        select.addEventListener("change", () => {
            radio.value = select.value;
            radio.checked = true;
            radio.dispatchEvent(new Event("change"));
            preview.classList.remove("hidden");
            preview.style.fontFamily = `"${select.value}", serif`;
        });

        radio.addEventListener("change", () => {
            const container = document.getElementById("font-options-list");
            container.querySelectorAll("label").forEach(l => {
                l.classList.remove("border-miyabi", "bg-miyabi/10");
                l.classList.add("border-gray-800", "bg-gray-950/40");
            });

            if (radio.checked) {
                wrapper.classList.remove("border-gray-800", "bg-gray-950/40");
                wrapper.classList.add("border-miyabi", "bg-miyabi/10");

                if (radio.value) {
                    document.documentElement.style.setProperty("--postcard-font", `"${radio.value}", serif`);
                }
            } else {
                wrapper.classList.add("border-gray-800", "bg-gray-950/40");
                wrapper.classList.remove("border-miyabi", "bg-miyabi/10");
            }
        });
    }

    // Set state based on selectedValue
    const isCustomSelected = selectedValue && !FONT_CANDIDATES.find(f => f.value === selectedValue);

    // Reset wrapper
    wrapper.classList.add("border-gray-800", "bg-gray-950/40");
    wrapper.classList.remove("border-miyabi", "bg-miyabi/10");

    if (isCustomSelected) {
        radio.checked = true;
        radio.value = selectedValue;
        select.classList.remove("hidden");
        // Add a temporary option so it shows the selected value even before loading
        if (select.options.length <= 1) {
            select.innerHTML = '<option value="" disabled>フォントを選択してください...</option>';
            const opt = document.createElement("option");
            opt.value = selectedValue;
            opt.textContent = selectedValue;
            opt.selected = true;
            select.appendChild(opt);
        } else {
            select.value = selectedValue;
        }
        preview.classList.remove("hidden");
        preview.style.fontFamily = `"${selectedValue}", serif`;
        wrapper.classList.remove("border-gray-800", "bg-gray-950/40");
        wrapper.classList.add("border-miyabi", "bg-miyabi/10");
    } else {
        radio.checked = false;
        radio.value = "";
    }
}

/**
 * Show a print confirmation popup modal with images/GIFs.
 * Returns a Promise that resolves to true (OK) or false (Cancel).
 * @param {object} options
 * @param {string} options.title - Modal header title
 * @param {string} options.message - Confirmation message text
 * @param {Array<{src: string, alt: string, caption?: string}>} options.media - Images/GIFs to display
 */
function showPrintConfirmModal({ title, message, notice = "", media = [], tableRows = null }) {
    return new Promise((resolve) => {
        const modal = document.getElementById("print-confirm-modal");
        const titleEl = document.getElementById("print-confirm-title");
        const messageEl = document.getElementById("print-confirm-message");
        const noticeEl = document.getElementById("print-confirm-notice");
        const mediaEl = document.getElementById("print-confirm-media");
        const tableEl = document.getElementById("print-confirm-table");
        const okBtn = document.getElementById("btn-print-confirm-ok");
        const cancelBtn = document.getElementById("btn-print-confirm-cancel");
        const closeBtn = document.getElementById("btn-print-confirm-close");

        // Set content
        titleEl.innerHTML = `<i data-lucide="printer" class="w-5 h-5 text-miyabi"></i> ${title}`;
        messageEl.textContent = message;

        // Set notice (displayed below table and above media)
        if (notice) {
            noticeEl.textContent = notice;
            noticeEl.classList.remove("hidden");
        } else {
            noticeEl.textContent = "";
            noticeEl.classList.add("hidden");
        }

        // Build table if tableRows provided
        const rangeContainer = document.getElementById("print-range-container");
        const rangeStart = document.getElementById("print-range-start");
        const rangeEnd = document.getElementById("print-range-end");

        if (tableRows && tableRows.length > 0) {
            if (rangeContainer) {
                rangeContainer.classList.remove("hidden");
                if (rangeStart) {
                    rangeStart.min = "1";
                    rangeStart.max = String(tableRows.length);
                    rangeStart.value = "1";
                }
                if (rangeEnd) {
                    rangeEnd.min = "1";
                    rangeEnd.max = String(tableRows.length);
                    rangeEnd.value = String(tableRows.length);
                }
            }

            tableEl.innerHTML = "";
            tableEl.classList.remove("hidden");

            const label = document.createElement("div");
            label.className = "text-xs text-gray-400 mb-1.5 flex items-center gap-1 cursor-pointer select-none hover:text-gray-200 transition-colors";
            label.innerHTML = `<i data-lucide="chevron-down" class="w-3.5 h-3.5 transition-transform duration-200"></i> 印刷対象一覧（${tableRows.length}件）`;
            tableEl.appendChild(label);

            const scrollWrapper = document.createElement("div");
            scrollWrapper.className = "overflow-y-auto border border-gray-700 rounded-lg";
            scrollWrapper.style.maxHeight = "180px";
            scrollWrapper.style.display = "";

            label.addEventListener("click", () => {
                const isHidden = scrollWrapper.style.display === "none";
                scrollWrapper.style.display = isHidden ? "" : "none";
                const icon = label.querySelector("i");
                if (icon) {
                    icon.setAttribute("data-lucide", isHidden ? "chevron-down" : "chevron-right");
                    if (typeof lucide !== "undefined") lucide.createIcons();
                }
            });

            const table = document.createElement("table");
            table.className = "w-full text-xs text-left";

            const thead = document.createElement("thead");
            thead.className = "bg-gray-800 text-gray-400 sticky top-0 z-10";
            thead.innerHTML = `<tr>
                <th class="px-3 py-2 font-medium w-10">No.</th>
                <th class="px-3 py-2 font-medium">宛名</th>
                <th class="px-3 py-2 font-medium">連名</th>
                <th class="px-3 py-2 font-medium">住所</th>
            </tr>`;
            table.appendChild(thead);

            const tbody = document.createElement("tbody");
            tableRows.forEach((row, idx) => {
                const tr = document.createElement("tr");
                tr.className = idx % 2 === 0 ? "bg-gray-900/60" : "bg-gray-800/30";
                const addr = [row.address1 || "", row.address2 || ""].filter(Boolean).join(" ");
                tr.innerHTML = `
                    <td class="px-3 py-1.5 text-gray-500">${idx + 1}</td>
                    <td class="px-3 py-1.5 text-gray-200">${row.name || ""}</td>
                    <td class="px-3 py-1.5 text-gray-300">${row.co_recipient || ""}</td>
                    <td class="px-3 py-1.5 text-gray-300 truncate max-w-[240px]" title="${addr}">${addr}</td>
                `;
                tbody.appendChild(tr);
            });
            table.appendChild(tbody);
            scrollWrapper.appendChild(table);
            tableEl.appendChild(scrollWrapper);
        } else {
            if (rangeContainer) {
                rangeContainer.classList.add("hidden");
            }
            tableEl.innerHTML = "";
            tableEl.classList.add("hidden");
        }

        // Build media elements
        mediaEl.innerHTML = "";
        media.forEach(item => {
            const wrapper = document.createElement("div");
            wrapper.className = "flex flex-col items-center gap-1";
            const img = document.createElement("img");
            img.src = item.src;
            img.alt = item.alt || "";
            img.className = "rounded-lg border border-gray-700 shadow-lg max-w-full cursor-zoom-in hover:opacity-90 transition-opacity";
            img.style.maxHeight = "240px";
            img.style.objectFit = "contain";
            img.addEventListener("click", () => {
                const lightbox = document.getElementById("image-lightbox");
                const lightboxImg = document.getElementById("lightbox-img");
                lightboxImg.src = item.src;
                lightboxImg.alt = item.alt || "";
                lightbox.style.display = "";
                requestAnimationFrame(() => {
                    lightbox.classList.remove("opacity-0", "pointer-events-none");
                    lightbox.classList.add("opacity-100");
                });
            });
            wrapper.appendChild(img);
            if (item.caption) {
                const cap = document.createElement("span");
                cap.className = "text-xs text-gray-400 mt-1";
                cap.textContent = item.caption;
                wrapper.appendChild(cap);
            }
            mediaEl.appendChild(wrapper);
        });

        // Re-render Lucide icons in the modal
        if (typeof lucide !== "undefined") lucide.createIcons();

        // Reset scroll position to top
        const modalBody = document.getElementById("print-confirm-body") || modal.querySelector(".overflow-y-auto");
        if (modalBody) {
            modalBody.scrollTop = 0;
        }

        // Show modal with animation
        modal.style.display = "";
        requestAnimationFrame(() => {
            modal.classList.remove("opacity-0", "pointer-events-none");
            modal.classList.add("opacity-100");
            const inner = modal.querySelector("div");
            if (inner) {
                inner.classList.remove("scale-95");
                inner.classList.add("scale-100");
            }
            if (modalBody) {
                modalBody.scrollTop = 0;
            }
        });

        function closeModal(result) {
            modal.classList.remove("opacity-100");
            modal.classList.add("opacity-0", "pointer-events-none");
            const inner = modal.querySelector("div");
            if (inner) {
                inner.classList.remove("scale-100");
                inner.classList.add("scale-95");
            }
            setTimeout(() => {
                modal.style.display = "none";
            }, 300);
            // Remove listeners
            okBtn.removeEventListener("click", onOk);
            cancelBtn.removeEventListener("click", onCancel);
            closeBtn.removeEventListener("click", onCancel);
            resolve(result);
        }

        function onOk() {
            let result = true;
            if (rangeContainer && !rangeContainer.classList.contains("hidden")) {
                const s = rangeStart && rangeStart.value ? parseInt(rangeStart.value, 10) : null;
                const e = rangeEnd && rangeEnd.value ? parseInt(rangeEnd.value, 10) : null;
                result = { confirmed: true, startNo: isNaN(s) ? null : s, endNo: isNaN(e) ? null : e };
            } else {
                result = { confirmed: true, startNo: null, endNo: null };
            }
            closeModal(result);
        }
        function onCancel() { closeModal(false); }

        okBtn.addEventListener("click", onOk);
        cancelBtn.addEventListener("click", onCancel);
        closeBtn.addEventListener("click", onCancel);
    });
}

// Lightbox close handler
document.addEventListener("click", (e) => {
    const lightbox = document.getElementById("image-lightbox");
    if (lightbox && (e.target === lightbox || e.target === document.getElementById("lightbox-img"))) {
        lightbox.classList.remove("opacity-100");
        lightbox.classList.add("opacity-0", "pointer-events-none");
        setTimeout(() => { lightbox.style.display = "none"; }, 300);
    }
});

// Formatter helper for Japanese Tate-gaki
function formatTategakiText(text) {
    if (!text) return "";
    let res = strVal(text);

    // 半角カナを全角カナに変換
    res = hankakuKanaToZenkakuKana(res);

    // Convert digits to Kanji for vertical writing
    const kanjiMap = {
        '0': '〇', '1': '一', '2': '二', '3': '三', '4': '四',
        '5': '五', '6': '六', '7': '七', '8': '八', '9': '九'
    };
    res = res.replace(/[0-9０-９]/g, s => {
        const digit = s.replace(/[０-９]/g, m => String.fromCharCode(m.charCodeAt(0) - 0xFEE0));
        return kanjiMap[digit] || s;
    });

    // Convert hyphen/minus/long-dash to "ー"
    res = res.replace(/[-－ー﹣−‐ｰ]/g, "ー");

    // Convert alphabet to Full-width
    res = res.replace(/[a-zA-Z]/g, s => String.fromCharCode(s.charCodeAt(0) + 0xFEE0));
    return res;
}

function strVal(v) {
    return v === null || v === undefined ? "" : String(v);
}

/**
 * 半角カナを全角カナに変換する関数
 * 濁点・半濁点の結合文字（例: ｶﾞ → ガ）も正しく変換する
 */
function hankakuKanaToZenkakuKana(str) {
    str = String(str); // 型安全処理
    if (!str) return str;

    // 半角カナ → 全角カナの変換マップ
    // 濁点/半濁点の結合文字（2文字）を先に置換する
    const combinedMap = {
        'ｶﾞ': 'ガ', 'ｷﾞ': 'ギ', 'ｸﾞ': 'グ', 'ｹﾞ': 'ゲ', 'ｺﾞ': 'ゴ',
        'ｻﾞ': 'ザ', 'ｼﾞ': 'ジ', 'ｽﾞ': 'ズ', 'ｾﾞ': 'ゼ', 'ｿﾞ': 'ゾ',
        'ﾀﾞ': 'ダ', 'ﾁﾞ': 'ヂ', 'ﾂﾞ': 'ヅ', 'ﾃﾞ': 'デ', 'ﾄﾞ': 'ド',
        'ﾊﾞ': 'バ', 'ﾋﾞ': 'ビ', 'ﾌﾞ': 'ブ', 'ﾍﾞ': 'ベ', 'ﾎﾞ': 'ボ',
        'ﾊﾟ': 'パ', 'ﾋﾟ': 'ピ', 'ﾌﾟ': 'プ', 'ﾍﾟ': 'ペ', 'ﾎﾟ': 'ポ',
        'ｳﾞ': 'ヴ'
    };
    const singleMap = {
        'ｱ': 'ア', 'ｲ': 'イ', 'ｳ': 'ウ', 'ｴ': 'エ', 'ｵ': 'オ',
        'ｶ': 'カ', 'ｷ': 'キ', 'ｸ': 'ク', 'ｹ': 'ケ', 'ｺ': 'コ',
        'ｻ': 'サ', 'ｼ': 'シ', 'ｽ': 'ス', 'ｾ': 'セ', 'ｿ': 'ソ',
        'ﾀ': 'タ', 'ﾁ': 'チ', 'ﾂ': 'ツ', 'ﾃ': 'テ', 'ﾄ': 'ト',
        'ﾅ': 'ナ', 'ﾆ': 'ニ', 'ﾇ': 'ヌ', 'ﾈ': 'ネ', 'ﾉ': 'ノ',
        'ﾊ': 'ハ', 'ﾋ': 'ヒ', 'ﾌ': 'フ', 'ﾍ': 'ヘ', 'ﾎ': 'ホ',
        'ﾏ': 'マ', 'ﾐ': 'ミ', 'ﾑ': 'ム', 'ﾒ': 'メ', 'ﾓ': 'モ',
        'ﾔ': 'ヤ', 'ﾕ': 'ユ', 'ﾖ': 'ヨ',
        'ﾗ': 'ラ', 'ﾘ': 'リ', 'ﾙ': 'ル', 'ﾚ': 'レ', 'ﾛ': 'ロ',
        'ﾜ': 'ワ', 'ｦ': 'ヲ', 'ﾝ': 'ン',
        'ｧ': 'ァ', 'ｨ': 'ィ', 'ｩ': 'ゥ', 'ｪ': 'ェ', 'ｫ': 'ォ',
        'ｯ': 'ッ', 'ｬ': 'ャ', 'ｭ': 'ュ', 'ｮ': 'ョ'
    };

    // 1. まず濁点/半濁点の結合文字（2文字）を置換
    for (const [hk, zk] of Object.entries(combinedMap)) {
        str = str.replaceAll(hk, zk);
    }

    // 2. 残った単独の半角カナを全角に置換
    const hkChars = Object.keys(singleMap).join('');
    const hkRegex = new RegExp(`[${hkChars}]`, 'g');
    str = str.replace(hkRegex, (char) => singleMap[char]);

    // 3. 残った半角濁点・半濁点記号があれば全角結合文字に変換（念のため）
    str = str.replace(/ﾞ/g, '゛');
    str = str.replace(/ﾟ/g, '゜');

    return str;
}

/**
 * 検索用カナ正規化関数
 * 全角ひらがな → 全角カタカナ、半角カナ → 全角カタカナ に変換する。
 * 検索ボックスに入力した全角かな/カナと、グリッド内の半角カナのフリガナ項目を
 * 同一の「全角カタカナ」形式に揃えて比較できるようにするために使用する。
 */
function hiraganaToKatakana(str) {
    str = String(str);
    if (!str) return str;
    // 全角ひらがな(ぁ〜ゖ)を全角カタカナにシフト(U+3041 -> U+30A1)
    return str.replace(/[\u3041-\u3096]/g, (ch) => {
        return String.fromCharCode(ch.charCodeAt(0) + 0x60);
    });
}

function normalizeForKanaSearch(str) {
    let s = strVal(str);
    if (!s) return "";
    // 1. 半角カナ -> 全角カタカナ（濁点/半濁点の結合文字も処理）
    s = hankakuKanaToZenkakuKana(s);
    // 2. 全角ひらがな -> 全角カタカナ
    s = hiraganaToKatakana(s);
    return s;
}

/**
 * Tabulator用のフリガナ（五十音順）ソーター関数
 * 半角カナ・全角ひらがな・全角カタカナを正規化して五十音順（あ→ん）で比較する。
 * 空白（未入力）は常に末尾に配置する。
 */
function kanaSorter(a, b, aRow, bRow, column, dir, params) {
    const normA = normalizeForKanaSearch(a);
    const normB = normalizeForKanaSearch(b);

    const alignEmptyValues = params && params.alignEmptyValues ? params.alignEmptyValues : "bottom";
    let emptyAlign = 0;

    if (!normA) {
        emptyAlign = !normB ? 0 : -1;
    } else if (!normB) {
        emptyAlign = 1;
    } else {
        return normA.localeCompare(normB, "ja");
    }

    if ((alignEmptyValues === "top" && dir === "desc") || (alignEmptyValues === "bottom" && dir === "asc")) {
        emptyAlign *= -1;
    }

    return emptyAlign;
}

/**
 * フリガナ（氏）用ソーター: 同じ氏フリガナの場合はフリガナ（名）を第2キーとして比較する
 */
function lastNameKanaSorter(a, b, aRow, bRow, column, dir, params) {
    const primary = kanaSorter(a, b, aRow, bRow, column, dir, params);
    if (primary !== 0) return primary;
    const aFirst = aRow ? aRow.getData().first_name_kana : "";
    const bFirst = bRow ? bRow.getData().first_name_kana : "";
    return kanaSorter(aFirst, bFirst, aRow, bRow, column, dir, params);
}

// ── 氏・名 / フリガナ ヘルパー ────────────────────────────────
function splitNameOrKana(val) {
    const s = strVal(val).trim();
    if (!s) return { last: "", first: "" };
    const idx = s.search(/[\s\u3000]+/);
    if (idx === -1) return { last: s, first: "" };
    const last = s.slice(0, idx).trim();
    const first = s.slice(idx).replace(/^[\s\u3000]+/, "").trim();
    return { last, first };
}

function joinNameOrKana(lastVal, firstVal) {
    return [strVal(lastVal).trim(), strVal(firstVal).trim()].filter(Boolean).join(" ");
}

function getContactFullName(contact) {
    if (!contact) return "";
    const joined = joinNameOrKana(contact.last_name, contact.first_name);
    return joined || strVal(contact.name).trim();
}

function getContactFullKana(contact) {
    if (!contact) return "";
    const joined = joinNameOrKana(contact.last_name_kana, contact.first_name_kana);
    return joined || strVal(contact.kana).trim();
}

function getContactNameParts(contact) {
    if (!contact) return { lastName: "", firstName: "" };
    const ln = strVal(contact.last_name).trim();
    const fn = strVal(contact.first_name).trim();
    if (ln || fn) return { lastName: ln, firstName: fn };
    const split = splitNameOrKana(contact.name);
    return { lastName: split.last, firstName: split.first };
}

function toFullWidthKatakana(str) {
    return hiraganaToKatakana(hankakuKanaToZenkakuKana(strVal(str)));
}

// IME入力時の読みを一時保持するマップ（キー: `${rowId}:${field}`）
const imeCapturedKanaMap = new Map();

/**
 * Tabulator用カスタムテキストエディタ（氏・名用）
 * 日本語IMEの変換前の読み（ひらがな・カタカナ）を捕捉し、
 * cellEdited 時のフリガナ自動反映に利用する。
 */
function furiganaCaptureEditor(cell, onRendered, success, cancel) {
    const cellValue = strVal(cell.getValue());
    const rowData = cell.getRow().getData();
    const captureKey = `${rowData.id}:${cell.getField()}`;

    const input = document.createElement("input");
    input.type = "text";
    input.value = cellValue;
    input.style.padding = "4px";
    input.style.width = "100%";
    input.style.height = "100%";
    input.style.boxSizing = "border-box";
    input.style.border = "none";
    input.style.background = "transparent";
    input.style.color = "inherit";
    input.style.outline = "none";

    // 全文をIME入力で組み立てた場合のみIME読みを採用する
    let fullImeCapture = cellValue.trim() === "";
    let isComposing = false;
    let currentCompKana = "";
    let capturedSegments = [];

    const KANA_ONLY_RE = /^[ぁ-ゖァ-ヶーｦ-ﾟ\s\u3000]+$/;

    input.addEventListener("compositionstart", () => {
        isComposing = true;
        currentCompKana = "";
        // 既存テキストを全選択して上書き開始した場合は新規入力とみなす
        if (input.selectionStart === 0 && input.selectionEnd === input.value.length) {
            fullImeCapture = true;
            capturedSegments = [];
        }
    });

    input.addEventListener("compositionupdate", (e) => {
        const data = strVal(e.data);
        if (data && KANA_ONLY_RE.test(data)) {
            currentCompKana = data;
        }
    });

    input.addEventListener("compositionend", (e) => {
        isComposing = false;
        const committed = strVal(e.data);
        if (currentCompKana) {
            capturedSegments.push(currentCompKana);
        } else if (committed && KANA_ONLY_RE.test(committed)) {
            capturedSegments.push(committed);
        } else if (committed) {
            // 読みを取得できない文字が確定された場合はAPIフォールバックに任せる
            fullImeCapture = false;
        }
        currentCompKana = "";
    });

    input.addEventListener("paste", () => {
        fullImeCapture = false;
        capturedSegments = [];
    });

    input.addEventListener("input", () => {
        if (!isComposing) {
            if (input.value.trim() === "") {
                fullImeCapture = true;
                capturedSegments = [];
            } else if (!KANA_ONLY_RE.test(input.value)) {
                fullImeCapture = false;
            }
        }
    });

    let finished = false;
    function commitValue() {
        if (finished) return;
        finished = true;
        const finalVal = input.value;
        if (fullImeCapture && capturedSegments.length > 0 && finalVal.trim() !== "") {
            const rawKana = capturedSegments.join("").replace(/[\s\u3000]+/g, "");
            const zenkakuKana = toFullWidthKatakana(rawKana);
            if (zenkakuKana) {
                imeCapturedKanaMap.set(captureKey, zenkakuKana);
            }
        } else {
            imeCapturedKanaMap.delete(captureKey);
        }
        success(finalVal);
    }

    input.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !isComposing && e.keyCode !== 229) {
            e.preventDefault();
            commitValue();
        } else if (e.key === "Escape") {
            if (!finished) {
                finished = true;
                imeCapturedKanaMap.delete(captureKey);
                cancel();
            }
        }
    });

    input.addEventListener("blur", () => {
        commitValue();
    });

    onRendered(() => {
        input.focus();
        input.select();
    });

    return input;
}

/**
 * バックエンド（pykakasi）を使って漢字テキストを全角カタカナのフリガナに変換する
 */
async function fetchFuriganaFromApi(text) {
    const cleaned = strVal(text).trim();
    if (!cleaned) return "";
    try {
        const res = await fetch("/api/furigana", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: cleaned })
        });
        if (!res.ok) return "";
        const data = await res.json();
        return data && data.kana ? toFullWidthKatakana(data.kana) : "";
    } catch (e) {
        console.error("フリガナ変換APIエラー:", e);
        return "";
    }
}

// Helper for robust boolean checking from Excel/Tabulator
function isTrueValue(v) {
    if (v === true || v === "○") return true;
    if (typeof v === "string") {
        const lower = v.toLowerCase().trim();
        return lower === "true" || lower === "yes" || lower === "1" || lower === "○" || lower === "checked";
    }
    return false;
}

// Convert "123-4567" or "1234567" to array of 7 digits
// 郵便番号の全角文字（数字・ハイフン/長音・全角英数記号・全角空白）を半角へ正規化
function normalizeZipCodeInput(zipStr) {
    if (zipStr == null) return "";
    let s = strVal(zipStr);
    // 全角ハイフン・長音・ダッシュ類を半角ハイフンへ
    s = s.replace(/[－ー―‐−﹣ｰ–—]/g, "-");
    // 全角英数字・記号（！〜～）を半角へ
    s = s.replace(/[！-～]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0));
    // 全角空白を半角空白へ変換し前後空白を除去
    s = s.replace(/\u3000/g, " ").trim();
    return s;
}

// 郵便番号として許可される文字（空文字、または全角/半角の数字とハイフン/長音のみ）か判定
function isValidZipCodeChars(zipStr) {
    const raw = strVal(zipStr).trim();
    if (!raw) return true;
    const normalized = normalizeZipCodeInput(raw);
    return /^[0-9-]+$/.test(normalized);
}

function getZipDigits(zipStr) {
    if (!zipStr) return Array(7).fill("");
    const clean = normalizeZipCodeInput(zipStr).replace(/[^0-9]/g, "");
    const digits = clean.split("");
    while (digits.length < 7) digits.push("");
    return digits.slice(0, 7);
}

// Determine if address1 and address2 should be merged (merged length <= 17 chars)
function shouldMergeAddress(addr1, addr2) {
    const a1 = strVal(addr1).trim();
    const a2 = strVal(addr2).trim();
    if (!a2) return false;
    return (a1.length + a2.length) <= 17;
}

// Return merged address if merge condition is met, otherwise return original address1
function getMergedOrOriginalAddress1(addr1, addr2) {
    if (shouldMergeAddress(addr1, addr2)) {
        return strVal(addr1).trim() + strVal(addr2).trim();
    }
    return strVal(addr1).trim();
}

// Initialize Application
document.addEventListener("DOMContentLoaded", async () => {
    // Disable browser back button (prevent page transition)
    history.pushState(null, null, location.href);
    window.addEventListener('popstate', (event) => {
        history.pushState(null, null, location.href);
    });

    // Render Icons
    if (typeof lucide !== "undefined") lucide.createIcons();

    // 1. Load Settings
    await loadSettings();

    // 2. Setup event listeners (including file select modal)
    setupEventListeners();

    // 3. Check if a file is loaded; if not, show file select modal
    await checkAndInitFile();

    // 4. Handle URL parameters for screenshot capture / automated views
    const urlParams = new URLSearchParams(window.location.search);
    const screenMode = urlParams.get("screen");
    const selectIdx = urlParams.get("select");

    setTimeout(() => {
        if (state.table && selectIdx !== null) {
            const rows = state.table.getRows();
            const idx = parseInt(selectIdx, 10);
            if (rows[idx]) {
                rows[idx].select();
                updatePreview(rows[idx].getData());
            }
        }

        if (screenMode === "file-modal") {
            showFileSelectModal(true);
        } else if (screenMode === "batch") {
            const btn = document.getElementById("btn-toggle-batch");
            const container = document.getElementById("batch-buttons-container");
            if (container && container.classList.contains("hidden")) {
                btn.click();
            }
        } else if (screenMode === "check") {
            const btn = document.getElementById("btn-toggle-check");
            const container = document.getElementById("check-buttons-container");
            if (container && container.classList.contains("hidden")) {
                btn.click();
            }
        } else if (screenMode === "settings") {
            const tab = urlParams.get("tab") || "sender";
            document.getElementById("btn-settings").click();
            const tabBtn = document.querySelector(`.tab-btn[data-tab="tab-${tab}"]`);
            if (tabBtn) tabBtn.click();
        } else if (screenMode === "print-confirm") {
            document.getElementById("btn-print").click();
        }
    }, 500);
});

// Check current file and load contacts, or show file select modal
async function checkAndInitFile() {
    try {
        const res = await fetch("/api/file-path");
        const data = await res.json();
        if (data.exists && data.path) {
            state.currentFilePath = data.path;
            updateFileLabel(data.path);
            const initialYear = determineInitialYear();
            await loadContacts(initialYear);
        } else {
            // No file loaded; show the file selection modal
            showFileSelectModal(true);
        }
    } catch (e) {
        console.error("Failed to check file path:", e);
        showFileSelectModal(true);
    }
}

// Show or hide the file select modal
function showFileSelectModal(show) {
    const modal = document.getElementById("file-select-modal");
    if (show) {
        modal.classList.remove("pointer-events-none", "opacity-0");
        modal.querySelector(".modal-inner").classList.remove("scale-95");
        loadRecentFiles();
    } else {
        modal.classList.add("pointer-events-none", "opacity-0");
        modal.querySelector(".modal-inner").classList.add("scale-95");
    }
}

// Fetch and render recent Excel files in the file select modal
async function loadRecentFiles() {
    const section = document.getElementById("recent-files-section");
    const listEl = document.getElementById("recent-files-list");
    if (!section || !listEl) return;

    try {
        const res = await fetch("/api/recent-files");
        if (!res.ok) {
            section.classList.add("hidden");
            return;
        }
        const data = await res.json();
        const files = Array.isArray(data.files) ? data.files : [];
        const currentFile = (data.current_file || state.currentFilePath || "").toLowerCase();

        listEl.innerHTML = "";
        if (files.length === 0) {
            section.classList.add("hidden");
            return;
        }

        files.forEach((item) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.title = item.path;
            btn.className = "w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-xl bg-gray-950/70 hover:bg-gray-800/80 border border-gray-800 hover:border-green-700/60 transition-all group cursor-pointer";

            const iconWrap = document.createElement("div");
            iconWrap.className = "p-1.5 rounded-lg bg-green-950/60 border border-green-900/50 text-green-400 shrink-0";
            iconWrap.innerHTML = '<i data-lucide="file-spreadsheet" class="w-4 h-4"></i>';

            const textWrap = document.createElement("div");
            textWrap.className = "min-w-0 flex-1";

            const nameRow = document.createElement("div");
            nameRow.className = "flex items-center gap-2";

            const nameEl = document.createElement("span");
            nameEl.className = "text-xs font-bold text-gray-100 group-hover:text-white truncate";
            nameEl.textContent = item.name;
            nameRow.appendChild(nameEl);

            if (currentFile && item.path.toLowerCase() === currentFile) {
                const badge = document.createElement("span");
                badge.className = "px-1.5 py-0.5 text-[10px] font-semibold rounded bg-green-900/60 text-green-300 border border-green-700/50 shrink-0";
                badge.textContent = "開いています";
                nameRow.appendChild(badge);
            }

            const pathEl = document.createElement("div");
            pathEl.className = "text-[11px] text-gray-500 truncate mt-0.5";
            pathEl.textContent = item.path;

            textWrap.appendChild(nameRow);
            textWrap.appendChild(pathEl);

            btn.appendChild(iconWrap);
            btn.appendChild(textWrap);

            btn.addEventListener("click", () => openRecentFile(item.path, btn));
            listEl.appendChild(btn);
        });

        section.classList.remove("hidden");
        if (typeof lucide !== "undefined") lucide.createIcons();
    } catch (e) {
        console.error("Failed to load recent files:", e);
        section.classList.add("hidden");
    }
}

async function openRecentFile(filePath, btnEl) {
    if (!filePath) return;
    if (btnEl) btnEl.disabled = true;
    try {
        const res = await fetch("/api/set-file", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ path: filePath }),
        });
        const data = await res.json();
        if (data.success && data.path) {
            state.currentFilePath = data.path;
            updateFileLabel(data.path);
            showFileSelectModal(false);
            const year = state.currentYear || determineInitialYear();
            await loadContacts(year);
        } else {
            alert(data.error || "ファイルが見つかりませんでした。");
            await loadRecentFiles();
        }
    } catch (e) {
        console.error("Failed to open recent file:", e);
        alert("ファイルの読み込みに失敗しました: " + e.message);
    } finally {
        if (btnEl) btnEl.disabled = false;
    }
}

// Call server to open native file dialog
async function selectFileViaDialog() {
    const btn = document.getElementById("btn-modal-select-file");
    const origText = btn.innerHTML;
    btn.innerHTML = '<span class="animate-pulse">選択中...</span>';
    btn.disabled = true;
    try {
        const res = await fetch("/api/select-file", { method: "POST" });
        const data = await res.json();
        if (data.success && data.path) {
            state.currentFilePath = data.path;
            updateFileLabel(data.path);
            showFileSelectModal(false);
            const year = state.currentYear || determineInitialYear();
            await loadContacts(year);
        } else {
            alert("ファイルが選択されませんでした。");
        }
    } catch (e) {
        console.error("File select error:", e);
        alert("ファイル選択に失敗しました: " + e.message);
    } finally {
        btn.innerHTML = origText;
        btn.disabled = false;
        if (typeof lucide !== "undefined") lucide.createIcons();
    }
}

// Call server to open native file save dialog and copy template
async function exportTemplateFile() {
    try {
        const btns = [document.getElementById("btn-modal-export-template")];
        btns.forEach(btn => {
            if (btn) {
                btn.dataset.origText = btn.innerHTML;
                btn.innerHTML = '<span class="animate-pulse">保存中...</span>';
                btn.disabled = true;
            }
        });

        const res = await fetch("/api/export-template", { method: "POST" });
        const data = await res.json();

        if (data.success && data.path) {
            alert("新規住所録ファイルを作成しました。\n" + data.path);
            state.currentFilePath = data.path;
            updateFileLabel(data.path);
            showFileSelectModal(false);
            const year = state.currentYear || determineInitialYear();
            await loadContacts(year);
        } else if (data.error) {
            alert("保存に失敗しました: " + data.error);
        }
    } catch (e) {
        console.error("Export template error:", e);
        alert("エラーが発生しました: " + e.message);
    } finally {
        const btns = [document.getElementById("btn-modal-export-template")];
        btns.forEach(btn => {
            if (btn && btn.dataset.origText) {
                btn.innerHTML = btn.dataset.origText;
                btn.disabled = false;
            }
        });
        if (typeof lucide !== "undefined") lucide.createIcons();
    }
}

// 新規住所録を作成してCSVインポートを開始する処理
async function handleCreateAddressBookAndImportCsv() {
    const btn = document.getElementById("btn-modal-create-and-import-csv");
    const origHtml = btn ? btn.innerHTML : "";
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `<i data-lucide="loader-2" class="w-3.5 h-3.5 animate-spin"></i> 作成先を指定中...`;
        if (typeof lucide !== "undefined") lucide.createIcons();
    }

    try {
        // 1. 新規住所録Excelファイルの配置場所を指定＆初期ファイル作成
        const resCreate = await fetch("/api/create-address-book", { method: "POST" });
        const dataCreate = await resCreate.json();

        if (dataCreate.cancelled) {
            // 保存先ダイアログがキャンセルされた場合は何もしない
            return;
        }

        if (!dataCreate.success || !dataCreate.path) {
            alert("住所録の新規作成に失敗しました: " + (dataCreate.error || "Unknown error"));
            return;
        }

        // 新規作成されたファイルを現在の住所録として読み込み
        state.currentFilePath = dataCreate.path;
        updateFileLabel(dataCreate.path);
        showFileSelectModal(false);

        const year = state.currentYear || determineInitialYear();
        await loadContacts(year);

        // 2. その後、「CSVインポート」同様にCSVファイルを指定するダイアログを表示
        await new Promise(r => setTimeout(r, 100));
        if (typeof window.startCsvImportFlow === "function") {
            await window.startCsvImportFlow();
        }
    } catch (e) {
        console.error("Create and import CSV error:", e);
        alert("エラーが発生しました: " + e.message);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = origHtml;
            if (typeof lucide !== "undefined") lucide.createIcons();
        }
    }
}

// Update the file name label in the header
function updateFileLabel(filePath) {
    const label = document.getElementById("current-file-label");
    if (!label) return;
    if (filePath) {
        const basename = filePath.replace(/\\/g, "/").split("/").pop();
        label.textContent = basename;
        label.title = filePath;
    } else {
        label.textContent = "(未選択)";
        label.title = "";
    }
}

// Determine Year based on current local time
function determineInitialYear() {
    const now = new Date();
    const month = now.getMonth() + 1; // 1-indexed
    const year = now.getFullYear();
    // Rule: Feb of Year to Jan of Year+1 is designated as Year+1 (for the upcoming New Year)
    if (month >= 2) {
        return year + 1;
    } else {
        return year;
    }
}

// Fetch Settings from API
async function loadSettings() {
    try {
        const res = await fetch("/api/settings");
        state.settings = await res.json();
        populateSettingsForm();
        applySettingsToPreviewStyles();
    } catch (e) {
        console.error("Failed to load settings:", e);
    }
}

// Fetch Contacts for a specific year
async function loadContacts(year) {
    state.currentYear = parseInt(year);
    try {
        const res = await fetch(`/api/contacts?year=${year}`);
        const data = await res.json();

        // 旧形式（氏名・フリガナのみ）のデータが返った場合も、氏・名・フリガナ（氏）・フリガナ（名）へ自動補完
        state.contacts = (data.contacts || []).map((c) => {
            const contact = { ...c };
            const ln = strVal(contact.last_name).trim();
            const fn = strVal(contact.first_name).trim();
            if (!ln && !fn && strVal(contact.name).trim()) {
                const sp = splitNameOrKana(contact.name);
                contact.last_name = sp.last;
                contact.first_name = sp.first;
            } else {
                contact.last_name = ln;
                contact.first_name = fn;
            }

            const lk = strVal(contact.last_name_kana).trim();
            const fk = strVal(contact.first_name_kana).trim();
            if (!lk && !fk && strVal(contact.kana).trim()) {
                const sp = splitNameOrKana(contact.kana);
                contact.last_name_kana = sp.last;
                contact.first_name_kana = sp.first;
            } else {
                contact.last_name_kana = lk;
                contact.first_name_kana = fk;
            }

            contact.name = joinNameOrKana(contact.last_name, contact.first_name) || strVal(contact.name).trim();
            contact.kana = joinNameOrKana(contact.last_name_kana, contact.first_name_kana) || strVal(contact.kana).trim();
            return contact;
        });
        state.availableYears = data.available_years;

        // Update Year Select Pulldown
        populateYearSelector();

        // Render or Update Table
        renderTable();

        // Update Statistics
        updateStats();

        // Auto-select first contact if available
        if (!state.contacts || state.contacts.length === 0) {
            clearPreview();
        }
    } catch (e) {
        console.error("Failed to load contacts:", e);
        alert("住所録の読み込みに失敗しました。: " + e.message);
    }
}

// Populate Year Selector Dropdown
function populateYearSelector() {
    const selector = document.getElementById("year-select");
    selector.innerHTML = "";

    // Sort years descending
    const sortedYears = [...state.availableYears].sort((a, b) => b - a);

    sortedYears.forEach(y => {
        const opt = document.createElement("option");
        opt.value = y;
        opt.textContent = `${y}年用`;
        if (y === state.currentYear) {
            opt.selected = true;
        }
        selector.appendChild(opt);
    });
}

// Populate Settings UI from state
function populateSettingsForm() {
    const s = state.settings;
    if (!s) return;

    // Sender
    document.getElementById("chk-print-sender").checked = s.sender.print_sender;
    document.getElementById("sender-zip").value = s.sender.zip_code;
    document.getElementById("sender-name").value = s.sender.name;
    document.getElementById("sender-joint-names").value = s.sender.joint_names || "";
    document.getElementById("sender-address1").value = s.sender.address1;
    document.getElementById("sender-address2").value = s.sender.address2;

    // Recipient Zip Position
    document.getElementById("range-rec-top").value = s.recipient_zip.top;
    document.getElementById("range-rec-left").value = s.recipient_zip.left;
    document.getElementById("range-rec-font").value = s.recipient_zip.font_size;
    document.getElementById("range-rec-pitch").value = s.recipient_zip.letter_spacing;

    // Sender Zip Position
    document.getElementById("range-send-top").value = s.sender_zip.top;
    document.getElementById("range-send-left").value = s.sender_zip.left;
    document.getElementById("range-send-font").value = s.sender_zip.font_size;
    document.getElementById("range-send-pitch").value = s.sender_zip.letter_spacing;

    // Page Offset
    document.getElementById("range-off-top").value = s.page_offset.top;
    document.getElementById("range-off-left").value = s.page_offset.left;

    // Font
    buildFontOptionsUI(s.postcard_font || "");
    setupCustomFontUI(s.postcard_font || "");

    // Font Weight
    buildFontWeightOptionsUI(s.postcard_font_weight || 500);

    // Update value displays
    updateSettingsValueLabels();
}

// Sync Labels under sliders
function updateSettingsValueLabels() {
    document.getElementById("val-rec-top").textContent = `${document.getElementById("range-rec-top").value}mm`;
    document.getElementById("val-rec-left").textContent = `${document.getElementById("range-rec-left").value}mm`;
    document.getElementById("val-rec-font").textContent = `${document.getElementById("range-rec-font").value}px`;
    document.getElementById("val-rec-pitch").textContent = `${document.getElementById("range-rec-pitch").value}mm`;

    document.getElementById("val-send-top").textContent = `${document.getElementById("range-send-top").value}mm`;
    document.getElementById("val-send-left").textContent = `${document.getElementById("range-send-left").value}mm`;
    document.getElementById("val-send-font").textContent = `${document.getElementById("range-send-font").value}px`;
    document.getElementById("val-send-pitch").textContent = `${document.getElementById("range-send-pitch").value}mm`;

    document.getElementById("val-off-top").textContent = `${document.getElementById("range-off-top").value}mm`;
    document.getElementById("val-off-left").textContent = `${document.getElementById("range-off-left").value}mm`;
}

// Read Form Values into Settings State
function getSettingsFromForm() {
    return {
        ...state.settings,
        sender: {
            zip_code: document.getElementById("sender-zip").value,
            address1: document.getElementById("sender-address1").value,
            address2: document.getElementById("sender-address2").value,
            name: document.getElementById("sender-name").value,
            joint_names: document.getElementById("sender-joint-names").value,
            print_sender: document.getElementById("chk-print-sender").checked
        },
        recipient_zip: {
            top: parseFloat(document.getElementById("range-rec-top").value),
            left: parseFloat(document.getElementById("range-rec-left").value),
            font_size: parseFloat(document.getElementById("range-rec-font").value),
            letter_spacing: parseFloat(document.getElementById("range-rec-pitch").value)
        },
        sender_zip: {
            top: parseFloat(document.getElementById("range-send-top").value),
            left: parseFloat(document.getElementById("range-send-left").value),
            font_size: parseFloat(document.getElementById("range-send-font").value),
            letter_spacing: parseFloat(document.getElementById("range-send-pitch").value)
        },
        page_offset: {
            top: parseFloat(document.getElementById("range-off-top").value),
            left: parseFloat(document.getElementById("range-off-left").value)
        },
        postcard_font: (document.querySelector('input[name="postcard-font"]:checked') || {}).value || "",
        postcard_font_weight: parseInt((document.querySelector('input[name="postcard-font-weight"]:checked') || {}).value || "500", 10)
    };
}

// Apply settings positioning directly to the HTML preview container
function applySettingsToPreviewStyles() {
    const s = state.settings;
    if (!s) return;

    // Apply postcard font CSS variable
    const fontEntry = FONT_CANDIDATES.find(f => f.value === (s.postcard_font || ""));
    const fontCss = fontEntry ? fontEntry.css : (s.postcard_font ? `"${s.postcard_font}", serif` : DEFAULT_FONT_STACK);
    document.documentElement.style.setProperty("--postcard-font", fontCss);

    // Apply postcard font weight CSS variable
    document.documentElement.style.setProperty("--postcard-font-weight", String(s.postcard_font_weight || 500));

    // Recipient Zip Positions
    const recZip = document.getElementById("preview-recipient-zip");
    recZip.style.top = `${s.recipient_zip.top}mm`;
    recZip.style.left = `${s.recipient_zip.left}mm`;
    recZip.style.fontSize = `${s.recipient_zip.font_size}px`;

    // Sender Container Position
    const sendContainer = document.getElementById("preview-sender-container");
    if (s.sender.print_sender) {
        // Cover the whole postcard area so child absolute positions are relative to it
        sendContainer.style.display = "block";
        sendContainer.style.left = "0mm";
        sendContainer.style.top = "0mm";
        sendContainer.style.width = "100mm";
        sendContainer.style.height = "148mm";

        // Sender Address (top) - placed on the left side
        const sendAddr = document.getElementById("preview-sender-address");
        if (sendAddr) {
            sendAddr.style.position = "absolute";
            sendAddr.style.left = "18mm";
            sendAddr.style.top = "58mm";
            sendAddr.style.gap = "1.5mm";
        }

        // Sender Name (middle) - placed on the left side, aligned to the bottom (above zip code)
        const sendName = document.getElementById("preview-sender-name");
        if (sendName) {
            sendName.style.position = "absolute";
            sendName.style.left = "10mm";
            sendName.style.top = "";
            sendName.style.bottom = "34mm";
        }

        // Sender Joint Names - placed to the left of the sender name
        const sendJoint = document.getElementById("preview-sender-joint-names");
        if (sendJoint) {
            sendJoint.style.position = "absolute";
            sendJoint.style.left = "5mm";
            sendJoint.style.top = "";
            sendJoint.style.bottom = "34mm";
            sendJoint.style.display = (s.sender.joint_names || "").trim() ? "" : "none";
        }

        // Sender Zip (bottom) - aligned with the zip box mockup
        const sendZip = document.getElementById("preview-sender-zip");
        sendZip.style.position = "absolute";
        sendZip.style.left = `${s.sender_zip.left}mm`;
        sendZip.style.top = `${s.sender_zip.top}mm`;
        sendZip.style.fontSize = `${s.sender_zip.font_size}px`;
        sendZip.style.marginTop = "0mm";
    } else {
        sendContainer.style.display = "none";
    }

    // Offset values
    const previewContainer = document.getElementById("postcard-preview-container");
    previewContainer.style.paddingTop = `${s.page_offset.top}mm`;
    previewContainer.style.paddingLeft = `${s.page_offset.left}mm`;

    // Front Illustrations (always behind all text)
    if (window.FrontIllustrations) {
        window.FrontIllustrations.syncCheckbox();
        window.FrontIllustrations.renderPreview();
    }

    // Grid column lock checkbox sync
    syncGridColumnLockUI();

    // Redraw the digits inside the zip containers to match spacing
    const selectedRow = state.table ? state.table.getSelectedRows()[0] : null;
    if (selectedRow) {
        updatePreview(selectedRow.getData());
    }
}

// Helper function to apply filters - defined once at global scope
// 50音の行と含まれるカタカナ文字のマッピング（全角・半角両対応）
const KANA_ROW_MAP = {
    "ア": "アイウエオヴァィゥェォｱｲｳｴｵｧｨｩｪｫ",
    "カ": "カキクケコガギグゲゴｶｷｸｹｺｶﾞｷﾞｸﾞｹﾞｺﾞ",
    "サ": "サシスセソザジズゼゾｻｼｽｾｿｻﾞｼﾞｽﾞｾﾞｿﾞ",
    "タ": "タチツテトダヂヅデドﾀﾁﾂﾃﾄﾀﾞﾁﾞﾂﾞﾃﾞﾄﾞ",
    "ナ": "ナニヌネノﾅﾆﾇﾈﾉ",
    "ハ": "ハヒフヘホバビブベボパピプペポﾊﾋﾌﾍﾎﾊﾞﾋﾞﾌﾞﾍﾞﾎﾞﾊﾟﾋﾟﾌﾟﾍﾟﾎﾟ",
    "マ": "マミムメモﾏﾐﾑﾒﾓ",
    "ヤ": "ヤユヨｬｭｮ",
    "ラ": "ラリルレロﾗﾘﾙﾚﾛ",
    "ワ": "ワヲンｦﾝ"
};

// フリガナ先頭文字が指定された行に属するかチェック
function isKanaRowMatch(kana, rowKey) {
    if (!kana || !rowKey) return true; // フィルタ未指定の場合は全件表示
    const firstChar = String(kana).charAt(0);
    const chars = KANA_ROW_MAP[rowKey];
    if (!chars) return true;
    return chars.includes(firstChar);
}

function applyFilters() {
    if (!state.table) return;

    const query = document.getElementById("search-input").value.toLowerCase().trim();
    const targetFilter = document.getElementById("filter-print-target").value;
    const sendStatusFilter = document.getElementById("filter-send-status").value;
    const receiveStatusFilter = document.getElementById("filter-receive-status").value;
    const kanaFilter = document.getElementById("filter-kana").value;
    const recommendedAddrFilter = document.getElementById("filter-recommended-address").value;
    const stopSendingFilter = document.getElementById("filter-stop-sending").value;

    state.table.setFilter((data) => {
        // 1. Text Search
        if (query) {
            // かな/カナ検索用に、入力とフリガナ項目を「全角カタカナ」に正規化して比較する。
            // query は applyFilters 先頭で toLowerCase() + trim() 済み。
            const normQuery = normalizeForKanaSearch(query);
            const fullName = getContactFullName(data).toLowerCase();
            const compactName = fullName.replace(/[\s\u3000]+/g, "");
            const compactQuery = query.replace(/[\s\u3000]+/g, "");
            const nameMatch = fullName.includes(query) || (compactQuery ? compactName.includes(compactQuery) : false);
            const fullKana = normalizeForKanaSearch(getContactFullKana(data));
            const compactKana = fullKana.replace(/[\s\u3000]+/g, "");
            const compactNormQuery = normQuery.replace(/[\s\u3000]+/g, "");
            const kanaMatch = normQuery ? (fullKana.includes(normQuery) || (compactNormQuery ? compactKana.includes(compactNormQuery) : false)) : false;
            const addr1Match = strVal(data.address1).toLowerCase().includes(query);
            const addr2Match = strVal(data.address2).toLowerCase().includes(query);
            const phoneMatch = strVal(data.phone).toLowerCase().includes(query);
            const notesMatch = strVal(data.notes).toLowerCase().includes(query) || (normQuery ? normalizeForKanaSearch(data.notes).includes(normQuery) : false);
            if (!(nameMatch || kanaMatch || addr1Match || addr2Match || phoneMatch || notesMatch)) return false;
        }

        // 2. Kana Filter (AND condition)
        if (kanaFilter && !isKanaRowMatch(getContactFullKana(data), kanaFilter)) return false;

        // 3. Column: 印刷指定 (AND condition)
        if (targetFilter !== "") {
            const isTarget = isTrueValue(data.print_target);
            const isPending = data.print_target === "保留中";
            if (targetFilter === "true" && !isTarget) return false;
            if (targetFilter === "pending" && !isPending) return false;
            if (targetFilter === "false" && (isTarget || isPending)) return false;
        }

        // 4. Column: 送付状況 (AND condition)
        if (sendStatusFilter !== "") {
            if (data.send_status !== sendStatusFilter) return false;
        }

        // 5. Column: 受取状況 (AND condition)
        if (receiveStatusFilter !== "") {
            if (data.receive_status !== receiveStatusFilter) return false;
        }

        // 6. Column: 推奨住所 (AND condition)
        if (recommendedAddrFilter === "exists") {
            if (!data.recommended_address) return false;
        }

        // 7. Column: 送付停止 (AND condition)
        if (stopSendingFilter !== "") {
            if (stopSendingFilter === "stopped" && data.stop_sending !== "停止") return false;
            if (stopSendingFilter === "not_stopped" && data.stop_sending === "停止") return false;
        }

        return true;
    });

    // Recalculate stats when filters change
    updateStats();
}

const GRID_FROZEN_FIELDS = new Set(["last_name", "first_name"]);

function isGridColumnsLocked() {
    if (state.settings && typeof state.settings.grid_columns_locked === "boolean") {
        return state.settings.grid_columns_locked;
    }
    const chk = document.getElementById("chk-lock-grid-columns");
    return chk ? chk.checked : true;
}

function syncGridColumnLockUI() {
    const locked = isGridColumnsLocked();
    const chk = document.getElementById("chk-lock-grid-columns");
    if (chk) {
        chk.checked = locked;
    }
    const tableEl = document.getElementById("contacts-table");
    if (tableEl) {
        tableEl.classList.toggle("columns-movable", !locked);
    }
}

function applySavedGridColumnOrder(movableCols) {
    const savedOrder = state.settings && Array.isArray(state.settings.grid_column_order)
        ? state.settings.grid_column_order
        : [];
    if (savedOrder.length === 0) return movableCols;

    const colMap = new Map();
    movableCols.forEach(col => {
        if (col.field) colMap.set(col.field, col);
    });

    const ordered = [];
    const used = new Set();
    savedOrder.forEach(field => {
        if (colMap.has(field) && !used.has(field)) {
            ordered.push(colMap.get(field));
            used.add(field);
        }
    });
    movableCols.forEach(col => {
        if (!col.field || !used.has(col.field)) {
            ordered.push(col);
        }
    });
    return ordered;
}

async function saveGridLayoutToServer(payload) {
    try {
        const res = await fetch("/api/grid-layout", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        if (res.ok) {
            const data = await res.json();
            if (state.settings) {
                state.settings.grid_columns_locked = data.grid_columns_locked;
                state.settings.grid_column_order = data.grid_column_order;
            }
        }
    } catch (e) {
        console.error("Failed to save grid layout:", e);
    }
}

// Render Tabulator Table
function renderTable(options = {}) {
    // Destroy previous table if it exists
    if (state.table) {
        state.table.destroy();
    }

    const locked = isGridColumnsLocked();
    syncGridColumnLockUI();

    const fixedColumns = [
        { formatter: "rownum", width: 40, hozAlign: "center", headerSort: false, frozen: true },
        { title: "氏", field: "last_name", width: 85, editor: furiganaCaptureEditor, frozen: true },
        { title: "名", field: "first_name", width: 85, editor: furiganaCaptureEditor, frozen: true }
    ];

    const movableColumns = [
            { 
                title: "フリガナ（氏）", 
                field: "last_name_kana", 
                width: 110, 
                editor: "input",
                sorter: lastNameKanaSorter,
                sorterParams: { alignEmptyValues: "bottom" }
            },
            { 
                title: "フリガナ（名）", 
                field: "first_name_kana", 
                width: 110, 
                editor: "input",
                sorter: kanaSorter,
                sorterParams: { alignEmptyValues: "bottom" }
            },
            { title: "連名", field: "co_recipient", width: 80, editor: "input" },
            { title: "敬称", field: "honorific", width: 60, editor: "input" },
            {
                title: "郵便番号",
                field: "zip_code",
                width: 100,
                editor: "input",
                formatter: function(cell) {
                    const el = cell.getElement();
                    const raw = strVal(cell.getValue());
                    const invalid = !isValidZipCodeChars(raw);
                    if (el) {
                        el.classList.toggle("zip-cell-invalid", invalid);
                        el.title = invalid ? "郵便番号は数字とハイフン（-）のみ入力してください" : "";
                    }
                    return raw
                        .replace(/&/g, "&amp;")
                        .replace(/</g, "&lt;")
                        .replace(/>/g, "&gt;");
                }
            },
            { title: "住所1", field: "address1", width: 200, editor: "input" },
            { title: "住所2", field: "address2", width: 120, editor: "input" },
            { 
                title: "印刷指定", field: "print_target", width: 100, hozAlign: "center", cssClass: "cursor-pointer",
                formatter: function(cell) {
                    var val = cell.getValue();
                    if (val === true || val === "○" || val === "✓") {
                        return '<span class="text-green-600 font-bold">印刷する</span>';
                    } else if (val === "保留中") {
                        return '<span class="status-pending font-bold text-sky-400">保留中</span>';
                    }
                    return "";
                },
                cellClick: function(e, cell) {
                    var val = cell.getValue();
                    var newVal;
                    if (val === true || val === "○" || val === "✓") {
                        newVal = "保留中";
                    } else if (val === "保留中") {
                        newVal = "";
                    } else {
                        newVal = "○";
                    }
                    cell.setValue(newVal);
                    
                    if (typeof applyFilters === 'function') applyFilters();
                    if (typeof updateStats === 'function') updateStats();
                    
                    var updatedRowData = cell.getRow().getData();
                    if (updatedRowData.id === state.selectedContactId && typeof updatePreview === 'function') {
                        updatePreview(updatedRowData);
                    }
                }
            },
            { title: "送付状況", field: "send_status", width: 100, hozAlign: "center", editor: "list", editorParams: { values: { "": "(空)", "送": "送", "喪送": "喪送" } } },
            { title: "受取状況", field: "receive_status", width: 100, hozAlign: "center", editor: "list", editorParams: { values: { "": "(空)", "喪受": "喪受", "受": "受" } } },
            { title: "送付停止", field: "stop_sending", width: 100, hozAlign: "center", editor: "list", editorParams: { values: { "": "(空)", "停止": "停止" } } },
            { title: "履歴 (過去)", field: "history", width: 180, editor: false, cssClass: "text-gray-500 bg-gray-950/20" },
            {
                title: "推奨住所", field: "recommended_address", width: 220, editor: false, cssClass: "recommended-addr-col",
                formatter: function (cell) {
                    const val = cell.getValue();
                    if (!val) return "";
                    return `<span class="text-amber-400 font-medium">${val}</span>`;
                }
            },
            { title: "電話番号", field: "phone", width: 110, editor: "input" },
            { title: "備考", field: "notes", width: 150, editor: "input" }
    ];

    const initialSort = (Array.isArray(options.initialSort) && options.initialSort.length > 0)
        ? options.initialSort
        : [{ column: "last_name_kana", dir: "asc" }];

    state.table = new Tabulator("#contacts-table", {
        data: state.contacts,
        layout: "fitDataStretch",
        height: "100%",
        reactiveData: false,
        selectableRows: 1, // Only select one row at a time
        movableColumns: !locked,
        initialSort: initialSort,
        columns: [
            ...fixedColumns,
            ...applySavedGridColumnOrder(movableColumns)
        ]
    });

    // 列ドラッグ＆ドロップによる並び替え完了時に順序をconfigへ保存
    state.table.on("columnMoved", (column, columns) => {
        const newOrder = columns
            .map(c => c.getField())
            .filter(f => f && !GRID_FROZEN_FIELDS.has(f));
        if (state.settings) {
            state.settings.grid_column_order = newOrder;
        }
        saveGridLayoutToServer({ grid_column_order: newOrder });
    });

    // セル編集イベント（Tabulator v5.x では .on() 方式で登録する必要がある）
    state.table.on("cellEdited", (cell) => {
        const field = cell.getField();
        const row = cell.getRow();
        const data = row.getData();

        // 氏・名またはフリガナ（氏）・フリガナ（名）が編集された場合、結合フィールドを同期する
        if (field === "last_name" || field === "first_name") {
            data.name = joinNameOrKana(data.last_name, data.first_name);

            // フリガナが空欄のときだけ、入力内容から全角カタカナを自動反映（IME優先＋pykakasiフォールバック）
            const targetKanaField = field === "last_name" ? "last_name_kana" : "first_name_kana";
            const captureKey = `${data.id}:${field}`;
            const imeKana = imeCapturedKanaMap.get(captureKey);
            imeCapturedKanaMap.delete(captureKey);

            const editedVal = strVal(cell.getValue()).trim();
            const currentKana = strVal(data[targetKanaField]).trim();

            if (editedVal && !currentKana) {
                const KANA_ONLY_RE = /^[ぁ-ゖァ-ヶーｦ-ﾟ]+$/;
                const applyAutoKana = (kanaVal) => {
                    const normalized = toFullWidthKatakana(kanaVal).replace(/[\s\u3000]+/g, "").trim();
                    if (!normalized) return;
                    const latestData = row.getData();
                    // 非同期完了時にフリガナがまだ空欄かつ氏・名が変更されていない場合のみ反映
                    if (!strVal(latestData[targetKanaField]).trim() && strVal(latestData[field]).trim() === editedVal) {
                        const kanaCell = row.getCell(targetKanaField);
                        if (kanaCell) {
                            kanaCell.setValue(normalized);
                        }
                    }
                };

                if (imeKana) {
                    applyAutoKana(imeKana);
                } else if (KANA_ONLY_RE.test(editedVal)) {
                    applyAutoKana(editedVal);
                } else {
                    setTimeout(async () => {
                        const apiKana = await fetchFuriganaFromApi(editedVal);
                        if (apiKana) {
                            applyAutoKana(apiKana);
                        }
                    }, 0);
                }
            }
        } else if (field === "last_name_kana" || field === "first_name_kana") {
            data.kana = joinNameOrKana(data.last_name_kana, data.first_name_kana);
        }

        // 郵便番号が編集された場合：全角→半角正規化＆住所1が空の場合に自動補完
        if (field === "zip_code") {
            const rawVal = strVal(cell.getValue());
            const normalizedVal = normalizeZipCodeInput(rawVal);
            if (normalizedVal !== rawVal) {
                cell.setValue(normalizedVal);
            }

            if (isValidZipCodeChars(normalizedVal) && (!data.address1 || data.address1.trim() === "")) {
                const rawZip = normalizedVal.replace(/[^0-9]/g, "");

                if (rawZip.length === 7 && navigator.onLine !== false) {
                    // 非同期処理をTabulatorのコールバック外で実行する
                    setTimeout(async () => {
                        try {
                            const results = await fetchZipcloud(rawZip);
                            if (results && results.length > 0) {
                                const bestResult = results[0];
                                const addr3 = (bestResult.address3 && bestResult.address3 !== "以下に掲載がない場合") ? bestResult.address3 : "";
                                const recommendedAddr = bestResult.address1 + bestResult.address2 + addr3;
                                if (recommendedAddr) {
                                    const addr1Cell = row.getCell("address1");
                                    if (addr1Cell) {
                                        addr1Cell.setValue(recommendedAddr);
                                    }
                                }
                            }
                        } catch (e) {
                            console.error("郵便番号→住所 自動補完エラー:", e);
                        }
                    }, 0);
                }
            }
        }

        // Re-apply filters immediately if a checked value changed
        if (["print_target", "send_status", "receive_status"].includes(field)) {
            applyFilters();
        }

        // Update stats when checks or status change
        updateStats();

        // If the edited cell is related to the currently selected contact, update preview
        const updatedRowData = row.getData();
        if (updatedRowData.id === state.selectedContactId) {
            updatePreview(updatedRowData);
        }
    });

    // Handle row selection to update preview
    state.table.on("rowSelected", (row) => {
        const data = row.getData();
        state.selectedContactId = data.id;
        updatePreview(data);
    });

    state.table.on("rowDeselected", (row) => {
        if (state.table.getSelectedRows().length === 0) {
            state.selectedContactId = null;
            clearPreview();
        }
    });

    // Prevent deselection on click and ensure single selection
    state.table.on("rowClick", (e, row) => {
        if (!row.isSelected()) {
            state.table.deselectRow();
            row.select();
        }
    });

    // Recalculate stats whenever data changes (edit, add, delete, etc.)
    state.table.on("dataChanged", () => {
        updateStats();
    });

    state.table.on("dataFiltered", () => {
        updateStats();
    });

    // Apply existing filters from UI after table is fully built to avoid "Table Not Initialized" warning
    state.table.on("tableBuilt", () => {
        applyFilters();

        // 初期ソート・フィルタ後の先頭行を自動選択してプレビューを更新
        const rows = state.table.getRows("active");
        if (rows && rows.length > 0) {
            const firstRow = rows[0];
            const data = firstRow.getData();
            state.selectedContactId = data.id;
            firstRow.select();
            updatePreview(data);
        } else {
            state.selectedContactId = null;
            clearPreview();
        }

        setupGridScrollGuides();
    });

    state.table.on("renderComplete", () => {
        updateGridScrollGuides();
    });

    state.table.on("columnResized", () => {
        updateGridScrollGuides();
    });
}

// ── 住所録グリッド 左右スクロールガイド制御 ──────────────────────────
let _gridScrollResizeObserver = null;
let _gridScrollHintInitialized = false;
let _gridScrollHintDismissed = false;
let _gridScrollHintTimer = null;

function getContactsTableHolder() {
    return document.querySelector("#contacts-table .tabulator-tableholder");
}

function dismissGridScrollHint() {
    if (_gridScrollHintDismissed) return;
    _gridScrollHintDismissed = true;
    if (_gridScrollHintTimer) {
        clearTimeout(_gridScrollHintTimer);
        _gridScrollHintTimer = null;
    }
    const hint = document.getElementById("grid-scroll-hint");
    if (hint) {
        hint.classList.add("grid-scroll-hint-hidden");
    }
}

function maybeShowGridScrollHint(canScrollHorizontally) {
    const hint = document.getElementById("grid-scroll-hint");
    if (!hint) return;

    if (_gridScrollHintDismissed || !canScrollHorizontally) {
        hint.classList.add("grid-scroll-hint-hidden");
        return;
    }

    // スプラッシュ画面が表示中の場合は消えてから表示タイマーを開始する
    const splash = document.getElementById("splash-overlay");
    const splashVisible = splash && splash.style.display !== "none" && !splash.classList.contains("opacity-0") && !splash.classList.contains("pointer-events-none");
    if (splashVisible) {
        setTimeout(() => {
            const h = getContactsTableHolder();
            if (h) maybeShowGridScrollHint(h.scrollWidth - h.clientWidth > 2);
        }, 500);
        return;
    }

    hint.classList.remove("grid-scroll-hint-hidden");
    if (!_gridScrollHintTimer) {
        _gridScrollHintTimer = setTimeout(() => {
            dismissGridScrollHint();
        }, 4500);
    }
}

function updateGridScrollGuides() {
    const holder = getContactsTableHolder();
    const fadeLeft = document.getElementById("grid-scroll-fade-left");
    const fadeRight = document.getElementById("grid-scroll-fade-right");

    if (!holder || !fadeLeft || !fadeRight) return;

    // 固定列（No., 氏, 名）の合計幅を計測して左側フェードの開始位置を合わせる
    const frozenCols = document.querySelectorAll("#contacts-table .tabulator-header .tabulator-col.tabulator-frozen");
    let frozenWidth = 0;
    frozenCols.forEach(col => {
        frozenWidth += col.offsetWidth;
    });

    const vScrollbarWidth = Math.max(0, holder.offsetWidth - holder.clientWidth);
    const hScrollbarHeight = Math.max(0, holder.offsetHeight - holder.clientHeight);

    fadeLeft.style.left = `${frozenWidth}px`;
    fadeLeft.style.bottom = `${hScrollbarHeight}px`;

    fadeRight.style.right = `${vScrollbarWidth}px`;
    fadeRight.style.bottom = `${hScrollbarHeight}px`;

    const maxScrollLeft = holder.scrollWidth - holder.clientWidth;
    const canScrollHorizontally = maxScrollLeft > 2;
    const canScrollLeft = canScrollHorizontally && holder.scrollLeft > 2;
    const canScrollRight = canScrollHorizontally && holder.scrollLeft < maxScrollLeft - 2;

    fadeLeft.classList.toggle("opacity-0", !canScrollLeft);
    fadeLeft.classList.toggle("opacity-100", canScrollLeft);

    fadeRight.classList.toggle("opacity-0", !canScrollRight);
    fadeRight.classList.toggle("opacity-100", canScrollRight);

    maybeShowGridScrollHint(canScrollHorizontally);
}

function setupGridScrollGuides() {
    const holder = getContactsTableHolder();
    const tableEl = document.getElementById("contacts-table");
    const wrapperEl = document.getElementById("contacts-table-wrapper");
    if (!holder || !tableEl) return;

    // スクロールイベントでフェード更新＆中央ガイドを非表示化
    holder.addEventListener("scroll", () => {
        if (holder.scrollLeft > 2) {
            dismissGridScrollHint();
        }
        updateGridScrollGuides();
    }, { passive: true });

    // リサイズ（ウィンドウサイズ変更・プレビュー開閉など）を監視
    if (_gridScrollResizeObserver) {
        _gridScrollResizeObserver.disconnect();
    }
    if (typeof ResizeObserver !== "undefined") {
        _gridScrollResizeObserver = new ResizeObserver(() => {
            updateGridScrollGuides();
        });
        _gridScrollResizeObserver.observe(tableEl);
        _gridScrollResizeObserver.observe(holder);
    }

    // グリッドを触ったら（クリック・タッチ・ホイール操作）一時ガイドをすぐ消す
    if (!_gridScrollHintInitialized && wrapperEl) {
        _gridScrollHintInitialized = true;
        wrapperEl.addEventListener("pointerdown", dismissGridScrollHint, { passive: true });
        wrapperEl.addEventListener("wheel", dismissGridScrollHint, { passive: true });

        if (typeof lucide !== "undefined") {
            lucide.createIcons();
        }
    }

    // 描画完了直後に初回位置計算を実行
    requestAnimationFrame(updateGridScrollGuides);
}

// Update bottom statistics panel
function updateStats() {
    // Total count of all contacts for this year
    const total = state.contacts ? state.contacts.length : 0;

    // Count only those who will actually be printed if "Print" is clicked now:
    // They must be currently displayed (active filters) AND meet the print criteria
    let displayedContacts = state.contacts || [];
    if (state.table) {
        try {
            displayedContacts = state.table.getData("active");
        } catch (e) {
            displayedContacts = state.contacts || [];
        }
    }
    const displayedCount = displayedContacts.length;

    const targetCount = displayedContacts.filter(c => {
        const isTarget = isTrueValue(c.print_target);
        const isAlreadySent = c.send_status === "送";
        const isMourningReceived = c.receive_status === "喪受";
        return isTarget && !isAlreadySent && !isMourningReceived;
    }).length;

    const totalEl = document.getElementById("stat-total");
    if (totalEl) totalEl.textContent = total;

    const displayedEl = document.getElementById("stat-displayed");
    if (displayedEl) displayedEl.textContent = displayedCount;

    const targetEl = document.getElementById("stat-target");
    if (targetEl) targetEl.textContent = targetCount;
}

// Clear Preview pane
function clearPreview() {
    document.getElementById("preview-recipient-zip").innerHTML = "";
    document.getElementById("preview-address1").innerHTML = "";
    document.getElementById("preview-address2").innerHTML = "";
    document.getElementById("preview-recipient-container").innerHTML = "";

    // Clear sender if printed
    document.getElementById("preview-sender-zip").innerHTML = "";
    const sendAddrClear = document.getElementById("preview-sender-address");
    if (sendAddrClear) sendAddrClear.innerHTML = "";
    document.getElementById("preview-sender-name").innerHTML = "";
    document.getElementById("preview-sender-joint-names").innerHTML = "";
}

// 差出人住所を指定文字数ごとに改行（縦書き列分割）するヘルパー
function splitSenderAddrLines(formattedText, maxCharsPerCol) {
    const raw = strVal(formattedText).trim();
    if (!raw) return [];
    const result = [];
    const manualLines = raw.split(/\r?\n/);
    for (const line of manualLines) {
        const chars = Array.from(line);
        if (chars.length === 0) continue;
        for (let i = 0; i < chars.length; i += maxCharsPerCol) {
            result.push(chars.slice(i, i + maxCharsPerCol).join(""));
        }
    }
    return result;
}

// 差出人住所（住所1・住所2）を縦書き列として描画（プレビュー・印刷共通）
function renderSenderAddressColumns(containerEl, address1, address2) {
    if (!containerEl) return;
    containerEl.innerHTML = "";

    const addr1Formatted = formatTategakiText(address1);
    const addr2Formatted = formatTategakiText(address2);

    // 差出人住所エリア（top: 58mm 〜 郵便番号枠上端 約122mm）に収まるよう
    // 住所1は12文字ごと、字下げありの住所2は11文字ごとに改行（左隣の列へ折り返し）
    const addr1Lines = splitSenderAddrLines(addr1Formatted, 12);
    const addr2Lines = splitSenderAddrLines(addr2Formatted, 11);

    const totalCols = addr1Lines.length + addr2Lines.length;
    let customFontSize = null;
    if (totalCols >= 5) {
        customFontSize = "3.2mm";
    } else if (totalCols === 4) {
        customFontSize = "3.6mm";
    }

    addr1Lines.forEach((lineText) => {
        const col = document.createElement("div");
        col.className = "tate-gaki sender-addr";
        col.textContent = lineText;
        if (customFontSize) {
            col.style.setProperty("font-size", customFontSize, "important");
        }
        containerEl.appendChild(col);
    });

    addr2Lines.forEach((lineText) => {
        const col = document.createElement("div");
        col.className = "tate-gaki sender-addr sender-addr-2-indent";
        col.textContent = lineText;
        if (customFontSize) {
            col.style.setProperty("font-size", customFontSize, "important");
        }
        containerEl.appendChild(col);
    });
}

// Render selected contact on the Postcard preview mockup
function updatePreview(contact) {
    if (!contact) {
        clearPreview();
        return;
    }
    const s = state.settings;
    if (!s) return;

    // 1. Recipient Zip Code
    const recZipContainer = document.getElementById("preview-recipient-zip");
    recZipContainer.innerHTML = "";
    const digits = getZipDigits(contact.zip_code);

    const pitch = s.recipient_zip.letter_spacing; // mm

    digits.forEach((d, idx) => {
        const span = document.createElement("span");
        span.className = "zip-digit absolute text-center";
        span.textContent = d;
        span.style.width = "5.7mm"; // standard width of digit box
        span.style.height = "8.0mm";
        span.style.lineHeight = "8.0mm";

        // Calculate offset position
        let leftOffset = idx * pitch;
        if (idx >= 3) {
            leftOffset += 1.2; // Gap between 3-digit and 4-digit groups (was 2.2mm, shifted left 1mm)
        }
        span.style.left = `${leftOffset}mm`;
        recZipContainer.appendChild(span);
    });

    // 2. Recipient Address
    const addr1El = document.getElementById("preview-address1");
    const addr2El = document.getElementById("preview-address2");

    addr1El.className = "tate-gaki recipient-addr-1";
    addr2El.className = "tate-gaki recipient-addr-2";

    // Check if address1 and address2 should be merged (merged length <= 17 chars)
    const mergedAddr1 = getMergedOrOriginalAddress1(contact.address1, contact.address2);
    const isMerged = shouldMergeAddress(contact.address1, contact.address2);

    // Always indent address2 when it exists and is not merged
    const rawAddr2 = strVal(contact.address2).trim();

    addr1El.innerHTML = formatTategakiText(mergedAddr1);
    addr2El.innerHTML = isMerged ? "" : formatTategakiText(contact.address2);

    // Calculate dynamic font size for address (tate-gaki, max ~17 chars at 5.0mm in 100mm height)
    const addr1Len = formatTategakiText(mergedAddr1).length;
    const addr2Len = isMerged ? 0 : formatTategakiText(contact.address2).length;
    const maxAddrLen = Math.max(addr1Len, addr2Len);
    const baseAddrFontSize = 5.0; // mm

    if (maxAddrLen > 17) {
        const scale = 17.0 / maxAddrLen;
        // Make font size scale down a bit faster or just apply letter-spacing reduction
        const dynamicAddrFontSize = Math.max(3.0, baseAddrFontSize * scale);
        const dynamicLetterSpacing = Math.max(0.02, 0.15 * scale * 0.8); // Reduce letter spacing to prevent wrap
        const addrStyle = `font-size: ${dynamicAddrFontSize.toFixed(1)}mm !important; letter-spacing: ${dynamicLetterSpacing.toFixed(3)}em !important; line-height: 1.2 !important;`;
        addr1El.setAttribute("style", addrStyle);
        if (!isMerged) addr2El.setAttribute("style", addrStyle);
    } else {
        addr1El.removeAttribute("style");
        if (!isMerged) addr2El.removeAttribute("style");
    }

    // Always apply address-offset indent when address2 exists and is not merged
    if (!isMerged && rawAddr2) {
        addr2El.classList.add("address-offset");
    } else {
        addr2El.classList.remove("address-offset");
    }

    // Align address positioning relative to postcard
    const addrContainer = document.getElementById("preview-recipient-address");
    addrContainer.style.top = "25mm";
    addrContainer.style.right = "8mm"; // Place on right side of card
    addrContainer.style.height = "100mm";

    // 3. Recipient Names (Multiple for joint name layout)
    const nameContainer = document.getElementById("preview-recipient-container");
    nameContainer.innerHTML = "";

    // Main recipient column: Name + Honorific
    const nameCol = document.createElement("div");
    nameCol.className = "recipient-name-col";

    const { lastName, firstName } = getContactNameParts(contact);
    const fullName = joinNameOrKana(lastName, firstName);
    const hasSplitParts = Boolean(lastName && firstName);

    const honorific = contact.honorific || "様";

    // Calculate total character count for font size adjustment
    // Count characters in the longest name line (name parts + honorific)
    let maxCharsInCol = 0;
    if (hasSplitParts) {
        maxCharsInCol = Math.max(
            formatTategakiText(lastName).length,
            formatTategakiText(firstName).length,
            honorific.length
        );
    } else {
        maxCharsInCol = Math.max(
            formatTategakiText(fullName).length,
            honorific.length
        );
    }
    // Also consider co_recipient length
    if (contact.co_recipient) {
        const coLen = formatTategakiText(contact.co_recipient).length;
        maxCharsInCol = Math.max(maxCharsInCol, coLen);
    }

    // Calculate dynamic font size based on character count
    // Base: 10.5mm for up to 5 chars, scale down for more
    // Container height: 95mm, tate-gaki line-height: ~1.5
    // Available height per char = 95 / (maxCharsInCol + 1) ... account for spacing
    // We target: fontSize * lineHeight * totalLines <= 95mm
    // With flex justify-between, lines include name parts + honorific = total lines
    const totalLines = (hasSplitParts ? 3 : 2) + (contact.co_recipient ? 0 : 0); // name parts + honorific
    const baseFontSize = 10.5; // mm
    const maxHeight = 95; // mm
    const lineHeightFactor = 1.5;

    let dynamicFontSize = baseFontSize;
    let dynamicLetterSpacing = 0.15; // em

    if (maxCharsInCol > 3) {
        // Scale font size: ensure maxCharsInCol * fontSize * lineHeightFactor <= maxHeight / totalLines * someFactor
        // Simplified: fontSize = baseFontSize * (5 / maxCharsInCol)
        dynamicFontSize = Math.max(4.5, baseFontSize * (3.0 / maxCharsInCol));
        // Reduce letter spacing for long names
        dynamicLetterSpacing = Math.max(0.02, 0.15 * (3.0 / maxCharsInCol));
    }

    const nameFontSizeStyle = `font-size: ${dynamicFontSize.toFixed(1)}mm; letter-spacing: ${dynamicLetterSpacing.toFixed(2)}em;`;
    const honorificFontSizeStyle = `font-size: ${dynamicFontSize.toFixed(1)}mm; letter-spacing: ${dynamicLetterSpacing.toFixed(2)}em;`;

    let nameHtml = "";
    if (hasSplitParts) {
        nameHtml = `
            <div class="tate-gaki" style="${nameFontSizeStyle}">${formatTategakiText(lastName)}</div>
            <div class="tate-gaki" style="${nameFontSizeStyle}">${formatTategakiText(firstName)}</div>
            <div class="recipient-honorific tate-gaki" style="${honorificFontSizeStyle}">${honorific}</div>
        `;
    } else {
        nameHtml = `
            <div class="tate-gaki" style="${nameFontSizeStyle}">${formatTategakiText(fullName)}</div>
            <div class="recipient-honorific tate-gaki" style="${honorificFontSizeStyle}">${honorific}</div>
        `;
    }

    nameCol.innerHTML = `
        <div class="flex flex-col justify-between items-center" style="height: 95mm;">
            ${nameHtml}
        </div>
    `;
    nameContainer.appendChild(nameCol);

    // If Joint Name (連名) exists
    if (contact.co_recipient) {
        const coCol = document.createElement("div");
        coCol.className = "recipient-name-col";

        // Align co_recipient with firstName position
        // Insert a spacer that matches the height of lastName
        const lastNameLen = (lastName.length || 2);
        const lastNameSpacer = `<div class="tate-gaki" style="visibility: hidden; ${nameFontSizeStyle}">${"　".repeat(lastNameLen)}</div>`;

        coCol.innerHTML = `
            <div class="flex flex-col justify-between items-center" style="height: 95mm;">
                ${lastNameSpacer}
                <div class="tate-gaki" style="${nameFontSizeStyle}">${formatTategakiText(contact.co_recipient)}</div>
                <div class="recipient-honorific tate-gaki" style="${honorificFontSizeStyle}">${honorific}</div>
            </div>
        `;
        nameContainer.appendChild(coCol);
    }

    // Name position: center of the postcard
    const namesWrapper = document.getElementById("preview-recipient-names");
    namesWrapper.style.top = "25mm";
    namesWrapper.style.left = "20mm"; // Wide span to allow centering
    namesWrapper.style.right = "20mm";
    namesWrapper.style.height = "100mm";
    namesWrapper.style.display = "flex";
    namesWrapper.style.justifyContent = "center";

    // 4. Sender Information (if checked in settings)
    if (s.sender.print_sender) {
        // Zip Code
        const sendZipEl = document.getElementById("preview-sender-zip");
        sendZipEl.innerHTML = "";
        const sDigits = getZipDigits(s.sender.zip_code);
        const sPitch = s.sender_zip.letter_spacing;

        sDigits.forEach((d, idx) => {
            const span = document.createElement("span");
            span.className = "zip-digit absolute text-center";
            span.textContent = d;
            span.style.width = "3.1mm";
            span.style.height = "5.0mm";
            span.style.lineHeight = "5.0mm";

            let leftOffset = idx * sPitch;
            if (idx >= 3) {
                leftOffset += 1.1; // gap between 3-digit and 4-digit groups for sender zip
            }
            span.style.left = `${leftOffset}mm`;
            sendZipEl.appendChild(span);
        });

        // Address & Name - render address1 and address2 with automatic column wrapping
        renderSenderAddressColumns(
            document.getElementById("preview-sender-address"),
            s.sender.address1,
            s.sender.address2
        );
        const sNameEl = document.getElementById("preview-sender-name");
        sNameEl.className = "tate-gaki sender-name";

        // Format sender name and dynamically scale if it would overflow zip code area
        const nameFormatted = formatTategakiText(s.sender.name);
        sNameEl.innerHTML = nameFormatted;

        const nameLen = s.sender.name.trim().length;
        if (nameLen > 0) {
            let nameFontSize = 4.8; // mm (default size from CSS)
            // Available height from top 70mm to zip code at 127.5mm is ~57.5mm. Use 50mm as max safe height.
            let nameHeight = nameLen * (nameFontSize * 1.3); // CSS line-height is 1.3
            if (nameHeight > 50.0) {
                nameFontSize = Math.max(2.0, 50.0 / (nameLen * 1.3));
                sNameEl.style.fontSize = `${nameFontSize.toFixed(1)}mm`;
            } else {
                sNameEl.style.fontSize = "";
            }
        } else {
            sNameEl.style.fontSize = "";
        }
        sNameEl.style.maxHeight = "50mm";
        sNameEl.style.marginTop = "";

        // Render joint names (連名) to the left of the sender's first name
        const sJointEl = document.getElementById("preview-sender-joint-names");
        const jointNames = (s.sender.joint_names || "").trim();
        if (jointNames) {
            sJointEl.className = "tate-gaki sender-name";
            const jointFormatted = formatTategakiText(jointNames);
            sJointEl.innerHTML = jointFormatted;
            sJointEl.style.display = "";
            sJointEl.style.maxHeight = "50mm";

            // Match font size with sender name
            if (nameLen > 0) {
                let nameFontSize = 4.8;
                let nameHeight = nameLen * (nameFontSize * 1.3);
                if (nameHeight > 50.0) {
                    nameFontSize = Math.max(2.0, 50.0 / (nameLen * 1.3));
                }
                sJointEl.style.fontSize = sNameEl.style.fontSize || "";
            } else {
                sJointEl.style.fontSize = "";
            }
        } else {
            sJointEl.innerHTML = "";
            sJointEl.style.display = "none";
        }
    }
}

// Setup Event Listeners
function setupEventListeners() {
    // 0. File Select Modal
    document.getElementById("btn-open-file").addEventListener("click", () => {
        showFileSelectModal(true);
    });
    document.getElementById("btn-modal-export-template")?.addEventListener("click", exportTemplateFile);
    document.getElementById("btn-modal-create-and-import-csv")?.addEventListener("click", handleCreateAddressBookAndImportCsv);
    document.getElementById("btn-modal-select-file").addEventListener("click", async () => {
        await selectFileViaDialog();
    });
    document.getElementById("btn-modal-cancel").addEventListener("click", () => {
        showFileSelectModal(false);
    });

    // 0.5 Toggle Preview Pane (Open/Close)
    const previewPane = document.getElementById("postcard-preview-pane");
    const addressPane = document.getElementById("address-grid-pane");
    const toggleBtn = document.getElementById("btn-toggle-preview");
    let previewToggleScrollTop = null;
    let previewToggleScrollLeft = null;
    let previewToggleTimer = null;

    toggleBtn.addEventListener("click", () => {
        const tableHolder = state.table?.rowManager?.element || document.querySelector("#contacts-table .tabulator-tableholder");

        // 連続クリック時に中間値で上書きされないよう、トグル開始前の位置を保持
        if (previewToggleScrollTop === null && tableHolder) {
            previewToggleScrollTop = tableHolder.scrollTop;
            previewToggleScrollLeft = tableHolder.scrollLeft;
        }

        // アニメーション中の微小リサイズによる連続再計算とスクロールずれを防ぐためredrawをブロック
        if (state.table) {
            try { state.table.blockRedraw(); } catch (e) {}
        }

        const willHide = !previewPane.classList.contains("preview-hidden");
        if (willHide) {
            previewPane.classList.add("preview-hidden");
            addressPane.classList.remove("min-w-[50%]");
            addressPane.classList.add("min-w-0");
            toggleBtn.querySelector("i").setAttribute("data-lucide", "panel-right-open");
            toggleBtn.title = "プレビューを表示";
        } else {
            previewPane.classList.remove("preview-hidden");
            addressPane.classList.add("min-w-[50%]");
            addressPane.classList.remove("min-w-0");
            toggleBtn.querySelector("i").setAttribute("data-lucide", "panel-right-close");
            toggleBtn.title = "プレビューを隠す";
        }
        if (typeof lucide !== "undefined") lucide.createIcons();

        if (previewToggleTimer) {
            clearTimeout(previewToggleTimer);
        }

        // アニメーション完了後にTabulatorを再開し、列幅を再計算＆スクロール位置を確実に復元
        previewToggleTimer = setTimeout(() => {
            const targetScrollTop = previewToggleScrollTop;
            const targetScrollLeft = previewToggleScrollLeft;
            previewToggleScrollTop = null;
            previewToggleScrollLeft = null;
            previewToggleTimer = null;

            if (state.table) {
                try {
                    state.table.restoreRedraw();
                    // redraw() に true を渡すと resetScroll() が呼ばれるため、引数なしで列幅のみ再計算
                    state.table.redraw();
                } catch (e) {
                    console.warn("Table redraw failed:", e);
                }
            }

            const currentHolder = state.table?.rowManager?.element || document.querySelector("#contacts-table .tabulator-tableholder");
            if (currentHolder && targetScrollTop !== null) {
                currentHolder.scrollTop = targetScrollTop;
                if (targetScrollLeft !== null) currentHolder.scrollLeft = targetScrollLeft;

                requestAnimationFrame(() => {
                    if (currentHolder) {
                        currentHolder.scrollTop = targetScrollTop;
                        if (targetScrollLeft !== null) currentHolder.scrollLeft = targetScrollLeft;
                    }
                });
            }
        }, 320);
    });

    // 1. Year Change Selector
    document.getElementById("year-select").addEventListener("change", (e) => {
        loadContacts(e.target.value);
    });

    // 2. Save Button
    document.getElementById("btn-save").addEventListener("click", async () => {
        // Save current table data to excel
        try {
            // Get all records in the table
            const tableData = state.table.getData();

            // Map booleans / checkboxes back to strings "○" for excel
            const mappedData = tableData.map(c => ({
                ...c,
                print_target: c.print_target === "保留中" ? "保留中" : (isTrueValue(c.print_target) ? "○" : ""),
                send_status: c.send_status || "",
                receive_status: c.receive_status || ""
            }));

            const res = await fetch("/api/contacts", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    contacts: mappedData,
                    year: state.currentYear
                })
            });

            if (res.ok) {
                alert("Excelファイルを保存しました。");
                // Reload list to refresh any server-side generated history
                await loadContacts(state.currentYear);
            } else {
                const err = await res.json();
                alert("Excel保存に失敗しました: " + err.detail);
            }
        } catch (e) {
            console.error("Save error:", e);
            alert("通信エラーにより保存に失敗しました。");
        }
    });

    // Grid Column Lock Checkbox
    document.getElementById("chk-lock-grid-columns")?.addEventListener("change", (e) => {
        const locked = Boolean(e.target.checked);
        if (state.settings) {
            state.settings.grid_columns_locked = locked;
        }
        syncGridColumnLockUI();
        saveGridLayoutToServer({ grid_columns_locked: locked });

        if (!state.table) return;

        // 現在のデータ・スクロール位置・ソート・選択行を保持してテーブルを再構築
        state.contacts = state.table.getData();
        const prevHolder = state.table.rowManager?.element || getContactsTableHolder();
        const prevScrollTop = prevHolder ? prevHolder.scrollTop : 0;
        const prevScrollLeft = prevHolder ? prevHolder.scrollLeft : 0;
        const prevSelectedId = state.selectedContactId;
        const prevSorters = (state.table.getSorters() || [])
            .filter(s => s && s.field)
            .map(s => ({ column: s.field, dir: s.dir }));

        renderTable({ initialSort: prevSorters });

        state.table.on("tableBuilt", () => {
            applyFilters();
            if (prevSelectedId) {
                const targetRow = state.table.getRows().find(r => r.getData().id === prevSelectedId);
                if (targetRow) targetRow.select();
            }
            const nextHolder = state.table.rowManager?.element || getContactsTableHolder();
            if (nextHolder) {
                nextHolder.scrollTop = prevScrollTop;
                nextHolder.scrollLeft = prevScrollLeft;
            }
        });
    });

    // 3. New Row Button
    document.getElementById("btn-add-row").addEventListener("click", async () => {
        if (!state.table) return;

        // Generate placeholder contact dict
        const newContact = {
            id: `new_${Date.now()}`, // Temporary memory ID
            last_name: "新規",
            first_name: "宛名",
            last_name_kana: "",
            first_name_kana: "",
            name: "新規 宛名",
            kana: "",
            co_recipient: "",
            honorific: "様",
            zip_code: "",
            phone: "",
            address1: "",
            address2: "",
            print_target: "○", // Select by default
            send_status: "",
            receive_status: "",
            history: "",
            notes: ""
        };

        // Explicitly deselect current selection before adding
        state.table.deselectRow();

        try {
            const row = await state.table.addRow(newContact, true); // Add to top
            state.table.deselectRow();
            row.select(); // Selection will trigger updatePreview via rowSelected event
            const tableHolder = state.table?.rowManager?.element || getContactsTableHolder();
            if (tableHolder) {
                tableHolder.scrollTop = 0;
            }
            await state.table.scrollToRow(row, "top", true).catch(() => {});
            updateStats();
        } catch (e) {
            console.error("Add row error:", e);
        }
    });

    // 4. Print List Button
    document.getElementById("btn-print-list").addEventListener("click", async () => {
        if (!state.table) {
            alert("データが読み込まれていません。");
            return;
        }

        // 1. 印刷用データの準備（現在グリッドに表示されているフィルタ後データを対象にする）
        const tableData = state.table.getData("active");
        if (tableData.length === 0) {
            alert("印刷するデータがありません。");
            return;
        }

        // 現在適用されているフィルタを取得
        const activeFilters = [];
        const filterIds = [
            "filter-kana", "filter-print-target", "filter-send-status",
            "filter-receive-status", "filter-recommended-address", "filter-stop-sending"
        ];
        filterIds.forEach(id => {
            const el = document.getElementById(id);
            if (el && el.value !== "") {
                activeFilters.push(el.options[el.selectedIndex].text);
            }
        });
        
        let messageText = `${tableData.length}件の住所録一覧を印刷しますか？`;
        if (activeFilters.length > 0) {
            messageText += `\n\n【適用中のフィルタ】\n・` + activeFilters.join("\n・");
        }

        const confirmed = await showPrintConfirmModal({
            title: "住所録一覧印刷",
            message: messageText,
            notice: `【用紙設定のご確認】\n印刷ダイアログで用紙サイズが「A4」、レイアウトが「横」に設定されていることをご確認ください。`,
            media: [
                { src: "/static/assets/print_list_guide.gif", alt: "一覧表印刷の設定ガイド", caption: "↑ 印刷ダイアログでの用紙設定例" }
            ]
        });
        if (!confirmed || (typeof confirmed === 'object' && !confirmed.confirmed)) {
            return;
        }

        // Tabulatorの定義からヘッダー情報を取得（visibleが明示的にfalseでないもの、電話番号と備考は印刷対象外）
        const columns = state.table.getColumnDefinitions();
        const printableCols = columns.filter(col => col.field && col.title && col.visible !== false && col.field !== "phone" && col.field !== "notes");

        // 2. 印刷用DOMの構築
        const printSection = document.getElementById("print-section");
        const printFilename = document.getElementById("print-filename");
        const printYear = document.getElementById("print-year");
        const printTableHeader = document.getElementById("print-table-header");
        const printTableBody = document.getElementById("print-table-body");

        // ヘッダー情報の設定
        const fileName = state.currentFilePath ? state.currentFilePath.replace(/\\/g, "/").split("/").pop() : "未指定";
        const totalCount = document.getElementById("stat-total") ? document.getElementById("stat-total").textContent : (state.contacts ? state.contacts.length : 0);
        const displayedCount = document.getElementById("stat-displayed") ? document.getElementById("stat-displayed").textContent : tableData.length;
        const targetCount = document.getElementById("stat-target") ? document.getElementById("stat-target").textContent : 0;
        printFilename.textContent = `住所録一覧（${fileName}）`;
        printYear.textContent = `年度: ${state.currentYear || "未指定"}年用 （総件数: ${totalCount}件　表示件数: ${displayedCount}件　印刷指定: ${targetCount}件）`;

        // 各列の幅配分設定（合計100%）
        const colWidthMap = {
            "last_name": "4.5%",
            "first_name": "4.5%",
            "last_name_kana": "5%",
            "first_name_kana": "5%",
            "name": "8%",
            "kana": "8.5%",
            "co_recipient": "5%",
            "honorific": "3%",
            "zip_code": "7%",
            "address1": "20.5%",
            "address2": "14%",
            "print_target": "3%",
            "send_status": "3%",
            "receive_status": "3%",
            "history": "11%",
            "recommended_address": "3.5%",
            "stop_sending": "3.5%"
        };

        // テーブルヘッダーの構築（No.列 + 各カラム）
        printTableHeader.innerHTML = "";
        const thNo = document.createElement("th");
        thNo.textContent = "No.";
        thNo.className = "print-col-center print-col-nowrap";
        thNo.style.width = "4.5%";
        printTableHeader.appendChild(thNo);

        const centerFields = ["honorific", "zip_code", "print_target", "send_status", "receive_status", "recommended_address", "stop_sending"];
        const nowrapFields = ["zip_code", "history"];

        printableCols.forEach(col => {
            const th = document.createElement("th");
            if (col.field === "stop_sending") {
                th.innerHTML = "送付<br>停止";
            } else if (col.field === "recommended_address") {
                th.innerHTML = "推奨<br>住所";
            } else {
                th.textContent = col.title;
            }
            const classes = [];
            if (centerFields.includes(col.field)) classes.push("print-col-center");
            if (nowrapFields.includes(col.field)) classes.push("print-col-nowrap");
            if (classes.length > 0) th.className = classes.join(" ");

            if (colWidthMap[col.field]) {
                th.style.width = colWidthMap[col.field];
            }
            printTableHeader.appendChild(th);
        });

        // テーブルボディの構築
        printTableBody.innerHTML = "";
        tableData.forEach((row, index) => {
            const tr = document.createElement("tr");

            // No.列
            const tdNo = document.createElement("td");
            tdNo.textContent = index + 1;
            tdNo.className = "print-col-center print-col-nowrap";
            tr.appendChild(tdNo);

            printableCols.forEach(col => {
                const td = document.createElement("td");
                let val = row[col.field];

                // 推奨住所は記載ありの時「有」とする
                if (col.field === "recommended_address") {
                    val = val ? "有" : "";
                } else if (col.field === "stop_sending") {
                    // 送付停止は停止の時「停」とする
                    val = (val === "停止" || val === "停" || isTrueValue(val)) ? "停" : "";
                } else if (col.field === "print_target" && val === "保留中") {
                    val = "保留";
                } else if (isTrueValue(val)) {
                    // 真偽値または○の変換
                    val = "○";
                } else if (val === false || val === null || val === undefined) {
                    val = "";
                }

                td.textContent = val;
                const classes = [];
                if (centerFields.includes(col.field)) classes.push("print-col-center");
                if (nowrapFields.includes(col.field)) classes.push("print-col-nowrap");
                if (classes.length > 0) td.className = classes.join(" ");

                tr.appendChild(td);
            });
            printTableBody.appendChild(tr);
        });

        // 3. 印刷ダイアログの呼び出し
        document.body.classList.remove("printing-postcards");
        document.body.classList.add("printing-list");

        const style = document.createElement('style');
        style.id = 'print-page-style';
        style.innerHTML = '@media print { @page { size: A4 landscape; margin: 8mm 10mm; } }';
        document.head.appendChild(style);

        window.print();

        if (document.head.contains(style)) document.head.removeChild(style);
        document.body.classList.remove("printing-list");
    });

    // 5. Delete Row Button
    document.getElementById("btn-delete-row").addEventListener("click", () => {
        if (!state.table) return;
        const selectedRows = state.table.getSelectedRows();
        if (selectedRows.length === 0) {
            alert("削除する宛名を選択してください。");
            return;
        }

        if (confirm("選択した宛名をリストから削除しますか？\n(削除を完全に適用するにはExcel保存が必要です)")) {
            selectedRows.forEach(row => {
                row.delete();
            });
            updateStats();
            clearPreview();
        }
    });

    // 5.1 History Edit Modal Logic
    const historyModal = document.getElementById("history-edit-modal");
    let historyTable = null;
    let historyModalYears = [];
    let historyInitialSnapshot = new Map();

    const isHistoryCellModified = (rowId, field, currentVal) => {
        const initialRow = historyInitialSnapshot.get(rowId);
        const initialVal = initialRow && initialRow[field] !== undefined ? String(initialRow[field]) : "";
        const curr = currentVal !== undefined && currentVal !== null ? String(currentVal) : "";
        return curr !== initialVal;
    };

    const buildHistoryTableColumns = (years) => {
        const columns = [
            { title: "No.", field: "id", width: 60, frozen: true, cssClass: "bg-gray-800 text-gray-400 text-center" },
            { title: "氏名", field: "name", width: 120, frozen: true, cssClass: "font-bold text-white bg-gray-800" },
            {
                title: "送付停止",
                field: "stop_sending",
                width: 100,
                frozen: true,
                editor: "list",
                editorParams: { values: ["", "停止"], autocomplete: false, clearable: true },
                cssClass: "bg-gray-800 text-center text-xs cursor-pointer",
                formatter: cell => {
                    const val = cell.getValue();
                    const rowId = cell.getRow().getData().id;
                    cell.getElement()?.classList.toggle("history-cell-modified", isHistoryCellModified(rowId, cell.getField(), val));
                    return val === "停止" ? `<span class="text-red-400 font-bold">停止</span>` : `<span class="text-gray-500">-</span>`;
                }
            },
            { title: "〒", field: "zip_code", width: 100, cssClass: "bg-gray-800 text-center text-gray-300" },
            { title: "住所", field: "address", width: 250, cssClass: "bg-gray-800 text-gray-300 text-xs" }
        ];

        // Group columns by year, descending
        const sortedYears = [...years].sort((a, b) => b - a);
        sortedYears.forEach(year => {
            columns.push({
                title: `${year}年`,
                columns: [
                    {
                        title: "送付状況",
                        field: `send_${year}`,
                        width: 90,
                        editor: "list",
                        editorParams: { values: ["", "送", "喪送"], autocomplete: false, clearable: true },
                        cssClass: "text-center",
                        formatter: cell => {
                            const val = cell.getValue();
                            const rowId = cell.getRow().getData().id;
                            cell.getElement()?.classList.toggle("history-cell-modified", isHistoryCellModified(rowId, cell.getField(), val));
                            if (val === "送") return `<span class="text-blue-400 font-bold">${val}</span>`;
                            if (val === "喪送") return `<span class="text-gray-400 font-bold">${val}</span>`;
                            return val;
                        }
                    },
                    {
                        title: "受取状況",
                        field: `recv_${year}`,
                        width: 90,
                        editor: "list",
                        editorParams: { values: ["", "受", "喪受"], autocomplete: false, clearable: true },
                        cssClass: "text-center",
                        formatter: cell => {
                            const val = cell.getValue();
                            const rowId = cell.getRow().getData().id;
                            cell.getElement()?.classList.toggle("history-cell-modified", isHistoryCellModified(rowId, cell.getField(), val));
                            if (val === "受") return `<span class="text-green-400 font-bold">${val}</span>`;
                            if (val === "喪受") return `<span class="text-gray-400 font-bold">${val}</span>`;
                            return val;
                        }
                    }
                ]
            });
        });

        return columns;
    };

    document.getElementById("btn-edit-history").addEventListener("click", () => {
        if (!state.table) {
            alert("住所録を読み込んでください。");
            return;
        }

        // Show modal
        historyModal.classList.remove("opacity-0", "pointer-events-none");
        historyModal.querySelector(".modal-inner").classList.remove("scale-95");

        historyModalYears = [...state.availableYears].sort((a, b) => b - a);

        // Build data for history table
        const currentData = state.table.getData();
        const historyData = currentData.map(contact => {
            const printTarget = contact.print_target === "保留中" ? "保留中" : (isTrueValue(contact.print_target) ? "○" : "");
            const rowData = {
                id: contact.id,
                last_name: contact.last_name || "",
                first_name: contact.first_name || "",
                last_name_kana: contact.last_name_kana || "",
                first_name_kana: contact.first_name_kana || "",
                name: getContactFullName(contact),
                kana: getContactFullKana(contact),
                co_recipient: contact.co_recipient || "",
                honorific: contact.honorific || "",
                company: contact.company || "",
                department: contact.department || "",
                zip_code: contact.zip_code,
                address1: contact.address1 || "",
                address2: contact.address2 || "",
                address: ((contact.address1 || "") + " " + (contact.address2 || "")).trim(),
                print_target: printTarget,
                send_status: contact.send_status || "",
                receive_status: contact.receive_status || "",
                stop_sending: contact.stop_sending || "",
                phone: contact.phone || "",
                notes: contact.notes || ""
            };
            // Add annual data
            historyModalYears.forEach(year => {
                const stats = (contact.annual_data && contact.annual_data[year]) || {};
                rowData[`send_${year}`] = stats.send_status || "";
                rowData[`recv_${year}`] = stats.receive_status || "";
            });
            return rowData;
        });

        historyInitialSnapshot = new Map();
        historyData.forEach(row => {
            const snap = { stop_sending: row.stop_sending || "" };
            historyModalYears.forEach(year => {
                snap[`send_${year}`] = row[`send_${year}`] || "";
                snap[`recv_${year}`] = row[`recv_${year}`] || "";
            });
            historyInitialSnapshot.set(row.id, snap);
        });

        const columns = buildHistoryTableColumns(historyModalYears);

        // Initialize Tabulator
        if (historyTable) {
            historyTable.destroy();
        }

        historyTable = new Tabulator("#history-edit-table", {
            data: historyData,
            columns: columns,
            layout: "fitDataFill",
            height: "100%",
            rowHeight: 40,
            columnHeaderVertAlign: "middle",
            movableColumns: false,
            placeholder: "データがありません"
        });

        // Setup search filter for history modal
        const searchInput = document.getElementById("history-search-input");
        searchInput.value = ""; // clear previous search
        
        searchInput.oninput = (e) => {
            const query = e.target.value.toLowerCase().trim();
            if (!query) {
                historyTable.clearFilter();
                return;
            }
            const normQuery = normalizeForKanaSearch(query);
            historyTable.setFilter(data => {
                const nameMatch = data.name && data.name.toLowerCase().includes(query);
                const kanaMatch = normQuery ? normalizeForKanaSearch(data.kana).includes(normQuery) : false;
                const zipMatch = data.zip_code && data.zip_code.toLowerCase().includes(query);
                const addrMatch = data.address && data.address.toLowerCase().includes(query);
                return nameMatch || kanaMatch || zipMatch || addrMatch;
            });
        };

        const clearHistorySearch = () => {
            if (searchInput.value) {
                searchInput.value = "";
                historyTable.clearFilter();
            }
        };
        searchInput.onfocus = clearHistorySearch;
        searchInput.onclick = clearHistorySearch;
    });

    const closeHistoryModal = () => {
        historyModal.classList.add("opacity-0", "pointer-events-none");
        historyModal.querySelector(".modal-inner").classList.add("scale-95");
    };

    document.getElementById("btn-history-edit-close").addEventListener("click", closeHistoryModal);
    document.getElementById("btn-history-edit-cancel").addEventListener("click", closeHistoryModal);

    // 送受履歴CSVエクスポート用データ取得ヘルパー
    const getHistoryExportData = () => {
        if (!state.table) return null;
        const currentData = state.table.getData();

        // 送受履歴モーダルが開いており、historyTableが存在する場合はモーダル上の編集内容を取得
        const isModalOpen = historyModal && !historyModal.classList.contains("opacity-0") && historyTable;
        const targetYears = isModalOpen && historyModalYears.length > 0 ? historyModalYears : state.availableYears;
        let historyEditMap = null;
        if (isModalOpen) {
            historyEditMap = new Map();
            historyTable.getData().forEach(row => {
                historyEditMap.set(row.id, row);
            });
        }

        return currentData.map(contact => {
            const modalRow = historyEditMap ? historyEditMap.get(contact.id) : null;
            const stopSending = modalRow ? (modalRow.stop_sending || "") : (contact.stop_sending || "");
            const printTarget = contact.print_target === "保留中" ? "保留中" : (isTrueValue(contact.print_target) ? "○" : "");

            const rowData = {
                id: contact.id,
                last_name: contact.last_name || "",
                first_name: contact.first_name || "",
                last_name_kana: contact.last_name_kana || "",
                first_name_kana: contact.first_name_kana || "",
                name: getContactFullName(contact),
                kana: getContactFullKana(contact),
                co_recipient: contact.co_recipient || "",
                honorific: contact.honorific || "",
                company: contact.company || "",
                department: contact.department || "",
                zip_code: contact.zip_code || "",
                address1: contact.address1 || "",
                address2: contact.address2 || "",
                address: ((contact.address1 || "") + " " + (contact.address2 || "")).trim(),
                print_target: printTarget,
                send_status: contact.send_status || "",
                receive_status: contact.receive_status || "",
                stop_sending: stopSending,
                phone: contact.phone || "",
                notes: contact.notes || ""
            };

            // 各年度の送受データを設定（モーダル編集内容があればそれを優先）
            targetYears.forEach(year => {
                let sendVal = "";
                let recvVal = "";
                if (modalRow && modalRow[`send_${year}`] !== undefined) {
                    sendVal = modalRow[`send_${year}`] || "";
                    recvVal = modalRow[`recv_${year}`] || "";
                } else if (contact.annual_data && contact.annual_data[year]) {
                    sendVal = contact.annual_data[year].send_status || "";
                    recvVal = contact.annual_data[year].receive_status || "";
                }
                rowData[`send_${year}`] = sendVal;
                rowData[`recv_${year}`] = recvVal;
            });

            return rowData;
        });
    };

    // 送受履歴CSVエクスポート共通実行処理
    const runHistoryCsvExport = async (btn) => {
        // Blur active elements to commit edits in tabulator
        if (document.activeElement && document.activeElement.blur) {
            document.activeElement.blur();
        }

        if (!state.table && !historyTable) {
            alert("住所録を読み込んでください。");
            return;
        }

        const data = getHistoryExportData();
        if (!data || data.length === 0) {
            alert("エクスポートするデータがありません。");
            return;
        }

        const isModalOpen = historyModal && !historyModal.classList.contains("opacity-0") && historyTable;
        const baseYears = isModalOpen && historyModalYears.length > 0 ? historyModalYears : state.availableYears;
        const sortedYears = [...baseYears].sort((a, b) => b - a);
        const originalHtml = btn ? btn.innerHTML : "";
        const iconSize = btn && btn.id === "btn-history-export-csv" ? "w-4 h-4" : "w-3.5 h-3.5";

        try {
            if (btn) {
                btn.innerHTML = `<i data-lucide="loader-2" class="${iconSize} animate-spin"></i> 出力中...`;
                btn.disabled = true;
                if (typeof lucide !== "undefined") lucide.createIcons();
            }

            const res = await fetch("/api/export-history-csv", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ records: data, years: sortedYears })
            });

            if (res.ok) {
                const result = await res.json();
                if (result.success && result.path) {
                    alert(`CSVファイルを保存しました。\n${result.path}`);
                } else if (result.cancelled) {
                    // キャンセル時は通知不要
                } else if (result.error) {
                    alert("CSV出力に失敗しました: " + result.error);
                }
            } else {
                const err = await res.json();
                alert("CSV出力に失敗しました: " + (err.detail || err.error || "エラーが発生しました"));
            }
        } catch (e) {
            alert("エラーが発生しました: " + e.message);
        } finally {
            if (btn) {
                btn.innerHTML = originalHtml;
                btn.disabled = false;
                if (typeof lucide !== "undefined") lucide.createIcons();
            }
        }
    };

    document.getElementById("btn-history-export-csv")?.addEventListener("click", (e) => {
        runHistoryCsvExport(e.currentTarget);
    });

    document.getElementById("btn-csv-export")?.addEventListener("click", (e) => {
        runHistoryCsvExport(e.currentTarget);
    });


    document.getElementById("btn-history-export-excel").addEventListener("click", async () => {
        if (!historyTable) return;
        
        // Blur active elements to commit edits in tabulator
        if (document.activeElement && document.activeElement.blur) {
            document.activeElement.blur();
        }

        const data = historyTable.getData();
        const baseYears = historyModalYears.length > 0 ? historyModalYears : state.availableYears;
        const sortedYears = [...baseYears].sort((a, b) => b - a);

        try {
            const btn = document.getElementById("btn-history-export-excel");
            const originalHtml = btn.innerHTML;
            btn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> 追加中...`;
            btn.disabled = true;

            const res = await fetch("/api/save-history-sheet", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ records: data, years: sortedYears })
            });

            btn.innerHTML = originalHtml;
            btn.disabled = false;
            if (typeof lucide !== "undefined") lucide.createIcons();

            if (res.ok) {
                const result = await res.json();
                alert(`「${result.sheet_name}」のシートとして追加しました。`);
            } else {
                const err = await res.json();
                alert("シートの追加に失敗しました: " + err.detail);
            }
        } catch (e) {
            alert("エラーが発生しました: " + e.message);
        }
    });

    document.getElementById("btn-history-edit-save").addEventListener("click", async () => {
        if (!historyTable) return;

        // Blur active elements to commit edits in tabulator
        if (document.activeElement && document.activeElement.blur) {
            document.activeElement.blur();
        }
        
        const data = historyTable.getData();
        const yearsToSave = historyModalYears.length > 0 ? historyModalYears : state.availableYears;
        const updates_list = [];

        data.forEach(row => {
            const updates = {};
            let hasUpdate = false;
            yearsToSave.forEach(year => {
                const sendVal = row[`send_${year}`];
                const recvVal = row[`recv_${year}`];
                updates[year] = {
                    send_status: sendVal || "",
                    receive_status: recvVal || ""
                };
                hasUpdate = true;
            });

            if (hasUpdate) {
                updates_list.push({ id: row.id, updates: updates, stop_sending: row.stop_sending || "" });
            }
        });

        if (updates_list.length === 0) {
            closeHistoryModal();
            return;
        }

        try {
            const res = await fetch("/api/annual-history", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ updates_list: updates_list })
            });

            if (res.ok) {
                alert("送受履歴を保存しました。");
                closeHistoryModal();
                // Reload data to reflect changes
                if (state.currentFilePath) {
                    await loadContacts(state.currentYear);
                }
            } else {
                const err = await res.json();
                alert("保存に失敗しました: " + err.detail);
            }
        } catch (e) {
            console.error("History save error:", e);
            alert("通信エラーにより保存に失敗しました。");
        }
    });

    // ----------------------------------------------------
    // History Import Paste & Column Mapping Logic
    // ----------------------------------------------------
    const historyImportModal = document.getElementById("history-import-modal");
    const historyImportUnmatchedModal = document.getElementById("history-import-unmatched-modal");

    const VALID_SEND_STATUSES = new Set(["送", "喪送"]);
    const VALID_RECV_STATUSES = new Set(["受", "喪受"]);

    const historyImportState = {
        allRows: [],
        maxCols: 0,
        headerRows: 1,
        columnMappings: [],
        years: [],
        valueMappings: { send: {}, recv: {} },
        pendingMatchedUpdates: null,
        pendingMatchedRowCount: 0,
        pendingUnmatchedRows: [],
        pendingSelectedUnmatchedIndices: new Set(),
        pendingNewYears: []
    };

    function parseSpreadsheetText(rawText) {
        if (!rawText || !rawText.trim()) return [];
        const delimiter = rawText.includes("\t") ? "\t" : ",";
        const rows = [];
        let currentRow = [];
        let currentCell = "";
        let inQuotes = false;

        for (let i = 0; i < rawText.length; i++) {
            const ch = rawText[i];
            const nextCh = rawText[i + 1];

            if (inQuotes) {
                if (ch === '"' && nextCh === '"') {
                    currentCell += '"';
                    i++;
                } else if (ch === '"') {
                    inQuotes = false;
                } else {
                    currentCell += ch;
                }
            } else {
                if (ch === '"' && currentCell === "") {
                    inQuotes = true;
                } else if (ch === delimiter) {
                    currentRow.push(currentCell);
                    currentCell = "";
                } else if (ch === "\r" || ch === "\n") {
                    if (ch === "\r" && nextCh === "\n") {
                        i++;
                    }
                    currentRow.push(currentCell);
                    rows.push(currentRow);
                    currentRow = [];
                    currentCell = "";
                } else {
                    currentCell += ch;
                }
            }
        }
        if (currentCell.length > 0 || currentRow.length > 0) {
            currentRow.push(currentCell);
            rows.push(currentRow);
        }

        const trimmedRows = rows
            .map(r => r.map(c => String(c || "").trim()))
            .filter(r => r.some(c => c !== ""));

        if (trimmedRows.length === 0) return [];

        const maxCols = Math.max(...trimmedRows.map(r => r.length));
        return trimmedRows.map(r => {
            if (r.length < maxCols) {
                return [...r, ...Array(maxCols - r.length).fill("")];
            }
            return r;
        });
    }

    function detectHistoryHeadersAndMappings(rows, baseYears) {
        const yearsSet = new Set(baseYears);
        const maxCols = rows[0] ? rows[0].length : 0;

        const extractYear = (text) => {
            const m = String(text || "").match(/(19|20)\d{2}/);
            return m ? Number(m[0]) : null;
        };

        const classifyStatus = (text) => {
            const t = String(text || "").trim();
            if (!t) return null;
            if (t.includes("送付")) return "send";
            if (t.includes("受取")) return "recv";
            return null;
        };

        const classifyNameOrAddr = (text) => {
            const t = String(text || "").trim();
            if (!t) return null;
            if (/^(氏名|お名前|名前|宛名|氏名\(漢字\)|氏名（漢字）)$/.test(t) || (t.includes("氏名") && !t.includes("フリガナ") && !t.includes("カナ"))) {
                return "name";
            }
            if (/^(住所|ご住所)$/.test(t)) return "address_exact";
            if (/^(住所1|ご住所1)$/.test(t)) return "address_fallback";
            return null;
        };

        // 1. Check 2-row header pattern
        if (rows.length >= 2) {
            const row0 = rows[0];
            const row1 = rows[1];
            const twoRowMappings = Array(maxCols).fill("");
            const used = new Set();
            let hasTwoRowStatus = false;
            let lastRow0Year = null;

            const hasExactAddr = row0.some(c => classifyNameOrAddr(c) === "address_exact") ||
                                 row1.some(c => classifyNameOrAddr(c) === "address_exact");

            for (let c = 0; c < maxCols; c++) {
                const c0 = row0[c] || "";
                const c1 = row1[c] || "";
                const y0 = extractYear(c0);
                if (y0 !== null) {
                    lastRow0Year = y0;
                } else if (c0.trim() !== "") {
                    lastRow0Year = null;
                }

                const status1 = classifyStatus(c1);
                const status0 = classifyStatus(c0);
                const resolvedYear = y0 !== null ? y0 : (c0.trim() === "" ? lastRow0Year : null);

                if (status1 && !status0 && resolvedYear !== null) {
                    const key = `${status1}_${resolvedYear}`;
                    yearsSet.add(resolvedYear);
                    if (!used.has(key)) {
                        twoRowMappings[c] = key;
                        used.add(key);
                        hasTwoRowStatus = true;
                    }
                    continue;
                }

                const na0 = classifyNameOrAddr(c0);
                const na1 = classifyNameOrAddr(c1);
                const na = na1 || na0;
                if (na === "name" && !used.has("name")) {
                    twoRowMappings[c] = "name";
                    used.add("name");
                } else if ((na === "address_exact" || (na === "address_fallback" && !hasExactAddr)) && !used.has("address")) {
                    twoRowMappings[c] = "address";
                    used.add("address");
                }
            }

            if (hasTwoRowStatus) {
                return {
                    headerRows: 2,
                    mappings: twoRowMappings,
                    years: [...yearsSet].sort((a, b) => b - a)
                };
            }
        }

        // 2. Check 1-row header pattern
        if (rows.length >= 1) {
            const row0 = rows[0];
            const oneRowMappings = Array(maxCols).fill("");
            const used = new Set();
            let matchedAny = false;
            const hasExactAddr = row0.some(c => classifyNameOrAddr(c) === "address_exact");

            for (let c = 0; c < maxCols; c++) {
                const cell = row0[c] || "";
                const na = classifyNameOrAddr(cell);
                if (na === "name" && !used.has("name")) {
                    oneRowMappings[c] = "name";
                    used.add("name");
                    matchedAny = true;
                    continue;
                }
                if ((na === "address_exact" || (na === "address_fallback" && !hasExactAddr)) && !used.has("address")) {
                    oneRowMappings[c] = "address";
                    used.add("address");
                    matchedAny = true;
                    continue;
                }

                const yr = extractYear(cell);
                if (yr !== null) {
                    const t = cell.trim();
                    let statusType = null;
                    if (t.includes("送付") || /(?:^|[\s_年])送$/.test(t)) {
                        statusType = "send";
                    } else if (t.includes("受取") || /(?:^|[\s_年])受$/.test(t)) {
                        statusType = "recv";
                    }
                    if (statusType) {
                        yearsSet.add(yr);
                        const key = `${statusType}_${yr}`;
                        if (!used.has(key)) {
                            oneRowMappings[c] = key;
                            used.add(key);
                            matchedAny = true;
                        }
                    }
                }
            }

            if (matchedAny) {
                return {
                    headerRows: 1,
                    mappings: oneRowMappings,
                    years: [...yearsSet].sort((a, b) => b - a)
                };
            }
        }

        return {
            headerRows: 0,
            mappings: Array(maxCols).fill(""),
            years: [...yearsSet].sort((a, b) => b - a)
        };
    }

    function getHistoryImportFieldOptions(years) {
        const opts = [
            { value: "", label: "（割り当てなし）" },
            { value: "name", label: "氏名" },
            { value: "address", label: "住所" }
        ];
        const sortedYears = [...years].sort((a, b) => b - a);
        sortedYears.forEach(y => {
            opts.push({ value: `send_${y}`, label: `${y}年 送付状況` });
            opts.push({ value: `recv_${y}`, label: `${y}年 受取状況` });
        });
        return opts;
    }

    function getHistoryImportDuplicateFields() {
        const counts = {};
        historyImportState.columnMappings.forEach(field => {
            if (field) {
                counts[field] = (counts[field] || 0) + 1;
            }
        });
        return Object.keys(counts).filter(field => counts[field] > 1);
    }

    function updateHistoryImportSelectStyles() {
        const thead = document.getElementById("history-import-preview-thead");
        if (!thead) return;
        const duplicateFields = getHistoryImportDuplicateFields();
        const selects = thead.querySelectorAll("select[data-col-index]");

        selects.forEach(sel => {
            const val = sel.value;
            if (!val) {
                sel.className = "w-full bg-gray-950 border border-gray-700 text-xs px-2 py-1.5 rounded-lg text-gray-400 focus:outline-none focus:border-emerald-400 transition-colors";
            } else if (duplicateFields.includes(val)) {
                sel.className = "w-full bg-red-950/70 border border-red-500 text-xs px-2 py-1.5 rounded-lg text-red-200 font-semibold focus:outline-none transition-colors ring-1 ring-red-500/50";
            } else {
                sel.className = "w-full bg-emerald-950/60 border border-emerald-500 text-xs px-2 py-1.5 rounded-lg text-emerald-200 font-semibold focus:outline-none transition-colors";
            }
        });
    }

    function updateHistoryImportSummary() {
        const summaryEl = document.getElementById("history-import-mapped-summary");
        if (!summaryEl) return;

        const fieldOptions = getHistoryImportFieldOptions(historyImportState.years);
        const mappings = historyImportState.columnMappings;
        const mappedFields = mappings.filter(m => m !== "");
        const duplicateFields = getHistoryImportDuplicateFields();
        const hasName = mappings.includes("name");
        const hasAddress = mappings.includes("address");
        const hasStatus = mappings.some(m => m.startsWith("send_") || m.startsWith("recv_"));

        const getLabel = (f) => {
            const opt = fieldOptions.find(o => o.value === f);
            return opt ? opt.label : f;
        };

        if (duplicateFields.length > 0) {
            const duplicateLabels = duplicateFields.map(f => `「${getLabel(f)}」`);
            summaryEl.textContent = `⚠️ エラー: ${duplicateLabels.join("、")} が重複して選択されています`;
            summaryEl.className = "text-red-400 font-semibold animate-pulse truncate";
        } else if (mappedFields.length === 0) {
            summaryEl.textContent = "マッピング状況: 未割り当て";
            summaryEl.className = "text-gray-500 font-medium truncate";
        } else if (!hasName) {
            summaryEl.textContent = "マッピング状況: ⚠️ 「氏名」が未割り当てです";
            summaryEl.className = "text-amber-400 font-medium truncate";
        } else if (!hasStatus) {
            summaryEl.textContent = "マッピング状況: ⚠️ 「20XX年 送付状況 / 受取状況」が1つ以上必要です";
            summaryEl.className = "text-amber-400 font-medium truncate";
        } else {
            const labels = mappedFields.map(getLabel);
            const addrNote = hasAddress ? "" : "（※住所未指定: 氏名のみで照合）";
            summaryEl.textContent = `マッピング状況: ${labels.join("、")}${addrNote}`;
            summaryEl.className = hasAddress ? "text-emerald-400 font-medium truncate" : "text-amber-300 font-medium truncate";
        }
    }

    function updateHistoryImportTargetCount() {
        const countEl = document.getElementById("history-import-target-count");
        if (!countEl) return;
        const total = historyImportState.allRows.length;
        const count = Math.max(0, total - historyImportState.headerRows);
        countEl.textContent = count.toLocaleString();
    }

    function guessStatusValueMapping(type, rawVal) {
        const val = String(rawVal || "").trim();
        if (!val) return "";
        if (type === "send") {
            if (val === "送" || val === "送付" || val === "出") return "送";
            if (val === "喪送" || val === "喪中送付" || val === "喪" || val === "喪中") return "喪送";
            return "";
        }
        if (type === "recv") {
            if (val === "受" || val === "受取") return "受";
            if (val === "喪受" || val === "喪中受取" || val === "喪" || val === "喪中") return "喪受";
            return "";
        }
        return "";
    }

    function collectMappedStatusValues() {
        const { allRows, maxCols, headerRows, columnMappings, valueMappings } = historyImportState;
        const sendSet = new Set();
        const recvSet = new Set();

        for (let r = headerRows; r < allRows.length; r++) {
            const row = allRows[r];
            for (let c = 0; c < maxCols; c++) {
                const field = columnMappings[c];
                if (!field) continue;
                const val = String(row[c] || "").trim();
                if (!val) continue;
                if (field.startsWith("send_")) {
                    sendSet.add(val);
                    if (!(val in valueMappings.send)) {
                        valueMappings.send[val] = guessStatusValueMapping("send", val);
                    }
                } else if (field.startsWith("recv_")) {
                    recvSet.add(val);
                    if (!(val in valueMappings.recv)) {
                        valueMappings.recv[val] = guessStatusValueMapping("recv", val);
                    }
                }
            }
        }

        return {
            sendValues: [...sendSet],
            recvValues: [...recvSet]
        };
    }

    function resolveMappedStatusValue(type, rawVal) {
        const trimmed = String(rawVal || "").trim();
        if (!trimmed) return "";
        const mapped = historyImportState.valueMappings?.[type]?.[trimmed] ?? "";
        if (type === "send") {
            return VALID_SEND_STATUSES.has(mapped) ? mapped : "";
        }
        if (type === "recv") {
            return VALID_RECV_STATUSES.has(mapped) ? mapped : "";
        }
        return "";
    }

    function renderHistoryImportValueMappingPanel() {
        const panel = document.getElementById("history-import-value-mapping-panel");
        const body = document.getElementById("history-import-value-mapping-body");
        if (!panel || !body) return;

        const { sendValues, recvValues } = collectMappedStatusValues();
        if (sendValues.length === 0 && recvValues.length === 0) {
            panel.classList.add("hidden");
            body.innerHTML = "";
            return;
        }

        panel.classList.remove("hidden");
        body.innerHTML = "";

        const updateChipSelectStyle = (sel) => {
            if (sel.value) {
                sel.className = "bg-emerald-950/70 border border-emerald-500 text-xs px-2 py-0.5 rounded text-emerald-200 font-semibold focus:outline-none cursor-pointer";
            } else {
                sel.className = "bg-amber-950/40 border border-amber-700/70 text-xs px-2 py-0.5 rounded text-amber-300 focus:outline-none cursor-pointer";
            }
        };

        const renderGroup = (type, title, values, options) => {
            if (values.length === 0) return;

            const groupEl = document.createElement("div");
            groupEl.className = "flex flex-wrap items-center gap-2";

            const labelEl = document.createElement("span");
            labelEl.className = "text-[11px] font-bold text-gray-300 min-w-[100px] shrink-0";
            labelEl.textContent = title;
            groupEl.appendChild(labelEl);

            values.forEach(rawVal => {
                const chip = document.createElement("div");
                chip.className = "flex items-center gap-1.5 px-2 py-1 rounded-md bg-gray-900 border border-gray-800 text-xs";

                const rawSpan = document.createElement("span");
                rawSpan.className = "font-mono text-gray-200 max-w-[140px] truncate";
                rawSpan.textContent = rawVal;
                rawSpan.title = rawVal;
                chip.appendChild(rawSpan);

                const arrow = document.createElement("span");
                arrow.className = "text-gray-500 text-[11px]";
                arrow.textContent = "→";
                chip.appendChild(arrow);

                const select = document.createElement("select");
                options.forEach(opt => {
                    const optEl = document.createElement("option");
                    optEl.value = opt.value;
                    optEl.textContent = opt.label;
                    if ((historyImportState.valueMappings[type][rawVal] ?? "") === opt.value) {
                        optEl.selected = true;
                    }
                    select.appendChild(optEl);
                });
                updateChipSelectStyle(select);

                select.addEventListener("change", (e) => {
                    historyImportState.valueMappings[type][rawVal] = e.target.value;
                    updateChipSelectStyle(select);
                    renderHistoryImportPreviewBody();
                    updateHistoryImportSummary();
                });

                chip.appendChild(select);
                groupEl.appendChild(chip);
            });

            body.appendChild(groupEl);
        };

        renderGroup("send", "送付状況の変換:", sendValues, [
            { value: "", label: "反映しない" },
            { value: "送", label: "送" },
            { value: "喪送", label: "喪送" }
        ]);
        renderGroup("recv", "受取状況の変換:", recvValues, [
            { value: "", label: "反映しない" },
            { value: "受", label: "受" },
            { value: "喪受", label: "喪受" }
        ]);
    }

    function renderHistoryImportPreviewBody() {
        const tbody = document.getElementById("history-import-preview-tbody");
        if (!tbody) return;

        tbody.innerHTML = "";

        const { allRows, maxCols, headerRows, columnMappings } = historyImportState;
        if (!allRows || allRows.length === 0) return;

        const startRowIdx = headerRows;
        const previewData = allRows.slice(startRowIdx, startRowIdx + 100);

        previewData.forEach((row, rIdx) => {
            const tr = document.createElement("tr");
            tr.className = "hover:bg-gray-800/50 transition-colors border-b border-gray-800/60";

            const tdNum = document.createElement("td");
            tdNum.className = "p-2 text-center text-[10px] text-gray-500 font-mono border-r border-gray-800/80 bg-gray-950/40 sticky left-0";
            tdNum.textContent = startRowIdx + rIdx + 1;
            tr.appendChild(tdNum);

            for (let c = 0; c < maxCols; c++) {
                const td = document.createElement("td");
                td.className = "p-2 border-r border-gray-800/60 text-xs text-gray-300 max-w-[220px] truncate";
                const val = row[c] || "";
                const field = columnMappings[c] || "";

                if (!val) {
                    td.innerHTML = '<span class="text-gray-600 select-none">—</span>';
                } else if (field.startsWith("send_") || field.startsWith("recv_")) {
                    const type = field.startsWith("send_") ? "send" : "recv";
                    const resolved = resolveMappedStatusValue(type, val);
                    td.title = resolved ? `${val} → ${resolved}` : `${val}（反映しない）`;

                    if (resolved === val) {
                        const span = document.createElement("span");
                        if (resolved === "送") span.className = "text-blue-400 font-bold";
                        else if (resolved === "受") span.className = "text-green-400 font-bold";
                        else span.className = "text-gray-300 font-bold";
                        span.textContent = val;
                        td.appendChild(span);
                    } else if (resolved !== "") {
                        const rawSpan = document.createElement("span");
                        rawSpan.className = "text-gray-400";
                        rawSpan.textContent = val;
                        td.appendChild(rawSpan);

                        const badge = document.createElement("span");
                        badge.className = "ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-950/70 text-emerald-300 border border-emerald-700/60";
                        badge.textContent = `→ ${resolved}`;
                        td.appendChild(badge);
                    } else {
                        const rawSpan = document.createElement("span");
                        rawSpan.className = "text-gray-500 line-through";
                        rawSpan.textContent = val;
                        td.appendChild(rawSpan);

                        const badge = document.createElement("span");
                        badge.className = "ml-1.5 px-1.5 py-0.5 rounded text-[10px] bg-gray-800 text-gray-400 border border-gray-700";
                        badge.textContent = "反映しない";
                        td.appendChild(badge);
                    }
                } else {
                    td.textContent = val;
                    td.title = val;
                }
                tr.appendChild(td);
            }
            tbody.appendChild(tr);
        });
    }

    function renderHistoryImportPreviewTable() {
        const thead = document.getElementById("history-import-preview-thead");
        const tbody = document.getElementById("history-import-preview-tbody");
        if (!thead || !tbody) return;

        thead.innerHTML = "";
        tbody.innerHTML = "";

        const { allRows, maxCols, headerRows, columnMappings, years } = historyImportState;
        if (!allRows || allRows.length === 0) return;

        const fieldOptions = getHistoryImportFieldOptions(years);

        // Header: Select Boxes
        const trSelect = document.createElement("tr");
        trSelect.className = "bg-gray-900 border-b border-gray-700";

        const thRowNum = document.createElement("th");
        thRowNum.className = "p-2.5 text-center text-[11px] text-gray-500 font-normal w-12 border-r border-gray-800 bg-gray-950/60 sticky left-0 z-20";
        thRowNum.textContent = "設定";
        trSelect.appendChild(thRowNum);

        for (let c = 0; c < maxCols; c++) {
            const th = document.createElement("th");
            th.className = "p-2.5 border-r border-gray-800 min-w-[165px] align-top bg-gray-900";

            const colNumLabel = document.createElement("div");
            colNumLabel.className = "text-[10px] text-gray-400 font-mono mb-1 truncate";
            let headerHint = "";
            if (headerRows === 1 && allRows[0] && allRows[0][c]) {
                headerHint = ` (${allRows[0][c]})`;
            } else if (headerRows === 2) {
                const hParts = [];
                if (allRows[0] && allRows[0][c]) hParts.push(allRows[0][c]);
                if (allRows[1] && allRows[1][c]) hParts.push(allRows[1][c]);
                if (hParts.length > 0) headerHint = ` (${hParts.join(" / ")})`;
            }
            colNumLabel.textContent = `列 ${c + 1}${headerHint}`;
            colNumLabel.title = colNumLabel.textContent;
            th.appendChild(colNumLabel);

            const select = document.createElement("select");
            select.dataset.colIndex = c;

            fieldOptions.forEach(opt => {
                const optEl = document.createElement("option");
                optEl.value = opt.value;
                optEl.textContent = opt.label;
                if (columnMappings[c] === opt.value) {
                    optEl.selected = true;
                }
                select.appendChild(optEl);
            });

            select.addEventListener("change", (e) => {
                columnMappings[c] = e.target.value;
                updateHistoryImportSelectStyles();
                renderHistoryImportValueMappingPanel();
                renderHistoryImportPreviewBody();
                updateHistoryImportSummary();
            });

            th.appendChild(select);
            trSelect.appendChild(th);
        }
        thead.appendChild(trSelect);

        updateHistoryImportSelectStyles();
        renderHistoryImportValueMappingPanel();
        renderHistoryImportPreviewBody();
        updateHistoryImportSummary();
        updateHistoryImportTargetCount();
    }

    function setHistoryImportView(hasData) {
        const pasteZone = document.getElementById("history-import-paste-zone");
        const gridZone = document.getElementById("history-import-grid-zone");
        const btnClear = document.getElementById("btn-history-import-clear");
        const btnSubmit = document.getElementById("btn-history-import-submit");
        const rowBadge = document.getElementById("history-import-row-badge");

        if (hasData) {
            pasteZone?.classList.add("hidden");
            gridZone?.classList.remove("hidden");
            btnClear?.classList.remove("hidden");
            if (btnSubmit) btnSubmit.disabled = false;
            if (rowBadge) rowBadge.textContent = `${historyImportState.allRows.length.toLocaleString()}行`;
        } else {
            pasteZone?.classList.remove("hidden");
            gridZone?.classList.add("hidden");
            btnClear?.classList.add("hidden");
            if (btnSubmit) btnSubmit.disabled = true;
            if (rowBadge) rowBadge.textContent = "0行";
            const countEl = document.getElementById("history-import-target-count");
            if (countEl) countEl.textContent = "0";
            const summaryEl = document.getElementById("history-import-mapped-summary");
            if (summaryEl) {
                summaryEl.textContent = "マッピング状況: 未割り当て";
                summaryEl.className = "text-gray-500 font-medium truncate";
            }
        }
    }

    function loadHistoryPasteText(rawText) {
        const rows = parseSpreadsheetText(rawText);
        if (rows.length === 0) {
            return false;
        }

        const baseYears = [
            ...new Set([
                ...(historyModalYears.length > 0 ? historyModalYears : state.availableYears),
                ...(historyImportState.years || [])
            ])
        ];
        const detected = detectHistoryHeadersAndMappings(rows, baseYears);

        historyImportState.allRows = rows;
        historyImportState.maxCols = rows[0].length;
        historyImportState.headerRows = detected.headerRows;
        historyImportState.columnMappings = detected.mappings;
        historyImportState.years = detected.years;
        historyImportState.valueMappings = { send: {}, recv: {} };
        historyImportState.pendingMatchedUpdates = null;
        historyImportState.pendingMatchedRowCount = 0;
        historyImportState.pendingUnmatchedRows = [];
        historyImportState.pendingSelectedUnmatchedIndices = new Set();
        historyImportState.pendingNewYears = [];

        const selectHeaderRows = document.getElementById("select-history-import-header-rows");
        if (selectHeaderRows) {
            selectHeaderRows.value = String(detected.headerRows);
        }

        setHistoryImportView(true);
        renderHistoryImportPreviewTable();
        if (typeof lucide !== "undefined") lucide.createIcons();
        return true;
    }

    function resetHistoryImportModal() {
        historyImportState.allRows = [];
        historyImportState.maxCols = 0;
        historyImportState.headerRows = 1;
        historyImportState.columnMappings = [];
        historyImportState.years = [...(historyModalYears.length > 0 ? historyModalYears : state.availableYears)].sort((a, b) => b - a);
        historyImportState.valueMappings = { send: {}, recv: {} };
        historyImportState.pendingMatchedUpdates = null;
        historyImportState.pendingMatchedRowCount = 0;
        historyImportState.pendingUnmatchedRows = [];
        historyImportState.pendingSelectedUnmatchedIndices = new Set();
        historyImportState.pendingNewYears = [];

        const pasteInput = document.getElementById("history-import-paste-input");
        if (pasteInput) pasteInput.value = "";
        const addYearInput = document.getElementById("input-history-import-add-year");
        if (addYearInput) addYearInput.value = "";
        const selectHeaderRows = document.getElementById("select-history-import-header-rows");
        if (selectHeaderRows) selectHeaderRows.value = "1";

        const valueMappingPanel = document.getElementById("history-import-value-mapping-panel");
        const valueMappingBody = document.getElementById("history-import-value-mapping-body");
        if (valueMappingPanel) valueMappingPanel.classList.add("hidden");
        if (valueMappingBody) valueMappingBody.innerHTML = "";

        const thead = document.getElementById("history-import-preview-thead");
        const tbody = document.getElementById("history-import-preview-tbody");
        if (thead) thead.innerHTML = "";
        if (tbody) tbody.innerHTML = "";

        setHistoryImportView(false);
    }

    const openHistoryImportModal = () => {
        if (!historyImportModal) return;
        resetHistoryImportModal();
        historyImportModal.classList.remove("opacity-0", "pointer-events-none");
        historyImportModal.querySelector(".modal-inner")?.classList.remove("scale-95");
        if (typeof lucide !== "undefined") lucide.createIcons();
        setTimeout(() => {
            document.getElementById("history-import-paste-input")?.focus();
        }, 50);
    };

    const closeHistoryImportModal = () => {
        if (!historyImportModal) return;
        historyImportModal.classList.add("opacity-0", "pointer-events-none");
        historyImportModal.querySelector(".modal-inner")?.classList.add("scale-95");
    };

    const openHistoryUnmatchedModal = () => {
        if (!historyImportUnmatchedModal) return;
        historyImportUnmatchedModal.classList.remove("opacity-0", "pointer-events-none");
        historyImportUnmatchedModal.querySelector(".modal-inner")?.classList.remove("scale-95");
        if (typeof lucide !== "undefined") lucide.createIcons();
    };

    const closeHistoryUnmatchedModal = () => {
        if (!historyImportUnmatchedModal) return;
        historyImportUnmatchedModal.classList.add("opacity-0", "pointer-events-none");
        historyImportUnmatchedModal.querySelector(".modal-inner")?.classList.add("scale-95");
    };

    document.getElementById("btn-history-import")?.addEventListener("click", () => {
        if (!historyTable) {
            alert("送受履歴変更の表が読み込まれていません。");
            return;
        }
        openHistoryImportModal();
    });

    document.getElementById("btn-history-import-close")?.addEventListener("click", closeHistoryImportModal);
    document.getElementById("btn-history-import-cancel")?.addEventListener("click", closeHistoryImportModal);

    document.getElementById("btn-history-import-clear")?.addEventListener("click", () => {
        resetHistoryImportModal();
        document.getElementById("history-import-paste-input")?.focus();
    });

    const historyPasteInput = document.getElementById("history-import-paste-input");
    if (historyPasteInput) {
        historyPasteInput.addEventListener("paste", (e) => {
            const text = e.clipboardData ? e.clipboardData.getData("text/plain") : "";
            if (text && text.trim()) {
                e.preventDefault();
                historyPasteInput.value = text;
                loadHistoryPasteText(text);
            }
        });

        historyPasteInput.addEventListener("input", () => {
            const val = historyPasteInput.value;
            if (val && val.trim() && (val.includes("\n") || val.includes("\t") || val.includes(","))) {
                loadHistoryPasteText(val);
            }
        });
    }

    document.getElementById("btn-history-import-clipboard")?.addEventListener("click", async () => {
        try {
            if (!navigator.clipboard || !navigator.clipboard.readText) {
                alert("このブラウザではクリップボードの直接読み取りに対応していません。下の入力欄に Ctrl+V で貼り付けてください。");
                document.getElementById("history-import-paste-input")?.focus();
                return;
            }
            const text = await navigator.clipboard.readText();
            if (!text || !text.trim()) {
                alert("クリップボードにテキストデータがありません。Excelなどで表をコピーしてからお試しください。");
                return;
            }
            if (historyPasteInput) historyPasteInput.value = text;
            if (!loadHistoryPasteText(text)) {
                alert("有効な表データが見つかりませんでした。");
            }
        } catch (err) {
            console.warn("Clipboard read failed:", err);
            alert("クリップボードの読み取りが許可されていません。下の入力欄をクリックして Ctrl+V で貼り付けてください。");
            document.getElementById("history-import-paste-input")?.focus();
        }
    });

    document.getElementById("select-history-import-header-rows")?.addEventListener("change", (e) => {
        historyImportState.headerRows = Number(e.target.value) || 0;
        renderHistoryImportPreviewTable();
    });

    const handleAddImportYear = () => {
        const input = document.getElementById("input-history-import-add-year");
        if (!input) return;
        const yr = parseInt(input.value, 10);
        if (isNaN(yr) || yr < 1990 || yr > 2099) {
            alert("1990〜2099の西暦（4桁）を入力してください。");
            input.focus();
            return;
        }
        if (!historyImportState.years.includes(yr)) {
            historyImportState.years.push(yr);
            historyImportState.years.sort((a, b) => b - a);
        }
        input.value = "";
        if (historyImportState.allRows.length > 0) {
            renderHistoryImportPreviewTable();
        } else {
            alert(`${yr}年 を列選択肢に追加しました。表を貼り付けると選択できるようになります。`);
        }
    };

    document.getElementById("btn-history-import-add-year")?.addEventListener("click", handleAddImportYear);
    document.getElementById("input-history-import-add-year")?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            handleAddImportYear();
        }
    });

    function normalizeMatchText(text) {
        return String(text || "").replace(/[\s　]+/g, "").trim();
    }

    function normalizeMatchTextLoose(text) {
        return normalizeMatchText(text)
            .replace(/[０-９]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
            .replace(/[Ａ-Ｚａ-ｚ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
            .replace(/[－ー―‐−]/g, "-");
    }

    function runHistoryImportMatch() {
        const { allRows, maxCols, headerRows, columnMappings } = historyImportState;
        const contacts = historyTable.getData().map(row => {
            const rawAddr = ((row.address1 || "") + (row.address2 || "")) || row.address || "";
            return {
                id: row.id,
                name: row.name || "",
                address: row.address || rawAddr,
                normName: normalizeMatchText(row.name),
                normAddr: normalizeMatchText(rawAddr),
                looseAddr: normalizeMatchTextLoose(rawAddr)
            };
        });

        const nameColIdx = columnMappings.indexOf("name");
        const addrColIdx = columnMappings.indexOf("address");
        const statusCols = [];
        const importedYearsSet = new Set();

        for (let c = 0; c < maxCols; c++) {
            const field = columnMappings[c];
            if (!field) continue;
            if (field.startsWith("send_")) {
                const yr = Number(field.slice(5));
                statusCols.push({ colIdx: c, type: "send", year: yr, field });
                importedYearsSet.add(yr);
            } else if (field.startsWith("recv_")) {
                const yr = Number(field.slice(5));
                statusCols.push({ colIdx: c, type: "recv", year: yr, field });
                importedYearsSet.add(yr);
            }
        }

        const matchedUpdates = new Map();
        const unmatchedRows = [];
        let matchedRowCount = 0;

        const extractRowStatusUpdates = (row) => {
            const updates = {};
            statusCols.forEach(({ colIdx, type, field }) => {
                const rawCell = row[colIdx] || "";
                const resolved = resolveMappedStatusValue(type, rawCell);
                if (resolved !== "") {
                    updates[field] = resolved;
                }
            });
            return updates;
        };

        for (let r = headerRows; r < allRows.length; r++) {
            const row = allRows[r];
            const rowNum = r + 1;

            // Check if all mapped columns are empty
            const hasAnyMappedValue = columnMappings.some((field, c) => field && String(row[c] || "").trim() !== "");
            if (!hasAnyMappedValue) continue;

            const rawName = nameColIdx >= 0 ? (row[nameColIdx] || "") : "";
            const rawAddr = addrColIdx >= 0 ? (row[addrColIdx] || "") : "";
            const normName = normalizeMatchText(rawName);
            const normAddr = normalizeMatchText(rawAddr);
            const looseAddr = normalizeMatchTextLoose(rawAddr);

            if (!normName) {
                unmatchedRows.push({
                    rowNum,
                    name: rawName,
                    address: rawAddr,
                    reason: "氏名が空です",
                    nameOnlyCandidate: null,
                    statusUpdates: {}
                });
                continue;
            }

            const nameCandidates = contacts.filter(c => c.normName === normName);
            if (nameCandidates.length === 0) {
                unmatchedRows.push({
                    rowNum,
                    name: rawName,
                    address: rawAddr,
                    reason: "氏名が一致する宛名が見つかりません",
                    nameOnlyCandidate: null,
                    statusUpdates: {}
                });
                continue;
            }

            let matchedContact = null;

            if (addrColIdx >= 0 && normAddr) {
                const exactMatches = nameCandidates.filter(c =>
                    c.normAddr === normAddr || c.looseAddr === looseAddr
                );
                if (exactMatches.length === 1) {
                    matchedContact = exactMatches[0];
                } else if (exactMatches.length > 1) {
                    unmatchedRows.push({
                        rowNum,
                        name: rawName,
                        address: rawAddr,
                        reason: "一致する宛名が複数あるため特定できません",
                        nameOnlyCandidate: null,
                        statusUpdates: {}
                    });
                    continue;
                } else {
                    const partialMatches = nameCandidates.filter(c =>
                        (c.normAddr && (c.normAddr.includes(normAddr) || normAddr.includes(c.normAddr))) ||
                        (c.looseAddr && (c.looseAddr.includes(looseAddr) || looseAddr.includes(c.looseAddr)))
                    );
                    if (partialMatches.length === 1) {
                        matchedContact = partialMatches[0];
                    } else if (partialMatches.length === 0) {
                        const nameOnlyCandidate = nameCandidates.length === 1 ? {
                            id: nameCandidates[0].id,
                            name: nameCandidates[0].name,
                            address: nameCandidates[0].address
                        } : null;
                        unmatchedRows.push({
                            rowNum,
                            name: rawName,
                            address: rawAddr,
                            reason: "住所が一致する宛名が見つかりません",
                            nameOnlyCandidate,
                            statusUpdates: nameOnlyCandidate ? extractRowStatusUpdates(row) : {}
                        });
                        continue;
                    } else {
                        unmatchedRows.push({
                            rowNum,
                            name: rawName,
                            address: rawAddr,
                            reason: "一致する宛名が複数あるため特定できません",
                            nameOnlyCandidate: null,
                            statusUpdates: {}
                        });
                        continue;
                    }
                }
            } else {
                if (nameCandidates.length === 1) {
                    matchedContact = nameCandidates[0];
                } else {
                    unmatchedRows.push({
                        rowNum,
                        name: rawName,
                        address: rawAddr,
                        reason: "同姓同名のため住所なしでは特定できません",
                        nameOnlyCandidate: null,
                        statusUpdates: {}
                    });
                    continue;
                }
            }

            matchedRowCount++;
            const existingObj = matchedUpdates.get(matchedContact.id) || {};
            Object.assign(existingObj, extractRowStatusUpdates(row));
            matchedUpdates.set(matchedContact.id, existingObj);
        }

        const newYears = [...importedYearsSet]
            .filter(y => !historyModalYears.includes(y))
            .sort((a, b) => b - a);

        return { matchedUpdates, matchedRowCount, unmatchedRows, newYears };
    }

    function applyHistoryImportToTable(matchedUpdates, newYears) {
        if (!historyTable || !matchedUpdates) return;

        const sanitizePatch = (patch) => {
            const clean = {};
            if (!patch) return clean;
            Object.entries(patch).forEach(([k, v]) => {
                if (k.startsWith("send_") && VALID_SEND_STATUSES.has(v)) {
                    clean[k] = v;
                } else if (k.startsWith("recv_") && VALID_RECV_STATUSES.has(v)) {
                    clean[k] = v;
                }
            });
            return clean;
        };

        let reflectedCount = 0;

        if (newYears && newYears.length > 0) {
            historyModalYears = [...new Set([...historyModalYears, ...newYears])].sort((a, b) => b - a);
            const updatedAllData = historyTable.getData().map(row => {
                const updated = { ...row };
                newYears.forEach(y => {
                    if (updated[`send_${y}`] === undefined) updated[`send_${y}`] = "";
                    if (updated[`recv_${y}`] === undefined) updated[`recv_${y}`] = "";
                });
                const cleanPatch = sanitizePatch(matchedUpdates.get(row.id));
                if (Object.keys(cleanPatch).length > 0) {
                    Object.assign(updated, cleanPatch);
                    reflectedCount++;
                }
                return updated;
            });
            historyTable.setColumns(buildHistoryTableColumns(historyModalYears));
            historyTable.replaceData(updatedAllData);
        } else {
            const rowsToUpdate = [];
            matchedUpdates.forEach((fields, id) => {
                const cleanPatch = sanitizePatch(fields);
                if (Object.keys(cleanPatch).length > 0) {
                    rowsToUpdate.push({ id, ...cleanPatch });
                }
            });
            reflectedCount = rowsToUpdate.length;
            if (rowsToUpdate.length > 0) {
                historyTable.updateData(rowsToUpdate);
            }
        }

        closeHistoryImportModal();
        alert(`${reflectedCount} 件の宛名の送受履歴を表に反映しました。\n\n※Excelファイルに保存するには、送受履歴変更画面の「変更を保存」をクリックしてください。`);
    }

    function mergeUnmatchedSelections(baseMatchedUpdates, unmatchedRows, selectedIndices) {
        const mergedUpdates = new Map();
        if (baseMatchedUpdates) {
            baseMatchedUpdates.forEach((fields, id) => {
                mergedUpdates.set(id, { ...fields });
            });
        }
        if (selectedIndices && unmatchedRows) {
            selectedIndices.forEach(idx => {
                const item = unmatchedRows[idx];
                if (item && item.nameOnlyCandidate) {
                    const targetId = item.nameOnlyCandidate.id;
                    const existingObj = mergedUpdates.get(targetId) || {};
                    Object.assign(existingObj, item.statusUpdates || {});
                    mergedUpdates.set(targetId, existingObj);
                }
            });
        }
        return mergedUpdates;
    }

    function updateUnmatchedModalSummaryAndControls() {
        const { pendingMatchedUpdates, pendingMatchedRowCount, pendingUnmatchedRows, pendingSelectedUnmatchedIndices } = historyImportState;
        const baseMatchedCount = pendingMatchedUpdates ? pendingMatchedUpdates.size : 0;
        const selectedCount = pendingSelectedUnmatchedIndices ? pendingSelectedUnmatchedIndices.size : 0;
        const totalUnmatched = pendingUnmatchedRows ? pendingUnmatchedRows.length : 0;
        const remainingUnmatched = Math.max(0, totalUnmatched - selectedCount);
        const totalRows = pendingMatchedRowCount + totalUnmatched;

        const targetIds = new Set(pendingMatchedUpdates ? pendingMatchedUpdates.keys() : []);
        if (pendingSelectedUnmatchedIndices && pendingUnmatchedRows) {
            pendingSelectedUnmatchedIndices.forEach(idx => {
                const item = pendingUnmatchedRows[idx];
                if (item && item.nameOnlyCandidate) {
                    targetIds.add(item.nameOnlyCandidate.id);
                }
            });
        }
        const totalToApply = targetIds.size;

        const summaryEl = document.getElementById("history-import-unmatched-summary");
        if (summaryEl) {
            if (selectedCount > 0) {
                summaryEl.textContent = `全 ${totalRows} 件中、通常マッチ ${baseMatchedCount} 件 ＋ 氏名一致で追加選択 ${selectedCount} 件（未マッチとして無視: ${remainingUnmatched} 件）`;
            } else {
                summaryEl.textContent = `全 ${totalRows} 件中、${baseMatchedCount} 件がマッチし、${totalUnmatched} 件が住所録とマッチしませんでした。`;
            }
        }

        const nameOnlyIndices = [];
        (pendingUnmatchedRows || []).forEach((item, idx) => {
            if (item && item.nameOnlyCandidate) nameOnlyIndices.push(idx);
        });

        const btnToggleAll = document.getElementById("btn-history-unmatched-toggle-all");
        if (btnToggleAll) {
            const allChecked = nameOnlyIndices.length > 0 && nameOnlyIndices.every(idx => pendingSelectedUnmatchedIndices.has(idx));
            btnToggleAll.textContent = allChecked ? "選択をすべて解除" : "氏名一致をすべて選択";
        }

        const btnApply = document.getElementById("btn-history-unmatched-apply");
        const applyLabel = document.getElementById("history-unmatched-apply-label");
        if (btnApply) {
            btnApply.disabled = totalToApply === 0;
        }
        if (applyLabel) {
            applyLabel.textContent = remainingUnmatched === 0 ? "選択分を含めて反映する" : "未マッチを無視して反映";
        }
    }

    document.getElementById("btn-history-import-submit")?.addEventListener("click", () => {
        const { allRows, headerRows, columnMappings } = historyImportState;
        if (!allRows || allRows.length <= headerRows) {
            alert("取り込み対象のデータ行がありません。");
            return;
        }

        const duplicateFields = getHistoryImportDuplicateFields();
        if (duplicateFields.length > 0) {
            const fieldOptions = getHistoryImportFieldOptions(historyImportState.years);
            const duplicateLabels = duplicateFields.map(f => {
                const opt = fieldOptions.find(o => o.value === f);
                return opt ? `「${opt.label}」` : `「${f}」`;
            });
            alert(`エラー: 同じ項目が複数の列に重複して選択されています。\n\n重複項目: ${duplicateLabels.join("、")}\n\n1つの項目につき1つの列のみ割り当ててください。`);
            return;
        }

        if (!columnMappings.includes("name")) {
            alert("「氏名」の列を割り当ててください。");
            return;
        }

        const hasStatus = columnMappings.some(m => m.startsWith("send_") || m.startsWith("recv_"));
        if (!hasStatus) {
            alert("「20XX年 送付状況」または「20XX年 受取状況」の列を少なくとも1つ割り当ててください。");
            return;
        }

        const { matchedUpdates, matchedRowCount, unmatchedRows, newYears } = runHistoryImportMatch();
        const nameOnlyCount = unmatchedRows.filter(u => u.nameOnlyCandidate !== null).length;

        if (matchedUpdates.size === 0 && nameOnlyCount === 0) {
            alert(`マッチする宛名が見つかりませんでした（未マッチ: ${unmatchedRows.length} 件）。\n「氏名」「住所」の列割り当てやデータ内容を確認してください。`);
            return;
        }

        if (unmatchedRows.length > 0) {
            historyImportState.pendingMatchedUpdates = matchedUpdates;
            historyImportState.pendingMatchedRowCount = matchedRowCount;
            historyImportState.pendingUnmatchedRows = unmatchedRows;
            historyImportState.pendingSelectedUnmatchedIndices = new Set();
            historyImportState.pendingNewYears = newYears;

            const nameOnlyBar = document.getElementById("history-import-unmatched-nameonly-bar");
            const nameOnlyText = document.getElementById("history-import-unmatched-nameonly-text");
            if (nameOnlyBar && nameOnlyText) {
                if (nameOnlyCount > 0) {
                    nameOnlyText.textContent = `うち ${nameOnlyCount} 件は住所を条件から外すと宛名と1対1で一致します。「取込」をチェックすると取り込み対象に含められます。`;
                    nameOnlyBar.classList.remove("hidden");
                } else {
                    nameOnlyBar.classList.add("hidden");
                }
            }

            const tbody = document.getElementById("history-import-unmatched-tbody");
            if (tbody) {
                tbody.innerHTML = "";
                unmatchedRows.forEach((item, idx) => {
                    const tr = document.createElement("tr");
                    tr.className = "hover:bg-gray-900/60 transition-colors";

                    const tdCheck = document.createElement("td");
                    tdCheck.className = "p-2.5 text-center align-middle";
                    if (item.nameOnlyCandidate) {
                        const chk = document.createElement("input");
                        chk.type = "checkbox";
                        chk.dataset.unmatchedIdx = String(idx);
                        chk.className = "w-4 h-4 rounded border-gray-600 bg-gray-900 accent-emerald-500 cursor-pointer";
                        chk.addEventListener("change", (e) => {
                            if (e.target.checked) {
                                historyImportState.pendingSelectedUnmatchedIndices.add(idx);
                                tr.classList.add("bg-emerald-950/30");
                            } else {
                                historyImportState.pendingSelectedUnmatchedIndices.delete(idx);
                                tr.classList.remove("bg-emerald-950/30");
                            }
                            updateUnmatchedModalSummaryAndControls();
                        });
                        tdCheck.appendChild(chk);
                    } else {
                        const dash = document.createElement("span");
                        dash.className = "text-gray-600 select-none";
                        dash.textContent = "—";
                        tdCheck.appendChild(dash);
                    }
                    tr.appendChild(tdCheck);

                    const tdRow = document.createElement("td");
                    tdRow.className = "p-2.5 text-center font-mono text-gray-400 align-top";
                    tdRow.textContent = item.rowNum;
                    tr.appendChild(tdRow);

                    const tdName = document.createElement("td");
                    tdName.className = "p-2.5 font-medium text-white align-top";
                    tdName.textContent = item.name || "（空欄）";
                    tr.appendChild(tdName);

                    const tdAddr = document.createElement("td");
                    tdAddr.className = "p-2.5 text-gray-300 align-top";
                    tdAddr.textContent = item.address || "（空欄）";
                    tr.appendChild(tdAddr);

                    const tdReason = document.createElement("td");
                    tdReason.className = "p-2.5 align-top";
                    const reasonDiv = document.createElement("div");
                    reasonDiv.className = "text-amber-300";
                    reasonDiv.textContent = item.reason;
                    tdReason.appendChild(reasonDiv);

                    if (item.nameOnlyCandidate) {
                        const badgeRow = document.createElement("div");
                        badgeRow.className = "mt-1 flex flex-wrap items-center gap-1.5";
                        const badge = document.createElement("span");
                        badge.className = "inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-700/60";
                        badge.textContent = "住所を除くと氏名で1対1一致";
                        badgeRow.appendChild(badge);
                        tdReason.appendChild(badgeRow);

                        const addrInfo = document.createElement("div");
                        addrInfo.className = "mt-1 text-[11px] text-gray-400";
                        addrInfo.textContent = `住所録: ${item.nameOnlyCandidate.address || "（住所なし）"}`;
                        tdReason.appendChild(addrInfo);
                    }

                    tr.appendChild(tdReason);

                    tbody.appendChild(tr);
                });
            }

            updateUnmatchedModalSummaryAndControls();
            openHistoryUnmatchedModal();
            return;
        }

        applyHistoryImportToTable(matchedUpdates, newYears);
    });

    document.getElementById("btn-history-unmatched-toggle-all")?.addEventListener("click", () => {
        const { pendingUnmatchedRows, pendingSelectedUnmatchedIndices } = historyImportState;
        const nameOnlyIndices = [];
        pendingUnmatchedRows.forEach((item, idx) => {
            if (item && item.nameOnlyCandidate) nameOnlyIndices.push(idx);
        });
        if (nameOnlyIndices.length === 0) return;

        const allChecked = nameOnlyIndices.every(idx => pendingSelectedUnmatchedIndices.has(idx));
        const tbody = document.getElementById("history-import-unmatched-tbody");

        nameOnlyIndices.forEach(idx => {
            const shouldCheck = !allChecked;
            if (shouldCheck) {
                pendingSelectedUnmatchedIndices.add(idx);
            } else {
                pendingSelectedUnmatchedIndices.delete(idx);
            }
            const chk = tbody?.querySelector(`input[type="checkbox"][data-unmatched-idx="${idx}"]`);
            if (chk) {
                chk.checked = shouldCheck;
                chk.closest("tr")?.classList.toggle("bg-emerald-950/30", shouldCheck);
            }
        });

        updateUnmatchedModalSummaryAndControls();
    });

    const cancelUnmatchedModal = () => {
        historyImportState.pendingMatchedUpdates = null;
        historyImportState.pendingMatchedRowCount = 0;
        historyImportState.pendingUnmatchedRows = [];
        historyImportState.pendingSelectedUnmatchedIndices = new Set();
        historyImportState.pendingNewYears = [];
        closeHistoryUnmatchedModal();
    };

    document.getElementById("btn-history-unmatched-close")?.addEventListener("click", cancelUnmatchedModal);
    document.getElementById("btn-history-unmatched-cancel")?.addEventListener("click", cancelUnmatchedModal);

    document.getElementById("btn-history-unmatched-apply")?.addEventListener("click", () => {
        const mergedUpdates = mergeUnmatchedSelections(
            historyImportState.pendingMatchedUpdates,
            historyImportState.pendingUnmatchedRows,
            historyImportState.pendingSelectedUnmatchedIndices
        );
        const newYears = historyImportState.pendingNewYears;
        historyImportState.pendingMatchedUpdates = null;
        historyImportState.pendingMatchedRowCount = 0;
        historyImportState.pendingUnmatchedRows = [];
        historyImportState.pendingSelectedUnmatchedIndices = new Set();
        historyImportState.pendingNewYears = [];
        closeHistoryUnmatchedModal();
        applyHistoryImportToTable(mergedUpdates, newYears);
    });

    // ----------------------------------------------------
    // CSV Import Modal & Column Mapping Logic
    // ----------------------------------------------------
    const csvImportModal = document.getElementById("csv-import-modal");

    const resetCsvImportButton = () => {
        const btn = document.getElementById("btn-csv-import");
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = `<i data-lucide="file-up" class="w-3.5 h-3.5 text-sky-400"></i> CSVインポート`;
            if (typeof lucide !== "undefined") lucide.createIcons();
        }
    };

    const openCsvImportModal = () => {
        if (!csvImportModal) return;
        csvImportModal.classList.remove("opacity-0", "pointer-events-none");
        csvImportModal.querySelector(".modal-inner")?.classList.remove("scale-95");
    };

    const closeCsvImportModal = () => {
        if (!csvImportModal) return;
        csvImportModal.classList.add("opacity-0", "pointer-events-none");
        csvImportModal.querySelector(".modal-inner")?.classList.add("scale-95");
        resetCsvImportButton();
    };

    document.getElementById("btn-csv-import-close")?.addEventListener("click", () => {
        closeCsvImportModal();
        resetCsvImportButton();
    });
    document.getElementById("btn-csv-import-cancel")?.addEventListener("click", () => {
        closeCsvImportModal();
        resetCsvImportButton();
    });

    const csvImportState = {
        fileName: "",
        filePath: "",
        allRows: [],
        maxCols: 0,
        columnMappings: []
    };

    const CSV_FIELD_OPTIONS = [
        { value: "", label: "（割り当てなし）" },
        { value: "last_name", label: "氏" },
        { value: "first_name", label: "名" },
        { value: "last_name_kana", label: "フリガナ（氏）" },
        { value: "first_name_kana", label: "フリガナ（名）" },
        { value: "name", label: "氏名（空白区切り）" },
        { value: "kana", label: "フリガナ（空白区切り）" },
        { value: "co_recipient", label: "連名" },
        { value: "honorific", label: "敬称" },
        { value: "company", label: "会社名" },
        { value: "department", label: "部署名" },
        { value: "zip_code", label: "郵便番号" },
        { value: "address1", label: "住所1" },
        { value: "address2", label: "住所2" },
        { value: "phone", label: "電話番号" },
        { value: "stop_sending", label: "送付停止" },
        { value: "notes", label: "備考" }
    ];

    function guessColumnField(headerText) {
        if (!headerText) return "";
        const text = String(headerText).trim().toLowerCase();
        if (/^(氏|姓|苗字|名字|last[_\s]?name|family[_\s]?name)$/i.test(text)) return "last_name";
        if (/^(名|下の名前|first[_\s]?name|given[_\s]?name)$/i.test(text)) return "first_name";
        if (/^(フリガナ[（(]氏[）)]|フリガナ[（(]姓[）)]|氏[（(]?フリガナ[）)]?|姓[（(]?フリガナ[）)]?|セイ|姓カナ|氏カナ|last[_\s]?name[_\s]?kana)$/i.test(text)) return "last_name_kana";
        if (/^(フリガナ[（(]名[）)]|名[（(]?フリガナ[）)]?|メイ|名カナ|first[_\s]?name[_\s]?kana)$/i.test(text)) return "first_name_kana";
        if (/^(氏名|お名前|名前|宛名|氏名\(漢字\)|氏名（漢字）)$/.test(text) || text.includes("氏名") || text === "名前") return "name";
        if (/^(フリガナ|ふりがな|カナ|かな|氏名\(カナ\)|氏名（カナ）)$/.test(text) || text.includes("フリガナ") || text.includes("ふりがな")) return "kana";
        if (/^(連名|ご家族|家族名)$/.test(text) || text.includes("連名")) return "co_recipient";
        if (/^(敬称)$/.test(text)) return "honorific";
        if (/^(会社|会社名|勤務先|法人名)$/.test(text) || text.includes("会社")) return "company";
        if (/^(部署|部署名|役職|役職名)$/.test(text) || text.includes("部署")) return "department";
        if (/^(郵便番号|郵便|〒|zip|zipcode)$/i.test(text) || text.includes("郵便") || text.includes("〒")) return "zip_code";
        if (/^(住所1|ご住所1|住所|ご住所|都道府県|市区町村|町名番地)$/.test(text)) return "address1";
        if (/^(住所2|ご住所2|ビル|建物|アパート|マンション|部屋番号)$/.test(text)) return "address2";
        if (/^(電話|電話番号|tel|phone)$/i.test(text) || text.includes("電話")) return "phone";
        if (/^(送付停止|停止|喪中)$/.test(text) || text.includes("送付停止")) return "stop_sending";
        if (/^(備考|メモ|note|notes)$/i.test(text) || text.includes("備考")) return "notes";
        return "";
    }

    function getDuplicateFields() {
        const counts = {};
        csvImportState.columnMappings.forEach(field => {
            if (field) {
                counts[field] = (counts[field] || 0) + 1;
            }
        });
        return Object.keys(counts).filter(field => counts[field] > 1);
    }

    function updateAllSelectStyles() {
        const thead = document.getElementById("csv-preview-thead");
        if (!thead) return;

        const duplicateFields = getDuplicateFields();
        const selects = thead.querySelectorAll("select[data-col-index]");

        selects.forEach(sel => {
            const val = sel.value;
            if (!val) {
                sel.className = "w-full bg-gray-950 border border-gray-700 text-xs px-2 py-1.5 rounded-lg text-gray-400 focus:outline-none focus:border-sky-400 transition-colors";
            } else if (duplicateFields.includes(val)) {
                sel.className = "w-full bg-red-950/70 border border-red-500 text-xs px-2 py-1.5 rounded-lg text-red-200 font-semibold focus:outline-none transition-colors ring-1 ring-red-500/50";
            } else {
                sel.className = "w-full bg-sky-950/60 border border-sky-500 text-xs px-2 py-1.5 rounded-lg text-sky-200 font-semibold focus:outline-none transition-colors";
            }
        });
    }

    function updateCsvMappingSummary() {
        const summaryEl = document.getElementById("csv-mapped-summary");
        if (!summaryEl) return;

        const mappings = csvImportState.columnMappings;
        const mappedFields = mappings.filter(m => m !== "");
        const duplicateFields = getDuplicateFields();
        const hasName = mappings.includes("last_name") || mappings.includes("first_name") || mappings.includes("name");

        if (duplicateFields.length > 0) {
            const duplicateLabels = duplicateFields.map(f => {
                const opt = CSV_FIELD_OPTIONS.find(o => o.value === f);
                return opt ? `「${opt.label}」` : `「${f}」`;
            });
            summaryEl.textContent = `⚠️ エラー: ${duplicateLabels.join("、")} が重複して選択されています`;
            summaryEl.className = "text-red-400 font-semibold animate-pulse";
        } else if (mappedFields.length === 0) {
            summaryEl.textContent = "マッピング状況: 未割り当て";
            summaryEl.className = "text-gray-500 font-medium";
        } else if (!hasName) {
            summaryEl.textContent = "マッピング状況: ⚠️ 「氏」「名」（または「氏名」）が未割り当てです";
            summaryEl.className = "text-amber-400 font-medium";
        } else {
            const labels = mappedFields.map(f => {
                const opt = CSV_FIELD_OPTIONS.find(o => o.value === f);
                return opt ? opt.label : f;
            });
            summaryEl.textContent = `マッピング状況: ${labels.join("、")}`;
            summaryEl.className = "text-sky-400 font-medium";
        }
    }

    function updateCsvTargetCount() {
        const countEl = document.getElementById("csv-target-count");
        if (!countEl) return;

        const chkHasHeader = document.getElementById("chk-csv-has-header");
        const hasHeader = chkHasHeader ? chkHasHeader.checked : true;
        const total = csvImportState.allRows.length;
        const count = hasHeader ? Math.max(0, total - 1) : total;

        countEl.textContent = count.toLocaleString();
    }

    function renderCsvPreviewTable() {
        const thead = document.getElementById("csv-preview-thead");
        const tbody = document.getElementById("csv-preview-tbody");
        const chkHasHeader = document.getElementById("chk-csv-has-header");
        const hasHeader = chkHasHeader ? chkHasHeader.checked : true;

        if (!thead || !tbody) return;

        thead.innerHTML = "";
        tbody.innerHTML = "";

        const { allRows, maxCols, columnMappings } = csvImportState;
        if (!allRows || allRows.length === 0) return;

        // Header: Select Boxes
        const trSelect = document.createElement("tr");
        trSelect.className = "bg-gray-900 border-b border-gray-700";

        // Row Number col
        const thRowNum = document.createElement("th");
        thRowNum.className = "p-2.5 text-center text-[11px] text-gray-500 font-normal w-12 border-r border-gray-800 bg-gray-950/60 sticky left-0 z-20";
        thRowNum.textContent = "設定";
        trSelect.appendChild(thRowNum);

        for (let c = 0; c < maxCols; c++) {
            const th = document.createElement("th");
            th.className = "p-2.5 border-r border-gray-800 min-w-[160px] align-top bg-gray-900";

            const colNumLabel = document.createElement("div");
            colNumLabel.className = "text-[10px] text-gray-400 font-mono mb-1 truncate";
            const firstRowVal = allRows[0] && allRows[0][c] ? ` (${allRows[0][c]})` : "";
            colNumLabel.textContent = `列 ${c + 1}${hasHeader ? firstRowVal : ""}`;
            colNumLabel.title = colNumLabel.textContent;
            th.appendChild(colNumLabel);

            const select = document.createElement("select");
            select.dataset.colIndex = c;

            CSV_FIELD_OPTIONS.forEach(opt => {
                const optEl = document.createElement("option");
                optEl.value = opt.value;
                optEl.textContent = opt.label;
                if (columnMappings[c] === opt.value) {
                    optEl.selected = true;
                }
                select.appendChild(optEl);
            });

            select.addEventListener("change", (e) => {
                columnMappings[c] = e.target.value;
                updateAllSelectStyles();
                updateCsvMappingSummary();
            });

            th.appendChild(select);
            trSelect.appendChild(th);
        }
        thead.appendChild(trSelect);

        updateAllSelectStyles();

        // Body: Preview Rows (up to 10 rows)
        const startRowIdx = hasHeader ? 1 : 0;
        const previewData = allRows.slice(startRowIdx, startRowIdx + 10);

        previewData.forEach((row, rIdx) => {
            const tr = document.createElement("tr");
            tr.className = "hover:bg-gray-800/50 transition-colors border-b border-gray-800/60";

            const tdNum = document.createElement("td");
            tdNum.className = "p-2 text-center text-[10px] text-gray-500 font-mono border-r border-gray-800/80 bg-gray-950/40 sticky left-0";
            tdNum.textContent = startRowIdx + rIdx + 1;
            tr.appendChild(tdNum);

            for (let c = 0; c < maxCols; c++) {
                const td = document.createElement("td");
                td.className = "p-2 border-r border-gray-800/60 text-xs text-gray-300 max-w-[220px] truncate";
                const val = row[c] || "";
                if (val) {
                    td.textContent = val;
                    td.title = val;
                } else {
                    td.innerHTML = '<span class="text-gray-600 select-none">—</span>';
                }
                tr.appendChild(td);
            }
            tbody.appendChild(tr);
        });

        updateCsvMappingSummary();
        updateCsvTargetCount();
    }

    document.getElementById("chk-csv-has-header")?.addEventListener("change", () => {
        renderCsvPreviewTable();
    });

    // CSVファイル選択からマッピングダイアログ表示までの一連の処理
    window.startCsvImportFlow = async function() {
        const btn = document.getElementById("btn-csv-import");
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = `<i data-lucide="loader-2" class="w-3.5 h-3.5 animate-spin"></i> 読込中...`;
            if (typeof lucide !== "undefined") lucide.createIcons();
        }

        try {
            const res = await fetch("/api/csv-import/select-file", { method: "POST" });
            const data = await res.json();

            if (data.cancelled) {
                resetCsvImportButton();
                return false;
            }

            if (!data.success) {
                resetCsvImportButton();
                alert("CSVファイルの読み込みに失敗しました: " + (data.error || "Unknown error"));
                return false;
            }

            // 状態保存
            csvImportState.fileName = data.file_name;
            csvImportState.filePath = data.file_path;
            csvImportState.allRows = data.rows;
            csvImportState.maxCols = data.max_cols;

            // 初期マッピングの自動推定
            const mappings = [];
            let detectedHeader = false;
            if (data.rows.length > 0) {
                const firstRow = data.rows[0];
                for (let c = 0; c < data.max_cols; c++) {
                    const guessed = guessColumnField(firstRow[c]);
                    mappings.push(guessed);
                    if (guessed) detectedHeader = true;
                }
            } else {
                for (let c = 0; c < data.max_cols; c++) mappings.push("");
            }
            csvImportState.columnMappings = mappings;

            // UIバッジ更新
            const fileBadge = document.getElementById("csv-import-file-badge");
            if (fileBadge) fileBadge.textContent = data.file_name;
            const rowBadge = document.getElementById("csv-import-row-badge");
            if (rowBadge) rowBadge.textContent = `${data.total_rows.toLocaleString()}行 (${data.encoding || "UTF-8"})`;

            const chkHasHeader = document.getElementById("chk-csv-has-header");
            if (chkHasHeader) {
                chkHasHeader.checked = detectedHeader;
            }

            renderCsvPreviewTable();
            openCsvImportModal();
            if (typeof lucide !== "undefined") lucide.createIcons();
            resetCsvImportButton();
            return true;
        } catch (e) {
            console.error("CSV import error:", e);
            alert("通信エラーによりCSVの読み込みに失敗しました: " + e.message);
            return false;
        } finally {
            resetCsvImportButton();
        }
    };

    // 「CSVインポート」ボタンのクリックイベント
    document.getElementById("btn-csv-import")?.addEventListener("click", async () => {
        await window.startCsvImportFlow();
    });

    // 「インポート開始」ボタンのクリックイベント
    document.getElementById("btn-csv-import-submit")?.addEventListener("click", async () => {
        const { allRows, maxCols, columnMappings } = csvImportState;
        if (!allRows || allRows.length === 0) return;

        const hasMappedAny = columnMappings.some(m => m !== "");
        if (!hasMappedAny) {
            alert("住所録の項目が1つも選択されていません。少なくとも1つ以上の列を選択してください。");
            return;
        }

        // 重複チェック: 同じ項目が複数の列に割り当てられていないか検証
        const duplicateFields = getDuplicateFields();
        if (duplicateFields.length > 0) {
            const duplicateLabels = duplicateFields.map(f => {
                const opt = CSV_FIELD_OPTIONS.find(o => o.value === f);
                return opt ? `「${opt.label}」` : `「${f}」`;
            });
            alert(`エラー: 同じ項目が複数の列に重複して選択されています。\n\n重複項目: ${duplicateLabels.join("、")}\n\n1つの項目につき1つの列のみ割り当ててください。`);
            return;
        }

        const hasName = columnMappings.includes("last_name") || columnMappings.includes("first_name") || columnMappings.includes("name");
        if (!hasName) {
            if (!confirm("「氏」「名」（または「氏名」）の列が割り当てられていません。宛名なしのレコードとしてインポートを続行しますか？")) {
                return;
            }
        }

        const chkHasHeader = document.getElementById("chk-csv-has-header");
        const hasHeader = chkHasHeader ? chkHasHeader.checked : true;
        const defaultHonorific = document.getElementById("select-csv-default-honorific")?.value || "様";
        const defaultPrintTarget = document.getElementById("select-csv-default-print-target")?.value || "○";

        const dataRows = hasHeader ? allRows.slice(1) : allRows;
        const newContacts = [];
        const timestamp = Date.now();

        dataRows.forEach((row, idx) => {
            const contact = {
                id: `new_${timestamp}_${idx}`,
                last_name: "",
                first_name: "",
                last_name_kana: "",
                first_name_kana: "",
                name: "",
                kana: "",
                co_recipient: "",
                honorific: defaultHonorific,
                company: "",
                department: "",
                zip_code: "",
                address1: "",
                address2: "",
                phone: "",
                print_target: defaultPrintTarget,
                send_status: "",
                receive_status: "",
                history: "",
                stop_sending: "",
                notes: ""
            };

            let hasData = false;
            for (let c = 0; c < maxCols; c++) {
                const field = columnMappings[c];
                if (!field) continue;
                const val = (row[c] || "").trim();
                if (val) {
                    hasData = true;
                    if (field === "honorific") {
                        contact.honorific = val;
                    } else if (field === "zip_code") {
                        let z = val.replace(/[０-９]/g, m => String.fromCharCode(m.charCodeAt(0) - 0xFEE0));
                        const digits = z.replace(/[^0-9]/g, "");
                        if (digits.length === 7) {
                            z = `${digits.slice(0, 3)}-${digits.slice(3)}`;
                        }
                        contact.zip_code = z;
                    } else if (field === "name") {
                        const sp = splitNameOrKana(val);
                        if (!contact.last_name) contact.last_name = sp.last;
                        if (!contact.first_name) contact.first_name = sp.first;
                    } else if (field === "kana") {
                        const sp = splitNameOrKana(val);
                        if (!contact.last_name_kana) contact.last_name_kana = sp.last;
                        if (!contact.first_name_kana) contact.first_name_kana = sp.first;
                    } else {
                        contact[field] = val;
                    }
                }
            }

            contact.name = joinNameOrKana(contact.last_name, contact.first_name);
            contact.kana = joinNameOrKana(contact.last_name_kana, contact.first_name_kana);

            if (hasData) {
                newContacts.push(contact);
            }
        });

        if (newContacts.length === 0) {
            alert("インポート対象となる有効なデータ行がありませんでした。");
            return;
        }

        try {
            const btnSubmit = document.getElementById("btn-csv-import-submit");
            const origHtml = btnSubmit ? btnSubmit.innerHTML : "";
            if (btnSubmit) {
                btnSubmit.disabled = true;
                btnSubmit.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> インポート中...`;
            }

            if (state.table) {
                await state.table.addData(newContacts, true);
                if (Array.isArray(state.contacts)) {
                    state.contacts.unshift(...newContacts);
                }
                updateStats();

                const rows = state.table.getRows("active");
                if (rows && rows.length > 0) {
                    const firstRow = rows[0];
                    const d = firstRow.getData();
                    state.selectedContactId = d.id;
                    firstRow.select();
                    updatePreview(d);
                }
            }

            if (btnSubmit) {
                btnSubmit.disabled = false;
                btnSubmit.innerHTML = origHtml;
            }

            closeCsvImportModal();
            alert(`CSVから ${newContacts.length} 件のレコードを住所録に追加しました。\n\n※変更をファイルに保存するには、画面上部の「Excel保存」をクリックしてください。`);
        } catch (e) {
            console.error("Add imported contacts error:", e);
            alert("レコードの追加中にエラーが発生しました: " + e.message);
        }
    });

    // 5. Search Bar and Filter Dropdowns - attach event listeners to global applyFilters
    const searchInput = document.getElementById("search-input");
    const clearMainSearch = () => {
        if (searchInput.value) {
            searchInput.value = "";
            applyFilters();
        }
    };
    searchInput.addEventListener("input", applyFilters);
    searchInput.addEventListener("focus", clearMainSearch);
    searchInput.addEventListener("click", clearMainSearch);
    document.getElementById("filter-kana").addEventListener("change", applyFilters);
    document.getElementById("filter-print-target").addEventListener("change", applyFilters);
    document.getElementById("filter-send-status").addEventListener("change", applyFilters);
    document.getElementById("filter-receive-status").addEventListener("change", applyFilters);
    document.getElementById("filter-recommended-address").addEventListener("change", applyFilters);
    document.getElementById("filter-stop-sending").addEventListener("change", applyFilters);

    // 6. Settings Modal Toggles
    const modal = document.getElementById("settings-modal");

    document.getElementById("btn-settings").addEventListener("click", () => {
        populateSettingsForm();
        modal.classList.remove("pointer-events-none", "opacity-0");
        modal.querySelector("div").classList.remove("scale-95");
    });

    document.getElementById("btn-help")?.addEventListener("click", () => {
        window.open("/manual", "_blank");
    });

    const closeModal = () => {
        modal.classList.add("pointer-events-none", "opacity-0");
        modal.querySelector("div").classList.add("scale-95");
    };

    document.getElementById("btn-close-settings").addEventListener("click", closeModal);
    document.getElementById("btn-cancel-settings").addEventListener("click", closeModal);

    // Save Settings
    document.getElementById("btn-save-settings").addEventListener("click", async () => {
        const newSettings = getSettingsFromForm();
        try {
            const res = await fetch("/api/settings", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(newSettings)
            });
            if (res.ok) {
                state.settings = newSettings;
                applySettingsToPreviewStyles();
                closeModal();
            } else {
                alert("設定の保存に失敗しました。");
            }
        } catch (e) {
            console.error("Save settings error:", e);
            alert("通信エラーにより設定の保存に失敗しました。");
        }
    });

    // Settings Modal Tab Routing
    const tabButtons = document.querySelectorAll(".tab-btn");
    tabButtons.forEach(btn => {
        btn.addEventListener("click", (e) => {
            // Deactivate all
            tabButtons.forEach(b => {
                b.classList.remove("border-b-2", "border-miyabi", "text-miyabi");
                b.classList.add("text-gray-400");
            });
            document.querySelectorAll(".tab-content").forEach(c => c.classList.add("hidden"));

            // Activate clicked
            btn.classList.add("border-b-2", "border-miyabi", "text-miyabi");
            btn.classList.remove("text-gray-400");
            const targetId = btn.getAttribute("data-tab");
            document.getElementById(targetId).classList.remove("hidden");
        });
    });

    // Reset Sender Zip to recommended default position
    document.getElementById("btn-reset-sender-zip")?.addEventListener("click", () => {
        document.getElementById("range-send-top").value = "123";
        document.getElementById("range-send-left").value = "5.7";
        document.getElementById("range-send-font").value = "14";
        document.getElementById("range-send-pitch").value = "4.0";
        updateSettingsValueLabels();
        const tempSettings = getSettingsFromForm();
        const realSettings = state.settings;
        state.settings = tempSettings;
        applySettingsToPreviewStyles();
        const activeContact = state.contacts.find(c => c.id === state.selectedContactId);
        if (activeContact) updatePreview(activeContact);
        state.settings = realSettings;
    });

    // Slider input change handlers for real-time preview updating
    const sliders = [
        "range-rec-top", "range-rec-left", "range-rec-font", "range-rec-pitch",
        "range-send-top", "range-send-left", "range-send-font", "range-send-pitch",
        "range-off-top", "range-off-left"
    ];

    sliders.forEach(id => {
        document.getElementById(id).addEventListener("input", () => {
            updateSettingsValueLabels();
            // Temporarily update state from form and apply to preview
            const tempSettings = getSettingsFromForm();
            const realSettings = state.settings;
            state.settings = tempSettings; // swap temporarily
            applySettingsToPreviewStyles();
            state.settings = realSettings; // restore
        });
    });

    // 7. PRINT BUTTON
    document.getElementById("btn-print").addEventListener("click", () => {
        printPostcards();
    });

    // 動作モード変更時のラベル更新
    const modeRadios = document.querySelectorAll('input[name="operation-mode"]');
    const currentModeLabel = document.getElementById('current-mode-label');
    function updateModeLabel(mode) {
        if (!currentModeLabel) return;
        if (mode === "mochu") {
            currentModeLabel.textContent = "動作モード：喪中欠礼送付モード";
            currentModeLabel.className = "inline-flex items-center px-2 py-1 rounded bg-purple-950/50 hover:bg-purple-900/50 border border-purple-800/60 hover:border-purple-700 text-[11px] font-bold text-purple-300 whitespace-nowrap shadow-sm cursor-pointer transition-all focus:outline-none";
        } else {
            currentModeLabel.textContent = "動作モード：年賀状送付モード";
            currentModeLabel.className = "inline-flex items-center px-2 py-1 rounded bg-gray-900/90 hover:bg-gray-800 border border-gray-800 hover:border-gray-700 text-[11px] font-bold text-miyabi whitespace-nowrap shadow-sm cursor-pointer transition-all focus:outline-none";
        }
    }
    if (modeRadios && currentModeLabel) {
        modeRadios.forEach(radio => {
            radio.addEventListener('change', (e) => {
                if (e.target.checked) {
                    updateModeLabel(e.target.value);
                }
            });
        });
    }
    if (currentModeLabel) {
        currentModeLabel.addEventListener("click", () => {
            document.getElementById("btn-settings")?.click();
            const modeTabBtn = document.querySelector('.tab-btn[data-tab="tab-mode"]');
            if (modeTabBtn) modeTabBtn.click();
        });
    }

    // 8. Batch Update Buttons
    async function batchUpdate(field, value, label) {
        if (!state.table) return;
        const displayedRows = state.table.getData("active");
        if (displayedRows.length === 0) {
            alert("一括更新するレコードがありません。");
            return;
        }

        const ids = displayedRows.map(r => r.id).filter(id => typeof id !== 'string' || !id.startsWith('new_'));
        if (ids.length === 0) {
            alert("保存されていないレコードのみです。先にExcel保存を行ってください。");
            return;
        }

        const valueLabel = value || "空";
        if (!confirm(`表示中の ${displayedRows.length} 件のレコードの「${label}」を「${valueLabel}」に一括更新しますか？\n(保存されていない新規行はスキップされます)`)) {
            return;
        }

        try {
            const res = await fetch("/api/batch-update", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ids, field, value, year: state.currentYear })
            });
            if (res.ok) {
                const data = await res.json();
                // Update local state
                const updatedIds = new Set(ids);
                state.contacts.forEach(c => {
                    if (updatedIds.has(c.id)) {
                        c[field] = value;
                    }
                });
                // Refresh table - update only the changed rows
                if (state.table) {
                    const rows = state.table.getRows();
                    rows.forEach(row => {
                        const rowData = row.getData();
                        if (updatedIds.has(rowData.id)) {
                            row.update({ [field]: value });
                        }
                    });
                }
                applyFilters();
                updateStats();
                alert(`${data.updated_count} 件のレコードを更新しました。`);
            } else {
                const err = await res.json();
                alert("一括更新に失敗しました: " + (err.detail || "Unknown error"));
            }
        } catch (e) {
            console.error("Batch update error:", e);
            alert("通信エラーにより一括更新に失敗しました。");
        }
    }

    // 10. Rebuild History Button
    const btnRebuildHistory = document.getElementById("btn-rebuild-history");
    if (btnRebuildHistory) {
        btnRebuildHistory.addEventListener("click", async () => {
            const currentYear = state.currentYear;
            if (!currentYear) {
                alert("印刷対象年度が選択されていません。");
                return;
            }

            if (!confirm(`印刷対象年度 ${currentYear}年より古い年度のデータから、\n全件の「履歴（過去）」列を再構築します。\n\nこの操作はExcelファイルを直接更新します。\nよろしいですか？`)) {
                return;
            }

            try {
                const res = await fetch("/api/rebuild-history", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ year: currentYear })
                });

                if (res.ok) {
                    const data = await res.json();
                    alert(`${data.updated_count} 件の履歴を更新しました。\nデータを再読み込みします。`);
                    // データを再読み込み
                    await loadContacts(currentYear);
                } else {
                    const err = await res.json();
                    alert("履歴更新に失敗しました: " + (err.detail || "Unknown error"));
                }
            } catch (e) {
                console.error("Rebuild history error:", e);
                alert("通信エラーにより履歴更新に失敗しました。");
            }
        });
    } else {
        console.error("btn-rebuild-history element not found in DOM");
    }

    // Toggle Main Toolbar
    const btnToggleMainToolbar = document.getElementById("btn-toggle-main-toolbar");
    const mainToolbarContainer = document.getElementById("main-toolbar-container");

    if (btnToggleMainToolbar && mainToolbarContainer) {
        btnToggleMainToolbar.addEventListener("click", () => {
            const isHidden = mainToolbarContainer.classList.contains("hidden");
            const iconToggleMainToolbar = document.getElementById("icon-toggle-main-toolbar");
            if (isHidden) {
                mainToolbarContainer.classList.remove("hidden");
                btnToggleMainToolbar.setAttribute("title", "ツールバーを折りたたむ");
                if (iconToggleMainToolbar) {
                    iconToggleMainToolbar.classList.remove("rotate-180");
                }
            } else {
                mainToolbarContainer.classList.add("hidden");
                btnToggleMainToolbar.setAttribute("title", "ツールバーを展開する");
                if (iconToggleMainToolbar) {
                    iconToggleMainToolbar.classList.add("rotate-180");
                }
            }
        });
    }

    // Toggle Check Buttons, Batch Buttons, and CSV Buttons (Accordion logic)
    const btnToggleCheck = document.getElementById("btn-toggle-check");
    const checkButtonsContainer = document.getElementById("check-buttons-container");

    const btnToggleBatch = document.getElementById("btn-toggle-batch");
    const batchButtonsContainer = document.getElementById("batch-buttons-container");

    const btnToggleCsv = document.getElementById("btn-toggle-csv");
    const csvButtonsContainer = document.getElementById("csv-buttons-container");

    const closeCheckButtons = () => {
        if (checkButtonsContainer && !checkButtonsContainer.classList.contains("hidden")) {
            checkButtonsContainer.classList.add("hidden");
            if (btnToggleCheck) {
                btnToggleCheck.setAttribute("aria-expanded", "false");
                btnToggleCheck.setAttribute("title", "クリックして住所録チェックボタンを展開");
            }
            const iconToggleCheck = document.getElementById("icon-toggle-check");
            if (iconToggleCheck) iconToggleCheck.classList.remove("rotate-90");
        }
    };

    const closeBatchButtons = () => {
        if (batchButtonsContainer && !batchButtonsContainer.classList.contains("hidden")) {
            batchButtonsContainer.classList.add("hidden");
            if (btnToggleBatch) {
                btnToggleBatch.setAttribute("aria-expanded", "false");
                btnToggleBatch.setAttribute("title", "クリックして一括更新ボタンを展開");
            }
            const iconToggleBatch = document.getElementById("icon-toggle-batch");
            if (iconToggleBatch) iconToggleBatch.classList.remove("rotate-90");
        }
    };

    const closeCsvButtons = () => {
        if (csvButtonsContainer && !csvButtonsContainer.classList.contains("hidden")) {
            csvButtonsContainer.classList.add("hidden");
            if (btnToggleCsv) {
                btnToggleCsv.setAttribute("aria-expanded", "false");
                btnToggleCsv.setAttribute("title", "クリックしてCSV操作ボタンを展開");
            }
            const iconToggleCsv = document.getElementById("icon-toggle-csv");
            if (iconToggleCsv) iconToggleCsv.classList.remove("rotate-90");
        }
    };

    if (btnToggleCheck && checkButtonsContainer) {
        btnToggleCheck.addEventListener("click", () => {
            const isHidden = checkButtonsContainer.classList.contains("hidden");
            if (isHidden) {
                closeBatchButtons(); // 排他制御
                closeCsvButtons();   // 排他制御
                checkButtonsContainer.classList.remove("hidden");
                btnToggleCheck.setAttribute("aria-expanded", "true");
                btnToggleCheck.setAttribute("title", "クリックして住所録チェックボタンを折りたたむ");
                const iconToggleCheck = document.getElementById("icon-toggle-check");
                if (iconToggleCheck) {
                    iconToggleCheck.classList.add("rotate-90");
                }
            } else {
                closeCheckButtons();
            }
        });
    }

    if (btnToggleBatch && batchButtonsContainer) {
        btnToggleBatch.addEventListener("click", () => {
            const isHidden = batchButtonsContainer.classList.contains("hidden");
            if (isHidden) {
                closeCheckButtons(); // 排他制御
                closeCsvButtons();   // 排他制御
                batchButtonsContainer.classList.remove("hidden");
                btnToggleBatch.setAttribute("aria-expanded", "true");
                btnToggleBatch.setAttribute("title", "クリックして一括更新ボタンを折りたたむ");
                const iconToggleBatch = document.getElementById("icon-toggle-batch");
                if (iconToggleBatch) {
                    iconToggleBatch.classList.add("rotate-90");
                }
            } else {
                closeBatchButtons();
            }
        });
    }

    if (btnToggleCsv && csvButtonsContainer) {
        btnToggleCsv.addEventListener("click", () => {
            const isHidden = csvButtonsContainer.classList.contains("hidden");
            if (isHidden) {
                closeCheckButtons(); // 排他制御
                closeBatchButtons(); // 排他制御
                csvButtonsContainer.classList.remove("hidden");
                btnToggleCsv.setAttribute("aria-expanded", "true");
                btnToggleCsv.setAttribute("title", "クリックしてCSV操作ボタンを折りたたむ");
                const iconToggleCsv = document.getElementById("icon-toggle-csv");
                if (iconToggleCsv) {
                    iconToggleCsv.classList.add("rotate-90");
                }
            } else {
                closeCsvButtons();
            }
        });
    }

    document.getElementById("btn-batch-print-target-on").addEventListener("click", () => batchUpdate("print_target", "○", "印刷指定"));
    document.getElementById("btn-batch-print-target-off").addEventListener("click", () => batchUpdate("print_target", "", "印刷指定"));
    document.getElementById("btn-batch-send-status-on").addEventListener("click", () => {
        const modeRadio = document.querySelector('input[name="operation-mode"]:checked');
        const mode = modeRadio ? modeRadio.value : "nenga";
        const statusValue = mode === "mochu" ? "喪送" : "送";
        batchUpdate("send_status", statusValue, "送付状況");
    });
    document.getElementById("btn-batch-send-status-off").addEventListener("click", () => batchUpdate("send_status", "", "送付状況"));
    document.getElementById("btn-batch-receive-status-on").addEventListener("click", () => batchUpdate("receive_status", "受", "受取状況"));
    document.getElementById("btn-batch-receive-status-off").addEventListener("click", () => batchUpdate("receive_status", "", "受取状況"));

    // 11. Zipcheck & Namecheck Buttons
    document.getElementById("btn-zipcheck").addEventListener("click", async () => {
        await runZipCheck();
    });

    const namecheckModal = document.getElementById("namecheck-modal");
    let currentNamecheckGroups = [];
    let currentNamecheckFilter = "all";

    const openNamecheckModal = () => {
        if (!namecheckModal) return;
        namecheckModal.classList.remove("opacity-0", "pointer-events-none");
        namecheckModal.querySelector(".modal-inner")?.classList.remove("scale-95");
        if (typeof lucide !== "undefined") lucide.createIcons();
    };

    const closeNamecheckModal = () => {
        if (!namecheckModal) return;
        namecheckModal.classList.add("opacity-0", "pointer-events-none");
        namecheckModal.querySelector(".modal-inner")?.classList.add("scale-95");
    };

    document.getElementById("btn-namecheck-close")?.addEventListener("click", closeNamecheckModal);
    document.getElementById("btn-namecheck-ok")?.addEventListener("click", closeNamecheckModal);
    namecheckModal?.addEventListener("click", (e) => {
        if (e.target === namecheckModal) closeNamecheckModal();
    });

    const normalizeNamecheckStr = (str) => {
        if (!str) return "";
        return String(str).replace(/[\s　]+/g, "").trim();
    };

    const normalizeNamecheckKana = (str) => {
        const s = normalizeNamecheckStr(str);
        // ひらがなをカタカナに統一して比較精度を高める
        return s.replace(/[\u3041-\u3096]/g, ch => String.fromCharCode(ch.charCodeAt(0) + 0x60));
    };

    const normalizeNamecheckAddr = (addr1, addr2) => {
        const raw = `${addr1 || ""}${addr2 || ""}`;
        return normalizeNamecheckStr(raw)
            .replace(/[０-９]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
            .replace(/[Ａ-Ｚａ-ｚ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
            .replace(/[－ー―‐−]/g, "-");
    };

    const normalizeNamecheckZip = (zip) => {
        if (!zip) return "";
        return String(zip)
            .replace(/[０-９]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
            .replace(/[^0-9]/g, "");
    };

    const updateNamecheckFilterButtonsUI = () => {
        const btns = document.querySelectorAll("#namecheck-filter-buttons .namecheck-filter-btn");
        btns.forEach(btn => {
            const filter = btn.getAttribute("data-filter");
            const isActive = filter === currentNamecheckFilter;
            btn.className = "namecheck-filter-btn px-3 py-1.5 rounded-lg text-xs border transition-all ";
            if (isActive) {
                if (filter === "exact_addr") {
                    btn.className += "font-bold bg-red-950/80 text-red-200 border-red-600/80 shadow-sm";
                } else if (filter === "same_name") {
                    btn.className += "font-bold bg-amber-950/80 text-amber-200 border-amber-600/80 shadow-sm";
                } else if (filter === "kana_only") {
                    btn.className += "font-bold bg-sky-950/80 text-sky-200 border-sky-600/80 shadow-sm";
                } else {
                    btn.className += "font-bold bg-fuchsia-950/80 text-fuchsia-200 border-fuchsia-600/80 shadow-sm";
                }
            } else {
                btn.className += "font-semibold bg-gray-900 text-gray-400 border-gray-800 hover:bg-gray-800/80 hover:text-gray-200";
            }
        });
    };

    const focusRecordFromNamecheck = (recordId) => {
        if (!state.table) return;
        let targetRow = state.table.getRow(recordId);
        if (!targetRow) {
            targetRow = state.table.getRows().find(r => r.getData().id === recordId);
        }
        if (!targetRow) return;

        // フィルタで非表示になっている場合はフィルタをリセットして表示する
        const activeRows = state.table.getRows("active");
        const isVisible = activeRows.some(r => r.getData().id === recordId);
        if (!isVisible) {
            const resetBtn = document.getElementById("btn-reset-filters");
            if (resetBtn) {
                resetBtn.click();
            } else {
                state.table.clearFilter();
            }
        }

        closeNamecheckModal();

        setTimeout(() => {
            state.table.deselectRow();
            targetRow.select();
            state.table.scrollToRow(targetRow, "center", false).catch(() => {});
            const rowEl = targetRow.getElement();
            if (rowEl) {
                rowEl.classList.add("ring-2", "ring-fuchsia-400");
                setTimeout(() => {
                    rowEl.classList.remove("ring-2", "ring-fuchsia-400");
                }, 2200);
            }
        }, 80);
    };

    const renderNamecheckGroups = () => {
        const container = document.getElementById("namecheck-groups-container");
        if (!container) return;
        container.innerHTML = "";

        const filtered = currentNamecheckFilter === "all"
            ? currentNamecheckGroups
            : currentNamecheckGroups.filter(g => g.category === currentNamecheckFilter);

        if (filtered.length === 0) {
            const emptyDiv = document.createElement("div");
            emptyDiv.className = "py-12 text-center text-sm text-gray-400 bg-gray-950/40 rounded-xl border border-gray-800";
            emptyDiv.textContent = "該当する区分のグループはありません。";
            container.appendChild(emptyDiv);
            return;
        }

        filtered.forEach((group, gIdx) => {
            const card = document.createElement("div");

            let borderClass = "border-gray-800";
            let headerBgClass = "bg-gray-900/90";
            let badgeClass = "";
            let badgeLabel = "";
            let badgeDesc = "";

            if (group.category === "exact_addr") {
                borderClass = "border-red-800/70";
                headerBgClass = "bg-gradient-to-r from-red-950/50 via-gray-900 to-gray-900";
                badgeClass = "bg-red-950/90 text-red-200 border border-red-700/70";
                badgeLabel = "二重登録の可能性大";
                badgeDesc = "氏名と住所（または郵便番号）が一致しています";
            } else if (group.category === "same_name") {
                borderClass = "border-amber-800/60";
                headerBgClass = "bg-gradient-to-r from-amber-950/40 via-gray-900 to-gray-900";
                badgeClass = "bg-amber-950/90 text-amber-200 border border-amber-700/70";
                badgeLabel = "同姓同名または転居";
                badgeDesc = "氏名が一致していますが、住所が異なります";
            } else {
                borderClass = "border-sky-800/60";
                headerBgClass = "bg-gradient-to-r from-sky-950/40 via-gray-900 to-gray-900";
                badgeClass = "bg-sky-950/90 text-sky-200 border border-sky-700/70";
                badgeLabel = "同音異字（フリガナ一致）";
                badgeDesc = "フリガナが一致していますが、漢字表記が異なります";
            }

            card.className = `rounded-xl border ${borderClass} bg-gray-950/70 overflow-hidden shadow-lg`;

            // Group Header
            const header = document.createElement("div");
            header.className = `px-4 py-2.5 border-b border-gray-800/90 ${headerBgClass} flex flex-wrap items-center justify-between gap-2`;

            const leftInfo = document.createElement("div");
            leftInfo.className = "flex items-center gap-2.5 flex-wrap";

            const idxBadge = document.createElement("span");
            idxBadge.className = "text-[11px] font-mono px-2 py-0.5 rounded bg-gray-800 text-gray-300 border border-gray-700";
            idxBadge.textContent = `#${gIdx + 1}`;
            leftInfo.appendChild(idxBadge);

            const titleSpan = document.createElement("span");
            titleSpan.className = "text-sm font-bold text-white";
            titleSpan.textContent = group.displayNames.join(" / ");
            leftInfo.appendChild(titleSpan);

            if (group.displayKanas.length > 0) {
                const kanaSpan = document.createElement("span");
                kanaSpan.className = "text-xs text-gray-400";
                kanaSpan.textContent = `（${group.displayKanas.join(" / ")}）`;
                leftInfo.appendChild(kanaSpan);
            }

            const countSpan = document.createElement("span");
            countSpan.className = "text-xs font-mono px-2 py-0.5 rounded-full bg-gray-800/90 text-gray-200 border border-gray-700";
            countSpan.textContent = `${group.items.length}件`;
            leftInfo.appendChild(countSpan);

            const rightInfo = document.createElement("div");
            rightInfo.className = "flex items-center gap-2 flex-wrap";

            const descSpan = document.createElement("span");
            descSpan.className = "text-[11px] text-gray-400 hidden sm:inline";
            descSpan.textContent = badgeDesc;
            rightInfo.appendChild(descSpan);

            const catBadge = document.createElement("span");
            catBadge.className = `text-xs font-bold px-2.5 py-0.5 rounded-full ${badgeClass}`;
            catBadge.textContent = badgeLabel;
            rightInfo.appendChild(catBadge);

            header.appendChild(leftInfo);
            header.appendChild(rightInfo);
            card.appendChild(header);

            // Group Table
            const tableWrap = document.createElement("div");
            tableWrap.className = "overflow-x-auto";

            const table = document.createElement("table");
            table.className = "w-full text-xs text-left border-collapse";

            const thead = document.createElement("thead");
            thead.className = "bg-gray-900/60 text-gray-400 border-b border-gray-800/80 text-[11px]";
            thead.innerHTML = `
                <tr>
                    <th class="py-2 px-3 w-14 text-center">行</th>
                    <th class="py-2 px-3 w-36">氏名 / 敬称</th>
                    <th class="py-2 px-3 w-32">フリガナ</th>
                    <th class="py-2 px-3 w-28">連名</th>
                    <th class="py-2 px-3 w-24">郵便番号</th>
                    <th class="py-2 px-3 min-w-[220px]">住所</th>
                    <th class="py-2 px-3 w-36">印刷 / 送受 / 停止</th>
                    <th class="py-2 px-3 w-40">備考</th>
                    <th class="py-2 px-3 w-24 text-center">操作</th>
                </tr>
            `;
            table.appendChild(thead);

            const tbody = document.createElement("tbody");
            tbody.className = "divide-y divide-gray-800/70 text-gray-200";

            group.items.forEach(item => {
                const tr = document.createElement("tr");
                tr.className = "hover:bg-gray-900/70 transition-colors";

                // 行番号
                const tdRow = document.createElement("td");
                tdRow.className = "py-2.5 px-3 text-center font-mono text-gray-400";
                tdRow.textContent = item.rowNum;
                tr.appendChild(tdRow);

                // 氏名 / 敬称
                const tdName = document.createElement("td");
                tdName.className = "py-2.5 px-3 font-bold text-white whitespace-nowrap";
                const nameText = item.data.name || "（氏名なし）";
                const honorific = item.data.honorific ? ` ${item.data.honorific}` : "";
                tdName.textContent = `${nameText}${honorific}`;
                tr.appendChild(tdName);

                // フリガナ
                const tdKana = document.createElement("td");
                tdKana.className = "py-2.5 px-3 text-gray-300 whitespace-nowrap";
                tdKana.textContent = item.data.kana || "—";
                tr.appendChild(tdKana);

                // 連名
                const tdCo = document.createElement("td");
                tdCo.className = "py-2.5 px-3 text-gray-300 whitespace-nowrap";
                tdCo.textContent = item.data.co_recipient || "—";
                tr.appendChild(tdCo);

                // 郵便番号
                const tdZip = document.createElement("td");
                tdZip.className = "py-2.5 px-3 font-mono text-gray-300 whitespace-nowrap";
                tdZip.textContent = item.data.zip_code || "—";
                tr.appendChild(tdZip);

                // 住所
                const tdAddr = document.createElement("td");
                tdAddr.className = "py-2.5 px-3";
                const fullAddr = `${item.data.address1 || ""}${item.data.address2 ? " " + item.data.address2 : ""}`.trim();
                if (fullAddr) {
                    const addrSpan = document.createElement("span");
                    if (item.isDuplicateAddrInGroup) {
                        addrSpan.className = "text-red-300 font-semibold";
                    } else {
                        addrSpan.className = "text-gray-200";
                    }
                    addrSpan.textContent = fullAddr;
                    tdAddr.appendChild(addrSpan);

                    if (item.isDuplicateAddrInGroup) {
                        const dupTag = document.createElement("span");
                        dupTag.className = "ml-2 inline-block px-1.5 py-0.2 rounded text-[10px] font-bold bg-red-950/90 text-red-300 border border-red-800/70";
                        dupTag.textContent = "住所一致";
                        tdAddr.appendChild(dupTag);
                    }
                } else {
                    const emptyAddr = document.createElement("span");
                    emptyAddr.className = "text-gray-500 italic";
                    emptyAddr.textContent = "（住所未入力）";
                    tdAddr.appendChild(emptyAddr);
                }
                tr.appendChild(tdAddr);

                // 状態（印刷 / 送受 / 停止）
                const tdStatus = document.createElement("td");
                tdStatus.className = "py-2.5 px-3 whitespace-nowrap";
                const badgesWrap = document.createElement("div");
                badgesWrap.className = "flex items-center gap-1 flex-wrap";

                const pt = item.data.print_target;
                if (pt === true || pt === "○" || pt === "✓") {
                    const b = document.createElement("span");
                    b.className = "px-1.5 py-0.5 rounded text-[10px] font-bold bg-green-950/80 text-green-300 border border-green-800/60";
                    b.textContent = "印刷○";
                    badgesWrap.appendChild(b);
                } else if (pt === "保留中") {
                    const b = document.createElement("span");
                    b.className = "px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-950/80 text-sky-300 border border-sky-800/60";
                    b.textContent = "保留中";
                    badgesWrap.appendChild(b);
                }

                if (item.data.send_status) {
                    const b = document.createElement("span");
                    b.className = "px-1.5 py-0.5 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700";
                    b.textContent = item.data.send_status;
                    badgesWrap.appendChild(b);
                }
                if (item.data.receive_status) {
                    const b = document.createElement("span");
                    b.className = "px-1.5 py-0.5 rounded text-[10px] font-semibold bg-gray-800 text-gray-300 border border-gray-700";
                    b.textContent = item.data.receive_status;
                    badgesWrap.appendChild(b);
                }
                if (item.data.stop_sending === "停止") {
                    const b = document.createElement("span");
                    b.className = "px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-950/80 text-red-300 border border-red-800/60";
                    b.textContent = "送付停止";
                    badgesWrap.appendChild(b);
                }
                if (badgesWrap.childNodes.length === 0) {
                    const dash = document.createElement("span");
                    dash.className = "text-gray-500";
                    dash.textContent = "—";
                    badgesWrap.appendChild(dash);
                }
                tdStatus.appendChild(badgesWrap);
                tr.appendChild(tdStatus);

                // 備考
                const tdNotes = document.createElement("td");
                tdNotes.className = "py-2.5 px-3 text-gray-300 max-w-[180px] truncate";
                tdNotes.title = item.data.notes || "";
                tdNotes.textContent = item.data.notes || "—";
                tr.appendChild(tdNotes);

                // 操作（表で表示ボタン）
                const tdAction = document.createElement("td");
                tdAction.className = "py-2.5 px-3 text-center whitespace-nowrap";
                const jumpBtn = document.createElement("button");
                jumpBtn.type = "button";
                jumpBtn.className = "px-2.5 py-1 rounded-lg bg-gray-800 hover:bg-fuchsia-950/80 text-gray-200 hover:text-fuchsia-300 border border-gray-700 hover:border-fuchsia-700/70 text-[11px] font-semibold transition-all active:scale-95";
                jumpBtn.textContent = "表で表示";
                jumpBtn.addEventListener("click", () => {
                    focusRecordFromNamecheck(item.data.id);
                });
                tdAction.appendChild(jumpBtn);
                tr.appendChild(tdAction);

                tbody.appendChild(tr);
            });

            table.appendChild(tbody);
            tableWrap.appendChild(table);
            card.appendChild(tableWrap);
            container.appendChild(card);
        });
    };

    document.querySelectorAll("#namecheck-filter-buttons .namecheck-filter-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            currentNamecheckFilter = btn.getAttribute("data-filter") || "all";
            updateNamecheckFilterButtonsUI();
            renderNamecheckGroups();
        });
    });

    document.getElementById("btn-namecheck").addEventListener("click", async () => {
        if (!state.table) return;

        const rows = state.table.getRows();
        if (rows.length === 0) {
            alert("対象のレコードがありません。");
            return;
        }

        const records = rows.map((r, idx) => {
            const data = r.getData();
            return {
                idx,
                rowNum: idx + 1,
                data,
                normName: normalizeNamecheckStr(data.name),
                normKana: normalizeNamecheckKana(data.kana),
                normAddr: normalizeNamecheckAddr(data.address1, data.address2),
                normZip: normalizeNamecheckZip(data.zip_code)
            };
        });

        // Union-Find で「氏名一致」または「フリガナ一致」するレコードを同一グループにまとめる
        const parent = records.map((_, i) => i);
        const find = (x) => {
            while (parent[x] !== x) {
                parent[x] = parent[parent[x]];
                x = parent[x];
            }
            return x;
        };
        const union = (a, b) => {
            const ra = find(a);
            const rb = find(b);
            if (ra !== rb) parent[rb] = ra;
        };

        const nameIndexMap = new Map();
        const kanaIndexMap = new Map();

        records.forEach((rec, i) => {
            if (rec.normName) {
                if (nameIndexMap.has(rec.normName)) {
                    union(nameIndexMap.get(rec.normName), i);
                } else {
                    nameIndexMap.set(rec.normName, i);
                }
            }
            if (rec.normKana) {
                if (kanaIndexMap.has(rec.normKana)) {
                    union(kanaIndexMap.get(rec.normKana), i);
                } else {
                    kanaIndexMap.set(rec.normKana, i);
                }
            }
        });

        const rawComponents = new Map();
        records.forEach((rec, i) => {
            const root = find(i);
            if (!rawComponents.has(root)) rawComponents.set(root, []);
            rawComponents.get(root).push(rec);
        });

        const duplicateGroups = [];
        rawComponents.forEach(items => {
            if (items.length < 2) return;

            let hasSameNamePair = false;
            let hasExactAddrPair = false;
            const duplicateAddrIndices = new Set();

            for (let i = 0; i < items.length; i++) {
                for (let j = i + 1; j < items.length; j++) {
                    const a = items[i];
                    const b = items[j];
                    const sameName = Boolean(a.normName && b.normName && a.normName === b.normName);
                    if (sameName) {
                        hasSameNamePair = true;
                    }
                    const sameAddr = Boolean(
                        (a.normAddr && b.normAddr && (a.normAddr === b.normAddr || a.normAddr.includes(b.normAddr) || b.normAddr.includes(a.normAddr))) ||
                        (!a.normAddr && !b.normAddr && a.normZip && a.normZip.length >= 7 && a.normZip === b.normZip)
                    );
                    if (sameAddr) {
                        duplicateAddrIndices.add(i);
                        duplicateAddrIndices.add(j);
                        if (sameName || (!a.normName && !b.normName)) {
                            hasExactAddrPair = true;
                        }
                    }
                }
            }

            items.forEach((item, idx) => {
                item.isDuplicateAddrInGroup = duplicateAddrIndices.has(idx);
            });

            let category = "kana_only";
            let priority = 3;
            if (hasExactAddrPair) {
                category = "exact_addr";
                priority = 1;
            } else if (hasSameNamePair) {
                category = "same_name";
                priority = 2;
            }

            const displayNames = [...new Set(items.map(it => (it.data.name || "").trim()).filter(Boolean))];
            if (displayNames.length === 0) displayNames.push("（氏名未入力）");
            const displayKanas = [...new Set(items.map(it => (it.data.kana || "").trim()).filter(Boolean))];

            duplicateGroups.push({
                category,
                priority,
                items,
                displayNames,
                displayKanas
            });
        });

        if (duplicateGroups.length === 0) {
            alert("重複する宛名はありませんでした。");
            return;
        }

        // 優先度順（二重登録の可能性大 → 同姓同名または転居 → 同音異字）にソート
        duplicateGroups.sort((a, b) => {
            if (a.priority !== b.priority) return a.priority - b.priority;
            return a.items[0].rowNum - b.items[0].rowNum;
        });

        currentNamecheckGroups = duplicateGroups;
        currentNamecheckFilter = "all";

        const totalRecordsCount = duplicateGroups.reduce((acc, g) => acc + g.items.length, 0);
        const exactCount = duplicateGroups.filter(g => g.category === "exact_addr").length;
        const sameNameCount = duplicateGroups.filter(g => g.category === "same_name").length;
        const kanaCount = duplicateGroups.filter(g => g.category === "kana_only").length;

        const totalBadge = document.getElementById("namecheck-total-badge");
        if (totalBadge) totalBadge.textContent = `${duplicateGroups.length}グループ（計${totalRecordsCount}件）`;

        const countAllEl = document.getElementById("namecheck-count-all");
        const countExactEl = document.getElementById("namecheck-count-exact");
        const countSameEl = document.getElementById("namecheck-count-samename");
        const countKanaEl = document.getElementById("namecheck-count-kana");
        if (countAllEl) countAllEl.textContent = `${duplicateGroups.length}`;
        if (countExactEl) countExactEl.textContent = `${exactCount}`;
        if (countSameEl) countSameEl.textContent = `${sameNameCount}`;
        if (countKanaEl) countKanaEl.textContent = `${kanaCount}`;

        updateNamecheckFilterButtonsUI();
        renderNamecheckGroups();
        openNamecheckModal();
    });

    // 9. Quit Button
    document.getElementById("btn-quit").addEventListener("click", async () => {
        if (confirm("アプリケーションを終了しますか？\n（住所録のデータを変更した場合はアプリ終了前にExcel保存ボタンを押下してください。）")) {
            try {
                // Show closing overlay
                const overlay = document.createElement("div");
                overlay.className = "fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black/90 backdrop-blur-md text-white";
                overlay.innerHTML = `
                    <div class="p-8 text-center">
                        <div class="mb-4 flex justify-center">
                            <i data-lucide="power" class="w-16 h-16 text-red-500 animate-pulse" id="quit-icon"></i>
                        </div>
                        <h2 id="quit-title" class="text-2xl font-bold mb-2">終了しています...</h2>
                        <p id="quit-desc" class="text-gray-400">サーバーを停止しています。このタブを閉じても構いません。</p>
                    </div>
                `;
                document.body.appendChild(overlay);
                if (typeof lucide !== "undefined") lucide.createIcons();

                await fetch("/api/quit", { method: "POST" });

                // Try to close window (might not work in all browsers)
                setTimeout(() => {
                    window.close();
                    
                    // If window.close() fails (due to browser security), update the text
                    setTimeout(() => {
                        const title = document.getElementById("quit-title");
                        if (title) title.textContent = "アプリケーションを終了しました";
                        const desc = document.getElementById("quit-desc");
                        if (desc) desc.innerHTML = "バックエンドサーバーは正常に停止しました。<br>このブラウザタブは「×」ボタンで閉じてください。";
                        const icon = document.querySelector("#quit-icon, [data-lucide='power']");
                        if (icon) {
                            icon.classList.remove("animate-pulse", "text-red-500");
                            icon.classList.add("text-gray-500");
                        }
                    }, 300);
                }, 200);
            } catch (e) {
                console.error("Quit error:", e);
                alert("サーバーの停止に失敗しました。");
            }
        }
    });
}

// Generate Postcard HTML Elements for Batch Printing
async function printPostcards() {
    // 1. Filter print targets from the records currently on screen (filtered)
    const displayedContacts = state.table ? state.table.getData("active") : state.contacts;

    const targets = displayedContacts.filter(c => {
        const isTarget = isTrueValue(c.print_target);
        const isStopped = c.stop_sending === "停止";
        
        const modeRadio = document.querySelector('input[name="operation-mode"]:checked');
        const mode = modeRadio ? modeRadio.value : "nenga";

        if (mode === "nenga") {
            const isAlreadySent = c.send_status === "送";
            const isMourningReceived = c.receive_status === "喪受";
            return isTarget && !isStopped && !isAlreadySent && !isMourningReceived;
        } else {
            const isAlreadySentMourning = c.send_status === "喪送";
            return isTarget && !isStopped && !isAlreadySentMourning;
        }
    });

    if (targets.length === 0) {
        const modeRadio = document.querySelector('input[name="operation-mode"]:checked');
        const mode = modeRadio ? modeRadio.value : "nenga";
        if (mode === "nenga") {
            alert("印刷対象となる宛名がありません。\n(「印刷指定」済み、かつ「送付停止」でなく、「送付状況」が未送付で「受取状況」が喪受でない宛先が対象です)");
        } else {
            alert("印刷対象となる宛名がありません。\n(「印刷指定」済み、かつ「送付停止」でなく、「送付状況」が喪送でない宛先が対象です)");
        }
        return;
    }

    const confirmed = await showPrintConfirmModal({
        title: "はがき印刷",
        message: `${targets.length}件のはがきを印刷しますか？`,
        tableRows: targets,
        notice: `【用紙設定のご確認】\n印刷ダイアログで用紙サイズが「はがき」、余白が「なし」、レイアウトが「縦」に設定されていることをご確認ください。`,
        media: [
            { src: "/static/assets/postcard_print_guide.gif", alt: "はがき印刷の設定ガイド", caption: "↑ 印刷ダイアログでの用紙設定例" },
            { src: "/static/assets/postcard_print_sample.jpg", alt: "カセット方式の用紙セット方法", caption: "↑ カセット方式の用紙セット方法" }
        ]
    });
    if (!confirmed || (typeof confirmed === 'object' && !confirmed.confirmed)) {
        return;
    }

    let finalTargets = targets;
    if (typeof confirmed === 'object' && (confirmed.startNo !== null || confirmed.endNo !== null)) {
        const s = confirmed.startNo !== null && !isNaN(confirmed.startNo) ? Math.max(1, confirmed.startNo) : 1;
        const e = confirmed.endNo !== null && !isNaN(confirmed.endNo) ? Math.min(targets.length, confirmed.endNo) : targets.length;
        if (s <= e) {
            finalTargets = targets.slice(s - 1, e);
        } else {
            alert("印刷範囲の指定が正しくありません。");
            return;
        }
    }

    if (finalTargets.length === 0) {
        alert("指定された範囲に印刷対象がありません。");
        return;
    }

    // Remove any existing print container
    const oldContainer = document.querySelector(".print-postcard-container");
    if (oldContainer) oldContainer.remove();

    // 2. Construct printer-specific HTML structure
    const printContainer = document.createElement("div");
    printContainer.className = "print-postcard-container";

    const s = state.settings;

    finalTargets.forEach(contact => {
        const page = document.createElement("div");
        page.className = "print-page postcard-root";

        // Offset settings
        page.style.paddingTop = `${s.page_offset.top}mm`;
        page.style.paddingLeft = `${s.page_offset.left}mm`;

        // -- Add Front Illustrations (always behind all text, z-index: 1) --
        if (window.FrontIllustrations) {
            const illustLayer = window.FrontIllustrations.buildPrintLayer(s);
            if (illustLayer) {
                page.appendChild(illustLayer);
            }
        }

        // -- Add Recipient Zip --
        const recZip = document.createElement("div");
        recZip.className = "absolute font-mincho font-semibold text-gray-900 flex select-none";
        recZip.style.zIndex = "10";
        recZip.style.top = `${s.recipient_zip.top}mm`;
        recZip.style.left = `${s.recipient_zip.left}mm`;
        recZip.style.fontSize = `${s.recipient_zip.font_size}px`;

        const digits = getZipDigits(contact.zip_code);
        const pitch = s.recipient_zip.letter_spacing;
        digits.forEach((d, idx) => {
            const span = document.createElement("span");
            span.className = "zip-digit absolute text-center";
            span.textContent = d;
            span.style.width = "5.7mm";
            span.style.height = "8.0mm";
            span.style.lineHeight = "8.0mm";

            let leftOffset = idx * pitch;
            if (idx >= 3) {
                leftOffset += 1.2;
            }
            span.style.left = `${leftOffset}mm`;
            recZip.appendChild(span);
        });
        page.appendChild(recZip);

        // -- Add Recipient Address --
        const recAddr = document.createElement("div");
        recAddr.className = "absolute leading-relaxed flex flex-col items-start select-none py-1";
        recAddr.style.zIndex = "10";
        recAddr.style.top = "25mm";
        recAddr.style.right = "8mm";
        recAddr.style.height = "100mm";

        // Check if address1 and address2 should be merged (merged length <= 17 chars)
        const mergedAddr1 = getMergedOrOriginalAddress1(contact.address1, contact.address2);
        const isMergedPrint = shouldMergeAddress(contact.address1, contact.address2);

        // Always apply address2 indent when addr2 exists and is not merged
        const rawAddr2 = strVal(contact.address2).trim();

        const addr1 = document.createElement("div");
        addr1.className = "tate-gaki recipient-addr-1";
        addr1.innerHTML = formatTategakiText(mergedAddr1);
        recAddr.appendChild(addr1);

        let addr2 = null;
        if (!isMergedPrint && contact.address2) {
            addr2 = document.createElement("div");
            addr2.className = "tate-gaki recipient-addr-2";
            addr2.innerHTML = formatTategakiText(contact.address2);
            // Always apply address-offset indent
            if (rawAddr2) {
                addr2.classList.add("address-offset");
            }
            recAddr.appendChild(addr2);
        }

        // Calculate dynamic font size for address (tate-gaki, max ~17 chars at 5.0mm in 100mm height)
        const addr1Len = formatTategakiText(mergedAddr1).length;
        const addr2Len = (!isMergedPrint && contact.address2) ? formatTategakiText(contact.address2).length : 0;
        const maxAddrLen = Math.max(addr1Len, addr2Len);
        const baseAddrFontSize = 5.0; // mm

        if (maxAddrLen > 17) {
            const scale = 17.0 / maxAddrLen;
            const dynamicAddrFontSize = Math.max(3.0, baseAddrFontSize * scale);
            const dynamicLetterSpacing = Math.max(0.02, 0.15 * scale * 0.8);
            const addrStyle = `font-size: ${dynamicAddrFontSize.toFixed(1)}mm !important; letter-spacing: ${dynamicLetterSpacing.toFixed(3)}em !important; line-height: 1.2 !important;`;
            addr1.setAttribute("style", addrStyle);
            if (addr2) addr2.setAttribute("style", addrStyle);
        }
        // CSS class "address-offset" handles padding-left and align-self for offset layout
        page.appendChild(recAddr);

        // -- Add Recipient Names --
        const recNames = document.createElement("div");
        recNames.className = "absolute flex select-none justify-center";
        recNames.style.zIndex = "10";
        recNames.style.top = "25mm";
        recNames.style.left = "20mm";
        recNames.style.right = "20mm";
        recNames.style.height = "100mm";
        recNames.style.display = "flex";
        recNames.style.justifyContent = "center";

        const nameWrapper = document.createElement("div");
        nameWrapper.className = "flex flex-row-reverse gap-3.5 items-start";

        // Main name
        const nameCol = document.createElement("div");
        nameCol.className = "recipient-name-col";
        const { lastName, firstName } = getContactNameParts(contact);
        const fullName = joinNameOrKana(lastName, firstName);
        const hasSplitParts = Boolean(lastName && firstName);
        const honorific = contact.honorific || "様";

        // Calculate dynamic font size for print (same logic as preview)
        let maxCharsInCol = 0;
        if (hasSplitParts) {
            maxCharsInCol = Math.max(
                formatTategakiText(lastName).length,
                formatTategakiText(firstName).length,
                honorific.length
            );
        } else {
            maxCharsInCol = Math.max(
                formatTategakiText(fullName).length,
                honorific.length
            );
        }
        if (contact.co_recipient) {
            const coLen = formatTategakiText(contact.co_recipient).length;
            maxCharsInCol = Math.max(maxCharsInCol, coLen);
        }

        const baseFontSize = 10.5; // mm
        let dynamicFontSize = baseFontSize;
        let dynamicLetterSpacing = 0.15; // em

        if (maxCharsInCol > 3) {
            dynamicFontSize = Math.max(4.5, baseFontSize * (3.0 / maxCharsInCol));
            dynamicLetterSpacing = Math.max(0.02, 0.15 * (3.0 / maxCharsInCol));
        }

        const nameFontSizeStyle = `font-size: ${dynamicFontSize.toFixed(1)}mm !important; letter-spacing: ${dynamicLetterSpacing.toFixed(2)}em !important;`;
        const honorificFontSizeStyle = `font-size: ${dynamicFontSize.toFixed(1)}mm !important; letter-spacing: ${dynamicLetterSpacing.toFixed(2)}em !important;`;

        let nameHtml = "";
        if (hasSplitParts) {
            nameHtml = `
                <div class="tate-gaki font-normal" style="${nameFontSizeStyle}">${formatTategakiText(lastName)}</div>
                <div class="tate-gaki font-normal" style="${nameFontSizeStyle}">${formatTategakiText(firstName)}</div>
                <div class="recipient-honorific tate-gaki font-normal" style="${honorificFontSizeStyle}">${honorific}</div>
            `;
        } else {
            nameHtml = `
                <div class="tate-gaki font-normal" style="${nameFontSizeStyle}">${formatTategakiText(fullName)}</div>
                <div class="recipient-honorific tate-gaki font-normal" style="${honorificFontSizeStyle}">${honorific}</div>
            `;
        }
        nameCol.innerHTML = `
            <div class="flex flex-col justify-between items-center" style="height: 95mm;">
                ${nameHtml}
            </div>
        `;
        nameWrapper.appendChild(nameCol);

        // Joint name (if exists)
        if (contact.co_recipient) {
            const coCol = document.createElement("div");
            coCol.className = "recipient-name-col";

            // Align co_recipient with firstName position
            // Insert a spacer that matches the height of lastName
            const lastNameLen = (lastName.length || 2);
            const lastNameSpacer = `<div class="tate-gaki font-normal" style="visibility: hidden; ${nameFontSizeStyle}">${"　".repeat(lastNameLen)}</div>`;

            coCol.innerHTML = `
                <div class="flex flex-col justify-between items-center" style="height: 95mm;">
                    ${lastNameSpacer}
                    <div class="tate-gaki font-normal" style="${nameFontSizeStyle}">${formatTategakiText(contact.co_recipient)}</div>
                    <div class="recipient-honorific tate-gaki font-normal" style="${honorificFontSizeStyle}">${honorific}</div>
                </div>
            `;
            nameWrapper.appendChild(coCol);
        }

        recNames.appendChild(nameWrapper);
        page.appendChild(recNames);

        // -- Add Sender Info (if enabled) --
        if (s.sender.print_sender) {
            // Anchor container at the top-left of the postcard so child positions match the preview
            const senderCont = document.createElement("div");
            senderCont.className = "absolute select-none";
            senderCont.style.zIndex = "10";
            senderCont.style.left = "0mm";
            senderCont.style.top = "0mm";
            senderCont.style.width = "100mm";
            senderCont.style.height = "148mm";

            // Sender Address
            const sAddrContainer = document.createElement("div");
            sAddrContainer.className = "absolute flex flex-row-reverse items-start leading-tight";
            sAddrContainer.style.left = "18mm";
            sAddrContainer.style.top = "58mm";
            sAddrContainer.style.gap = "1.5mm";

            renderSenderAddressColumns(sAddrContainer, s.sender.address1, s.sender.address2);
            senderCont.appendChild(sAddrContainer);

            // Sender Name (bottom-aligned above zip code)
            const nameFormatted = formatTategakiText(s.sender.name);
            const sName = document.createElement("div");
            sName.className = "absolute tate-gaki font-bold sender-name";
            sName.style.left = "10mm";
            sName.style.bottom = "34mm";
            sName.style.maxHeight = "50mm";
            sName.innerHTML = nameFormatted;

            const nameLen = s.sender.name.trim().length;
            if (nameLen > 0) {
                let nameFontSize = 4.8;
                let nameHeight = nameLen * (nameFontSize * 1.3);
                if (nameHeight > 50.0) {
                    nameFontSize = Math.max(2.0, 50.0 / (nameLen * 1.3));
                    sName.style.fontSize = `${nameFontSize.toFixed(1)}mm !important`;
                }
            }

            senderCont.appendChild(sName);

            // Sender Joint Names (連名) - to the left of sender name
            const jointNames = (s.sender.joint_names || "").trim();
            if (jointNames) {
                const jointFormatted = formatTategakiText(jointNames);
                const sJoint = document.createElement("div");
                sJoint.className = "absolute tate-gaki font-bold sender-name";
                sJoint.style.left = "5mm";
                sJoint.style.bottom = "34mm";
                sJoint.style.maxHeight = "50mm";
                sJoint.innerHTML = jointFormatted;

                // Match font size with sender name
                if (sName.style.fontSize) {
                    sJoint.style.fontSize = sName.style.fontSize;
                }
                senderCont.appendChild(sJoint);
            }

            // Sender Zip (bottom, aligned with zip boxes)
            const sZip = document.createElement("div");
            sZip.className = "absolute font-mincho tracking-widest font-semibold";
            sZip.style.left = `${s.sender_zip.left}mm`;
            sZip.style.top = `${s.sender_zip.top}mm`;
            sZip.style.fontSize = `${s.sender_zip.font_size}px`;

            const sDigits = getZipDigits(s.sender.zip_code);
            const sPitch = s.sender_zip.letter_spacing;
            sDigits.forEach((d, idx) => {
                const span = document.createElement("span");
                span.className = "zip-digit absolute text-center";
                span.textContent = d;
                span.style.width = "3.1mm";
                span.style.height = "5.0mm";
                span.style.lineHeight = "5.0mm";
                let leftOffset = idx * sPitch;
                if (idx >= 3) {
                    leftOffset += 1.1;
                }
                span.style.left = `${leftOffset}mm`;
                sZip.appendChild(span);
            });
            senderCont.appendChild(sZip);

            page.appendChild(senderCont);
        }

        printContainer.appendChild(page);
    });

    document.body.classList.add("printing-postcards");
    document.body.appendChild(printContainer);

    const style = document.createElement('style');
    style.id = 'print-page-style';
    style.innerHTML = '@media print { @page { size: 100mm 148mm portrait; margin: 0; } }';
    document.head.appendChild(style);

    // 3. Trigger printing dialogue
    // Wait for fonts to ensure layout has loaded
    setTimeout(() => {
        window.print();

        if (document.head.contains(style)) document.head.removeChild(style);
        // After print completes/cancels, clean up and set targets status to "済"
        document.body.classList.remove("printing-postcards");
        printContainer.remove();

        // 印刷結果を保存するか確認する
        if (confirm("印刷済となった宛名先を更新します。よろしいですか？\n（印刷をキャンセルした場合などはキャンセルボタンを押下）")) {
            // Update printed items' status in our local state list
            const modeRadio = document.querySelector('input[name="operation-mode"]:checked');
            const mode = modeRadio ? modeRadio.value : "nenga";
            const newStatus = mode === "mochu" ? "喪送" : "送";

            finalTargets.forEach(c => {
                c.send_status = newStatus;
            });

            // Force rendering table update
            if (state.table) {
                state.table.updateData(finalTargets);
            }

            // Trigger auto-save Excel to commit changes
            document.getElementById("btn-save").click();
        }
    }, 500);
}

// ============================================================
// 郵便番号チェック機能
// zipcloud API を使って郵便番号と住所（町域名まで）の整合性を一括検証する
// ============================================================

/**
 * zipcloud API に郵便番号を問い合わせる
 * @param {string} zipcode ハイフンなし7桁の郵便番号
 * @param {{ throwOnNetworkError?: boolean }} [options]
 * @returns {Promise<Array|null>} レスポンスの results または null
 */
async function fetchZipcloud(zipcode, options = {}) {
    try {
        const res = await fetch(`/api/zipcloud?zipcode=${zipcode}`);
        if (!res.ok) {
            if (options.throwOnNetworkError) {
                const err = new Error("zipcloud API connection failed");
                err.isNetworkError = true;
                throw err;
            }
            return null;
        }
        const data = await res.json();
        if (data.network_error || data.status === 429 || (typeof data.status === "number" && data.status >= 500)) {
            if (options.throwOnNetworkError) {
                const err = new Error(data.message || `zipcloud API error (status: ${data.status})`);
                err.isNetworkError = true;
                throw err;
            }
            return null;
        }
        if (data.status === 200 && data.results && data.results.length > 0) {
            return data.results;
        }
        return null;
    } catch (e) {
        if (e && e.isNetworkError) throw e;
        console.error("zipcloud fetch error:", e);
        if (options.throwOnNetworkError) {
            const err = new Error(e.message || "zipcloud fetch error");
            err.isNetworkError = true;
            throw err;
        }
        return null;
    }
}

/**
 * 住所文字列を正規化して比較用にする
 * - 全角数字→半角数字
 * - 全角ハイフン系→半角ハイフン
 * - スペース除去
 */
function normalizeAddress(addr) {
    if (!addr) return "";
    let s = String(addr).trim();
    // 全角数字→半角数字
    s = s.replace(/[０-９]/g, m => String.fromCharCode(m.charCodeAt(0) - 0xFEE0));
    // 全角ハイフン類→半角ハイフン
    s = s.replace(/[－ー―‐−–—]/g, "-");
    // スペース除去
    s = s.replace(/[\s\u3000]/g, "");
    return s;
}

/**
 * 全レコードの郵便番号と住所（町域名まで）を zipcloud で一括検証する
 */
async function runZipCheck() {
    if (!state.table) {
        alert("テーブルが初期化されていません。");
        return;
    }

    const allData = state.table.getData();
    if (allData.length === 0) {
        alert("検証するレコードがありません。");
        return;
    }

    // オンライン接続チェック（zipcloud API への問い合わせにはインターネット接続が必要）
    if (navigator.onLine === false) {
        alert("オフライン環境のため、郵便番号チェックを実行できません。\nインターネットに接続した状態で再度お試しください。");
        return;
    }
    try {
        const healthRes = await fetch("/api/zipcloud/health");
        const healthJson = healthRes.ok ? await healthRes.json() : { online: false };
        if (!healthJson.online) {
            alert("インターネット（zipcloud API）に接続できないため、郵便番号チェックを実行できません。\nオンライン環境で再度お試しください。");
            return;
        }
    } catch (_) {
        alert("インターネット（zipcloud API）に接続できないため、郵便番号チェックを実行できません。\nオンライン環境で再度お試しください。");
        return;
    }

    if (!confirm("全レコードチェックのため時間を要することがあります。\n※本日取得済みの「郵便番号データ_YYYYMMDDhhmm」シートが存在する場合、そのシートの住所も参照します。")) {
        return;
    }

    // 処理中のオーバーレイを表示
    const overlay = document.createElement("div");
    overlay.id = "zipcheck-overlay";
    overlay.className = "fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm text-white";
    overlay.innerHTML = `
        <div class="p-8 text-center">
            <div class="mb-4 flex justify-center">
                <svg class="animate-spin w-12 h-12 text-cyan-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                    <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
            </div>
            <h2 class="text-xl font-bold mb-2">郵便番号チェック中...</h2>
            <p class="text-gray-400" id="zipcheck-progress">0 / ${allData.length} 件処理中</p>
        </div>
    `;
    document.body.appendChild(overlay);

    const progressEl = document.getElementById("zipcheck-progress");

    // まず全件の recommended_address をクリア
    const rows = state.table.getRows();
    rows.forEach(row => {
        row.update({ recommended_address: "" });
    });

    let mismatchCount = 0;
    let processedCount = 0;

    // ユニークな郵便番号をまとめてAPIコール回数を減らす
    const zipMap = new Map(); // zipcode -> results (cached)

    // 本日の既存データを取得してキャッシュにセットする
    try {
        const todayRes = await fetch("/api/today-zipcode-data");
        if (todayRes.ok) {
            const todayJson = await todayRes.json();
            if (todayJson.success && todayJson.data) {
                for (const [z, results] of Object.entries(todayJson.data)) {
                    zipMap.set(z, results);
                }
            }
        }
    } catch (e) {
        console.error("Failed to fetch today zipcode data:", e);
    }

    let abortedByNetworkError = false;
    let newlyFetchedCount = 0;

    for (let i = 0; i < allData.length; i++) {
        const contact = allData[i];

        // 全角数字を半角数字に変換してから抽出
        let zipStr = strVal(contact.zip_code);
        zipStr = zipStr.replace(/[０-９]/g, m => String.fromCharCode(m.charCodeAt(0) - 0xFEE0));
        const rawZip = zipStr.replace(/[^0-9]/g, "");

        // 7桁でない場合はスキップ
        if (rawZip.length !== 7) {
            processedCount++;
            if (progressEl) progressEl.textContent = `${processedCount} / ${allData.length} 件処理中`;
            continue;
        }

        // キャッシュにあればAPIコールをスキップ
        let results;
        if (zipMap.has(rawZip)) {
            results = zipMap.get(rawZip);
        } else {
            try {
                results = await fetchZipcloud(rawZip, { throwOnNetworkError: true });
            } catch (err) {
                abortedByNetworkError = true;
                break;
            }
            zipMap.set(rawZip, results);
            newlyFetchedCount++;
            // APIレート制限対策: 新規APIコール後に少し待つ
            await new Promise(r => setTimeout(r, 250));
        }

        if (results && results.length > 0) {
            // zipcloud が返す住所候補 (address1=都道府県, address2=市区町村, address3=町域)
            // 複数候補がある場合もある（同一郵便番号に複数町域）
            const contactAddr = normalizeAddress(contact.address1);

            // いずれかの候補の「都道府県+市区町村+町域」が住所1の先頭に含まれていれば一致
            let matched = false;
            for (const r of results) {
                const zipAddr = normalizeAddress(r.address1 + r.address2 + r.address3);
                if (contactAddr.startsWith(zipAddr)) {
                    matched = true;
                    break;
                }
                // address3が空の場合（「以下に掲載がない場合」など）は都道府県+市区町村だけで比較
                if (!r.address3 || r.address3 === "以下に掲載がない場合") {
                    const zipAddrPartial = normalizeAddress(r.address1 + r.address2);
                    if (contactAddr.startsWith(zipAddrPartial)) {
                        matched = true;
                        break;
                    }
                }
            }

            if (!matched) {
                // 不一致 → 推奨住所を設定（最初の候補を使用）
                const bestResult = results[0];
                const recommendedAddr = bestResult.address1 + bestResult.address2 + (bestResult.address3 || "");

                // テーブルの該当行を更新
                const row = state.table.getRows().find(r => r.getData().id === contact.id);
                if (row) {
                    row.update({ recommended_address: recommendedAddr });
                }
                mismatchCount++;
            }
        } else {
            // 該当する郵便番号の住所が存在しなかった場合 (NULL)
            const row = state.table.getRows().find(r => r.getData().id === contact.id);
            if (row) {
                row.update({ recommended_address: "住所なし" });
            }
            mismatchCount++;
        }

        processedCount++;
        if (progressEl) progressEl.textContent = `${processedCount} / ${allData.length} 件処理中`;
    }

    // zipcloudで問い合わせた郵便番号と住所のリストを表（シート保存用）として整形
    const zipSheetRecords = [];
    zipMap.forEach((results, rawZip) => {
        const formattedZip = rawZip.length === 7 ? `${rawZip.slice(0, 3)}-${rawZip.slice(3)}` : rawZip;
        if (results && results.length > 0) {
            results.forEach(r => {
                zipSheetRecords.push({
                    zipcode: formattedZip,
                    address1: r.address1 || "",
                    address2: r.address2 || "",
                    address3: r.address3 || "",
                    full_address: (r.address1 || "") + (r.address2 || "") + (r.address3 || "")
                });
            });
        } else {
            zipSheetRecords.push({
                zipcode: formattedZip,
                address1: "",
                address2: "",
                address3: "",
                full_address: "住所なし"
            });
        }
    });

    // Excelファイルに「郵便番号データ_YYYYMMDDhhmm」シートを追加・保存
    // （途中中断時でも、今回新たに取得できた分があればリトライ再開用に保存する）
    let savedSheetName = "";
    let saveErrorMsg = "";
    const shouldSaveSheet = zipSheetRecords.length > 0 && (!abortedByNetworkError || newlyFetchedCount > 0);
    if (shouldSaveSheet) {
        try {
            const saveRes = await fetch("/api/save-zipcode-sheet", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ records: zipSheetRecords })
            });
            const saveJson = await saveRes.json();
            if (saveRes.ok && saveJson.sheet_name) {
                savedSheetName = saveJson.sheet_name;
            } else {
                saveErrorMsg = saveJson.detail || saveJson.error || "保存APIエラー";
            }
        } catch (err) {
            console.error("Failed to save zipcode sheet:", err);
            saveErrorMsg = err.message;
        }
    }

    // オーバーレイ除去
    overlay.remove();

    // 結果ダイアログ
    let msg = "";
    if (abortedByNetworkError) {
        msg = `郵便番号チェックを途中で中断しました（${processedCount} / ${allData.length} 件処理済み）\n\n`;
        msg += `インターネット接続の切断、または zipcloud API のアクセス制限により問い合わせを継続できませんでした。\n`;
        if (mismatchCount > 0) {
            msg += `処理済み分の中で ${mismatchCount} 件の相違・不整合（「住所なし」を含む）がありました。\n`;
        }
        if (savedSheetName) {
            msg += `\n取得できた郵便番号データを新しいシート『${savedSheetName}』に保存しました。\n時間をおいて再度「郵便番号チェック」を実行すると、取得済みのデータを参照し未取得分から再開します。`;
        } else if (saveErrorMsg) {
            msg += `\n【エラー】取得済みデータのExcelシートへの保存に失敗しました。\n詳細: ${saveErrorMsg}`;
        } else {
            msg += `\nオンライン環境を確認のうえ、再度お試しください。`;
        }
    } else {
        msg = `郵便番号チェック完了\n\n`;
        if (mismatchCount > 0) {
            msg += `${mismatchCount}件の相違・不整合（「住所なし」を含む）がありました。\n「推奨住所」列を確認してください。\n`;
        } else {
            msg += `全件一致しました。\n`;
        }

        if (savedSheetName) {
            msg += `\n問い合わせ結果を新しいシート『${savedSheetName}』に記録しました。`;
        } else if (saveErrorMsg) {
            msg += `\n【エラー】問い合わせ結果のExcelシートへの保存に失敗しました。\n詳細: ${saveErrorMsg}`;
        }
    }

    alert(msg);

    if (mismatchCount > 0) {
        // 推奨住所ありフィルタを自動選択
        document.getElementById("filter-recommended-address").value = "exists";
        applyFilters();
    }
}

// ── スプラッシュ画面制御 ──────────────────────────
function initSplashScreen() {
    const overlay = document.getElementById("splash-overlay");
    const video = document.getElementById("splash-video");
    if (!overlay || !video) return;

    let isDismissed = false;

    const dismissSplash = () => {
        if (isDismissed) return;
        isDismissed = true;

        overlay.classList.add("splash-hidden");
        setTimeout(() => {
            overlay.style.display = "none";
            try {
                video.pause();
                video.removeAttribute("src");
                video.load();
            } catch (_) {}
        }, 550);

        document.removeEventListener("keydown", onKeyDown);
    };

    const onKeyDown = (e) => {
        if (e.key === "Escape" || e.key === " " || e.key === "Enter") {
            e.preventDefault();
            dismissSplash();
        }
    };

    // クリックでスキップ
    overlay.addEventListener("click", dismissSplash);

    // キーボードでスキップ
    document.addEventListener("keydown", onKeyDown);

    // 動画再生完了でフェードアウト
    video.addEventListener("ended", dismissSplash);

    // 自動再生
    const playPromise = video.play();
    if (playPromise !== undefined) {
        playPromise.catch((err) => {
            console.warn("Splash video autoplay prevented or failed:", err);
        });
    }

    // セーフティタイマー（最大2.5秒で自動的にフェードアウト）
    setTimeout(dismissSplash, 2500);
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSplashScreen);
} else {
    initSplashScreen();
}
