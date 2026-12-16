(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  const THEME_ID = "rainbow-unicorn";

  const BG_MEDIA = {
    enabled: true,
    video: "themes/rainbow-unicorn/bg.mp4",
    poster: "themes/rainbow-unicorn/bg-poster.jpg",
    hideSvgSceneOnVideo: true
  };
  const BIG_REWARD_MEDIA = {
    src: "themes/rainbow-unicorn/redeem.mp4?v=20261216",
    loopStart: 1.85,
    loopEnd: 2.8,
    revealTime: 7.75
  };
  const MORANDI_RAINBOW_PALETTE = [
    { bg: "#ffa8c2", border: "#f27aa0" }, // 彩虹紅
    { bg: "#ffc48c", border: "#f09d54" }, // 彩虹橙
    { bg: "#ffe885", border: "#e8c448" }, // 彩虹黃
    { bg: "#98ebb8", border: "#5ec98c" }, // 彩虹綠
    { bg: "#92d9ff", border: "#59b5eb" }, // 彩虹藍
    { bg: "#a6b8ff", border: "#758ce8" }, // 彩虹靛
    { bg: "#cca8ff", border: "#a478eb" }  // 彩虹紫
  ];
  const MORANDI_RAINBOW_CYCLE = [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];

  let frameSeq = 0;
  let medalSeq = 0;
  let flashSeq = 0;
  let welcomeSeq = 0;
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
  let unicornJumpTimer = 0;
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
        bottom: calc(max(40.5%, 15.3vw) - 26px);
        width: clamp(192px, 48vw, 260px);
        aspect-ratio: 320 / 280;
        transform: translate3d(-50%, 116%, 0) scale(0.92);
        opacity: 0;
        transition:
          transform 0.92s cubic-bezier(0.22, 1, 0.36, 1),
          opacity 0.42s ease;
        will-change: transform, opacity;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-head {
        transform: translate3d(-50%, 44%, 0) scale(1);
        opacity: 1;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-wings {
        transform: translate3d(-50%, 58%, 0) scale(1);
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
      #${THEME_ID}-bg-layer .ru-uni-head,
      #${THEME_ID}-bg-layer .ru-uni-body {
        transition: transform 0.35s ease, opacity 0.28s ease;
      }
      #${THEME_ID}-bg-layer .ru-uni-wings-group {
        transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-wings .ru-uni-head,
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-wings .ru-uni-body {
        transform: translateY(112px);
        opacity: 0;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-wings .ru-uni-wings-group {
        transform: translateX(52px);
      }
      #${THEME_ID}-bg-layer .ru-uni-wing-l,
      #${THEME_ID}-bg-layer .ru-uni-wing-r {
        transform-origin: 0 0;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-head .ru-uni-wing-l {
        animation: ruWingGentleL 1.65s ease-in-out infinite;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-head .ru-uni-wing-r {
        animation: ruWingGentleR 1.65s ease-in-out -0.14s infinite;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-wings .ru-uni-wing-l {
        animation: ruWingFlapL 0.64s ease-in-out infinite;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-peek-wings .ru-uni-wing-r {
        animation: ruWingFlapR 0.64s ease-in-out -0.09s infinite;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-jumping {
        animation: ruUnicornJumpOut 1.55s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-jumping .ru-uni-head,
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-jumping .ru-uni-body,
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-jumping .ru-uni-wings-group {
        transition-duration: 0.16s;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-jumping .ru-unicorn-bob {
        animation: ruUnicornJumpTilt 1.55s ease-in-out forwards;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-jumping .ru-uni-wing-l {
        animation: ruWingJumpFlapL 1.55s ease-in-out forwards;
      }
      #${THEME_ID}-bg-layer .ru-unicorn-actor.is-jumping .ru-uni-wing-r {
        animation: ruWingJumpFlapR 1.55s ease-in-out forwards;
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
        animation: ruBtnEyeOpenBlink 0.42s ease-in-out forwards;
      }
      html[data-theme="${THEME_ID}"] #btn-open-settings.is-blinking .ru-btn-eye-closed {
        animation: ruBtnEyeClosedBlink 0.42s ease-in-out forwards;
      }
      html[data-theme="${THEME_ID}"] #btn-open-settings.is-blinking .ru-settings-svg {
        animation: ruBtnHeadNod 0.42s cubic-bezier(0.34, 1.56, 0.64, 1);
      }
      html:not([data-theme="${THEME_ID}"]) .ru-settings-svg {
        display: none;
      }

      /* 畫框右下角彩虹獨角獸出現與眨眼動畫（裱框與歷史檢視啟用） */
      html[data-theme="${THEME_ID}"] .ru-frame-uni-enter {
        transform-origin: 23px 24px;
        animation: ruFrameUniReveal 0.85s cubic-bezier(0.22, 1.38, 0.36, 1) 0.52s both;
      }
      html[data-theme="${THEME_ID}"] .ru-frame-uni-eye-open {
        animation: ruFrameUniBlinkOpen 1.65s ease-in-out 0.52s 1 both;
      }
      html[data-theme="${THEME_ID}"] .ru-frame-uni-eye-closed {
        opacity: 0;
        animation: ruFrameUniBlinkClosed 1.65s ease-in-out 0.52s 1 both;
      }
      html[data-theme="${THEME_ID}"] .ru-frame-uni-sparkle {
        transform-box: fill-box;
        transform-origin: center;
        animation: ruFrameUniSparklePop 1.35s ease-out 0.52s 1 both;
      }

      /* 背景天空飄落彩色亮片 */
      #${THEME_ID}-bg-layer .ru-seq-fall {
        transform-origin: 0 0;
      }
      #${THEME_ID}-bg-layer .ru-seq-fall.is-a {
        animation: ruSequinFallA 14s linear infinite;
      }
      #${THEME_ID}-bg-layer .ru-seq-fall.is-b {
        animation: ruSequinFallB 15s linear infinite;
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
        will-change: transform;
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
      .achievement-export-frame .ru-frame-uni-enter,
      .achievement-export-frame .ru-frame-uni-eye-open,
      .achievement-export-frame .ru-frame-uni-eye-closed,
      .achievement-export-frame .ru-frame-uni-sparkle,
      body.midnight-lock #${THEME_ID}-bg-layer .ru-cloud-drift-a,
      body.midnight-lock #${THEME_ID}-bg-layer .ru-cloud-drift-b,
      body.midnight-lock #${THEME_ID}-bg-layer .ru-cloud-drift-c,
      body.midnight-lock #${THEME_ID}-bg-layer .ru-star-float,
      body.midnight-lock #${THEME_ID}-bg-layer .ru-seq-fall,
      body.midnight-lock #${THEME_ID}-bg-layer .ru-unicorn-bob,
      body.midnight-lock #${THEME_ID}-bg-layer .ru-uni-wing-l,
      body.midnight-lock #${THEME_ID}-bg-layer .ru-uni-wing-r,
      body.midnight-lock #${THEME_ID}-bg-layer .ru-uni-eyes-open,
      body.midnight-lock #${THEME_ID}-bg-layer .ru-uni-eyes-closed,
      body.midnight-lock .ru-corner-twinkle,
      body.midnight-lock .ru-frame-uni-enter,
      body.midnight-lock .ru-frame-uni-eye-open,
      body.midnight-lock .ru-frame-uni-eye-closed,
      body.midnight-lock .ru-frame-uni-sparkle {
        animation: none !important;
      }
      .achievement-export-frame .ru-frame-uni-enter,
      .achievement-export-frame .ru-frame-uni-eye-open,
      .achievement-export-frame .ru-frame-uni-sparkle,
      body.midnight-lock .ru-frame-uni-enter,
      body.midnight-lock .ru-frame-uni-eye-open,
      body.midnight-lock .ru-frame-uni-sparkle {
        opacity: 1 !important;
        transform: none !important;
      }
      .achievement-export-frame .ru-frame-uni-eye-closed,
      body.midnight-lock .ru-frame-uni-eye-closed {
        opacity: 0 !important;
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
        0%, 100% { transform: translateY(1px) rotate(-1deg); }
        50% { transform: translateY(-5px) rotate(1.4deg); }
      }
      @keyframes ruUnicornWingsBob {
        0%, 100% { transform: translateY(2px); }
        50% { transform: translateY(-3px); }
      }
      @keyframes ruWingGentleL {
        0%, 100% { transform: rotate(-7deg); }
        50% { transform: rotate(11deg); }
      }
      @keyframes ruWingGentleR {
        0%, 100% { transform: rotate(-10deg); }
        50% { transform: rotate(8deg); }
      }
      @keyframes ruWingFlapL {
        0%, 100% { transform: rotate(-16deg); }
        48% { transform: rotate(19deg); }
      }
      @keyframes ruWingFlapR {
        0%, 100% { transform: rotate(-20deg); }
        48% { transform: rotate(13deg); }
      }
      @keyframes ruUnicornJumpOut {
        0% {
          transform: translate3d(-50%, var(--ru-jump-start-y, 48%), 0) scale(1);
          opacity: 1;
        }
        12% {
          transform: translate3d(-50%, calc(var(--ru-jump-start-y, 48%) + 10%), 0) scale(1.04, 0.94);
          opacity: 1;
        }
        36% {
          transform: translate3d(-50%, -46%, 0) scale(1.04);
          opacity: 1;
        }
        52% {
          transform: translate3d(-50%, -62%, 0) scale(1.06);
          opacity: 1;
        }
        68% {
          transform: translate3d(-50%, -26%, 0) scale(1.02);
          opacity: 1;
        }
        88% {
          transform: translate3d(-50%, 84%, 0) scale(0.96);
          opacity: 1;
        }
        100% {
          transform: translate3d(-50%, 116%, 0) scale(0.92);
          opacity: 0;
        }
      }
      @keyframes ruUnicornJumpTilt {
        0% { transform: translateY(0) rotate(0deg); }
        12% { transform: translateY(3px) rotate(4deg); }
        34% { transform: translateY(-4px) rotate(-14deg); }
        52% { transform: translateY(-8px) rotate(-5deg); }
        72% { transform: translateY(2px) rotate(16deg); }
        100% { transform: translateY(6px) rotate(22deg); }
      }
      @keyframes ruWingJumpFlapL {
        0%, 26% { transform: rotate(-12deg); }
        40% { transform: rotate(-30deg); }
        52% { transform: rotate(28deg); }
        68% { transform: rotate(-14deg); }
        100% { transform: rotate(0deg); }
      }
      @keyframes ruWingJumpFlapR {
        0%, 26% { transform: rotate(-16deg); }
        40% { transform: rotate(-34deg); }
        52% { transform: rotate(24deg); }
        68% { transform: rotate(-18deg); }
        100% { transform: rotate(0deg); }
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
        0% { transform: scale(1) rotate(0deg) translateY(0px); }
        34% { transform: scale(0.94, 0.92) rotate(-13deg) translateY(1.2px); }
        68% { transform: scale(1.05, 1.04) rotate(7deg) translateY(-0.6px); }
        100% { transform: scale(1) rotate(0deg) translateY(0px); }
      }
      @keyframes ruFrameUniReveal {
        0% { opacity: 0; transform: translate(0px, 19px) scale(0.58) rotate(12deg); }
        42% { opacity: 1; transform: translate(0px, -2.6px) scale(1.07) rotate(-4deg); }
        70% { opacity: 1; transform: translate(0px, 0.8px) scale(0.98) rotate(1.8deg); }
        100% { opacity: 1; transform: translate(0px, 0px) scale(1) rotate(0deg); }
      }
      @keyframes ruFrameUniBlinkOpen {
        0%, 66%, 82%, 100% { opacity: 1; }
        71%, 77% { opacity: 0; }
      }
      @keyframes ruFrameUniBlinkClosed {
        0%, 66%, 82%, 100% { opacity: 0; }
        71%, 77% { opacity: 1; }
      }
      @keyframes ruFrameUniSparklePop {
        0%, 58% { opacity: 0; transform: scale(0.2); }
        78% { opacity: 1; transform: scale(1.22); }
        100% { opacity: 1; transform: scale(1); }
      }
      @keyframes ruSequinFallA {
        0% { transform: translate(0px, -90px) rotate(0deg); opacity: 0; }
        10% { opacity: 0.88; }
        50% { transform: translate(26px, 840px) rotate(180deg); opacity: 0.86; }
        88% { opacity: 0.45; }
        100% { transform: translate(-16px, 1760px) rotate(360deg); opacity: 0; }
      }
      @keyframes ruSequinFallB {
        0% { transform: translate(0px, -90px) rotate(0deg); opacity: 0; }
        10% { opacity: 0.88; }
        50% { transform: translate(-26px, 860px) rotate(-180deg); opacity: 0.84; }
        88% { opacity: 0.45; }
        100% { transform: translate(16px, 1760px) rotate(-360deg); opacity: 0; }
      }
      /* 主題專屬寶貝歡迎動畫（固定於螢幕下半部，高度不超過螢幕一半） */
      html[data-theme="${THEME_ID}"] .ru-welcome-stage {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        height: min(46vh, 420px);
        max-height: 48vh;
        pointer-events: none;
        overflow: hidden;
      }
      html[data-theme="${THEME_ID}"] .ru-welcome-rainbow-svg {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        width: 100%;
        height: 100%;
        display: block;
        overflow: visible;
      }
      html[data-theme="${THEME_ID}"] .ru-w-rb-band {
        fill: none;
        stroke-linecap: round;
        stroke-dasharray: 105 140;
        stroke-dashoffset: 105;
        animation: ruWelcomeRainbowSweep 2.8s cubic-bezier(0.32, 0.08, 0.24, 1) forwards;
      }
      html[data-theme="${THEME_ID}"] .ru-w-rb-band.b2 { animation-delay: 0.02s; }
      html[data-theme="${THEME_ID}"] .ru-w-rb-band.b3 { animation-delay: 0.04s; }
      html[data-theme="${THEME_ID}"] .ru-w-rb-band.b4 { animation-delay: 0.06s; }
      html[data-theme="${THEME_ID}"] .ru-w-rb-band.b5 { animation-delay: 0.08s; }
      html[data-theme="${THEME_ID}"] .ru-w-rb-band.b6 { animation-delay: 0.1s; }
      html[data-theme="${THEME_ID}"] .ru-w-rb-sparkle {
        transform-box: fill-box;
        transform-origin: center;
        opacity: 0;
        animation: ruWelcomeSparkleFade 2.75s ease-in-out forwards;
      }
      html[data-theme="${THEME_ID}"] .ru-welcome-unicorn-wrap {
        position: absolute;
        left: 50%;
        bottom: 4%;
        width: clamp(230px, 66vw, 330px);
        aspect-ratio: 320 / 280;
        margin-left: calc(clamp(230px, 66vw, 330px) * -0.5);
        will-change: transform, opacity;
        animation: ruWelcomeUnicornPath 2.75s linear forwards;
      }
      html[data-theme="${THEME_ID}"] .ru-welcome-unicorn-svg {
        width: 100%;
        height: 100%;
        overflow: visible;
        filter: drop-shadow(0 8px 18px rgba(154, 110, 214, 0.28));
      }
      html[data-theme="${THEME_ID}"] .ru-w-leg-fl {
        transform-origin: 192px 202px;
        animation: ruWelcomeLegFront 2.75s ease-in-out forwards;
      }
      html[data-theme="${THEME_ID}"] .ru-w-leg-fr {
        transform-origin: 206px 194px;
        animation: ruWelcomeLegFrontFar 2.75s ease-in-out forwards;
      }
      html[data-theme="${THEME_ID}"] .ru-w-leg-bl {
        transform-origin: 112px 202px;
        animation: ruWelcomeLegBack 2.75s ease-in-out forwards;
      }
      html[data-theme="${THEME_ID}"] .ru-w-leg-br {
        transform-origin: 142px 204px;
        animation: ruWelcomeLegBackFar 2.75s ease-in-out forwards;
      }
      html[data-theme="${THEME_ID}"] .ru-w-head-nod {
        transform-origin: 176px 138px;
        animation: ruWelcomeHeadNod 2.75s ease-in-out forwards;
      }
      html[data-theme="${THEME_ID}"] .ru-w-eyes-open {
        animation: ruWelcomeEyesOpen 2.75s ease-in-out forwards;
      }
      html[data-theme="${THEME_ID}"] .ru-w-eyes-happy {
        opacity: 0;
        animation: ruWelcomeEyesHappy 2.75s ease-in-out forwards;
      }
      html[data-theme="${THEME_ID}"] .ru-w-wing-l {
        transform-origin: 128px 148px;
        animation: ruWelcomeWingL 2.75s ease-in-out forwards;
      }
      html[data-theme="${THEME_ID}"] .ru-w-wing-r {
        transform-origin: 136px 134px;
        animation: ruWelcomeWingR 2.75s ease-in-out forwards;
      }
      html[data-theme="${THEME_ID}"] .ru-w-tail {
        transform-origin: 106px 154px;
        animation: ruWelcomeTailSwish 2.75s ease-in-out forwards;
      }
      html[data-theme="${THEME_ID}"] .ru-w-nod-burst {
        transform-box: fill-box;
        transform-origin: center;
        opacity: 0;
        animation: ruWelcomeNodBurst 2.75s ease-out forwards;
      }

      @keyframes ruWelcomeRainbowSweep {
        0% { stroke-dashoffset: 105; opacity: 0.4; }
        6% { opacity: 0.94; }
        26% { stroke-dashoffset: 0; opacity: 0.94; }
        70% { stroke-dashoffset: 0; opacity: 0.94; }
        96% { stroke-dashoffset: -108; opacity: 0.85; }
        100% { stroke-dashoffset: -112; opacity: 0; }
      }
      @keyframes ruWelcomeSparkleFade {
        0%, 10% { opacity: 0; transform: scale(0.4) rotate(0deg); }
        28%, 68% { opacity: 0.95; transform: scale(1.08) rotate(24deg); }
        90%, 100% { opacity: 0; transform: scale(0.3) rotate(60deg); }
      }
      @keyframes ruWelcomeUnicornPath {
        0% { transform: translate3d(105vw, 52%, 0) rotate(10deg) scale(0.94); opacity: 0; }
        4% { opacity: 1; }
        14% { transform: translate3d(34vw, -16%, 0) rotate(12deg) scale(1.02); opacity: 1; }
        24% { transform: translate3d(4vw, 0%, 0) rotate(-4deg) scale(1); opacity: 1; }
        29% { transform: translate3d(0vw, 8%, 0) rotate(-2deg) scale(1.07, 0.89); opacity: 1; }
        36% { transform: translate3d(0vw, 0%, 0) rotate(0deg) scale(1, 1); opacity: 1; }
        60% { transform: translate3d(0vw, 0%, 0) rotate(0deg) scale(1, 1); opacity: 1; }
        67% { transform: translate3d(2vw, 7%, 0) rotate(-4deg) scale(1.06, 0.9); opacity: 1; }
        79% { transform: translate3d(-44vw, -22%, 0) rotate(14deg) scale(1.03); opacity: 1; }
        94% { transform: translate3d(-115vw, 14%, 0) rotate(-8deg) scale(0.96); opacity: 1; }
        100% { transform: translate3d(-128vw, 24%, 0) rotate(-10deg) scale(0.94); opacity: 0; }
      }
      @keyframes ruWelcomeLegFront {
        0%, 16% { transform: rotate(-44deg) scaleY(1.06); }
        24% { transform: rotate(-16deg) scaleY(1); }
        29% { transform: rotate(22deg) scaleY(0.84); }
        36%, 60% { transform: rotate(0deg) scaleY(1); }
        67% { transform: rotate(20deg) scaleY(0.85); }
        78%, 100% { transform: rotate(-46deg) scaleY(1.08); }
      }
      @keyframes ruWelcomeLegFrontFar {
        0%, 16% { transform: rotate(-34deg) scaleY(1.04); }
        24% { transform: rotate(-10deg) scaleY(1); }
        29% { transform: rotate(16deg) scaleY(0.86); }
        36%, 60% { transform: rotate(0deg) scaleY(1); }
        67% { transform: rotate(16deg) scaleY(0.86); }
        78%, 100% { transform: rotate(-36deg) scaleY(1.06); }
      }
      @keyframes ruWelcomeLegBack {
        0%, 16% { transform: rotate(42deg) scaleY(1.06); }
        24% { transform: rotate(14deg) scaleY(1); }
        29% { transform: rotate(-22deg) scaleY(0.84); }
        36%, 60% { transform: rotate(0deg) scaleY(1); }
        67% { transform: rotate(-20deg) scaleY(0.85); }
        78%, 100% { transform: rotate(44deg) scaleY(1.08); }
      }
      @keyframes ruWelcomeLegBackFar {
        0%, 16% { transform: rotate(32deg) scaleY(1.04); }
        24% { transform: rotate(10deg) scaleY(1); }
        29% { transform: rotate(-16deg) scaleY(0.86); }
        36%, 60% { transform: rotate(0deg) scaleY(1); }
        67% { transform: rotate(-16deg) scaleY(0.86); }
        78%, 100% { transform: rotate(34deg) scaleY(1.06); }
      }
      @keyframes ruWelcomeHeadNod {
        0%, 38% { transform: rotate(0deg) translateY(0px); }
        46% { transform: rotate(15deg) translateY(4px); }
        53% { transform: rotate(-3deg) translateY(-1px); }
        59%, 100% { transform: rotate(0deg) translateY(0px); }
      }
      @keyframes ruWelcomeEyesOpen {
        0%, 40%, 58%, 100% { opacity: 1; }
        43%, 55% { opacity: 0; }
      }
      @keyframes ruWelcomeEyesHappy {
        0%, 40%, 58%, 100% { opacity: 0; }
        43%, 55% { opacity: 1; }
      }
      @keyframes ruWelcomeWingL {
        0% { transform: rotate(-26deg); }
        12% { transform: rotate(22deg); }
        24% { transform: rotate(-14deg); }
        36%, 60% { transform: rotate(-4deg); }
        67% { transform: rotate(-18deg); }
        78% { transform: rotate(26deg); }
        88% { transform: rotate(-22deg); }
        100% { transform: rotate(16deg); }
      }
      @keyframes ruWelcomeWingR {
        0% { transform: rotate(-30deg); }
        12% { transform: rotate(18deg); }
        24% { transform: rotate(-18deg); }
        36%, 60% { transform: rotate(-8deg); }
        67% { transform: rotate(-22deg); }
        78% { transform: rotate(22deg); }
        88% { transform: rotate(-26deg); }
        100% { transform: rotate(12deg); }
      }
      @keyframes ruWelcomeTailSwish {
        0%, 24% { transform: rotate(12deg); }
        32% { transform: rotate(-8deg); }
        46% { transform: rotate(6deg); }
        60% { transform: rotate(-4deg); }
        78%, 100% { transform: rotate(16deg); }
      }
      @keyframes ruWelcomeNodBurst {
        0%, 41% { opacity: 0; transform: scale(0.3) translateY(8px); }
        48% { opacity: 1; transform: scale(1.15) translateY(-4px); }
        57% { opacity: 0.9; transform: scale(1) translateY(-8px); }
        64%, 100% { opacity: 0; transform: scale(0.5) translateY(-14px); }
      }
      /* 大獎勵兌換影片：全螢幕點擊熱區與提示 */
      html[data-theme="${THEME_ID}"] .ru-bigreward-hit {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        background: transparent;
        border: none;
        padding: 0 0 max(12vh, 84px);
        cursor: pointer;
        pointer-events: auto;
        -webkit-tap-highlight-color: transparent;
        display: flex;
        align-items: flex-end;
        justify-content: center;
        z-index: 12;
      }
      html[data-theme="${THEME_ID}"] .ru-bigreward-pulse {
        position: absolute;
        left: 50%;
        top: 48%;
        width: min(56vw, 240px);
        height: min(56vw, 240px);
        transform: translate(-50%, -50%);
        border-radius: 50%;
        border: 3px solid rgba(255, 255, 255, 0.85);
        box-shadow: 0 0 24px rgba(255, 134, 200, 0.55), inset 0 0 18px rgba(179, 140, 255, 0.35);
        animation: ruBigRewardPulse 1.6s ease-out infinite;
        pointer-events: none;
      }
      html[data-theme="${THEME_ID}"] .ru-bigreward-hint {
        position: relative;
        margin-bottom: -14px;
        padding: 10px 20px;
        border-radius: 999px;
        background: linear-gradient(135deg, rgba(255, 134, 200, 0.94) 0%, rgba(179, 140, 255, 0.94) 55%, rgba(115, 210, 255, 0.94) 100%);
        color: #ffffff;
        font-size: 16px;
        font-weight: 800;
        letter-spacing: 0.04em;
        border: 2px solid rgba(255, 255, 255, 0.92);
        box-shadow: 0 6px 20px rgba(140, 92, 214, 0.42);
        animation: ruBigRewardHintBob 1.4s ease-in-out infinite;
        pointer-events: none;
        white-space: nowrap;
      }
      @keyframes ruBigRewardPulse {
        0% { opacity: 0.85; transform: translate(-50%, -50%) scale(0.76); }
        100% { opacity: 0; transform: translate(-50%, -50%) scale(1.24); }
      }
      @keyframes ruBigRewardHintBob {
        0%, 100% { transform: translateY(0px) scale(1); }
        50% { transform: translateY(-6px) scale(1.04); }
      }

      @media (prefers-reduced-motion: reduce) {
        #${THEME_ID}-bg-layer .ru-cloud-drift-a,
        #${THEME_ID}-bg-layer .ru-cloud-drift-b,
        #${THEME_ID}-bg-layer .ru-cloud-drift-c,
        #${THEME_ID}-bg-layer .ru-star-float,
        #${THEME_ID}-bg-layer .ru-seq-fall,
        #${THEME_ID}-bg-layer .ru-unicorn-bob,
        #${THEME_ID}-bg-layer .ru-uni-wing-l,
        #${THEME_ID}-bg-layer .ru-uni-wing-r,
        #${THEME_ID}-bg-layer .ru-uni-eyes-open,
        #${THEME_ID}-bg-layer .ru-uni-eyes-closed,
        html[data-theme="${THEME_ID}"] .ru-corner-twinkle,
        html[data-theme="${THEME_ID}"] .ru-frame-uni-enter,
        html[data-theme="${THEME_ID}"] .ru-frame-uni-eye-open,
        html[data-theme="${THEME_ID}"] .ru-frame-uni-eye-closed,
        html[data-theme="${THEME_ID}"] .ru-frame-uni-sparkle {
          animation: none !important;
        }
        html[data-theme="${THEME_ID}"] .ru-frame-uni-enter,
        html[data-theme="${THEME_ID}"] .ru-frame-uni-eye-open,
        html[data-theme="${THEME_ID}"] .ru-frame-uni-sparkle {
          opacity: 1 !important;
          transform: none !important;
        }
        html[data-theme="${THEME_ID}"] .ru-frame-uni-eye-closed {
          opacity: 0 !important;
        }
        #${THEME_ID}-bg-layer .ru-unicorn-actor,
        #${THEME_ID}-bg-layer .ru-sequin-layer {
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
  /* 共用新版 3/4 側面彩虹獨角獸頭像 SVG（設定按鈕與畫框右下角共用，0..100 座標系） */
  function getUnicornBadgeInnerHTML(prefix, options = {}) {
    const openEyeClass = options.openEyeClass ? ` class="${options.openEyeClass}"` : "";
    const closedEyeClass = options.closedEyeClass ? ` class="${options.closedEyeClass}"` : "";
    const sparkleClass = options.sparkleClass ? ` class="${options.sparkleClass}"` : "";
    const includeClosedEyes = options.includeClosedEyes !== false;

    return `
      <defs>
        <linearGradient id="${prefix}_horn" x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stop-color="#fff8bd"/>
          <stop offset="42%" stop-color="#ffd54f"/>
          <stop offset="78%" stop-color="#e7a628"/>
          <stop offset="100%" stop-color="#c67d1b"/>
        </linearGradient>
        <linearGradient id="${prefix}_pink_puff" x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stop-color="#ffccd6"/>
          <stop offset="55%" stop-color="#ff9ab1"/>
          <stop offset="100%" stop-color="#f280a2"/>
        </linearGradient>
        <linearGradient id="${prefix}_bangs" x1="0.1" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stop-color="#f7c4ff"/>
          <stop offset="45%" stop-color="#d892fc"/>
          <stop offset="100%" stop-color="#b16ce6"/>
        </linearGradient>
        <linearGradient id="${prefix}_mane_up" x1="0.65" y1="0" x2="0.2" y2="1">
          <stop offset="0%" stop-color="#ffaa96"/>
          <stop offset="28%" stop-color="#ffe67d"/>
          <stop offset="64%" stop-color="#d5f28f"/>
          <stop offset="100%" stop-color="#7fdba3"/>
        </linearGradient>
        <linearGradient id="${prefix}_mane_lo" x1="0.3" y1="0" x2="0.55" y2="1">
          <stop offset="0%" stop-color="#90f0df"/>
          <stop offset="32%" stop-color="#87d8ff"/>
          <stop offset="68%" stop-color="#ba94ff"/>
          <stop offset="100%" stop-color="#ec8de4"/>
        </linearGradient>
        <linearGradient id="${prefix}_body" x1="0.2" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="74%" stop-color="#fffcfe"/>
          <stop offset="100%" stop-color="#f2e8f6"/>
        </linearGradient>
        <linearGradient id="${prefix}_muzzle" x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stop-color="#ffe8ef"/>
          <stop offset="60%" stop-color="#ffd9e5"/>
          <stop offset="100%" stop-color="#ffc5d7"/>
        </linearGradient>
        <radialGradient id="${prefix}_blush" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ff99b8" stop-opacity="0.74"/>
          <stop offset="68%" stop-color="#ffa9c4" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="#ffb8ce" stop-opacity="0"/>
        </radialGradient>
        <clipPath id="${prefix}_head_clip">
          <path d="M31 39 C32 30 43 27 56 28.5 C68 30 76 37 78 47 C81.5 54 82 63 77.5 69.5 C72.5 76 63 78 52 76 C43 74.5 36.5 70 33 63.5 C29 56.5 29.5 46.5 31 39 Z"/>
        </clipPath>
      </defs>

      <!-- 小段白胖頸部底座 -->
      <path d="M34 68 C33 78 33 86 35 92 L58 92 C60 85 59 77 56 71 Z" fill="url(#${prefix}_body)" stroke="#553233" stroke-width="2.6" stroke-linejoin="round"/>

      <!-- 遠側小耳朵 -->
      <path d="M62 28.5 C65 21 69 16 72 17 C74.5 18.5 74 25.5 71 32 Z" fill="#ffffff" stroke="#553233" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M65.5 27 C67.5 22.5 69.5 20 71 20.5 C72 21.5 71.5 25 70 28.5 Z" fill="#ffbfd3"/>

      <!-- 金角後方珊瑚粉頭頂鬃毛 -->
      <path d="M33.5 32.5 C35 23 44 17 54.5 18.5 C57.5 19 59.5 21.5 59 24.5 C52 26.5 43 29.5 33.5 32.5 Z" fill="url(#${prefix}_pink_puff)" stroke="#553233" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M41 23.5 C45.5 21 51 20.5 54.5 22" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.72"/>

      <!-- 圓潤 3/4 側面臉龐 -->
      <path d="M31 39 C32 30 43 27 56 28.5 C68 30 76 37 78 47 C81.5 54 82 63 77.5 69.5 C72.5 76 63 78 52 76 C43 74.5 36.5 70 33 63.5 C29 56.5 29.5 46.5 31 39 Z" fill="url(#${prefix}_body)"/>

      <!-- 粉嫩口鼻與臉部柔光陰影 -->
      <g clip-path="url(#${prefix}_head_clip)">
        <path d="M31 63 C39 72 53 75 69 72 C76 70.5 80.5 66.5 82.5 62 L83 80 L29 80 Z" fill="#efe2f4" opacity="0.5"/>
        <path d="M53 73 C53 63 59 55 69 53 C77 51.5 84 56 84 65 C84 74 75 80 63 79 C57 78.5 53 76 53 73 Z" fill="url(#${prefix}_muzzle)"/>
        <path d="M58 62 C61.5 57.5 68 55.5 74 55.5" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity="0.55"/>
      </g>

      <!-- 臉部外框暖棕描邊 -->
      <path d="M31 39 C32 30 43 27 56 28.5 C68 30 76 37 78 47 C81.5 54 82 63 77.5 69.5 C72.5 76 63 78 52 76 C43 74.5 36.5 70 33 63.5 C29 56.5 29.5 46.5 31 39 Z" fill="none" stroke="#553233" stroke-width="2.7" stroke-linejoin="round"/>

      <!-- 腮紅與小鼻孔 -->
      <ellipse cx="43.5" cy="64" rx="6.2" ry="3.3" fill="url(#${prefix}_blush)"/>
      <ellipse cx="65" cy="64.5" rx="1.6" ry="1.2" transform="rotate(-12 65 64.5)" fill="#4b2a29"/>
      <ellipse cx="76" cy="60.5" rx="1.3" ry="1.1" transform="rotate(-14 76 60.5)" fill="#4b2a29"/>

      <!-- 看向鏡頭的閃亮大眼（睜眼） -->
      <g${openEyeClass}>
        <path d="M41.5 51.2 L38 48.5 M43.8 48.6 L41.5 45.2" stroke="#462624" stroke-width="2" stroke-linecap="round"/>
        <ellipse cx="47.5" cy="54.5" rx="6.4" ry="7" fill="#462624"/>
        <path d="M43.2 58.2 Q47.5 61.5 51.8 58.2" fill="none" stroke="#9b615a" stroke-width="1.5" stroke-linecap="round" opacity="0.65"/>
        <circle cx="45.2" cy="51.6" r="2.3" fill="#ffffff"/>
        <circle cx="50.4" cy="57.2" r="1.15" fill="#ffffff"/>
        <path d="M73.5 44.2 L75.8 41 M75 46.4 L78.2 44.2" stroke="#462624" stroke-width="1.7" stroke-linecap="round"/>
        <ellipse cx="70" cy="48.5" rx="4.7" ry="5.9" fill="#462624"/>
        <path d="M67 51.8 Q70 54.2 73 51.8" fill="none" stroke="#9b615a" stroke-width="1.3" stroke-linecap="round" opacity="0.65"/>
        <circle cx="68.6" cy="46.2" r="1.75" fill="#ffffff"/>
        <circle cx="71.6" cy="50.8" r="0.9" fill="#ffffff"/>
      </g>

      ${includeClosedEyes ? `
      <!-- 眨眼狀態 -->
      <g${closedEyeClass}>
        <path d="M40.5 55 Q47.5 50 54.5 55" fill="none" stroke="#462624" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M40.5 54.5 L37.8 52.8 M42 52.8 L39.8 50.2" stroke="#462624" stroke-width="1.7" stroke-linecap="round"/>
        <path d="M65.2 49 Q70 45.2 74.8 49" fill="none" stroke="#462624" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M74.8 48.5 L77.6 46.8" stroke="#462624" stroke-width="1.6" stroke-linecap="round"/>
      </g>` : ""}

      <!-- 下層彩虹流動鬃毛 -->
      <path d="M10 54 C6 63 8 73 15 79 C18 81.5 18 84 15.5 85 C13 85.5 11.5 83 13 81.5 C9 82.5 7.5 88 12 91.5 C18 95.5 28 93 32 85 C36 77 34 68 28 62 C24 58 17 55 10 54 Z" fill="url(#${prefix}_mane_lo)" stroke="#553233" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M14.5 83.5 C17.5 87 23 85 23.5 80.5" fill="none" stroke="#553233" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M14 64 C15 71 19 76 25.5 79" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity="0.72"/>

      <!-- 上層蓬鬆彩虹鬃毛 -->
      <path d="M39 22.5 C26 20.5 14 28 10 41 C6.5 53 12 65 23 67 C29.5 68 34 63.5 33 58 C32 53.5 27 52.5 24.5 55.5 C22.5 57.5 24.5 60 27 59 C24 60.5 20 57.5 20 52 C20 44.5 25 38 32 33 C35 30 38 26 39 22.5 Z" fill="url(#${prefix}_mane_up)" stroke="#553233" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M21.5 28 C15 34 13 43 15 52.5" fill="none" stroke="#ffffff" stroke-width="1.9" stroke-linecap="round" opacity="0.78"/>

      <!-- 近側白耳朵 -->
      <path d="M29.5 42.5 C25 36 23.5 28.5 26 25.5 C29 23.5 34.5 28.5 37.5 35" fill="#ffffff" stroke="#553233" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M30.5 39.5 C27.5 35 26.5 30.5 28.5 28.5 C30.5 27.5 33.5 31 35 35 Z" fill="#ffb4cc" stroke="#553233" stroke-width="1.5" stroke-linejoin="round"/>

      <!-- 額頭蓬鬆紫色捲瀏海 -->
      <path d="M34.5 33.5 C38 41 46 44.5 55 42.5 C58 41.5 60 40 61 38 C53 37.5 45 35.5 37.5 30.5 Z" fill="url(#${prefix}_bangs)" stroke="#553233" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M34 33 C36 24 47.5 22.5 57.5 26.5 C63.5 29 67 30.5 70 29.5 C72.5 28.5 72.5 24.5 76.5 24 C81 23.5 84 28.5 82 34 C79.5 40 70.5 43.5 60.5 42 C52 41 46 37 42.5 34 C39 35.5 35.5 35.5 34 33 Z" fill="url(#${prefix}_bangs)" stroke="#553233" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M75 27.5 C77.5 27 79 29.5 77.5 32 C75.5 34.5 70.5 35 67.5 32.5" fill="none" stroke="#553233" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M42 28 C49.5 26.5 57 29.5 64.5 34 M40.5 37.5 C45 40 50 40.5 54 39.5" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.75"/>

      <!-- 金色螺旋獨角 -->
      <path d="M52 29 Q59 16 67.5 5 C68.5 3.5 69.5 4 69 6 Q66 20 62.5 33 Q57 32 52 29 Z" fill="url(#${prefix}_horn)" stroke="#553233" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M63.5 10.5 Q65.5 12 67 12.5 M60.5 16 Q63.5 18 66 18.5 M57 21.5 Q61 24 64.5 25 M54 26.5 Q58.5 29 63 30.5" fill="none" stroke="#6b4120" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M55.5 27 Q60.5 17 66.5 7.5" fill="none" stroke="#fffce2" stroke-width="1.5" stroke-linecap="round" opacity="0.82"/>

      <!-- 點綴星光 -->
      <path${sparkleClass} d="M88 64 L89.5 68 L93.5 69.5 L89.5 71 L88 75 L86.5 71 L82.5 69.5 L86.5 68 Z" fill="#ffe059"/>
    `;
  }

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

        <!-- 右下角：彩虹弧 + 從雲後探頭的新版彩虹獨角獸 + 蓬鬆雲朵 -->
        <svg class="wood-corner wood-corner-br" viewBox="0 0 44 44" overflow="visible">
          <defs>
            <clipPath id="ru_unic_${seq}">
              <rect x="-24" y="-34" width="92" height="64"/>
            </clipPath>
          </defs>
          <!-- 後層小彩虹弧 -->
          <g transform="translate(44 0) scale(-1 1)" opacity="0.9">
            <path d="M8 25 A15 15 0 0 1 33 14" fill="none" stroke="url(#${arcGrad})" stroke-width="6.5" stroke-linecap="round"/>
            <path d="M10 26 A12 12 0 0 1 30 17" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity="0.85"/>
          </g>
          <!-- 從雲後探出的彩虹獨角獸（面向畫框內側，裱框與歷史檢視帶出現與眨眼動畫） -->
          <g clip-path="url(#ru_unic_${seq})">
            <g class="${isAnimated ? "ru-frame-uni-enter" : ""}">
              <g transform="translate(45 -18) scale(-0.46 0.46)">
                ${getUnicornBadgeInnerHTML(`ru_funi_${seq}`, {
                  openEyeClass: isAnimated ? "ru-frame-uni-eye-open" : "",
                  closedEyeClass: isAnimated ? "ru-frame-uni-eye-closed" : "",
                  includeClosedEyes: isAnimated,
                  sparkleClass: isAnimated ? "ru-frame-uni-sparkle" : ""
                })}
              </g>
            </g>
          </g>
          <!-- 前層蓬鬆雲朵與星光 -->
          <g transform="translate(44 2) scale(-1 1)">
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
      { sel: ".wood-corner-br", x: rect.x + rect.width - 34, y: rect.y + rect.height - 34, w: 36, h: 36, bx: 18, by: 22 }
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
     7. 匯出成就卡片底色繪製（莫蘭迪彩虹色塊來回循環）
     ========================================================= */

  async function drawExportAchievementCard(ctx, rect, info, helpers) {
    const { x, y, width, height, radius = 16 } = rect;
    const isSimpleGoal = Boolean(info?.isSimpleGoal);
    const cardIdx = Math.max(0, Number(info?.index) || 0);
    const paletteIdx = MORANDI_RAINBOW_CYCLE[cardIdx % MORANDI_RAINBOW_CYCLE.length];
    const swatch = MORANDI_RAINBOW_PALETTE[paletteIdx];

    // 卡片陰影與彩虹色塊底層
    ctx.save();
    ctx.shadowColor = isSimpleGoal ? "rgba(154, 114, 214, 0.28)" : "rgba(126, 88, 178, 0.2)";
    ctx.shadowBlur = isSimpleGoal ? 18 : 14;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = isSimpleGoal ? 7 : 5;
    helpers.drawRoundRect(ctx, x, y, width, height, radius);
    ctx.fillStyle = swatch.bg;
    ctx.fill();
    ctx.restore();

    // 裁切至圓角卡片內：左右明暗受光、左側斜向反光、周圍立體厚度
    ctx.save();
    helpers.drawRoundRect(ctx, x, y, width, height, radius);
    ctx.clip();

    // 左亮右暗方向光
    const lightGrad = ctx.createLinearGradient(x, y, x + width, y + height * 0.26);
    lightGrad.addColorStop(0, "rgba(255, 255, 255, 0.22)");
    lightGrad.addColorStop(0.48, "rgba(255, 255, 255, 0.02)");
    lightGrad.addColorStop(1, "rgba(74, 42, 108, 0.14)");
    ctx.fillStyle = lightGrad;
    ctx.fillRect(x, y, width, height);

    // 左側斜向銳利反光（與 CSS 132deg 對齊）
    const sheenRad = (132 * Math.PI) / 180;
    const sheenDx = Math.sin(sheenRad);
    const sheenDy = -Math.cos(sheenRad);
    const sheenHalf = (width * Math.abs(sheenDx) + height * Math.abs(sheenDy)) / 2;
    const sheenCx = x + width / 2;
    const sheenCy = y + height / 2;
    const sheenGrad = ctx.createLinearGradient(
      sheenCx - sheenDx * sheenHalf,
      sheenCy - sheenDy * sheenHalf,
      sheenCx + sheenDx * sheenHalf,
      sheenCy + sheenDy * sheenHalf
    );
    sheenGrad.addColorStop(0, "rgba(255, 255, 255, 0.44)");
    sheenGrad.addColorStop(0.26, "rgba(255, 255, 255, 0.34)");
    sheenGrad.addColorStop(0.264, "rgba(255, 255, 255, 0)");
    sheenGrad.addColorStop(0.305, "rgba(255, 255, 255, 0)");
    sheenGrad.addColorStop(0.309, "rgba(255, 255, 255, 0.3)");
    sheenGrad.addColorStop(0.43, "rgba(255, 255, 255, 0.2)");
    sheenGrad.addColorStop(0.434, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(x, y, width, height);

    // 左上受光內緣厚度
    helpers.drawRoundRect(ctx, x + 1.8, y + 1.8, width, height, radius);
    ctx.strokeStyle = isSimpleGoal ? "rgba(255, 255, 255, 0.82)" : "rgba(255, 255, 255, 0.74)";
    ctx.lineWidth = 3.6;
    ctx.stroke();

    helpers.drawRoundRect(ctx, x + 0.8, y + 0.8, width, height, radius);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 右下暗部內緣厚度
    helpers.drawRoundRect(ctx, x - 2.2, y - 2.2, width, height, radius);
    ctx.strokeStyle = isSimpleGoal ? "rgba(74, 42, 108, 0.24)" : "rgba(74, 42, 108, 0.22)";
    ctx.lineWidth = 4.4;
    ctx.stroke();

    helpers.drawRoundRect(ctx, x - 1, y - 1, width, height, radius);
    ctx.strokeStyle = "rgba(74, 42, 108, 0.18)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // 同色系外框線＋左右明暗邊緣
    helpers.drawRoundRect(ctx, x + 0.75, y + 0.75, width - 1.5, height - 1.5, radius - 0.5);
    ctx.strokeStyle = swatch.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const rimGrad = ctx.createLinearGradient(x, y, x + width, y + height);
    rimGrad.addColorStop(0, "rgba(255, 255, 255, 0.45)");
    rimGrad.addColorStop(0.5, "rgba(255, 255, 255, 0)");
    rimGrad.addColorStop(1, "rgba(74, 42, 108, 0.24)");
    helpers.drawRoundRect(ctx, x + 0.75, y + 0.75, width - 1.5, height - 1.5, radius - 0.5);
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    return {
      titleColor: "#4f316d",
      metaColor: "#6b5284",
      textShadowColor: "",
      tagBg: "rgba(255, 255, 255, 0.76)",
      tagBorder: "rgba(136, 84, 191, 0.24)",
      tagColor: "#6d4696",
      badgeBg: "rgba(255, 252, 255, 0.96)",
      badgeBorder: swatch.border,
      badgeShadow: "rgba(169, 130, 224, 0.2)"
    };
  }

  /* =========================================================
     執行期擴充：混合影片背景 + 客製設定圖示 + 任務星光繞行
     ========================================================= */
  /* 預繪 6 色切面亮片模板並透過 <use> 低密度隨機飄落 */
  function buildFallingSequinsHTML() {
    const count = 15;
    const colStep = 1100 / count;

    const items = [];

    for (let i = 0; i < count; i++) {
      const tplIdx = Math.floor(Math.random() * 6);
      const x = Math.round(50 + i * colStep + (Math.random() - 0.5) * colStep * 0.65);
      const scale = (0.72 + Math.random() * 0.44).toFixed(2);
      const fallDur = (12.5 + Math.random() * 7).toFixed(2);
      const fallDelay = (-(Math.random() * Number(fallDur))).toFixed(2);
      const variant = i % 2 === 0 ? "is-a" : "is-b";

      items.push(`
        <g transform="translate(${x} 0)">
          <g class="ru-seq-fall ${variant}" style="animation-duration:${fallDur}s;animation-delay:${fallDelay}s;">
            <g transform="scale(${scale})">
              <use href="#ru_seq_c${tplIdx}"/>
            </g>
          </g>
        </g>`);
    }

    return `
      <defs>
        <linearGradient id="ru_sq_g0" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fff0f9"/>
          <stop offset="45%" stop-color="#ff8ccf"/>
          <stop offset="100%" stop-color="#ffcee9"/>
        </linearGradient>
        <linearGradient id="ru_sq_g1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fffbe0"/>
          <stop offset="48%" stop-color="#ffd154"/>
          <stop offset="100%" stop-color="#ffefaa"/>
        </linearGradient>
        <linearGradient id="ru_sq_g2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#e8f9ff"/>
          <stop offset="48%" stop-color="#70d2ff"/>
          <stop offset="100%" stop-color="#c4eeff"/>
        </linearGradient>
        <linearGradient id="ru_sq_g3" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#e8fff7"/>
          <stop offset="48%" stop-color="#6ce8c6"/>
          <stop offset="100%" stop-color="#c2faea"/>
        </linearGradient>
        <linearGradient id="ru_sq_g4" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f6ebff"/>
          <stop offset="48%" stop-color="#b78cff"/>
          <stop offset="100%" stop-color="#e2ccff"/>
        </linearGradient>
        <linearGradient id="ru_sq_g5" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fff1e8"/>
          <stop offset="48%" stop-color="#ffa185"/>
          <stop offset="100%" stop-color="#ffd8ca"/>
        </linearGradient>

        <!-- 6 片預先繪製的多彩亮片模板 -->
        <g id="ru_seq_c0">
          <polygon points="0,-13 10,0 0,13 -10,0" fill="url(#ru_sq_g0)" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round"/>
          <polygon points="0,-13 10,0 0,-1 -4,-6" fill="#ffffff" opacity="0.58"/>
        </g>
        <g id="ru_seq_c1">
          <polygon points="-6,-11 6,-11 12,0 6,11 -6,11 -12,0" fill="url(#ru_sq_g1)" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round"/>
          <polygon points="-6,-11 6,-11 12,0 -2,-1" fill="#ffffff" opacity="0.56"/>
        </g>
        <g id="ru_seq_c2">
          <circle cx="0" cy="0" r="10.5" fill="url(#ru_sq_g2)" stroke="#ffffff" stroke-width="1.2"/>
          <path d="M-7 -4 L4 -8 L7 -3 L-4 2 Z" fill="#ffffff" opacity="0.62"/>
        </g>
        <g id="ru_seq_c3">
          <polygon points="0,-13 10,0 0,13 -10,0" fill="url(#ru_sq_g3)" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round"/>
          <polygon points="0,-13 10,0 0,-1 -4,-6" fill="#ffffff" opacity="0.58"/>
        </g>
        <g id="ru_seq_c4">
          <polygon points="-6,-11 6,-11 12,0 6,11 -6,11 -12,0" fill="url(#ru_sq_g4)" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round"/>
          <polygon points="-6,-11 6,-11 12,0 -2,-1" fill="#ffffff" opacity="0.56"/>
        </g>
        <g id="ru_seq_c5">
          <circle cx="0" cy="0" r="10.5" fill="url(#ru_sq_g5)" stroke="#ffffff" stroke-width="1.2"/>
          <path d="M-7 -4 L4 -8 L7 -3 L-4 2 Z" fill="#ffffff" opacity="0.62"/>
        </g>
      </defs>
      <g class="ru-sequin-layer">${items.join("")}</g>`;
  }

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
                <svg class="ru-unicorn-svg" viewBox="0 0 320 280" aria-hidden="true">
                  <defs>
                    <linearGradient id="ru_uni_horn" x1="0.15" y1="0" x2="0.85" y2="1">
                      <stop offset="0%" stop-color="#fff8bd"/>
                      <stop offset="42%" stop-color="#ffd54f"/>
                      <stop offset="78%" stop-color="#e7a628"/>
                      <stop offset="100%" stop-color="#c67d1b"/>
                    </linearGradient>
                    <linearGradient id="ru_uni_pink_puff" x1="0.2" y1="0" x2="0.8" y2="1">
                      <stop offset="0%" stop-color="#ffccd6"/>
                      <stop offset="55%" stop-color="#ff9ab1"/>
                      <stop offset="100%" stop-color="#f280a2"/>
                    </linearGradient>
                    <linearGradient id="ru_uni_bangs" x1="0.1" y1="0" x2="0.85" y2="1">
                      <stop offset="0%" stop-color="#f7c4ff"/>
                      <stop offset="45%" stop-color="#d892fc"/>
                      <stop offset="100%" stop-color="#b16ce6"/>
                    </linearGradient>
                    <linearGradient id="ru_uni_mane_upper" x1="0.65" y1="0" x2="0.2" y2="1">
                      <stop offset="0%" stop-color="#ffaa96"/>
                      <stop offset="28%" stop-color="#ffe67d"/>
                      <stop offset="64%" stop-color="#d5f28f"/>
                      <stop offset="100%" stop-color="#7fdba3"/>
                    </linearGradient>
                    <linearGradient id="ru_uni_mane_lower" x1="0.3" y1="0" x2="0.55" y2="1">
                      <stop offset="0%" stop-color="#90f0df"/>
                      <stop offset="32%" stop-color="#87d8ff"/>
                      <stop offset="68%" stop-color="#ba94ff"/>
                      <stop offset="100%" stop-color="#ec8de4"/>
                    </linearGradient>
                    <linearGradient id="ru_uni_tail" x1="0.55" y1="0" x2="0.25" y2="1">
                      <stop offset="0%" stop-color="#92f3eb"/>
                      <stop offset="42%" stop-color="#8ecfff"/>
                      <stop offset="76%" stop-color="#c392ff"/>
                      <stop offset="100%" stop-color="#e98be0"/>
                    </linearGradient>
                    <linearGradient id="ru_uni_wing_near" x1="0.12" y1="0.08" x2="0.92" y2="0.92">
                      <stop offset="0%" stop-color="#ffe7ef"/>
                      <stop offset="28%" stop-color="#ffffff"/>
                      <stop offset="72%" stop-color="#fff8fa"/>
                      <stop offset="100%" stop-color="#eadcf5"/>
                    </linearGradient>
                    <linearGradient id="ru_uni_wing_far" x1="0.2" y1="0" x2="0.85" y2="1">
                      <stop offset="0%" stop-color="#ffdce9"/>
                      <stop offset="42%" stop-color="#fff4f8"/>
                      <stop offset="100%" stop-color="#e3d3f0"/>
                    </linearGradient>
                    <linearGradient id="ru_uni_body" x1="0.2" y1="0" x2="0.4" y2="1">
                      <stop offset="0%" stop-color="#ffffff"/>
                      <stop offset="74%" stop-color="#fffcfe"/>
                      <stop offset="100%" stop-color="#f2e8f6"/>
                    </linearGradient>
                    <linearGradient id="ru_uni_muzzle" x1="0.2" y1="0" x2="0.8" y2="1">
                      <stop offset="0%" stop-color="#ffe8ef"/>
                      <stop offset="60%" stop-color="#ffd9e5"/>
                      <stop offset="100%" stop-color="#ffc5d7"/>
                    </linearGradient>
                    <radialGradient id="ru_uni_blush" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stop-color="#ff99b8" stop-opacity="0.72"/>
                      <stop offset="68%" stop-color="#ffa9c4" stop-opacity="0.34"/>
                      <stop offset="100%" stop-color="#ffb8ce" stop-opacity="0"/>
                    </radialGradient>
                    <linearGradient id="ru_uni_hoof" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stop-color="#ffe878"/>
                      <stop offset="65%" stop-color="#e4a62d"/>
                      <stop offset="100%" stop-color="#c38119"/>
                    </linearGradient>
                    <clipPath id="ru_uni_head_clip">
                      <path d="M172 86 C174 68 196 62 222 65 C246 68 262 82 266 102 C273 116 274 134 265 147 C255 160 236 164 214 160 C196 157 183 148 176 135 C168 121 169 101 172 86 Z"/>
                    </clipPath>
                  </defs>

                  <!-- 身體、尾巴與四肢（露頭模式時大部分藏在雲後，只露翅膀模式自動下沉隱藏） -->
                  <g class="ru-uni-body">
                    <!-- 蓬鬆彩虹尾巴 -->
                    <path d="M104 148 C76 136 42 150 32 184 C27 201 34 226 16 238 C36 251 66 246 78 224 C86 210 78 186 88 173 C94 165 102 162 110 162 Z" fill="url(#ru_uni_tail)" stroke="#553233" stroke-width="4" stroke-linejoin="round"/>
                    <path d="M84 156 C62 156 46 172 44 196 C43 210 42 222 34 230" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.72"/>

                    <!-- 遠側前後腿 -->
                    <path d="M126 210 L132 252 C142 257 154 256 161 251 L156 210 Z" fill="url(#ru_uni_body)" stroke="#553233" stroke-width="4" stroke-linejoin="round"/>
                    <path d="M130 238 C140 242 152 242 160 237 L161 251 C154 256 142 257 132 252 Z" fill="url(#ru_uni_hoof)" stroke="#553233" stroke-width="3.6" stroke-linejoin="round"/>
                    <path d="M196 196 L216 218 L206 238 C215 246 226 246 234 239 L244 216 L216 184 Z" fill="url(#ru_uni_body)" stroke="#553233" stroke-width="4" stroke-linejoin="round"/>
                    <path d="M212 225 C220 231 229 232 237 228 L234 239 C226 246 215 246 206 238 Z" fill="url(#ru_uni_hoof)" stroke="#553233" stroke-width="3.6" stroke-linejoin="round"/>

                    <!-- 圓潤白胖身軀與近側雙腿 -->
                    <path d="M116 146 C96 154 88 178 96 204 C96 216 86 226 88 242 L92 260 C102 266 116 266 124 260 L122 226 C140 229 158 228 172 224 L176 262 C186 268 200 268 208 261 L204 216 C219 204 226 184 220 156 L168 144 Z" fill="url(#ru_uni_body)" stroke="#553233" stroke-width="4.2" stroke-linejoin="round"/>
                    <!-- 近側金色蹄子 -->
                    <path d="M90 246 C100 251 114 251 123 246 L124 260 C116 266 102 266 92 260 Z" fill="url(#ru_uni_hoof)" stroke="#553233" stroke-width="3.6" stroke-linejoin="round"/>
                    <path d="M174 248 C184 253 198 253 207 248 L208 261 C200 268 186 268 176 262 Z" fill="url(#ru_uni_hoof)" stroke="#553233" stroke-width="3.6" stroke-linejoin="round"/>
                    <!-- 臀部金色小斑點 -->
                    <circle cx="112" cy="171" r="3.4" fill="#e6b33a"/>
                    <circle cx="122" cy="173" r="4" fill="#e6b33a"/>
                    <circle cx="107" cy="183" r="4.4" fill="#e6b33a"/>
                  </g>

                  <!-- 背上的雙層羽毛翅膀（以根部為軸心上下拍動；露翅模式只露出後半段羽毛） -->
                  <g class="ru-uni-wings-group">
                    <!-- 遠側翅膀（後方較高） -->
                    <g transform="translate(136 134)">
                      <g class="ru-uni-wing-r">
                        <g transform="translate(-136 -134)">
                          <path d="M136 134 C134 108 126 80 116 62 C112 54 103 57 104 68 C104 75 107 82 109 86 C100 84 95 90 99 98 C102 104 108 109 112 112 C105 113 103 120 108 126 C115 133 126 137 136 134 Z" fill="url(#ru_uni_wing_far)" stroke="#553233" stroke-width="3.8" stroke-linejoin="round"/>
                          <path d="M111 66 C116 80 122 98 126 118" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity="0.8"/>
                        </g>
                      </g>
                    </g>

                    <!-- 近側主翅膀（前方較大、含內層羽毛鱗片） -->
                    <g transform="translate(128 148)">
                      <g class="ru-uni-wing-l">
                        <g transform="translate(-128 -148)">
                          <path d="M128 148 C132 126 122 103 104 89 C88 77 72 67 63 66 C54 65 53 75 60 84 C65 90 71 95 75 98 C62 94 53 98 56 107 C59 115 68 120 76 122 C67 123 64 130 70 136 C75 141 84 142 90 142 C82 145 81 152 89 156 C98 160 115 158 128 148 Z" fill="url(#ru_uni_wing_near)" stroke="#553233" stroke-width="4" stroke-linejoin="round"/>
                          <!-- 翅膀內側柔粉陰影與雙層小羽毛 -->
                          <path d="M123 145 C120 130 112 114 96 102 C89 97 82 96 79 99 C88 103 92 110 86 114 C94 116 97 123 92 128 C100 130 103 136 99 141 C106 140 112 142 117 147 Z" fill="#f7dde9" opacity="0.55"/>
                          <path d="M118 143 C112 138 106 138 102 140 C106 134 102 128 95 127 C99 121 96 114 88 112 C94 107 90 99 81 97" fill="none" stroke="#553233" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
                          <!-- 主羽前緣亮光 -->
                          <path d="M115 112 C102 96 84 82 67 74" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" opacity="0.88"/>
                          <path d="M98 125 C84 114 71 107 63 105" fill="none" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round" opacity="0.72"/>
                        </g>
                      </g>
                    </g>
                  </g>

                  <!-- 頭部、彩虹長鬃毛、紫捲瀏海與螺旋金角（露頭模式顯示，露翅模式隱藏） -->
                  <g class="ru-uni-head">
                    <!-- 遠側小耳朵（從金角後方探出） -->
                    <path d="M234 65 C240 50 248 40 254 42 C259 45 258 59 252 72 Z" fill="#ffffff" stroke="#553233" stroke-width="4" stroke-linejoin="round"/>
                    <path d="M241 62 C245 53 249 48 252 49 C254 51 253 58 250 65 Z" fill="#ffbfd3"/>

                    <!-- 金角後方的珊瑚粉頭頂鬃毛 -->
                    <path d="M177 73 C180 54 198 42 219 45 C225 46 229 51 228 57 C214 61 196 67 177 73 Z" fill="url(#ru_uni_pink_puff)" stroke="#553233" stroke-width="4" stroke-linejoin="round"/>
                    <path d="M192 55 C201 50 212 49 219 52" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" opacity="0.72"/>

                    <!-- 圓潤 3/4 側面臉龐 -->
                    <path d="M172 86 C174 68 196 62 222 65 C246 68 262 82 266 102 C273 116 274 134 265 147 C255 160 236 164 214 160 C196 157 183 148 176 135 C168 121 169 101 172 86 Z" fill="url(#ru_uni_body)"/>

                    <!-- 裁切在臉部內的粉嫩微凸口鼻與柔光陰影 -->
                    <g clip-path="url(#ru_uni_head_clip)">
                      <path d="M172 134 C188 152 216 158 248 152 C262 149 271 141 275 132 L276 168 L168 168 Z" fill="#efe2f4" opacity="0.5"/>
                      <path d="M216 154 C216 134 228 118 248 114 C264 111 278 120 278 138 C278 156 260 168 236 166 C224 165 216 160 216 154 Z" fill="url(#ru_uni_muzzle)"/>
                      <path d="M226 132 C233 123 246 119 258 119" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity="0.55"/>
                    </g>

                    <!-- 臉部外輪廓暖棕描邊 -->
                    <path d="M172 86 C174 68 196 62 222 65 C246 68 262 82 266 102 C273 116 274 134 265 147 C255 160 236 164 214 160 C196 157 183 148 176 135 C168 121 169 101 172 86 Z" fill="none" stroke="#553233" stroke-width="4.2" stroke-linejoin="round"/>

                    <!-- 粉暈腮紅與雙小鼻孔 -->
                    <ellipse cx="197" cy="136" rx="12" ry="6.2" fill="url(#ru_uni_blush)"/>
                    <ellipse cx="240" cy="137" rx="2.6" ry="2" transform="rotate(-12 240 137)" fill="#4b2a29"/>
                    <ellipse cx="262" cy="129" rx="2.1" ry="1.8" transform="rotate(-14 262 129)" fill="#4b2a29"/>

                    <!-- 看向鏡頭的閃亮大眼（睜眼） -->
                    <g class="ru-uni-eyes-open">
                      <!-- 近側大眼 -->
                      <path d="M194 111 L188 106 M198 106 L194 100" stroke="#462624" stroke-width="3" stroke-linecap="round"/>
                      <ellipse cx="205" cy="117" rx="12" ry="13" fill="#462624"/>
                      <path d="M197 124 Q205 130 213 124" fill="none" stroke="#9b615a" stroke-width="2.4" stroke-linecap="round" opacity="0.65"/>
                      <circle cx="200.5" cy="111.5" r="4.3" fill="#ffffff"/>
                      <circle cx="210.5" cy="122" r="2.1" fill="#ffffff"/>
                      <!-- 遠側眼睛（3/4 透視略窄） -->
                      <path d="M256 97 L260 91 M259 101 L265 97" stroke="#462624" stroke-width="2.6" stroke-linecap="round"/>
                      <ellipse cx="250" cy="105" rx="8.6" ry="11" fill="#462624"/>
                      <path d="M244.5 111.5 Q250 116 255.5 111.5" fill="none" stroke="#9b615a" stroke-width="2" stroke-linecap="round" opacity="0.65"/>
                      <circle cx="247.5" cy="100.5" r="3.2" fill="#ffffff"/>
                      <circle cx="253" cy="109.5" r="1.6" fill="#ffffff"/>
                    </g>

                    <!-- 定時眨眼狀態 -->
                    <g class="ru-uni-eyes-closed">
                      <path d="M192 118 Q205 109 218 118" fill="none" stroke="#462624" stroke-width="3.6" stroke-linecap="round"/>
                      <path d="M192 117 L187 114 M195 114 L191 109" stroke="#462624" stroke-width="2.5" stroke-linecap="round"/>
                      <path d="M241 106 Q250 99 259 106" fill="none" stroke="#462624" stroke-width="3.3" stroke-linecap="round"/>
                      <path d="M259 105 L264 102" stroke="#462624" stroke-width="2.4" stroke-linecap="round"/>
                    </g>

                    <!-- 下層流動彩虹長鬃毛（薄荷藍 → 天藍 → 薰衣草紫 → 粉紫捲尾） -->
                    <path d="M130 116 C122 134 126 154 140 166 C146 171 146 176 141 178 C136 179 133 174 136 171 C128 173 125 184 134 191 C146 199 166 194 174 178 C182 162 178 144 166 132 C158 124 144 118 130 116 Z" fill="url(#ru_uni_mane_lower)" stroke="#553233" stroke-width="4" stroke-linejoin="round"/>
                    <path d="M139 175 C145 182 156 178 157 169" fill="none" stroke="#553233" stroke-width="2.8" stroke-linecap="round"/>
                    <path d="M138 136 C140 150 148 160 161 166" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" opacity="0.72"/>

                    <!-- 上層蓬鬆彩虹鬃毛（暖橘 → 奶油黃 → 嫩薄荷綠捲尾） -->
                    <path d="M188 53 C162 49 138 64 130 90 C123 114 134 138 156 142 C169 144 178 135 176 124 C174 115 164 113 159 119 C155 123 159 128 164 126 C158 129 150 123 150 112 C150 97 160 84 174 74 C180 68 186 60 188 53 Z" fill="url(#ru_uni_mane_upper)" stroke="#553233" stroke-width="4" stroke-linejoin="round"/>
                    <path d="M153 64 C140 76 136 94 140 113" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.78"/>

                    <!-- 近側白耳朵（層疊於彩虹鬃毛上） -->
                    <path d="M169 93 C160 80 157 65 162 59 C168 55 179 65 185 78" fill="#ffffff" stroke="#553233" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M171 87 C165 78 163 69 167 65 C171 63 177 70 180 78 Z" fill="#ffb4cc" stroke="#553233" stroke-width="2.2" stroke-linejoin="round"/>

                    <!-- 額頭蓬鬆紫色捲瀏海（下層波浪 + 上層大捲） -->
                    <path d="M179 75 C186 90 202 97 220 93 C226 91 230 88 232 84 C216 83 200 79 185 69 Z" fill="url(#ru_uni_bangs)" stroke="#553233" stroke-width="3.8" stroke-linejoin="round"/>
                    <path d="M178 74 C182 56 205 53 225 61 C237 66 244 69 250 67 C255 65 255 57 263 56 C272 55 278 65 274 76 C269 88 251 95 231 92 C214 90 202 82 195 76 C188 79 181 79 178 74 Z" fill="url(#ru_uni_bangs)" stroke="#553233" stroke-width="4" stroke-linejoin="round"/>
                    <path d="M260 63 C265 62 268 67 265 72 C261 77 251 78 245 73" fill="none" stroke="#553233" stroke-width="3" stroke-linecap="round"/>
                    <path d="M194 64 C209 61 224 67 239 76 M191 83 C200 88 210 89 218 87" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" opacity="0.75"/>

                    <!-- 金色螺旋獨角（前傾角度） -->
                    <path d="M214 66 Q228 40 245 18 C247 15 249 16 248 20 Q242 48 235 74 Q224 72 214 66 Z" fill="url(#ru_uni_horn)" stroke="#553233" stroke-width="3.8" stroke-linejoin="round"/>
                    <path d="M237 29 Q241 32 244 33 M231 40 Q237 44 242 45 M224 51 Q232 56 239 58 M218 61 Q227 66 236 69" fill="none" stroke="#6b4120" stroke-width="2.5" stroke-linecap="round"/>
                    <path d="M221 62 Q231 42 243 23" fill="none" stroke="#fffce2" stroke-width="2.4" stroke-linecap="round" opacity="0.82"/>

                    <!-- 周圍暖金星光點綴 -->
                    <path d="M284 134 L286.6 141 L293.6 143.6 L286.6 146.2 L284 153.2 L281.4 146.2 L274.4 143.6 L281.4 141 Z" fill="#ffe059"/>
                    <circle cx="152" cy="40" r="2.6" fill="#ffe059"/>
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
        ${buildFallingSequinsHTML()}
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
    if (unicornJumpTimer) {
      clearTimeout(unicornJumpTimer);
      unicornJumpTimer = 0;
    }
    if (hideImmediately && unicornHostEl) {
      unicornHostEl.classList.remove("is-peek-head", "is-peek-wings", "is-jumping");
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
  function isPointInRect(x, y, rect, pad = 12) {
    if (!rect || (rect.width === 0 && rect.height === 0)) return false;
    return (
      x >= rect.left - pad &&
      x <= rect.right + pad &&
      y >= rect.top - pad &&
      y <= rect.bottom + pad
    );
  }

  function isTouchOnInteractiveUI(target) {
    if (!target || typeof target.closest !== "function") return false;
    return !!target.closest(
      "button, a, input, select, textarea, label, [role='button'], .modal-overlay, .modal-box, .task-item, .stamp-box, .quick-reward-card, .big-reward-card, .achievement-card, .redemption-item, .redeem-bar, .main-header, .tabs, .date-bar, .bank-subtabs, .simple-mode-bar, .simple-goal-card"
    );
  }

  function triggerUnicornJump() {
    if (!unicornHostEl || unicornJumpTimer) return;
    const isWingsOnly = unicornHostEl.classList.contains("is-peek-wings");
    const isHeadPeek = unicornHostEl.classList.contains("is-peek-head");
    if (!isWingsOnly && !isHeadPeek) return;

    stopUnicornPeekLoop(false);
    unicornHostEl.style.setProperty("--ru-jump-start-y", isWingsOnly ? "58%" : "44%");
    unicornHostEl.classList.remove("is-peek-head", "is-peek-wings", "is-jumping");
    void unicornHostEl.offsetWidth;
    unicornHostEl.classList.add("is-jumping");

    unicornJumpTimer = window.setTimeout(() => {
      unicornJumpTimer = 0;
      if (unicornHostEl) {
        unicornHostEl.classList.remove("is-jumping");
      }
      scheduleNextUnicornPeek(3200 + Math.random() * 4600);
    }, 1580);
  }

  function handleUnicornPointerDown(ev) {
    if (!isThemeActive() || document.hidden || isMidnightLocked() || isReducedMotion()) return;
    if (!unicornHostEl || unicornJumpTimer) return;
    if (bgLayerEl && bgLayerEl.classList.contains("has-video-bg") && bgLayerEl.classList.contains("hide-svg-scene")) {
      return;
    }

    const isHeadPeek = unicornHostEl.classList.contains("is-peek-head");
    const isWingsOnly = unicornHostEl.classList.contains("is-peek-wings");
    if (!isHeadPeek && !isWingsOnly) return;
    if (isTouchOnInteractiveUI(ev.target)) return;

    const x = ev.clientX;
    const y = ev.clientY;
    const wingsEl = unicornHostEl.querySelector(".ru-uni-wings-group");
    if (isWingsOnly) {
      if (wingsEl && isPointInRect(x, y, wingsEl.getBoundingClientRect(), 16)) {
        triggerUnicornJump();
      }
      return;
    }

    const headEl = unicornHostEl.querySelector(".ru-uni-head");
    if (
      (headEl && isPointInRect(x, y, headEl.getBoundingClientRect(), 14)) ||
      (wingsEl && isPointInRect(x, y, wingsEl.getBoundingClientRect(), 14))
    ) {
      triggerUnicornJump();
    }
  }

  function syncUnicornPeekState() {
    if (!unicornHostEl) return;
    if (!isThemeActive() || document.hidden || isMidnightLocked() || isReducedMotion()) {
      stopUnicornPeekLoop(true);
      return;
    }
    if (!unicornPeekTimer && !unicornHideTimer && !unicornJumpTimer) {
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
    }, 440);
  }

  function injectCustomSettingsIcon() {
    const btn = document.getElementById("btn-open-settings");
    if (!btn) return;

    if (!btn.querySelector(".ru-settings-svg")) {
      const wrap = document.createElement("div");
      wrap.innerHTML = `
        <svg class="ru-settings-svg" viewBox="0 0 100 100" aria-hidden="true">
          ${getUnicornBadgeInnerHTML("ru_btn", {
            openEyeClass: "ru-btn-eye-open",
            closedEyeClass: "ru-btn-eye-closed",
            includeClosedEyes: true
          })}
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
        <circle cx="12" cy="12" r="9" fill="${color}" opacity="0.28"/>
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

    if (taskOrbits.size > 0 && isTaskWallVisible() && !document.hidden) {
      if (!taskAnimRaf) {
        lastFrameTs = performance.now();
        taskAnimRaf = requestAnimationFrame(stepTaskOrbits);
      }
    } else if (taskAnimRaf) {
      cancelAnimationFrame(taskAnimRaf);
      taskAnimRaf = 0;
    }
  }

  function isTaskWallVisible() {
    const wall = document.getElementById("task-wall-list");
    return !!(wall && wall.getClientRects().length > 0);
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
    if (
      !isThemeActive() ||
      document.hidden ||
      isReducedMotion() ||
      isMidnightLocked() ||
      taskOrbits.size === 0 ||
      !isTaskWallVisible()
    ) {
      taskAnimRaf = 0;
      return;
    }

    const elapsed = ts - lastFrameTs;
    if (elapsed < 33) {
      taskAnimRaf = requestAnimationFrame(stepTaskOrbits);
      return;
    }

    const dt = Math.min(0.08, Math.max(0, elapsed / 1000));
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
      document.addEventListener("pointerdown", handleUnicornPointerDown, { passive: true });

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
      document.addEventListener("click", (ev) => {
        if (!isThemeActive()) return;
        if (ev.target && ev.target.closest && ev.target.closest(".tab-btn")) {
          requestAnimationFrame(() => syncTaskOrbits());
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
  function buildWelcomeStageHTML(seq) {
    const p = `ru_w_${seq}`;
    return `
      <div class="ru-welcome-stage" aria-hidden="true">
        <!-- 彩虹拱道：從右下角彎曲往左上方延伸至螢幕左側外，結束時往左收走 -->
        <svg class="ru-welcome-rainbow-svg" viewBox="0 0 420 260" preserveAspectRatio="none">
          <g opacity="0.95">
            <path class="ru-w-rb-band b1" pathLength="100" d="M 432 272 C 378 118, 224 62, -36 124" stroke="#ff6b8b" stroke-width="22"/>
            <path class="ru-w-rb-band b2" pathLength="100" d="M 416 280 C 362 136, 218 82, -36 144" stroke="#ffad5a" stroke-width="22"/>
            <path class="ru-w-rb-band b3" pathLength="100" d="M 400 288 C 346 154, 212 102, -36 164" stroke="#ffe169" stroke-width="22"/>
            <path class="ru-w-rb-band b4" pathLength="100" d="M 384 296 C 330 172, 206 122, -36 184" stroke="#7be8a8" stroke-width="22"/>
            <path class="ru-w-rb-band b5" pathLength="100" d="M 368 304 C 314 190, 200 142, -36 204" stroke="#6ecbff" stroke-width="22"/>
            <path class="ru-w-rb-band b6" pathLength="100" d="M 352 312 C 298 208, 194 162, -36 224" stroke="#ba8cff" stroke-width="22"/>
          </g>
          <!-- 彩虹上的點綴星芒 -->
          <path class="ru-w-rb-sparkle" d="M 86 116 L 89 124 L 97 127 L 89 130 L 86 138 L 83 130 L 75 127 L 83 124 Z" fill="#ffffff"/>
          <path class="ru-w-rb-sparkle" style="animation-delay:0.14s;" d="M 326 150 L 329 158 L 337 161 L 329 164 L 326 172 L 323 164 L 315 161 L 323 158 Z" fill="#fff7b8"/>
          <path class="ru-w-rb-sparkle" style="animation-delay:0.26s;" d="M 218 88 L 220 94 L 226 96 L 220 98 L 218 104 L 216 98 L 210 96 L 216 94 Z" fill="#ffffff"/>
        </svg>

        <!-- 大型彩虹獨角獸（面朝左側，含四肢跳躍伸直／落地彎曲與點頭動畫） -->
        <div class="ru-welcome-unicorn-wrap">
          <svg class="ru-welcome-unicorn-svg" viewBox="0 0 320 280">
            <defs>
              <linearGradient id="${p}_horn" x1="0.15" y1="0" x2="0.85" y2="1">
                <stop offset="0%" stop-color="#fff8bd"/>
                <stop offset="42%" stop-color="#ffd54f"/>
                <stop offset="78%" stop-color="#e7a628"/>
                <stop offset="100%" stop-color="#c67d1b"/>
              </linearGradient>
              <linearGradient id="${p}_pink_puff" x1="0.2" y1="0" x2="0.8" y2="1">
                <stop offset="0%" stop-color="#ffccd6"/>
                <stop offset="55%" stop-color="#ff9ab1"/>
                <stop offset="100%" stop-color="#f280a2"/>
              </linearGradient>
              <linearGradient id="${p}_bangs" x1="0.1" y1="0" x2="0.85" y2="1">
                <stop offset="0%" stop-color="#f7c4ff"/>
                <stop offset="45%" stop-color="#d892fc"/>
                <stop offset="100%" stop-color="#b16ce6"/>
              </linearGradient>
              <linearGradient id="${p}_mane_up" x1="0.65" y1="0" x2="0.2" y2="1">
                <stop offset="0%" stop-color="#ffaa96"/>
                <stop offset="28%" stop-color="#ffe67d"/>
                <stop offset="64%" stop-color="#d5f28f"/>
                <stop offset="100%" stop-color="#7fdba3"/>
              </linearGradient>
              <linearGradient id="${p}_mane_lo" x1="0.3" y1="0" x2="0.55" y2="1">
                <stop offset="0%" stop-color="#90f0df"/>
                <stop offset="32%" stop-color="#87d8ff"/>
                <stop offset="68%" stop-color="#ba94ff"/>
                <stop offset="100%" stop-color="#ec8de4"/>
              </linearGradient>
              <linearGradient id="${p}_tail" x1="0.55" y1="0" x2="0.25" y2="1">
                <stop offset="0%" stop-color="#92f3eb"/>
                <stop offset="42%" stop-color="#8ecfff"/>
                <stop offset="76%" stop-color="#c392ff"/>
                <stop offset="100%" stop-color="#e98be0"/>
              </linearGradient>
              <linearGradient id="${p}_wing_near" x1="0.12" y1="0.08" x2="0.92" y2="0.92">
                <stop offset="0%" stop-color="#ffe7ef"/>
                <stop offset="28%" stop-color="#ffffff"/>
                <stop offset="72%" stop-color="#fff8fa"/>
                <stop offset="100%" stop-color="#eadcf5"/>
              </linearGradient>
              <linearGradient id="${p}_wing_far" x1="0.2" y1="0" x2="0.85" y2="1">
                <stop offset="0%" stop-color="#ffdce9"/>
                <stop offset="42%" stop-color="#fff4f8"/>
                <stop offset="100%" stop-color="#e3d3f0"/>
              </linearGradient>
              <linearGradient id="${p}_body" x1="0.2" y1="0" x2="0.4" y2="1">
                <stop offset="0%" stop-color="#ffffff"/>
                <stop offset="74%" stop-color="#fffcfe"/>
                <stop offset="100%" stop-color="#f2e8f6"/>
              </linearGradient>
              <linearGradient id="${p}_muzzle" x1="0.2" y1="0" x2="0.8" y2="1">
                <stop offset="0%" stop-color="#ffe8ef"/>
                <stop offset="60%" stop-color="#ffd9e5"/>
                <stop offset="100%" stop-color="#ffc5d7"/>
              </linearGradient>
              <radialGradient id="${p}_blush" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="#ff99b8" stop-opacity="0.72"/>
                <stop offset="68%" stop-color="#ffa9c4" stop-opacity="0.34"/>
                <stop offset="100%" stop-color="#ffb8ce" stop-opacity="0"/>
              </radialGradient>
              <linearGradient id="${p}_hoof" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#ffe878"/>
                <stop offset="65%" stop-color="#e4a62d"/>
                <stop offset="100%" stop-color="#c38119"/>
              </linearGradient>
              <clipPath id="${p}_head_clip">
                <path d="M172 86 C174 68 196 62 222 65 C246 68 262 82 266 102 C273 116 274 134 265 147 C255 160 236 164 214 160 C196 157 183 148 176 135 C168 121 169 101 172 86 Z"/>
              </clipPath>
            </defs>

            <!-- 水平鏡像：讓獨角獸朝左側跳躍 -->
            <g transform="translate(320 0) scale(-1 1)">
              <!-- 蓬鬆彩虹尾巴 -->
              <g class="ru-w-tail">
                <path d="M104 148 C76 136 42 150 32 184 C27 201 34 226 16 238 C36 251 66 246 78 224 C86 210 78 186 88 173 C94 165 102 162 110 162 Z" fill="url(#${p}_tail)" stroke="#553233" stroke-width="4" stroke-linejoin="round"/>
                <path d="M84 156 C62 156 46 172 44 196 C43 210 42 222 34 230" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.72"/>
              </g>

              <!-- 遠側後腿 -->
              <g class="ru-w-leg-br">
                <path d="M128 202 L132 252 C142 257 154 256 161 251 L156 202 Z" fill="url(#${p}_body)" stroke="#553233" stroke-width="4" stroke-linejoin="round"/>
                <path d="M130 238 C140 242 152 242 160 237 L161 251 C154 256 142 257 132 252 Z" fill="url(#${p}_hoof)" stroke="#553233" stroke-width="3.6" stroke-linejoin="round"/>
              </g>

              <!-- 遠側前腿 -->
              <g class="ru-w-leg-fr">
                <path d="M194 192 L206 246 C215 251 226 250 233 244 L222 190 Z" fill="url(#${p}_body)" stroke="#553233" stroke-width="4" stroke-linejoin="round"/>
                <path d="M203 232 C212 237 223 237 231 232 L233 244 C226 250 215 251 206 246 Z" fill="url(#${p}_hoof)" stroke="#553233" stroke-width="3.6" stroke-linejoin="round"/>
              </g>

              <!-- 遠側翅膀 -->
              <g class="ru-w-wing-r">
                <path d="M136 134 C134 108 126 80 116 62 C112 54 103 57 104 68 C104 75 107 82 109 86 C100 84 95 90 99 98 C102 104 108 109 112 112 C105 113 103 120 108 126 C115 133 126 137 136 134 Z" fill="url(#${p}_wing_far)" stroke="#553233" stroke-width="3.8" stroke-linejoin="round"/>
                <path d="M111 66 C116 80 122 98 126 118" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity="0.8"/>
              </g>

              <!-- 圓潤白胖身軀 -->
              <path d="M116 146 C94 155 86 184 96 208 C108 226 144 232 178 226 C206 220 226 196 220 156 L168 144 Z" fill="url(#${p}_body)" stroke="#553233" stroke-width="4.2" stroke-linejoin="round"/>
              <circle cx="112" cy="171" r="3.4" fill="#e6b33a"/>
              <circle cx="122" cy="173" r="4" fill="#e6b33a"/>
              <circle cx="107" cy="183" r="4.4" fill="#e6b33a"/>

              <!-- 近側後腿 -->
              <g class="ru-w-leg-bl">
                <path d="M98 190 C93 214 91 236 93 258 C103 264 117 264 125 258 L123 192 Z" fill="url(#${p}_body)" stroke="none"/>
                <path d="M97 202 C93 220 91 238 93 258 C103 264 117 264 125 258 L123 204" fill="none" stroke="#553233" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M92 245 C102 250 115 250 124 245 L125 258 C117 264 103 264 93 258 Z" fill="url(#${p}_hoof)" stroke="#553233" stroke-width="3.6" stroke-linejoin="round"/>
              </g>

              <!-- 近側前腿 -->
              <g class="ru-w-leg-fl">
                <path d="M175 190 L177 258 C187 265 201 265 209 258 L205 190 Z" fill="url(#${p}_body)" stroke="none"/>
                <path d="M175 202 L177 258 C187 265 201 265 209 258 L205 202" fill="none" stroke="#553233" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M176 245 C186 250 199 250 208 245 L209 258 C201 265 187 265 177 258 Z" fill="url(#${p}_hoof)" stroke="#553233" stroke-width="3.6" stroke-linejoin="round"/>
              </g>

              <!-- 近側主翅膀 -->
              <g class="ru-w-wing-l">
                <path d="M128 148 C132 126 122 103 104 89 C88 77 72 67 63 66 C54 65 53 75 60 84 C65 90 71 95 75 98 C62 94 53 98 56 107 C59 115 68 120 76 122 C67 123 64 130 70 136 C75 141 84 142 90 142 C82 145 81 152 89 156 C98 160 115 158 128 148 Z" fill="url(#${p}_wing_near)" stroke="#553233" stroke-width="4" stroke-linejoin="round"/>
                <path d="M123 145 C120 130 112 114 96 102 C89 97 82 96 79 99 C88 103 92 110 86 114 C94 116 97 123 92 128 C100 130 103 136 99 141 C106 140 112 142 117 147 Z" fill="#f7dde9" opacity="0.55"/>
                <path d="M118 143 C112 138 106 138 102 140 C106 134 102 128 95 127 C99 121 96 114 88 112 C94 107 90 99 81 97" fill="none" stroke="#553233" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M115 112 C102 96 84 82 67 74" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" opacity="0.88"/>
              </g>

              <!-- 頭部（含對螢幕點頭與開心微笑眨眼） -->
              <g class="ru-w-head-nod">
                <path d="M234 65 C240 50 248 40 254 42 C259 45 258 59 252 72 Z" fill="#ffffff" stroke="#553233" stroke-width="4" stroke-linejoin="round"/>
                <path d="M241 62 C245 53 249 48 252 49 C254 51 253 58 250 65 Z" fill="#ffbfd3"/>
                <path d="M177 73 C180 54 198 42 219 45 C225 46 229 51 228 57 C214 61 196 67 177 73 Z" fill="url(#${p}_pink_puff)" stroke="#553233" stroke-width="4" stroke-linejoin="round"/>
                <path d="M172 86 C174 68 196 62 222 65 C246 68 262 82 266 102 C273 116 274 134 265 147 C255 160 236 164 214 160 C196 157 183 148 176 135 C168 121 169 101 172 86 Z" fill="url(#${p}_body)"/>
                <g clip-path="url(#${p}_head_clip)">
                  <path d="M172 134 C188 152 216 158 248 152 C262 149 271 141 275 132 L276 168 L168 168 Z" fill="#efe2f4" opacity="0.5"/>
                  <path d="M216 154 C216 134 228 118 248 114 C264 111 278 120 278 138 C278 156 260 168 236 166 C224 165 216 160 216 154 Z" fill="url(#${p}_muzzle)"/>
                </g>
                <path d="M172 86 C174 68 196 62 222 65 C246 68 262 82 266 102 C273 116 274 134 265 147 C255 160 236 164 214 160 C196 157 183 148 176 135 C168 121 169 101 172 86 Z" fill="none" stroke="#553233" stroke-width="4.2" stroke-linejoin="round"/>
                <ellipse cx="197" cy="136" rx="12" ry="6.2" fill="url(#${p}_blush)"/>
                <ellipse cx="240" cy="137" rx="2.6" ry="2" transform="rotate(-12 240 137)" fill="#4b2a29"/>
                <ellipse cx="262" cy="129" rx="2.1" ry="1.8" transform="rotate(-14 262 129)" fill="#4b2a29"/>

                <g class="ru-w-eyes-open">
                  <path d="M194 111 L188 106 M198 106 L194 100" stroke="#462624" stroke-width="3" stroke-linecap="round"/>
                  <ellipse cx="205" cy="117" rx="12" ry="13" fill="#462624"/>
                  <circle cx="200.5" cy="111.5" r="4.3" fill="#ffffff"/>
                  <circle cx="210.5" cy="122" r="2.1" fill="#ffffff"/>
                  <path d="M256 97 L260 91 M259 101 L265 97" stroke="#462624" stroke-width="2.6" stroke-linecap="round"/>
                  <ellipse cx="250" cy="105" rx="8.6" ry="11" fill="#462624"/>
                  <circle cx="247.5" cy="100.5" r="3.2" fill="#ffffff"/>
                  <circle cx="253" cy="109.5" r="1.6" fill="#ffffff"/>
                </g>

                <g class="ru-w-eyes-happy">
                  <path d="M192 119 Q205 107 218 119" fill="none" stroke="#462624" stroke-width="3.8" stroke-linecap="round"/>
                  <path d="M241 107 Q250 98 259 107" fill="none" stroke="#462624" stroke-width="3.4" stroke-linecap="round"/>
                </g>

                <path d="M130 116 C122 134 126 154 140 166 C146 171 146 176 141 178 C136 179 133 174 136 171 C128 173 125 184 134 191 C146 199 166 194 174 178 C182 162 178 144 166 132 C158 124 144 118 130 116 Z" fill="url(#${p}_mane_lo)" stroke="#553233" stroke-width="4" stroke-linejoin="round"/>
                <path d="M188 53 C162 49 138 64 130 90 C123 114 134 138 156 142 C169 144 178 135 176 124 C174 115 164 113 159 119 C155 123 159 128 164 126 C158 129 150 123 150 112 C150 97 160 84 174 74 C180 68 186 60 188 53 Z" fill="url(#${p}_mane_up)" stroke="#553233" stroke-width="4" stroke-linejoin="round"/>
                <path d="M169 93 C160 80 157 65 162 59 C168 55 179 65 185 78" fill="#ffffff" stroke="#553233" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M171 87 C165 78 163 69 167 65 C171 63 177 70 180 78 Z" fill="#ffb4cc" stroke="#553233" stroke-width="2.2" stroke-linejoin="round"/>
                <path d="M179 75 C186 90 202 97 220 93 C226 91 230 88 232 84 C216 83 200 79 185 69 Z" fill="url(#${p}_bangs)" stroke="#553233" stroke-width="3.8" stroke-linejoin="round"/>
                <path d="M178 74 C182 56 205 53 225 61 C237 66 244 69 250 67 C255 65 255 57 263 56 C272 55 278 65 274 76 C269 88 251 95 231 92 C214 90 202 82 195 76 C188 79 181 79 178 74 Z" fill="url(#${p}_bangs)" stroke="#553233" stroke-width="4" stroke-linejoin="round"/>
                <path d="M214 66 Q228 40 245 18 C247 15 249 16 248 20 Q242 48 235 74 Q224 72 214 66 Z" fill="url(#${p}_horn)" stroke="#553233" stroke-width="3.8" stroke-linejoin="round"/>
                <path d="M237 29 Q241 32 244 33 M231 40 Q237 44 242 45 M224 51 Q232 56 239 58 M218 61 Q227 66 236 69" fill="none" stroke="#6b4120" stroke-width="2.5" stroke-linecap="round"/>

                <!-- 點頭瞬間彈出的小星光與愛心 -->
                <g class="ru-w-nod-burst">
                  <path d="M286 78 L289 86 L297 89 L289 92 L286 100 L283 92 L275 89 L283 86 Z" fill="#ffe059" stroke="#ffffff" stroke-width="1.5"/>
                  <path d="M294 122 C294 117 288 114 285 118 C282 114 276 117 276 122 C276 128 285 134 285 134 C285 134 294 128 294 122 Z" fill="#ff85c0" stroke="#ffffff" stroke-width="1.4"/>
                </g>
              </g>
            </g>
          </svg>
        </div>
      </div>`;
  }

  async function playKidWelcome(ctx) {
    if (!ctx || !ctx.container || isReducedMotion()) return false;
    ensureThemeStyle();
    const seq = ++welcomeSeq;
    ctx.container.innerHTML = buildWelcomeStageHTML(seq);

    await new Promise((resolve) => {
      const timer = window.setTimeout(resolve, 2950);
      ctx.registerCleanup(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  }
  function playBigRewardCelebration(ctx) {
    if (!ctx || !ctx.video || !ctx.stage) return false;
    ensureThemeStyle();

    const { video, stage } = ctx;
    let phase = "intro";
    let loopDir = 1;
    let lastSeekTs = 0;
    let cleaned = false;
    let rafId = 0;

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const safePlay = () => {
      const p = video.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          video.muted = true;
          video.play().catch(() => {});
        });
      }
    };

    const triggerReveal = () => {
      if (cleaned || phase === "revealed") return;
      phase = "revealed";
      stopLoop();
      stage.innerHTML = "";
      if (typeof ctx.triggerFlash === "function") ctx.triggerFlash();
      if (typeof ctx.defaultReveal === "function") ctx.defaultReveal();
    };

    const showUnicornTapPrompt = () => {
      if (cleaned || phase !== "waiting") return;
      stage.innerHTML = `
        <button type="button" class="ru-bigreward-hit" aria-label="點擊螢幕繼續播放">
          <span class="ru-bigreward-pulse" aria-hidden="true"></span>
          <span class="ru-bigreward-hint">✨ 點一下螢幕施展魔法 ✨</span>
        </button>`;
      const hitBtn = stage.querySelector(".ru-bigreward-hit");
      if (hitBtn) {
        hitBtn.addEventListener("click", () => {
          if (cleaned || phase !== "waiting") return;
          phase = "playing";
          loopDir = 1;
          stage.innerHTML = "";
          safePlay();
          if (!rafId) rafId = requestAnimationFrame(tick);
        }, { once: true });
      }
    };

    const checkTimeline = () => {
      if (cleaned) return;
      const t = video.currentTime || 0;
      if (phase === "intro" && t >= BIG_REWARD_MEDIA.loopStart) {
        phase = "waiting";
        loopDir = 1;
        showUnicornTapPrompt();
      } else if (phase === "waiting" && loopDir === 1 && t >= BIG_REWARD_MEDIA.loopEnd) {
        loopDir = -1;
        lastSeekTs = performance.now();
        video.pause();
        try {
          video.currentTime = BIG_REWARD_MEDIA.loopEnd;
        } catch (_) {}
      } else if (phase === "playing" && t >= BIG_REWARD_MEDIA.revealTime) {
        triggerReveal();
      }
    };

    const tick = (now) => {
      if (cleaned || phase === "revealed") {
        rafId = 0;
        return;
      }
      if (phase === "waiting" && loopDir === -1) {
        const ts = typeof now === "number" ? now : performance.now();
        const elapsed = ts - lastSeekTs;
        if (elapsed >= 40 && !video.seeking) {
          const stepSec = Math.min(0.08, elapsed / 1000);
          const nextTime = Math.max(
            BIG_REWARD_MEDIA.loopStart,
            (video.currentTime || BIG_REWARD_MEDIA.loopEnd) - stepSec
          );
          lastSeekTs = ts;
          try {
            video.currentTime = nextTime;
          } catch (_) {}
          if (nextTime <= BIG_REWARD_MEDIA.loopStart + 0.02) {
            loopDir = 1;
            safePlay();
          }
        }
      } else {
        checkTimeline();
      }
      if (!cleaned && phase !== "revealed") {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onEnded = () => {
      if (phase === "playing") {
        triggerReveal();
      }
    };

    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      stopLoop();
      video.removeEventListener("timeupdate", checkTimeline);
      video.removeEventListener("ended", onEnded);
      video.removeEventListener("error", onError);
    };

    const onError = () => {
      if (cleaned) return;
      cleanup();
      stage.innerHTML = "";
      if (typeof ctx.runDefaultFlow === "function") {
        ctx.runDefaultFlow();
      }
    };

    if (typeof ctx.registerCleanup === "function") {
      ctx.registerCleanup(cleanup);
    }

    stage.innerHTML = "";
    video.pause();
    video.loop = false;
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");
    video.addEventListener("timeupdate", checkTimeline);
    video.addEventListener("ended", onEnded);
    video.addEventListener("error", onError);

    video.src = BIG_REWARD_MEDIA.src;
    video.load();
    try {
      video.currentTime = 0;
    } catch (_) {}

    safePlay();
    rafId = requestAnimationFrame(tick);

    return cleanup;
  }

  window.registerBabyStampTheme(THEME_ID, {
    getFrameHTML,
    getMedalHTML,
    getZeroMedalHTML,
    getCornerFlashSVG,
    playKidWelcome,
    playBigRewardCelebration,
    drawExportBackground,
    drawExportAchievementCard,
    drawExportFrame
  });


  initRuntime();
})();
