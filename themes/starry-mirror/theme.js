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

  // DOM & 渲染狀態
  let rootLayer = null;
  let bgWrapEl = null;
  let pondSvgEl = null;
  let fishLayerEl = null;
  let pondFishes = [];
  let pondW = 0;
  let pondH = 0;
  let lastLoopNow = 0;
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
        z-index: -1;
        pointer-events: none;
        overflow: hidden;
      }
      html[data-theme="${THEME_ID}"] .sm-stage-fg {
        position: fixed;
        inset: 0;
        z-index: 9998;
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

      /* 任務卡邊緣露珠水光微粒 */
      html[data-theme="${THEME_ID}"] .sm-orbit-mote {
        position: absolute;
        left: 0;
        top: 0;
        width: 12px;
        height: 12px;
        margin-left: -6px;
        margin-top: -6px;
        pointer-events: none;
        z-index: 3;
        filter: drop-shadow(0 0 5px rgba(217, 249, 157, 0.9));
        will-change: transform, opacity;
      }

      /* 自訂設定按鈕：水滴稜鏡星月羅盤 */
      html[data-theme="${THEME_ID}"] #btn-open-settings > svg:not(.sm-custom-gear),
      html[data-theme="${THEME_ID}"] .inline-gear-icon > svg:not(.sm-custom-gear) {
        display: none !important;
      }
      html[data-theme="${THEME_ID}"] .sm-custom-gear {
        width: 40px;
        height: 40px;
        display: block;
        filter: drop-shadow(0 0 10px rgba(125, 211, 252, 0.78));
        animation: sm-compass-float 4.8s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .inline-gear-icon .sm-custom-gear {
        width: 22px;
        height: 22px;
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

      /* 深色模式對比補正 */
      html[data-theme="${THEME_ID}"] .simple-mode-bar {
        background: rgba(12, 22, 54, 0.44);
        border-color: rgba(165, 226, 255, 0.34);
        color: #f4f9ff;
        backdrop-filter: blur(4px);
        -webkit-backdrop-filter: blur(4px);
      }
      html[data-theme="${THEME_ID}"] .simple-mode-title {
        color: #ffffff;
        text-shadow: 0 0 10px rgba(125, 211, 252, 0.5), 0 1px 4px rgba(3, 6, 22, 0.85);
      }
      html[data-theme="${THEME_ID}"] .simple-goal-card {
        background: linear-gradient(135deg, rgba(16, 28, 68, 0.44), rgba(40, 24, 80, 0.38));
        border: 1px solid rgba(186, 230, 253, 0.38);
        color: #ffffff;
        text-shadow: 0 1px 4px rgba(3, 6, 22, 0.85);
        box-shadow: 0 10px 26px rgba(4, 9, 30, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.34);
        backdrop-filter: blur(3.5px);
        -webkit-backdrop-filter: blur(3.5px);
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
     2. 當日獎章 / 零章獎章 / 角落閃光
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
      <ellipse cx="48" cy="101" rx="34" ry="7" fill="none" stroke="#7dd3fc" stroke-opacity="0.55" stroke-width="1.4"/>
      <ellipse cx="48" cy="101" rx="22" ry="4" fill="none" stroke="#f0abfc" stroke-opacity="0.5" stroke-width="1.1"/>
      <circle cx="48" cy="14" r="6" fill="none" stroke="url(#sm_m_rim_${seq})" stroke-width="2.6"/>
      <path d="M48 3 L50 9 L56 11 L50 13 L48 19 L46 13 L40 11 L46 9 Z" fill="#ffffff"/>
      <path d="M48 18 C 63 36 80 54 80 71 C 80 89 66 100 48 100 C 30 100 16 89 16 71 C 16 54 33 36 48 18 Z"
            fill="url(#sm_m_drop_${seq})" stroke="url(#sm_m_rim_${seq})" stroke-width="3.2"/>
      <path d="M48 25 C 60 40 73 56 73 70 C 73 84 62 93 48 93 C 34 93 23 84 23 70 C 23 56 36 40 48 25 Z"
            fill="none" stroke="#e0f2fe" stroke-opacity="0.45" stroke-width="1.2"/>
      <path d="M26 68 Q 48 56 70 72" fill="none" stroke="url(#sm_m_rib_${seq})" stroke-opacity="0.48" stroke-width="8" stroke-linecap="round"/>
      <path d="M31 58 C 33 48 39 39 45 31" fill="none" stroke="#ffffff" stroke-opacity="0.82" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="29" cy="66" r="2.2" fill="#ffffff" fill-opacity="0.85"/>
      <circle cx="66" cy="59" r="1.8" fill="#f0abfc"/>
      <circle cx="61" cy="84" r="1.4" fill="#7dd3fc"/>
      <text x="48" y="76" text-anchor="middle" font-size="${fontSize}" font-weight="900"
            fill="url(#sm_m_num_${seq})" stroke="#1e1b4b" stroke-width="2.4" paint-order="stroke"
            font-family="system-ui, -apple-system, sans-serif">${escapeHTML(textStr)}</text>
    </svg></div>`;
  }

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

    // 角落荷葉裝飾
    const pads = [
      { x: width * 0.08, y: height * 0.1, r: Math.min(width, height) * 0.16, notch: 0.4 },
      { x: width * 0.92, y: height * 0.22, r: Math.min(width, height) * 0.17, notch: 2.6 },
      { x: width * 0.88, y: height * 0.86, r: Math.min(width, height) * 0.18, notch: 3.6 },
      { x: width * 0.12, y: height * 0.84, r: Math.min(width, height) * 0.14, notch: -0.6 }
    ];
    pads.forEach((p) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.notch);
      ctx.fillStyle = "rgba(6, 26, 32, 0.38)";
      ctx.beginPath();
      ctx.arc(4, 7, p.r, 0.18, Math.PI * 2 - 0.18);
      ctx.lineTo(4, 7);
      ctx.closePath();
      ctx.fill();

      const pg = ctx.createRadialGradient(-p.r * 0.25, -p.r * 0.25, p.r * 0.1, 0, 0, p.r);
      pg.addColorStop(0, "#9bd06c");
      pg.addColorStop(0.55, "#4c9655");
      pg.addColorStop(1, "#225a41");
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0.18, Math.PI * 2 - 0.18);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(218, 246, 175, 0.35)";
      ctx.lineWidth = 1.2;
      for (let v = 0; v < 9; v++) {
        const ang = 0.45 + (v / 8) * (Math.PI * 2 - 0.9);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * p.r * 0.86, Math.sin(ang) * p.r * 0.86);
        ctx.stroke();
      }
      ctx.restore();
    });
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
    ctx.shadowColor = isRose ? "rgba(242, 106, 75, 0.32)" : "rgba(6, 28, 32, 0.48)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    helpers.drawRoundRect(ctx, x, y, width, height, radius);
    const baseGrad = ctx.createLinearGradient(x, y, x + width, y + height);
    if (isRose) {
      baseGrad.addColorStop(0, "rgba(116, 62, 58, 0.86)");
      baseGrad.addColorStop(0.55, "rgba(56, 86, 68, 0.84)");
      baseGrad.addColorStop(1, "rgba(32, 74, 58, 0.88)");
    } else {
      baseGrad.addColorStop(0, "rgba(74, 138, 78, 0.88)");
      baseGrad.addColorStop(0.5, "rgba(44, 104, 68, 0.88)");
      baseGrad.addColorStop(1, "rgba(26, 72, 54, 0.90)");
    }
    ctx.fillStyle = baseGrad;
    ctx.fill();
    ctx.restore();

    ctx.save();
    helpers.drawRoundRect(ctx, x, y, width, height, radius);
    ctx.clip();
    const cx = idx % 2 === 0 ? x + width * 0.82 : x + width * 0.18;
    const cy = idx % 2 === 0 ? y + height * 0.16 : y + height * 0.84;
    ctx.strokeStyle = isRose ? "rgba(255, 214, 178, 0.24)" : "rgba(217, 249, 157, 0.24)";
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
    ctx.restore();

    ctx.save();
    helpers.drawRoundRect(ctx, x, y, width, height, radius);
    ctx.strokeStyle = isRose ? "rgba(254, 202, 164, 0.65)" : "rgba(190, 238, 148, 0.62)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    return {
      titleColor: "#f7fee7",
      metaColor: "#d9f99d",
      textShadowColor: "rgba(6, 26, 22, 0.78)",
      tagBg: isRose ? "rgba(251, 146, 60, 0.26)" : "rgba(163, 230, 53, 0.22)",
      tagBorder: isRose ? "rgba(253, 186, 116, 0.56)" : "rgba(217, 249, 157, 0.48)",
      tagColor: "#fefce8",
      badgeBg: "rgba(16, 54, 42, 0.88)",
      badgeBorder: isRose ? "#fdba74" : "#bef264",
      badgeShadow: "rgba(16, 64, 52, 0.4)"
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

  function buildLilyPadMarkup(cx, cy, r, notchAngleDeg, tintVariant) {
    const fillId = tintVariant === 0 ? "sm_pad_bright" : (tintVariant === 1 ? "sm_pad_mid" : "sm_pad_deep");
    // 不規則手繪荷葉輪廓（局部座標，缺口朝右側 0 度）
    const d = `
      M 0 0
      L ${(r * 0.96).toFixed(1)} ${(r * 0.19).toFixed(1)}
      C ${(r * 0.92).toFixed(1)} ${(r * 0.62).toFixed(1)}, ${(r * 0.56).toFixed(1)} ${(r * 0.99).toFixed(1)}, ${(r * 0.06).toFixed(1)} ${(r * 1.01).toFixed(1)}
      C ${(-r * 0.46).toFixed(1)} ${(r * 1.03).toFixed(1)}, ${(-r * 0.96).toFixed(1)} ${(r * 0.68).toFixed(1)}, ${(-r * 1.02).toFixed(1)} ${(r * 0.12).toFixed(1)}
      C ${(-r * 1.06).toFixed(1)} ${(-r * 0.44).toFixed(1)}, ${(-r * 0.66).toFixed(1)} ${(-r * 0.98).toFixed(1)}, ${(-r * 0.08).toFixed(1)} ${(-r * 1.01).toFixed(1)}
      C ${(r * 0.46).toFixed(1)} ${(-r * 1.03).toFixed(1)}, ${(r * 0.90).toFixed(1)} ${(-r * 0.66).toFixed(1)}, ${(r * 0.97).toFixed(1)} ${(-r * 0.16).toFixed(1)}
      Z
    `;
    let veins = "";
    const veinAngles = [0.42, 0.92, 1.45, 2.02, 2.58, 3.16, 3.74, 4.32, 4.90, 5.48, 5.88];
    veinAngles.forEach((a, idx) => {
      const len = r * (0.82 + (idx % 3) * 0.04);
      const cpx = Math.cos(a + 0.09) * len * 0.55;
      const cpy = Math.sin(a + 0.09) * len * 0.55;
      const ex = Math.cos(a) * len;
      const ey = Math.sin(a) * len;
      veins += `<path d="M 0 0 Q ${cpx.toFixed(1)} ${cpy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="#dff6b2" stroke-opacity="0.34" stroke-width="1.35" stroke-linecap="round"/>`;
    });
    return `
      <g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${notchAngleDeg})">
        <path d="${d}" transform="translate(6 10)" fill="#06222b" fill-opacity="0.44" filter="url(#sm_soft_blur)"/>
        <path d="${d}" fill="url(#${fillId})" stroke="#20523c" stroke-opacity="0.55" stroke-width="1.4"/>
        <path d="${d}" fill="none" stroke="#d9f99d" stroke-opacity="0.36" stroke-width="1.2" transform="scale(0.955)"/>
        ${veins}
        <circle cx="-2" cy="0" r="${(r * 0.055).toFixed(1)}" fill="#d9f99d" fill-opacity="0.55"/>
      </g>
    `;
  }

  function buildLotusFlowerMarkup(cx, cy, scale, rotDeg) {
    let outerPetals = "";
    let innerPetals = "";
    for (let i = 0; i < 10; i++) {
      const a = i * 36;
      outerPetals += `<path d="M 0 0 C -11 -16 -9 -40 0 -52 C 9 -40 11 -16 0 0 Z" transform="rotate(${a})" fill="url(#sm_lotus_outer)" stroke="#9a3412" stroke-opacity="0.32" stroke-width="0.9"/>`;
    }
    for (let i = 0; i < 8; i++) {
      const a = i * 45 + 18;
      innerPetals += `<path d="M 0 0 C -9 -12 -7 -30 0 -39 C 7 -30 9 -12 0 0 Z" transform="rotate(${a})" fill="url(#sm_lotus_inner)" stroke="#c2410c" stroke-opacity="0.28" stroke-width="0.8"/>`;
    }
    return `
      <g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${rotDeg}) scale(${scale.toFixed(2)})">
        <circle cx="4" cy="7" r="46" fill="#07242c" fill-opacity="0.38" filter="url(#sm_soft_blur)"/>
        ${outerPetals}
        ${innerPetals}
        <circle cx="0" cy="0" r="11" fill="url(#sm_lotus_core)"/>
        <circle cx="0" cy="0" r="5.5" fill="#fde047" fill-opacity="0.85"/>
      </g>
    `;
  }

  function createFishElement(kind) {
    // 局部座標：魚頭朝 +X，身體中軸沿 X（頭 +38，尾 -58）
    const root = createSvgEl("g", { class: `sm-pond-fish sm-fish-${kind}` });
    const shadow = createSvgEl("g", { class: "sm-fish-shadow" });
    const bodyWrap = createSvgEl("g", { class: "sm-fish-body-wrap" });

    let bodyMarkup = "";
    let tailMarkup = "";
    let finLeftMarkup = "";
    let finRightMarkup = "";
    let depthTintBodyPath = "";
    let depthTintTailPath = "";

    if (kind === "gold-koi") {
      // 1. 金白錦鯉（優雅長尾、暖金斑塊與魚鬚）
      bodyMarkup = `
        <path d="M 38 0 C 34 -12 16 -15 -6 -12 C -22 -10 -32 -6 -38 0 C -32 6 -22 10 -6 12 C 16 15 34 12 38 0 Z" fill="url(#sm_koi_gold_base)" stroke="#334155" stroke-opacity="0.32" stroke-width="1"/>
        <path d="M 32 -2 C 26 -11 10 -12 -2 -8 C -6 -2 -2 6 8 10 C 20 12 30 7 32 -2 Z" fill="url(#sm_koi_gold_patch)" fill-opacity="0.92"/>
        <path d="M -10 -7 C -18 -9 -26 -5 -30 0 C -25 5 -18 7 -11 5 C -7 2 -7 -4 -10 -7 Z" fill="#f59e0b" fill-opacity="0.82"/>
        <path d="M 16 -1 Q -6 -1 -28 0" fill="none" stroke="#ffffff" stroke-opacity="0.62" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M 35 -4 Q 42 -9 46 -7 M 35 4 Q 42 9 46 7" fill="none" stroke="#fde68a" stroke-opacity="0.8" stroke-width="1.2" stroke-linecap="round"/>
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
      // 2. 紅白丹頂錦鯉（雪白魚身配水墨朱紅斑）
      bodyMarkup = `
        <path d="M 36 0 C 32 -13 14 -16 -6 -13 C -22 -10 -32 -6 -36 0 C -32 6 -22 10 -6 13 C 14 16 32 13 36 0 Z" fill="url(#sm_koi_white_base)" stroke="#334155" stroke-opacity="0.34" stroke-width="1"/>
        <ellipse cx="22" cy="0" rx="7.5" ry="6.2" fill="#e11d48" fill-opacity="0.9"/>
        <path d="M 10 -10 C 0 -13 -12 -10 -15 -2 C -12 5 -2 8 6 4 C 11 1 13 -5 10 -10 Z" fill="url(#sm_koi_red_patch)" fill-opacity="0.92"/>
        <path d="M -18 -5 C -24 -7 -30 -3 -33 1 C -28 6 -21 6 -16 3 Z" fill="#dc2626" fill-opacity="0.86"/>
        <circle cx="4" cy="7" r="2.2" fill="#1e293b" fill-opacity="0.62"/>
        <path d="M 14 0 Q -8 0 -28 0" fill="none" stroke="#ffffff" stroke-opacity="0.68" stroke-width="2" stroke-linecap="round"/>
        <path d="M 33 -4 Q 40 -8 43 -6 M 33 4 Q 40 8 43 6" fill="none" stroke="#f8fafc" stroke-opacity="0.75" stroke-width="1.1" stroke-linecap="round"/>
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

    // 水底投影（深度越淺離魚身越遠、越模糊；潛越深越貼近魚身）
    shadow.innerHTML = `
      <g filter="url(#sm_soft_blur)">
        <path d="${depthTintBodyPath}" fill="#041922" fill-opacity="0.5"/>
        <g transform="translate(${tailOffsetX} 0)" class="sm-fish-shadow-tail">
          <path d="${depthTintTailPath}" fill="#041922" fill-opacity="0.44"/>
        </g>
      </g>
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

    root.appendChild(shadow);
    root.appendChild(bodyWrap);

    return {
      root,
      shadow,
      shadowTail: shadow.querySelector(".sm-fish-shadow-tail"),
      bodyWrap,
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

    // 荷花池手繪水彩漸層、濾鏡與靜態池水光斑
    svg.innerHTML = `
      <defs>
        <linearGradient id="sm_water_base" x1="0%" y1="0%" x2="35%" y2="100%">
          <stop offset="0%" stop-color="#113f4b"/>
          <stop offset="32%" stop-color="#1d656a"/>
          <stop offset="68%" stop-color="#144a56"/>
          <stop offset="100%" stop-color="#092935"/>
        </linearGradient>
        <radialGradient id="sm_sky_dapple_1" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#c4e0be" stop-opacity="0.44"/>
          <stop offset="52%" stop-color="#5ca79d" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="#1a5b62" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="sm_sky_dapple_2" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#9ad0bc" stop-opacity="0.34"/>
          <stop offset="60%" stop-color="#2c7b7e" stop-opacity="0.16"/>
          <stop offset="100%" stop-color="#0f3c48" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="sm_deep_pool" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#061d28" stop-opacity="0.62"/>
          <stop offset="65%" stop-color="#0a2b38" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#0a2b38" stop-opacity="0"/>
        </radialGradient>

        <radialGradient id="sm_pad_bright" cx="34%" cy="32%" r="72%">
          <stop offset="0%" stop-color="#b4df79"/>
          <stop offset="48%" stop-color="#60a85b"/>
          <stop offset="100%" stop-color="#276346"/>
        </radialGradient>
        <radialGradient id="sm_pad_mid" cx="38%" cy="34%" r="72%">
          <stop offset="0%" stop-color="#8ec768"/>
          <stop offset="52%" stop-color="#458e54"/>
          <stop offset="100%" stop-color="#1e533e"/>
        </radialGradient>
        <radialGradient id="sm_pad_deep" cx="40%" cy="38%" r="74%">
          <stop offset="0%" stop-color="#6eb060"/>
          <stop offset="55%" stop-color="#33764b"/>
          <stop offset="100%" stop-color="#174435"/>
        </radialGradient>

        <linearGradient id="sm_lotus_outer" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stop-color="#ea580c"/>
          <stop offset="52%" stop-color="#fb7185"/>
          <stop offset="100%" stop-color="#fed7aa"/>
        </linearGradient>
        <linearGradient id="sm_lotus_inner" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stop-color="#f97316"/>
          <stop offset="58%" stop-color="#fda4af"/>
          <stop offset="100%" stop-color="#fff7ed"/>
        </linearGradient>
        <radialGradient id="sm_lotus_core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fef08a"/>
          <stop offset="65%" stop-color="#f59e0b"/>
          <stop offset="100%" stop-color="#b45309"/>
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

        <filter id="sm_soft_blur" x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="4"/>
        </filter>
        <filter id="sm_painterly" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.014" numOctaves="2" seed="7" result="noise"/>
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="12" xChannelSelector="R" yChannelSelector="G"/>
        </filter>
      </defs>

      <!-- 1. 荷塘深淺水色與手繪雲影倒影 -->
      <rect x="0" y="0" width="${vw}" height="${vh}" fill="url(#sm_water_base)"/>
      <g filter="url(#sm_painterly)">
        <ellipse cx="${(vw * 0.48).toFixed(1)}" cy="${(vh * 0.14).toFixed(1)}" rx="${(vw * 0.46).toFixed(1)}" ry="${(vh * 0.24).toFixed(1)}" fill="url(#sm_sky_dapple_1)"/>
        <ellipse cx="${(vw * 0.22).toFixed(1)}" cy="${(vh * 0.52).toFixed(1)}" rx="${(vw * 0.38).toFixed(1)}" ry="${(vh * 0.28).toFixed(1)}" fill="url(#sm_sky_dapple_2)"/>
        <ellipse cx="${(vw * 0.78).toFixed(1)}" cy="${(vh * 0.42).toFixed(1)}" rx="${(vw * 0.34).toFixed(1)}" ry="${(vh * 0.22).toFixed(1)}" fill="url(#sm_sky_dapple_2)"/>
        <ellipse cx="${(vw * 0.62).toFixed(1)}" cy="${(vh * 0.80).toFixed(1)}" rx="${(vw * 0.48).toFixed(1)}" ry="${(vh * 0.28).toFixed(1)}" fill="url(#sm_deep_pool)"/>
        <ellipse cx="${(vw * 0.14).toFixed(1)}" cy="${(vh * 0.88).toFixed(1)}" rx="${(vw * 0.36).toFixed(1)}" ry="${(vh * 0.22).toFixed(1)}" fill="url(#sm_deep_pool)"/>
      </g>

      <!-- 2. 三條俯視游魚圖層（動態依深度排序） -->
      <g class="sm-fish-layer"></g>

      <!-- 3. 水面飄浮花瓣 -->
      <g class="sm-floating-petals" opacity="0.86">
        <ellipse cx="${(vw * 0.36).toFixed(1)}" cy="${(vh * 0.12).toFixed(1)}" rx="6.5" ry="4" transform="rotate(-24 ${(vw * 0.36).toFixed(1)} ${(vh * 0.12).toFixed(1)})" fill="#fb7185"/>
        <ellipse cx="${(vw * 0.58).toFixed(1)}" cy="${(vh * 0.22).toFixed(1)}" rx="5" ry="3.4" transform="rotate(35 ${(vw * 0.58).toFixed(1)} ${(vh * 0.22).toFixed(1)})" fill="#fda4af"/>
        <ellipse cx="${(vw * 0.26).toFixed(1)}" cy="${(vh * 0.64).toFixed(1)}" rx="6" ry="3.8" transform="rotate(18 ${(vw * 0.26).toFixed(1)} ${(vh * 0.64).toFixed(1)})" fill="#f43f5e"/>
        <ellipse cx="${(vw * 0.72).toFixed(1)}" cy="${(vh * 0.56).toFixed(1)}" rx="5.5" ry="3.5" transform="rotate(-40 ${(vw * 0.72).toFixed(1)} ${(vh * 0.56).toFixed(1)})" fill="#fb7185"/>
        <ellipse cx="${(vw * 0.42).toFixed(1)}" cy="${(vh * 0.88).toFixed(1)}" rx="7" ry="4.2" transform="rotate(12 ${(vw * 0.42).toFixed(1)} ${(vh * 0.88).toFixed(1)})" fill="#fda4af"/>
      </g>

      <!-- 4. 四周手繪荷葉與荷花（魚可從荷葉下方穿梭增加景深） -->
      <g class="sm-pond-flora">
        ${buildLilyPadMarkup(vw * 0.06, vh * 0.07, minDim * 0.17, 26, 0)}
        ${buildLilyPadMarkup(vw * 0.21, vh * 0.22, minDim * 0.12, 118, 1)}
        ${buildLilyPadMarkup(vw * 0.03, vh * 0.36, minDim * 0.11, -34, 2)}
        ${buildLotusFlowerMarkup(vw * 0.09, vh * 0.05, Math.max(0.68, minDim / 560), 14)}

        ${buildLilyPadMarkup(vw * 0.86, vh * 0.08, minDim * 0.14, 155, 1)}
        ${buildLilyPadMarkup(vw * 0.96, vh * 0.29, minDim * 0.18, 210, 0)}
        ${buildLilyPadMarkup(vw * 0.91, vh * 0.52, minDim * 0.13, 170, 2)}
        ${buildLotusFlowerMarkup(vw * 0.91, vh * 0.27, Math.max(0.76, minDim / 500), -22)}

        ${buildLilyPadMarkup(vw * 0.85, vh * 0.86, minDim * 0.19, 232, 0)}
        ${buildLilyPadMarkup(vw * 0.97, vh * 0.72, minDim * 0.12, 188, 1)}
        ${buildLotusFlowerMarkup(vw * 0.81, vh * 0.84, Math.max(0.74, minDim / 520), 32)}

        ${buildLilyPadMarkup(vw * 0.08, vh * 0.76, minDim * 0.11, -48, 2)}
        ${buildLilyPadMarkup(vw * 0.19, vh * 0.92, minDim * 0.15, -18, 1)}
      </g>
    `;

    bgWrapEl.innerHTML = "";
    bgWrapEl.appendChild(svg);
    pondSvgEl = svg;
    fishLayerEl = svg.querySelector(".sm-fish-layer");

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
          rippleCooldown: 0.4 + idx * 0.3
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

      // 緩慢自然變換游向
      f.wanderTimer -= dt;
      if (f.wanderTimer <= 0) {
        f.wanderTimer = 1.6 + Math.random() * 2.4;
        f.wanderAngle = f.angle + (Math.random() - 0.5) * 1.45;
      }

      // 靠近邊界時柔和轉回池內
      let desired = f.wanderAngle;
      if (f.x < margin || f.x > vw - margin || f.y < margin || f.y > vh - margin) {
        desired = Math.atan2(vh * 0.5 - f.y, vw * 0.5 - f.x) + (Math.sin(tSec + f.id * 2) * 0.35);
        f.wanderAngle = desired;
      }

      // 最短角度差平滑轉向
      let diff = desired - f.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turn = Math.max(-f.turnRate * dt, Math.min(f.turnRate * dt, diff * 1.4 * dt));
      f.angle += turn;

      // 水深深度循環（0 = 靠近水面較大較亮，1 = 潛入深水較小較暗）
      const rawDepth = 0.5 + 0.34 * Math.sin(tSec * f.depthFreq1 + f.depthPhase) + 0.16 * Math.sin(tSec * f.depthFreq2 + f.depthPhase * 1.7);
      f.depth = Math.max(0.04, Math.min(0.96, rawDepth));

      // 淺水游得稍輕快，深水較沉靜悠緩
      const speedScale = 1.08 - f.depth * 0.34;
      const speed = f.baseSpeed * speedScale;
      f.x += Math.cos(f.angle) * speed * dt;
      f.y += Math.sin(f.angle) * speed * dt;

      // 游動擺尾與胸鰭律動
      f.swimPhase += dt * (f.swimFreq + Math.abs(turn) * 18);
      const tailDeg = Math.sin(f.swimPhase) * 18 + (turn / Math.max(0.001, dt)) * 12;
      const finDeg = Math.sin(f.swimPhase * 0.72 + 0.8) * 11;

      // 景深視覺：潛越深越縮小、越染上深水青暗色、透明度略降
      const depthScale = f.baseScale * (1.06 - f.depth * 0.46);
      const depthTintAlpha = Math.max(0, Math.min(0.64, f.depth * 0.66));
      const fishOpacity = (1.0 - f.depth * 0.24).toFixed(3);

      // 投影視差：淺水時魚離池底遠、影子偏移較大；深水時影子貼近魚身
      const shadowDx = (1.0 - f.depth) * 18 + 3;
      const shadowDy = (1.0 - f.depth) * 24 + 5;
      const shadowOpacity = (0.48 - f.depth * 0.16).toFixed(3);

      const deg = (f.angle * 180) / Math.PI;
      f.dom.root.setAttribute("transform", `translate(${f.x.toFixed(1)} ${f.y.toFixed(1)})`);
      f.dom.bodyWrap.setAttribute("transform", `rotate(${deg.toFixed(1)}) scale(${depthScale.toFixed(3)})`);
      f.dom.bodyWrap.setAttribute("opacity", fishOpacity);

      f.dom.shadow.setAttribute(
        "transform",
        `translate(${shadowDx.toFixed(1)} ${shadowDy.toFixed(1)}) rotate(${deg.toFixed(1)}) scale(${(depthScale * 0.96).toFixed(3)})`
      );
      f.dom.shadow.setAttribute("opacity", shadowOpacity);

      f.dom.tailG.setAttribute("transform", `translate(${f.dom.tailOffsetX} 0) rotate(${tailDeg.toFixed(1)})`);
      if (f.dom.shadowTail) {
        f.dom.shadowTail.setAttribute("transform", `translate(${f.dom.tailOffsetX} 0) rotate(${tailDeg.toFixed(1)})`);
      }
      f.dom.finLeftG.setAttribute("transform", `rotate(${(-finDeg).toFixed(1)} 12 -10)`);
      f.dom.finRightG.setAttribute("transform", `rotate(${finDeg.toFixed(1)} 12 10)`);

      for (let k = 0; k < f.dom.depthTints.length; k++) {
        if (f.dom.depthTints[k]) {
          f.dom.depthTints[k].setAttribute("fill-opacity", depthTintAlpha.toFixed(3));
        }
      }

      // 游到淺水處時輕輕擾動真實水面漣漪
      f.rippleCooldown -= dt;
      if (f.depth < 0.28 && f.rippleCooldown <= 0) {
        f.rippleCooldown = 0.28;
        injectDroplet(f.x, f.y, 2.6, 0.26, true);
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
     7. 指標互動（點擊水滴 + 拖曳連續 V 型水痕）
     ======================================================================== */
  function onPointerDown(e) {
    if (isPaused()) return;
    pointerActive = true;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    cardsNeedRefresh = true;
    // 主水滴衝擊（清晰多層波紋）
    injectDroplet(e.clientX, e.clientY, 5.4, 1.38, false);
  }

  function onPointerMove(e) {
    if (isPaused()) return;
    if (e.pointerType === "mouse" && !pointerActive && e.buttons === 0) return;

    const x = e.clientX;
    const y = e.clientY;
    const dx = x - lastPointerX;
    const dy = y - lastPointerY;
    const dist = Math.hypot(dx, dy);
    if (dist < 6) return;

    // 沿滑動軌跡插值補點，形成滑順連續水痕
    const steps = Math.min(8, Math.max(1, Math.ceil(dist / 14)));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      injectDroplet(lastPointerX + dx * t, lastPointerY + dy * t, 3.6, 0.42, true);
    }
    lastPointerX = x;
    lastPointerY = y;
  }

  function onPointerUp() {
    pointerActive = false;
  }

  function onScroll() {
    cardsNeedRefresh = true;
  }

  function mainLoop(now) {
    if (!active) {
      rafId = 0;
      return;
    }
    const dt = lastLoopNow ? Math.min(0.05, Math.max(0.001, (now - lastLoopNow) * 0.001)) : 0.016;
    lastLoopNow = now;

    if (!isPaused()) {
      updatePondFishes(dt, now);

      // 閒置自動降落微幅荷露水滴，維持池面生氣
      if (now - ambientTimer > 4200 && waveEnergy < 0.012) {
        ambientTimer = now;
        const ax = window.innerWidth * (0.16 + Math.random() * 0.68);
        const ay = window.innerHeight * (0.16 + Math.random() * 0.68);
        injectDroplet(ax, ay, 4.4, 0.78, false);
      }

      if (waveEnergy > 0.00012) {
        stepShallowWater(2);
      }

      if (useWebGL && fgGL) {
        renderWebGL();
      }

      updateCardBuoyancy(now);
      updateTaskMotes(now);
    }
    rafId = requestAnimationFrame(mainLoop);
  }

  /* ========================================================================
     8. 自訂設定按鈕與任務卡星芒微粒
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
        <circle cx="18" cy="18" r="14" fill="rgba(12,20,52,0.56)" stroke="url(#sm_gear_g)" stroke-width="1.8"/>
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

    rootLayer.appendChild(bgWrapEl);
    rootLayer.appendChild(fgWrap);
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

    // 開場送出一道清澈雙波歡迎漣漪
    if (!isPaused()) {
      injectDroplet(window.innerWidth * 0.5, window.innerHeight * 0.34, 6.2, 1.35, false);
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

    if (rootLayer) {
      rootLayer.remove();
      rootLayer = null;
    }
    bgWrapEl = null;
    pondSvgEl = null;
    fishLayerEl = null;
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
        if (active && document.body.classList.contains("midnight-lock") && fgGL && fgGL.gl) {
          fgGL.gl.clearColor(0, 0, 0, 0);
          fgGL.gl.clear(fgGL.gl.COLOR_BUFFER_BIT);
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
