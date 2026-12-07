/* === 主題外掛：馬卡龍童趣風 (macaron-play) 專屬畫框、獎章與 PNG 匯出繪製 === */
(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  let mpFrameSeq = 0;
  let mpFlashSeq = 0;

  function escapeHTML(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getMacaronCornerSVG(posClass, transformAttr, gid, palette) {
    const { light, mid, deep, dotA, dotB, centerFill } = palette;
    return `
      <svg class="wood-corner ${posClass}" viewBox="0 0 44 44">
        <defs>
          <linearGradient id="${gid}_fan" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${light}" />
            <stop offset="55%" stop-color="${mid}" />
            <stop offset="100%" stop-color="${deep}" />
          </linearGradient>
        </defs>
        <g${transformAttr ? ` transform="${transformAttr}"` : ""}>
          <!-- 轉角奶油底片（完美銜接四邊邊條） -->
          <path d="M 3.5 4.2 C 3.5 3.4, 4.2 3.2, 5.2 3.2 L 21.5 3.2 L 21.5 17.5 L 17.5 17.5 L 17.5 21.5 L 3.2 21.5 L 3.2 5.2 Z"
            fill="#fdf8ef" stroke="#5c3d2e" stroke-width="2.2" stroke-linejoin="round" />
          <!-- 手繪馬卡龍波浪扇形護角 -->
          <path d="M 38.6 2.8 C 41.2 2.9, 41.8 6.4, 39.6 9.4 C 35.8 14.5, 29.4 15.6, 25.4 19.8 C 27.4 20.6, 27.6 23.4, 25.4 24.4 C 24.4 27, 21.6 27.2, 19.8 25.4 C 15.6 29.4, 14.5 35.8, 9.4 39.6 C 6.4 41.8, 2.9 41.2, 2.8 38.6 C 2.5 26.2, 5.2 15.8, 10.6 10.6 C 15.8 5.2, 26.2 2.5, 38.6 2.8 Z"
            fill="url(#${gid}_fan)" stroke="#5c3d2e" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round" />
          <!-- 兩側奶油白糖霜翼片 -->
          <path d="M 20.2 7.2 C 25.2 5.4, 31 5.6, 33.4 8.2 C 31.4 10.8, 28.2 12, 25.6 13.4 C 25.2 11.2, 23.6 10, 21.8 10.6 C 21.2 9, 20.8 8, 20.2 7.2 Z"
            fill="#fffdf8" stroke="#5c3d2e" stroke-width="1.4" stroke-linejoin="round" />
          <path d="M 7.2 20.2 C 5.4 25.2, 5.6 31, 8.2 33.4 C 10.8 31.4, 12 28.2, 13.4 25.6 C 11.2 25.2, 10 23.6, 10.6 21.8 C 9 21.2, 8 20.8, 7.2 20.2 Z"
            fill="#fffdf8" stroke="#5c3d2e" stroke-width="1.4" stroke-linejoin="round" />
          <!-- 中央迷你馬卡龍夾心圓徽 -->
          <circle cx="16.4" cy="16.4" r="7.8" fill="#fffdf8" stroke="#5c3d2e" stroke-width="1.9" />
          <circle cx="16.4" cy="16.4" r="5.5" fill="${mid}" stroke="#5c3d2e" stroke-width="1.2" stroke-dasharray="2.4 2" />
          <!-- 中央可愛小星星糖珠 -->
          <path d="M 16.4 12.2 Q 17.3 15.5, 20.6 16.4 Q 17.3 17.3, 16.4 20.6 Q 15.5 17.3, 12.2 16.4 Q 15.5 15.5, 16.4 12.2 Z"
            fill="${centerFill}" stroke="#5c3d2e" stroke-width="1.25" stroke-linejoin="round" />
          <!-- 兩端彩色小糖珠 -->
          <circle cx="36.6" cy="6.2" r="2.2" fill="${dotA}" stroke="#5c3d2e" stroke-width="1.2" />
          <circle cx="6.2" cy="36.6" r="2.2" fill="${dotB}" stroke="#5c3d2e" stroke-width="1.2" />
        </g>
      </svg>`;
  }

  function getMacaronFrameHTML() {
    const seq = ++mpFrameSeq;
    const cornerPalettes = {
      tl: { light: "#fde2e8", mid: "#f9a8d4", deep: "#f472b6", dotA: "#fef08a", dotB: "#bae6fd", centerFill: "#fef08a" },
      tr: { light: "#fef9c3", mid: "#fde047", deep: "#facc15", dotA: "#fbcfe8", dotB: "#bbf7d0", centerFill: "#fffdf8" },
      bl: { light: "#e0f2fe", mid: "#93c5fd", deep: "#60a5fa", dotA: "#bbf7d0", dotB: "#fbcfe8", centerFill: "#fef08a" },
      br: { light: "#dcfce7", mid: "#86efac", deep: "#4ade80", dotA: "#e9d5ff", dotB: "#fef08a", centerFill: "#fde2e8" }
    };

    return `
      <div class="history-glass-layer" aria-hidden="true"></div>
      <div class="history-wood-frame" aria-hidden="true">
        <!-- 上邊條：草莓馬卡龍粉 -->
        <svg class="wood-rail-top" viewBox="0 0 300 18" preserveAspectRatio="none">
          <path vector-effect="non-scaling-stroke" d="M 0 3 C 56 1, 118 5, 178 2 C 232 0, 270 4, 300 2 L 300 15 C 246 17, 190 12, 132 16 C 78 18, 34 13, 0 15 Z"
            fill="#f9bfd0" stroke="#5c3d2e" stroke-width="2.4" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 14 6 Q 82 4, 150 6.5 T 286 6"
            fill="none" stroke="#fffaf6" stroke-width="2" stroke-linecap="round" opacity="0.88" />
          <path vector-effect="non-scaling-stroke" d="M 16 11.5 Q 92 13, 168 10.5 T 286 11.5"
            fill="none" stroke="#f472b6" stroke-width="1.3" stroke-linecap="round" stroke-dasharray="6 5" opacity="0.72" />
        </svg>
        <!-- 下邊條：薄荷馬卡龍綠 -->
        <svg class="wood-rail-bottom" viewBox="0 0 300 18" preserveAspectRatio="none">
          <path vector-effect="non-scaling-stroke" d="M 0 3 C 62 6, 128 1, 192 4 C 244 6, 276 2, 300 4 L 300 16 C 244 14, 184 18, 122 15 C 70 13, 34 17, 0 15 Z"
            fill="#bcebd4" stroke="#5c3d2e" stroke-width="2.4" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 16 6.5 Q 90 8, 160 6 T 284 7"
            fill="none" stroke="#f5fff9" stroke-width="2" stroke-linecap="round" opacity="0.88" />
          <path vector-effect="non-scaling-stroke" d="M 18 12 Q 96 10.5, 174 12.5 T 284 11.5"
            fill="none" stroke="#34d399" stroke-width="1.3" stroke-linecap="round" stroke-dasharray="6 5" opacity="0.7" />
        </svg>
        <!-- 左邊條：晴空馬卡龍藍 -->
        <svg class="wood-rail-left" viewBox="0 0 18 300" preserveAspectRatio="none">
          <path vector-effect="non-scaling-stroke" d="M 3 0 C 1 58, 5 120, 2 182 C 1 236, 4 270, 2 300 L 15 300 C 17 244, 13 184, 16 122 C 18 66, 14 32, 15 0 Z"
            fill="#bde0fa" stroke="#5c3d2e" stroke-width="2.4" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 6.5 16 Q 5 92, 7.5 168 T 6.5 284"
            fill="none" stroke="#f3f9ff" stroke-width="2" stroke-linecap="round" opacity="0.88" />
          <path vector-effect="non-scaling-stroke" d="M 11.5 18 Q 13 96, 10.5 174 T 11.5 284"
            fill="none" stroke="#60a5fa" stroke-width="1.3" stroke-linecap="round" stroke-dasharray="6 5" opacity="0.7" />
        </svg>
        <!-- 右邊條：香草奶油黃 -->
        <svg class="wood-rail-right" viewBox="0 0 18 300" preserveAspectRatio="none">
          <path vector-effect="non-scaling-stroke" d="M 3 0 C 5 64, 1 126, 4 188 C 6 240, 2 272, 3 300 L 15 300 C 13 240, 17 180, 14 118 C 12 64, 16 32, 14 0 Z"
            fill="#fce79c" stroke="#5c3d2e" stroke-width="2.4" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 6.5 18 Q 8 96, 6 172 T 7 284"
            fill="none" stroke="#fffdf4" stroke-width="2" stroke-linecap="round" opacity="0.9" />
          <path vector-effect="non-scaling-stroke" d="M 11.5 16 Q 13 92, 10.5 170 T 11.5 284"
            fill="none" stroke="#f59e0b" stroke-width="1.3" stroke-linecap="round" stroke-dasharray="6 5" opacity="0.68" />
        </svg>
        ${getMacaronCornerSVG("wood-corner-tl", "", `mpf_${seq}_tl`, cornerPalettes.tl)}
        ${getMacaronCornerSVG("wood-corner-tr", "translate(44,0) scale(-1,1)", `mpf_${seq}_tr`, cornerPalettes.tr)}
        ${getMacaronCornerSVG("wood-corner-bl", "translate(0,44) scale(1,-1)", `mpf_${seq}_bl`, cornerPalettes.bl)}
        ${getMacaronCornerSVG("wood-corner-br", "translate(44,44) scale(-1,-1)", `mpf_${seq}_br`, cornerPalettes.br)}
      </div>`;
  }

  function getMacaronMedalHTML(count) {
    const textStr = String(count ?? 0);
    const fontSize = textStr.length >= 3 ? 21 : (textStr.length === 2 ? 25 : 28);
    return `
      <div class="history-medal-badge" aria-label="當日獲得 ${escapeHTML(textStr)} 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <!-- 左側薄荷綠燕尾緞帶 -->
          <path d="M 33 65 C 29 77, 25 90, 20 103 C 26 100, 31 98, 35 97 C 37 101, 40 105, 43 108 C 46 95, 49 82, 51 69 Z"
            fill="#9ae6c1" stroke="#5c3d2e" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round" />
          <path d="M 35 74 L 28 94" fill="none" stroke="#f3fff8" stroke-width="2.4" stroke-linecap="round" opacity="0.88" />
          <!-- 右側晴空藍燕尾緞帶 -->
          <path d="M 63 64 C 68 76, 73 89, 79 102 C 73 100, 68 98, 63 97 C 61 101, 58 105, 55 108 C 52 95, 49 82, 47 68 Z"
            fill="#9fd1fa" stroke="#5c3d2e" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round" />
          <path d="M 62 73 L 70 93" fill="none" stroke="#f2f9ff" stroke-width="2.4" stroke-linecap="round" opacity="0.88" />
          <!-- 奶油馬卡龍雲朵餅乾外圈 -->
          <path d="M 48 6
            C 53 5, 57 10, 61 10 C 66 9, 70 13, 71 17 C 77 18, 80 22, 79 27 C 84 29, 86 34, 83 39
            C 88 43, 88 48, 84 52 C 87 57, 85 62, 80 65 C 81 70, 77 74, 72 74 C 70 79, 65 81, 60 80
            C 57 84, 52 85, 48 82 C 44 85, 38 84, 35 80 C 30 81, 25 79, 24 74 C 19 74, 15 70, 16 65
            C 11 62, 9 57, 12 52 C 8 48, 8 43, 13 39 C 10 34, 12 29, 17 27 C 16 22, 19 18, 25 17
            C 26 13, 30 9, 35 10 C 39 10, 43 5, 48 6 Z"
            fill="#fde68a" stroke="#5c3d2e" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round" />
          <!-- 草莓糖霜圓餅中心 -->
          <circle cx="48" cy="45" r="27" fill="#fde2e8" stroke="#f472b6" stroke-width="2.5" />
          <circle cx="48" cy="45" r="22.5" fill="none" stroke="#fffdf8" stroke-width="2" stroke-dasharray="4 4" opacity="0.92" />
          <!-- 頂部三顆迷你馬卡龍糖珠 -->
          <circle cx="38" cy="19" r="3" fill="#86efac" stroke="#5c3d2e" stroke-width="1.5" />
          <circle cx="48" cy="16.5" r="3.4" fill="#c4b5fd" stroke="#5c3d2e" stroke-width="1.5" />
          <circle cx="58" cy="19" r="3" fill="#93c5fd" stroke="#5c3d2e" stroke-width="1.5" />
          <!-- 手繪奶油亮光 -->
          <path d="M 28 38 C 29 31, 34 26, 40 24" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" opacity="0.88" />
          <!-- 當日章數（純數字） -->
          <text x="48" y="46.5" text-anchor="middle" dominant-baseline="central"
            fill="#5c3d2e" stroke="#fffdf8" stroke-width="4" paint-order="stroke"
            font-size="${fontSize}" font-weight="900"
            font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">${escapeHTML(textStr)}</text>
        </svg>
      </div>`;
  }

  function getMacaronZeroMedalHTML() {
    return `
      <div class="history-medal-badge history-medal-zero" aria-label="當日獲得 0 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <!-- 左側柔霧薰衣草緞帶 -->
          <path d="M 33 65 C 29 77, 25 90, 20 103 C 26 100, 31 98, 35 97 C 37 101, 40 105, 43 108 C 46 95, 49 82, 51 69 Z"
            fill="#ddd6fe" stroke="#5c3d2e" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round" />
          <path d="M 35 74 L 28 94" fill="none" stroke="#faf5ff" stroke-width="2.2" stroke-linecap="round" opacity="0.85" />
          <!-- 右側霧灰藍緞帶 -->
          <path d="M 63 64 C 68 76, 73 89, 79 102 C 73 100, 68 98, 63 97 C 61 101, 58 105, 55 108 C 52 95, 49 82, 47 68 Z"
            fill="#cbd5e1" stroke="#5c3d2e" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round" />
          <path d="M 62 73 L 70 93" fill="none" stroke="#f8fafc" stroke-width="2.2" stroke-linecap="round" opacity="0.82" />
          <!-- 霧白蘇打雲朵外圈 -->
          <path d="M 48 6
            C 53 5, 57 10, 61 10 C 66 9, 70 13, 71 17 C 77 18, 80 22, 79 27 C 84 29, 86 34, 83 39
            C 88 43, 88 48, 84 52 C 87 57, 85 62, 80 65 C 81 70, 77 74, 72 74 C 70 79, 65 81, 60 80
            C 57 84, 52 85, 48 82 C 44 85, 38 84, 35 80 C 30 81, 25 79, 24 74 C 19 74, 15 70, 16 65
            C 11 62, 9 57, 12 52 C 8 48, 8 43, 13 39 C 10 34, 12 29, 17 27 C 16 22, 19 18, 25 17
            C 26 13, 30 9, 35 10 C 39 10, 43 5, 48 6 Z"
            fill="#e2e8f0" stroke="#5c3d2e" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round" />
          <!-- 牛奶奶油內圓與薰衣草虛線 -->
          <circle cx="48" cy="45" r="27" fill="#fdf8ef" stroke="#94a3b8" stroke-width="2.4" />
          <circle cx="48" cy="45" r="22.5" fill="none" stroke="#c4b5fd" stroke-width="1.8" stroke-dasharray="4 4" opacity="0.85" />
          <path d="M 29 37 C 31 29, 37 24, 45 22" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" opacity="0.92" />
          <text x="48" y="46.5" text-anchor="middle" dominant-baseline="central"
            fill="#6b5b52" stroke="#ffffff" stroke-width="3.5" paint-order="stroke"
            font-size="28" font-weight="900"
            font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">0</text>
        </svg>
      </div>`;
  }

  function getMacaronCornerFlashSVG(idx = 0) {
    const colors = [
      { mid: "#f9a8d4", outer: "#f472b6", star: "#fff1f5" },
      { mid: "#fde047", outer: "#f59e0b", star: "#fffbeb" },
      { mid: "#93c5fd", outer: "#60a5fa", star: "#eff6ff" },
      { mid: "#86efac", outer: "#34d399", star: "#ecfdf5" }
    ];
    const c = colors[idx % colors.length];
    const gid = `mpFlash_${idx}_${++mpFlashSeq}`;
    return `
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <defs>
          <radialGradient id="${gid}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="1" />
            <stop offset="45%" stop-color="${c.mid}" stop-opacity="0.92" />
            <stop offset="78%" stop-color="${c.outer}" stop-opacity="0.38" />
            <stop offset="100%" stop-color="${c.outer}" stop-opacity="0" />
          </radialGradient>
        </defs>
        <circle cx="30" cy="30" r="25" fill="url(#${gid})" />
        <path d="M30 3 L35 23 L57 30 L35 37 L30 57 L25 37 L3 30 L25 23 Z" fill="${c.star}" />
        <circle cx="15" cy="15" r="2.8" fill="${c.mid}" />
        <circle cx="46" cy="16" r="2.4" fill="#fef08a" />
        <circle cx="45" cy="45" r="2.6" fill="${c.mid}" />
      </svg>`;
  }

  function drawMacaronExportBackground(ctx, width, height) {
    // 暖奶油底色 + 雙層錯位手繪圓點（與 theme.css 一致）
    ctx.fillStyle = "#fdf8ef";
    ctx.fillRect(0, 0, width, height);

    const step = 46;
    ctx.save();
    for (let y = 0; y <= height + step; y += step) {
      for (let x = 0; x <= width + step; x += step) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "rgba(247, 224, 192, 0.36)";
        ctx.beginPath();
        ctx.arc(x + 23, y + 23, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawMacaronGlassSheen(ctx, x, y, w, h, helpers) {
    ctx.save();
    helpers.drawRoundRect(ctx, x, y, w, h, 14);
    ctx.clip();

    const tintGrad = ctx.createLinearGradient(x, y, x + w * 0.7, y + h);
    tintGrad.addColorStop(0, "rgba(255, 245, 248, 0.30)");
    tintGrad.addColorStop(0.45, "rgba(254, 249, 231, 0.16)");
    tintGrad.addColorStop(0.8, "rgba(224, 242, 254, 0.24)");
    tintGrad.addColorStop(1, "rgba(237, 229, 252, 0.26)");
    ctx.fillStyle = tintGrad;
    ctx.fillRect(x, y, w, h);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    const diag = Math.hypot(w, h) + 400;
    const bands = [
      { offset: 20, width: 24, alpha: 0.36 },
      { offset: 58, width: 7, alpha: 0.42 },
      { offset: 134, width: 16, alpha: 0.28 },
      { offset: 246, width: 30, alpha: 0.34 },
      { offset: 291, width: 6, alpha: 0.42 }
    ];
    for (let base = -diag; base < diag; base += 390) {
      bands.forEach((b) => {
        ctx.fillStyle = `rgba(255, 255, 255, ${b.alpha})`;
        ctx.fillRect(base + b.offset, -diag, b.width, diag * 2);
      });
    }
    ctx.restore();

    helpers.drawRoundRect(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 13.5);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  async function drawMacaronExportFrame(ctx, rect, helpers) {
    drawMacaronGlassSheen(ctx, rect.x + 11, rect.y + 11, rect.width - 22, rect.height - 22, helpers);

    const wrap = document.createElement("div");
    wrap.innerHTML = getMacaronFrameHTML();

    const parts = [
      { sel: ".wood-rail-top", x: rect.x + 12, y: rect.y, w: rect.width - 24, h: 17, bx: 0, by: 3 },
      { sel: ".wood-rail-bottom", x: rect.x + 12, y: rect.y + rect.height - 17, w: rect.width - 24, h: 17, bx: 0, by: 3 },
      { sel: ".wood-rail-left", x: rect.x, y: rect.y + 12, w: 16, h: rect.height - 24, bx: 3, by: 0 },
      { sel: ".wood-rail-right", x: rect.x + rect.width - 16, y: rect.y + 12, w: 16, h: rect.height - 24, bx: 3, by: 0 },
      { sel: ".wood-corner-tl", x: rect.x - 2, y: rect.y - 2, w: 36, h: 36, bx: 3, by: 3 },
      { sel: ".wood-corner-tr", x: rect.x + rect.width - 34, y: rect.y - 2, w: 36, h: 36, bx: 3, by: 3 },
      { sel: ".wood-corner-bl", x: rect.x - 2, y: rect.y + rect.height - 34, w: 36, h: 36, bx: 3, by: 3 },
      { sel: ".wood-corner-br", x: rect.x + rect.width - 34, y: rect.y + rect.height - 34, w: 36, h: 36, bx: 3, by: 3 }
    ];

    const prepared = parts.map((p) => {
      const rawEl = wrap.querySelector(p.sel);
      if (!rawEl) return { ...p, el: null, dx: p.x, dy: p.y, dw: p.w, dh: p.h };
      const vb = (rawEl.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
      if (vb.length === 4 && vb.every((n) => !isNaN(n)) && vb[2] > 0 && vb[3] > 0 && (p.bx || p.by)) {
        const clone = rawEl.cloneNode(true);
        const padVx = p.bx * (vb[2] / p.w);
        const padVy = p.by * (vb[3] / p.h);
        clone.setAttribute("viewBox", `${vb[0] - padVx} ${vb[1] - padVy} ${vb[2] + padVx * 2} ${vb[3] + padVy * 2}`);
        return { ...p, el: clone, dx: p.x - p.bx, dy: p.y - p.by, dw: p.w + p.bx * 2, dh: p.h + p.by * 2 };
      }
      return { ...p, el: rawEl, dx: p.x, dy: p.y, dw: p.w, dh: p.h };
    });

    const scale = helpers.scale || 2;
    const imgs = await Promise.all(prepared.map((p) => (
      helpers.svgElementToImage(p.el, p.dw * scale, p.dh * scale, scale)
    )));

    prepared.forEach((p, idx) => {
      const img = imgs[idx];
      if (img) ctx.drawImage(img, p.dx, p.dy, p.dw, p.dh);
    });
  }

  window.registerBabyStampTheme("macaron-play", {
    getFrameHTML: getMacaronFrameHTML,
    getMedalHTML: getMacaronMedalHTML,
    getZeroMedalHTML: getMacaronZeroMedalHTML,
    getCornerFlashSVG: getMacaronCornerFlashSVG,
    drawExportBackground: drawMacaronExportBackground,
    drawExportFrame: drawMacaronExportFrame
  });
})();
