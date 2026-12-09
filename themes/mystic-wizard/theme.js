(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  const THEME_ID = "mystic-wizard";
  const TRIGGER_PROBABILITY = 0.4; // 五分之二（40%）機率

  const BG_MEDIA = {
    enabled: true,
    video: "themes/mystic-wizard/bg.mp4",
    poster: "themes/mystic-wizard/bg-poster.jpg",
    hideSvgSceneOnVideo: true
  };

  let frameSeq = 0;
  let medalSeq = 0;
  let flashSeq = 0;
  let stampSeq = 0;
  let runtimeInitialized = false;
  let magicShowRunning = false;
  let bgLayerEl = null;
  let bgVideoEl = null;
  let themeObserver = null;
  let midnightObserver = null;

  function escapeHTML(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  function cssEscape(str) {
    if (window.CSS && typeof window.CSS.escape === "function") {
      return window.CSS.escape(String(str));
    }
    return String(str).replace(/([^\w-])/g, "\\$1");
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function isThemeActive() {
    return document.documentElement.dataset.theme === THEME_ID;
  }

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  /* =========================================================
     1. 專屬動態樣式注入（嚴格限定在 mystic-wizard 與魔法舞台）
     ========================================================= */
  function ensureThemeStyle() {
    let style = document.getElementById(`${THEME_ID}-anim-style`);
    if (!style) {
      style = document.createElement("style");
      style.id = `${THEME_ID}-anim-style`;
      document.head.appendChild(style);
    }
    style.textContent = `
      /* 背景影音與漂浮星塵層 */
      .mw-bg-layer {
        position: fixed;
        inset: 0;
        z-index: -1;
        pointer-events: none;
        overflow: hidden;
        opacity: 0;
        transition: opacity 0.35s ease;
      }
      html[data-theme="${THEME_ID}"] .mw-bg-layer {
        opacity: 1;
      }
      .mw-bg-poster,
      .mw-bg-video {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        opacity: 0;
        transition: opacity 0.45s ease;
      }
      .mw-bg-poster.is-loaded { opacity: 1; }
      .mw-bg-layer.has-video-bg .mw-bg-video { opacity: 1; }
      .mw-bg-layer.has-video-bg.hide-svg-scene .mw-bg-ambient { opacity: 0; }

      .mw-bg-ambient {
        position: absolute;
        inset: 0;
        transition: opacity 0.45s ease;
      }
      .mw-ambient-star {
        position: absolute;
        color: #f3b23f;
        opacity: 0.45;
        animation: mwAmbientFloat var(--dur, 7s) ease-in-out var(--delay, 0s) infinite;
      }
      @keyframes mwAmbientFloat {
        0%, 100% { transform: translateY(0) scale(0.92) rotate(0deg); opacity: 0.25; }
        50% { transform: translateY(-10px) scale(1.12) rotate(14deg); opacity: 0.65; }
      }

      /* 自訂設定按鈕：暖金魔法帽徽章 */
      html[data-theme="${THEME_ID}"] #btn-open-settings > svg:not(.mw-gear-svg),
      html[data-theme="${THEME_ID}"] .inline-gear-icon > svg:not(.mw-gear-svg) {
        display: none;
      }
      .mw-gear-svg {
        display: none;
        width: 100%;
        height: 100%;
      }
      html[data-theme="${THEME_ID}"] #btn-open-settings .mw-gear-svg,
      html[data-theme="${THEME_ID}"] .inline-gear-icon .mw-gear-svg {
        display: block;
      }

      /* 原圖章回到格子時的彈出動畫（套在內層 .stamp-anim，保留外層隨機偏移與旋轉） */
      .stamp-box.mw-stamp-return-pop .stamp-anim {
        animation: mwStampPopReturn 0.44s cubic-bezier(0.2, 1.35, 0.35, 1) forwards;
      }
      @keyframes mwStampPopReturn {
        0% { transform: scale(0.22) rotate(-18deg); opacity: 0; }
        70% { transform: scale(1.16) rotate(6deg); opacity: 1; }
        100% { transform: scale(1) rotate(0deg); opacity: 1; }
      }

      /* 魔法加碼泡泡變出特效 */
      .task-item.mw-bonus-appear {
        animation: mwBonusTaskPop 0.56s cubic-bezier(0.2, 1.28, 0.35, 1) forwards;
      }
      @keyframes mwBonusTaskPop {
        0% { opacity: 0; transform: scale(0.68) translateY(-10px); }
        65% { opacity: 1; transform: scale(1.04) translateY(2px); }
        100% { opacity: 1; transform: scale(1) translateY(0); }
      }

      /* 跨日前魔法能量流散粒子 */
      .mw-dissipate-mote {
        position: fixed;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        pointer-events: none;
        z-index: 90;
        animation: mwMoteRise var(--m-dur, 780ms) ease-out forwards;
      }
      @keyframes mwMoteRise {
        0% { opacity: 0.95; transform: translate3d(0, 0, 0) scale(1); }
        100% { opacity: 0; transform: translate3d(var(--mx, 0px), var(--my, -36px), 0) scale(0.15); }
      }

      /* === 全螢幕神秘魔法師互動舞台（僅選帽階段開放互動，其餘全程鎖定） === */
      body.mw-stage-lock {
        overflow: hidden !important;
        touch-action: none !important;
      }
      .mw-magic-stage {
        position: fixed;
        inset: 0;
        z-index: 360;
        pointer-events: auto;
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
        overflow: hidden;
      }
      .mw-stage-backdrop {
        position: absolute;
        inset: 0;
        background: radial-gradient(circle at 50% 38%, rgba(102, 66, 128, 0.62) 0%, rgba(58, 34, 68, 0.74) 100%);
        backdrop-filter: blur(3px);
        opacity: 0;
        transition: opacity 0.35s ease;
      }
      .mw-stage-backdrop.is-visible {
        opacity: 1;
      }

      .mw-stage-center {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        pointer-events: none;
        padding: 16px;
      }

      /* 魔法師對話氣泡 */
      .mw-speech-pill {
        background: linear-gradient(135deg, #fffdf6 0%, #fef0cd 100%);
        color: #543154;
        border: 2.5px solid #f0b143;
        border-radius: 999px;
        padding: 8px 20px;
        font-size: 16px;
        font-weight: 900;
        letter-spacing: 0.4px;
        box-shadow: 0 8px 22px rgba(42, 20, 48, 0.32), 0 0 18px rgba(247, 194, 78, 0.42);
        margin-bottom: 10px;
        opacity: 0;
        transform: translateY(10px) scale(0.92);
        transition: opacity 0.28s ease, transform 0.28s cubic-bezier(0.22, 1.2, 0.36, 1);
        text-align: center;
        max-width: 90vw;
      }
      .mw-speech-pill.is-show {
        opacity: 1;
        transform: translateY(0) scale(1);
      }

      /* 魔法師角色容器與表情切換 */
      .mw-wizard-wrap {
        position: relative;
        width: 158px;
        height: 158px;
        margin-bottom: 14px;
        opacity: 0;
        transform: scale(0.35) translateY(22px);
        transition: opacity 0.34s ease, transform 0.44s cubic-bezier(0.2, 1.32, 0.34, 1);
        filter: drop-shadow(0 10px 20px rgba(42, 18, 52, 0.42));
      }
      .mw-wizard-wrap.is-in {
        opacity: 1;
        transform: scale(1) translateY(0);
      }
      .mw-wizard-wrap.is-vanish {
        opacity: 0;
        transform: scale(0.35) translateY(-18px);
        transition: opacity 0.32s ease, transform 0.36s ease-in;
      }
      .mw-wizard-svg {
        width: 100%;
        height: 100%;
        display: block;
        overflow: visible;
        animation: mwWizardHover 2.8s ease-in-out infinite;
      }
      @keyframes mwWizardHover {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(-7px); }
      }
      .mw-wizard-svg .mw-eyes-happy,
      .mw-wizard-svg .mw-eyes-oops { display: none; }
      .mw-wizard-wrap.pose-happy .mw-eyes-normal { display: none; }
      .mw-wizard-wrap.pose-happy .mw-eyes-happy { display: block; }
      .mw-wizard-wrap.pose-oops .mw-eyes-normal { display: none; }
      .mw-wizard-wrap.pose-oops .mw-eyes-oops { display: block; }
      .mw-wizard-wrap.pose-steal .mw-wand-group {
        transform-origin: 132px 118px;
        animation: mwWandWave 0.52s ease-in-out 2;
      }
      @keyframes mwWandWave {
        0%, 100% { transform: rotate(0deg); }
        50% { transform: rotate(-22deg); }
      }

      /* 三頂尖魔法帽舞台（固定位置，不移動洗牌，直接盲猜） */
      .mw-hats-arena {
        position: relative;
        width: min(340px, 92vw);
        height: 142px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 14px;
      }
      .mw-hat-slot {
        position: relative;
        width: 96px;
        height: 112px;
        flex-shrink: 0;
        pointer-events: none;
        opacity: 0;
        transform: scale(0.35) translateY(18px);
        transition: opacity 0.3s ease, transform 0.38s cubic-bezier(0.2, 1.3, 0.36, 1);
      }
      .mw-hat-slot.is-shown {
        opacity: 1;
        transform: scale(1) translateY(0);
      }
      .mw-hat-slot.is-vanish {
        opacity: 0;
        transform: scale(0.3) translateY(-14px);
        transition: opacity 0.28s ease, transform 0.32s ease-in;
      }
      .mw-hat-slot.is-selectable {
        pointer-events: auto;
        cursor: pointer;
      }
      .mw-hat-slot.is-selectable .mw-hat-body {
        animation: mwHatInvite 1.35s ease-in-out infinite;
        filter: drop-shadow(0 6px 14px rgba(248, 198, 76, 0.68));
      }
      .mw-hat-slot.is-selectable:active .mw-hat-body {
        transform: scale(0.93);
      }
      @keyframes mwHatInvite {
        0%, 100% { transform: translateY(0) scale(1); }
        50% { transform: translateY(-7px) scale(1.04); }
      }
      .mw-hat-shadow {
        position: absolute;
        bottom: 4px;
        left: 50%;
        width: 68px;
        height: 15px;
        margin-left: -34px;
        border-radius: 50%;
        background: radial-gradient(ellipse at center, rgba(36, 16, 46, 0.45) 0%, transparent 74%);
        transition: transform 0.3s ease, opacity 0.3s ease;
      }
      .mw-hat-under-stamp {
        position: absolute;
        bottom: 12px;
        left: 50%;
        width: 48px;
        height: 48px;
        margin-left: -24px;
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0;
        transform: scale(0.7);
        transition: opacity 0.22s ease, transform 0.28s ease;
        z-index: 1;
      }
      .mw-hat-under-stamp.is-visible {
        opacity: 1;
        transform: scale(1);
      }
      .mw-hat-under-stamp.is-poured {
        animation: mwStampDropOut 0.36s cubic-bezier(0.22, 1.25, 0.36, 1) forwards;
      }
      @keyframes mwStampDropOut {
        0% { opacity: 0; transform: translateY(-28px) scale(0.55) rotate(-14deg); }
        100% { opacity: 1; transform: translateY(0) scale(1) rotate(0deg); }
      }
      .mw-hat-under-stamp.is-vanish {
        animation: mwStampTeleportOut 0.58s ease-in forwards;
      }
      @keyframes mwStampTeleportOut {
        0% { opacity: 1; transform: scale(1) rotate(0deg); filter: brightness(1); }
        45% { opacity: 1; transform: scale(1.22) rotate(16deg); filter: brightness(1.85); }
        100% { opacity: 0; transform: scale(0.12) rotate(72deg); filter: brightness(2.4); }
      }

      .mw-hat-body {
        position: relative;
        width: 100%;
        height: 100%;
        z-index: 2;
        transition: transform 0.42s cubic-bezier(0.22, 1.2, 0.36, 1);
        filter: drop-shadow(0 8px 14px rgba(34, 15, 44, 0.38));
      }
      .mw-hat-slot.is-lifted .mw-hat-body {
        transform: translateY(-48px) rotate(-14deg);
      }
      .mw-hat-slot.is-lifted .mw-hat-shadow {
        transform: scale(0.75);
        opacity: 0.45;
      }
      .mw-hat-slot.is-pouring .mw-hat-body {
        transform: translateY(-44px) rotate(135deg);
      }

      /* 飛行中的圖章 */
      .mw-flying-stamp {
        position: fixed;
        width: 48px;
        height: 48px;
        margin-left: -24px;
        margin-top: -24px;
        z-index: 370;
        pointer-events: none;
        display: flex;
        align-items: center;
        justify-content: center;
        filter: drop-shadow(0 0 12px rgba(250, 204, 72, 0.85));
        will-change: transform, opacity;
      }

      /* 魔法傳送星陣與星塵爆發特效（帽子、原章格、加碼泡泡共用） */
      .mw-magic-burst {
        position: fixed;
        width: 120px;
        height: 120px;
        margin-left: -60px;
        margin-top: -60px;
        pointer-events: none;
        z-index: 375;
      }
      .mw-magic-burst-ring {
        position: absolute;
        inset: 16px;
        border-radius: 50%;
        border: 3.5px solid #fde07a;
        box-shadow: 0 0 18px #f5b33d, inset 0 0 14px #c795f2;
        animation: mwBurstRing 0.62s cubic-bezier(0.18, 0.88, 0.32, 1) forwards;
      }
      .mw-magic-burst-core {
        position: absolute;
        inset: 28px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(255, 252, 232, 0.96) 0%, rgba(250, 206, 98, 0.72) 48%, rgba(178, 128, 224, 0) 78%);
        animation: mwBurstCore 0.58s ease-out forwards;
      }
      .mw-magic-burst-spark {
        position: absolute;
        left: 50%;
        top: 50%;
        font-size: 16px;
        line-height: 1;
        color: var(--sp-c, #fde047);
        text-shadow: 0 0 8px rgba(255, 224, 102, 0.95);
        animation: mwBurstSpark 0.66s cubic-bezier(0.16, 0.88, 0.3, 1) forwards;
      }
      @keyframes mwBurstRing {
        0% { transform: scale(0.25) rotate(0deg); opacity: 0.95; }
        70% { transform: scale(1.18) rotate(45deg); opacity: 0.85; }
        100% { transform: scale(1.45) rotate(75deg); opacity: 0; }
      }
      @keyframes mwBurstCore {
        0% { transform: scale(0.2); opacity: 0.95; }
        45% { transform: scale(1.15) ; opacity: 0.9; }
        100% { transform: scale(1.55); opacity: 0; }
      }
      @keyframes mwBurstSpark {
        0% { transform: translate(-50%, -50%) translate3d(0, 0, 0) scale(0.4) rotate(0deg); opacity: 1; }
        100% { transform: translate(-50%, -50%) translate3d(var(--sx), var(--sy), 0) scale(1.1) rotate(90deg); opacity: 0; }
      }

      /* 空帽煙霧特效 */
      .mw-empty-puff {
        position: absolute;
        bottom: 14px;
        left: 50%;
        width: 48px;
        height: 48px;
        margin-left: -24px;
        pointer-events: none;
        animation: mwEmptyPuff 0.6s ease-out forwards;
      }
      @keyframes mwEmptyPuff {
        0% { opacity: 0.95; transform: scale(0.4) translateY(8px); }
        100% { opacity: 0; transform: scale(1.35) translateY(-16px); }
      }

      @media (prefers-reduced-motion: reduce) {
        .mw-ambient-star,
        .mw-wizard-svg,
        .mw-hat-slot.is-selectable .mw-hat-body {
          animation: none !important;
        }
      }
    `;
  }

  /* =========================================================
     2. 專屬 SVG 繪製：魔法師 Logo 印章、可愛神秘魔法師、尖魔法帽、設定鈕
     ========================================================= */
  function renderThemeStamp(stamp, guardian) {
    const seq = ++stampSeq;
    const accent = guardian && guardian.color ? guardian.color : "#f0a838";
    return `<svg viewBox="0 0 100 100" width="100%" height="100%" aria-label="魔法師加碼圖章">
        <defs>
          <radialGradient id="mw_st_bg_${seq}" cx="45%" cy="38%" r="60%">
            <stop offset="0%" stop-color="#fffef6" />
            <stop offset="68%" stop-color="#feefd0" />
            <stop offset="100%" stop-color="#f7d396" />
          </radialGradient>
          <linearGradient id="mw_st_hat_${seq}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#a175c7" />
            <stop offset="55%" stop-color="#7c4fa3" />
            <stop offset="100%" stop-color="#583478" />
          </linearGradient>
          <linearGradient id="mw_st_gold_${seq}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fff0a6" />
            <stop offset="50%" stop-color="#f5b841" />
            <stop offset="100%" stop-color="#d4841e" />
          </linearGradient>
        </defs>
        <!-- 外圈印章邊框（帶關主代表色與暖金花邊） -->
        <circle cx="50" cy="50" r="47" fill="url(#mw_st_gold_${seq})" stroke="${accent}" stroke-width="2.6" />
        <circle cx="50" cy="50" r="42" fill="url(#mw_st_bg_${seq})" stroke="#6b3f5e" stroke-width="2.6" />
        <circle cx="50" cy="50" r="37.5" fill="none" stroke="#e2a648" stroke-width="1.5" stroke-dasharray="3.5 3.5" />
        <!-- 暖金彎月底座 -->
        <path d="M 27 59 C 31 74, 48 83, 64 78 C 72 75, 78 69, 80 61 C 72 68, 60 70, 49 66 C 39 63, 33 57, 30 49 C 27 52, 26 56, 27 59 Z"
          fill="url(#mw_st_gold_${seq})" stroke="#5c3354" stroke-width="2.4" stroke-linejoin="round" />
        <!-- 可愛神秘尖魔法帽 Logo -->
        <path d="M 22 57 Q 50 47 78 57 Q 50 65 22 57 Z"
          fill="url(#mw_st_hat_${seq})" stroke="#5c3354" stroke-width="2.6" stroke-linejoin="round" />
        <path d="M 33 54 C 36 39, 44 22, 57 17 C 61 15, 65 18, 63 23 C 60 28, 62 39, 67 54 Z"
          fill="url(#mw_st_hat_${seq})" stroke="#5c3354" stroke-width="2.6" stroke-linejoin="round" />
        <!-- 帽帶與小星星扣 -->
        <path d="M 34 50 Q 50 46 66 50 L 67 54 Q 50 51 33 54 Z" fill="#f6bd47" stroke="#5c3354" stroke-width="1.8" />
        <polygon points="50,43 52,47.5 56.8,48 53,51 54.2,55.5 50,53 45.8,55.5 47,51 43.2,48 48,47.5"
          fill="#fff3b0" stroke="#5c3354" stroke-width="1.4" stroke-linejoin="round" />
        <!-- 兩側魔法星芒點綴 -->
        <path d="M 25 32 L 27.2 37.5 L 32.5 39.5 L 27.2 41.5 L 25 47 L 22.8 41.5 L 17.5 39.5 L 22.8 37.5 Z"
          fill="#f5b841" stroke="#5c3354" stroke-width="1.2" stroke-linejoin="round" />
        <path d="M 75 27 L 76.6 31 L 80.6 32.5 L 76.6 34 L 75 38 L 73.4 34 L 69.4 32.5 L 73.4 31 Z"
          fill="#eb8467" stroke="#5c3354" stroke-width="1.1" stroke-linejoin="round" />
        <circle cx="75" cy="46" r="2.2" fill="#f5b841" />
        <circle cx="29" cy="24" r="1.8" fill="#a879cc" />
      </svg>`;
  }

  function getWizardCharacterSVG() {
    const seq = ++stampSeq;
    return `
      <svg class="mw-wizard-svg" viewBox="0 0 180 180" aria-hidden="true">
        <defs>
          <linearGradient id="mw_wiz_hat_${seq}" x1="12%" y1="0%" x2="88%" y2="100%">
            <stop offset="0%" stop-color="#a578cc" />
            <stop offset="55%" stop-color="#7c50a3" />
            <stop offset="100%" stop-color="#5a347a" />
          </linearGradient>
          <linearGradient id="mw_wiz_cloak_${seq}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#f7ad6a" />
            <stop offset="55%" stop-color="#ec895b" />
            <stop offset="100%" stop-color="#d46b4c" />
          </linearGradient>
          <linearGradient id="mw_wiz_gold_${seq}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fff4b8" />
            <stop offset="55%" stop-color="#f5b841" />
            <stop offset="100%" stop-color="#d6851c" />
          </linearGradient>
        </defs>
        <!-- 背後暖金光環 -->
        <circle cx="90" cy="96" r="68" fill="#fde6aa" opacity="0.28" />
        <!-- 暖橘斗篷身體 -->
        <path d="M 46 154 C 48 122, 62 108, 90 108 C 118 108, 132 122, 134 154 C 118 162, 62 162, 46 154 Z"
          fill="url(#mw_wiz_cloak_${seq})" stroke="#522d52" stroke-width="4" stroke-linejoin="round" />
        <!-- 奶油荷葉領口 -->
        <path d="M 60 116 Q 70 128 80 120 Q 90 130 100 120 Q 110 128 120 116 L 114 107 L 66 107 Z"
          fill="#fff6df" stroke="#522d52" stroke-width="3.2" stroke-linejoin="round" />
        <!-- 領口星月金扣 -->
        <circle cx="90" cy="120" r="8" fill="url(#mw_wiz_gold_${seq})" stroke="#522d52" stroke-width="2.6" />
        <circle cx="90" cy="120" r="3" fill="#fffdf2" />
        <!-- 圓潤可愛臉蛋（上半帶一點神秘帽簷陰影） -->
        <circle cx="90" cy="90" r="29" fill="#ffe9cc" stroke="#522d52" stroke-width="3.8" />
        <path d="M 62 84 C 66 64, 114 64, 118 84 C 102 88, 78 88, 62 84 Z" fill="#6b4482" opacity="0.28" />
        <!-- 腮紅 -->
        <ellipse cx="70" cy="98" rx="6" ry="3.8" fill="#f79f8e" opacity="0.72" />
        <ellipse cx="110" cy="98" rx="6" ry="3.8" fill="#f79f8e" opacity="0.72" />
        <!-- 神秘發光暖金眼眸（一般表情） -->
        <g class="mw-eyes-normal">
          <ellipse cx="78" cy="91" rx="4.6" ry="5.5" fill="#4c2b52" />
          <circle cx="79.5" cy="89.4" r="2.1" fill="#fde07a" />
          <ellipse cx="102" cy="91" rx="4.6" ry="5.5" fill="#4c2b52" />
          <circle cx="103.5" cy="89.4" r="2.1" fill="#fde07a" />
          <path d="M 83 102 Q 86.5 106 90 102 Q 93.5 106 97 102" fill="none" stroke="#6c394f" stroke-width="2.8" stroke-linecap="round" />
        </g>
        <!-- 開心表情 -->
        <g class="mw-eyes-happy">
          <path d="M 72 92 Q 78 84 84 92" fill="none" stroke="#4c2b52" stroke-width="3.6" stroke-linecap="round" />
          <path d="M 96 92 Q 102 84 108 92" fill="none" stroke="#4c2b52" stroke-width="3.6" stroke-linecap="round" />
          <path d="M 82 101 Q 90 110 98 101 Z" fill="#f27a72" stroke="#522d52" stroke-width="2.2" stroke-linejoin="round" />
        </g>
        <!-- 俏皮眨眼表情（猜錯時） -->
        <g class="mw-eyes-oops">
          <ellipse cx="78" cy="91" rx="4.6" ry="5.5" fill="#4c2b52" />
          <circle cx="79.5" cy="89.4" r="2.1" fill="#fde07a" />
          <path d="M 96 92 Q 102 87 108 92" fill="none" stroke="#4c2b52" stroke-width="3.4" stroke-linecap="round" />
          <path d="M 84 103 Q 90 107 96 102" fill="none" stroke="#6c394f" stroke-width="2.8" stroke-linecap="round" />
        </g>
        <!-- 可愛歪尖大魔法帽 -->
        <path d="M 32 76 C 58 60, 122 60, 148 76 C 122 86, 58 86, 32 76 Z"
          fill="url(#mw_wiz_hat_${seq})" stroke="#522d52" stroke-width="4" stroke-linejoin="round" />
        <path d="M 52 72 C 56 42, 72 16, 102 12 C 115 10, 124 19, 116 28 C 110 34, 116 52, 126 72 Z"
          fill="url(#mw_wiz_hat_${seq})" stroke="#522d52" stroke-width="4" stroke-linejoin="round" />
        <!-- 帽帶與小星星飾品 -->
        <path d="M 54 64 Q 90 58 125 64 L 126 72 Q 90 66 52 72 Z"
          fill="url(#mw_wiz_gold_${seq})" stroke="#522d52" stroke-width="2.8" stroke-linejoin="round" />
        <polygon points="88,48 91,55 98,55.5 92.5,60 94.5,67 88,63 81.5,67 83.5,60 78,55.5 85,55"
          fill="#fff3b0" stroke="#522d52" stroke-width="2.2" stroke-linejoin="round" />
        <circle cx="114" cy="22" r="5" fill="#fde07a" stroke="#522d52" stroke-width="2.2" />
        <circle cx="72" cy="40" r="3" fill="#fde68a" />
        <circle cx="104" cy="44" r="2.4" fill="#fde68a" />
        <!-- 左小手 -->
        <circle cx="52" cy="134" r="9.5" fill="#fff7e4" stroke="#522d52" stroke-width="3.2" />
        <!-- 右小手與星星魔法棒 -->
        <g class="mw-wand-group">
          <line x1="128" y1="130" x2="152" y2="92" stroke="#a66224" stroke-width="5.5" stroke-linecap="round" />
          <line x1="128" y1="130" x2="152" y2="92" stroke="#f5b841" stroke-width="2.2" stroke-linecap="round" />
          <path d="M 154 76 L 157.5 85.5 L 167 89 L 157.5 92.5 L 154 102 L 150.5 92.5 L 141 89 L 150.5 85.5 Z"
            fill="#fff099" stroke="#522d52" stroke-width="2.4" stroke-linejoin="round" />
          <circle cx="130" cy="131" r="9.5" fill="#fff7e4" stroke="#522d52" stroke-width="3.2" />
        </g>
      </svg>`;
  }

  function getMagicHatSVG(idx) {
    const seq = ++stampSeq;
    const gemColors = ["#f9a86c", "#f5c542", "#c58ae8"];
    const gem = gemColors[idx % gemColors.length];
    return `
      <svg viewBox="0 0 120 130" width="100%" height="100%" aria-hidden="true">
        <defs>
          <linearGradient id="mw_mh_${seq}" x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stop-color="#a87bce" />
            <stop offset="52%" stop-color="#7c4fa3" />
            <stop offset="100%" stop-color="#533073" />
          </linearGradient>
          <linearGradient id="mw_mb_${seq}" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#fde397" />
            <stop offset="50%" stop-color="#f3b03a" />
            <stop offset="100%" stop-color="#d6841c" />
          </linearGradient>
        </defs>
        <ellipse cx="60" cy="103" rx="50" ry="15" fill="#4a2866" stroke="#3c1f54" stroke-width="3.2" />
        <ellipse cx="60" cy="100" rx="50" ry="14" fill="url(#mw_mh_${seq})" stroke="#43235c" stroke-width="3.4" />
        <path d="M 24 98 C 30 62, 43 24, 66 13 C 77 8, 84 18, 77 28 C 72 36, 84 64, 96 98 C 76 105, 44 105, 24 98 Z"
          fill="url(#mw_mh_${seq})" stroke="#43235c" stroke-width="3.6" stroke-linejoin="round" />
        <path d="M 27 86 Q 60 95 93 86 L 96 96 Q 60 105 24 96 Z"
          fill="url(#mw_mb_${seq})" stroke="#43235c" stroke-width="2.6" stroke-linejoin="round" />
        <polygon points="60,77 64,85 73,86 66,91.5 68,100 60,95.5 52,100 54,91.5 47,86 56,85"
          fill="${gem}" stroke="#43235c" stroke-width="2.2" stroke-linejoin="round" />
        <circle cx="77" cy="21" r="4.5" fill="#fde07a" stroke="#43235c" stroke-width="2" />
        <circle cx="48" cy="54" r="3" fill="#fef0a8" opacity="0.9" />
        <path d="M 68 48 L 70 53 L 75 55 L 70 57 L 68 62 L 66 57 L 61 55 L 66 53 Z" fill="#fde68a" />
        <path d="M 41 72 Q 44 50 56 32" fill="none" stroke="#d9bcf0" stroke-width="2.4" stroke-linecap="round" opacity="0.55" />
      </svg>`;
  }

  function getSettingsHatSVG() {
    return `
      <svg class="mw-gear-svg" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="44" fill="#fff6e2" stroke="#d69847" stroke-width="3.5" />
        <path d="M 18 68 Q 50 56 82 68 Q 50 78 18 68 Z" fill="#8457ab" stroke="#4f2d56" stroke-width="3.6" stroke-linejoin="round" />
        <path d="M 31 65 C 35 46, 44 26, 59 19 C 65 17, 70 22, 66 28 C 62 34, 65 48, 70 65 Z" fill="#9264b8" stroke="#4f2d56" stroke-width="3.6" stroke-linejoin="round" />
        <path d="M 32 59 Q 50 54 69 59 L 70 65 Q 50 61 31 65 Z" fill="#f5b841" stroke="#4f2d56" stroke-width="2.4" />
        <polygon points="50,49 52.6,55 59,55.5 54,59.5 55.6,66 50,62.5 44.4,66 46,59.5 41,55.5 47.4,55" fill="#fff3b0" stroke="#4f2d56" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M 24 34 L 26 39 L 31 41 L 26 43 L 24 48 L 22 43 L 17 41 L 22 39 Z" fill="#f3ad3a" />
        <circle cx="77" cy="36" r="3" fill="#eb8467" />
      </svg>`;
  }

  /* =========================================================
     3. 畫框、獎章、閃光與成就匯出（完整符合 baby-stamp-theme 規範）
     ========================================================= */
  function getWizardCornerSVG(posClass, transformAttr, gid) {
    return `
      <svg class="wood-corner ${posClass}" viewBox="0 0 44 44" overflow="visible">
        <defs>
          <linearGradient id="${gid}_g" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fff4bf" />
            <stop offset="45%" stop-color="#f3b644" />
            <stop offset="100%" stop-color="#c4781c" />
          </linearGradient>
        </defs>
        <g${transformAttr ? ` transform="${transformAttr}"` : ""}>
          <path d="M 3.5 4.2 L 21 3.2 L 21 17.5 L 17.5 17.5 L 17.5 21 L 3.2 21 Z"
            fill="#d9964e" stroke="#5a3350" stroke-width="2.1" stroke-linejoin="round" />
          <path d="M 39 3 C 41.5 3, 41.8 6.4, 39.6 9.4 C 35 15.2, 28 16.5, 23.6 21 C 19.2 25.5, 15.2 35, 9.4 39.6 C 6.4 41.8, 3 41.5, 3 39 C 2.8 25.4, 5.2 15.4, 10.4 10.4 C 15.4 5.2, 25.4 2.8, 39 3 Z"
            fill="url(#${gid}_g)" stroke="#5a3350" stroke-width="2" stroke-linejoin="round" />
          <circle cx="16.5" cy="16.5" r="7.5" fill="#8d62b2" stroke="#5a3350" stroke-width="1.8" />
          <path d="M 16.5 11.2 Q 17.6 15.4, 21.8 16.5 Q 17.6 17.6, 16.5 21.8 Q 15.4 17.6, 11.2 16.5 Q 15.4 15.4, 16.5 11.2 Z"
            fill="#fff1a6" stroke="#5a3350" stroke-width="1.1" stroke-linejoin="round" />
          <circle cx="34.5" cy="7.2" r="2.2" fill="#fff2b2" stroke="#5a3350" stroke-width="1.1" />
          <circle cx="7.2" cy="34.5" r="2.2" fill="#fff2b2" stroke="#5a3350" stroke-width="1.1" />
        </g>
      </svg>`;
  }

  function getFrameHTML(context = "history") {
    ensureThemeStyle();
    const seq = ++frameSeq;
    return `
      <div class="history-glass-layer" aria-hidden="true"></div>
      <div class="history-wood-frame" aria-hidden="true">
        <svg class="wood-rail-top" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <path vector-effect="non-scaling-stroke" d="M 0 3 C 62 1, 130 5, 198 2 C 244 1, 276 4, 300 3 L 300 15 C 246 16, 180 12, 114 15 C 66 17, 28 13, 0 15 Z"
            fill="#d99750" stroke="#5a3350" stroke-width="2.4" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 16 7 L 284 7" fill="none" stroke="#fce29a" stroke-width="1.6" stroke-dasharray="14 8 3 8" stroke-linecap="round" />
        </svg>
        <svg class="wood-rail-bottom" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <path vector-effect="non-scaling-stroke" d="M 0 3 C 66 5, 138 1, 206 4 C 248 6, 278 2, 300 4 L 300 15 C 242 13, 178 17, 110 14 C 62 12, 26 16, 0 14 Z"
            fill="#ce8a44" stroke="#5a3350" stroke-width="2.4" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 16 10 L 284 10" fill="none" stroke="#fce29a" stroke-width="1.5" stroke-dasharray="14 8 3 8" stroke-linecap="round" />
        </svg>
        <svg class="wood-rail-left" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <path vector-effect="non-scaling-stroke" d="M 3 0 C 1 64, 5 132, 2 200 C 1 246, 4 278, 3 300 L 15 300 C 16 244, 12 178, 15 112 C 17 64, 13 28, 15 0 Z"
            fill="#d5924c" stroke="#5a3350" stroke-width="2.4" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 8 16 L 8 284" fill="none" stroke="#fce29a" stroke-width="1.5" stroke-dasharray="14 8 3 8" stroke-linecap="round" />
        </svg>
        <svg class="wood-rail-right" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <path vector-effect="non-scaling-stroke" d="M 3 0 C 5 66, 1 136, 4 204 C 6 248, 2 278, 4 300 L 15 300 C 13 242, 17 176, 14 108 C 12 62, 16 26, 14 0 Z"
            fill="#ca8540" stroke="#5a3350" stroke-width="2.4" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 10 16 L 10 284" fill="none" stroke="#fce29a" stroke-width="1.5" stroke-dasharray="14 8 3 8" stroke-linecap="round" />
        </svg>
        ${getWizardCornerSVG("wood-corner-tl", "", `mwf_${seq}_tl`)}
        ${getWizardCornerSVG("wood-corner-tr", "translate(44,0) scale(-1,1)", `mwf_${seq}_tr`)}
        ${getWizardCornerSVG("wood-corner-bl", "translate(0,44) scale(1,-1)", `mwf_${seq}_bl`)}
        ${getWizardCornerSVG("wood-corner-br", "translate(44,44) scale(-1,-1)", `mwf_${seq}_br`)}
      </div>`;
  }

  function getMedalHTML(count) {
    const seq = ++medalSeq;
    const textStr = String(count ?? 0);
    const fontSize = textStr.length >= 3 ? 20 : (textStr.length === 2 ? 25 : 29);
    return `
      <div class="history-medal-badge" aria-label="當日獲得 ${escapeHTML(textStr)} 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <linearGradient id="mw_md_g_${seq}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fff0a6" />
              <stop offset="55%" stop-color="#f5b841" />
              <stop offset="100%" stop-color="#d68320" />
            </linearGradient>
          </defs>
          <path d="M 33 68 L 20 105 L 34 99 L 43 109 L 51 71 Z" fill="#eb8467" stroke="#542f52" stroke-width="3.4" stroke-linejoin="round" />
          <path d="M 63 68 L 76 105 L 62 99 L 53 109 L 45 71 Z" fill="#9569ba" stroke="#542f52" stroke-width="3.4" stroke-linejoin="round" />
          <circle cx="48" cy="51" r="32" fill="url(#mw_md_g_${seq})" stroke="#542f52" stroke-width="3.6" />
          <circle cx="48" cy="51" r="24.5" fill="#fff7dc" stroke="#d48926" stroke-width="2.2" stroke-dasharray="4 3" />
          <path d="M 27 25 Q 48 18 69 25 Q 48 31 27 25 Z" fill="#8255a8" stroke="#542f52" stroke-width="2.8" stroke-linejoin="round" />
          <path d="M 36 23 C 39 12, 46 4, 57 3 C 60 3, 62 6, 59 9 C 56 12, 58 18, 61 23 Z" fill="#9668be" stroke="#542f52" stroke-width="2.8" stroke-linejoin="round" />
          <path d="M 37 20 Q 48 17 60 20" fill="none" stroke="#fde07a" stroke-width="3" stroke-linecap="round" />
          <text x="48" y="52" text-anchor="middle" dominant-baseline="central"
            fill="#542f52" font-size="${fontSize}" font-weight="900"
            font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">${escapeHTML(textStr)}</text>
        </svg>
      </div>`;
  }

  function getZeroMedalHTML() {
    const seq = ++medalSeq;
    return `
      <div class="history-medal-badge history-medal-zero" aria-label="當日獲得 0 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <linearGradient id="mw_zm_${seq}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#f3eaf8" />
              <stop offset="100%" stop-color="#d5c2df" />
            </linearGradient>
          </defs>
          <path d="M 33 68 L 20 105 L 34 99 L 43 109 L 51 71 Z" fill="#cbb7d8" stroke="#542f52" stroke-width="3.4" stroke-linejoin="round" />
          <path d="M 63 68 L 76 105 L 62 99 L 53 109 L 45 71 Z" fill="#d9c3ac" stroke="#542f52" stroke-width="3.4" stroke-linejoin="round" />
          <circle cx="48" cy="51" r="32" fill="url(#mw_zm_${seq})" stroke="#542f52" stroke-width="3.6" />
          <circle cx="48" cy="51" r="24.5" fill="#fdf9f3" stroke="#9d85a8" stroke-width="2.2" stroke-dasharray="4 3" />
          <path d="M 41 16 C 45 11, 55 11, 57 18 C 52 15, 46 16, 41 16 Z" fill="#f5c663" stroke="#542f52" stroke-width="2" />
          <text x="48" y="52" text-anchor="middle" dominant-baseline="central"
            fill="#6c5675" font-size="28" font-weight="900"
            font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">0</text>
        </svg>
      </div>`;
  }

  function getCornerFlashSVG(idx = 0) {
    const gid = `mw_flash_${idx}_${++flashSeq}`;
    return `
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <defs>
          <radialGradient id="${gid}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#fffef4" stop-opacity="1" />
            <stop offset="45%" stop-color="#fde07a" stop-opacity="0.95" />
            <stop offset="76%" stop-color="#c38ef0" stop-opacity="0.45" />
            <stop offset="100%" stop-color="#c38ef0" stop-opacity="0" />
          </radialGradient>
        </defs>
        <circle cx="30" cy="30" r="24" fill="url(#${gid})" />
        <path d="M30 2 L35 23 L58 30 L35 37 L30 58 L25 37 L2 30 L25 23 Z" fill="#fff7cc" />
        <path d="M30 10 L32.5 26.5 L50 30 L32.5 33.5 L30 50 L27.5 33.5 L10 30 L27.5 26.5 Z" fill="#ffffff" />
      </svg>`;
  }

  async function drawExportBackground(ctx, width, height, helpers) {
    if (BG_MEDIA.enabled && BG_MEDIA.poster && typeof helpers?.loadImage === "function") {
      const posterImg = await helpers.loadImage(BG_MEDIA.poster);
      if (posterImg && posterImg.width > 0 && posterImg.height > 0) {
        const s = Math.max(width / posterImg.width, height / posterImg.height);
        const dw = posterImg.width * s;
        const dh = posterImg.height * s;
        ctx.drawImage(posterImg, (width - dw) / 2, (height - dh) / 2, dw, dh);
        return;
      }
    }

    const grad = ctx.createLinearGradient(0, 0, width * 0.25, height);
    grad.addColorStop(0, "#fff8ec");
    grad.addColorStop(0.52, "#fdf1dc");
    grad.addColorStop(1, "#fbe8cf");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const glow1 = ctx.createRadialGradient(width * 0.16, height * 0.14, 10, width * 0.16, height * 0.14, width * 0.55);
    glow1.addColorStop(0, "rgba(254, 224, 168, 0.55)");
    glow1.addColorStop(1, "rgba(254, 224, 168, 0)");
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, width, height);

    const glow2 = ctx.createRadialGradient(width * 0.85, height * 0.35, 10, width * 0.85, height * 0.35, width * 0.5);
    glow2.addColorStop(0, "rgba(229, 204, 246, 0.38)");
    glow2.addColorStop(1, "rgba(229, 204, 246, 0)");
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    for (let y = 32; y < height; y += 92) {
      for (let x = 30; x < width; x += 96) {
        const ox = ((y / 92) % 2) * 38;
        const px = x + ox;
        if (px > width - 14) continue;
        ctx.fillStyle = (Math.floor(x + y) % 3 === 0) ? "rgba(181, 138, 214, 0.28)" : "rgba(245, 184, 65, 0.34)";
        ctx.beginPath();
        ctx.moveTo(px, y - 6);
        ctx.quadraticCurveTo(px + 1.5, y - 1.5, px + 6, y);
        ctx.quadraticCurveTo(px + 1.5, y + 1.5, px, y + 6);
        ctx.quadraticCurveTo(px - 1.5, y + 1.5, px - 6, y);
        ctx.quadraticCurveTo(px - 1.5, y - 1.5, px, y - 6);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  async function drawExportAchievementCard(ctx, rect, info, helpers) {
    const { x, y, width, height, radius = 18 } = rect;
    const isSimple = Boolean(info?.isSimpleGoal);

    ctx.save();
    ctx.shadowColor = isSimple ? "rgba(184, 108, 130, 0.22)" : "rgba(196, 130, 32, 0.2)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    helpers.drawRoundRect(ctx, x, y, width, height, radius);
    const bgGrad = ctx.createLinearGradient(x, y, x + width, y + height);
    if (isSimple) {
      bgGrad.addColorStop(0, "#fff9f5");
      bgGrad.addColorStop(0.55, "#fde6dc");
      bgGrad.addColorStop(1, "#f4dff8");
    } else {
      bgGrad.addColorStop(0, "#fffdf4");
      bgGrad.addColorStop(0.58, "#feefc9");
      bgGrad.addColorStop(1, "#f8dfad");
    }
    ctx.fillStyle = bgGrad;
    ctx.fill();
    ctx.restore();

    ctx.save();
    helpers.drawRoundRect(ctx, x, y, width, height, radius);
    ctx.clip();
    ctx.fillStyle = isSimple ? "#b86c82" : "#c97f1d";
    ctx.fillRect(x, y, 6, height);

    const sx = x + width - 18;
    const sy = y + 16;
    ctx.fillStyle = isSimple ? "rgba(184, 108, 130, 0.28)" : "rgba(224, 152, 36, 0.34)";
    ctx.beginPath();
    ctx.moveTo(sx, sy - 6);
    ctx.quadraticCurveTo(sx + 1.4, sy - 1.4, sx + 6, sy);
    ctx.quadraticCurveTo(sx + 1.4, sy + 1.4, sx, sy + 6);
    ctx.quadraticCurveTo(sx - 1.4, sy + 1.4, sx - 6, sy);
    ctx.quadraticCurveTo(sx - 1.4, sy - 1.4, sx, sy - 6);
    ctx.fill();
    ctx.restore();

    helpers.drawRoundRect(ctx, x + 1, y + 1, width - 2, height - 2, radius - 1);
    ctx.strokeStyle = isSimple ? "#d9959e" : "#e2a743";
    ctx.lineWidth = 2;
    ctx.stroke();

    return isSimple
      ? {
          titleColor: "#5d2d45",
          metaColor: "#844564",
          tagBg: "rgba(255, 250, 252, 0.88)",
          tagBorder: "rgba(217, 149, 158, 0.5)",
          tagColor: "#8c3f62",
          badgeBg: "#fff9fa",
          badgeBorder: "#d9959e",
          badgeShadow: "rgba(184, 108, 130, 0.24)"
        }
      : {
          titleColor: "#5a3418",
          metaColor: "#845026",
          tagBg: "rgba(255, 252, 242, 0.88)",
          tagBorder: "rgba(226, 167, 67, 0.5)",
          tagColor: "#8f4e16",
          badgeBg: "#fffdf5",
          badgeBorder: "#e2a743",
          badgeShadow: "rgba(196, 130, 32, 0.26)"
        };
  }

  async function drawExportFrame(ctx, rect, helpers) {
    ctx.save();
    helpers.drawRoundRect(ctx, rect.x + 11, rect.y + 11, rect.width - 22, rect.height - 22, 10);
    ctx.clip();
    const sheen = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.width * 0.7, rect.y + rect.height);
    sheen.addColorStop(0, "rgba(255, 244, 214, 0.28)");
    sheen.addColorStop(0.52, "rgba(246, 228, 255, 0.14)");
    sheen.addColorStop(1, "rgba(255, 236, 198, 0.24)");
    ctx.fillStyle = sheen;
    ctx.fillRect(rect.x + 11, rect.y + 11, rect.width - 22, rect.height - 22);
    ctx.restore();

    const wrap = document.createElement("div");
    wrap.innerHTML = getFrameHTML("achievement");
    const parts = [
      { sel: ".wood-rail-top", x: rect.x + 12, y: rect.y, w: rect.width - 24, h: 17, bx: 0, by: 3 },
      { sel: ".wood-rail-bottom", x: rect.x + 12, y: rect.y + rect.height - 17, w: rect.width - 24, h: 17, bx: 0, by: 3 },
      { sel: ".wood-rail-left", x: rect.x, y: rect.y + 12, w: 16, h: rect.height - 24, bx: 3, by: 0 },
      { sel: ".wood-rail-right", x: rect.x + rect.width - 16, y: rect.y + 12, w: 16, h: rect.height - 24, bx: 3, by: 0 },
      { sel: ".wood-corner-tl", x: rect.x - 2, y: rect.y - 2, w: 36, h: 36, bx: 8, by: 8 },
      { sel: ".wood-corner-tr", x: rect.x + rect.width - 34, y: rect.y - 2, w: 36, h: 36, bx: 8, by: 8 },
      { sel: ".wood-corner-bl", x: rect.x - 2, y: rect.y + rect.height - 34, w: 36, h: 36, bx: 8, by: 8 },
      { sel: ".wood-corner-br", x: rect.x + rect.width - 34, y: rect.y + rect.height - 34, w: 36, h: 36, bx: 8, by: 8 }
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
     4. 防刷機制（同任務當日最多判定一次，同步本機與雲端）
     ========================================================= */
  function getLocalRollKey(dateStr) {
    return `mw_rolled_${dateStr}`;
  }

  function hasRolledToday(dateStr, kidId, taskId, bridge) {
    const entryKey = `${kidId}_${taskId}`;
    try {
      const localMap = JSON.parse(localStorage.getItem(getLocalRollKey(dateStr)) || "{}");
      if (localMap && localMap[entryKey]) return true;
    } catch (e) {}
    const cloudMeta = bridge?.getThemeMeta?.("mysticWizardRolled");
    if (cloudMeta && cloudMeta.date === dateStr && cloudMeta.items && cloudMeta.items[entryKey]) {
      return true;
    }
    return false;
  }

  function markRolledToday(dateStr, kidId, taskId, bridge) {
    const entryKey = `${kidId}_${taskId}`;
    try {
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith("mw_rolled_") && k !== getLocalRollKey(dateStr)) {
          localStorage.removeItem(k);
        }
      });
      const localMap = JSON.parse(localStorage.getItem(getLocalRollKey(dateStr)) || "{}");
      localStorage.setItem(getLocalRollKey(dateStr), JSON.stringify({ ...(localMap || {}), [entryKey]: true }));
    } catch (e) {}

    const cloudMeta = bridge?.getThemeMeta?.("mysticWizardRolled");
    const cloudItems = (cloudMeta && cloudMeta.date === dateStr && cloudMeta.items) ? cloudMeta.items : {};
    const finalItems = { ...cloudItems, [entryKey]: true };
    bridge?.setThemeMeta?.("mysticWizardRolled", { date: dateStr, items: finalItems }).catch?.(() => {});
  }

  /* =========================================================
     5. 神秘魔法師三帽盲猜互動動畫
     ========================================================= */
  function spawnMagicBurst(cx, cy, scale = 1) {
    const burst = document.createElement("div");
    burst.className = "mw-magic-burst";
    burst.style.left = `${cx}px`;
    burst.style.top = `${cy}px`;
    if (scale !== 1) burst.style.transform = `scale(${scale})`;

    const colors = ["#fde07a", "#f5a638", "#d29cf5", "#ff9e80", "#fff4b8"];
    const glyphs = ["✦", "✧", "★", "✦", "✧", "✦", "★", "✧"];
    let sparksHTML = "";
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.3;
      const dist = 42 + Math.random() * 24;
      const sx = Math.round(Math.cos(ang) * dist);
      const sy = Math.round(Math.sin(ang) * dist);
      sparksHTML += `<span class="mw-magic-burst-spark" style="--sx:${sx}px;--sy:${sy}px;--sp-c:${colors[i % colors.length]};">${glyphs[i]}</span>`;
    }

    burst.innerHTML = `
      <div class="mw-magic-burst-core"></div>
      <div class="mw-magic-burst-ring"></div>
      ${sparksHTML}`;
    document.body.appendChild(burst);
    setTimeout(() => burst.remove(), 700);
  }

  function setStolenStampHidden(taskId, slotIndex, hidden) {
    let style = document.getElementById("mw-stolen-stamp-style");
    if (!hidden) {
      if (style) style.remove();
      return;
    }
    if (!style) {
      style = document.createElement("style");
      style.id = "mw-stolen-stamp-style";
      document.head.appendChild(style);
    }
    const safeTaskId = cssEscape(taskId);
    style.textContent = `#task-wall-list .task-item[data-task-id="${safeTaskId}"] .stamp-box[data-slot-index="${slotIndex}"] .stamp-offset-wrap { opacity: 0 !important; }`;
  }

  function animateArcMove(el, fromX, fromY, toX, toY, arcHeight, durationMs, { shrinkTo = 1, fadeOut = false } = {}) {
    return new Promise((resolve) => {
      const start = performance.now();
      const tick = (now) => {
        const raw = Math.min(1, (now - start) / durationMs);
        const t = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
        const x = fromX + (toX - fromX) * t;
        const y = fromY + (toY - fromY) * t - Math.sin(Math.PI * t) * arcHeight;
        const rot = Math.sin(Math.PI * t) * 20;
        const sc = 1 + (shrinkTo - 1) * t;
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        el.style.transform = `scale(${sc.toFixed(3)}) rotate(${rot.toFixed(1)}deg)`;
        if (fadeOut && raw > 0.6) {
          el.style.opacity = String(Math.max(0, 1 - (raw - 0.6) / 0.4));
        }
        if (raw < 1) {
          requestAnimationFrame(tick);
        } else {
          el.style.left = `${toX}px`;
          el.style.top = `${toY}px`;
          el.style.transform = `scale(${shrinkTo}) rotate(0deg)`;
          if (fadeOut) el.style.opacity = "0";
          resolve();
        }
      };
      requestAnimationFrame(tick);
    });
  }

  function findLiveStampBox(taskId, slotIndex, fallbackBox) {
    const found = document.querySelector(
      `#task-wall-list .task-item[data-task-id="${cssEscape(taskId)}"] .stamp-box[data-slot-index="${slotIndex}"]`
    );
    return found || fallbackBox;
  }

  function findLiveTaskRow(taskId) {
    return document.querySelector(`#task-wall-list .task-item[data-task-id="${cssEscape(taskId)}"]`);
  }

  async function vanishHatsAndWizard(hatSlots, wizardEl, speechEl, backdrop) {
    speechEl.classList.remove("is-show");
    for (let i = 0; i < hatSlots.length; i++) {
      const h = hatSlots[i];
      const r = h.getBoundingClientRect();
      spawnMagicBurst(r.left + r.width / 2, r.top + r.height / 2, 0.68);
      h.classList.add("is-vanish");
      await sleep(150);
    }
    await sleep(110);
    const wr = wizardEl.getBoundingClientRect();
    spawnMagicBurst(wr.left + wr.width / 2, wr.top + wr.height / 2, 1.05);
    wizardEl.classList.add("is-vanish");
    await sleep(240);
    backdrop.classList.remove("is-visible");
    await sleep(320);
  }

  async function runWizardMagicShow({ task, stamp, slotIndex, boxEl, bridge }) {
    magicShowRunning = true;
    ensureThemeStyle();
    document.body.classList.add("mw-stage-lock", "theme-stage-lock");

    // 動畫期間攔截滑動、滾輪、鍵盤與非選帽區域點擊
    const blockEvent = (e) => {
      if (e.target && e.target.closest && e.target.closest(".mw-hat-slot.is-selectable")) return;
      e.preventDefault();
      e.stopPropagation();
    };

    const stage = document.createElement("div");
    stage.className = "mw-magic-stage";
    stage.innerHTML = `
      <div class="mw-stage-backdrop" id="mw-stage-backdrop"></div>
      <div class="mw-stage-center" id="mw-stage-center">
        <div class="mw-speech-pill" id="mw-speech-pill">嘿嘿～神秘魔法師登場！</div>
        <div class="mw-wizard-wrap" id="mw-wizard-wrap">
          ${getWizardCharacterSVG()}
        </div>
        <div class="mw-hats-arena" id="mw-hats-arena">
          ${[0, 1, 2].map((i) => `
            <div class="mw-hat-slot" data-hat-id="${i}">
              <div class="mw-hat-shadow"></div>
              <div class="mw-hat-under-stamp"></div>
              <div class="mw-hat-body">${getMagicHatSVG(i)}</div>
            </div>`).join("")}
        </div>
      </div>`;

    document.body.appendChild(stage);
    window.addEventListener("touchmove", blockEvent, { passive: false, capture: true });
    window.addEventListener("wheel", blockEvent, { passive: false, capture: true });
    window.addEventListener("keydown", blockEvent, { capture: true });

    const backdrop = stage.querySelector("#mw-stage-backdrop");
    const speechEl = stage.querySelector("#mw-speech-pill");
    const wizardEl = stage.querySelector("#mw-wizard-wrap");
    const hatSlots = [...stage.querySelectorAll(".mw-hat-slot")];

    const stampHTML = bridge.renderStampHTML(stamp);
    let extraStamps = 0;
    let flyingStamp = null;

    const setSpeech = (text) => {
      speechEl.textContent = text;
      speechEl.classList.add("is-show");
    };

    try {
      // 1. 先讓剛蓋下的圖章顯示一瞬間
      await sleep(320);

      // 2. 神秘魔法師登場
      backdrop.classList.add("is-visible");
      await sleep(140);
      wizardEl.classList.add("is-in");
      const wizRect0 = wizardEl.getBoundingClientRect();
      spawnMagicBurst(wizRect0.left + wizRect0.width / 2, wizRect0.top + wizRect0.height / 2, 1.15);
      setSpeech("嘿嘿～神秘魔法師登場！");
      await sleep(700);

      // 3. 魔法師拿走剛剛蓋下的這個圖章，圖章飛入魔法師手中並隱藏不見
      wizardEl.classList.add("pose-steal");
      setSpeech("我把這個圖章收起來囉✨");
      const liveBox = findLiveStampBox(task.id, slotIndex, boxEl);
      const startRect = liveBox
        ? liveBox.getBoundingClientRect()
        : { left: window.innerWidth / 2 - 24, top: window.innerHeight * 0.65, width: 48, height: 48 };
      const startX = startRect.left + startRect.width / 2;
      const startY = startRect.top + startRect.height / 2;

      setStolenStampHidden(task.id, slotIndex, true);
      spawnMagicBurst(startX, startY, 0.85);

      flyingStamp = document.createElement("div");
      flyingStamp.className = "mw-flying-stamp";
      flyingStamp.innerHTML = stampHTML;
      flyingStamp.style.left = `${startX}px`;
      flyingStamp.style.top = `${startY}px`;
      stage.appendChild(flyingStamp);

      const wizRect = wizardEl.getBoundingClientRect();
      const wizHandX = wizRect.left + wizRect.width / 2;
      const wizHandY = wizRect.top + wizRect.height * 0.66;
      await animateArcMove(flyingStamp, startX, startY, wizHandX, wizHandY, 44, 660, { shrinkTo: 0.2, fadeOut: true });
      spawnMagicBurst(wizHandX, wizHandY, 0.78);
      flyingStamp.remove();
      flyingStamp = null;
      wizardEl.classList.remove("pose-steal");
      await sleep(260);

      // 4. 魔法師直接變出三頂尖魔法帽（不移動、不洗牌，直接盲猜）
      const winningHatId = Math.floor(Math.random() * 3);
      const winHatEl = hatSlots[winningHatId];
      const winUnderStamp = winHatEl.querySelector(".mw-hat-under-stamp");
      winUnderStamp.innerHTML = stampHTML;

      for (let i = 0; i < hatSlots.length; i++) {
        hatSlots[i].classList.add("is-shown");
        const hr = hatSlots[i].getBoundingClientRect();
        spawnMagicBurst(hr.left + hr.width / 2, hr.top + hr.height / 2, 0.62);
        await sleep(140);
      }
      await sleep(220);

      // 5. 僅在此階段開放點擊三頂帽子
      setSpeech("圖章藏在哪一頂魔法帽裡？直接猜猜看！");
      hatSlots.forEach((el) => el.classList.add("is-selectable"));

      const pickedHatId = await new Promise((resolve) => {
        const onPick = (e) => {
          const slot = e.currentTarget;
          const id = Number(slot.dataset.hatId);
          hatSlots.forEach((el) => {
            el.classList.remove("is-selectable");
            el.removeEventListener("click", onPick);
          });
          resolve(id);
        };
        hatSlots.forEach((el) => el.addEventListener("click", onPick));
      });

      // 6. 揭曉結果（再次鎖定全部操作）
      const pickedHatEl = hatSlots[pickedHatId];
      const isCorrect = pickedHatId === winningHatId;

      if (isCorrect) {
        // === 猜對流程 ===
        winUnderStamp.classList.add("is-visible");
        pickedHatEl.classList.add("is-lifted");
        wizardEl.classList.add("pose-happy");
        setSpeech("太厲害了！猜對囉✨ 魔法加碼！");
        if (navigator.vibrate) navigator.vibrate([35, 30, 70]);
        await sleep(580);

        // 6A-1. 帽子裡的圖章出現魔法特效並消失
        const stampRectInHat = winUnderStamp.getBoundingClientRect();
        spawnMagicBurst(stampRectInHat.left + stampRectInHat.width / 2, stampRectInHat.top + stampRectInHat.height / 2, 1.05);
        winUnderStamp.classList.add("is-vanish");
        await sleep(600);

        // 6A-2. 帽子與魔法師陸續消失
        await vanishHatsAndWizard(hatSlots, wizardEl, speechEl, backdrop);

        // 6A-3. 原本的蓋章格出現同樣的魔法特效，圖章回到原本的格子裡
        const currentOrigBox = findLiveStampBox(task.id, slotIndex, boxEl);
        if (currentOrigBox) {
          currentOrigBox.scrollIntoView({ behavior: "smooth", block: "center" });
          await sleep(160);
          const origRect = currentOrigBox.getBoundingClientRect();
          spawnMagicBurst(origRect.left + origRect.width / 2, origRect.top + origRect.height / 2, 1.05);
          await sleep(220);
          setStolenStampHidden(task.id, slotIndex, false);
          currentOrigBox.classList.add("mw-stamp-return-pop");
          setTimeout(() => currentOrigBox.classList.remove("mw-stamp-return-pop"), 520);
        } else {
          setStolenStampHidden(task.id, slotIndex, false);
        }
        await sleep(540);

        // 6A-4. 在原本的任務泡泡下方出現一樣的魔法特效，變出「魔法加碼」單次任務並蓋上魔法師專屬 Logo 章
        const origRow = findLiveTaskRow(task.id);
        if (origRow) {
          const r = origRow.getBoundingClientRect();
          spawnMagicBurst(r.left + r.width / 2, Math.min(window.innerHeight - 60, r.bottom + 38), 1.32);
        }
        await sleep(220);

        const bonusRes = await bridge.grantBonusTaskAndStamp({
          afterTaskId: task.id,
          taskName: "魔法加碼",
          guardianId: stamp.guardianId,
          date: stamp.date,
          themeId: THEME_ID,
          themeStampId: "wizard-logo"
        });

        if (bonusRes && bonusRes.taskId) {
          extraStamps = 1;
          const bonusRow = findLiveTaskRow(bonusRes.taskId);
          if (bonusRow) {
            bonusRow.classList.add("mw-bonus-appear");
            bonusRow.scrollIntoView({ behavior: "smooth", block: "center" });
            const bonusBox = bonusRow.querySelector(".stamp-box");
            if (bonusBox) {
              setTimeout(() => {
                const bRect = bonusBox.getBoundingClientRect();
                spawnMagicBurst(bRect.left + bRect.width / 2, bRect.top + bRect.height / 2, 0.95);
              }, 160);
            }
            setTimeout(() => bonusRow.classList.remove("mw-bonus-appear"), 650);
          }
          await sleep(660);
          bridge.showToast("✨ 猜對了！獲得「魔法加碼」1 章！");
        }
      } else {
        // === 猜錯流程 ===
        pickedHatEl.classList.add("is-lifted");
        wizardEl.classList.add("pose-oops");
        const puff = document.createElement("div");
        puff.className = "mw-empty-puff";
        puff.innerHTML = `<svg viewBox="0 0 60 60" width="100%" height="100%"><circle cx="24" cy="34" r="11" fill="#fff7e6" opacity="0.85"/><circle cx="37" cy="30" r="13" fill="#f3e5fb" opacity="0.85"/><circle cx="30" cy="22" r="9" fill="#fffdf6" opacity="0.9"/></svg>`;
        pickedHatEl.appendChild(puff);
        setSpeech("哎呀～這頂是空的！圖章在這裡喔！");
        await sleep(760);

        // 正確的帽子傾斜倒出原本的圖章
        winHatEl.classList.add("is-pouring");
        await sleep(190);
        winUnderStamp.classList.add("is-visible", "is-poured");
        await sleep(360);

        const winRect = winUnderStamp.getBoundingClientRect();
        const fromX = winRect.left + winRect.width / 2;
        const fromY = winRect.top + winRect.height / 2;
        winUnderStamp.classList.remove("is-visible", "is-poured");

        flyingStamp = document.createElement("div");
        flyingStamp.className = "mw-flying-stamp";
        flyingStamp.innerHTML = stampHTML;
        flyingStamp.style.left = `${fromX}px`;
        flyingStamp.style.top = `${fromY}px`;
        stage.appendChild(flyingStamp);

        // 同步讓帽子與魔法師陸續消失，圖章一抵達原格即刻落地還原不卡頓
        const currentOrigBox = findLiveStampBox(task.id, slotIndex, boxEl);
        const destRect = currentOrigBox
          ? currentOrigBox.getBoundingClientRect()
          : startRect;
        const destX = destRect.left + destRect.width / 2;
        const destY = destRect.top + destRect.height / 2;

        const vanishPromise = vanishHatsAndWizard(hatSlots, wizardEl, speechEl, backdrop);
        const flyAndLandPromise = animateArcMove(flyingStamp, fromX, fromY, destX, destY, 46, 660).then(() => {
          if (flyingStamp) {
            flyingStamp.remove();
            flyingStamp = null;
          }
          setStolenStampHidden(task.id, slotIndex, false);
          const landedBox = findLiveStampBox(task.id, slotIndex, boxEl);
          if (landedBox) {
            spawnMagicBurst(destX, destY, 0.85);
            landedBox.classList.add("mw-stamp-return-pop");
            setTimeout(() => landedBox.classList.remove("mw-stamp-return-pop"), 500);
          }
        });

        await Promise.all([vanishPromise, flyAndLandPromise]);
        await sleep(220);
        bridge.showToast("原圖章已回到集章框囉！");
      }
    } finally {
      setStolenStampHidden(task.id, slotIndex, false);
      if (flyingStamp) flyingStamp.remove();
      stage.remove();
      window.removeEventListener("touchmove", blockEvent, { capture: true });
      window.removeEventListener("wheel", blockEvent, { capture: true });
      window.removeEventListener("keydown", blockEvent, { capture: true });
      document.body.classList.remove("mw-stage-lock", "theme-stage-lock");
      magicShowRunning = false;
    }


    return { extraStamps };
  }

  function onAfterStamp({ task, stamp, slotIndex, boxEl, bridge }) {
    if (!isThemeActive()) return null;
    if (magicShowRunning) return null;
    if (!task || !stamp || !bridge) return null;

    // 觸發範圍：限當天的單章任務（週期、成就、單次皆可；排除加碼任務本身）
    const ctx = bridge.getContext();
    if (stamp.date !== ctx.today) return null;
    if (Number(task.stampCount) !== 1 || slotIndex !== 0) return null;
    if (task.themeBonus) return null;

    // 防刷機制：同一任務當天最多判定一次
    if (hasRolledToday(stamp.date, stamp.kidId, task.id, bridge)) {
      return null;
    }
    markRolledToday(stamp.date, stamp.kidId, task.id, bridge);

    // 五分之二（40%）機率觸發
    if (Math.random() >= TRIGGER_PROBABILITY) {
      return null;
    }

    return runWizardMagicShow({ task, stamp, slotIndex, boxEl, bridge });
  }

  /* =========================================================
     6. 跨日動畫前：魔法能量流散消失，變為一般任務泡泡
     ========================================================= */
  async function beforeMidnightTransition({ listEl, scale = 1 } = {}) {
    if (!isThemeActive() || !listEl) return;
    const bonusRows = [...listEl.querySelectorAll(`.task-item[data-theme-bonus="${THEME_ID}"]:not(.magic-energy-dissipated)`)];
    if (bonusRows.length === 0) return;

    const dur = Math.round(780 * Math.min(1.4, Math.max(0.6, scale * 0.55)));
    const moteColors = ["#fde07a", "#f5a638", "#d29cf5", "#ffaf87"];
    const motes = [];

    bonusRows.forEach((row) => {
      const rect = row.getBoundingClientRect();
      row.classList.add("magic-energy-dissipating");
      for (let i = 0; i < 16; i++) {
        const mote = document.createElement("span");
        mote.className = "mw-dissipate-mote";
        const px = Math.random() * Math.max(60, rect.width - 16) + 8;
        const py = Math.random() * Math.max(30, rect.height - 12) + 6;
        const mx = Math.round((Math.random() - 0.5) * 38);
        const my = -Math.round(24 + Math.random() * 36);
        mote.style.left = `${Math.round(rect.left + px)}px`;
        mote.style.top = `${Math.round(rect.top + py)}px`;
        mote.style.background = moteColors[i % moteColors.length];
        mote.style.boxShadow = `0 0 8px ${moteColors[i % moteColors.length]}`;
        mote.style.setProperty("--mx", `${mx}px`);
        mote.style.setProperty("--my", `${my}px`);
        mote.style.setProperty("--m-dur", `${dur}ms`);
        document.body.appendChild(mote);

        motes.push(mote);
      }
    });

    await sleep(dur + 80);
    motes.forEach((m) => m.remove());
    bonusRows.forEach((row) => {
      row.classList.remove("magic-energy-dissipating");
      row.classList.add("magic-energy-dissipated");
    });
  }

  /* =========================================================
     7. 執行期背景、可選影片底圖與設定圖示掛載
     ========================================================= */
  function syncSettingsIcon() {
    const btn = document.getElementById("btn-open-settings");
    if (!btn) return;
    if (!btn.querySelector(".mw-gear-svg")) {
      btn.insertAdjacentHTML("beforeend", getSettingsHatSVG());
    }
  }

  function syncBackgroundMedia() {
    const active = isThemeActive();
    if (!active) {
      if (bgVideoEl) {
        try {
          bgVideoEl.pause();
          bgVideoEl.removeAttribute("src");
          bgVideoEl.load();
        } catch (e) {}
      }
      if (bgLayerEl) {
        bgLayerEl.remove();
        bgLayerEl = null;
        bgVideoEl = null;
      }
      return;
    }

    if (!bgLayerEl) {
      bgLayerEl = document.createElement("div");
      bgLayerEl.className = "mw-bg-layer";
      if (BG_MEDIA.hideSvgSceneOnVideo) bgLayerEl.classList.add("hide-svg-scene");
      bgLayerEl.setAttribute("aria-hidden", "true");

      const ambientStars = [
        { top: "12%", left: "10%", size: 16, dur: "6.4s", delay: "0s" },
        { top: "24%", left: "86%", size: 14, dur: "7.2s", delay: "1.2s" },
        { top: "54%", left: "8%", size: 12, dur: "8.1s", delay: "0.7s" },
        { top: "70%", left: "89%", size: 17, dur: "6.9s", delay: "2.1s" },
        { top: "86%", left: "22%", size: 13, dur: "7.6s", delay: "1.5s" }
      ];

      bgLayerEl.innerHTML = `
        <div class="mw-bg-ambient">
          ${ambientStars.map((s) => `<span class="mw-ambient-star" style="top:${s.top};left:${s.left};font-size:${s.size}px;--dur:${s.dur};--delay:${s.delay};">✦</span>`).join("")}
        </div>`;

      if (BG_MEDIA.enabled) {
        if (BG_MEDIA.poster) {
          const poster = document.createElement("img");
          poster.className = "mw-bg-poster";
          poster.alt = "";
          poster.onload = () => poster.classList.add("is-loaded");
          poster.onerror = () => poster.remove();
          poster.src = BG_MEDIA.poster;
          bgLayerEl.appendChild(poster);
        }
        if (BG_MEDIA.video) {
          const video = document.createElement("video");
          video.className = "mw-bg-video";
          video.autoplay = true;
          video.muted = true;
          video.loop = true;
          video.playsInline = true;
          video.preload = "metadata";
          video.addEventListener("loadeddata", () => {
            if (bgLayerEl) bgLayerEl.classList.add("has-video-bg");
            syncVideoPlayback();
          });
          video.addEventListener("error", () => {
            video.remove();
            if (bgVideoEl === video) bgVideoEl = null;
          });
          video.src = BG_MEDIA.video;
          bgVideoEl = video;
          bgLayerEl.appendChild(video);
        }
      }

      document.body.prepend(bgLayerEl);
    }

    syncVideoPlayback();
  }

  function syncVideoPlayback() {
    if (!bgVideoEl) return;
    const shouldPause = !isThemeActive()
      || document.hidden
      || document.body.classList.contains("midnight-lock")
      || prefersReducedMotion();
    if (shouldPause) {
      try { bgVideoEl.pause(); } catch (e) {}
    } else {
      bgVideoEl.play().catch(() => {});
    }
  }

  function initRuntime() {
    if (runtimeInitialized) return;
    runtimeInitialized = true;
    ensureThemeStyle();
    syncSettingsIcon();
    syncBackgroundMedia();

    themeObserver = new MutationObserver(() => {
      ensureThemeStyle();
      syncSettingsIcon();
      syncBackgroundMedia();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"]
    });

    midnightObserver = new MutationObserver(syncVideoPlayback);
    midnightObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ["class"]
    });

    document.addEventListener("visibilitychange", syncVideoPlayback);
  }

  window.registerBabyStampTheme(THEME_ID, {
    getFrameHTML,
    getMedalHTML,
    getZeroMedalHTML,
    getCornerFlashSVG,
    drawExportBackground,
    drawExportAchievementCard,
    drawExportFrame,
    renderThemeStamp,
    onAfterStamp,
    beforeMidnightTransition
  });

  initRuntime();
})();
