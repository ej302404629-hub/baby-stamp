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

  const CAT_W = 72;
  const CAT_H = 60;
  const PERCH_TOP_OFFSET = -53;
  const MAX_JUMP_HEIGHT = 350;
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
      .cat-daily-settings-svg {
        display: none;
      }
      html[data-theme="cat-daily"] #btn-open-settings > svg:not(.cat-daily-settings-svg),
      html[data-theme="cat-daily"] .inline-gear-icon > svg:not(.cat-daily-settings-svg) {
        display: none !important;
      }

      html[data-theme="cat-daily"] .cat-daily-settings-svg {
        display: block;
        width: 44px;
        height: 44px;
        overflow: visible;
        filter: drop-shadow(0 2px 3px rgba(51, 44, 42, 0.2));
      }

      html[data-theme="cat-daily"] .inline-gear-icon .cat-daily-settings-svg {
        width: 28px;
        height: 28px;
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
        filter: drop-shadow(0 3px 3px rgba(51, 44, 42, 0.18));
      }

      /* 姿態切換：側面 / 轉身 / 蓄力 / 跳躍 / 抓爬 / 舔毛 / 翹腳 / 磨爪 / 拱背 / 伸展 / 睡覺 */
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-sleep,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-turn-34,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-turn-front,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-crouch,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-jump,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-climb,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-groom-paw,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-groom-leg,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-scratch,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-arch,
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-stretch {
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
      html[data-theme="cat-daily"] .cat-daily-pet.state-stretch .cat-pose-active {
        display: none;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-turn-a .cat-pose-turn-34,
      html[data-theme="cat-daily"] .cat-daily-pet.state-turn-c .cat-pose-turn-34 {
        display: block;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-turn-b .cat-pose-turn-front {
        display: block;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-crouch .cat-pose-crouch {
        display: block;
        transform-origin: 24px 37px;
        animation: catDailyCrouchPrep 0.2s ease-out forwards;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-jump-up .cat-pose-jump,
      html[data-theme="cat-daily"] .cat-daily-pet.state-jump-down .cat-pose-jump {
        display: block;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-jump-up .cat-jump-body {
        transform-origin: 24px 24px;
        transform: rotate(-16deg) scale(1.05, 0.95);
        transition: transform 0.14s ease-out;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-jump-down .cat-jump-body {
        transform-origin: 24px 24px;
        transform: rotate(14deg) scale(1.02, 0.98);
        transition: transform 0.16s ease-in;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-land .cat-body-group {
        transform-origin: 24px 37px;
        animation: catDailyLandSquash 0.18s ease-out;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-sleep .cat-pose-sleep {
        display: block;
        transform-origin: 24px 36px;
        animation: catDailySleepBreath 2.8s ease-in-out infinite;
      }

      /* 胖橘努力抓爬上泡泡框動畫 */
      html[data-theme="cat-daily"] .cat-daily-pet.state-climb .cat-pose-climb {
        display: block;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-climb .cat-climb-leg-l {
        transform-origin: 18px 34px;
        animation: catDailyClimbKickA 0.16s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-climb .cat-climb-leg-r {
        transform-origin: 30px 34px;
        animation: catDailyClimbKickB 0.16s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-climb .cat-climb-tail {
        transform-origin: 35px 28px;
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
        transform-origin: 24px 20px;
        animation: catDailyGroomHead 0.72s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-groom-paw .cat-groom-paw {
        transform-origin: 28px 27px;
        animation: catDailyGroomPaw 0.72s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-groom-paw .cat-groom-tongue {
        transform-origin: 26.2px 19.2px;
        animation: catDailyTongueLick 0.72s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-groom-leg .cat-groom-tongue {
        transform-origin: 24.2px 26.6px;
        animation: catDailyTongueLick 0.72s ease-in-out infinite;
      }

      /* 正面翹腳彎腰舔鼠蹊部 */
      html[data-theme="cat-daily"] .cat-daily-pet.state-groom-leg .cat-pose-groom-leg {
        display: block;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-groom-leg .cat-cello-head {
        transform-origin: 24px 26px;
        animation: catDailyCelloHead 0.78s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-groom-leg .cat-cello-leg {
        transform-origin: 31px 30px;
        animation: catDailyCelloLeg 1.56s ease-in-out infinite;
      }

      /* 站起來抓泡泡框磨指甲 */
      html[data-theme="cat-daily"] .cat-daily-pet.state-scratch .cat-pose-scratch {
        display: block;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-scratch .cat-scratch-body {
        transform-origin: 21px 35px;
        animation: catDailyScratchBody 0.24s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-scratch .cat-scratch-paw-a {
        transform-origin: 28px 20px;
        animation: catDailyScratchPawA 0.22s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-scratch .cat-scratch-paw-b {
        transform-origin: 28px 23px;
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
        transform-origin: 24px 36px;
        animation: catDailyArchShiver 2.4s ease-in-out infinite;
      }

      /* 側面翹屁股壓前胸伸展 */
      html[data-theme="cat-daily"] .cat-daily-pet.state-stretch .cat-pose-stretch {
        display: block;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-stretch .cat-stretch-wrap {
        transform-origin: 15px 36px;
        animation: catDailyStretchPose 3.6s ease-in-out infinite;
      }

      @keyframes catDailyClimbKickA {
        0%, 100% { transform: translateY(-3.5px) rotate(-14deg); }
        50% { transform: translateY(3.5px) rotate(14deg); }
      }

      @keyframes catDailyClimbKickB {
        0%, 100% { transform: translateY(3.5px) rotate(14deg); }
        50% { transform: translateY(-3.5px) rotate(-14deg); }
      }

      @keyframes catDailyClimbTail {
        0%, 100% { transform: rotate(-18deg); }
        50% { transform: rotate(22deg); }
      }

      @keyframes catDailySweatPop {
        0% { transform: translateY(0px) scale(0.75); opacity: 0; }
        35% { transform: translateY(-3px) scale(1.05); opacity: 1; }
        100% { transform: translateY(-6px) scale(0.85); opacity: 0; }
      }

      @keyframes catDailyGroomHead {
        0%, 100% { transform: rotate(4deg) translateY(0px); }
        50% { transform: rotate(12deg) translateY(1.8px); }
      }

      @keyframes catDailyGroomPaw {
        0%, 100% { transform: rotate(0deg) translateY(0px); }
        50% { transform: rotate(-16deg) translateY(-2.4px); }
      }

      @keyframes catDailyTongueLick {
        0%, 20%, 100% { transform: scaleY(0.25); opacity: 0; }
        50%, 75% { transform: scaleY(1.08); opacity: 1; }
      }

      @keyframes catDailyCelloHead {
        0%, 100% { transform: translateY(0px) rotate(-4deg); }
        50% { transform: translateY(2.6px) rotate(6deg); }
      }

      @keyframes catDailyCelloLeg {
        0%, 100% { transform: rotate(0deg); }
        50% { transform: rotate(4deg); }
      }

      @keyframes catDailyScratchBody {
        0%, 100% { transform: translateY(0px) rotate(0deg); }
        50% { transform: translateY(-1.2px) rotate(1.8deg); }
      }

      @keyframes catDailyScratchPawA {
        0%, 100% { transform: translateY(-4.5px) rotate(-18deg); }
        50% { transform: translateY(4.5px) rotate(18deg); }
      }

      @keyframes catDailyScratchPawB {
        0%, 100% { transform: translateY(4.5px) rotate(18deg); }
        50% { transform: translateY(-4.5px) rotate(-18deg); }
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
        25%, 72% { transform: scale(1.07, 0.94) translateX(1.5px); }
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

      /* 被戳嚇一跳 / 開心蓋章跳 */
      html[data-theme="cat-daily"] .cat-daily-pet.state-startled .cat-body-group {
        transform-origin: 24px 36px;
        animation: catDailyStartlePop 0.34s ease-out;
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
        top: -10px;
        transform: translateX(-50%);
        font-size: 14px;
        font-weight: 800;
        line-height: 1;
        padding: 3px 7px;
        border-radius: 999px;
        background: rgba(255, 253, 248, 0.94);
        border: 1.8px solid #332C2A;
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
      html[data-theme="cat-daily"] .cat-daily-pet.state-happy .cat-daily-bubble.is-heart {
        opacity: 1;
        animation: catDailyPopBubble 0.65s ease-out forwards;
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
        0% { transform: scale(1.14, 0.82); }
        55% { transform: scale(0.96, 1.05); }
        100% { transform: scale(1, 1); }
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
    const isFat = breed === "orange";
    let bodyFill = "#F49D52";
    let headFill = "#F49D52";
    let bellyFill = "#FFF7EC";
    let pawFill = "#FFF7EC";
    let tailFill = "#F49D52";
    let earInner = "#F8B6B0";
    let stripeColor = "#D16E24";
    let markingsActive = "";
    let headMarkings = "";
    let markings34Body = "";
    let markings34Head = "";
    let markingsFrontHead = "";
    let markingsFrontBody = "";
    let markingsCrouch = "";
    let markingsJump = "";
    let markingsSleep = "";
    let markingsArch = "";
    let markingsStretch = "";
    let sleepMainFill = "#F49D52";
    let sleepBellyFill = "#FFF7EC";

    if (breed === "orange") {
      bodyFill = "#F49D52";
      headFill = "#F6A65B";
      bellyFill = "#FFF8EE";
      pawFill = "#FFF8EE";
      tailFill = "#F49D52";
      sleepMainFill = "#F49D52";
      sleepBellyFill = "#FFF8EE";
      stripeColor = "#D16E24";
      markingsActive = `
        <path d="M14.5 18 Q17 21.8 14.8 25.4 M19.5 16.8 Q22 21.2 19.8 25.4 M24.5 18 Q26.8 21.8 24.8 25.4" stroke="#D16E24" stroke-width="2.1" stroke-linecap="round" fill="none"/>
        <path d="M6.5 23 L9 24.5 M5.2 19 L8.2 20" stroke="#D16E24" stroke-width="1.8" stroke-linecap="round"/>
      `;
      headMarkings = `
        <path d="M31.5 11.2 L32.2 14.3 M34.5 10.8 L34.5 14.4 M37.5 11.2 L36.8 14.3" stroke="#D16E24" stroke-width="1.6" stroke-linecap="round"/>
        <ellipse cx="34.5" cy="21.2" rx="6.2" ry="3.8" fill="#FFF8EE"/>
      `;
      markings34Body = `
        <path d="M15.5 20 Q17.6 23.6 15.8 27 M20.5 19.2 Q22.4 23.2 20.6 26.8" stroke="#D16E24" stroke-width="2" stroke-linecap="round" fill="none"/>
      `;
      markings34Head = `
        <path d="M26.8 11.2 L27.5 14.2 M29.8 10.8 L29.8 14.3 M32.8 11.2 L32.1 14.2" stroke="#D16E24" stroke-width="1.6" stroke-linecap="round"/>
        <ellipse cx="29.8" cy="21.1" rx="6" ry="3.7" fill="#FFF8EE"/>
      `;
      markingsFrontHead = `
        <path d="M21 10.8 L21.7 13.8 M24 10.4 L24 14 M27 10.8 L26.3 13.8" stroke="#D16E24" stroke-width="1.6" stroke-linecap="round"/>
        <ellipse cx="24" cy="20.9" rx="6.2" ry="3.7" fill="#FFF8EE"/>
      `;
      markingsFrontBody = `
        <path d="M14.2 24.4 L17.6 25.8 M33.8 24.4 L30.4 25.8 M13.8 28.2 L17.2 28.8 M34.2 28.2 L30.8 28.8" stroke="#D16E24" stroke-width="1.8" stroke-linecap="round"/>
      `;
      markingsCrouch = `
        <path d="M14.2 22.8 Q16.6 26 14.8 29 M19.2 22 Q21.6 25.6 19.8 29 M24 22.8 Q26 26 24.4 28.8" stroke="#D16E24" stroke-width="2" stroke-linecap="round" fill="none"/>
        <path d="M32.4 14.2 L33 17 M35.2 13.8 L35.2 17.1 M38 14.2 L37.4 17" stroke="#D16E24" stroke-width="1.5" stroke-linecap="round"/>
        <ellipse cx="35.2" cy="23.8" rx="5.8" ry="3.3" fill="#FFF8EE"/>
      `;
      markingsJump = `
        <path d="M14.5 17.8 Q17 21 15.2 24.2 M19.5 17 Q22 20.6 20 24.2 M24.2 17.6 Q26.4 21 24.8 24" stroke="#D16E24" stroke-width="2" stroke-linecap="round" fill="none"/>
        <path d="M32.2 9.4 L32.8 12.2 M35 9.1 L35 12.4 M37.8 9.4 L37.2 12.2" stroke="#D16E24" stroke-width="1.5" stroke-linecap="round"/>
        <ellipse cx="35" cy="18.6" rx="5.8" ry="3.3" fill="#FFF8EE"/>
      `;
      markingsSleep = `
        <path d="M14.8 21.8 Q18.2 25 16 28.4 M20.5 20.8 Q24 24.2 21.8 28 M26 21.8 Q29 25 27.2 28.2" stroke="#D16E24" stroke-width="2" stroke-linecap="round" fill="none"/>
        <path d="M31 20.5 L31.6 23 M33.5 20.2 L33.5 23.2 M36 20.6 L35.4 23" stroke="#D16E24" stroke-width="1.4" stroke-linecap="round"/>
      `;
      markingsArch = `
        <path d="M17.5 15 Q19.5 18.5 17.8 21.8 M22 13.8 Q24 17.5 22.4 21.2 M26.5 15 Q28.2 18.5 26.8 21.6" stroke="#D16E24" stroke-width="1.9" stroke-linecap="round" fill="none"/>
      `;
      markingsStretch = `
        <path d="M15.5 19.2 Q18 22 16.5 25 M20.5 22 Q23 25 21.5 28 M25.2 25.2 Q27.2 27.8 25.8 30.2" stroke="#D16E24" stroke-width="1.9" stroke-linecap="round" fill="none"/>
      `;
    } else if (breed === "tuxedo") {
      bodyFill = "#2F2A29";
      headFill = "#2F2A29";
      bellyFill = "#FFFFFF";
      pawFill = "#FFFFFF";
      tailFill = "#2F2A29";
      earInner = "#F4B4B0";
      sleepMainFill = "#2F2A29";
      sleepBellyFill = "#FFFFFF";
      stripeColor = "#FFFFFF";
      markingsActive = `
        <path d="M26 25 C28 29 31 30 33 27 L31 23 Z" fill="#FFFFFF"/>
        <circle cx="5.2" cy="17.5" r="2.2" fill="#FFFFFF"/>
      `;
      headMarkings = `
        <path d="M34.5 14.8 L28.2 22.8 C31.5 25.2 38.2 25.2 41 22.4 L34.5 14.8 Z" fill="#FFFFFF"/>
        <ellipse cx="34.5" cy="21.5" rx="5.5" ry="3.4" fill="#FFFFFF"/>
      `;
      markings34Body = `
        <path d="M23.5 24.5 C25 29 28.5 30 30.5 27 L29 23.5 Z" fill="#FFFFFF"/>
      `;
      markings34Head = `
        <path d="M30 14.6 L23.8 22.8 C27.2 25.1 33.4 25.1 36.2 22.5 L30 14.6 Z" fill="#FFFFFF"/>
        <ellipse cx="30" cy="21.4" rx="5.2" ry="3.3" fill="#FFFFFF"/>
      `;
      markingsFrontHead = `
        <path d="M24 14.2 L17.4 22.6 C20.8 25.2 27.2 25.2 30.6 22.6 L24 14.2 Z" fill="#FFFFFF"/>
        <ellipse cx="24" cy="21.3" rx="5.6" ry="3.3" fill="#FFFFFF"/>
      `;
      markingsFrontBody = `
        <ellipse cx="24" cy="27.8" rx="4.6" ry="4.6" fill="#FFFFFF"/>
      `;
      markingsCrouch = `
        <path d="M26.5 27.2 C28.5 30.6 31.5 31.5 33.5 29 L31.5 25.8 Z" fill="#FFFFFF"/>
        <path d="M35.2 17.6 L29.2 25.2 C32.2 27.4 38.5 27.2 41.2 24.8 L35.2 17.6 Z" fill="#FFFFFF"/>
      `;
      markingsJump = `
        <path d="M26 23 C28 26.5 31 27.5 33 25 L31 21.5 Z" fill="#FFFFFF"/>
        <path d="M35 12.6 L29 20.2 C32 22.4 38.2 22.2 41 19.8 L35 12.6 Z" fill="#FFFFFF"/>
      `;
      markingsSleep = `
        <path d="M33.5 24 L29 29.8 C32 31.4 36.2 31.2 38.4 29.2 Z" fill="#FFFFFF"/>
        <ellipse cx="13.5" cy="32.5" rx="3.5" ry="2.2" fill="#FFFFFF"/>
      `;
      markingsArch = `
        <path d="M27.5 22 C29.5 25 32 25.5 33 23.5 L31 20 Z" fill="#FFFFFF"/>
      `;
      markingsStretch = `
        <ellipse cx="26.5" cy="32.5" rx="4.5" ry="2.2" fill="#FFFFFF"/>
      `;
    } else {
      bodyFill = "#C6CBD2";
      headFill = "#CFD4DB";
      bellyFill = "#F7F8FA";
      pawFill = "#F7F8FA";
      tailFill = "#C6CBD2";
      earInner = "#F2B8B5";
      sleepMainFill = "#C6CBD2";
      sleepBellyFill = "#F7F8FA";
      stripeColor = "#474C54";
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
      markings34Body = `
        <path d="M16.5 24.2 C18.2 21.8 22 22 22.8 25 C23.2 27.2 19.8 28 19 26.2" stroke="#474C54" stroke-width="1.7" stroke-linecap="round" fill="none"/>
      `;
      markings34Head = `
        <path d="M26.5 11.4 L27.6 14.2 L29.8 12.1 L32 14.2 L33.1 11.4" stroke="#474C54" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <ellipse cx="29.8" cy="21.3" rx="5.6" ry="3.4" fill="#F7F8FA"/>
      `;
      markingsFrontHead = `
        <path d="M20.6 11 L21.8 14 L24 11.8 L26.2 14 L27.4 11" stroke="#474C54" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <path d="M15.8 18.2 L18.4 18.6 M29.6 18.6 L32.2 18.2" stroke="#474C54" stroke-width="1.3" stroke-linecap="round"/>
        <ellipse cx="24" cy="21.2" rx="5.8" ry="3.4" fill="#F7F8FA"/>
      `;
      markingsFrontBody = `
        <path d="M18.6 25.6 Q24 28.4 29.4 25.6" stroke="#474C54" stroke-width="1.5" stroke-linecap="round" fill="none"/>
      `;
      markingsCrouch = `
        <path d="M15.5 27.5 C17.5 25 22 25 23 28 C23.6 30.2 20 31 19 29" stroke="#474C54" stroke-width="1.7" stroke-linecap="round" fill="none"/>
        <path d="M31.8 14.4 L33 17 L35.2 15 L37.4 17 L38.6 14.4" stroke="#474C54" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <ellipse cx="35.2" cy="24" rx="5.6" ry="3.2" fill="#F7F8FA"/>
      `;
      markingsJump = `
        <path d="M15.5 22.5 C17.5 20 22 20 23 23 C23.6 25.2 20 26 19 24" stroke="#474C54" stroke-width="1.7" stroke-linecap="round" fill="none"/>
        <path d="M31.8 9.6 L33 12.2 L35 10.2 L37.2 12.2 L38.4 9.6" stroke="#474C54" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <ellipse cx="35" cy="18.8" rx="5.6" ry="3.2" fill="#F7F8FA"/>
      `;
      markingsSleep = `
        <path d="M16 26.5 C18 23.2 23.5 23.2 24.5 26.5 C25 28.8 21.5 29.8 20 28" stroke="#474C54" stroke-width="1.8" stroke-linecap="round" fill="none"/>
        <path d="M30.8 21 L32 23.2 L33.6 21.6 L35.2 23.2 L36.4 21" stroke="#474C54" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      `;
      markingsArch = `
        <path d="M18 18 C20 15.5 24.5 16 25 19 C25.2 21.2 21.8 21.8 20.8 20" stroke="#474C54" stroke-width="1.7" stroke-linecap="round" fill="none"/>
      `;
      markingsStretch = `
        <path d="M16.5 22.2 C18.5 20 22.5 21 23 24 C23.4 26 20 26.8 19.2 25" stroke="#474C54" stroke-width="1.7" stroke-linecap="round" fill="none"/>
      `;
    }

    const eyeColor = breed === "tuxedo" ? "#F5B841" : "#2B2422";
    const pupilColor = "#2B2422";
    const activeBodyRx = isFat ? 14.2 : 11.5;
    const activeBodyRy = isFat ? 10.6 : 7.6;
    const activeBodyCx = isFat ? 21.6 : 22.5;
    const activeBodyCy = isFat ? 25.8 : 26.5;
    const activeBellyRx = isFat ? 10.6 : 6.8;
    const activeBellyRy = isFat ? 5.2 : 3.4;
    const activeBellyCy = isFat ? 31.4 : 29.8;
    const activeLegY = isFat ? 31.2 : 29;
    const activeLegH = isFat ? 6.5 : 8.2;

    return `
      <svg class="cat-daily-svg" viewBox="0 0 48 40" aria-hidden="true">
        <!-- 1. 側面活動姿態（站/走/快跑/嚇一跳/開心/落地；橘貓特別圓胖） -->
        <g class="cat-pose-active">
          <g class="cat-body-group">
            <g class="cat-tail-group">
              <path d="M11 27 C6 26 4 21 5.5 17.5 C6.5 15.4 9 16 8.6 18.4 C8 21 9.5 23.2 12 24.2"
                    fill="${tailFill}" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
              ${breed === "tuxedo" ? `<circle cx="6.2" cy="17.2" r="2.1" fill="#FFFFFF" stroke="${ink}" stroke-width="1.2"/>` : ""}
            </g>

            <g class="cat-leg-b">
              <rect x="13.5" y="${activeLegY}" width="5.2" height="${activeLegH}" rx="2.6" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
              <rect x="28.5" y="${activeLegY}" width="5.2" height="${activeLegH}" rx="2.6" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
            </g>
            <g class="cat-leg-a">
              <rect x="17" y="${activeLegY + 0.4}" width="5.2" height="${activeLegH}" rx="2.6" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
              <rect x="25" y="${activeLegY + 0.4}" width="5.2" height="${activeLegH}" rx="2.6" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
            </g>

            <ellipse cx="${activeBodyCx}" cy="${activeBodyCy}" rx="${activeBodyRx}" ry="${activeBodyRy}" fill="${bodyFill}" stroke="${ink}" stroke-width="1.8"/>
            <ellipse cx="${activeBodyCx + 1}" cy="${activeBellyCy}" rx="${activeBellyRx}" ry="${activeBellyRy}" fill="${bellyFill}"/>
            ${markingsActive}

            <path d="M27.4 13.5 L26.2 6.8 L32.2 10.6 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
            <path d="M28 12.2 L27.4 8.6 L30.7 10.8 Z" fill="${earInner}"/>
            <path d="M41.2 13.5 L42.4 6.8 L36.4 10.6 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
            <path d="M40.6 12.2 L41.2 8.6 L37.9 10.8 Z" fill="${earInner}"/>

            <ellipse cx="34.5" cy="17.8" rx="9.6" ry="8.2" fill="${headFill}" stroke="${ink}" stroke-width="1.8"/>
            ${headMarkings}

            <ellipse cx="28.4" cy="20.4" rx="1.6" ry="0.9" fill="#F7A7A2" opacity="0.65"/>
            <ellipse cx="40.6" cy="20.4" rx="1.6" ry="0.9" fill="#F7A7A2" opacity="0.65"/>
            <path d="M23.5 19.2 L27 19.8 M23.8 21.4 L27.2 21.1 M42 19.8 L45.5 19.2 M41.8 21.1 L45.2 21.4"
                  stroke="${ink}" stroke-width="1.15" stroke-linecap="round"/>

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

            <g class="cat-face-startled">
              <circle cx="31.2" cy="17.4" r="2.3" fill="#FFFFFF" stroke="${ink}" stroke-width="1.2"/>
              <circle cx="31.4" cy="17.4" r="1.05" fill="${ink}"/>
              <circle cx="38" cy="17.4" r="2.3" fill="#FFFFFF" stroke="${ink}" stroke-width="1.2"/>
              <circle cx="37.8" cy="17.4" r="1.05" fill="${ink}"/>
              <ellipse cx="34.6" cy="21.4" rx="1.4" ry="1.6" fill="#F28C88" stroke="${ink}" stroke-width="1.1"/>
            </g>

            <g class="cat-face-happy">
              <path d="M29.4 18 Q31.2 15.8 33 18" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>
              <path d="M36.2 18 Q38 15.8 39.8 18" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>
              <polygon points="33.7,19.4 35.5,19.4 34.6,20.5" fill="#F28C88"/>
              <path d="M32.4 21.1 Q34.6 23.2 36.8 21.1" fill="none" stroke="${ink}" stroke-width="1.35" stroke-linecap="round"/>
            </g>
          </g>
        </g>

        <!-- 2. 轉身過渡幀 A/C：3/4 側面 -->
        <g class="cat-pose-turn-34">
          <path d="M14.5 27 C10.2 25.5 9.2 21 11 18.2 C12 16.5 14 17.2 13.5 19.2 C13 21.2 14 23.2 16 24.4"
                fill="${tailFill}" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          ${breed === "tuxedo" ? `<circle cx="11.4" cy="17.8" r="1.9" fill="#FFFFFF" stroke="${ink}" stroke-width="1.1"/>` : ""}
          <rect x="16" y="${isFat ? 31 : 29.4}" width="4.8" height="${isFat ? 6.6 : 8}" rx="2.4" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
          <rect x="27" y="${isFat ? 31 : 29.4}" width="4.8" height="${isFat ? 6.6 : 8}" rx="2.4" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
          <rect x="20.6" y="${isFat ? 31.4 : 29.8}" width="4.8" height="${isFat ? 6.4 : 8}" rx="2.4" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
          <ellipse cx="${isFat ? 22.8 : 23.2}" cy="${isFat ? 26.2 : 26.8}" rx="${isFat ? 12.4 : 9.4}" ry="${isFat ? 9.8 : 7.4}" fill="${bodyFill}" stroke="${ink}" stroke-width="1.8"/>
          <ellipse cx="24" cy="${isFat ? 31 : 30}" rx="${isFat ? 8.8 : 5.8}" ry="${isFat ? 4.6 : 3.3}" fill="${bellyFill}"/>
          ${markings34Body}

          <path d="M22.8 13.4 L21.7 6.8 L27.6 10.6 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
          <path d="M23.4 12.1 L22.9 8.6 L26.1 10.8 Z" fill="${earInner}"/>
          <path d="M36.4 13.4 L37.5 6.8 L31.6 10.6 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
          <path d="M35.8 12.1 L36.3 8.6 L33.1 10.8 Z" fill="${earInner}"/>

          <ellipse cx="29.6" cy="17.6" rx="9.5" ry="8.1" fill="${headFill}" stroke="${ink}" stroke-width="1.8"/>
          ${markings34Head}

          <ellipse cx="23.6" cy="20.2" rx="1.5" ry="0.9" fill="#F7A7A2" opacity="0.65"/>
          <ellipse cx="35.6" cy="20.2" rx="1.5" ry="0.9" fill="#F7A7A2" opacity="0.65"/>
          <path d="M18.6 19.1 L22 19.6 M18.9 21.2 L22.2 21 M37 19.6 L40.3 19.1 M36.8 21 L40.1 21.2"
                stroke="${ink}" stroke-width="1.15" stroke-linecap="round"/>

          <circle cx="26.4" cy="17.5" r="1.85" fill="${eyeColor}"/>
          ${breed === "tuxedo" ? `<circle cx="26.4" cy="17.5" r="1.05" fill="${pupilColor}"/>` : ""}
          <circle cx="25.9" cy="16.8" r="0.6" fill="#FFFFFF"/>
          <circle cx="33.1" cy="17.5" r="1.85" fill="${eyeColor}"/>
          ${breed === "tuxedo" ? `<circle cx="33.1" cy="17.5" r="1.05" fill="${pupilColor}"/>` : ""}
          <circle cx="32.6" cy="16.8" r="0.6" fill="#FFFFFF"/>
          <polygon points="29.0,19.3 30.8,19.3 29.9,20.4" fill="#F28C88"/>
          <path d="M28.1 21.2 Q29.0 22.2 29.9 21.1 Q30.8 22.2 31.7 21.2" fill="none" stroke="${ink}" stroke-width="1.25" stroke-linecap="round"/>
        </g>

        <!-- 3. 轉身過渡幀 B：正面朝前 -->
        <g class="cat-pose-turn-front">
          <path d="M29.8 27.2 C34.5 25.4 36.2 21 34.6 18 C33.8 16.4 31.6 17.2 32.1 19.2 C32.6 21.2 31.4 23.4 29 24.8"
                fill="${tailFill}" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          ${breed === "tuxedo" ? `<circle cx="34.2" cy="17.8" r="1.9" fill="#FFFFFF" stroke="${ink}" stroke-width="1.1"/>` : ""}
          <ellipse cx="24" cy="${isFat ? 27 : 27.2}" rx="${isFat ? 12.2 : 8.2}" ry="${isFat ? 9.4 : 7.2}" fill="${bodyFill}" stroke="${ink}" stroke-width="1.8"/>
          <ellipse cx="24" cy="${isFat ? 29.6 : 28.8}" rx="${isFat ? 8.2 : 5.2}" ry="${isFat ? 6 : 4.6}" fill="${bellyFill}"/>
          ${markingsFrontBody}
          <rect x="${isFat ? 16.4 : 18.2}" y="${isFat ? 31.2 : 29.8}" width="4.8" height="${isFat ? 6.4 : 7.8}" rx="2.4" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
          <rect x="${isFat ? 26.8 : 25.0}" y="${isFat ? 31.2 : 29.8}" width="4.8" height="${isFat ? 6.4 : 7.8}" rx="2.4" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>

          <path d="M16.8 13.2 L15.4 6.6 L21.6 10.4 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
          <path d="M17.5 11.9 L16.8 8.4 L20.2 10.6 Z" fill="${earInner}"/>
          <path d="M31.2 13.2 L32.6 6.6 L26.4 10.4 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
          <path d="M30.5 11.9 L31.2 8.4 L27.8 10.6 Z" fill="${earInner}"/>

          <ellipse cx="24" cy="17.4" rx="9.8" ry="8.2" fill="${headFill}" stroke="${ink}" stroke-width="1.8"/>
          ${markingsFrontHead}

          <ellipse cx="17.8" cy="20.1" rx="1.6" ry="0.9" fill="#F7A7A2" opacity="0.65"/>
          <ellipse cx="30.2" cy="20.1" rx="1.6" ry="0.9" fill="#F7A7A2" opacity="0.65"/>
          <path d="M12.6 18.8 L16.2 19.4 M12.8 21.1 L16.4 20.8 M31.8 19.4 L35.4 18.8 M31.6 20.8 L35.2 21.1"
                stroke="${ink}" stroke-width="1.15" stroke-linecap="round"/>

          <circle cx="20.8" cy="17.4" r="1.85" fill="${eyeColor}"/>
          ${breed === "tuxedo" ? `<circle cx="21.2" cy="17.4" r="1.05" fill="${pupilColor}"/>` : ""}
          <circle cx="20.4" cy="16.7" r="0.6" fill="#FFFFFF"/>
          <circle cx="27.8" cy="17.4" r="1.85" fill="${eyeColor}"/>
          ${breed === "tuxedo" ? `<circle cx="28.2" cy="17.4" r="1.05" fill="${pupilColor}"/>` : ""}
          <circle cx="27.4" cy="16.7" r="0.6" fill="#FFFFFF"/>
          <polygon points="23.2,19.2 25.0,19.2 24.1,20.3" fill="#F28C88"/>
          <path d="M22.2 21.1 Q23.2 22.1 24.1 21 Q25.0 22.1 26.0 21.1" fill="none" stroke="${ink}" stroke-width="1.25" stroke-linecap="round"/>
        </g>

        <!-- 4. 起跳蓄力蹲姿 -->
        <g class="cat-pose-crouch">
          <path d="M11 30.2 C6 30.8 4.2 27.6 5.6 24.6 C6.5 22.8 8.8 23.4 8.4 25.4 C8 27.4 9.6 28.4 12.2 28.6"
                fill="${tailFill}" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          ${breed === "tuxedo" ? `<circle cx="6.2" cy="24.4" r="2" fill="#FFFFFF" stroke="${ink}" stroke-width="1.2"/>` : ""}
          <ellipse cx="14.6" cy="33.8" rx="4.6" ry="3.5" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
          <rect x="27.2" y="32.6" width="5.4" height="5" rx="2.5" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
          <ellipse cx="${isFat ? 21.8 : 22.5}" cy="${isFat ? 28.4 : 29.4}" rx="${isFat ? 14.6 : 12.2}" ry="${isFat ? 9.1 : 6.4}" fill="${bodyFill}" stroke="${ink}" stroke-width="1.8"/>
          <ellipse cx="${isFat ? 23 : 23.8}" cy="${isFat ? 33.4 : 32.2}" rx="${isFat ? 10.4 : 7.2}" ry="${isFat ? 3.8 : 2.8}" fill="${bellyFill}"/>

          <path d="M28.2 16.6 L27 10.2 L33 13.8 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
          <path d="M28.8 15.3 L28.2 11.8 L31.5 14 Z" fill="${earInner}"/>
          <path d="M41.8 16.6 L43 10.2 L37 13.8 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
          <path d="M41.2 15.3 L41.8 11.8 L38.5 14 Z" fill="${earInner}"/>

          <ellipse cx="35.2" cy="20.6" rx="9.5" ry="7.8" fill="${headFill}" stroke="${ink}" stroke-width="1.8"/>
          ${markingsCrouch}
          <circle cx="32" cy="20.2" r="2.05" fill="${eyeColor}"/>
          ${breed === "tuxedo" ? `<circle cx="32" cy="20.2" r="1.15" fill="${pupilColor}"/>` : ""}
          <circle cx="31.4" cy="19.4" r="0.65" fill="#FFFFFF"/>
          <circle cx="38.6" cy="20.2" r="2.05" fill="${eyeColor}"/>
          ${breed === "tuxedo" ? `<circle cx="38.6" cy="20.2" r="1.15" fill="${pupilColor}"/>` : ""}
          <circle cx="38" cy="19.4" r="0.65" fill="#FFFFFF"/>
          <polygon points="34.4,22.2 36.2,22.2 35.3,23.3" fill="#F28C88"/>
          <path d="M33.6 24.1 Q34.5 24.9 35.3 24 Q36.1 24.9 37 24.1" fill="none" stroke="${ink}" stroke-width="1.25" stroke-linecap="round"/>
        </g>

        <!-- 5. 騰空跳躍姿態 -->
        <g class="cat-pose-jump">
          <g class="cat-jump-body">
            <path d="M12.5 24.2 C7 25.4 3.5 23.6 4.2 20.6 C4.8 18.4 7.4 18.8 7.2 20.8 C7 22.4 9 23.2 12.8 22.6"
                  fill="${tailFill}" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
            ${breed === "tuxedo" ? `<circle cx="4.8" cy="20.4" r="2" fill="#FFFFFF" stroke="${ink}" stroke-width="1.2"/>` : ""}

            <rect x="8.8" y="27.2" width="9.2" height="4.8" rx="2.4" transform="rotate(-24 13.4 29.6)" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
            <rect x="11.4" y="28.8" width="8.8" height="4.6" rx="2.3" transform="rotate(-16 15.8 31.1)" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
            <rect x="28.8" y="25.2" width="9.2" height="4.8" rx="2.4" transform="rotate(20 33.4 27.6)" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
            <rect x="26.2" y="27.2" width="8.8" height="4.6" rx="2.3" transform="rotate(28 30.6 29.5)" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>

            <ellipse cx="${isFat ? 22 : 22.8}" cy="${isFat ? 24 : 24.4}" rx="${isFat ? 14.2 : 11.8}" ry="${isFat ? 9.4 : 6.6}" fill="${bodyFill}" stroke="${ink}" stroke-width="1.8"/>
            <ellipse cx="${isFat ? 23 : 23.8}" cy="${isFat ? 28.6 : 27.2}" rx="${isFat ? 9.8 : 7}" ry="${isFat ? 4.2 : 2.9}" fill="${bellyFill}"/>

            <path d="M28 11.6 L26.8 5.2 L32.8 8.8 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
            <path d="M28.6 10.3 L28 6.8 L31.3 9 Z" fill="${earInner}"/>
            <path d="M41.6 11.6 L42.8 5.2 L36.8 8.8 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
            <path d="M41 10.3 L41.6 6.8 L38.3 9 Z" fill="${earInner}"/>

            <ellipse cx="35" cy="15.6" rx="9.4" ry="7.8" fill="${headFill}" stroke="${ink}" stroke-width="1.8"/>
            ${markingsJump}

            <circle cx="31.8" cy="15.3" r="1.95" fill="${eyeColor}"/>
            ${breed === "tuxedo" ? `<circle cx="31.8" cy="15.3" r="1.1" fill="${pupilColor}"/>` : ""}
            <circle cx="31.2" cy="14.6" r="0.6" fill="#FFFFFF"/>
            <circle cx="38.4" cy="15.3" r="1.95" fill="${eyeColor}"/>
            ${breed === "tuxedo" ? `<circle cx="38.4" cy="15.3" r="1.1" fill="${pupilColor}"/>` : ""}
            <circle cx="37.8" cy="14.6" r="0.6" fill="#FFFFFF"/>
            <polygon points="34.2,17.2 36,17.2 35.1,18.3" fill="#F28C88"/>
            <path d="M33.4 19.1 Q34.3 20.1 35.1 19 Q36 20.1 36.8 19.1" fill="none" stroke="${ink}" stroke-width="1.25" stroke-linecap="round"/>
          </g>
        </g>

        <!-- 6. 蜷縮睡覺姿態 -->
        <g class="cat-pose-sleep">
          <ellipse cx="23.5" cy="${isFat ? 29.2 : 30.5}" rx="${isFat ? 17.2 : 15}" ry="${isFat ? 10.6 : 8.2}" fill="${sleepMainFill}" stroke="${ink}" stroke-width="1.8"/>
          <ellipse cx="22.5" cy="${isFat ? 34.4 : 34.2}" rx="${isFat ? 12.6 : 10}" ry="${isFat ? 4.8 : 3.6}" fill="${sleepBellyFill}"/>
          ${markingsSleep}
          <path d="M11 33 C14 37.2 23 37.5 27.5 34.8" fill="none" stroke="${ink}" stroke-width="3.4" stroke-linecap="round"/>
          <path d="M11 33 C14 37.2 23 37.5 27.5 34.8" fill="none" stroke="${tailFill}" stroke-width="1.9" stroke-linecap="round"/>
          <path d="M27.8 22.8 L27.2 17.6 L32 20.6 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.6" stroke-linejoin="round"/>
          <path d="M38.8 22.8 L39.6 17.6 L34.8 20.6 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.6" stroke-linejoin="round"/>
          <ellipse cx="33.4" cy="26.8" rx="8.2" ry="6.8" fill="${headFill}" stroke="${ink}" stroke-width="1.7"/>
          ${breed === "tuxedo" ? `<path d="M33.4 24.4 L28.5 30.8 C31.5 32.5 36.2 32.3 38.4 30.6 Z" fill="#FFFFFF"/>` : ""}
          ${breed === "orange" ? `<ellipse cx="33.4" cy="29.6" rx="4.8" ry="2.6" fill="#FFF8EE"/>` : ""}
          ${breed === "shorthair" ? `<ellipse cx="33.4" cy="29.6" rx="4.8" ry="2.6" fill="#F7F8FA"/>` : ""}
          <path d="M29 27.2 Q30.7 28.7 32.3 27.2" fill="none" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>
          <path d="M34.6 27.2 Q36.3 28.7 37.9 27.2" fill="none" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>
          <ellipse cx="28.3" cy="29.2" rx="1.4" ry="0.8" fill="#F7A7A2" opacity="0.65"/>
          <ellipse cx="38.5" cy="29.2" rx="1.4" ry="0.8" fill="#F7A7A2" opacity="0.65"/>
          <polygon points="32.7,28.8 34.3,28.8 33.5,29.8" fill="#F28C88"/>
        </g>

        <!-- 7. 胖橘努力抓著泡泡框上緣、後腳狂踢往上爬 -->
        <g class="cat-pose-climb">
          <g class="cat-climb-tail">
            <path d="M34 31 C39.5 31 42.5 27.5 41.2 24.2 C40.4 22.2 38 22.8 38.4 25 C38.8 27 36.8 28.6 33.8 28.8"
                  fill="${tailFill}" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          </g>
          <!-- 死命上下抓爬的兩隻後腳 -->
          <g class="cat-climb-leg-l">
            <rect x="14.2" y="32.5" width="5.6" height="8.5" rx="2.8" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
            <ellipse cx="17" cy="39.2" rx="2.2" ry="1.3" fill="#F6B0AA"/>
          </g>
          <g class="cat-climb-leg-r">
            <rect x="28.2" y="32.5" width="5.6" height="8.5" rx="2.8" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
            <ellipse cx="31" cy="39.2" rx="2.2" ry="1.3" fill="#F6B0AA"/>
          </g>
          <!-- 掛在框邊圓滾滾的大肚子 -->
          <ellipse cx="24" cy="27.2" rx="${isFat ? 14.2 : 10.6}" ry="${isFat ? 10.8 : 8.8}" fill="${bodyFill}" stroke="${ink}" stroke-width="1.8"/>
          <ellipse cx="24" cy="29.6" rx="${isFat ? 9.8 : 6.8}" ry="${isFat ? 6.8 : 5.2}" fill="${bellyFill}"/>
          ${isFat ? `<path d="M12.2 24.5 L16 25.8 M11.6 28.2 L15.5 29 M35.8 24.5 L32 25.8 M36.4 28.2 L32.5 29" stroke="#D16E24" stroke-width="1.9" stroke-linecap="round"/>` : ""}

          <!-- 頭探出框緣（用力憋氣臉） -->
          <path d="M16.8 10.8 L15.4 4.2 L21.6 8 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
          <path d="M17.5 9.5 L16.8 6 L20.2 8.2 Z" fill="${earInner}"/>
          <path d="M31.2 10.8 L32.6 4.2 L26.4 8 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
          <path d="M30.5 9.5 L31.2 6 L27.8 8.2 Z" fill="${earInner}"/>
          <ellipse cx="24" cy="14.6" rx="9.6" ry="7.8" fill="${headFill}" stroke="${ink}" stroke-width="1.8"/>
          ${isFat ? `<path d="M21 8.4 L21.7 11.2 M24 8 L24 11.4 M27 8.4 L26.3 11.2" stroke="#D16E24" stroke-width="1.5" stroke-linecap="round"/><ellipse cx="24" cy="17.8" rx="5.8" ry="3.2" fill="#FFF8EE"/>` : ""}
          <!-- 緊抓泡泡框上緣的兩隻前掌 -->
          <rect x="11.2" y="10.4" width="6.2" height="5.4" rx="2.7" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
          <path d="M12.8 14.4 L12.8 16 M14.4 14.5 L14.4 16.2 M16 14.4 L16 16" stroke="${ink}" stroke-width="1.1" stroke-linecap="round"/>
          <rect x="30.6" y="10.4" width="6.2" height="5.4" rx="2.7" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
          <path d="M32 14.4 L32 16 M33.6 14.5 L33.6 16.2 M35.2 14.4 L35.2 16" stroke="${ink}" stroke-width="1.1" stroke-linecap="round"/>
          <!-- 用力緊閉 > < 眼與小冷汗 -->
          <path d="M19.2 13.4 L21.8 14.8 L19.2 16.2 M28.8 13.4 L26.2 14.8 L28.8 16.2" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
          <ellipse cx="24" cy="17.6" rx="1.7" ry="1.2" fill="#F28C88" stroke="${ink}" stroke-width="1.1"/>
          <g class="cat-climb-sweat">
            <path d="M8.5 7.5 Q10.6 10.5 8.5 11.8 Q6.4 10.5 8.5 7.5 Z" fill="#6EC6FF" stroke="#2D7BB6" stroke-width="1"/>
            <path d="M39.5 6.8 Q41.4 9.6 39.5 10.8 Q37.6 9.6 39.5 6.8 Z" fill="#6EC6FF" stroke="#2D7BB6" stroke-width="1"/>
          </g>
        </g>

        <!-- 8. 正面坐姿：舉起前掌舔毛梳洗 -->
        <g class="cat-pose-groom-paw">
          <path d="M30.5 34.4 C37.2 35.4 42.2 32.5 41.2 28.4 C40.5 26 37.8 26.8 38.2 29 C38.5 31 35.8 32.4 31 32.4"
                fill="${tailFill}" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          ${breed === "tuxedo" ? `<circle cx="40.6" cy="27.8" r="1.9" fill="#FFFFFF" stroke="${ink}" stroke-width="1.1"/>` : ""}

          <ellipse cx="24" cy="${isFat ? 28.6 : 29}" rx="${isFat ? 13 : 9.4}" ry="${isFat ? 9.4 : 8}" fill="${bodyFill}" stroke="${ink}" stroke-width="1.8"/>
          <ellipse cx="24" cy="${isFat ? 30.8 : 30.4}" rx="${isFat ? 8.6 : 5.8}" ry="${isFat ? 6 : 5}" fill="${bellyFill}"/>
          ${markingsFrontBody}
          <ellipse cx="${isFat ? 14 : 15.8}" cy="35.6" rx="3.4" ry="2.2" fill="${pawFill}" stroke="${ink}" stroke-width="1.6"/>
          <ellipse cx="${isFat ? 34 : 32.2}" cy="35.6" rx="3.4" ry="2.2" fill="${pawFill}" stroke="${ink}" stroke-width="1.6"/>
          <rect x="16.8" y="30.6" width="4.8" height="7" rx="2.4" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>

          <g class="cat-groom-head">
            <path d="M16.8 12.8 L15.4 6.2 L21.6 10 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
            <path d="M17.5 11.5 L16.8 8 L20.2 10.2 Z" fill="${earInner}"/>
            <path d="M31.2 12.8 L32.6 6.2 L26.4 10 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
            <path d="M30.5 11.5 L31.2 8 L27.8 10.2 Z" fill="${earInner}"/>
            <ellipse cx="24" cy="17" rx="9.6" ry="8" fill="${headFill}" stroke="${ink}" stroke-width="1.8"/>
            ${markingsFrontHead}
            <path d="M18.8 16.8 Q20.6 18.2 22.2 16.8" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>
            <path d="M25.8 16.8 Q27.4 18.2 29.2 16.8" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>
            <ellipse cx="17.8" cy="19.6" rx="1.5" ry="0.9" fill="#F7A7A2" opacity="0.65"/>
            <ellipse cx="30.2" cy="19.6" rx="1.5" ry="0.9" fill="#F7A7A2" opacity="0.65"/>
            <polygon points="23.2,18.7 25.0,18.7 24.1,19.7" fill="#F28C88"/>
            <!-- 伸出粉紅小舌頭舔毛 -->
            <ellipse class="cat-groom-tongue" cx="26.2" cy="21.4" rx="1.8" ry="2.2" fill="#F78E9B" stroke="${ink}" stroke-width="1"/>
          </g>

          <!-- 抬起舔洗中的前掌 -->
          <g class="cat-groom-paw">
            <rect x="26.2" y="20.4" width="5.4" height="8.6" rx="2.7" transform="rotate(-24 28.9 24.7)" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
            <circle cx="27.2" cy="21.4" r="1.2" fill="#F6B0AA"/>
          </g>
        </g>

        <!-- 9. 正面坐姿：一隻後腳高高翹起、彎腰低頭舔鼠蹊部 -->
        <g class="cat-pose-groom-leg">
          <path d="M12.5 34 C6.2 34.2 3.2 31 4.8 27.6 C5.8 25.6 8.2 26.4 7.6 28.5 C7.1 30.4 9.5 31.8 13.5 32"
                fill="${tailFill}" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          ${breed === "tuxedo" ? `<circle cx="5.4" cy="27.4" r="1.8" fill="#FFFFFF" stroke="${ink}" stroke-width="1.1"/>` : ""}

          <!-- 高高翹起的後腿（經典拉大提琴姿） -->
          <g class="cat-cello-leg">
            <path d="M29.5 31.5 C34.5 26 37.8 18.2 39.2 10.6 C39.7 7.8 43.2 8.4 42.6 11.4 C41.2 19.6 38.4 28.6 33.4 34.4 Z"
                  fill="${bodyFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
            <ellipse cx="41.1" cy="9.6" rx="2.9" ry="2.6" fill="${pawFill}" stroke="${ink}" stroke-width="1.6"/>
            <circle cx="41.2" cy="9.7" r="1.1" fill="#F6B0AA"/>
          </g>

          <!-- 圓滾滾坐姿下身與肚皮 -->
          <ellipse cx="22.5" cy="${isFat ? 29.6 : 30.4}" rx="${isFat ? 13.2 : 10}" ry="${isFat ? 8.6 : 7.2}" fill="${bodyFill}" stroke="${ink}" stroke-width="1.8"/>
          <ellipse cx="23.2" cy="${isFat ? 31.4 : 31.6}" rx="${isFat ? 8.8 : 6.2}" ry="${isFat ? 5.6 : 4.5}" fill="${bellyFill}"/>
          <ellipse cx="13.2" cy="35.6" rx="3.4" ry="2.2" fill="${pawFill}" stroke="${ink}" stroke-width="1.6"/>
          <rect x="14.5" y="30.8" width="4.6" height="6.8" rx="2.3" fill="${pawFill}" stroke="${ink}" stroke-width="1.6"/>

          <!-- 彎腰低頭往鼠蹊部舔毛 -->
          <g class="cat-cello-head">
            <path d="M17.2 19.2 L16.2 13.4 L21.8 16.8 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.7" stroke-linejoin="round"/>
            <path d="M17.8 18 L17.3 15 L20.4 17 Z" fill="${earInner}"/>
            <path d="M30.8 19.2 L31.8 13.4 L26.2 16.8 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.7" stroke-linejoin="round"/>
            <path d="M30.2 18 L30.7 15 L27.6 17 Z" fill="${earInner}"/>
            <ellipse cx="24" cy="23.2" rx="9" ry="7.2" fill="${headFill}" stroke="${ink}" stroke-width="1.8"/>
            ${breed === "orange" ? `<path d="M21.2 17 L21.8 19.8 M24 16.6 L24 20 M26.8 17 L26.2 19.8" stroke="#D16E24" stroke-width="1.5" stroke-linecap="round"/><ellipse cx="24" cy="26.4" rx="5.2" ry="2.8" fill="#FFF8EE"/>` : ""}
            ${breed === "tuxedo" ? `<path d="M24 21.4 L18.4 28 C21.5 29.8 26.5 29.8 29.6 28 Z" fill="#FFFFFF"/>` : ""}
            ${breed === "shorthair" ? `<path d="M21 17.2 L22 19.6 L24 17.8 L26 19.6 L27 17.2" stroke="#474C54" stroke-width="1.4" stroke-linecap="round" fill="none"/><ellipse cx="24" cy="26.4" rx="5" ry="2.7" fill="#F7F8FA"/>` : ""}
            <path d="M19.4 23.6 Q21 25 22.6 23.6" fill="none" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>
            <path d="M25.4 23.6 Q27 25 28.6 23.6" fill="none" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>
            <polygon points="23.2,25.4 24.8,25.4 24,26.4" fill="#F28C88"/>
            <ellipse class="cat-groom-tongue" cx="24.2" cy="29" rx="1.8" ry="2.4" fill="#F78E9B" stroke="${ink}" stroke-width="1"/>
          </g>
        </g>

        <!-- 10. 站立起來：前掌上下來回抓泡泡框磨指甲 -->
        <g class="cat-pose-scratch">
          <g class="cat-scratch-body">
            <path d="M14.5 31.6 C8.5 32.6 5.2 29.8 6.4 26.6 C7.2 24.6 9.6 25.2 9 27.4 C8.5 29.2 10.8 30.2 15 29.8"
                  fill="${tailFill}" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
            ${breed === "tuxedo" ? `<circle cx="7" cy="26.4" r="1.9" fill="#FFFFFF" stroke="${ink}" stroke-width="1.1"/>` : ""}

            <rect x="14.6" y="30" width="5.2" height="7.6" rx="2.6" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
            <rect x="20.4" y="30.2" width="5.2" height="7.6" rx="2.6" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>

            <ellipse cx="21" cy="23.4" rx="${isFat ? 11.4 : 8.2}" ry="${isFat ? 10.8 : 10}" fill="${bodyFill}" stroke="${ink}" stroke-width="1.8"/>
            <ellipse cx="${isFat ? 25.8 : 24.6}" cy="24.6" rx="${isFat ? 5.6 : 4.2}" ry="6.8" fill="${bellyFill}"/>
            ${isFat ? `<path d="M13 20 Q16 21.5 14 24 M12.2 24.5 Q15.4 26 13.6 28.5" stroke="#D16E24" stroke-width="1.8" stroke-linecap="round" fill="none"/>` : ""}
            ${breed === "shorthair" ? `<path d="M15 21.5 C17 19.5 20.5 20.5 20.5 23.5 C20.5 26 17.5 26.5 16.5 24.5" stroke="#474C54" stroke-width="1.6" stroke-linecap="round" fill="none"/>` : ""}

            <!-- 快速上下交替磨爪的兩隻前手 -->
            <g class="cat-scratch-paw-b">
              <rect x="27" y="18.2" width="10.5" height="4.6" rx="2.3" fill="${pawFill}" stroke="${ink}" stroke-width="1.6"/>
              <path d="M37.4 19.2 L39.6 18.6 M37.6 20.6 L39.8 20.6 M37.4 22 L39.6 22.4" stroke="${ink}" stroke-width="1.2" stroke-linecap="round"/>
            </g>
            <g class="cat-scratch-paw-a">
              <rect x="27.5" y="22.4" width="10.5" height="4.6" rx="2.3" fill="${pawFill}" stroke="${ink}" stroke-width="1.6"/>
              <path d="M37.8 23.4 L40 22.8 M38 24.8 L40.2 24.8 M37.8 26.2 L40 26.6" stroke="${ink}" stroke-width="1.2" stroke-linecap="round"/>
            </g>

            <!-- 頭部 -->
            <path d="M19.4 7.6 L18.2 1.8 L24 5.2 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.7" stroke-linejoin="round"/>
            <path d="M20 6.6 L19.4 3.4 L22.6 5.4 Z" fill="${earInner}"/>
            <path d="M32 7.6 L33.2 1.8 L27.4 5.2 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.7" stroke-linejoin="round"/>
            <path d="M31.4 6.6 L32 3.4 L28.8 5.4 Z" fill="${earInner}"/>
            <ellipse cx="25.8" cy="11.4" rx="8.8" ry="7.4" fill="${headFill}" stroke="${ink}" stroke-width="1.8"/>
            ${breed === "orange" ? `<path d="M23.2 5.4 L23.8 8.2 M25.8 5.1 L25.8 8.3 M28.4 5.4 L27.8 8.2" stroke="#D16E24" stroke-width="1.4" stroke-linecap="round"/><ellipse cx="26.5" cy="14.4" rx="5.2" ry="3" fill="#FFF8EE"/>` : ""}
            ${breed === "tuxedo" ? `<path d="M26.5 9.2 L21 15.8 C24 17.8 29.4 17.8 31.8 15.6 Z" fill="#FFFFFF"/>` : ""}
            ${breed === "shorthair" ? `<path d="M23 5.6 L24 8.2 L25.8 6.4 L27.6 8.2 L28.6 5.6" stroke="#474C54" stroke-width="1.3" stroke-linecap="round" fill="none"/><ellipse cx="26.5" cy="14.4" rx="5" ry="2.9" fill="#F7F8FA"/>` : ""}
            <circle cx="24.2" cy="11.2" r="1.7" fill="${eyeColor}"/>
            <circle cx="30.2" cy="11.2" r="1.7" fill="${eyeColor}"/>
            <circle cx="23.8" cy="10.6" r="0.55" fill="#FFFFFF"/>
            <circle cx="29.8" cy="10.6" r="0.55" fill="#FFFFFF"/>
            <polygon points="26.6,12.8 28.2,12.8 27.4,13.8" fill="#F28C88"/>
            <path d="M25.8 14.6 Q26.6 15.4 27.4 14.5 Q28.2 15.4 29 14.6" fill="none" stroke="${ink}" stroke-width="1.2" stroke-linecap="round"/>
          </g>
          <!-- 磨爪動態線條 -->
          <g class="cat-scratch-marks" stroke="#E0782D" stroke-width="1.5" stroke-linecap="round">
            <line x1="41.8" y1="15.5" x2="43.8" y2="20"/>
            <line x1="43.2" y1="20.5" x2="41.4" y2="25.5"/>
            <line x1="42" y1="26" x2="44" y2="30"/>
          </g>
        </g>

        <!-- 11. 側面拱背、尾巴垂直豎起、身體顫抖兩下 -->
        <g class="cat-pose-arch">
          <g class="cat-arch-wrap">
            <!-- 垂直豎直的尾巴 -->
            <path d="M12.2 24.5 C10.4 17 10.6 9.8 12.2 4.2 C12.8 2.4 15.2 2.8 14.8 4.8 C13.8 10 13.8 16.5 15.2 23.2"
                  fill="${tailFill}" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
            ${breed === "tuxedo" ? `<circle cx="13.4" cy="3.8" r="2" fill="#FFFFFF" stroke="${ink}" stroke-width="1.1"/>` : ""}

            <!-- 挺直的四肢 -->
            <rect x="11.5" y="25.5" width="4.6" height="12" rx="2.3" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
            <rect x="15.5" y="26.2" width="4.6" height="11.4" rx="2.3" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
            <rect x="27.2" y="26.2" width="4.6" height="11.4" rx="2.3" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
            <rect x="30.6" y="25.5" width="4.6" height="12" rx="2.3" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>

            <!-- 高高拱起的貓背 -->
            <path d="${isFat
              ? "M10.8 27.2 C13 9.5 30 9.5 34.4 26.6 C29.8 33.4 15.4 33.4 10.8 27.2 Z"
              : "M11.6 26.8 C13.8 11 29.2 11 33.4 26.2 C28.5 23.5 17.5 23.5 11.6 26.8 Z"}"
                  fill="${bodyFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
            ${isFat ? `<ellipse cx="22.8" cy="29.4" rx="8.6" ry="3.2" fill="${bellyFill}"/>` : ""}
            ${markingsArch}

            <!-- 微微低縮的頭 -->
            <path d="M29.4 16.4 L28.4 10 L34.2 13.6 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
            <path d="M30 15.2 L29.4 11.8 L32.6 13.8 Z" fill="${earInner}"/>
            <path d="M42.6 16.4 L43.6 10 L37.8 13.6 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
            <path d="M42 15.2 L42.6 11.8 L39.4 13.8 Z" fill="${earInner}"/>
            <ellipse cx="36" cy="20.6" rx="9" ry="7.6" fill="${headFill}" stroke="${ink}" stroke-width="1.8"/>
            ${breed === "orange" ? `<path d="M33.2 14.4 L33.8 17.2 M36 14.1 L36 17.4 M38.8 14.4 L38.2 17.2" stroke="#D16E24" stroke-width="1.5" stroke-linecap="round"/><ellipse cx="36" cy="23.6" rx="5.4" ry="3.2" fill="#FFF8EE"/>` : ""}
            ${breed === "tuxedo" ? `<path d="M36 17.8 L30.2 25.2 C33.2 27.2 39 27.2 41.8 25 Z" fill="#FFFFFF"/>` : ""}
            ${breed === "shorthair" ? `<path d="M33 14.6 L34 17.2 L36 15.4 L38 17.2 L39 14.6" stroke="#474C54" stroke-width="1.4" stroke-linecap="round" fill="none"/><ellipse cx="36" cy="23.6" rx="5.2" ry="3.1" fill="#F7F8FA"/>` : ""}
            <circle cx="33" cy="20.2" r="2" fill="${eyeColor}"/>
            ${breed === "tuxedo" ? `<circle cx="33" cy="20.2" r="1.05" fill="${pupilColor}"/>` : ""}
            <circle cx="32.4" cy="19.5" r="0.6" fill="#FFFFFF"/>
            <circle cx="39.2" cy="20.2" r="2" fill="${eyeColor}"/>
            ${breed === "tuxedo" ? `<circle cx="39.2" cy="20.2" r="1.05" fill="${pupilColor}"/>` : ""}
            <circle cx="38.6" cy="19.5" r="0.6" fill="#FFFFFF"/>
            <polygon points="35.2,22 36.8,22 36,23" fill="#F28C88"/>
            <path d="M34.4 23.9 Q36 24.8 37.6 23.9" fill="none" stroke="${ink}" stroke-width="1.25" stroke-linecap="round"/>
          </g>
        </g>

        <!-- 12. 側面屁股翹高、尾巴豎起、前胸貼地、雙手往前伸直伸展 -->
        <g class="cat-pose-stretch">
          <g class="cat-stretch-wrap">
            <!-- 豎直朝天的尾巴 -->
            <path d="M10.4 18 C8.8 11.5 9.2 6.2 11.4 2.8 C12.4 1.4 14.6 2.2 13.8 4.2 C12.4 7.4 12.2 12 13.4 17.2"
                  fill="${tailFill}" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
            ${breed === "tuxedo" ? `<circle cx="12.5" cy="2.8" r="1.9" fill="#FFFFFF" stroke="${ink}" stroke-width="1.1"/>` : ""}

            <!-- 站直撐起高屁股的後腳 -->
            <rect x="8.6" y="21.5" width="4.8" height="16" rx="2.4" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
            <rect x="12.6" y="22.5" width="4.8" height="15" rx="2.4" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>

            <!-- 往前伸得直直的雙手 -->
            <rect x="29.5" y="33.4" width="14.5" height="4.2" rx="2.1" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>
            <rect x="31.5" y="34.2" width="14.5" height="4.1" rx="2" fill="${pawFill}" stroke="${ink}" stroke-width="1.7"/>

            <!-- 翹高屁股往低壓前胸傾斜的伸展身軀 -->
            <path d="${isFat
              ? "M8.6 20.6 C10.4 13.2 18.8 14.2 24.8 20.2 C29.5 24.8 33 28.4 33.4 33.6 C33.6 36.8 27.6 37.8 22.8 36.4 C15.2 34.4 7.2 27.6 8.6 20.6 Z"
              : "M9.2 20.8 C10.8 14.4 18.2 15.6 24 21.4 C28.5 26 32.4 29.2 32.8 33.8 C33 36.4 27.6 37 23.4 35 C16.6 31.8 8 26.4 9.2 20.8 Z"}"
                  fill="${bodyFill}" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
            <ellipse cx="${isFat ? 22.4 : 23.4}" cy="${isFat ? 33.6 : 33.4}" rx="${isFat ? 8.2 : 5.6}" ry="${isFat ? 3.5 : 2.3}" transform="rotate(14 22.8 33.4)" fill="${bellyFill}"/>
            ${markingsStretch}

            <!-- 貼低享受伸展的圓圓貓頭 -->
            <path d="M25.8 22 L24.8 16.2 L30.2 19.6 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.7" stroke-linejoin="round"/>
            <path d="M26.4 20.9 L25.8 17.8 L28.8 19.8 Z" fill="${earInner}"/>
            <path d="M38.2 22 L39.2 16.2 L33.8 19.6 Z" fill="${headFill}" stroke="${ink}" stroke-width="1.7" stroke-linejoin="round"/>
            <path d="M37.6 20.9 L38.2 17.8 L35.2 19.8 Z" fill="${earInner}"/>
            <ellipse cx="32" cy="26.2" rx="8.8" ry="7.2" fill="${headFill}" stroke="${ink}" stroke-width="1.8"/>
            ${breed === "orange" ? `<path d="M29.4 20.4 L30 23 M32 20.1 L32 23.2 M34.6 20.4 L34 23" stroke="#D16E24" stroke-width="1.4" stroke-linecap="round"/><ellipse cx="32" cy="29.2" rx="5.2" ry="2.8" fill="#FFF8EE"/>` : ""}
            ${breed === "tuxedo" ? `<path d="M32 23.8 L26.6 30.6 C29.6 32.4 34.8 32.4 37.4 30.4 Z" fill="#FFFFFF"/>` : ""}
            ${breed === "shorthair" ? `<path d="M29.2 20.6 L30.2 23 L32 21.4 L33.8 23 L34.8 20.6" stroke="#474C54" stroke-width="1.3" stroke-linecap="round" fill="none"/><ellipse cx="32" cy="29.2" rx="5" ry="2.8" fill="#F7F8FA"/>` : ""}
            <!-- 滿足瞇瞇眼 -->
            <path d="M27.6 26.2 Q29.2 27.6 30.8 26.2" fill="none" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>
            <path d="M33.2 26.2 Q34.8 27.6 36.4 26.2" fill="none" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>
            <ellipse cx="26.8" cy="28.4" rx="1.4" ry="0.8" fill="#F7A7A2" opacity="0.65"/>
            <ellipse cx="37.2" cy="28.4" rx="1.4" ry="0.8" fill="#F7A7A2" opacity="0.65"/>
            <polygon points="31.2,27.8 32.8,27.8 32,28.8" fill="#F28C88"/>
            <path d="M30.4 29.6 Q32 31 33.6 29.6" fill="none" stroke="${ink}" stroke-width="1.25" stroke-linecap="round"/>
          </g>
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
  function getGroundTopY() {
    return window.innerHeight - CAT_H - 6;
  }

  function getEligibleTaskBoxes(excludeHost) {
    const wall = document.getElementById("task-wall-list");
    if (!wall) return [];
    const wallRect = wall.getBoundingClientRect();
    if (wallRect.width === 0 || wallRect.height === 0) return [];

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
    items.forEach((el) => {
      if (el === excludeHost || occupied.has(el)) return;
      const r = el.getBoundingClientRect();
      if (r.width >= CAT_W + 24 && r.height >= 40 && r.top >= 74 && r.top <= vh - 60) {
        list.push({ el, rect: r, perchTopY: r.top + PERCH_TOP_OFFSET });
      }
    });
    return list;
  }

  function getReachableTaskBoxes(fromTopY, direction, excludeHost) {
    const all = getEligibleTaskBoxes(excludeHost);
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
      "state-happy"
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
    cat.targetHost = null;
    cat.x = clamp(x, 8, Math.max(16, window.innerWidth - CAT_W - 8));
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
    const maxLocal = Math.max(10, r.width - CAT_W - 10);
    cat.localX = clamp(localX, 10, maxLocal);
    cat.el.classList.remove("is-jumping");
    cat.el.classList.add("is-perched");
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
      mountCatOnGround(cat, rand(16, Math.max(24, window.innerWidth - CAT_W - 16)));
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
      if (hr.width < CAT_W + 20 || hr.height === 0) return false;
      targetLocalX = clamp(plan.targetLocalX, 12, Math.max(14, hr.width - CAT_W - 12));
      endX = hr.left + targetLocalX;
      endY = hr.top + PERCH_TOP_OFFSET;
      if (Math.abs(endY - catRect.top) > MAX_JUMP_HEIGHT + 45) return false;
    } else {
      endY = getGroundTopY();
      const jumpSpan = rand(46, 118);
      endX = clamp(catRect.left + cat.dir * jumpSpan, 10, Math.max(18, window.innerWidth - CAT_W - 10));
    }

    const dy = endY - catRect.top;
    const dx = endX - catRect.left;
    const arcLift = dy < 0
      ? clamp(Math.abs(dy) * 0.24 + 42, 46, 86)
      : clamp(Math.abs(dy) * 0.14 + 34, 38, 66);

    cat.mode = "jumping";
    cat.jumpType = plan.type;
    cat.runAfterLand = !!plan.runAfterLand;
    cat.hostEl = null;
    cat.targetHost = plan.type === "toTask" ? plan.hostEl : null;
    cat.targetLocalX = targetLocalX;
    cat.jumpStartX = catRect.left;
    cat.jumpStartY = catRect.top;
    cat.jumpEndX = endX;
    cat.jumpEndY = endY;
    cat.jumpCtrlX = (catRect.left + endX) * 0.5;
    cat.jumpCtrlY = Math.min(catRect.top, endY) - arcLift;
    cat.jumpElapsed = 0;
    cat.jumpUpHeight = catRect.top - endY;
    cat.jumpDuration = clamp(0.48 + Math.hypot(dx, dy) / 860, 0.48, 0.74);

    setCatDir(cat, dx >= 0 ? 1 : -1);
    setCatVisualState(cat, "jump-up");

    cat.el.classList.remove("is-perched");
    cat.el.classList.add("is-jumping");
    if (cat.el.parentElement !== groundLayerEl) {
      groundLayerEl.appendChild(cat.el);
    }
    cat.el.style.transform = `translate3d(${cat.jumpStartX.toFixed(1)}px, ${cat.jumpStartY.toFixed(1)}px, 0)`;
    return true;
  }

  function beginJumpSequence(cat, plan) {
    if (!groundLayerEl || !plan) return false;
    const catRect = cat.el.getBoundingClientRect();
    let aimX = catRect.left + cat.dir * 60;
    if (plan.type === "toTask" && plan.hostEl) {
      const hr = plan.hostEl.getBoundingClientRect();
      if (hr.width < CAT_W + 20 || hr.height === 0) return false;
      plan.targetLocalX = rand(14, Math.max(16, hr.width - CAT_W - 14));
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
      mountCatOnGround(cat, rand(16, Math.max(24, window.innerWidth - CAT_W - 16)));
      cat.descendingToGround = false;
      setCatVisualState(cat, runAfterLand ? "scurry" : "walk");
      cat.timer = rand(2.2, 4.5);
      return;
    }

    const hr = cat.hostEl.getBoundingClientRect();
    if (hr.width === 0 || hr.height === 0 || hr.bottom < 0 || hr.top > window.innerHeight) {
      mountCatOnGround(cat, rand(16, Math.max(24, window.innerWidth - CAT_W - 16)));
      cat.descendingToGround = false;
      setCatVisualState(cat, "walk");
      cat.timer = rand(3.0, 5.5);
      return;
    }

    const curTopY = hr.top + PERCH_TOP_OFFSET;
    const groundDrop = getGroundTopY() - curTopY;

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
    const lowerSteps = getReachableTaskBoxes(curTopY, "down", cat.hostEl);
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
    const anyLower = getEligibleTaskBoxes(cat.hostEl)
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
    el.setAttribute("aria-label", breed === "orange" ? "橘貓" : breed === "tuxedo" ? "賓士貓" : "美短貓");
    el.innerHTML = `
      <div class="cat-daily-flip">${getCatBreedSVG(breed)}</div>
      <span class="cat-daily-bubble is-zzz" aria-hidden="true">zZz</span>
      <span class="cat-daily-bubble is-alert" aria-hidden="true">!</span>
      <span class="cat-daily-bubble is-heart" aria-hidden="true">♥</span>
    `;

    const vw = window.innerWidth || 390;
    const startPositions = [vw * 0.1, vw * 0.44, vw * 0.72];
    const cat = {
      id: idx,
      breed,
      el,
      mode: "ground",
      state: "walk",
      dir: idx % 2 === 0 ? 1 : -1,
      fleeDir: 1,
      x: clamp(startPositions[idx] ?? rand(16, vw - CAT_W - 16), 8, Math.max(16, vw - CAT_W - 8)),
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
      runAfterLand: false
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
      cat.climbing = null;
      cat.landTimer = 0;
      if (cat.mode === "jumping") {
        mountCatOnGround(cat, cat.jumpEndX);
      }
      if (cat.state !== "sleep") {
        setCatVisualState(cat, "sleep");
      }
      return;
    }

    if (reduceMotion) {
      cat.turning = null;
      cat.pendingJump = null;
      cat.climbing = null;
      if (cat.mode === "jumping") mountCatOnGround(cat, cat.jumpEndX);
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
        mountCatOnGround(cat, rand(16, Math.max(24, window.innerWidth - CAT_W - 16)));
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

    // 1. 騰空拋物線跳躍動畫（二次貝茲曲線 + 上升/下墜姿態切換）
    if (cat.mode === "jumping") {
      cat.jumpElapsed += dt;
      const t = clamp(cat.jumpElapsed / cat.jumpDuration, 0, 1);

      if (cat.jumpType === "toTask" && cat.targetHost && isHostStillValid(cat.targetHost)) {
        const hr = cat.targetHost.getBoundingClientRect();
        if (hr.width >= CAT_W + 20 && hr.height > 0) {
          cat.jumpEndX = hr.left + clamp(cat.targetLocalX, 12, hr.width - CAT_W - 12);
          cat.jumpEndY = hr.top + PERCH_TOP_OFFSET;
          cat.jumpCtrlX = (cat.jumpStartX + cat.jumpEndX) * 0.5;
          const dyNow = cat.jumpEndY - cat.jumpStartY;
          const arcLift = dyNow < 0
            ? clamp(Math.abs(dyNow) * 0.24 + 42, 46, 86)
            : clamp(Math.abs(dyNow) * 0.14 + 34, 38, 66);
          cat.jumpCtrlY = Math.min(cat.jumpStartY, cat.jumpEndY) - arcLift;
        }
      }

      const mt = 1 - t;
      const curX = mt * mt * cat.jumpStartX + 2 * mt * t * cat.jumpCtrlX + t * t * cat.jumpEndX;
      const curY = mt * mt * cat.jumpStartY + 2 * mt * t * cat.jumpCtrlY + t * t * cat.jumpEndY;
      const vy = 2 * mt * (cat.jumpCtrlY - cat.jumpStartY) + 2 * t * (cat.jumpEndY - cat.jumpCtrlY);

      if (vy < 0 && cat.state !== "jump-up") {
        setCatVisualState(cat, "jump-up");
      } else if (vy >= 0 && cat.state !== "jump-down") {
        setCatVisualState(cat, "jump-down");
      }

      cat.el.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0)`;

      if (t >= 1) {
        if (cat.jumpType === "toTask" && cat.targetHost && isHostStillValid(cat.targetHost)) {
          const hr = cat.targetHost.getBoundingClientRect();
          if (hr.width >= CAT_W + 20 && hr.height > 0) {
            mountCatOnTask(cat, cat.targetHost, cat.jumpEndX - hr.left);
            if (cat.breed === "orange" && cat.jumpUpHeight > 30 && !cat.descendingToGround && Math.random() < 0.75) {
              cat.climbing = {
                elapsed: 0,
                duration: rand(1.15, 1.65),
                startOffsetY: 32
              };

              setCatVisualState(cat, "climb");
              cat.el.style.transform = `translate3d(${cat.localX.toFixed(1)}px, ${cat.climbing.startOffsetY}px, 0)`;
              return;
            }
            enterLandingPose(cat, () => finishTaskArrival(cat, false));
            return;
          }
        }

        mountCatOnGround(cat, cat.jumpEndX);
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
      }
      return;
    }

    // 2. 停留在任務泡泡框上緣（與任務卡片完全同步移動）
    if (cat.mode === "perched") {
      if (!isHostStillValid(cat.hostEl)) {
        cat.descendingToGround = false;
        cat.climbHopsLeft = 0;
        mountCatOnGround(cat, rand(16, Math.max(24, window.innerWidth - CAT_W - 16)));
        setCatVisualState(cat, "walk");
        cat.timer = rand(2.5, 5.0);
        return;
      }

      const hostW = cat.hostEl.offsetWidth;
      if (hostW === 0) return;

      const minX = 10;
      const maxX = Math.max(minX + 4, hostW - CAT_W - 10);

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
          const upCandidates = getReachableTaskBoxes(hr.top + PERCH_TOP_OFFSET, "up", cat.hostEl);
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
          const upCandidates = getReachableTaskBoxes(hr.top + PERCH_TOP_OFFSET, "up", cat.hostEl);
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
    const maxGroundX = Math.max(16, window.innerWidth - CAT_W - 8);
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
        const reachableUp = getReachableTaskBoxes(getGroundTopY(), "up", null);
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
