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
        top: 0;
        width: 240px;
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
      }
      html[data-theme="magic-princess"] .pr-bottom-princess-svg {
        width: auto;
        height: 235px;
        max-height: 100%;
        max-width: 100%;
        display: block;
        overflow: visible;
        filter: drop-shadow(0 6px 14px rgba(90, 46, 62, 0.14));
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
  function getPrincessBottomSpinSVG() {
    const gid = `prBottomSpin_${++prBottomPrincessSeq}`;
    return `
      <svg class="pr-bottom-princess-svg" viewBox="0 0 320 400" aria-hidden="true">
        <defs>
          <!-- 彩虹長捲髮漸層（粉紅 -> 杏桃 -> 暖金 -> 薄荷綠 -> 天空藍 -> 薰衣草紫） -->
          <linearGradient id="${gid}_hairBack" x1="34%" y1="10%" x2="66%" y2="96%">
            <stop offset="0%" stop-color="#ff9ec2" />
            <stop offset="22%" stop-color="#ffc89e" />
            <stop offset="44%" stop-color="#ffe794" />
            <stop offset="64%" stop-color="#b8f0c8" />
            <stop offset="82%" stop-color="#9ad7ff" />
            <stop offset="100%" stop-color="#bf9bff" />
          </linearGradient>
          <linearGradient id="${gid}_hairBangs" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stop-color="#ff9ec2" />
            <stop offset="52%" stop-color="#ffb8b8" />
            <stop offset="100%" stop-color="#ffe09e" />
          </linearGradient>
          <linearGradient id="${gid}_hairSideL" x1="40%" y1="0%" x2="55%" y2="100%">
            <stop offset="0%" stop-color="#ffb6c8" />
            <stop offset="35%" stop-color="#ffe09b" />
            <stop offset="68%" stop-color="#b8efc8" />
            <stop offset="100%" stop-color="#b298fc" />
          </linearGradient>
          <linearGradient id="${gid}_hairSideR" x1="25%" y1="0%" x2="78%" y2="100%">
            <stop offset="0%" stop-color="#ffa7c7" />
            <stop offset="26%" stop-color="#ffd599" />
            <stop offset="54%" stop-color="#c3f0c4" />
            <stop offset="78%" stop-color="#9ed7ff" />
            <stop offset="100%" stop-color="#bd96fa" />
          </linearGradient>
          <!-- 肌膚與水彩腮紅漸層 -->
          <radialGradient id="${gid}_skin" cx="46%" cy="42%" r="60%">
            <stop offset="0%" stop-color="#fff8f2" />
            <stop offset="72%" stop-color="#ffefe3" />
            <stop offset="100%" stop-color="#f8d8c6" />
          </radialGradient>
          <radialGradient id="${gid}_blush" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#ff9fb4" stop-opacity="0.58" />
            <stop offset="65%" stop-color="#ffb8c6" stop-opacity="0.22" />
            <stop offset="100%" stop-color="#ffb8c6" stop-opacity="0" />
          </radialGradient>
          <!-- 粉紅公主裙與光影漸層 -->
          <linearGradient id="${gid}_dress" x1="28%" y1="8%" x2="74%" y2="96%">
            <stop offset="0%" stop-color="#ffd8e7" />
            <stop offset="48%" stop-color="#ffb6d2" />
            <stop offset="100%" stop-color="#f295b8" />
          </linearGradient>
          <linearGradient id="${gid}_bodice" x1="30%" y1="0%" x2="70%" y2="100%">
            <stop offset="0%" stop-color="#ffcce0" />
            <stop offset="100%" stop-color="#f79ec0" />
          </linearGradient>
          <!-- 紫色帽子、蝴蝶結與鞋子漸層 -->
          <linearGradient id="${gid}_hat" x1="20%" y1="5%" x2="82%" y2="95%">
            <stop offset="0%" stop-color="#ce9ffa" />
            <stop offset="55%" stop-color="#ab70ea" />
            <stop offset="100%" stop-color="#874fd1" />
          </linearGradient>
          <linearGradient id="${gid}_ribbon" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#e3c6ff" />
            <stop offset="55%" stop-color="#be8cf7" />
            <stop offset="100%" stop-color="#9964dc" />
          </linearGradient>
          <linearGradient id="${gid}_shoe" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stop-color="#c38ef8" />
            <stop offset="55%" stop-color="#9f64e2" />
            <stop offset="100%" stop-color="#7c45bf" />
          </linearGradient>
          <!-- 閃耀金色與粉紅寶石 -->
          <linearGradient id="${gid}_gold" x1="12%" y1="4%" x2="88%" y2="96%">
            <stop offset="0%" stop-color="#fffbe0" />
            <stop offset="35%" stop-color="#ffe169" />
            <stop offset="72%" stop-color="#f5b82e" />
            <stop offset="100%" stop-color="#cf8614" />
          </linearGradient>
          <linearGradient id="${gid}_gem" x1="18%" y1="10%" x2="82%" y2="90%">
            <stop offset="0%" stop-color="#ffd4e5" />
            <stop offset="48%" stop-color="#ff7eb3" />
            <stop offset="100%" stop-color="#db4484" />
          </linearGradient>
        </defs>

        <!-- 地面柔紫陰影 -->
        <ellipse cx="148" cy="370" rx="54" ry="11" fill="#e5d0fa" opacity="0.72" />

        <!-- 背景精緻小星芒與漂浮點綴 -->
        <g fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path d="M 68 62 L 70 67 L 75 69 L 70 71 L 68 76 L 66 71 L 61 69 L 66 67 Z" fill="#fbcfe8" stroke="#e48eb2" stroke-width="1.1" />
          <path d="M 266 130 L 267.8 134 L 272 134.4 L 268.8 137.2 L 269.8 141.2 L 266 139 L 262.2 141.2 L 263.2 137.2 L 260 134.4 L 264.2 134 Z" fill="#fff7fb" stroke="#d8b4fe" stroke-width="1.2" />
          <path d="M 278 214 L 279.6 217.5 L 283.4 217.9 L 280.5 220.4 L 281.4 224 L 278 222.1 L 274.6 224 L 275.5 220.4 L 272.6 217.9 L 276.4 217.5 Z" fill="#fef9c3" stroke="#d8b4fe" stroke-width="1.1" />
          <path d="M 258 310 L 259.4 313 L 262.4 314.2 L 259.4 315.4 L 258 318.4 L 256.6 315.4 L 253.6 314.2 L 256.6 313 Z" fill="#f5d0fe" opacity="0.85" />
          <circle cx="272" cy="336" r="2.2" fill="#e9d5ff" />
          <circle cx="48" cy="186" r="2" fill="#fbcfe8" />
        </g>

        <!-- ===== 1. 背後大波浪彩虹捲髮 ===== -->
        <g stroke="#784654" stroke-linecap="round" stroke-linejoin="round">
          <!-- 左側背後捲髮束 -->
          <path d="M 106 116
            C 84 134, 86 158, 72 174 C 60 186, 64 206, 78 206
            C 66 216, 72 232, 88 228 C 80 236, 92 246, 108 236
            L 132 214 Z"
            fill="url(#${gid}_hairSideL)" stroke-width="2.1" />
          <!-- 左側飛揚小髮絲 -->
          <path d="M 98 152 C 86 146, 80 156, 88 164 C 94 169, 100 162, 95 157" fill="none" stroke-width="1.6" />
          <path d="M 88 188 C 76 192, 76 204, 86 206 M 80 214 C 74 222, 84 228, 92 222" fill="none" stroke-width="1.5" opacity="0.82" />

          <!-- 右側華麗大波浪瀑布捲髮（參考圖核心特徵） -->
          <path d="M 192 92
            C 218 104, 224 132, 236 146
            C 246 134, 260 144, 252 158 C 246 168, 232 164, 232 154
            C 242 166, 256 178, 252 194 C 266 196, 274 214, 260 226
            C 268 236, 258 250, 242 246 C 246 258, 230 264, 218 254
            C 212 262, 194 258, 192 246 L 178 190 Z"
            fill="url(#${gid}_hairBack)" stroke-width="2.2" />
          <!-- 右側外層交疊大捲髮束 -->
          <path d="M 206 118
            C 222 138, 222 164, 238 180 C 250 192, 244 212, 228 214
            C 240 222, 238 240, 222 242 C 210 244, 202 234, 208 224
            C 194 224, 188 206, 198 194 C 186 184, 186 164, 196 150 Z"
            fill="url(#${gid}_hairSideR)" stroke-width="1.9" />
          <!-- 右側上揚可愛螺旋小捲毛 -->
          <path d="M 228 144 C 244 128, 262 140, 252 156 C 246 164, 234 160, 238 150 C 240 144, 247 146, 245 152"
            fill="none" stroke-width="1.8" />
          <!-- 內部層次捲紋線條 -->
          <path d="M 212 162 C 228 172, 232 188, 220 196 C 210 202, 204 192, 212 186" fill="none" stroke-width="1.5" opacity="0.82" />
          <path d="M 238 196 C 254 204, 254 222, 240 228 C 230 232, 224 222, 232 216" fill="none" stroke-width="1.5" opacity="0.82" />
          <path d="M 218 216 C 228 226, 224 238, 212 238 M 248 230 C 256 240, 246 250, 236 244" fill="none" stroke-width="1.4" opacity="0.78" />
        </g>

        <!-- ===== 2. 雙腿、白蕾絲短襪與紫色蝴蝶結鞋 ===== -->
        <g stroke="#784654" stroke-linecap="round" stroke-linejoin="round">
          <!-- 右腳（畫面右側微抬後步） -->
          <path d="M 158 302 L 166 330 L 182 325 L 174 298 Z" fill="url(#${gid}_skin)" stroke-width="2" />
          <!-- 右腳蕾絲白襪 -->
          <path d="M 161 317 Q 170 323 181 314 L 186 332 Q 176 339 165 334 Z" fill="#ffffff" stroke-width="1.8" />
          <path d="M 159 316 Q 163 322 168 318 Q 173 323 177 316 Q 182 318 184 313" fill="#fffafd" stroke-width="1.7" />
          <!-- 右腳紫色娃娃鞋 -->
          <path d="M 164 333 C 161 344, 166 355, 178 355 C 190 355, 196 344, 193 331 C 190 321, 182 319, 178 326 C 175 332, 168 333, 164 333 Z"
            fill="url(#${gid}_shoe)" stroke-width="2.1" />
          <path d="M 168 348 Q 179 354 189 346" fill="none" stroke="#6a3b8c" stroke-width="1.4" opacity="0.5" />
          <!-- 右鞋蝴蝶結＋小金星 -->
          <path d="M 173 334 L 161 329 L 164 339 Z M 173 334 L 184 326 L 184 337 Z" fill="url(#${gid}_ribbon)" stroke-width="1.6" />
          <path d="M 171 337 L 167 345 M 176 336 L 181 343" stroke="#b07af0" stroke-width="2.6" />
          <polygon points="173,328 174.8,331.8 179,332.3 175.8,335.1 176.6,339.2 173,337.1 169.4,339.2 170.2,335.1 167,332.3 171.2,331.8"
            fill="url(#${gid}_gold)" stroke-width="1.3" />

          <!-- 左腳（畫面左側前方著地） -->
          <path d="M 132 308 L 128 346 L 146 348 L 150 308 Z" fill="url(#${gid}_skin)" stroke-width="2" />
          <!-- 左腳蕾絲白襪 -->
          <path d="M 126 333 Q 138 340 149 334 L 148 352 Q 136 357 125 352 Z" fill="#ffffff" stroke-width="1.8" />
          <path d="M 124 332 Q 129 339 134 334 Q 139 340 144 335 Q 148 338 151 333" fill="#fffafd" stroke-width="1.7" />
          <!-- 左腳紫色娃娃鞋 -->
          <path d="M 122 349 C 110 356, 108 370, 122 374 C 138 378, 152 368, 152 354 C 152 344, 146 340, 140 347 C 134 352, 126 351, 122 349 Z"
            fill="url(#${gid}_shoe)" stroke-width="2.1" />
          <ellipse cx="122" cy="364" rx="8" ry="3.5" transform="rotate(-14 122 364)" fill="#e9d5ff" opacity="0.38" stroke="none" />
          <!-- 左鞋蝴蝶結＋小金星 -->
          <path d="M 127 351 L 115 344 L 116 356 Z M 127 351 L 140 347 L 138 358 Z" fill="url(#${gid}_ribbon)" stroke-width="1.6" />
          <path d="M 125 354 L 120 362 M 130 354 L 135 362" stroke="#b07af0" stroke-width="2.6" />
          <polygon points="127,345 128.9,348.9 133.2,349.4 129.9,352.3 130.8,356.5 127,354.3 123.2,356.5 124.1,352.3 120.8,349.4 125.1,348.9"
            fill="url(#${gid}_gold)" stroke-width="1.3" />
        </g>

        <!-- ===== 3. 粉紅澎澎公主裙與厚實白蕾絲裙襬 ===== -->
        <g stroke="#784654" stroke-linecap="round" stroke-linejoin="round">
          <!-- 白色厚荷葉裙襬底層陰影 -->
          <path d="M 60 294
            Q 70 308 84 304 Q 98 318 116 312 Q 134 326 154 316
            Q 172 324 190 310 Q 210 314 224 298 Q 242 296 254 274
            Q 258 264 248 262 Q 232 278 210 286 Q 176 302 134 300 Q 92 298 66 286 Z"
            fill="#fffafc" stroke-width="2" />
          <path d="M 68 296 Q 86 305 106 307 Q 132 315 160 311 Q 194 308 222 292 Q 240 284 250 270"
            fill="none" stroke="#e4c2d0" stroke-width="2.2" opacity="0.72" />

          <!-- 粉紅主裙身 -->
          <path d="M 124 204
            C 92 218, 66 256, 62 290
            C 92 312, 162 316, 206 296
            C 226 287, 242 276, 251 264
            C 242 246, 224 232, 212 222
            C 202 214, 188 208, 174 204 Z"
            fill="url(#${gid}_dress)" stroke-width="2.2" />
          <!-- 裙身提裙摺痕與柔光高光 -->
          <path d="M 134 218 C 106 238, 92 268, 90 290" fill="none" stroke="#fff0f6" stroke-width="6" opacity="0.48" />
          <path d="M 210 226 C 198 242, 188 262, 184 282" fill="none" stroke="#d97aa0" stroke-width="1.8" opacity="0.55" />
          <path d="M 214 228 C 216 244, 218 260, 222 274" fill="none" stroke="#d97aa0" stroke-width="1.6" opacity="0.52" />
          <path d="M 206 226 C 190 236, 178 248, 172 260" fill="none" stroke="#d97aa0" stroke-width="1.4" opacity="0.45" />
          <path d="M 118 214 C 102 232, 86 262, 82 288" fill="none" stroke="#e084a8" stroke-width="1.3" opacity="0.42" />
        </g>

        <!-- ===== 4. 上衣、方領蕾絲、頸鍊、胸前紫蝴蝶結與雙臂 ===== -->
        <g stroke="#784654" stroke-linecap="round" stroke-linejoin="round">
          <!-- 頸部與紫星頸鍊 -->
          <path d="M 140 162 L 140 174 L 160 174 L 160 162 Z" fill="url(#${gid}_skin)" stroke-width="1.6" />
          <path d="M 139 167 Q 150 173 161 167" fill="none" stroke="#9e64e2" stroke-width="4" />
          <polygon points="150,165 151.6,168.4 155.4,168.8 152.5,171.2 153.3,174.8 150,173 146.7,174.8 147.5,171.2 144.6,168.8 148.4,168.4"
            fill="url(#${gid}_gold)" stroke-width="1.2" />

          <!-- 上衣主體與方領白蕾絲 -->
          <path d="M 124 169 L 176 169 L 173 206 Q 150 218 126 206 Z" fill="url(#${gid}_bodice)" stroke-width="2" />
          <path d="M 131 168 L 131 182 Q 150 187 169 182 L 169 168" fill="url(#${gid}_skin)" stroke="#ffffff" stroke-width="3.6" />
          <path d="M 131 168 L 131 182 Q 150 187 169 182 L 169 168" fill="none" stroke="#784654" stroke-width="1.5" />

          <!-- 胸前大紫蝴蝶結＋垂帶＋雙層星星寶石 -->
          <path d="M 136 196 L 128 208 L 138 206 L 144 196 Z M 156 196 L 162 208 L 152 206 L 148 196 Z"
            fill="url(#${gid}_ribbon)" stroke-width="1.6" />
          <path d="M 146 188 C 134 176, 122 178, 124 190 C 126 199, 138 196, 146 191 Z" fill="url(#${gid}_ribbon)" stroke-width="1.8" />
          <path d="M 146 188 C 158 176, 170 178, 168 190 C 166 199, 154 196, 146 191 Z" fill="url(#${gid}_ribbon)" stroke-width="1.8" />
          <polygon points="146,174 149.8,182.2 158.8,183.1 152,189.1 154,197.8 146,193.3 138,197.8 140,189.1 133.2,183.1 142.2,182.2"
            fill="url(#${gid}_gold)" stroke-width="1.8" />
          <polygon points="146,180 148,184.4 152.8,184.9 149.2,188.1 150.2,192.8 146,190.4 141.8,192.8 142.8,188.1 139.2,184.9 144,184.4"
            fill="url(#${gid}_gem)" stroke-width="1.2" />

          <!-- 左泡泡袖、左臂與握魔杖小手（畫面左側） -->
          <path d="M 124 172 C 110 172, 102 184, 107 196 C 113 204, 124 200, 126 192 Z" fill="#ffc2da" stroke-width="2" />
          <path d="M 105 190 Q 108 199 116 199 Q 123 198 124 192" fill="#ffffff" stroke-width="1.8" />
          <path d="M 110 197 C 102 204, 94 201, 88 188" fill="none" stroke="url(#${gid}_skin)" stroke-width="13" />
          <path d="M 110 197 C 102 204, 94 201, 88 188" fill="none" stroke="#784654" stroke-width="2" />
          <!-- 左腕白蕾絲 -->
          <ellipse cx="98" cy="200" rx="6.5" ry="9" transform="rotate(26 98 200)" fill="#ffffff" stroke-width="1.8" />

          <!-- 右泡泡袖、右臂與輕提裙襬小手（畫面右側） -->
          <path d="M 176 172 C 190 172, 198 184, 193 196 C 187 204, 176 200, 174 192 Z" fill="#ffc2da" stroke-width="2" />
          <path d="M 175 192 Q 182 200 191 198 Q 196 195 195 190" fill="#ffffff" stroke-width="1.8" />
          <path d="M 186 197 C 194 206, 200 212, 207 220" fill="none" stroke="url(#${gid}_skin)" stroke-width="13" />
          <path d="M 186 197 C 194 206, 200 212, 207 220" fill="none" stroke="#784654" stroke-width="2" />
          <!-- 右腕白蕾絲與提裙手指 -->
          <ellipse cx="201" cy="213" rx="9" ry="6" transform="rotate(-38 201 213)" fill="#ffffff" stroke-width="1.8" />
          <path d="M 204 218 C 206 226, 213 230, 219 225 C 222 221, 218 214, 212 215 Z" fill="url(#${gid}_skin)" stroke-width="1.8" />
          <path d="M 210 222 L 214 226 M 214 220 L 217 224" stroke-width="1.3" />
        </g>

        <!-- ===== 5. 左側星星魔法棒與握杖手指 ===== -->
        <g stroke="#784654" stroke-linecap="round" stroke-linejoin="round">
          <!-- 魔杖紫金杖身 -->
          <path d="M 96 212 L 71 140" stroke="#a870e8" stroke-width="8" />
          <path d="M 96 212 L 71 140" stroke="#e9d5ff" stroke-width="2.5" opacity="0.7" />
          <path d="M 96 212 L 71 140" stroke="#784654" stroke-width="1.8" />
          <!-- 杖尾金球與杖頸金環 -->
          <circle cx="97" cy="215" r="5" fill="url(#${gid}_gold)" stroke-width="1.8" />
          <ellipse cx="73" cy="144" rx="5.5" ry="3.2" transform="rotate(-19 73 144)" fill="url(#${gid}_gold)" stroke-width="1.6" />
          <ellipse cx="71" cy="138" rx="4.5" ry="2.8" transform="rotate(-19 71 138)" fill="url(#${gid}_gold)" stroke-width="1.6" />

          <!-- 飄逸雙層紫絲帶與小金星 -->
          <path d="M 73 146 C 58 160, 52 174, 50 188" fill="none" stroke="#b983f5" stroke-width="5.2" />
          <path d="M 73 146 C 58 160, 52 174, 50 188" fill="none" stroke="#784654" stroke-width="1.5" />
          <path d="M 74 147 C 66 164, 62 180, 64 196" fill="none" stroke="#d8b4fe" stroke-width="5" />
          <path d="M 74 147 C 66 164, 62 180, 64 196" fill="none" stroke="#784654" stroke-width="1.5" />
          <polygon points="50,185 52,189.2 56.6,189.7 53.2,192.8 54.1,197.2 50,195 45.9,197.2 46.8,192.8 43.4,189.7 48,189.2"
            fill="url(#${gid}_gold)" stroke-width="1.4" />
          <polygon points="64,193 66,197.2 70.6,197.7 67.2,200.8 68.1,205.2 64,203 59.9,205.2 60.8,200.8 57.4,197.7 62,197.2"
            fill="url(#${gid}_gold)" stroke-width="1.4" />

          <!-- 魔杖紫蝴蝶結 -->
          <path d="M 74 144 C 64 138, 56 142, 60 150 C 64 154, 71 150, 74 147 Z" fill="url(#${gid}_ribbon)" stroke-width="1.6" />
          <path d="M 74 144 C 82 135, 90 138, 86 147 C 83 151, 77 148, 74 147 Z" fill="url(#${gid}_ribbon)" stroke-width="1.6" />
          <circle cx="74" cy="145" r="3" fill="url(#${gid}_gold)" stroke-width="1.4" />

          <!-- 魔杖立體切面大金星＋粉紅心星寶石 -->
          <polygon points="62,96 70.5,113.5 90,115.6 75.5,128.6 79.4,147.8 62,138 44.6,147.8 48.5,128.6 34,115.6 53.5,113.5"
            fill="url(#${gid}_gold)" stroke-width="2.2" />
          <!-- 金星立體稜線 -->
          <path d="M 62 96 L 62 123 M 90 115.6 L 62 123 M 79.4 147.8 L 62 123 M 44.6 147.8 L 62 123 M 34 115.6 L 62 123"
            stroke="#c97d10" stroke-width="1.2" opacity="0.6" />
          <polygon points="62,109 65.8,117.4 75,118.4 68.2,124.6 70,133.6 62,129 54,133.6 55.8,124.6 49,118.4 58.2,117.4"
            fill="url(#${gid}_gem)" stroke-width="1.6" />
          <path d="M 59 117 L 62 112 L 64 117" fill="none" stroke="#ffffff" stroke-width="1.4" opacity="0.82" />

          <!-- 握住魔杖的小手（壓在杖身上方） -->
          <path d="M 80 178 C 76 184, 79 194, 88 193 C 94 192, 96 184, 91 178 C 88 175, 82 175, 80 178 Z"
            fill="url(#${gid}_skin)" stroke-width="1.9" />
          <path d="M 81 182 Q 86 183 90 181 M 81 186 Q 86 187 91 185 M 83 190 Q 87 191 91 189"
            fill="none" stroke-width="1.3" opacity="0.8" />
        </g>

        <!-- ===== 6. Q 版臉部、大眼睛與可愛甜笑 ===== -->
        <g stroke="#784654" stroke-linecap="round" stroke-linejoin="round">
          <!-- 右耳 -->
          <path d="M 194 130 C 203 128, 205 142, 194 146" fill="url(#${gid}_skin)" stroke-width="1.9" />
          <path d="M 196 135 C 199 136, 199 140, 195 141" fill="none" stroke-width="1.2" opacity="0.65" />

          <!-- 飽滿圓潤臉型 -->
          <path d="M 108 118
            C 106 146, 118 164, 150 165
            C 182 166, 198 148, 197 118
            C 196 86, 178 72, 152 72
            C 124 72, 109 88, 108 118 Z"
            fill="url(#${gid}_skin)" stroke-width="2.1" />

          <!-- 水彩柔嫩腮紅 -->
          <ellipse cx="122" cy="142" rx="14" ry="8" fill="url(#${gid}_blush)" stroke="none" />
          <ellipse cx="179" cy="145" rx="14" ry="8" fill="url(#${gid}_blush)" stroke="none" />

          <!-- 左眼（畫面左） -->
          <path d="M 119 124 C 124 118, 136 118, 141 124" fill="none" stroke="#4a2530" stroke-width="2.6" />
          <path d="M 121 117 C 127 113, 134 113, 139 117" fill="none" stroke="#8a5664" stroke-width="1.2" opacity="0.7" />
          <ellipse cx="130" cy="131" rx="8.4" ry="10.2" fill="#1e1318" stroke="none" />
          <path d="M 124 136 Q 130 142 136 136 Q 130 139 124 136 Z" fill="#6b3e48" stroke="none" opacity="0.85" />
          <ellipse cx="126.8" cy="127" rx="3.1" ry="3.7" fill="#ffffff" stroke="none" />
          <circle cx="133.5" cy="135.5" r="1.4" fill="#ffffff" stroke="none" opacity="0.88" />

          <!-- 右眼（畫面右） -->
          <path d="M 161 126 C 166 120, 178 120, 183 127" fill="none" stroke="#4a2530" stroke-width="2.6" />
          <path d="M 163 119 C 169 115, 176 115, 181 120" fill="none" stroke="#8a5664" stroke-width="1.2" opacity="0.7" />
          <ellipse cx="172" cy="133" rx="8.4" ry="10.2" fill="#1e1318" stroke="none" />
          <path d="M 166 138 Q 172 144 178 138 Q 172 141 166 138 Z" fill="#6b3e48" stroke="none" opacity="0.85" />
          <ellipse cx="168.8" cy="129" rx="3.1" ry="3.7" fill="#ffffff" stroke="none" />
          <circle cx="175.5" cy="137.5" r="1.4" fill="#ffffff" stroke="none" opacity="0.88" />

          <!-- 小巧鼻點與開心張口笑 -->
          <circle cx="150" cy="141" r="0.9" fill="#b87e85" stroke="none" />
          <path d="M 142 148 Q 150 150 158 148 C 157 157, 143 157, 142 148 Z" fill="#e57a8e" stroke="#6b3b48" stroke-width="1.6" />
          <path d="M 145 153 Q 150 151 155 153 C 153 156, 147 156, 145 153 Z" fill="#ffb3c0" stroke="none" />
        </g>

        <!-- ===== 7. 前層粉橘瀏海、光澤弧線與側邊捲髮 ===== -->
        <g stroke="#784654" stroke-linecap="round" stroke-linejoin="round">
          <!-- 頂部與前層分束瀏海 -->
          <path d="M 103 128
            C 98 92, 118 60, 156 60
            C 194 60, 218 86, 216 122
            C 210 112, 206 108, 202 126
            C 199 112, 195 102, 190 124
            C 188 106, 180 96, 173 122
            C 168 104, 158 96, 152 120
            C 145 102, 136 98, 132 122
            C 126 106, 118 104, 115 126
            C 110 116, 106 118, 103 128 Z"
            fill="url(#${gid}_hairBangs)" stroke-width="2.1" />
          <!-- 瀏海細膩分束筆觸 -->
          <path d="M 152 72 C 146 86, 144 102, 148 116 M 162 74 C 166 88, 168 104, 166 116 M 136 78 C 128 92, 124 106, 126 118 M 176 80 C 184 92, 188 106, 188 118"
            fill="none" stroke="#995f6c" stroke-width="1.3" opacity="0.65" />
          <!-- 頭頂繪本光澤高光弧線 -->
          <path d="M 122 86 Q 134 76 146 82 M 156 80 Q 170 76 184 86"
            fill="none" stroke="#fff6fa" stroke-width="3.2" opacity="0.72" />

          <!-- 兩側修飾臉頰的前捲髮 -->
          <path d="M 106 116 C 98 134, 102 156, 114 166 C 108 172, 116 182, 124 174 C 118 164, 118 148, 114 134 Z"
            fill="url(#${gid}_hairSideL)" stroke-width="1.9" />
          <path d="M 196 118 C 204 136, 200 158, 186 168 C 194 174, 186 184, 178 176 C 184 164, 186 148, 188 134 Z"
            fill="url(#${gid}_hairSideR)" stroke-width="1.9" />

          <!-- 右側粉色蝴蝶結星形髮飾 -->
          <g transform="translate(212, 114) rotate(14)">
            <path d="M 0 0 L 14 -6 L 16 4 Z M 0 0 L 16 8 L 8 16 Z M -2 4 L -2 18 L 6 15 Z"
              fill="#ffa8c9" stroke-width="1.6" />
            <polygon points="0,-6 1.9,-1.8 6.4,-1.3 3,1.8 3.9,6.2 0,4 -3.9,6.2 -3,1.8 -6.4,-1.3 -1.9,-1.8"
              fill="url(#${gid}_gold)" stroke-width="1.3" />
          </g>
        </g>

        <!-- ===== 8. 歪斜紫色魔法帽、珠頂金皇冠與垂墜小金星 ===== -->
        <g transform="translate(182, 54) rotate(18)" stroke="#68384a" stroke-linecap="round" stroke-linejoin="round">
          <!-- 波浪帽簷 -->
          <path d="M -52 24 C -46 8, 42 8, 52 24 C 38 35, -36 35, -52 24 Z"
            fill="url(#${gid}_hat)" stroke-width="2.2" />
          <path d="M -40 24 Q 0 16 40 24" fill="none" stroke="#e9d5ff" stroke-width="2" opacity="0.58" />
          <!-- 彎折尖頂帽身 -->
          <path d="M -30 18 C -26 -14, -4 -36, 18 -34 C 32 -32, 38 -18, 44 -4 C 35 -10, 26 -9, 24 18 Z"
            fill="url(#${gid}_hat)" stroke-width="2.2" />
          <!-- 帽子皺褶陰影線 -->
          <path d="M 10 -12 C 20 -16, 28 -12, 34 -6" fill="none" stroke="#6c39b0" stroke-width="1.6" opacity="0.6" />
          <!-- 帽尖垂墜小金星 -->
          <polygon points="46,-6 48.4,-0.8 54,-0.2 49.8,3.6 51,9.2 46,6.4 41,9.2 42.2,3.6 38,-0.2 43.6,-0.8"
            fill="url(#${gid}_gold)" stroke-width="1.6" />
          <!-- 帽前金色三尖皇冠＋頂珠＋粉紅愛心寶石 -->
          <path d="M -20 18 L -22 -6 L -9 5 L 0 -13 L 9 5 L 22 -6 L 20 18 Q 0 22 -20 18 Z"
            fill="url(#${gid}_gold)" stroke-width="2" />
          <circle cx="-22" cy="-7" r="2.6" fill="#fff7c2" stroke-width="1.4" />
          <circle cx="0" cy="-14" r="3" fill="#fff7c2" stroke-width="1.4" />
          <circle cx="22" cy="-7" r="2.6" fill="#fff7c2" stroke-width="1.4" />
          <path d="M -18 14 Q 0 18 18 14" fill="none" stroke="#c97d10" stroke-width="1.4" opacity="0.7" />
          <!-- 皇冠中央粉紅愛心寶石 -->
          <path d="M 0 12 C 0 12 -7 7.2 -7 3.2 C -7 0.8 -5 -0.6 -3 -0.6 C -1.4 -0.6 -0.4 0.4 0 1.4 C 0.4 0.4 1.4 -0.6 3 -0.6 C 5 -0.6 7 0.8 7 3.2 C 7 7.2 0 12 0 12 Z"
            fill="url(#${gid}_gem)" stroke-width="1.4" />
          <path d="M -3.5 2.5 Q -2.2 1.2 -1 2.2" fill="none" stroke="#ffffff" stroke-width="1.2" opacity="0.85" />
          <!-- 帽簷右側紫蝴蝶結與小金星 -->
          <g transform="translate(22, 18) rotate(-8)">
            <path d="M 0 0 L -11 -7 L -10 6 Z M 0 0 L 12 -7 L 11 6 Z M -2 3 L -6 14 L 0 11 Z M 2 3 L 7 14 L 1 11 Z"
              fill="url(#${gid}_ribbon)" stroke-width="1.6" />
            <polygon points="0,-5.5 1.7,-1.6 5.8,-1.1 2.7,1.6 3.5,5.6 0,3.6 -3.5,5.6 -2.7,1.6 -5.8,-1.1 -1.7,-1.6"
              fill="url(#${gid}_gold)" stroke-width="1.2" />
          </g>
        </g>
      </svg>`;
  }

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

    let rafId = 0;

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

    const ensureHost = (scrollEl, addBtn) => {
      let host = document.getElementById("pr-bottom-princess-host");
      if (!host) {
        host = document.createElement("div");
        host.id = "pr-bottom-princess-host";
        host.className = "pr-bottom-princess-host";
        host.setAttribute("aria-hidden", "true");
        host.innerHTML = `<div class="pr-bottom-princess-stage">${getPrincessBottomSpinSVG()}</div>`;
      }
      if (addBtn.nextElementSibling !== host || host.parentElement !== scrollEl) {
        addBtn.insertAdjacentElement("afterend", host);
      }
      return host;
    };

    const evaluatePosition = () => {
      rafId = 0;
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
