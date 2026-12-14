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
  let floorEl = null;
  let taskObserver = null;
  let bodyObserver = null;
  let docObserver = null;
  let cats = [];
  let reduceMotion = false;
  let onScrollHandler = null;
  let onResizeHandler = null;

  const CAT_W = 64;
  const CAT_H = 72;
  const PERCH_TOP_OFFSET = -64;
  const MAX_JUMP_HEIGHT = 350;
  const FLOOR_HEIGHT = 34;
  const GROUND_STAND_OFFSET = 12;
  const BREEDS = ["orange", "tuxedo", "shorthair", "calico", "cream"];
  const BREED_SCALES = {
    orange: 1.16,
    tuxedo: 1.03,
    shorthair: 0.96,
    calico: 0.90,
    cream: 0.84
  };
  const BREED_GROUND_LAYERS = {
    cream: { bottom: 22, z: 41 },
    calico: { bottom: 18, z: 42 },
    shorthair: { bottom: 13, z: 43 },
    tuxedo: { bottom: 9, z: 44 },
    orange: { bottom: 4, z: 45 }
  };
  let catSvgSeq = 0;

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
  function getMidnightScale() {
    const raw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--midnight-scale"));
    return !isNaN(raw) && raw > 0 ? raw : 1;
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
      .cat-daily-settings-svg {
        display: none;
      }
      html[data-theme="cat-daily"] #btn-open-settings > svg:not(.cat-daily-settings-svg),
      html[data-theme="cat-daily"] .inline-gear-icon > svg:not(.cat-daily-settings-svg) {
        display: none !important;
      }

      html[data-theme="cat-daily"] .cat-daily-settings-svg {
        display: block;
        width: 56px;
        height: 49px;
        flex-shrink: 0;
        overflow: visible;
      }

      html[data-theme="cat-daily"] .inline-gear-icon .cat-daily-settings-svg {
        width: 32px;
        height: 28px;
      }

      html[data-theme="cat-daily"] .cat-set-head {
        transform-origin: 32px 39px;
        animation: catDailyDozeNod 7.5s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-set-eyelids {
        transform-origin: 32px 25.8px;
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

      /* --- 底部木質地板、巡邏圖層與互動貓咪本體 --- */
      html[data-theme="cat-daily"] #cat-daily-ground-layer {
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 40;
        overflow: hidden;
      }

      html[data-theme="cat-daily"] .cat-daily-floor {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        height: calc(${FLOOR_HEIGHT}px + env(safe-area-inset-bottom, 0px));
        background-color: #E8BC86;
        background-image:
          url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='34' viewBox='0 0 160 34'%3E%3Cpath d='M0 11.5 H160 M0 23 H160' stroke='%23B87A42' stroke-opacity='0.38' stroke-width='1.2'/%3E%3Cpath d='M36 0 V11.5 M118 0 V11.5 M78 11.5 V23 M154 11.5 V23 M22 23 V34 M104 23 V34' stroke='%239C622F' stroke-opacity='0.36' stroke-width='1.2'/%3E%3Cpath d='M8 5.5 Q20 4.5 30 5.8 M52 6 Q76 4.6 104 6.2 M126 5.5 Q142 4.5 154 5.5 M10 17 Q38 15.8 66 17.2 M92 17.2 Q118 16 144 17.5 M34 28.5 Q64 27.2 92 28.8 M116 28.5 Q138 27.4 156 28.5' fill='none' stroke='%23A86C38' stroke-opacity='0.24' stroke-width='1' stroke-linecap='round'/%3E%3C/svg%3E"),
          linear-gradient(180deg, #F5D7AC 0%, #E9BC84 48%, #D89F62 100%);
        background-repeat: repeat-x, no-repeat;
        background-position: left top, left top;
        background-size: 160px ${FLOOR_HEIGHT}px, 100% 100%;
        border-top: 2.2px solid #3B302A;
        box-shadow: inset 0 3px 0 rgba(255, 250, 240, 0.55), 0 -4px 12px rgba(51, 44, 42, 0.14);
        pointer-events: none;
        z-index: 1;
      }

      html[data-theme="cat-daily"] .task-wall-scroll,
      html[data-theme="cat-daily"] .tab-content {
        padding-bottom: calc(112px + env(safe-area-inset-bottom, 0px));
      }

      html[data-theme="cat-daily"] .cat-daily-pet {
        position: fixed;
        left: 0;
        bottom: calc(${GROUND_STAND_OFFSET}px + env(safe-area-inset-bottom, 0px));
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
        z-index: 15;
      }

      html[data-theme="cat-daily"] .cat-daily-flip {
        width: 100%;
        height: 100%;
        transform-origin: center bottom;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.dir-left .cat-daily-flip {
        transform: scaleX(-1);
      }

      html[data-theme="cat-daily"] .cat-daily-svg {
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
      }

      /* 姿態切換：3/4 側面 / 正面轉身 / 蓄力 / 跳躍 / 抓爬 / 舔毛 / 翹腳 / 磨爪 / 拱背 / 伸展 / 睡覺 / 玻璃嚇一跳 / 敲玻璃 */
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-sleep,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-turn-front,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-crouch,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-jump,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-climb,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-groom-paw,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-groom-leg,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-scratch,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-arch,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-stretch,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-glass-startled,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-glass-knock {
        display: none;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-sleep .cat-pose-active,
      html[data-theme="cat-daily"] .cat-daily-pet.state-turn-a .cat-pose-active,
      html[data-theme="cat-daily"] .cat-daily-pet.state-turn-b .cat-pose-active,
      html[data-theme="cat-daily"] .cat-daily-pet.state-turn-c .cat-pose-active,
      html[data-theme="cat-daily"] .cat-daily-pet.state-crouch .cat-pose-active,
      html[data-theme="cat-daily"] .cat-daily-pet.state-jump-up .cat-pose-active,
      html[data-theme="cat-daily"] .cat-daily-pet.state-jump-down .cat-pose-active,
      html[data-theme="cat-daily"] .cat-daily-pet.state-climb .cat-pose-active,
      html[data-theme="cat-daily"] .cat-daily-pet.state-groom-paw .cat-pose-active,
      html[data-theme="cat-daily"] .cat-daily-pet.state-groom-leg .cat-pose-active,
      html[data-theme="cat-daily"] .cat-daily-pet.state-scratch .cat-pose-active,
      html[data-theme="cat-daily"] .cat-daily-pet.state-arch .cat-pose-active,
      html[data-theme="cat-daily"] .cat-daily-pet.state-stretch .cat-pose-active,
      html[data-theme="cat-daily"] .cat-daily-pet.state-glass-startled .cat-pose-active,
      html[data-theme="cat-daily"] .cat-daily-pet.state-glass-knock .cat-pose-active {
        display: none;
      }

      /* 轉身過渡：頭隨身體平滑滑過正面換邊 */
      html[data-theme="cat-daily"] .cat-daily-pet.state-turn-a .cat-pose-turn-front {
        display: block;
        transform-origin: 32px 66px;
        transform: translateX(4.5px) scale(0.98, 1.01);
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-turn-b .cat-pose-turn-front {
        display: block;
        transform-origin: 32px 66px;
        transform: translateX(0px) scale(1.01, 0.99);
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-turn-c .cat-pose-turn-front {
        display: block;
        transform-origin: 32px 66px;
        transform: translateX(4.5px) scale(0.99, 1.01);
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-crouch .cat-pose-crouch {
        display: block;
        transform-origin: 32px 66px;
        animation: catDailyCrouchPrep 0.2s ease-out forwards;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-jump-up .cat-pose-jump,
      html[data-theme="cat-daily"] .cat-daily-pet.state-jump-down .cat-pose-jump {
        display: block;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-jump-up .cat-jump-body {
        transform-origin: 32px 42px;
        transform: rotate(-13deg) scale(0.97, 1.05);
        transition: transform 0.14s ease-out;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-jump-down .cat-jump-body {
        transform-origin: 32px 42px;
        transform: rotate(11deg) scale(1.02, 0.98);
        transition: transform 0.16s ease-in;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-land .cat-body-group {
        transform-origin: 32px 66px;
        animation: catDailyLandSquash 0.18s ease-out;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-sleep .cat-pose-sleep {
        display: block;
        transform-origin: 32px 65px;
        animation: catDailySleepBreath 2.8s ease-in-out infinite;
      }

      /* 胖橘努力抓爬上泡泡框動畫 */
      html[data-theme="cat-daily"] .cat-daily-pet.state-climb .cat-pose-climb {
        display: block;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-climb .cat-climb-leg-l {
        transform-origin: 22px 58px;
        animation: catDailyClimbKickA 0.16s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-climb .cat-climb-leg-r {
        transform-origin: 42px 58px;
        animation: catDailyClimbKickB 0.16s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-climb .cat-climb-tail {
        transform-origin: 46px 52px;
        animation: catDailyClimbTail 0.22s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-climb .cat-climb-sweat {
        animation: catDailySweatPop 0.48s ease-out infinite;
      }

      /* 正面坐姿舔毛 */
      html[data-theme="cat-daily"] .cat-daily-pet.state-groom-paw .cat-pose-groom-paw {
        display: block;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-groom-paw .cat-groom-head {
        transform-origin: 32px 32px;
        animation: catDailyGroomHead 0.72s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-groom-paw .cat-groom-paw {
        transform-origin: 39px 48px;
        animation: catDailyGroomPaw 0.72s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-groom-paw .cat-groom-tongue {
        transform-origin: 34.5px 31.6px;
        animation: catDailyTongueLick 0.72s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-groom-leg .cat-groom-tongue {
        transform-origin: 32.2px 44.2px;
        animation: catDailyTongueLick 0.68s ease-in-out infinite;
      }

      /* 正面翹腳彎腰舔鼠蹊部 */
      html[data-theme="cat-daily"] .cat-daily-pet.state-groom-leg .cat-pose-groom-leg {
        display: block;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-groom-leg .cat-cello-head {
        transform-origin: 32px 38px;
        animation: catDailyCelloHead 0.68s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-groom-leg .cat-cello-leg {
        transform-origin: 43px 60px;
        animation: catDailyCelloLeg 1.36s ease-in-out infinite;
      }

      /* 站起來抓泡泡框磨指甲 */
      html[data-theme="cat-daily"] .cat-daily-pet.state-scratch .cat-pose-scratch {
        display: block;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-scratch .cat-scratch-body {
        transform-origin: 28px 64px;
        animation: catDailyScratchBody 0.24s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-scratch .cat-scratch-paw-a {
        transform-origin: 39px 41px;
        animation: catDailyScratchPawA 0.22s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-scratch .cat-scratch-paw-b {
        transform-origin: 39px 46px;
        animation: catDailyScratchPawB 0.22s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-scratch .cat-scratch-marks {
        animation: catDailyScratchMarks 0.22s linear infinite;
      }

      /* 側面拱背豎尾顫抖兩下 */
      html[data-theme="cat-daily"] .cat-daily-pet.state-arch .cat-pose-arch {
        display: block;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-arch .cat-arch-wrap {
        transform-origin: 32px 66px;
        animation: catDailyArchShiver 2.4s ease-in-out infinite;
      }

      /* 側面翹屁股壓前胸伸展 */
      html[data-theme="cat-daily"] .cat-daily-pet.state-stretch .cat-pose-stretch {
        display: block;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-stretch .cat-stretch-wrap {
        transform-origin: 20px 66px;
        animation: catDailyStretchPose 3.6s ease-in-out infinite;
      }
      /* 跨日裱框被玻璃蓋住：嚇一跳 & 敲打玻璃 */
      html[data-theme="cat-daily"] .cat-daily-pet.state-glass-startled .cat-pose-glass-startled {
        display: block;
        transform-origin: 32px 66px;
        animation: catDailyGlassStartle 0.38s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-glass-knock .cat-pose-glass-knock {
        display: block;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-glass-knock .cat-knock-body {
        transform-origin: 32px 66px;
        animation: catDailyGlassKnockBody 0.24s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-glass-knock .cat-knock-paw-l {
        transform-origin: 18px 46px;
        animation: catDailyGlassKnockPawA 0.24s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-glass-knock .cat-knock-paw-r {
        transform-origin: 46px 46px;
        animation: catDailyGlassKnockPawB 0.24s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-glass-knock .cat-knock-ring-l {
        transform-origin: 18px 46px;
        animation: catDailyGlassKnockRingA 0.24s ease-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-glass-knock .cat-knock-ring-r {
        transform-origin: 46px 46px;
        animation: catDailyGlassKnockRingB 0.24s ease-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-glass-knock .cat-knock-tail {
        transform-origin: 16px 56px;
        animation: catDailyClimbTail 0.24s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-glass-knock .cat-knock-sweat {
        animation: catDailySweatPop 0.45s ease-out infinite;
      }

      @keyframes catDailyClimbKickA {
        0%, 100% { transform: translateY(-3.5px) rotate(-12deg); }
        50% { transform: translateY(3.5px) rotate(12deg); }
      }

      @keyframes catDailyClimbKickB {
        0%, 100% { transform: translateY(3.5px) rotate(12deg); }
        50% { transform: translateY(-3.5px) rotate(-12deg); }
      }

      @keyframes catDailyClimbTail {
        0%, 100% { transform: rotate(-16deg); }
        50% { transform: rotate(18deg); }
      }

      @keyframes catDailySweatPop {
        0% { transform: translateY(0px) scale(0.75); opacity: 0; }
        35% { transform: translateY(-3px) scale(1.05); opacity: 1; }
        100% { transform: translateY(-6px) scale(0.85); opacity: 0; }
      }

      @keyframes catDailyGroomHead {
        0%, 100% { transform: rotate(2deg) translateY(0px); }
        50% { transform: rotate(8deg) translateY(1.8px); }
      }

      @keyframes catDailyGroomPaw {
        0%, 100% { transform: rotate(0deg) translateY(0px); }
        50% { transform: rotate(-14deg) translateY(-2.4px); }
      }

      @keyframes catDailyTongueLick {
        0%, 100% { transform: scaleY(0.38); opacity: 0.78; }
        42%, 70% { transform: scaleY(1.18); opacity: 1; }
      }

      @keyframes catDailyCelloHead {
        0%, 100% { transform: translateY(0px) rotate(-3deg); }
        50% { transform: translateY(2.2px) rotate(4deg); }
      }

      @keyframes catDailyCelloLeg {
        0%, 100% { transform: rotate(0deg); }
        50% { transform: rotate(2.5deg); }
      }

      @keyframes catDailyScratchBody {
        0%, 100% { transform: translateY(0px) rotate(0deg); }
        50% { transform: translateY(-1.2px) rotate(1.5deg); }
      }

      @keyframes catDailyScratchPawA {
        0%, 100% { transform: translateY(-4px) rotate(-14deg); }
        50% { transform: translateY(4px) rotate(14deg); }
      }

      @keyframes catDailyScratchPawB {
        0%, 100% { transform: translateY(4px) rotate(14deg); }
        50% { transform: translateY(-4px) rotate(-14deg); }
      }

      @keyframes catDailyScratchMarks {
        0%, 100% { opacity: 0.3; transform: translateY(-2px); }
        50% { opacity: 1; transform: translateY(2px); }
      }

      @keyframes catDailyArchShiver {
        0%, 16% { transform: translateX(0px) scaleY(1); }
        19% { transform: translateX(-1.8px) scaleY(1.03); }
        22% { transform: translateX(1.8px) scaleY(1.03); }
        25% { transform: translateX(-1.6px) scaleY(1.02); }
        28% { transform: translateX(1.6px) scaleY(1.02); }
        31%, 52% { transform: translateX(0px) scaleY(1); }
        55% { transform: translateX(-1.8px) scaleY(1.03); }
        58% { transform: translateX(1.8px) scaleY(1.03); }
        61% { transform: translateX(-1.5px) scaleY(1.02); }
        64% { transform: translateX(1.5px) scaleY(1.02); }
        68%, 100% { transform: translateX(0px) scaleY(1); }
      }

      @keyframes catDailyStretchPose {
        0%, 100% { transform: scale(1, 1) translateX(0px); }
        25%, 72% { transform: scale(1.06, 0.95) translateX(1.5px); }
      }

      /* 走路腿部小踏步與身體律動 */
      html[data-theme="cat-daily"] .cat-daily-pet.state-walk .cat-body-group,
      html[data-theme="cat-daily"] .cat-daily-pet.state-scurry .cat-body-group {
        transform-origin: 32px 64px;
        animation: catDailyWalkBob 0.42s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-scurry .cat-body-group {
        animation-duration: 0.22s;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-walk .cat-leg-a,
      html[data-theme="cat-daily"] .cat-daily-pet.state-scurry .cat-leg-a {
        animation: catDailyLegA 0.42s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-walk .cat-leg-b,
      html[data-theme="cat-daily"] .cat-daily-pet.state-scurry .cat-leg-b {
        animation: catDailyLegB 0.42s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-scurry .cat-leg-a,
      html[data-theme="cat-daily"] .cat-daily-pet.state-scurry .cat-leg-b {
        animation-duration: 0.22s;
      }

      /* 尾巴擺動 */
      html[data-theme="cat-daily"] .cat-tail-group {
        transform-origin: 12px 49px;
        animation: catDailyTailWag 2.2s ease-in-out infinite;
      }

      /* 被戳嚇一跳 / 開心蓋章跳 */
      html[data-theme="cat-daily"] .cat-daily-pet.state-startled .cat-body-group {
        transform-origin: 32px 66px;
        animation: catDailyStartlePop 0.34s ease-out;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-happy .cat-body-group {
        transform-origin: 32px 66px;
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
        top: -4px;
        transform: translateX(-50%);
        font-size: 13px;
        font-weight: 800;
        line-height: 1;
        padding: 3px 7px;
        border-radius: 999px;
        background: rgba(255, 253, 248, 0.94);
        border: 1.8px solid #3B302A;
        color: #E0782D;
        pointer-events: none;
        opacity: 0;
        white-space: nowrap;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-sleep .cat-daily-bubble.is-zzz {
        opacity: 1;
        color: #6B5B53;
        background: rgba(255, 250, 242, 0.88);
        animation: catDailyZzzFloat 2.4s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-startled .cat-daily-bubble.is-alert,
      html[data-theme="cat-daily"] .cat-daily-pet.state-glass-startled .cat-daily-bubble.is-alert,
      html[data-theme="cat-daily"] .cat-daily-pet.state-happy .cat-daily-bubble.is-heart {
        opacity: 1;
        animation: catDailyPopBubble 0.65s ease-out forwards;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-glass-knock .cat-daily-bubble.is-knock {
        opacity: 1;
        color: #D9532F;
        animation: catDailyKnockBubble 0.36s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-happy .cat-daily-bubble.is-heart {
        color: #E85D5D;
      }

      @keyframes catDailyCrouchPrep {
        0% { transform: scale(1, 1); }
        65% { transform: scale(1.1, 0.86); }
        100% { transform: scale(1.08, 0.88); }
      }

      @keyframes catDailyLandSquash {
        0% { transform: scale(1.12, 0.84); }
        55% { transform: scale(0.96, 1.04); }
        100% { transform: scale(1, 1); }
      }

      @keyframes catDailyWalkBob {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-2.4px); }
      }

      @keyframes catDailyLegA {
        0%, 100% { transform: translate(-1.8px, 0px); }
        50% { transform: translate(1.8px, -2.6px); }
      }

      @keyframes catDailyLegB {
        0%, 100% { transform: translate(1.8px, -2.6px); }
        50% { transform: translate(-1.8px, 0px); }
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
        35% { transform: translateY(-9px) scale(0.92, 1.1); }
        70% { transform: translateY(-2px) scale(1.05, 0.94); }
        100% { transform: translateY(0) scale(1, 1); }
      }

      @keyframes catDailyHappyBounce {
        0%, 100% { transform: translateY(0) scale(1, 1); }
        45% { transform: translateY(-8px) scale(0.96, 1.06); }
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
      @keyframes catDailyGlassStartle {
        0% { transform: translateY(0px) scale(1, 1); }
        32% { transform: translateY(-11px) scale(0.91, 1.13); }
        68% { transform: translateY(-2px) scale(1.06, 0.94); }
        100% { transform: translateY(0px) scale(1, 1); }
      }

      @keyframes catDailyGlassKnockBody {
        0%, 100% { transform: translateY(0px) rotate(-1.5deg); }
        50% { transform: translateY(-1.8px) rotate(1.5deg); }
      }

      @keyframes catDailyGlassKnockPawA {
        0%, 100% { transform: translateY(2.5px) scale(0.92); }
        42% { transform: translateY(-3.5px) scale(1.18); }
        62% { transform: translateY(-1.5px) scale(1.08); }
      }

      @keyframes catDailyGlassKnockPawB {
        0%, 100% { transform: translateY(-3.5px) scale(1.18); }
        50% { transform: translateY(2.5px) scale(0.92); }
      }

      @keyframes catDailyGlassKnockRingA {
        0%, 28% { opacity: 0; transform: scale(0.65); }
        46% { opacity: 0.95; transform: scale(1.08); }
        100% { opacity: 0; transform: scale(1.38); }
      }

      @keyframes catDailyGlassKnockRingB {
        0% { opacity: 0.95; transform: scale(1.08); }
        48% { opacity: 0; transform: scale(1.38); }
        52%, 82% { opacity: 0; transform: scale(0.65); }
        100% { opacity: 0.95; transform: scale(1.08); }
      }

      @keyframes catDailyKnockBubble {
        0%, 100% { transform: translate(-50%, -2px) scale(0.96) rotate(-3deg); }
        50% { transform: translate(-50%, -7px) scale(1.08) rotate(3deg); }
      }

      /* 畫框角落徽章放大並完全蓋住四邊交界 */
      html[data-theme="cat-daily"] .history-wood-frame .wood-corner {
        width: 50px !important;
        height: 50px !important;
        z-index: 4;
      }

      html[data-theme="cat-daily"] .history-wood-frame .wood-corner-tl {
        top: -10px !important;
        left: -10px !important;
      }

      html[data-theme="cat-daily"] .history-wood-frame .wood-corner-tr {
        top: -10px !important;
        right: -10px !important;
      }

      html[data-theme="cat-daily"] .history-wood-frame .wood-corner-bl {
        bottom: -10px !important;
        left: -10px !important;
      }

      html[data-theme="cat-daily"] .history-wood-frame .wood-corner-br {
        bottom: -10px !important;
        right: -10px !important;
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
        html[data-theme="cat-daily"] .cat-pose-crouch,
        html[data-theme="cat-daily"] .cat-climb-leg-l,
        html[data-theme="cat-daily"] .cat-climb-leg-r,
        html[data-theme="cat-daily"] .cat-climb-tail,
        html[data-theme="cat-daily"] .cat-climb-sweat,
        html[data-theme="cat-daily"] .cat-groom-head,
        html[data-theme="cat-daily"] .cat-groom-paw,
        html[data-theme="cat-daily"] .cat-groom-tongue,
        html[data-theme="cat-daily"] .cat-cello-head,
        html[data-theme="cat-daily"] .cat-cello-leg,
        html[data-theme="cat-daily"] .cat-scratch-body,
        html[data-theme="cat-daily"] .cat-scratch-paw-a,
        html[data-theme="cat-daily"] .cat-scratch-paw-b,
        html[data-theme="cat-daily"] .cat-scratch-marks,
        html[data-theme="cat-daily"] .cat-arch-wrap,
        html[data-theme="cat-daily"] .cat-stretch-wrap,
        html[data-theme="cat-daily"] .cat-pose-glass-startled,
        html[data-theme="cat-daily"] .cat-knock-body,
        html[data-theme="cat-daily"] .cat-knock-paw-l,
        html[data-theme="cat-daily"] .cat-knock-paw-r,
        html[data-theme="cat-daily"] .cat-knock-ring-l,
        html[data-theme="cat-daily"] .cat-knock-ring-r,
        html[data-theme="cat-daily"] .cat-knock-tail,
        html[data-theme="cat-daily"] .cat-knock-sweat,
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
    const cid = `cat_${breed}_${++catSvgSeq}`;
    const ink = "#3B302A";
    const isFat = breed === "orange";
    const isTux = breed === "tuxedo";
    const isTabby = breed === "orange" || breed === "shorthair";
    const isCalico = breed === "calico";

    let bodyFill = "#F4C284";
    let headFill = "#F6C88E";
    let bellyFill = "#FFFDF8";
    let pawFill = "#FFFDF8";
    let farPawFill = "#EFE6DB";
    let farBodyFill = "#E4AE6C";
    let tailFill = "#F4C284";
    let shadeFill = "#E4A862";
    let stripeColor = "#B87137";
    let earInner = "#F8B6BE";

    if (breed === "tuxedo") {
      bodyFill = "#484344";
      headFill = "#484344";
      bellyFill = "#FFFDF9";
      pawFill = "#FFFDF9";
      farPawFill = "#E8E2DC";
      farBodyFill = "#3A3536";
      tailFill = "#484344";
      shadeFill = "#353031";
      stripeColor = "#FFFDF9";
      earInner = "#F5B0BA";
    } else if (breed === "shorthair") {
      bodyFill = "#C9CDD2";
      headFill = "#D0D4D9";
      bellyFill = "#FFFFFF";
      pawFill = "#FFFFFF";
      farPawFill = "#E4E7EC";
      farBodyFill = "#B6BBC3";
      tailFill = "#C9CDD2";
      shadeFill = "#B2B7BF";
      stripeColor = "#5B606A";
      earInner = "#F7B5BE";
    } else if (breed === "calico") {
      bodyFill = "#FFFDF9";
      headFill = "#FFFDF9";
      bellyFill = "#FFFDF9";
      pawFill = "#FFFDF9";
      farPawFill = "#ECE4DA";
      farBodyFill = "#EFE8DF";
      tailFill = "#4A4342";
      shadeFill = "#EFE5D8";
      stripeColor = "#9C663F";
      earInner = "#F8B6BE";
    } else if (breed === "cream") {
      bodyFill = "#FFFDF9";
      headFill = "#FFFDF9";
      bellyFill = "#FFFFFF";
      pawFill = "#FFFDF9";
      farPawFill = "#EEE5DA";
      farBodyFill = "#F2E9DD";
      tailFill = "#FFFDF9";
      shadeFill = "#EFE4D5";
      stripeColor = "#E6D5C0";
      earInner = "#FBB9C2";
    }

    // 頭耳一體圓潤輪廓（所有姿態一律保持 1:1 原尺寸）
    const HEAD_FRONT_D = "M 16.4 23.6 C 14.4 16.2, 14.8 11.4, 17.6 10.6 C 20.4 9.8, 25.0 12.2, 27.8 14.4 C 30.6 13.7, 33.4 13.7, 36.2 14.4 C 39.0 12.2, 43.6 9.8, 46.4 10.6 C 49.2 11.4, 49.6 16.2, 47.6 23.6 C 50.8 27.8, 51.2 34.0, 47.2 38.8 C 43.6 42.6, 38.2 44.0, 32.0 44.0 C 25.8 44.0, 20.4 42.6, 16.8 38.8 C 12.8 34.0, 13.2 27.8, 16.4 23.6 Z";
    const HEAD_34_D = "M 16.8 23.8 C 15.2 16.6, 15.8 11.6, 18.6 10.8 C 21.4 10.0, 25.8 12.2, 28.4 14.3 C 31.4 13.5, 35.0 13.6, 37.8 14.4 C 40.4 12.2, 44.6 10.2, 47.2 11.1 C 49.6 11.9, 49.8 16.6, 48.2 23.4 C 51.2 27.6, 51.6 33.8, 47.8 38.6 C 44.2 42.6, 38.8 44.0, 32.8 44.0 C 26.2 44.0, 20.6 42.4, 17.0 38.4 C 13.2 33.6, 13.8 27.6, 16.8 23.8 Z";

    // 正面坐／站身體（橘貓特別圓胖，底部腳掌與身體一體無黑接線）
    const BODY_FRONT_D = isFat
      ? "M 15.6 40.8 C 8.4 46.8, 8.2 59.6, 17.2 63.4 L 22.0 63.4 L 22.0 65.5 C 22.0 67.3, 29.0 67.3, 29.0 65.5 L 29.0 62.6 C 31.0 63.0, 33.0 63.0, 35.0 62.6 L 35.0 65.5 C 35.0 67.3, 42.0 67.3, 42.0 65.5 L 42.0 63.4 L 46.8 63.4 C 55.8 59.6, 55.6 46.8, 48.4 40.8 Z"
      : "M 19.6 41.2 C 14.8 47.2, 14.6 58.6, 20.8 62.6 L 23.4 62.6 L 23.4 65.5 C 23.4 67.3, 29.6 67.3, 29.6 65.5 L 29.6 62.0 C 31.2 62.4, 32.8 62.4, 34.4 62.0 L 34.4 65.5 C 34.4 67.3, 40.6 67.3, 40.6 65.5 L 40.6 62.6 L 43.2 62.6 C 49.4 58.6, 49.2 47.2, 44.4 41.2 Z";

    // 橫向四腳走路身軀（橘貓肚子更圓更胖）
    const BODY_WALK_D = isFat
      ? "M 11.4 37.8 C 20.2 33.6, 36.6 34.0, 44.8 38.2 C 50.8 42.2, 51.2 54.8, 46.2 60.8 C 41.4 64.6, 33.4 65.6, 25.4 65.6 C 16.6 65.6, 9.2 63.6, 6.2 58.6 C 3.0 52.4, 5.2 41.4, 11.4 37.8 Z"
      : "M 14.2 42.8 C 21.4 40.6, 35.6 40.6, 42.8 42.8 C 47.0 45.2, 47.8 53.0, 44.6 58.0 C 41.4 60.8, 34.0 61.5, 27.6 61.5 C 20.4 61.5, 13.8 60.4, 11.4 57.0 C 9.0 52.6, 10.2 45.2, 14.2 42.8 Z";

    // 無黑接縫小短腿產生器（頂端不畫黑線，並以色塊無縫蓋住身體底線）
    function renderSeamlessLeg(x, y, w, h, upperFill, sockFill, strokeOffset = 4.6) {
      const r = w / 2;
      const yEnd = y + h - r;
      const yStroke = y + strokeOffset;
      const hasSock = Boolean(sockFill && sockFill !== upperFill);
      const sockTop = Math.max(yStroke, yEnd - 1.4);
      return `
        <path d="M ${x} ${y} L ${x} ${yEnd} A ${r} ${r} 0 0 0 ${x + w} ${yEnd} L ${x + w} ${y} Z" fill="${upperFill}" stroke="none"/>
        ${hasSock ? `<path d="M ${x} ${sockTop} L ${x} ${yEnd} A ${r} ${r} 0 0 0 ${x + w} ${yEnd} L ${x + w} ${sockTop} Z" fill="${sockFill}" stroke="none"/>` : ""}
        <path d="M ${x} ${yStroke} L ${x} ${yEnd} A ${r} ${r} 0 0 0 ${x + w} ${yEnd} L ${x + w} ${yStroke}" fill="none" stroke="${ink}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    }

    // 旋轉角度用的無黑接縫腿（用於跳躍、抓爬、磨爪、伸懶腰）
    function renderSeamlessLimb(x, y, w, h, upperFill, sockFill, strokeOffset = 4.2, padColor = "") {
      const r = w / 2;
      const yEnd = y + h - r;
      const yStroke = y + strokeOffset;
      const hasSock = Boolean(sockFill && sockFill !== upperFill);
      const sockTop = Math.max(yStroke, yEnd - 1.6);
      return `
        <path d="M ${x} ${y} L ${x} ${yEnd} A ${r} ${r} 0 0 0 ${x + w} ${yEnd} L ${x + w} ${y} Z" fill="${upperFill}" stroke="none"/>
        ${hasSock ? `<path d="M ${x} ${sockTop} L ${x} ${yEnd} A ${r} ${r} 0 0 0 ${x + w} ${yEnd} L ${x + w} ${sockTop} Z" fill="${sockFill}" stroke="none"/>` : ""}
        ${padColor ? `<circle cx="${x + r}" cy="${yEnd + 0.4}" r="${(r * 0.46).toFixed(1)}" fill="${padColor}"/>` : ""}
        <path d="M ${x} ${yStroke} L ${x} ${yEnd} A ${r} ${r} 0 0 0 ${x + w} ${yEnd} L ${x + w} ${yStroke}" fill="none" stroke="${ink}" stroke-width="2.05" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    }

    // 毛色與細緻插畫層產生器（透過 clipPath 完整貼合邊框不外溢）
    function renderHeadCoat(cxShift) {
      const s = cxShift;
      if (isTabby) {
        return `
          <ellipse cx="${32 + s}" cy="37.2" rx="14.5" ry="7.8" fill="${bellyFill}"/>
          <path d="M ${27.2 + s} 13.0 L ${27.8 + s} 21.6 M ${32 + s} 12.6 L ${32 + s} 22.2 M ${36.8 + s} 13.0 L ${36.2 + s} 21.6"
                stroke="${stripeColor}" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M ${14.2 + s} 26.8 L ${19.6 + s} 27.6 M ${49.8 + s} 26.8 L ${44.4 + s} 27.6"
                stroke="${stripeColor}" stroke-width="1.8" stroke-linecap="round" opacity="0.8"/>
          <path d="M 14 36 C 21 43, 43 43, 50 36 L 52 46 L 12 46 Z" fill="${shadeFill}" opacity="0.24"/>
        `;
      }
      if (isTux) {
        return `
          <path d="M ${32 + s} 26.2 L ${20.5 + s} 42.5 C ${26 + s} 45, ${38 + s} 45, ${43.5 + s} 42.5 Z" fill="${bellyFill}"/>
          <ellipse cx="${32 + s}" cy="37.8" rx="13.5" ry="6.8" fill="${bellyFill}"/>
          <path d="M 14 35 C 20 42.5, 44 42.5, 50 35 L 52 46 L 12 46 Z" fill="${shadeFill}" opacity="0.22"/>
        `;
      }
      if (isCalico) {
        return `
          <path d="M 12 8 L ${28.5 + s} 8 C ${27 + s} 18, ${22 + s} 24, 12 24 Z" fill="#4A4342"/>
          <path d="M ${36 + s} 8 L 54 8 L 54 32 C ${46 + s} 32.5, ${38 + s} 27, ${35.5 + s} 18 Z" fill="#9C663F"/>
          <path d="M 14 36 C 21 43, 43 43, 50 36 L 52 46 L 12 46 Z" fill="${shadeFill}" opacity="0.5"/>
        `;
      }
      return `
        <ellipse cx="${32 + s}" cy="20.5" rx="9" ry="3.4" fill="#FFFFFF" opacity="0.85"/>
        <path d="M 14 36 C 21 43, 43 43, 50 36 L 52 46 L 12 46 Z" fill="${shadeFill}" opacity="0.65"/>
      `;
    }

    function renderFrontBodyCoat() {
      if (isTabby) {
        return `
          <ellipse cx="32" cy="54.5" rx="${isFat ? 13.8 : 9.4}" ry="${isFat ? 11.2 : 9.8}" fill="${bellyFill}"/>
          <path d="M 10.5 47.5 L 19.5 49.5 M 10.0 54.0 L 19.0 55.2 M 44.5 49.5 L 53.5 47.5 M 45.0 55.2 L 54.0 54.0"
                stroke="${stripeColor}" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M 10 59 C 22 65.5, 42 65.5, 54 59 L 54 69 L 10 69 Z" fill="${shadeFill}" opacity="0.22"/>
        `;
      }
      if (isTux) {
        return `
          <ellipse cx="32" cy="54.0" rx="10.2" ry="10.6" fill="${bellyFill}"/>
          <rect x="20" y="61" width="24" height="7" fill="${pawFill}"/>
        `;
      }
      if (isCalico) {
        return `
          <ellipse cx="44.5" cy="51.5" rx="8.2" ry="7.2" fill="#F2B478"/>
          <ellipse cx="18.2" cy="48.5" rx="5.2" ry="4.5" fill="#4A4342"/>
          <path d="M 13 58 C 22 64.5, 42 64.5, 51 58 L 51 68 L 13 68 Z" fill="${shadeFill}" opacity="0.48"/>
        `;
      }
      return `
        <path d="M 13 58 C 22 64.5, 42 64.5, 51 58 L 51 68 L 13 68 Z" fill="${shadeFill}" opacity="0.58"/>
      `;
    }

    function renderWalkBodyCoat() {
      if (isTabby) {
        return `
          <ellipse cx="26.8" cy="${isFat ? 62.6 : 59.8}" rx="${isFat ? 11.2 : 8.8}" ry="${isFat ? 5.6 : 3.6}" fill="${bellyFill}"/>
          <path d="M ${isFat ? 15.5 : 17.5} ${isFat ? 36.2 : 41.2} Q ${isFat ? 18.0 : 19.8} ${isFat ? 42.0 : 45.6} ${isFat ? 16.0 : 18.0} ${isFat ? 47.4 : 49.4}
                   M ${isFat ? 22.8 : 24.0} ${isFat ? 34.8 : 40.6} Q ${isFat ? 25.4 : 26.2} ${isFat ? 41.2 : 45.2} ${isFat ? 23.4 : 24.5} ${isFat ? 47.2 : 49.2}
                   M ${isFat ? 30.2 : 30.6} ${isFat ? 35.4 : 41.0} Q ${isFat ? 32.6 : 32.6} ${isFat ? 41.4 : 45.2} ${isFat ? 30.8 : 31.0} ${isFat ? 46.8 : 48.8}"
                stroke="${stripeColor}" stroke-width="2.3" stroke-linecap="round" fill="none"/>
          <path d="M 4 ${isFat ? 58 : 56.5} C 18 ${isFat ? 66.5 : 63}, 38 ${isFat ? 66.5 : 63}, 50 ${isFat ? 58 : 56.5} L 50 68 L 4 68 Z" fill="${shadeFill}" opacity="0.22"/>
        `;
      }
      if (isTux) {
        return `
          <ellipse cx="38.2" cy="54.0" rx="10.2" ry="8.4" fill="${bellyFill}"/>
          <ellipse cx="28.0" cy="59.4" rx="10.2" ry="4.4" fill="${bellyFill}"/>
        `;
      }
      if (isCalico) {
        return `
          <ellipse cx="18.2" cy="48.0" rx="7.6" ry="6.4" fill="#F2B478"/>
          <ellipse cx="33.5" cy="46.2" rx="6.0" ry="5.0" fill="#4A4342"/>
          <path d="M 8 56 C 20 62.5, 38 62.5, 48 56 L 48 64 L 8 64 Z" fill="${shadeFill}" opacity="0.46"/>
        `;
      }
      return `
        <path d="M 8 56 C 20 62.5, 38 62.5, 48 56 L 48 64 L 8 64 Z" fill="${shadeFill}" opacity="0.56"/>
      `;
    }

    function renderTailPath(d, tipX = 11.4, tipY = 44.8, stripeD = "") {
      return `
        <path d="${d}" fill="${tailFill}" stroke="${ink}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
        ${isTabby && stripeD ? `<path d="${stripeD}" stroke="${stripeColor}" stroke-width="1.8" stroke-linecap="round"/>` : ""}
        ${isTux ? `<circle cx="${tipX}" cy="${tipY}" r="2.5" fill="#FFFDF9" stroke="${ink}" stroke-width="1.4"/>` : ""}
        ${isCalico ? `<circle cx="${tipX}" cy="${tipY}" r="2.3" fill="#F2B478" stroke="${ink}" stroke-width="1.3"/>` : ""}
      `;
    }

    function renderCuteEye(cx, cy, r = 2.35) {
      if (isTux) {
        return `
          <circle cx="${cx}" cy="${cy}" r="${r + 0.3}" fill="#F3C45B" stroke="${ink}" stroke-width="0.9"/>
          <circle cx="${cx}" cy="${cy}" r="${r * 0.62}" fill="#241D1B"/>
          <circle cx="${cx - 0.75}" cy="${cy - 0.8}" r="0.8" fill="#FFFFFF"/>
        `;
      }
      return `
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="#2E2420"/>
        <circle cx="${cx - 0.75}" cy="${cy - 0.8}" r="0.82" fill="#FFFFFF"/>
      `;
    }

    // 1:1 固定尺寸 3/4 貓頭繪製（確保走路與各種動作頭部大小永遠一致）
    function renderHead34(tx, ty, mode = "normal") {
      let faceHTML = "";
      if (mode === "multi") {
        faceHTML = `
          <g class="cat-face-normal">
            <ellipse cx="26.0" cy="32.8" rx="3.0" ry="1.65" fill="#F8A8B6" opacity="0.78"/>
            <ellipse cx="46.2" cy="32.6" rx="2.4" ry="1.55" fill="#F8A8B6" opacity="0.78"/>
            ${renderCuteEye(30.4, 29.0, 2.35)}
            ${renderCuteEye(43.2, 29.0, 2.2)}
            <path d="M 34.4 31.2 Q 35.8 33.0 37.2 31.0 Q 38.6 33.0 40.0 31.2" fill="none" stroke="${ink}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
          </g>
          <g class="cat-face-startled">
            <circle cx="30.4" cy="28.8" r="3.1" fill="#FFFFFF" stroke="${ink}" stroke-width="1.5"/>
            <circle cx="30.8" cy="28.8" r="1.35" fill="${ink}"/>
            <circle cx="43.2" cy="28.8" r="2.9" fill="#FFFFFF" stroke="${ink}" stroke-width="1.5"/>
            <circle cx="42.8" cy="28.8" r="1.3" fill="${ink}"/>
            <ellipse cx="37.2" cy="33.0" rx="1.9" ry="2.2" fill="#F79CA6" stroke="${ink}" stroke-width="1.3"/>
          </g>
          <g class="cat-face-happy">
            <ellipse cx="26.0" cy="32.8" rx="3.2" ry="1.8" fill="#F8A8B6" opacity="0.86"/>
            <ellipse cx="46.2" cy="32.6" rx="2.6" ry="1.7" fill="#F8A8B6" opacity="0.86"/>
            <path d="M 27.6 29.4 Q 30.4 26.2 33.2 29.4" fill="none" stroke="${ink}" stroke-width="2.0" stroke-linecap="round"/>
            <path d="M 40.6 29.4 Q 43.2 26.4 45.6 29.4" fill="none" stroke="${ink}" stroke-width="2.0" stroke-linecap="round"/>
            <path d="M 34.2 31.2 Q 37.2 34.2 40.2 31.2" fill="none" stroke="${ink}" stroke-width="1.7" stroke-linecap="round"/>
          </g>
        `;
      } else if (mode === "closed") {
        faceHTML = `
          <ellipse cx="26.0" cy="32.8" rx="3.1" ry="1.7" fill="#F8A8B6" opacity="0.82"/>
          <ellipse cx="46.2" cy="32.6" rx="2.5" ry="1.6" fill="#F8A8B6" opacity="0.82"/>
          <path d="M 27.6 29.2 Q 30.4 31.6 33.2 29.2" fill="none" stroke="${ink}" stroke-width="1.95" stroke-linecap="round"/>
          <path d="M 40.6 29.2 Q 43.2 31.6 45.6 29.2" fill="none" stroke="${ink}" stroke-width="1.95" stroke-linecap="round"/>
          <path d="M 34.4 31.4 Q 37.2 33.8 40.0 31.4" fill="none" stroke="${ink}" stroke-width="1.65" stroke-linecap="round"/>
        `;
      } else {
        const ey = mode === "focused" ? 28.0 : 28.8;
        const er = mode === "focused" ? 2.5 : 2.35;
        faceHTML = `
          <ellipse cx="26.0" cy="32.6" rx="3.0" ry="1.65" fill="#F8A8B6" opacity="0.78"/>
          <ellipse cx="46.2" cy="32.4" rx="2.4" ry="1.55" fill="#F8A8B6" opacity="0.78"/>
          ${renderCuteEye(30.4, ey, er)}
          ${renderCuteEye(43.2, ey, er - 0.15)}
          <path d="M 34.4 31.0 Q 35.8 32.8 37.2 30.8 Q 38.6 32.8 40.0 31.0" fill="none" stroke="${ink}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
        `;
      }
      return `
        <g transform="translate(${tx}, ${ty})">
          <path d="${HEAD_34_D}" fill="${headFill}"/>
          <g clip-path="url(#${cid}_h34)">${renderHeadCoat(2.4)}</g>
          <path d="M 18.6 18.8 C 18.0 15.6, 18.4 13.6, 20.0 13.3 C 21.5 13.0, 23.6 14.6, 24.4 16.5 Z" fill="${earInner}"/>
          <path d="M 45.6 18.8 C 46.4 15.6, 46.0 13.8, 44.6 13.5 C 43.2 13.2, 41.2 14.8, 40.4 16.6 Z" fill="${earInner}"/>
          <path d="${HEAD_34_D}" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
          <path d="M 11.4 28.4 L 16.4 29.2 M 11.8 32.8 L 16.8 32.2 M 48.6 29.2 L 53.6 28.2 M 48.2 32.2 L 53.0 32.8"
                stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>
          ${faceHTML}
        </g>
      `;
    }

    // 1:1 固定尺寸正面貓頭繪製
    function renderHeadFront(tx, ty, mode = "normal") {
      let faceHTML = "";
      if (mode === "sleep" || mode === "closed") {
        faceHTML = `
          <ellipse cx="20.4" cy="32.6" rx="3.0" ry="1.65" fill="#F8A8B6" opacity="0.78"/>
          <ellipse cx="43.6" cy="32.6" rx="3.0" ry="1.65" fill="#F8A8B6" opacity="0.78"/>
          <path d="M 22.0 29.2 Q 25.0 31.8 28.0 29.2" fill="none" stroke="${ink}" stroke-width="1.95" stroke-linecap="round"/>
          <path d="M 36.0 29.2 Q 39.0 31.8 42.0 29.2" fill="none" stroke="${ink}" stroke-width="1.95" stroke-linecap="round"/>
          <path d="M 29.6 31.4 Q 30.9 33.0 32.1 31.2 Q 33.3 33.0 34.6 31.4" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>
        `;
      } else if (mode === "climb") {
        faceHTML = `
          <ellipse cx="20.2" cy="33.0" rx="3.0" ry="1.7" fill="#F8A8B6" opacity="0.82"/>
          <ellipse cx="43.8" cy="33.0" rx="3.0" ry="1.7" fill="#F8A8B6" opacity="0.82"/>
          <path d="M 22.8 27.0 L 27.0 29.2 L 22.8 31.4 M 41.2 27.0 L 37.0 29.2 L 41.2 31.4" fill="none" stroke="${ink}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
          <ellipse cx="32.0" cy="33.4" rx="2.1" ry="1.6" fill="#F79CA6" stroke="${ink}" stroke-width="1.3"/>
        `;
      } else if (mode === "shock" || mode === "panic") {
        faceHTML = `
          <ellipse cx="19.8" cy="33.4" rx="2.8" ry="1.6" fill="#F8A8B6" opacity="0.72"/>
          <ellipse cx="44.2" cy="33.4" rx="2.8" ry="1.6" fill="#F8A8B6" opacity="0.72"/>
          <circle cx="24.8" cy="28.6" r="3.4" fill="#FFFFFF" stroke="${ink}" stroke-width="1.6"/>
          <circle cx="25.0" cy="28.6" r="1.25" fill="${ink}"/>
          <circle cx="39.2" cy="28.6" r="3.4" fill="#FFFFFF" stroke="${ink}" stroke-width="1.6"/>
          <circle cx="39.0" cy="28.6" r="1.25" fill="${ink}"/>
          ${mode === "panic"
            ? `<path d="M 21.4 24.4 L 27.4 25.8 M 42.6 24.4 L 36.6 25.8" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>`
            : ""}
          <ellipse cx="32.0" cy="33.8" rx="${mode === "shock" ? 2.4 : 2.2}" ry="${mode === "shock" ? 2.8 : 2.3}" fill="#F79CA6" stroke="${ink}" stroke-width="1.4"/>
        `;
      } else {
        faceHTML = `
          <ellipse cx="20.4" cy="32.6" rx="3.0" ry="1.65" fill="#F8A8B6" opacity="0.78"/>
          <ellipse cx="43.6" cy="32.6" rx="3.0" ry="1.65" fill="#F8A8B6" opacity="0.78"/>
          ${renderCuteEye(25.2, 29.0, 2.35)}
          ${renderCuteEye(39.4, 29.0, 2.35)}
          <path d="M 29.4 31.2 Q 30.8 33.0 32.2 31.0 Q 33.6 33.0 35.0 31.2" fill="none" stroke="${ink}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
        `;
      }
      return `
        <g transform="translate(${tx}, ${ty})">
          <path d="${HEAD_FRONT_D}" fill="${headFill}"/>
          <g clip-path="url(#${cid}_hf)">${renderHeadCoat(0)}</g>
          <path d="M 18.0 18.8 C 17.4 15.6, 17.8 13.4, 19.4 13.1 C 21.0 12.8, 23.2 14.6, 24.0 16.6 Z" fill="${earInner}"/>
          <path d="M 46.0 18.8 C 46.6 15.6, 46.2 13.4, 44.6 13.1 C 43.0 12.8, 40.8 14.6, 40.0 16.6 Z" fill="${earInner}"/>
          <path d="${HEAD_FRONT_D}" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
          <path d="M 10.6 28.4 L 15.8 29.2 M 11.0 32.8 L 16.2 32.2 M 48.2 29.2 L 53.4 28.4 M 47.8 32.2 L 53.0 32.8"
                stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>
          ${faceHTML}
        </g>
      `;
    }

    const walkNearBackUpper = bodyFill;
    const walkNearFrontUpper = isTux ? bellyFill : bodyFill;
    const walkFarUpper = farBodyFill;
    const walkLegY = isFat ? 56.2 : 55.2;
    const walkLegH = isFat ? 10.8 : 11.8;
    const walkLegStrokeOff = isFat ? 6.0 : 5.0;
    const celloLegStrokeD = isFat
      ? "M 39.4 59.4 C 40.2 51.2, 41.0 42.8, 42.2 35.2 C 42.8 30.4, 50.4 30.8, 50.4 35.8 C 51.4 44.6, 51.8 54.6, 47.8 60.4"
      : "M 36.6 58.8 C 37.6 51.0, 39.0 42.5, 40.6 35.2 C 41.2 30.4, 48.6 30.8, 48.6 35.8 C 48.6 44.2, 47.4 53.8, 44.2 60.4";
    const celloLegFillD = isFat
      ? `${celloLegStrokeD} C 45.2 63.6, 41.6 63.6, 39.4 59.4 Z`
      : `${celloLegStrokeD} C 42.4 63.0, 38.8 63.2, 36.6 58.8 Z`;
    const celloPawCx = isFat ? 46.3 : 44.6;

    return `
      <svg class="cat-daily-svg" viewBox="0 0 64 72" aria-hidden="true">
        <defs>
          <clipPath id="${cid}_hf"><path d="${HEAD_FRONT_D}"/></clipPath>
          <clipPath id="${cid}_h34"><path d="${HEAD_34_D}"/></clipPath>
          <clipPath id="${cid}_bf"><path d="${BODY_FRONT_D}"/></clipPath>
          <clipPath id="${cid}_bw"><path d="${BODY_WALK_D}"/></clipPath>
          <clipPath id="${cid}_cl"><path d="${celloLegFillD}"/></clipPath>
        </defs>

        <!-- 1. 四腳走路與日常活動姿態（頭移到身體前方，腳與身體無縫相連無黑接線） -->
        <g class="cat-pose-active">
          <ellipse cx="32" cy="67.2" rx="${isFat ? 23.5 : 20.5}" ry="3.9" fill="#6E594E" opacity="0.22"/>
          <g class="cat-body-group">
            <g class="cat-tail-group">
              ${renderTailPath(
                isFat
                  ? "M 9.6 50.0 C 3.4 48.6, 1.2 42.4, 4.0 37.8 C 5.6 35.4, 9.0 36.6, 8.0 39.6 C 7.0 42.8, 8.6 45.4, 12.2 46.8"
                  : "M 13.0 50.6 C 6.6 49.4, 4.0 43.6, 6.6 39.0 C 8.0 36.6, 11.6 37.6, 10.8 40.6 C 9.8 43.8, 11.4 46.2, 14.8 47.6",
                isFat ? 5.0 : 7.6,
                isFat ? 37.8 : 39.0,
                isFat ? "M 3.6 42.2 L 7.6 43.2 M 4.6 46.0 L 8.6 46.6" : "M 6.0 43.2 L 10.0 44.2 M 7.0 46.8 L 11.0 47.4"
              )}
            </g>

            <!-- 遠側兩腳（在身體後方） -->
            <g class="cat-leg-b">
              ${renderSeamlessLeg(isFat ? 9.6 : 12.0, walkLegY - 0.3, 6.2, walkLegH, walkFarUpper, farPawFill, 4.6)}
              ${renderSeamlessLeg(isFat ? 38.6 : 37.8, walkLegY - 0.3, 6.2, walkLegH, isTux ? farPawFill : walkFarUpper, farPawFill, 4.6)}
            </g>

            <!-- 橫向四腳走路身軀（橘貓肚子更圓更胖） -->
            <path d="${BODY_WALK_D}" fill="${bodyFill}"/>
            <g clip-path="url(#${cid}_bw)">${renderWalkBodyCoat()}</g>
            <path d="${BODY_WALK_D}" fill="none" stroke="${ink}" stroke-width="2.15" stroke-linejoin="round" stroke-linecap="round"/>

            <!-- 近側兩腳（頂端無黑線，無縫連著身體） -->
            <g class="cat-leg-a">
              ${renderSeamlessLeg(isFat ? 14.6 : 16.6, walkLegY, isFat ? 7.2 : 6.8, walkLegH, walkNearBackUpper, pawFill, walkLegStrokeOff)}
              ${renderSeamlessLeg(isFat ? 33.4 : 32.8, walkLegY, isFat ? 7.2 : 6.8, walkLegH, walkNearFrontUpper, pawFill, walkLegStrokeOff)}
            </g>

            <!-- 頭移到身體前方、同比例 1:1 -->
            ${renderHead34(10.5, 11.5, "multi")}
          </g>
        </g>

        <!-- 2. 正面朝前姿態（轉身中段平滑過渡，頭高與大小與走路一致） -->
        <g class="cat-pose-turn-front">
          <ellipse cx="32" cy="67.2" rx="${isFat ? 21 : 17.5}" ry="4" fill="#6E594E" opacity="0.22"/>
          ${renderTailPath(
            "M 18.8 56.2 C 11.8 55.6, 8.6 49.8, 11.2 45.2 C 12.6 42.6, 16.0 43.6, 15.2 46.6 C 14.2 49.8, 16.0 52.2, 19.6 53.2",
            12.2, 45.0,
            "M 10.6 48.8 L 14.8 49.8 M 11.4 52.6 L 15.4 53.4"
          )}

          <path d="${BODY_FRONT_D}" fill="${bodyFill}"/>
          <g clip-path="url(#${cid}_bf)">${renderFrontBodyCoat()}</g>
          <path d="${BODY_FRONT_D}" fill="none" stroke="${ink}" stroke-width="2.15" stroke-linejoin="round" stroke-linecap="round"/>

          ${renderHeadFront(0, 10.5, "normal")}
        </g>

        <!-- 3. 起跳蓄力蹲姿（橫向壓低準備彈跳，1:1 等比例＋無縫腿） -->
        <g class="cat-pose-crouch">
          <ellipse cx="32" cy="67.2" rx="${isFat ? 24 : 21}" ry="4" fill="#6E594E" opacity="0.22"/>
          ${renderTailPath(
            "M 13.0 54.0 C 6.4 54.4, 3.6 49.6, 6.0 45.4 C 7.4 43.0, 10.8 43.8, 10.0 46.6 C 9.2 49.4, 11.4 51.2, 15.0 51.8",
            7.0, 45.2,
            "M 5.6 48.2 L 9.6 49.2"
          )}
          <g transform="translate(0, 4)">
            <path d="${BODY_WALK_D}" fill="${bodyFill}"/>
            <g clip-path="url(#${cid}_bw)">${renderWalkBodyCoat()}</g>
            <path d="${BODY_WALK_D}" fill="none" stroke="${ink}" stroke-width="2.15" stroke-linejoin="round"/>
          </g>
          ${renderSeamlessLeg(isFat ? 14.0 : 16.0, 58.2, 7.6, 8.6, walkNearBackUpper, pawFill, 4.4)}
          ${renderSeamlessLeg(isFat ? 34.0 : 33.4, 58.2, 7.6, 8.6, walkNearFrontUpper, pawFill, 4.4)}
          ${renderHead34(11.0, 15.5, "focused")}
        </g>

        <!-- 4. 騰空跳躍姿態（1:1 等比例＋無縫伸展前後腳） -->
        <g class="cat-pose-jump">
          <g class="cat-jump-body">
            ${renderTailPath(
              "M 13.2 47.6 C 6.4 49.4, 2.8 46.2, 4.4 42.0 C 5.4 39.2, 9.0 40.0, 8.4 42.8 C 7.8 45.2, 10.4 46.4, 14.4 45.6",
              5.4, 41.8,
              "M 4.4 44.8 L 8.2 45.8"
            )}
            <g transform="rotate(42 15 53)">
              ${renderSeamlessLimb(11.8, 50.0, 6.4, 14.2, walkFarUpper, farPawFill, 4.2)}
            </g>
            <g transform="rotate(-48 41 49)">
              ${renderSeamlessLimb(38.0, 46.5, 6.4, 14.2, isTux ? farPawFill : walkFarUpper, farPawFill, 4.2)}
            </g>

            <g transform="translate(0, -3.5)">
              <path d="${BODY_WALK_D}" fill="${bodyFill}"/>
              <g clip-path="url(#${cid}_bw)">${renderWalkBodyCoat()}</g>
              <path d="${BODY_WALK_D}" fill="none" stroke="${ink}" stroke-width="2.15" stroke-linejoin="round"/>
            </g>

            <g transform="rotate(34 18 54)">
              ${renderSeamlessLimb(14.8, 50.6, 6.8, 14.6, walkNearBackUpper, pawFill, 4.8)}
            </g>
            <g transform="rotate(-40 37 51)">
              ${renderSeamlessLimb(34.0, 48.0, 6.8, 14.6, walkNearFrontUpper, pawFill, 4.8)}
            </g>

            ${renderHead34(11.5, 7.5, "normal")}
          </g>
        </g>

        <!-- 5. 圓滾滾趴睡姿態（保持 1:1 相同大小，不再變小） -->
        <g class="cat-pose-sleep">
          <ellipse cx="32" cy="66.8" rx="${isFat ? 26.5 : 23.5}" ry="4.4" fill="#6E594E" opacity="0.22"/>
          <ellipse cx="27.5" cy="${isFat ? 52.0 : 53.5}" rx="${isFat ? 25.2 : 21.8}" ry="${isFat ? 15.6 : 13.4}" fill="${bodyFill}" stroke="${ink}" stroke-width="2.2"/>
          <ellipse cx="27.0" cy="${isFat ? 59.8 : 60.0}" rx="${isFat ? 18.0 : 14.8}" ry="${isFat ? 6.4 : 5.4}" fill="${bellyFill}"/>
          ${isTabby ? `<path d="M 12.6 44.0 Q 16.4 48.8 14.2 53.6 M 19.6 41.6 Q 23.4 46.8 21.2 52.0 M 26.8 42.0 Q 30.2 46.8 28.4 51.6" stroke="${stripeColor}" stroke-width="2.3" stroke-linecap="round" fill="none"/>` : ""}
          ${isCalico ? `<ellipse cx="15.8" cy="48.2" rx="7.0" ry="5.0" fill="#F2B478"/><ellipse cx="24.5" cy="44.8" rx="5.6" ry="4.2" fill="#4A4342"/>` : ""}
          <path d="M 9.6 58.6 C 14.6 65.8, 28.6 66.4, 35.8 62.0" fill="none" stroke="${ink}" stroke-width="5.6" stroke-linecap="round"/>
          <path d="M 9.6 58.6 C 14.6 65.8, 28.6 66.4, 35.8 62.0" fill="none" stroke="${tailFill}" stroke-width="3.2" stroke-linecap="round"/>
          ${renderHeadFront(7.0, 22.0, "sleep")}
        </g>

        <!-- 6. 胖橘努力抓著泡泡框上緣、後腳踢踢往上爬（1:1＋無縫後腳） -->
        <g class="cat-pose-climb">
          <g class="cat-climb-tail">
            <path d="M 46.0 55.2 C 53.5 55.6, 57.6 50.6, 55.8 46.2 C 54.6 43.6, 51.2 44.4, 51.8 47.4 C 52.4 50.2, 49.8 52.4, 45.6 52.6"
                  fill="${tailFill}" stroke="${ink}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
          </g>
          <ellipse cx="32" cy="49.2" rx="${isFat ? 21.5 : 16.4}" ry="${isFat ? 15.6 : 14.2}" fill="${bodyFill}" stroke="${ink}" stroke-width="2.2"/>
          <ellipse cx="32" cy="53.2" rx="${isFat ? 14.6 : 10.6}" ry="${isFat ? 10.2 : 9.0}" fill="${bellyFill}"/>
          ${isTabby ? `<path d="M 12.2 45.2 L 18.6 46.8 M 11.6 50.4 L 18.0 51.4 M 51.8 45.2 L 45.4 46.8 M 52.4 50.4 L 46.0 51.4" stroke="${stripeColor}" stroke-width="2.3" stroke-linecap="round"/>` : ""}
          <g class="cat-climb-leg-l">
            ${renderSeamlessLimb(17.8, 54.6, 7.8, 13.0, bodyFill, pawFill, 5.4, "#F8B4BC")}
          </g>
          <g class="cat-climb-leg-r">
            ${renderSeamlessLimb(38.4, 54.6, 7.8, 13.0, bodyFill, pawFill, 5.4, "#F8B4BC")}
          </g>
          ${renderHeadFront(0, -1.0, "climb")}
          <!-- 緊抓泡泡框上緣的兩隻肉肉前掌 -->
          <rect x="13.2" y="34.0" width="8.6" height="7.4" rx="3.7" fill="${pawFill}" stroke="${ink}" stroke-width="2"/>
          <path d="M 15.6 39.2 L 15.6 41.2 M 17.6 39.4 L 17.6 41.4 M 19.6 39.2 L 19.6 41.2" stroke="${ink}" stroke-width="1.25" stroke-linecap="round"/>
          <rect x="42.2" y="34.0" width="8.6" height="7.4" rx="3.7" fill="${pawFill}" stroke="${ink}" stroke-width="2"/>
          <path d="M 44.4 39.2 L 44.4 41.2 M 46.4 39.4 L 46.4 41.4 M 48.4 39.2 L 48.4 41.2" stroke="${ink}" stroke-width="1.25" stroke-linecap="round"/>
          <g class="cat-climb-sweat">
            <path d="M 9.6 15.0 Q 12.6 19.2 9.6 21.0 Q 6.6 19.2 9.6 15.0 Z" fill="#7CD0FF" stroke="#2D7BB6" stroke-width="1.3"/>
            <path d="M 54.4 13.8 Q 57.2 17.8 54.4 19.4 Q 51.6 17.8 54.4 13.8 Z" fill="#7CD0FF" stroke="#2D7BB6" stroke-width="1.3"/>
          </g>
        </g>

        <!-- 7. 正面坐姿：舉起前掌舔毛梳洗（1:1＋無縫舉爪） -->
        <g class="cat-pose-groom-paw">
          <ellipse cx="32" cy="67.2" rx="${isFat ? 21 : 18}" ry="4" fill="#6E594E" opacity="0.22"/>
          ${renderTailPath(
            "M 18.8 56.2 C 11.8 55.6, 8.6 49.8, 11.2 45.2 C 12.6 42.6, 16.0 43.6, 15.2 46.6 C 14.2 49.8, 16.0 52.2, 19.6 53.2",
            12.2, 45.0,
            "M 10.6 48.8 L 14.8 49.8 M 11.4 52.6 L 15.4 53.4"
          )}

          <path d="${BODY_FRONT_D}" fill="${bodyFill}"/>
          <g clip-path="url(#${cid}_bf)">${renderFrontBodyCoat()}</g>
          <path d="${BODY_FRONT_D}" fill="none" stroke="${ink}" stroke-width="2.15" stroke-linejoin="round"/>

          <g class="cat-groom-head">
            ${renderHeadFront(0, 0, "closed")}
            <path class="cat-groom-tongue" d="M 32.3 31.6 L 32.3 36.2 A 2.2 2.2 0 0 0 36.7 36.2 L 36.7 31.6 Z" fill="#F9879A" stroke="${ink}" stroke-width="1.2"/>
          </g>

          <g class="cat-groom-paw">
            <g transform="rotate(154 39.2 43.2)">
              ${renderSeamlessLimb(35.4, 37.0, 7.6, 12.6, isTux ? bellyFill : bodyFill, pawFill, 4.4, "#F8B4BC")}
            </g>
          </g>
        </g>

        <!-- 8. 正面坐姿：從屁股長出翹起後腳蓋住頭右側、彎腰舔鼠蹊部（1:1＋無縫） -->
        <g class="cat-pose-groom-leg">
          <ellipse cx="31" cy="67.2" rx="${isFat ? 22.5 : 19}" ry="4" fill="#6E594E" opacity="0.22"/>
          ${renderTailPath(
            "M 16.0 59.6 C 8.4 60.0, 4.6 55.6, 7.0 50.8 C 8.4 48.0, 12.0 49.0, 11.2 52.0 C 10.4 54.8, 13.6 56.8, 18.4 57.0",
            8.0, 50.8,
            "M 6.6 54.0 L 10.6 55.0"
          )}

          <!-- 坐姿圓潤下身（橘貓更圓胖） -->
          <ellipse cx="30.0" cy="${isFat ? 54.2 : 55.6}" rx="${isFat ? 20.4 : 15.8}" ry="${isFat ? 12.8 : 10.8}" fill="${bodyFill}" stroke="${ink}" stroke-width="2.15"/>
          <ellipse cx="31.2" cy="${isFat ? 57.6 : 58.2}" rx="${isFat ? 13.6 : 9.8}" ry="${isFat ? 8.2 : 6.4}" fill="${bellyFill}"/>
          ${isCalico ? `<ellipse cx="18.8" cy="52.0" rx="5.6" ry="4.4" fill="#F2B478"/>` : ""}

          <!-- 無縫支撐前腿 -->
          ${renderSeamlessLeg(isFat ? 16.4 : 18.6, 56.2, 6.8, 10.6, bodyFill, pawFill, 4.6)}

          <!-- 彎腰低頭＋往下伸長的粉紅舌頭（1:1 原尺寸頭） -->
          <g class="cat-cello-head">
            ${renderHeadFront(0, 12.5, "closed")}
            <g class="cat-groom-tongue">
              <path d="M 29.5 44.2 L 29.5 53.6 A 2.7 2.7 0 0 0 34.9 53.6 L 34.9 44.2 Z" fill="#F9879A" stroke="${ink}" stroke-width="1.35"/>
              <line x1="32.2" y1="45.8" x2="32.2" y2="52.8" stroke="#D95B74" stroke-width="1.15" stroke-linecap="round"/>
            </g>
          </g>

          <!-- 位於頭上層、從屁股右下緣無縫長出並蓋住頭右側的翹起後腳 -->
          <g class="cat-cello-leg">
            <path d="${celloLegFillD}" fill="${bodyFill}"/>
            <g clip-path="url(#${cid}_cl)">
              ${pawFill !== bodyFill ? `<rect x="${celloPawCx - 5.5}" y="29.5" width="11.0" height="10.2" fill="${pawFill}"/>` : ""}
              ${isTabby ? `<path d="M ${celloPawCx - 5.2} 45.2 L ${celloPawCx + 4.8} 44.4 M ${celloPawCx - 5.6} 50.4 L ${celloPawCx + 4.8} 49.6" stroke="${stripeColor}" stroke-width="2.1" stroke-linecap="round"/>` : ""}
              ${isCalico ? `<ellipse cx="${celloPawCx + 0.5}" cy="51.2" rx="4.6" ry="5.4" fill="#F2B478"/>` : ""}
            </g>
            <ellipse cx="${celloPawCx}" cy="36.2" rx="2.0" ry="1.5" fill="#F8B4BC"/>
            <circle cx="${celloPawCx - 1.9}" cy="33.8" r="0.85" fill="#F8B4BC"/>
            <circle cx="${celloPawCx}" cy="33.2" r="0.85" fill="#F8B4BC"/>
            <circle cx="${celloPawCx + 1.9}" cy="33.8" r="0.85" fill="#F8B4BC"/>
            <path d="${celloLegStrokeD}" fill="none" stroke="${ink}" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round"/>
          </g>
        </g>

        <!-- 9. 站起來前掌交替抓泡泡框磨指甲（1:1＋無縫四肢） -->
        <g class="cat-pose-scratch">
          <ellipse cx="28" cy="67.2" rx="${isFat ? 19.5 : 16.5}" ry="3.8" fill="#6E594E" opacity="0.22"/>
          <g class="cat-scratch-body">
            ${renderTailPath(
              "M 18.6 58.6 C 10.6 59.8, 6.4 55.6, 8.2 51.0 C 9.4 48.2, 12.8 49.0, 12.0 52.0 C 11.4 54.6, 14.4 56.2, 19.6 55.8",
              9.0, 50.8,
              "M 7.8 54.2 L 11.8 55.0"
            )}

            ${renderSeamlessLeg(18.8, 55.0, 7.0, 11.8, walkFarUpper, farPawFill, 4.8)}

            <ellipse cx="27.6" cy="46.6" rx="${isFat ? 17.2 : 12.2}" ry="${isFat ? 15.8 : 14.2}" fill="${bodyFill}" stroke="${ink}" stroke-width="2.15"/>
            <ellipse cx="${isFat ? 34.2 : 32.4}" cy="48.6" rx="${isFat ? 9.0 : 6.2}" ry="9.8" fill="${bellyFill}"/>
            ${isTabby ? `<path d="M 13.8 42.0 Q 18.2 44.0 15.8 47.4 M 13.2 48.2 Q 17.6 50.0 15.4 53.2" stroke="${stripeColor}" stroke-width="2.2" stroke-linecap="round" fill="none"/>` : ""}
            ${isCalico ? `<ellipse cx="20.6" cy="45.2" rx="5.2" ry="4.4" fill="#F2B478"/><ellipse cx="23.4" cy="52.6" rx="4.0" ry="3.2" fill="#4A4342"/>` : ""}

            ${renderSeamlessLeg(26.6, 55.4, 7.2, 11.6, walkNearBackUpper, pawFill, 5.2)}

            <g class="cat-scratch-paw-b">
              <g transform="rotate(-90 42 41)">
                ${renderSeamlessLimb(38.8, 34.0, 6.4, 15.0, isTux ? farPawFill : walkFarUpper, farPawFill, 4.6)}
              </g>
              <path d="M 50.2 39.2 L 53.0 38.4 M 50.4 41.0 L 53.2 41.0 M 50.2 42.8 L 53.0 43.4" stroke="${ink}" stroke-width="1.4" stroke-linecap="round"/>
            </g>
            <g class="cat-scratch-paw-a">
              <g transform="rotate(-90 42.5 47)">
                ${renderSeamlessLimb(39.3, 40.0, 6.4, 15.0, walkNearFrontUpper, pawFill, 4.6)}
              </g>
              <path d="M 50.6 45.2 L 53.4 44.4 M 50.8 47.0 L 53.6 47.0 M 50.6 48.8 L 53.4 49.4" stroke="${ink}" stroke-width="1.4" stroke-linecap="round"/>
            </g>

            ${renderHead34(2.0, -3.0, "normal")}
          </g>

          <g class="cat-scratch-marks" stroke="#E0782D" stroke-width="1.9" stroke-linecap="round">
            <line x1="55.2" y1="34.5" x2="58.0" y2="40.5"/>
            <line x1="57.2" y1="41.5" x2="54.8" y2="48.0"/>
            <line x1="55.6" y1="49.0" x2="58.2" y2="54.5"/>
          </g>
        </g>

        <!-- 10. 側面拱背、尾巴垂直豎起、顫抖兩下（1:1＋無縫長腿） -->
        <g class="cat-pose-arch">
          <ellipse cx="32" cy="67.2" rx="${isFat ? 23 : 20}" ry="3.8" fill="#6E594E" opacity="0.22"/>
          <g class="cat-arch-wrap">
            <path d="M 14.8 46.2 C 12.2 34.8, 12.6 24.4, 14.8 16.6 C 15.8 13.8, 19.2 14.6, 18.6 17.6 C 17.0 25.0, 17.0 34.2, 19.0 44.4"
                  fill="${tailFill}" stroke="${ink}" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round"/>
            ${isTux ? `<circle cx="16.6" cy="16.0" r="2.6" fill="#FFFDF9" stroke="${ink}" stroke-width="1.4"/>` : ""}
            ${isCalico ? `<circle cx="16.6" cy="16.0" r="2.4" fill="#F2B478" stroke="${ink}" stroke-width="1.3"/>` : ""}

            ${renderSeamlessLeg(13.6, 47.0, 6.2, 19.6, walkFarUpper, farPawFill, 4.8)}
            ${renderSeamlessLeg(35.0, 47.0, 6.2, 19.6, isTux ? farPawFill : walkFarUpper, farPawFill, 4.8)}

            <path d="${isFat
              ? "M 11.2 51.0 C 15.2 22.8, 40.4 22.8, 46.8 50.2 C 40.0 61.2, 18.2 61.2, 11.2 51.0 Z"
              : "M 13.6 50.0 C 17.0 26.2, 38.8 26.2, 44.6 49.4 C 37.8 45.6, 22.2 45.6, 13.6 50.0 Z"}"
                  fill="${bodyFill}" stroke="${ink}" stroke-width="2.15" stroke-linejoin="round"/>
            ${isFat ? `<ellipse cx="29.4" cy="55.2" rx="12.6" ry="5.0" fill="${bellyFill}"/>` : ""}
            ${isTabby ? `<path d="M 22.2 32.8 Q 24.8 38.0 22.6 42.8 M 28.6 31.2 Q 31.2 36.8 29.0 42.0 M 34.8 32.8 Q 37.2 38.0 35.4 42.4" stroke="${stripeColor}" stroke-width="2.2" stroke-linecap="round" fill="none"/>` : ""}
            ${isCalico ? `<ellipse cx="24.2" cy="39.4" rx="5.2" ry="4.0" fill="#F2B478"/><ellipse cx="33.8" cy="37.2" rx="4.6" ry="3.6" fill="#4A4342"/>` : ""}

            ${renderSeamlessLeg(18.6, 47.4, 6.6, 19.4, walkNearBackUpper, pawFill, 5.2)}
            ${renderSeamlessLeg(39.2, 47.4, 6.6, 19.4, walkNearFrontUpper, pawFill, 5.2)}

            ${renderHead34(13.5, 13.5, "normal")}
          </g>
        </g>

        <!-- 11. 側面屁股翹高、尾巴豎起、前胸貼地伸懶腰（1:1＋無縫四肢） -->
        <g class="cat-pose-stretch">
          <ellipse cx="32" cy="67.2" rx="${isFat ? 25 : 23}" ry="3.8" fill="#6E594E" opacity="0.22"/>
          <g class="cat-stretch-wrap">
            <path d="M 12.6 38.6 C 10.2 29.2, 10.8 21.6, 13.8 16.8 C 15.2 14.6, 18.4 15.8, 17.2 18.8 C 15.2 23.4, 15.0 30.0, 16.8 37.6"
                  fill="${tailFill}" stroke="${ink}" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round"/>
            ${isTux ? `<circle cx="15.4" cy="16.6" r="2.5" fill="#FFFDF9" stroke="${ink}" stroke-width="1.4"/>` : ""}
            ${isCalico ? `<circle cx="15.4" cy="16.6" r="2.3" fill="#F2B478" stroke="${ink}" stroke-width="1.3"/>` : ""}

            ${renderSeamlessLeg(10.0, 42.6, 6.4, 24.0, walkFarUpper, farPawFill, 5.0)}
            <g transform="rotate(-90 48 63)">
              ${renderSeamlessLimb(45.0, 52.0, 6.0, 19.6, isTux ? farPawFill : walkFarUpper, farPawFill, 4.6)}
            </g>

            <path d="${isFat
              ? "M 9.6 42.0 C 12.6 30.0, 25.0 31.8, 33.8 41.2 C 40.6 48.2, 45.6 53.6, 46.2 61.2 C 46.4 65.8, 37.4 67.4, 30.0 65.4 C 19.0 62.2, 7.8 52.4, 9.6 42.0 Z"
              : "M 11.2 42.6 C 13.6 33.4, 24.0 35.0, 32.0 43.6 C 38.2 50.0, 43.4 54.6, 44.0 61.0 C 44.2 64.8, 36.8 65.6, 31.2 62.8 C 21.8 58.2, 9.6 50.4, 11.2 42.6 Z"}"
                  fill="${bodyFill}" stroke="${ink}" stroke-width="2.15" stroke-linejoin="round"/>
            <ellipse cx="${isFat ? 30.0 : 31.2}" cy="60.8" rx="${isFat ? 12.2 : 7.8}" ry="${isFat ? 5.2 : 3.2}" transform="rotate(14 30.6 60.8)" fill="${bellyFill}"/>
            ${isTabby ? `<path d="M 19.8 40.0 Q 23.2 44.2 21.2 48.4 M 26.8 44.2 Q 30.2 48.4 28.2 52.6 M 33.4 49.0 Q 36.2 52.6 34.4 56.0" stroke="${stripeColor}" stroke-width="2.2" stroke-linecap="round" fill="none"/>` : ""}
            ${isCalico ? `<ellipse cx="21.4" cy="44.2" rx="5.4" ry="4.0" fill="#F2B478"/><ellipse cx="30.8" cy="50.4" rx="4.4" ry="3.4" fill="#4A4342"/>` : ""}

            ${renderSeamlessLeg(15.6, 43.8, 6.8, 22.8, walkNearBackUpper, pawFill, 5.4)}
            <g transform="rotate(-90 50.5 64.2)">
              ${renderSeamlessLimb(47.5, 53.2, 6.0, 19.6, walkNearFrontUpper, pawFill, 4.6)}
            </g>

            ${renderHead34(11.5, 22.0, "closed")}
          </g>
        </g>

        <!-- 12. 跨日裱框被玻璃蓋住：正面嚇一跳姿態 -->
        <g class="cat-pose-glass-startled">
          <ellipse cx="32" cy="67.2" rx="${isFat ? 21 : 17.5}" ry="3.8" fill="#6E594E" opacity="0.22"/>
          <path d="M 18.8 54.0 C 12.0 47.0, 9.6 38.6, 12.2 31.8 C 13.4 29.0, 16.8 30.0, 15.8 33.2 C 14.0 39.0, 16.0 46.2, 20.6 51.6"
                fill="${tailFill}" stroke="${ink}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="${BODY_FRONT_D}" fill="${bodyFill}"/>
          <g clip-path="url(#${cid}_bf)">${renderFrontBodyCoat()}</g>
          <path d="${BODY_FRONT_D}" fill="none" stroke="${ink}" stroke-width="2.15" stroke-linejoin="round" stroke-linecap="round"/>
          <g transform="rotate(-38 17 48)">
            ${renderSeamlessLimb(13.4, 38.0, 7.2, 13.0, isTux ? bellyFill : bodyFill, pawFill, 4.2, "#F8B4BC")}
          </g>
          <g transform="rotate(38 47 48)">
            ${renderSeamlessLimb(43.4, 38.0, 7.2, 13.0, isTux ? bellyFill : bodyFill, pawFill, 4.2, "#F8B4BC")}
          </g>
          ${renderHeadFront(0, 6.5, "shock")}
          <g stroke="#E0782D" stroke-width="2" stroke-linecap="round">
            <line x1="8.5" y1="12.5" x2="13.5" y2="16.0"/>
            <line x1="55.5" y1="12.5" x2="50.5" y2="16.0"/>
            <line x1="32.0" y1="4.5" x2="32.0" y2="10.0"/>
          </g>
        </g>

        <!-- 13. 跨日裱框被玻璃蓋住：正面雙掌拍打玻璃姿態 -->
        <g class="cat-pose-glass-knock">
          <ellipse cx="32" cy="67.2" rx="${isFat ? 21 : 17.5}" ry="3.8" fill="#6E594E" opacity="0.22"/>
          <g class="cat-knock-body">
            <g class="cat-knock-tail">
              ${renderTailPath(
                "M 18.8 56.2 C 11.8 55.6, 8.6 49.8, 11.2 45.2 C 12.6 42.6, 16.0 43.6, 15.2 46.6 C 14.2 49.8, 16.0 52.2, 19.6 53.2",
                12.2, 45.0,
                "M 10.6 48.8 L 14.8 49.8 M 11.4 52.6 L 15.4 53.4"
              )}
            </g>
            <path d="${BODY_FRONT_D}" fill="${bodyFill}"/>
            <g clip-path="url(#${cid}_bf)">${renderFrontBodyCoat()}</g>
            <path d="${BODY_FRONT_D}" fill="none" stroke="${ink}" stroke-width="2.15" stroke-linejoin="round" stroke-linecap="round"/>
            ${renderHeadFront(0, 8.0, "panic")}
            <g class="cat-knock-sweat">
              <path d="M 9.6 18.0 Q 12.4 22.0 9.6 23.6 Q 6.8 22.0 9.6 18.0 Z" fill="#7CD0FF" stroke="#2D7BB6" stroke-width="1.3"/>
              <path d="M 54.4 17.0 Q 57.2 21.0 54.4 22.6 Q 51.6 21.0 54.4 17.0 Z" fill="#7CD0FF" stroke="#2D7BB6" stroke-width="1.3"/>
            </g>
          </g>
          <!-- 左掌敲玻璃＋肉球＋玻璃震動波紋 -->
          <g class="cat-knock-paw-l">
            <ellipse cx="18.0" cy="46.5" rx="6.2" ry="5.6" fill="${pawFill}" stroke="${ink}" stroke-width="2.05"/>
            <ellipse cx="18.0" cy="48.0" rx="2.7" ry="2.0" fill="#F8B4BC"/>
            <circle cx="15.1" cy="44.8" r="1.05" fill="#F8B4BC"/>
            <circle cx="18.0" cy="44.0" r="1.1" fill="#F8B4BC"/>
            <circle cx="20.9" cy="44.8" r="1.05" fill="#F8B4BC"/>
          </g>
          <g class="cat-knock-ring-l" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round">
            <circle cx="18.0" cy="46.5" r="8.6" stroke="#7CD0FF" stroke-dasharray="5 4"/>
            <path d="M 9.2 40.5 L 11.8 42.5 M 9.0 52.0 L 11.8 50.2"/>
          </g>
          <!-- 右掌敲玻璃＋肉球＋玻璃震動波紋 -->
          <g class="cat-knock-paw-r">
            <ellipse cx="46.0" cy="46.5" rx="6.2" ry="5.6" fill="${pawFill}" stroke="${ink}" stroke-width="2.05"/>
            <ellipse cx="46.0" cy="48.0" rx="2.7" ry="2.0" fill="#F8B4BC"/>
            <circle cx="43.1" cy="44.8" r="1.05" fill="#F8B4BC"/>
            <circle cx="46.0" cy="44.0" r="1.1" fill="#F8B4BC"/>
            <circle cx="48.9" cy="44.8" r="1.05" fill="#F8B4BC"/>
          </g>
          <g class="cat-knock-ring-r" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round">
            <circle cx="46.0" cy="46.5" r="8.6" stroke="#7CD0FF" stroke-dasharray="5 4"/>
            <path d="M 54.8 40.5 L 52.2 42.5 M 55.0 52.0 L 52.2 50.2"/>
          </g>
        </g>
      </svg>
    `;
  }

  /* =========================================================
     設定按鈕：慵懶打瞌睡貓咪大頭 SVG
     ========================================================= */
  function createSettingsCatSVG() {
    const cid = `cat_set_${++catSvgSeq}`;
    const headD = "M 16.4 23.6 C 14.4 16.2, 14.8 11.4, 17.6 10.6 C 20.4 9.8, 25.0 12.2, 27.8 14.4 C 30.6 13.7, 33.4 13.7, 36.2 14.4 C 39.0 12.2, 43.6 9.8, 46.4 10.6 C 49.2 11.4, 49.6 16.2, 47.6 23.6 C 50.8 27.8, 51.2 34.0, 47.2 38.8 C 43.6 42.6, 38.2 44.0, 32.0 44.0 C 25.8 44.0, 20.4 42.6, 16.8 38.8 C 12.8 34.0, 13.2 27.8, 16.4 23.6 Z";
    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <svg class="cat-daily-settings-svg" viewBox="9 6 46 40" aria-hidden="true">
        <defs>
          <clipPath id="${cid}_hf"><path d="${headD}"/></clipPath>
        </defs>
        <g class="cat-set-head">
          <!-- 同款頭耳一體圓潤橘貓頭 -->
          <path d="${headD}" fill="#F6C88E"/>
          <g clip-path="url(#${cid}_hf)">
            <ellipse cx="32.0" cy="38.2" rx="14.5" ry="6.8" fill="#FFFDF8"/>
            <path d="M 27.2 13.0 L 27.8 21.6 M 32.0 12.6 L 32.0 22.2 M 36.8 13.0 L 36.2 21.6"
                  stroke="#B87137" stroke-width="2.4" stroke-linecap="round"/>
            <path d="M 14.2 26.8 L 19.6 27.6 M 49.8 26.8 L 44.4 27.6"
                  stroke="#B87137" stroke-width="1.8" stroke-linecap="round" opacity="0.8"/>
            <path d="M 14 36 C 21 43, 43 43, 50 36 L 52 46 L 12 46 Z" fill="#E4A862" opacity="0.24"/>
          </g>
          <!-- 粉紅內耳與描邊 -->
          <path d="M 18.0 18.8 C 17.4 15.6, 17.8 13.4, 19.4 13.1 C 21.0 12.8, 23.2 14.6, 24.0 16.6 Z" fill="#F8B6BE"/>
          <path d="M 46.0 18.8 C 46.6 15.6, 46.2 13.4, 44.6 13.1 C 43.0 12.8, 40.8 14.6, 40.0 16.6 Z" fill="#F8B6BE"/>
          <path d="${headD}" fill="none" stroke="#3B302A" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
          <!-- 小鬍鬚與腮紅 -->
          <path d="M 10.6 28.4 L 15.8 29.2 M 11.0 32.8 L 16.2 32.2 M 48.2 29.2 L 53.4 28.4 M 47.8 32.2 L 53.0 32.8"
                stroke="#3B302A" stroke-width="1.5" stroke-linecap="round"/>
          <ellipse cx="20.4" cy="33.2" rx="3.0" ry="1.65" fill="#F8A8B6" opacity="0.78"/>
          <ellipse cx="43.6" cy="33.2" rx="3.0" ry="1.65" fill="#F8A8B6" opacity="0.78"/>
          <!-- 慵懶半瞇與打瞌睡閉眼 -->
          <circle cx="25.0" cy="29.0" r="2.45" fill="#2E2420"/>
          <circle cx="24.25" cy="28.2" r="0.82" fill="#FFFFFF"/>
          <circle cx="39.0" cy="29.0" r="2.45" fill="#2E2420"/>
          <circle cx="38.25" cy="28.2" r="0.82" fill="#FFFFFF"/>
          <g class="cat-set-eyelids">
            <rect x="21.4" y="25.8" width="7.2" height="5.8" rx="2.0" fill="#F6C88E"/>
            <line x1="21.8" y1="31.3" x2="28.2" y2="31.3" stroke="#3B302A" stroke-width="1.8" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
            <rect x="35.4" y="25.8" width="7.2" height="5.8" rx="2.0" fill="#F6C88E"/>
            <line x1="35.8" y1="31.3" x2="42.2" y2="31.3" stroke="#3B302A" stroke-width="1.8" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
          </g>
          <!-- 同款迷你 ω 嘴 -->
          <path d="M 29.4 31.8 Q 30.7 33.4 32.0 31.6 Q 33.3 33.4 34.6 31.8" fill="none" stroke="#3B302A" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
        </g>
        <!-- 打瞌睡小 zZ -->
        <text class="cat-set-zzz" x="45.5" y="13.5" font-size="8.5" font-weight="800" fill="#B87137" font-family="sans-serif">zZ</text>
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
  function getFloorSafeBottom() {
    if (!floorEl) return 0;
    const h = floorEl.getBoundingClientRect().height;
    return h > FLOOR_HEIGHT ? h - FLOOR_HEIGHT : 0;
  }

  function getGroundTopY(cat) {
    const standBottom = cat && typeof cat.groundBottom === "number" ? cat.groundBottom : GROUND_STAND_OFFSET;
    return window.innerHeight - (cat ? cat.h : CAT_H) - standBottom - getFloorSafeBottom();
  }

  function getEligibleTaskBoxes(excludeHost, cat) {
    const wall = document.getElementById("task-wall-list");
    if (!wall) return [];
    const wallRect = wall.getBoundingClientRect();
    if (wallRect.width === 0 || wallRect.height === 0) return [];

    const catW = cat ? cat.w : CAT_W;
    const perchOff = cat ? cat.perchTopOffset : PERCH_TOP_OFFSET;
    const occupied = new Set();
    cats.forEach((c) => {
      if (c.hostEl && c.hostEl !== excludeHost) occupied.add(c.hostEl);
      if (c.targetHost && c.targetHost !== excludeHost) occupied.add(c.targetHost);
      if (c.pendingJump && c.pendingJump.hostEl && c.pendingJump.hostEl !== excludeHost) {
        occupied.add(c.pendingJump.hostEl);
      }
    });

    const items = wall.querySelectorAll(
      ":scope > .task-item:not(.past-task):not(.achievement-task):not(.edit-mode-item):not(.dragging):not(.task-pop-out):not(.task-pop-in-prep)"
    );
    const list = [];
    const vh = window.innerHeight;
    const floorTop = vh - FLOOR_HEIGHT - getFloorSafeBottom();
    items.forEach((el) => {
      if (el === excludeHost || occupied.has(el)) return;
      const r = el.getBoundingClientRect();
      if (r.width >= catW + 24 && r.height >= 40 && r.top >= 74 && r.top <= floorTop - 38) {
        list.push({ el, rect: r, perchTopY: r.top + perchOff });
      }
    });
    return list;
  }

  function getReachableTaskBoxes(fromTopY, direction, excludeHost, cat) {
    const all = getEligibleTaskBoxes(excludeHost, cat);
    const filtered = [];
    all.forEach((item) => {
      const diff = direction === "up"
        ? (fromTopY - item.perchTopY)
        : (item.perchTopY - fromTopY);
      if (diff >= 28 && diff <= MAX_JUMP_HEIGHT) {
        filtered.push({ ...item, diff });
      }
    });
    filtered.sort((a, b) => a.diff - b.diff);
    return filtered;
  }
  function findDynamicLandingTask(cat, minPerchY) {
    const all = getEligibleTaskBoxes(null, cat);
    const catCenterX = cat.jumpX + cat.w * 0.5;
    const candidates = all.filter((item) => item.perchTopY >= minPerchY);
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => {
      const aOverlap = catCenterX >= a.rect.left - 18 && catCenterX <= a.rect.right + 18 ? 0 : 1;
      const bOverlap = catCenterX >= b.rect.left - 18 && catCenterX <= b.rect.right + 18 ? 0 : 1;
      if (aOverlap !== bOverlap) return aOverlap - bOverlap;
      return a.perchTopY - b.perchTopY;
    });
    return candidates[0];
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
    cat.el.classList.remove(
      "state-walk",
      "state-idle",
      "state-sleep",
      "state-turn-a",
      "state-turn-b",
      "state-turn-c",
      "state-crouch",
      "state-jump-up",
      "state-jump-down",
      "state-land",
      "state-climb",
      "state-groom-paw",
      "state-groom-leg",
      "state-scratch",
      "state-arch",
      "state-stretch",
      "state-startled",
      "state-scurry",
      "state-happy",
      "state-glass-startled",
      "state-glass-knock"
    );
    cat.el.classList.add(`state-${state}`);
  }

  function setCatDir(cat, dir) {
    cat.dir = dir >= 0 ? 1 : -1;
    cat.el.classList.toggle("dir-left", cat.dir < 0);
  }

  function startCatTurn(cat, targetDir, onDone, fast) {
    const desired = targetDir >= 0 ? 1 : -1;
    if (cat.dir === desired || reduceMotion) {
      setCatDir(cat, desired);
      if (typeof onDone === "function") onDone();
      return;
    }
    cat.turning = {
      targetDir: desired,
      elapsed: 0,
      stepDur: fast ? 0.065 : 0.095,
      flipped: false,
      onDone: typeof onDone === "function" ? onDone : null
    };
    setCatVisualState(cat, "turn-a");
  }

  function mountCatOnGround(cat, x) {
    if (!groundLayerEl) return;
    cat.mode = "ground";
    cat.hostEl = null;
    cat.hostWidth = 0;
    cat.targetHost = null;
    cat.x = clamp(x, 8, Math.max(16, window.innerWidth - cat.w - 8));
    cat.el.classList.remove("is-perched", "is-jumping");
    cat.el.style.top = "";
    cat.el.style.bottom = `calc(${cat.groundBottom}px + env(safe-area-inset-bottom, 0px))`;
    cat.el.style.zIndex = String(cat.groundZ);
    if (cat.el.parentElement !== groundLayerEl) {
      groundLayerEl.appendChild(cat.el);
    }
    cat.el.style.transform = `translate3d(${cat.x.toFixed(1)}px, 0px, 0)`;
  }

  function mountCatOnTask(cat, hostEl, localX) {
    const r = hostEl.getBoundingClientRect();
    cat.mode = "perched";
    cat.hostEl = hostEl;
    cat.hostWidth = r.width;
    cat.targetHost = null;
    const maxLocal = Math.max(10, r.width - cat.w - 10);
    cat.localX = clamp(localX, 10, maxLocal);
    cat.el.classList.remove("is-jumping");
    cat.el.classList.add("is-perched");
    cat.el.style.bottom = "";
    cat.el.style.zIndex = "";
    cat.el.style.top = `${cat.perchTopOffset}px`;
    if (cat.el.parentElement !== hostEl) {
      hostEl.appendChild(cat.el);
    }
    cat.el.style.transform = `translate3d(${cat.localX.toFixed(1)}px, 0px, 0)`;
  }

  function enterLandingPose(cat, onDone) {
    cat.landTimer = 0.18;
    cat.onLandDone = onDone;
    setCatVisualState(cat, "land");
  }

  function launchJump(cat, plan) {
    if (!groundLayerEl || !plan) return false;
    const catRect = cat.el.getBoundingClientRect();
    if (catRect.width === 0 || catRect.height === 0) {
      mountCatOnGround(cat, rand(16, Math.max(24, window.innerWidth - cat.w - 16)));
      setCatVisualState(cat, "walk");
      cat.timer = rand(3.0, 5.5);
      return false;
    }

    let endX = 0;
    let endY = 0;
    let targetLocalX = 16;

    if (plan.type === "toTask") {
      if (!plan.hostEl || !isHostStillValid(plan.hostEl)) return false;
      const hr = plan.hostEl.getBoundingClientRect();
      if (hr.width < cat.w + 20 || hr.height === 0) return false;
      targetLocalX = clamp(plan.targetLocalX, 12, Math.max(14, hr.width - cat.w - 12));
      endX = hr.left + targetLocalX;
      endY = hr.top + cat.perchTopOffset;
      if (Math.abs(endY - catRect.top) > MAX_JUMP_HEIGHT + 45) return false;
    } else {
      endY = getGroundTopY(cat);
      const jumpSpan = rand(46, 118);
      endX = clamp(catRect.left + cat.dir * jumpSpan, 10, Math.max(18, window.innerWidth - cat.w - 10));
    }

    const dy = endY - catRect.top;
    const dx = endX - catRect.left;
    const arcLift = dy < 0
      ? clamp(Math.abs(dy) * 0.24 + 42, 46, 86)
      : clamp(Math.abs(dy) * 0.14 + 34, 38, 66);
    const gravity = 2400;
    const peakY = Math.min(catRect.top, endY) - arcLift;
    const upDist = Math.max(12, catRect.top - peakY);
    const downDist = Math.max(4, endY - peakY);
    const vy0 = -Math.sqrt(2 * gravity * upDist);
    const tUp = Math.abs(vy0) / gravity;
    const tDown = Math.sqrt((2 * downDist) / gravity);
    const totalT = Math.max(0.25, tUp + tDown);

    cat.mode = "jumping";
    cat.jumpType = plan.type;
    cat.runAfterLand = !!plan.runAfterLand;
    cat.hostEl = null;
    cat.hostWidth = 0;
    cat.targetHost = plan.type === "toTask" ? plan.hostEl : null;
    cat.targetLocalX = targetLocalX;
    cat.jumpX = catRect.left;
    cat.jumpY = catRect.top;
    cat.jumpVx = dx / totalT;
    cat.jumpVy = vy0;
    cat.jumpGravity = gravity;
    cat.jumpTargetY = endY;
    cat.jumpEndX = endX;
    cat.jumpUpHeight = catRect.top - endY;
    cat.jumpApexChecked = false;
    cat.jumpScrollDirty = false;

    setCatDir(cat, dx >= 0 ? 1 : -1);
    setCatVisualState(cat, "jump-up");

    cat.el.classList.remove("is-perched");
    cat.el.classList.add("is-jumping");
    cat.el.style.bottom = "";
    cat.el.style.zIndex = "";
    cat.el.style.top = "0px";
    if (cat.el.parentElement !== groundLayerEl) {
      groundLayerEl.appendChild(cat.el);
    }
    cat.el.style.transform = `translate3d(${cat.jumpX.toFixed(1)}px, ${cat.jumpY.toFixed(1)}px, 0)`;
    return true;
  }

  function beginJumpSequence(cat, plan) {
    if (!groundLayerEl || !plan) return false;
    const catRect = cat.el.getBoundingClientRect();
    let aimX = catRect.left + cat.dir * 60;
    if (plan.type === "toTask" && plan.hostEl) {
      const hr = plan.hostEl.getBoundingClientRect();
      if (hr.width < cat.w + 20 || hr.height === 0) return false;
      plan.targetLocalX = rand(14, Math.max(16, hr.width - cat.w - 14));
      aimX = hr.left + plan.targetLocalX;
    } else if (plan.fleeDir) {
      aimX = catRect.left + plan.fleeDir * 80;
    }

    const desiredDir = aimX >= catRect.left ? 1 : -1;
    const enterCrouch = () => {
      cat.pendingJump = plan;
      cat.crouchTimer = plan.runAfterLand ? 0.14 : 0.21;
      setCatVisualState(cat, "crouch");
    };

    if (cat.dir !== desiredDir) {
      startCatTurn(cat, desiredDir, enterCrouch, !!plan.runAfterLand);
    } else {
      enterCrouch();
    }
    return true;
  }

  function stepDownFromPerch(cat, runAfterLand) {
    if (!cat.hostEl || !isHostStillValid(cat.hostEl)) {
      mountCatOnGround(cat, rand(16, Math.max(24, window.innerWidth - cat.w - 16)));
      cat.descendingToGround = false;
      setCatVisualState(cat, runAfterLand ? "scurry" : "walk");
      cat.timer = rand(2.2, 4.5);
      return;
    }

    const hr = cat.hostEl.getBoundingClientRect();
    if (hr.width === 0 || hr.height === 0 || hr.bottom < 0 || hr.top > window.innerHeight) {
      mountCatOnGround(cat, rand(16, Math.max(24, window.innerWidth - cat.w - 16)));
      cat.descendingToGround = false;
      setCatVisualState(cat, "walk");
      cat.timer = rand(3.0, 5.5);
      return;
    }

    const curTopY = hr.top + cat.perchTopOffset;
    const groundDrop = getGroundTopY(cat) - curTopY;

    if (groundDrop <= MAX_JUMP_HEIGHT) {
      cat.descendingToGround = false;
      beginJumpSequence(cat, {
        type: "toGround",
        runAfterLand: !!runAfterLand,
        fleeDir: cat.fleeDir || cat.dir
      });
      return;
    }

    // 高度超過 350px：尋找下方 350px 內的泡泡框一階一階跳下來
    const lowerSteps = getReachableTaskBoxes(curTopY, "down", cat.hostEl, cat);
    if (lowerSteps.length > 0) {
      const pickPool = lowerSteps.slice(-2);
      const nextStep = pickPool[Math.floor(Math.random() * pickPool.length)];
      cat.descendingToGround = true;
      cat.climbHopsLeft = 0;
      beginJumpSequence(cat, {
        type: "toTask",
        hostEl: nextStep.el,
        runAfterLand: !!runAfterLand
      });
      return;
    }

    // 若下方無 350px 內中間框，找最近的一個較低泡泡框；完全沒有才直接落回地面
    const anyLower = getEligibleTaskBoxes(cat.hostEl, cat)
      .filter((item) => item.perchTopY > curTopY + 24)
      .sort((a, b) => a.perchTopY - b.perchTopY);
    if (anyLower.length > 0) {
      cat.descendingToGround = true;
      beginJumpSequence(cat, {
        type: "toTask",
        hostEl: anyLower[0].el,
        runAfterLand: !!runAfterLand
      });
      return;
    }

    cat.descendingToGround = false;
    beginJumpSequence(cat, {
      type: "toGround",
      runAfterLand: !!runAfterLand,
      fleeDir: cat.fleeDir || cat.dir
    });
  }

  function handlePokeCat(cat, ev) {
    ev.stopPropagation();
    ev.preventDefault();
    if (cat.mode === "jumping" || isMidnightLocked()) return;

    const rect = cat.el.getBoundingClientRect();
    const clickX = ev.clientX ?? (rect.left + rect.width / 2);
    cat.fleeDir = clickX >= rect.left + rect.width / 2 ? -1 : 1;
    cat.turning = null;
    cat.pendingJump = null;
    cat.crouchTimer = 0;
    cat.landTimer = 0;
    cat.onLandDone = null;
    cat.climbHopsLeft = 0;
    if (cat.climbing) {
      cat.climbing = null;
      cat.el.style.transform = `translate3d(${cat.localX.toFixed(1)}px, 0px, 0)`;
    }

    setCatVisualState(cat, "startled");
    cat.scurryPending = true;
    cat.timer = 0.32;
  }

  function createCatEntity(breed, idx) {
    const el = document.createElement("div");
    el.className = `cat-daily-pet breed-${breed} state-walk`;
    el.setAttribute("role", "button");
    const breedLabels = {
      orange: "橘貓",
      tuxedo: "賓士貓",
      shorthair: "美短貓",
      calico: "三花貓",
      cream: "奶油白貓"
    };
    el.setAttribute("aria-label", breedLabels[breed] || "貓咪");
    el.innerHTML = `
      <div class="cat-daily-flip">${getCatBreedSVG(breed)}</div>
      <span class="cat-daily-bubble is-zzz" aria-hidden="true">zZz</span>
      <span class="cat-daily-bubble is-alert" aria-hidden="true">!</span>
      <span class="cat-daily-bubble is-heart" aria-hidden="true">♥</span>
      <span class="cat-daily-bubble is-knock" aria-hidden="true">咚咚!</span>
    `;

    const scale = BREED_SCALES[breed] || 1;
    const layer = BREED_GROUND_LAYERS[breed] || { bottom: GROUND_STAND_OFFSET, z: 41 + idx };
    const w = Math.round(CAT_W * scale);
    const h = Math.round(CAT_H * scale);
    const perchTopOffset = Math.round(PERCH_TOP_OFFSET * scale);
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;

    const vw = window.innerWidth || 390;
    const startPositions = [vw * 0.08, vw * 0.28, vw * 0.48, vw * 0.68, vw * 0.84];

    const cat = {
      id: idx,
      breed,
      el,
      scale,
      w,
      h,
      perchTopOffset,
      groundBottom: layer.bottom,
      groundZ: layer.z,
      mode: "ground",
      state: "walk",
      dir: idx % 2 === 0 ? 1 : -1,
      fleeDir: 1,
      x: clamp(startPositions[idx] ?? rand(16, vw - w - 16), 8, Math.max(16, vw - w - 8)),
      localX: 16,
      speed: rand(34, 46),
      timer: rand(2.4, 5.2) + idx * 1.4,
      perchCycles: 0,
      climbHopsLeft: 0,
      descendingToGround: false,
      climbing: null,
      jumpUpHeight: 0,
      turning: null,
      pendingJump: null,
      crouchTimer: 0,
      landTimer: 0,
      onLandDone: null,
      hostEl: null,
      targetHost: null,
      scurryPending: false,
      runAfterLand: false,
      trappedInGlass: false,
      trapTimer: 0
    };

    setCatDir(cat, cat.dir);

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
      if (cat.mode === "jumping" || cat.turning || cat.pendingJump || cat.climbing || cat.state === "startled") return;
      if (taskEl && cat.hostEl === taskEl) {
        setCatVisualState(cat, "happy");
        cat.timer = 1.2;
      } else if (cat.mode === "ground" && Math.random() < 0.75) {
        setCatVisualState(cat, "happy");
        cat.timer = 1.1;
      }
    });
  }
  function triggerGlassTrappedCats(frameBox) {
    if (!themeActive || !frameBox) return;
    const scale = getMidnightScale();
    cats.forEach((cat) => {
      if (cat.mode !== "perched" || !cat.hostEl || cat.trappedInGlass) return;
      if (!frameBox.contains(cat.hostEl)) return;

      cat.trappedInGlass = true;
      cat.turning = null;
      cat.pendingJump = null;
      cat.climbing = null;
      cat.landTimer = 0;
      cat.el.style.transform = `translate3d(${cat.localX.toFixed(1)}px, 0px, 0)`;
      if (cat.trapTimer) {
        clearTimeout(cat.trapTimer);
        cat.trapTimer = 0;
      }

      if (reduceMotion) {
        setCatVisualState(cat, "glass-knock");
        return;
      }

      const hitDelay = Math.round(360 * scale);
      const knockDelay = Math.round(420 * scale);
      cat.trapTimer = setTimeout(() => {
        cat.trapTimer = 0;
        if (!themeActive || !cat.trappedInGlass) return;
        setCatVisualState(cat, "glass-startled");
        cat.trapTimer = setTimeout(() => {
          cat.trapTimer = 0;
          if (!themeActive || !cat.trappedInGlass) return;
          setCatVisualState(cat, "glass-knock");
        }, knockDelay);
      }, hitDelay);
    });
  }

  function rescueCatFromRemovedTask(taskEl) {
    if (!themeActive || !taskEl) return;
    cats.forEach((cat) => {
      if (cat.mode !== "perched" || cat.hostEl !== taskEl || cat.trappedInGlass) return;
      cat.turning = null;
      cat.pendingJump = null;
      cat.climbing = null;
      cat.landTimer = 0;
      cat.descendingToGround = false;
      cat.climbHopsLeft = 0;
      mountCatOnGround(cat, rand(16, Math.max(24, window.innerWidth - cat.w - 16)));
      setCatVisualState(cat, isMidnightLocked() ? "sleep" : "walk");
      cat.timer = rand(2.5, 5.0);
    });
  }

  function pickCatDailyRoutine(cat, isPerched) {
    const roll = Math.random();
    if (isPerched) {
      if (roll < 0.22) {
        setCatVisualState(cat, "sleep");
        cat.timer = rand(6.5, 13.0);
      } else if (roll < 0.40) {
        setCatVisualState(cat, "scratch");
        cat.timer = rand(2.6, 4.2);
      } else if (roll < 0.52) {
        setCatVisualState(cat, "groom-paw");
        cat.timer = rand(3.6, 5.8);
      } else if (roll < 0.64) {
        setCatVisualState(cat, "groom-leg");
        cat.timer = rand(3.8, 6.2);
      } else if (roll < 0.74) {
        setCatVisualState(cat, "arch");
        cat.timer = 2.45;
      } else if (roll < 0.86) {
        setCatVisualState(cat, "stretch");
        cat.timer = 3.65;
      } else if (Math.random() < 0.45) {
        startCatTurn(cat, -cat.dir, () => {
          setCatVisualState(cat, "walk");
          cat.timer = rand(2.5, 5.0);
        });
      } else {
        setCatVisualState(cat, "walk");
        cat.timer = rand(2.5, 5.0);
      }
      return;
    }

    if (roll < 0.14) {
      setCatVisualState(cat, "sleep");
      cat.timer = rand(5.5, 10.0);
    } else if (roll < 0.26) {
      setCatVisualState(cat, "groom-paw");
      cat.timer = rand(3.6, 5.8);
    } else if (roll < 0.38) {
      setCatVisualState(cat, "groom-leg");
      cat.timer = rand(3.8, 6.2);
    } else if (roll < 0.49) {
      setCatVisualState(cat, "arch");
      cat.timer = 2.45;
    } else if (roll < 0.61) {
      setCatVisualState(cat, "stretch");
      cat.timer = 3.65;
    } else if (roll < 0.68) {
      setCatVisualState(cat, "idle");
      cat.timer = rand(1.8, 3.2);
    } else if (Math.random() < 0.42) {
      startCatTurn(cat, -cat.dir, () => {
        setCatVisualState(cat, "walk");
        cat.timer = rand(3.0, 6.2);
      });
    } else {
      setCatVisualState(cat, "walk");
      cat.timer = rand(3.0, 6.2);
    }
  }

  function finishTaskArrival(cat, exhaustedClimb) {
    if (cat.descendingToGround) {
      setCatVisualState(cat, "idle");
      cat.timer = cat.runAfterLand ? 0.18 : 0.36;
      return;
    }

    if (exhaustedClimb) {
      cat.climbHopsLeft = 0;
      cat.perchCycles = Math.floor(rand(2, 4));
      setCatVisualState(cat, Math.random() < 0.65 ? "sleep" : "idle");
      cat.timer = rand(5.0, 10.5);
      return;
    }

    if (cat.climbHopsLeft > 0) {
      setCatVisualState(cat, "idle");
      cat.timer = rand(0.28, 0.48);
      return;
    }

    cat.perchCycles = Math.floor(rand(2, 4));
    pickCatDailyRoutine(cat, true);
  }

  function updateCat(cat, dt) {
    if (isMidnightLocked()) {
      cat.turning = null;
      cat.pendingJump = null;
      if (cat.climbing) {
        cat.climbing = null;
        if (cat.mode === "perched") {
          cat.el.style.transform = `translate3d(${cat.localX.toFixed(1)}px, 0px, 0)`;
        }
      }
      cat.landTimer = 0;
      if (cat.mode === "jumping") {
        mountCatOnGround(cat, cat.jumpX ?? cat.x);
      }
      if (!cat.trappedInGlass && cat.state !== "sleep") {
        setCatVisualState(cat, "sleep");
      }
      return;
    }

    if (cat.trappedInGlass) {
      if (cat.trapTimer) {
        clearTimeout(cat.trapTimer);
        cat.trapTimer = 0;
      }
      cat.trappedInGlass = false;
      if (cat.mode === "perched" && (!isHostStillValid(cat.hostEl) || cat.hostEl.closest(".history-frame-box"))) {
        cat.descendingToGround = false;
        cat.climbHopsLeft = 0;
        mountCatOnGround(cat, rand(16, Math.max(24, window.innerWidth - cat.w - 16)));
      }
      setCatVisualState(cat, "walk");
      cat.timer = rand(2.5, 5.0);
    }

    if (reduceMotion) {
      cat.turning = null;
      cat.pendingJump = null;
      cat.climbing = null;
      if (cat.mode === "jumping") mountCatOnGround(cat, cat.jumpX ?? cat.x);
      if (cat.state !== "idle" && cat.state !== "sleep") {
        setCatVisualState(cat, cat.id === 1 ? "sleep" : "idle");
      }
      return;
    }

    // 0. 多幀自然轉身過渡（3/4 側面 -> 正面 -> 另一側 3/4 側面）
    if (cat.turning) {
      const turn = cat.turning;
      turn.elapsed += dt;
      if (turn.elapsed < turn.stepDur) {
        if (cat.state !== "turn-a") setCatVisualState(cat, "turn-a");
      } else if (turn.elapsed < turn.stepDur * 2) {
        if (!turn.flipped) {
          turn.flipped = true;
          setCatDir(cat, turn.targetDir);
        }
        if (cat.state !== "turn-b") setCatVisualState(cat, "turn-b");
      } else if (turn.elapsed < turn.stepDur * 3) {
        if (cat.state !== "turn-c") setCatVisualState(cat, "turn-c");
      } else {
        const done = turn.onDone;
        cat.turning = null;
        setCatDir(cat, turn.targetDir);
        if (typeof done === "function") done();
      }
      return;
    }

    // 0.5 起跳前蹲低蓄力動畫
    if (cat.pendingJump) {
      cat.crouchTimer -= dt;
      if (cat.crouchTimer <= 0) {
        const plan = cat.pendingJump;
        cat.pendingJump = null;
        if (!launchJump(cat, plan)) {
          cat.climbHopsLeft = 0;
          cat.descendingToGround = false;
          setCatVisualState(cat, "walk");
          cat.timer = rand(2.0, 4.0);
        }
      }
      return;
    }

    // 0.8 落地緩衝微彈動畫
    if (cat.landTimer > 0) {
      cat.landTimer -= dt;
      if (cat.landTimer <= 0) {
        const cb = cat.onLandDone;
        cat.onLandDone = null;
        if (typeof cb === "function") cb();
      }
      return;
    }

    // 0.9 胖橘抓著泡泡框上緣、後腳踢踢爬上來
    if (cat.climbing) {
      if (!isHostStillValid(cat.hostEl)) {
        cat.climbing = null;
        cat.descendingToGround = false;
        cat.climbHopsLeft = 0;
        mountCatOnGround(cat, rand(16, Math.max(24, window.innerWidth - cat.w - 16)));
        setCatVisualState(cat, "walk");
        cat.timer = rand(2.5, 5.0);
        return;
      }

      const climb = cat.climbing;
      climb.elapsed += dt;
      const p = clamp(climb.elapsed / climb.duration, 0, 1);
      const lift = p < 0.6
        ? (p / 0.6) * 0.25
        : 0.25 + Math.pow((p - 0.6) / 0.4, 1.5) * 0.75;
      const wiggleY = p < 0.75 ? Math.sin(climb.elapsed * 26) * 2.2 : 0;
      const curOffsetY = climb.startOffsetY * (1 - lift) + wiggleY;
      cat.el.style.transform = `translate3d(${cat.localX.toFixed(1)}px, ${curOffsetY.toFixed(1)}px, 0)`;

      if (p >= 1) {
        cat.climbing = null;
        cat.el.style.transform = `translate3d(${cat.localX.toFixed(1)}px, 0px, 0)`;
        enterLandingPose(cat, () => finishTaskArrival(cat, true));
      }
      return;
    }

    // 1. 重力物理跳躍動畫（最高點與滑動時動態檢查落點，落空則順勢尋找下方任務框直到著地）
    if (cat.mode === "jumping") {
      const prevY = cat.jumpY;
      const prevVy = cat.jumpVy;
      cat.jumpVy += cat.jumpGravity * dt;
      cat.jumpX = clamp(cat.jumpX + cat.jumpVx * dt, 6, Math.max(12, window.innerWidth - cat.w - 6));
      cat.jumpY += cat.jumpVy * dt;

      if (cat.jumpVy < 0 && cat.state !== "jump-up") {
        setCatVisualState(cat, "jump-up");
      } else if (cat.jumpVy >= 0 && cat.state !== "jump-down") {
        setCatVisualState(cat, "jump-down");
      }

      if (cat.jumpType === "toTask" && cat.jumpVy >= 0) {
        const reachedApex = prevVy < 0 && !cat.jumpApexChecked;
        if (reachedApex || cat.jumpScrollDirty) {
          if (reachedApex) cat.jumpApexChecked = true;
          cat.jumpScrollDirty = false;

          let targetValid = false;
          if (cat.targetHost && isHostStillValid(cat.targetHost)) {
            const hr = cat.targetHost.getBoundingClientRect();
            const floorTop = window.innerHeight - FLOOR_HEIGHT - getFloorSafeBottom();
            if (hr.width >= cat.w + 20 && hr.height > 0 && hr.top >= 74 && hr.top <= floorTop - 38) {
              const targetY = hr.top + cat.perchTopOffset;
              if (targetY >= cat.jumpY - 12) {
                cat.jumpTargetY = targetY;
                targetValid = true;
              }
            }
          }

          if (!targetValid) {
            const nextBox = findDynamicLandingTask(cat, cat.jumpY - 4);
            if (nextBox) {
              cat.targetHost = nextBox.el;
              cat.jumpTargetY = nextBox.perchTopY;
              const aimX = clamp(cat.jumpX, nextBox.rect.left + 10, Math.max(nextBox.rect.left + 10, nextBox.rect.right - cat.w - 10));
              const fallDist = Math.max(10, cat.jumpTargetY - cat.jumpY);
              const estTime = Math.max(0.12, (-cat.jumpVy + Math.sqrt(cat.jumpVy * cat.jumpVy + 2 * cat.jumpGravity * fallDist)) / cat.jumpGravity);
              cat.jumpVx = clamp((aimX - cat.jumpX) / estTime, -260, 260);
            } else {
              cat.targetHost = null;
              cat.jumpTargetY = getGroundTopY(cat);
            }
          }
        }

        if (cat.targetHost && prevY <= cat.jumpTargetY + 12 && cat.jumpY >= cat.jumpTargetY) {
          let landed = false;
          if (isHostStillValid(cat.targetHost)) {
            const hr = cat.targetHost.getBoundingClientRect();
            const curTargetY = hr.top + cat.perchTopOffset;
            const tol = Math.max(26, cat.jumpVy * dt + 14);
            const catCenterX = cat.jumpX + cat.w * 0.5;
            if (
              hr.width >= cat.w + 20 &&
              hr.height > 0 &&
              Math.abs(curTargetY - cat.jumpY) <= tol &&
              catCenterX >= hr.left - 14 &&
              catCenterX <= hr.right + 14
            ) {
              mountCatOnTask(cat, cat.targetHost, cat.jumpX - hr.left);
              if (cat.breed === "orange" && cat.jumpUpHeight > 30 && !cat.descendingToGround && Math.random() < 0.75) {
                cat.climbing = {
                  elapsed: 0,
                  duration: rand(1.15, 1.65),
                  startOffsetY: Math.round(32 * cat.scale)
                };
                setCatVisualState(cat, "climb");
                cat.el.style.transform = `translate3d(${cat.localX.toFixed(1)}px, ${cat.climbing.startOffsetY}px, 0)`;
                return;
              }
              enterLandingPose(cat, () => finishTaskArrival(cat, false));
              landed = true;
            }
          }
          if (landed) return;

          const nextBox = findDynamicLandingTask(cat, cat.jumpY + 4);
          if (nextBox) {
            cat.targetHost = nextBox.el;
            cat.jumpTargetY = nextBox.perchTopY;
            const aimX = clamp(cat.jumpX, nextBox.rect.left + 10, Math.max(nextBox.rect.left + 10, nextBox.rect.right - cat.w - 10));
            const fallDist = Math.max(10, cat.jumpTargetY - cat.jumpY);
            const estTime = Math.max(0.12, (-cat.jumpVy + Math.sqrt(cat.jumpVy * cat.jumpVy + 2 * cat.jumpGravity * fallDist)) / cat.jumpGravity);
            cat.jumpVx = clamp((aimX - cat.jumpX) / estTime, -260, 260);
          } else {
            cat.targetHost = null;
            cat.jumpTargetY = getGroundTopY(cat);
          }
        }
      }

      const groundY = getGroundTopY(cat);
      if (cat.jumpVy >= 0 && cat.jumpY >= groundY) {
        cat.jumpY = groundY;
        mountCatOnGround(cat, cat.jumpX);
        cat.descendingToGround = false;
        cat.climbHopsLeft = 0;
        const shouldRun = cat.runAfterLand;
        cat.runAfterLand = false;
        enterLandingPose(cat, () => {
          if (shouldRun) {
            setCatVisualState(cat, "scurry");
            cat.timer = rand(1.5, 2.4);
          } else {
            setCatVisualState(cat, "walk");
            cat.timer = rand(3.0, 5.8);
          }
        });
        return;
      }

      cat.el.style.transform = `translate3d(${cat.jumpX.toFixed(1)}px, ${cat.jumpY.toFixed(1)}px, 0)`;
      return;
    }

    // 2. 停留在任務泡泡框上緣（與任務卡片完全同步移動）
    if (cat.mode === "perched") {
      if (!isHostStillValid(cat.hostEl)) {
        cat.descendingToGround = false;
        cat.climbHopsLeft = 0;
        mountCatOnGround(cat, rand(16, Math.max(24, window.innerWidth - cat.w - 16)));
        setCatVisualState(cat, "walk");
        cat.timer = rand(2.5, 5.0);
        return;
      }

      const hostW = cat.hostWidth || cat.hostEl.offsetWidth;
      if (hostW === 0) return;
      if (!cat.hostWidth) cat.hostWidth = hostW;

      const minX = 10;
      const maxX = Math.max(minX + 4, hostW - cat.w - 10);

      if (cat.state === "walk" || cat.state === "scurry") {
        const spd = cat.state === "scurry" ? cat.speed * 2.3 : cat.speed * 0.78;
        cat.localX += cat.dir * spd * dt;
        if (cat.localX <= minX) {
          cat.localX = minX;
          cat.el.style.transform = `translate3d(${cat.localX.toFixed(1)}px, 0px, 0)`;
          const prevState = cat.state;
          startCatTurn(cat, 1, () => setCatVisualState(cat, prevState), prevState === "scurry");
          return;
        } else if (cat.localX >= maxX) {
          cat.localX = maxX;
          cat.el.style.transform = `translate3d(${cat.localX.toFixed(1)}px, 0px, 0)`;
          const prevState = cat.state;
          startCatTurn(cat, -1, () => setCatVisualState(cat, prevState), prevState === "scurry");
          return;
        }
        cat.el.style.transform = `translate3d(${cat.localX.toFixed(1)}px, 0px, 0)`;
      }

      cat.timer -= dt;
      if (cat.timer <= 0) {
        if (cat.state === "startled" && cat.scurryPending) {
          cat.scurryPending = false;
          stepDownFromPerch(cat, true);
          return;
        }

        if (cat.descendingToGround) {
          stepDownFromPerch(cat, cat.runAfterLand);
          return;
        }

        if (cat.climbHopsLeft > 0) {
          const hr = cat.hostEl.getBoundingClientRect();
          const upCandidates = getReachableTaskBoxes(hr.top + cat.perchTopOffset, "up", cat.hostEl, cat);
          cat.climbHopsLeft -= 1;
          if (upCandidates.length > 0) {
            const pickUp = upCandidates[Math.floor(Math.random() * upCandidates.length)];
            if (beginJumpSequence(cat, { type: "toTask", hostEl: pickUp.el, runAfterLand: false })) {
              return;
            }
          }
          cat.climbHopsLeft = 0;
          cat.perchCycles = Math.floor(rand(2, 4));
          pickCatDailyRoutine(cat, true);
          return;
        }

        if (cat.state === "happy") {
          setCatVisualState(cat, "walk");
          cat.timer = rand(2.5, 4.5);
          return;
        }

        cat.perchCycles -= 1;
        if (cat.perchCycles <= 0) {
          stepDownFromPerch(cat, false);
          return;
        }

        // 在泡泡框上偶爾也能繼續往上跳一階
        if (Math.random() < 0.24) {
          const hr = cat.hostEl.getBoundingClientRect();
          const upCandidates = getReachableTaskBoxes(hr.top + cat.perchTopOffset, "up", cat.hostEl, cat);
          if (upCandidates.length > 0) {
            const pickUp = upCandidates[Math.floor(Math.random() * upCandidates.length)];
            if (beginJumpSequence(cat, { type: "toTask", hostEl: pickUp.el, runAfterLand: false })) {
              return;
            }
          }
        }

        pickCatDailyRoutine(cat, true);
      }
      return;
    }

    // 3. 在螢幕底部巡邏
    const maxGroundX = Math.max(16, window.innerWidth - cat.w - 8);
    if (cat.state === "walk" || cat.state === "scurry") {
      const spd = cat.state === "scurry" ? cat.speed * 2.6 : cat.speed;
      cat.x += cat.dir * spd * dt;
      if (cat.x <= 8) {
        cat.x = 8;
        cat.el.style.transform = `translate3d(${cat.x.toFixed(1)}px, 0px, 0)`;
        const prevState = cat.state;
        startCatTurn(cat, 1, () => setCatVisualState(cat, prevState), prevState === "scurry");
        return;
      } else if (cat.x >= maxGroundX) {
        cat.x = maxGroundX;
        cat.el.style.transform = `translate3d(${cat.x.toFixed(1)}px, 0px, 0)`;
        const prevState = cat.state;
        startCatTurn(cat, -1, () => setCatVisualState(cat, prevState), prevState === "scurry");
        return;
      }
      cat.el.style.transform = `translate3d(${cat.x.toFixed(1)}px, 0px, 0)`;
    }

    cat.timer -= dt;
    if (cat.timer <= 0) {
      if (cat.state === "startled" && cat.scurryPending) {
        cat.scurryPending = false;
        startCatTurn(cat, cat.fleeDir, () => {
          setCatVisualState(cat, "scurry");
          cat.timer = rand(1.6, 2.5);
        }, true);
        return;
      }

      if (cat.state === "scurry" || cat.state === "happy") {
        setCatVisualState(cat, "walk");
        cat.timer = rand(3.0, 5.5);
        return;
      }

      // 有機會跳上 350px 內的任務泡泡框，並隨機連續登高 1~2 次
      const perchedCount = cats.filter((c) => c.mode === "perched" || c.mode === "jumping" || c.pendingJump).length;
      if (perchedCount < 2 && Math.random() < 0.45) {
        const reachableUp = getReachableTaskBoxes(getGroundTopY(cat), "up", null, cat);

        if (reachableUp.length > 0) {
          const picked = reachableUp[Math.floor(Math.random() * reachableUp.length)];
          cat.climbHopsLeft = Math.random() < 0.55 ? (Math.random() < 0.55 ? 1 : 2) : 0;
          cat.descendingToGround = false;
          if (beginJumpSequence(cat, { type: "toTask", hostEl: picked.el, runAfterLand: false })) {
            return;
          }
        }
      }

      pickCatDailyRoutine(cat, false);
    }
  }

  function syncLoopState() {
    if (!themeActive || document.hidden) {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      return;
    }

    if (isMidnightLocked() || reduceMotion) {
      for (let i = 0; i < cats.length; i++) {
        updateCat(cats[i], 0);
      }
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      return;
    }

    if (!rafId) {
      lastFrameTs = 0;
      rafId = window.requestAnimationFrame(animationLoop);
    }
  }

  function animationLoop(ts) {
    if (!themeActive || document.hidden) {
      rafId = 0;
      return;
    }
    if (isMidnightLocked() || reduceMotion) {
      syncLoopState();
      return;
    }
    if (!lastFrameTs) {
      lastFrameTs = ts;
      rafId = window.requestAnimationFrame(animationLoop);
      return;
    }
    const elapsed = ts - lastFrameTs;
    if (elapsed < 33) {
      rafId = window.requestAnimationFrame(animationLoop);
      return;
    }
    const dt = Math.min(0.08, Math.max(0.001, elapsed / 1000));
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
    if (!floorEl && groundLayerEl) {
      floorEl = document.createElement("div");
      floorEl.className = "cat-daily-floor";
      floorEl.setAttribute("aria-hidden", "true");
      groundLayerEl.appendChild(floorEl);
    }

    if (cats.length === 0) {
      cats = BREEDS.map((breed, idx) => createCatEntity(breed, idx));
    }

    if (!onScrollHandler) {
      onScrollHandler = () => {
        if (!themeActive) return;
        for (let i = 0; i < cats.length; i++) {
          if (cats[i].mode === "jumping") {
            cats[i].jumpScrollDirty = true;
          }
        }
      };
      window.addEventListener("scroll", onScrollHandler, { passive: true, capture: true });
    }

    if (!onResizeHandler) {
      onResizeHandler = () => {
        if (!themeActive) return;
        const maxGroundRight = Math.max(16, window.innerWidth - 8);
        for (let i = 0; i < cats.length; i++) {
          const c = cats[i];
          if (c.mode === "perched" && c.hostEl && c.hostEl.isConnected) {
            c.hostWidth = c.hostEl.offsetWidth;
          } else if (c.mode === "ground") {
            c.x = clamp(c.x, 8, Math.max(16, maxGroundRight - c.w));
            c.el.style.transform = `translate3d(${c.x.toFixed(1)}px, 0px, 0)`;
          }
        }
      };
      window.addEventListener("resize", onResizeHandler, { passive: true });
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
            if (target.classList && target.classList.contains("history-frame-box") && target.classList.contains("anim-glass-in")) {
              triggerGlassTrappedCats(target);
            }
            if (target.classList && target.classList.contains("task-item") && target.classList.contains("task-pop-out")) {
              rescueCatFromRemovedTask(target);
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
        syncLoopState();
      });
      bodyObserver.observe(document.body, { attributes: true, attributeFilter: ["class"], childList: true });
    }

    syncLoopState();
  }

  function stopCatEngine() {
    if (!themeActive) return;
    themeActive = false;

    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (onScrollHandler) {
      window.removeEventListener("scroll", onScrollHandler, { capture: true });
      onScrollHandler = null;
    }
    if (onResizeHandler) {
      window.removeEventListener("resize", onResizeHandler);
      onResizeHandler = null;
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
      if (cat.trapTimer) {
        clearTimeout(cat.trapTimer);
        cat.trapTimer = 0;
      }
      if (cat.el && cat.el.parentElement) {
        cat.el.parentElement.removeChild(cat.el);
      }
    });
    cats = [];

    if (groundLayerEl && groundLayerEl.parentElement) {
      groundLayerEl.parentElement.removeChild(groundLayerEl);
    }
    groundLayerEl = null;
    floorEl = null;
    document.querySelectorAll(".cat-daily-settings-svg").forEach((el) => el.remove());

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
          <circle cx="22" cy="22" r="20.5" fill="#FFF8EE" stroke="#332C2A" stroke-width="2.4"/>
          <g class="${isAnimated ? "cat-corner-peek" : ""}">
            <path d="M11 19 L9.2 7.8 L19.2 14 Z" fill="#2F2A29" stroke="#332C2A" stroke-width="2" stroke-linejoin="round"/>
            <path d="M33 19 L34.8 7.8 L24.8 14 Z" fill="#2F2A29" stroke="#332C2A" stroke-width="2" stroke-linejoin="round"/>
            <ellipse cx="22" cy="23.5" rx="12.8" ry="11" fill="#2F2A29" stroke="#332C2A" stroke-width="2"/>
            <path d="M22 19.6 L14 31.2 C18.2 34 25.8 34 30 31.2 Z" fill="#FFFFFF"/>
            <circle cx="17.2" cy="22.6" r="2.3" fill="#F5B841"/>
            <circle cx="17.2" cy="22.6" r="1.15" fill="#2B2422"/>
            <circle cx="26.8" cy="22.6" r="2.3" fill="#F5B841"/>
            <circle cx="26.8" cy="22.6" r="1.15" fill="#2B2422"/>
            <polygon points="20.8,25.1 23.2,25.1 22,26.5" fill="#F28C88"/>
            <path d="M19.8 27.6 Q20.9 28.8 22 27.6 Q23.1 28.8 24.2 27.6" fill="none" stroke="#332C2A" stroke-width="1.4" stroke-linecap="round"/>
          </g>
        </svg>

        <!-- 右上角：暖橘毛線球 -->
        <svg class="wood-corner wood-corner-tr" viewBox="0 0 44 44" overflow="visible">
          <path d="M33 34 C39 38 41 42 35 45" fill="none" stroke="#E0782D" stroke-width="2.4" stroke-linecap="round"/>
          <circle cx="22" cy="22" r="20.5" fill="#F49D52" stroke="#332C2A" stroke-width="2.4"/>
          <path d="M6 16 C15 13 28 17 38 28 M4 24 C14 22 24 26 34 36 M13 5 C21 11 27 21 26 39 M24 4 C19 13 15 24 13 38"
                fill="none" stroke="#C55D1C" stroke-width="2.1" stroke-linecap="round"/>
        </svg>

        <!-- 左下角：可愛肉球徽章 -->
        <svg class="wood-corner wood-corner-bl" viewBox="0 0 44 44" overflow="visible">
          <circle cx="22" cy="22" r="20.5" fill="#FFF8EE" stroke="#332C2A" stroke-width="2.4"/>
          <g fill="#F49D52" stroke="#332C2A" stroke-width="1.5">
            <ellipse cx="22" cy="27.5" rx="7.6" ry="5.8"/>
            <circle cx="12.6" cy="19.5" r="3.1"/>
            <circle cx="18.5" cy="15" r="3.3"/>
            <circle cx="25.5" cy="15" r="3.3"/>
            <circle cx="31.4" cy="19.5" r="3.1"/>
          </g>
        </svg>

        <!-- 右下角：小魚乾吊飾 -->
        <svg class="wood-corner wood-corner-br" viewBox="0 0 44 44" overflow="visible">
          <circle cx="22" cy="22" r="20.5" fill="#FFEAD4" stroke="#332C2A" stroke-width="2.4"/>
          <g transform="rotate(-24 22 22)">
            <path d="M7.5 22 L14.5 16.5 L14.5 27.5 Z" fill="#F49D52" stroke="#332C2A" stroke-width="1.9" stroke-linejoin="round"/>
            <ellipse cx="24" cy="22" rx="10.8" ry="6.4" fill="#FFF8EE" stroke="#332C2A" stroke-width="2"/>
            <path d="M19.5 18 L19.5 26 M24 17.4 L24 26.6" stroke="#D27F3A" stroke-width="1.7" stroke-linecap="round"/>
            <circle cx="29.8" cy="21" r="1.5" fill="#332C2A"/>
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
      { sel: ".wood-corner-tl", x: rect.x - 10, y: rect.y - 10, w: 50, h: 50, bx: 6, by: 6 },
      { sel: ".wood-corner-tr", x: rect.x + rect.width - 40, y: rect.y - 10, w: 50, h: 50, bx: 6, by: 6 },
      { sel: ".wood-corner-bl", x: rect.x - 10, y: rect.y + rect.height - 40, w: 50, h: 50, bx: 6, by: 6 },
      { sel: ".wood-corner-br", x: rect.x + rect.width - 40, y: rect.y + rect.height - 40, w: 50, h: 50, bx: 6, by: 6 }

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
        syncLoopState();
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
      syncLoopState();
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
