(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  const THEME_ID = "rainbow-unicorn";

  const BG_MEDIA = {
    enabled: true,
    video: "themes/rainbow-unicorn/bg.mp4",
    poster: "themes/rainbow-unicorn/bg-poster.jpg",
    hideSvgSceneOnVideo: true
  };

  let frameSeq = 0;
  let medalSeq = 0;
  let flashSeq = 0;
  let runtimeInitialized = false;

  let bgLayerEl = null;
  let bgVideoEl = null;
  let bgPosterEl = null;
  let rootAttrObserver = null;
  let bodyClassObserver = null;
  let taskWallObserver = null;
  let taskResizeObserver = null;
  let taskAnimRaf = 0;
  let lastFrameTs = 0;

  const taskOrbits = new Map();
  const reducedMotionQuery =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;

  function escapeHTML(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function isThemeActive() {
    return document.documentElement.getAttribute("data-theme") === THEME_ID;
  }

  function isReducedMotion() {
    return !!(reducedMotionQuery && reducedMotionQuery.matches);
  }

  function isMidnightLocked() {
    return !!(document.body && document.body.classList.contains("midnight-lock"));
  }

  function ensureThemeStyle() {
    let style = document.getElementById(`${THEME_ID}-anim-style`);
    if (!style) {
      style = document.createElement("style");
      style.id = `${THEME_ID}-anim-style`;
      document.head.appendChild(style);
    }
    style.textContent = `
      #${THEME_ID}-bg-layer {
        display: none;
        position: fixed;
        inset: 0;
        z-index: -1;
        pointer-events: none;
        overflow: hidden;
      }
      html[data-theme="${THEME_ID}"] body.main-page-active #${THEME_ID}-bg-layer {
        display: block;
      }
      #${THEME_ID}-bg-layer .ru-svg-scene,
      #${THEME_ID}-bg-layer .theme-bg-poster,
      #${THEME_ID}-bg-layer .theme-bg-video,
      #${THEME_ID}-bg-layer .ru-fx-overlay {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
      }
      #${THEME_ID}-bg-layer .theme-bg-poster {
        object-fit: cover;
        opacity: 0;
        transition: opacity 0.45s ease;
      }
      #${THEME_ID}-bg-layer .theme-bg-poster.is-loaded {
        opacity: 1;
      }
      #${THEME_ID}-bg-layer .theme-bg-video {
        object-fit: cover;
        opacity: 0;
        transition: opacity 0.65s ease;
      }
      #${THEME_ID}-bg-layer.has-video-bg .theme-bg-video {
        opacity: 1;
      }
      #${THEME_ID}-bg-layer.has-video-bg.hide-svg-scene .ru-svg-scene {
        opacity: 0;
        transition: opacity 0.55s ease;
      }
      #${THEME_ID}-bg-layer .ru-cloud-drift-a {
        animation: ruCloudDriftA 22s ease-in-out infinite alternate;
      }
      #${THEME_ID}-bg-layer .ru-cloud-drift-b {
        animation: ruCloudDriftB 28s ease-in-out infinite alternate;
      }
      #${THEME_ID}-bg-layer .ru-star-float {
        animation: ruTwinkleFloat 4.6s ease-in-out infinite;
        transform-box: fill-box;
        transform-origin: center;
      }
      #${THEME_ID}-bg-layer .ru-star-float.d2 { animation-delay: -1.4s; animation-duration: 5.4s; }
      #${THEME_ID}-bg-layer .ru-star-float.d3 { animation-delay: -2.8s; animation-duration: 4.1s; }
      #${THEME_ID}-bg-layer .ru-star-float.d4 { animation-delay: -3.5s; animation-duration: 6.1s; }

      /* 自訂設定按鈕圖示 */
      html[data-theme="${THEME_ID}"] #btn-open-settings {
        background: transparent;
        border-color: transparent;
        box-shadow: none;
      }
      html[data-theme="${THEME_ID}"] #btn-open-settings > svg:not(.ru-settings-svg) {
        display: none;
      }
      html[data-theme="${THEME_ID}"] #btn-open-settings .ru-settings-svg {
        display: block;
        width: 28px;
        height: 28px;
        filter: drop-shadow(0 2px 6px rgba(173, 122, 238, 0.35));
        transition: transform 0.35s ease;
      }
      html[data-theme="${THEME_ID}"] #btn-open-settings:hover .ru-settings-svg {
        transform: rotate(22deg) scale(1.06);
      }
      html:not([data-theme="${THEME_ID}"]) .ru-settings-svg {
        display: none;
      }

      /* 任務卡片繞行流光星點 */
      html[data-theme="${THEME_ID}"] .ru-task-orbit-layer {
        position: absolute;
        inset: -8px;
        pointer-events: none;
        overflow: visible;
        z-index: 2;
      }
      html[data-theme="${THEME_ID}"] .ru-task-sparkle {
        position: absolute;
        left: 0;
        top: 0;
        width: 16px;
        height: 16px;
        margin-left: -8px;
        margin-top: -8px;
        will-change: transform, opacity;
        filter: drop-shadow(0 0 5px rgba(255, 160, 224, 0.85));
      }
      html:not([data-theme="${THEME_ID}"]) .ru-task-orbit-layer {
        display: none;
      }

      /* 畫框角落星點微動畫（僅於歷史檢視啟用，匯出關閉） */
      html[data-theme="${THEME_ID}"] .ru-corner-twinkle {
        animation: ruCornerTwinkle 3.2s ease-in-out infinite;
        transform-box: fill-box;
        transform-origin: center;
      }
      html[data-theme="${THEME_ID}"] .ru-corner-twinkle.alt {
        animation-delay: -1.6s;
      }
      .achievement-export-frame .ru-corner-twinkle,
      body.midnight-lock #${THEME_ID}-bg-layer .ru-cloud-drift-a,
      body.midnight-lock #${THEME_ID}-bg-layer .ru-cloud-drift-b,
      body.midnight-lock #${THEME_ID}-bg-layer .ru-star-float,
      body.midnight-lock .ru-corner-twinkle {
        animation: none !important;
      }

      /* 簡易模式配色一致化 */
      html[data-theme="${THEME_ID}"] .simple-mode-bar,
      html[data-theme="${THEME_ID}"] .simple-goal-card {
        background: linear-gradient(135deg, rgba(255, 255, 255, 0.94) 0%, rgba(255, 244, 252, 0.92) 55%, rgba(240, 249, 255, 0.93) 100%);
        border-color: #e6cbfa;
      }
      html[data-theme="${THEME_ID}"] .simple-stamp-box.is-next {
        border-color: #ff86c8;
        box-shadow: 0 0 0 3px rgba(255, 134, 200, 0.22);
      }

      @keyframes ruCloudDriftA {
        0% { transform: translateX(-14px); }
        100% { transform: translateX(18px); }
      }
      @keyframes ruCloudDriftB {
        0% { transform: translateX(16px); }
        100% { transform: translateX(-16px); }
      }
      @keyframes ruTwinkleFloat {
        0%, 100% { opacity: 0.35; transform: translateY(0px) scale(0.86); }
        50% { opacity: 0.95; transform: translateY(-7px) scale(1.12); }
      }
      @keyframes ruCornerTwinkle {
        0%, 100% { opacity: 0.72; transform: scale(0.92); }
        50% { opacity: 1; transform: scale(1.16); }
      }

      @media (prefers-reduced-motion: reduce) {
        #${THEME_ID}-bg-layer .ru-cloud-drift-a,
        #${THEME_ID}-bg-layer .ru-cloud-drift-b,
        #${THEME_ID}-bg-layer .ru-star-float,
        html[data-theme="${THEME_ID}"] .ru-corner-twinkle {
          animation: none !important;
        }
        html[data-theme="${THEME_ID}"] .ru-task-orbit-layer {
          display: none !important;
        }
      }
    `;
  }

  /* =========================================================
     1. 畫框 HTML
     ========================================================= */

  function getFrameHTML(context = "history") {
    ensureThemeStyle();
    const seq = ++frameSeq;
    const isAnimated = context === "history";
    const twClass = isAnimated ? "ru-corner-twinkle" : "";
    const twAltClass = isAnimated ? "ru-corner-twinkle alt" : "";

    const hRailGrad = `ru_hr_${seq}`;
    const vRailGrad = `ru_vr_${seq}`;
    const hRibbonGrad = `ru_hrib_${seq}`;
    const vRibbonGrad = `ru_vrib_${seq}`;
    const hornGrad = `ru_horn_${seq}`;
    const cloudGrad = `ru_cloud_${seq}`;
    const gemGrad = `ru_gem_${seq}`;
    const arcGrad = `ru_arc_${seq}`;

    return `
      <div class="history-glass-layer" aria-hidden="true"></div>
      <div class="history-wood-frame" aria-hidden="true">
        <!-- 上邊框：珍珠白與粉彩彩虹絲帶 -->
        <svg class="wood-rail-top" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="${hRailGrad}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="48%" stop-color="#fdf0fb"/>
              <stop offset="100%" stop-color="#e5d0fb"/>
            </linearGradient>
            <linearGradient id="${hRibbonGrad}" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#ff99cf"/>
              <stop offset="25%" stop-color="#ffd28a"/>
              <stop offset="50%" stop-color="#98f0d8"/>
              <stop offset="75%" stop-color="#87d8ff"/>
              <stop offset="100%" stop-color="#c3a4ff"/>
            </linearGradient>
          </defs>
          <rect x="0" y="1" width="300" height="16" rx="4" fill="url(#${hRailGrad})" stroke="#d9b8fa" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
          <rect x="0" y="6.2" width="300" height="5.2" fill="url(#${hRibbonGrad})" opacity="0.88"/>
          <line x1="0" y1="3.4" x2="300" y2="3.4" stroke="#ffffff" stroke-width="1.3" opacity="0.9" vector-effect="non-scaling-stroke"/>
          <line x1="0" y1="14.5" x2="300" y2="14.5" stroke="#f5c96b" stroke-width="1" opacity="0.85" vector-effect="non-scaling-stroke"/>
        </svg>

        <!-- 下邊框 -->
        <svg class="wood-rail-bottom" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <rect x="0" y="1" width="300" height="16" rx="4" fill="url(#${hRailGrad})" stroke="#d9b8fa" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
          <rect x="0" y="6.6" width="300" height="5.2" fill="url(#${hRibbonGrad})" opacity="0.88"/>
          <line x1="0" y1="3.5" x2="300" y2="3.5" stroke="#f5c96b" stroke-width="1" opacity="0.85" vector-effect="non-scaling-stroke"/>
          <line x1="0" y1="14.6" x2="300" y2="14.6" stroke="#ffffff" stroke-width="1.2" opacity="0.9" vector-effect="non-scaling-stroke"/>
        </svg>

        <!-- 左邊框 -->
        <svg class="wood-rail-left" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="${vRailGrad}" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="50%" stop-color="#fdf0fb"/>
              <stop offset="100%" stop-color="#e5d0fb"/>
            </linearGradient>
            <linearGradient id="${vRibbonGrad}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ff99cf"/>
              <stop offset="25%" stop-color="#ffd28a"/>
              <stop offset="50%" stop-color="#98f0d8"/>
              <stop offset="75%" stop-color="#87d8ff"/>
              <stop offset="100%" stop-color="#c3a4ff"/>
            </linearGradient>
          </defs>
          <rect x="1" y="0" width="16" height="300" rx="4" fill="url(#${vRailGrad})" stroke="#d9b8fa" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
          <rect x="6.2" y="0" width="5.2" height="300" fill="url(#${vRibbonGrad})" opacity="0.88"/>
          <line x1="3.4" y1="0" x2="3.4" y2="300" stroke="#ffffff" stroke-width="1.3" opacity="0.9" vector-effect="non-scaling-stroke"/>
          <line x1="14.5" y1="0" x2="14.5" y2="300" stroke="#f5c96b" stroke-width="1" opacity="0.85" vector-effect="non-scaling-stroke"/>
        </svg>

        <!-- 右邊框 -->
        <svg class="wood-rail-right" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <rect x="1" y="0" width="16" height="300" rx="4" fill="url(#${vRailGrad})" stroke="#d9b8fa" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
          <rect x="6.6" y="0" width="5.2" height="300" fill="url(#${vRibbonGrad})" opacity="0.88"/>
          <line x1="3.5" y1="0" x2="3.5" y2="300" stroke="#f5c96b" stroke-width="1" opacity="0.85" vector-effect="non-scaling-stroke"/>
          <line x1="14.6" y1="0" x2="14.6" y2="300" stroke="#ffffff" stroke-width="1.2" opacity="0.9" vector-effect="non-scaling-stroke"/>
        </svg>

        <!-- 左上角：蓬鬆雲朵 + 金色螺旋獨角獸角 -->
        <svg class="wood-corner wood-corner-tl" viewBox="0 0 44 44" overflow="visible">
          <defs>
            <linearGradient id="${hornGrad}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#fff4b8"/>
              <stop offset="52%" stop-color="#f7c454"/>
              <stop offset="100%" stop-color="#e5972d"/>
            </linearGradient>
            <linearGradient id="${cloudGrad}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="68%" stop-color="#fff2fc"/>
              <stop offset="100%" stop-color="#e7d6fc"/>
            </linearGradient>
            <linearGradient id="${gemGrad}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#ffb8e1"/>
              <stop offset="50%" stop-color="#c6a3ff"/>
              <stop offset="100%" stop-color="#87dcff"/>
            </linearGradient>
            <linearGradient id="${arcGrad}" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#ff99cf"/>
              <stop offset="35%" stop-color="#ffd585"/>
              <stop offset="70%" stop-color="#8be9d4"/>
              <stop offset="100%" stop-color="#86d7ff"/>
            </linearGradient>
          </defs>
          <!-- 獨角獸角 -->
          <g transform="rotate(-36 16 14)">
            <path d="M16 -7 L22 14 L10 14 Z" fill="url(#${hornGrad})" stroke="#d98a2b" stroke-width="1.2" stroke-linejoin="round"/>
            <path d="M12.5 5.5 L19.8 3.2 M11.5 10.2 L20.8 7.8" stroke="#fff7d6" stroke-width="1.3" stroke-linecap="round"/>
          </g>
          <!-- 雲朵底座 -->
          <path d="M6 27 C1 27 0 19 6 17 C6 10 15 8 19 13 C24 9 33 12 33 19 C39 20 39 28 33 29 L11 29 C8 29 6 28 6 27 Z" fill="url(#${cloudGrad})" stroke="#d5b3f8" stroke-width="1.4" stroke-linejoin="round"/>
          <!-- 星光寶石 -->
          <path class="${twClass}" d="M21 15 L23 20 L28 22 L23 24 L21 29 L19 24 L14 22 L19 20 Z" fill="url(#${gemGrad})" stroke="#ffffff" stroke-width="0.9"/>
          <circle class="${twAltClass}" cx="35" cy="8" r="2.2" fill="#ff9bd4"/>
        </svg>

        <!-- 右上角：鏡像雲朵 + 獨角獸角 -->
        <svg class="wood-corner wood-corner-tr" viewBox="0 0 44 44" overflow="visible">
          <g transform="translate(44 0) scale(-1 1)">
            <g transform="rotate(-36 16 14)">
              <path d="M16 -7 L22 14 L10 14 Z" fill="url(#${hornGrad})" stroke="#d98a2b" stroke-width="1.2" stroke-linejoin="round"/>
              <path d="M12.5 5.5 L19.8 3.2 M11.5 10.2 L20.8 7.8" stroke="#fff7d6" stroke-width="1.3" stroke-linecap="round"/>
            </g>
            <path d="M6 27 C1 27 0 19 6 17 C6 10 15 8 19 13 C24 9 33 12 33 19 C39 20 39 28 33 29 L11 29 C8 29 6 28 6 27 Z" fill="url(#${cloudGrad})" stroke="#d5b3f8" stroke-width="1.4" stroke-linejoin="round"/>
            <path class="${twAltClass}" d="M21 15 L23 20 L28 22 L23 24 L21 29 L19 24 L14 22 L19 20 Z" fill="url(#${gemGrad})" stroke="#ffffff" stroke-width="0.9"/>
            <circle class="${twClass}" cx="35" cy="8" r="2.2" fill="#7fd8ff"/>
          </g>
        </svg>

        <!-- 左下角：小彩虹弧 + 蓬鬆雲朵 -->
        <svg class="wood-corner wood-corner-bl" viewBox="0 0 44 44" overflow="visible">
          <path d="M8 25 A15 15 0 0 1 33 14" fill="none" stroke="url(#${arcGrad})" stroke-width="6.5" stroke-linecap="round"/>
          <path d="M10 26 A12 12 0 0 1 30 17" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity="0.85"/>
          <path d="M4 34 C0 34 0 26 6 25 C7 19 15 18 19 22 C24 19 32 22 31 28 C36 29 36 36 30 37 L9 37 C6 37 4 36 4 34 Z" fill="url(#${cloudGrad})" stroke="#d5b3f8" stroke-width="1.4" stroke-linejoin="round"/>
          <path class="${twClass}" d="M19 24 L20.6 28 L24.6 29.6 L20.6 31.2 L19 35.2 L17.4 31.2 L13.4 29.6 L17.4 28 Z" fill="#ffd269" stroke="#ffffff" stroke-width="0.8"/>
        </svg>

        <!-- 右下角：鏡像小彩虹弧 + 蓬鬆雲朵 -->
        <svg class="wood-corner wood-corner-br" viewBox="0 0 44 44" overflow="visible">
          <g transform="translate(44 0) scale(-1 1)">
            <path d="M8 25 A15 15 0 0 1 33 14" fill="none" stroke="url(#${arcGrad})" stroke-width="6.5" stroke-linecap="round"/>
            <path d="M10 26 A12 12 0 0 1 30 17" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity="0.85"/>
            <path d="M4 34 C0 34 0 26 6 25 C7 19 15 18 19 22 C24 19 32 22 31 28 C36 29 36 36 30 37 L9 37 C6 37 4 36 4 34 Z" fill="url(#${cloudGrad})" stroke="#d5b3f8" stroke-width="1.4" stroke-linejoin="round"/>
            <path class="${twAltClass}" d="M19 24 L20.6 28 L24.6 29.6 L20.6 31.2 L19 35.2 L17.4 31.2 L13.4 29.6 L17.4 28 Z" fill="#ff95ce" stroke="#ffffff" stroke-width="0.8"/>
          </g>
        </svg>
      </div>`;
  }

  /* =========================================================
     2. 獎章 HTML（有章數）
     ========================================================= */

  function getMedalHTML(count) {
    const seq = ++medalSeq;
    const textStr = String(count ?? 0);
    const fontSize = textStr.length >= 3 ? 20 : (textStr.length === 2 ? 25 : 30);

    const ribL = `ru_mrl_${seq}`;
    const ribR = `ru_mrr_${seq}`;
    const ringG = `ru_mring_${seq}`;
    const coreG = `ru_mcore_${seq}`;
    const hornG = `ru_mhorn_${seq}`;

    return `
      <div class="history-medal-badge" aria-label="當日獲得 ${escapeHTML(textStr)} 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <linearGradient id="${ribL}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ff99cf"/>
              <stop offset="55%" stop-color="#ffd585"/>
              <stop offset="100%" stop-color="#9cf0d8"/>
            </linearGradient>
            <linearGradient id="${ribR}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#87d8ff"/>
              <stop offset="55%" stop-color="#b99aff"/>
              <stop offset="100%" stop-color="#ff9ed4"/>
            </linearGradient>
            <linearGradient id="${ringG}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#ff9fd5"/>
              <stop offset="28%" stop-color="#ffe08c"/>
              <stop offset="54%" stop-color="#98f1da"/>
              <stop offset="78%" stop-color="#86d8ff"/>
              <stop offset="100%" stop-color="#c3a4ff"/>
            </linearGradient>
            <radialGradient id="${coreG}" cx="38%" cy="30%" r="72%">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="68%" stop-color="#fff2fc"/>
              <stop offset="100%" stop-color="#ebd8ff"/>
            </radialGradient>
            <linearGradient id="${hornG}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#fff5ba"/>
              <stop offset="55%" stop-color="#f8c24f"/>
              <stop offset="100%" stop-color="#df8c26"/>
            </linearGradient>
          </defs>

          <!-- 彩虹飄帶 -->
          <path d="M28 74 L18 106 L31 99 L39 108 L45 78 Z" fill="url(#${ribL})" stroke="#ffffff" stroke-width="1.4" stroke-linejoin="round"/>
          <path d="M68 74 L78 106 L65 99 L57 108 L51 78 Z" fill="url(#${ribR})" stroke="#ffffff" stroke-width="1.4" stroke-linejoin="round"/>

          <!-- 頂部獨角獸金角與雙耳 -->
          <path d="M35 28 L31 15 L42 23 Z" fill="#ffd2ec" stroke="#d5a6f5" stroke-width="1.4" stroke-linejoin="round"/>
          <path d="M61 28 L65 15 L54 23 Z" fill="#cdeeff" stroke="#b6bdf8" stroke-width="1.4" stroke-linejoin="round"/>
          <path d="M48 4 L54 24 L42 24 Z" fill="url(#${hornG})" stroke="#d98926" stroke-width="1.3" stroke-linejoin="round"/>
          <path d="M44.5 13 L51.8 11.2 M43.4 18.2 L52.6 16.2" stroke="#fff9de" stroke-width="1.3" stroke-linecap="round"/>

          <!-- 獎章主體 -->
          <circle cx="48" cy="56" r="34" fill="url(#${ringG})" stroke="#ffffff" stroke-width="2.5"/>
          <circle cx="48" cy="56" r="27" fill="url(#${coreG})" stroke="#f4c469" stroke-width="1.8"/>
          <circle cx="48" cy="56" r="23.5" fill="none" stroke="#e4c8fa" stroke-width="1" stroke-dasharray="3 3"/>

          <!-- 點綴星光 -->
          <path d="M25 36 L26.5 40 L30.5 41.5 L26.5 43 L25 47 L23.5 43 L19.5 41.5 L23.5 40 Z" fill="#ffffff"/>
          <path d="M72 64 L73.3 67.2 L76.5 68.5 L73.3 69.8 L72 73 L70.7 69.8 L67.5 68.5 L70.7 67.2 Z" fill="#ffe17d"/>

          <!-- 數字 -->
          <text x="48" y="65" text-anchor="middle" font-size="${fontSize}" font-weight="900" fill="#6b3d99" stroke="#ffffff" stroke-width="2.5" paint-order="stroke">${escapeHTML(textStr)}</text>
        </svg>
      </div>`;
  }

  /* =========================================================
     3. 零章獎章 HTML（溫柔雲朵休眠風）
     ========================================================= */

  function getZeroMedalHTML() {
    const seq = ++medalSeq;
    const cloudG = `ru_zcloud_${seq}`;
    const ringG = `ru_zring_${seq}`;

    return `
      <div class="history-medal-badge history-medal-zero" aria-label="當日獲得 0 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <linearGradient id="${ringG}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#ebe0fb"/>
              <stop offset="100%" stop-color="#d4e7fb"/>
            </linearGradient>
            <linearGradient id="${cloudG}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="100%" stop-color="#ece2fa"/>
            </linearGradient>
          </defs>

          <circle cx="48" cy="56" r="32" fill="url(#${ringG})" stroke="#ffffff" stroke-width="2.5"/>
          <circle cx="48" cy="56" r="25.5" fill="#faf6ff" stroke="#d9c6f2" stroke-width="1.5" stroke-dasharray="4 3"/>

          <!-- 迷你彎月 -->
          <path d="M58 34 A8 8 0 1 0 66 44 A6.5 6.5 0 1 1 58 34 Z" fill="#f5d178"/>

          <!-- 休眠小雲朵 -->
          <path d="M28 65 C22 65 21 56 28 54 C29 46 39 44 44 49 C50 45 60 48 60 55 C66 56 66 65 59 65 Z" fill="url(#${cloudG})" stroke="#cfb9eb" stroke-width="1.4" stroke-linejoin="round"/>
          <!-- 瞇瞇眼 -->
          <path d="M36 58 Q39 60.5 42 58 M48 58 Q51 60.5 54 58" fill="none" stroke="#8f73b0" stroke-width="1.6" stroke-linecap="round"/>
          <circle cx="34.5" cy="60.5" r="1.8" fill="#ffb8dc" opacity="0.75"/>
          <circle cx="55.5" cy="60.5" r="1.8" fill="#ffb8dc" opacity="0.75"/>

          <text x="48" y="81" text-anchor="middle" font-size="13" font-weight="800" fill="#8f75ad">0</text>
        </svg>
      </div>`;
  }

  /* =========================================================
     4. 角落閃光 SVG
     ========================================================= */

  function getCornerFlashSVG(idx = 0) {
    const gid = `ru_flash_${idx}_${++flashSeq}`;
    return `
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <defs>
          <radialGradient id="${gid}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="42%" stop-color="#ffd5ef"/>
            <stop offset="76%" stop-color="#9fe0ff" stop-opacity="0.75"/>
            <stop offset="100%" stop-color="#c3a4ff" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="30" cy="30" r="24" fill="url(#${gid})"/>
        <path d="M30 5 L34.2 25.8 L55 30 L34.2 34.2 L30 55 L25.8 34.2 L5 30 L25.8 25.8 Z" fill="#ffffff"/>
        <path d="M30 13 L32.2 27.8 L47 30 L32.2 32.2 L30 47 L27.8 32.2 L13 30 L27.8 27.8 Z" fill="#ff9ed6" opacity="0.65"/>
      </svg>`;
  }

  /* =========================================================
     5. 匯出背景繪製（優先嘗試海報圖，否則繪製粉彩雲海與彩虹）
     ========================================================= */

  function drawStar(ctx, x, y, r, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x + r * 0.18, y - r * 0.18, x + r, y);
    ctx.quadraticCurveTo(x + r * 0.18, y + r * 0.18, x, y + r);
    ctx.quadraticCurveTo(x - r * 0.18, y + r * 0.18, x - r, y);
    ctx.quadraticCurveTo(x - r * 0.18, y - r * 0.18, x, y - r);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawFluffyCloud(ctx, cx, cy, scale, alpha) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(-34, 6, 20, 0, Math.PI * 2);
    ctx.arc(-12, -4, 26, 0, Math.PI * 2);
    ctx.arc(16, -2, 23, 0, Math.PI * 2);
    ctx.arc(36, 8, 18, 0, Math.PI * 2);
    ctx.rect(-34, 6, 70, 20);
    ctx.fill();
    ctx.restore();
  }

  async function drawExportBackground(ctx, width, height, helpers) {
    if (BG_MEDIA.enabled && BG_MEDIA.poster && helpers && typeof helpers.loadImage === "function") {
      try {
        const posterImg = await helpers.loadImage(BG_MEDIA.poster);
        if (posterImg && posterImg.width > 0 && posterImg.height > 0) {
          const imgRatio = posterImg.width / posterImg.height;
          const canvasRatio = width / height;
          let sx = 0;
          let sy = 0;
          let sw = posterImg.width;
          let sh = posterImg.height;
          if (imgRatio > canvasRatio) {
            sw = posterImg.height * canvasRatio;
            sx = (posterImg.width - sw) / 2;
          } else {
            sh = posterImg.width / canvasRatio;
            sy = (posterImg.height - sh) / 2;
          }
          ctx.drawImage(posterImg, sx, sy, sw, sh, 0, 0, width, height);
          return;
        }
      } catch (_) {
        // 海報圖不存在時自動降級至程式繪製背景
      }
    }

    // 粉彩天空漸層
    const skyGrad = ctx.createLinearGradient(0, 0, width * 0.25, height);
    skyGrad.addColorStop(0, "#f5e7ff");
    skyGrad.addColorStop(0.46, "#ffecf8");
    skyGrad.addColorStop(1, "#e2f5ff");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // 柔和彩虹弧
    const bands = ["#ff9fd5", "#ffd58a", "#9cf2da", "#88d9ff", "#c5a7ff"];
    const baseRadius = Math.max(width, height) * 0.62;
    const bandWidth = Math.max(12, Math.min(width, height) * 0.024);
    ctx.save();
    ctx.globalAlpha = 0.26;
    bands.forEach((color, idx) => {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = bandWidth;
      ctx.arc(width * 0.5, height * 0.68, baseRadius - idx * (bandWidth * 0.92), Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    });
    ctx.restore();

    // 柔和雲海
    drawFluffyCloud(ctx, width * 0.14, height * 0.14, width / 560, 0.58);
    drawFluffyCloud(ctx, width * 0.86, height * 0.18, width / 620, 0.52);
    drawFluffyCloud(ctx, width * 0.2, height * 0.9, width / 420, 0.72);
    drawFluffyCloud(ctx, width * 0.55, height * 0.94, width / 380, 0.78);
    drawFluffyCloud(ctx, width * 0.88, height * 0.89, width / 440, 0.7);

    // 閃耀星點
    const stars = [
      [0.12, 0.28, 9, "#ff9ed6", 0.65],
      [0.26, 0.11, 7, "#80d8ff", 0.7],
      [0.76, 0.1, 10, "#ffd274", 0.75],
      [0.9, 0.34, 8, "#bda0ff", 0.65],
      [0.09, 0.64, 8, "#8ae8d2", 0.62],
      [0.91, 0.68, 9, "#ff9ed6", 0.62],
      [0.48, 0.07, 7, "#ffffff", 0.9],
      [0.64, 0.22, 6, "#ffffff", 0.85]
    ];
    stars.forEach(([rx, ry, r, color, alpha]) => {
      drawStar(ctx, width * rx, height * ry, r * (width / 720 + 0.5), color, alpha);
    });
  }

  /* =========================================================
     6. 匯出畫框繪製
     ========================================================= */

  async function drawExportFrame(ctx, rect, helpers) {
    // 1. 內層粉彩玻璃反光
    ctx.save();
    helpers.drawRoundRect(ctx, rect.x + 11, rect.y + 11, rect.width - 22, rect.height - 22, 12);
    ctx.clip();
    const glassGrad = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.width, rect.y + rect.height);
    glassGrad.addColorStop(0, "rgba(255, 255, 255, 0.42)");
    glassGrad.addColorStop(0.28, "rgba(255, 224, 245, 0.14)");
    glassGrad.addColorStop(0.55, "rgba(255, 255, 255, 0)");
    glassGrad.addColorStop(0.8, "rgba(196, 238, 255, 0.15)");
    glassGrad.addColorStop(1, "rgba(255, 255, 255, 0.28)");
    ctx.fillStyle = glassGrad;
    ctx.fillRect(rect.x + 11, rect.y + 11, rect.width - 22, rect.height - 22);
    ctx.restore();

    // 2. 光柵化四條邊框與四個角落裝飾（保留溢出角飾空間）
    const wrap = document.createElement("div");
    wrap.innerHTML = getFrameHTML("achievement");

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

    const scale = helpers.scale || 2;
    const prepared = parts.map((p) => {
      const rawEl = wrap.querySelector(p.sel);
      if (!rawEl) return { ...p, el: null, dx: p.x, dy: p.y, dw: p.w, dh: p.h };
      const vb = (rawEl.getAttribute("viewBox") || "")
        .trim()
        .split(/[\s,]+/)
        .map(Number);
      if (vb.length === 4 && vb.every((n) => !isNaN(n)) && vb[2] > 0 && vb[3] > 0 && (p.bx || p.by)) {
        const clone = rawEl.cloneNode(true);
        const padVx = p.bx * (vb[2] / p.w);
        const padVy = p.by * (vb[3] / p.h);
        clone.setAttribute("viewBox", `${vb[0] - padVx} ${vb[1] - padVy} ${vb[2] + padVx * 2} ${vb[3] + padVy * 2}`);
        return {
          ...p,
          el: clone,
          dx: p.x - p.bx,
          dy: p.y - p.by,
          dw: p.w + p.bx * 2,
          dh: p.h + p.by * 2
        };
      }
      return { ...p, el: rawEl, dx: p.x, dy: p.y, dw: p.w, dh: p.h };
    });

    const imgs = await Promise.all(
      prepared.map((p) => (p.el ? helpers.svgElementToImage(p.el, p.dw * scale, p.dh * scale, scale) : Promise.resolve(null)))
    );
    prepared.forEach((p, idx) => {
      if (imgs[idx]) ctx.drawImage(imgs[idx], p.dx, p.dy, p.dw, p.dh);
    });
  }

  /* =========================================================
     執行期擴充：混合影片背景 + 客製設定圖示 + 任務星光繞行
     ========================================================= */

  function mountBackdropLayer() {
    if (bgLayerEl || !document.body) return;
    const container = document.createElement("div");
    container.id = `${THEME_ID}-bg-layer`;
    container.setAttribute("aria-hidden", "true");
    if (BG_MEDIA.hideSvgSceneOnVideo) {
      container.classList.add("hide-svg-scene");
    }

    container.innerHTML = `
      <svg class="ru-svg-scene" viewBox="0 0 1200 1800" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="ru_bg_sky" x1="0" y1="0" x2="0.2" y2="1">
            <stop offset="0%" stop-color="#f6e9ff"/>
            <stop offset="48%" stop-color="#ffedf8"/>
            <stop offset="100%" stop-color="#e3f6ff"/>
          </linearGradient>
          <linearGradient id="ru_bg_cloud" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.92"/>
            <stop offset="100%" stop-color="#efe3ff" stop-opacity="0.65"/>
          </linearGradient>
        </defs>
        <rect width="1200" height="1800" fill="url(#ru_bg_sky)"/>
        <!-- 柔光彩虹拱門 -->
        <g fill="none" stroke-linecap="round" opacity="0.26">
          <path d="M-120 1280 A760 760 0 0 1 1320 1280" stroke="#ff9bd3" stroke-width="46"/>
          <path d="M-76 1280 A716 716 0 0 1 1276 1280" stroke="#ffd589" stroke-width="44"/>
          <path d="M-34 1280 A674 674 0 0 1 1234 1280" stroke="#9bf2da" stroke-width="44"/>
          <path d="M8 1280 A632 632 0 0 1 1192 1280" stroke="#85d7ff" stroke-width="44"/>
          <path d="M50 1280 A590 590 0 0 1 1150 1280" stroke="#c3a3ff" stroke-width="44"/>
        </g>
        <!-- 飄浮粉彩雲層 -->
        <g class="ru-cloud-drift-a" fill="url(#ru_bg_cloud)">
          <circle cx="150" cy="240" r="68"/><circle cx="220" cy="220" r="84"/><circle cx="305" cy="242" r="64"/>
          <circle cx="940" cy="360" r="62"/><circle cx="1015" cy="340" r="78"/><circle cx="1095" cy="365" r="58"/>
        </g>
        <g class="ru-cloud-drift-b" fill="url(#ru_bg_cloud)">
          <circle cx="120" cy="1580" r="115"/><circle cx="270" cy="1540" r="135"/><circle cx="445" cy="1585" r="120"/>
          <circle cx="670" cy="1610" r="145"/><circle cx="885" cy="1555" r="135"/><circle cx="1080" cy="1585" r="125"/>
        </g>
      </svg>
      <img class="theme-bg-poster" alt="" decoding="async" />
      <video class="theme-bg-video" autoplay muted loop playsinline preload="metadata"></video>
      <svg class="ru-fx-overlay" viewBox="0 0 1200 1800" preserveAspectRatio="xMidYMid slice">
        <g>
          <path class="ru-star-float" d="M180 180 L185 196 L201 201 L185 206 L180 222 L175 206 L159 201 L175 196 Z" fill="#ffffff"/>
          <path class="ru-star-float d2" d="M1020 220 L1024 233 L1037 237 L1024 241 L1020 254 L1016 241 L1003 237 L1016 233 Z" fill="#ffaad9"/>
          <path class="ru-star-float d3" d="M140 820 L144 832 L156 836 L144 840 L140 852 L136 840 L124 836 L136 832 Z" fill="#8ad8ff"/>
          <path class="ru-star-float d4" d="M1065 980 L1070 995 L1085 1000 L1070 1005 L1065 1020 L1060 1005 L1045 1000 L1060 995 Z" fill="#ffd982"/>
          <path class="ru-star-float d2" d="M260 1320 L264 1332 L276 1336 L264 1340 L260 1352 L256 1340 L244 1336 L256 1332 Z" fill="#c7a9ff"/>
          <path class="ru-star-float d3" d="M940 1360 L945 1375 L960 1380 L945 1385 L940 1400 L935 1385 L920 1380 L935 1375 Z" fill="#ffffff"/>
        </g>
      </svg>
    `;

    document.body.prepend(container);
    bgLayerEl = container;
    bgPosterEl = container.querySelector(".theme-bg-poster");
    bgVideoEl = container.querySelector(".theme-bg-video");

    if (bgPosterEl) {
      bgPosterEl.addEventListener("load", () => {
        bgPosterEl.classList.add("is-loaded");
      });
      bgPosterEl.addEventListener("error", () => {
        bgPosterEl.style.display = "none";
      });
    }

    if (bgVideoEl) {
      const revealVideo = () => {
        if (!bgLayerEl) return;
        bgLayerEl.classList.add("has-video-bg");
        syncMediaPlayback();
      };
      bgVideoEl.addEventListener("loadeddata", revealVideo);
      bgVideoEl.addEventListener("canplay", revealVideo);
      bgVideoEl.addEventListener("error", () => {
        if (bgLayerEl) bgLayerEl.classList.remove("has-video-bg");
        if (bgVideoEl) bgVideoEl.style.display = "none";
      });
    }
  }

  function syncMediaPlayback() {
    if (!bgLayerEl) return;
    const active = isThemeActive();

    if (!active) {
      if (bgVideoEl && !bgVideoEl.paused) {
        bgVideoEl.pause();
      }
      if (bgVideoEl && bgVideoEl.getAttribute("src")) {
        bgVideoEl.removeAttribute("src");
        bgVideoEl.load();
      }
      bgLayerEl.classList.remove("has-video-bg");
      return;
    }

    if (BG_MEDIA.enabled) {
      if (bgPosterEl && BG_MEDIA.poster && bgPosterEl.style.display !== "none" && !bgPosterEl.getAttribute("src")) {
        bgPosterEl.setAttribute("src", BG_MEDIA.poster);
      }
      if (bgVideoEl && BG_MEDIA.video && bgVideoEl.style.display !== "none") {
        if (!bgVideoEl.getAttribute("src")) {
          bgVideoEl.setAttribute("src", BG_MEDIA.video);
          bgVideoEl.load();
        }
        if (document.hidden || isMidnightLocked() || isReducedMotion()) {
          bgVideoEl.pause();
        } else {
          bgVideoEl.play().catch(() => {});
        }
      }
    }
  }

  function injectCustomSettingsIcon() {
    const btn = document.getElementById("btn-open-settings");
    if (!btn || btn.querySelector(".ru-settings-svg")) return;

    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <svg class="ru-settings-svg" viewBox="0 0 36 36" aria-hidden="true">
        <defs>
          <linearGradient id="ru_gear_grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#ff8fcf"/>
            <stop offset="50%" stop-color="#b490ff"/>
            <stop offset="100%" stop-color="#76d5ff"/>
          </linearGradient>
          <linearGradient id="ru_gear_horn" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fff4b5"/>
            <stop offset="100%" stop-color="#f2b23d"/>
          </linearGradient>
        </defs>
        <!-- 迷你獨角獸角頂飾 -->
        <path d="M18 1.5 L21 9.5 L15 9.5 Z" fill="url(#ru_gear_horn)" stroke="#d98e2b" stroke-width="0.9" stroke-linejoin="round"/>
        <!-- 星芒齒輪 -->
        <path d="M18 8.5 L20.6 11.4 L24.5 10.6 L24.6 14.5 L28 16.5 L25.8 19.8 L27.3 23.4 L23.5 24.4 L22.2 28.2 L18.5 26.8 L15.4 29.2 L13.4 25.8 L9.5 25.4 L10.2 21.5 L7.2 19 L9.8 16 L8.8 12.2 L12.7 11.8 L14.5 8.5 L18 10 Z" fill="url(#ru_gear_grad)" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round"/>
        <circle cx="18" cy="19" r="4.6" fill="#ffffff"/>
        <path d="M18 15.8 L18.9 18.1 L21.2 19 L18.9 19.9 L18 22.2 L17.1 19.9 L14.8 19 L17.1 18.1 Z" fill="#ff86c8"/>
      </svg>`;
    const svg = wrap.firstElementChild;
    if (svg) btn.appendChild(svg);
  }

  /* 任務卡片繞行流光星點 */
  function createTaskOrbitEntry(item) {
    const layer = document.createElement("div");
    layer.className = "ru-task-orbit-layer";
    layer.setAttribute("aria-hidden", "true");

    const colors = ["#ff92cf", "#80d8ff", "#ffd476", "#ba9bff"];
    const color = colors[Math.floor(Math.random() * colors.length)];
    layer.innerHTML = `
      <svg class="ru-task-sparkle" viewBox="0 0 24 24">
        <path d="M12 2 L14.2 9.8 L22 12 L14.2 14.2 L12 22 L9.8 14.2 L2 12 L9.8 9.8 Z" fill="${color}" stroke="#ffffff" stroke-width="1.2"/>
      </svg>`;

    item.appendChild(layer);
    const sparkle = layer.firstElementChild;
    const rect = item.getBoundingClientRect();

    return {
      item,
      layer,
      sparkle,
      w: Math.max(40, rect.width + 16),
      h: Math.max(40, rect.height + 16),
      progress: Math.random(),
      speed: 0.042 + Math.random() * 0.018
    };
  }

  function clearAllTaskOrbits() {
    taskOrbits.forEach((entry) => {
      if (taskResizeObserver) taskResizeObserver.unobserve(entry.item);
      if (entry.layer && entry.layer.parentNode) entry.layer.parentNode.removeChild(entry.layer);
    });
    taskOrbits.clear();
    if (taskAnimRaf) {
      cancelAnimationFrame(taskAnimRaf);
      taskAnimRaf = 0;
    }
  }

  function syncTaskOrbits() {
    if (!isThemeActive() || isReducedMotion() || isMidnightLocked()) {
      clearAllTaskOrbits();
      return;
    }

    const selector =
      "#task-wall-list > .task-item:not(.past-task):not(.achievement-task):not(.edit-mode-item):not(.dragging):not(.task-pop-out):not(.task-pop-in-prep)";
    const validItems = new Set(document.querySelectorAll(selector));

    // 移除已不再符合條件的任務星點
    for (const [el, entry] of taskOrbits.entries()) {
      if (!validItems.has(el) || !el.isConnected) {
        if (taskResizeObserver) taskResizeObserver.unobserve(el);
        if (entry.layer && entry.layer.parentNode) entry.layer.parentNode.removeChild(entry.layer);
        taskOrbits.delete(el);
      }
    }

    // 為新出現的今日任務加入流光星點
    validItems.forEach((el) => {
      if (!taskOrbits.has(el)) {
        const entry = createTaskOrbitEntry(el);
        taskOrbits.set(el, entry);
        if (taskResizeObserver) taskResizeObserver.observe(el);
      }
    });

    if (taskOrbits.size > 0 && !taskAnimRaf) {
      lastFrameTs = performance.now();
      taskAnimRaf = requestAnimationFrame(stepTaskOrbits);
    } else if (taskOrbits.size === 0 && taskAnimRaf) {
      cancelAnimationFrame(taskAnimRaf);
      taskAnimRaf = 0;
    }
  }

  function pointOnRoundedPerimeter(w, h, t) {
    const perim = 2 * (w + h);
    let d = ((t % 1) + 1) % 1 * perim;
    if (d <= w) return [d, 0];
    d -= w;
    if (d <= h) return [w, d];
    d -= h;
    if (d <= w) return [w - d, h];
    d -= w;
    return [0, h - d];
  }

  function stepTaskOrbits(ts) {
    if (!isThemeActive() || document.hidden || isReducedMotion() || isMidnightLocked() || taskOrbits.size === 0) {
      taskAnimRaf = 0;
      return;
    }

    const dt = Math.min(0.05, Math.max(0, (ts - lastFrameTs) / 1000));
    lastFrameTs = ts;

    taskOrbits.forEach((entry) => {
      entry.progress = (entry.progress + entry.speed * dt) % 1;
      const [x, y] = pointOnRoundedPerimeter(entry.w, entry.h, entry.progress);
      const pulse = 0.85 + 0.25 * Math.sin(ts * 0.005 + entry.progress * 12);
      const rot = (ts * 0.08) % 360;
      entry.sparkle.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${pulse.toFixed(2)})`;
      entry.sparkle.style.opacity = String((0.65 + 0.3 * Math.sin(ts * 0.004 + entry.progress * 18)).toFixed(2));
    });

    taskAnimRaf = requestAnimationFrame(stepTaskOrbits);
  }

  function observeTaskWall() {
    const wall = document.getElementById("task-wall-list");
    if (!wall) return;

    if (!taskResizeObserver && typeof ResizeObserver === "function") {
      taskResizeObserver = new ResizeObserver((entries) => {
        entries.forEach((rec) => {
          const item = rec.target;
          const entry = taskOrbits.get(item);
          if (entry) {
            entry.w = Math.max(40, rec.contentRect.width + 16);
            entry.h = Math.max(40, rec.contentRect.height + 16);
          }
        });
      });
    }

    if (taskWallObserver) taskWallObserver.disconnect();
    taskWallObserver = new MutationObserver(() => {
      syncTaskOrbits();
    });
    taskWallObserver.observe(wall, { childList: true, subtree: false, attributes: true, attributeFilter: ["class"] });
    syncTaskOrbits();
  }

  function refreshRuntimeState() {
    ensureThemeStyle();
    mountBackdropLayer();
    injectCustomSettingsIcon();
    syncMediaPlayback();
    syncTaskOrbits();
  }

  function initRuntime() {
    if (runtimeInitialized) return;
    runtimeInitialized = true;

    const boot = () => {
      refreshRuntimeState();
      observeTaskWall();

      rootAttrObserver = new MutationObserver(() => {
        refreshRuntimeState();
      });
      rootAttrObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"]
      });

      if (document.body) {
        bodyClassObserver = new MutationObserver(() => {
          syncMediaPlayback();
          syncTaskOrbits();
          injectCustomSettingsIcon();
          if (!taskWallObserver && document.getElementById("task-wall-list")) {
            observeTaskWall();
          }
        });
        bodyClassObserver.observe(document.body, {
          attributes: true,
          attributeFilter: ["class"]
        });
      }

      document.addEventListener("visibilitychange", () => {
        syncMediaPlayback();
        if (!document.hidden && isThemeActive()) {
          syncTaskOrbits();
        }
      });

      if (reducedMotionQuery && typeof reducedMotionQuery.addEventListener === "function") {
        reducedMotionQuery.addEventListener("change", () => {
          syncMediaPlayback();
          syncTaskOrbits();
        });
      }
    };

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", boot, { once: true });
    } else {
      boot();
    }
  }

  window.registerBabyStampTheme(THEME_ID, {
    getFrameHTML,
    getMedalHTML,
    getZeroMedalHTML,
    getCornerFlashSVG,
    drawExportBackground,
    drawExportFrame
  });

  initRuntime();
})();
