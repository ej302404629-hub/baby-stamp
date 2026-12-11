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

  const CAT_W = 64;
  const CAT_H = 72;
  const PERCH_TOP_OFFSET = -64;
  const MAX_JUMP_HEIGHT = 350;
  const BREEDS = ["orange", "tuxedo", "shorthair", "calico", "cream"];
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

      /* 姿態切換：3/4 側面 / 正面轉身 / 蓄力 / 跳躍 / 抓爬 / 舔毛 / 翹腳 / 磨爪 / 拱背 / 伸展 / 睡覺 */
      html[data-theme="cat-daily"] .cat-daily-pet .cat-pose-sleep,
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

      /* 轉身過渡：先轉成正面再換邊 */
      html[data-theme="cat-daily"] .cat-daily-pet.state-turn-a .cat-pose-turn-front {
        display: block;
        transform-origin: 32px 66px;
        transform: scale(0.97, 1.02) translateY(-1px);
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-turn-b .cat-pose-turn-front {
        display: block;
        transform-origin: 32px 66px;
        transform: scale(1.01, 0.99);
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
        transform-origin: 34.5px 31.2px;
        animation: catDailyTongueLick 0.72s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-groom-leg .cat-groom-tongue {
        transform-origin: 32.5px 41.2px;
        animation: catDailyTongueLick 0.72s ease-in-out infinite;
      }

      /* 正面翹腳彎腰舔鼠蹊部 */
      html[data-theme="cat-daily"] .cat-daily-pet.state-groom-leg .cat-pose-groom-leg {
        display: block;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-groom-leg .cat-cello-head {
        transform-origin: 32px 40px;
        animation: catDailyCelloHead 0.78s ease-in-out infinite;
      }

      html[data-theme="cat-daily"] .cat-daily-pet.state-groom-leg .cat-cello-leg {
        transform-origin: 42px 54px;
        animation: catDailyCelloLeg 1.56s ease-in-out infinite;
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
        0%, 20%, 100% { transform: scaleY(0.25); opacity: 0; }
        50%, 75% { transform: scaleY(1.06); opacity: 1; }
      }

      @keyframes catDailyCelloHead {
        0%, 100% { transform: translateY(0px) rotate(-3deg); }
        50% { transform: translateY(2.2px) rotate(4deg); }
      }

      @keyframes catDailyCelloLeg {
        0%, 100% { transform: rotate(0deg); }
        50% { transform: rotate(3.5deg); }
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
        transform-origin: 17px 54px;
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
      tailFill = "#FFFDF9";
      shadeFill = "#EFE4D5";
      stripeColor = "#E6D5C0";
      earInner = "#FBB9C2";
    }

    // 參考圖風格：頭耳一體圓潤 2 頭身輪廓
    const HEAD_FRONT_D = "M 16.4 23.6 C 14.4 16.2, 14.8 11.4, 17.6 10.6 C 20.4 9.8, 25.0 12.2, 27.8 14.4 C 30.6 13.7, 33.4 13.7, 36.2 14.4 C 39.0 12.2, 43.6 9.8, 46.4 10.6 C 49.2 11.4, 49.6 16.2, 47.6 23.6 C 50.8 27.8, 51.2 34.0, 47.2 38.8 C 43.6 42.6, 38.2 44.0, 32.0 44.0 C 25.8 44.0, 20.4 42.6, 16.8 38.8 C 12.8 34.0, 13.2 27.8, 16.4 23.6 Z";
    const HEAD_34_D = "M 16.8 23.8 C 15.2 16.6, 15.8 11.6, 18.6 10.8 C 21.4 10.0, 25.8 12.2, 28.4 14.3 C 31.4 13.5, 35.0 13.6, 37.8 14.4 C 40.4 12.2, 44.6 10.2, 47.2 11.1 C 49.6 11.9, 49.8 16.6, 48.2 23.4 C 51.2 27.6, 51.6 33.8, 47.8 38.6 C 44.2 42.6, 38.8 44.0, 32.8 44.0 C 26.2 44.0, 20.6 42.4, 17.0 38.4 C 13.2 33.6, 13.8 27.6, 16.8 23.8 Z";
    const BODY_FRONT_D = isFat
      ? "M 18.4 41.2 C 13.0 47.2, 12.8 58.6, 19.6 62.6 L 23.0 62.6 L 23.0 65.4 C 23.0 67.2, 29.4 67.2, 29.4 65.4 L 29.4 61.8 C 31.1 62.2, 32.9 62.2, 34.6 61.8 L 34.6 65.4 C 34.6 67.2, 41.0 67.2, 41.0 65.4 L 41.0 62.6 L 44.4 62.6 C 51.2 58.6, 51.0 47.2, 45.6 41.2 Z"
      : "M 19.8 41.4 C 15.2 47.4, 15.0 58.4, 21.0 62.4 L 23.6 62.4 L 23.6 65.4 C 23.6 67.2, 29.6 67.2, 29.6 65.4 L 29.6 61.8 C 31.2 62.2, 32.8 62.2, 34.4 61.8 L 34.4 65.4 C 34.4 67.2, 40.4 67.2, 40.4 65.4 L 40.4 62.4 L 43.0 62.4 C 49.0 58.4, 48.8 47.4, 44.2 41.4 Z";
    const BODY_34_D = isFat
      ? "M 17.8 41.0 C 12.4 47.0, 12.6 58.6, 19.6 62.4 C 25.4 64.6, 37.4 64.6, 43.6 62.0 C 49.6 58.2, 49.4 46.8, 44.2 41.0 Z"
      : "M 19.0 41.2 C 14.4 47.2, 14.6 58.2, 20.6 62.0 C 26.0 64.2, 36.8 64.2, 42.4 61.8 C 47.6 58.2, 47.4 47.0, 43.2 41.2 Z";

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
      // cream 奶油白貓：柔和奶油下緣立體陰影 + 額頭柔亮光
      return `
        <ellipse cx="${32 + s}" cy="20.5" rx="9" ry="3.4" fill="#FFFFFF" opacity="0.85"/>
        <path d="M 14 36 C 21 43, 43 43, 50 36 L 52 46 L 12 46 Z" fill="${shadeFill}" opacity="0.65"/>
      `;
    }

    function renderBodyCoat(isFront) {
      if (isTabby) {
        return `
          <ellipse cx="${isFront ? 32 : 33.5}" cy="54.5" rx="${isFat ? 11.2 : 9.2}" ry="9.8" fill="${bellyFill}"/>
          <path d="M 14 48 L 21 49.5 M 13.5 54 L 20.5 55 M 43 49.5 L 50 48 M 43.5 55 L 50.5 54"
                stroke="${stripeColor}" stroke-width="2.1" stroke-linecap="round"/>
          <path d="M 13 58 C 22 64.5, 42 64.5, 51 58 L 51 68 L 13 68 Z" fill="${shadeFill}" opacity="0.22"/>
        `;
      }
      if (isTux) {
        return `
          <ellipse cx="${isFront ? 32 : 34.5}" cy="53.5" rx="${isFront ? 9.5 : 8.5}" ry="10.2" fill="${bellyFill}"/>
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

    function renderTailPath(d) {
      return `
        <path d="${d}" fill="${tailFill}" stroke="${ink}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
        ${isTabby ? `<path d="M 9.6 48.2 L 13.8 49.4 M 10.6 52.2 L 14.8 53.0" stroke="${stripeColor}" stroke-width="1.8" stroke-linecap="round"/>` : ""}
        ${isTux ? `<circle cx="11.4" cy="44.8" r="2.6" fill="#FFFDF9" stroke="${ink}" stroke-width="1.4"/>` : ""}
        ${isCalico ? `<circle cx="11.4" cy="44.8" r="2.4" fill="#F2B478" stroke="${ink}" stroke-width="1.3"/>` : ""}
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

    return `
      <svg class="cat-daily-svg" viewBox="0 0 64 72" aria-hidden="true">
        <defs>
          <clipPath id="${cid}_hf"><path d="${HEAD_FRONT_D}"/></clipPath>
          <clipPath id="${cid}_h34"><path d="${HEAD_34_D}"/></clipPath>
          <clipPath id="${cid}_bf"><path d="${BODY_FRONT_D}"/></clipPath>
          <clipPath id="${cid}_b34"><path d="${BODY_34_D}"/></clipPath>
        </defs>

        <!-- 1. 3/4 側面活動姿態（2頭身插畫風：站/走/快跑/嚇一跳/開心/落地） -->
        <g class="cat-pose-active">
          <ellipse cx="32" cy="67.2" rx="${isFat ? 19.5 : 17.5}" ry="4" fill="#6E594E" opacity="0.22"/>
          <g class="cat-body-group">
            <g class="cat-tail-group">
              ${renderTailPath("M 18.2 55.6 C 11.4 55.0, 8.2 49.4, 10.6 44.8 C 12.0 42.2, 15.6 43.2, 14.8 46.2 C 13.8 49.4, 15.6 51.8, 19.2 52.8")}
            </g>

            <!-- 遠側小短腿（交替踏步） -->
            <g class="cat-leg-b">
              <rect x="17.2" y="57.6" width="6.2" height="9.0" rx="3.1" fill="${farPawFill}" stroke="${ink}" stroke-width="2"/>
              <rect x="38.2" y="57.6" width="6.2" height="9.0" rx="3.1" fill="${farPawFill}" stroke="${ink}" stroke-width="2"/>
            </g>

            <!-- 2頭身圓潤身體 -->
            <path d="${BODY_34_D}" fill="${bodyFill}"/>
            <g clip-path="url(#${cid}_b34)">${renderBodyCoat(false)}</g>
            <path d="${BODY_34_D}" fill="none" stroke="${ink}" stroke-width="2.15" stroke-linejoin="round" stroke-linecap="round"/>

            <!-- 近側小短腿 -->
            <g class="cat-leg-a">
              <rect x="22.8" y="58.0" width="6.6" height="9.0" rx="3.3" fill="${pawFill}" stroke="${ink}" stroke-width="2"/>
              <rect x="33.2" y="58.0" width="6.6" height="9.0" rx="3.3" fill="${pawFill}" stroke="${ink}" stroke-width="2"/>
            </g>

            <!-- 3/4 側面頭耳一體大頭 -->
            <path d="${HEAD_34_D}" fill="${headFill}"/>
            <g clip-path="url(#${cid}_h34)">${renderHeadCoat(2.4)}</g>
            <!-- 粉紅內耳 -->
            <path d="M 18.6 18.8 C 18.0 15.6, 18.4 13.6, 20.0 13.3 C 21.5 13.0, 23.6 14.6, 24.4 16.5 Z" fill="${earInner}"/>
            <path d="M 45.6 18.8 C 46.4 15.6, 46.0 13.8, 44.6 13.5 C 43.2 13.2, 41.2 14.8, 40.4 16.6 Z" fill="${earInner}"/>
            <path d="${HEAD_34_D}" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>

            <!-- 雙側可愛小鬍鬚 -->
            <path d="M 11.4 28.4 L 16.4 29.2 M 11.8 32.8 L 16.8 32.2 M 48.6 29.2 L 53.6 28.2 M 48.2 32.2 L 53.0 32.8"
                  stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>

            <!-- 一般可愛表情（3/4 朝右） -->
            <g class="cat-face-normal">
              <ellipse cx="26.0" cy="32.8" rx="3.0" ry="1.65" fill="#F8A8B6" opacity="0.78"/>
              <ellipse cx="46.2" cy="32.6" rx="2.4" ry="1.55" fill="#F8A8B6" opacity="0.78"/>
              ${renderCuteEye(30.4, 29.0, 2.35)}
              ${renderCuteEye(43.2, 29.0, 2.2)}
              <path d="M 34.4 31.2 Q 35.8 33.0 37.2 31.0 Q 38.6 33.0 40.0 31.2" fill="none" stroke="${ink}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
            </g>

            <!-- 被戳嚇一跳表情 -->
            <g class="cat-face-startled">
              <circle cx="30.4" cy="28.8" r="3.1" fill="#FFFFFF" stroke="${ink}" stroke-width="1.5"/>
              <circle cx="30.8" cy="28.8" r="1.35" fill="${ink}"/>
              <circle cx="43.2" cy="28.8" r="2.9" fill="#FFFFFF" stroke="${ink}" stroke-width="1.5"/>
              <circle cx="42.8" cy="28.8" r="1.3" fill="${ink}"/>
              <ellipse cx="37.2" cy="33.0" rx="1.9" ry="2.2" fill="#F79CA6" stroke="${ink}" stroke-width="1.3"/>
            </g>

            <!-- 蓋章開心瞇眼表情 -->
            <g class="cat-face-happy">
              <ellipse cx="26.0" cy="32.8" rx="3.2" ry="1.8" fill="#F8A8B6" opacity="0.86"/>
              <ellipse cx="46.2" cy="32.6" rx="2.6" ry="1.7" fill="#F8A8B6" opacity="0.86"/>
              <path d="M 27.6 29.4 Q 30.4 26.2 33.2 29.4" fill="none" stroke="${ink}" stroke-width="2.0" stroke-linecap="round"/>
              <path d="M 40.6 29.4 Q 43.2 26.4 45.6 29.4" fill="none" stroke="${ink}" stroke-width="2.0" stroke-linecap="round"/>
              <path d="M 34.2 31.2 Q 37.2 34.2 40.2 31.2" fill="none" stroke="${ink}" stroke-width="1.7" stroke-linecap="round"/>
            </g>
          </g>
        </g>

        <!-- 2. 正面朝前姿態（參考圖 2頭身正面，用於轉身時先正面再換邊） -->
        <g class="cat-pose-turn-front">
          <ellipse cx="32" cy="67.2" rx="${isFat ? 19 : 17}" ry="4" fill="#6E594E" opacity="0.22"/>
          ${renderTailPath("M 18.8 56.2 C 11.8 55.6, 8.6 49.8, 11.2 45.2 C 12.6 42.6, 16.0 43.6, 15.2 46.6 C 14.2 49.8, 16.0 52.2, 19.6 53.2")}

          <!-- 參考圖圓胖梨形身體＋底部可愛短腳 -->
          <path d="${BODY_FRONT_D}" fill="${bodyFill}"/>
          <g clip-path="url(#${cid}_bf)">${renderBodyCoat(true)}</g>
          <path d="${BODY_FRONT_D}" fill="none" stroke="${ink}" stroke-width="2.15" stroke-linejoin="round" stroke-linecap="round"/>

          <!-- 參考圖正面大圓頭＋連體貓耳 -->
          <path d="${HEAD_FRONT_D}" fill="${headFill}"/>
          <g clip-path="url(#${cid}_hf)">${renderHeadCoat(0)}</g>
          <path d="M 18.0 18.8 C 17.4 15.6, 17.8 13.4, 19.4 13.1 C 21.0 12.8, 23.2 14.6, 24.0 16.6 Z" fill="${earInner}"/>
          <path d="M 46.0 18.8 C 46.6 15.6, 46.2 13.4, 44.6 13.1 C 43.0 12.8, 40.8 14.6, 40.0 16.6 Z" fill="${earInner}"/>
          <path d="${HEAD_FRONT_D}" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>

          <!-- 鬍鬚、腮紅、寬距圓眼與迷你 ω 嘴 -->
          <path d="M 10.6 28.4 L 15.8 29.2 M 11.0 32.8 L 16.2 32.2 M 48.2 29.2 L 53.4 28.4 M 47.8 32.2 L 53.0 32.8"
                stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>
          <ellipse cx="20.4" cy="32.6" rx="3.0" ry="1.65" fill="#F8A8B6" opacity="0.78"/>
          <ellipse cx="43.6" cy="32.6" rx="3.0" ry="1.65" fill="#F8A8B6" opacity="0.78"/>
          ${renderCuteEye(25.2, 29.0, 2.35)}
          ${renderCuteEye(39.4, 29.0, 2.35)}
          <path d="M 29.4 31.2 Q 30.8 33.0 32.2 31.0 Q 33.6 33.0 35.0 31.2" fill="none" stroke="${ink}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
        </g>

        <!-- 3. 起跳蓄力蹲姿（3/4 壓低身體準備彈跳） -->
        <g class="cat-pose-crouch">
          <ellipse cx="32" cy="67.2" rx="20" ry="4" fill="#6E594E" opacity="0.22"/>
          <g transform="translate(0, 6)">
            ${renderTailPath("M 17.6 55.0 C 10.8 55.6, 7.6 51.0, 9.8 46.6 C 11.0 44.2, 14.4 45.0, 13.8 47.8 C 13.0 50.6, 15.2 52.4, 18.8 52.8")}
            <ellipse cx="31.5" cy="52.6" rx="${isFat ? 18.2 : 16.2}" ry="9.8" fill="${bodyFill}" stroke="${ink}" stroke-width="2.1"/>
            <ellipse cx="33.0" cy="56.5" rx="${isFat ? 12.2 : 10.2}" ry="4.8" fill="${bellyFill}"/>
            <rect x="19.0" y="56.2" width="7.4" height="5.6" rx="2.8" fill="${pawFill}" stroke="${ink}" stroke-width="2"/>
            <rect x="35.6" y="56.2" width="7.4" height="5.6" rx="2.8" fill="${pawFill}" stroke="${ink}" stroke-width="2"/>
            <g transform="translate(1, 2)">
              <path d="${HEAD_34_D}" fill="${headFill}"/>
              <g clip-path="url(#${cid}_h34)">${renderHeadCoat(2.4)}</g>
              <path d="M 18.6 18.8 C 18.0 15.6, 18.4 13.6, 20.0 13.3 C 21.5 13.0, 23.6 14.6, 24.4 16.5 Z" fill="${earInner}"/>
              <path d="M 45.6 18.8 C 46.4 15.6, 46.0 13.8, 44.6 13.5 C 43.2 13.2, 41.2 14.8, 40.4 16.6 Z" fill="${earInner}"/>
              <path d="${HEAD_34_D}" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
              <ellipse cx="26.0" cy="32.6" rx="2.9" ry="1.6" fill="#F8A8B6" opacity="0.78"/>
              <ellipse cx="46.2" cy="32.4" rx="2.4" ry="1.5" fill="#F8A8B6" opacity="0.78"/>
              ${renderCuteEye(30.4, 28.0, 2.5)}
              ${renderCuteEye(43.2, 28.0, 2.35)}
              <path d="M 34.4 30.8 Q 35.8 32.4 37.2 30.6 Q 38.6 32.4 40.0 30.8" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>
            </g>
          </g>
        </g>

        <!-- 4. 騰空跳躍姿態（前後腳伸展 + 粉紅肉球） -->
        <g class="cat-pose-jump">
          <g class="cat-jump-body">
            ${renderTailPath("M 17.0 51.0 C 10.2 53.0, 6.2 50.0, 7.6 45.8 C 8.6 43.0, 12.2 43.8, 11.6 46.6 C 11.0 49.0, 13.6 50.2, 17.8 49.2")}
            <rect x="12.2" y="54.2" width="11.5" height="6.2" rx="3.1" transform="rotate(-32 18 57.3)" fill="${farPawFill}" stroke="${ink}" stroke-width="2"/>
            <rect x="15.8" y="56.6" width="11.5" height="6.2" rx="3.1" transform="rotate(-22 21.5 59.7)" fill="${pawFill}" stroke="${ink}" stroke-width="2"/>
            <rect x="38.2" y="48.4" width="11.5" height="6.2" rx="3.1" transform="rotate(24 44 51.5)" fill="${farPawFill}" stroke="${ink}" stroke-width="2"/>
            <rect x="35.6" y="52.4" width="11.5" height="6.2" rx="3.1" transform="rotate(32 41.3 55.5)" fill="${pawFill}" stroke="${ink}" stroke-width="2"/>

            <g transform="translate(0, -3)">
              <path d="${BODY_34_D}" fill="${bodyFill}"/>
              <g clip-path="url(#${cid}_b34)">${renderBodyCoat(false)}</g>
              <path d="${BODY_34_D}" fill="none" stroke="${ink}" stroke-width="2.15" stroke-linejoin="round"/>
            </g>
            <g transform="translate(1, -4)">
              <path d="${HEAD_34_D}" fill="${headFill}"/>
              <g clip-path="url(#${cid}_h34)">${renderHeadCoat(2.4)}</g>
              <path d="M 18.6 18.8 C 18.0 15.6, 18.4 13.6, 20.0 13.3 C 21.5 13.0, 23.6 14.6, 24.4 16.5 Z" fill="${earInner}"/>
              <path d="M 45.6 18.8 C 46.4 15.6, 46.0 13.8, 44.6 13.5 C 43.2 13.2, 41.2 14.8, 40.4 16.6 Z" fill="${earInner}"/>
              <path d="${HEAD_34_D}" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
              <ellipse cx="26.0" cy="32.6" rx="2.9" ry="1.6" fill="#F8A8B6" opacity="0.78"/>
              <ellipse cx="46.2" cy="32.4" rx="2.4" ry="1.5" fill="#F8A8B6" opacity="0.78"/>
              ${renderCuteEye(30.4, 28.6, 2.4)}
              ${renderCuteEye(43.2, 28.6, 2.25)}
              <path d="M 34.4 31.0 Q 35.8 32.8 37.2 30.8 Q 38.6 32.8 40.0 31.0" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>
            </g>
          </g>
        </g>

        <!-- 5. 圓滾滾趴睡姿態（香甜小麻糬毛球） -->
        <g class="cat-pose-sleep">
          <ellipse cx="32" cy="66.8" rx="23.5" ry="4.4" fill="#6E594E" opacity="0.22"/>
          <!-- 蜷縮大身體 -->
          <ellipse cx="29.5" cy="54.2" rx="${isFat ? 22.8 : 20.6}" ry="${isFat ? 13.6 : 12.2}" fill="${bodyFill}" stroke="${ink}" stroke-width="2.2"/>
          <ellipse cx="29.0" cy="60.4" rx="${isFat ? 16.2 : 14.2}" ry="5.4" fill="${bellyFill}"/>
          ${isTabby ? `<path d="M 15.8 46.6 Q 19.2 50.8 17.2 54.8 M 22.4 44.4 Q 25.8 49.0 23.8 53.6 M 29.2 44.6 Q 32.4 48.8 30.6 53.2" stroke="${stripeColor}" stroke-width="2.2" stroke-linecap="round" fill="none"/>` : ""}
          ${isCalico ? `<ellipse cx="18.2" cy="49.2" rx="6.4" ry="4.6" fill="#F2B478"/><ellipse cx="26.5" cy="46.0" rx="5.2" ry="3.8" fill="#4A4342"/>` : ""}
          <!-- 尾巴圈在身旁 -->
          <path d="M 11.4 58.6 C 15.8 65.4, 29.2 66.0, 35.8 61.8" fill="none" stroke="${ink}" stroke-width="5.6" stroke-linecap="round"/>
          <path d="M 11.4 58.6 C 15.8 65.4, 29.2 66.0, 35.8 61.8" fill="none" stroke="${tailFill}" stroke-width="3.2" stroke-linecap="round"/>
          <!-- 窩在身體上的睡臉（縮小成比例一致的連體圓頭） -->
          <g transform="translate(13.5, 29.5) scale(0.76)">
            <path d="${HEAD_FRONT_D}" fill="${headFill}"/>
            <g clip-path="url(#${cid}_hf)">${renderHeadCoat(0)}</g>
            <path d="M 18.0 18.8 C 17.4 15.6, 17.8 13.4, 19.4 13.1 C 21.0 12.8, 23.2 14.6, 24.0 16.6 Z" fill="${earInner}"/>
            <path d="M 46.0 18.8 C 46.6 15.6, 46.2 13.4, 44.6 13.1 C 43.0 12.8, 40.8 14.6, 40.0 16.6 Z" fill="${earInner}"/>
            <path d="${HEAD_FRONT_D}" fill="none" stroke="${ink}" stroke-width="2.7" stroke-linejoin="round"/>
            <ellipse cx="20.4" cy="33.0" rx="3.4" ry="1.9" fill="#F8A8B6" opacity="0.78"/>
            <ellipse cx="43.6" cy="33.0" rx="3.4" ry="1.9" fill="#F8A8B6" opacity="0.78"/>
            <path d="M 21.8 29.6 Q 25.0 32.4 28.2 29.6" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
            <path d="M 35.8 29.6 Q 39.0 32.4 42.2 29.6" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
            <path d="M 29.6 32.8 Q 30.8 34.4 32.0 32.6 Q 33.2 34.4 34.4 32.8" fill="none" stroke="${ink}" stroke-width="2.0" stroke-linecap="round"/>
          </g>
        </g>

        <!-- 6. 胖橘努力抓著泡泡框上緣、後腳踢踢往上爬 -->
        <g class="cat-pose-climb">
          <g class="cat-climb-tail">
            <path d="M 44.5 55.2 C 52.0 55.6, 56.2 50.6, 54.4 46.2 C 53.2 43.6, 49.8 44.4, 50.4 47.4 C 51.0 50.2, 48.4 52.4, 44.2 52.6"
                  fill="${tailFill}" stroke="${ink}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
          </g>
          <g class="cat-climb-leg-l">
            <rect x="18.2" y="55.0" width="7.6" height="12.2" rx="3.8" fill="${pawFill}" stroke="${ink}" stroke-width="2.1"/>
            <ellipse cx="22.0" cy="64.0" rx="2.6" ry="1.8" fill="#F8B4BC"/>
          </g>
          <g class="cat-climb-leg-r">
            <rect x="38.2" y="55.0" width="7.6" height="12.2" rx="3.8" fill="${pawFill}" stroke="${ink}" stroke-width="2.1"/>
            <ellipse cx="42.0" cy="64.0" rx="2.6" ry="1.8" fill="#F8B4BC"/>
          </g>
          <ellipse cx="32" cy="48.8" rx="${isFat ? 18.8 : 15.6}" ry="14.2" fill="${bodyFill}" stroke="${ink}" stroke-width="2.2"/>
          <ellipse cx="32" cy="52.4" rx="${isFat ? 12.8 : 10.2}" ry="9.0" fill="${bellyFill}"/>
          ${isTabby ? `<path d="M 15.2 45.2 L 20.8 46.8 M 14.6 50.2 L 20.2 51.2 M 48.8 45.2 L 43.2 46.8 M 49.4 50.2 L 43.8 51.2" stroke="${stripeColor}" stroke-width="2.2" stroke-linecap="round"/>` : ""}

          <g transform="translate(0, -1.5)">
            <path d="${HEAD_FRONT_D}" fill="${headFill}"/>
            <g clip-path="url(#${cid}_hf)">${renderHeadCoat(0)}</g>
            <path d="M 18.0 18.8 C 17.4 15.6, 17.8 13.4, 19.4 13.1 C 21.0 12.8, 23.2 14.6, 24.0 16.6 Z" fill="${earInner}"/>
            <path d="M 46.0 18.8 C 46.6 15.6, 46.2 13.4, 44.6 13.1 C 43.0 12.8, 40.8 14.6, 40.0 16.6 Z" fill="${earInner}"/>
            <path d="${HEAD_FRONT_D}" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
            <ellipse cx="20.2" cy="33.0" rx="3.0" ry="1.7" fill="#F8A8B6" opacity="0.82"/>
            <ellipse cx="43.8" cy="33.0" rx="3.0" ry="1.7" fill="#F8A8B6" opacity="0.82"/>
            <!-- 憋氣用力 > < 眼 -->
            <path d="M 22.8 27.0 L 27.0 29.2 L 22.8 31.4 M 41.2 27.0 L 37.0 29.2 L 41.2 31.4" fill="none" stroke="${ink}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
            <ellipse cx="32.0" cy="33.4" rx="2.1" ry="1.6" fill="#F79CA6" stroke="${ink}" stroke-width="1.3"/>
          </g>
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

        <!-- 7. 正面坐姿：舉起前掌舔毛梳洗 -->
        <g class="cat-pose-groom-paw">
          <ellipse cx="32" cy="67.2" rx="18" ry="4" fill="#6E594E" opacity="0.22"/>
          ${renderTailPath("M 18.8 56.2 C 11.8 55.6, 8.6 49.8, 11.2 45.2 C 12.6 42.6, 16.0 43.6, 15.2 46.6 C 14.2 49.8, 16.0 52.2, 19.6 53.2")}

          <path d="${BODY_FRONT_D}" fill="${bodyFill}"/>
          <g clip-path="url(#${cid}_bf)">${renderBodyCoat(true)}</g>
          <path d="${BODY_FRONT_D}" fill="none" stroke="${ink}" stroke-width="2.15" stroke-linejoin="round"/>

          <g class="cat-groom-head">
            <path d="${HEAD_FRONT_D}" fill="${headFill}"/>
            <g clip-path="url(#${cid}_hf)">${renderHeadCoat(0)}</g>
            <path d="M 18.0 18.8 C 17.4 15.6, 17.8 13.4, 19.4 13.1 C 21.0 12.8, 23.2 14.6, 24.0 16.6 Z" fill="${earInner}"/>
            <path d="M 46.0 18.8 C 46.6 15.6, 46.2 13.4, 44.6 13.1 C 43.0 12.8, 40.8 14.6, 40.0 16.6 Z" fill="${earInner}"/>
            <path d="${HEAD_FRONT_D}" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
            <ellipse cx="20.4" cy="32.6" rx="3.0" ry="1.65" fill="#F8A8B6" opacity="0.78"/>
            <ellipse cx="43.6" cy="32.6" rx="3.0" ry="1.65" fill="#F8A8B6" opacity="0.78"/>
            <path d="M 22.4 29.0 Q 25.2 31.4 28.0 29.0" fill="none" stroke="${ink}" stroke-width="1.9" stroke-linecap="round"/>
            <path d="M 36.0 29.0 Q 38.8 31.4 41.6 29.0" fill="none" stroke="${ink}" stroke-width="1.9" stroke-linecap="round"/>
            <path d="M 29.8 31.0 Q 31.0 32.4 32.2 30.8 Q 33.4 32.4 34.6 31.0" fill="none" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>
            <ellipse class="cat-groom-tongue" cx="34.5" cy="33.8" rx="2.2" ry="2.8" fill="#F78E9B" stroke="${ink}" stroke-width="1.2"/>
          </g>

          <g class="cat-groom-paw">
            <rect x="35.6" y="36.2" width="7.6" height="12.2" rx="3.8" transform="rotate(-24 39.4 42.3)" fill="${pawFill}" stroke="${ink}" stroke-width="2"/>
            <circle cx="37.4" cy="37.6" r="1.7" fill="#F8B4BC"/>
          </g>
        </g>

        <!-- 8. 正面坐姿：一隻後腳高高翹起、彎腰舔毛 -->
        <g class="cat-pose-groom-leg">
          <ellipse cx="31" cy="67.2" rx="19" ry="4" fill="#6E594E" opacity="0.22"/>
          ${renderTailPath("M 17.0 59.6 C 9.2 60.0, 5.2 55.6, 7.6 50.8 C 9.0 48.0, 12.6 49.0, 11.8 52.0 C 11.0 54.8, 14.2 56.8, 19.0 57.0")}

          <!-- 高高翹起的後腿（拉大提琴姿） -->
          <g class="cat-cello-leg">
            <path d="M 38.5 55.2 C 45.2 47.6, 49.8 36.6, 51.8 25.8 C 52.6 22.0, 57.4 23.0, 56.4 27.2 C 54.4 38.6, 50.4 51.0, 43.4 59.0 Z"
                  fill="${bodyFill}" stroke="${ink}" stroke-width="2.15" stroke-linejoin="round"/>
            <ellipse cx="54.2" cy="24.2" rx="4.0" ry="3.4" fill="${pawFill}" stroke="${ink}" stroke-width="2"/>
            <circle cx="54.4" cy="24.3" r="1.5" fill="#F8B4BC"/>
          </g>

          <!-- 坐姿圓潤下身與支撐前掌 -->
          <ellipse cx="30.0" cy="${isFat ? 54.8 : 55.8}" rx="${isFat ? 17.6 : 14.6}" ry="${isFat ? 11.8 : 10.2}" fill="${bodyFill}" stroke="${ink}" stroke-width="2.15"/>
          <ellipse cx="31.0" cy="${isFat ? 57.6 : 58.0}" rx="${isFat ? 11.8 : 9.2}" ry="${isFat ? 7.4 : 6.2}" fill="${bellyFill}"/>
          ${isCalico ? `<ellipse cx="19.5" cy="52.0" rx="5.2" ry="4.2" fill="#F2B478"/>` : ""}
          <ellipse cx="18.2" cy="63.6" rx="4.6" ry="3.0" fill="${pawFill}" stroke="${ink}" stroke-width="2"/>
          <rect x="20.4" y="56.8" width="6.2" height="9.4" rx="3.1" fill="${pawFill}" stroke="${ink}" stroke-width="2"/>

          <!-- 彎腰低頭舔毛 -->
          <g class="cat-cello-head">
            <g transform="translate(4.8, 14.5) scale(0.85)">
              <path d="${HEAD_FRONT_D}" fill="${headFill}"/>
              <g clip-path="url(#${cid}_hf)">${renderHeadCoat(0)}</g>
              <path d="M 18.0 18.8 C 17.4 15.6, 17.8 13.4, 19.4 13.1 C 21.0 12.8, 23.2 14.6, 24.0 16.6 Z" fill="${earInner}"/>
              <path d="M 46.0 18.8 C 46.6 15.6, 46.2 13.4, 44.6 13.1 C 43.0 12.8, 40.8 14.6, 40.0 16.6 Z" fill="${earInner}"/>
              <path d="${HEAD_FRONT_D}" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>
              <ellipse cx="20.4" cy="32.6" rx="3.2" ry="1.8" fill="#F8A8B6" opacity="0.78"/>
              <ellipse cx="43.6" cy="32.6" rx="3.2" ry="1.8" fill="#F8A8B6" opacity="0.78"/>
              <path d="M 22.0 29.2 Q 25.0 31.8 28.0 29.2" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>
              <path d="M 36.0 29.2 Q 39.0 31.8 42.0 29.2" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>
              <path d="M 29.6 31.4 Q 31.0 33.0 32.2 31.2 Q 33.4 33.0 34.8 31.4" fill="none" stroke="${ink}" stroke-width="1.8" stroke-linecap="round"/>
            </g>
            <ellipse class="cat-groom-tongue" cx="32.5" cy="43.8" rx="2.2" ry="2.8" fill="#F78E9B" stroke="${ink}" stroke-width="1.2"/>
          </g>
        </g>

        <!-- 9. 站起來前掌交替抓泡泡框磨指甲 -->
        <g class="cat-pose-scratch">
          <ellipse cx="28" cy="67.2" rx="16.5" ry="3.8" fill="#6E594E" opacity="0.22"/>
          <g class="cat-scratch-body">
            ${renderTailPath("M 18.6 58.6 C 10.6 59.8, 6.4 55.6, 8.2 51.0 C 9.4 48.2, 12.8 49.0, 12.0 52.0 C 11.4 54.6, 14.4 56.2, 19.6 55.8")}

            <rect x="19.6" y="56.2" width="7.0" height="10.4" rx="3.5" fill="${farPawFill}" stroke="${ink}" stroke-width="2"/>
            <rect x="27.4" y="56.6" width="7.0" height="10.4" rx="3.5" fill="${pawFill}" stroke="${ink}" stroke-width="2"/>

            <ellipse cx="27.6" cy="46.4" rx="${isFat ? 14.6 : 11.6}" ry="${isFat ? 14.8 : 13.8}" fill="${bodyFill}" stroke="${ink}" stroke-width="2.15"/>
            <ellipse cx="${isFat ? 33.6 : 32.2}" cy="48.2" rx="${isFat ? 7.4 : 5.8}" ry="9.4" fill="${bellyFill}"/>
            ${isTabby ? `<path d="M 16.4 42.0 Q 20.6 44.0 18.0 47.4 M 15.6 48.2 Q 19.8 50.0 17.6 53.2" stroke="${stripeColor}" stroke-width="2.1" stroke-linecap="round" fill="none"/>` : ""}
            ${isCalico ? `<ellipse cx="20.6" cy="45.2" rx="5.2" ry="4.4" fill="#F2B478"/><ellipse cx="23.4" cy="52.6" rx="4.0" ry="3.2" fill="#4A4342"/>` : ""}

            <g class="cat-scratch-paw-b">
              <rect x="35.8" y="38.2" width="14.2" height="6.2" rx="3.1" fill="${farPawFill}" stroke="${ink}" stroke-width="1.9"/>
              <path d="M 50.0 39.4 L 52.8 38.6 M 50.2 41.2 L 53.0 41.2 M 50.0 43.0 L 52.8 43.6" stroke="${ink}" stroke-width="1.4" stroke-linecap="round"/>
            </g>
            <g class="cat-scratch-paw-a">
              <rect x="36.4" y="44.2" width="14.2" height="6.2" rx="3.1" fill="${pawFill}" stroke="${ink}" stroke-width="1.9"/>
              <path d="M 50.4 45.4 L 53.2 44.6 M 50.6 47.2 L 53.4 47.2 M 50.4 49.0 L 53.2 49.6" stroke="${ink}" stroke-width="1.4" stroke-linecap="round"/>
            </g>

            <g transform="translate(3.0, 2.0) scale(0.84)">
              <path d="${HEAD_34_D}" fill="${headFill}"/>
              <g clip-path="url(#${cid}_h34)">${renderHeadCoat(2.4)}</g>
              <path d="M 18.6 18.8 C 18.0 15.6, 18.4 13.6, 20.0 13.3 C 21.5 13.0, 23.6 14.6, 24.4 16.5 Z" fill="${earInner}"/>
              <path d="M 45.6 18.8 C 46.4 15.6, 46.0 13.8, 44.6 13.5 C 43.2 13.2, 41.2 14.8, 40.4 16.6 Z" fill="${earInner}"/>
              <path d="${HEAD_34_D}" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>
              <ellipse cx="26.0" cy="32.6" rx="3.0" ry="1.7" fill="#F8A8B6" opacity="0.78"/>
              <ellipse cx="46.2" cy="32.4" rx="2.5" ry="1.6" fill="#F8A8B6" opacity="0.78"/>
              ${renderCuteEye(30.4, 28.8, 2.4)}
              ${renderCuteEye(43.2, 28.8, 2.25)}
              <path d="M 34.4 31.2 Q 35.8 33.0 37.2 31.0 Q 38.6 33.0 40.0 31.2" fill="none" stroke="${ink}" stroke-width="1.8" stroke-linecap="round"/>
            </g>
          </g>

          <g class="cat-scratch-marks" stroke="#E0782D" stroke-width="1.9" stroke-linecap="round">
            <line x1="55.2" y1="34.5" x2="58.0" y2="40.5"/>
            <line x1="57.2" y1="41.5" x2="54.8" y2="48.0"/>
            <line x1="55.6" y1="49.0" x2="58.2" y2="54.5"/>
          </g>
        </g>

        <!-- 10. 側面拱背、尾巴垂直豎起、顫抖兩下 -->
        <g class="cat-pose-arch">
          <ellipse cx="32" cy="67.2" rx="20" ry="3.8" fill="#6E594E" opacity="0.22"/>
          <g class="cat-arch-wrap">
            <!-- 垂直豎直的尾巴 -->
            <path d="M 15.8 46.2 C 13.2 34.8, 13.6 24.4, 15.8 16.6 C 16.8 13.8, 20.2 14.6, 19.6 17.6 C 18.0 25.0, 18.0 34.2, 20.0 44.4"
                  fill="${tailFill}" stroke="${ink}" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round"/>
            ${isTux ? `<circle cx="17.6" cy="16.0" r="2.6" fill="#FFFDF9" stroke="${ink}" stroke-width="1.4"/>` : ""}
            ${isCalico ? `<circle cx="17.6" cy="16.0" r="2.4" fill="#F2B478" stroke="${ink}" stroke-width="1.3"/>` : ""}

            <rect x="14.4" y="48.0" width="6.2" height="18.6" rx="3.1" fill="${farPawFill}" stroke="${ink}" stroke-width="2"/>
            <rect x="19.6" y="49.0" width="6.2" height="17.6" rx="3.1" fill="${pawFill}" stroke="${ink}" stroke-width="2"/>
            <rect x="35.6" y="49.0" width="6.2" height="17.6" rx="3.1" fill="${farPawFill}" stroke="${ink}" stroke-width="2"/>
            <rect x="40.2" y="48.0" width="6.2" height="18.6" rx="3.1" fill="${pawFill}" stroke="${ink}" stroke-width="2"/>

            <!-- 高高拱起的圓背 -->
            <path d="${isFat
              ? "M 13.6 50.6 C 16.8 25.4, 39.2 25.4, 45.4 49.8 C 39.2 59.0, 20.0 59.0, 13.6 50.6 Z"
              : "M 14.6 50.0 C 17.8 27.2, 38.4 27.2, 44.2 49.4 C 37.6 45.6, 22.8 45.6, 14.6 50.0 Z"}"
                  fill="${bodyFill}" stroke="${ink}" stroke-width="2.15" stroke-linejoin="round"/>
            ${isFat ? `<ellipse cx="29.6" cy="53.6" rx="11.2" ry="4.4" fill="${bellyFill}"/>` : ""}
            ${isTabby ? `<path d="M 22.6 33.4 Q 25.2 38.4 23.0 43.2 M 28.8 31.8 Q 31.4 37.2 29.2 42.4 M 34.8 33.4 Q 37.2 38.4 35.4 42.8" stroke="${stripeColor}" stroke-width="2.1" stroke-linecap="round" fill="none"/>` : ""}
            ${isCalico ? `<ellipse cx="24.2" cy="39.4" rx="5.2" ry="4.0" fill="#F2B478"/><ellipse cx="33.8" cy="37.2" rx="4.6" ry="3.6" fill="#4A4342"/>` : ""}

            <!-- 微微壓低的圓圓大頭 -->
            <g transform="translate(17.5, 22.5) scale(0.76)">
              <path d="${HEAD_34_D}" fill="${headFill}"/>
              <g clip-path="url(#${cid}_h34)">${renderHeadCoat(2.4)}</g>
              <path d="M 18.6 18.8 C 18.0 15.6, 18.4 13.6, 20.0 13.3 C 21.5 13.0, 23.6 14.6, 24.4 16.5 Z" fill="${earInner}"/>
              <path d="M 45.6 18.8 C 46.4 15.6, 46.0 13.8, 44.6 13.5 C 43.2 13.2, 41.2 14.8, 40.4 16.6 Z" fill="${earInner}"/>
              <path d="${HEAD_34_D}" fill="none" stroke="${ink}" stroke-width="2.7" stroke-linejoin="round"/>
              <ellipse cx="26.0" cy="32.6" rx="3.2" ry="1.8" fill="#F8A8B6" opacity="0.78"/>
              <ellipse cx="46.2" cy="32.4" rx="2.6" ry="1.7" fill="#F8A8B6" opacity="0.78"/>
              ${renderCuteEye(30.4, 28.8, 2.5)}
              ${renderCuteEye(43.2, 28.8, 2.35)}
              <path d="M 34.4 31.2 Q 35.8 33.0 37.2 31.0 Q 38.6 33.0 40.0 31.2" fill="none" stroke="${ink}" stroke-width="2.0" stroke-linecap="round"/>
            </g>
          </g>
        </g>

        <!-- 11. 側面屁股翹高、尾巴豎起、前胸貼地伸懶腰 -->
        <g class="cat-pose-stretch">
          <ellipse cx="32" cy="67.2" rx="23" ry="3.8" fill="#6E594E" opacity="0.22"/>
          <g class="cat-stretch-wrap">
            <!-- 豎直朝天的尾巴 -->
            <path d="M 13.4 38.6 C 11.0 29.2, 11.6 21.6, 14.6 16.8 C 16.0 14.6, 19.2 15.8, 18.0 18.8 C 16.0 23.4, 15.8 30.0, 17.6 37.6"
                  fill="${tailFill}" stroke="${ink}" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round"/>
            ${isTux ? `<circle cx="16.2" cy="16.6" r="2.5" fill="#FFFDF9" stroke="${ink}" stroke-width="1.4"/>` : ""}
            ${isCalico ? `<circle cx="16.2" cy="16.6" r="2.3" fill="#F2B478" stroke="${ink}" stroke-width="1.3"/>` : ""}

            <!-- 站直撐起高屁股的後腳 -->
            <rect x="10.8" y="43.8" width="6.4" height="22.8" rx="3.2" fill="${farPawFill}" stroke="${ink}" stroke-width="2"/>
            <rect x="16.2" y="45.2" width="6.4" height="21.4" rx="3.2" fill="${pawFill}" stroke="${ink}" stroke-width="2"/>

            <!-- 往前伸直的雙手 -->
            <rect x="39.4" y="60.4" width="19.6" height="5.8" rx="2.9" fill="${farPawFill}" stroke="${ink}" stroke-width="2"/>
            <rect x="42.2" y="61.6" width="19.4" height="5.6" rx="2.8" fill="${pawFill}" stroke="${ink}" stroke-width="2"/>

            <!-- 翹高屁股往低壓前胸傾斜的身軀 -->
            <path d="${isFat
              ? "M 10.8 42.4 C 13.4 31.8, 24.8 33.2, 33.2 41.8 C 39.6 48.2, 44.4 53.4, 45.0 60.8 C 45.2 65.2, 37.0 66.8, 30.4 64.8 C 20.0 61.8, 9.0 52.2, 10.8 42.4 Z"
              : "M 11.6 42.8 C 13.8 33.6, 24.0 35.2, 32.0 43.6 C 38.2 50.0, 43.4 54.6, 44.0 61.0 C 44.2 64.8, 36.8 65.6, 31.2 62.8 C 21.8 58.2, 10.0 50.6, 11.6 42.8 Z"}"
                  fill="${bodyFill}" stroke="${ink}" stroke-width="2.15" stroke-linejoin="round"/>
            <ellipse cx="${isFat ? 30.0 : 31.2}" cy="60.6" rx="${isFat ? 11.0 : 7.6}" ry="${isFat ? 4.6 : 3.2}" transform="rotate(14 30.6 60.6)" fill="${bellyFill}"/>
            ${isTabby ? `<path d="M 20.2 40.4 Q 23.6 44.4 21.6 48.6 M 27.0 44.4 Q 30.4 48.6 28.4 52.8 M 33.4 49.0 Q 36.2 52.6 34.4 56.0" stroke="${stripeColor}" stroke-width="2.1" stroke-linecap="round" fill="none"/>` : ""}
            ${isCalico ? `<ellipse cx="21.4" cy="44.2" rx="5.4" ry="4.0" fill="#F2B478"/><ellipse cx="30.8" cy="50.4" rx="4.4" ry="3.4" fill="#4A4342"/>` : ""}

            <!-- 貼低享受伸展的瞇眼圓頭 -->
            <g transform="translate(15.2, 33.5) scale(0.75)">
              <path d="${HEAD_34_D}" fill="${headFill}"/>
              <g clip-path="url(#${cid}_h34)">${renderHeadCoat(2.4)}</g>
              <path d="M 18.6 18.8 C 18.0 15.6, 18.4 13.6, 20.0 13.3 C 21.5 13.0, 23.6 14.6, 24.4 16.5 Z" fill="${earInner}"/>
              <path d="M 45.6 18.8 C 46.4 15.6, 46.0 13.8, 44.6 13.5 C 43.2 13.2, 41.2 14.8, 40.4 16.6 Z" fill="${earInner}"/>
              <path d="${HEAD_34_D}" fill="none" stroke="${ink}" stroke-width="2.7" stroke-linejoin="round"/>
              <ellipse cx="26.0" cy="33.0" rx="3.4" ry="1.9" fill="#F8A8B6" opacity="0.82"/>
              <ellipse cx="46.2" cy="32.8" rx="2.8" ry="1.8" fill="#F8A8B6" opacity="0.82"/>
              <path d="M 27.6 29.2 Q 30.4 31.8 33.2 29.2" fill="none" stroke="${ink}" stroke-width="2.3" stroke-linecap="round"/>
              <path d="M 40.6 29.2 Q 43.2 31.8 45.6 29.2" fill="none" stroke="${ink}" stroke-width="2.3" stroke-linecap="round"/>
              <path d="M 34.4 32.0 Q 37.2 34.6 40.0 32.0" fill="none" stroke="${ink}" stroke-width="2.0" stroke-linecap="round"/>
            </g>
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
    `;

    const vw = window.innerWidth || 390;
    const startPositions = [vw * 0.08, vw * 0.28, vw * 0.48, vw * 0.68, vw * 0.84];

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
