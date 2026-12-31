(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  const THEME_ID = "new-year-eve";
  let frameSeq = 0;
  let medalSeq = 0;
  let flashSeq = 0;
  let runtimeInitialized = false;

  // 互動演出狀態
  let isShowRunning = false;
  let isRealCountdownMode = false;
  let isFinalMinuteHidden = false;
  let realClockInterval = null;
  let lastTriggeredDay = null;
  let showTimers = [];
  let showRafId = null;
  let explodedTasks = [];
  let themeObserver = null;
  let earlyBtnObserver = null;

  // 5x7 無人機數字點陣（0~9）
  const DIGIT_MAP = {
    "0": [
      "01110",
      "10001",
      "10011",
      "10101",
      "11001",
      "10001",
      "01110"
    ],
    "1": [
      "00100",
      "01100",
      "00100",
      "00100",
      "00100",
      "00100",
      "01110"
    ],
    "2": [
      "01110",
      "10001",
      "00001",
      "00110",
      "01000",
      "10000",
      "11111"
    ],
    "3": [
      "01110",
      "10001",
      "00001",
      "00110",
      "00001",
      "10001",
      "01110"
    ],
    "4": [
      "00010",
      "00110",
      "01010",
      "10010",
      "11111",
      "00010",
      "00010"
    ],
    "5": [
      "11111",
      "10000",
      "11110",
      "00001",
      "00001",
      "10001",
      "01110"
    ],
    "6": [
      "01110",
      "10000",
      "11110",
      "10001",
      "10001",
      "10001",
      "01110"
    ],
    "7": [
      "11111",
      "00001",
      "00010",
      "00100",
      "01000",
      "01000",
      "01000"
    ],
    "8": [
      "01110",
      "10001",
      "10001",
      "01110",
      "10001",
      "10001",
      "01110"
    ],
    "9": [
      "01110",
      "10001",
      "10001",
      "01111",
      "00001",
      "00010",
      "01100"
    ]
  };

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

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function ensureThemeStyle() {
    let style = document.getElementById(`${THEME_ID}-anim-style`);
    if (!style) {
      style = document.createElement("style");
      style.id = `${THEME_ID}-anim-style`;
      document.head.appendChild(style);
    }

    style.textContent = `
      /* ==================== 固定夜空繁星與城市剪影背景 ==================== */
      #nye-backdrop {
        display: none;
        position: fixed;
        inset: 0;
        z-index: -1;
        pointer-events: none;
        overflow: hidden;
      }
      html[data-theme="${THEME_ID}"] body.main-page-active #nye-backdrop {
        display: block;
      }
      #nye-backdrop svg.nye-sky-svg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
      }
      #nye-backdrop svg.nye-city-svg {
        position: absolute;
        left: 0;
        bottom: 0;
        width: 100%;
        height: 36vh;
        min-height: 170px;
        max-height: 320px;
      }
      @keyframes nyeStarTwinkle {
        0%, 100% { opacity: 0.28; transform: scale(0.85); }
        50% { opacity: 1; transform: scale(1.2); }
      }
      html[data-theme="${THEME_ID}"] .nye-star {
        transform-box: fill-box;
        transform-origin: center;
        animation: nyeStarTwinkle 3.2s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .nye-star-b { animation-duration: 4.4s; animation-delay: -1.1s; }
      html[data-theme="${THEME_ID}"] .nye-star-c { animation-duration: 2.7s; animation-delay: -2.0s; }

      /* ==================== 無人機倒數與煙火全螢幕畫布 ==================== */
      #nye-fx-canvas {
        display: none;
        position: fixed;
        inset: 0;
        width: 100vw;
        height: 100vh;
        z-index: 95;
        pointer-events: none;
      }
      html[data-theme="${THEME_ID}"] body.main-page-active #nye-fx-canvas.is-active {
        display: block;
      }

      /* ==================== 左下角倒數按鈕 ==================== */
      #nye-countdown-btn {
        display: none;
        position: fixed;
        left: 14px;
        bottom: calc(16px + env(safe-area-inset-bottom, 0px));
        z-index: 48;
        align-items: center;
        gap: 7px;
        padding: 10px 16px;
        border-radius: 999px;
        border: 1.5px solid rgba(255, 209, 102, 0.72);
        background: linear-gradient(135deg, rgba(16, 23, 56, 0.92), rgba(56, 22, 74, 0.92));
        color: #fff3c4;
        font-size: 13px;
        font-weight: 800;
        letter-spacing: 0.04em;
        box-shadow: 0 8px 22px rgba(4, 7, 22, 0.58), 0 0 16px rgba(255, 209, 102, 0.28);
        backdrop-filter: blur(10px);
        cursor: pointer;
        transition: transform 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease, bottom 0.25s ease;
      }
      html[data-theme="${THEME_ID}"] body.main-page-active #nye-countdown-btn {
        display: inline-flex;
      }
      html[data-theme="${THEME_ID}"] #nye-countdown-btn.is-lifted {
        bottom: calc(70px + env(safe-area-inset-bottom, 0px));
      }
      html[data-theme="${THEME_ID}"] #nye-countdown-btn.is-hidden-realtime {
        display: none !important;
      }
      #nye-sim30-btn {
        display: none;
        position: fixed;
        left: 14px;
        bottom: calc(116px + env(safe-area-inset-bottom, 0px));
        z-index: 48;
        align-items: center;
        gap: 6px;
        padding: 8px 14px;
        border-radius: 999px;
        border: 1.5px solid rgba(56, 189, 248, 0.72);
        background: linear-gradient(135deg, rgba(14, 34, 68, 0.92), rgba(26, 22, 66, 0.92));
        color: #bae6fd;
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.03em;
        box-shadow: 0 6px 18px rgba(4, 7, 22, 0.55), 0 0 12px rgba(56, 189, 248, 0.25);
        backdrop-filter: blur(10px);
        cursor: pointer;
        transition: transform 0.2s ease, box-shadow 0.2s ease;
      }
      html[data-theme="${THEME_ID}"] body.main-page-active #nye-sim30-btn.is-visible {
        display: inline-flex;
      }
      html[data-theme="${THEME_ID}"] #nye-sim30-btn.is-lifted {
        bottom: calc(122px + env(safe-area-inset-bottom, 0px));
      }
      html[data-theme="${THEME_ID}"] #nye-sim30-btn:disabled {
        opacity: 0.65;
        cursor: default;
      }
      html[data-theme="${THEME_ID}"] #nye-countdown-btn:hover:not(:disabled) {
        transform: translateY(-2px) scale(1.03);
        box-shadow: 0 10px 26px rgba(255, 77, 141, 0.35), 0 0 20px rgba(255, 209, 102, 0.5);
      }
      html[data-theme="${THEME_ID}"] #nye-countdown-btn:active:not(:disabled) {
        transform: scale(0.96);
      }
      html[data-theme="${THEME_ID}"] #nye-countdown-btn:disabled {
        cursor: default;
        border-color: rgba(255, 77, 141, 0.75);
        background: linear-gradient(135deg, rgba(44, 18, 66, 0.94), rgba(92, 22, 68, 0.94));
        box-shadow: 0 0 22px rgba(255, 77, 141, 0.45);
      }
      #nye-countdown-btn .nye-btn-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #ffd166;
        box-shadow: 0 0 8px #ffd166;
      }
      #nye-countdown-btn.is-running .nye-btn-dot {
        background: #ff4d8d;
        box-shadow: 0 0 10px #ff4d8d;
        animation: nyeBtnPulse 0.7s ease-in-out infinite;
      }
      @keyframes nyeBtnPulse {
        0%, 100% { transform: scale(0.85); opacity: 0.7; }
        50% { transform: scale(1.35); opacity: 1; }
      }

      /* ==================== 跨年動畫期間鎖定螢幕與滑動 ==================== */
      html[data-theme="${THEME_ID}"] body.theme-stage-lock {
        pointer-events: none !important;
        user-select: none !important;
        -webkit-user-select: none !important;
        touch-action: none !important;
      }
      html[data-theme="${THEME_ID}"] body.theme-stage-lock .task-wall-scroll,
      html[data-theme="${THEME_ID}"] body.theme-stage-lock #task-wall-track {
        touch-action: none !important;
      }

      /* ==================== 任務牆炸成煙火 & 還原動畫 ==================== */
      @keyframes nyeTaskCharge {
        0%, 100% { transform: translateX(0) scale(1); }
        25% { transform: translateX(-3px) scale(1.03); }
        75% { transform: translateX(3px) scale(1.03); }
      }
      html[data-theme="${THEME_ID}"] .task-item.nye-task-charging,
      html[data-theme="${THEME_ID}"] #btn-quick-add-task.nye-task-charging {
        animation: nyeTaskCharge 0.14s linear infinite;
        box-shadow: 0 0 24px rgba(255, 209, 102, 0.85), 0 0 40px rgba(255, 77, 141, 0.55) !important;
        border-color: #fff1b8 !important;
      }
      html[data-theme="${THEME_ID}"] .task-item.nye-task-exploded,
      html[data-theme="${THEME_ID}"] #btn-quick-add-task.nye-task-exploded {
        opacity: 0 !important;
        transform: scale(0.15) !important;
        pointer-events: none !important;
      }
      @keyframes nyeTaskRestore {
        0% { opacity: 0; transform: scale(0.65) translateY(8px); }
        70% { opacity: 1; transform: scale(1.03) translateY(-2px); }
        100% { opacity: 1; transform: scale(1) translateY(0); }
      }
      html[data-theme="${THEME_ID}"] .task-item.nye-task-restoring,
      html[data-theme="${THEME_ID}"] #btn-quick-add-task.nye-task-restoring {
        animation: nyeTaskRestore 0.52s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }

      /* ==================== 設定按鈕：10秒倒數＋原地煙火循環 ==================== */
      html[data-theme="${THEME_ID}"] #btn-open-settings > svg:not(.nye-gear-svg) {
        display: none !important;
      }
      html[data-theme="${THEME_ID}"] #btn-open-settings {
        padding: 0;
        overflow: visible;
      }
      .nye-gear-svg {
        display: none;
        width: 32px;
        height: 32px;
        overflow: visible;
      }
      html[data-theme="${THEME_ID}"] #btn-open-settings .nye-gear-svg {
        display: block;
      }

      /* 總循環 11.5s：0~10s 依序顯示 10~1，10~11.5s 原地綻放煙火 */
      @keyframes nyeGearDigit {
        0% { opacity: 0; transform: scale(0.65); }
        1.2% { opacity: 1; transform: scale(1.08); }
        7.8% { opacity: 1; transform: scale(1); }
        8.69%, 100% { opacity: 0; transform: scale(0.75); }
      }
      @keyframes nyeGearRing {
        0% { stroke-dashoffset: 0; opacity: 0.95; }
        86.9% { stroke-dashoffset: 106.8; opacity: 0.95; }
        87.5%, 100% { stroke-dashoffset: 106.8; opacity: 0; }
      }
      @keyframes nyeGearFirework {
        0%, 86.5% { opacity: 0; transform: scale(0.2) rotate(0deg); }
        89.5% { opacity: 1; transform: scale(1.08) rotate(10deg); }
        95% { opacity: 0.95; transform: scale(1.32) rotate(20deg); }
        100% { opacity: 0; transform: scale(1.48) rotate(26deg); }
      }
      @keyframes nyeGearCoreFlash {
        0%, 86.5% { opacity: 0; transform: scale(0.2); }
        88.5% { opacity: 1; transform: scale(1.1); }
        94%, 100% { opacity: 0; transform: scale(0.4); }
      }

      html[data-theme="${THEME_ID}"] .nye-gear-digit {
        opacity: 0;
        transform-box: fill-box;
        transform-origin: center;
        animation: nyeGearDigit 11.5s linear infinite;
      }
      html[data-theme="${THEME_ID}"] .nye-gear-d10 { animation-delay: 0s; }
      html[data-theme="${THEME_ID}"] .nye-gear-d9  { animation-delay: 1s; }
      html[data-theme="${THEME_ID}"] .nye-gear-d8  { animation-delay: 2s; }
      html[data-theme="${THEME_ID}"] .nye-gear-d7  { animation-delay: 3s; }
      html[data-theme="${THEME_ID}"] .nye-gear-d6  { animation-delay: 4s; }
      html[data-theme="${THEME_ID}"] .nye-gear-d5  { animation-delay: 5s; }
      html[data-theme="${THEME_ID}"] .nye-gear-d4  { animation-delay: 6s; }
      html[data-theme="${THEME_ID}"] .nye-gear-d3  { animation-delay: 7s; }
      html[data-theme="${THEME_ID}"] .nye-gear-d2  { animation-delay: 8s; }
      html[data-theme="${THEME_ID}"] .nye-gear-d1  { animation-delay: 9s; }

      html[data-theme="${THEME_ID}"] .nye-gear-progress {
        stroke-dasharray: 106.8;
        animation: nyeGearRing 11.5s linear infinite;
      }
      html[data-theme="${THEME_ID}"] .nye-gear-burst {
        opacity: 0;
        transform-box: fill-box;
        transform-origin: center;
        animation: nyeGearFirework 11.5s ease-out infinite;
      }
      html[data-theme="${THEME_ID}"] .nye-gear-core {
        opacity: 0;
        transform-box: fill-box;
        transform-origin: center;
        animation: nyeGearCoreFlash 11.5s ease-out infinite;
      }

      /* ==================== 畫框閃燈動畫 ==================== */
      @keyframes nyeBulbGlow {
        0%, 100% { opacity: 0.45; }
        50% { opacity: 1; }
      }
      html[data-theme="${THEME_ID}"] .nye-frame-bulb {
        animation: nyeBulbGlow 2.4s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .nye-frame-bulb-alt {
        animation-delay: -1.2s;
      }
      .achievement-export-frame .nye-frame-bulb {
        animation: none !important;
        opacity: 1 !important;
      }

      /* ==================== 深色模式與簡約目標模式對比修正 ==================== */
      html[data-theme="${THEME_ID}"] .simple-mode-bar,
      html[data-theme="${THEME_ID}"] .simple-goal-card {
        background: rgba(16, 23, 56, 0.86);
        border-color: rgba(255, 209, 102, 0.36);
        color: #f8fafc;
      }
      html[data-theme="${THEME_ID}"] .simple-mode-title {
        color: #fff3c4;
      }
      html[data-theme="${THEME_ID}"] .simple-stamp-grid {
        background: rgba(9, 14, 36, 0.72);
      }
      html[data-theme="${THEME_ID}"] .simple-stamp-box {
        background: rgba(255, 255, 255, 0.06);
        border-color: rgba(255, 209, 102, 0.35);
      }
      html[data-theme="${THEME_ID}"] .simple-stamp-box.is-next {
        border-color: #ffd166;
        box-shadow: 0 0 12px rgba(255, 209, 102, 0.4);
      }
      html[data-theme="${THEME_ID}"] .mode-switch-arrow,
      html[data-theme="${THEME_ID}"] .ach-filter-btn,
      html[data-theme="${THEME_ID}"] .ach-filter-chip {
        background: rgba(18, 25, 62, 0.85);
        color: #e2e8f0;
        border-color: rgba(255, 209, 102, 0.32);
      }
      html[data-theme="${THEME_ID}"] .ach-filter-btn.active,
      html[data-theme="${THEME_ID}"] .ach-filter-chip.active {
        background: linear-gradient(135deg, #ffd166, #ff4d8d);
        color: #140f26;
      }
      html[data-theme="${THEME_ID}"] .modal-box input,
      html[data-theme="${THEME_ID}"] .modal-box select,
      html[data-theme="${THEME_ID}"] .modal-box textarea {
        background: rgba(7, 11, 30, 0.78);
        color: #f8fafc;
        border: 1px solid rgba(255, 209, 102, 0.34);
      }

      /* ==================== 降低動態偏好 ==================== */
      @media (prefers-reduced-motion: reduce) {
        html[data-theme="${THEME_ID}"] .nye-star,
        html[data-theme="${THEME_ID}"] .nye-frame-bulb,
        html[data-theme="${THEME_ID}"] .nye-gear-digit,
        html[data-theme="${THEME_ID}"] .nye-gear-progress,
        html[data-theme="${THEME_ID}"] .nye-gear-burst,
        html[data-theme="${THEME_ID}"] .nye-gear-core,
        html[data-theme="${THEME_ID}"] #nye-countdown-btn .nye-btn-dot {
          animation: none !important;
        }
        html[data-theme="${THEME_ID}"] .nye-gear-d10 {
          opacity: 1 !important;
        }
      }
    `;
  }

  /* ==================== 1. 背景 DOM（繁星夜空＋城市剪影） ==================== */
  function mountBackdrop() {
    if (document.getElementById("nye-backdrop")) return;
    const wrap = document.createElement("div");
    wrap.id = "nye-backdrop";
    wrap.setAttribute("aria-hidden", "true");

    // 產生分布更低、避開 Header 的繁星（含中低空星群）
    const stars = [
      [6, 22, 1.5, ""], [14, 30, 1.3, "nye-star-b"], [22, 24, 1.8, "nye-star-c"],
      [31, 34, 1.3, ""], [42, 26, 2.0, "nye-star-b"], [53, 38, 1.2, "nye-star-c"],
      [64, 25, 1.7, ""], [75, 36, 1.4, "nye-star-b"], [84, 28, 1.9, "nye-star-c"],
      [93, 35, 1.5, ""], [10, 44, 1.4, "nye-star-c"], [19, 51, 1.6, ""],
      [29, 42, 1.2, "nye-star-b"], [39, 49, 1.7, "nye-star-c"], [49, 41, 1.4, ""],
      [60, 47, 1.9, "nye-star-b"], [71, 43, 1.3, ""], [81, 52, 1.6, "nye-star-c"],
      [90, 44, 1.4, "nye-star-b"], [8, 60, 1.3, ""], [16, 65, 1.6, "nye-star-b"],
      [25, 58, 1.4, "nye-star-b"], [34, 66, 1.2, "nye-star-c"], [46, 56, 1.3, "nye-star-c"],
      [55, 64, 1.7, ""], [67, 59, 1.5, ""], [76, 66, 1.3, "nye-star-b"],
      [87, 57, 1.4, "nye-star-b"], [94, 63, 1.2, "nye-star-c"], [5, 71, 1.5, "nye-star-c"],
      [21, 72, 1.3, ""], [38, 73, 1.4, "nye-star-b"], [52, 71, 1.2, "nye-star-c"],
      [69, 73, 1.6, ""], [82, 71, 1.3, "nye-star-b"], [96, 72, 1.4, ""],
      [12, 54, 1.0, "nye-star-b"], [43, 62, 1.1, "nye-star-c"], [63, 53, 1.1, ""],
      [79, 46, 1.0, "nye-star-b"], [28, 52, 1.1, "nye-star-c"], [88, 38, 1.1, ""]
    ];
    const starSvg = stars
      .map(([x, y, r, cls]) => `<circle class="nye-star ${cls}" cx="${x}%" cy="${y}%" r="${r}" fill="${r >= 1.7 ? "#fff3c4" : "#e2e8f0"}"/>`)
      .join("");

    wrap.innerHTML = `
      <svg class="nye-sky-svg" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="nyeSkyGlow" cx="50%" cy="96%" r="65%">
            <stop offset="0%" stop-color="#ff4d8d" stop-opacity="0.22"/>
            <stop offset="45%" stop-color="#38bdf8" stop-opacity="0.1"/>
            <stop offset="100%" stop-color="#040714" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1000" height="1000" fill="url(#nyeSkyGlow)"/>
        ${starSvg}
      </svg>

      <svg class="nye-city-svg" viewBox="0 0 1440 320" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="nyeStreetGlow" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#ffbe55" stop-opacity="0.58"/>
            <stop offset="26%" stop-color="#ff9f1c" stop-opacity="0.22"/>
            <stop offset="62%" stop-color="#ff9f1c" stop-opacity="0.04"/>
            <stop offset="100%" stop-color="#040714" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="nyeCityBack" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#19224d"/>
            <stop offset="100%" stop-color="#0d1330"/>
          </linearGradient>
          <linearGradient id="nyeCityMid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#11183a"/>
            <stop offset="100%" stop-color="#080c20"/>
          </linearGradient>
          <linearGradient id="nyeCityFront" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#090e24"/>
            <stop offset="100%" stop-color="#030510"/>
          </linearGradient>
        </defs>

        <!-- 街道由下泛上來的暖黃光 -->
        <rect x="0" y="130" width="1440" height="190" fill="url(#nyeStreetGlow)"/>

        <!-- 超遠景密集小樓 -->
        <path fill="url(#nyeCityBack)" opacity="0.82" d="
          M0,320 L0,256 L20,256 L20,242 L38,242 L38,260 L54,260 L54,230 L74,230 L74,252
          L92,252 L92,238 L112,238 L112,258 L128,258 L128,224 L150,224 L150,250
          L168,250 L168,236 L190,236 L190,254 L212,254 L212,220 L236,220 L236,248
          L256,248 L256,232 L278,232 L278,256 L298,256 L298,226 L322,226 L322,246
          L344,246 L344,234 L366,234 L366,254 L388,254 L388,218 L412,218 L412,244
          L434,244 L434,228 L458,228 L458,252 L480,252 L480,222 L506,222 L506,248
          L528,248 L528,236 L552,236 L552,256 L576,256 L576,220 L602,220 L602,246
          L624,246 L624,230 L648,230 L648,250 L674,250 L674,218 L700,218 L700,244
          L724,244 L724,226 L750,226 L750,248 L774,248 L774,216 L802,216 L802,244
          L826,244 L826,232 L852,232 L852,252 L878,252 L878,222 L904,222 L904,246
          L928,246 L928,234 L954,234 L954,254 L978,254 L978,220 L1006,220 L1006,246
          L1030,246 L1030,228 L1056,228 L1056,252 L1082,252 L1082,224 L1110,224 L1110,248
          L1136,248 L1136,236 L1162,236 L1162,256 L1188,256 L1188,222 L1214,222 L1214,246
          L1240,246 L1240,232 L1268,232 L1268,254 L1294,254 L1294,226 L1322,226 L1322,248
          L1348,248 L1348,238 L1376,238 L1376,256 L1404,256 L1404,234 L1440,234 L1440,320 Z
        "/>

        <!-- 中景錯落住宅與商辦 -->
        <path fill="url(#nyeCityMid)" opacity="0.94" d="
          M0,320 L0,270 L18,270 L18,252 L34,252 L34,268 L52,268 L52,242 L70,242 L70,264
          L88,264 L88,248 L108,248 L108,272 L126,272 L126,238 L148,238 L148,266
          L166,266 L166,246 L186,246 L186,262 L208,262 L208,234 L228,234 L228,264
          L248,264 L248,244 L268,244 L268,270 L288,270 L288,240 L312,240 L312,260
          L332,260 L332,248 L354,248 L354,268 L374,268 L374,232 L398,232 L398,262
          L418,262 L418,244 L440,244 L440,266 L462,266 L462,236 L486,236 L486,260
          L508,260 L508,246 L530,246 L530,270 L552,270 L552,238 L578,238 L578,262
          L600,262 L600,244 L622,244 L622,266 L646,266 L646,234 L670,234 L670,260
          L692,260 L692,246 L712,246 L712,264 L764,264 L764,242 L788,242 L788,262
          L810,262 L810,236 L834,236 L834,264 L858,264 L858,248 L880,248 L880,270
          L904,270 L904,238 L928,238 L928,262 L950,262 L950,244 L974,244 L974,268
          L998,268 L998,234 L1022,234 L1022,260 L1046,260 L1046,246 L1070,246 L1070,268
          L1094,268 L1094,238 L1118,238 L1118,262 L1142,262 L1142,248 L1166,248 L1166,270
          L1190,270 L1190,236 L1216,236 L1216,262 L1240,262 L1240,246 L1264,246 L1264,266
          L1288,266 L1288,240 L1314,240 L1314,264 L1338,264 L1338,250 L1362,250 L1362,272
          L1388,272 L1388,244 L1414,244 L1414,266 L1440,266 L1440,320 Z
        "/>

        <!-- 前景低矮密集街區＋細緻地標塔 -->
        <path fill="url(#nyeCityFront)" d="
          M0,320 L0,284 L22,284 L22,268 L44,268 L44,282 L64,282 L64,262 L88,262 L88,280
          L110,280 L110,270 L132,270 L132,286 L154,286 L154,264 L178,264 L178,282
          L202,282 L202,272 L224,272 L224,286 L248,286 L248,260 L274,260 L274,280
          L298,280 L298,268 L322,268 L322,284 L348,284 L348,262 L374,262 L374,280
          L400,280 L400,270 L424,270 L424,286 L450,286 L450,264 L476,264 L476,282
          L502,282 L502,268 L528,268 L528,284 L554,284 L554,262 L580,262 L580,280
          L608,280 L608,270 L634,270 L634,286 L662,286 L662,266 L690,266 L690,282
          L722,282 L722,246 L726,246 L726,222 L730,222 L730,196 L734,196 L734,174 L738,142
          L742,174 L746,174 L746,196 L750,196 L750,222 L754,222 L754,246 L758,246 L758,282
          L786,282 L786,264 L814,264 L814,284 L842,284 L842,268 L870,268 L870,282
          L898,282 L898,260 L926,260 L926,280 L954,280 L954,270 L982,270 L982,286
          L1010,286 L1010,264 L1038,264 L1038,282 L1066,282 L1066,268 L1094,268 L1094,284
          L1122,284 L1122,262 L1150,262 L1150,280 L1178,280 L1178,270 L1206,270 L1206,286
          L1234,286 L1234,264 L1264,264 L1264,282 L1292,282 L1292,268 L1320,268 L1320,284
          L1350,284 L1350,264 L1380,264 L1380,282 L1410,282 L1410,270 L1440,270 L1440,320 Z
        "/>

        <!-- 底部街道暖黃光暈 -->
        <rect x="0" y="294" width="1440" height="26" fill="url(#nyeStreetGlow)" opacity="0.9"/>

        <!-- 密集細小窗燈 -->
        <g fill="#ffd166" opacity="0.72">
          <rect x="28" y="274" width="3" height="3"/><rect x="36" y="274" width="3" height="3"/>
          <rect x="70" y="268" width="3" height="3"/><rect x="78" y="276" width="3" height="3"/>
          <rect x="134" y="246" width="3" height="3"/><rect x="140" y="254" width="3" height="3"/>
          <rect x="160" y="270" width="3" height="3"/><rect x="168" y="276" width="3" height="3"/>
          <rect x="216" y="242" width="3" height="3"/><rect x="222" y="250" width="3" height="3"/>
          <rect x="256" y="266" width="3" height="3"/><rect x="264" y="274" width="3" height="3"/>
          <rect x="296" y="248" width="3" height="3"/><rect x="304" y="254" width="3" height="3"/>
          <rect x="356" y="268" width="3" height="3"/><rect x="364" y="276" width="3" height="3"/>
          <rect x="382" y="240" width="3" height="3"/><rect x="390" y="248" width="3" height="3"/>
          <rect x="458" y="270" width="3" height="3"/><rect x="466" y="278" width="3" height="3"/>
          <rect x="470" y="244" width="3" height="3"/><rect x="478" y="252" width="3" height="3"/>
          <rect x="562" y="268" width="3" height="3"/><rect x="570" y="276" width="3" height="3"/>
          <rect x="586" y="252" width="3" height="3"/><rect x="654" y="242" width="3" height="3"/>
          <rect x="733" y="182" width="10" height="3" fill="#38bdf8"/>
          <rect x="730" y="206" width="16" height="3" fill="#ffd166"/>
          <rect x="726" y="232" width="24" height="3" fill="#ff4d8d"/>
          <rect x="794" y="270" width="3" height="3"/><rect x="802" y="278" width="3" height="3"/>
          <rect x="818" y="244" width="3" height="3"/><rect x="826" y="252" width="3" height="3"/>
          <rect x="906" y="266" width="3" height="3"/><rect x="914" y="274" width="3" height="3"/>
          <rect x="960" y="252" width="3" height="3"/><rect x="1006" y="242" width="3" height="3"/>
          <rect x="1018" y="270" width="3" height="3"/><rect x="1026" y="278" width="3" height="3"/>
          <rect x="1102" y="246" width="3" height="3"/><rect x="1130" y="268" width="3" height="3"/>
          <rect x="1138" y="276" width="3" height="3"/><rect x="1198" y="244" width="3" height="3"/>
          <rect x="1244" y="270" width="3" height="3"/><rect x="1252" y="278" width="3" height="3"/>
          <rect x="1296" y="248" width="3" height="3"/><rect x="1358" y="270" width="3" height="3"/>
          <rect x="1366" y="278" width="3" height="3"/><rect x="1400" y="252" width="3" height="3"/>
          <!-- 加密遠中前景燈火 -->
          <rect x="14" y="264" width="2" height="3" fill="#fff3c4"/><rect x="44" y="256" width="2" height="3"/>
          <rect x="58" y="248" width="2" height="3"/><rect x="92" y="258" width="2" height="3" fill="#38bdf8"/>
          <rect x="116" y="268" width="3" height="3"/><rect x="148" y="260" width="2" height="3" fill="#fff3c4"/>
          <rect x="186" y="252" width="2" height="3"/><rect x="196" y="264" width="3" height="3"/>
          <rect x="234" y="250" width="2" height="3" fill="#fff3c4"/><rect x="244" y="258" width="2" height="3"/>
          <rect x="276" y="244" width="2" height="3"/><rect x="318" y="258" width="3" height="3"/>
          <rect x="334" y="266" width="2" height="3" fill="#38bdf8"/><rect x="346" y="254" width="2" height="3"/>
          <rect x="404" y="248" width="3" height="3" fill="#fff3c4"/><rect x="418" y="262" width="2" height="3"/>
          <rect x="434" y="252" width="2" height="3"/><rect x="494" y="260" width="3" height="3"/>
          <rect x="512" y="250" width="2" height="3"/><rect x="528" y="264" width="2" height="3" fill="#fff3c4"/>
          <rect x="546" y="258" width="3" height="3"/><rect x="606" y="250" width="2" height="3" fill="#38bdf8"/>
          <rect x="622" y="262" width="2" height="3"/><rect x="638" y="254" width="3" height="3"/>
          <rect x="668" y="248" width="2" height="3" fill="#fff3c4"/><rect x="684" y="260" width="2" height="3"/>
          <rect x="702" y="254" width="3" height="3"/><rect x="768" y="252" width="2" height="3" fill="#fff3c4"/>
          <rect x="782" y="262" width="2" height="3"/><rect x="844" y="254" width="3" height="3"/>
          <rect x="860" y="266" width="2" height="3" fill="#38bdf8"/><rect x="878" y="258" width="2" height="3"/>
          <rect x="928" y="250" width="3" height="3"/><rect x="942" y="262" width="2" height="3" fill="#fff3c4"/>
          <rect x="980" y="260" width="2" height="3"/><rect x="992" y="270" width="3" height="3"/>
          <rect x="1044" y="254" width="2" height="3"/><rect x="1062" y="264" width="2" height="3" fill="#fff3c4"/>
          <rect x="1084" y="256" width="3" height="3"/><rect x="1156" y="254" width="2" height="3" fill="#38bdf8"/>
          <rect x="1172" y="264" width="2" height="3"/><rect x="1218" y="258" width="3" height="3"/>
          <rect x="1232" y="248" width="2" height="3" fill="#fff3c4"/><rect x="1270" y="260" width="2" height="3"/>
          <rect x="1282" y="272" width="3" height="3"/><rect x="1316" y="258" width="2" height="3"/>
          <rect x="1334" y="264" width="2" height="3" fill="#fff3c4"/><rect x="1384" y="262" width="3" height="3"/>
          <rect x="1416" y="268" width="2" height="3" fill="#38bdf8"/><rect x="1428" y="258" width="2" height="3"/>
        </g>
        <g fill="#ffdf85" opacity="0.82">
          <rect x="20" y="286" width="3" height="3"/><rect x="52" y="290" width="3" height="3"/>
          <rect x="96" y="288" width="3" height="3"/><rect x="142" y="292" width="3" height="3"/>
          <rect x="176" y="286" width="3" height="3"/><rect x="210" y="290" width="3" height="3"/>
          <rect x="252" y="288" width="3" height="3"/><rect x="292" y="292" width="3" height="3"/>
          <rect x="330" y="286" width="3" height="3"/><rect x="372" y="290" width="3" height="3"/>
          <rect x="412" y="288" width="3" height="3"/><rect x="448" y="292" width="3" height="3"/>
          <rect x="488" y="286" width="3" height="3"/><rect x="536" y="290" width="3" height="3"/>
          <rect x="578" y="288" width="3" height="3"/><rect x="618" y="292" width="3" height="3"/>
          <rect x="658" y="286" width="3" height="3"/><rect x="698" y="290" width="3" height="3"/>
          <rect x="774" y="288" width="3" height="3"/><rect x="812" y="292" width="3" height="3"/>
          <rect x="852" y="286" width="3" height="3"/><rect x="892" y="290" width="3" height="3"/>
          <rect x="936" y="288" width="3" height="3"/><rect x="976" y="292" width="3" height="3"/>
          <rect x="1016" y="286" width="3" height="3"/><rect x="1056" y="290" width="3" height="3"/>
          <rect x="1096" y="288" width="3" height="3"/><rect x="1142" y="292" width="3" height="3"/>
          <rect x="1182" y="286" width="3" height="3"/><rect x="1222" y="290" width="3" height="3"/>
          <rect x="1262" y="288" width="3" height="3"/><rect x="1302" y="292" width="3" height="3"/>
          <rect x="1342" y="286" width="3" height="3"/><rect x="1392" y="290" width="3" height="3"/>
        </g>
      </svg>
    `;
    document.body.prepend(wrap);
  }

  /* ==================== 2. 設定按鈕：10秒倒數＋原地煙火循環 ==================== */
  function injectSettingsIcon() {
    const btn = document.getElementById("btn-open-settings");
    if (!btn || btn.querySelector(".nye-gear-svg")) return;

    const ns = "http://www.w3.org/2000/svg";
    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <svg class="nye-gear-svg" viewBox="0 0 44 44" aria-hidden="true">
        <circle cx="22" cy="22" r="17" fill="rgba(7, 11, 30, 0.72)" stroke="rgba(255, 209, 102, 0.28)" stroke-width="2"/>
        <circle class="nye-gear-progress" cx="22" cy="22" r="17" fill="none" stroke="#ffd166" stroke-width="2.4" stroke-linecap="round" transform="rotate(-90 22 22)"/>

        <g font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="14" text-anchor="middle" dominant-baseline="central" fill="#fff3c4">
          <text class="nye-gear-digit nye-gear-d10" x="22" y="22.5">10</text>
          <text class="nye-gear-digit nye-gear-d9"  x="22" y="22.5">9</text>
          <text class="nye-gear-digit nye-gear-d8"  x="22" y="22.5">8</text>
          <text class="nye-gear-digit nye-gear-d7"  x="22" y="22.5">7</text>
          <text class="nye-gear-digit nye-gear-d6"  x="22" y="22.5">6</text>
          <text class="nye-gear-digit nye-gear-d5"  x="22" y="22.5">5</text>
          <text class="nye-gear-digit nye-gear-d4"  x="22" y="22.5">4</text>
          <text class="nye-gear-digit nye-gear-d3"  x="22" y="22.5">3</text>
          <text class="nye-gear-digit nye-gear-d2"  x="22" y="22.5">2</text>
          <text class="nye-gear-digit nye-gear-d1"  x="22" y="22.5">1</text>
        </g>

        <!-- 原地綻放的煙火 -->
        <circle class="nye-gear-core" cx="22" cy="22" r="5" fill="#fff7d6"/>
        <g class="nye-gear-burst" stroke-linecap="round">
          <line x1="22" y1="14" x2="22" y2="5" stroke="#ffd166" stroke-width="2.2"/>
          <line x1="22" y1="30" x2="22" y2="39" stroke="#ffd166" stroke-width="2.2"/>
          <line x1="14" y1="22" x2="5" y2="22" stroke="#ff4d8d" stroke-width="2.2"/>
          <line x1="30" y1="22" x2="39" y2="22" stroke="#ff4d8d" stroke-width="2.2"/>
          <line x1="16.3" y1="16.3" x2="10" y2="10" stroke="#38bdf8" stroke-width="2"/>
          <line x1="27.7" y1="27.7" x2="34" y2="34" stroke="#38bdf8" stroke-width="2"/>
          <line x1="27.7" y1="16.3" x2="34" y2="10" stroke="#fff3c4" stroke-width="2"/>
          <line x1="16.3" y1="27.7" x2="10" y2="34" stroke="#fff3c4" stroke-width="2"/>
          <circle cx="22" cy="3" r="1.5" fill="#ff4d8d"/>
          <circle cx="22" cy="41" r="1.5" fill="#38bdf8"/>
          <circle cx="3" cy="22" r="1.5" fill="#ffd166"/>
          <circle cx="41" cy="22" r="1.5" fill="#ffd166"/>
        </g>
      </svg>
    `;
    const svgEl = wrap.firstElementChild;
    if (svgEl && svgEl.namespaceURI === ns) {
      btn.appendChild(svgEl);
    }
  }

  /* ==================== 3. 左下角倒數按鈕與無人機＋煙火秀 ==================== */
  function isInSandboxSimulation() {
    const earlyBtn = document.getElementById("btn-early-frame");
    if (!earlyBtn) return false;
    return earlyBtn.classList.contains("is-sim-exit");
  }

  function syncCountdownButtonOffset() {
    const cdBtn = document.getElementById("nye-countdown-btn");
    const simBtn = document.getElementById("nye-sim30-btn");
    const earlyBtn = document.getElementById("btn-early-frame");
    if (!cdBtn) return;
    const earlyVisible =
      earlyBtn &&
      window.getComputedStyle(earlyBtn).display !== "none" &&
      earlyBtn.offsetWidth > 0 &&
      earlyBtn.offsetHeight > 0;
    cdBtn.classList.toggle("is-lifted", Boolean(earlyVisible));
    cdBtn.classList.toggle("is-hidden-realtime", isRealCountdownMode || isFinalMinuteHidden);
    if (simBtn) {
      const showSim = isThemeActive() && document.body.classList.contains("sandbox-mode-active");
      simBtn.classList.toggle("is-visible", showSim);
      simBtn.classList.toggle("is-lifted", Boolean(earlyVisible));
      simBtn.disabled = isRealCountdownMode;
    }
  }

  function mountCountdownUI() {
    if (!document.getElementById("nye-fx-canvas")) {
      const canvas = document.createElement("canvas");
      canvas.id = "nye-fx-canvas";
      canvas.setAttribute("aria-hidden", "true");
      document.body.appendChild(canvas);
    }

    if (!document.getElementById("nye-countdown-btn")) {
      const btn = document.createElement("button");
      btn.id = "nye-countdown-btn";
      btn.type = "button";
      btn.setAttribute("aria-label", "啟動跨年無人機倒數與煙火秀");
      btn.innerHTML = `<span class="nye-btn-dot" aria-hidden="true"></span><span class="nye-btn-label">跨年倒數</span>`;
      btn.addEventListener("click", () => {
        if (!isThemeActive() || isShowRunning || isRealCountdownMode) return;
        startNewYearShow(10, false);
      });
      document.body.appendChild(btn);
    }

    if (!document.getElementById("nye-sim30-btn")) {
      const simBtn = document.createElement("button");
      simBtn.id = "nye-sim30-btn";
      simBtn.type = "button";
      simBtn.setAttribute("aria-label", "模擬實際跨年倒數三十秒");
      simBtn.textContent = "模擬倒數30s";
      simBtn.addEventListener("click", () => {
        if (!isThemeActive()) return;
        triggerRealtimeCountdown30(true);
      });
      document.body.appendChild(simBtn);
    }
    syncCountdownButtonOffset();
  }

  function clearShowTimers() {
    showTimers.forEach((id) => clearTimeout(id));
    showTimers = [];
  }

  function restoreExplodedTasks(instant = false) {
    explodedTasks.forEach((el) => {
      if (!el || !el.isConnected) return;
      el.classList.remove("nye-task-charging", "nye-task-exploded");
      el.style.transition = "";
      el.style.height = "";
      el.style.marginBottom = "";
      el.style.paddingTop = "";
      el.style.paddingBottom = "";
      el.style.borderWidth = "";
      el.style.overflow = "";
      if (!instant) {
        el.classList.add("nye-task-restoring");
        const t = setTimeout(() => el.classList.remove("nye-task-restoring"), 560);
        showTimers.push(t);
      } else {
        el.classList.remove("nye-task-restoring");
      }
    });
    explodedTasks = [];
  }

  function formatDayKey(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function triggerRealtimeCountdown30(isSimulated = false, targetMidnightMs = null) {
    if (isShowRunning) {
      stopNewYearShow(true);
    }
    const canvas = document.getElementById("nye-fx-canvas");
    const btn = document.getElementById("nye-countdown-btn");
    if (!canvas || !btn) return false;

    isRealCountdownMode = true;
    syncCountdownButtonOffset();
    startNewYearShow(30, true, isSimulated, targetMidnightMs);
    return true;
  }

  function checkRealNewYearClock() {
    if (!isThemeActive() || !document.body.classList.contains("main-page-active")) return;
    const now = new Date();
    const h = now.getHours();
    const m = now.getMinutes();
    const s = now.getSeconds();

    const isFinalMinute = h === 23 && m === 59;
    const isGraceAfterMidnight = h === 0 && m === 0 && s <= 15;

    if (isFinalMinuteHidden !== isFinalMinute) {
      isFinalMinuteHidden = isFinalMinute;
      syncCountdownButtonOffset();
    }

    if (isRealCountdownMode) return;

    if (isFinalMinute && s >= 22) {
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
      const dayKey = formatDayKey(nextMidnight);
      if (lastTriggeredDay !== dayKey && triggerRealtimeCountdown30(false, nextMidnight.getTime())) {
        lastTriggeredDay = dayKey;
      }
    } else if (isGraceAfterMidnight) {
      const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      const dayKey = formatDayKey(todayMidnight);
      if (lastTriggeredDay !== dayKey && triggerRealtimeCountdown30(false, todayMidnight.getTime())) {
        lastTriggeredDay = dayKey;
      }
    }
  }

  function stopNewYearShow(instantRestore = true) {
    clearShowTimers();
    if (showRafId) {
      cancelAnimationFrame(showRafId);
      showRafId = null;
    }
    isShowRunning = false;
    isRealCountdownMode = false;
    document.body.classList.remove("theme-stage-lock");
    restoreExplodedTasks(instantRestore);

    const canvas = document.getElementById("nye-fx-canvas");
    if (canvas) {
      canvas.classList.remove("is-active");
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    const btn = document.getElementById("nye-countdown-btn");
    if (btn) {
      btn.disabled = false;
      btn.classList.remove("is-running");
      const label = btn.querySelector(".nye-btn-label");
      if (label) label.textContent = "跨年倒數";
    }
    syncCountdownButtonOffset();
  }

  function getDigitTargets(text, viewW, viewH) {
    const chars = String(text).split("");
    const colsPerChar = 5;
    const gapCols = 1;
    const totalCols = chars.length * colsPerChar + (chars.length - 1) * gapCols;
    const totalRows = 7;

    const maxW = Math.min(viewW * 0.62, 340);
    const cell = Math.max(12, Math.min(26, maxW / totalCols));
    const startX = (viewW - totalCols * cell) / 2 + cell / 2;
    const startY = Math.max(90, viewH * 0.16);

    const pts = [];
    chars.forEach((ch, cIdx) => {
      const grid = DIGIT_MAP[ch];
      if (!grid) return;
      const offsetCol = cIdx * (colsPerChar + gapCols);
      for (let r = 0; r < totalRows; r++) {
        for (let c = 0; c < colsPerChar; c++) {
          if (grid[r][c] === "1") {
            pts.push({
              x: startX + (offsetCol + c) * cell,
              y: startY + r * cell
            });
          }
        }
      }
    });
    return pts;
  }

  function startNewYearShow(durationSec = 10, isRealtime = false, isSimulated = false, targetMidnightMs = null) {
    const canvas = document.getElementById("nye-fx-canvas");
    const btn = document.getElementById("nye-countdown-btn");
    if (!canvas || !btn) return;

    isShowRunning = true;
    document.body.classList.add("theme-stage-lock");
    clearShowTimers();
    explodedTasks = [];

    if (!isRealtime) {
      btn.disabled = true;
      btn.classList.add("is-running");
    }
    const btnLabel = btn.querySelector(".nye-btn-label");

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    canvas.classList.add("is-active");
    const ctx = canvas.getContext("2d");

    // 固定 2 組 5x7 數字點陣無人機矩陣（共 70 架）＋ 正圓外圈 24 架無人機
    const colsPerChar = 5;
    const gapCols = 1;
    const totalCols = 2 * colsPerChar + gapCols;
    const totalRows = 7;
    const maxW = Math.min(viewW * 0.56, 280);
    const cell = Math.max(12, Math.min(22, maxW / totalCols));
    const gridW = totalCols * cell;
    const gridH = totalRows * cell;
    const centerX = viewW * 0.5;
    const centerY = Math.max(135, viewH * 0.24);
    const startX = centerX - gridW * 0.5 + cell * 0.5;
    const startY = centerY - gridH * 0.5 + cell * 0.5;

    const isSyncedRealtime = Boolean(isRealtime && !isSimulated && typeof targetMidnightMs === "number");
    const countdownDurationMs = durationSec * 1000;
    const initialRemainMs = isSyncedRealtime
      ? Math.max(0, targetMidnightMs - Date.now())
      : 8000 + countdownDurationMs;
    const DEPLOY_MS = isSyncedRealtime
      ? Math.max(0, Math.min(8000, initialRemainMs - countdownDurationMs))
      : 8000;
    const deployScale = DEPLOY_MS > 0 ? DEPLOY_MS / 8000 : 1;
    const FLY_END_MS = Math.round(4600 * deployScale);
    const SWEEP_END_MS = Math.round(6200 * deployScale);
    const showStartTime = performance.now();

    const matrixDrones = [];
    for (let r = 0; r < totalRows; r++) {
      for (let c = 0; c < totalCols; c++) {
        const tx = startX + c * cell;
        const ty = startY + r * cell;
        const sx = tx + (Math.random() - 0.5) * 48;
        const sy = viewH + 24 + Math.random() * 70;
        matrixDrones.push({
          row: r,
          col: c,
          x: sx,
          y: sy,
          sx,
          sy,
          tx,
          ty,
          deployDelay: Math.random() * 900 * deployScale,
          lit: false,
          alpha: 0,
          phase: Math.random() * Math.PI * 2,
          color: (r + c) % 3 === 0 ? "#fff3c4" : "#ffd166"
        });
      }
    }

    const RING_COUNT = 24;
    const ringRadius = Math.max(gridW, gridH) * 0.62 + 16;
    const ringDrones = Array.from({ length: RING_COUNT }, (_, i) => {
      const angle = (Math.PI * 2 * i) / RING_COUNT - Math.PI / 2;
      const tx = centerX + Math.cos(angle) * ringRadius;
      const ty = centerY + Math.sin(angle) * ringRadius;
      const sx = tx + (Math.random() - 0.5) * 56;
      const sy = viewH + 24 + Math.random() * 70;
      return {
        x: sx,
        y: sy,
        sx,
        sy,
        tx,
        ty,
        deployDelay: Math.random() * 800 * deployScale,
        lit: true,
        alpha: 0.75,
        phase: Math.random() * Math.PI * 2,
        color: i % 2 === 0 ? "#38bdf8" : "#ff6b9d"
      };
    });

    const minDroneX = centerX - ringRadius;
    const droneSpanX = Math.max(1, ringRadius * 2);

    const fireworkPalette = ["#ffd166", "#ff4d8d", "#38bdf8", "#a78bfa", "#34d399", "#fb923c", "#ffffff"];
    const rockets = [];
    const particles = [];

    let phase = "deploy"; // "deploy" | "countdown" | "fireworks" | "hny" | "fadeout"
    let flashAlpha = 0;
    let hnyStartTime = 0;
    let hnyDrones = [];
    const HNY_HOLD_MS = 4000;
    const HNY_FADE_MS = 3000;

    // 單線 5x5 點陣英文字母（筆畫與倒數數字一樣只有一排無人機）
    const LETTER_MAP = {
      H: ["10001", "10001", "11111", "10001", "10001"],
      A: ["01110", "10001", "11111", "10001", "10001"],
      P: ["11110", "10001", "11110", "10000", "10000"],
      Y: ["10001", "01010", "00100", "00100", "00100"],
      N: ["10001", "11001", "10101", "10011", "10001"],
      E: ["11111", "10000", "11110", "10000", "11111"],
      W: ["10001", "10001", "10101", "11011", "10001"],
      R: ["11110", "10001", "11110", "10100", "10001"],
      " ": ["000", "000", "000", "000", "000"]
    };

    function buildHnyDrones() {
      const lines = ["HAPPY", "NEW YEAR"];
      const centerX = viewW * 0.5;
      const centerY = Math.max(300, viewH * 0.56);
      const pts = [];

      const calcLineCols = (str) =>
        str.split("").reduce((acc, ch, i) => {
          const g = LETTER_MAP[ch];
          return acc + (g ? g[0].length : 0) + (i > 0 ? 1 : 0);
        }, 0);

      const maxCols = Math.max(...lines.map(calcLineCols));
      const cell = Math.max(6, Math.min(11, (viewW * 0.9) / maxCols));
      const lineGap = cell * 7;
      const startY = centerY - ((lines.length - 1) * lineGap + 5 * cell) * 0.5;

      lines.forEach((line, lIdx) => {
        const lineCols = calcLineCols(line);
        let curX = centerX - (lineCols * cell) * 0.5 + cell * 0.5;
        const baseY = startY + lIdx * lineGap + cell * 0.5;
        const color = lIdx === 0 ? "#ffd166" : "#fff3c4";

        line.split("").forEach((ch) => {
          const grid = LETTER_MAP[ch];
          if (!grid) return;
          const cols = grid[0].length;
          for (let r = 0; r < grid.length; r++) {
            for (let c = 0; c < cols; c++) {
              if (grid[r][c] === "1") {
                pts.push({
                  x: curX + c * cell,
                  y: baseY + r * cell,
                  phase: Math.random() * Math.PI * 2,
                  color
                });
              }
            }
          }
          curX += (cols + 1) * cell;
        });
      });

      return pts;
    }

    function assignDroneFormation(numStr) {
      const padded = String(numStr).padStart(2, "0").slice(-2);
      const leftGrid = DIGIT_MAP[padded[0]];
      const rightGrid = DIGIT_MAP[padded[1]];
      const isSingle = Number(numStr) < 10;

      matrixDrones.forEach((d) => {
        let on = false;
        if (isSingle) {
          // 個位數置中顯示（col 3..7）
          const centeredCol = d.col - 3;
          if (centeredCol >= 0 && centeredCol < 5 && rightGrid) {
            on = rightGrid[d.row][centeredCol] === "1";
          }
        } else if (d.col < 5 && leftGrid) {
          on = leftGrid[d.row][d.col] === "1";
        } else if (d.col >= 6 && d.col < 11 && rightGrid) {
          on = rightGrid[d.row][d.col - 6] === "1";
        }
        d.lit = on;
      });

      // 外圈無人機在倒數期間全程保持完整圓環亮起，不隨秒數熄滅
      ringDrones.forEach((d) => {
        d.lit = true;
      });
    }

    function spawnBurst(x, y, count = 46, power = 1, customColors = null) {
      const baseColor = customColors
        ? customColors[Math.floor(Math.random() * customColors.length)]
        : fireworkPalette[Math.floor(Math.random() * fireworkPalette.length)];
      const accentColor = fireworkPalette[Math.floor(Math.random() * fireworkPalette.length)];

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.18;
        const speed = (1.6 + Math.random() * 4.4) * power;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: i % 3 === 0 ? accentColor : baseColor,
          size: 1.6 + Math.random() * 2.2,
          alpha: 1,
          decay: 0.012 + Math.random() * 0.014,
          gravity: 0.055 + Math.random() * 0.025,
          twinkle: Math.random() > 0.5
        });
      }
      flashAlpha = Math.min(0.24, flashAlpha + 0.11);
    }

    function launchRocket() {
      const startX = viewW * (0.12 + Math.random() * 0.76);
      const targetY = viewH * (0.12 + Math.random() * 0.42);
      rockets.push({
        x: startX,
        y: viewH - 20,
        vx: (Math.random() - 0.5) * 1.6,
        vy: -(8.5 + Math.random() * 4.5),
        targetY,
        color: fireworkPalette[Math.floor(Math.random() * fireworkPalette.length)]
      });
    }

    function explodeTaskWall(onComplete) {
      const scrollEl = document.getElementById("task-wall-scroll");
      const viewTop = scrollEl ? scrollEl.getBoundingClientRect().top : 0;

      const allNodes = Array.from(
        document.querySelectorAll("#task-wall-list > .task-item:not(.edit-mode-item):not(.dragging)")
      );
      const addBtn = document.getElementById("btn-quick-add-task");
      if (addBtn && !addBtn.classList.contains("hidden")) {
        allNodes.push(addBtn);
      }

      // 只從視窗內最上面的任務開始爆（超出視窗上方的略過不管）
      const targets = allNodes.filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && rect.bottom > viewTop + 4;
      });

      if (targets.length === 0) {
        if (typeof onComplete === "function") onComplete();
        return;
      }

      const chargeMs = 95;
      const collapseMs = 210;

      function smoothAdjustScrollBy(deltaY, durationMs) {
        if (!scrollEl || deltaY <= 1) return;
        const startScroll = scrollEl.scrollTop;
        const targetScroll = Math.max(0, startScroll - deltaY);
        const startTs = performance.now();
        function stepScroll(now) {
          if (!isShowRunning) return;
          const p = Math.min(1, (now - startTs) / Math.max(1, durationMs));
          const eased = 1 - Math.pow(1 - p, 3);
          scrollEl.scrollTop = startScroll + (targetScroll - startScroll) * eased;
          if (p < 1) requestAnimationFrame(stepScroll);
        }
        requestAnimationFrame(stepScroll);
      }

      function explodeNext(idx) {
        if (!isShowRunning) return;
        if (idx >= targets.length) {
          if (typeof onComplete === "function") onComplete();
          return;
        }
        const el = targets[idx];
        if (!el || !el.isConnected) {
          explodeNext(idx + 1);
          return;
        }

        el.classList.add("nye-task-charging");

        const boomTimer = setTimeout(() => {
          if (!isShowRunning || !el.isConnected) return;
          const rect = el.getBoundingClientRect();
          const cx = rect.left + rect.width * 0.5;
          const cy = Math.max(viewTop + 20, rect.top + rect.height * 0.5);
          const hiddenAbove = rect.top < viewTop ? (viewTop - rect.top) : 0;

          // 先鎖定高度再快速平滑收合，讓下方任務泡泡平滑往上遞補
          el.style.transition = "none";
          el.style.height = `${rect.height}px`;
          el.style.overflow = "hidden";
          el.offsetHeight;

          el.classList.remove("nye-task-charging");
          el.classList.add("nye-task-exploded");
          explodedTasks.push(el);

          if (rect.bottom > 0 && rect.top < window.innerHeight) {
            spawnBurst(cx, cy, 56, 1.08, ["#ffd166", "#ff4d8d", "#38bdf8", "#ffffff"]);
            if (rect.width > 180) {
              spawnBurst(rect.left + rect.width * 0.25, cy, 26, 0.8);
              spawnBurst(rect.left + rect.width * 0.75, cy, 26, 0.8);
            }
          }

          // 若首個泡泡有一半超出視窗上方，同步平滑捲回對齊頂端，讓下一個泡泡到頂端就爆
          if (hiddenAbove > 1) {
            smoothAdjustScrollBy(hiddenAbove, collapseMs);
          }

          el.style.transition = `height ${collapseMs}ms cubic-bezier(0.22, 1, 0.36, 1), margin-bottom ${collapseMs}ms cubic-bezier(0.22, 1, 0.36, 1), padding-top ${collapseMs}ms cubic-bezier(0.22, 1, 0.36, 1), padding-bottom ${collapseMs}ms cubic-bezier(0.22, 1, 0.36, 1), border-width ${collapseMs}ms ease, opacity 0.18s ease-out, transform 0.2s ease-out`;
          el.style.height = "0px";
          el.style.marginBottom = "0px";
          el.style.paddingTop = "0px";
          el.style.paddingBottom = "0px";
          el.style.borderWidth = "0px";

          const nextTimer = setTimeout(() => {
            explodeNext(idx + 1);
          }, collapseMs);
          showTimers.push(nextTimer);
        }, chargeMs);
        showTimers.push(boomTimer);
      }

      explodeNext(0);
    }

    let lastDisplayedSec = null;
    let fireworksStarted = false;

    function enterCountdownPhase() {
      if (!isShowRunning || phase !== "deploy") return;
      phase = "countdown";
      [...matrixDrones, ...ringDrones].forEach((d) => {
        d.x = d.tx;
        d.y = d.ty;
      });
    }

    function enterFireworksPhase() {
      if (!isShowRunning || fireworksStarted) return;
      fireworksStarted = true;
      phase = "fireworks";
      if (btnLabel && !isRealtime) btnLabel.textContent = "煙火施放中";

      // 亮著的矩陣無人機與圓環無人機化為火花散開
      [...matrixDrones, ...ringDrones].forEach((d) => {
        if (d.lit) {
          particles.push({
            x: d.x,
            y: d.y,
            vx: (Math.random() - 0.5) * 5.2,
            vy: (Math.random() - 0.5) * 5.2,
            color: d.color,
            size: 2.6,
            alpha: 1,
            decay: 0.016,
            gravity: 0.04,
            twinkle: true
          });
        }
      });

      function startSkyFireworks() {
        if (!isShowRunning || phase !== "fireworks") return;

        // 開場齊放煙火
        launchRocket();
        launchRocket();
        spawnBurst(viewW * 0.5, viewH * 0.24, 68, 1.25);

        // 連續 10 秒施放煙火（每 ~420ms 發射新煙火彈）
        for (let ms = 350; ms <= 9400; ms += 420) {
          const lt = setTimeout(() => {
            if (!isShowRunning || phase !== "fireworks") return;
            launchRocket();
            if (Math.random() > 0.55) launchRocket();
          }, ms);
          showTimers.push(lt);
        }

        // 10 秒煙火結束 → 瞬間亮起無人機排成的 HAPPY NEW YEAR → 停留 4 秒 → 3 秒慢慢變暗消失
        const fwEndTimer = setTimeout(() => {
          if (!isShowRunning) return;
          phase = "hny";
          hnyStartTime = performance.now();
          hnyDrones = buildHnyDrones();
          if (btnLabel && !isRealtime) btnLabel.textContent = "新年快樂";

          const fadeTimer = setTimeout(() => {
            if (!isShowRunning) return;
            phase = "fadeout";
            restoreExplodedTasks(false);

            const cleanupTimer = setTimeout(() => {
              stopNewYearShow(false);
            }, 400);
            showTimers.push(cleanupTimer);
          }, HNY_HOLD_MS + HNY_FADE_MS);
          showTimers.push(fadeTimer);
        }, 10000);
        showTimers.push(fwEndTimer);
      }

      // 先等所有任務泡泡與新增按鈕依序爆完，再發射天空煙火
      explodeTaskWall(startSkyFireworks);
    }

    function syncRealtimeState() {
      if (!isShowRunning || !isSyncedRealtime || fireworksStarted) return;
      const remMs = targetMidnightMs - Date.now();
      if (remMs <= 0) {
        enterFireworksPhase();
        return;
      }
      if (remMs <= countdownDurationMs) {
        if (phase === "deploy") {
          enterCountdownPhase();
        }
        const sec = Math.max(1, Math.min(durationSec, Math.ceil(remMs / 1000)));
        if (sec !== lastDisplayedSec) {
          lastDisplayedSec = sec;
          assignDroneFormation(String(sec));
        }
      }
    }

    if (isSyncedRealtime) {
      if (initialRemainMs <= 0) {
        [...matrixDrones, ...ringDrones].forEach((d) => {
          d.lit = false;
        });
        enterFireworksPhase();
      } else {
        if (DEPLOY_MS > 0) {
          const deployEndTimer = setTimeout(enterCountdownPhase, DEPLOY_MS);
          showTimers.push(deployEndTimer);
        } else {
          enterCountdownPhase();
        }
        const fwStartTimer = setTimeout(enterFireworksPhase, initialRemainMs);
        showTimers.push(fwStartTimer);
        syncRealtimeState();
      }
    } else {
      if (btnLabel && !isRealtime) btnLabel.textContent = "無人機升空";
      const deployEndTimer = setTimeout(enterCountdownPhase, DEPLOY_MS);
      showTimers.push(deployEndTimer);

      for (let sec = durationSec; sec >= 1; sec--) {
        const elapsed = DEPLOY_MS + (durationSec - sec) * 1000;
        const t = setTimeout(() => {
          if (!isShowRunning) return;
          assignDroneFormation(String(sec));
          if (btnLabel && !isRealtime) btnLabel.textContent = `倒數 ${sec}`;
        }, elapsed);
        showTimers.push(t);
      }

      const fwStartTimer = setTimeout(enterFireworksPhase, DEPLOY_MS + countdownDurationMs);
      showTimers.push(fwStartTimer);
    }

    // 主動畫迴圈
    let tick = 0;
    function renderFrame() {
      if (!isShowRunning) return;
      syncRealtimeState();
      tick += 0.04;

      if (window.innerWidth !== viewW || window.innerHeight !== viewH) {
        viewW = window.innerWidth;
        viewH = window.innerHeight;
        canvas.width = Math.floor(viewW * dpr);
        canvas.height = Math.floor(viewH * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      if (phase === "deploy" || phase === "countdown" || phase === "hny") {
        ctx.clearRect(0, 0, viewW, viewH);
        const hnyElapsed = phase === "hny" ? performance.now() - hnyStartTime : 0;
        const hnyAlpha = phase === "hny"
          ? (hnyElapsed <= HNY_HOLD_MS ? 1 : Math.max(0, 1 - (hnyElapsed - HNY_HOLD_MS) / HNY_FADE_MS))
          : 1;
        // 半透明黑色背景蓋住 Header 與上方雜訊，凸顯無人機升空、倒數與 Happy New Year
        const skyShade = ctx.createLinearGradient(0, 0, 0, viewH * 0.72);
        skyShade.addColorStop(0, `rgba(4, 7, 20, ${(0.82 * hnyAlpha).toFixed(3)})`);
        skyShade.addColorStop(0.58, `rgba(4, 7, 20, ${(0.62 * hnyAlpha).toFixed(3)})`);
        skyShade.addColorStop(1, "rgba(4, 7, 20, 0)");
        ctx.fillStyle = skyShade;
        ctx.fillRect(0, 0, viewW, viewH * 0.72);
      } else {
        // 煙火拖尾殘影效果
        ctx.globalCompositeOperation = "destination-out";
        ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
        ctx.fillRect(0, 0, viewW, viewH);
        ctx.globalCompositeOperation = "source-over";
      }

      // 煙火瞬間夜空微亮
      if (flashAlpha > 0.005) {
        ctx.fillStyle = `rgba(255, 224, 150, ${flashAlpha * 0.22})`;
        ctx.fillRect(0, 0, viewW, viewH);
        flashAlpha *= 0.88;
      }

      // 繪製 8 秒部署：0~4.6s 緩慢升空就定位 → 4.6~6.2s 左到右掃描亮起 → 6.2~8s 全體閃三下
      if (phase === "deploy") {
        const elapsedDeploy = performance.now() - showStartTime;
        const drawDeployDrone = (d, r) => {
          let px, py, alpha = 0, radiusScale = 1;

          if (elapsedDeploy < FLY_END_MS) {
            const flightDur = FLY_END_MS - d.deployDelay;
            const rawP = Math.max(0, Math.min(1, (elapsedDeploy - d.deployDelay) / Math.max(600, flightDur)));
            const eased = 1 - Math.pow(1 - rawP, 3);
            px = d.sx + (d.tx - d.sx) * eased + Math.sin(tick * 1.2 + d.phase) * 1.2;
            py = d.sy + (d.ty - d.sy) * eased + Math.cos(tick * 1.3 + d.phase) * 1.2;
            alpha = Math.min(0.65, rawP * 1.4);
            radiusScale = 0.88;
          } else if (elapsedDeploy < SWEEP_END_MS) {
            px = d.tx + Math.sin(tick * 1.2 + d.phase) * 1.2;
            py = d.ty + Math.cos(tick * 1.3 + d.phase) * 1.2;
            const sweepP = (elapsedDeploy - FLY_END_MS) / (SWEEP_END_MS - FLY_END_MS);
            const waveX = minDroneX + sweepP * (droneSpanX + 90) - 45;
            const dist = Math.abs(d.tx - waveX);
            const beam = Math.max(0, 1 - dist / 65);
            alpha = 0.2 + beam * 0.8;
            radiusScale = 0.85 + beam * 0.45;
          } else {
            px = d.tx + Math.sin(tick * 1.2 + d.phase) * 1.2;
            py = d.ty + Math.cos(tick * 1.3 + d.phase) * 1.2;
            const blinkP = Math.max(0, Math.min(1, (elapsedDeploy - SWEEP_END_MS) / (DEPLOY_MS - SWEEP_END_MS)));
            const blinkCycle = (blinkP * 3) % 1;
            const isFlashOn = blinkCycle < 0.5;
            alpha = isFlashOn ? 1.0 : 0.14;
            radiusScale = isFlashOn ? 1.2 : 0.8;
          }

          if (alpha <= 0.02) return;
          const rr = r * radiusScale;

          const glow = ctx.createRadialGradient(px, py, 0, px, py, rr * 2.2);
          glow.addColorStop(0, "#ffffff");
          glow.addColorStop(0.42, d.color);
          glow.addColorStop(1, "rgba(255, 209, 102, 0)");
          ctx.globalAlpha = alpha * 0.9;
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(px, py, rr * 2.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = alpha;
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.arc(px, py, rr * 1.0, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = alpha;
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(px, py, rr * 0.65, 0, Math.PI * 2);
          ctx.fill();
        };

        matrixDrones.forEach((d) => drawDeployDrone(d, 2.8));
        ringDrones.forEach((d) => drawDeployDrone(d, 2.3));
      } else if (phase === "countdown") {
        const drawHoverDrone = (d, r, litAlpha) => {
          const targetAlpha = d.lit ? litAlpha : 0;
          d.alpha += (targetAlpha - d.alpha) * 0.28;
          if (d.alpha <= 0.02) return;

          const px = d.x + Math.sin(tick * 1.2 + d.phase) * 1.2;
          const py = d.y + Math.cos(tick * 1.3 + d.phase) * 1.2;

          // 銳利無人機光點：縮小光暈半徑、提高邊緣清晰度
          const glow = ctx.createRadialGradient(px, py, 0, px, py, r * 2.2);
          glow.addColorStop(0, "#ffffff");
          glow.addColorStop(0.42, d.color);
          glow.addColorStop(1, "rgba(255, 209, 102, 0)");
          ctx.globalAlpha = d.alpha * 0.9;
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(px, py, r * 2.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = d.alpha;
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.arc(px, py, r * 1.05, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = d.alpha;
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(px, py, r * 0.68, 0, Math.PI * 2);
          ctx.fill();
        };

        matrixDrones.forEach((d) => drawHoverDrone(d, 3.4, 1.0));
        ringDrones.forEach((d) => drawHoverDrone(d, 2.3, 0.95));
      } else if (phase === "hny") {
        const hnyElapsed = performance.now() - hnyStartTime;
        const hnyAlpha = hnyElapsed <= HNY_HOLD_MS
          ? 1
          : Math.max(0, 1 - (hnyElapsed - HNY_HOLD_MS) / HNY_FADE_MS);

        if (hnyAlpha > 0.01) {
          hnyDrones.forEach((d) => {
            const px = d.x + Math.sin(tick * 1.2 + d.phase) * 1.1;
            const py = d.y + Math.cos(tick * 1.3 + d.phase) * 1.1;
            const r = 2.0;

            ctx.globalAlpha = hnyAlpha * 0.92;
            ctx.fillStyle = d.color;
            ctx.beginPath();
            ctx.arc(px, py, r * 1.25, 0, Math.PI * 2);
            ctx.fill();

            ctx.globalAlpha = hnyAlpha;
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(px, py, r * 0.72, 0, Math.PI * 2);
            ctx.fill();
          });
        }
      }

      // 更新並繪製升空煙火彈
      for (let i = rockets.length - 1; i >= 0; i--) {
        const rk = rockets[i];
        rk.x += rk.vx;
        rk.y += rk.vy;
        rk.vy += 0.14;

        ctx.globalAlpha = 1;
        ctx.fillStyle = rk.color;
        ctx.beginPath();
        ctx.arc(rk.x, rk.y, 2.4, 0, Math.PI * 2);
        ctx.fill();

        if (rk.vy >= -0.8 || rk.y <= rk.targetY) {
          spawnBurst(rk.x, rk.y, 44 + Math.floor(Math.random() * 24), 0.95 + Math.random() * 0.35);
          rockets.splice(i, 1);
        }
      }

      // 更新並繪製煙火粒子
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.975;
        p.vy = p.vy * 0.975 + p.gravity;
        p.alpha -= p.decay;

        if (p.alpha <= 0.02) {
          particles.splice(i, 1);
          continue;
        }

        const flicker = p.twinkle ? 0.65 + 0.35 * Math.sin(tick * 6 + i) : 1;
        ctx.globalAlpha = Math.max(0, p.alpha * flicker);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      showRafId = requestAnimationFrame(renderFrame);
    }

    showRafId = requestAnimationFrame(renderFrame);
  }

  /* ==================== 4. 畫框、獎章與角落閃光 ==================== */
  function getFrameHTML(context = "history") {
    ensureThemeStyle();
    const seq = ++frameSeq;
    const isAnimated = context === "history";
    const bulbCls = isAnimated ? "nye-frame-bulb" : "";
    const bulbAltCls = isAnimated ? "nye-frame-bulb nye-frame-bulb-alt" : "";

    const hBulbs = [28, 68, 108, 148, 188, 228, 268]
      .map((x, i) => `<circle class="${i % 2 === 0 ? bulbCls : bulbAltCls}" cx="${x}" cy="9" r="2.3" fill="${i % 2 === 0 ? "#fff3c4" : "#ff6b9d"}"/>`)
      .join("");
    const vBulbs = [28, 68, 108, 148, 188, 228, 268]
      .map((y, i) => `<circle class="${i % 2 === 0 ? bulbCls : bulbAltCls}" cx="9" cy="${y}" r="2.3" fill="${i % 2 === 0 ? "#fff3c4" : "#38bdf8"}"/>`)
      .join("");

    const cornerSVG = (cls) => `
      <svg class="wood-corner ${cls}" viewBox="0 0 44 44" overflow="visible">
        <defs>
          <radialGradient id="nyeCornerGlow_${cls}_${seq}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#fff7d6"/>
            <stop offset="55%" stop-color="#ffd166"/>
            <stop offset="100%" stop-color="#ff4d8d"/>
          </radialGradient>
        </defs>
        <circle cx="22" cy="22" r="14" fill="#10183d" stroke="#ffd166" stroke-width="2.2"/>
        <path d="M22 9 L24.8 18.2 L34 22 L24.8 25.8 L22 35 L19.2 25.8 L10 22 L19.2 18.2 Z" fill="url(#nyeCornerGlow_${cls}_${seq})"/>
        <circle cx="22" cy="22" r="3" fill="#ffffff"/>
      </svg>`;

    return `
      <div class="history-glass-layer" aria-hidden="true"></div>
      <div class="history-wood-frame" aria-hidden="true">
        <svg class="wood-rail-top" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="nyeRailH_${seq}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#2b3268"/>
              <stop offset="50%" stop-color="#141b42"/>
              <stop offset="100%" stop-color="#0a0f29"/>
            </linearGradient>
          </defs>
          <rect width="300" height="18" fill="url(#nyeRailH_${seq})"/>
          <line x1="0" y1="2" x2="300" y2="2" stroke="#ffd166" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
          <line x1="0" y1="16" x2="300" y2="16" stroke="#ffd166" stroke-opacity="0.55" stroke-width="1" vector-effect="non-scaling-stroke"/>
          ${hBulbs}
        </svg>
        <svg class="wood-rail-bottom" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <rect width="300" height="18" fill="url(#nyeRailH_${seq})"/>
          <line x1="0" y1="2" x2="300" y2="2" stroke="#ffd166" stroke-opacity="0.55" stroke-width="1" vector-effect="non-scaling-stroke"/>
          <line x1="0" y1="16" x2="300" y2="16" stroke="#ffd166" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
          ${hBulbs}
        </svg>
        <svg class="wood-rail-left" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="nyeRailV_${seq}" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#2b3268"/>
              <stop offset="50%" stop-color="#141b42"/>
              <stop offset="100%" stop-color="#0a0f29"/>
            </linearGradient>
          </defs>
          <rect width="18" height="300" fill="url(#nyeRailV_${seq})"/>
          <line x1="2" y1="0" x2="2" y2="300" stroke="#ffd166" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
          <line x1="16" y1="0" x2="16" y2="300" stroke="#ffd166" stroke-opacity="0.55" stroke-width="1" vector-effect="non-scaling-stroke"/>
          ${vBulbs}
        </svg>
        <svg class="wood-rail-right" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <rect width="18" height="300" fill="url(#nyeRailV_${seq})"/>
          <line x1="2" y1="0" x2="2" y2="300" stroke="#ffd166" stroke-opacity="0.55" stroke-width="1" vector-effect="non-scaling-stroke"/>
          <line x1="16" y1="0" x2="16" y2="300" stroke="#ffd166" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
          ${vBulbs}
        </svg>
        ${cornerSVG("wood-corner-tl")}
        ${cornerSVG("wood-corner-tr")}
        ${cornerSVG("wood-corner-bl")}
        ${cornerSVG("wood-corner-br")}
      </div>`;
  }

  function getMedalHTML(count) {
    const seq = ++medalSeq;
    const textStr = String(count ?? 0);
    const fontSize = textStr.length >= 3 ? 20 : textStr.length === 2 ? 25 : 30;
    return `
      <div class="history-medal-badge" aria-label="當日獲得 ${escapeHTML(textStr)} 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <linearGradient id="nyeMedalGold_${seq}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#fff3c4"/>
              <stop offset="50%" stop-color="#ffd166"/>
              <stop offset="100%" stop-color="#f59e0b"/>
            </linearGradient>
            <linearGradient id="nyeMedalCore_${seq}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#221f58"/>
              <stop offset="100%" stop-color="#0d1333"/>
            </linearGradient>
          </defs>
          <!-- 緞帶 -->
          <path d="M26 74 L18 106 L36 96 L44 108 L48 80 Z" fill="#ff4d8d"/>
          <path d="M70 74 L78 106 L60 96 L52 108 L48 80 Z" fill="#38bdf8"/>
          <!-- 外圈煙火光芒 -->
          <circle cx="48" cy="46" r="34" fill="url(#nyeMedalGold_${seq})" stroke="#fff7d6" stroke-width="2"/>
          <circle cx="48" cy="46" r="27" fill="url(#nyeMedalCore_${seq})" stroke="#ffd166" stroke-width="1.6" stroke-dasharray="4 3"/>
          <text x="48" y="48" text-anchor="middle" dominant-baseline="central" font-size="${fontSize}" font-weight="900" fill="#fff3c4" font-family="system-ui, sans-serif">${escapeHTML(textStr)}</text>
        </svg>
      </div>`;
  }

  function getZeroMedalHTML() {
    const seq = ++medalSeq;
    return `
      <div class="history-medal-badge history-medal-zero" aria-label="當日獲得 0 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <linearGradient id="nyeZeroBg_${seq}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#1e2952"/>
              <stop offset="100%" stop-color="#0c122c"/>
            </linearGradient>
          </defs>
          <circle cx="48" cy="48" r="31" fill="url(#nyeZeroBg_${seq})" stroke="rgba(255, 209, 102, 0.45)" stroke-width="2" stroke-dasharray="5 4"/>
          <path d="M54 34 A14 14 0 1 0 62 58 A11 11 0 1 1 54 34 Z" fill="#ffd166" opacity="0.85"/>
          <circle cx="34" cy="34" r="1.8" fill="#fff3c4"/>
          <circle cx="62" cy="36" r="1.4" fill="#38bdf8"/>
        </svg>
      </div>`;
  }

  function getCornerFlashSVG(idx = 0) {
    const gid = `nyeFlash_${idx}_${++flashSeq}`;
    return `
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <defs>
          <radialGradient id="${gid}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="45%" stop-color="#ffd166"/>
            <stop offset="100%" stop-color="#ff4d8d" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="30" cy="30" r="24" fill="url(#${gid})"/>
        <path d="M30 4 L33 27 L56 30 L33 33 L30 56 L27 33 L4 30 L27 27 Z" fill="#fff7d6"/>
      </svg>`;
  }

  /* ==================== 5. 匯出 Canvas 背景與畫框 ==================== */
  async function drawExportBackground(ctx, width, height) {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, "#040714");
    bgGrad.addColorStop(0.58, "#0b1330");
    bgGrad.addColorStop(1, "#1b224f");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 繁星
    for (let i = 0; i < 90; i++) {
      const sx = ((i * 137.5) % 100) * 0.01 * width;
      const sy = ((i * 73.1) % 68) * 0.01 * height;
      const sr = (i % 4 === 0 ? 2.2 : 1.2) * (width / 720);
      ctx.fillStyle = i % 3 === 0 ? "rgba(255, 243, 196, 0.85)" : "rgba(226, 232, 240, 0.7)";
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 遠方煙火點綴
    const bursts = [
      { x: width * 0.2, y: height * 0.16, r: width * 0.075, color: "#ffd166" },
      { x: width * 0.82, y: height * 0.14, r: width * 0.085, color: "#ff4d8d" }
    ];
    bursts.forEach((b) => {
      ctx.save();
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = Math.max(1.5, width * 0.0025);
      for (let a = 0; a < 12; a++) {
        const rad = (Math.PI * 2 * a) / 12;
        ctx.beginPath();
        ctx.moveTo(b.x + Math.cos(rad) * b.r * 0.25, b.y + Math.sin(rad) * b.r * 0.25);
        ctx.lineTo(b.x + Math.cos(rad) * b.r, b.y + Math.sin(rad) * b.r);
        ctx.stroke();
      }
      ctx.restore();
    });

    // 底部城市剪影
    const cityH = Math.min(height * 0.2, 220);
    const baseY = height;
    ctx.fillStyle = "#060919";
    const blocks = [
      [0, 0.08, 0.45], [0.08, 0.07, 0.62], [0.15, 0.09, 0.5], [0.24, 0.08, 0.74],
      [0.32, 0.09, 0.55], [0.41, 0.07, 0.68], [0.48, 0.05, 0.98], [0.53, 0.08, 0.6],
      [0.61, 0.1, 0.52], [0.71, 0.08, 0.72], [0.79, 0.11, 0.58], [0.9, 0.1, 0.48]
    ];
    blocks.forEach(([rx, rw, rh]) => {
      ctx.fillRect(rx * width, baseY - rh * cityH, rw * width + 1, rh * cityH);
    });
  }

  async function drawExportFrame(ctx, rect, helpers) {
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
    const imgs = await Promise.all(prepared.map((p) => helpers.svgElementToImage(p.el, p.dw * scale, p.dh * scale, scale)));
    prepared.forEach((p, idx) => {
      if (imgs[idx]) ctx.drawImage(imgs[idx], p.dx, p.dy, p.dw, p.dh);
    });
  }

  /* ==================== 6. Runtime 初始化與生命週期守護 ==================== */
  function initRuntime() {
    if (runtimeInitialized) return;
    runtimeInitialized = true;

    const boot = () => {
      ensureThemeStyle();
      mountBackdrop();
      injectSettingsIcon();
      mountCountdownUI();

      // 監聽主題切換與主畫面狀態；離開主題時立即中止煙火並還原任務（跨日實時煙火不受 midnight-lock 中斷）
      themeObserver = new MutationObserver(() => {
        if (!isThemeActive() || (!isRealCountdownMode && document.body.classList.contains("midnight-lock"))) {
          if (isShowRunning) stopNewYearShow(true);
        } else {
          injectSettingsIcon();
          syncCountdownButtonOffset();
          checkRealNewYearClock();
        }
      });
      themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      themeObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });

      // 監聽提早裱框按鈕可見度，避免與左下角倒數按鈕重疊
      const earlyBtn = document.getElementById("btn-early-frame");
      if (earlyBtn) {
        earlyBtnObserver = new MutationObserver(syncCountdownButtonOffset);
        earlyBtnObserver.observe(earlyBtn, { attributes: true, attributeFilter: ["style", "class"] });
      }
      window.addEventListener("resize", syncCountdownButtonOffset, { passive: true });
      window.addEventListener("focus", checkRealNewYearClock, { passive: true });
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) checkRealNewYearClock();
      });

      if (realClockInterval) clearInterval(realClockInterval);
      realClockInterval = setInterval(checkRealNewYearClock, 250);
      checkRealNewYearClock();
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
