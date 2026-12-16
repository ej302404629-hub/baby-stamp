(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  const THEME_ID = "starry-mirror";

  const BG_MEDIA = {
    enabled: false,
    video: `themes/${THEME_ID}/bg.mp4`,
    poster: `themes/${THEME_ID}/bg.png`,
    hideSvgSceneOnVideo: false
  };

  let frameSeq = 0;
  let medalSeq = 0;
  let flashSeq = 0;
  let runtimeInitialized = false;
  let active = false;

  // DOM & 渲染狀態（常駐手繪漣漪模式；保留真實水波程式不給切換）
  const RIPPLE_MODE_KEY = `${THEME_ID}-ripple-mode`;
  let rippleMode = "handdrawn";

  let rootLayer = null;
  let bgWrapEl = null;
  let pondSvgEl = null;
  let fishLayerEl = null;
  let foodLayerEl = null;
  let splashLayerEl = null;
  let rippleLayerEl = null;
  let rippleToggleBtn = null;
  let handRipples = [];
  let handSplashes = [];
  let foodPellets = [];
  let pondFishes = [];
  let pondW = 0;
  let pondH = 0;
  let lastLoopNow = 0;

  // 長按 1.5 秒撒飼料狀態
  let feedHoldTimer = 0;
  let feedHoldShowTimer = 0;
  let feedHoldPointerId = null;
  let feedHoldStartX = 0;
  let feedHoldStartY = 0;
  let feedHoldTracking = false;
  let feedHoldIndicator = null;

  // 任務牆荷葉青蛙狀態（同時間最多 2 隻）
  let frogJumpLayerEl = null;
  let pondFrogs = [];
  let frogSpawnCooldown = 3.2;
  let bgCanvas = null;
  let fgCanvas = null;
  let bgGL = null;
  let fgGL = null;
  let fallbackBgCtx = null;
  let fallbackFgCtx = null;
  let useWebGL = false;

  // 淺水物理模擬緩衝（9 點等向性波動方程）
  let simW = 0;
  let simH = 0;
  let bufCurr = null;
  let bufPrev = null;
  let waveTexData = null; // RGBA8: R=dHdx, G=dHdy, B=H, A=activity
  let waveEnergy = 0;
  let waveTexDirty = true;
  let bgImageEl = null;
  let bgImageReady = false;

  // 互動與浮力傾斜狀態
  let lastPointerX = -999;
  let lastPointerY = -999;
  let pointerActive = false;
  let ambientTimer = 0;
  let startTime = 0;
  let rafId = 0;
  let resizeTimer = 0;
  let floatCards = [];
  let cardsNeedRefresh = true;
  let lastCardRefresh = 0;
  let cardsSettled = true;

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
      html[data-theme="${THEME_ID}"] .sm-stage-bg {
        position: fixed;
        inset: 0;
        z-index: -2;
        pointer-events: none;
        overflow: hidden;
      }
      html[data-theme="${THEME_ID}"] .sm-stage-fg {
        position: fixed;
        inset: 0;
        z-index: -1;
        pointer-events: none;
        overflow: hidden;
      }
      html[data-theme="${THEME_ID}"] .sm-water-canvas,
      html[data-theme="${THEME_ID}"] .sm-pond-svg {
        width: 100%;
        height: 100%;
        display: block;
        background: transparent;
      }

      /* 任務卡邊緣露珠微粒（去影輕量化） */
      html[data-theme="${THEME_ID}"] .sm-orbit-mote {
        position: absolute;
        left: 0;
        top: 0;
        width: 10px;
        height: 10px;
        margin-left: -5px;
        margin-top: -5px;
        pointer-events: none;
        z-index: 3;
        will-change: transform, opacity;
      }

      /* 自訂設定按鈕：手繪蓮花 */
      html[data-theme="${THEME_ID}"] #btn-open-settings > svg:not(.sm-custom-gear),
      html[data-theme="${THEME_ID}"] .inline-gear-icon > svg:not(.sm-custom-gear) {
        display: none !important;
      }
      html[data-theme="${THEME_ID}"] .sm-custom-gear {
        width: 40px;
        height: 40px;
        display: block;
        animation: sm-lotus-sway 5.2s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .inline-gear-icon .sm-custom-gear {
        width: 24px;
        height: 24px;
      }
      @keyframes sm-lotus-sway {
        0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
        50% { transform: translate3d(0, -1.5px, 0) rotate(5deg); }
      }
      /* 左下角漣漪風格切換小按鈕 */
      /* 荷葉任務泡泡上的手繪俯視青蛙（2 倍大、隨任務牆同步捲動） */
      html[data-theme="${THEME_ID}"] .sm-task-frog {
        position: absolute;
        width: 56px;
        height: 56px;
        margin-left: -28px;
        margin-top: -28px;
        pointer-events: none;
        z-index: 6;
        transform-origin: center center;
        will-change: transform;
      }
      html[data-theme="${THEME_ID}"] .sm-frog-jump-layer {
        position: fixed;
        inset: 0;
        z-index: 15;
        pointer-events: none;
        overflow: hidden;
      }
      html[data-theme="${THEME_ID}"] .sm-jumping-frog {
        position: absolute;
        left: 0;
        top: 0;
        width: 64px;
        height: 64px;
        margin-left: -32px;
        margin-top: -32px;
        pointer-events: none;
        will-change: transform;
      }
      /* 長按 1.5 秒撒飼料手繪蓄力圈 */
      html[data-theme="${THEME_ID}"] .sm-feed-hold-ring {
        position: fixed;
        left: 0;
        top: 0;
        width: 54px;
        height: 54px;
        margin-left: -27px;
        margin-top: -27px;
        pointer-events: none;
        z-index: 16;
        opacity: 0;
        transition: opacity 0.16s ease;
      }
      html[data-theme="${THEME_ID}"] .sm-feed-hold-ring.is-visible {
        opacity: 1;
      }
      html[data-theme="${THEME_ID}"] .sm-feed-hold-ring circle.sm-hold-progress {
        stroke-dasharray: 138.2;
        stroke-dashoffset: 138.2;
        transform: rotate(-90deg);
        transform-origin: 27px 27px;
      }
      html[data-theme="${THEME_ID}"] .sm-feed-hold-ring.is-visible circle.sm-hold-progress {
        animation: sm-feed-charge 1.18s linear forwards;
      }
      @keyframes sm-feed-charge {
        from { stroke-dashoffset: 138.2; }
        to { stroke-dashoffset: 0; }
      }
      html[data-theme="${THEME_ID}"] .sm-ripple-toggle-btn {
        position: fixed;
        left: 12px;
        bottom: 14px;
        z-index: 30;
        pointer-events: auto;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 5px 10px;
        border-radius: 999px;
        border: 1.5px solid rgba(217, 249, 157, 0.65);
        background: rgba(14, 62, 46, 0.84);
        color: #f7fee7;
        font-size: 11px;
        font-weight: 700;
        line-height: 1;
        letter-spacing: 0.02em;
        cursor: pointer;
        user-select: none;
        -webkit-tap-highlight-color: transparent;
        transition: transform 0.14s ease, background 0.2s ease, border-color 0.2s ease;
      }
      html[data-theme="${THEME_ID}"] .sm-ripple-toggle-btn:active {
        transform: scale(0.94);
      }
      html[data-theme="${THEME_ID}"] .sm-ripple-toggle-btn[data-mode="handdrawn"] {
        background: rgba(44, 134, 68, 0.88);
        border-color: rgba(254, 240, 138, 0.82);
        color: #fefce8;
      }
      html[data-theme="${THEME_ID}"] .sm-ripple-toggle-btn svg {
        width: 14px;
        height: 14px;
        display: block;
        flex-shrink: 0;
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

      /* 深色模式對比補正（無模糊、無陰影） */
      html[data-theme="${THEME_ID}"] .simple-mode-bar {
        background: rgba(8, 34, 34, 0.78);
        border-color: rgba(190, 238, 148, 0.36);
        color: #f7fee7;
      }
      html[data-theme="${THEME_ID}"] .simple-mode-title {
        color: #ffffff;
        text-shadow: 0 1px 3px rgba(4, 20, 18, 0.85);
      }
      html[data-theme="${THEME_ID}"] .simple-goal-card {
        background: linear-gradient(135deg, rgba(12, 46, 38, 0.8), rgba(8, 34, 34, 0.82));
        border: 1px solid rgba(190, 238, 148, 0.42);
        color: #ffffff;
        text-shadow: 0 1px 3px rgba(4, 20, 18, 0.85);
      }
      html[data-theme="${THEME_ID}"] .simple-stamp-grid {
        background: rgba(9, 16, 40, 0.36);
        border: 1px solid rgba(165, 226, 255, 0.24);
      }
      html[data-theme="${THEME_ID}"] .simple-stamp-box {
        background: rgba(14, 24, 58, 0.42);
        border-color: rgba(165, 226, 255, 0.36);
        color: #d6e6ff;
      }
      html[data-theme="${THEME_ID}"] .simple-stamp-box.is-next {
        border-color: #7dd3fc;
        background: rgba(56, 189, 248, 0.24);
        box-shadow: 0 0 16px rgba(125, 211, 252, 0.44);
        color: #ffffff;
      }
      html[data-theme="${THEME_ID}"] .mode-switch-arrow {
        background: rgba(18, 32, 74, 0.58);
        color: #e0f2fe;
        border: 1px solid rgba(186, 230, 253, 0.42);
      }
      html[data-theme="${THEME_ID}"] .ach-filter-bar,
      html[data-theme="${THEME_ID}"] .ach-filter-wrap {
        background: rgba(12, 20, 50, 0.42);
        border-color: rgba(165, 226, 255, 0.28);
      }
      html[data-theme="${THEME_ID}"] .ach-filter-btn,
      html[data-theme="${THEME_ID}"] .ach-filter-chip {
        background: rgba(18, 30, 70, 0.5);
        color: #d4e6ff;
        border: 1px solid rgba(165, 226, 255, 0.32);
      }
      html[data-theme="${THEME_ID}"] .ach-filter-btn.active,
      html[data-theme="${THEME_ID}"] .ach-filter-chip.active {
        background: linear-gradient(135deg, rgba(56, 189, 248, 0.46), rgba(168, 85, 247, 0.52));
        color: #ffffff;
        border-color: rgba(224, 242, 254, 0.6);
      }
      html[data-theme="${THEME_ID}"] .modal-box input:not([type="checkbox"]):not([type="radio"]):not([type="color"]),
      html[data-theme="${THEME_ID}"] .modal-box textarea,
      html[data-theme="${THEME_ID}"] .modal-box select {
        background: rgba(8, 14, 36, 0.74);
        color: #f8fbff;
        border: 1px solid rgba(165, 226, 255, 0.36);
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

      @media (prefers-reduced-motion: reduce) {
        html[data-theme="${THEME_ID}"] .sm-custom-gear,
        html[data-theme="${THEME_ID}"] .sm-frame-twinkle {
          animation: none !important;
        }
        html[data-theme="${THEME_ID}"] .sm-orbit-mote {
          display: none !important;
        }
      }
    `;
  }

  /* ========================================================================
     1. 畫框：手繪荷塘「青竹荷韻框」（竹節邊框 + 四角荷葉小蓮花）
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
            <linearGradient id="sm_rt_${seq}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#bef264"/>
              <stop offset="28%" stop-color="#65a30d"/>
              <stop offset="68%" stop-color="#2f7d44"/>
              <stop offset="100%" stop-color="#14452f"/>
            </linearGradient>
          </defs>
          <rect x="0" y="1.5" width="300" height="15" rx="3" fill="url(#sm_rt_${seq})"/>
          <line x1="0" y1="4.2" x2="300" y2="4.2" stroke="#ecfccb" stroke-opacity="0.65" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
          <line x1="0" y1="15.5" x2="300" y2="15.5" stroke="#0c2e22" stroke-opacity="0.75" stroke-width="1.1" vector-effect="non-scaling-stroke"/>
          <g stroke="#14452f" stroke-opacity="0.7" stroke-width="1.6" vector-effect="non-scaling-stroke">
            <line x1="76" y1="1.5" x2="76" y2="16.5"/>
            <line x1="150" y1="1.5" x2="150" y2="16.5"/>
            <line x1="224" y1="1.5" x2="224" y2="16.5"/>
          </g>
          <g stroke="#d9f99d" stroke-opacity="0.72" stroke-width="1.1" vector-effect="non-scaling-stroke">
            <line x1="78.5" y1="2.2" x2="78.5" y2="15.8"/>
            <line x1="152.5" y1="2.2" x2="152.5" y2="15.8"/>
            <line x1="226.5" y1="2.2" x2="226.5" y2="15.8"/>
          </g>
        </svg>

        <svg class="wood-rail-bottom" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="sm_rb_${seq}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#14452f"/>
              <stop offset="32%" stop-color="#2f7d44"/>
              <stop offset="72%" stop-color="#65a30d"/>
              <stop offset="100%" stop-color="#bef264"/>
            </linearGradient>
          </defs>
          <rect x="0" y="1.5" width="300" height="15" rx="3" fill="url(#sm_rb_${seq})"/>
          <line x1="0" y1="2.5" x2="300" y2="2.5" stroke="#0c2e22" stroke-opacity="0.75" stroke-width="1.1" vector-effect="non-scaling-stroke"/>
          <line x1="0" y1="13.8" x2="300" y2="13.8" stroke="#ecfccb" stroke-opacity="0.62" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
          <g stroke="#14452f" stroke-opacity="0.7" stroke-width="1.6" vector-effect="non-scaling-stroke">
            <line x1="76" y1="1.5" x2="76" y2="16.5"/>
            <line x1="150" y1="1.5" x2="150" y2="16.5"/>
            <line x1="224" y1="1.5" x2="224" y2="16.5"/>
          </g>
          <g stroke="#d9f99d" stroke-opacity="0.72" stroke-width="1.1" vector-effect="non-scaling-stroke">
            <line x1="78.5" y1="2.2" x2="78.5" y2="15.8"/>
            <line x1="152.5" y1="2.2" x2="152.5" y2="15.8"/>
            <line x1="226.5" y1="2.2" x2="226.5" y2="15.8"/>
          </g>
        </svg>

        <svg class="wood-rail-left" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="sm_rl_${seq}" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#bef264"/>
              <stop offset="28%" stop-color="#65a30d"/>
              <stop offset="68%" stop-color="#2f7d44"/>
              <stop offset="100%" stop-color="#14452f"/>
            </linearGradient>
          </defs>
          <rect x="1.5" y="0" width="15" height="300" rx="3" fill="url(#sm_rl_${seq})"/>
          <line x1="4.2" y1="0" x2="4.2" y2="300" stroke="#ecfccb" stroke-opacity="0.62" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
          <line x1="15.5" y1="0" x2="15.5" y2="300" stroke="#0c2e22" stroke-opacity="0.75" stroke-width="1.1" vector-effect="non-scaling-stroke"/>
          <g stroke="#14452f" stroke-opacity="0.7" stroke-width="1.6" vector-effect="non-scaling-stroke">
            <line x1="1.5" y1="78" x2="16.5" y2="78"/>
            <line x1="1.5" y1="150" x2="16.5" y2="150"/>
            <line x1="1.5" y1="222" x2="16.5" y2="222"/>
          </g>
          <g stroke="#d9f99d" stroke-opacity="0.72" stroke-width="1.1" vector-effect="non-scaling-stroke">
            <line x1="2.2" y1="80.5" x2="15.8" y2="80.5"/>
            <line x1="2.2" y1="152.5" x2="15.8" y2="152.5"/>
            <line x1="2.2" y1="224.5" x2="15.8" y2="224.5"/>
          </g>
        </svg>

        <svg class="wood-rail-right" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="sm_rr_${seq}" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#14452f"/>
              <stop offset="32%" stop-color="#2f7d44"/>
              <stop offset="72%" stop-color="#65a30d"/>
              <stop offset="100%" stop-color="#bef264"/>
            </linearGradient>
          </defs>
          <rect x="1.5" y="0" width="15" height="300" rx="3" fill="url(#sm_rr_${seq})"/>
          <line x1="2.5" y1="0" x2="2.5" y2="300" stroke="#0c2e22" stroke-opacity="0.75" stroke-width="1.1" vector-effect="non-scaling-stroke"/>
          <line x1="13.8" y1="0" x2="13.8" y2="300" stroke="#ecfccb" stroke-opacity="0.62" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
          <g stroke="#14452f" stroke-opacity="0.7" stroke-width="1.6" vector-effect="non-scaling-stroke">
            <line x1="1.5" y1="78" x2="16.5" y2="78"/>
            <line x1="1.5" y1="150" x2="16.5" y2="150"/>
            <line x1="1.5" y1="222" x2="16.5" y2="222"/>
          </g>
          <g stroke="#d9f99d" stroke-opacity="0.72" stroke-width="1.1" vector-effect="non-scaling-stroke">
            <line x1="2.2" y1="80.5" x2="15.8" y2="80.5"/>
            <line x1="2.2" y1="152.5" x2="15.8" y2="152.5"/>
            <line x1="2.2" y1="224.5" x2="15.8" y2="224.5"/>
          </g>
        </svg>

        ${renderCornerSVG("wood-corner-tl", seq, "tl", tw)}
        ${renderCornerSVG("wood-corner-tr", seq, "tr", tw2)}
        ${renderCornerSVG("wood-corner-bl", seq, "bl", tw2)}
        ${renderCornerSVG("wood-corner-br", seq, "br", tw)}
      </div>`;
  }

  function renderCornerSVG(cls, seq, pos, twinkleClass) {
    const rotMap = { tl: "", tr: "translate(44 0) scale(-1 1)", bl: "translate(0 44) scale(1 -1)", br: "translate(44 44) scale(-1 -1)" };
    const leafGid = `sm_cl_${pos}_${seq}`;
    const lotusGid = `sm_cf_${pos}_${seq}`;
    return `
      <svg class="wood-corner ${cls}" viewBox="0 0 44 44" overflow="visible">
        <defs>
          <radialGradient id="${leafGid}" cx="35%" cy="35%" r="72%">
            <stop offset="0%" stop-color="#bef264"/>
            <stop offset="55%" stop-color="#4d9e48"/>
            <stop offset="100%" stop-color="#1b5e3a"/>
          </radialGradient>
          <linearGradient id="${lotusGid}" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stop-color="#f97316"/>
            <stop offset="56%" stop-color="#fb7185"/>
            <stop offset="100%" stop-color="#ffedd5"/>
          </linearGradient>
        </defs>
        <g transform="${rotMap[pos]}">
          <!-- 角落小荷葉托底 -->
          <path d="M12 12 L25 9 C27 17 22 25 14 26 C6 27 0 21 0 13 C0 5 6 0 14 0 C20 0 24 3 25 7 Z"
                fill="url(#${leafGid})" stroke="#14452f" stroke-width="1.1"/>
          <path d="M12 12 Q6 8 2 12 M12 12 Q8 18 6 23 M12 12 Q18 18 21 21" fill="none" stroke="#ecfccb" stroke-opacity="0.52" stroke-width="0.9" stroke-linecap="round"/>
          <!-- 角落綻放小蓮花 -->
          <g class="${twinkleClass}" transform="translate(11 11)">
            <path d="M0 0 C-4 -5 -3 -11 0 -13 C3 -11 4 -5 0 0 Z" transform="rotate(-35)" fill="url(#${lotusGid})"/>
            <path d="M0 0 C-4 -5 -3 -11 0 -13 C3 -11 4 -5 0 0 Z" transform="rotate(35)" fill="url(#${lotusGid})"/>
            <path d="M0 0 C-4 -5 -3 -11 0 -13 C3 -11 4 -5 0 0 Z" transform="rotate(105)" fill="url(#${lotusGid})"/>
            <path d="M0 0 C-4 -5 -3 -11 0 -13 C3 -11 4 -5 0 0 Z" transform="rotate(175)" fill="url(#${lotusGid})"/>
            <path d="M0 0 C-4 -5 -3 -11 0 -13 C3 -11 4 -5 0 0 Z" transform="rotate(245)" fill="url(#${lotusGid})"/>
            <circle cx="0" cy="0" r="3.4" fill="#fde047" stroke="#ea580c" stroke-width="0.8"/>
          </g>
          <!-- 葉尖露珠 -->
          <circle cx="24" cy="18" r="2" fill="#ecfccb"/>
          <circle cx="23.4" cy="17.4" r="0.7" fill="#ffffff"/>
        </g>
      </svg>`;
  }

  /* ========================================================================
     2. 當日獎章（盛開荷花荷葉獎章）/ 零章獎章（靜謐荷葉花苞）/ 角落閃光
     ======================================================================== */
  function getMedalHTML(count) {
    const seq = ++medalSeq;
    const textStr = String(count ?? 0);
    const fontSize = textStr.length >= 3 ? 20 : (textStr.length === 2 ? 26 : 31);

    return `<div class="history-medal-badge" aria-label="當日獲得 ${escapeHTML(textStr)} 章"><svg viewBox="0 0 96 112" aria-hidden="true">
      <defs>
        <radialGradient id="sm_m_pad_${seq}" cx="35%" cy="32%" r="72%">
          <stop offset="0%" stop-color="#bef264"/>
          <stop offset="54%" stop-color="#4ea846"/>
          <stop offset="100%" stop-color="#1b5e3a"/>
        </radialGradient>
        <linearGradient id="sm_m_po_${seq}" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stop-color="#ea580c"/>
          <stop offset="52%" stop-color="#fb7185"/>
          <stop offset="100%" stop-color="#fed7aa"/>
        </linearGradient>
        <linearGradient id="sm_m_pi_${seq}" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stop-color="#f97316"/>
          <stop offset="56%" stop-color="#fda4af"/>
          <stop offset="100%" stop-color="#fff7ed"/>
        </linearGradient>
        <radialGradient id="sm_m_core_${seq}" cx="42%" cy="34%" r="68%">
          <stop offset="0%" stop-color="#fef9c3"/>
          <stop offset="52%" stop-color="#facc15"/>
          <stop offset="100%" stop-color="#d97706"/>
        </radialGradient>
      </defs>
      <!-- 水面手繪同心圈 -->
      <ellipse cx="48" cy="100" rx="34" ry="7" fill="none" stroke="#d9f99d" stroke-opacity="0.55" stroke-width="1.6"/>
      <ellipse cx="48" cy="100" rx="22" ry="4" fill="none" stroke="#fed7aa" stroke-opacity="0.5" stroke-width="1.2"/>

      <!-- 頂部嫩綠葉蒂環 -->
      <circle cx="48" cy="14" r="6" fill="none" stroke="#bef264" stroke-width="2.6"/>
      <path d="M48 6 C51 2 57 3 56 8 C54 10 50 10 48 8 Z" fill="#84cc16"/>

      <!-- 底層亮綠荷葉托盤（帶缺口與葉脈） -->
      <path d="M48 60 L82 48 C86 64 78 86 60 93 C40 100 18 90 13 70 C8 50 19 29 39 24 C56 20 74 28 81 42 Z"
            fill="url(#sm_m_pad_${seq})" stroke="#14532d" stroke-width="2.2"/>
      <g stroke="#ecfccb" stroke-opacity="0.44" stroke-width="1.3" stroke-linecap="round">
        <line x1="48" y1="60" x2="22" y2="48"/>
        <line x1="48" y1="60" x2="21" y2="73"/>
        <line x1="48" y1="60" x2="42" y2="91"/>
        <line x1="48" y1="60" x2="67" y2="85"/>
        <line x1="48" y1="60" x2="44" y2="28"/>
        <line x1="48" y1="60" x2="67" y2="34"/>
      </g>

      <!-- 盛開粉橘蓮花外瓣 -->
      <g transform="translate(48 60)">
        <path d="M0 0 C-11 -12 -10 -28 0 -35 C10 -28 11 -12 0 0 Z" transform="rotate(0)" fill="url(#sm_m_po_${seq})" stroke="#9a3412" stroke-opacity="0.35" stroke-width="1"/>
        <path d="M0 0 C-11 -12 -10 -28 0 -35 C10 -28 11 -12 0 0 Z" transform="rotate(45)" fill="url(#sm_m_po_${seq})" stroke="#9a3412" stroke-opacity="0.35" stroke-width="1"/>
        <path d="M0 0 C-11 -12 -10 -28 0 -35 C10 -28 11 -12 0 0 Z" transform="rotate(90)" fill="url(#sm_m_po_${seq})" stroke="#9a3412" stroke-opacity="0.35" stroke-width="1"/>
        <path d="M0 0 C-11 -12 -10 -28 0 -35 C10 -28 11 -12 0 0 Z" transform="rotate(135)" fill="url(#sm_m_po_${seq})" stroke="#9a3412" stroke-opacity="0.35" stroke-width="1"/>
        <path d="M0 0 C-11 -12 -10 -28 0 -35 C10 -28 11 -12 0 0 Z" transform="rotate(180)" fill="url(#sm_m_po_${seq})" stroke="#9a3412" stroke-opacity="0.35" stroke-width="1"/>
        <path d="M0 0 C-11 -12 -10 -28 0 -35 C10 -28 11 -12 0 0 Z" transform="rotate(225)" fill="url(#sm_m_po_${seq})" stroke="#9a3412" stroke-opacity="0.35" stroke-width="1"/>
        <path d="M0 0 C-11 -12 -10 -28 0 -35 C10 -28 11 -12 0 0 Z" transform="rotate(270)" fill="url(#sm_m_po_${seq})" stroke="#9a3412" stroke-opacity="0.35" stroke-width="1"/>
        <path d="M0 0 C-11 -12 -10 -28 0 -35 C10 -28 11 -12 0 0 Z" transform="rotate(315)" fill="url(#sm_m_po_${seq})" stroke="#9a3412" stroke-opacity="0.35" stroke-width="1"/>

        <!-- 蓮花內瓣 -->
        <path d="M0 0 C-9 -10 -8 -22 0 -28 C8 -22 9 -10 0 0 Z" transform="rotate(22.5)" fill="url(#sm_m_pi_${seq})" stroke="#c2410c" stroke-opacity="0.28" stroke-width="0.9"/>
        <path d="M0 0 C-9 -10 -8 -22 0 -28 C8 -22 9 -10 0 0 Z" transform="rotate(82.5)" fill="url(#sm_m_pi_${seq})" stroke="#c2410c" stroke-opacity="0.28" stroke-width="0.9"/>
        <path d="M0 0 C-9 -10 -8 -22 0 -28 C8 -22 9 -10 0 0 Z" transform="rotate(142.5)" fill="url(#sm_m_pi_${seq})" stroke="#c2410c" stroke-opacity="0.28" stroke-width="0.9"/>
        <path d="M0 0 C-9 -10 -8 -22 0 -28 C8 -22 9 -10 0 0 Z" transform="rotate(202.5)" fill="url(#sm_m_pi_${seq})" stroke="#c2410c" stroke-opacity="0.28" stroke-width="0.9"/>
        <path d="M0 0 C-9 -10 -8 -22 0 -28 C8 -22 9 -10 0 0 Z" transform="rotate(262.5)" fill="url(#sm_m_pi_${seq})" stroke="#c2410c" stroke-opacity="0.28" stroke-width="0.9"/>
        <path d="M0 0 C-9 -10 -8 -22 0 -28 C8 -22 9 -10 0 0 Z" transform="rotate(322.5)" fill="url(#sm_m_pi_${seq})" stroke="#c2410c" stroke-opacity="0.28" stroke-width="0.9"/>

        <!-- 金黃花心底座 -->
        <circle cx="0" cy="0" r="20" fill="url(#sm_m_core_${seq})" stroke="#fff7ed" stroke-width="2.2"/>
        <circle cx="0" cy="0" r="16.5" fill="none" stroke="#b45309" stroke-opacity="0.45" stroke-width="1" stroke-dasharray="3 2.5"/>
      </g>

      <!-- 荷葉露珠 -->
      <circle cx="24" cy="40" r="2.6" fill="#ecfccb"/>
      <circle cx="23.2" cy="39.2" r="0.9" fill="#ffffff"/>

      <!-- 獎章數字 -->
      <text x="48" y="69" text-anchor="middle" font-size="${fontSize}" font-weight="900"
            fill="#ffffff" stroke="#7c2d12" stroke-width="3" paint-order="stroke"
            font-family="system-ui, -apple-system, sans-serif">${escapeHTML(textStr)}</text>
    </svg></div>`;
  }

  function getZeroMedalHTML() {
    const seq = ++medalSeq;
    return `<div class="history-medal-badge history-medal-zero" aria-label="當日獲得 0 章"><svg viewBox="0 0 96 112" aria-hidden="true">
      <defs>
        <radialGradient id="sm_z_pad_${seq}" cx="40%" cy="36%" r="68%">
          <stop offset="0%" stop-color="#6da672"/>
          <stop offset="60%" stop-color="#2e6b54"/>
          <stop offset="100%" stop-color="#153e38"/>
        </radialGradient>
        <linearGradient id="sm_z_bud_${seq}" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stop-color="#fb7185"/>
          <stop offset="55%" stop-color="#fecdd3"/>
          <stop offset="100%" stop-color="#fff1f2"/>
        </linearGradient>
      </defs>
      <!-- 靜謐水圈 -->
      <ellipse cx="48" cy="88" rx="28" ry="6" fill="none" stroke="#99f6e4" stroke-opacity="0.42" stroke-width="1.3"/>
      <ellipse cx="48" cy="92" rx="16" ry="3.2" fill="none" stroke="#d9f99d" stroke-opacity="0.34" stroke-width="1"/>

      <!-- 靜謐青綠小荷葉 -->
      <path d="M48 60 L77 51 C80 65 73 83 57 88 C40 94 21 85 17 68 C13 50 23 33 40 29 C55 25 70 33 76 45 Z"
            fill="url(#sm_z_pad_${seq})" stroke="#a7f3d0" stroke-opacity="0.45" stroke-width="1.8"/>
      <g stroke="#d1fae5" stroke-opacity="0.3" stroke-width="1.1" stroke-linecap="round">
        <line x1="48" y1="60" x2="25" y2="54"/>
        <line x1="48" y1="60" x2="28" y2="75"/>
        <line x1="48" y1="60" x2="50" y2="85"/>
        <line x1="48" y1="60" x2="66" y2="77"/>
        <line x1="48" y1="60" x2="45" y2="34"/>
      </g>

      <!-- 含苞未放的小蓮花苞 -->
      <g transform="translate(48 61)">
        <path d="M0 10 C-11 7 -13 -6 0 -18 C13 -6 11 7 0 10 Z" fill="url(#sm_z_bud_${seq})" stroke="#9f1239" stroke-opacity="0.35" stroke-width="1.1"/>
        <path d="M0 10 C-6 6 -6 -6 0 -17 C6 -6 6 6 0 10 Z" fill="#fff1f2" fill-opacity="0.65"/>
        <path d="M-8 6 C-4 12 4 12 8 6 C4 9 -4 9 -8 6 Z" fill="#4d7c0f"/>
      </g>

      <!-- 小露珠 -->
      <circle cx="31" cy="46" r="2.1" fill="#ecfccb" fill-opacity="0.82"/>
      <circle cx="30.4" cy="45.4" r="0.7" fill="#ffffff"/>
    </svg></div>`;
  }

  function getCornerFlashSVG(idx = 0) {
    const gid = `sm_fl_${idx}_${++flashSeq}`;
    return `<svg viewBox="0 0 60 60" aria-hidden="true">
      <defs>
        <radialGradient id="${gid}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fef9c3"/>
          <stop offset="44%" stop-color="#bef264"/>
          <stop offset="78%" stop-color="#fb7185" stop-opacity="0.55"/>
          <stop offset="100%" stop-color="#fb7185" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="30" cy="30" r="24" fill="url(#${gid})"/>
      <circle cx="30" cy="30" r="15" fill="none" stroke="#ecfccb" stroke-opacity="0.72" stroke-width="1.4"/>
      <path d="M30 6 L34 25 L54 30 L34 35 L30 54 L26 35 L6 30 L26 25 Z" fill="#ffffff"/>
    </svg>`;
  }

  /* ========================================================================
     3. 匯出背景、成就卡與畫框（靜態 Canvas）
     ======================================================================== */
  function paintStaticStarryMirror(ctx, width, height, withFrozenRipples) {
    // 手繪荷花池青碧水面底層
    const bgGrad = ctx.createLinearGradient(0, 0, width * 0.35, height);
    bgGrad.addColorStop(0, "#103a45");
    bgGrad.addColorStop(0.35, "#1d6368");
    bgGrad.addColorStop(0.68, "#144954");
    bgGrad.addColorStop(1, "#0b2c38");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 水面天光與深淺水影
    const dapples = [
      { x: width * 0.45, y: height * 0.16, r: Math.max(width, height) * 0.42, c0: "rgba(180, 224, 186, 0.34)", c1: "rgba(180, 224, 186, 0)" },
      { x: width * 0.24, y: height * 0.48, r: Math.max(width, height) * 0.38, c0: "rgba(94, 176, 165, 0.28)", c1: "rgba(94, 176, 165, 0)" },
      { x: width * 0.72, y: height * 0.62, r: Math.max(width, height) * 0.44, c0: "rgba(8, 35, 48, 0.48)", c1: "rgba(8, 35, 48, 0)" }
    ];
    dapples.forEach((d) => {
      const g = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r);
      g.addColorStop(0, d.c0);
      g.addColorStop(1, d.c1);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    });

    // 靜態水波圈與飄浮花瓣
    if (withFrozenRipples) {
      const centers = [
        { x: width * 0.52, y: height * 0.44, base: width * 0.05 },
        { x: width * 0.28, y: height * 0.68, base: width * 0.04 }
      ];
      centers.forEach((c) => {
        for (let k = 1; k <= 3; k++) {
          ctx.beginPath();
          ctx.ellipse(c.x, c.y, c.base * k, c.base * k * 0.88, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(218, 245, 228, ${0.28 - k * 0.07})`;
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
    paintStaticStarryMirror(ctx, width, height, true);
  }

  async function drawExportAchievementCard(ctx, rect, info, helpers) {
    const { x, y, width, height, radius } = rect;
    const idx = info && typeof info.index === "number" ? info.index : 0;
    const isRose = Boolean(info && (info.isSimpleGoal || (info.ach && info.ach.isSimpleGoal)));

    ctx.save();
    ctx.shadowColor = isRose ? "rgba(180, 83, 9, 0.34)" : "rgba(159, 18, 57, 0.32)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    helpers.drawRoundRect(ctx, x, y, width, height, radius);
    const baseGrad = ctx.createLinearGradient(x, y, x + width, y + height);
    if (isRose) {
      baseGrad.addColorStop(0, "rgba(245, 158, 56, 0.94)");
      baseGrad.addColorStop(0.55, "rgba(224, 114, 52, 0.92)");
      baseGrad.addColorStop(1, "rgba(190, 84, 46, 0.94)");
    } else {
      baseGrad.addColorStop(0, "rgba(244, 128, 102, 0.92)");
      baseGrad.addColorStop(0.52, "rgba(224, 84, 100, 0.92)");
      baseGrad.addColorStop(1, "rgba(188, 64, 86, 0.94)");
    }
    ctx.fillStyle = baseGrad;
    ctx.fill();
    ctx.restore();

    ctx.save();
    helpers.drawRoundRect(ctx, x, y, width, height, radius);
    ctx.clip();
    const cx = idx % 2 === 0 ? x + width * 0.84 : x + width * 0.16;
    const cy = idx % 2 === 0 ? y + height * 0.24 : y + height * 0.78;
    ctx.strokeStyle = "rgba(254, 240, 138, 0.38)";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(
        cx + Math.cos(ang + 0.12) * width * 0.42,
        cy + Math.sin(ang + 0.12) * height * 0.6,
        cx + Math.cos(ang) * width * 0.95,
        cy + Math.sin(ang) * width * 0.95
      );
      ctx.stroke();
    }
    // 角落盛開蓮花紋飾
    for (let p = 0; p < 6; p++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((p * Math.PI) / 3);
      ctx.fillStyle = "rgba(255, 241, 242, 0.42)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(6, -10, 0, -20);
      ctx.quadraticCurveTo(-6, -10, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = "rgba(253, 224, 71, 0.72)";
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    helpers.drawRoundRect(ctx, x, y, width, height, radius);
    ctx.strokeStyle = isRose ? "rgba(254, 249, 195, 0.9)" : "rgba(254, 240, 138, 0.84)";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    return {
      titleColor: "#ffffff",
      metaColor: "#fef9c3",
      textShadowColor: "rgba(108, 24, 28, 0.86)",
      tagBg: "rgba(124, 28, 34, 0.34)",
      tagBorder: "rgba(254, 240, 138, 0.76)",
      tagColor: "#fffbeb",
      badgeBg: "rgba(136, 32, 36, 0.88)",
      badgeBorder: "#fde047",
      badgeShadow: "rgba(120, 24, 28, 0.36)"
    };
  }

  async function drawExportFrame(ctx, rect, helpers) {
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
     4. WebGL 光學水鏡著色器（背景即時折射 + 前景 3D 液態高光陰影）
     ======================================================================== */
  const VERT_SRC = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const FRAG_BG_SRC = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif

    varying vec2 v_uv;
    uniform sampler2D u_wave;
    uniform vec2 u_res;
    uniform vec2 u_texel;
    uniform float u_time;
    uniform sampler2D u_bgTex;
    uniform float u_hasBgTex;
    uniform vec2 u_bgSize;

    const float ZERO_B = 128.0 / 255.0;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    // 銳利解析度無損星場（支援波紋經過時的光學彎曲與閃爍）
    vec3 starLayer(vec2 uv, float scale, float t, float seedOffset) {
      vec2 gv = uv * scale;
      vec2 id = floor(gv);
      vec2 f = fract(gv) - 0.5;
      float r = hash21(id + seedOffset);
      if (r < 0.72) return vec3(0.0);

      vec2 offset = vec2(hash21(id * 1.7 + seedOffset) - 0.5, hash21(id * 2.9 + seedOffset) - 0.5) * 0.68;
      vec2 d = f - offset;
      float dist = length(d);
      float size = mix(0.018, 0.055, fract(r * 19.3));
      float core = smoothstep(size, 0.0, dist);
      float halo = exp(-dist * 14.0) * 0.42;

      // 亮星十字星芒
      float crossFlare = 0.0;
      if (r > 0.93) {
        float ax = exp(-abs(d.x) * 48.0) * exp(-abs(d.y) * 9.0);
        float ay = exp(-abs(d.y) * 48.0) * exp(-abs(d.x) * 9.0);
        crossFlare = (ax + ay) * 0.68;
      }

      float twinkle = 0.72 + 0.28 * sin(t * (1.8 + fract(r * 7.1) * 2.6) + r * 40.0);
      vec3 col = mix(vec3(0.75, 0.92, 1.0), vec3(0.98, 0.78, 1.0), fract(r * 31.7));
      col = mix(col, vec3(1.0), 0.45);
      return col * (core * 1.45 + halo + crossFlare) * twinkle;
    }

    // 暮光銀河天鏡底圖（含極光絲帶、彎月與水面月光柱、星圖微格）
    vec3 sampleStarryMirror(vec2 uv, float t) {
      float aspect = u_res.x / max(u_res.y, 1.0);
      vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);

      // 1. 深暮光天鏡漸層
      vec3 topCol = vec3(0.025, 0.042, 0.125);
      vec3 midCol = vec3(0.068, 0.115, 0.275);
      vec3 vioCol = vec3(0.165, 0.105, 0.345);
      vec3 botCol = vec3(0.035, 0.058, 0.165);
      vec3 col = mix(topCol, midCol, smoothstep(0.0, 0.44, uv.y));
      col = mix(col, vioCol, smoothstep(0.36, 0.72, uv.y) * 0.85);
      col = mix(col, botCol, smoothstep(0.68, 1.0, uv.y));

      // 2. 高對比流動極光與銀河光絲（水波掃過時彎曲感極強）
      float diag = p.x * 0.72 + p.y * 0.68;
      float w1 = sin(p.y * 5.2 - t * 0.24 + sin(p.x * 3.1 + t * 0.14) * 1.15);
      float w2 = sin(p.x * 4.6 + p.y * 3.4 + t * 0.19);
      float ribbon1 = exp(-abs(diag - 0.05 + w1 * 0.14) * 7.5);
      float ribbon2 = exp(-abs(diag + 0.18 + w2 * 0.12) * 8.5);
      float silk1 = pow(max(0.0, 1.0 - abs(diag - 0.05 + w1 * 0.14) * 3.2), 4.0);
      float silk2 = pow(max(0.0, 1.0 - abs(diag + 0.18 + w2 * 0.12) * 3.6), 4.5);

      col += vec3(0.18, 0.68, 0.98) * (ribbon1 * 0.28 + silk1 * 0.34);
      col += vec3(0.76, 0.36, 0.96) * (ribbon2 * 0.26 + silk2 * 0.30);
      col += vec3(0.95, 0.48, 0.82) * exp(-length(p - vec2(0.06, 0.18)) * 2.4) * 0.18;

      // 3. 天空之鏡水平微光帶 + 細緻水鏡格紋焦散底光
      float horizon = exp(-abs(uv.y - 0.64) * 16.0);
      col += vec3(0.42, 0.76, 1.0) * horizon * 0.16;

      // 極淡星象水波反光線（增加暗部折射可視度）
      float shimmerGrid = pow(0.5 + 0.5 * sin(p.x * 26.0 + w1 * 1.4) * cos(p.y * 26.0 - w2 * 1.2), 6.0);
      col += vec3(0.32, 0.62, 0.95) * shimmerGrid * 0.065;

      // 4. 彎月與垂直月光水柱倒影（水波經過時會碎裂成液態銀弧！）
      vec2 moonPos = vec2(0.28 * aspect, -0.33);
      vec2 mp = p - moonPos;
      float mDist = length(mp);
      float moonDisc = smoothstep(0.062, 0.056, mDist);
      float moonCut = smoothstep(0.054, 0.048, length(mp - vec2(0.024, -0.014)));
      float crescent = clamp(moonDisc - moonCut, 0.0, 1.0);
      float moonHalo = exp(-mDist * 5.2) * 0.42 + exp(-mDist * 16.0) * 0.45;
      col += vec3(0.68, 0.88, 1.0) * moonHalo;
      col += vec3(0.98, 0.99, 1.0) * crescent * 1.15;

      // 月光在水面的垂直倒影光柱
      float belowMoon = smoothstep(-0.27, -0.18, p.y);
      float colWidth = 0.045 + max(0.0, p.y + 0.26) * 0.14;
      float moonBeam = exp(-abs(mp.x) / colWidth) * belowMoon * exp(-max(0.0, p.y + 0.26) * 1.65);
      float beamBands = 0.68 + 0.32 * sin(p.y * 65.0 - t * 1.2 + mp.x * 18.0);
      col += vec3(0.62, 0.86, 1.0) * moonBeam * beamBands * 0.38;

      // 5. 多層銳利星場
      vec2 sp = vec2(uv.x * aspect, uv.y);
      col += starLayer(sp, 11.0, t, 1.3);
      col += starLayer(sp + vec2(0.37, 0.19), 21.0, t, 7.9) * 0.78;
      col += starLayer(sp + vec2(0.11, 0.63), 36.0, t, 19.4) * 0.46;

      return col;
    }

    vec2 mirrorUV(vec2 u) {
      return abs(fract(u * 0.5 + 0.5) * 2.0 - 1.0);
    }

    vec2 coverUV(vec2 uv) {
      float screenAspect = u_res.x / max(u_res.y, 1.0);
      float imgAspect = u_bgSize.x / max(u_bgSize.y, 1.0);
      vec2 c = uv - 0.5;
      if (screenAspect > imgAspect) {
        c.y *= imgAspect / screenAspect;
      } else {
        c.x *= screenAspect / imgAspect;
      }
      return clamp(c + 0.5, 0.001, 0.999);
    }

    vec3 sampleBg(vec2 uv, float t) {
      if (u_hasBgTex > 0.5) {
        return texture2D(u_bgTex, coverUV(uv)).rgb;
      }
      return sampleStarryMirror(uv, t);
    }

    void main() {
      vec4 w = texture2D(u_wave, v_uv);
      float dx = (w.r - ZERO_B) * 2.0;
      float dy = (w.g - ZERO_B) * 2.0;
      float h  = (w.b - ZERO_B) * 2.0;
      float slopeMag = length(vec2(dx, dy));

      // 真實天空鏡面反射：底圖受水面法線偏折 2θ，光影隨波面劇烈拉扯碎裂
      vec3 N = normalize(vec3(-dx * 4.4, -dy * 4.4, 1.0));
      vec3 R = reflect(vec3(0.0, 0.0, -1.0), N);
      vec2 reflShift = R.xy * 0.25;
      vec2 baseUV = mirrorUV(v_uv + reflShift);

      vec3 col = sampleBg(baseUV, u_time);

      // 效能最佳化：僅在有明顯水波斜率時才啟用 RGB 稜鏡分離反射，靜止區省 60% GPU 運算
      if (slopeMag > 0.015) {
        float dispAmt = smoothstep(0.015, 0.075, slopeMag);
        float colR = sampleBg(mirrorUV(v_uv + reflShift * 1.11), u_time).r;
        float colB = sampleBg(mirrorUV(v_uv + reflShift * 0.89), u_time).b;
        col.r = mix(col.r, colR, dispAmt);
        col.b = mix(col.b, colB, dispAmt);
      }

      // 鏡面菲涅爾與亮星碎光：波峰讓被倒映的亮星、月光與極光產生真實液態閃爍
      float waveMask = smoothstep(0.005, 0.06, slopeMag + abs(h) * 0.45);
      float fresnel = pow(1.0 - max(N.z, 0.0), 2.1);
      vec3 brightSky = max(col - vec3(0.36), vec3(0.0));
      col += brightSky * (waveMask * 0.65 + fresnel * 0.9);

      // 纖細液態月光火花（取代厚重塑膠反光）
      vec3 V = vec3(0.0, 0.0, 1.0);
      vec3 L1 = normalize(vec3(0.46, -0.58, 0.67));
      vec3 H1 = normalize(L1 + V);
      vec3 L2 = normalize(vec3(-0.52, 0.42, 0.74));
      vec3 H2 = normalize(L2 + V);

      float specGlint = pow(max(dot(N, H1), 0.0), 132.0) * 1.15 * waveMask;
      float specAurora = pow(max(dot(N, H2), 0.0), 56.0) * 0.34 * waveMask;
      float gentleContrast = clamp((dot(N, L1) - 0.67) * 0.32, -0.14, 0.16) * waveMask;
      col *= (1.0 + gentleContrast);

      col += vec3(0.94, 0.99, 1.0) * specGlint;
      col += vec3(0.86, 0.64, 1.0) * specAurora;
      col += vec3(0.28, 0.56, 0.92) * fresnel * 0.22;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `;

  const FRAG_FG_SRC = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif

    varying vec2 v_uv;
    uniform sampler2D u_wave;
    uniform vec2 u_texel;

    const float ZERO_B = 128.0 / 255.0;

    void main() {
      vec4 w = texture2D(u_wave, v_uv);
      float dx = (w.r - ZERO_B) * 2.0;
      float dy = (w.g - ZERO_B) * 2.0;
      float slopeMag = length(vec2(dx, dy));
      float mask = smoothstep(0.012, 0.09, slopeMag);
      if (mask <= 0.001) {
        gl_FragColor = vec4(0.0);
        return;
      }

      float hL = texture2D(u_wave, v_uv - vec2(u_texel.x, 0.0)).b - ZERO_B;
      float hR = texture2D(u_wave, v_uv + vec2(u_texel.x, 0.0)).b - ZERO_B;
      float hU = texture2D(u_wave, v_uv - vec2(0.0, u_texel.y)).b - ZERO_B;
      float hD = texture2D(u_wave, v_uv + vec2(0.0, u_texel.y)).b - ZERO_B;
      float lap = (hL + hR + hU + hD) - 4.0 * (w.b - ZERO_B);
      float caustic = clamp(-lap * 6.5, 0.0, 1.0);

      vec3 N = normalize(vec3(-dx * 3.4, -dy * 3.4, 1.0));
      vec3 V = vec3(0.0, 0.0, 1.0);
      vec3 L1 = normalize(vec3(0.46, -0.58, 0.67));
      vec3 H1 = normalize(L1 + V);
      vec3 L2 = normalize(vec3(-0.52, 0.42, 0.74));
      vec3 H2 = normalize(L2 + V);

      // 輕盈清透的鏡面液光（保留波紋掃過卡片的感覺，不再像厚重灰環遮字）
      float spec1 = pow(max(dot(N, H1), 0.0), 116.0) * 1.05;
      float spec2 = pow(max(dot(N, H2), 0.0), 46.0) * 0.36;
      float rim   = smoothstep(0.06, 0.46, slopeMag) * 0.12;
      float shadow = clamp((0.66 - dot(N, L1)) * 1.05, 0.0, 1.0);

      vec3 rawHi =
        vec3(0.96, 1.0, 0.95) * spec1 +
        vec3(0.76, 0.96, 0.84) * spec2 +
        vec3(0.56, 0.88, 0.82) * (caustic * 0.28 + rim);

      float hiMax = max(rawHi.r, max(rawHi.g, rawHi.b));
      vec3 hiCol = hiMax > 0.001 ? (rawHi / max(hiMax, 1.0)) : vec3(0.0);
      float hiA = clamp(spec1 * 0.52 + spec2 * 0.22 + caustic * 0.16 + rim * 0.26, 0.0, 0.46) * mask;
      float shA = clamp(shadow * 0.13, 0.0, 0.13) * mask;

      // 合法預乘 Alpha 合成（RGB 永不大於 A，全瀏覽器零色偏）
      vec3 shCol = vec3(0.02, 0.10, 0.13);
      vec3 pmRGB = hiCol * hiA + shCol * shA * (1.0 - hiA);
      float pmA = hiA + shA * (1.0 - hiA);
      gl_FragColor = vec4(pmRGB, pmA);
    }
  `;

  function createWebGLPass(canvas, fragSrc, transparent) {
    const opts = {
      alpha: transparent,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      premultipliedAlpha: true,
      powerPreference: "high-performance"
    };
    const gl = canvas.getContext("webgl", opts) || canvas.getContext("experimental-webgl", opts);
    if (!gl) return null;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
    if (!vs || !fs) return null;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return null;
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    gl.useProgram(prog);
    const aPos = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uBgTex = gl.getUniformLocation(prog, "u_bgTex");
    let bgTex = null;
    if (uBgTex) {
      bgTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, bgTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([8, 14, 38, 255]));
      gl.activeTexture(gl.TEXTURE0);
    }

    return {
      gl,
      prog,
      buf,
      tex,
      bgTex,
      uWave: gl.getUniformLocation(prog, "u_wave"),
      uRes: gl.getUniformLocation(prog, "u_res"),
      uTexel: gl.getUniformLocation(prog, "u_texel"),
      uTime: gl.getUniformLocation(prog, "u_time"),
      uBgTex,
      uHasBgTex: gl.getUniformLocation(prog, "u_hasBgTex"),
      uBgSize: gl.getUniformLocation(prog, "u_bgSize")
    };
  }

  function destroyWebGLPass(pass) {
    if (!pass || !pass.gl) return;
    const gl = pass.gl;
    try {
      if (pass.bgTex) gl.deleteTexture(pass.bgTex);
      if (pass.tex) gl.deleteTexture(pass.tex);
      if (pass.buf) gl.deleteBuffer(pass.buf);
      if (pass.prog) gl.deleteProgram(pass.prog);
      const ext = gl.getExtension("WEBGL_lose_context");
      if (ext) ext.loseContext();
    } catch (_) {}
  }

  function uploadBgTexture() {
    if (!bgGL || !bgGL.gl || !bgGL.bgTex || !bgImageEl || !bgImageEl.naturalWidth) return;
    const gl = bgGL.gl;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, bgGL.bgTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bgImageEl);
    gl.activeTexture(gl.TEXTURE0);
  }

  function loadCustomBgImage() {
    if (!BG_MEDIA.enabled || !BG_MEDIA.poster) return;
    if (bgImageEl && bgImageEl.complete && bgImageEl.naturalWidth > 0) {
      bgImageReady = true;
      uploadBgTexture();
      return;
    }
    const img = new Image();
    img.onload = () => {
      if (!active) return;
      bgImageEl = img;
      bgImageReady = true;
      uploadBgTexture();
      if (!useWebGL && fallbackBgCtx) {
        const vw = Math.max(1, window.innerWidth);
        const vh = Math.max(1, window.innerHeight);
        const sc = Math.max(vw / img.width, vh / img.height);
        const dw = img.width * sc;
        const dh = img.height * sc;
        fallbackBgCtx.drawImage(img, (vw - dw) / 2, (vh - dh) / 2, dw, dh);
      }
    };
    img.onerror = () => {
      bgImageReady = false;
    };
    img.src = BG_MEDIA.poster;
  }

  /* ========================================================================
     5. 淺水物理核心（9 點等向性波動 + 墨西哥帽水滴 + 連續手指水痕）
     ======================================================================== */
  /* ========================================================================
     4.5 手繪 SVG 荷花池與三種俯視游魚（具水深縮放、暗化與陰影視差）
     ======================================================================== */
  function createSvgEl(tag, attrs) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => el.setAttribute(k, String(attrs[k])));
    }
    return el;
  }

  function createFishElement(kind) {
    // 局部座標：魚頭朝 +X，身體中軸沿 X（頭 +38，尾 -58），零陰影零濾鏡
    const root = createSvgEl("g", { class: `sm-pond-fish sm-fish-${kind}` });
    const bodyWrap = createSvgEl("g", { class: "sm-fish-body-wrap" });

    let bodyMarkup = "";
    let tailMarkup = "";
    let finLeftMarkup = "";
    let finRightMarkup = "";
    let depthTintBodyPath = "";
    let depthTintTailPath = "";

    if (kind === "gold-koi") {
      // 1. 金白錦鯉（優雅長尾、暖金斑塊與向身後飄曳的魚鬚）
      bodyMarkup = `
        <path d="M 38 0 C 34 -12 16 -15 -6 -12 C -22 -10 -32 -6 -38 0 C -32 6 -22 10 -6 12 C 16 15 34 12 38 0 Z" fill="url(#sm_koi_gold_base)" stroke="#334155" stroke-opacity="0.3" stroke-width="1"/>
        <path d="M 32 -2 C 26 -11 10 -12 -2 -8 C -6 -2 -2 6 8 10 C 20 12 30 7 32 -2 Z" fill="url(#sm_koi_gold_patch)" fill-opacity="0.92"/>
        <path d="M -10 -7 C -18 -9 -26 -5 -30 0 C -25 5 -18 7 -11 5 C -7 2 -7 -4 -10 -7 Z" fill="#f59e0b" fill-opacity="0.82"/>
        <path d="M 16 -1 Q -6 -1 -28 0" fill="none" stroke="#ffffff" stroke-opacity="0.62" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M 34 -4.5 Q 29 -10.5 21 -12.5 M 34 4.5 Q 29 10.5 21 12.5" fill="none" stroke="#fde68a" stroke-opacity="0.82" stroke-width="1.2" stroke-linecap="round"/>
        <circle cx="30" cy="-6.2" r="1.9" fill="#0f172a"/><circle cx="30" cy="6.2" r="1.9" fill="#0f172a"/>
        <circle cx="30.6" cy="-6.6" r="0.6" fill="#ffffff"/><circle cx="30.6" cy="5.8" r="0.6" fill="#ffffff"/>
      `;
      tailMarkup = `
        <path d="M 0 0 C -12 -4 -26 -15 -42 -20 C -34 -7 -32 0 -30 0 C -32 0 -34 7 -42 20 C -26 15 -12 4 0 0 Z" fill="url(#sm_koi_gold_tail)" stroke="#ffffff" stroke-opacity="0.45" stroke-width="0.9"/>
        <path d="M -4 0 C -14 -4 -26 -10 -36 -14 M -4 0 C -14 4 -26 10 -36 14" fill="none" stroke="#f59e0b" stroke-opacity="0.42" stroke-width="1.1"/>
      `;
      finLeftMarkup = `<path d="M 16 -10 C 12 -24 -2 -28 -10 -22 C -4 -14 4 -10 12 -9 Z" fill="#ffffff" fill-opacity="0.72" stroke="#fde68a" stroke-width="0.8"/>`;
      finRightMarkup = `<path d="M 16 10 C 12 24 -2 28 -10 22 C -4 14 4 10 12 9 Z" fill="#ffffff" fill-opacity="0.72" stroke="#fde68a" stroke-width="0.8"/>`;
      depthTintBodyPath = "M 38 0 C 34 -12 16 -15 -6 -12 C -22 -10 -32 -6 -38 0 C -32 6 -22 10 -6 12 C 16 15 34 12 38 0 Z";
      depthTintTailPath = "M 0 0 C -12 -4 -26 -15 -42 -20 C -34 -7 -32 0 -30 0 C -32 0 -34 7 -42 20 C -26 15 -12 4 0 0 Z";
    } else if (kind === "kohaku-koi") {
      // 2. 紅白丹頂錦鯉（雪白魚身配朱紅斑、向身後飄曳的魚鬚）
      bodyMarkup = `
        <path d="M 36 0 C 32 -13 14 -16 -6 -13 C -22 -10 -32 -6 -36 0 C -32 6 -22 10 -6 13 C 14 16 32 13 36 0 Z" fill="url(#sm_koi_white_base)" stroke="#334155" stroke-opacity="0.32" stroke-width="1"/>
        <ellipse cx="22" cy="0" rx="7.5" ry="6.2" fill="#e11d48" fill-opacity="0.9"/>
        <path d="M 10 -10 C 0 -13 -12 -10 -15 -2 C -12 5 -2 8 6 4 C 11 1 13 -5 10 -10 Z" fill="url(#sm_koi_red_patch)" fill-opacity="0.92"/>
        <path d="M -18 -5 C -24 -7 -30 -3 -33 1 C -28 6 -21 6 -16 3 Z" fill="#dc2626" fill-opacity="0.86"/>
        <circle cx="4" cy="7" r="2.2" fill="#1e293b" fill-opacity="0.62"/>
        <path d="M 14 0 Q -8 0 -28 0" fill="none" stroke="#ffffff" stroke-opacity="0.68" stroke-width="2" stroke-linecap="round"/>
        <path d="M 32 -4.5 Q 27 -10 20 -12 M 32 4.5 Q 27 10 20 12" fill="none" stroke="#f8fafc" stroke-opacity="0.78" stroke-width="1.1" stroke-linecap="round"/>
        <circle cx="28" cy="-6.4" r="1.9" fill="#0f172a"/><circle cx="28" cy="6.4" r="1.9" fill="#0f172a"/>
        <circle cx="28.6" cy="-6.8" r="0.6" fill="#ffffff"/><circle cx="28.6" cy="6" r="0.6" fill="#ffffff"/>
      `;
      tailMarkup = `
        <path d="M 0 0 C -11 -5 -24 -14 -38 -18 C -30 -6 -28 0 -27 0 C -28 0 -30 6 -38 18 C -24 14 -11 5 0 0 Z" fill="url(#sm_koi_white_tail)" stroke="#e2e8f0" stroke-opacity="0.52" stroke-width="0.9"/>
        <path d="M -3 0 C -12 -3 -22 -8 -31 -12 M -3 0 C -12 3 -22 8 -31 12" fill="none" stroke="#f43f5e" stroke-opacity="0.34" stroke-width="1"/>
      `;
      finLeftMarkup = `<path d="M 15 -11 C 10 -24 -4 -27 -11 -20 C -5 -13 4 -10 11 -10 Z" fill="#f8fafc" fill-opacity="0.78" stroke="#cbd5e1" stroke-width="0.8"/>`;
      finRightMarkup = `<path d="M 15 11 C 10 24 -4 27 -11 20 C -5 13 4 10 11 10 Z" fill="#f8fafc" fill-opacity="0.78" stroke="#cbd5e1" stroke-width="0.8"/>`;
      depthTintBodyPath = "M 36 0 C 32 -13 14 -16 -6 -13 C -22 -10 -32 -6 -36 0 C -32 6 -22 10 -6 13 C 14 16 32 13 36 0 Z";
      depthTintTailPath = "M 0 0 C -11 -5 -24 -14 -38 -18 C -30 -6 -28 0 -27 0 C -28 0 -30 6 -38 18 C -24 14 -11 5 0 0 Z";
    } else {
      // 3. 朱紅流金金魚（圓潤體態、深朱紅鱗光與飄逸紗尾）
      bodyMarkup = `
        <path d="M 28 0 C 25 -13 10 -16 -7 -12 C -20 -9 -27 -5 -30 0 C -27 5 -20 9 -7 12 C 10 16 25 13 28 0 Z" fill="url(#sm_goldfish_body)" stroke="#7f1d1d" stroke-opacity="0.45" stroke-width="1"/>
        <path d="M 14 -7 C 4 -10 -8 -7 -18 -2 C -8 2 4 4 14 0 Z" fill="#fb923c" fill-opacity="0.52"/>
        <path d="M 12 0 Q -4 0 -22 0" fill="none" stroke="#fef08a" stroke-opacity="0.65" stroke-width="2" stroke-linecap="round"/>
        <circle cx="21" cy="-6.2" r="2.1" fill="#0f172a"/><circle cx="21" cy="6.2" r="2.1" fill="#0f172a"/>
        <circle cx="21.7" cy="-6.7" r="0.65" fill="#ffffff"/><circle cx="21.7" cy="5.7" r="0.65" fill="#ffffff"/>
      `;
      tailMarkup = `
        <path d="M 0 0 C -10 -6 -22 -22 -40 -23 C -33 -11 -29 -4 -24 0 C -29 4 -33 11 -40 23 C -22 22 -10 6 0 0 Z" fill="url(#sm_goldfish_tail)" stroke="#fed7aa" stroke-opacity="0.45" stroke-width="0.9"/>
        <path d="M -2 0 C -14 -5 -24 -13 -34 -16 M -2 0 C -14 5 -24 13 -34 16" fill="none" stroke="#fef08a" stroke-opacity="0.4" stroke-width="1"/>
      `;
      finLeftMarkup = `<path d="M 11 -10 C 6 -23 -6 -25 -12 -18 C -6 -12 2 -9 8 -9 Z" fill="#fb7185" fill-opacity="0.7" stroke="#fed7aa" stroke-width="0.8"/>`;
      finRightMarkup = `<path d="M 11 10 C 6 23 -6 25 -12 18 C -6 12 2 9 8 9 Z" fill="#fb7185" fill-opacity="0.7" stroke="#fed7aa" stroke-width="0.8"/>`;
      depthTintBodyPath = "M 28 0 C 25 -13 10 -16 -7 -12 C -20 -9 -27 -5 -30 0 C -27 5 -20 9 -7 12 C 10 16 25 13 28 0 Z";
      depthTintTailPath = "M 0 0 C -10 -6 -22 -22 -40 -23 C -33 -11 -29 -4 -24 0 C -29 4 -33 11 -40 23 C -22 22 -10 6 0 0 Z";
    }

    const tailOffsetX = kind === "gold-koi" ? -34 : (kind === "kohaku-koi" ? -32 : -27);
    const mouthX = kind === "gold-koi" ? 37.5 : (kind === "kohaku-koi" ? 35.5 : 27.5);

    // 搶食時張開的手繪 O 型魚嘴（置於魚頭最上層確保清晰可見）
    const mouthG = createSvgEl("g", {
      class: "sm-fish-mouth",
      transform: `translate(${mouthX} 0) scale(0.05)`,
      opacity: "0"
    });
    mouthG.innerHTML = `
      <ellipse cx="2.2" cy="0" rx="4.5" ry="5" fill="#9f1239" stroke="#ffe4e6" stroke-width="1.4"/>
      <ellipse cx="2.9" cy="0" rx="2.4" ry="2.9" fill="#450a0a"/>
    `;

    // 魚本體（含可擺動的尾鰭與胸鰭，以及水深暗化青色濾罩）
    const finLeftG = createSvgEl("g", { class: "sm-fish-fin-l" });
    finLeftG.innerHTML = finLeftMarkup;
    const finRightG = createSvgEl("g", { class: "sm-fish-fin-r" });
    finRightG.innerHTML = finRightMarkup;

    const tailG = createSvgEl("g", {
      class: "sm-fish-tail",
      transform: `translate(${tailOffsetX} 0)`
    });
    tailG.innerHTML = `${tailMarkup}<path class="sm-fish-depth-tint" d="${depthTintTailPath}" fill="#0a2e3c" fill-opacity="0"/>`;

    const torsoG = createSvgEl("g", { class: "sm-fish-torso" });
    torsoG.innerHTML = `${bodyMarkup}<path class="sm-fish-depth-tint" d="${depthTintBodyPath}" fill="#0a2e3c" fill-opacity="0"/>`;

    bodyWrap.appendChild(finLeftG);
    bodyWrap.appendChild(finRightG);
    bodyWrap.appendChild(tailG);
    bodyWrap.appendChild(torsoG);
    bodyWrap.appendChild(mouthG);
    root.appendChild(bodyWrap);

    return {
      root,
      bodyWrap,
      mouthG,
      mouthX,
      tailG,
      finLeftG,
      finRightG,
      depthTints: [
        tailG.querySelector(".sm-fish-depth-tint"),
        torsoG.querySelector(".sm-fish-depth-tint")
      ],
      tailOffsetX
    };
  }

  function buildPondSvg(vw, vh) {
    if (!bgWrapEl) return;
    pondW = vw;
    pondH = vh;

    const minDim = Math.min(vw, vh);
    const svg = createSvgEl("svg", {
      class: "sm-pond-svg",
      viewBox: `0 0 ${vw} ${vh}`,
      preserveAspectRatio: "xMidYMid slice",
      "aria-hidden": "true"
    });

    // 純漸層輕量化荷塘底圖（無 SVG 濾鏡、無水裡荷葉、無影子）
    svg.innerHTML = `
      <defs>
        <linearGradient id="sm_water_base" x1="0%" y1="0%" x2="35%" y2="100%">
          <stop offset="0%" stop-color="#113f4b"/>
          <stop offset="32%" stop-color="#1d656a"/>
          <stop offset="68%" stop-color="#144a56"/>
          <stop offset="100%" stop-color="#092935"/>
        </linearGradient>
        <radialGradient id="sm_sky_dapple_1" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#c4e0be" stop-opacity="0.38"/>
          <stop offset="52%" stop-color="#5ca79d" stop-opacity="0.18"/>
          <stop offset="100%" stop-color="#1a5b62" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="sm_sky_dapple_2" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#9ad0bc" stop-opacity="0.30"/>
          <stop offset="60%" stop-color="#2c7b7e" stop-opacity="0.14"/>
          <stop offset="100%" stop-color="#0f3c48" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="sm_deep_pool" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#061d28" stop-opacity="0.58"/>
          <stop offset="65%" stop-color="#0a2b38" stop-opacity="0.24"/>
          <stop offset="100%" stop-color="#0a2b38" stop-opacity="0"/>
        </radialGradient>

        <linearGradient id="sm_koi_gold_base" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="55%" stop-color="#f8fafc"/>
          <stop offset="100%" stop-color="#cbd5e1"/>
        </linearGradient>
        <linearGradient id="sm_koi_gold_patch" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#facc15"/>
          <stop offset="55%" stop-color="#f59e0b"/>
          <stop offset="100%" stop-color="#ea580c"/>
        </linearGradient>
        <linearGradient id="sm_koi_gold_tail" x1="100%" y1="50%" x2="0%" y2="50%">
          <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.9"/>
          <stop offset="45%" stop-color="#fffbeb" stop-opacity="0.82"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0.52"/>
        </linearGradient>

        <linearGradient id="sm_koi_white_base" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="62%" stop-color="#f1f5f9"/>
          <stop offset="100%" stop-color="#94a3b8"/>
        </linearGradient>
        <linearGradient id="sm_koi_red_patch" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#f43f5e"/>
          <stop offset="55%" stop-color="#dc2626"/>
          <stop offset="100%" stop-color="#991b1b"/>
        </linearGradient>
        <linearGradient id="sm_koi_white_tail" x1="100%" y1="50%" x2="0%" y2="50%">
          <stop offset="0%" stop-color="#f1f5f9" stop-opacity="0.92"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0.46"/>
        </linearGradient>

        <linearGradient id="sm_goldfish_body" x1="100%" y1="20%" x2="0%" y2="80%">
          <stop offset="0%" stop-color="#fb923c"/>
          <stop offset="42%" stop-color="#ef4444"/>
          <stop offset="100%" stop-color="#991b1b"/>
        </linearGradient>
        <linearGradient id="sm_goldfish_tail" x1="100%" y1="50%" x2="0%" y2="50%">
          <stop offset="0%" stop-color="#ef4444" stop-opacity="0.88"/>
          <stop offset="55%" stop-color="#fb7185" stop-opacity="0.7"/>
          <stop offset="100%" stop-color="#fed7aa" stop-opacity="0.42"/>
        </linearGradient>
      </defs>

      <!-- 1. 荷塘深淺水色與柔和天光倒影 -->
      <rect x="0" y="0" width="${vw}" height="${vh}" fill="url(#sm_water_base)"/>
      <g>
        <ellipse cx="${(vw * 0.48).toFixed(1)}" cy="${(vh * 0.14).toFixed(1)}" rx="${(vw * 0.46).toFixed(1)}" ry="${(vh * 0.24).toFixed(1)}" fill="url(#sm_sky_dapple_1)"/>
        <ellipse cx="${(vw * 0.22).toFixed(1)}" cy="${(vh * 0.52).toFixed(1)}" rx="${(vw * 0.38).toFixed(1)}" ry="${(vh * 0.28).toFixed(1)}" fill="url(#sm_sky_dapple_2)"/>
        <ellipse cx="${(vw * 0.78).toFixed(1)}" cy="${(vh * 0.42).toFixed(1)}" rx="${(vw * 0.34).toFixed(1)}" ry="${(vh * 0.22).toFixed(1)}" fill="url(#sm_sky_dapple_2)"/>
        <ellipse cx="${(vw * 0.62).toFixed(1)}" cy="${(vh * 0.80).toFixed(1)}" rx="${(vw * 0.48).toFixed(1)}" ry="${(vh * 0.28).toFixed(1)}" fill="url(#sm_deep_pool)"/>
        <ellipse cx="${(vw * 0.14).toFixed(1)}" cy="${(vh * 0.88).toFixed(1)}" rx="${(vw * 0.36).toFixed(1)}" ry="${(vh * 0.22).toFixed(1)}" fill="url(#sm_deep_pool)"/>
      </g>

      <!-- 2. 三條俯視游魚圖層（動態依深度排序） -->
      <g class="sm-fish-layer"></g>

      <!-- 2.3 水面飼料顆粒圖層 -->
      <g class="sm-food-layer"></g>

      <!-- 2.5 手繪 2D 不規則色塊同心圓漣漪與水花圖層 -->
      <g class="sm-handdrawn-ripple-layer"></g>
      <g class="sm-handdrawn-splash-layer"></g>

      <!-- 3. 水面飄浮花瓣 -->
      <g class="sm-floating-petals" opacity="0.82">
        <ellipse cx="${(vw * 0.36).toFixed(1)}" cy="${(vh * 0.12).toFixed(1)}" rx="6.5" ry="4" transform="rotate(-24 ${(vw * 0.36).toFixed(1)} ${(vh * 0.12).toFixed(1)})" fill="#fb7185"/>
        <ellipse cx="${(vw * 0.58).toFixed(1)}" cy="${(vh * 0.22).toFixed(1)}" rx="5" ry="3.4" transform="rotate(35 ${(vw * 0.58).toFixed(1)} ${(vh * 0.22).toFixed(1)})" fill="#fda4af"/>
        <ellipse cx="${(vw * 0.26).toFixed(1)}" cy="${(vh * 0.64).toFixed(1)}" rx="6" ry="3.8" transform="rotate(18 ${(vw * 0.26).toFixed(1)} ${(vh * 0.64).toFixed(1)})" fill="#f43f5e"/>
        <ellipse cx="${(vw * 0.72).toFixed(1)}" cy="${(vh * 0.56).toFixed(1)}" rx="5.5" ry="3.5" transform="rotate(-40 ${(vw * 0.72).toFixed(1)} ${(vh * 0.56).toFixed(1)})" fill="#fb7185"/>
        <ellipse cx="${(vw * 0.42).toFixed(1)}" cy="${(vh * 0.88).toFixed(1)}" rx="7" ry="4.2" transform="rotate(12 ${(vw * 0.42).toFixed(1)} ${(vh * 0.88).toFixed(1)})" fill="#fda4af"/>
      </g>
    `;

    bgWrapEl.innerHTML = "";
    bgWrapEl.appendChild(svg);
    pondSvgEl = svg;
    fishLayerEl = svg.querySelector(".sm-fish-layer");
    foodLayerEl = svg.querySelector(".sm-food-layer");
    splashLayerEl = svg.querySelector(".sm-handdrawn-splash-layer");
    rippleLayerEl = svg.querySelector(".sm-handdrawn-ripple-layer");
    handRipples = [];
    handSplashes = [];
    foodPellets = [];

    // 建立或重新掛載三條不同種游魚
    const specs = [
      {
        kind: "gold-koi",
        baseScale: Math.max(0.95, Math.min(1.45, minDim / 340)),
        baseSpeed: 42,
        turnRate: 0.95,
        depthFreq1: 0.24,
        depthFreq2: 0.11,
        depthPhase: 0.2,
        swimFreq: 4.8,
        x: vw * 0.62,
        y: vh * 0.34,
        angle: 2.15
      },
      {
        kind: "kohaku-koi",
        baseScale: Math.max(0.88, Math.min(1.32, minDim / 370)),
        baseSpeed: 36,
        turnRate: 0.85,
        depthFreq1: 0.19,
        depthFreq2: 0.09,
        depthPhase: 2.35,
        swimFreq: 4.3,
        x: vw * 0.44,
        y: vh * 0.68,
        angle: -1.45
      },
      {
        kind: "vermilion-goldfish",
        baseScale: Math.max(0.78, Math.min(1.16, minDim / 410)),
        baseSpeed: 48,
        turnRate: 1.25,
        depthFreq1: 0.29,
        depthFreq2: 0.14,
        depthPhase: 4.4,
        swimFreq: 6.0,
        x: vw * 0.26,
        y: vh * 0.52,
        angle: 0.55
      }
    ];

    if (pondFishes.length === 3) {
      pondFishes.forEach((f, idx) => {
        f.baseScale = specs[idx].baseScale;
        f.x = Math.max(40, Math.min(vw - 40, f.x));
        f.y = Math.max(40, Math.min(vh - 40, f.y));
        fishLayerEl.appendChild(f.dom.root);
      });
    } else {
      pondFishes = specs.map((s, idx) => {
        const dom = createFishElement(s.kind);
        fishLayerEl.appendChild(dom.root);
        return {
          ...s,
          id: idx,
          dom,
          depth: 0.35 + idx * 0.22,
          swimPhase: idx * 2.1,
          wanderAngle: s.angle,
          wanderTimer: 1.2 + idx * 0.9,
          chompTimer: 0
        };
      });
    }

    updatePondFishes(0.016, performance.now());
  }

  function updatePondFishes(dt, now) {
    if (!fishLayerEl || pondFishes.length === 0) return;
    const tSec = (now - startTime) * 0.001;
    const vw = Math.max(200, pondW || window.innerWidth);
    const vh = Math.max(200, pondH || window.innerHeight);
    const margin = Math.min(vw, vh) * 0.12;

    for (let i = 0; i < pondFishes.length; i++) {
      const f = pondFishes[i];
      if (f.chompTimer > 0) f.chompTimer = Math.max(0, f.chompTimer - dt);

      // 尋找飼料目標（有多顆時依魚編號錯開，營造群魚搶食）
      let targetPellet = null;
      let targetPelletIdx = -1;
      let targetScore = Infinity;
      for (let pIdx = 0; pIdx < foodPellets.length; pIdx++) {
        const pel = foodPellets[pIdx];
        const d = Math.hypot(pel.x - f.x, pel.y - f.y);
        const score = d + ((pIdx + f.id) % foodPellets.length) * 14;
        if (score < targetScore) {
          targetScore = score;
          targetPellet = pel;
          targetPelletIdx = pIdx;
        }
      }

      let desired = f.wanderAngle;
      let effectiveTurnRate = f.turnRate;
      let feedingSpeedBoost = 1.0;

      if (targetPellet) {
        const realDist = Math.hypot(targetPellet.x - f.x, targetPellet.y - f.y);
        desired = Math.atan2(targetPellet.y - f.y, targetPellet.x - f.x);
        f.wanderAngle = desired;
        effectiveTurnRate = f.turnRate * 3.2;
        feedingSpeedBoost = realDist > 42 ? 2.15 : 1.45;
      } else {
        // 緩慢自然變換游向
        f.wanderTimer -= dt;
        if (f.wanderTimer <= 0) {
          f.wanderTimer = 1.6 + Math.random() * 2.4;
          f.wanderAngle = f.angle + (Math.random() - 0.5) * 1.45;
        }

        // 靠近邊界時柔和轉回池內
        if (f.x < margin || f.x > vw - margin || f.y < margin || f.y > vh - margin) {
          desired = Math.atan2(vh * 0.5 - f.y, vw * 0.5 - f.x) + (Math.sin(tSec + f.id * 2) * 0.35);
          f.wanderAngle = desired;
        }
      }

      // 最短角度差平滑轉向
      let diff = desired - f.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turnGain = targetPellet ? 4.4 * dt : 1.4 * dt;
      const turn = Math.max(-effectiveTurnRate * dt, Math.min(effectiveTurnRate * dt, diff * turnGain));
      f.angle += turn;

      // 確認魚嘴朝向並接觸飼料才咬食，避免尾巴誤吞
      if (targetPellet) {
        const snoutX = f.x + Math.cos(f.angle) * (f.dom.mouthX * f.baseScale * 0.92);
        const snoutY = f.y + Math.sin(f.angle) * (f.dom.mouthX * f.baseScale * 0.92);
        const biteDist = Math.hypot(targetPellet.x - snoutX, targetPellet.y - snoutY);
        const centerDist = Math.hypot(targetPellet.x - f.x, targetPellet.y - f.y);

        if (biteDist < 42 && Math.abs(diff) < 1.05) {
          f.chompTimer = Math.max(f.chompTimer, 0.24);
        }
        if (biteDist < 22 || (centerDist < 26 && Math.abs(diff) < 0.95)) {
          const eatX = targetPellet.x;
          const eatY = targetPellet.y;
          if (targetPellet.el) targetPellet.el.remove();
          foodPellets.splice(targetPelletIdx, 1);
          f.chompTimer = 0.48;
          spawnHanddrawnSplash(eatX, eatY, 1.15);
          spawnHanddrawnRipple(eatX, eatY, false);
        }
      }

      // 水深深度循環（有飼料時快速上浮至水面搶食）
      if (targetPellet) {
        f.depth += (0.06 - f.depth) * Math.min(1, dt * 3.6);
      } else {
        const rawDepth = 0.5 + 0.34 * Math.sin(tSec * f.depthFreq1 + f.depthPhase) + 0.16 * Math.sin(tSec * f.depthFreq2 + f.depthPhase * 1.7);
        f.depth = Math.max(0.04, Math.min(0.96, rawDepth));
      }

      // 淺水與搶食時游得更快，深水較沉靜悠緩
      const speedScale = (1.08 - f.depth * 0.34) * feedingSpeedBoost;
      const speed = f.baseSpeed * speedScale;
      f.x += Math.cos(f.angle) * speed * dt;
      f.y += Math.sin(f.angle) * speed * dt;

      // 游動擺尾與胸鰭律動
      f.swimPhase += dt * (f.swimFreq * (targetPellet ? 1.65 : 1.0) + Math.abs(turn) * 18);
      const tailDeg = Math.sin(f.swimPhase) * (targetPellet ? 23 : 18) + (turn / Math.max(0.001, dt)) * 12;
      const finDeg = Math.sin(f.swimPhase * 0.72 + 0.8) * 11;

      // 景深視覺：潛越深越縮小、越染上深水青暗色、透明度略降
      const depthScale = f.baseScale * (1.06 - f.depth * 0.46);
      const depthTintAlpha = Math.max(0, Math.min(0.64, f.depth * 0.66));
      const fishOpacity = (1.0 - f.depth * 0.24).toFixed(3);

      const deg = (f.angle * 180) / Math.PI;
      f.dom.root.setAttribute("transform", `translate(${f.x.toFixed(1)} ${f.y.toFixed(1)})`);
      f.dom.bodyWrap.setAttribute("transform", `rotate(${deg.toFixed(1)}) scale(${depthScale.toFixed(3)})`);
      f.dom.bodyWrap.setAttribute("opacity", fishOpacity);

      // 更新搶食魚嘴開合動畫
      if (f.dom.mouthG) {
        if (f.chompTimer > 0) {
          const chompPulse = 0.76 + 0.38 * Math.sin(f.chompTimer * 28);
          f.dom.mouthG.setAttribute("transform", `translate(${f.dom.mouthX} 0) scale(${chompPulse.toFixed(2)})`);
          f.dom.mouthG.setAttribute("opacity", "0.96");
        } else {
          f.dom.mouthG.setAttribute("transform", `translate(${f.dom.mouthX} 0) scale(0.05)`);
          f.dom.mouthG.setAttribute("opacity", "0");
        }
      }

      f.dom.tailG.setAttribute("transform", `translate(${f.dom.tailOffsetX} 0) rotate(${tailDeg.toFixed(1)})`);
      f.dom.finLeftG.setAttribute("transform", `rotate(${(-finDeg).toFixed(1)} 12 -10)`);
      f.dom.finRightG.setAttribute("transform", `rotate(${finDeg.toFixed(1)} 12 10)`);

      for (let k = 0; k < f.dom.depthTints.length; k++) {
        if (f.dom.depthTints[k]) {
          f.dom.depthTints[k].setAttribute("fill-opacity", depthTintAlpha.toFixed(3));
        }
      }
    }

    // 依水深由深到淺排列（淺水魚游在深水魚上方）
    const ordered = pondFishes.slice().sort((a, b) => b.depth - a.depth);
    let needReorder = false;
    for (let i = 0; i < ordered.length; i++) {
      if (fishLayerEl.children[i] !== ordered[i].dom.root) {
        needReorder = true;
        break;
      }
    }
    if (needReorder) {
      ordered.forEach((f) => fishLayerEl.appendChild(f.dom.root));
    }
  }

  function initSimulationGrid() {
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);

    // 長邊鎖定 220 格、保持與螢幕完全等比例（波紋絕對正圓）
    const maxCells = 220;
    const scale = maxCells / Math.max(vw, vh);
    simW = Math.max(84, Math.round(vw * scale));
    simH = Math.max(84, Math.round(vh * scale));

    bufCurr = new Float32Array(simW * simH);
    bufPrev = new Float32Array(simW * simH);
    waveTexData = new Uint8Array(simW * simH * 4);
    resetWaveTextureNeutral();
    waveTexDirty = true;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    const cw = Math.max(1, Math.round(vw * dpr));
    const ch = Math.max(1, Math.round(vh * dpr));

    if (fgCanvas) {
      fgCanvas.width = cw;
      fgCanvas.height = ch;
    }

    buildPondSvg(vw, vh);

    if (useWebGL && fgGL) {
      const gl = fgGL.gl;
      gl.viewport(0, 0, cw, ch);
      gl.bindTexture(gl.TEXTURE_2D, fgGL.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, simW, simH, 0, gl.RGBA, gl.UNSIGNED_BYTE, waveTexData);
    } else if (fallbackFgCtx) {
      fallbackFgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    cardsNeedRefresh = true;
  }

  function resetWaveTextureNeutral() {
    if (!waveTexData) return;
    for (let i = 0; i < waveTexData.length; i += 4) {
      waveTexData[i] = 128;
      waveTexData[i + 1] = 128;
      waveTexData[i + 2] = 128;
      waveTexData[i + 3] = 0;
    }
  }

  // 墨西哥帽水滴函數：中心下陷 + 外圍凸起水環，擴散時自然生成多道真實細密波紋
  function injectDroplet(clientX, clientY, radiusCells, strength, isWake) {
    if (!bufCurr || !simW || !simH) return;
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    const cx = (clientX / vw) * simW;
    const cy = (clientY / vh) * simH;
    const r = Math.max(2.2, radiusCells);
    const rInt = Math.ceil(r);

    for (let dy = -rInt; dy <= rInt; dy++) {
      const y = Math.round(cy) + dy;
      if (y <= 1 || y >= simH - 2) continue;
      const row = y * simW;
      for (let dx = -rInt; dx <= rInt; dx++) {
        const x = Math.round(cx) + dx;
        if (x <= 1 || x >= simW - 2) continue;
        const dist = Math.hypot(x - cx, y - cy);
        if (dist > r) continue;
        const u = dist / r;
        let shape;
        if (isWake) {
          // 滑動水痕：平滑高斯下壓
          shape = -Math.exp(-u * u * 3.8);
        } else {
          // 水滴衝擊：Ricker / Mexican-hat 波形（中心凹、外圈隆起）
          const u2 = u * u * 5.2;
          shape = -(1.0 - 2.0 * u2) * Math.exp(-u2);
        }
        const idx = row + x;
        let v = bufCurr[idx] + strength * shape;
        if (v > 2.2) v = 2.2;
        else if (v < -2.2) v = -2.2;
        bufCurr[idx] = v;
      }
    }
    waveEnergy = Math.max(waveEnergy, 1.0);
  }

  function stepShallowWater(substeps) {
    const w = simW;
    const h = simH;
    const c2 = 0.285;   // 9 點等向性穩定波速係數
    const damp = 0.986; // 柔和衰減，讓漣漪能自然流過整個螢幕並輕微回彈

    for (let s = 0; s < substeps; s++) {
      const curr = bufCurr;
      const prev = bufPrev;

      for (let y = 1; y < h - 1; y++) {
        const row = y * w;
        const rowU = row - w;
        const rowD = row + w;
        for (let x = 1; x < w - 1; x++) {
          const i = row + x;
          const lap = (
            4.0 * (curr[i - 1] + curr[i + 1] + curr[rowU + x] + curr[rowD + x]) +
            (curr[rowU + x - 1] + curr[rowU + x + 1] + curr[rowD + x - 1] + curr[rowD + x + 1]) -
            20.0 * curr[i]
          ) * 0.1666667;

          let next = (2.0 * curr[i] - prev[i] + c2 * lap) * damp;
          if (next > 2.2) next = 2.2;
          else if (next < -2.2) next = -2.2;
          else if (next > -0.00015 && next < 0.00015) next = 0;
          prev[i] = next;
        }
      }

      // 邊界柔和自由反射（Neumann 邊界條件）
      for (let x = 1; x < w - 1; x++) {
        prev[x] = prev[w + x] * 0.88;
        prev[(h - 1) * w + x] = prev[(h - 2) * w + x] * 0.88;
      }
      for (let y = 1; y < h - 1; y++) {
        prev[y * w] = prev[y * w + 1] * 0.88;
        prev[y * w + w - 1] = prev[y * w + w - 2] * 0.88;
      }

      bufCurr = prev;
      bufPrev = curr;
    }

    // 打包法線 (dH/dx, dH/dy) 與高度 H 至 RGBA8 貼圖
    const wave = bufCurr;
    const tex = waveTexData;
    let energySum = 0;

    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const i = row + x;
        const hVal = wave[i];
        const dx = (wave[i + 1] - wave[i - 1]) * 0.5;
        const dy = (wave[i + w] - wave[i - w]) * 0.5;
        const p = i * 4;

        let r = (128.5 + dx * 255.0) | 0;
        let g = (128.5 + dy * 255.0) | 0;
        let b = (128.5 + hVal * 125.0) | 0;
        const act = (dx < 0 ? -dx : dx) + (dy < 0 ? -dy : dy);
        let a = (act * 340.0) | 0;

        if (r < 0) r = 0; else if (r > 255) r = 255;
        if (g < 0) g = 0; else if (g > 255) g = 255;
        if (b < 0) b = 0; else if (b > 255) b = 255;
        if (a > 255) a = 255;

        tex[p] = r;
        tex[p + 1] = g;
        tex[p + 2] = b;
        tex[p + 3] = a;

        energySum += (hVal < 0 ? -hVal : hVal);
      }
    }
    waveEnergy = energySum / (w * h);
    waveTexDirty = true;
  }

  function renderWebGL() {
    if (!fgGL) return;
    const uploadTex = waveTexDirty;
    waveTexDirty = false;

    // 前景透明 3D 液態波紋光影層（靜止時免繪製）
    const gl = fgGL.gl;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (waveEnergy > 0.00018) {
      gl.useProgram(fgGL.prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fgGL.tex);
      if (uploadTex) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, simW, simH, gl.RGBA, gl.UNSIGNED_BYTE, waveTexData);
      }
      gl.uniform1i(fgGL.uWave, 0);
      gl.uniform2f(fgGL.uTexel, 1.0 / simW, 1.0 / simH);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }


  /* ========================================================================
     6. 卡片同步物理浮力傾斜（直接讀取卡片下方真實水波斜率）
     ======================================================================== */
  function refreshFloatCards() {
    cardsNeedRefresh = false;
    lastCardRefresh = performance.now();
    const selector =
      "#task-wall-list > .task-item:not(.dragging):not(.edit-mode-item):not(.task-pop-out):not(.task-pop-in-prep), .date-bar, .bank-stats, .big-reward-card, .quick-reward-card, .achievement-card";
    const vh = window.innerHeight;
    const list = [];
    document.querySelectorAll(selector).forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0 || rect.bottom < -20 || rect.top > vh + 20) return;
      list.push({
        el,
        cx: rect.left + rect.width * 0.5,
        cy: rect.top + rect.height * 0.5
      });
    });
    floatCards = list;
  }

  function updateCardBuoyancy(now) {
    if (mediaQueryMotion && mediaQueryMotion.matches) return;
    if (waveEnergy < 0.0006) {
      if (!cardsSettled) {
        floatCards.forEach((item) => {
          item.el.style.transform = "";
        });
        cardsSettled = true;
      }
      return;
    }

    if (cardsNeedRefresh || now - lastCardRefresh > 420) {
      refreshFloatCards();
    }

    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    const wave = bufCurr;
    cardsSettled = false;

    for (let i = 0; i < floatCards.length; i++) {
      const item = floatCards[i];
      if (
        item.el.classList.contains("dragging") ||
        item.el.classList.contains("edit-mode-item") ||
        item.el.classList.contains("task-pop-out")
      ) {
        continue;
      }
      const gx = Math.max(1, Math.min(simW - 2, Math.round((item.cx / vw) * simW)));
      const gy = Math.max(1, Math.min(simH - 2, Math.round((item.cy / vh) * simH)));
      const idx = gy * simW + gx;
      const hVal = wave[idx];
      const dx = (wave[idx + 1] - wave[idx - 1]) * 0.5;
      const dy = (wave[idx + simW] - wave[idx - simW]) * 0.5;

      const mag = Math.abs(hVal) + Math.abs(dx) + Math.abs(dy);
      if (mag < 0.008) {
        if (item.el.style.transform) item.el.style.transform = "";
        continue;
      }

      const tx = Math.max(-4.5, Math.min(4.5, dx * 9.5));
      const ty = Math.max(-4.5, Math.min(4.5, dy * 9.5 - hVal * 4.5));
      const rx = Math.max(-3.6, Math.min(3.6, dy * -11.0));
      const ry = Math.max(-3.6, Math.min(3.6, dx * 11.0));
      const sc = 1.0 + Math.max(-0.012, Math.min(0.015, hVal * 0.022));

      item.el.style.transform =
        `perspective(760px) translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
    }
  }

  /* ========================================================================
     6.5 手繪不規則色塊 2D 同心圓漣漪 & 左下角樣式切換按鈕
     ======================================================================== */
  function buildOrganicRingPath(rOuter, rInner, seed) {
    const segs = 26;
    const p1 = seed * 3.17;
    const p2 = seed * 7.43;
    const p3 = seed * 11.29;
    let dOut = "";
    let dIn = "";

    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      // 外緣不規則手繪起伏
      const wOut =
        1 +
        0.068 * Math.sin(a * 3 + p1) +
        0.044 * Math.cos(a * 5 - p2) +
        0.025 * Math.sin(a * 8 + p3);
      const ox = Math.cos(a) * rOuter * wOut;
      const oy = Math.sin(a) * rOuter * wOut;
      dOut += (i === 0 ? "M " : " L ") + ox.toFixed(1) + " " + oy.toFixed(1);
    }
    dOut += " Z";

    for (let i = segs; i >= 0; i--) {
      const a = (i / segs) * Math.PI * 2;
      // 內緣採用不同相位起伏，讓色塊環產生手繪筆觸的粗細變化
      const wIn =
        1 +
        0.075 * Math.cos(a * 3 + p2) +
        0.052 * Math.sin(a * 4 + p1 * 1.4) +
        0.028 * Math.cos(a * 7 - p3);
      const ix = Math.cos(a) * Math.max(1.2, rInner * wIn);
      const iy = Math.sin(a) * Math.max(1.2, rInner * wIn);
      dIn += (i === segs ? " M " : " L ") + ix.toFixed(1) + " " + iy.toFixed(1);
    }
    dIn += " Z";

    return dOut + dIn;
  }

  function spawnHanddrawnRipple(clientX, clientY, isWake) {
    if (!rippleLayerEl) return;
    // 限制同時在場節點上限，確保多圈漣漪流暢不卡頓
    while (handRipples.length > 72) {
      const old = handRipples.shift();
      if (old && old.el) old.el.remove();
    }

    const palette = ["#e2f8ec", "#9ee3cf", "#f0fdf4"];
    // 點擊/水花生成 6 圈交錯同心圓，滑動水痕生成 2 圈，讓圓心持續波盪不空洞
    const ringCount = isWake ? 2 : 6;
    const baseOuter = isWake ? 24 : 42;
    const sharedStartScale = isWake ? 0.18 : 0.10;
    const sharedEndScale = isWake ? 1.55 : 2.35;
    const sharedDuration = isWake ? 1.05 : 2.35;
    const staggerInterval = isWake ? 0.18 : 0.27;

    for (let i = 0; i < ringCount; i++) {
      const seed = Math.random() * 100 + i * 17.3;
      const thick = isWake ? (2.4 - i * 0.4) : Math.max(1.7, 2.7 - i * 0.16);
      const d = buildOrganicRingPath(baseOuter, baseOuter - thick, seed);
      const rot = (Math.random() * 360).toFixed(1);
      const color = palette[(i + Math.floor(Math.random() * palette.length)) % palette.length];

      const path = createSvgEl("path", {
        d,
        fill: color,
        "fill-rule": "evenodd",
        "fill-opacity": "0",
        transform: `translate(${clientX.toFixed(1)} ${clientY.toFixed(1)}) rotate(${rot}) scale(${sharedStartScale})`
      });
      rippleLayerEl.appendChild(path);

      // 每圈採用相同起始/結束縮放與時長，確保擴散速度一致且間距清晰不重疊
      handRipples.push({
        el: path,
        x: clientX,
        y: clientY,
        rot,
        age: -i * staggerInterval,
        duration: sharedDuration,
        startScale: sharedStartScale,
        endScale: sharedEndScale,
        maxAlpha: isWake ? (0.34 - i * 0.06) : Math.max(0.24, 0.56 - i * 0.05)
      });
    }
  }

  function updateHanddrawnRipples(dt) {
    if (handRipples.length === 0) return;
    for (let i = handRipples.length - 1; i >= 0; i--) {
      const r = handRipples[i];
      r.age += dt;
      if (r.age < 0) continue;
      if (r.age >= r.duration) {
        r.el.remove();
        handRipples.splice(i, 1);
        continue;
      }
      // 固定等速線性擴散，後圈絕不超過前圈
      const p = r.age / r.duration;
      const sc = r.startScale + (r.endScale - r.startScale) * p;
      const fadeIn = Math.min(1, p / 0.12);
      const fadeOut = Math.pow(1 - p, 1.35);
      const alpha = r.maxAlpha * fadeIn * fadeOut;

      r.el.setAttribute(
        "transform",
        `translate(${r.x.toFixed(1)} ${r.y.toFixed(1)}) rotate(${r.rot}) scale(${sc.toFixed(3)})`
      );
      r.el.setAttribute("fill-opacity", alpha.toFixed(3));
    }
  }

  function spawnHanddrawnSplash(x, y, intensity = 1) {
    if (!splashLayerEl) return;
    while (handSplashes.length > 20) {
      const old = handSplashes.shift();
      if (old && old.el) old.el.remove();
    }

    const g = createSvgEl("g", {
      transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`
    });

    // 手繪風格飛濺水珠
    const dropCount = 7;
    const drops = [];
    for (let i = 0; i < dropCount; i++) {
      const ang = (i / dropCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const dist = (18 + Math.random() * 18) * intensity;
      const rx = (2.4 + Math.random() * 1.8) * intensity;
      const ry = (3.8 + Math.random() * 2.4) * intensity;
      const deg = ((ang * 180) / Math.PI + 90).toFixed(1);
      const drop = createSvgEl("ellipse", {
        cx: "0",
        cy: "0",
        rx: rx.toFixed(1),
        ry: ry.toFixed(1),
        fill: i % 2 === 0 ? "#ecfccb" : "#a7f3d0",
        stroke: "#0f3d3e",
        "stroke-width": "0.9",
        "stroke-opacity": "0.55",
        transform: `rotate(${deg})`
      });
      g.appendChild(drop);
      drops.push({ el: drop, ang, dist, deg });
    }

    // 手繪水花波冠弧線
    const arcPath = createSvgEl("path", {
      d: "M -14 -4 Q -8 -16 -2 -6 M 2 -7 Q 9 -18 15 -4 M -10 8 Q 0 16 11 7",
      fill: "none",
      stroke: "#f0fdf4",
      "stroke-width": "2.1",
      "stroke-linecap": "round"
    });
    g.appendChild(arcPath);

    splashLayerEl.appendChild(g);
    handSplashes.push({
      el: g,
      drops,
      arcPath,
      age: 0,
      duration: 0.62
    });
  }

  function updateHanddrawnSplashes(dt) {
    if (handSplashes.length === 0) return;
    for (let i = handSplashes.length - 1; i >= 0; i--) {
      const s = handSplashes[i];
      s.age += dt;
      if (s.age >= s.duration) {
        s.el.remove();
        handSplashes.splice(i, 1);
        continue;
      }
      const p = s.age / s.duration;
      const ease = 1 - Math.pow(1 - p, 2.2);
      const alpha = Math.pow(1 - p, 1.3);

      for (let k = 0; k < s.drops.length; k++) {
        const d = s.drops[k];
        const r = d.dist * ease;
        const lift = -Math.sin(p * Math.PI) * 10;
        const dx = Math.cos(d.ang) * r;
        const dy = Math.sin(d.ang) * r + lift;
        const sc = 1 - p * 0.45;
        d.el.setAttribute(
          "transform",
          `translate(${dx.toFixed(1)} ${dy.toFixed(1)}) rotate(${d.deg}) scale(${sc.toFixed(2)})`
        );
      }
      s.arcPath.setAttribute("transform", `scale(${(0.55 + ease * 0.85).toFixed(2)})`);
      s.el.setAttribute("opacity", alpha.toFixed(3));
    }
  }

  function scatterFishFood(clientX, clientY) {
    if (!foodLayerEl) return;
    while (foodPellets.length > 12) {
      const old = foodPellets.shift();
      if (old && old.el) old.el.remove();
    }

    spawnHanddrawnSplash(clientX, clientY, 1.05);
    spawnHanddrawnRipple(clientX, clientY, false);

    const pelletCount = 6;
    for (let i = 0; i < pelletCount; i++) {
      const ang = (i / pelletCount) * Math.PI * 2 + Math.random() * 0.5;
      const spread = 8 + Math.random() * 26;
      const px = Math.max(24, Math.min((pondW || window.innerWidth) - 24, clientX + Math.cos(ang) * spread));
      const py = Math.max(24, Math.min((pondH || window.innerHeight) - 24, clientY + Math.sin(ang) * spread));
      const r = 3.2 + Math.random() * 1.4;

      const g = createSvgEl("g", {
        transform: `translate(${px.toFixed(1)} ${py.toFixed(1)})`
      });
      g.innerHTML = `
        <ellipse cx="0" cy="1.5" rx="${(r * 1.25).toFixed(1)}" ry="${(r * 0.85).toFixed(1)}" fill="rgba(6, 28, 32, 0.35)"/>
        <path d="M ${(-r).toFixed(1)} 0 C ${(-r).toFixed(1)} ${(-r * 0.9).toFixed(1)}, ${(r * 0.9).toFixed(1)} ${(-r * 1.05).toFixed(1)}, ${r.toFixed(1)} 0 C ${(r * 1.05).toFixed(1)} ${(r * 0.95).toFixed(1)}, ${(-r * 0.85).toFixed(1)} ${r.toFixed(1)}, ${(-r).toFixed(1)} 0 Z"
              fill="${i % 2 === 0 ? "#d97706" : "#b45309"}" stroke="#451a03" stroke-width="0.9"/>
        <circle cx="${(-r * 0.32).toFixed(1)}" cy="${(-r * 0.32).toFixed(1)}" r="${(r * 0.32).toFixed(1)}" fill="#fde68a"/>
      `;
      foodLayerEl.appendChild(g);

      foodPellets.push({
        el: g,
        x: px,
        y: py,
        baseX: px,
        baseY: py,
        phase: Math.random() * Math.PI * 2,
        age: 0,
        maxAge: 14
      });
    }
  }

  function updateFoodPellets(dt, now) {
    if (foodPellets.length === 0) return;
    const t = now * 0.003;
    for (let i = foodPellets.length - 1; i >= 0; i--) {
      const p = foodPellets[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.el.remove();
        foodPellets.splice(i, 1);
        continue;
      }
      p.x = p.baseX + Math.sin(t + p.phase) * 2.2;
      p.y = p.baseY + Math.cos(t * 0.85 + p.phase) * 1.8;
      const fade = p.age > p.maxAge - 1.5 ? Math.max(0, (p.maxAge - p.age) / 1.5) : 1;
      p.el.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
      p.el.setAttribute("opacity", fade.toFixed(2));
    }
  }

  function clearHanddrawnRipples() {
    handRipples.forEach((r) => {
      if (r && r.el) r.el.remove();
    });
    handRipples = [];
    handSplashes.forEach((s) => {
      if (s && s.el) s.el.remove();
    });
    handSplashes = [];
    foodPellets.forEach((p) => {
      if (p && p.el) p.el.remove();
    });
    foodPellets = [];
  }

  function updateRippleToggleButton() {
    if (!rippleToggleBtn) return;
    const isHand = rippleMode === "handdrawn";
    rippleToggleBtn.setAttribute("data-mode", rippleMode);
    rippleToggleBtn.setAttribute("aria-label", isHand ? "切換為真實水波漣漪" : "切換為手繪色塊漣漪");
    rippleToggleBtn.innerHTML = isHand
      ? `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.2 C14.6 2 18 5.8 17.8 10.2 C17.6 14.8 13.8 18 9.6 17.8 C5.2 17.6 2 14.2 2.2 9.8 C2.4 5.4 5.8 2.4 10 2.2 Z M10 5.4 C7.2 5.6 5.2 7.6 5.4 10.2 C5.6 12.8 7.6 14.8 10.2 14.6 C12.8 14.4 14.6 12.4 14.6 9.8 C14.6 7.4 12.6 5.2 10 5.4 Z" fill="currentColor" fill-rule="evenodd"/></svg><span>手繪漣漪</span>`
      : `<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-opacity="0.55"/><circle cx="10" cy="10" r="4.2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="10" cy="10" r="1.4" fill="currentColor"/></svg><span>真實水波</span>`;
  }

  function toggleRippleMode(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    rippleMode = rippleMode === "realistic" ? "handdrawn" : "realistic";
    try {
      localStorage.setItem(RIPPLE_MODE_KEY, rippleMode);
    } catch (_) {}

    if (rippleMode === "handdrawn") {
      // 清除 WebGL 水波殘留並休眠
      waveEnergy = 0;
      if (bufCurr && bufPrev) {
        bufCurr.fill(0);
        bufPrev.fill(0);
      }
      if (useWebGL && fgGL && fgGL.gl) {
        fgGL.gl.clearColor(0, 0, 0, 0);
        fgGL.gl.clear(fgGL.gl.COLOR_BUFFER_BIT);
      }
      spawnHanddrawnRipple(window.innerWidth * 0.28, window.innerHeight * 0.78, false);
    } else {
      clearHanddrawnRipples();
      injectDroplet(window.innerWidth * 0.28, window.innerHeight * 0.78, 5.6, 1.35, false);
    }
    updateRippleToggleButton();
  }

  function createRippleToggleButton() {
    // 取消切換漣漪風格按鈕，長駐手繪風格漣漪
  }

  /* ========================================================================
     6.8 當日任務牆荷葉小青蛙（躍入、跟隨捲動、躍回池塘，同時間最多兩隻）
     ======================================================================== */
  function createFrogMarkup() {
    // 手繪俯視青蛙（吻部朝 -Y 上方，0deg 為朝上）
    return `<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <ellipse cx="32" cy="35.5" rx="18.5" ry="16" fill="rgba(8, 38, 22, 0.22)"/>
      <path d="M 22 25 C 16 24 12 20 13 15 C 10 14 8 11 10 10 C 12 9 13 12 14 13 C 14 10 16 8 17.5 9.5 C 18.5 10.5 17.5 13 17 14 C 19 12 21 12 21.5 13.5 C 22 15 19.5 16.5 18 17.5 C 18 20 20 21 24 22 Z" fill="#52a83b" stroke="#14532d" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M 42 25 C 48 24 52 20 51 15 C 54 14 56 11 54 10 C 52 9 51 12 50 13 C 50 10 48 8 46.5 9.5 C 45.5 10.5 46.5 13 47 14 C 45 12 43 12 42.5 13.5 C 42 15 44.5 16.5 46 17.5 C 46 20 44 21 40 22 Z" fill="#52a83b" stroke="#14532d" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M 16 44 C 11 45 7 49 9 51 C 10.5 52 13 49 14.5 48 C 12 51 11 54 13.5 55 C 15.5 55.5 17 52 17.5 50 C 17 53 18.5 55.5 20.5 54.5 C 22 53.5 21 49.5 20 47 Z" fill="#3f8f33" stroke="#14532d" stroke-width="1.35" stroke-linejoin="round"/>
      <path d="M 48 44 C 53 45 57 49 55 51 C 53.5 52 51 49 49.5 48 C 52 51 53 54 50.5 55 C 48.5 55.5 47 52 46.5 50 C 47 53 45.5 55.5 43.5 54.5 C 42 53.5 43 49.5 44 47 Z" fill="#3f8f33" stroke="#14532d" stroke-width="1.35" stroke-linejoin="round"/>
      <path d="M 24 44 C 14 48 8 41 12 34 C 15 29 21 31 23 36 Z" fill="#5ab23e" stroke="#14532d" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M 40 44 C 50 48 56 41 52 34 C 49 29 43 31 41 36 Z" fill="#5ab23e" stroke="#14532d" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M 13 38 Q 16 41 20 39 M 51 38 Q 48 41 44 39" fill="none" stroke="#14532d" stroke-opacity="0.55" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M 32 9 C 38.5 9 43 15 44 23 C 45.5 32 45 43 39.5 48.5 C 36.5 51.5 27.5 51.5 24.5 48.5 C 19 43 18.5 32 20 23 C 21 15 25.5 9 32 9 Z" fill="#6cc24a" stroke="#14532d" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M 32 13 C 35 16 36 28 35 45 C 33 47 31 47 29 45 C 28 28 29 16 32 13 Z" fill="#bef264" fill-opacity="0.52"/>
      <path d="M 24 24 Q 22.5 34 25 44 M 40 24 Q 41.5 34 39 44" fill="none" stroke="#d9f99d" stroke-opacity="0.68" stroke-width="1.3" stroke-linecap="round"/>
      <ellipse cx="26.5" cy="31" rx="2.6" ry="3.2" transform="rotate(-14 26.5 31)" fill="#2f7d32" fill-opacity="0.52"/>
      <ellipse cx="38" cy="35" rx="2.8" ry="3.4" transform="rotate(16 38 35)" fill="#2f7d32" fill-opacity="0.52"/>
      <circle cx="28" cy="41.5" r="2.1" fill="#2f7d32" fill-opacity="0.48"/>
      <circle cx="36.5" cy="26.5" r="1.8" fill="#2f7d32" fill-opacity="0.46"/>
      <circle cx="29.3" cy="12.6" r="0.95" fill="#14532d"/>
      <circle cx="34.7" cy="12.6" r="0.95" fill="#14532d"/>
      <ellipse cx="23.5" cy="18.5" rx="4.4" ry="4.8" transform="rotate(-18 23.5 18.5)" fill="#84cc16" stroke="#14532d" stroke-width="1.4"/>
      <ellipse cx="40.5" cy="18.5" rx="4.4" ry="4.8" transform="rotate(18 40.5 18.5)" fill="#84cc16" stroke="#14532d" stroke-width="1.4"/>
      <ellipse cx="22.4" cy="17.8" rx="2.7" ry="3.1" transform="rotate(-18 22.4 17.8)" fill="#fef08a"/>
      <ellipse cx="41.6" cy="17.8" rx="2.7" ry="3.1" transform="rotate(18 41.6 17.8)" fill="#fef08a"/>
      <ellipse cx="21.9" cy="17.3" rx="1.4" ry="1.9" transform="rotate(-18 21.9 17.3)" fill="#0f172a"/>
      <ellipse cx="42.1" cy="17.3" rx="1.4" ry="1.9" transform="rotate(18 42.1 17.3)" fill="#0f172a"/>
      <circle cx="22.6" cy="16.4" r="0.7" fill="#ffffff"/>
      <circle cx="41.4" cy="16.4" r="0.7" fill="#ffffff"/>
    </svg>`;
  }

  function getTodayLotusCards() {
    const selector =
      "#task-wall-list > .task-item:not(.past-task):not(.achievement-task):not(.edit-mode-item):not(.dragging):not(.task-pop-out):not(.task-pop-in-prep)";
    const list = [];
    document.querySelectorAll(selector).forEach((card) => {
      if (card.offsetParent === null) return;
      const rect = card.getBoundingClientRect();
      if (rect.width < 120 || rect.height < 40) return;
      if (rect.bottom < 70 || rect.top > window.innerHeight - 60) return;
      list.push(card);
    });
    return list;
  }

  function spawnPondFrog() {
    if (!frogJumpLayerEl || pondFrogs.length >= 2) return;
    const candidates = getTodayLotusCards().filter(
      (card) => !pondFrogs.some((f) => f.card === card)
    );
    if (candidates.length === 0) return;

    const card = candidates[Math.floor(Math.random() * candidates.length)];
    const rect = card.getBoundingClientRect();
    const fromLeft = Math.random() < 0.5;
    const startX = fromLeft ? -56 : window.innerWidth + 56;
    const startY = rect.top + rect.height * (0.2 + Math.random() * 0.5);

    // 落在荷葉輪廓安全內側（適配 56px 俯視青蛙，避免被波浪 clip-path 裁切）
    const minX = Math.min(rect.width * 0.45, 96);
    const maxX = Math.max(minX, rect.width - 104);
    const relX = Math.max(minX, Math.min(maxX, rect.width * (0.54 + (Math.random() - 0.5) * 0.14)));
    const relY = rect.height >= 64
      ? Math.max(32, Math.min(rect.height - 32, rect.height * 0.5))
      : rect.height * 0.5;

    const destX = rect.left + relX;
    const destY = rect.top + relY;
    const jumpAngle = (Math.atan2(destY - startY, destX - startX) * 180) / Math.PI + 90;
    const sitAngle = (fromLeft ? 34 : -34) + (Math.random() - 0.5) * 44;

    const el = document.createElement("div");
    el.className = "sm-jumping-frog";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = createFrogMarkup();
    frogJumpLayerEl.appendChild(el);

    pondFrogs.push({
      state: "jumping-in",
      el,
      card,
      relX,
      relY,
      startX,
      startY,
      jumpAngle,
      sitAngle,
      timer: 0,
      jumpDur: 0.62,
      stayDur: 8.5 + Math.random() * 6.5,
      fromLeft
    });
  }

  function launchFrogOut(frog) {
    if (!frog || frog.state === "jumping-out") return;
    const rect = frog.el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      frog.el.remove();
      frog.state = "done";
      return;
    }
    const curX = rect.left + rect.width * 0.5;
    const curY = rect.top + rect.height * 0.5;

    if (frogJumpLayerEl && frog.el.parentElement !== frogJumpLayerEl) {
      frog.el.className = "sm-jumping-frog";
      frog.el.style.left = "0px";
      frog.el.style.top = "0px";
      frogJumpLayerEl.appendChild(frog.el);
    }

    const toLeft = curX < window.innerWidth * 0.5;
    frog.state = "jumping-out";
    frog.startX = curX;
    frog.startY = curY;
    frog.targetX = toLeft ? -60 : window.innerWidth + 60;
    frog.targetY = curY + (Math.random() - 0.5) * 48;
    frog.jumpAngle = (Math.atan2(frog.targetY - curY, frog.targetX - curX) * 180) / Math.PI + 90;
    frog.timer = 0;
    frog.jumpDur = 0.58;
    spawnHanddrawnSplash(curX, curY + 8, 0.92);
    spawnHanddrawnRipple(curX, curY + 8, true);
  }

  function updatePondFrogs(dt) {
    if (!frogJumpLayerEl) return;

    if (pondFrogs.length < 2) {
      frogSpawnCooldown -= dt;
      if (frogSpawnCooldown <= 0) {
        frogSpawnCooldown = 7.5 + Math.random() * 6.5;
        spawnPondFrog();
      }
    }

    for (let i = pondFrogs.length - 1; i >= 0; i--) {
      const f = pondFrogs[i];
      f.timer += dt;

      const cardHidden = !f.card || !document.body.contains(f.card) || f.card.offsetParent === null;
      const cardInvalid =
        cardHidden ||
        f.card.classList.contains("past-task") ||
        f.card.classList.contains("edit-mode-item") ||
        f.card.classList.contains("dragging") ||
        f.card.classList.contains("task-pop-out");

      if (f.state === "jumping-in") {
        if (cardInvalid) {
          f.el.remove();
          pondFrogs.splice(i, 1);
          continue;
        }
        const rect = f.card.getBoundingClientRect();
        const destX = rect.left + f.relX;
        const destY = rect.top + f.relY;
        const p = Math.min(1, f.timer / f.jumpDur);
        const arcY = -Math.sin(p * Math.PI) * 64;
        const curX = f.startX + (destX - f.startX) * p;
        const curY = f.startY + (destY - f.startY) * p + arcY;
        const heading = (Math.atan2(destY - f.startY, destX - f.startX) * 180) / Math.PI + 90;
        const stretch = 1 + Math.sin(p * Math.PI) * 0.24;
        const jumpScale = 1 + Math.sin(p * Math.PI) * 0.16;

        f.el.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0) rotate(${heading.toFixed(1)}deg) scale(${(jumpScale / Math.sqrt(stretch)).toFixed(2)}, ${(jumpScale * stretch).toFixed(2)})`;

        if (p >= 1) {
          f.state = "sitting";
          f.timer = 0;
          f.el.className = "sm-task-frog";
          f.el.style.left = `${f.relX.toFixed(1)}px`;
          f.el.style.top = `${f.relY.toFixed(1)}px`;
          f.el.style.transform = `rotate(${f.sitAngle.toFixed(1)}deg) scale(1.12, 0.88)`;
          f.card.appendChild(f.el);
          spawnHanddrawnRipple(destX, destY + 8, true);
        }
      } else if (f.state === "sitting") {
        // 切換分頁導致任務卡不可見時，直接靜默移除避免跨分頁跳出
        if (cardHidden) {
          f.el.remove();
          pondFrogs.splice(i, 1);
          continue;
        }
        if (cardInvalid || f.timer >= f.stayDur) {
          launchFrogOut(f);
          if (f.state === "done") pondFrogs.splice(i, 1);
          continue;
        }
        const squashCycle = Math.sin(f.timer * 3.2);
        const hop = f.timer < 0.22 ? (1 - f.timer / 0.22) * 0.14 : 0;
        const sx = 1 + squashCycle * 0.035 + hop;
        const sy = 1 - squashCycle * 0.035 - hop;
        f.el.style.transform = `rotate(${f.sitAngle.toFixed(1)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
      } else if (f.state === "jumping-out") {
        const p = Math.min(1, f.timer / f.jumpDur);
        const arcY = -Math.sin(p * Math.PI) * 58;
        const curX = f.startX + (f.targetX - f.startX) * p;
        const curY = f.startY + (f.targetY - f.startY) * p + arcY;
        const stretch = 1 + Math.sin(p * Math.PI) * 0.24;
        const jumpScale = 1 + Math.sin(p * Math.PI) * 0.16;

        f.el.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0) rotate(${f.jumpAngle.toFixed(1)}deg) scale(${(jumpScale / Math.sqrt(stretch)).toFixed(2)}, ${(jumpScale * stretch).toFixed(2)})`;

        if (p >= 1) {
          f.el.remove();
          pondFrogs.splice(i, 1);
        }
      }
    }
  }

  function clearPondFrogs() {
    pondFrogs.forEach((f) => {
      if (f && f.el) f.el.remove();
    });
    pondFrogs = [];
  }

  /* ========================================================================
     7. 指標互動（長駐手繪漣漪 + 水面長按 1.5 秒撒飼料）
     ======================================================================== */
  function showFeedHoldIndicator(x, y) {
    if (!feedHoldIndicator) {
      const div = document.createElement("div");
      div.className = "sm-feed-hold-ring";
      div.setAttribute("aria-hidden", "true");
      div.innerHTML = `<svg viewBox="0 0 54 54" width="54" height="54">
        <circle cx="27" cy="27" r="22" fill="none" stroke="rgba(236, 252, 203, 0.28)" stroke-width="2.2" stroke-dasharray="4 4"/>
        <circle class="sm-hold-progress" cx="27" cy="27" r="22" fill="none" stroke="#fde047" stroke-width="2.6" stroke-linecap="round"/>
      </svg>`;
      document.body.appendChild(div);
      feedHoldIndicator = div;
    }
    feedHoldIndicator.style.left = `${x.toFixed(1)}px`;
    feedHoldIndicator.style.top = `${y.toFixed(1)}px`;
    const prog = feedHoldIndicator.querySelector(".sm-hold-progress");
    if (prog) {
      prog.style.animation = "none";
      void prog.offsetWidth;
      prog.style.animation = "";
    }
    feedHoldIndicator.classList.add("is-visible");
  }

  function cancelFeedHold() {
    feedHoldTracking = false;
    feedHoldPointerId = null;
    if (feedHoldTimer) {
      clearTimeout(feedHoldTimer);
      feedHoldTimer = 0;
    }
    if (feedHoldShowTimer) {
      clearTimeout(feedHoldShowTimer);
      feedHoldShowTimer = 0;
    }
    if (feedHoldIndicator) {
      feedHoldIndicator.classList.remove("is-visible");
    }
  }

  function isInteractiveOrCardTarget(target) {
    if (!target || !target.closest) return false;
    return Boolean(
      target.closest(
        "button, a, input, textarea, select, label, .modal-box, .stamp-box, .task-item, .main-header, .tabs, .date-bar, .bank-stats, .big-reward-card, .quick-reward-card, .achievement-card, .redeem-bar"
      )
    );
  }

  function onPointerDown(e) {
    if (isPaused()) return;
    pointerActive = true;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    cardsNeedRefresh = true;

    cancelFeedHold();
    if (!isInteractiveOrCardTarget(e.target)) {
      feedHoldTracking = true;
      feedHoldPointerId = e.pointerId;
      feedHoldStartX = e.clientX;
      feedHoldStartY = e.clientY;
      const hx = e.clientX;
      const hy = e.clientY;
      feedHoldTimer = setTimeout(() => {
        if (!feedHoldTracking || isPaused()) return;
        cancelFeedHold();
        scatterFishFood(hx, hy);
      }, 1500);
      feedHoldShowTimer = setTimeout(() => {
        if (feedHoldTracking && !isPaused()) {
          showFeedHoldIndicator(hx, hy);
        }
      }, 320);
    }

    if (rippleMode === "handdrawn") {
      spawnHanddrawnRipple(e.clientX, e.clientY, false);
    } else {
      injectDroplet(e.clientX, e.clientY, 5.4, 1.38, false);
    }
  }

  function onPointerMove(e) {
    if (isPaused()) return;
    if (feedHoldTracking && e.pointerId === feedHoldPointerId) {
      if (Math.hypot(e.clientX - feedHoldStartX, e.clientY - feedHoldStartY) > 14) {
        cancelFeedHold();
      }
    }
    if (e.pointerType === "mouse" && !pointerActive && e.buttons === 0) return;

    const x = e.clientX;
    const y = e.clientY;
    const dx = x - lastPointerX;
    const dy = y - lastPointerY;
    const dist = Math.hypot(dx, dy);

    if (rippleMode === "handdrawn") {
      if (dist < 28) return;
      spawnHanddrawnRipple(x, y, true);
      lastPointerX = x;
      lastPointerY = y;
      return;
    }

    if (dist < 6) return;

    const steps = Math.min(8, Math.max(1, Math.ceil(dist / 14)));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      injectDroplet(lastPointerX + dx * t, lastPointerY + dy * t, 3.6, 0.42, true);
    }
    lastPointerX = x;
    lastPointerY = y;
  }

  function onPointerUp(e) {
    pointerActive = false;
    if (!e || feedHoldPointerId === null || e.pointerId === feedHoldPointerId) {
      cancelFeedHold();
    }
  }

  function onScroll() {
    cardsNeedRefresh = true;
    cancelFeedHold();
  }

  function mainLoop(now) {
    if (!active) {
      rafId = 0;
      return;
    }
    const dt = lastLoopNow ? Math.min(0.05, Math.max(0.001, (now - lastLoopNow) * 0.001)) : 0.016;
    lastLoopNow = now;

    if (!isPaused()) {
      updateFoodPellets(dt, now);
      updatePondFishes(dt, now);
      updatePondFrogs(dt);

      if (rippleMode === "handdrawn") {
        updateHanddrawnRipples(dt);
        updateHanddrawnSplashes(dt);
      } else {
        // 僅在手指互動產生波紋時運轉淺水引擎，平時完全休眠省電
        if (waveEnergy > 0.00012) {
          stepShallowWater(2);
          if (useWebGL && fgGL) {
            renderWebGL();
          }
        } else if (waveEnergy > 0) {
          waveEnergy = 0;
          if (useWebGL && fgGL) {
            renderWebGL();
          }
        }
      }

      updateTaskMotes(now);
    }
    rafId = requestAnimationFrame(mainLoop);
  }

  /* ========================================================================
     8. 自訂設定按鈕與任務卡星芒微粒
     ======================================================================== */
  function injectSettingsIcons() {
    const svgMarkup = `
      <svg class="sm-custom-gear" viewBox="0 0 40 40" aria-hidden="true">
        <defs>
          <linearGradient id="sm_btn_lotus_out" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stop-color="#ea580c"/>
            <stop offset="55%" stop-color="#fb7185"/>
            <stop offset="100%" stop-color="#fed7aa"/>
          </linearGradient>
          <linearGradient id="sm_btn_lotus_in" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stop-color="#f97316"/>
            <stop offset="58%" stop-color="#fda4af"/>
            <stop offset="100%" stop-color="#fff7ed"/>
          </linearGradient>
          <radialGradient id="sm_btn_lotus_core" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#fef08a"/>
            <stop offset="70%" stop-color="#f59e0b"/>
            <stop offset="100%" stop-color="#b45309"/>
          </radialGradient>
        </defs>
        <g transform="translate(20 20)">
          <path d="M 0 0 C -5 -7 -4 -16 0 -19 C 4 -16 5 -7 0 0 Z" transform="rotate(22)" fill="#4d7c0f" fill-opacity="0.72"/>
          <path d="M 0 0 C -5 -7 -4 -16 0 -19 C 4 -16 5 -7 0 0 Z" transform="rotate(142)" fill="#4d7c0f" fill-opacity="0.72"/>
          <path d="M 0 0 C -5 -7 -4 -16 0 -19 C 4 -16 5 -7 0 0 Z" transform="rotate(262)" fill="#4d7c0f" fill-opacity="0.72"/>

          <path d="M 0 0 C -5.5 -7 -4.5 -14.5 0 -18.5 C 4.5 -14.5 5.5 -7 0 0 Z" transform="rotate(0)" fill="url(#sm_btn_lotus_out)" stroke="#9a3412" stroke-opacity="0.35" stroke-width="0.7"/>
          <path d="M 0 0 C -5.5 -7 -4.5 -14.5 0 -18.5 C 4.5 -14.5 5.5 -7 0 0 Z" transform="rotate(51.4)" fill="url(#sm_btn_lotus_out)" stroke="#9a3412" stroke-opacity="0.35" stroke-width="0.7"/>
          <path d="M 0 0 C -5.5 -7 -4.5 -14.5 0 -18.5 C 4.5 -14.5 5.5 -7 0 0 Z" transform="rotate(102.8)" fill="url(#sm_btn_lotus_out)" stroke="#9a3412" stroke-opacity="0.35" stroke-width="0.7"/>
          <path d="M 0 0 C -5.5 -7 -4.5 -14.5 0 -18.5 C 4.5 -14.5 5.5 -7 0 0 Z" transform="rotate(154.2)" fill="url(#sm_btn_lotus_out)" stroke="#9a3412" stroke-opacity="0.35" stroke-width="0.7"/>
          <path d="M 0 0 C -5.5 -7 -4.5 -14.5 0 -18.5 C 4.5 -14.5 5.5 -7 0 0 Z" transform="rotate(205.6)" fill="url(#sm_btn_lotus_out)" stroke="#9a3412" stroke-opacity="0.35" stroke-width="0.7"/>
          <path d="M 0 0 C -5.5 -7 -4.5 -14.5 0 -18.5 C 4.5 -14.5 5.5 -7 0 0 Z" transform="rotate(257)" fill="url(#sm_btn_lotus_out)" stroke="#9a3412" stroke-opacity="0.35" stroke-width="0.7"/>
          <path d="M 0 0 C -5.5 -7 -4.5 -14.5 0 -18.5 C 4.5 -14.5 5.5 -7 0 0 Z" transform="rotate(308.4)" fill="url(#sm_btn_lotus_out)" stroke="#9a3412" stroke-opacity="0.35" stroke-width="0.7"/>

          <path d="M 0 0 C -4.2 -5 -3.5 -11 0 -14 C 3.5 -11 4.2 -5 0 0 Z" transform="rotate(26)" fill="url(#sm_btn_lotus_in)" stroke="#c2410c" stroke-opacity="0.28" stroke-width="0.6"/>
          <path d="M 0 0 C -4.2 -5 -3.5 -11 0 -14 C 3.5 -11 4.2 -5 0 0 Z" transform="rotate(98)" fill="url(#sm_btn_lotus_in)" stroke="#c2410c" stroke-opacity="0.28" stroke-width="0.6"/>
          <path d="M 0 0 C -4.2 -5 -3.5 -11 0 -14 C 3.5 -11 4.2 -5 0 0 Z" transform="rotate(170)" fill="url(#sm_btn_lotus_in)" stroke="#c2410c" stroke-opacity="0.28" stroke-width="0.6"/>
          <path d="M 0 0 C -4.2 -5 -3.5 -11 0 -14 C 3.5 -11 4.2 -5 0 0 Z" transform="rotate(242)" fill="url(#sm_btn_lotus_in)" stroke="#c2410c" stroke-opacity="0.28" stroke-width="0.6"/>
          <path d="M 0 0 C -4.2 -5 -3.5 -11 0 -14 C 3.5 -11 4.2 -5 0 0 Z" transform="rotate(314)" fill="url(#sm_btn_lotus_in)" stroke="#c2410c" stroke-opacity="0.28" stroke-width="0.6"/>

          <circle cx="0" cy="0" r="4.6" fill="url(#sm_btn_lotus_core)"/>
          <circle cx="0" cy="0" r="2.1" fill="#fef9c3"/>
        </g>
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

  function syncTaskMotes() {
    cardsNeedRefresh = true;
    if (!active || (mediaQueryMotion && mediaQueryMotion.matches)) {
      clearTaskMotes();
      return;
    }
    const selector =
      "#task-wall-list > .task-item:not(.past-task):not(.achievement-task):not(.edit-mode-item):not(.dragging):not(.task-pop-out):not(.task-pop-in-prep)";
    const validCards = new Set(document.querySelectorAll(selector));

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
      mote.innerHTML = `<svg viewBox="0 0 16 16" width="12" height="12"><circle cx="8" cy="8" r="4.8" fill="#ecfccb" fill-opacity="0.88"/><circle cx="6.6" cy="6.4" r="1.6" fill="#ffffff"/></svg>`;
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
     9. 主題掛載與卸載（嚴格資源回收，切換主題零殘留）
     ======================================================================== */
  function handleResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (active) initSimulationGrid();
    }, 160);
  }

  function mountThemeRuntime() {
    if (active) return;
    active = true;
    startTime = performance.now();
    lastLoopNow = startTime;
    ambientTimer = startTime;
    ensureThemeStyle();

    rootLayer = document.createElement("div");
    rootLayer.id = `${THEME_ID}-runtime-root`;

    bgWrapEl = document.createElement("div");
    bgWrapEl.className = "sm-stage-bg";
    bgWrapEl.setAttribute("aria-hidden", "true");

    const fgWrap = document.createElement("div");
    fgWrap.className = "sm-stage-fg";
    fgWrap.setAttribute("aria-hidden", "true");
    fgCanvas = document.createElement("canvas");
    fgCanvas.className = "sm-water-canvas";
    fgWrap.appendChild(fgCanvas);

    frogJumpLayerEl = document.createElement("div");
    frogJumpLayerEl.className = "sm-frog-jump-layer";
    frogJumpLayerEl.setAttribute("aria-hidden", "true");

    rootLayer.appendChild(bgWrapEl);
    rootLayer.appendChild(fgWrap);
    rootLayer.appendChild(frogJumpLayerEl);
    document.body.appendChild(rootLayer);

    fgGL = createWebGLPass(fgCanvas, FRAG_FG_SRC, true);
    useWebGL = Boolean(fgGL);

    if (!useWebGL) {
      destroyWebGLPass(fgGL);
      fgGL = null;
      fallbackFgCtx = fgCanvas.getContext("2d");
    }

    initSimulationGrid();
    injectSettingsIcons();
    frogSpawnCooldown = 2.8;

    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("pointercancel", onPointerUp, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", handleResize, { passive: true });

    if (typeof ResizeObserver === "function") {
      taskResizeObserver = new ResizeObserver((entries) => {
        cardsNeedRefresh = true;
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

    // 開場送出一道清澈手繪歡迎漣漪
    if (!isPaused()) {
      spawnHanddrawnRipple(window.innerWidth * 0.5, window.innerHeight * 0.34, false);
    }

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
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerUp);
    window.removeEventListener("scroll", onScroll);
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

    floatCards.forEach((item) => {
      item.el.style.transform = "";
    });
    floatCards = [];
    cardsSettled = true;

    removeSettingsIcons();
    destroyWebGLPass(bgGL);
    destroyWebGLPass(fgGL);
    bgGL = null;
    fgGL = null;
    fallbackBgCtx = null;
    fallbackFgCtx = null;
    useWebGL = false;

    cancelFeedHold();
    if (feedHoldIndicator) {
      feedHoldIndicator.remove();
      feedHoldIndicator = null;
    }
    clearPondFrogs();
    clearHanddrawnRipples();
    if (rootLayer) {
      rootLayer.remove();
      rootLayer = null;
    }
    bgWrapEl = null;
    pondSvgEl = null;
    fishLayerEl = null;
    foodLayerEl = null;
    splashLayerEl = null;
    rippleLayerEl = null;
    frogJumpLayerEl = null;
    rippleToggleBtn = null;
    pondFishes = [];
    lastLoopNow = 0;
    bgCanvas = null;
    fgCanvas = null;
    bufCurr = null;
    bufPrev = null;
    waveTexData = null;
    waveEnergy = 0;
    bgImageReady = false;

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
          clearPondFrogs();
          cancelFeedHold();
          if (fgGL && fgGL.gl) {
            fgGL.gl.clearColor(0, 0, 0, 0);
            fgGL.gl.clear(fgGL.gl.COLOR_BUFFER_BIT);
          }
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
