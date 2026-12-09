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
  let unicornHostEl = null;
  let unicornPeekTimer = 0;
  let unicornHideTimer = 0;
  let unicornLastZone = -1;
  let settingsBlinkTimer = 0;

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
      #${THEME_ID}-bg-layer.has-video-bg.hide-svg-scene .ru-svg-scene,
      #${THEME_ID}-bg-layer.has-video-bg.hide-svg-scene .ru-cloud-stage {
        opacity: 0;
        transition: opacity 0.55s ease;
      }
      #${THEME_ID}-bg-layer .ru-cloud-stage {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        width: 100%;
        height: clamp(235px, 34vh, 360px);
        pointer-events: none;
        overflow: visible;
      }
      #${THEME_ID}-bg-layer .ru-cloud-back,
      #${THEME_ID}-bg-layer .ru-cloud-front {
        position: absolute;
        left: -4%;
        width: 108%;
        bottom: -26px;
        height: 100%;
        display: block;
      }
      #${THEME_ID}-bg-layer .ru-cloud-back {
        z-index: 1;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-stage {
        position: absolute;
        inset: 0;
        z-index: 2;
        pointer-events: none;
        overflow: visible;
      }
      #${THEME_ID}-bg-layer .ru-cloud-front {
        z-index: 3;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor {
        position: absolute;
        left: 50%;
        bottom: 24%;
        width: clamp(162px, 42vw, 224px);
        aspect-ratio: 260 / 220;
        transform: translate3d(-50%, 118%, 0) scale(0.9);
        opacity: 0;
        transition:
          transform 0.92s cubic-bezier(0.22, 1, 0.36, 1),
          opacity 0.42s ease;
        will-change: transform, opacity;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-head {
        transform: translate3d(-50%, 6%, 0) scale(1);
        opacity: 1;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-wings {
        transform: translate3d(-50%, 38%, 0) scale(1);
        opacity: 1;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-flip {
        width: 100%;
        height: 100%;
        transform: scaleX(var(--ru-uni-flip, 1));
      }
      #${THEME_ID}-bg-layer .ru-unicorn-bob {
        width: 100%;
        height: 100%;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-head .ru-unicorn-bob {
        animation: ruUnicornPeekBob 2.6s ease-in-out infinite;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-wings .ru-unicorn-bob {
        animation: ruUnicornWingsBob 1.35s ease-in-out infinite;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-svg {
        width: 100%;
        height: 100%;
        overflow: visible;
        filter: drop-shadow(0 6px 14px rgba(154, 110, 214, 0.22));
      }
      #${THEME_ID}-bg-layer .ru-uni-head {
        transition: transform 0.35s ease, opacity 0.28s ease;
      }
      #${THEME_ID}-bg-layer .ru-uni-wings-group {
        transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-wings .ru-uni-head {
        transform: translateY(96px);
        opacity: 0;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-wings .ru-uni-wings-group {
        transform: translateY(-34px) scale(1.1);
        transform-box: fill-box;
        transform-origin: center bottom;
      }
      #${THEME_ID}-bg-layer .ru-uni-wing-l {
        transform-box: fill-box;
        transform-origin: 92% 74%;
      }
      #${THEME_ID}-bg-layer .ru-uni-wing-r {
        transform-box: fill-box;
        transform-origin: 8% 74%;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-head .ru-uni-wing-l {
        animation: ruWingGentleL 1.9s ease-in-out infinite;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-head .ru-uni-wing-r {
        animation: ruWingGentleR 1.9s ease-in-out infinite;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-wings .ru-uni-wing-l {
        animation: ruWingFlapL 0.62s ease-in-out infinite;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-wings .ru-uni-wing-r {
        animation: ruWingFlapR 0.62s ease-in-out infinite;
      }
      #${THEME_ID}-bg-layer .ru-uni-eyes-closed {
        opacity: 0;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-head .ru-uni-eyes-open {
        animation: ruUnicornAutoBlinkOpen 3.2s ease-in-out infinite;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-head .ru-uni-eyes-closed {
        animation: ruUnicornAutoBlinkClosed 3.2s ease-in-out infinite;
      }
      #${THEME_ID}-bg-layer .ru-cloud-drift-a {
        animation: ruCloudDriftA 22s ease-in-out infinite alternate;
      }
      #${THEME_ID}-bg-layer .ru-cloud-drift-b {
        animation: ruCloudDriftB 26s ease-in-out infinite alternate;
      }
      #${THEME_ID}-bg-layer .ru-cloud-drift-c {
        animation: ruCloudDriftC 32s ease-in-out infinite alternate;
      }
      #${THEME_ID}-bg-layer .ru-star-float {
        animation: ruTwinkleFloat 4.6s ease-in-out infinite;
        transform-box: fill-box;
        transform-origin: center;
      }
      #${THEME_ID}-bg-layer .ru-star-float.d2 { animation-delay: -1.4s; animation-duration: 5.4s; }
      #${THEME_ID}-bg-layer .ru-star-float.d3 { animation-delay: -2.8s; animation-duration: 4.1s; }
      #${THEME_ID}-bg-layer .ru-star-float.d4 { animation-delay: -3.5s; animation-duration: 6.1s; }

      /* 自訂設定按鈕圖示：彩虹獨角獸頭 */
      html[data-theme="${THEME_ID}"] #btn-open-settings {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 2px;
        overflow: visible;
      }
      html[data-theme="${THEME_ID}"] #btn-open-settings > svg:not(.ru-settings-svg) {
        display: none;
      }
      html[data-theme="${THEME_ID}"] #btn-open-settings .ru-settings-svg {
        display: block;
        width: 100%;
        height: 100%;
        filter: drop-shadow(0 2px 5px rgba(164, 114, 224, 0.28));
        transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
      }
      html[data-theme="${THEME_ID}"] #btn-open-settings:hover .ru-settings-svg {
        transform: rotate(-5deg) scale(1.06);
      }
      html[data-theme="${THEME_ID}"] #btn-open-settings .ru-btn-eye-closed {
        opacity: 0;
      }
      html[data-theme="${THEME_ID}"] #btn-open-settings.is-blinking .ru-btn-eye-open {
        animation: ruBtnEyeOpenBlink 0.34s ease-in-out forwards;
      }
      html[data-theme="${THEME_ID}"] #btn-open-settings.is-blinking .ru-btn-eye-closed {
        animation: ruBtnEyeClosedBlink 0.34s ease-in-out forwards;
      }
      html[data-theme="${THEME_ID}"] #btn-open-settings.is-blinking .ru-settings-svg {
        animation: ruBtnHeadNod 0.34s ease-in-out;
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
      body.midnight-lock #${THEME_ID}-bg-layer .ru-cloud-drift-c,
      body.midnight-lock #${THEME_ID}-bg-layer .ru-star-float,
      body.midnight-lock #${THEME_ID}-bg-layer .ru-unicorn-bob,
      body.midnight-lock #${THEME_ID}-bg-layer .ru-uni-wing-l,
      body.midnight-lock #${THEME_ID}-bg-layer .ru-uni-wing-r,
      body.midnight-lock #${THEME_ID}-bg-layer .ru-uni-eyes-open,
      body.midnight-lock #${THEME_ID}-bg-layer .ru-uni-eyes-closed,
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
      @keyframes ruCloudDriftC {
        0% { transform: translateX(-12px); }
        100% { transform: translateX(14px); }
      }
      @keyframes ruTwinkleFloat {
        0%, 100% { opacity: 0.35; transform: translateY(0px) scale(0.86); }
        50% { opacity: 0.95; transform: translateY(-7px) scale(1.12); }
      }
      @keyframes ruCornerTwinkle {
        0%, 100% { opacity: 0.72; transform: scale(0.92); }
        50% { opacity: 1; transform: scale(1.16); }
      }
      @keyframes ruUnicornPeekBob {
        0%, 100% { transform: translateY(0px) rotate(-1.5deg); }
        50% { transform: translateY(-7px) rotate(2deg); }
      }
      @keyframes ruUnicornWingsBob {
        0%, 100% { transform: translateY(2px); }
        50% { transform: translateY(-6px); }
      }
      @keyframes ruWingGentleL {
        0%, 100% { transform: rotate(-4deg); }
        50% { transform: rotate(10deg); }
      }
      @keyframes ruWingGentleR {
        0%, 100% { transform: rotate(4deg); }
        50% { transform: rotate(-10deg); }
      }
      @keyframes ruWingFlapL {
        0%, 100% { transform: rotate(-18deg); }
        48% { transform: rotate(26deg); }
      }
      @keyframes ruWingFlapR {
        0%, 100% { transform: rotate(18deg); }
        48% { transform: rotate(-26deg); }
      }
      @keyframes ruUnicornAutoBlinkOpen {
        0%, 42%, 52%, 100% { opacity: 1; }
        45%, 49% { opacity: 0; }
      }
      @keyframes ruUnicornAutoBlinkClosed {
        0%, 42%, 52%, 100% { opacity: 0; }
        45%, 49% { opacity: 1; }
      }
      @keyframes ruBtnEyeOpenBlink {
        0%, 100% { opacity: 1; }
        22%, 68% { opacity: 0; }
      }
      @keyframes ruBtnEyeClosedBlink {
        0%, 100% { opacity: 0; }
        22%, 68% { opacity: 1; }
      }
      @keyframes ruBtnHeadNod {
        0%, 100% { transform: scale(1) translateY(0px); }
        42% { transform: scale(0.95, 0.93) translateY(1.2px); }
      }

      @media (prefers-reduced-motion: reduce) {
        #${THEME_ID}-bg-layer .ru-cloud-drift-a,
        #${THEME_ID}-bg-layer .ru-cloud-drift-b,
        #${THEME_ID}-bg-layer .ru-cloud-drift-c,
        #${THEME_ID}-bg-layer .ru-star-float,
        #${THEME_ID}-bg-layer .ru-unicorn-bob,
        #${THEME_ID}-bg-layer .ru-uni-wing-l,
        #${THEME_ID}-bg-layer .ru-uni-wing-r,
        #${THEME_ID}-bg-layer .ru-uni-eyes-open,
        #${THEME_ID}-bg-layer .ru-uni-eyes-closed,
        html[data-theme="${THEME_ID}"] .ru-corner-twinkle {
          animation: none !important;
        }
        #${THEME_ID}-bg-layer .ru-unicorn-actor {
          display: none !important;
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

    // 柔和多層雲海（延伸補滿至底部外緣）
    drawFluffyCloud(ctx, width * 0.14, height * 0.14, width / 560, 0.58);
    drawFluffyCloud(ctx, width * 0.86, height * 0.18, width / 620, 0.52);
    drawFluffyCloud(ctx, width * 0.12, height * 0.84, width / 400, 0.56);
    drawFluffyCloud(ctx, width * 0.48, height * 0.86, width / 360, 0.54);
    drawFluffyCloud(ctx, width * 0.86, height * 0.83, width / 390, 0.56);
    drawFluffyCloud(ctx, width * 0.24, height * 0.92, width / 360, 0.76);
    drawFluffyCloud(ctx, width * 0.64, height * 0.93, width / 340, 0.78);
    drawFluffyCloud(ctx, width * 0.96, height * 0.91, width / 380, 0.74);
    drawFluffyCloud(ctx, width * 0.06, height * 0.99, width / 320, 0.92);
    drawFluffyCloud(ctx, width * 0.42, height * 1.0, width / 300, 0.95);
    drawFluffyCloud(ctx, width * 0.78, height * 0.99, width / 310, 0.94);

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
        <!-- 上層飄浮粉彩雲 -->
        <g class="ru-cloud-drift-a" fill="url(#ru_bg_cloud)">
          <circle cx="150" cy="240" r="68"/><circle cx="220" cy="220" r="84"/><circle cx="305" cy="242" r="64"/>
          <circle cx="940" cy="360" r="62"/><circle cx="1015" cy="340" r="78"/><circle cx="1095" cy="365" r="58"/>
        </g>
      </svg>
      <!-- 底部多層疊加雲海 + 雲後躲藏的長翅膀彩虹獨角獸 -->
      <div class="ru-cloud-stage">
        <!-- 後排蓬鬆雲層（位於獨角獸後方） -->
        <svg class="ru-cloud-back" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice">
          <defs>
            <linearGradient id="ru_cb_far" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0.92"/>
              <stop offset="65%" stop-color="#f7ebff" stop-opacity="0.88"/>
              <stop offset="100%" stop-color="#eadbff" stop-opacity="0.86"/>
            </linearGradient>
            <linearGradient id="ru_cb_mid" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#fff8fd" stop-opacity="0.95"/>
              <stop offset="62%" stop-color="#ffe7f6" stop-opacity="0.92"/>
              <stop offset="100%" stop-color="#e5d9ff" stop-opacity="0.92"/>
            </linearGradient>
          </defs>
          <g class="ru-cloud-drift-a">
            <path d="M-120 460 L-120 225 C-75 180 10 175 58 215 C95 140 205 135 256 200 C305 150 400 152 442 208 C495 138 615 135 668 205 C718 152 818 155 862 212 C915 138 1035 138 1090 208 C1148 165 1245 175 1320 225 L1320 460 Z" fill="url(#ru_cb_far)"/>
          </g>
          <g class="ru-cloud-drift-b">
            <path d="M-120 460 L-120 265 C-62 212 35 210 92 252 C145 182 260 180 318 245 C375 195 478 196 528 250 C592 182 708 184 762 248 C822 195 928 196 980 250 C1045 188 1158 192 1218 248 C1258 220 1295 224 1320 245 L1320 460 Z" fill="url(#ru_cb_mid)" stroke="#e5ccf8" stroke-width="2.5" stroke-linejoin="round"/>
          </g>
        </svg>

        <!-- 躲在雲層之間的彩虹獨角獸 -->
        <div class="ru-unicorn-stage">
          <div class="ru-unicorn-actor">
            <div class="ru-unicorn-flip">
              <div class="ru-unicorn-bob">
                <svg class="ru-unicorn-svg" viewBox="0 0 260 220" aria-hidden="true">
                  <defs>
                    <linearGradient id="ru_uni_horn" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stop-color="#fff8c4"/>
                      <stop offset="52%" stop-color="#f8c54c"/>
                      <stop offset="100%" stop-color="#d98723"/>
                    </linearGradient>
                    <linearGradient id="ru_uni_mane_top" x1="0" y1="0" x2="1" y2="0.6">
                      <stop offset="0%" stop-color="#c39bff"/>
                      <stop offset="48%" stop-color="#ff99d1"/>
                      <stop offset="82%" stop-color="#ffe08c"/>
                      <stop offset="100%" stop-color="#9cf0d8"/>
                    </linearGradient>
                    <linearGradient id="ru_uni_mane_side" x1="0" y1="0" x2="0.2" y2="1">
                      <stop offset="0%" stop-color="#ff99cf"/>
                      <stop offset="28%" stop-color="#ffdf88"/>
                      <stop offset="55%" stop-color="#98f1d9"/>
                      <stop offset="80%" stop-color="#85d7ff"/>
                      <stop offset="100%" stop-color="#bc9eff"/>
                    </linearGradient>
                    <linearGradient id="ru_uni_wing_l" x1="1" y1="0.7" x2="0" y2="0.1">
                      <stop offset="0%" stop-color="#ffffff"/>
                      <stop offset="36%" stop-color="#ffe7f5"/>
                      <stop offset="62%" stop-color="#fff3c7"/>
                      <stop offset="82%" stop-color="#cbf7ea"/>
                      <stop offset="100%" stop-color="#d2c3ff"/>
                    </linearGradient>
                    <linearGradient id="ru_uni_wing_r" x1="0" y1="0.7" x2="1" y2="0.1">
                      <stop offset="0%" stop-color="#ffffff"/>
                      <stop offset="36%" stop-color="#ffe7f5"/>
                      <stop offset="62%" stop-color="#fff3c7"/>
                      <stop offset="82%" stop-color="#c4ebff"/>
                      <stop offset="100%" stop-color="#d7c2ff"/>
                    </linearGradient>
                    <linearGradient id="ru_uni_body" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="#ffffff"/>
                      <stop offset="80%" stop-color="#fdf6ff"/>
                      <stop offset="100%" stop-color="#f1e4fc"/>
                    </linearGradient>
                    <linearGradient id="ru_uni_muzzle" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="#fff4fa"/>
                      <stop offset="100%" stop-color="#ffd9eb"/>
                    </linearGradient>
                  </defs>

                  <!-- 背上的粉彩羽毛翅膀（單獨露翅膀時可明顯上下拍動） -->
                  <g class="ru-uni-wings-group">
                    <g class="ru-uni-wing-l">
                      <path d="M108 158 C88 122 52 90 18 96 C26 112 36 119 46 122 C28 122 20 132 25 142 C35 146 47 146 56 144 C42 150 38 162 48 168 C64 171 84 166 106 168 Z" fill="url(#ru_uni_wing_l)" stroke="#7c5b82" stroke-width="3" stroke-linejoin="round"/>
                      <path d="M98 156 C82 132 58 114 38 116 C48 126 58 131 68 133 C54 136 50 144 58 150 C70 153 84 154 96 158" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity="0.88"/>
                    </g>
                    <g class="ru-uni-wing-r">
                      <path d="M152 158 C172 122 208 90 242 96 C234 112 224 119 214 122 C232 122 240 132 235 142 C225 146 213 146 204 144 C218 150 222 162 212 168 C196 171 176 166 154 168 Z" fill="url(#ru_uni_wing_r)" stroke="#7c5b82" stroke-width="3" stroke-linejoin="round"/>
                      <path d="M162 156 C178 132 202 114 222 116 C212 126 202 131 192 133 C206 136 210 144 202 150 C190 153 176 154 164 158" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity="0.88"/>
                    </g>
                  </g>

                  <!-- 頭部與頸部（露頭偷看模式顯示，只露翅膀模式自動藏入雲後） -->
                  <g class="ru-uni-head">
                    <!-- 垂落側邊彩虹鬃毛 -->
                    <path d="M154 68 C184 70 206 95 201 128 C197 154 206 174 190 192 C175 186 168 172 166 156 C164 138 154 114 150 86 Z" fill="url(#ru_uni_mane_side)" stroke="#744f72" stroke-width="3.2" stroke-linejoin="round"/>
                    <path d="M174 88 C188 102 188 124 182 146 C178 158 182 168 176 176" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" opacity="0.72"/>

                    <!-- 小頸部與上身 -->
                    <path d="M90 142 C88 168 86 196 90 216 L172 216 C176 194 172 166 168 142 Z" fill="url(#ru_uni_body)" stroke="#6d4868" stroke-width="3.4" stroke-linejoin="round"/>

                    <!-- 左耳與右耳 -->
                    <path d="M84 88 C74 68 78 48 94 52 C104 55 110 66 112 78 Z" fill="#ffffff" stroke="#6d4868" stroke-width="3.2" stroke-linejoin="round"/>
                    <path d="M87 82 C82 70 85 59 93 61 C99 63 103 70 104 77 Z" fill="#ffb8dc"/>
                    <path d="M174 88 C184 68 180 48 164 52 C154 55 148 66 146 78 Z" fill="#ffffff" stroke="#6d4868" stroke-width="3.2" stroke-linejoin="round"/>
                    <path d="M171 82 C176 70 173 59 165 61 C159 63 155 70 154 77 Z" fill="#ffb8dc"/>

                    <!-- 金色螺旋獨角 -->
                    <g transform="rotate(-7 128 56)">
                      <path d="M128 10 L143 66 C135 70 121 70 113 66 Z" fill="url(#ru_uni_horn)" stroke="#784d27" stroke-width="3" stroke-linejoin="round"/>
                      <path d="M121 31 L136 27 M117 44 L139 39 M115 56 L141 51" stroke="#8f5b25" stroke-width="2.2" stroke-linecap="round"/>
                      <path d="M126 19 L121 56" stroke="#fffbe0" stroke-width="2.2" stroke-linecap="round" opacity="0.85"/>
                    </g>

                    <!-- 圓潤臉部輪廓 -->
                    <path d="M84 86 C86 64 106 54 130 54 C154 54 174 64 176 86 C182 104 182 128 171 146 C160 163 145 168 128 168 C111 168 95 162 85 145 C75 128 76 103 84 86 Z" fill="url(#ru_uni_body)" stroke="#6d4868" stroke-width="3.5" stroke-linejoin="round"/>

                    <!-- 粉嫩小嘴部微凸 -->
                    <ellipse cx="128" cy="144" rx="34" ry="20" fill="url(#ru_uni_muzzle)" opacity="0.88"/>

                    <!-- 額頭蓬鬆彩虹瀏海 -->
                    <path d="M98 76 C100 56 122 50 142 56 C160 61 174 72 178 88 C164 90 152 86 142 79 C130 88 112 91 96 86 C94 82 95 79 98 76 Z" fill="url(#ru_uni_mane_top)" stroke="#744f72" stroke-width="3" stroke-linejoin="round"/>
                    <path d="M110 66 C126 60 146 64 162 76" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" opacity="0.78"/>

                    <!-- 睜開的大眼睛 -->
                    <g class="ru-uni-eyes-open">
                      <!-- 左眼 -->
                      <path d="M91 106 L86 101 M95 103 L91 97" stroke="#53334b" stroke-width="2.4" stroke-linecap="round"/>
                      <ellipse cx="104" cy="114" rx="10" ry="11.5" fill="#46293d"/>
                      <circle cx="100.5" cy="109.5" r="3.6" fill="#ffffff"/>
                      <circle cx="108" cy="118.5" r="1.8" fill="#ffffff"/>
                      <path d="M99 122 Q104 125 109 122" fill="none" stroke="#c39eff" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>
                      <!-- 右眼 -->
                      <path d="M165 106 L170 101 M161 103 L165 97" stroke="#53334b" stroke-width="2.4" stroke-linecap="round"/>
                      <ellipse cx="152" cy="114" rx="10" ry="11.5" fill="#46293d"/>
                      <circle cx="148.5" cy="109.5" r="3.6" fill="#ffffff"/>
                      <circle cx="156" cy="118.5" r="1.8" fill="#ffffff"/>
                      <path d="M147 122 Q152 125 157 122" fill="none" stroke="#85d7ff" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>
                    </g>

                    <!-- 眨眼時的彎彎笑眼 -->
                    <g class="ru-uni-eyes-closed">
                      <path d="M93 115 Q104 106 115 115" fill="none" stroke="#46293d" stroke-width="3.2" stroke-linecap="round"/>
                      <path d="M91 112 L87 109" stroke="#46293d" stroke-width="2.2" stroke-linecap="round"/>
                      <path d="M141 115 Q152 106 163 115" fill="none" stroke="#46293d" stroke-width="3.2" stroke-linecap="round"/>
                      <path d="M165 112 L169 109" stroke="#46293d" stroke-width="2.2" stroke-linecap="round"/>
                    </g>

                    <!-- 腮紅、小鼻孔與微笑 -->
                    <ellipse cx="89" cy="131" rx="8.5" ry="5" fill="#ff9cc9" opacity="0.7"/>
                    <ellipse cx="167" cy="131" rx="8.5" ry="5" fill="#ff9cc9" opacity="0.7"/>
                    <circle cx="120" cy="139" r="2.2" fill="#6d4868"/>
                    <circle cx="136" cy="139" r="2.2" fill="#6d4868"/>
                    <path d="M123 148 Q128 153 133 148" fill="none" stroke="#7d5374" stroke-width="2.2" stroke-linecap="round"/>

                    <!-- 頭頂星光點綴 -->
                    <path d="M56 64 L59 72 L67 75 L59 78 L56 86 L53 78 L45 75 L53 72 Z" fill="#ffd978"/>
                    <path d="M206 54 L208.5 61 L215.5 63.5 L208.5 66 L206 73 L203.5 66 L196.5 63.5 L203.5 61 Z" fill="#ff9fd5"/>
                  </g>
                </svg>
              </div>
            </div>
          </div>
        </div>

        <!-- 前排多層厚實雲海（位於獨角獸前方，補滿並延伸至螢幕底部外緣） -->
        <svg class="ru-cloud-front" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice">
          <defs>
            <linearGradient id="ru_cf_row1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="56%" stop-color="#fff0fa"/>
              <stop offset="100%" stop-color="#e5d7ff"/>
            </linearGradient>
            <linearGradient id="ru_cf_row2" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="58%" stop-color="#f6f3ff"/>
              <stop offset="100%" stop-color="#dfecff"/>
            </linearGradient>
            <linearGradient id="ru_cf_row3" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="68%" stop-color="#f8f2ff"/>
              <stop offset="100%" stop-color="#e6f2ff"/>
            </linearGradient>
          </defs>
          <!-- 中前層雲排 -->
          <g class="ru-cloud-drift-c">
            <path d="M-120 480 L-120 290 C-68 242 22 240 72 282 C128 218 238 218 292 276 C350 230 448 232 496 284 C558 216 672 216 728 278 C786 232 886 234 938 286 C998 220 1112 222 1170 282 C1222 246 1280 248 1320 278 L1320 480 Z" fill="url(#ru_cf_row1)" stroke="#dfC4f7" stroke-width="2.6" stroke-linejoin="round"/>
          </g>
          <!-- 前層主雲排 -->
          <g class="ru-cloud-drift-b">
            <path d="M-120 480 L-120 330 C-58 278 46 276 106 322 C164 268 278 270 336 322 C398 274 504 276 562 326 C626 266 742 268 802 324 C864 276 968 278 1026 328 C1088 272 1200 274 1260 326 C1286 306 1306 304 1320 314 L1320 480 Z" fill="url(#ru_cf_row2)" stroke="#d3dcf9" stroke-width="2.6" stroke-linejoin="round"/>
          </g>
          <!-- 最底層厚雲排（延伸溢出螢幕底邊） -->
          <g class="ru-cloud-drift-a">
            <path d="M-120 500 L-120 368 C-52 322 52 320 116 362 C182 316 294 316 362 362 C432 320 540 320 608 364 C678 318 790 318 858 362 C928 320 1038 320 1106 364 C1170 324 1262 324 1320 362 L1320 500 Z" fill="url(#ru_cf_row3)" stroke="#e4d0fa" stroke-width="2.4" stroke-linejoin="round"/>
            <rect x="-120" y="396" width="1440" height="120" fill="#eef4ff"/>
          </g>
          <!-- 雲海上的微小星芒 -->
          <g opacity="0.88">
            <path class="ru-star-float d2" d="M220 310 L223 319 L232 322 L223 325 L220 334 L217 325 L208 322 L217 319 Z" fill="#ffd978"/>
            <path class="ru-star-float d4" d="M620 334 L623 343 L632 346 L623 349 L620 358 L617 349 L608 346 L617 343 Z" fill="#ff9fd5"/>
            <path class="ru-star-float d3" d="M960 312 L963 321 L972 324 L963 327 L960 336 L957 327 L948 324 L957 321 Z" fill="#8ad8ff"/>
          </g>
        </svg>
      </div>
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
    unicornHostEl = container.querySelector(".ru-unicorn-actor");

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
  function stopUnicornPeekLoop(hideImmediately = true) {
    if (unicornPeekTimer) {
      clearTimeout(unicornPeekTimer);
      unicornPeekTimer = 0;
    }
    if (unicornHideTimer) {
      clearTimeout(unicornHideTimer);
      unicornHideTimer = 0;
    }
    if (hideImmediately && unicornHostEl) {
      unicornHostEl.classList.remove("is-peek-head", "is-peek-wings");
    }
  }

  function scheduleNextUnicornPeek(delayMs) {
    stopUnicornPeekLoop(false);
    if (!isThemeActive() || document.hidden || isMidnightLocked() || isReducedMotion() || !unicornHostEl) {
      return;
    }

    const wait = typeof delayMs === "number" ? delayMs : 3600 + Math.random() * 4400;
    unicornPeekTimer = window.setTimeout(() => {
      unicornPeekTimer = 0;
      if (!isThemeActive() || document.hidden || isMidnightLocked() || isReducedMotion() || !unicornHostEl) {
        return;
      }

      const zones = [18, 34, 50, 66, 82];
      let zoneIdx = Math.floor(Math.random() * zones.length);
      if (zoneIdx === unicornLastZone) {
        zoneIdx = (zoneIdx + 1 + Math.floor(Math.random() * (zones.length - 1))) % zones.length;
      }
      unicornLastZone = zoneIdx;
      const posX = Math.max(14, Math.min(86, zones[zoneIdx] + (Math.random() * 10 - 5)));

      const modeClass = Math.random() < 0.35 ? "is-peek-wings" : "is-peek-head";
      const facing = Math.random() < 0.5 ? 1 : -1;

      unicornHostEl.classList.remove("is-peek-head", "is-peek-wings");
      unicornHostEl.style.left = `${posX.toFixed(1)}%`;
      unicornHostEl.style.setProperty("--ru-uni-flip", String(facing));
      void unicornHostEl.offsetWidth;
      unicornHostEl.classList.add(modeClass);

      const stayDuration = modeClass === "is-peek-wings"
        ? 3000 + Math.random() * 1500
        : 3400 + Math.random() * 1800;

      unicornHideTimer = window.setTimeout(() => {
        unicornHideTimer = 0;
        if (unicornHostEl) {
          unicornHostEl.classList.remove("is-peek-head", "is-peek-wings");
        }
        scheduleNextUnicornPeek(3200 + Math.random() * 4600);
      }, stayDuration);
    }, wait);
  }

  function syncUnicornPeekState() {
    if (!unicornHostEl) return;
    if (!isThemeActive() || document.hidden || isMidnightLocked() || isReducedMotion()) {
      stopUnicornPeekLoop(true);
      return;
    }
    if (!unicornPeekTimer && !unicornHideTimer) {
      scheduleNextUnicornPeek(1600 + Math.random() * 1400);
    }
  }

  function triggerSettingsUnicornBlink() {
    if (!isThemeActive()) return;
    const btn = document.getElementById("btn-open-settings");
    if (!btn) return;
    btn.classList.remove("is-blinking");
    void btn.offsetWidth;
    btn.classList.add("is-blinking");
    if (settingsBlinkTimer) clearTimeout(settingsBlinkTimer);
    settingsBlinkTimer = window.setTimeout(() => {
      btn.classList.remove("is-blinking");
      settingsBlinkTimer = 0;
    }, 360);
  }

  function injectCustomSettingsIcon() {
    const btn = document.getElementById("btn-open-settings");
    if (!btn) return;

    if (!btn.querySelector(".ru-settings-svg")) {
      const wrap = document.createElement("div");
      wrap.innerHTML = `
        <svg class="ru-settings-svg" viewBox="0 0 64 64" aria-hidden="true">
          <defs>
            <linearGradient id="ru_btn_horn" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#fff7bf"/>
              <stop offset="55%" stop-color="#f7c24a"/>
              <stop offset="100%" stop-color="#d88623"/>
            </linearGradient>
            <linearGradient id="ru_btn_mane" x1="0" y1="0" x2="0.25" y2="1">
              <stop offset="0%" stop-color="#ff99cf"/>
              <stop offset="30%" stop-color="#ffdf87"/>
              <stop offset="58%" stop-color="#98f1d9"/>
              <stop offset="82%" stop-color="#85d7ff"/>
              <stop offset="100%" stop-color="#ba9cff"/>
            </linearGradient>
            <linearGradient id="ru_btn_bangs" x1="0" y1="0" x2="1" y2="0.5">
              <stop offset="0%" stop-color="#c39bff"/>
              <stop offset="55%" stop-color="#ff9ad3"/>
              <stop offset="100%" stop-color="#ffe18d"/>
            </linearGradient>
            <linearGradient id="ru_btn_face" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="78%" stop-color="#fdf5ff"/>
              <stop offset="100%" stop-color="#f2e4fc"/>
            </linearGradient>
          </defs>

          <!-- 飄逸彩虹鬃毛 -->
          <path d="M36 18 C48 18 57 28 55 41 C54 49 56 54 50 58 C44 56 41 51 40 45 C39 38 37 29 34 22 Z" fill="url(#ru_btn_mane)" stroke="#6d4868" stroke-width="2.2" stroke-linejoin="round"/>
          <path d="M44 25 C49 31 50 40 47 49" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity="0.72"/>

          <!-- 頸部與圓潤臉龐（向左微側視角） -->
          <path d="M24 44 C24 50 23 55 24 59 L45 59 C46 53 45 47 43 41 Z" fill="url(#ru_btn_face)" stroke="#6d4868" stroke-width="2.2" stroke-linejoin="round"/>

          <!-- 雙耳 -->
          <path d="M25 22 C22 14 25 10 30 12 C33 14 34 17 34 21 Z" fill="#ffffff" stroke="#6d4868" stroke-width="2.1" stroke-linejoin="round"/>
          <path d="M26.8 20 C25.2 15.8 26.5 13.8 29 14.8 C30.8 15.5 31.5 17.6 31.4 19.6 Z" fill="#ffb8dc"/>
          <path d="M36 22 C41 14 46 13 47 18 C47.5 21 45 24 42 26 Z" fill="#ffffff" stroke="#6d4868" stroke-width="2.1" stroke-linejoin="round"/>
          <path d="M38.2 22 C41.2 17.5 44 17 44.4 19.6 C44.6 21.4 43 23 41 24 Z" fill="#ffb8dc"/>

          <!-- 金色螺旋獨角 -->
          <path d="M13 6 L27 21 C24 23.5 21 24.5 18 24.5 Z" fill="url(#ru_btn_horn)" stroke="#7a4e26" stroke-width="2.1" stroke-linejoin="round"/>
          <path d="M16.5 13.5 L21.5 14.5 M17.5 18.8 L24 19.2" stroke="#8f5b25" stroke-width="1.5" stroke-linecap="round"/>

          <!-- 臉部輪廓 -->
          <path d="M20 24 C23 18 33 17 40 22 C46 27 48 36 44 44 C40 50 33 52 25 51 C17 50 11 46 11 40 C11 35 15 32 18 30 C18 27 19 25.5 20 24 Z" fill="url(#ru_btn_face)" stroke="#6d4868" stroke-width="2.3" stroke-linejoin="round"/>

          <!-- 柔粉鼻口區 -->
          <path d="M12.5 39.5 C12.5 35.5 17.5 33.5 21.5 36.5 C24.5 38.8 24.5 45.5 20.5 48.5 C15.8 48.5 12.5 44.5 12.5 39.5 Z" fill="#ffdfee" opacity="0.72"/>

          <!-- 額頭彩虹瀏海 -->
          <path d="M20 25 C22 19 31 18 39 21 C43 23 46 26 46 30 C41 31 36 29 32 26 C29 29 24 30 19 28 C19 26.8 19.4 25.8 20 25 Z" fill="url(#ru_btn_bangs)" stroke="#6d4868" stroke-width="2" stroke-linejoin="round"/>
          <path d="M25 22.5 C31 20.8 37 22.2 42 26" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity="0.8"/>

          <!-- 睜眼狀態 -->
          <g class="ru-btn-eye-open">
            <path d="M35.5 33 L38.5 30.8 M36.8 35.6 L40 34.4" stroke="#4d2e44" stroke-width="1.6" stroke-linecap="round"/>
            <ellipse cx="30.5" cy="36.2" rx="4.4" ry="5" fill="#46293d"/>
            <circle cx="29" cy="34.2" r="1.7" fill="#ffffff"/>
            <circle cx="32.2" cy="38" r="0.9" fill="#ffffff"/>
          </g>

          <!-- 按下按鈕時的眨眼狀態 -->
          <g class="ru-btn-eye-closed">
            <path d="M25.5 36.5 Q30.5 40.8 35.5 36.2" fill="none" stroke="#46293d" stroke-width="2.3" stroke-linecap="round"/>
            <path d="M35.6 36.6 L38.4 38.2" stroke="#46293d" stroke-width="1.6" stroke-linecap="round"/>
          </g>

          <!-- 腮紅、小鼻孔與甜美微笑 -->
          <ellipse cx="35.5" cy="43.5" rx="3.8" ry="2.2" fill="#ff9cc9" opacity="0.78"/>
          <circle cx="15.8" cy="40.5" r="1.2" fill="#6d4868"/>
          <path d="M15.8 45.2 Q18.5 47.4 21.4 45.5" fill="none" stroke="#7d5374" stroke-width="1.5" stroke-linecap="round"/>

          <!-- 角落小星光 -->
          <path d="M54 9 L55.4 12.6 L59 14 L55.4 15.4 L54 19 L52.6 15.4 L49 14 L52.6 12.6 Z" fill="#ffd86e"/>
        </svg>`;
      const svg = wrap.firstElementChild;
      if (svg) btn.appendChild(svg);
    }

    if (!btn.dataset.ruBlinkBound) {
      btn.dataset.ruBlinkBound = "1";
      let lastBlinkTrigger = 0;
      const onPress = () => {
        const now = Date.now();
        if (now - lastBlinkTrigger < 180) return;
        lastBlinkTrigger = now;
        triggerSettingsUnicornBlink();
      };
      btn.addEventListener("pointerdown", onPress, { passive: true });
      btn.addEventListener("click", onPress);
    }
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
    syncUnicornPeekState();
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
          syncUnicornPeekState();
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
        syncUnicornPeekState();
        if (!document.hidden && isThemeActive()) {
          syncTaskOrbits();
        }
      });

      if (reducedMotionQuery && typeof reducedMotionQuery.addEventListener === "function") {
        reducedMotionQuery.addEventListener("change", () => {
          syncMediaPlayback();
          syncUnicornPeekState();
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
