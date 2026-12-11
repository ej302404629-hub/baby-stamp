(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  const THEME_ID = "cat-daily";
  const BG_MEDIA = {
    enabled: false, // 若日後想加入背景循環影片，改為 true 並放入 bg.mp4 / bg-poster.jpg
    video: "themes/cat-daily/bg.mp4",
    poster: "themes/cat-daily/bg-poster.jpg",
    hideSvgSceneOnVideo: true
  };

  let frameSeq = 0;
  let medalSeq = 0;
  let flashSeq = 0;
  let runtimeInitialized = false;

  // 互動貓咪執行狀態
  let themeActive = false;
  let rafId = 0;
  let lastFrameTs = 0;
  let groundLayerEl = null;
  let taskObserver = null;
  let bodyObserver = null;
  let docObserver = null;
  let cats = [];
  let reduceMotion = false;

  const CAT_W = 48;
  const CAT_H = 40;
  const PERCH_TOP_OFFSET = -30;
  const BREEDS = ["orange", "tuxedo", "shorthair"];

  function escapeHTML(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function isThemeActive() {
    return document.documentElement.getAttribute("data-theme") === THEME_ID;
  }

  function isMidnightLocked() {
    return document.body.classList.contains("midnight-lock");
  }

  /* =========================================================
     注入動態樣式（設定貓頭按鈕、三隻互動貓咪動畫、無障礙降動）
     ========================================================= */
  function ensureThemeStyle() {
    let style = document.getElementById("cat-daily-anim-style");
    if (!style) {
      style = document.createElement("style");
      style.id = "cat-daily-anim-style";
      document.head.appendChild(style);
    }
    style.textContent = `
      /* --- 設定按鈕：慵懶打瞌睡貓咪大頭 --- */
      html[data-theme="cat-daily"] #btn-open-settings > svg:not(.cat-daily-settings-svg),
      html[data-theme="cat-daily"] .inline-gear-icon > svg:not(.cat-daily-settings-svg) {
        display: none !important;
      }

      html[data-theme="cat-daily"] .cat-daily-settings-svg {
        display: block;
        width: 34px;
        height: 34px;
        overflow: visible;
        filter: drop-shadow(0 2px 3px rgba(51, 44, 42, 0.18));
      }

      html[data-theme="cat-daily"] .inline-gear-icon .cat-daily-settings-svg {
        width: 22px;
        height: 22px;
      }

      html[data-theme="cat-daily"] .cat-set-head {
        transform-origin: 24px 30px;
        animation: catDailyDozeNod 7.5s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-set-eyelids {
        transform-origin: 24px 21px;
        animation: catDailyDozeEyes 7.5s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-set-zzz {
        opacity: 0;
        animation: catDailyDozeZzz 7.5s ease-in-out infinite;
      }

      @keyframes catDailyDozeNod {
        0%, 42% { transform: rotate(0deg) translateY(0px); }
        56% { transform: rotate(-6deg) translateY(1.6px); }
        70% { transform: rotate(-11deg) translateY(3.2px); }
        76% { transform: rotate(4deg) translateY(-1.4px); }
        84%, 100% { transform: rotate(0deg) translateY(0px); }
      }

      @keyframes catDailyDozeEyes {
        0%, 42% { transform: scaleY(0.52); }
        55%, 72% { transform: scaleY(1); }
        76% { transform: scaleY(0.18); }
        84%, 100% { transform: scaleY(0.52); }
      }

      @keyframes catDailyDozeZzz {
        0%, 50% { opacity: 0; transform: translate(0px, 4px) scale(0.75); }
        62% { opacity: 0.95; transform: translate(2px, -1px) scale(1); }
        72% { opacity: 0.9; transform: translate(4px, -5px) scale(1.06); }
        76%, 100% { opacity: 0; transform: translate(5px, -7px) scale(0.8); }
      }

      /* --- 底部巡邏圖層與互動貓咪本體 --- */
      html[data-theme="cat-daily"] #cat-daily-ground-layer {
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 40;
        overflow: hidden;
      }

      html[data-theme="cat-daily"] .cat-daily-pet {
        position: fixed;
        left: 0;
        bottom: calc(5px + env(safe-area-inset-bottom, 0px));
        width: ${CAT_W}px;
        height: ${CAT_H}px;
        pointer-events: auto;
        cursor: pointer;
        user-select: none;
        -webkit-user-select: none;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
        will-change: transform;
        z-index: 41;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.is-jumping {
        top: 0;
        bottom: auto;
        z-index: 48;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.is-perched {
        position: absolute;
        left: 0;
        top: ${PERCH_TOP_OFFSET}px;
        bottom: auto;
        z-index: 12;
      }

      html[data-theme="cat-daily"] .cat-daily-flip {
        width: 100%;
        height: 100%;
        transform-origin: center bottom;
        transition: transform 0.14s ease;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.dir-left .cat-daily-flip {
        transform: scaleX(-1);
      }

      html[data-theme="cat-daily"] .cat-daily-svg {
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
        filter: drop-shadow(0 2px 2px rgba(51, 44, 42, 0.18));
      }

      /* 姿態切換：活動 vs 睡覺 */
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-sleep {
        display: none;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-sleep .cat-pose-active {
        display: none;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-sleep .cat-pose-sleep {
        display: block;
        transform-origin: 24px 36px;
        animation: catDailySleepBreath 2.8s ease-in-out infinite;
      }

      /* 走路腿部擺動與身體律動 */
      html[data-theme="cat-daily"] .cat-daily-pet.state-walk .cat-body-group,
      html[data-theme="cat-daily"] .cat-daily-pet.state-scurry .cat-body-group {
        transform-origin: 24px 34px;
        animation: catDailyWalkBob 0.42s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-scurry .cat-body-group {
        animation-duration: 0.22s;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-walk .cat-leg-a,
      html[data-theme="cat-daily"] .cat-daily-pet.state-scurry .cat-leg-a {
        transform-origin: 18px 31px;
        animation: catDailyLegA 0.42s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-walk .cat-leg-b,
      html[data-theme="cat-daily"] .cat-daily-pet.state-scurry .cat-leg-b {
        transform-origin: 31px 31px;
        animation: catDailyLegB 0.42s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-scurry .cat-leg-a,
      html[data-theme="cat-daily"] .cat-daily-pet.state-scurry .cat-leg-b {
        animation-duration: 0.22s;
      }

      /* 尾巴擺動 */
      html[data-theme="cat-daily"] .cat-tail-group {
        transform-origin: 10px 26px;
        animation: catDailyTailWag 2.1s ease-in-out infinite;
      }

      /* 跳躍伸展 */
      html[data-theme="cat-daily"] .cat-daily-pet.state-jump .cat-body-group {
        transform-origin: 24px 28px;
        transform: rotate(-10deg) scale(1.04, 0.96);
      }

      /* 被戳嚇一跳 / 開心蓋章跳 */
      html[data-theme="cat-daily"] .cat-daily-pet.state-startled .cat-body-group {
        transform-origin: 24px 36px;
        animation: catDailyStartlePop 0.36s ease-out;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-happy .cat-body-group {
        transform-origin: 24px 36px;
        animation: catDailyHappyBounce 0.55s ease-in-out 2;
      }

      html[data-theme="cat-daily"] .cat-face-startled,
      html[data-theme="cat-daily"] .cat-face-happy {
        display: none;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-startled .cat-face-normal,
      html[data-theme="cat-daily"] .cat-daily-pet.state-happy .cat-face-normal {
        display: none;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-startled .cat-face-startled {
        display: block;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-happy .cat-face-happy {
        display: block;
      }

      /* 狀態氣泡（zZz / ! / ♥）不隨貓咪翻轉 */
      html[data-theme="cat-daily"] .cat-daily-bubble {
        position: absolute;
        left: 50%;
        top: -14px;
        transform: translateX(-50%);
        font-size: 12px;
        font-weight: 800;
        line-height: 1;
        padding: 2px 5px;
        border-radius: 999px;
        background: rgba(255, 253, 248, 0.92);
        border: 1.5px solid #332C2A;
        color: #E0782D;
        pointer-events: none;
        opacity: 0;
        white-space: nowrap;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-sleep .cat-daily-bubble.is-zzz {
        opacity: 1;
        color: #6B5B53;
        background: rgba(255, 250, 242, 0.86);
        animation: catDailyZzzFloat 2.4s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-startled .cat-daily-bubble.is-alert,
      html[data-theme="cat-daily"] .cat-daily-pet.state-happy .cat-daily-bubble.is-heart {
        opacity: 1;
        animation: catDailyPopBubble 0.65s ease-out forwards;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-happy .cat-daily-bubble.is-heart {
        color: #E85D5D;
      }

      @keyframes catDailyWalkBob {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-2.2px); }
      }

      @keyframes catDailyLegA {
        0%, 100% { transform: rotate(-16deg); }
        50% { transform: rotate(16deg); }
      }

      @keyframes catDailyLegB {
        0%, 100% { transform: rotate(16deg); }
        50% { transform: rotate(-16deg); }
      }

      @keyframes catDailyTailWag {
        0%, 100% { transform: rotate(-9deg); }
        50% { transform: rotate(12deg); }
      }

      @keyframes catDailySleepBreath {
        0%, 100% { transform: scale(1, 1); }
        50% { transform: scale(1.04, 0.95); }
      }

      @keyframes catDailyStartlePop {
        0% { transform: translateY(0) scale(1, 1); }
        35% { transform: translateY(-11px) scale(0.92, 1.12); }
        70% { transform: translateY(-3px) scale(1.05, 0.94); }
        100% { transform: translateY(0) scale(1, 1); }
      }

      @keyframes catDailyHappyBounce {
        0%, 100% { transform: translateY(0) scale(1, 1); }
        45% { transform: translateY(-9px) scale(0.96, 1.07); }
      }

      @keyframes catDailyZzzFloat {
        0%, 100% { transform: translate(-50%, 1px) scale(0.92); opacity: 0.72; }
        50% { transform: translate(-42%, -5px) scale(1.04); opacity: 1; }
      }

      @keyframes catDailyPopBubble {
        0% { transform: translate(-50%, 4px) scale(0.6); opacity: 0; }
        25% { transform: translate(-50%, -6px) scale(1.12); opacity: 1; }
        80% { transform: translate(-50%, -8px) scale(1); opacity: 1; }
        100% { transform: translate(-50%, -12px) scale(0.92); opacity: 0; }
      }

      /* 畫框輕微動態（僅在 history 畫面播放） */
      html[data-theme="cat-daily"] .history-frame-box:not(.achievement-export-frame) .cat-corner-peek {
        transform-origin: 22px 26px;
        animation: catDailyCornerPeek 5.5s ease-in-out infinite;
      }

      @keyframes catDailyCornerPeek {
        0%, 72%, 100% { transform: translateY(0px); }
        82% { transform: translateY(-2.4px); }
        90% { transform: translateY(0px); }
      }

      /* 降動偏好設定 */
      @media (prefers-reduced-motion: reduce) {
        html[data-theme="cat-daily"] .cat-set-head,
        html[data-theme="cat-daily"] .cat-set-eyelids,
        html[data-theme="cat-daily"] .cat-set-zzz,
        html[data-theme="cat-daily"] .cat-body-group,
        html[data-theme="cat-daily"] .cat-leg-a,
        html[data-theme="cat-daily"] .cat-leg-b,
        html[data-theme="cat-daily"] .cat-tail-group,
        html[data-theme="cat-daily"] .cat-pose-sleep,
        html[data-theme="cat-daily"] .cat-daily-bubble,
        html[data-theme="cat-daily"] .cat-corner-peek {
          animation: none !important;
        }
      }
    `;
  }

  /* =========================================================
     三種 Q 版貓咪 SVG：橘貓 / 賓士貓 / 美短
     ========================================================= */
  function getCatBreedSVG(breed) {
    const ink = "#332C2A";
    let bodyFill = "#F49D52";
    let headFill = "#F49D52";
    let bellyFill = "#FFF7EC";
    let pawFill = "#FFF7EC";
    let tailFill = "#F49D52";
    let earInner = "#F8B6B0";
    let markingsActive = "";
    let headMarkings = "";
    let markingsSleep = "";
    let sleepMainFill = "#F49D52";
    let sleepBellyFill = "#FFF7EC";

    if (breed === "orange") {
      // 橘貓：暖橘毛色 + 奶油肚肚白襪 + 焦糖橘虎斑
      bodyFill = "#F49D52";
      headFill = "#F6A65B";
      bellyFill = "#FFF8EE";
      pawFill = "#FFF8EE";
      tailFill = "#F49D52";
      sleepMainFill = "#F49D52";
      sleepBellyFill = "#FFF8EE";
      markingsActive = `
        <path d="M16 21 Q18 24 16 27 M20 20 Q22 24 20 27 M24 21 Q26 24 24 27" stroke="#D16E24" stroke-width="2" stroke-linecap="round" fill="none"/>
        <path d="M6.5 23 L9 24.5 M5.2 19 L8.2 20" stroke="#D16E24" stroke-width="1.8" stroke-linecap="round"/>
      `;
      headMarkings = `
        <path d="M31.5 11.2 L32.2 14.3 M34.5 10.8 L34.5 14.4 M37.5 11.2 L36.8 14.3" stroke="#D16E24" stroke-width="1.6" stroke-linecap="round"/>
        <ellipse cx="34.5" cy="21.2" rx="6.2" ry="3.8" fill="#FFF8EE"/>
      `;
      markingsSleep = `
        <path d="M17 24 Q20 26.5 18 29 M22 23 Q25 25.5 23 28.5 M27 24 Q29.5 26.5 28 29" stroke="#D16E24" stroke-width="1.9" stroke-linecap="round" fill="none"/>
        <path d="M31 20.5 L31.6 23 M33.5 20.2 L33.5 23.2 M36 20.6 L35.4 23" stroke="#D16E24" stroke-width="1.4" stroke-linecap="round"/>
      `;
    } else if (breed === "tuxedo") {
      // 賓士貓：炭黑毛色 + 經典白色倒V賓士臉罩 + 白胸口 + 白襪子 + 白尾尖
      bodyFill = "#2F2A29";
      headFill = "#2F2A29";
      bellyFill = "#FFFFFF";
      pawFill = "#FFFFFF";
      tailFill = "#2F2A29";
      earInner = "#F4B4B0";
      sleepMainFill = "#2F2A29";
      sleepBellyFill = "#FFFFFF";
      markingsActive = `
        <path d="M26 25 C28 29 31 30 33 27 L31 23 Z" fill="#FFFFFF"/>
        <circle cx="5.2" cy="17.5" r="2.2" fill="#FFFFFF"/>
      `;
      headMarkings = `
        <path d="M34.5 14.8 L28.2 22.8 C31.5 25.2 38.2 25.2 41 22.4 L34.5 14.8 Z" fill="#FFFFFF"/>
        <ellipse cx="34.5" cy="21.5" rx="5.5" ry="3.4" fill="#FFFFFF"/>
      `;
      markingsSleep = `
        <path d="M33.5 24 L29 29.8 C32 31.4 36.2 31.2 38.4 29.2 Z" fill="#FFFFFF"/>
        <ellipse cx="13.5" cy="32.5" rx="3.5" ry="2.2" fill="#FFFFFF"/>
      `;
    } else {
      // 美短 (shorthair)：銀灰毛色 + 奶油白下巴肚皮 + 經典炭灰螺旋紋與環紋尾
      bodyFill = "#C6CBD2";
      headFill = "#CFD4DB";
      bellyFill = "#F7F8FA";
      pawFill = "#F7F8FA";
      tailFill = "#C6CBD2";
      earInner = "#F2B8B5";
      sleepMainFill = "#C6CBD2";
      sleepBellyFill = "#F7F8FA";
      markingsActive = `
        <path d="M15 24 C17 21 22 21 23 24.5 C24 27.5 19.5 28.5 18.5 26" stroke="#474C54" stroke-width="1.8" stroke-linecap="round" fill="none"/>
        <path d="M25.5 21.5 Q27 24.5 25.5 27" stroke="#474C54" stroke-width="1.7" stroke-linecap="round" fill="none"/>
        <path d="M6.4 23 L9.2 24.4 M5.3 19.2 L8.3 20.2" stroke="#474C54" stroke-width="1.8" stroke-linecap="round"/>
      `;
      headMarkings = `
        <path d="M31 11.5 L32.2 14.4 L34.5 12.2 L36.8 14.4 L38 11.5" stroke="#474C54" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <path d="M26.5 18.6 L29.2 19 M40.2 19 L42.5 18.6" stroke="#474C54" stroke-width="1.3" stroke-linecap="round"/>
        <ellipse cx="34.5" cy="21.4" rx="5.8" ry="3.5" fill="#F7F8FA"/>
      `;
      markingsSleep = `
        <path d="M16 26.5 C18 23.2 23.5 23.2 24.5 26.5 C25 28.8 21.5 29.8 20 28" stroke="#474C54" stroke-width="1.8" stroke-linecap="round" fill="none"/>
        <path d="M30.8 21 L32 23.2 L33.6 21.6 L35.2 23.2 L36.4 21" stroke="#474C54" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      `;
    }

    const eyeColor = breed === "tuxedo" ? "#F5B841" : "#2B2422";
    const pupilColor = "#2B2422";

    return `
      <svg class="cat-daily-svg" viewBox="0 0 48 40" aria-hidden="true">
        <!-- 活動姿態（站/走/跳/驚嚇/開心） -->
        <g class="cat-pose-active">
          <g class="cat-body-group">
            <!-- 尾巴 -->
            <g class="cat-tail-group">
              <path d="M11 27 C6 26 4 21 5.5 17.5 C6.5 15.4 9 16 8.6 18.4 C8 21 9.5 23.2 12 24.2"
                    fill="${tailFill}" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
              ${breed === "tuxedo" ? `<circle cx="6.2" cy="17.2" r="2.1" fill="#FFFFFF" stroke="${ink}" stroke-width="1.2"/>` : ""}
            </g>

            <!-- 後腳與前腳（交替擺動） -->
            <g class="cat-leg-b">
              <rect x="13.5" y="29" width="5.2" height="8.2" rx="2.6" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
              <rect x="28.5" y="29" width="5.2" height="8.2" rx="2.6" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
            </g>
            <g class="cat-leg-a">
              <rect x="17" y="29.5" width="5.2" height="8.2" rx="2.6" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
              <rect x="25" y="29.5" width="5.2" height="8.2" rx="2.6" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
            </g>

            <!-- 圓潤身體 -->
            <ellipse cx="22.5" cy="26.5" rx="11.5" ry="7.6" fill="${bodyFill}" stroke="${ink}" stroke-width="1.8"/>
            <ellipse cx="23.5" cy="29.8" rx="6.8" ry="3.4" fill="${bellyFill}"/>
            ${markingsActive}

            <!-- 圓大頭與耳朵 -->
            <path d="M27.4 13.5 L26.2 6.8 L32.2 10.6 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
            <path d="M28 12.2 L27.4 8.6 L30.7 10.8 Z" fill="${earInner}"/>
            <path d="M41.2 13.5 L42.4 6.8 L36.4 10.6 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
            <path d="M40.6 12.2 L41.2 8.6 L37.9 10.8 Z" fill="${earInner}"/>

            <ellipse cx="34.5" cy="17.8" rx="9.6" ry="8.2" fill="${headFill}" stroke="${ink}" stroke-width="1.8"/>
            ${headMarkings}

            <!-- 腮紅與小鬍鬚 -->
            <ellipse cx="28.4" cy="20.4" rx="1.6" ry="0.9" fill="#F7A7A2" opacity="0.65"/>
            <ellipse cx="40.6" cy="20.4" rx="1.6" ry="0.9" fill="#F7A7A2" opacity="0.65"/>
            <path d="M23.5 19.2 L27 19.8 M23.8 21.4 L27.2 21.1 M42 19.8 L45.5 19.2 M41.8 21.1 L45.2 21.4"
                  stroke="${ink}" stroke-width="1.15" stroke-linecap="round"/>

            <!-- 一般表情 -->
            <g class="cat-face-normal">
              <circle cx="31.2" cy="17.6" r="1.85" fill="${eyeColor}"/>
              ${breed === "tuxedo" ? `<circle cx="31.2" cy="17.6" r="1.05" fill="${pupilColor}"/>` : ""}
              <circle cx="30.6" cy="16.9" r="0.6" fill="#FFFFFF"/>
              <circle cx="38" cy="17.6" r="1.85" fill="${eyeColor}"/>
              ${breed === "tuxedo" ? `<circle cx="38" cy="17.6" r="1.05" fill="${pupilColor}"/>` : ""}
              <circle cx="37.4" cy="16.9" r="0.6" fill="#FFFFFF"/>
              <polygon points="33.7,19.4 35.5,19.4 34.6,20.5" fill="#F28C88"/>
              <path d="M32.8 21.3 Q33.7 22.3 34.6 21.2 Q35.5 22.3 36.4 21.3" fill="none" stroke="${ink}" stroke-width="1.25" stroke-linecap="round"/>
            </g>

            <!-- 被戳嚇一跳表情 -->
            <g class="cat-face-startled">
              <circle cx="31.2" cy="17.4" r="2.3" fill="#FFFFFF" stroke="${ink}" stroke-width="1.2"/>
              <circle cx="31.4" cy="17.4" r="1.05" fill="${ink}"/>
              <circle cx="38" cy="17.4" r="2.3" fill="#FFFFFF" stroke="${ink}" stroke-width="1.2"/>
              <circle cx="37.8" cy="17.4" r="1.05" fill="${ink}"/>
              <ellipse cx="34.6" cy="21.4" rx="1.4" ry="1.6" fill="#F28C88" stroke="${ink}" stroke-width="1.1"/>
            </g>

            <!-- 開心蓋章表情 -->
            <g class="cat-face-happy">
              <path d="M29.4 18 Q31.2 15.8 33 18" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>
              <path d="M36.2 18 Q38 15.8 39.8 18" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>
              <polygon points="33.7,19.4 35.5,19.4 34.6,20.5" fill="#F28C88"/>
              <path d="M32.4 21.1 Q34.6 23.2 36.8 21.1" fill="none" stroke="${ink}" stroke-width="1.35" stroke-linecap="round"/>
            </g>
          </g>
        </g>

        <!-- 蜷縮睡覺姿態（圓滾滾毛球） -->
        <g class="cat-pose-sleep">
          <ellipse cx="23.5" cy="30.5" rx="15" ry="8.2" fill="${sleepMainFill}" stroke="${ink}" stroke-width="1.8"/>
          <ellipse cx="22.5" cy="34.2" rx="10" ry="3.6" fill="${sleepBellyFill}"/>
          ${markingsSleep}
          <!-- 抱著自己的尾巴 -->
          <path d="M11 33 C14 37.2 23 37.5 27.5 34.8" fill="none" stroke="${ink}" stroke-width="3.4" stroke-linecap="round"/>
          <path d="M11 33 C14 37.2 23 37.5 27.5 34.8" fill="none" stroke="${tailFill}" stroke-width="1.9" stroke-linecap="round"/>
          <!-- 靠在身體上的圓圓睡臉 -->
          <path d="M27.8 22.8 L27.2 17.6 L32 20.6 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.6" stroke-linejoin="round"/>
          <path d="M38.8 22.8 L39.6 17.6 L34.8 20.6 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.6" stroke-linejoin="round"/>
          <ellipse cx="33.4" cy="26.8" rx="8.2" ry="6.8" fill="${headFill}" stroke="${ink}" stroke-width="1.7"/>
          ${breed === "tuxedo" ? `<path d="M33.4 24.4 L28.5 30.8 C31.5 32.5 36.2 32.3 38.4 30.6 Z" fill="#FFFFFF"/>` : ""}
          ${breed === "orange" ? `<ellipse cx="33.4" cy="29.6" rx="4.8" ry="2.6" fill="#FFF8EE"/>` : ""}
          ${breed === "shorthair" ? `<ellipse cx="33.4" cy="29.6" rx="4.8" ry="2.6" fill="#F7F8FA"/>` : ""}
          <!-- 甜甜閉眼 -->
          <path d="M29 27.2 Q30.7 28.7 32.3 27.2" fill="none" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>
          <path d="M34.6 27.2 Q36.3 28.7 37.9 27.2" fill="none" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>
          <ellipse cx="28.3" cy="29.2" rx="1.4" ry="0.8" fill="#F7A7A2" opacity="0.65"/>
          <ellipse cx="38.5" cy="29.2" rx="1.4" ry="0.8" fill="#F7A7A2" opacity="0.65"/>
          <polygon points="32.7,28.8 34.3,28.8 33.5,29.8" fill="#F28C88"/>
        </g>
      </svg>
    `;
  }

  /* =========================================================
     設定按鈕：慵懶打瞌睡貓咪大頭 SVG
     ========================================================= */
  function createSettingsCatSVG() {
    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <svg class="cat-daily-settings-svg" viewBox="0 0 48 48" aria-hidden="true">
        <g class="cat-set-head">
          <!-- 左耳、右耳 -->
          <path d="M11 19 L9 7.5 L20 13.5 Z" fill="#F5A256" stroke="#332C2A" stroke-width="2.4" stroke-linejoin="round"/>
          <path d="M12.3 17 L11.3 10.6 L17.6 14 Z" fill="#F9B8B0"/>
          <path d="M37 19 L39 7.5 L28 13.5 Z" fill="#F5A256" stroke="#332C2A" stroke-width="2.4" stroke-linejoin="round"/>
          <path d="M35.7 17 L36.7 10.6 L30.4 14 Z" fill="#F9B8B0"/>
          <!-- 圓圓貓臉 -->
          <ellipse cx="24" cy="27" rx="17" ry="14.5" fill="#FFF8EE" stroke="#332C2A" stroke-width="2.4"/>
          <!-- 橘貓頭頂花紋 -->
          <path d="M11 19 C15 13 33 13 37 19 C33 17.2 28.5 18 24 18 C19.5 18 15 17.2 11 19 Z" fill="#F5A256"/>
          <path d="M20.5 13.6 L21.2 17.6 M24 13.2 L24 18 M27.5 13.6 L26.8 17.6" stroke="#D16D22" stroke-width="2" stroke-linecap="round"/>
          <!-- 慵懶眼睛與眼皮 -->
          <circle cx="17.5" cy="25.2" r="2.7" fill="#332C2A"/>
          <circle cx="16.8" cy="24.5" r="0.8" fill="#FFFFFF"/>
          <circle cx="30.5" cy="25.2" r="2.7" fill="#332C2A"/>
          <circle cx="29.8" cy="24.5" r="0.8" fill="#FFFFFF"/>
          <g class="cat-set-eyelids">
            <rect x="13.8" y="21.8" width="7.6" height="6.2" rx="2.5" fill="#FFF8EE"/>
            <line x1="14.2" y1="27.6" x2="21.0" y2="27.6" stroke="#332C2A" stroke-width="2" stroke-linecap="round"/>
            <rect x="26.6" y="21.8" width="7.6" height="6.2" rx="2.5" fill="#FFF8EE"/>
            <line x1="27.0" y1="27.6" x2="33.8" y2="27.6" stroke="#332C2A" stroke-width="2" stroke-linecap="round"/>
          </g>
          <!-- 腮紅、小鼻、慵懶嘴、鬍鬚 -->
          <ellipse cx="12.5" cy="29.5" rx="2.5" ry="1.4" fill="#F7A7A2" opacity="0.72"/>
          <ellipse cx="35.5" cy="29.5" rx="2.5" ry="1.4" fill="#F7A7A2" opacity="0.72"/>
          <polygon points="22.4,28.2 25.6,28.2 24,30" fill="#F08A84"/>
          <path d="M21 31.6 Q22.5 33.1 24 31.4 Q25.5 33.1 27 31.6" fill="none" stroke="#332C2A" stroke-width="1.8" stroke-linecap="round"/>
          <path d="M5.5 27.2 L10.5 28 M5.8 30.8 L10.8 30.3 M37.5 28 L42.5 27.2 M37.2 30.3 L42.2 30.8"
                stroke="#332C2A" stroke-width="1.6" stroke-linecap="round"/>
        </g>
        <!-- 打瞌睡小 zZz -->
        <text class="cat-set-zzz" x="35" y="12" font-size="9" font-weight="800" fill="#D16D22" font-family="sans-serif">zZ</text>
      </svg>
    `;
    return wrap.firstElementChild;
  }

  function injectSettingsIcons() {
    const targets = [
      document.getElementById("btn-open-settings"),
      ...document.querySelectorAll(".inline-gear-icon")
    ].filter(Boolean);

    targets.forEach((btn) => {
      if (!btn.querySelector(".cat-daily-settings-svg")) {
        btn.appendChild(createSettingsCatSVG());
      }
    });
  }

  /* =========================================================
     三隻互動貓咪引擎（底部巡邏、跳上泡泡框同步移動、戳擊走開）
     ========================================================= */
  function getEligibleTaskBoxes(excludeHost) {
    const wall = document.getElementById("task-wall-list");
    if (!wall) return [];
    const wallRect = wall.getBoundingClientRect();
    if (wallRect.width === 0 || wallRect.height === 0) return [];

    const occupied = new Set(
      cats
        .filter((c) => c.hostEl && c.hostEl !== excludeHost)
        .map((c) => c.hostEl)
    );
    cats.forEach((c) => {
      if (c.targetHost && c.targetHost !== excludeHost) occupied.add(c.targetHost);
    });

    const items = wall.querySelectorAll(
      ":scope > .task-item:not(.past-task):not(.achievement-task):not(.edit-mode-item):not(.dragging):not(.task-pop-out):not(.task-pop-in-prep)"
    );
    const list = [];
    const vh = window.innerHeight;
    items.forEach((el) => {
      if (occupied.has(el)) return;
      const r = el.getBoundingClientRect();
      if (r.width >= 120 && r.height >= 40 && r.top >= 96 && r.top <= vh - 85) {
        list.push(el);
      }
    });
    return list;
  }

  function isHostStillValid(el) {
    if (!el || !el.isConnected) return false;
    if (
      el.classList.contains("past-task") ||
      el.classList.contains("achievement-task") ||
      el.classList.contains("edit-mode-item") ||
      el.classList.contains("dragging") ||
      el.classList.contains("task-pop-out") ||
      el.classList.contains("task-pop-in-prep")
    ) {
      return false;
    }
    return true;
  }

  function setCatVisualState(cat, state) {
    cat.state = state;
    cat.el.classList.remove("state-walk", "state-idle", "state-sleep", "state-jump", "state-startled", "state-scurry", "state-happy");
    cat.el.classList.add(`state-${state}`);
  }

  function setCatDir(cat, dir) {
    cat.dir = dir >= 0 ? 1 : -1;
    cat.el.classList.toggle("dir-left", cat.dir < 0);
  }

  function mountCatOnGround(cat, x) {
    if (!groundLayerEl) return;
    cat.mode = "ground";
    cat.hostEl = null;
    cat.targetHost = null;
    cat.x = clamp(x, 10, Math.max(20, window.innerWidth - CAT_W - 10));
    cat.el.classList.remove("is-perched", "is-jumping");
    if (cat.el.parentElement !== groundLayerEl) {
      groundLayerEl.appendChild(cat.el);
    }
    cat.el.style.transform = `translate3d(${cat.x.toFixed(1)}px, 0px, 0)`;
  }

  function mountCatOnTask(cat, hostEl, localX) {
    const r = hostEl.getBoundingClientRect();
    cat.mode = "perched";
    cat.hostEl = hostEl;
    cat.targetHost = null;
    const maxLocal = Math.max(12, r.width - CAT_W - 12);
    cat.localX = clamp(localX, 12, maxLocal);
    cat.el.classList.remove("is-jumping");
    cat.el.classList.add("is-perched");
    if (cat.el.parentElement !== hostEl) {
      hostEl.appendChild(cat.el);
    }
    cat.el.style.transform = `translate3d(${cat.localX.toFixed(1)}px, 0px, 0)`;
  }

  function startJumpToTask(cat, hostEl) {
    if (!groundLayerEl || !hostEl) return false;
    const catRect = cat.el.getBoundingClientRect();
    const hostRect = hostEl.getBoundingClientRect();
    if (hostRect.width < 110 || hostRect.height === 0) return false;

    const targetLocalX = rand(18, Math.max(22, hostRect.width - CAT_W - 18));
    const endX = hostRect.left + targetLocalX;
    const endY = hostRect.top + PERCH_TOP_OFFSET;

    cat.mode = "jumping";
    cat.jumpType = "toTask";
    cat.hostEl = null;
    cat.targetHost = hostEl;
    cat.targetLocalX = targetLocalX;
    cat.jumpStartX = catRect.left;
    cat.jumpStartY = catRect.top;
    cat.jumpEndX = endX;
    cat.jumpEndY = endY;
    cat.jumpElapsed = 0;
    cat.jumpDuration = clamp(0.45 + Math.abs(endY - catRect.top) / 950, 0.45, 0.78);
    cat.jumpArc = Math.max(38, Math.abs(endY - catRect.top) * 0.28 + 30);

    setCatDir(cat, endX >= catRect.left ? 1 : -1);
    setCatVisualState(cat, "jump");

    cat.el.classList.remove("is-perched");
    cat.el.classList.add("is-jumping");
    if (cat.el.parentElement !== groundLayerEl) {
      groundLayerEl.appendChild(cat.el);
    }
    cat.el.style.transform = `translate3d(${cat.jumpStartX.toFixed(1)}px, ${cat.jumpStartY.toFixed(1)}px, 0)`;
    return true;
  }

  function startJumpToGround(cat, runAfterLand) {
    if (!groundLayerEl) return;
    const catRect = cat.el.getBoundingClientRect();
    // 若任務框已不在畫面上（切換頁籤中），直接回到地面散步
    if (catRect.width === 0 || catRect.height === 0 || catRect.bottom < 0 || catRect.top > window.innerHeight) {
      mountCatOnGround(cat, rand(20, Math.max(30, window.innerWidth - CAT_W - 20)));
      setCatVisualState(cat, "walk");
      cat.timer = rand(3, 6);
      return;
    }

    const dir = cat.dir || (Math.random() < 0.5 ? 1 : -1);
    const endX = clamp(catRect.left + dir * rand(36, 95), 14, Math.max(20, window.innerWidth - CAT_W - 14));
    const endY = window.innerHeight - CAT_H - 6;

    cat.mode = "jumping";
    cat.jumpType = "toGround";
    cat.runAfterLand = !!runAfterLand;
    cat.hostEl = null;
    cat.targetHost = null;
    cat.jumpStartX = catRect.left;
    cat.jumpStartY = catRect.top;
    cat.jumpEndX = endX;
    cat.jumpEndY = endY;
    cat.jumpElapsed = 0;
    cat.jumpDuration = clamp(0.4 + Math.abs(endY - catRect.top) / 1100, 0.4, 0.7);
    cat.jumpArc = 34;

    setCatDir(cat, endX >= catRect.left ? 1 : -1);
    setCatVisualState(cat, "jump");

    cat.el.classList.remove("is-perched");
    cat.el.classList.add("is-jumping");
    if (cat.el.parentElement !== groundLayerEl) {
      groundLayerEl.appendChild(cat.el);
    }
    cat.el.style.transform = `translate3d(${cat.jumpStartX.toFixed(1)}px, ${cat.jumpStartY.toFixed(1)}px, 0)`;
  }

  function handlePokeCat(cat, ev) {
    ev.stopPropagation();
    ev.preventDefault();
    if (cat.mode === "jumping" || isMidnightLocked()) return;

    const rect = cat.el.getBoundingClientRect();
    const clickX = ev.clientX ?? (rect.left + rect.width / 2);
    const fleeDir = clickX >= rect.left + rect.width / 2 ? -1 : 1;
    setCatDir(cat, fleeDir);
    setCatVisualState(cat, "startled");
    cat.scurryPending = true;
    cat.timer = 0.36;
  }

  function createCatEntity(breed, idx) {
    const el = document.createElement("div");
    el.className = `cat-daily-pet breed-${breed} state-walk`;
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", breed === "orange" ? "橘貓" : breed === "tuxedo" ? "賓士貓" : "美短貓");
    el.innerHTML = `
      <div class="cat-daily-flip">${getCatBreedSVG(breed)}</div>
      <span class="cat-daily-bubble is-zzz" aria-hidden="true">zZz</span>
      <span class="cat-daily-bubble is-alert" aria-hidden="true">!</span>
      <span class="cat-daily-bubble is-heart" aria-hidden="true">♥</span>
    `;

    const vw = window.innerWidth || 390;
    const startPositions = [vw * 0.16, vw * 0.52, vw * 0.78];
    const cat = {
      id: idx,
      breed,
      el,
      mode: "ground", // ground | jumping | perched
      state: "walk",  // walk | idle | sleep | jump | startled | scurry | happy
      dir: idx % 2 === 0 ? 1 : -1,
      x: clamp(startPositions[idx] ?? rand(20, vw - CAT_W - 20), 12, Math.max(20, vw - CAT_W - 12)),
      localX: 20,
      speed: rand(26, 36),
      timer: rand(2.2, 5.2) + idx * 1.4,
      perchCycles: 0,
      hostEl: null,
      targetHost: null,
      scurryPending: false,
      runAfterLand: false
    };

    setCatDir(cat, cat.dir);

    // 攔截所有點按事件，避免誤觸發任務蓋章
    const blockEvent = (e) => {
      e.stopPropagation();
    };
    el.addEventListener("pointerdown", (e) => handlePokeCat(cat, e));
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      e.preventDefault();
    });
    el.addEventListener("touchstart", blockEvent, { passive: true });
    el.addEventListener("mousedown", blockEvent);

    mountCatOnGround(cat, cat.x);
    return cat;
  }

  function triggerHappyCats(taskEl) {
    if (!themeActive || isMidnightLocked() || reduceMotion) return;
    cats.forEach((cat) => {
      if (cat.mode === "jumping" || cat.state === "startled") return;
      if (taskEl && cat.hostEl === taskEl) {
        setCatVisualState(cat, "happy");
        cat.timer = 1.2;
      } else if (cat.mode === "ground" && Math.random() < 0.75) {
        setCatVisualState(cat, "happy");
        cat.timer = 1.1;
      }
    });
  }

  function updateCat(cat, dt) {
    // 夜間鎖定：全部原地乖乖睡覺
    if (isMidnightLocked()) {
      if (cat.mode === "jumping") {
        mountCatOnGround(cat, cat.jumpEndX);
      }
      if (cat.state !== "sleep") {
        setCatVisualState(cat, "sleep");
      }
      return;
    }

    // 無障礙降動模式：安靜休息不移動
    if (reduceMotion) {
      if (cat.mode === "jumping") mountCatOnGround(cat, cat.jumpEndX);
      if (cat.state !== "idle" && cat.state !== "sleep") {
        setCatVisualState(cat, cat.id === 1 ? "sleep" : "idle");
      }
      return;
    }

    // 1. 跳躍拋物線動畫
    if (cat.mode === "jumping") {
      cat.jumpElapsed += dt;
      const t = clamp(cat.jumpElapsed / cat.jumpDuration, 0, 1);

      // 若是跳往任務框，即時更新目標框位置以相容捲動
      if (cat.jumpType === "toTask" && cat.targetHost && isHostStillValid(cat.targetHost)) {
        const hr = cat.targetHost.getBoundingClientRect();
        if (hr.width >= 100 && hr.height > 0) {
          cat.jumpEndX = hr.left + clamp(cat.targetLocalX, 12, hr.width - CAT_W - 12);
          cat.jumpEndY = hr.top + PERCH_TOP_OFFSET;
        }
      }

      const easeT = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const curX = cat.jumpStartX + (cat.jumpEndX - cat.jumpStartX) * easeT;
      const linearY = cat.jumpStartY + (cat.jumpEndY - cat.jumpStartY) * easeT;
      const arcLift = Math.sin(t * Math.PI) * cat.jumpArc;
      const curY = linearY - arcLift;
      cat.el.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0)`;

      if (t >= 1) {
        if (cat.jumpType === "toTask" && cat.targetHost && isHostStillValid(cat.targetHost)) {
          const hr = cat.targetHost.getBoundingClientRect();
          if (hr.width >= 100 && hr.height > 0) {
            mountCatOnTask(cat, cat.targetHost, cat.jumpEndX - hr.left);
            cat.perchCycles = Math.floor(rand(2, 4));
            if (Math.random() < 0.45) {
              setCatVisualState(cat, "sleep");
              cat.timer = rand(6.5, 12.5);
            } else {
              setCatVisualState(cat, "walk");
              cat.timer = rand(2.5, 5.0);
            }
            return;
          }
        }
        // 落地到螢幕底部
        mountCatOnGround(cat, cat.jumpEndX);
        if (cat.runAfterLand) {
          cat.runAfterLand = false;
          setCatVisualState(cat, "scurry");
          cat.timer = rand(1.6, 2.5);
        } else {
          setCatVisualState(cat, "walk");
          cat.timer = rand(3.0, 6.0);
        }
      }
      return;
    }

    // 2. 停留在任務泡泡框上緣（與任務卡片完全同步移動）
    if (cat.mode === "perched") {
      if (!isHostStillValid(cat.hostEl)) {
        mountCatOnGround(cat, rand(20, Math.max(30, window.innerWidth - CAT_W - 20)));
        setCatVisualState(cat, "walk");
        cat.timer = rand(2.5, 5.0);
        return;
      }

      const hostW = cat.hostEl.offsetWidth;
      // 當頁籤切換到別頁（任務牆暫時隱藏）時，靜靜留在卡片上等待切回
      if (hostW === 0) return;

      const minX = 12;
      const maxX = Math.max(minX + 4, hostW - CAT_W - 12);

      if (cat.state === "walk" || cat.state === "scurry") {
        const spd = cat.state === "scurry" ? cat.speed * 2.5 : cat.speed * 0.82;
        cat.localX += cat.dir * spd * dt;
        if (cat.localX <= minX) {
          cat.localX = minX;
          setCatDir(cat, 1);
        } else if (cat.localX >= maxX) {
          cat.localX = maxX;
          setCatDir(cat, -1);
        }
        cat.el.style.transform = `translate3d(${cat.localX.toFixed(1)}px, 0px, 0)`;
      }

      cat.timer -= dt;
      if (cat.timer <= 0) {
        if (cat.state === "startled" && cat.scurryPending) {
          cat.scurryPending = false;
          // 被戳醒後跳下泡泡框並快速走開
          startJumpToGround(cat, true);
          return;
        }
        if (cat.state === "happy") {
          setCatVisualState(cat, "walk");
          cat.timer = rand(2.5, 4.5);
          return;
        }

        cat.perchCycles -= 1;
        if (cat.perchCycles <= 0) {
          startJumpToGround(cat, false);
          return;
        }

        const roll = Math.random();
        if (roll < 0.48) {
          setCatVisualState(cat, "sleep");
          cat.timer = rand(7.0, 14.0);
        } else if (roll < 0.68) {
          setCatVisualState(cat, "idle");
          cat.timer = rand(2.0, 4.0);
        } else {
          if (Math.random() < 0.45) setCatDir(cat, -cat.dir);
          setCatVisualState(cat, "walk");
          cat.timer = rand(2.5, 5.2);
        }
      }
      return;
    }

    // 3. 在螢幕底部巡邏
    const maxGroundX = Math.max(20, window.innerWidth - CAT_W - 10);
    if (cat.state === "walk" || cat.state === "scurry") {
      const spd = cat.state === "scurry" ? cat.speed * 2.8 : cat.speed;
      cat.x += cat.dir * spd * dt;
      if (cat.x <= 10) {
        cat.x = 10;
        setCatDir(cat, 1);
      } else if (cat.x >= maxGroundX) {
        cat.x = maxGroundX;
        setCatDir(cat, -1);
      }
      cat.el.style.transform = `translate3d(${cat.x.toFixed(1)}px, 0px, 0)`;
    }

    cat.timer -= dt;
    if (cat.timer <= 0) {
      if (cat.state === "startled" && cat.scurryPending) {
        cat.scurryPending = false;
        setCatVisualState(cat, "scurry");
        cat.timer = rand(1.7, 2.6);
        return;
      }

      if (cat.state === "scurry" || cat.state === "happy") {
        setCatVisualState(cat, "walk");
        cat.timer = rand(3.0, 5.5);
        return;
      }

      // 有機會跳上一個沒被其他貓佔用的任務泡泡框
      const perchedCount = cats.filter((c) => c.mode === "perched" || c.mode === "jumping").length;
      if (perchedCount < 2 && Math.random() < 0.42) {
        const candidates = getEligibleTaskBoxes(null);
        if (candidates.length > 0) {
          const picked = candidates[Math.floor(Math.random() * candidates.length)];
          if (startJumpToTask(cat, picked)) return;
        }
      }

      const roll = Math.random();
      if (roll < 0.22) {
        setCatVisualState(cat, "sleep");
        cat.timer = rand(5.5, 10.5);
      } else if (roll < 0.42) {
        setCatVisualState(cat, "idle");
        cat.timer = rand(2.0, 3.8);
      } else {
        if (Math.random() < 0.4) setCatDir(cat, -cat.dir);
        setCatVisualState(cat, "walk");
        cat.timer = rand(3.2, 6.8);
      }
    }
  }

  function animationLoop(ts) {
    if (!themeActive) return;
    if (!lastFrameTs) lastFrameTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastFrameTs) / 1000));
    lastFrameTs = ts;

    for (let i = 0; i < cats.length; i++) {
      updateCat(cats[i], dt);
    }
    rafId = window.requestAnimationFrame(animationLoop);
  }

  function startCatEngine() {
    if (themeActive) return;
    themeActive = true;
    ensureThemeStyle();
    injectSettingsIcons();

    if (!groundLayerEl) {
      groundLayerEl = document.createElement("div");
      groundLayerEl.id = "cat-daily-ground-layer";
      groundLayerEl.setAttribute("aria-hidden", "true");
      document.body.appendChild(groundLayerEl);
    }

    if (cats.length === 0) {
      cats = BREEDS.map((breed, idx) => createCatEntity(breed, idx));
    }

    // 監聽任務牆變化（蓋章慶祝 & 新渲染後確保按鈕存在）
    const taskWall = document.getElementById("task-wall-list");
    if (taskWall && !taskObserver) {
      taskObserver = new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.type === "attributes" && m.attributeName === "class") {
            const target = m.target;
            if (target.classList && target.classList.contains("stamp-box") && target.classList.contains("stamped")) {
              const parentTask = target.closest(".task-item");
              triggerHappyCats(parentTask);
            }
          }
        }
      });
      taskObserver.observe(taskWall, { subtree: true, attributes: true, attributeFilter: ["class"], childList: true });
    }

    // 監聽 body（午夜鎖定與設定按鈕重繪）
    if (!bodyObserver) {
      bodyObserver = new MutationObserver(() => {
        if (!themeActive) return;
        injectSettingsIcons();
      });
      bodyObserver.observe(document.body, { attributes: true, attributeFilter: ["class"], childList: true });
    }

    lastFrameTs = 0;
    rafId = window.requestAnimationFrame(animationLoop);
  }

  function stopCatEngine() {
    if (!themeActive) return;
    themeActive = false;

    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (taskObserver) {
      taskObserver.disconnect();
      taskObserver = null;
    }
    if (bodyObserver) {
      bodyObserver.disconnect();
      bodyObserver = null;
    }

    cats.forEach((cat) => {
      if (cat.el && cat.el.parentElement) {
        cat.el.parentElement.removeChild(cat.el);
      }
    });
    cats = [];

    if (groundLayerEl && groundLayerEl.parentElement) {
      groundLayerEl.parentElement.removeChild(groundLayerEl);
    }
    groundLayerEl = null;
  }

  /* =========================================================
     歷史紀錄木質貓跳台／麻繩畫框
     ========================================================= */
  function getFrameHTML(context = "history") {
    ensureThemeStyle();
    const seq = ++frameSeq;
    const isAnimated = context === "history";

    return `
      <div class="history-glass-layer" aria-hidden="true"></div>
      <div class="history-wood-frame" aria-hidden="true">
        <!-- 上邊框：木紋 + 中段麻繩 -->
        <svg class="wood-rail-top" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="catWoodH_${seq}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#E7A15E"/>
              <stop offset="55%" stop-color="#D27F3A"/>
              <stop offset="100%" stop-color="#B56525"/>
            </linearGradient>
            <linearGradient id="catSisalH_${seq}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#F6DFB8"/>
              <stop offset="55%" stop-color="#E3BE86"/>
              <stop offset="100%" stop-color="#C69A5B"/>
            </linearGradient>
          </defs>
          <rect x="0" y="1" width="300" height="16" fill="url(#catWoodH_${seq})" stroke="#332C2A" stroke-width="1.8" vector-effect="non-scaling-stroke"/>
          <path d="M10 6 Q70 4 130 6.5 M180 12 Q235 10 290 12.5" stroke="#9B5018" stroke-opacity="0.35" stroke-width="1.2" fill="none" vector-effect="non-scaling-stroke"/>
          <rect x="108" y="1" width="84" height="16" fill="url(#catSisalH_${seq})" stroke="#332C2A" stroke-width="1.4" vector-effect="non-scaling-stroke"/>
          <path d="M114 1 L120 17 M124 1 L130 17 M134 1 L140 17 M144 1 L150 17 M154 1 L160 17 M164 1 L170 17 M174 1 L180 17 M184 1 L190 17"
                stroke="#A8793E" stroke-width="1.4" vector-effect="non-scaling-stroke"/>
        </svg>

        <!-- 下邊框 -->
        <svg class="wood-rail-bottom" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <rect x="0" y="1" width="300" height="16" fill="url(#catWoodH_${seq})" stroke="#332C2A" stroke-width="1.8" vector-effect="non-scaling-stroke"/>
          <path d="M18 11 Q90 13 160 10.5 M200 6 Q250 8 286 5.5" stroke="#9B5018" stroke-opacity="0.35" stroke-width="1.2" fill="none" vector-effect="non-scaling-stroke"/>
          <rect x="114" y="1" width="72" height="16" fill="url(#catSisalH_${seq})" stroke="#332C2A" stroke-width="1.4" vector-effect="non-scaling-stroke"/>
          <path d="M120 1 L126 17 M130 1 L136 17 M140 1 L146 17 M150 1 L156 17 M160 1 L166 17 M170 1 L176 17 M180 1 L186 17"
                stroke="#A8793E" stroke-width="1.4" vector-effect="non-scaling-stroke"/>
        </svg>

        <!-- 左邊框 -->
        <svg class="wood-rail-left" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="catWoodV_${seq}" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#E7A15E"/>
              <stop offset="55%" stop-color="#D27F3A"/>
              <stop offset="100%" stop-color="#B56525"/>
            </linearGradient>
            <linearGradient id="catSisalV_${seq}" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#F6DFB8"/>
              <stop offset="55%" stop-color="#E3BE86"/>
              <stop offset="100%" stop-color="#C69A5B"/>
            </linearGradient>
          </defs>
          <rect x="1" y="0" width="16" height="300" fill="url(#catWoodV_${seq})" stroke="#332C2A" stroke-width="1.8" vector-effect="non-scaling-stroke"/>
          <rect x="1" y="112" width="16" height="76" fill="url(#catSisalV_${seq})" stroke="#332C2A" stroke-width="1.4" vector-effect="non-scaling-stroke"/>
          <path d="M1 118 L17 124 M1 128 L17 134 M1 138 L17 144 M1 148 L17 154 M1 158 L17 164 M1 168 L17 174 M1 178 L17 184"
                stroke="#A8793E" stroke-width="1.4" vector-effect="non-scaling-stroke"/>
        </svg>

        <!-- 右邊框 -->
        <svg class="wood-rail-right" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <rect x="1" y="0" width="16" height="300" fill="url(#catWoodV_${seq})" stroke="#332C2A" stroke-width="1.8" vector-effect="non-scaling-stroke"/>
          <rect x="1" y="112" width="16" height="76" fill="url(#catSisalV_${seq})" stroke="#332C2A" stroke-width="1.4" vector-effect="non-scaling-stroke"/>
          <path d="M1 118 L17 124 M1 128 L17 134 M1 138 L17 144 M1 148 L17 154 M1 158 L17 164 M1 168 L17 174 M1 178 L17 184"
                stroke="#A8793E" stroke-width="1.4" vector-effect="non-scaling-stroke"/>
        </svg>

        <!-- 左上角：偷看的賓士小黑貓 -->
        <svg class="wood-corner wood-corner-tl" viewBox="0 0 44 44" overflow="visible">
          <circle cx="20" cy="20" r="15" fill="#FFF8EE" stroke="#332C2A" stroke-width="2.2"/>
          <g class="${isAnimated ? "cat-corner-peek" : ""}">
            <path d="M11 17 L9.5 8 L17.5 13 Z" fill="#2F2A29" stroke="#332C2A" stroke-width="1.8" stroke-linejoin="round"/>
            <path d="M29 17 L30.5 8 L22.5 13 Z" fill="#2F2A29" stroke="#332C2A" stroke-width="1.8" stroke-linejoin="round"/>
            <ellipse cx="20" cy="21" rx="10.5" ry="9" fill="#2F2A29" stroke="#332C2A" stroke-width="1.8"/>
            <path d="M20 18 L13.5 27.5 C17 29.8 23 29.8 26.5 27.5 Z" fill="#FFFFFF"/>
            <circle cx="16.2" cy="20.4" r="1.9" fill="#F5B841"/>
            <circle cx="16.2" cy="20.4" r="0.95" fill="#2B2422"/>
            <circle cx="23.8" cy="20.4" r="1.9" fill="#F5B841"/>
            <circle cx="23.8" cy="20.4" r="0.95" fill="#2B2422"/>
            <polygon points="19.1,22.4 20.9,22.4 20,23.5" fill="#F28C88"/>
            <path d="M18.2 24.4 Q19.1 25.4 20 24.4 Q20.9 25.4 21.8 24.4" fill="none" stroke="#332C2A" stroke-width="1.2" stroke-linecap="round"/>
          </g>
        </svg>

        <!-- 右上角：暖橘毛線球 -->
        <svg class="wood-corner wood-corner-tr" viewBox="0 0 44 44" overflow="visible">
          <path d="M31 28 C37 32 39 36 34 39" fill="none" stroke="#E0782D" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="23" cy="21" r="14" fill="#F49D52" stroke="#332C2A" stroke-width="2.2"/>
          <path d="M12 16 C18 14 27 17 34 25 M10 22 C17 21 24 24 31 31 M16 10 C22 14 26 21 26 33 M24 9 C20 15 17 23 15 32"
                fill="none" stroke="#C55D1C" stroke-width="1.7" stroke-linecap="round"/>
        </svg>

        <!-- 左下角：可愛肉球徽章 -->
        <svg class="wood-corner wood-corner-bl" viewBox="0 0 44 44" overflow="visible">
          <circle cx="21" cy="23" r="14" fill="#FFF8EE" stroke="#332C2A" stroke-width="2.2"/>
          <g fill="#F49D52" stroke="#332C2A" stroke-width="1.3">
            <ellipse cx="21" cy="27" rx="5.8" ry="4.4"/>
            <circle cx="13.8" cy="21" r="2.4"/>
            <circle cx="18.3" cy="17.6" r="2.5"/>
            <circle cx="23.8" cy="17.6" r="2.5"/>
            <circle cx="28.2" cy="21" r="2.4"/>
          </g>
        </svg>

        <!-- 右下角：小魚乾吊飾 -->
        <svg class="wood-corner wood-corner-br" viewBox="0 0 44 44" overflow="visible">
          <circle cx="23" cy="23" r="14" fill="#FFEAD4" stroke="#332C2A" stroke-width="2.2"/>
          <g transform="rotate(-24 23 23)">
            <path d="M12 23 L17 19 L17 27 Z" fill="#F49D52" stroke="#332C2A" stroke-width="1.6" stroke-linejoin="round"/>
            <ellipse cx="24.5" cy="23" rx="8.2" ry="4.8" fill="#FFF8EE" stroke="#332C2A" stroke-width="1.7"/>
            <path d="M21 20 L21 26 M24.5 19.5 L24.5 26.5" stroke="#D27F3A" stroke-width="1.4" stroke-linecap="round"/>
            <circle cx="29" cy="22.3" r="1.2" fill="#332C2A"/>
          </g>
        </svg>
      </div>
    `;
  }

  /* =========================================================
     當日獎章（有章：鈴鐺橘金貓頭獎牌 / 0章：空紙箱與小雲）
     ========================================================= */
  function getMedalHTML(count) {
    const seq = ++medalSeq;
    const textStr = String(count ?? 0);
    const fontSize = textStr.length >= 3 ? 21 : (textStr.length === 2 ? 26 : 31);

    return `
      <div class="history-medal-badge" aria-label="當日獲得 ${escapeHTML(textStr)} 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <linearGradient id="catMedalGold_${seq}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#FFE0A6"/>
              <stop offset="52%" stop-color="#F49D52"/>
              <stop offset="100%" stop-color="#D97028"/>
            </linearGradient>
            <linearGradient id="catBellGold_${seq}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#FFF2B2"/>
              <stop offset="55%" stop-color="#F7C948"/>
              <stop offset="100%" stop-color="#D6951D"/>
            </linearGradient>
          </defs>

          <!-- 頂部項圈緞帶與小金鈴鐺 -->
          <path d="M31 6 L43 26 L53 26 L65 6 L54 6 L48 16 L42 6 Z" fill="#E0782D" stroke="#332C2A" stroke-width="2.2" stroke-linejoin="round"/>
          <circle cx="48" cy="24" r="7.5" fill="url(#catBellGold_${seq})" stroke="#332C2A" stroke-width="2"/>
          <line x1="42" y1="25" x2="54" y2="25" stroke="#332C2A" stroke-width="1.5"/>
          <circle cx="48" cy="27.2" r="1.5" fill="#332C2A"/>

          <!-- 貓耳與圓潤貓頭主體 -->
          <path d="M21 50 L16 27 L36 39 Z" fill="url(#catMedalGold_${seq})" stroke="#332C2A" stroke-width="2.6" stroke-linejoin="round"/>
          <path d="M22.5 46 L19.8 33.5 L31.2 40.5 Z" fill="#F9B8B0"/>
          <path d="M75 50 L80 27 L60 39 Z" fill="url(#catMedalGold_${seq})" stroke="#332C2A" stroke-width="2.6" stroke-linejoin="round"/>
          <path d="M73.5 46 L76.2 33.5 L64.8 40.5 Z" fill="#F9B8B0"/>

          <ellipse cx="48" cy="68" rx="35" ry="31" fill="url(#catMedalGold_${seq})" stroke="#332C2A" stroke-width="2.8"/>
          <ellipse cx="48" cy="70" rx="27" ry="23.5" fill="#FFFBF2" stroke="#E08B42" stroke-width="2"/>

          <!-- 可愛小鬍鬚 -->
          <path d="M12 67 L21 68.5 M13 74 L21.5 73 M75 68.5 L84 67 M74.5 73 L83 74"
                stroke="#332C2A" stroke-width="2.2" stroke-linecap="round"/>

          <!-- 章數文字 -->
          <text x="48" y="79" text-anchor="middle" font-size="${fontSize}" font-weight="900" fill="#332C2A" font-family="system-ui, -apple-system, sans-serif">${escapeHTML(textStr)}</text>
          <text x="48" y="90.5" text-anchor="middle" font-size="9.5" font-weight="800" fill="#C5601D" font-family="system-ui, -apple-system, sans-serif">STAMP</text>
        </svg>
      </div>
    `;
  }

  function getZeroMedalHTML() {
    const seq = ++medalSeq;
    return `
      <div class="history-medal-badge history-medal-zero" aria-label="當日獲得 0 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <linearGradient id="catBoxGrad_${seq}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#F2CCA0"/>
              <stop offset="100%" stop-color="#D9A36B"/>
            </linearGradient>
          </defs>
          <!-- 飄過的小白雲 -->
          <path d="M27 32 C22 32 19 28 21 24 C22 20 27 19 30 21 C33 16 42 17 44 22 C49 22 52 26 50 30 C49 32 46 32 44 32 Z"
                fill="#FFFDF8" stroke="#8C7B70" stroke-width="2" stroke-linejoin="round"/>
          <!-- 貓咪最愛的空紙箱 -->
          <polygon points="20,56 76,56 72,92 24,92" fill="url(#catBoxGrad_${seq})" stroke="#332C2A" stroke-width="2.4" stroke-linejoin="round"/>
          <polygon points="20,56 12,44 38,44 44,56" fill="#F8DDB9" stroke="#332C2A" stroke-width="2.2" stroke-linejoin="round"/>
          <polygon points="76,56 84,44 58,44 52,56" fill="#F8DDB9" stroke="#332C2A" stroke-width="2.2" stroke-linejoin="round"/>
          <!-- 紙箱上的小肉球標記與 0 -->
          <ellipse cx="48" cy="77" rx="6.2" ry="4.6" fill="#C4854E" opacity="0.55"/>
          <circle cx="40.5" cy="70.5" r="2.2" fill="#C4854E" opacity="0.55"/>
          <circle cx="45.2" cy="67.8" r="2.3" fill="#C4854E" opacity="0.55"/>
          <circle cx="50.8" cy="67.8" r="2.3" fill="#C4854E" opacity="0.55"/>
          <circle cx="55.5" cy="70.5" r="2.2" fill="#C4854E" opacity="0.55"/>
          <text x="48" y="39" text-anchor="middle" font-size="11" font-weight="800" fill="#8C7B70" font-family="sans-serif">zZz</text>
        </svg>
      </div>
    `;
  }

  function getCornerFlashSVG(idx = 0) {
    const gid = `catFlash_${idx}_${++flashSeq}`;
    return `
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <defs>
          <radialGradient id="${gid}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#FFF8DC"/>
            <stop offset="55%" stop-color="#F6B062"/>
            <stop offset="100%" stop-color="#E0782D" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="30" cy="30" r="24" fill="url(#${gid})"/>
        <path d="M30 8 L34.5 24 L51 30 L34.5 36 L30 52 L25.5 36 L9 30 L25.5 24 Z" fill="#FFFDF6" stroke="#E0782D" stroke-width="1.6" stroke-linejoin="round"/>
      </svg>
    `;
  }

  /* =========================================================
     成就圖片匯出渲染（背景、卡片、畫框）
     ========================================================= */
  async function drawExportBackground(ctx, width, height, helpers) {
    if (BG_MEDIA.enabled && BG_MEDIA.poster && helpers && typeof helpers.loadImage === "function") {
      try {
        const poster = await helpers.loadImage(BG_MEDIA.poster);
        if (poster) {
          const scale = Math.max(width / poster.width, height / poster.height);
          const dw = poster.width * scale;
          const dh = poster.height * scale;
          ctx.drawImage(poster, (width - dw) / 2, (height - dh) / 2, dw, dh);
          return;
        }
      } catch (_) {}
    }

    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, "#FFFBF3");
    bgGrad.addColorStop(1, "#FFF4E3");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 柔和暖橘光暈
    const glow1 = ctx.createRadialGradient(width * 0.14, height * 0.1, 10, width * 0.14, height * 0.1, width * 0.55);
    glow1.addColorStop(0, "rgba(255, 224, 184, 0.52)");
    glow1.addColorStop(1, "rgba(255, 249, 240, 0)");
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, width, height);

    // 散落肉球底紋
    ctx.save();
    ctx.fillStyle = "rgba(232, 164, 104, 0.16)";
    const step = 110;
    for (let y = 36; y < height; y += step) {
      for (let x = 34; x < width; x += step) {
        const ox = ((Math.floor(y / step) % 2) * step) / 2;
        const px = x + ox;
        ctx.save();
        ctx.translate(px, y);
        ctx.rotate(((px + y) % 3 === 0 ? 1 : -1) * 0.22);
        ctx.beginPath();
        ctx.ellipse(0, 4, 6.2, 4.8, 0, 0, Math.PI * 2);
        ctx.fill();
        [[-7, -3], [-2.5, -6.5], [2.5, -6.5], [7, -3]].forEach(([tx, ty]) => {
          ctx.beginPath();
          ctx.arc(tx, ty, 2.3, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      }
    }
    ctx.restore();
  }

  async function drawExportAchievementCard(ctx, rect, info, helpers) {
    const isRoseGold = Boolean(info && info.isSimpleGoal);
    const { x, y, width, height, radius = 18 } = rect;

    ctx.save();
    // 卡片立體底影
    ctx.fillStyle = "rgba(51, 44, 42, 0.11)";
    helpers.drawRoundRect(ctx, x, y + 4, width, height, radius);
    ctx.fill();

    // 卡片本體漸層
    helpers.drawRoundRect(ctx, x, y, width, height, radius);
    ctx.clip();

    const grad = ctx.createLinearGradient(x, y, x + width, y + height);
    if (isRoseGold) {
      grad.addColorStop(0, "#FFF9F0");
      grad.addColorStop(0.58, "#FFE6C6");
      grad.addColorStop(1, "#FFD29E");
    } else {
      grad.addColorStop(0, "#FFFDF8");
      grad.addColorStop(0.62, "#FFF2E0");
      grad.addColorStop(1, "#FFE6C8");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, width, height);

    // 左側裝飾色條
    ctx.fillStyle = isRoseGold ? "#332C2A" : "#F49D52";
    ctx.fillRect(x, y, 7, height);

    // 右下角淡肉球浮水印
    ctx.save();
    ctx.translate(x + width - 26, y + height - 22);
    ctx.rotate(-0.18);
    ctx.fillStyle = "rgba(217, 117, 42, 0.16)";
    ctx.beginPath();
    ctx.ellipse(0, 3, 7, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    [[-8, -3.5], [-3, -7.2], [3, -7.2], [8, -3.5]].forEach(([tx, ty]) => {
      ctx.beginPath();
      ctx.arc(tx, ty, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
    ctx.restore();

    // 外框描邊
    ctx.save();
    helpers.drawRoundRect(ctx, x, y, width, height, radius);
    ctx.lineWidth = 2;
    ctx.strokeStyle = isRoseGold ? "#C86722" : "#3F3430";
    ctx.stroke();
    ctx.restore();

    return {
      titleColor: "#332C2A",
      metaColor: "#63534B",
      textShadowColor: "",
      tagBg: "rgba(255, 253, 248, 0.92)",
      tagBorder: "rgba(224, 120, 45, 0.45)",
      tagColor: "#C5601D",
      badgeBg: "#FFFDF8",
      badgeBorder: isRoseGold ? "#C86722" : "#3F3430",
      badgeShadow: "rgba(51, 44, 42, 0.14)"
    };
  }

  async function drawExportFrame(ctx, rect, helpers) {
    ctx.save();
    helpers.drawRoundRect(ctx, rect.x + 11, rect.y + 11, rect.width - 22, rect.height - 22, 8);
    const sheen = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.width, rect.y + rect.height);
    sheen.addColorStop(0, "rgba(255, 255, 255, 0.35)");
    sheen.addColorStop(0.45, "rgba(255, 255, 255, 0.06)");
    sheen.addColorStop(1, "rgba(244, 157, 82, 0.08)");
    ctx.fillStyle = sheen;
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

  /* =========================================================
     初始化與主題切換生命週期管理
     ========================================================= */
  function initRuntime() {
    if (runtimeInitialized) return;
    runtimeInitialized = true;
    ensureThemeStyle();

    const mq = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
    reduceMotion = Boolean(mq && mq.matches);
    if (mq && typeof mq.addEventListener === "function") {
      mq.addEventListener("change", (e) => {
        reduceMotion = e.matches;
      });
    }

    const syncThemeState = () => {
      if (isThemeActive()) {
        startCatEngine();
      } else {
        stopCatEngine();
      }
    };

    docObserver = new MutationObserver(syncThemeState);
    docObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    document.addEventListener("visibilitychange", () => {
      if (!themeActive) return;
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!rafId) {
        lastFrameTs = 0;
        rafId = window.requestAnimationFrame(animationLoop);
      }
    });

    syncThemeState();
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
