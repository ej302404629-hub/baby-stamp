(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  const THEME_ID = "starry-mirror";

  // 選用混合背景設定：若日後放入 bg.mp4 / bg-poster.jpg 可無縫支援；未放則自動執行即時水鏡星空引擎
  const BG_MEDIA = {
    enabled: false,
    video: `themes/${THEME_ID}/bg.mp4`,
    poster: `themes/${THEME_ID}/bg-poster.jpg`,
    hideSvgSceneOnVideo: false
  };

  let frameSeq = 0;
  let medalSeq = 0;
  let flashSeq = 0;
  let runtimeInitialized = false;
  let active = false;

  // 運行時資源與水波物理狀態
  let rootLayer = null;
  let bgCanvas = null;
  let bgCtx = null;
  let fgCanvas = null;
  let fgCtx = null;
  let lensContainer = null;

  let simW = 0;
  let simH = 0;
  let bufCurr = null;
  let bufPrev = null;
  let srcPixels = null;
  let outImageData = null;
  let fgRipples = [];
  let ambientTimer = 0;
  let lastPointerMoveTime = 0;
  let lastPointerX = -999;
  let lastPointerY = -999;

  let rafId = 0;
  let resizeTimer = 0;
  let themeObserver = null;
  let bodyObserver = null;
  let taskObserver = null;
  let taskResizeObserver = null;
  let mediaQueryMotion = null;
  let taskMotes = new Map();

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

  function isPaused() {
    if (!active || document.hidden) return true;
    if (document.body && document.body.classList.contains("midnight-lock")) return true;
    if (mediaQueryMotion && mediaQueryMotion.matches) return true;
    return false;
  }

  function ensureThemeStyle() {
    let style = document.getElementById(`${THEME_ID}-anim-style`);
    if (!style) {
      style = document.createElement("style");
      style.id = `${THEME_ID}-anim-style`;
      document.head.appendChild(style);
    }

    style.textContent = `
      /* ===== 固定背景折射層與前景光環層 ===== */
      html[data-theme="${THEME_ID}"] .sm-stage-bg {
        position: fixed;
        inset: 0;
        z-index: -1;
        pointer-events: none;
        overflow: hidden;
      }
      html[data-theme="${THEME_ID}"] .sm-water-canvas {
        width: 100%;
        height: 100%;
        display: block;
      }
      html[data-theme="${THEME_ID}"] .sm-stage-fg {
        position: fixed;
        inset: 0;
        z-index: 9998;
        pointer-events: none;
        overflow: hidden;
      }
      html[data-theme="${THEME_ID}"] .sm-lens-container {
        position: fixed;
        inset: 0;
        z-index: 9997;
        pointer-events: none;
        overflow: hidden;
      }

      /* 跨介面光學折射環：利用 backdrop-filter + 環狀遮罩扭轉亮暗對比 */
      html[data-theme="${THEME_ID}"] .sm-ui-lens-ring {
        position: fixed;
        left: 0;
        top: 0;
        width: 320px;
        height: 320px;
        border-radius: 50%;
        pointer-events: none;
        transform: translate3d(calc(var(--sm-x) - 50%), calc(var(--sm-y) - 50%), 0) scale(0.08);
        opacity: 0.92;
        will-change: transform, opacity;
        backdrop-filter: brightness(1.24) contrast(1.16) saturate(1.45) blur(0.6px);
        -webkit-backdrop-filter: brightness(1.24) contrast(1.16) saturate(1.45) blur(0.6px);
        -webkit-mask-image: radial-gradient(circle, transparent 54%, rgba(0, 0, 0, 0.92) 66%, rgba(0, 0, 0, 0.25) 74%, transparent 82%);
        mask-image: radial-gradient(circle, transparent 54%, rgba(0, 0, 0, 0.92) 66%, rgba(0, 0, 0, 0.25) 74%, transparent 82%);
        box-shadow:
          inset 0 0 18px rgba(125, 211, 252, 0.42),
          inset 0 0 32px rgba(232, 121, 249, 0.26);
        animation: sm-lens-expand 920ms cubic-bezier(0.16, 0.84, 0.28, 1) forwards;
      }
      @keyframes sm-lens-expand {
        0% {
          transform: translate3d(calc(var(--sm-x) - 50%), calc(var(--sm-y) - 50%), 0) scale(0.08);
          opacity: 0.92;
        }
        60% {
          opacity: 0.56;
        }
        100% {
          transform: translate3d(calc(var(--sm-x) - 50%), calc(var(--sm-y) - 50%), 0) scale(1.85);
          opacity: 0;
        }
      }

      /* 任務卡水面浮力微晃 */
      html[data-theme="${THEME_ID}"] .task-item.sm-wave-bob {
        animation: sm-card-buoyancy 620ms cubic-bezier(0.22, 1, 0.36, 1) var(--sm-bob-delay, 0ms);
      }
      @keyframes sm-card-buoyancy {
        0% { transform: translate3d(0, 0, 0) scale(1); }
        34% { transform: translate3d(0, -3px, 0) scale(1.012); }
        68% { transform: translate3d(0, 1.4px, 0) scale(0.996); }
        100% { transform: translate3d(0, 0, 0) scale(1); }
      }

      /* 任務卡邊緣水光星芒微粒 */
      html[data-theme="${THEME_ID}"] .sm-orbit-mote {
        position: absolute;
        left: 0;
        top: 0;
        width: 14px;
        height: 14px;
        margin-left: -7px;
        margin-top: -7px;
        pointer-events: none;
        z-index: 3;
        filter: drop-shadow(0 0 6px rgba(125, 211, 252, 0.95));
        will-change: transform, opacity;
      }

      /* 自訂設定按鈕：水滴稜鏡星月羅盤 */
      html[data-theme="${THEME_ID}"] #btn-open-settings > svg:not(.sm-custom-gear),
      html[data-theme="${THEME_ID}"] .inline-gear-icon > svg:not(.sm-custom-gear) {
        display: none !important;
      }
      html[data-theme="${THEME_ID}"] .sm-custom-gear {
        width: 28px;
        height: 28px;
        display: block;
        filter: drop-shadow(0 0 8px rgba(125, 211, 252, 0.65));
        animation: sm-compass-float 4.8s ease-in-out infinite;
      }
      @keyframes sm-compass-float {
        0%, 100% { transform: translateY(0) rotate(0deg); }
        50% { transform: translateY(-2px) rotate(12deg); }
      }

      /* 歷史畫框星芒閃爍（匯出時停用） */
      html[data-theme="${THEME_ID}"] .sm-frame-twinkle {
        transform-box: fill-box;
        transform-origin: center;
        animation: sm-star-pulse 3.2s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .sm-frame-twinkle-delay {
        animation-delay: 1.5s;
      }
      @keyframes sm-star-pulse {
        0%, 100% { opacity: 0.72; transform: scale(0.92); }
        50% { opacity: 1; transform: scale(1.12); }
      }
      html[data-theme="${THEME_ID}"] .achievement-export-frame .sm-frame-twinkle {
        animation: none !important;
      }

      /* ===== 深色模式對比補正（簡易目標模式、篩選器與彈窗元件） ===== */
      html[data-theme="${THEME_ID}"] .simple-mode-bar {
        background: rgba(15, 25, 58, 0.56);
        border-color: rgba(165, 226, 255, 0.32);
        color: #f1f7ff;
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
      }
      html[data-theme="${THEME_ID}"] .simple-mode-title {
        color: #ffffff;
        text-shadow: 0 0 10px rgba(125, 211, 252, 0.45);
      }
      html[data-theme="${THEME_ID}"] .simple-goal-card {
        background: linear-gradient(135deg, rgba(20, 32, 74, 0.56), rgba(44, 27, 86, 0.5));
        border: 1px solid rgba(186, 230, 253, 0.36);
        color: #f1f7ff;
        box-shadow: 0 10px 28px rgba(4, 9, 30, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.3);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
      }
      html[data-theme="${THEME_ID}"] .simple-stamp-grid {
        background: rgba(10, 18, 44, 0.42);
        border: 1px solid rgba(165, 226, 255, 0.22);
      }
      html[data-theme="${THEME_ID}"] .simple-stamp-box {
        background: rgba(16, 28, 66, 0.46);
        border-color: rgba(165, 226, 255, 0.34);
        color: #cbdcf8;
      }
      html[data-theme="${THEME_ID}"] .simple-stamp-box.is-next {
        border-color: #7dd3fc;
        background: rgba(56, 189, 248, 0.22);
        box-shadow: 0 0 16px rgba(125, 211, 252, 0.42);
        color: #ffffff;
      }
      html[data-theme="${THEME_ID}"] .mode-switch-arrow {
        background: rgba(20, 34, 78, 0.62);
        color: #e0f2fe;
        border: 1px solid rgba(186, 230, 253, 0.4);
      }
      html[data-theme="${THEME_ID}"] .ach-filter-bar,
      html[data-theme="${THEME_ID}"] .ach-filter-wrap {
        background: rgba(14, 23, 56, 0.48);
        border-color: rgba(165, 226, 255, 0.26);
      }
      html[data-theme="${THEME_ID}"] .ach-filter-btn,
      html[data-theme="${THEME_ID}"] .ach-filter-chip {
        background: rgba(20, 34, 76, 0.56);
        color: #cfe3ff;
        border: 1px solid rgba(165, 226, 255, 0.3);
      }
      html[data-theme="${THEME_ID}"] .ach-filter-btn.active,
      html[data-theme="${THEME_ID}"] .ach-filter-chip.active {
        background: linear-gradient(135deg, rgba(56, 189, 248, 0.45), rgba(168, 85, 247, 0.5));
        color: #ffffff;
        border-color: rgba(224, 242, 254, 0.58);
      }
      html[data-theme="${THEME_ID}"] .modal-box input:not([type="checkbox"]):not([type="radio"]):not([type="color"]),
      html[data-theme="${THEME_ID}"] .modal-box textarea,
      html[data-theme="${THEME_ID}"] .modal-box select {
        background: rgba(9, 15, 38, 0.72);
        color: #f8fbff;
        border: 1px solid rgba(165, 226, 255, 0.34);
      }
      html[data-theme="${THEME_ID}"] .modal-box table {
        color: #e5f0ff;
      }
      html[data-theme="${THEME_ID}"] .modal-box th,
      html[data-theme="${THEME_ID}"] .modal-box td {
        border-color: rgba(165, 226, 255, 0.22);
      }
      html[data-theme="${THEME_ID}"] .modal-box [style*="color:#64748b"],
      html[data-theme="${THEME_ID}"] .modal-box [style*="color: #64748b"],
      html[data-theme="${THEME_ID}"] .modal-box [style*="color:#666"],
      html[data-theme="${THEME_ID}"] .modal-box [style*="color: #666"],
      html[data-theme="${THEME_ID}"] .modal-box [style*="color:#888"],
      html[data-theme="${THEME_ID}"] .modal-box [style*="color: #888"] {
        color: #b8ccef !important;
      }
      html[data-theme="${THEME_ID}"] #my-families-switch-list .menu-list-btn {
        color: #1e293b !important;
      }

      /* 減少動態偏好停用動畫 */
      @media (prefers-reduced-motion: reduce) {
        html[data-theme="${THEME_ID}"] .sm-ui-lens-ring,
        html[data-theme="${THEME_ID}"] .task-item.sm-wave-bob,
        html[data-theme="${THEME_ID}"] .sm-custom-gear,
        html[data-theme="${THEME_ID}"] .sm-frame-twinkle {
          animation: none !important;
        }
        html[data-theme="${THEME_ID}"] .sm-ui-lens-ring,
        html[data-theme="${THEME_ID}"] .sm-orbit-mote {
          display: none !important;
        }
      }
    `;
  }

  /* ========================================================================
     1. 畫框：流動水銀與水晶切面「水鏡銀框」
     ======================================================================== */
  function getFrameHTML(context = "history") {
    ensureThemeStyle();
    const seq = ++frameSeq;
    const isAnimated = context === "history";
    const tw = isAnimated ? "sm-frame-twinkle" : "";
    const tw2 = isAnimated ? "sm-frame-twinkle sm-frame-twinkle-delay" : "";

    return `
      <div class="history-glass-layer" aria-hidden="true"></div>
      <div class="history-wood-frame" aria-hidden="true">
        <svg class="wood-rail-top" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="sm_rt_${seq}" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#94a3b8"/>
              <stop offset="22%" stop-color="#e0f2fe"/>
              <stop offset="50%" stop-color="#c084fc"/>
              <stop offset="78%" stop-color="#bae6fd"/>
              <stop offset="100%" stop-color="#94a3b8"/>
            </linearGradient>
            <linearGradient id="sm_rt_v_${seq}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0.72"/>
              <stop offset="48%" stop-color="#7dd3fc" stop-opacity="0.22"/>
              <stop offset="100%" stop-color="#1e1b4b" stop-opacity="0.65"/>
            </linearGradient>
          </defs>
          <rect x="0" y="1" width="300" height="16" rx="2" fill="url(#sm_rt_${seq})"/>
          <rect x="0" y="1" width="300" height="16" fill="url(#sm_rt_v_${seq})"/>
          <path d="M0 9 Q 38 4 75 9 T 150 9 T 225 9 T 300 9" fill="none" stroke="#ffffff" stroke-opacity="0.62" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
          <line x1="0" y1="2.2" x2="300" y2="2.2" stroke="#f8fafc" stroke-opacity="0.85" stroke-width="1" vector-effect="non-scaling-stroke"/>
          <line x1="0" y1="15.8" x2="300" y2="15.8" stroke="#312e81" stroke-opacity="0.75" stroke-width="1" vector-effect="non-scaling-stroke"/>
        </svg>

        <svg class="wood-rail-bottom" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="sm_rb_${seq}" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#94a3b8"/>
              <stop offset="25%" stop-color="#bae6fd"/>
              <stop offset="50%" stop-color="#f0abfc"/>
              <stop offset="75%" stop-color="#e0f2fe"/>
              <stop offset="100%" stop-color="#94a3b8"/>
            </linearGradient>
            <linearGradient id="sm_rb_v_${seq}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#312e81" stop-opacity="0.58"/>
              <stop offset="52%" stop-color="#7dd3fc" stop-opacity="0.25"/>
              <stop offset="100%" stop-color="#ffffff" stop-opacity="0.68"/>
            </linearGradient>
          </defs>
          <rect x="0" y="1" width="300" height="16" rx="2" fill="url(#sm_rb_${seq})"/>
          <rect x="0" y="1" width="300" height="16" fill="url(#sm_rb_v_${seq})"/>
          <path d="M0 9 Q 38 14 75 9 T 150 9 T 225 9 T 300 9" fill="none" stroke="#e0f2fe" stroke-opacity="0.58" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
          <line x1="0" y1="2.2" x2="300" y2="2.2" stroke="#312e81" stroke-opacity="0.7" stroke-width="1" vector-effect="non-scaling-stroke"/>
          <line x1="0" y1="15.8" x2="300" y2="15.8" stroke="#f8fafc" stroke-opacity="0.82" stroke-width="1" vector-effect="non-scaling-stroke"/>
        </svg>

        <svg class="wood-rail-left" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="sm_rl_${seq}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#94a3b8"/>
              <stop offset="28%" stop-color="#e0f2fe"/>
              <stop offset="56%" stop-color="#c084fc"/>
              <stop offset="84%" stop-color="#bae6fd"/>
              <stop offset="100%" stop-color="#94a3b8"/>
            </linearGradient>
            <linearGradient id="sm_rl_h_${seq}" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0.7"/>
              <stop offset="50%" stop-color="#7dd3fc" stop-opacity="0.2"/>
              <stop offset="100%" stop-color="#1e1b4b" stop-opacity="0.62"/>
            </linearGradient>
          </defs>
          <rect x="1" y="0" width="16" height="300" rx="2" fill="url(#sm_rl_${seq})"/>
          <rect x="1" y="0" width="16" height="300" fill="url(#sm_rl_h_${seq})"/>
          <path d="M9 0 Q 4 38 9 75 T 9 150 T 9 225 T 9 300" fill="none" stroke="#ffffff" stroke-opacity="0.56" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
          <line x1="2.2" y1="0" x2="2.2" y2="300" stroke="#f8fafc" stroke-opacity="0.82" stroke-width="1" vector-effect="non-scaling-stroke"/>
          <line x1="15.8" y1="0" x2="15.8" y2="300" stroke="#312e81" stroke-opacity="0.72" stroke-width="1" vector-effect="non-scaling-stroke"/>
        </svg>

        <svg class="wood-rail-right" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="sm_rr_${seq}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#94a3b8"/>
              <stop offset="28%" stop-color="#bae6fd"/>
              <stop offset="56%" stop-color="#f0abfc"/>
              <stop offset="84%" stop-color="#e0f2fe"/>
              <stop offset="100%" stop-color="#94a3b8"/>
            </linearGradient>
            <linearGradient id="sm_rr_h_${seq}" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#1e1b4b" stop-opacity="0.6"/>
              <stop offset="50%" stop-color="#7dd3fc" stop-opacity="0.22"/>
              <stop offset="100%" stop-color="#ffffff" stop-opacity="0.7"/>
            </linearGradient>
          </defs>
          <rect x="1" y="0" width="16" height="300" rx="2" fill="url(#sm_rr_${seq})"/>
          <rect x="1" y="0" width="16" height="300" fill="url(#sm_rr_h_${seq})"/>
          <path d="M9 0 Q 14 38 9 75 T 9 150 T 9 225 T 9 300" fill="none" stroke="#e0f2fe" stroke-opacity="0.56" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
          <line x1="2.2" y1="0" x2="2.2" y2="300" stroke="#312e81" stroke-opacity="0.7" stroke-width="1" vector-effect="non-scaling-stroke"/>
          <line x1="15.8" y1="0" x2="15.8" y2="300" stroke="#f8fafc" stroke-opacity="0.82" stroke-width="1" vector-effect="non-scaling-stroke"/>
        </svg>

        ${renderCornerSVG("wood-corner-tl", seq, "tl", tw)}
        ${renderCornerSVG("wood-corner-tr", seq, "tr", tw2)}
        ${renderCornerSVG("wood-corner-bl", seq, "bl", tw2)}
        ${renderCornerSVG("wood-corner-br", seq, "br", tw)}
      </div>`;
  }

  function renderCornerSVG(cls, seq, pos, twinkleClass) {
    const rotMap = { tl: "", tr: "translate(44 0) scale(-1 1)", bl: "translate(0 44) scale(1 -1)", br: "translate(44 44) scale(-1 -1)" };
    const gid = `sm_c_${pos}_${seq}`;
    return `
      <svg class="wood-corner ${cls}" viewBox="0 0 44 44" overflow="visible">
        <defs>
          <linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="45%" stop-color="#bae6fd"/>
            <stop offset="100%" stop-color="#a855f7"/>
          </linearGradient>
        </defs>
        <g transform="${rotMap[pos]}">
          <path d="M2 2 L24 2 L18 10 L10 10 L10 18 L2 24 Z" fill="url(#${gid})" stroke="#e0f2fe" stroke-width="1.2"/>
          <path d="M12 12 C 18 12 22 16 24 21" fill="none" stroke="#7dd3fc" stroke-opacity="0.65" stroke-width="1.2" stroke-linecap="round"/>
          <circle cx="10" cy="10" r="6.5" fill="none" stroke="#e0f2fe" stroke-opacity="0.45" stroke-width="0.9"/>
          <path class="${twinkleClass}" d="M10 1 L12 8 L19 10 L12 12 L10 19 L8 12 L1 10 L8 8 Z" fill="#ffffff" stroke="#7dd3fc" stroke-width="0.7"/>
          <circle cx="23" cy="8" r="1.7" fill="#f0abfc"/>
          <circle cx="8" cy="23" r="1.5" fill="#7dd3fc"/>
        </g>
      </svg>`;
  }

  /* ========================================================================
     2. 當日獎章：星光淚滴水晶章
     ======================================================================== */
  function getMedalHTML(count) {
    const seq = ++medalSeq;
    const textStr = String(count ?? 0);
    const fontSize = textStr.length >= 3 ? 20 : (textStr.length === 2 ? 25 : 30);

    return `<div class="history-medal-badge" aria-label="當日獲得 ${escapeHTML(textStr)} 章"><svg viewBox="0 0 96 112" aria-hidden="true">
      <defs>
        <linearGradient id="sm_m_rib_${seq}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="50%" stop-color="#818cf8"/>
          <stop offset="100%" stop-color="#d946ef"/>
        </linearGradient>
        <radialGradient id="sm_m_drop_${seq}" cx="36%" cy="30%" r="72%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="22%" stop-color="#bae6fd"/>
          <stop offset="56%" stop-color="#6366f1"/>
          <stop offset="86%" stop-color="#311068"/>
          <stop offset="100%" stop-color="#170c3b"/>
        </radialGradient>
        <linearGradient id="sm_m_rim_${seq}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="35%" stop-color="#7dd3fc"/>
          <stop offset="70%" stop-color="#f0abfc"/>
          <stop offset="100%" stop-color="#e0f2fe"/>
        </linearGradient>
        <linearGradient id="sm_m_num_${seq}" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="55%" stop-color="#e0f2fe"/>
          <stop offset="100%" stop-color="#f5d0fe"/>
        </linearGradient>
      </defs>
      <!-- 水波光環底座 -->
      <ellipse cx="48" cy="101" rx="34" ry="7" fill="none" stroke="#7dd3fc" stroke-opacity="0.55" stroke-width="1.4"/>
      <ellipse cx="48" cy="101" rx="22" ry="4" fill="none" stroke="#f0abfc" stroke-opacity="0.5" stroke-width="1.1"/>
      <!-- 頂部星光繫環 -->
      <circle cx="48" cy="14" r="6" fill="none" stroke="url(#sm_m_rim_${seq})" stroke-width="2.6"/>
      <path d="M48 3 L50 9 L56 11 L50 13 L48 19 L46 13 L40 11 L46 9 Z" fill="#ffffff"/>
      <!-- 淚滴形水晶主體 -->
      <path d="M48 18 C 63 36 80 54 80 71 C 80 89 66 100 48 100 C 30 100 16 89 16 71 C 16 54 33 36 48 18 Z"
            fill="url(#sm_m_drop_${seq})" stroke="url(#sm_m_rim_${seq})" stroke-width="3.2"/>
      <!-- 內層切面與銀河星雲 -->
      <path d="M48 25 C 60 40 73 56 73 70 C 73 84 62 93 48 93 C 34 93 23 84 23 70 C 23 56 36 40 48 25 Z"
            fill="none" stroke="#e0f2fe" stroke-opacity="0.45" stroke-width="1.2"/>
      <path d="M26 68 Q 48 56 70 72" fill="none" stroke="url(#sm_m_rib_${seq})" stroke-opacity="0.48" stroke-width="8" stroke-linecap="round"/>
      <!-- 水晶高光弧線 -->
      <path d="M31 58 C 33 48 39 39 45 31" fill="none" stroke="#ffffff" stroke-opacity="0.82" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="29" cy="66" r="2.2" fill="#ffffff" fill-opacity="0.85"/>
      <circle cx="66" cy="59" r="1.8" fill="#f0abfc"/>
      <circle cx="61" cy="84" r="1.4" fill="#7dd3fc"/>
      <!-- 中央數字 -->
      <text x="48" y="76" text-anchor="middle" font-size="${fontSize}" font-weight="900"
            fill="url(#sm_m_num_${seq})" stroke="#1e1b4b" stroke-width="2.4" paint-order="stroke"
            font-family="system-ui, -apple-system, sans-serif">${escapeHTML(textStr)}</text>
    </svg></div>`;
  }

  /* ========================================================================
     3. 零章獎章：湖心沉睡細彎月牙倒影
     ======================================================================== */
  function getZeroMedalHTML() {
    const seq = ++medalSeq;
    return `<div class="history-medal-badge history-medal-zero" aria-label="當日獲得 0 章"><svg viewBox="0 0 96 112" aria-hidden="true">
      <defs>
        <radialGradient id="sm_z_pool_${seq}" cx="50%" cy="46%" r="54%">
          <stop offset="0%" stop-color="#312e81" stop-opacity="0.85"/>
          <stop offset="68%" stop-color="#172554" stop-opacity="0.88"/>
          <stop offset="100%" stop-color="#0b1128" stop-opacity="0.92"/>
        </radialGradient>
        <linearGradient id="sm_z_moon_${seq}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="60%" stop-color="#bae6fd"/>
          <stop offset="100%" stop-color="#c4b5fd"/>
        </linearGradient>
      </defs>
      <circle cx="48" cy="58" r="35" fill="url(#sm_z_pool_${seq})" stroke="#93c5fd" stroke-opacity="0.58" stroke-width="2.2"/>
      <circle cx="48" cy="58" r="28" fill="none" stroke="#e0f2fe" stroke-opacity="0.28" stroke-width="1" stroke-dasharray="4 4"/>
      <ellipse cx="48" cy="78" rx="22" ry="4.5" fill="none" stroke="#7dd3fc" stroke-opacity="0.4" stroke-width="1.1"/>
      <ellipse cx="48" cy="83" rx="13" ry="2.6" fill="none" stroke="#f0abfc" stroke-opacity="0.35" stroke-width="1"/>
      <path d="M55 37 A 18 18 0 1 0 65 69 A 14 14 0 1 1 55 37 Z" fill="url(#sm_z_moon_${seq})"/>
      <path d="M62 43 L63.6 47 L67.6 48.6 L63.6 50.2 L62 54.2 L60.4 50.2 L56.4 48.6 L60.4 47 Z" fill="#ffffff" fill-opacity="0.88"/>
      <circle cx="33" cy="43" r="1.4" fill="#bae6fd"/>
    </svg></div>`;
  }

  /* ========================================================================
     4. 角落閃光 SVG：銀紫稜鏡水花星芒
     ======================================================================== */
  function getCornerFlashSVG(idx = 0) {
    const gid = `sm_fl_${idx}_${++flashSeq}`;
    return `<svg viewBox="0 0 60 60" aria-hidden="true">
      <defs>
        <radialGradient id="${gid}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="42%" stop-color="#7dd3fc"/>
          <stop offset="78%" stop-color="#e879f9" stop-opacity="0.6"/>
          <stop offset="100%" stop-color="#e879f9" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="30" cy="30" r="24" fill="url(#${gid})"/>
      <circle cx="30" cy="30" r="16" fill="none" stroke="#bae6fd" stroke-opacity="0.72" stroke-width="1.4"/>
      <path d="M30 4 L34 25 L56 30 L34 35 L30 56 L26 35 L4 30 L26 25 Z" fill="#ffffff"/>
    </svg>`;
  }

  /* ========================================================================
     5. 匯出背景繪製：靜態暮光銀河天鏡 + 凝固水波
     ======================================================================== */
  function paintStarryMirrorSky(ctx, width, height, withFrozenRipples) {
    // 暮光深靛藍到粉紫天鏡漸層
    const bgGrad = ctx.createLinearGradient(0, 0, width * 0.25, height);
    bgGrad.addColorStop(0, "#05091b");
    bgGrad.addColorStop(0.32, "#0e1942");
    bgGrad.addColorStop(0.58, "#211952");
    bgGrad.addColorStop(0.78, "#2b1d5c");
    bgGrad.addColorStop(1, "#09102b");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 柔和極光與星雲倒影光帶（高對比斜向色帶，水波經過時折射超明顯）
    const nebulae = [
      { x: width * 0.2, y: height * 0.24, r: Math.max(width, height) * 0.45, c0: "rgba(56, 189, 248, 0.30)", c1: "rgba(56, 189, 248, 0)" },
      { x: width * 0.78, y: height * 0.34, r: Math.max(width, height) * 0.48, c0: "rgba(192, 132, 252, 0.30)", c1: "rgba(192, 132, 252, 0)" },
      { x: width * 0.52, y: height * 0.68, r: Math.max(width, height) * 0.52, c0: "rgba(244, 114, 182, 0.24)", c1: "rgba(244, 114, 182, 0)" },
      { x: width * 0.22, y: height * 0.82, r: Math.max(width, height) * 0.4, c0: "rgba(99, 102, 241, 0.26)", c1: "rgba(99, 102, 241, 0)" }
    ];
    nebulae.forEach((n) => {
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      g.addColorStop(0, n.c0);
      g.addColorStop(1, n.c1);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    });

    // 對角銀河光絲（提供豐富幾何光紋供水波扭曲）
    ctx.save();
    ctx.translate(width * 0.5, height * 0.48);
    ctx.rotate(-0.48);
    const mwGrad = ctx.createLinearGradient(-width, 0, width, 0);
    mwGrad.addColorStop(0, "rgba(125, 211, 252, 0)");
    mwGrad.addColorStop(0.28, "rgba(125, 211, 252, 0.16)");
    mwGrad.addColorStop(0.5, "rgba(240, 171, 252, 0.22)");
    mwGrad.addColorStop(0.72, "rgba(165, 243, 252, 0.16)");
    mwGrad.addColorStop(1, "rgba(192, 132, 252, 0)");
    ctx.fillStyle = mwGrad;
    ctx.fillRect(-width, -height * 0.12, width * 2, height * 0.24);

    // 細緻極光絲線
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      const yOff = i * height * 0.042;
      ctx.moveTo(-width, yOff);
      ctx.bezierCurveTo(-width * 0.35, yOff - height * 0.05, width * 0.35, yOff + height * 0.05, width, yOff);
      ctx.strokeStyle = i % 2 === 0 ? "rgba(186, 230, 253, 0.20)" : "rgba(240, 171, 252, 0.17)";
      ctx.lineWidth = Math.max(1, width * 0.0045);
      ctx.stroke();
    }
    ctx.restore();

    // 天空之鏡水平微光線
    const horizonY = height * 0.64;
    const hGrad = ctx.createLinearGradient(0, horizonY - height * 0.07, 0, horizonY + height * 0.07);
    hGrad.addColorStop(0, "rgba(186, 230, 253, 0)");
    hGrad.addColorStop(0.5, "rgba(224, 242, 254, 0.16)");
    hGrad.addColorStop(1, "rgba(186, 230, 253, 0)");
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, horizonY - height * 0.07, width, height * 0.14);

    // 確定性偽隨機星點與十字星芒（畫面穩定不閃爍）
    let seed = 20261211;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const starCount = Math.min(180, Math.max(70, Math.round((width * height) / 4800)));
    for (let i = 0; i < starCount; i++) {
      const sx = rand() * width;
      const sy = rand() * height;
      const sr = (0.45 + rand() * 1.45) * Math.max(0.75, Math.min(1.6, width / 260));
      const alpha = 0.38 + rand() * 0.62;
      const palette = ["#ffffff", "#e0f2fe", "#bae6fd", "#f5d0fe", "#ddd6fe"];
      const col = palette[Math.floor(rand() * palette.length)];

      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.globalAlpha = alpha;
      ctx.fill();

      // 較亮的星加上十字星芒，波紋經過時會產生強烈拉絲折射
      if (i % 11 === 0) {
        const arm = sr * 4.2;
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(0.7, sr * 0.45);
        ctx.beginPath();
        ctx.moveTo(sx - arm, sy);
        ctx.lineTo(sx + arm, sy);
        ctx.moveTo(sx, sy - arm);
        ctx.lineTo(sx, sy + arm);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // 右上方彎月倒影
    const mx = width * 0.82;
    const my = height * 0.16;
    const mr = Math.min(width, height) * 0.055;
    const moonGlow = ctx.createRadialGradient(mx, my, mr * 0.2, mx, my, mr * 2.8);
    moonGlow.addColorStop(0, "rgba(224, 242, 254, 0.42)");
    moonGlow.addColorStop(0.5, "rgba(192, 132, 252, 0.15)");
    moonGlow.addColorStop(1, "rgba(192, 132, 252, 0)");
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(mx, my, mr * 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fillStyle = "#f0f9ff";
    ctx.fill();
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(mx + mr * 0.36, my - mr * 0.22, mr * 0.88, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 補回剛才 destination-out 挖空的背景底色（僅在需要保留不透明背景時改用覆蓋色）
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#0b1230";
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // 靜態匯出專用：凝固的同心水波光環
    if (withFrozenRipples) {
      const centers = [
        { x: width * 0.24, y: height * 0.28, base: width * 0.08 },
        { x: width * 0.76, y: height * 0.72, base: width * 0.1 }
      ];
      centers.forEach((c) => {
        for (let k = 1; k <= 4; k++) {
          ctx.beginPath();
          ctx.ellipse(c.x, c.y, c.base * k, c.base * k * 0.88, 0, 0, Math.PI * 2);
          ctx.strokeStyle = k % 2 === 0
            ? `rgba(240, 171, 252, ${0.24 - k * 0.045})`
            : `rgba(125, 211, 252, ${0.28 - k * 0.05})`;
          ctx.lineWidth = Math.max(1.2, width * 0.0022);
          ctx.stroke();
        }
      });
    }
  }

  async function drawExportBackground(ctx, width, height, helpers) {
    if (BG_MEDIA.enabled && BG_MEDIA.poster && helpers && typeof helpers.loadImage === "function") {
      try {
        const img = await helpers.loadImage(BG_MEDIA.poster);
        if (img && img.width && img.height) {
          const scale = Math.max(width / img.width, height / img.height);
          const dw = img.width * scale;
          const dh = img.height * scale;
          ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
          return;
        }
      } catch (_) {}
    }
    paintStarryMirrorSky(ctx, width, height, true);
  }

  /* ========================================================================
     6. 匯出成就卡：珍珠母貝液態水晶泡泡卡
     ======================================================================== */
  async function drawExportAchievementCard(ctx, rect, info, helpers) {
    const { x, y, width, height, radius } = rect;
    const idx = info && typeof info.index === "number" ? info.index : 0;
    const isRose = Boolean(info && (info.isSimpleGoal || (info.ach && info.ach.isSimpleGoal)));

    ctx.save();
    // 卡片陰影
    ctx.shadowColor = isRose ? "rgba(192, 132, 252, 0.34)" : "rgba(3, 8, 30, 0.5)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;

    helpers.drawRoundRect(ctx, x, y, width, height, radius);
    const baseGrad = ctx.createLinearGradient(x, y, x + width, y + height);
    if (isRose) {
      baseGrad.addColorStop(0, "rgba(62, 30, 96, 0.82)");
      baseGrad.addColorStop(0.55, "rgba(38, 30, 90, 0.78)");
      baseGrad.addColorStop(1, "rgba(28, 36, 84, 0.82)");
    } else {
      baseGrad.addColorStop(0, "rgba(20, 34, 78, 0.80)");
      baseGrad.addColorStop(0.5, "rgba(32, 28, 80, 0.76)");
      baseGrad.addColorStop(1, "rgba(44, 28, 88, 0.80)");
    }
    ctx.fillStyle = baseGrad;
    ctx.fill();
    ctx.restore();

    // 裁切內部繪製錯位珍珠極光與水波光暈
    ctx.save();
    helpers.drawRoundRect(ctx, x, y, width, height, radius);
    ctx.clip();

    const shift = (idx % 3) * 0.28;
    const g1 = ctx.createRadialGradient(
      x + width * (0.16 + shift), y + height * 0.18, 4,
      x + width * (0.16 + shift), y + height * 0.18, width * 0.56
    );
    g1.addColorStop(0, isRose ? "rgba(249, 168, 212, 0.36)" : "rgba(125, 211, 252, 0.32)");
    g1.addColorStop(1, "rgba(125, 211, 252, 0)");
    ctx.fillStyle = g1;
    ctx.fillRect(x, y, width, height);

    const g2 = ctx.createRadialGradient(
      x + width * (0.86 - shift * 0.7), y + height * 0.84, 4,
      x + width * (0.86 - shift * 0.7), y + height * 0.84, width * 0.54
    );
    g2.addColorStop(0, "rgba(216, 180, 254, 0.32)");
    g2.addColorStop(1, "rgba(216, 180, 254, 0)");
    ctx.fillStyle = g2;
    ctx.fillRect(x, y, width, height);

    // 頂部液態玻璃反光弧線
    const sheen = ctx.createLinearGradient(x, y, x, y + height * 0.45);
    sheen.addColorStop(0, "rgba(255, 255, 255, 0.22)");
    sheen.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = sheen;
    ctx.fillRect(x, y, width, height * 0.45);

    // 細微裝飾水波弧
    ctx.strokeStyle = "rgba(224, 242, 254, 0.18)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(x + width - 18, y + height - 10, 28, Math.PI, Math.PI * 1.65);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + width - 18, y + height - 10, 42, Math.PI * 1.05, Math.PI * 1.6);
    ctx.stroke();

    ctx.restore();

    // 稜鏡外框
    ctx.save();
    helpers.drawRoundRect(ctx, x, y, width, height, radius);
    const borderGrad = ctx.createLinearGradient(x, y, x + width, y + height);
    borderGrad.addColorStop(0, "rgba(224, 242, 254, 0.72)");
    borderGrad.addColorStop(0.5, isRose ? "rgba(249, 168, 212, 0.68)" : "rgba(125, 211, 252, 0.58)");
    borderGrad.addColorStop(1, "rgba(192, 132, 252, 0.72)");
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    return {
      titleColor: "#ffffff",
      metaColor: "#cfe2ff",
      textShadowColor: "rgba(6, 10, 32, 0.72)",
      tagBg: isRose ? "rgba(249, 168, 212, 0.24)" : "rgba(125, 211, 252, 0.22)",
      tagBorder: isRose ? "rgba(249, 168, 212, 0.56)" : "rgba(186, 230, 253, 0.48)",
      tagColor: "#f0f9ff",
      badgeBg: "rgba(15, 25, 62, 0.85)",
      badgeBorder: isRose ? "#f9a8d4" : "#7dd3fc",
      badgeShadow: "rgba(56, 189, 248, 0.35)"
    };
  }

  /* ========================================================================
     7. 匯出畫框繪製
     ======================================================================== */
  async function drawExportFrame(ctx, rect, helpers) {
    // 內層液態水鏡玻璃光澤
    ctx.save();
    helpers.drawRoundRect(ctx, rect.x + 11, rect.y + 11, rect.width - 22, rect.height - 22, 12);
    const glassGrad = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.width, rect.y + rect.height);
    glassGrad.addColorStop(0, "rgba(255, 255, 255, 0.16)");
    glassGrad.addColorStop(0.32, "rgba(125, 211, 252, 0.06)");
    glassGrad.addColorStop(0.68, "rgba(255, 255, 255, 0)");
    glassGrad.addColorStop(1, "rgba(240, 171, 252, 0.12)");
    ctx.fillStyle = glassGrad;
    ctx.fill();
    ctx.restore();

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

    const imgs = await Promise.all(
      prepared.map((p) => (p.el ? helpers.svgElementToImage(p.el, p.dw * scale, p.dh * scale, scale) : Promise.resolve(null)))
    );
    prepared.forEach((p, idx) => {
      if (imgs[idx]) ctx.drawImage(imgs[idx], p.dx, p.dy, p.dw, p.dh);
    });
  }

  /* ========================================================================
     8. 即時互動水波物理引擎 + 跨介面光學折射 + 任務卡浮力微晃
     ======================================================================== */
  function setupCanvases() {
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);

    // 模擬解析度控制在 ~240px 長邊（約 2.5~4 萬像素），手機 60fps 極速且自然柔和
    const maxDim = 240;
    const ratio = Math.min(maxDim / Math.max(vw, vh), 0.36);
    simW = Math.max(88, Math.round(vw * ratio));
    simH = Math.max(110, Math.round(vh * ratio));

    bgCanvas.width = simW;
    bgCanvas.height = simH;

    // 預先繪製高對比星空天鏡底圖並抽取像素緩衝
    const off = document.createElement("canvas");
    off.width = simW;
    off.height = simH;
    const octx = off.getContext("2d", { willReadFrequently: true });
    paintStarryMirrorSky(octx, simW, simH, false);
    srcPixels = octx.getImageData(0, 0, simW, simH).data;
    outImageData = bgCtx.createImageData(simW, simH);
    outImageData.data.set(srcPixels);
    bgCtx.putImageData(outImageData, 0, 0);

    bufCurr = new Float32Array(simW * simH);
    bufPrev = new Float32Array(simW * simH);

    // 前景光環 Canvas（最高 1.5 DPR 兼顧銳利與效能）
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    fgCanvas.width = Math.round(vw * dpr);
    fgCanvas.height = Math.round(vh * dpr);
    fgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function disturbWater(clientX, clientY, radius, strength) {
    if (!bufCurr || !simW || !simH) return;
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    const cx = Math.round((clientX / vw) * simW);
    const cy = Math.round((clientY / vh) * simH);
    const r = Math.max(2, radius);
    const r2 = r * r;

    for (let dy = -r; dy <= r; dy++) {
      const y = cy + dy;
      if (y <= 1 || y >= simH - 2) continue;
      const row = y * simW;
      for (let dx = -r; dx <= r; dx++) {
        const x = cx + dx;
        if (x <= 1 || x >= simW - 2) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 <= r2) {
          const falloff = 1 - d2 / r2;
          const idx = row + x;
          let v = bufCurr[idx] + strength * falloff * falloff;
          if (v > 220) v = 220;
          else if (v < -220) v = -220;
          bufCurr[idx] = v;
        }
      }
    }
  }

  function spawnForegroundRipple(clientX, clientY, isTrail) {
    const maxR = isTrail ? 95 : Math.min(460, Math.max(window.innerWidth, window.innerHeight) * 0.58);
    if (fgRipples.length > 26) fgRipples.shift();
    fgRipples.push({
      x: clientX,
      y: clientY,
      r: isTrail ? 4 : 8,
      maxR,
      speed: isTrail ? 3.2 : 6.4,
      alpha: isTrail ? 0.55 : 0.88,
      isTrail
    });

    // 非拖曳點擊時建立跨介面 backdrop-filter 光學折射環（上限 4 個）
    if (!isTrail && lensContainer && !(mediaQueryMotion && mediaQueryMotion.matches)) {
      while (lensContainer.childElementCount >= 4) {
        lensContainer.removeChild(lensContainer.firstElementChild);
      }
      const ring = document.createElement("div");
      ring.className = "sm-ui-lens-ring";
      ring.style.setProperty("--sm-x", `${clientX}px`);
      ring.style.setProperty("--sm-y", `${clientY}px`);
      ring.addEventListener("animationend", () => ring.remove(), { once: true });
      lensContainer.appendChild(ring);
    }
  }

  function triggerCardBuoyancy(clientX, clientY) {
    if (mediaQueryMotion && mediaQueryMotion.matches) return;
    const cards = document.querySelectorAll(
      "#task-wall-list > .task-item:not(.dragging):not(.edit-mode-item):not(.task-pop-out):not(.task-pop-in-prep)"
    );
    cards.forEach((card) => {
      const rect = card.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dist = Math.hypot(cx - clientX, cy - clientY);
      if (dist > 480) return;
      const delay = Math.round(dist * 0.65);
      card.classList.remove("sm-wave-bob");
      void card.offsetWidth; // 重置動畫
      card.style.setProperty("--sm-bob-delay", `${delay}ms`);
      card.classList.add("sm-wave-bob");
    });
  }

  function onPointerDown(e) {
    if (isPaused()) return;
    const x = e.clientX;
    const y = e.clientY;
    lastPointerX = x;
    lastPointerY = y;
    lastPointerMoveTime = performance.now();
    disturbWater(x, y, 4, 150);
    spawnForegroundRipple(x, y, false);
    triggerCardBuoyancy(x, y);
  }

  function onPointerMove(e) {
    if (isPaused()) return;
    // 僅在按下拖曳或桌機滑動時產生細緻銀色水痕
    if (e.pointerType === "mouse" && e.buttons === 0) return;
    const now = performance.now();
    const x = e.clientX;
    const y = e.clientY;
    if (now - lastPointerMoveTime < 30 && Math.hypot(x - lastPointerX, y - lastPointerY) < 14) return;
    lastPointerMoveTime = now;
    lastPointerX = x;
    lastPointerY = y;
    disturbWater(x, y, 3, 72);
    spawnForegroundRipple(x, y, true);
  }

  function stepWaterAndRender(now) {
    const w = simW;
    const h = simH;
    const curr = bufCurr;
    const prev = bufPrev;
    const src = srcPixels;
    const out = outImageData.data;

    // 1. 步進 2D 淺水波動方程
    let totalEnergy = 0;
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const i = row + x;
        let val = ((curr[i - 1] + curr[i + 1] + curr[i - w] + curr[i + w]) * 0.5 - prev[i]) * 0.976;
        if (val > 220) val = 220;
        else if (val < -220) val = -220;
        else if (val > -0.02 && val < 0.02) val = 0;
        prev[i] = val;
        totalEnergy += val < 0 ? -val : val;
      }
    }

    // 交換前後緩衝
    bufCurr = prev;
    bufPrev = curr;
    const wave = bufCurr;

    // 2. 光學折射 + RGB 稜鏡色散 + 月光高光
    const refr = 0.25;
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const i = row + x;
        const p = i * 4;
        const dx = wave[i - 1] - wave[i + 1];
        const dy = wave[i - w] - wave[i + w];

        if (dx > -0.08 && dx < 0.08 && dy > -0.08 && dy < 0.08) {
          out[p] = src[p];
          out[p + 1] = src[p + 1];
          out[p + 2] = src[p + 2];
          out[p + 3] = 255;
          continue;
        }

        // RGB 分離取樣：呈現水晶稜鏡色散
        let rx = (x + dx * refr * 1.2) | 0;
        let ry = (y + dy * refr * 1.2) | 0;
        let gx = (x + dx * refr) | 0;
        let gy = (y + dy * refr) | 0;
        let bx = (x + dx * refr * 0.8) | 0;
        let by = (y + dy * refr * 0.8) | 0;

        if (rx < 0) rx = 0; else if (rx >= w) rx = w - 1;
        if (ry < 0) ry = 0; else if (ry >= h) ry = h - 1;
        if (gx < 0) gx = 0; else if (gx >= w) gx = w - 1;
        if (gy < 0) gy = 0; else if (gy >= h) gy = h - 1;
        if (bx < 0) bx = 0; else if (bx >= w) bx = w - 1;
        if (by < 0) by = 0; else if (by >= h) by = h - 1;

        let r = src[(ry * w + rx) * 4];
        let g = src[(gy * w + gx) * 4 + 1];
        let b = src[(by * w + bx) * 4 + 2];

        const spec = dx * 0.56 + dy * 0.56;
        if (spec > 0.5) {
          const boost = spec * 1.55;
          r = r + boost * 0.72;
          g = g + boost * 0.92;
          b = b + boost * 1.18;
          if (r > 255) r = 255;
          if (g > 255) g = 255;
          if (b > 255) b = 255;
        } else if (spec < -0.5) {
          const shade = -spec * 0.52;
          r = r - shade * 0.65;
          g = g - shade * 0.5;
          b = b - shade * 0.3;
          if (r < 0) r = 0;
          if (g < 0) g = 0;
          if (b < 0) b = 0;
        }

        out[p] = r;
        out[p + 1] = g;
        out[p + 2] = b;
        out[p + 3] = 255;
      }
    }
    bgCtx.putImageData(outImageData, 0, 0);

    // 3. 閒置自動輕點星露，維持水面靈動感
    if (now - ambientTimer > 3600 && totalEnergy < 900) {
      ambientTimer = now;
      const ax = window.innerWidth * (0.16 + Math.random() * 0.68);
      const ay = window.innerHeight * (0.16 + Math.random() * 0.68);
      disturbWater(ax, ay, 3, 95);
    }

    // 4. 繪製前景跨介面光環與星屑
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    fgCtx.clearRect(0, 0, vw, vh);
    for (let i = fgRipples.length - 1; i >= 0; i--) {
      const rp = fgRipples[i];
      rp.r += rp.speed;
      const progress = rp.r / rp.maxR;
      const a = rp.alpha * Math.pow(Math.max(0, 1 - progress), 1.45);
      if (progress >= 1 || a <= 0.015) {
        fgRipples.splice(i, 1);
        continue;
      }

      // 外圈冷銀青光
      fgCtx.beginPath();
      fgCtx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      fgCtx.strokeStyle = `rgba(186, 230, 253, ${a * 0.72})`;
      fgCtx.lineWidth = rp.isTrail ? 1.4 : 2.1;
      fgCtx.stroke();

      // 內圈粉紫色散環
      if (rp.r > 8) {
        fgCtx.beginPath();
        fgCtx.arc(rp.x, rp.y, rp.r - 3.5, 0, Math.PI * 2);
        fgCtx.strokeStyle = `rgba(240, 171, 252, ${a * 0.45})`;
        fgCtx.lineWidth = 1.2;
        fgCtx.stroke();
      }

      // 點擊主波紋附加第二道尾波與四向星芒高光
      if (!rp.isTrail && rp.r > 24) {
        fgCtx.beginPath();
        fgCtx.arc(rp.x, rp.y, rp.r * 0.68, 0, Math.PI * 2);
        fgCtx.strokeStyle = `rgba(125, 211, 252, ${a * 0.36})`;
        fgCtx.lineWidth = 1;
        fgCtx.stroke();
      }
    }

    // 5. 任務卡邊緣水光星芒微粒緩慢巡航
    updateTaskMotes(now);
  }

  function mainLoop(now) {
    if (!active) {
      rafId = 0;
      return;
    }
    if (!isPaused()) {
      stepWaterAndRender(now);
    }
    rafId = requestAnimationFrame(mainLoop);
  }

  /* ========================================================================
     9. 自訂設定按鈕圖示（銀色水滴稜鏡星月羅盤）
     ======================================================================== */
  function injectSettingsIcons() {
    const svgMarkup = `
      <svg class="sm-custom-gear" viewBox="0 0 36 36" aria-hidden="true">
        <defs>
          <linearGradient id="sm_gear_g" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="50%" stop-color="#7dd3fc"/>
            <stop offset="100%" stop-color="#e879f9"/>
          </linearGradient>
        </defs>
        <circle cx="18" cy="18" r="14" fill="rgba(15,24,58,0.52)" stroke="url(#sm_gear_g)" stroke-width="1.8"/>
        <circle cx="18" cy="18" r="9.5" fill="none" stroke="#bae6fd" stroke-opacity="0.52" stroke-width="1" stroke-dasharray="2.5 2.5"/>
        <path d="M18 4 L20.6 15.4 L32 18 L20.6 20.6 L18 32 L15.4 20.6 L4 18 L15.4 15.4 Z" fill="url(#sm_gear_g)"/>
        <circle cx="18" cy="18" r="3.2" fill="#0b1230" stroke="#ffffff" stroke-width="1.2"/>
      </svg>`;

    const targets = [
      document.getElementById("btn-open-settings"),
      ...document.querySelectorAll(".inline-gear-icon")
    ].filter(Boolean);

    targets.forEach((btn) => {
      if (!btn.querySelector(".sm-custom-gear")) {
        btn.insertAdjacentHTML("beforeend", svgMarkup);
      }
    });
  }

  function removeSettingsIcons() {
    document.querySelectorAll(".sm-custom-gear").forEach((el) => el.remove());
  }

  /* ========================================================================
     10. 今日任務卡邊緣水光星芒微粒
     ======================================================================== */
  function syncTaskMotes() {
    if (!active || (mediaQueryMotion && mediaQueryMotion.matches)) {
      clearTaskMotes();
      return;
    }
    const selector =
      "#task-wall-list > .task-item:not(.past-task):not(.achievement-task):not(.edit-mode-item):not(.dragging):not(.task-pop-out):not(.task-pop-in-prep)";
    const validCards = new Set(document.querySelectorAll(selector));

    // 移除已不存在或進入編輯/拖曳狀態卡片上的微粒
    taskMotes.forEach((data, card) => {
      if (!validCards.has(card)) {
        data.el.remove();
        if (taskResizeObserver) taskResizeObserver.unobserve(card);
        taskMotes.delete(card);
      }
    });

    validCards.forEach((card, idx) => {
      if (taskMotes.has(card)) return;
      const mote = document.createElement("div");
      mote.className = "sm-orbit-mote";
      mote.setAttribute("aria-hidden", "true");
      mote.innerHTML = `<svg viewBox="0 0 16 16" width="14" height="14"><path d="M8 0 L9.8 6.2 L16 8 L9.8 9.8 L8 16 L6.2 9.8 L0 8 L6.2 6.2 Z" fill="#e0f2fe"/></svg>`;
      card.appendChild(mote);
      if (taskResizeObserver) taskResizeObserver.observe(card);
      taskMotes.set(card, {
        el: mote,
        w: card.clientWidth || 280,
        h: card.clientHeight || 72,
        phase: (idx * 0.27) % 1,
        speed: 0.000048 + (idx % 3) * 0.000009
      });
    });
  }

  function updateTaskMotes(now) {
    taskMotes.forEach((m) => {
      const w = Math.max(40, m.w);
      const h = Math.max(30, m.h);
      const perim = 2 * (w + h);
      const dist = ((m.phase + now * m.speed) % 1) * perim;
      let x = 0;
      let y = 0;
      if (dist < w) {
        x = dist;
        y = 0;
      } else if (dist < w + h) {
        x = w;
        y = dist - w;
      } else if (dist < 2 * w + h) {
        x = w - (dist - (w + h));
        y = h;
      } else {
        x = 0;
        y = h - (dist - (2 * w + h));
      }
      const pulse = 0.55 + 0.45 * Math.sin(now * 0.004 + m.phase * 12);
      m.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${(0.75 + pulse * 0.35).toFixed(2)})`;
      m.el.style.opacity = pulse.toFixed(2);
    });
  }

  function clearTaskMotes() {
    taskMotes.forEach((data, card) => {
      data.el.remove();
      if (taskResizeObserver) taskResizeObserver.unobserve(card);
    });
    taskMotes.clear();
  }

  /* ========================================================================
     11. 主題掛載與卸載（嚴格隔離，切換零殘留）
     ======================================================================== */
  function handleResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (active) setupCanvases();
    }, 160);
  }

  function mountThemeRuntime() {
    if (active) return;
    active = true;
    ensureThemeStyle();

    rootLayer = document.createElement("div");
    rootLayer.id = `${THEME_ID}-runtime-root`;

    const bgWrap = document.createElement("div");
    bgWrap.className = "sm-stage-bg";
    bgWrap.setAttribute("aria-hidden", "true");
    bgCanvas = document.createElement("canvas");
    bgCanvas.className = "sm-water-canvas";
    bgCtx = bgCanvas.getContext("2d", { willReadFrequently: true });
    bgWrap.appendChild(bgCanvas);

    lensContainer = document.createElement("div");
    lensContainer.className = "sm-lens-container";
    lensContainer.setAttribute("aria-hidden", "true");

    const fgWrap = document.createElement("div");
    fgWrap.className = "sm-stage-fg";
    fgWrap.setAttribute("aria-hidden", "true");
    fgCanvas = document.createElement("canvas");
    fgCanvas.className = "sm-water-canvas";
    fgCtx = fgCanvas.getContext("2d");
    fgWrap.appendChild(fgCanvas);

    rootLayer.appendChild(bgWrap);
    rootLayer.appendChild(lensContainer);
    rootLayer.appendChild(fgWrap);
    document.body.appendChild(rootLayer);

    setupCanvases();
    injectSettingsIcons();

    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("resize", handleResize, { passive: true });

    if (typeof ResizeObserver === "function") {
      taskResizeObserver = new ResizeObserver((entries) => {
        entries.forEach((entry) => {
          const item = taskMotes.get(entry.target);
          if (item) {
            item.w = entry.target.clientWidth || item.w;
            item.h = entry.target.clientHeight || item.h;
          }
        });
      });
    }

    const taskList = document.getElementById("task-wall-list");
    if (taskList) {
      taskObserver = new MutationObserver(() => syncTaskMotes());
      taskObserver.observe(taskList, { childList: true, subtree: false, attributes: true, attributeFilter: ["class"] });
    }
    syncTaskMotes();

    // 開場送出一道輕柔水紋歡迎波
    if (!isPaused()) {
      disturbWater(window.innerWidth * 0.5, window.innerHeight * 0.35, 5, 130);
    }

    ambientTimer = performance.now();
    if (!rafId) rafId = requestAnimationFrame(mainLoop);
  }

  function unmountThemeRuntime() {
    if (!active) return;
    active = false;

    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    clearTimeout(resizeTimer);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("resize", handleResize);

    if (taskObserver) {
      taskObserver.disconnect();
      taskObserver = null;
    }
    clearTaskMotes();
    if (taskResizeObserver) {
      taskResizeObserver.disconnect();
      taskResizeObserver = null;
    }

    removeSettingsIcons();
    document.querySelectorAll(".task-item.sm-wave-bob").forEach((el) => {
      el.classList.remove("sm-wave-bob");
      el.style.removeProperty("--sm-bob-delay");
    });

    if (rootLayer) {
      rootLayer.remove();
      rootLayer = null;
    }
    bgCanvas = null;
    bgCtx = null;
    fgCanvas = null;
    fgCtx = null;
    lensContainer = null;
    bufCurr = null;
    bufPrev = null;
    srcPixels = null;
    outImageData = null;
    fgRipples = [];
  }

  function syncThemeState() {
    if (isThemeActive()) {
      mountThemeRuntime();
    } else {
      unmountThemeRuntime();
    }
  }

  function initRuntime() {
    if (runtimeInitialized) return;
    runtimeInitialized = true;
    ensureThemeStyle();

    if (window.matchMedia) {
      mediaQueryMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
      const onMotionChange = () => {
        if (active) syncTaskMotes();
      };
      if (mediaQueryMotion.addEventListener) {
        mediaQueryMotion.addEventListener("change", onMotionChange);
      }
    }

    themeObserver = new MutationObserver(() => syncThemeState());
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    if (document.body) {
      bodyObserver = new MutationObserver(() => {
        if (active && document.body.classList.contains("midnight-lock")) {
          fgRipples = [];
          if (fgCtx) fgCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        }
      });
      bodyObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", syncThemeState, { once: true });
    } else {
      syncThemeState();
    }
  }

  window.registerBabyStampTheme(THEME_ID, {
    getFrameHTML,
    getMedalHTML,
    getZeroMedalHTML,
    getCornerFlashSVG,
    drawExportBackground,
    drawExportAchievementCard,
    drawExportFrame
  });

  initRuntime();
})();
