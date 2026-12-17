/* === 主題外掛：魔法小公主風 (magic-princess) 專屬畫框、獎章與 PNG 匯出繪製 === */
(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  let prFrameSeq = 0;
  let prMedalSeq = 0;
  let prFlashSeq = 0;
  let prBottomPrincessSeq = 0;
  let runtimeInitialized = false;
  let bottomPrincessCleanupFn = null;

  function escapeHTML(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function ensurePrincessAnimStyle() {
    if (document.getElementById("magic-princess-corner-anim-style")) return;
    const style = document.createElement("style");
    style.id = "magic-princess-corner-anim-style";
    style.textContent = `
      .history-frame-box:not(.achievement-export-frame) .pr-wings-animated .pr-wing-left {
        transform-box: view-box;
        transform-origin: 0px 0px;
        animation: prWingFlapLeft 1s ease-in-out infinite;
      }
      .history-frame-box:not(.achievement-export-frame) .pr-wings-animated .pr-wing-right {
        transform-box: view-box;
        transform-origin: 0px 0px;
        animation: prWingFlapRight 1s ease-in-out infinite;
      }
      @keyframes prWingFlapLeft {
        0%, 100% { transform: rotate(-10deg); }
        50% { transform: rotate(18deg); }
      }
      @keyframes prWingFlapRight {
        0%, 100% { transform: rotate(10deg); }
        50% { transform: rotate(-18deg); }
      }
      html[data-theme="magic-princess"] .pr-bottom-princess-host {
        position: relative;
        width: 100%;
        height: 0;
        overflow: visible;
        pointer-events: none;
        z-index: 2;
      }
      html[data-theme="magic-princess"] .pr-bottom-princess-stage {
        position: absolute;
        left: 50%;
        top: 10px;
        width: 200px;
        height: 220px;
        transform: translateX(-50%);
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
      }
      html[data-theme="magic-princess"] .pr-princess-interactive-canvas {
        width: 200px;
        height: 220px;
        display: block;
        pointer-events: auto;
        touch-action: pan-x pan-y;
        user-select: none;
        -webkit-user-select: none;
        -webkit-tap-highlight-color: transparent;
        filter: drop-shadow(0 5px 12px rgba(90, 46, 62, 0.15));
      }
      @media (prefers-reduced-motion: reduce) {
        .history-frame-box .pr-wings-animated .pr-wing-left,
        .history-frame-box .pr-wings-animated .pr-wing-right {
          animation: none;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function getPrincessCornerSVG(posClass, joinTransform, cx, cy, tiltDeg, gid, animated) {
    const animClass = animated ? " pr-wings-animated" : "";
    return `
      <svg class="wood-corner ${posClass}${animClass}" viewBox="0 0 44 44">
        <defs>
          <linearGradient id="${gid}_gold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fffbeb" />
            <stop offset="35%" stop-color="#fde68a" />
            <stop offset="78%" stop-color="#f5b82e" />
            <stop offset="100%" stop-color="#d4901d" />
          </linearGradient>
          <linearGradient id="${gid}_wing" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ffffff" />
            <stop offset="55%" stop-color="#fdf0f5" />
            <stop offset="100%" stop-color="#e9d5ff" />
          </linearGradient>
        </defs>
        <!-- 轉角柔和接縫底片（讓四邊畫框在翅膀拍動時仍無縫銜接） -->
        <g${joinTransform ? ` transform="${joinTransform}"` : ""}>
          <path d="M 5.8 7.2 Q 5.8 5.8, 7.2 5.8 L 21 5.8 L 21 19.6 L 18.6 19.6 L 18.6 21 L 5.8 21 Z"
            fill="#f7d5e4" stroke="#5a2e3e" stroke-width="2.1" stroke-linejoin="round" />
        </g>
        <!-- 三尖刺小皇冠與兩側小翅膀（依四角向外對角角度旋轉） -->
        <g transform="translate(${cx}, ${cy}) rotate(${tiltDeg})">
          <!-- 左側小翅膀 -->
          <g transform="translate(-8.2, 1.4)">
            <g class="pr-wing-left">
              <path d="M 1.2 -1.2 C -2.8 -6.6, -10.2 -7.4, -13.0 -3.8 C -14.0 -2.4, -12.6 -0.2, -9.6 0.2 C -11.4 1.4, -10.4 3.8, -7.6 3.8 C -4.8 3.8, -2.0 2.6, 1.2 2.2 Z"
                fill="url(#${gid}_wing)" stroke="#5a2e3e" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" />
              <path d="M -2.2 0.2 Q -6.2 -0.6, -9.2 -2.2"
                fill="none" stroke="#d8b4fe" stroke-width="1.25" stroke-linecap="round" opacity="0.92" />
            </g>
          </g>
          <!-- 右側小翅膀 -->
          <g transform="translate(8.2, 1.4)">
            <g class="pr-wing-right">
              <path d="M -1.2 -1.2 C 2.8 -6.6, 10.2 -7.4, 13.0 -3.8 C 14.0 -2.4, 12.6 -0.2, 9.6 0.2 C 11.4 1.4, 10.4 3.8, 7.6 3.8 C 4.8 3.8, 2.0 2.6, -1.2 2.2 Z"
                fill="url(#${gid}_wing)" stroke="#5a2e3e" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" />
              <path d="M 2.2 0.2 Q 6.2 -0.6, 9.2 -2.2"
                fill="none" stroke="#d8b4fe" stroke-width="1.25" stroke-linecap="round" opacity="0.92" />
            </g>
          </g>
          <!-- 簡單三尖刺小皇冠（中間最長、兩側較短） -->
          <path d="M -8.6 6.2 L -10.2 -5.0 L -4.4 -0.4 L 0 -11.4 L 4.4 -0.4 L 10.2 -5.0 L 8.6 6.2 Q 0 8.0, -8.6 6.2 Z"
            fill="url(#${gid}_gold)" stroke="#5a2e3e" stroke-width="2.05" stroke-linejoin="round" stroke-linecap="round" />
          <!-- 皇冠底座裝飾線與小寶石 -->
          <path d="M -8.2 3.4 Q 0 5.0, 8.2 3.4"
            fill="none" stroke="#5a2e3e" stroke-width="1.35" stroke-linecap="round" />
          <path d="M 0 -2.4 L 2.2 0.4 L 0 3.0 L -2.2 0.4 Z"
            fill="#f472b6" stroke="#5a2e3e" stroke-width="1.1" stroke-linejoin="round" />
          <path d="M -1.1 -5.2 L -0.3 -8.4"
            fill="none" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round" opacity="0.88" />
        </g>
      </svg>`;
  }

  function getPrincessFrameHTML(context = "history") {
    ensurePrincessAnimStyle();
    const seq = ++prFrameSeq;
    const isAnimated = context === "history";
    return `
      <div class="history-glass-layer" aria-hidden="true"></div>
      <div class="history-wood-frame" aria-hidden="true">
        <!-- 上邊條：玫瑰粉繪本金飾框 -->
        <svg class="wood-rail-top" viewBox="0 0 300 18" preserveAspectRatio="none">
          <path vector-effect="non-scaling-stroke" d="M 0 3.5 C 54 1, 116 5.5, 176 2 C 230 0.5, 268 4.5, 300 2.5 L 300 14.5 C 248 17, 192 12, 134 15.5 C 80 17.5, 36 12.5, 0 15 Z"
            fill="#f6b8cb" stroke="#5a2e3e" stroke-width="2.4" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 14 6 Q 84 4, 154 6.5 T 286 6"
            fill="none" stroke="#fffdf7" stroke-width="1.8" stroke-linecap="round" opacity="0.9" />
          <path vector-effect="non-scaling-stroke" d="M 18 11.5 Q 92 13, 168 10.5 T 284 11.5"
            fill="none" stroke="#f5b82e" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="7 5" opacity="0.92" />
        </svg>
        <!-- 下邊條：玫瑰粉繪本金飾框 -->
        <svg class="wood-rail-bottom" viewBox="0 0 300 18" preserveAspectRatio="none">
          <path vector-effect="non-scaling-stroke" d="M 0 3.5 C 62 6.5, 128 1.5, 190 4.5 C 242 6.5, 276 2, 300 4.5 L 300 15.5 C 244 13.5, 184 17.5, 122 14.5 C 70 12.5, 34 17, 0 14.5 Z"
            fill="#f1a6be" stroke="#5a2e3e" stroke-width="2.4" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 16 6.5 Q 90 8, 160 6 T 284 7"
            fill="none" stroke="#fff7fa" stroke-width="1.8" stroke-linecap="round" opacity="0.88" />
          <path vector-effect="non-scaling-stroke" d="M 18 11.8 Q 96 10.3, 174 12.3 T 284 11.3"
            fill="none" stroke="#f5b82e" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="7 5" opacity="0.9" />
        </svg>
        <!-- 左邊條：薰衣草紫繪本金飾框 -->
        <svg class="wood-rail-left" viewBox="0 0 18 300" preserveAspectRatio="none">
          <path vector-effect="non-scaling-stroke" d="M 3.5 0 C 1 58, 5.5 120, 2 182 C 1 236, 4.5 270, 2.5 300 L 15 300 C 17 244, 12.5 184, 15.5 122 C 17.5 66, 13.5 32, 15 0 Z"
            fill="#e4d0f8" stroke="#5a2e3e" stroke-width="2.4" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 6.5 16 Q 5 92, 7.5 168 T 6.5 284"
            fill="none" stroke="#fdfaff" stroke-width="1.8" stroke-linecap="round" opacity="0.9" />
          <path vector-effect="non-scaling-stroke" d="M 11.5 18 Q 13 96, 10.5 174 T 11.5 284"
            fill="none" stroke="#f5b82e" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="7 5" opacity="0.88" />
        </svg>
        <!-- 右邊條：薰衣草紫繪本金飾框 -->
        <svg class="wood-rail-right" viewBox="0 0 18 300" preserveAspectRatio="none">
          <path vector-effect="non-scaling-stroke" d="M 3 0 C 5.5 64, 1 126, 4.5 188 C 6.5 240, 2 272, 3.5 300 L 15 300 C 13 240, 17 180, 14 118 C 12 64, 16.5 32, 14 0 Z"
            fill="#dcc2f5" stroke="#5a2e3e" stroke-width="2.4" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 6.5 18 Q 8 96, 6 172 T 7 284"
            fill="none" stroke="#fcf8ff" stroke-width="1.8" stroke-linecap="round" opacity="0.88" />
          <path vector-effect="non-scaling-stroke" d="M 11.5 16 Q 13 92, 10.5 170 T 11.5 284"
            fill="none" stroke="#f5b82e" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="7 5" opacity="0.88" />
        </svg>
        ${getPrincessCornerSVG("wood-corner-tl", "", 14.5, 14.5, -45, `prf_${seq}_tl`, isAnimated)}
        ${getPrincessCornerSVG("wood-corner-tr", "translate(44,0) scale(-1,1)", 29.5, 14.5, 45, `prf_${seq}_tr`, isAnimated)}
        ${getPrincessCornerSVG("wood-corner-bl", "translate(0,44) scale(1,-1)", 14.5, 29.5, -135, `prf_${seq}_bl`, isAnimated)}
        ${getPrincessCornerSVG("wood-corner-br", "translate(44,44) scale(-1,-1)", 29.5, 29.5, 135, `prf_${seq}_br`, isAnimated)}
      </div>`;
  }

  function getPrincessMedalHTML(count) {
    const seq = ++prMedalSeq;
    const textStr = String(count ?? 0);
    const fontSize = textStr.length >= 3 ? 20 : (textStr.length === 2 ? 24 : 27);
    return `
      <div class="history-medal-badge" aria-label="當日獲得 ${escapeHTML(textStr)} 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <linearGradient id="prm_${seq}_gold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fef9c3" />
              <stop offset="48%" stop-color="#f8c66e" />
              <stop offset="100%" stop-color="#e59a28" />
            </linearGradient>
            <linearGradient id="prm_${seq}_inner" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#fffdf8" />
              <stop offset="100%" stop-color="#fce7f1" />
            </linearGradient>
          </defs>
          <!-- 左側薰衣草魔法緞帶 -->
          <path d="M 33 70 C 29 81, 25 92, 20 104 C 26 101, 31 99, 35 98 C 37 102, 40 105, 43 108 C 46 96, 49 84, 51 73 Z"
            fill="#d8b4fe" stroke="#5a2e3e" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" />
          <path d="M 35 78 L 28 96" fill="none" stroke="#faf5ff" stroke-width="2.2" stroke-linecap="round" opacity="0.88" />
          <!-- 右側玫瑰粉魔法緞帶 -->
          <path d="M 63 69 C 68 80, 73 91, 79 103 C 73 101, 68 99, 63 98 C 61 102, 58 105, 55 108 C 52 96, 49 84, 47 72 Z"
            fill="#f49bb8" stroke="#5a2e3e" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" />
          <path d="M 62 77 L 70 95" fill="none" stroke="#fff1f6" stroke-width="2.2" stroke-linecap="round" opacity="0.88" />
          <!-- 頂部手繪金色小皇冠 -->
          <path d="M 34 21 L 31 8 L 41 14 L 48 4 L 55 14 L 65 8 L 62 21 Z"
            fill="url(#prm_${seq}_gold)" stroke="#5a2e3e" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round" />
          <circle cx="48" cy="14.5" r="2.6" fill="#ec4899" stroke="#5a2e3e" stroke-width="1.2" />
          <circle cx="38" cy="16.5" r="1.9" fill="#c084fc" stroke="#5a2e3e" stroke-width="1.1" />
          <circle cx="58" cy="16.5" r="1.9" fill="#c084fc" stroke="#5a2e3e" stroke-width="1.1" />
          <!-- 花瓣蕾絲形金色公主徽章外圈 -->
          <path d="M 48 16
            C 52 15, 56 19, 60 19 C 65 19, 68 22, 70 26 C 75 26, 78 30, 78 35 C 82 37, 84 42, 82 47
            C 86 50, 86 55, 82 59 C 85 64, 83 68, 78 71 C 79 75, 75 79, 70 79 C 69 84, 64 86, 59 84
            C 56 88, 51 89, 48 86 C 44 89, 39 88, 36 84 C 31 86, 26 84, 25 79 C 20 79, 16 75, 17 71
            C 12 68, 10 64, 13 59 C 9 55, 9 50, 13 47 C 11 42, 13 37, 17 35 C 17 30, 20 26, 25 26
            C 27 22, 30 19, 35 19 C 39 19, 43 15, 48 16 Z"
            fill="url(#prm_${seq}_gold)" stroke="#5a2e3e" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" />
          <!-- 粉紅奶油繪本內圓與魔法星芒點線 -->
          <circle cx="48" cy="52" r="24.5" fill="url(#prm_${seq}_inner)" stroke="#e2789c" stroke-width="2.3" />
          <circle cx="48" cy="52" r="20.5" fill="none" stroke="#f5b82e" stroke-width="1.7" stroke-dasharray="3.5 4" opacity="0.88" />
          <!-- 兩側小星芒點綴 -->
          <path d="M 27 46 L 28.2 49 L 31.2 50.2 L 28.2 51.4 L 27 54.4 L 25.8 51.4 L 22.8 50.2 L 25.8 49 Z" fill="#f5b82e" />
          <path d="M 69 46 L 70.2 49 L 73.2 50.2 L 70.2 51.4 L 69 54.4 L 67.8 51.4 L 64.8 50.2 L 67.8 49 Z" fill="#f5b82e" />
          <!-- 當日章數（純數字） -->
          <text x="48" y="53" text-anchor="middle" dominant-baseline="central"
            fill="#5a2e3e" stroke="#fffdf7" stroke-width="4" paint-order="stroke"
            font-size="${fontSize}" font-weight="900"
            font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">${escapeHTML(textStr)}</text>
        </svg>
      </div>`;
  }

  function getPrincessZeroMedalHTML() {
    return `
      <div class="history-medal-badge history-medal-zero" aria-label="當日獲得 0 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <!-- 左側霧薰衣草緞帶 -->
          <path d="M 33 70 C 29 81, 25 92, 20 104 C 26 101, 31 99, 35 98 C 37 102, 40 105, 43 108 C 46 96, 49 84, 51 73 Z"
            fill="#d9cde8" stroke="#5a2e3e" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" />
          <path d="M 35 78 L 28 96" fill="none" stroke="#faf7fd" stroke-width="2.1" stroke-linecap="round" opacity="0.82" />
          <!-- 右側霧玫瑰灰緞帶 -->
          <path d="M 63 69 C 68 80, 73 91, 79 103 C 73 101, 68 99, 63 98 C 61 102, 58 105, 55 108 C 52 96, 49 84, 47 72 Z"
            fill="#e2c7d2" stroke="#5a2e3e" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" />
          <path d="M 62 77 L 70 95" fill="none" stroke="#fdf5f8" stroke-width="2.1" stroke-linecap="round" opacity="0.82" />
          <!-- 頂部霧銀小皇冠 -->
          <path d="M 34 21 L 31 8 L 41 14 L 48 4 L 55 14 L 65 8 L 62 21 Z"
            fill="#e5deed" stroke="#5a2e3e" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round" />
          <circle cx="48" cy="14.5" r="2.3" fill="#c4b5d6" stroke="#5a2e3e" stroke-width="1.2" />
          <!-- 霧銀紫蕾絲徽章外圈 -->
          <path d="M 48 16
            C 52 15, 56 19, 60 19 C 65 19, 68 22, 70 26 C 75 26, 78 30, 78 35 C 82 37, 84 42, 82 47
            C 86 50, 86 55, 82 59 C 85 64, 83 68, 78 71 C 79 75, 75 79, 70 79 C 69 84, 64 86, 59 84
            C 56 88, 51 89, 48 86 C 44 89, 39 88, 36 84 C 31 86, 26 84, 25 79 C 20 79, 16 75, 17 71
            C 12 68, 10 64, 13 59 C 9 55, 9 50, 13 47 C 11 42, 13 37, 17 35 C 17 30, 20 26, 25 26
            C 27 22, 30 19, 35 19 C 39 19, 43 15, 48 16 Z"
            fill="#dfd6ea" stroke="#5a2e3e" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" />
          <!-- 柔白粉紫內圓與虛線 -->
          <circle cx="48" cy="52" r="24.5" fill="#fcf9fd" stroke="#a68ba0" stroke-width="2.2" />
          <circle cx="48" cy="52" r="20.5" fill="none" stroke="#d8b4fe" stroke-width="1.6" stroke-dasharray="3.5 4" opacity="0.82" />
          <path d="M 31 43 C 33 36, 39 31, 46 30" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" opacity="0.92" />
          <text x="48" y="53" text-anchor="middle" dominant-baseline="central"
            fill="#7a5768" stroke="#ffffff" stroke-width="3.5" paint-order="stroke"
            font-size="27" font-weight="900"
            font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">0</text>
        </svg>
      </div>`;
  }

  function getPrincessCornerFlashSVG(idx = 0) {
    const colors = [
      { mid: "#f9a8d4", outer: "#ec4899", star: "#fffbeb" },
      { mid: "#fde68a", outer: "#f59e0b", star: "#ffffff" },
      { mid: "#d8b4fe", outer: "#a855f7", star: "#fff5fa" },
      { mid: "#fbcfe8", outer: "#f472b6", star: "#fef9c3" }
    ];
    const c = colors[idx % colors.length];
    const gid = `prFlash_${idx}_${++prFlashSeq}`;
    return `
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <defs>
          <radialGradient id="${gid}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="1" />
            <stop offset="44%" stop-color="${c.mid}" stop-opacity="0.94" />
            <stop offset="78%" stop-color="${c.outer}" stop-opacity="0.38" />
            <stop offset="100%" stop-color="${c.outer}" stop-opacity="0" />
          </radialGradient>
        </defs>
        <circle cx="30" cy="30" r="25" fill="url(#${gid})" />
        <path d="M30 2 L34.5 23.5 L58 30 L34.5 36.5 L30 58 L25.5 36.5 L2 30 L25.5 23.5 Z" fill="${c.star}" />
        <path d="M14 14 L15.5 18 L19.5 19.5 L15.5 21 L14 25 L12.5 21 L8.5 19.5 L12.5 18 Z" fill="#fef08a" />
        <path d="M46 39 L47.2 42 L50.2 43.2 L47.2 44.4 L46 47.4 L44.8 44.4 L41.8 43.2 L44.8 42 Z" fill="#fbcfe8" />
      </svg>`;
  }

  async function drawPrincessExportBackground(ctx, width, height, helpers) {
    // 1. 薰衣草到玫瑰暖白底層漸層（與 theme.css 一致）
    const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
    baseGrad.addColorStop(0, "#f3e8fa");
    baseGrad.addColorStop(0.52, "#fbf0f5");
    baseGrad.addColorStop(1, "#fef5f2");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. 三道柔和繪本水彩暈染
    const maxDim = Math.max(width, height);
    const washes = [
      { cx: width * 0.15, cy: height * 0.18, r: maxDim * 0.55, color: "rgba(232, 212, 250, 0.72)" },
      { cx: width * 0.86, cy: height * 0.24, r: maxDim * 0.52, color: "rgba(252, 214, 229, 0.72)" },
      { cx: width * 0.50, cy: height * 0.88, r: maxDim * 0.58, color: "rgba(254, 236, 208, 0.65)" }
    ];
    washes.forEach((w) => {
      const rg = ctx.createRadialGradient(w.cx, w.cy, 0, w.cx, w.cy, w.r);
      rg.addColorStop(0, w.color);
      rg.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, width, height);
    });

    // 3. 疊加 160x160 手繪星月塗鴉圖騰
    const tileSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><g fill="none" stroke="#5a2e3e" stroke-opacity="0.26" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M28 24 C22 30 22 41 31 45 C37 47 43 44 45 39 C38 41 32 37 31 31 C30 28 31 25 33 23 C31 23 29 23 28 24 Z" fill="#fde68a" fill-opacity="0.65"/><path d="M120 26 L123 34 L131 35 L125 40 L127 48 L120 44 L113 48 L115 40 L109 35 L117 34 Z" fill="#fde68a" fill-opacity="0.6"/><path d="M82 88 L85 96 L93 99 L85 102 L82 110 L79 102 L71 99 L79 96 Z" fill="#fbcfe8" fill-opacity="0.55"/><path d="M134 118 L136 123 L141 125 L136 127 L134 132 L132 127 L127 125 L132 123 Z"/><circle cx="54" cy="72" r="2.5"/><circle cx="144" cy="68" r="2"/><circle cx="24" cy="128" r="2.5"/><path d="M52 130 L56 130 M54 128 L54 132"/></g></svg>`;
    const tileUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(tileSvg)}`;
    const tileImg = await helpers.loadImage(tileUrl);
    if (tileImg) {
      const pattern = ctx.createPattern(tileImg, "repeat");
      if (pattern) {
        ctx.save();
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
    }
  }

  function drawPrincessGlassSheen(ctx, x, y, w, h, helpers) {
    ctx.save();
    helpers.drawRoundRect(ctx, x, y, w, h, 14);
    ctx.clip();

    const tintGrad = ctx.createLinearGradient(x, y, x + w * 0.72, y + h);
    tintGrad.addColorStop(0, "rgba(253, 240, 245, 0.32)");
    tintGrad.addColorStop(0.45, "rgba(241, 230, 250, 0.20)");
    tintGrad.addColorStop(0.82, "rgba(254, 243, 199, 0.22)");
    tintGrad.addColorStop(1, "rgba(246, 184, 203, 0.24)");
    ctx.fillStyle = tintGrad;
    ctx.fillRect(x, y, w, h);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    const diag = Math.hypot(w, h) + 400;
    const bands = [
      { offset: 20, width: 24, alpha: 0.36 },
      { offset: 58, width: 7, alpha: 0.44 },
      { offset: 134, width: 16, alpha: 0.28 },
      { offset: 246, width: 30, alpha: 0.34 },
      { offset: 291, width: 6, alpha: 0.44 }
    ];
    for (let base = -diag; base < diag; base += 390) {
      bands.forEach((b) => {
        ctx.fillStyle = `rgba(255, 255, 255, ${b.alpha})`;
        ctx.fillRect(base + b.offset, -diag, b.width, diag * 2);
      });
    }
    ctx.restore();

    helpers.drawRoundRect(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 13.5);
    ctx.strokeStyle = "rgba(255, 251, 253, 0.74)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  async function drawPrincessExportFrame(ctx, rect, helpers) {
    drawPrincessGlassSheen(ctx, rect.x + 11, rect.y + 11, rect.width - 22, rect.height - 22, helpers);

    const wrap = document.createElement("div");
    wrap.innerHTML = getPrincessFrameHTML("achievement");

    const parts = [
      { sel: ".wood-rail-top", x: rect.x + 12, y: rect.y, w: rect.width - 24, h: 17, bx: 0, by: 3 },
      { sel: ".wood-rail-bottom", x: rect.x + 12, y: rect.y + rect.height - 17, w: rect.width - 24, h: 17, bx: 0, by: 3 },
      { sel: ".wood-rail-left", x: rect.x, y: rect.y + 12, w: 16, h: rect.height - 24, bx: 3, by: 0 },
      { sel: ".wood-rail-right", x: rect.x + rect.width - 16, y: rect.y + 12, w: 16, h: rect.height - 24, bx: 3, by: 0 },
      { sel: ".wood-corner-tl", x: rect.x - 2, y: rect.y - 2, w: 36, h: 36, bx: 14, by: 14 },
      { sel: ".wood-corner-tr", x: rect.x + rect.width - 34, y: rect.y - 2, w: 36, h: 36, bx: 14, by: 14 },
      { sel: ".wood-corner-bl", x: rect.x - 2, y: rect.y + rect.height - 34, w: 36, h: 36, bx: 14, by: 14 },
      { sel: ".wood-corner-br", x: rect.x + rect.width - 34, y: rect.y + rect.height - 34, w: 36, h: 36, bx: 14, by: 14 }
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

  window.registerBabyStampTheme("magic-princess", {
    getFrameHTML: getPrincessFrameHTML,
    getMedalHTML: getPrincessMedalHTML,
    getZeroMedalHTML: getPrincessZeroMedalHTML,
    getCornerFlashSVG: getPrincessCornerFlashSVG,
    drawExportBackground: drawPrincessExportBackground,
    drawExportFrame: drawPrincessExportFrame
  });
  function teardownBottomPrincess() {
    if (typeof bottomPrincessCleanupFn === "function") {
      const fn = bottomPrincessCleanupFn;
      bottomPrincessCleanupFn = null;
      try { fn(); } catch (e) {}
    }
    const host = document.getElementById("pr-bottom-princess-host");
    if (host) host.remove();
  }

  function setupBottomPrincessTrigger() {
    teardownBottomPrincess();

    const CANVAS_W = 300;
    const CANVAS_H = 330;
    const DPR = 2;
    const isActiveTheme = () => document.documentElement.dataset.theme === "magic-princess";

    const getScrollAndAddBtn = () => {
      if (!isActiveTheme()) return null;
      if (document.body.classList.contains("midnight-lock")) return null;
      const tabTasks = document.getElementById("tab-tasks");
      const scrollEl = document.getElementById("task-wall-scroll");
      const addBtn = document.getElementById("btn-quick-add-task");
      if (!tabTasks || tabTasks.classList.contains("hidden")) return null;
      if (!scrollEl || !addBtn || addBtn.classList.contains("hidden")) return null;
      return { scrollEl, addBtn };
    };

    // 比例座標定義（0~1，不依賴固定解析度，載入後再自動緊貼非透明邊界）
    const PART_REGIONS = {
      eyeOpen:    { x: 0.038, y: 0.082, w: 0.130, h: 0.095 },
      mouthOpen:  { x: 0.080, y: 0.180, w: 0.080, h: 0.055 },
      eyeHappy:   { x: 0.235, y: 0.112, w: 0.130, h: 0.052 },
      mouthSmile: { x: 0.238, y: 0.188, w: 0.092, h: 0.042 },
      eyeAngry:   { x: 0.415, y: 0.082, w: 0.152, h: 0.096 },
      mouthAngry: { x: 0.435, y: 0.182, w: 0.072, h: 0.050 },
      backHair:   { x: 0.618, y: 0.132, w: 0.370, h: 0.328 },
      hat:        { x: 0.032, y: 0.292, w: 0.268, h: 0.145 },
      bangs:      { x: 0.302, y: 0.252, w: 0.305, h: 0.235 },
      headBase:   { x: 0.022, y: 0.482, w: 0.200, h: 0.168 },
      armUpper:   { x: 0.245, y: 0.508, w: 0.088, h: 0.112 },
      armFore:    { x: 0.332, y: 0.522, w: 0.160, h: 0.128 },
      torso:      { x: 0.674, y: 0.498, w: 0.226, h: 0.132 },
      skirt:      { x: 0.018, y: 0.702, w: 0.350, h: 0.205 },
      legUpper:   { x: 0.418, y: 0.718, w: 0.125, h: 0.145 },
      legLower:   { x: 0.588, y: 0.748, w: 0.178, h: 0.185 },
      wand:       { x: 0.762, y: 0.662, w: 0.190, h: 0.285 }
    };

    const trimmedParts = {};
    const imgCh = new Image();
    let imgLoaded = false;

    const extractTrimmedParts = (img) => {
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      if (!iw || !ih) return;

      let scanCtx = null;
      try {
        const off = document.createElement("canvas");
        off.width = iw;
        off.height = ih;
        scanCtx = off.getContext("2d", { willReadFrequently: true });
        scanCtx.drawImage(img, 0, 0);
      } catch (e) {
        scanCtx = null;
      }

      Object.entries(PART_REGIONS).forEach(([key, r]) => {
        const rx = Math.max(0, Math.floor(r.x * iw));
        const ry = Math.max(0, Math.floor(r.y * ih));
        const rw = Math.min(iw - rx, Math.ceil(r.w * iw));
        const rh = Math.min(ih - ry, Math.ceil(r.h * ih));
        if (rw <= 0 || rh <= 0) return;

        let bx = rx, by = ry, bw = rw, bh = rh;
        if (scanCtx) {
          try {
            const data = scanCtx.getImageData(rx, ry, rw, rh).data;
            let minX = rw, minY = rh, maxX = -1, maxY = -1;
            for (let y = 0; y < rh; y++) {
              const rowOffset = y * rw * 4;
              for (let x = 0; x < rw; x++) {
                if (data[rowOffset + x * 4 + 3] > 18) {
                  if (x < minX) minX = x;
                  if (x > maxX) maxX = x;
                  if (y < minY) minY = y;
                  if (y > maxY) maxY = y;
                }
              }
            }
            if (maxX >= minX && maxY >= minY) {
              const pad = 2;
              const tx = Math.max(0, minX - pad);
              const ty = Math.max(0, minY - pad);
              const tx2 = Math.min(rw - 1, maxX + pad);
              const ty2 = Math.min(rh - 1, maxY + pad);
              bx = rx + tx;
              by = ry + ty;
              bw = tx2 - tx + 1;
              bh = ty2 - ty + 1;
            }
          } catch (e) {}
        }
        trimmedParts[key] = { x: bx, y: by, w: bw, h: bh };
      });
    };

    imgCh.onload = () => {
      extractTrimmedParts(imgCh);
      imgLoaded = true;
    };
    imgCh.src = "themes/magic-princess/ch.png";

    let animId = 0;
    let evalRafId = 0;
    let currentMood = "default"; // "default" | "angry" | "happy"
    let angryUntil = 0;
    let happyUntil = 0;
    let particles = [];
    let activeTouchId = null;
    let activeMouseDown = false;
    let interactStartX = 0;
    let interactStartY = 0;
    let lastInteractX = 0;
    let lastInteractY = 0;
    let totalMoveDist = 0;
    let headRubDist = 0;
    let lastTouchEndTime = 0;

    const addParticles = (x, y, count = 2) => {
      for (let i = 0; i < count; i++) {
        particles.push({
          x: x + (Math.random() - 0.5) * 44,
          y: y + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 1.6,
          vy: -0.9 - Math.random() * 1.6,
          size: 5 + Math.random() * 6,
          alpha: 1,
          rot: Math.random() * Math.PI * 2,
          rotV: (Math.random() - 0.5) * 0.08,
          type: Math.random() > 0.45 ? "heart" : "star"
        });
      }
    };

    const updateParticles = () => {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.025;
        p.rot += p.rotV;
        p.alpha -= 0.018;
        if (p.alpha <= 0) particles.splice(i, 1);
      }
    };

    const drawParticles = (ctx) => {
      particles.forEach((p) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (p.type === "heart") {
          ctx.fillStyle = "#ff7ea8";
          ctx.beginPath();
          ctx.moveTo(0, p.size * 0.35);
          ctx.bezierCurveTo(-p.size * 0.65, -p.size * 0.3, -p.size * 0.72, -p.size * 0.95, 0, -p.size * 0.52);
          ctx.bezierCurveTo(p.size * 0.72, -p.size * 0.95, p.size * 0.65, -p.size * 0.3, 0, p.size * 0.35);
          ctx.fill();
        } else {
          ctx.fillStyle = "#fcd34d";
          ctx.beginPath();
          for (let k = 0; k < 5; k++) {
            ctx.lineTo(Math.cos((18 + k * 72) * Math.PI / 180) * p.size, Math.sin((18 + k * 72) * Math.PI / 180) * p.size);
            ctx.lineTo(Math.cos((54 + k * 72) * Math.PI / 180) * (p.size * 0.42), Math.sin((54 + k * 72) * Math.PI / 180) * (p.size * 0.42));
          }
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      });
    };

    const clientToLogical = (canvas, clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / Math.max(1, rect.width)) * CANVAS_W,
        y: ((clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_H
      };
    };

    const isHitCharacter = (ctx, lx, ly) => {
      if (lx < 0 || ly < 0 || lx >= CANVAS_W || ly >= CANVAS_H) return false;
      try {
        const px = Math.round(lx * DPR);
        const py = Math.round(ly * DPR);
        const rad = 8;
        const sx = Math.max(0, px - rad);
        const sy = Math.max(0, py - rad);
        const sw = Math.min(CANVAS_W * DPR - sx, rad * 2 + 1);
        const sh = Math.min(CANVAS_H * DPR - sy, rad * 2 + 1);
        const data = ctx.getImageData(sx, sy, sw, sh).data;
        for (let i = 3; i < data.length; i += 4) {
          if (data[i] > 18) return true;
        }
        return false;
      } catch (e) {
        const dx = (lx - 150) / 92;
        const dy = (ly - 172) / 145;
        return dx * dx + dy * dy <= 1;
      }
    };

    const handleInteractMove = (lx, ly) => {
      const dx = lx - lastInteractX;
      const dy = ly - lastInteractY;
      const step = Math.hypot(dx, dy);
      totalMoveDist += step;

      // 頭部與帽子區域（y < 168）來回撫摸 -> 瞇眼開心大笑
      if (ly < 168 && step > 2) {
        headRubDist += Math.abs(dx) + Math.abs(dy) * 0.5;
        if (Math.random() < 0.35) addParticles(lx, Math.max(24, ly - 10), 1);
        if (headRubDist >= 16) {
          currentMood = "happy";
          happyUntil = Date.now() + 1600;
          angryUntil = 0;
          headRubDist = 0;
        }
      }
      lastInteractX = lx;
      lastInteractY = ly;
    };

    const handleInteractEnd = () => {
      // 短距離點擊（戳角色）或滑動身體未達撫摸頭頂 -> 切換生氣表情
      if (totalMoveDist < 16 || (currentMood !== "happy" && lastInteractY >= 168)) {
        currentMood = "angry";
        angryUntil = Date.now() + 1400;
        happyUntil = 0;
      }
    };

    const ensureHost = (scrollEl, addBtn) => {
      let host = document.getElementById("pr-bottom-princess-host");
      if (!host) {
        host = document.createElement("div");
        host.id = "pr-bottom-princess-host";
        host.className = "pr-bottom-princess-host";
        host.setAttribute("aria-hidden", "true");
        host.innerHTML = `
          <div class="pr-bottom-princess-stage">
            <canvas class="pr-princess-interactive-canvas" width="${CANVAS_W * DPR}" height="${CANVAS_H * DPR}"></canvas>
          </div>
        `;

        const canvas = host.querySelector(".pr-princess-interactive-canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });

        // 觸控事件：僅在點到「角色本體」時阻擋上下捲動與左右切換分頁；角色以外區域不限制
        canvas.addEventListener("touchstart", (e) => {
          if (e.touches.length !== 1) return;
          const touch = e.touches[0];
          const pt = clientToLogical(canvas, touch.clientX, touch.clientY);
          if (!isHitCharacter(ctx, pt.x, pt.y)) return;

          e.preventDefault();
          e.stopPropagation();
          activeTouchId = touch.identifier;
          interactStartX = lastInteractX = pt.x;
          interactStartY = lastInteractY = pt.y;
          totalMoveDist = 0;
          headRubDist = 0;
        }, { passive: false });

        canvas.addEventListener("touchmove", (e) => {
          if (activeTouchId === null) return;
          const touch = [...e.touches].find((t) => t.identifier === activeTouchId);
          if (!touch) return;
          e.preventDefault();
          e.stopPropagation();
          const pt = clientToLogical(canvas, touch.clientX, touch.clientY);
          handleInteractMove(pt.x, pt.y);
        }, { passive: false });

        const finishTouch = (e) => {
          if (activeTouchId === null) return;
          const ended = [...e.changedTouches].some((t) => t.identifier === activeTouchId);
          if (!ended) return;
          e.stopPropagation();
          activeTouchId = null;
          lastTouchEndTime = Date.now();
          handleInteractEnd();
        };
        canvas.addEventListener("touchend", finishTouch, { passive: true });
        canvas.addEventListener("touchcancel", finishTouch, { passive: true });

        // 滑鼠事件（桌機測試用）
        canvas.addEventListener("mousedown", (e) => {
          if (Date.now() - lastTouchEndTime < 500 || e.button !== 0) return;
          const pt = clientToLogical(canvas, e.clientX, e.clientY);
          if (!isHitCharacter(ctx, pt.x, pt.y)) return;
          e.preventDefault();
          e.stopPropagation();
          activeMouseDown = true;
          interactStartX = lastInteractX = pt.x;
          interactStartY = lastInteractY = pt.y;
          totalMoveDist = 0;
          headRubDist = 0;
        });

        canvas.addEventListener("mousemove", (e) => {
          if (!activeMouseDown) return;
          e.preventDefault();
          e.stopPropagation();
          const pt = clientToLogical(canvas, e.clientX, e.clientY);
          handleInteractMove(pt.x, pt.y);
        });

        const finishMouse = () => {
          if (!activeMouseDown) return;
          activeMouseDown = false;
          handleInteractEnd();
        };
        window.addEventListener("mouseup", finishMouse);

        let frameCount = 0;
        const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        const drawPart = (name, x, y, targetW, targetH, { rot = 0, flip = false, ax = 0.5, ay = 0.5 } = {}) => {
          const p = trimmedParts[name];
          if (!p || !imgLoaded) return;
          const ratio = p.w / Math.max(1, p.h);
          let dw = targetW;
          let dh = targetH;
          if (!dw && dh) dw = dh * ratio;
          else if (dw && !dh) dh = dw / ratio;
          ctx.save();
          ctx.translate(x, y);
          if (rot) ctx.rotate(rot);
          if (flip) ctx.scale(-1, 1);
          ctx.drawImage(imgCh, p.x, p.y, p.w, p.h, -dw * ax, -dh * ay, dw, dh);
          ctx.restore();
        };

        const renderLoop = () => {
          if (!isActiveTheme() || !document.getElementById("pr-bottom-princess-host")) {
            window.removeEventListener("mouseup", finishMouse);
            return;
          }
          animId = requestAnimationFrame(renderLoop);
          frameCount++;

          ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
          ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

          if (!imgLoaded) return;

          const now = Date.now();
          if (angryUntil > 0 && now > angryUntil) {
            angryUntil = 0;
            if (currentMood === "angry") currentMood = "default";
          }
          if (happyUntil > 0 && now > happyUntil) {
            happyUntil = 0;
            if (currentMood === "happy") currentMood = "default";
          }

          const t = reducedMotion ? 0 : frameCount * 0.05;
          const breathY = reducedMotion ? 0 : Math.sin(t) * 1.8;
          const headTilt = reducedMotion ? 0 : (currentMood === "happy" ? Math.sin(t * 2.2) * 0.055 : Math.sin(t * 0.65) * 0.018);
          const wandSwing = reducedMotion ? 0 : Math.sin(t * 0.85) * 0.045;
          const angryShakeX = (!reducedMotion && currentMood === "angry") ? Math.sin(frameCount * 0.75) * 2.4 : 0;
          const angryShakeY = (!reducedMotion && currentMood === "angry") ? Math.cos(frameCount * 0.6) * 1.1 : 0;

          // 底部柔紫陰影
          ctx.save();
          ctx.fillStyle = "rgba(216, 180, 254, 0.42)";
          ctx.beginPath();
          ctx.ellipse(150, 314, 48, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          ctx.save();
          ctx.translate(150 + angryShakeX, 172 + breathY + angryShakeY);

          // 1. 後髮（彩虹波浪大捲髮）
          drawPart("backHair", 12, -20, 178, null, { rot: headTilt * 0.6 });

          // 2. 雙腳與紫鞋
          drawPart("legLower", -16, 118, 44, null, { rot: 0.04 });
          drawPart("legLower", 20, 111, 41, null, { rot: -0.08, flip: true });

          // 3. 粉紅蓬蓬裙
          drawPart("skirt", 0, 74, 158, null);

          // 4. 右臂（輕提裙襬）
          drawPart("armFore", 55, 23, 42, null, { rot: -0.35, flip: true, ax: 0.25, ay: 0.25 });

          // 5. 上衣軀幹
          drawPart("torso", 0, 16, 94, null);

          // 6. 左臂與星星魔法棒
          ctx.save();
          ctx.translate(-44, 14);
          ctx.rotate(wandSwing);
          drawPart("wand", -14, 24, 66, null, { rot: 2.03, ax: 0.52, ay: 0.78 });
          drawPart("armFore", 2, 4, 42, null, { rot: 0.28, ax: 0.72, ay: 0.28 });
          ctx.restore();

          // 7. 頭部階層（以脖子為旋轉軸心：空白臉 -> 表情 -> 前髮瀏海 -> 魔法帽）
          ctx.save();
          ctx.translate(0, -24);
          ctx.rotate(headTilt);
          ctx.translate(0, -32);

          drawPart("headBase", 0, 0, 94, null);

          if (currentMood === "angry") {
            // 生氣眼（原圖為畫面右眼，故左眼水平鏡射）＋ 嘟嘴
            drawPart("eyeAngry", -27, 7, 25, null, { flip: true });
            drawPart("eyeAngry", 10, 7, 25, null, { flip: false });
            drawPart("mouthAngry", -6, 27, 15, null);
          } else if (currentMood === "happy") {
            // 瞇眼開心大笑
            drawPart("eyeHappy", -27, 9, 24, null, { flip: false });
            drawPart("eyeHappy", 10, 9, 24, null, { flip: true });
            drawPart("mouthOpen", -6, 27, 19, null);
          } else {
            // 平常：睜眼＋微笑
            drawPart("eyeOpen", -27, 8, 24, null, { flip: false });
            drawPart("eyeOpen", 10, 8, 24, null, { flip: true });
            drawPart("mouthSmile", -6, 28, 19, null);
          }

          drawPart("bangs", 3, -1, 134, null);
          drawPart("hat", 24, -60, 110, null, { rot: 0.08 + (currentMood === "happy" ? Math.sin(t * 2.2) * 0.04 : 0) });

          ctx.restore();
          ctx.restore();

          updateParticles();
          drawParticles(ctx);
        };

        animId = requestAnimationFrame(renderLoop);
      }
      if (addBtn.nextElementSibling !== host || host.parentElement !== scrollEl) {
        addBtn.insertAdjacentElement("afterend", host);
      }
      return host;
    };

    const evaluatePosition = () => {
      evalRafId = 0;
      const ctx = getScrollAndAddBtn();
      if (!ctx) {
        const oldHost = document.getElementById("pr-bottom-princess-host");
        if (oldHost) oldHost.remove();
        return;
      }

      const { scrollEl, addBtn } = ctx;
      ensureHost(scrollEl, addBtn);
    };

    const scheduleEval = () => {
      if (evalRafId) return;
      evalRafId = requestAnimationFrame(evaluatePosition);
    };

    const scrollEl = document.getElementById("task-wall-scroll");
    const taskWallList = document.getElementById("task-wall-list");
    const addBtn = document.getElementById("btn-quick-add-task");

    if (scrollEl) scrollEl.addEventListener("scroll", scheduleEval, { passive: true });
    window.addEventListener("resize", scheduleEval, { passive: true });

    const domObs = new MutationObserver(scheduleEval);
    if (taskWallList) domObs.observe(taskWallList, { childList: true });
    if (addBtn) domObs.observe(addBtn, { attributes: true, attributeFilter: ["class"] });
    const htmlObs = new MutationObserver(scheduleEval);
    htmlObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const bodyObs = new MutationObserver(scheduleEval);
    bodyObs.observe(document.body, { attributes: true, attributeFilter: ["class"] });

    let resizeObs = null;
    if (typeof ResizeObserver === "function" && scrollEl) {
      resizeObs = new ResizeObserver(scheduleEval);
      resizeObs.observe(scrollEl);
    }

    scheduleEval();

    bottomPrincessCleanupFn = () => {
      if (evalRafId) cancelAnimationFrame(evalRafId);
      if (animId) cancelAnimationFrame(animId);
      if (scrollEl) scrollEl.removeEventListener("scroll", scheduleEval);
      window.removeEventListener("resize", scheduleEval);
      domObs.disconnect();
      htmlObs.disconnect();
      bodyObs.disconnect();
      if (resizeObs) resizeObs.disconnect();
    };
  }

  function initRuntime() {
    if (runtimeInitialized) return;
    runtimeInitialized = true;
    ensurePrincessAnimStyle();
    setupBottomPrincessTrigger();
  }

  initRuntime();
})();
