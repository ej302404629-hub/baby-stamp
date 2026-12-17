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
        width: 180px;
        transform: translateX(-50%);
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0;
        transition: opacity 0.24s ease;
        perspective: 600px;
        pointer-events: none;
      }
      html[data-theme="magic-princess"] .pr-bottom-princess-stage.is-visible {
        opacity: 1;
      }
      html[data-theme="magic-princess"] .pr-bottom-princess-svg {
        width: 150px;
        height: 176px;
        max-height: 100%;
        display: block;
        overflow: visible;
        transform-origin: 50% 62%;
        filter: drop-shadow(0 6px 12px rgba(90, 46, 62, 0.16));
      }
      html[data-theme="magic-princess"] .pr-bottom-princess-svg.is-spinning {
        animation: prPrincessSpinOnce 0.95s cubic-bezier(0.22, 1, 0.36, 1) 1;
      }
      @keyframes prPrincessSpinOnce {
        0% { transform: translateY(6px) rotateY(0deg) scale(0.92); }
        48% { transform: translateY(-10px) rotateY(180deg) scale(1.05); }
        100% { transform: translateY(0) rotateY(360deg) scale(1); }
      }
      @media (prefers-reduced-motion: reduce) {
        .history-frame-box .pr-wings-animated .pr-wing-left,
        .history-frame-box .pr-wings-animated .pr-wing-right,
        html[data-theme="magic-princess"] .pr-bottom-princess-svg.is-spinning {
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
      <svg class="pr-bottom-princess-svg" viewBox="0 0 200 235" aria-hidden="true">
        <defs>
          <linearGradient id="${gid}_hair" x1="20%" y1="12%" x2="80%" y2="96%">
            <stop offset="0%" stop-color="#f9a8c9" />
            <stop offset="30%" stop-color="#fde19c" />
            <stop offset="56%" stop-color="#b9f0cb" />
            <stop offset="78%" stop-color="#a5d8ff" />
            <stop offset="100%" stop-color="#d6b4fc" />
          </linearGradient>
          <linearGradient id="${gid}_dress" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#ffc9dd" />
            <stop offset="100%" stop-color="#f99ec0" />
          </linearGradient>
          <linearGradient id="${gid}_hat" x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stop-color="#c99af9" />
            <stop offset="100%" stop-color="#a46ce8" />
          </linearGradient>
          <linearGradient id="${gid}_gold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fff8c4" />
            <stop offset="50%" stop-color="#fcd34d" />
            <stop offset="100%" stop-color="#e59a24" />
          </linearGradient>
        </defs>

        <!-- 地面柔紫陰影 -->
        <ellipse cx="96" cy="218" rx="34" ry="7.5" fill="#e9d5ff" opacity="0.72" />

        <!-- 背景小星芒 -->
        <path d="M 38 42 L 40 46 L 44 47.5 L 40 49 L 38 53 L 36 49 L 32 47.5 L 36 46 Z" fill="#f9a8d4" opacity="0.85" />
        <path d="M 176 88 L 177.8 91.5 L 181.5 92.8 L 177.8 94.2 L 176 97.6 L 174.2 94.2 L 170.5 92.8 L 174.2 91.5 Z" fill="#d8b4fe" opacity="0.85" />
        <path d="M 180 144 L 181.5 147 L 184.5 148.2 L 181.5 149.4 L 180 152.4 L 178.5 149.4 L 175.5 148.2 L 178.5 147 Z" fill="#fde68a" opacity="0.9" />

        <!-- 背後彩虹波浪長捲髮 -->
        <path d="M 60 66
          C 44 82, 46 106, 38 122 C 30 134, 40 150, 52 146
          C 46 154, 54 164, 66 156 L 130 156
          C 142 164, 156 158, 160 146 C 170 144, 174 128, 162 120
          C 170 108, 164 90, 150 92 C 156 76, 142 56, 126 52 Z"
          fill="url(#${gid}_hair)" stroke="#6a3b47" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round" />
        <!-- 捲髮層次捲曲筆觸 -->
        <path d="M 52 104 C 44 108, 44 118, 52 120 M 148 96 C 158 94, 162 104, 154 108 M 144 122 C 158 124, 160 138, 146 142 M 136 140 C 144 148, 138 156, 128 152"
          fill="none" stroke="#6a3b47" stroke-width="2.1" stroke-linecap="round" opacity="0.72" />

        <!-- 雙腿、蕾絲白短襪與紫色蝴蝶結鞋 -->
        <g>
          <!-- 左腳（畫面右腳微抬） -->
          <path d="M 100 174 L 106 195 L 116 193 L 110 172 Z" fill="#fff0e5" stroke="#6a3b47" stroke-width="2.4" stroke-linejoin="round" />
          <path d="M 103 185 Q 110 189 116 183 L 119 195 Q 112 199 105 196 Z" fill="#ffffff" stroke="#6a3b47" stroke-width="2.2" stroke-linejoin="round" />
          <ellipse cx="114" cy="201" rx="11.5" ry="9.5" transform="rotate(-14 114 201)" fill="#a875e8" stroke="#6a3b47" stroke-width="2.5" />
          <path d="M 106 197 L 113 200 L 107 204 Z M 120 195 L 113 200 L 119 203 Z" fill="#d8b4fe" stroke="#6a3b47" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="113,195 114.6,198.4 118.2,198.8 115.5,201.2 116.2,204.8 113,203 109.8,204.8 110.5,201.2 107.8,198.8 111.4,198.4"
            fill="url(#${gid}_gold)" stroke="#6a3b47" stroke-width="1.3" stroke-linejoin="round" />

          <!-- 右腳（畫面左腳著地） -->
          <path d="M 80 176 L 78 202 L 90 202 L 92 176 Z" fill="#fff0e5" stroke="#6a3b47" stroke-width="2.4" stroke-linejoin="round" />
          <path d="M 76 190 Q 84 195 92 190 L 92 204 Q 84 207 76 204 Z" fill="#ffffff" stroke="#6a3b47" stroke-width="2.2" stroke-linejoin="round" />
          <ellipse cx="82" cy="210" rx="13.5" ry="9.5" transform="rotate(6 82 210)" fill="#a875e8" stroke="#6a3b47" stroke-width="2.5" />
          <path d="M 72 204 L 80 208 L 73 212 Z M 88 204 L 80 208 L 87 212 Z" fill="#d8b4fe" stroke="#6a3b47" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="80,202 81.6,205.5 85.4,206 82.6,208.4 83.4,212 80,210.2 76.6,212 77.4,208.4 74.6,206 78.4,205.5"
            fill="url(#${gid}_gold)" stroke="#6a3b47" stroke-width="1.3" stroke-linejoin="round" />
        </g>

        <!-- 粉紅澎澎公主裙與白色蕾絲裙襬 -->
        <path d="M 78 122 C 52 134, 38 156, 40 174 C 68 188, 128 188, 158 166 C 154 148, 134 132, 114 122 Z"
          fill="url(#${gid}_dress)" stroke="#6a3b47" stroke-width="2.8" stroke-linejoin="round" />
        <!-- 白色蓬鬆荷葉裙襬 -->
        <path d="M 39 170 Q 48 180 60 176 Q 72 186 86 180 Q 100 189 116 180 Q 130 185 144 174 Q 154 176 160 164
          Q 154 158 144 166 Q 128 176 112 173 Q 96 180 80 173 Q 64 177 52 169 Q 44 168 39 170 Z"
          fill="#fffafd" stroke="#6a3b47" stroke-width="2.2" stroke-linejoin="round" />

        <!-- 上衣、方領白邊、頸鍊與胸前紫蝴蝶結 -->
        <path d="M 78 106 L 114 106 L 112 126 Q 96 132 80 126 Z"
          fill="#ffb7d2" stroke="#6a3b47" stroke-width="2.5" stroke-linejoin="round" />
        <path d="M 83 106 L 83 114 Q 96 117 109 114 L 109 106"
          fill="#fff0e5" stroke="#ffffff" stroke-width="2.4" stroke-linejoin="round" />
        <path d="M 86 105 Q 96 109 106 105" fill="none" stroke="#a875e8" stroke-width="3.2" stroke-linecap="round" />
        <polygon points="96,104 97.3,107 100.5,107.4 98,109.4 98.7,112.5 96,111 93.3,112.5 94,109.4 91.5,107.4 94.7,107"
          fill="url(#${gid}_gold)" stroke="#6a3b47" stroke-width="1.2" stroke-linejoin="round" />
        <!-- 胸前紫蝴蝶結與星星寶石 -->
        <path d="M 96 118 L 80 111 L 82 125 Z M 96 118 L 112 111 L 110 125 Z"
          fill="#d8b4fe" stroke="#6a3b47" stroke-width="2.2" stroke-linejoin="round" />
        <path d="M 92 121 L 86 130 M 100 121 L 106 130" stroke="#c084fc" stroke-width="3.5" stroke-linecap="round" />
        <polygon points="96,109 98.6,114.6 104.8,115.2 100.2,119.2 101.6,125.2 96,122 90.4,125.2 91.8,119.2 87.2,115.2 93.4,114.6"
          fill="url(#${gid}_gold)" stroke="#6a3b47" stroke-width="1.8" stroke-linejoin="round" />
        <polygon points="96,113 97.3,116 100.5,116.4 98.1,118.4 98.8,121.6 96,120 93.2,121.6 93.9,118.4 91.5,116.4 94.7,116"
          fill="#f472b6" />

        <!-- 泡泡袖與雙手（左手持魔杖、右手微提裙襬） -->
        <ellipse cx="73" cy="115" rx="9" ry="8" fill="#ffc2d9" stroke="#6a3b47" stroke-width="2.4" />
        <ellipse cx="119" cy="116" rx="9" ry="8" fill="#ffc2d9" stroke="#6a3b47" stroke-width="2.4" />
        <!-- 畫面左側手臂（舉魔杖） -->
        <path d="M 68 120 C 61 124, 57 121, 54 114" fill="none" stroke="#fff0e5" stroke-width="8.5" stroke-linecap="round" />
        <path d="M 68 120 C 61 124, 57 121, 54 114" fill="none" stroke="#6a3b47" stroke-width="2.4" stroke-linecap="round" />
        <circle cx="53" cy="112" r="5.2" fill="#fff0e5" stroke="#6a3b47" stroke-width="2.2" />
        <ellipse cx="64" cy="122" rx="4.5" ry="6" transform="rotate(24 64 122)" fill="#ffffff" stroke="#6a3b47" stroke-width="2" />
        <!-- 畫面右側手臂（輕提裙襬） -->
        <path d="M 124 121 C 130 128, 134 134, 137 140" fill="none" stroke="#fff0e5" stroke-width="8.5" stroke-linecap="round" />
        <path d="M 124 121 C 130 128, 134 134, 137 140" fill="none" stroke="#6a3b47" stroke-width="2.4" stroke-linecap="round" />
        <circle cx="138" cy="142" r="5" fill="#fff0e5" stroke="#6a3b47" stroke-width="2.2" />
        <ellipse cx="128" cy="126" rx="5.8" ry="4" transform="rotate(-32 128 126)" fill="#ffffff" stroke="#6a3b47" stroke-width="2" />

        <!-- 臉部與五官 -->
        <ellipse cx="96" cy="79" rx="34" ry="29" fill="#fff0e5" stroke="#6a3b47" stroke-width="2.8" />
        <!-- 柔嫩瀏海 -->
        <path d="M 62 76 C 62 46, 130 46, 130 76
          C 122 65, 114 64, 110 74 C 106 60, 99 58, 95 72
          C 90 58, 82 62, 78 74 C 72 64, 66 66, 62 76 Z"
          fill="url(#${gid}_hair)" stroke="#6a3b47" stroke-width="2.6" stroke-linejoin="round" />
        <!-- 側邊粉色蝴蝶結髮飾 -->
        <path d="M 134 74 L 146 82 L 138 89 Z M 134 74 L 143 68 L 146 77 Z" fill="#f9a8c9" stroke="#6a3b47" stroke-width="1.8" stroke-linejoin="round" />
        <polygon points="134,69 135.6,72.4 139.2,72.8 136.5,75.2 137.2,78.8 134,77 130.8,78.8 131.5,75.2 128.8,72.8 132.4,72.4"
          fill="url(#${gid}_gold)" stroke="#6a3b47" stroke-width="1.3" stroke-linejoin="round" />
        <!-- 大眼睛、腮紅與甜笑 -->
        <ellipse cx="81" cy="83" rx="5.8" ry="7" fill="#2b1a22" />
        <circle cx="79" cy="80.2" r="2.2" fill="#ffffff" />
        <circle cx="83" cy="86" r="1.1" fill="#ffffff" opacity="0.8" />
        <ellipse cx="111" cy="84" rx="5.8" ry="7" fill="#2b1a22" />
        <circle cx="109" cy="81.2" r="2.2" fill="#ffffff" />
        <circle cx="113" cy="87" r="1.1" fill="#ffffff" opacity="0.8" />
        <ellipse cx="72" cy="91" rx="6" ry="3.2" fill="#f9a8c9" opacity="0.65" />
        <ellipse cx="120" cy="92" rx="6" ry="3.2" fill="#f9a8c9" opacity="0.65" />
        <path d="M 90 93 Q 96 102 102 93 Z" fill="#f48fb1" stroke="#6a3b47" stroke-width="2" stroke-linejoin="round" />

        <!-- 歪斜紫色魔法尖帽、金色皇冠與垂墜小星星 -->
        <g transform="translate(115, 39) rotate(16)">
          <!-- 帽簷 -->
          <ellipse cx="0" cy="14" rx="33" ry="9" fill="url(#${gid}_hat)" stroke="#6a3b47" stroke-width="2.6" />
          <!-- 尖帽主體與微彎帽尖 -->
          <path d="M -21 12 C -18 -8, -4 -22, 12 -22 C 22 -22, 27 -13, 30 -4 C 24 -7, 18 -6, 17 12 Z"
            fill="url(#${gid}_hat)" stroke="#6a3b47" stroke-width="2.6" stroke-linejoin="round" />
          <!-- 帽尖垂墜小金星 -->
          <polygon points="32,-5 34,-0.8 38.6,-0.3 35.2,2.6 36.1,7.2 32,4.9 27.9,7.2 28.8,2.6 25.4,-0.3 30,-0.8"
            fill="url(#${gid}_gold)" stroke="#6a3b47" stroke-width="1.6" stroke-linejoin="round" />
          <!-- 帽前金色三尖皇冠＋粉紅愛心寶石 -->
          <path d="M -14 11 L -15 -5 L -6 3 L 0 -9 L 6 3 L 15 -5 L 14 11 Q 0 14 -14 11 Z"
            fill="url(#${gid}_gold)" stroke="#6a3b47" stroke-width="2.2" stroke-linejoin="round" />
          <path d="M 0 8 C 0 8 -5 4.6 -5 2 C -5 0.4 -3.6 -0.6 -2.2 -0.6 C -1 -0.6 -0.3 0.1 0 0.8 C 0.3 0.1 1 -0.6 2.2 -0.6 C 3.6 -0.6 5 0.4 5 2 C 5 4.6 0 8 0 8 Z"
            fill="#f472b6" stroke="#6a3b47" stroke-width="1.2" />
          <!-- 帽簷右側紫蝴蝶結與小星 -->
          <path d="M 16 12 L 8 7 L 9 17 Z M 16 12 L 24 7 L 23 17 Z" fill="#d8b4fe" stroke="#6a3b47" stroke-width="1.8" stroke-linejoin="round" />
          <circle cx="16" cy="12" r="2.6" fill="#fde047" stroke="#6a3b47" stroke-width="1.3" />
        </g>

        <!-- 左側星星魔法棒與垂掛雙絲帶 -->
        <g>
          <path d="M 59 132 L 42 84" stroke="#c084fc" stroke-width="5.5" stroke-linecap="round" />
          <path d="M 59 132 L 42 84" stroke="#6a3b47" stroke-width="2.2" stroke-linecap="round" />
          <circle cx="60" cy="134" r="3.4" fill="url(#${gid}_gold)" stroke="#6a3b47" stroke-width="1.8" />
          <!-- 絲帶與小金星 -->
          <path d="M 44 90 C 34 102, 31 114, 29 124" fill="none" stroke="#c084fc" stroke-width="3.6" stroke-linecap="round" />
          <path d="M 45 90 C 40 105, 39 118, 40 128" fill="none" stroke="#d8b4fe" stroke-width="3.4" stroke-linecap="round" />
          <polygon points="29,122 30.6,125.4 34.2,125.8 31.5,128.2 32.2,131.6 29,129.8 25.8,131.6 26.5,128.2 23.8,125.8 27.4,125.4"
            fill="url(#${gid}_gold)" stroke="#6a3b47" stroke-width="1.3" stroke-linejoin="round" />
          <polygon points="40,126 41.6,129.4 45.2,129.8 42.5,132.2 43.2,135.6 40,133.8 36.8,135.6 37.5,132.2 34.8,129.8 38.4,129.4"
            fill="url(#${gid}_gold)" stroke="#6a3b47" stroke-width="1.3" stroke-linejoin="round" />
          <!-- 魔杖頂端蝴蝶結 -->
          <path d="M 44 88 L 35 84 L 37 93 Z M 44 88 L 53 84 L 51 93 Z" fill="#c084fc" stroke="#6a3b47" stroke-width="1.8" stroke-linejoin="round" />
          <!-- 魔杖金色大五芒星＋粉紅內星 -->
          <polygon points="37,54 42.8,67 56.8,68.2 46,77.2 49.4,91 37,83.4 24.6,91 28,77.2 17.2,68.2 31.2,67"
            fill="url(#${gid}_gold)" stroke="#6a3b47" stroke-width="2.6" stroke-linejoin="round" />
          <polygon points="37,63 39.8,69.2 46.5,69.8 41.4,74.1 43,80.6 37,77 31,80.6 32.6,74.1 27.5,69.8 34.2,69.2"
            fill="#f472b6" stroke="#6a3b47" stroke-width="1.5" stroke-linejoin="round" />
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

    let hasSpunThisTop = false;
    let spinTimer = null;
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

    const triggerSpinOnce = (svgEl) => {
      if (!svgEl) return;
      svgEl.classList.remove("is-spinning");
      void svgEl.offsetWidth;
      svgEl.classList.add("is-spinning");
      clearTimeout(spinTimer);
      spinTimer = setTimeout(() => {
        svgEl.classList.remove("is-spinning");
      }, 980);
    };

    const evaluatePosition = () => {
      rafId = 0;
      const ctx = getScrollAndAddBtn();
      if (!ctx) {
        hasSpunThisTop = false;
        const oldHost = document.getElementById("pr-bottom-princess-host");
        if (oldHost) oldHost.remove();
        return;
      }

      const { scrollEl, addBtn } = ctx;
      const scrollRect = scrollEl.getBoundingClientRect();
      const btnRect = addBtn.getBoundingClientRect();
      const inHorizontalView = btnRect.width > 0 && btnRect.right > 0 && btnRect.left < window.innerWidth;
      if (!inHorizontalView) {
        hasSpunThisTop = false;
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

      if (isAtTop && blankH >= 96) {
        if (!hasSpunThisTop) {
          hasSpunThisTop = true;
          triggerSpinOnce(host.querySelector(".pr-bottom-princess-svg"));
        }
      } else {
        hasSpunThisTop = false;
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
      clearTimeout(spinTimer);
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
