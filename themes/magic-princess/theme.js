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
        top: 0;
        width: 320px;
        height: 350px;
        transform: translateX(-50%);
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0;
        transition: opacity 0.28s ease;
        pointer-events: none;
      }
      html[data-theme="magic-princess"] .pr-bottom-princess-stage.is-visible {
        opacity: 1;
        pointer-events: auto;
      }
      html[data-theme="magic-princess"] .pr-princess-interactive-canvas {
        width: 280px;
        height: 350px;
        display: block;
        cursor: pointer;
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
        filter: drop-shadow(0 6px 16px rgba(90, 46, 62, 0.16));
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
  function setupBottomPrincessTrigger() {
    teardownBottomPrincess();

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

    // 載入零件大圖 ch.png
    const imgCh = new Image();
    imgCh.src = "/themes/magic-princess/ch.png";
    let imgLoaded = false;
    imgCh.onload = () => { imgLoaded = true; };

    // 零件圖集中各零件精準裁剪區塊 (x, y, w, h) 與 預設裝配基準中心點 (anchorX, anchorY)
    const PARTS = {
      backHair:  { x: 1240, y: 270, w: 710,  h: 620,  ax: 355, ay: 140 },
      shoesL:    { x: 1200, y: 1460, w: 270, h: 280,  ax: 135, ay: 130 },
      shoesR:    { x: 1200, y: 1460, w: 270, h: 280,  ax: 135, ay: 130 }, // 鏡射與腳對位
      legL:      { x: 860,  y: 1420, w: 210, h: 250,  ax: 105, ay: 30  },
      legR:      { x: 860,  y: 1420, w: 210, h: 250,  ax: 105, ay: 30  },
      petticoat: { x: 50,   y: 1400, w: 680, h: 360,  ax: 340, ay: 50  },
      skirt:     { x: 50,   y: 1400, w: 680, h: 360,  ax: 340, ay: 50  },
      torso:     { x: 1360, y: 1000, w: 420, h: 340,  ax: 210, ay: 150 },
      collar:    { x: 1520, y: 1000, w: 100, h: 40,   ax: 50,  ay: 20  },
      headBase:  { x: 60,   y: 960,  w: 380, h: 290,  ax: 190, ay: 180 },
      armL:      { x: 500,  y: 1000, w: 160, h: 180,  ax: 120, ay: 30  },
      armR:      { x: 700,  y: 1040, w: 260, h: 210,  ax: 50,  ay: 40  },
      wand:      { x: 1610, y: 1310, w: 240, h: 520,  ax: 120, ay: 450 },
      bangs:     { x: 620,  y: 520,  w: 580, h: 440,  ax: 290, ay: 210 },
      hat:       { x: 80,   y: 580,  w: 500, h: 270,  ax: 290, ay: 200 },
      // 表情
      expDefault:{ x: 100,  y: 160,  w: 230, h: 280,  ax: 115, ay: 140 },
      expSmile:  { x: 490,  y: 240,  w: 180, h: 180,  ax: 90,  ay: 90  },
      expAngry:  { x: 860,  y: 170,  w: 260, h: 240,  ax: 130, ay: 120 }
    };

    let animId = 0;
    let evalRafId = 0;
    let isPetting = false;
    let angryTimer = 0;
    let petTimer = 0;
    let lastPetTime = 0;
    let petProgress = 0;
    let petStreak = 0;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let currentMood = "default"; // "default", "angry", "happy"
    let particles = []; // 撫摸產生的愛心與星芒

    const addParticles = (x, y, count = 2) => {
      for (let i = 0; i < count; i++) {
        particles.push({
          x: x + (Math.random() - 0.5) * 60,
          y: y + (Math.random() - 0.5) * 30,
          vx: (Math.random() - 0.5) * 2.8,
          vy: -1.2 - Math.random() * 2.5,
          size: 7 + Math.random() * 12,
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
        p.vy += 0.04; // 微弱重力
        p.rot += p.rotV;
        p.alpha -= 0.016;
        if (p.alpha <= 0) particles.splice(i, 1);
      }
    };

    const drawParticles = (ctx) => {
      particles.forEach((p) => {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (p.type === "heart") {
          ctx.fillStyle = "#ff7ea8";
          ctx.beginPath();
          ctx.moveTo(0, p.size * 0.35);
          ctx.bezierCurveTo(-p.size * 0.6, -p.size * 0.3, -p.size * 0.7, -p.size * 0.95, 0, -p.size * 0.55);
          ctx.bezierCurveTo(p.size * 0.7, -p.size * 0.95, p.size * 0.6, -p.size * 0.3, 0, p.size * 0.35);
          ctx.fill();
        } else {
          ctx.fillStyle = "#fcd34d";
          ctx.beginPath();
          for (let k = 0; k < 5; k++) {
            ctx.lineTo(Math.cos((18 + k * 72) * Math.PI / 180) * p.size, Math.sin((18 + k * 72) * Math.PI / 180) * p.size);
            ctx.lineTo(Math.cos((54 + k * 72) * Math.PI / 180) * (p.size * 0.4), Math.sin((54 + k * 72) * Math.PI / 180) * (p.size * 0.4));
          }
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      });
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
            <canvas class="pr-princess-interactive-canvas" width="560" height="700"></canvas>
          </div>
        `;

        const canvas = host.querySelector(".pr-princess-interactive-canvas");
        const ctx = canvas.getContext("2d");

        // 互動事件綁定
        canvas.addEventListener("pointerdown", (e) => {
          const rect = canvas.getBoundingClientRect();
          const clickX = ((e.clientX - rect.left) / rect.width) * 560;
          const clickY = ((e.clientY - rect.top) / rect.height) * 700;

          lastPointerX = clickX;
          lastPointerY = clickY;

          // 判斷是否在頭頂區域 (頭頂與帽子範圍 y < 330)
          if (clickY < 330) {
            isPetting = true;
            petStreak = 1;
            lastPetTime = Date.now();
          } else {
            // 戳身體 -> 生氣
            currentMood = "angry";
            angryTimer = Date.now() + 1200;
            petTimer = 0;
          }
        });

        canvas.addEventListener("pointermove", (e) => {
          if (!isPetting) return;
          const rect = canvas.getBoundingClientRect();
          const moveX = ((e.clientX - rect.left) / rect.width) * 560;
          const moveY = ((e.clientY - rect.top) / rect.height) * 700;

          if (moveY < 350) {
            const dist = Math.abs(moveX - lastPointerX);
            if (dist > 8) {
              petProgress += dist;
              lastPetTime = Date.now();
              addParticles(moveX, moveY, 1);
              if (petProgress > 32) {
                currentMood = "happy";
                petTimer = Date.now() + 1500;
                angryTimer = 0;
                petProgress = 0;
              }
            }
          }
          lastPointerX = moveX;
          lastPointerY = moveY;
        });

        window.addEventListener("pointerup", () => {
          isPetting = false;
        });
        canvas.addEventListener("pointerleave", () => {
          isPetting = false;
        });

        // 骨架拼裝渲染迴圈
        let frameCount = 0;
        const renderLoop = () => {
          if (!isActiveTheme() || !document.getElementById("pr-bottom-princess-host")) return;
          animId = requestAnimationFrame(renderLoop);
          frameCount++;

          ctx.clearRect(0, 0, 560, 700);

          if (!imgLoaded) {
            // 載入中顯示柔和剪影
            ctx.fillStyle = "rgba(244, 168, 196, 0.4)";
            ctx.beginPath();
            ctx.ellipse(280, 390, 80, 130, 0, 0, Math.PI * 2);
            ctx.fill();
            return;
          }

          // 狀態判定
          const now = Date.now();
          if (angryTimer > 0 && now > angryTimer) {
            angryTimer = 0;
            if (currentMood === "angry") currentMood = "default";
          }
          if (petTimer > 0 && now > petTimer) {
            petTimer = 0;
            if (currentMood === "happy") currentMood = "default";
          }

          // 自然待機呼吸微動 (Idling Breath)
          const t = frameCount * 0.052;
          const breathY = Math.sin(t) * 2.4;
          const breathScale = 1 + Math.sin(t) * 0.006;
          const hairSwing = Math.cos(t * 0.7) * 1.8;
          const wandSwing = Math.sin(frameCount * 0.04) * 2.5;

          // 戳生氣時微幅顫抖
          let shakeX = 0;
          let shakeY = 0;
          if (currentMood === "angry") {
            shakeX = (Math.sin(frameCount * 0.6) * 1.8);
            shakeY = (Math.cos(frameCount * 0.5) * 1.2);
          }

          // 拼裝骨架繪製
          ctx.save();
          ctx.translate(280 + shakeX, 350 + breathY + shakeY);
          ctx.scale(0.82 * breathScale, 0.82);

          // 繪製零件函式
          const drawPart = (pName, dx, dy, scaleX = 1, scaleY = 1, rot = 0, flip = false) => {
            const p = PARTS[pName];
            if (!p) return;
            ctx.save();
            ctx.translate(dx, dy);
            ctx.rotate(rot);
            ctx.scale(scaleX * (flip ? -1 : 1), scaleY);
            ctx.drawImage(imgCh, p.x, p.y, p.w, p.h, -p.ax, -p.ay, p.w, p.h);
            ctx.restore();
          };

          // 1. 後髮 (Back Hair)
          drawPart("backHair", 0, 0, 1.02, 1.02, hairSwing * 0.015);

          // 2. 雙腳與鞋子
          drawPart("legL", -55, 205, 0.95, 0.95, 0.05);
          drawPart("shoesL", -55, 242, 0.92, 0.92, 0.04);

          drawPart("legR", 52, 200, 0.95, 0.95, -0.06, true);
          drawPart("shoesR", 52, 238, 0.92, 0.92, -0.06, true);

          // 3. 裙子 (Petticoat & Skirt)
          drawPart("petticoat", 0, 140, 1.03, 1.0);
          drawPart("skirt", 0, 140, 1.0, 1.0);

          // 4. 軀幹與領飾 (Torso & Collar)
          drawPart("torso", 0, 42, 0.98, 0.98);
          drawPart("collar", 0, -25, 1.0, 1.0);

          // 5. 左臂與握棒 (Left Arm & Wand)
          ctx.save();
          ctx.translate(-76, -8);
          ctx.rotate(wandSwing * 0.012);
          drawPart("armL", 0, 0, 0.96, 0.96);
          drawPart("wand", -42, -50, 0.9, 0.9, -0.15 + Math.sin(frameCount * 0.06) * 0.04);
          ctx.restore();

          // 6. 右臂 (Right Arm)
          drawPart("armR", 82, -2, 0.95, 0.95, 0.05);

          // 7. 臉基底 (Blank Head)
          drawPart("headBase", 0, -96, 1.0, 1.0, Math.sin(t * 0.5) * 0.008);

          // 8. 表情切換 (Expression Layer)
          ctx.save();
          ctx.translate(0, -92);
          ctx.rotate(Math.sin(t * 0.5) * 0.008);
          if (currentMood === "angry") {
            drawPart("expAngry", 0, -10, 0.92, 0.92);
          } else if (currentMood === "happy") {
            drawPart("expSmile", 0, 6, 1.0, 1.0);
          } else {
            drawPart("expDefault", 0, -4, 0.96, 0.96);
          }
          ctx.restore();

          // 9. 前髮瀏海 (Bangs)
          drawPart("bangs", 0, -112, 1.02, 1.02, Math.sin(t * 0.5) * 0.008);

          // 10. 魔法帽 (Witch Hat & Crown)
          drawPart("hat", 44, -145, 0.98, 0.98, 0.12 + Math.cos(t * 0.6) * 0.015);

          ctx.restore();

          // 粒子動畫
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
      const scrollRect = scrollEl.getBoundingClientRect();
      const btnRect = addBtn.getBoundingClientRect();
      const inHorizontalView = btnRect.width > 0 && btnRect.right > 0 && btnRect.left < window.innerWidth;
      if (!inHorizontalView) {
        const stageEl = document.querySelector("#pr-bottom-princess-host .pr-bottom-princess-stage");
        if (stageEl) stageEl.classList.remove("is-visible");
        return;
      }

      const padTop = parseFloat(window.getComputedStyle(scrollEl).paddingTop) || 4;
      const topThreshold = scrollRect.top + padTop + 12;
      const isAtTop = btnRect.height > 0 && btnRect.top <= topThreshold;

      const host = ensureHost(scrollEl, addBtn);
      const stageEl = host.querySelector(".pr-bottom-princess-stage");
      const blankH = Math.max(0, Math.round(scrollRect.bottom - btnRect.bottom - 8));
      if (stageEl) {
        stageEl.style.height = `${blankH}px`;
        stageEl.classList.toggle("is-visible", isAtTop && blankH >= 96);
      }
    };

    const scheduleEval = () => {
      if (evalRafId) return;
      evalRafId = requestAnimationFrame(evaluatePosition);
    };

    const scrollEl = document.getElementById("task-wall-scroll");
    const taskWallList = document.getElementById("task-wall-list");
    const addBtn = document.getElementById("btn-quick-add-task");
    const modeTrack = document.getElementById("mode-track");

    if (scrollEl) scrollEl.addEventListener("scroll", scheduleEval, { passive: true });
    window.addEventListener("resize", scheduleEval, { passive: true });

    const domObs = new MutationObserver(scheduleEval);
    if (taskWallList) domObs.observe(taskWallList, { childList: true });
    if (addBtn) domObs.observe(addBtn, { attributes: true, attributeFilter: ["class"] });
    if (modeTrack) domObs.observe(modeTrack, { attributes: true, attributeFilter: ["style"] });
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

    const scheduleEval = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(evaluatePosition);
    };

    const scrollEl = document.getElementById("task-wall-scroll");
    const taskWallList = document.getElementById("task-wall-list");
    const addBtn = document.getElementById("btn-quick-add-task");
    const modeTrack = document.getElementById("mode-track");

    if (scrollEl) scrollEl.addEventListener("scroll", scheduleEval, { passive: true });
    window.addEventListener("resize", scheduleEval, { passive: true });

    const domObs = new MutationObserver(scheduleEval);
    if (taskWallList) domObs.observe(taskWallList, { childList: true });
    if (addBtn) domObs.observe(addBtn, { attributes: true, attributeFilter: ["class"] });
    if (modeTrack) domObs.observe(modeTrack, { attributes: true, attributeFilter: ["style"] });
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
      if (rafId) cancelAnimationFrame(rafId);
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
