(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  const THEME_ID = "starry-mirror";

  const BG_MEDIA = {
    enabled: true,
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
      html[data-theme="${THEME_ID}"] .sm-water-canvas {
        width: 100%;
        height: 100%;
        display: block;
        background: transparent;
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
    const bgGrad = ctx.createLinearGradient(0, 0, width * 0.25, height);
    bgGrad.addColorStop(0, "#050819");
    bgGrad.addColorStop(0.34, "#0d173d");
    bgGrad.addColorStop(0.62, "#22184e");
    bgGrad.addColorStop(1, "#070c22");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    const nebulae = [
      { x: width * 0.22, y: height * 0.24, r: Math.max(width, height) * 0.45, c0: "rgba(56, 189, 248, 0.28)", c1: "rgba(56, 189, 248, 0)" },
      { x: width * 0.78, y: height * 0.34, r: Math.max(width, height) * 0.48, c0: "rgba(192, 132, 252, 0.28)", c1: "rgba(192, 132, 252, 0)" },
      { x: width * 0.52, y: height * 0.72, r: Math.max(width, height) * 0.5, c0: "rgba(244, 114, 182, 0.22)", c1: "rgba(244, 114, 182, 0)" }
    ];
    nebulae.forEach((n) => {
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      g.addColorStop(0, n.c0);
      g.addColorStop(1, n.c1);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    });

    // 右上彎月與垂直月光倒影柱
    const mx = width * 0.8;
    const my = height * 0.16;
    const mr = Math.min(width, height) * 0.05;
    const colGrad = ctx.createLinearGradient(mx, my + mr, mx, height);
    colGrad.addColorStop(0, "rgba(224, 242, 254, 0.34)");
    colGrad.addColorStop(0.5, "rgba(125, 211, 252, 0.14)");
    colGrad.addColorStop(1, "rgba(192, 132, 252, 0)");
    ctx.fillStyle = colGrad;
    ctx.fillRect(mx - mr * 1.1, my + mr, mr * 2.2, height - my);

    const moonGlow = ctx.createRadialGradient(mx, my, mr * 0.2, mx, my, mr * 3.2);
    moonGlow.addColorStop(0, "rgba(240, 249, 255, 0.55)");
    moonGlow.addColorStop(0.45, "rgba(125, 211, 252, 0.18)");
    moonGlow.addColorStop(1, "rgba(125, 211, 252, 0)");
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(mx, my, mr * 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f4faff";
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0e1942";
    ctx.beginPath();
    ctx.arc(mx + mr * 0.38, my - mr * 0.22, mr * 0.88, 0, Math.PI * 2);
    ctx.fill();

    // 確定性星點
    let seed = 20261211;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const starCount = Math.min(180, Math.max(70, Math.round((width * height) / 4800)));
    for (let i = 0; i < starCount; i++) {
      const sx = rand() * width;
      const sy = rand() * height;
      const sr = (0.5 + rand() * 1.4) * Math.max(0.8, Math.min(1.5, width / 320));
      ctx.globalAlpha = 0.4 + rand() * 0.6;
      ctx.fillStyle = i % 3 === 0 ? "#bae6fd" : (i % 5 === 0 ? "#f5d0fe" : "#ffffff");
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (withFrozenRipples) {
      const centers = [
        { x: width * 0.24, y: height * 0.28, base: width * 0.065 },
        { x: width * 0.78, y: height * 0.72, base: width * 0.08 }
      ];
      centers.forEach((c) => {
        for (let k = 1; k <= 5; k++) {
          ctx.beginPath();
          ctx.ellipse(c.x, c.y, c.base * k, c.base * k * 0.9, 0, 0, Math.PI * 2);
          ctx.strokeStyle = k % 2 === 0
            ? `rgba(240, 171, 252, ${0.24 - k * 0.036})`
            : `rgba(186, 230, 253, ${0.3 - k * 0.044})`;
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
    ctx.shadowColor = isRose ? "rgba(192, 132, 252, 0.34)" : "rgba(3, 8, 30, 0.5)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    helpers.drawRoundRect(ctx, x, y, width, height, radius);
    const baseGrad = ctx.createLinearGradient(x, y, x + width, y + height);
    if (isRose) {
      baseGrad.addColorStop(0, "rgba(62, 30, 96, 0.80)");
      baseGrad.addColorStop(0.55, "rgba(38, 30, 90, 0.76)");
      baseGrad.addColorStop(1, "rgba(28, 36, 84, 0.80)");
    } else {
      baseGrad.addColorStop(0, "rgba(18, 32, 74, 0.78)");
      baseGrad.addColorStop(0.5, "rgba(30, 26, 78, 0.74)");
      baseGrad.addColorStop(1, "rgba(42, 26, 86, 0.78)");
    }
    ctx.fillStyle = baseGrad;
    ctx.fill();
    ctx.restore();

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

    const sheen = ctx.createLinearGradient(x, y, x, y + height * 0.45);
    sheen.addColorStop(0, "rgba(255, 255, 255, 0.22)");
    sheen.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = sheen;
    ctx.fillRect(x, y, width, height * 0.45);
    ctx.restore();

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
        vec3(0.95, 0.99, 1.0) * spec1 +
        vec3(0.90, 0.64, 1.0) * spec2 +
        vec3(0.55, 0.88, 1.0) * (caustic * 0.26 + rim);

      float hiMax = max(rawHi.r, max(rawHi.g, rawHi.b));
      vec3 hiCol = hiMax > 0.001 ? (rawHi / max(hiMax, 1.0)) : vec3(0.0);
      float hiA = clamp(spec1 * 0.56 + spec2 * 0.24 + caustic * 0.15 + rim * 0.28, 0.0, 0.50) * mask;
      float shA = clamp(shadow * 0.12, 0.0, 0.12) * mask;

      // 合法預乘 Alpha 合成（RGB 永不大於 A，全瀏覽器零色偏）
      vec3 shCol = vec3(0.02, 0.04, 0.14);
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

    bgCanvas.width = cw;
    bgCanvas.height = ch;
    fgCanvas.width = cw;
    fgCanvas.height = ch;

    if (useWebGL && bgGL && fgGL) {
      [bgGL, fgGL].forEach((pass) => {
        const gl = pass.gl;
        gl.viewport(0, 0, cw, ch);
        gl.bindTexture(gl.TEXTURE_2D, pass.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, simW, simH, 0, gl.RGBA, gl.UNSIGNED_BYTE, waveTexData);
      });
    } else if (fallbackBgCtx && fallbackFgCtx) {
      fallbackBgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fallbackFgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintStaticStarryMirror(fallbackBgCtx, vw, vh, false);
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

  function renderWebGL(elapsedSec) {
    const vw = bgCanvas.width;
    const vh = bgCanvas.height;
    const uploadTex = waveTexDirty;
    waveTexDirty = false;

    // 1. 背景天空鏡面反射層
    {
      const gl = bgGL.gl;
      gl.useProgram(bgGL.prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, bgGL.tex);
      if (uploadTex) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, simW, simH, gl.RGBA, gl.UNSIGNED_BYTE, waveTexData);
      }
      gl.uniform1i(bgGL.uWave, 0);
      if (bgGL.bgTex && bgGL.uBgTex) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, bgGL.bgTex);
        gl.uniform1i(bgGL.uBgTex, 1);
        gl.uniform1f(bgGL.uHasBgTex, bgImageReady ? 1.0 : 0.0);
        gl.uniform2f(
          bgGL.uBgSize,
          bgImageEl && bgImageEl.naturalWidth ? bgImageEl.naturalWidth : vw,
          bgImageEl && bgImageEl.naturalHeight ? bgImageEl.naturalHeight : vh
        );
      }
      gl.uniform2f(bgGL.uRes, vw, vh);
      gl.uniform2f(bgGL.uTexel, 1.0 / simW, 1.0 / simH);
      gl.uniform1f(bgGL.uTime, elapsedSec);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    // 2. 前景透明 3D 液態波紋光影層（靜止時免繪製）
    {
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
    if (!isPaused()) {
      const elapsedSec = (now - startTime) * 0.001;

      // 閒置自動降落微幅星露水滴，維持湖面生氣
      if (now - ambientTimer > 3800 && waveEnergy < 0.012) {
        ambientTimer = now;
        const ax = window.innerWidth * (0.14 + Math.random() * 0.72);
        const ay = window.innerHeight * (0.14 + Math.random() * 0.72);
        injectDroplet(ax, ay, 4.6, 0.85, false);
      }

      if (waveEnergy > 0.00012) {
        stepShallowWater(2);
      }

      if (useWebGL && bgGL && fgGL) {
        renderWebGL(elapsedSec);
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
    ambientTimer = startTime;
    ensureThemeStyle();

    rootLayer = document.createElement("div");
    rootLayer.id = `${THEME_ID}-runtime-root`;

    const bgWrap = document.createElement("div");
    bgWrap.className = "sm-stage-bg";
    bgWrap.setAttribute("aria-hidden", "true");
    bgCanvas = document.createElement("canvas");
    bgCanvas.className = "sm-water-canvas";
    bgWrap.appendChild(bgCanvas);

    const fgWrap = document.createElement("div");
    fgWrap.className = "sm-stage-fg";
    fgWrap.setAttribute("aria-hidden", "true");
    fgCanvas = document.createElement("canvas");
    fgCanvas.className = "sm-water-canvas";
    fgWrap.appendChild(fgCanvas);

    rootLayer.appendChild(bgWrap);
    rootLayer.appendChild(fgWrap);
    document.body.appendChild(rootLayer);

    bgGL = createWebGLPass(bgCanvas, FRAG_BG_SRC, false);
    fgGL = createWebGLPass(fgCanvas, FRAG_FG_SRC, true);
    useWebGL = Boolean(bgGL && fgGL);

    if (!useWebGL) {
      destroyWebGLPass(bgGL);
      destroyWebGLPass(fgGL);
      bgGL = null;
      fgGL = null;
      fallbackBgCtx = bgCanvas.getContext("2d");
      fallbackFgCtx = fgCanvas.getContext("2d");
    }

    initSimulationGrid();
    injectSettingsIcons();
    loadCustomBgImage();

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
