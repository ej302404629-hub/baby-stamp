(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  const THEME_ID = "christmas";
  let frameSeq = 0;
  let medalSeq = 0;
  let flashSeq = 0;
  let runtimeInitialized = false;

  // 動畫與執行期狀態
  let rafId = null;
  let lastTs = 0;
  let backdropEl = null;
  let snowCanvas = null;
  let snowCtx = null;
  let snowflakes = [];
  let auroraCanvas = null;
  let auroraCtx = null;
  let auroraTime = 0;
  let santaStageEl = null;
  let sleighEl = null;
  let sleighSantaEl = null;
  let santaActorEl = null;
  let elvesLayerEl = null;
  let santaGiftsLayer = null;
  let settingsObserver = null;

  const santaState = {
    phase: "fly-in", // "fly-in" | "jump-off" | "walk-toss" | "return-sleigh" | "jump-on" | "fly-out" | "offscreen-wait"
    phaseTime: 0,
    sleighX: -200,
    sleighY: 165,
    sleighRot: 8,
    landX: 160,
    x: 160,
    y: 0,
    dir: 1,
    speed: 52,
    tossCooldown: 0,
    gifts: [],
    elves: []
  };

  function isThemeActive() {
    return document.documentElement.getAttribute("data-theme") === THEME_ID;
  }

  function isReducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function escapeHTML(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* =========================================================
     注入主題動態樣式與深色對比修正
     ========================================================= */
  function ensureThemeStyle() {
    let style = document.getElementById("christmas-anim-style");
    if (!style) {
      style = document.createElement("style");
      style.id = "christmas-anim-style";
      document.head.appendChild(style);
    }
    style.textContent = `
      /* 固定背景雪景層 */
      #xmas-backdrop {
        position: fixed;
        inset: 0;
        z-index: -1;
        pointer-events: none;
        overflow: hidden;
        display: none;
      }
      html[data-theme="christmas"] body.main-page-active #xmas-backdrop {
        display: block;
      }
      #xmas-aurora-canvas {
        position: absolute;
        top: 42%;
        left: 0;
        width: 100%;
        height: 52%;
        display: block;
        pointer-events: none;
        z-index: 0;
        mix-blend-mode: screen;
        filter: blur(1.4px);
        -webkit-mask-image: linear-gradient(180deg, transparent 0%, #000 18%, #000 84%, transparent 100%);
        mask-image: linear-gradient(180deg, transparent 0%, #000 18%, #000 84%, transparent 100%);
      }
      #xmas-snow-canvas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        display: block;
        z-index: 1;
      }
      .xmas-bottom-scene {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        width: 100%;
        height: 110px;
        pointer-events: none;
      }
      .xmas-corner-decor {
        position: absolute;
        left: 4px;
        bottom: 2px;
        width: 158px;
        height: 120px;
        pointer-events: none;
        filter: drop-shadow(0 3px 6px rgba(8, 20, 36, 0.32));
      }
      .xmas-twinkle {
        animation: xmasTwinkle 2.4s ease-in-out infinite alternate;
      }
      .xmas-twinkle-delay {
        animation: xmasTwinkle 2.8s ease-in-out 1.1s infinite alternate;
      }
      @keyframes xmasTwinkle {
        0% { opacity: 0.45; }
        100% { opacity: 1; }
      }

      /* 迷你聖誕老人、麋鹿雪橇與禮物散落層 */
      #xmas-santa-stage {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        height: 260px;
        z-index: 12;
        pointer-events: none;
        overflow: hidden;
        display: none;
      }
      html[data-theme="christmas"] body.main-page-active #xmas-santa-stage {
        display: block;
      }
      #xmas-sleigh-rig {
        position: absolute;
        bottom: 4px;
        left: 0;
        width: 176px;
        height: 68px;
        will-change: transform;
        transform-origin: center bottom;
      }
      #xmas-sleigh-rig.is-flying .reindeer-row-front {
        animation: xmasReindeerGallop 0.34s ease-in-out infinite alternate;
      }
      #xmas-sleigh-rig.is-flying .reindeer-row-back {
        animation: xmasReindeerGallop 0.34s ease-in-out 0.17s infinite alternate;
      }
      @keyframes xmasReindeerGallop {
        0% { transform: translateY(0px) rotate(-3deg); }
        100% { transform: translateY(-4px) rotate(3deg); }
      }
      .xmas-actor-hidden {
        opacity: 0 !important;
        visibility: hidden !important;
      }
      #xmas-santa-actor {
        position: absolute;
        bottom: 4px;
        left: 0;
        width: 50px;
        height: 54px;
        will-change: transform;
        transform-origin: center bottom;
      }
      .xmas-elf-actor {
        position: absolute;
        bottom: 4px;
        left: 0;
        width: 32px;
        height: 38px;
        will-change: transform;
        transform-origin: center bottom;
      }
      .xmas-elf-actor.is-dancing .elf-body-wrap {
        transform-origin: 18px 36px;
        animation: xmasElfDanceBody 0.68s ease-in-out infinite;
      }
      .xmas-elf-actor.is-dancing .elf-leg-l {
        transform-origin: 14px 31px;
        animation: xmasElfDanceLegL 0.68s ease-in-out infinite;
      }
      .xmas-elf-actor.is-dancing .elf-leg-r {
        transform-origin: 22px 31px;
        animation: xmasElfDanceLegR 0.68s ease-in-out infinite;
      }
      .xmas-elf-actor.is-dancing .elf-arm-l {
        transform-origin: 12px 23px;
        animation: xmasElfDanceArmL 0.68s ease-in-out infinite;
      }
      .xmas-elf-actor.is-dancing .elf-arm-r {
        transform-origin: 24px 23px;
        animation: xmasElfDanceArmR 0.68s ease-in-out infinite;
      }
      .xmas-elf-actor.is-chasing .elf-body-wrap {
        transform-origin: 18px 36px;
        animation: xmasElfChaseHop 0.28s ease-in-out infinite alternate;
      }
      .xmas-elf-actor.is-chasing .elf-leg-l {
        transform-origin: 14px 31px;
        animation: xmasElfRunLegL 0.22s ease-in-out infinite alternate;
      }
      .xmas-elf-actor.is-chasing .elf-leg-r {
        transform-origin: 22px 31px;
        animation: xmasElfRunLegR 0.22s ease-in-out infinite alternate;
      }
      .xmas-elf-actor.is-chasing .elf-arm-l {
        transform-origin: 12px 23px;
        animation: xmasElfWaveL 0.18s ease-in-out infinite alternate;
      }
      .xmas-elf-actor.is-chasing .elf-arm-r {
        transform-origin: 24px 23px;
        animation: xmasElfWaveR 0.18s ease-in-out infinite alternate;
      }
      @keyframes xmasElfDanceBody {
        0% { transform: translateY(0px) rotate(-10deg); }
        25% { transform: translateY(-6px) rotate(0deg); }
        50% { transform: translateY(0px) rotate(10deg); }
        75% { transform: translateY(-6px) rotate(0deg); }
        100% { transform: translateY(0px) rotate(-10deg); }
      }
      @keyframes xmasElfDanceLegL {
        0%, 100% { transform: rotate(-16deg) translateY(-2px); }
        50% { transform: rotate(10deg) translateY(0px); }
      }
      @keyframes xmasElfDanceLegR {
        0%, 100% { transform: rotate(10deg) translateY(0px); }
        50% { transform: rotate(-16deg) translateY(-2px); }
      }
      @keyframes xmasElfDanceArmL {
        0%, 100% { transform: rotate(22deg); }
        50% { transform: rotate(-16deg); }
      }
      @keyframes xmasElfDanceArmR {
        0%, 100% { transform: rotate(-16deg); }
        50% { transform: rotate(22deg); }
      }
      @keyframes xmasElfChaseHop {
        0% { transform: translateY(0px) rotate(6deg); }
        100% { transform: translateY(-7px) rotate(13deg); }
      }
      @keyframes xmasElfRunLegL {
        0% { transform: rotate(-28deg); }
        100% { transform: rotate(28deg); }
      }
      @keyframes xmasElfRunLegR {
        0% { transform: rotate(28deg); }
        100% { transform: rotate(-28deg); }
      }
      @keyframes xmasElfWaveL {
        0% { transform: rotate(62deg); }
        100% { transform: rotate(118deg); }
      }
      @keyframes xmasElfWaveR {
        0% { transform: rotate(-118deg); }
        100% { transform: rotate(-62deg); }
      }
      #xmas-santa-actor.is-running .santa-body-wrap {
        animation: xmasSantaHop 0.36s ease-in-out infinite alternate;
      }
      #xmas-santa-actor.is-running .santa-leg-l {
        transform-origin: 21px 43px;
        animation: xmasLegSwingA 0.36s ease-in-out infinite alternate;
      }
      #xmas-santa-actor.is-running .santa-leg-r {
        transform-origin: 29px 43px;
        animation: xmasLegSwingB 0.36s ease-in-out infinite alternate;
      }
      #xmas-santa-actor.is-tossing .santa-arm-toss {
        transform-origin: 31px 29px;
        animation: xmasArmToss 0.34s ease-in-out infinite alternate;
      }
      #xmas-santa-actor.is-tossing .santa-sack {
        transform-origin: 15px 33px;
        animation: xmasSackBounce 0.34s ease-in-out infinite alternate;
      }
      @keyframes xmasSantaHop {
        0% { transform: translateY(0px) rotate(-2deg); }
        100% { transform: translateY(-3px) rotate(2deg); }
      }
      @keyframes xmasLegSwingA {
        0% { transform: rotate(-18deg); }
        100% { transform: rotate(18deg); }
      }
      @keyframes xmasLegSwingB {
        0% { transform: rotate(18deg); }
        100% { transform: rotate(-18deg); }
      }
      @keyframes xmasArmToss {
        0% { transform: rotate(15deg); }
        100% { transform: rotate(-42deg); }
      }
      @keyframes xmasSackBounce {
        0% { transform: scale(1, 1); }
        100% { transform: scale(1.06, 0.94); }
      }

      .xmas-gift-item {
        position: absolute;
        left: 0;
        top: 0;
        width: 18px;
        height: 18px;
        will-change: transform, opacity;
      }

      /* 設定按鈕：花圈＋鈴鐺 */
      html[data-theme="christmas"] #btn-open-settings > svg:not(.xmas-wreath-icon),
      html[data-theme="christmas"] .inline-gear-icon > svg:not(.xmas-wreath-icon) {
        display: none !important;
      }
      html[data-theme="christmas"] .xmas-wreath-icon {
        width: 46px;
        height: 46px;
        display: block;
        filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.4));
        transition: transform 0.22s ease;
      }
      html[data-theme="christmas"] .inline-gear-icon .xmas-wreath-icon {
        width: 22px;
        height: 22px;
      }
      html[data-theme="christmas"] #btn-open-settings:hover .xmas-wreath-icon {
        transform: scale(1.07);
      }
      html[data-theme="christmas"] .xmas-wreath-bell {
        transform-origin: 50px 36px;
        animation: xmasBellSwing 3.4s ease-in-out infinite;
      }
      html[data-theme="christmas"] #btn-open-settings:hover .xmas-wreath-bell {
        animation-duration: 0.75s;
      }
      @keyframes xmasBellSwing {
        0%, 100% { transform: rotate(0deg); }
        20% { transform: rotate(9deg); }
        40% { transform: rotate(-8deg); }
        60% { transform: rotate(5deg); }
        80% { transform: rotate(-3deg); }
      }

      /* 畫框串燈閃爍（僅歷史頁面，匯出停用） */
      html[data-theme="christmas"] .history-frame-box:not(.achievement-export-frame) .xmas-frame-bulb-a {
        animation: xmasTwinkle 1.8s ease-in-out infinite alternate;
      }
      html[data-theme="christmas"] .history-frame-box:not(.achievement-export-frame) .xmas-frame-bulb-b {
        animation: xmasTwinkle 2.1s ease-in-out 0.9s infinite alternate;
      }

      /* 寶貝進場歡迎動畫（非阻擋） */
      .xmas-welcome-stage {
        position: fixed;
        inset: 0;
        pointer-events: none;
        display: flex;
        align-items: flex-start;
        justify-content: center;
        padding-top: 96px;
      }
      .xmas-welcome-banner {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        padding: 10px 20px;
        border-radius: 999px;
        background: linear-gradient(135deg, rgba(200, 30, 43, 0.94) 0%, rgba(143, 18, 29, 0.94) 100%);
        border: 2px solid #f3c653;
        color: #fffdf5;
        font-weight: 800;
        font-size: 16px;
        box-shadow: 0 10px 26px rgba(6, 15, 28, 0.42);
        animation: xmasWelcomePop 1.85s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }
      @keyframes xmasWelcomePop {
        0% { opacity: 0; transform: translateY(-18px) scale(0.86); }
        18% { opacity: 1; transform: translateY(0) scale(1.03); }
        30% { opacity: 1; transform: translateY(0) scale(1); }
        82% { opacity: 1; transform: translateY(0) scale(1); }
        100% { opacity: 0; transform: translateY(-10px) scale(0.96); }
      }

      /* 簡易目標模式與成就篩選深色對比 */
      html[data-theme="christmas"] .simple-mode-bar {
        background: rgba(15, 35, 58, 0.84);
        border: 1.5px solid rgba(243, 198, 83, 0.5);
        color: #fffdf7;
      }
      html[data-theme="christmas"] .simple-mode-title {
        color: #ffe394;
      }
      html[data-theme="christmas"] .simple-goal-card {
        background: linear-gradient(135deg, #fffdf8 0%, #f3f9f5 100%);
        border: 2px solid #e2b44b;
        color: #243242;
      }
      html[data-theme="christmas"] .simple-stamp-box {
        background: #ffffff;
        border: 2px dashed rgba(200, 30, 43, 0.42);
      }
      html[data-theme="christmas"] .simple-stamp-box.is-next {
        border-color: #c81e2b;
        box-shadow: 0 0 0 3px rgba(243, 198, 83, 0.45);
      }
      html[data-theme="christmas"] .mode-switch-arrow {
        background: linear-gradient(135deg, #1f633f 0%, #14442b 100%);
        color: #fff9e6;
        border: 1.5px solid #f3c653;
      }
      html[data-theme="christmas"] .ach-filter-bar,
      html[data-theme="christmas"] .ach-filter-btn {
        color: #eef5ff;
      }
      html[data-theme="christmas"] .ach-filter-btn {
        background: rgba(16, 39, 64, 0.78);
        border: 1px solid rgba(243, 198, 83, 0.45);
      }
      html[data-theme="christmas"] .ach-filter-btn.active {
        background: linear-gradient(135deg, #c81e2b 0%, #9b1521 100%);
        color: #fffdf7;
        border-color: #f3c653;
      }

      /* 減少動態偏好 */
      @media (prefers-reduced-motion: reduce) {
        .xmas-twinkle,
        .xmas-twinkle-delay,
        .xmas-wreath-bell,
        .xmas-frame-bulb-a,
        .xmas-frame-bulb-b,
        #xmas-santa-actor .santa-body-wrap,
        #xmas-santa-actor .santa-leg-l,
        #xmas-santa-actor .santa-leg-r,
        #xmas-santa-actor .santa-arm-toss,
        #xmas-santa-actor .santa-sack,
        #xmas-sleigh-rig .reindeer-row-front,
        #xmas-sleigh-rig .reindeer-row-back,
        .xmas-elf-actor .elf-body-wrap,
        .xmas-elf-actor .elf-leg-l,
        .xmas-elf-actor .elf-leg-r,
        .xmas-elf-actor .elf-arm-l,
        .xmas-elf-actor .elf-arm-r {
          animation: none !important;
        }
      }
    `;
  }

  /* =========================================================
     設定按鈕：聖誕花圈＋中央垂掛金鈴鐺 SVG（呼應參考圖）
     ========================================================= */
  function createWreathBellSVG() {
    const ns = "http://www.w3.org/2000/svg";
    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <svg class="xmas-wreath-icon" viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <radialGradient id="xmas_wb_bauble" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#ff7a82"/>
            <stop offset="45%" stop-color="#cc1622"/>
            <stop offset="100%" stop-color="#780711"/>
          </radialGradient>
          <linearGradient id="xmas_wb_bell" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fff4b8"/>
            <stop offset="45%" stop-color="#f3be3b"/>
            <stop offset="100%" stop-color="#b5770e"/>
          </linearGradient>
          <radialGradient id="xmas_wb_glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#fff9c4" stop-opacity="1"/>
            <stop offset="55%" stop-color="#ffd54f" stop-opacity="0.7"/>
            <stop offset="100%" stop-color="#ffd54f" stop-opacity="0"/>
          </radialGradient>
        </defs>

        <!-- 花圈底環（深松綠與亮松針層次） -->
        <circle cx="50" cy="50" r="34" fill="none" stroke="#0f3d23" stroke-width="19"/>
        <circle cx="50" cy="50" r="34" fill="none" stroke="#1b5e35" stroke-width="14" stroke-dasharray="9 4"/>
        <circle cx="50" cy="50" r="35" fill="none" stroke="#2d7a46" stroke-width="8" stroke-dasharray="6 7" stroke-dashoffset="3"/>

        <!-- 外圍放射松針感 -->
        <g stroke="#246e3c" stroke-width="2.4" stroke-linecap="round">
          <line x1="50" y1="6" x2="50" y2="14"/>
          <line x1="69" y1="11" x2="65" y2="18"/>
          <line x1="84" y1="24" x2="77" y2="29"/>
          <line x1="92" y1="42" x2="84" y2="44"/>
          <line x1="91" y1="62" x2="83" y2="59"/>
          <line x1="81" y1="79" x2="75" y2="73"/>
          <line x1="65" y1="90" x2="62" y2="82"/>
          <line x1="45" y1="93" x2="46" y2="85"/>
          <line x1="26" y1="86" x2="31" y2="79"/>
          <line x1="13" y1="72" x2="20" y2="68"/>
          <line x1="7" y1="53" x2="15" y2="52"/>
          <line x1="11" y1="33" x2="19" y2="36"/>
          <line x1="23" y1="17" x2="29" y2="23"/>
          <line x1="37" y1="8" x2="40" y2="16"/>
        </g>

        <!-- 亮綠尤加利葉點綴 -->
        <g fill="#57b847" stroke="#256327" stroke-width="0.8">
          <ellipse cx="32" cy="24" rx="5.5" ry="3.2" transform="rotate(-35 32 24)"/>
          <ellipse cx="70" cy="28" rx="5.5" ry="3.2" transform="rotate(35 70 28)"/>
          <ellipse cx="22" cy="64" rx="5.2" ry="3" transform="rotate(55 22 64)"/>
          <ellipse cx="76" cy="68" rx="5.2" ry="3" transform="rotate(-48 76 68)"/>
        </g>

        <!-- 霜白松果 -->
        <g>
          <ellipse cx="22" cy="49" rx="5.5" ry="7" fill="#5b3a24" transform="rotate(-18 22 49)"/>
          <path d="M19 46 L25 46 M18 49 L26 49 M19 52 L25 52" stroke="#e9e2d8" stroke-width="1.2" stroke-linecap="round"/>
          <ellipse cx="77" cy="39" rx="5" ry="6.5" fill="#5b3a24" transform="rotate(28 77 39)"/>
          <path d="M74 37 L80 37 M74 40 L80 40 M75 43 L79 43" stroke="#e9e2d8" stroke-width="1.2" stroke-linecap="round"/>
          <ellipse cx="55" cy="83" rx="6" ry="5" fill="#5b3a24" transform="rotate(-10 55 83)"/>
          <path d="M51 82 L59 82 M52 85 L58 85" stroke="#e9e2d8" stroke-width="1.2" stroke-linecap="round"/>
        </g>

        <!-- 亮面紅球飾品 -->
        <circle cx="58" cy="17" r="5.4" fill="url(#xmas_wb_bauble)"/>
        <circle cx="17" cy="39" r="5.2" fill="url(#xmas_wb_bauble)"/>
        <circle cx="82" cy="52" r="5.2" fill="url(#xmas_wb_bauble)"/>
        <circle cx="66" cy="75" r="5.2" fill="url(#xmas_wb_bauble)"/>
        <circle cx="37" cy="82" r="4.8" fill="url(#xmas_wb_bauble)"/>

        <!-- 紅果串 -->
        <g fill="#e5242f">
          <circle cx="37" cy="17" r="2.5"/><circle cx="41" cy="15" r="2.3"/><circle cx="39" cy="20" r="2.3"/>
          <circle cx="80" cy="24" r="2.4"/><circle cx="84" cy="26" r="2.2"/><circle cx="81" cy="28" r="2.2"/>
          <circle cx="30" cy="43" r="2.4"/><circle cx="33" cy="46" r="2.2"/><circle cx="28" cy="47" r="2.2"/>
          <circle cx="47" cy="76" r="2.4"/><circle cx="51" cy="74" r="2.2"/><circle cx="49" cy="79" r="2.2"/>
        </g>

        <!-- 暖黃小燈泡光點 -->
        <g class="xmas-twinkle">
          <circle cx="48" cy="13" r="4.2" fill="url(#xmas_wb_glow)"/>
          <circle cx="72" cy="21" r="4.2" fill="url(#xmas_wb_glow)"/>
          <circle cx="84" cy="64" r="4.2" fill="url(#xmas_wb_glow)"/>
          <circle cx="27" cy="75" r="4.2" fill="url(#xmas_wb_glow)"/>
          <circle cx="15" cy="56" r="4.2" fill="url(#xmas_wb_glow)"/>
          <circle cx="24" cy="27" r="4.2" fill="url(#xmas_wb_glow)"/>
        </g>

        <!-- 中央垂掛的金色鈴鐺與紅緞帶 -->
        <g class="xmas-wreath-bell">
          <!-- 掛繩 -->
          <line x1="50" y1="24" x2="50" y2="39" stroke="#d91e2b" stroke-width="2.4" stroke-linecap="round"/>
          <!-- 小紅蝴蝶結 -->
          <path d="M50 38 C45 34, 41 36, 43 40 C45 42, 48 40, 50 39 Z" fill="#dc1e2c"/>
          <path d="M50 38 C55 34, 59 36, 57 40 C55 42, 52 40, 50 39 Z" fill="#dc1e2c"/>
          <circle cx="50" cy="39" r="2.3" fill="#ff5a65"/>
          <!-- 鈴鐺本體 -->
          <path d="M50 40 C42 40, 39 46, 38 54 C37.5 58, 35.5 60, 34 61.5 L66 61.5 C64.5 60, 62.5 58, 62 54 C61 46, 58 40, 50 40 Z" fill="url(#xmas_wb_bell)" stroke="#8e5a07" stroke-width="1.4" stroke-linejoin="round"/>
          <!-- 鈴鐺高光 -->
          <path d="M44 45 C42.5 49, 42 53, 41.5 57" fill="none" stroke="#fffbe0" stroke-width="2" stroke-linecap="round" opacity="0.8"/>
          <!-- 鈴鐺底緣與鈴舌 -->
          <ellipse cx="50" cy="61.5" rx="15.5" ry="3.2" fill="#c98916" stroke="#8e5a07" stroke-width="1.1"/>
          <circle cx="50" cy="64.5" r="3.4" fill="#ffe17d" stroke="#8e5a07" stroke-width="1.1"/>
        </g>
      </svg>
    `;
    return wrap.firstElementChild || document.createElementNS(ns, "svg");
  }

  function injectSettingsWreath() {
    if (!isThemeActive()) return;
    const targets = [
      document.getElementById("btn-open-settings"),
      ...document.querySelectorAll(".inline-gear-icon")
    ].filter(Boolean);

    targets.forEach((btn) => {
      if (!btn.querySelector(".xmas-wreath-icon")) {
        btn.appendChild(createWreathBellSVG());
      }
    });
  }
  function removeSettingsWreath() {
    document.querySelectorAll(".xmas-wreath-icon").forEach((el) => el.remove());
  }

  /* =========================================================
     底部雪景背景（雪坡、聖誕樹、雪人）與飄雪 Canvas
     ========================================================= */
  function buildBackdropDOM() {
    if (backdropEl) return;
    backdropEl = document.createElement("div");
    backdropEl.id = "xmas-backdrop";
    backdropEl.setAttribute("aria-hidden", "true");
    backdropEl.innerHTML = `
      <canvas id="xmas-aurora-canvas"></canvas>
      <canvas id="xmas-snow-canvas"></canvas>
      <svg class="xmas-bottom-scene" viewBox="0 0 1200 110" preserveAspectRatio="none">
        <defs>
          <linearGradient id="xmas_bg_hill1" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#d7e9fb"/>
            <stop offset="100%" stop-color="#b6d2ee"/>
          </linearGradient>
          <linearGradient id="xmas_bg_hill2" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="100%" stop-color="#e3f0fc"/>
          </linearGradient>
        </defs>
        <path d="M0 64 Q280 28 580 58 T1200 48 L1200 110 L0 110 Z" fill="url(#xmas_bg_hill1)" opacity="0.92"/>
        <path d="M0 84 Q340 62 680 82 T1200 76 L1200 110 L0 110 Z" fill="url(#xmas_bg_hill2)"/>
      </svg>
    `;
    document.body.appendChild(backdropEl);
    auroraCanvas = backdropEl.querySelector("#xmas-aurora-canvas");
    auroraCtx = auroraCanvas ? auroraCanvas.getContext("2d") : null;
    snowCanvas = backdropEl.querySelector("#xmas-snow-canvas");
    snowCtx = snowCanvas ? snowCanvas.getContext("2d") : null;
    resizeSnowCanvas();
  }

  function resizeSnowCanvas() {
    if (!snowCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth || 390;
    const h = window.innerHeight || 844;
    snowCanvas.width = Math.floor(w * dpr);
    snowCanvas.height = Math.floor(h * dpr);
    if (snowCtx) snowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (auroraCanvas) {
      auroraCanvas.width = Math.max(220, Math.min(360, Math.round(w * 0.65)));
      auroraCanvas.height = Math.max(180, Math.min(280, Math.round(h * 0.34)));
      drawAurora(0);
    }

    const targetCount = Math.max(36, Math.min(85, Math.floor(w / 14)));
    if (snowflakes.length !== targetCount) {
      snowflakes = Array.from({ length: targetCount }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.3 + Math.random() * 2.8,
        vy: 18 + Math.random() * 34,
        vx: -8 + Math.random() * 16,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.45 + Math.random() * 0.5
      }));
    }
  }
  function drawAurora(dt) {
    if (!auroraCtx || !auroraCanvas) return;
    auroraTime += dt;
    const aw = auroraCanvas.width;
    const ah = auroraCanvas.height;
    const t = auroraTime;

    auroraCtx.globalCompositeOperation = "source-over";
    auroraCtx.clearRect(0, 0, aw, ah);
    auroraCtx.globalCompositeOperation = "lighter";

    // 三條不規則帶狀極光光幕（左彎、中紫綠主柱、右上揚帶）
    const curtains = [
      {
        uStart: -0.04,
        uEnd: 0.72,
        steps: 78,
        speed: 0.48,
        baseFn: (u) =>
          ah * (0.62 + 0.24 * Math.sin(u * Math.PI * 1.15)) +
          Math.sin(u * 7.5 + t * 0.55) * ah * 0.055 +
          Math.sin(u * 15.0 - t * 0.85) * ah * 0.022,
        heightScale: 0.58,
        alpha: 0.34,
        cBot: [72, 255, 165],
        cMid: [28, 224, 185],
        cTop: [132, 74, 224]
      },
      {
        uStart: 0.20,
        uEnd: 0.78,
        steps: 64,
        speed: 0.62,
        baseFn: (u) =>
          ah * (0.76 - 0.10 * Math.cos((u - 0.48) * Math.PI * 2)) +
          Math.sin(u * 10.5 - t * 0.72) * ah * 0.048 +
          Math.cos(u * 19.0 + t * 0.95) * ah * 0.02,
        heightScale: 0.64,
        alpha: 0.28,
        cBot: [95, 255, 152],
        cMid: [158, 72, 218],
        cTop: [188, 62, 178]
      },
      {
        uStart: 0.46,
        uEnd: 1.06,
        steps: 68,
        speed: 0.52,
        baseFn: (u) =>
          ah * (0.78 - 0.30 * Math.pow(Math.max(0, (u - 0.46) / 0.6), 1.15)) +
          Math.sin(u * 8.4 + t * 0.64) * ah * 0.05 +
          Math.sin(u * 16.8 - t * 0.9) * ah * 0.02,
        heightScale: 0.54,
        alpha: 0.32,
        cBot: [64, 255, 172],
        cMid: [34, 214, 198],
        cTop: [82, 132, 235]
      }
    ];

    curtains.forEach((c, idx) => {
      const span = c.uEnd - c.uStart;
      const colW = (aw * span) / c.steps;
      for (let i = 0; i <= c.steps; i++) {
        const localU = i / c.steps;
        const u = c.uStart + localU * span;
        const x = u * aw;
        const baseY = c.baseFn(u);

        // 邊緣柔化 + 多重波紋做出不規則垂直光絲刷散感
        const edgeFade = Math.sin(localU * Math.PI);
        const w1 = 0.5 + 0.5 * Math.sin(u * 24 + t * c.speed * 1.4 + idx * 2.1);
        const w2 = 0.5 + 0.5 * Math.sin(u * 53 - t * c.speed * 2.1 + idx * 1.3);
        const w3 = 0.5 + 0.5 * Math.sin(u * 91 + t * c.speed * 0.9);
        const rayStrength = Math.pow(0.28 + 0.44 * w1 + 0.28 * w2, 1.35) * (0.72 + 0.28 * w3);

        const rayH = ah * c.heightScale * (0.42 + 0.72 * w1 * (0.65 + 0.35 * w2)) * (0.55 + 0.45 * edgeFade);
        const tiltX = (u - 0.48) * rayH * 0.22;
        const alpha = c.alpha * edgeFade * rayStrength;
        if (alpha < 0.012 || rayH < 8) continue;

        const topX = x + tiltX;
        const topY = baseY - rayH;
        const grad = auroraCtx.createLinearGradient(x, baseY + 6, topX, topY);
        grad.addColorStop(0, `rgba(${c.cBot[0]}, ${c.cBot[1]}, ${c.cBot[2]}, 0)`);
        grad.addColorStop(0.10, `rgba(${c.cBot[0]}, ${c.cBot[1]}, ${c.cBot[2]}, ${(alpha * 1.15).toFixed(3)})`);
        grad.addColorStop(0.36, `rgba(${c.cMid[0]}, ${c.cMid[1]}, ${c.cMid[2]}, ${(alpha * 0.78).toFixed(3)})`);
        grad.addColorStop(0.70, `rgba(${c.cTop[0]}, ${c.cTop[1]}, ${c.cTop[2]}, ${(alpha * 0.42).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${c.cTop[0]}, ${c.cTop[1]}, ${c.cTop[2]}, 0)`);

        auroraCtx.strokeStyle = grad;
        auroraCtx.lineWidth = Math.max(2.2, colW * (1.35 + 0.85 * w2));
        auroraCtx.lineCap = "round";
        auroraCtx.beginPath();
        auroraCtx.moveTo(x, baseY + 5);
        auroraCtx.lineTo(topX, topY);
        auroraCtx.stroke();
      }
    });
  }

  /* =========================================================
     迷你 SVG 聖誕老人與撒禮物動畫
     ========================================================= */
  function buildSantaDOM() {
    if (santaStageEl) return;
    santaStageEl = document.createElement("div");
    santaStageEl.id = "xmas-santa-stage";
    santaStageEl.setAttribute("aria-hidden", "true");
    santaStageEl.innerHTML = `
      <!-- 左下角聖誕樹＋右側小雪人（永遠清晰顯示不裁切） -->
      <svg class="xmas-corner-decor" viewBox="0 0 165 125" aria-hidden="true">
        <!-- 聖誕樹 -->
        <g transform="translate(8, 12)">
          <rect x="32" y="88" width="14" height="20" rx="2.5" fill="#633a1e"/>
          <polygon points="39,10 11,48 67,48" fill="#1e6b40"/>
          <polygon points="39,30 5,70 73,70" fill="#175934"/>
          <polygon points="39,50 -1,92 79,92" fill="#114628"/>
          <!-- 樹枝積雪與金色燈串 -->
          <path d="M22 44 Q39 51 56 44" fill="none" stroke="#f3c653" stroke-width="1.8" stroke-linecap="round"/>
          <path d="M14 66 Q39 75 64 66" fill="none" stroke="#f3c653" stroke-width="1.8" stroke-linecap="round"/>
          <path d="M8 88 Q39 97 70 88" fill="none" stroke="#f3c653" stroke-width="1.8" stroke-linecap="round"/>
          <!-- 樹頂星星 -->
          <polygon points="39,0 42,7 50,7 44,12 46,19 39,15 32,19 34,12 28,7 36,7" fill="#ffe066"/>
          <!-- 聖誕彩球 -->
          <circle cx="30" cy="39" r="3.4" fill="#ef4444" class="xmas-twinkle"/>
          <circle cx="49" cy="43" r="3.2" fill="#ffd85e" class="xmas-twinkle-delay"/>
          <circle cx="24" cy="61" r="3.4" fill="#60a5fa" class="xmas-twinkle-delay"/>
          <circle cx="44" cy="64" r="3.5" fill="#ef4444" class="xmas-twinkle"/>
          <circle cx="56" cy="82" r="3.4" fill="#ffd85e" class="xmas-twinkle"/>
          <circle cx="22" cy="83" r="3.4" fill="#ef4444" class="xmas-twinkle-delay"/>
          <circle cx="39" cy="86" r="3.2" fill="#60a5fa" class="xmas-twinkle"/>
        </g>

        <!-- 樹右邊的小雪人 -->
        <g transform="translate(94, 52)">
          <!-- 雪球身體 -->
          <circle cx="26" cy="48" r="18" fill="#ffffff" stroke="#cde2f7" stroke-width="1.5"/>
          <circle cx="26" cy="24" r="12.5" fill="#ffffff" stroke="#cde2f7" stroke-width="1.5"/>
          <!-- 樹枝小手 -->
          <path d="M13 38 L2 30 M39 38 L50 29" stroke="#6c4527" stroke-width="2.3" stroke-linecap="round"/>
          <!-- 紅圍巾 -->
          <rect x="15" y="33" width="22" height="5.5" rx="2.7" fill="#cc1f2c"/>
          <path d="M30 37 L35 49 L28.5 49 L26.5 38 Z" fill="#e52a38"/>
          <!-- 五官與鈕扣 -->
          <circle cx="21.5" cy="21.5" r="1.7" fill="#1e293b"/>
          <circle cx="30.5" cy="21.5" r="1.7" fill="#1e293b"/>
          <polygon points="26,24 36,26 26,28" fill="#f97316"/>
          <circle cx="26" cy="44" r="1.8" fill="#1e293b"/>
          <circle cx="26" cy="51" r="1.8" fill="#1e293b"/>
          <!-- 黑色小禮帽 -->
          <rect x="15" y="10.5" width="22" height="3.2" rx="1.4" fill="#1e293b"/>
          <rect x="18.5" y="0.5" width="15" height="10.5" rx="1.8" fill="#1e293b"/>
          <rect x="18.5" y="8" width="15" height="2.6" fill="#cc1f2c"/>
        </g>
      </svg>

      <!-- 兩排麋鹿雪橇 -->
      <div id="xmas-sleigh-rig" class="is-flying">
        <svg viewBox="0 0 184 70" width="176" height="68" aria-hidden="true">
          <!-- 韁繩（連到前後兩排麋鹿） -->
          <path d="M48 34 Q82 32 106 31 M48 35 Q100 36 144 33 M48 36 Q88 41 114 40 M48 37 Q108 44 154 41" fill="none" stroke="#f3c653" stroke-width="1.15" opacity="0.88"/>

          <!-- 後排麋鹿（兩隻，位置偏上偏深色呈現景深兩排感） -->
          <g class="reindeer-row-back">
            <!-- 後排左麋鹿 -->
            <g transform="translate(88, 20)">
              <ellipse cx="14" cy="14" rx="10" ry="5.5" fill="#7c4a26"/>
              <path d="M21 11 L25 4 L29 5 L25 13 Z" fill="#7c4a26"/>
              <ellipse cx="28" cy="5" rx="4.2" ry="2.8" fill="#7c4a26"/>
              <path d="M25 2 L23 -4 M25 -1 L28 -3 M27 2 L29 -4" stroke="#4d2c15" stroke-width="1.2" stroke-linecap="round"/>
              <path d="M8 18 L5 28 M12 18 L11 28 M18 18 L21 28 M21 17 L25 27" stroke="#633a1d" stroke-width="2" stroke-linecap="round"/>
            </g>
            <!-- 後排右麋鹿 -->
            <g transform="translate(128, 19)">
              <ellipse cx="14" cy="14" rx="10" ry="5.5" fill="#7c4a26"/>
              <path d="M21 11 L25 4 L29 5 L25 13 Z" fill="#7c4a26"/>
              <ellipse cx="28" cy="5" rx="4.2" ry="2.8" fill="#7c4a26"/>
              <path d="M25 2 L23 -4 M25 -1 L28 -3 M27 2 L29 -4" stroke="#4d2c15" stroke-width="1.2" stroke-linecap="round"/>
              <path d="M8 18 L5 28 M12 18 L11 28 M18 18 L21 28 M21 17 L25 27" stroke="#633a1d" stroke-width="2" stroke-linecap="round"/>
            </g>
          </g>

          <!-- 前排麋鹿（兩隻，位置偏下偏亮色，最前方為紅鼻魯道夫） -->
          <g class="reindeer-row-front">
            <!-- 前排左麋鹿 -->
            <g transform="translate(96, 30)">
              <ellipse cx="14" cy="14" rx="10.5" ry="6" fill="#a86432"/>
              <ellipse cx="14" cy="16" rx="6" ry="2.6" fill="#d9a87c"/>
              <path d="M21 11 L25 3.5 L29.5 4.5 L25.5 13 Z" fill="#a86432"/>
              <ellipse cx="28.5" cy="4.8" rx="4.5" ry="3" fill="#a86432"/>
              <circle cx="29.5" cy="4" r="0.9" fill="#1e293b"/>
              <path d="M25 2 L23 -4.5 M25 -1 L28 -3.5 M27 2 L29.5 -4.5" stroke="#5e3619" stroke-width="1.3" stroke-linecap="round"/>
              <path d="M21 11 L25 13" stroke="#d62331" stroke-width="2.4" stroke-linecap="round"/>
              <circle cx="24.5" cy="13.5" r="1.4" fill="#f3c653"/>
              <path d="M8 19 L4 30 M12 19 L11 30 M18 19 L21 30 M21 18 L26 29" stroke="#854b22" stroke-width="2.2" stroke-linecap="round"/>
            </g>
            <!-- 前排右領頭麋鹿（紅鼻子） -->
            <g transform="translate(138, 29)">
              <ellipse cx="14" cy="14" rx="10.5" ry="6" fill="#b46c38"/>
              <ellipse cx="14" cy="16" rx="6" ry="2.6" fill="#e2b48a"/>
              <path d="M21 11 L25 3.5 L29.5 4.5 L25.5 13 Z" fill="#b46c38"/>
              <ellipse cx="28.5" cy="4.8" rx="4.5" ry="3" fill="#b46c38"/>
              <circle cx="29.5" cy="4" r="0.9" fill="#1e293b"/>
              <circle cx="33.2" cy="5.2" r="2" fill="#ef4444"/>
              <path d="M25 2 L23 -4.5 M25 -1 L28 -3.5 M27 2 L29.5 -4.5" stroke="#5e3619" stroke-width="1.3" stroke-linecap="round"/>
              <path d="M21 11 L25 13" stroke="#d62331" stroke-width="2.4" stroke-linecap="round"/>
              <circle cx="24.5" cy="13.5" r="1.4" fill="#f3c653"/>
              <path d="M8 19 L4 30 M12 19 L11 30 M18 19 L21 30 M21 18 L26 29" stroke="#8c5024" stroke-width="2.2" stroke-linecap="round"/>
            </g>
          </g>

          <!-- 雪橇本體與車上的大包袱 -->
          <g transform="translate(2, 12)">
            <!-- 禮物大包袱 -->
            <path d="M12 24 C6 24, 5 35, 9 41 L26 41 C28 35, 25 24, 18 24 Z" fill="#9a5220" stroke="#6d3610" stroke-width="1.3"/>
            <rect x="13" y="20" width="7" height="7" rx="1.2" fill="#16a34a" transform="rotate(-14 16 23)"/>
            <rect x="18" y="18" width="7" height="7" rx="1.2" fill="#f59e0b" transform="rotate(12 21 21)"/>

            <!-- 坐在雪橇裡的聖誕老人（跳下車時會隱藏） -->
            <g id="xmas-sleigh-santa">
              <path d="M28 24 C27 32, 27 38, 30 40 L42 40 C44 38, 44 30, 42 24 Z" fill="#d62331"/>
              <path d="M39 27 L47 24" stroke="#d62331" stroke-width="4" stroke-linecap="round"/>
              <circle cx="48" cy="24" r="2.2" fill="#ffffff"/>
              <circle cx="35" cy="18" r="6.5" fill="#ffdfc4"/>
              <circle cx="38" cy="17.2" r="1" fill="#1e293b"/>
              <path d="M29 19 C29 25, 34 27, 37 26 C41 25, 42 21, 40 19 Z" fill="#ffffff"/>
              <path d="M28 14 C29 8, 39 7, 42 14 Z" fill="#d62331"/>
              <circle cx="24" cy="15" r="2.4" fill="#ffffff"/>
              <rect x="27.5" y="12.5" width="15.5" height="3.2" rx="1.6" fill="#ffffff"/>
            </g>

            <!-- 紅色雪橇車身與金色滑板 -->
            <path d="M8 31 C11 45, 20 48, 38 48 L56 48 C63 48, 66 42, 65 34 L57 34 C56 39, 52 40, 46 40 L26 40 C19 40, 15 36, 13 31 Z" fill="#c81e2b" stroke="#f3c653" stroke-width="1.8" stroke-linejoin="round"/>
            <line x1="20" y1="48" x2="20" y2="54" stroke="#f3c653" stroke-width="2.2"/>
            <line x1="50" y1="48" x2="50" y2="54" stroke="#f3c653" stroke-width="2.2"/>
            <path d="M8 54 L62 54 C69 54, 73 50, 74 45" fill="none" stroke="#f3c653" stroke-width="2.8" stroke-linecap="round"/>
          </g>
        </svg>
      </div>
      <!-- 三個小矮人（2 綠 1 紅） -->
      <div id="xmas-elves-layer"></div>

      <div id="xmas-gifts-layer"></div>

      <!-- 下車後左右走動灑禮物的迷你聖誕老人 -->
      <div id="xmas-santa-actor" class="is-running xmas-actor-hidden">
        <svg viewBox="0 0 54 58" width="50" height="54" aria-hidden="true">
          <g class="santa-body-wrap">
            <!-- 大禮物包袱（背在身後） -->
            <g class="santa-sack">
              <path d="M16 25 C6 25, 3 34, 6 42 C8 47, 17 47, 22 43 C25 39, 23 28, 16 25 Z" fill="#9a5220" stroke="#6d3610" stroke-width="1.4"/>
              <path d="M14 25 L11 20 L18 22 Z" fill="#b4632a"/>
              <path d="M12 25 Q16 27 19 25" fill="none" stroke="#f3c653" stroke-width="1.8" stroke-linecap="round"/>
            </g>

            <!-- 雙腳 -->
            <g class="santa-leg-l">
              <rect x="19" y="42" width="5" height="9" rx="2.5" fill="#b81b27"/>
              <ellipse cx="22.5" cy="51.5" rx="4.5" ry="2.6" fill="#1e293b"/>
            </g>
            <g class="santa-leg-r">
              <rect x="27" y="42" width="5" height="9" rx="2.5" fill="#d12230"/>
              <ellipse cx="31" cy="51.5" rx="4.5" ry="2.6" fill="#1e293b"/>
            </g>

            <!-- 紅色身體外套 -->
            <path d="M18 25 C17 34, 17 42, 20 44 L34 44 C37 42, 37 33, 35 25 Z" fill="#d62331"/>
            <!-- 白色衣擺與黑腰帶 -->
            <rect x="17" y="41" width="20" height="4" rx="2" fill="#ffffff"/>
            <rect x="18" y="34" width="18" height="3.5" fill="#1e293b"/>
            <rect x="26" y="33.5" width="4.5" height="4.5" rx="1" fill="#f3c653"/>

            <!-- 撒禮物的手臂 -->
            <g class="santa-arm-toss">
              <path d="M32 28 L41 24" stroke="#d62331" stroke-width="5" stroke-linecap="round"/>
              <circle cx="42" cy="23.5" r="2.8" fill="#ffffff"/>
            </g>

            <!-- 頭部與鬍子 -->
            <circle cx="27" cy="18" r="8" fill="#ffdfc4"/>
            <circle cx="30.5" cy="17" r="1.2" fill="#1e293b"/>
            <circle cx="32.5" cy="19.5" r="1.5" fill="#f87171" opacity="0.65"/>
            <path d="M19 19 C19 27, 25 30, 29 29 C34 28, 36 23, 34 19 C32 21, 29 21, 27 20 C24 21, 21 21, 19 19 Z" fill="#ffffff"/>
            <!-- 聖誕帽 -->
            <path d="M18 14 C19 6, 31 5, 35 13 Z" fill="#d62331"/>
            <path d="M22 8 C16 8, 12 11, 11 15" fill="none" stroke="#d62331" stroke-width="4.5" stroke-linecap="round"/>
            <circle cx="10.5" cy="15.5" r="3" fill="#ffffff"/>
            <rect x="17.5" y="12" width="19" height="4" rx="2" fill="#ffffff"/>
          </g>
        </svg>
      </div>
    `;
    document.body.appendChild(santaStageEl);
    sleighEl = santaStageEl.querySelector("#xmas-sleigh-rig");
    sleighSantaEl = santaStageEl.querySelector("#xmas-sleigh-santa");
    elvesLayerEl = santaStageEl.querySelector("#xmas-elves-layer");
    santaActorEl = santaStageEl.querySelector("#xmas-santa-actor");
    santaGiftsLayer = santaStageEl.querySelector("#xmas-gifts-layer");
    initElvesDOM();
    resetSleighCycle();
  }

  function createElfSVG(outfitColor) {
    return `
      <svg viewBox="0 0 36 42" width="32" height="38" aria-hidden="true">
        <g class="elf-body-wrap">
          <!-- 雙腳 -->
          <g class="elf-leg-l">
            <rect x="12" y="30" width="4" height="7" rx="2" fill="${outfitColor}"/>
            <ellipse cx="13.5" cy="37.5" rx="3.4" ry="2" fill="#1e293b"/>
          </g>
          <g class="elf-leg-r">
            <rect x="20" y="30" width="4" height="7" rx="2" fill="${outfitColor}"/>
            <ellipse cx="22.5" cy="37.5" rx="3.4" ry="2" fill="#1e293b"/>
          </g>
          <!-- 雙手 -->
          <g class="elf-arm-l">
            <path d="M12 22 L6 26" stroke="${outfitColor}" stroke-width="3.6" stroke-linecap="round"/>
            <circle cx="5.5" cy="26.5" r="2.1" fill="#ffdfc4"/>
          </g>
          <g class="elf-arm-r">
            <path d="M24 22 L30 26" stroke="${outfitColor}" stroke-width="3.6" stroke-linecap="round"/>
            <circle cx="30.5" cy="26.5" r="2.1" fill="#ffdfc4"/>
          </g>
          <!-- 衣服與腰帶 -->
          <path d="M12 20 L24 20 L26 31 L10 31 Z" fill="${outfitColor}"/>
          <rect x="10" y="29" width="16" height="2.8" rx="1.4" fill="#ffffff"/>
          <rect x="11" y="24.5" width="14" height="2.6" fill="#1e293b"/>
          <rect x="16.2" y="24.2" width="3.6" height="3.2" rx="0.7" fill="#f3c653"/>
          <!-- 小尖耳與頭部 -->
          <polygon points="10.5,14 6.5,12.5 10.5,16.8" fill="#ffdfc4"/>
          <polygon points="25.5,14 29.5,12.5 25.5,16.8" fill="#ffdfc4"/>
          <circle cx="18" cy="14.5" r="6" fill="#ffdfc4"/>
          <circle cx="15.8" cy="14" r="1" fill="#1e293b"/>
          <circle cx="20.2" cy="14" r="1" fill="#1e293b"/>
          <circle cx="14.4" cy="15.8" r="1.1" fill="#f87171" opacity="0.6"/>
          <circle cx="21.6" cy="15.8" r="1.1" fill="#f87171" opacity="0.6"/>
          <path d="M16.2 16.8 Q18 18.4 19.8 16.8" fill="none" stroke="#9a3412" stroke-width="1" stroke-linecap="round"/>
          <!-- 聖誕帽 -->
          <path d="M11.5 11.5 C13 4.5, 22.5 4.5, 24.5 11.5 Z" fill="${outfitColor}"/>
          <path d="M16 6.5 C19 4, 24 5.5, 26.5 9.5" fill="none" stroke="${outfitColor}" stroke-width="3.2" stroke-linecap="round"/>
          <circle cx="27" cy="10" r="2.3" fill="#ffffff"/>
          <rect x="11" y="10" width="14" height="3" rx="1.5" fill="#ffffff"/>
        </g>
      </svg>
    `;
  }

  function initElvesDOM() {
    if (!elvesLayerEl || santaState.elves.length) return;
    // 兩個綠色衣服＋綠帽，一個紅色衣服＋紅帽
    const elfSpecs = [
      { color: "#1d7a46", offsetX: -36, jumpDelay: 0.04, danceDelay: "0s", chaseDelay: 0.06, chaseSpeed: 102 },
      { color: "#d62331", offsetX: 54, jumpDelay: 0.24, danceDelay: "-0.22s", chaseDelay: 0.16, chaseSpeed: 112 },
      { color: "#15803d", offsetX: 90, jumpDelay: 0.44, danceDelay: "-0.45s", chaseDelay: 0.28, chaseSpeed: 94 }
    ];
    santaState.elves = elfSpecs.map((spec) => {
      const el = document.createElement("div");
      el.className = "xmas-elf-actor xmas-actor-hidden";
      el.innerHTML = createElfSVG(spec.color);
      const bodyWrap = el.querySelector(".elf-body-wrap");
      if (bodyWrap) bodyWrap.style.animationDelay = spec.danceDelay;
      elvesLayerEl.appendChild(el);
      return {
        ...spec,
        el,
        state: "hidden", // "hidden" | "jump-out" | "dance" | "chase" | "offscreen"
        t: 0,
        startX: 0,
        targetX: 0,
        x: 0,
        y: 0,
        dir: 1
      };
    });
  }

  function triggerElvesJumpOut() {
    const w = window.innerWidth || 390;
    santaState.elves.forEach((elf, idx) => {
      elf.state = "jump-out";
      elf.t = 0;
      elf.startX = santaState.landX + 16 + idx * 5;
      elf.targetX = Math.max(16, Math.min(w - 42, santaState.landX + elf.offsetX));
      elf.x = elf.startX;
      elf.y = 22;
      elf.dir = elf.targetX >= elf.startX ? 1 : -1;
      elf.el.classList.add("xmas-actor-hidden");
      elf.el.classList.remove("is-dancing", "is-chasing");
    });
  }

  function triggerElvesNotice() {
    santaState.elves.forEach((elf) => {
      elf.state = "stunned";
      elf.t = 0;
      elf.y = 0;
      elf.dir = 1;
      elf.el.classList.remove("xmas-actor-hidden", "is-dancing", "is-chasing");
    });
  }

  function resetSleighCycle() {
    const w = window.innerWidth || 390;
    santaState.phase = "fly-in";
    santaState.phaseTime = 0;
    santaState.landX = Math.max(122, Math.min(w - 184, w * 0.44));
    santaState.sleighX = -195;
    santaState.sleighY = 165;
    santaState.sleighRot = 9;
    santaState.x = santaState.landX + 20;
    santaState.y = 0;
    santaState.dir = 1;
    santaState.tossCooldown = 0.15;
    if (sleighEl) sleighEl.classList.add("is-flying");
    if (sleighSantaEl) sleighSantaEl.classList.remove("xmas-actor-hidden");
    if (santaActorEl) {
      santaActorEl.classList.add("xmas-actor-hidden");
      santaActorEl.classList.remove("is-tossing");
      santaActorEl.classList.add("is-running");
    }
    santaState.elves.forEach((elf) => {
      elf.state = "hidden";
      elf.t = 0;
      elf.y = 0;
      elf.el.classList.add("xmas-actor-hidden");
      elf.el.classList.remove("is-dancing", "is-chasing");
    });
  }

  function spawnGiftFromSanta() {
    if (!santaGiftsLayer) return;
    const palettes = [
      { box: "#e11d48", ribbon: "#fde047" },
      { box: "#16a34a", ribbon: "#ef4444" },
      { box: "#2563eb", ribbon: "#f8fafc" },
      { box: "#f59e0b", ribbon: "#dc2626" },
      { box: "#9333ea", ribbon: "#fde047" }
    ];
    const p = palettes[Math.floor(Math.random() * palettes.length)];
    const el = document.createElement("div");
    el.className = "xmas-gift-item";
    el.innerHTML = `
      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
        <rect x="2" y="6" width="16" height="12" rx="2" fill="${p.box}"/>
        <rect x="1.2" y="4.2" width="17.6" height="3.2" rx="1.2" fill="${p.box}"/>
        <rect x="8.6" y="4.2" width="2.8" height="13.8" fill="${p.ribbon}"/>
        <rect x="2" y="10.4" width="16" height="2.4" fill="${p.ribbon}"/>
        <path d="M10 4.5 C7 1.2, 4.5 2.5, 6.2 4.5 Z M10 4.5 C13 1.2, 15.5 2.5, 13.8 4.5 Z" fill="${p.ribbon}"/>
      </svg>
    `;
    santaGiftsLayer.appendChild(el);

    const stageH = 260;
    const startX = santaState.x + (santaState.dir > 0 ? 34 : 14);
    const startY = stageH - 38;
    const spreadVx = (Math.random() - 0.5) * 190 + santaState.dir * 25;
    const launchVy = -(215 + Math.random() * 115);

    santaState.gifts.push({
      el,
      x: startX,
      y: startY,
      vx: spreadVx,
      vy: launchVy,
      rot: Math.random() * 360,
      vrot: (Math.random() - 0.5) * 320
    });
  }

  function clearGifts() {
    santaState.gifts.forEach((g) => {
      if (g.el && g.el.parentNode) g.el.parentNode.removeChild(g.el);
    });
    santaState.gifts = [];
  }

  function updateAnimation(ts) {
    if (!isThemeActive() || document.hidden || document.body.classList.contains("midnight-lock") || isReducedMotion()) {
      rafId = null;
      return;
    }

    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    const w = window.innerWidth || 390;
    const h = window.innerHeight || 844;
    // 0. 帶狀極光更新
    drawAurora(dt);

    // 1. 飄雪更新
    if (snowCtx && snowCanvas) {
      snowCtx.clearRect(0, 0, w, h);
      snowCtx.fillStyle = "#ffffff";
      for (let i = 0; i < snowflakes.length; i++) {
        const f = snowflakes[i];
        f.phase += dt * 1.4;
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(f.phase) * 10) * dt;
        if (f.y > h + 6) {
          f.y = -6;
          f.x = Math.random() * w;
        }
        if (f.x < -8) f.x = w + 8;
        if (f.x > w + 8) f.x = -8;
        snowCtx.globalAlpha = f.alpha;
        snowCtx.beginPath();
        snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        snowCtx.fill();
      }
      snowCtx.globalAlpha = 1;
    }

    // 2. 麋鹿雪橇進場 -> 聖誕老人與三小矮人跳下 -> 撒禮物 7 秒＋小矮人跳舞 -> 聖誕老人飛走、小矮人追出螢幕 -> 間隔 3 秒循環
    if (sleighEl && santaActorEl) {
      santaState.phaseTime += dt;
      santaState.landX = Math.max(122, Math.min(w - 184, w * 0.44));
      const seatX = santaState.landX + 16;

      if (santaState.phase === "fly-in") {
        const dur = 2.6;
        const p = Math.min(1, santaState.phaseTime / dur);
        const ease = 1 - Math.pow(1 - p, 3);
        santaState.sleighX = -195 + (santaState.landX + 195) * ease;
        santaState.sleighY = 165 * Math.pow(1 - p, 2);
        santaState.sleighRot = 10 * (1 - p);

        if (p >= 1) {
          santaState.phase = "jump-off";
          santaState.phaseTime = 0;
          santaState.sleighY = 0;
          santaState.sleighRot = 0;
          santaState.x = seatX;
          santaState.dir = 1;
          sleighEl.classList.remove("is-flying");
          if (sleighSantaEl) sleighSantaEl.classList.add("xmas-actor-hidden");
          santaActorEl.classList.remove("xmas-actor-hidden");
        }
      } else if (santaState.phase === "jump-off") {
        const dur = 0.55;
        const p = Math.min(1, santaState.phaseTime / dur);
        santaState.x = seatX + 18 * p;
        santaState.y = (1 - p) * 20 + Math.sin(p * Math.PI) * 34;

        if (p >= 1) {
          santaState.phase = "walk-toss";
          santaState.phaseTime = 0;
          santaState.y = 0;
          santaState.tossCooldown = 0.12;
          santaActorEl.classList.add("is-running", "is-tossing");
          // 聖誕老人跳下車後，三個小矮人才從雪橇裡冒出並跳下
          triggerElvesJumpOut();
        }
      } else if (santaState.phase === "walk-toss") {
        const minWalkX = Math.max(12, santaState.landX - 95);
        const maxWalkX = Math.min(w - 58, santaState.landX + 145);
        santaState.x += santaState.dir * santaState.speed * dt;
        if (santaState.x <= minWalkX) {
          santaState.x = minWalkX;
          santaState.dir = 1;
        } else if (santaState.x >= maxWalkX) {
          santaState.x = maxWalkX;
          santaState.dir = -1;
        }

        santaState.tossCooldown -= dt;
        if (santaState.tossCooldown <= 0) {
          spawnGiftFromSanta();
          santaState.tossCooldown = 0.34;
        }

        // 發禮物時間 7 秒後準備回到雪橇
        if (santaState.phaseTime >= 7.0) {
          santaState.phase = "return-sleigh";
          santaState.phaseTime = 0;
          santaActorEl.classList.remove("is-tossing");
          santaActorEl.classList.add("is-running");
        }
      } else if (santaState.phase === "return-sleigh") {
        const targetX = seatX + 14;
        const dx = targetX - santaState.x;
        if (Math.abs(dx) <= 5) {
          santaState.x = targetX;
          santaState.phase = "jump-on";
          santaState.phaseTime = 0;
          santaActorEl.classList.remove("is-running");
        } else {
          santaState.dir = dx > 0 ? 1 : -1;
          santaState.x += santaState.dir * 96 * dt;
        }
      } else if (santaState.phase === "jump-on") {
        const dur = 0.55;
        const p = Math.min(1, santaState.phaseTime / dur);
        santaState.x = (seatX + 14) - 14 * p;
        santaState.y = p * 20 + Math.sin(p * Math.PI) * 34;

        if (p >= 1) {
          santaState.phase = "fly-out";
          santaState.phaseTime = 0;
          santaState.y = 0;
          santaActorEl.classList.add("xmas-actor-hidden");
          if (sleighSantaEl) sleighSantaEl.classList.remove("xmas-actor-hidden");
          sleighEl.classList.add("is-flying");
        }
      } else if (santaState.phase === "fly-out") {
        const dur = 2.4;
        const p = Math.min(1, santaState.phaseTime / dur);
        const ease = p * p;
        santaState.sleighX = santaState.landX + (w + 60 - santaState.landX) * ease;
        santaState.sleighY = 195 * Math.pow(p, 1.8);
        santaState.sleighRot = -16 * Math.min(1, p * 1.4);

        if (p >= 1) {
          // 聖誕老人完全飛出螢幕後，小矮人才發現並停下來愣住
          santaState.phase = "elves-react";
          santaState.phaseTime = 0;
          triggerElvesNotice();
        }
      } else if (santaState.phase === "elves-react") {
        const allElvesGone = santaState.elves.every((elf) => elf.state === "offscreen");
        if (allElvesGone) {
          santaState.phase = "offscreen-wait";
          santaState.phaseTime = 0;
        }
      } else if (santaState.phase === "offscreen-wait") {
        // 每個循環中間間隔 3 秒
        if (santaState.phaseTime >= 3.0) {
          resetSleighCycle();
        }
      }

      // 更新三個小矮人動作（冒出跳下 -> 跳舞 -> 原地愣住 1 秒 -> 跳起來 -> 揮手追出螢幕）
      santaState.elves.forEach((elf) => {
        if (elf.state === "jump-out") {
          elf.t += dt;
          if (elf.t < elf.jumpDelay) return;
          elf.el.classList.remove("xmas-actor-hidden");
          const dur = 0.52;
          const p = Math.min(1, (elf.t - elf.jumpDelay) / dur);
          elf.x = elf.startX + (elf.targetX - elf.startX) * p;
          elf.y = (1 - p) * 22 + Math.sin(p * Math.PI) * 36;
          if (p >= 1) {
            elf.state = "dance";
            elf.y = 0;
            elf.el.classList.add("is-dancing");
          }
        } else if (elf.state === "stunned") {
          elf.t += dt;
          if (elf.t >= 1.0) {
            elf.state = "startle";
            elf.t = 0;
            elf.el.classList.add("is-chasing");
          }
        } else if (elf.state === "startle") {
          elf.t += dt;
          const dur = 0.34;
          const p = Math.min(1, elf.t / dur);
          elf.y = Math.sin(p * Math.PI) * 28;
          if (p >= 1) {
            elf.y = 0;
            elf.state = "chase";
            elf.t = 0;
          }
        } else if (elf.state === "chase") {
          elf.t += dt;
          if (elf.t >= elf.chaseDelay) {
            elf.x += elf.chaseSpeed * dt;
            if (elf.x > w + 46) {
              elf.state = "offscreen";
              elf.el.classList.add("xmas-actor-hidden");
              elf.el.classList.remove("is-chasing");
            }
          }
        }

        if (elf.state !== "hidden" && elf.state !== "offscreen") {
          elf.el.style.transform = `translate3d(${elf.x.toFixed(1)}px, ${(-elf.y).toFixed(1)}px, 0) scaleX(${elf.dir})`;
        }
      });

      sleighEl.style.transform = `translate3d(${santaState.sleighX.toFixed(1)}px, ${(-santaState.sleighY).toFixed(1)}px, 0) rotate(${santaState.sleighRot.toFixed(1)}deg)`;
      santaActorEl.style.transform = `translate3d(${santaState.x.toFixed(1)}px, ${(-santaState.y).toFixed(1)}px, 0) scaleX(${santaState.dir})`;
    }

    // 3. 禮物拋物線散落，落地即消失
    const groundY = 244;
    const gravity = 460;
    for (let i = santaState.gifts.length - 1; i >= 0; i--) {
      const g = santaState.gifts[i];
      g.vy += gravity * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.rot += g.vrot * dt;

      if (g.y >= groundY) {
        if (g.el && g.el.parentNode) g.el.parentNode.removeChild(g.el);
        santaState.gifts.splice(i, 1);
        continue;
      }

      const fade = g.y > groundY - 26 ? Math.max(0, (groundY - g.y) / 26) : 1;
      g.el.style.opacity = fade.toFixed(2);
      g.el.style.transform = `translate3d(${g.x.toFixed(1)}px, ${g.y.toFixed(1)}px, 0) rotate(${g.rot.toFixed(1)}deg)`;
    }

    rafId = window.requestAnimationFrame(updateAnimation);
  }

  function syncRuntimeState() {
    const active = isThemeActive();
    if (!active) {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      clearGifts();
      removeSettingsWreath();
      return;
    }

    ensureThemeStyle();
    buildBackdropDOM();
    buildSantaDOM();
    injectSettingsWreath();

    if (!document.hidden && !document.body.classList.contains("midnight-lock") && !isReducedMotion()) {
      if (!rafId) {
        lastTs = 0;
        rafId = window.requestAnimationFrame(updateAnimation);
      }
    } else if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  /* =========================================================
     1. 歷史畫框（松枝金飾＋暖燈泡＋四角聖誕結）
     ========================================================= */
  function getFrameHTML(context = "history") {
    ensureThemeStyle();
    const seq = ++frameSeq;
    const isAnimated = context === "history";
    const bulbA = isAnimated ? "xmas-frame-bulb-a" : "";
    const bulbB = isAnimated ? "xmas-frame-bulb-b" : "";

    return `
      <div class="history-glass-layer" aria-hidden="true"></div>
      <div class="history-wood-frame" aria-hidden="true">
        <!-- 上邊框 -->
        <svg class="wood-rail-top" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="xmas_rt_${seq}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#2b7548"/>
              <stop offset="50%" stop-color="#174d2d"/>
              <stop offset="100%" stop-color="#0d311c"/>
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="300" height="18" fill="url(#xmas_rt_${seq})"/>
          <line x1="0" y1="2" x2="300" y2="2" stroke="#f3c653" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
          <line x1="0" y1="16" x2="300" y2="16" stroke="#c98f1d" stroke-width="1.4" vector-effect="non-scaling-stroke"/>
          <circle cx="42" cy="9" r="3" fill="#ffdf7a" class="${bulbA}"/>
          <circle cx="105" cy="9" r="3" fill="#e5242f" class="${bulbB}"/>
          <circle cx="150" cy="9" r="3.2" fill="#ffdf7a" class="${bulbA}"/>
          <circle cx="195" cy="9" r="3" fill="#e5242f" class="${bulbB}"/>
          <circle cx="258" cy="9" r="3" fill="#ffdf7a" class="${bulbA}"/>
        </svg>

        <!-- 下邊框 -->
        <svg class="wood-rail-bottom" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="xmas_rb_${seq}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#0d311c"/>
              <stop offset="50%" stop-color="#174d2d"/>
              <stop offset="100%" stop-color="#2b7548"/>
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="300" height="18" fill="url(#xmas_rb_${seq})"/>
          <line x1="0" y1="2" x2="300" y2="2" stroke="#c98f1d" stroke-width="1.4" vector-effect="non-scaling-stroke"/>
          <line x1="0" y1="16" x2="300" y2="16" stroke="#f3c653" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
          <circle cx="52" cy="9" r="3" fill="#e5242f" class="${bulbB}"/>
          <circle cx="120" cy="9" r="3" fill="#ffdf7a" class="${bulbA}"/>
          <circle cx="180" cy="9" r="3" fill="#e5242f" class="${bulbB}"/>
          <circle cx="248" cy="9" r="3" fill="#ffdf7a" class="${bulbA}"/>
        </svg>

        <!-- 左邊框 -->
        <svg class="wood-rail-left" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="xmas_rl_${seq}" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#2b7548"/>
              <stop offset="50%" stop-color="#174d2d"/>
              <stop offset="100%" stop-color="#0d311c"/>
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="18" height="300" fill="url(#xmas_rl_${seq})"/>
          <line x1="2" y1="0" x2="2" y2="300" stroke="#f3c653" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
          <line x1="16" y1="0" x2="16" y2="300" stroke="#c98f1d" stroke-width="1.4" vector-effect="non-scaling-stroke"/>
          <circle cx="9" cy="70" r="3" fill="#ffdf7a" class="${bulbA}"/>
          <circle cx="9" cy="150" r="3" fill="#e5242f" class="${bulbB}"/>
          <circle cx="9" cy="230" r="3" fill="#ffdf7a" class="${bulbA}"/>
        </svg>

        <!-- 右邊框 -->
        <svg class="wood-rail-right" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="xmas_rr_${seq}" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#0d311c"/>
              <stop offset="50%" stop-color="#174d2d"/>
              <stop offset="100%" stop-color="#2b7548"/>
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="18" height="300" fill="url(#xmas_rr_${seq})"/>
          <line x1="2" y1="0" x2="2" y2="300" stroke="#c98f1d" stroke-width="1.4" vector-effect="non-scaling-stroke"/>
          <line x1="16" y1="0" x2="16" y2="300" stroke="#f3c653" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
          <circle cx="9" cy="70" r="3" fill="#e5242f" class="${bulbB}"/>
          <circle cx="9" cy="150" r="3" fill="#ffdf7a" class="${bulbA}"/>
          <circle cx="9" cy="230" r="3" fill="#e5242f" class="${bulbB}"/>
        </svg>

        <!-- 四角冬青葉與紅果金飾 -->
        <svg class="wood-corner wood-corner-tl" viewBox="0 0 44 44" overflow="visible">
          <path d="M4 20 C6 8, 16 4, 26 8 C19 14, 15 19, 10 26 Z" fill="#2d7a46" stroke="#f3c653" stroke-width="1.2"/>
          <path d="M18 4 C28 5, 34 12, 32 22 C24 18, 19 14, 14 10 Z" fill="#1b5e35" stroke="#f3c653" stroke-width="1.2"/>
          <circle cx="15" cy="15" r="4" fill="#d91e2b"/>
          <circle cx="21" cy="13" r="3.4" fill="#ef4444"/>
          <circle cx="13" cy="21" r="3.4" fill="#b91c1c"/>
          <circle cx="14" cy="14" r="1.2" fill="#ffd4d8"/>
        </svg>
        <svg class="wood-corner wood-corner-tr" viewBox="0 0 44 44" overflow="visible">
          <g transform="translate(44,0) scale(-1,1)">
            <path d="M4 20 C6 8, 16 4, 26 8 C19 14, 15 19, 10 26 Z" fill="#2d7a46" stroke="#f3c653" stroke-width="1.2"/>
            <path d="M18 4 C28 5, 34 12, 32 22 C24 18, 19 14, 14 10 Z" fill="#1b5e35" stroke="#f3c653" stroke-width="1.2"/>
            <circle cx="15" cy="15" r="4" fill="#d91e2b"/>
            <circle cx="21" cy="13" r="3.4" fill="#ef4444"/>
            <circle cx="13" cy="21" r="3.4" fill="#b91c1c"/>
            <circle cx="14" cy="14" r="1.2" fill="#ffd4d8"/>
          </g>
        </svg>
        <svg class="wood-corner wood-corner-bl" viewBox="0 0 44 44" overflow="visible">
          <g transform="translate(0,44) scale(1,-1)">
            <path d="M4 20 C6 8, 16 4, 26 8 C19 14, 15 19, 10 26 Z" fill="#2d7a46" stroke="#f3c653" stroke-width="1.2"/>
            <path d="M18 4 C28 5, 34 12, 32 22 C24 18, 19 14, 14 10 Z" fill="#1b5e35" stroke="#f3c653" stroke-width="1.2"/>
            <circle cx="15" cy="15" r="4" fill="#d91e2b"/>
            <circle cx="21" cy="13" r="3.4" fill="#ef4444"/>
            <circle cx="13" cy="21" r="3.4" fill="#b91c1c"/>
            <circle cx="14" cy="14" r="1.2" fill="#ffd4d8"/>
          </g>
        </svg>
        <svg class="wood-corner wood-corner-br" viewBox="0 0 44 44" overflow="visible">
          <g transform="translate(44,44) scale(-1,-1)">
            <path d="M4 20 C6 8, 16 4, 26 8 C19 14, 15 19, 10 26 Z" fill="#2d7a46" stroke="#f3c653" stroke-width="1.2"/>
            <path d="M18 4 C28 5, 34 12, 32 22 C24 18, 19 14, 14 10 Z" fill="#1b5e35" stroke="#f3c653" stroke-width="1.2"/>
            <circle cx="15" cy="15" r="4" fill="#d91e2b"/>
            <circle cx="21" cy="13" r="3.4" fill="#ef4444"/>
            <circle cx="13" cy="21" r="3.4" fill="#b91c1c"/>
            <circle cx="14" cy="14" r="1.2" fill="#ffd4d8"/>
          </g>
        </svg>
      </div>`;
  }

  /* =========================================================
     2. 每日獎章（聖誕金球花圈獎章）
     ========================================================= */
  function getMedalHTML(count) {
    const seq = ++medalSeq;
    const textStr = String(count ?? 0);
    const fontSize = textStr.length >= 3 ? 20 : (textStr.length === 2 ? 25 : 30);

    return `
      <div class="history-medal-badge" aria-label="當日獲得 ${escapeHTML(textStr)} 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <radialGradient id="xmas_m_ball_${seq}" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stop-color="#ff7a84"/>
              <stop offset="50%" stop-color="#c81e2b"/>
              <stop offset="100%" stop-color="#7c0c15"/>
            </radialGradient>
            <linearGradient id="xmas_m_gold_${seq}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fff4bf"/>
              <stop offset="50%" stop-color="#f3c653"/>
              <stop offset="100%" stop-color="#b77b12"/>
            </linearGradient>
          </defs>
          <!-- 掛環與紅綠緞帶 -->
          <circle cx="48" cy="11" r="6" fill="none" stroke="url(#xmas_m_gold_${seq})" stroke-width="3"/>
          <rect x="40" y="16" width="16" height="9" rx="2.5" fill="url(#xmas_m_gold_${seq})"/>
          <path d="M48 24 C34 15, 24 22, 31 30 C36 34, 43 30, 48 26 Z" fill="#1f6d43" stroke="#f3c653" stroke-width="1"/>
          <path d="M48 24 C62 15, 72 22, 65 30 C60 34, 53 30, 48 26 Z" fill="#1f6d43" stroke="#f3c653" stroke-width="1"/>
          <!-- 聖誕球主體 -->
          <circle cx="48" cy="64" r="36" fill="url(#xmas_m_ball_${seq})" stroke="url(#xmas_m_gold_${seq})" stroke-width="4"/>
          <circle cx="48" cy="64" r="29" fill="none" stroke="#ffe79e" stroke-width="1.3" stroke-dasharray="4 3" opacity="0.75"/>
          <!-- 數字 -->
          <text x="48" y="74" text-anchor="middle" fill="#fffdf5" font-weight="900" font-size="${fontSize}" font-family="system-ui, -apple-system, sans-serif">${escapeHTML(textStr)}</text>
        </svg>
      </div>`;
  }

  /* =========================================================
     3. 0 章靜夜雪花獎章
     ========================================================= */
  function getZeroMedalHTML() {
    const seq = ++medalSeq;
    return `
      <div class="history-medal-badge history-medal-zero" aria-label="當日獲得 0 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <radialGradient id="xmas_z_bg_${seq}" cx="35%" cy="30%" r="72%">
              <stop offset="0%" stop-color="#f5fbff"/>
              <stop offset="60%" stop-color="#cbe1f5"/>
              <stop offset="100%" stop-color="#8cb0d4"/>
            </radialGradient>
          </defs>
          <circle cx="48" cy="62" r="34" fill="url(#xmas_z_bg_${seq})" stroke="#e5f1fc" stroke-width="3.5"/>
          <g stroke="#4e749b" stroke-width="2.4" stroke-linecap="round" opacity="0.75">
            <line x1="48" y1="38" x2="48" y2="86"/>
            <line x1="27" y1="50" x2="69" y2="74"/>
            <line x1="69" y1="50" x2="27" y2="74"/>
          </g>
          <circle cx="48" cy="62" r="14" fill="#ffffff" opacity="0.92"/>
          <text x="48" y="69" text-anchor="middle" fill="#4f6d8a" font-weight="800" font-size="22" font-family="system-ui, sans-serif">0</text>
        </svg>
      </div>`;
  }

  /* =========================================================
     4. 邊角星光閃耀 SVG
     ========================================================= */
  function getCornerFlashSVG(idx = 0) {
    const gid = `xmas_flash_${idx}_${++flashSeq}`;
    return `
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <defs>
          <radialGradient id="${gid}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="1"/>
            <stop offset="45%" stop-color="#ffe07d" stop-opacity="0.92"/>
            <stop offset="100%" stop-color="#f3c653" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="30" cy="30" r="24" fill="url(#${gid})"/>
        <path d="M30 4 L34 25 L56 30 L34 35 L30 56 L26 35 L4 30 L26 25 Z" fill="#fffdf2"/>
      </svg>`;
  }

  /* =========================================================
     5. 提前裝框按鈕內容
     ========================================================= */
  function getEarlyFrameButtonHTML({ isSimExit }) {
    if (isSimExit) {
      return `<span>🎄 退出模擬</span>`;
    }
    return `<span>🎁 提前裝框</span>`;
  }

  /* =========================================================
     6. 寶貝進場非阻擋歡迎動畫
     ========================================================= */
  async function playKidWelcome(ctx) {
    if (ctx.sameTheme || isReducedMotion()) return false;
    ensureThemeStyle();
    const kidName = escapeHTML(ctx.kid?.name || "寶貝");
    ctx.container.innerHTML = `
      <div class="xmas-welcome-stage">
        <div class="xmas-welcome-banner">
          <span>🎅</span>
          <span>${kidName}，聖誕快樂！</span>
          <span>❄️</span>
        </div>
      </div>
    `;
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, 1880);
      ctx.registerCleanup(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  /* =========================================================
     7. 匯出成就圖背景繪製（同步雪夜、雪坡、聖誕樹與雪人）
     ========================================================= */
  async function drawExportBackground(ctx, width, height) {
    // 夜空漸層
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#0b192c");
    sky.addColorStop(0.55, "#15304d");
    sky.addColorStop(1, "#20466b");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // 細緻雪花點綴
    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    for (let i = 0; i < 65; i++) {
      const sx = ((i * 137.5) % 100) / 100 * width;
      const sy = ((i * 73.1) % 88) / 100 * height;
      const sr = 1.2 + (i % 3) * 1.1;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 底部雪坡
    ctx.fillStyle = "#d9ebfc";
    ctx.beginPath();
    ctx.moveTo(0, height - 86);
    ctx.quadraticCurveTo(width * 0.3, height - 118, width * 0.62, height - 88);
    ctx.quadraticCurveTo(width * 0.84, height - 68, width, height - 96);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(0, height - 42);
    ctx.quadraticCurveTo(width * 0.5, height - 70, width, height - 46);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // 左右小聖誕樹
    const drawTree = (tx, ty, s) => {
      ctx.save();
      ctx.translate(tx, ty);
      ctx.scale(s, s);
      ctx.fillStyle = "#5e3a22";
      ctx.fillRect(-5, 36, 10, 18);
      ctx.fillStyle = "#165433";
      [
        [0, -24, -22, 8, 22, 8],
        [0, -8, -28, 24, 28, 24],
        [0, 10, -34, 40, 34, 40]
      ].forEach((pts) => {
        ctx.beginPath();
        ctx.moveTo(pts[0], pts[1]);
        ctx.lineTo(pts[2], pts[3]);
        ctx.lineTo(pts[4], pts[5]);
        ctx.closePath();
        ctx.fill();
      });
      ctx.fillStyle = "#ffd85e";
      ctx.beginPath();
      ctx.arc(0, -26, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawTree(width * 0.12, height - 78, 0.9);
    drawTree(width * 0.88, height - 82, 1.0);
  }

  /* =========================================================
     8. 匯出畫框繪製
     ========================================================= */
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

  /* =========================================================
     初始化與生命週期監聽
     ========================================================= */
  function initRuntime() {
    if (runtimeInitialized) return;
    runtimeInitialized = true;
    ensureThemeStyle();

    const themeObserver = new MutationObserver(() => syncRuntimeState());
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"]
    });

    const bodyObserver = new MutationObserver(() => syncRuntimeState());
    bodyObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ["class"]
    });

    settingsObserver = new MutationObserver(() => {
      if (isThemeActive()) injectSettingsWreath();
    });
    settingsObserver.observe(document.body, { childList: true, subtree: true });

    window.addEventListener("resize", () => {
      if (isThemeActive()) resizeSnowCanvas();
    });

    document.addEventListener("visibilitychange", () => syncRuntimeState());

    syncRuntimeState();
  }

  window.registerBabyStampTheme(THEME_ID, {
    getFrameHTML,
    getMedalHTML,
    getZeroMedalHTML,
    getCornerFlashSVG,
    getEarlyFrameButtonHTML,
    playKidWelcome,
    drawExportBackground,
    drawExportFrame
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initRuntime, { once: true });
  } else {
    initRuntime();
  }
})();
