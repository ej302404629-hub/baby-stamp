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
      html[data-theme="magic-princess"] .pr-flying-princess-layer {
        position: fixed;
        top: 0;
        bottom: 0;
        left: 50%;
        width: 100%;
        max-width: 520px;
        transform: translateX(-50%);
        overflow: hidden;
        pointer-events: none;
        z-index: 19;
        transition: opacity 0.24s ease;
      }
      html[data-theme="magic-princess"] .pr-flying-princess-layer.is-hidden {
        opacity: 0;
        visibility: hidden;
      }
      html[data-theme="magic-princess"] .pr-flying-princess-actor {
        position: absolute;
        left: 0;
        top: 0;
        width: 136px;
        height: 150px;
        pointer-events: none;
        will-change: transform;
      }
      html[data-theme="magic-princess"] .pr-princess-interactive-canvas {
        width: 136px;
        height: 150px;
        display: block;
        pointer-events: auto;
        cursor: pointer;
        touch-action: manipulation;
        user-select: none;
        -webkit-user-select: none;
        -webkit-tap-highlight-color: transparent;
        filter: drop-shadow(0 6px 12px rgba(90, 46, 62, 0.18));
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
    const oldHost = document.getElementById("pr-bottom-princess-host");
    if (oldHost) oldHost.remove();
    const layer = document.getElementById("pr-flying-princess-layer");
    if (layer) layer.remove();
  }

  function setupBottomPrincessTrigger() {
    teardownBottomPrincess();

    const CANVAS_W = 240;
    const CANVAS_H = 264;
    const ACTOR_W = 136;
    const ACTOR_H = 150;
    const DPR = 2;
    const isActiveTheme = () => document.documentElement.dataset.theme === "magic-princess";

    const shouldShowPrincess = () => {
      if (!isActiveTheme() || document.hidden) return false;
      if (!document.body.classList.contains("main-page-active")) return false;
      if (document.body.classList.contains("midnight-lock") || document.body.classList.contains("theme-stage-lock")) return false;
      const modal = document.getElementById("modal-overlay");
      if (modal && !modal.classList.contains("hidden")) return false;
      const levelUp = document.getElementById("levelup-overlay");
      if (levelUp && !levelUp.classList.contains("hidden")) return false;
      const bigReward = document.getElementById("bigreward-overlay");
      if (bigReward && !bigReward.classList.contains("hidden")) return false;
      return true;
    };

    // 新紙片娃娃大圖各零件比例座標（載入後會自動去背、過濾虛線框並裁切緊密邊界）
    const PART_REGIONS = {
      headSmile:     { x: 0.412, y: 0.034, w: 0.172, h: 0.138 },
      headSurprised: { x: 0.598, y: 0.034, w: 0.178, h: 0.138 },
      headWink:      { x: 0.786, y: 0.034, w: 0.178, h: 0.138 },
      headShy:       { x: 0.598, y: 0.200, w: 0.178, h: 0.140 },
      headHappy:     { x: 0.786, y: 0.200, w: 0.178, h: 0.140 },
      torso:         { x: 0.176, y: 0.084, w: 0.204, h: 0.198 },
      armUpperL:     { x: 0.120, y: 0.194, w: 0.082, h: 0.082 },
      armUpperR:     { x: 0.358, y: 0.194, w: 0.084, h: 0.082 },
      armForeL:      { x: 0.030, y: 0.270, w: 0.126, h: 0.104 },
      armForeR:      { x: 0.414, y: 0.270, w: 0.126, h: 0.104 },
      legL:          { x: 0.186, y: 0.270, w: 0.084, h: 0.276 },
      legR:          { x: 0.290, y: 0.270, w: 0.084, h: 0.276 },
      skirtMain:     { x: 0.032, y: 0.554, w: 0.448, h: 0.238 },
      skirtOver:     { x: 0.522, y: 0.560, w: 0.440, h: 0.238 },
      wand:          { x: 0.548, y: 0.362, w: 0.160, h: 0.212 },
      wingL:         { x: 0.678, y: 0.820, w: 0.146, h: 0.150 },
      wingR:         { x: 0.822, y: 0.820, w: 0.146, h: 0.150 },
      starBuddy:     { x: 0.864, y: 0.488, w: 0.082, h: 0.066 }
    };

    const partCanvases = {};
    const imgCh = new Image();
    let imgLoaded = false;

    const buildCleanPartCanvas = (srcCanvas, rx, ry, rw, rh) => {
      const c = document.createElement("canvas");
      c.width = rw;
      c.height = rh;
      const cctx = c.getContext("2d", { willReadFrequently: true });
      cctx.drawImage(srcCanvas, rx, ry, rw, rh, 0, 0, rw, rh);

      let imgData;
      try {
        imgData = cctx.getImageData(0, 0, rw, rh);
      } catch (e) {
        return c;
      }
      const d = imgData.data;
      const total = rw * rh;
      const isBg = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;

      const isNearWhiteOrClear = (idx) => {
        const o = idx * 4;
        const a = d[o + 3];
        if (a < 22) return true;
        return d[o] > 236 && d[o + 1] > 236 && d[o + 2] > 236;
      };

      const pushIfBg = (x, y) => {
        const idx = y * rw + x;
        if (isBg[idx] || !isNearWhiteOrClear(idx)) return;
        isBg[idx] = 1;
        queue[tail++] = idx;
      };

      for (let x = 0; x < rw; x++) {
        pushIfBg(x, 0);
        pushIfBg(x, rh - 1);
      }
      for (let y = 0; y < rh; y++) {
        pushIfBg(0, y);
        pushIfBg(rw - 1, y);
      }

      while (head < tail) {
        const idx = queue[head++];
        const x = idx % rw;
        const y = (idx - x) / rw;
        if (x > 0) pushIfBg(x - 1, y);
        if (x + 1 < rw) pushIfBg(x + 1, y);
        if (y > 0) pushIfBg(x, y - 1);
        if (y + 1 < rh) pushIfBg(x, y + 1);
      }

      for (let i = 0; i < total; i++) {
        if (isBg[i]) d[i * 4 + 3] = 0;
      }

      // 保留最大連通區塊，自動清掉紙片娃娃外圍虛線框與殘留標記
      const labels = new Int32Array(total);
      let labelId = 0;
      let bestLabel = 0;
      let bestCount = 0;

      for (let i = 0; i < total; i++) {
        if (labels[i] !== 0 || d[i * 4 + 3] <= 24) continue;
        labelId++;
        let qh = 0;
        let qt = 0;
        queue[qt++] = i;
        labels[i] = labelId;
        while (qh < qt) {
          const cur = queue[qh++];
          const cx = cur % rw;
          const cy = (cur - cx) / rw;
          if (cx > 0) {
            const n = cur - 1;
            if (labels[n] === 0 && d[n * 4 + 3] > 24) { labels[n] = labelId; queue[qt++] = n; }
          }
          if (cx + 1 < rw) {
            const n = cur + 1;
            if (labels[n] === 0 && d[n * 4 + 3] > 24) { labels[n] = labelId; queue[qt++] = n; }
          }
          if (cy > 0) {
            const n = cur - rw;
            if (labels[n] === 0 && d[n * 4 + 3] > 24) { labels[n] = labelId; queue[qt++] = n; }
          }
          if (cy + 1 < rh) {
            const n = cur + rw;
            if (labels[n] === 0 && d[n * 4 + 3] > 24) { labels[n] = labelId; queue[qt++] = n; }
          }
        }
        if (qt > bestCount) {
          bestCount = qt;
          bestLabel = labelId;
        }
      }

      let minX = rw, minY = rh, maxX = -1, maxY = -1;
      for (let i = 0; i < total; i++) {
        if (bestLabel > 0 && labels[i] !== bestLabel) {
          d[i * 4 + 3] = 0;
        } else if (d[i * 4 + 3] > 24) {
          const x = i % rw;
          const y = (i - x) / rw;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
      cctx.putImageData(imgData, 0, 0);

      if (maxX < minX || maxY < minY) return c;
      const pad = 2;
      const tx = Math.max(0, minX - pad);
      const ty = Math.max(0, minY - pad);
      const tw = Math.min(rw - tx, maxX - minX + 1 + pad * 2);
      const th = Math.min(rh - ty, maxY - minY + 1 + pad * 2);

      const trimmed = document.createElement("canvas");
      trimmed.width = tw;
      trimmed.height = th;
      trimmed.getContext("2d").drawImage(c, tx, ty, tw, th, 0, 0, tw, th);
      return trimmed;
    };

    const extractParts = (img) => {
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      if (!iw || !ih) return;
      const off = document.createElement("canvas");
      off.width = iw;
      off.height = ih;
      off.getContext("2d", { willReadFrequently: true }).drawImage(img, 0, 0);

      Object.entries(PART_REGIONS).forEach(([key, r]) => {
        const rx = Math.max(0, Math.floor(r.x * iw));
        const ry = Math.max(0, Math.floor(r.y * ih));
        const rw = Math.min(iw - rx, Math.ceil(r.w * iw));
        const rh = Math.min(ih - ry, Math.ceil(r.h * ih));
        if (rw > 4 && rh > 4) {
          partCanvases[key] = buildCleanPartCanvas(off, rx, ry, rw, rh);
        }
      });
    };

    imgCh.onload = () => {
      extractParts(imgCh);
      imgLoaded = true;
    };
    imgCh.src = "themes/magic-princess/ch.png?v=2";

    const layer = document.createElement("div");
    layer.id = "pr-flying-princess-layer";
    layer.className = "pr-flying-princess-layer is-hidden";
    layer.setAttribute("aria-hidden", "true");
    layer.innerHTML = `
      <div class="pr-flying-princess-actor" id="pr-flying-princess-actor">
        <canvas class="pr-princess-interactive-canvas" width="${CANVAS_W * DPR}" height="${CANVAS_H * DPR}"></canvas>
      </div>
    `;
    document.body.appendChild(layer);

    const actorEl = layer.querySelector("#pr-flying-princess-actor");
    const canvas = layer.querySelector(".pr-princess-interactive-canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const getBounds = () => {
      const w = layer.clientWidth || Math.min(window.innerWidth, 520);
      const h = layer.clientHeight || window.innerHeight;
      return {
        minX: 4,
        maxX: Math.max(8, w - ACTOR_W - 4),
        minY: 132,
        maxY: Math.max(150, h - ACTOR_H - 18)
      };
    };

    const initBounds = getBounds();
    const fly = {
      x: Math.min(initBounds.maxX, Math.max(initBounds.minX, initBounds.maxX - 10)),
      y: Math.min(initBounds.maxY, Math.max(initBounds.minY, initBounds.maxY - 24)),
      vx: 0,
      vy: 0,
      targetX: 0,
      targetY: 0,
      facing: 1, // 1: 朝右, -1: 朝左
      state: "idle", // "idle" | "flying" | "zip"
      action: "hover", // "hover" | "cast" | "wave" | "twirl" | "shy"
      actionStart: 0,
      actionEnd: 0,
      nextFlyAt: Date.now() + 2600,
      nextExprAt: Date.now() + 3400,
      expr: "headSmile",
      tapBurstUntil: 0,
      lastTime: performance.now()
    };
    fly.targetX = fly.x;
    fly.targetY = fly.y;

    let particles = [];
    let animId = 0;
    let isVisible = false;
    let frameCount = 0;

    const addParticles = (x, y, count = 3, burst = false) => {
      const palette = ["#fde047", "#ff8ab5", "#d8b4fe", "#fff5fa"];
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = burst ? (1.4 + Math.random() * 2.6) : (0.35 + Math.random() * 1.1);
        particles.push({
          x: x + (Math.random() - 0.5) * 18,
          y: y + (Math.random() - 0.5) * 18,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (burst ? 0.8 : 0.4),
          size: 4 + Math.random() * 5.5,
          alpha: 1,
          rot: Math.random() * Math.PI * 2,
          rotV: (Math.random() - 0.5) * 0.14,
          color: palette[Math.floor(Math.random() * palette.length)],
          type: Math.random() > 0.38 ? "star" : "heart"
        });
      }
      if (particles.length > 48) particles.splice(0, particles.length - 48);
    };

    const pickNewWaypoint = (forceFar = false) => {
      const b = getBounds();
      const spanX = Math.max(10, b.maxX - b.minX);
      const spanY = Math.max(10, b.maxY - b.minY);
      const minDist = forceFar ? Math.hypot(spanX, spanY) * 0.38 : Math.hypot(spanX, spanY) * 0.22;
      let tx = fly.x;
      let ty = fly.y;
      for (let i = 0; i < 12; i++) {
        tx = b.minX + Math.random() * spanX;
        ty = b.minY + Math.random() * spanY;
        if (Math.hypot(tx - fly.x, ty - fly.y) >= minDist) break;
      }
      fly.targetX = tx;
      fly.targetY = ty;
      if (Math.abs(tx - fly.x) > 12) {
        fly.facing = tx >= fly.x ? 1 : -1;
      }
    };

    const triggerAction = (actionName, exprName, durationMs) => {
      const now = Date.now();
      fly.action = actionName;
      fly.actionStart = now;
      fly.actionEnd = now + durationMs;
      if (exprName) fly.expr = exprName;
    };

    const startFlight = (isTapZip = false) => {
      const now = Date.now();
      pickNewWaypoint(isTapZip);
      fly.state = isTapZip ? "zip" : "flying";
      if (isTapZip) {
        const tapExprs = ["headWink", "headHappy", "headSurprised"];
        fly.expr = tapExprs[Math.floor(Math.random() * tapExprs.length)];
        fly.tapBurstUntil = now + 720;
        triggerAction("twirl", fly.expr, 680);
        addParticles(120, 128, 12, true);
      } else {
        const flyExprs = ["headSmile", "headWink", "headHappy"];
        fly.expr = flyExprs[Math.floor(Math.random() * flyExprs.length)];
        fly.action = "hover";
      }
    };

    const clientToLogical = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / Math.max(1, rect.width)) * CANVAS_W,
        y: ((clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_H
      };
    };

    const isHitCharacter = (lx, ly) => {
      if (lx < 0 || ly < 0 || lx >= CANVAS_W || ly >= CANVAS_H) return false;
      try {
        const px = Math.round(lx * DPR);
        const py = Math.round(ly * DPR);
        const rad = 10;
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
        return Math.hypot(lx - 120, ly - 134) <= 72;
      }
    };

    let lastTapAt = 0;
    const onPrincessTap = (clientX, clientY, e) => {
      const now = Date.now();
      if (now - lastTapAt < 260) return;
      const pt = clientToLogical(clientX, clientY);
      if (!isHitCharacter(pt.x, pt.y)) return;
      lastTapAt = now;
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (navigator.vibrate) navigator.vibrate(18);
      startFlight(true);
    };

    canvas.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      onPrincessTap(e.clientX, e.clientY, e);
    });

    const drawPart = (name, x, y, targetW, targetH, { rot = 0, flip = false, ax = 0.5, ay = 0.5, scaleX = 1, scaleY = 1 } = {}) => {
      const pc = partCanvases[name];
      if (!pc || !imgLoaded) return;
      const ratio = pc.width / Math.max(1, pc.height);
      let dw = targetW;
      let dh = targetH;
      if (!dw && dh) dw = dh * ratio;
      else if (dw && !dh) dh = dw / ratio;
      ctx.save();
      ctx.translate(x, y);
      if (rot) ctx.rotate(rot);
      ctx.scale((flip ? -1 : 1) * scaleX, scaleY);
      ctx.drawImage(pc, -dw * ax, -dh * ay, dw, dh);
      ctx.restore();
    };

    const drawParticles = () => {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.02;
        p.rot += p.rotV;
        p.alpha -= 0.022;
        if (p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.type === "heart") {
          ctx.beginPath();
          ctx.moveTo(0, p.size * 0.35);
          ctx.bezierCurveTo(-p.size * 0.65, -p.size * 0.3, -p.size * 0.72, -p.size * 0.95, 0, -p.size * 0.52);
          ctx.bezierCurveTo(p.size * 0.72, -p.size * 0.95, p.size * 0.65, -p.size * 0.3, 0, p.size * 0.35);
          ctx.fill();
        } else {
          ctx.beginPath();
          for (let k = 0; k < 4; k++) {
            const a1 = (k * Math.PI) / 2;
            const a2 = a1 + Math.PI / 4;
            ctx.lineTo(Math.cos(a1) * p.size, Math.sin(a1) * p.size);
            ctx.lineTo(Math.cos(a2) * p.size * 0.34, Math.sin(a2) * p.size * 0.34);
          }
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    };

    const renderLoop = (nowPerf) => {
      if (!isVisible) {
        animId = 0;
        return;
      }
      animId = requestAnimationFrame(renderLoop);

      const dt = Math.min(0.05, Math.max(0.008, (nowPerf - fly.lastTime) / 1000));
      fly.lastTime = nowPerf;
      frameCount++;

      const now = Date.now();
      const b = getBounds();

      // 1. 自主飛行與狀態機更新
      if (fly.state === "flying" || fly.state === "zip") {
        const dx = fly.targetX - fly.x;
        const dy = fly.targetY - fly.y;
        const dist = Math.hypot(dx, dy);
        const speedMax = fly.state === "zip" ? 310 : 128;
        const accel = fly.state === "zip" ? 7.5 : 3.4;

        if (dist < 10) {
          fly.state = "idle";
          fly.vx *= 0.3;
          fly.vy *= 0.3;
          fly.nextFlyAt = now + 3200 + Math.random() * 3400;
          const arriveActs = [
            ["cast", "headWink", 1600],
            ["wave", "headHappy", 1500],
            ["shy", "headShy", 1700],
            ["hover", "headSmile", 1400]
          ];
          const pick = arriveActs[Math.floor(Math.random() * arriveActs.length)];
          triggerAction(pick[0], pick[1], pick[2]);
          if (pick[0] === "cast") addParticles(76, 108, 6, true);
        } else {
          const desiredSpeed = Math.min(speedMax, Math.max(46, dist * (fly.state === "zip" ? 3.2 : 1.7)));
          const dvx = (dx / dist) * desiredSpeed;
          const dvy = (dy / dist) * desiredSpeed;
          fly.vx += (dvx - fly.vx) * Math.min(1, dt * accel);
          fly.vy += (dvy - fly.vy) * Math.min(1, dt * accel);
          fly.x = Math.max(b.minX, Math.min(b.maxX, fly.x + fly.vx * dt));
          fly.y = Math.max(b.minY, Math.min(b.maxY, fly.y + fly.vy * dt));
          if (Math.abs(fly.vx) > 14) {
            fly.facing = fly.vx >= 0 ? 1 : -1;
          }
          if (!reducedMotion && frameCount % (fly.state === "zip" ? 3 : 7) === 0) {
            addParticles(120 - fly.facing * 26, 148 + (Math.random() - 0.5) * 20, 1, false);
          }
        }
      } else {
        fly.vx *= 0.86;
        fly.vy *= 0.86;
        fly.x = Math.max(b.minX, Math.min(b.maxX, fly.x));
        fly.y = Math.max(b.minY, Math.min(b.maxY, fly.y));

        if (now > fly.actionEnd) {
          fly.action = "hover";
        }
        if (now > fly.nextExprAt) {
          fly.nextExprAt = now + 2600 + Math.random() * 2400;
          const idleMix = [
            ["hover", "headSmile", 1800],
            ["cast", "headWink", 1500],
            ["wave", "headHappy", 1500],
            ["shy", "headShy", 1600],
            ["twirl", "headHappy", 1000]
          ];
          const pick = idleMix[Math.floor(Math.random() * idleMix.length)];
          triggerAction(pick[0], pick[1], pick[2]);
          if (pick[0] === "cast") addParticles(78, 108, 7, true);
        }
        if (!reducedMotion && now > fly.nextFlyAt) {
          startFlight(false);
        }
      }

      const t = reducedMotion ? 0 : nowPerf * 0.001;
      const hoverBob = reducedMotion ? 0 : Math.sin(t * 3.1) * 5.5;
      const hoverSway = reducedMotion ? 0 : Math.cos(t * 1.7) * 2.5;
      actorEl.style.transform = `translate3d(${(fly.x + hoverSway).toFixed(1)}px, ${(fly.y + hoverBob).toFixed(1)}px, 0)`;

      // 2. 繪製多關節活靈活現魔法公主
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      if (!imgLoaded) return;

      const isMoving = fly.state !== "idle";
      const speedNorm = Math.min(1, Math.hypot(fly.vx, fly.vy) / 220);
      const wingFreq = fly.state === "zip" ? 24 : (isMoving ? 15 : 8.5);
      const wingFlap = reducedMotion ? 0 : Math.sin(t * wingFreq);
      const wingScaleX = 0.72 + Math.abs(wingFlap) * 0.36;
      const wingAngle = wingFlap * (isMoving ? 0.34 : 0.22);

      const actProg = fly.actionEnd > fly.actionStart
        ? Math.max(0, Math.min(1, (now - fly.actionStart) / (fly.actionEnd - fly.actionStart)))
        : 0;
      const twirlScale = (fly.action === "twirl" && !reducedMotion)
        ? Math.cos(actProg * Math.PI * 2)
        : 1;
      const bouncePop = (now < fly.tapBurstUntil && !reducedMotion)
        ? 1 + Math.sin(((fly.tapBurstUntil - now) / 720) * Math.PI) * 0.12
        : 1;

      const bankTilt = reducedMotion ? 0 : Math.max(-0.22, Math.min(0.22, fly.vx * 0.0012));
      const headTilt = reducedMotion ? 0 : (
        fly.action === "shy"
          ? 0.14 + Math.sin(t * 2.5) * 0.04
          : Math.sin(t * 2.3) * 0.06 - bankTilt * 0.45
      );
      const skirtSway = reducedMotion ? 0 : (-bankTilt * 0.85 + Math.sin(t * 3.4 - 0.6) * 0.055);
      const legKickL = reducedMotion ? 0 : (Math.sin(t * (isMoving ? 8.5 : 3.2)) * (isMoving ? 0.24 : 0.10) - bankTilt * 0.7);
      const legKickR = reducedMotion ? 0 : (Math.sin(t * (isMoving ? 8.5 : 3.2) + Math.PI) * (isMoving ? 0.24 : 0.10) - bankTilt * 0.7);

      const wandArmRot = reducedMotion ? 0 : (
        fly.action === "cast"
          ? -0.78 + Math.sin(actProg * Math.PI * 3) * 0.42
          : Math.sin(t * 2.8) * 0.12
      );
      const freeArmRot = reducedMotion ? 0 : (
        fly.action === "wave"
          ? -0.92 + Math.sin(actProg * Math.PI * 5) * 0.35
          : (fly.action === "shy" ? -0.35 : -Math.sin(t * 2.6) * 0.12)
      );

      // 小星星魔法夥伴（在公主旁邊漂浮跟隨）
      const buddyX = 120 - fly.facing * 72 + Math.cos(t * 2.4) * 7;
      const buddyY = 82 + Math.sin(t * 3.8) * 9;
      drawPart("starBuddy", buddyX, buddyY, 26, null, {
        rot: Math.sin(t * 3.2) * 0.18,
        scaleX: 0.94 + Math.sin(t * 5) * 0.06,
        scaleY: 0.94 + Math.sin(t * 5) * 0.06
      });

      ctx.save();
      ctx.translate(120, 134);
      ctx.rotate(bankTilt);
      ctx.scale(fly.facing * bouncePop * (Math.abs(twirlScale) < 0.18 ? 0.18 * Math.sign(twirlScale || 1) : twirlScale), bouncePop);

      // 1. 精靈翅膀（背後拍動）
      drawPart("wingL", -8, -10, 78, null, { rot: -0.08 - wingAngle, scaleX: wingScaleX, ax: 0.92, ay: 0.56 });
      drawPart("wingR", 8, -10, 78, null, { rot: 0.08 + wingAngle, scaleX: wingScaleX, ax: 0.08, ay: 0.56 });

      // 2. 雙腿（懸空輕踢擺動）
      drawPart("legL", -12, 20, null, 82, { rot: 0.06 + legKickL, ax: 0.5, ay: 0.08 });
      drawPart("legR", 12, 20, null, 82, { rot: -0.06 + legKickR, ax: 0.5, ay: 0.08 });

      // 3. 雙層夢幻裙擺（具滯後擺動感）
      drawPart("skirtMain", 0, 14, 108, null, { rot: skirtSway, ax: 0.5, ay: 0.08 });
      drawPart("skirtOver", 0, 15, 106, null, { rot: skirtSway * 1.18 + Math.sin(t * 3.4 - 1.2) * 0.03, ax: 0.5, ay: 0.08 });

      // 4. 上半身
      drawPart("torso", 0, -2, 56, null, { ax: 0.5, ay: 0.5 });

      // 5. 右手（畫面右側，前臂壓在上臂下方）
      ctx.save();
      ctx.translate(20, -13);
      ctx.rotate(freeArmRot);
      ctx.save();
      ctx.translate(10, 13);
      ctx.rotate(fly.action === "wave" ? -0.45 + Math.sin(t * 14) * 0.25 : 0.12);
      drawPart("armForeR", 0, 0, 34, null, { ax: 0.18, ay: 0.16 });
      ctx.restore();
      drawPart("armUpperR", 0, 0, 24, null, { ax: 0.28, ay: 0.22 });
      ctx.restore();

      // 6. 左手（畫面左側，前臂壓在上臂下方，掌心握住魔法棒）
      ctx.save();
      ctx.translate(-20, -13);
      ctx.rotate(wandArmRot);
      ctx.save();
      ctx.translate(-10, 13);
      ctx.rotate(fly.action === "cast" ? -0.35 : -0.08);
      drawPart("wand", -17, 13, 46, null, { rot: -0.35, ax: 0.34, ay: 0.68 });
      drawPart("armForeL", 0, 0, 34, null, { ax: 0.82, ay: 0.16 });
      ctx.restore();
      drawPart("armUpperL", 0, 0, 24, null, { ax: 0.72, ay: 0.22 });
      ctx.restore();

      // 7. 頭部與五種動態表情
      const headKey = partCanvases[fly.expr] ? fly.expr : "headSmile";
      drawPart(headKey, 0, -20, 78, null, { rot: headTilt, ax: 0.5, ay: 0.91 });

      ctx.restore();

      // 8. 施法時從魔杖端點噴出星塵
      if (fly.action === "cast" && !reducedMotion && frameCount % 5 === 0) {
        addParticles(120 - fly.facing * 54, 108, 1, false);
      }

      drawParticles();
    };

    const syncVisibility = () => {
      const nextVisible = shouldShowPrincess();
      if (nextVisible === isVisible) return;
      isVisible = nextVisible;
      layer.classList.toggle("is-hidden", !isVisible);
      if (isVisible) {
        fly.lastTime = performance.now();
        if (!animId) animId = requestAnimationFrame(renderLoop);
      } else if (animId) {
        cancelAnimationFrame(animId);
        animId = 0;
      }
    };

    const handleResize = () => {
      const b = getBounds();
      fly.x = Math.max(b.minX, Math.min(b.maxX, fly.x));
      fly.y = Math.max(b.minY, Math.min(b.maxY, fly.y));
      fly.targetX = Math.max(b.minX, Math.min(b.maxX, fly.targetX));
      fly.targetY = Math.max(b.minY, Math.min(b.maxY, fly.targetY));
    };

    window.addEventListener("resize", handleResize, { passive: true });
    document.addEventListener("visibilitychange", syncVisibility);

    const domObs = new MutationObserver(syncVisibility);
    domObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    domObs.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    ["modal-overlay", "levelup-overlay", "bigreward-overlay"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) domObs.observe(el, { attributes: true, attributeFilter: ["class"] });
    });

    syncVisibility();

    bottomPrincessCleanupFn = () => {
      isVisible = false;
      if (animId) cancelAnimationFrame(animId);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", syncVisibility);
      domObs.disconnect();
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
