(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  const THEME_ID = "mystic-wizard";
  const TRIGGER_PROBABILITY = 1; // 100% 必觸發（日後調整機率請改此值，範圍 0～1，例如 0.4 為 40%）
  const ENABLE_ANTI_FARM = false; // 防刷開關：測試期設為 false；正式上線改回 true

  const BG_MEDIA = {
    enabled: true,
    video: "themes/mystic-wizard/bg.mp4",
    poster: "themes/mystic-wizard/bg-poster.jpg",
    hideSvgSceneOnVideo: true
  };
  const MAGIC_VIDEO = {
    src: "themes/mystic-wizard/video_1.webm?v=2", // 影片請放在 themes/mystic-wizard/ 資料夾內（更新影片時請遞增 v 版本號）
    introStart: 0.0,       // 影片淡入起始秒數（開頭已清除殘影，直接從頭播放飛入）
    flyStartAt: 2.1,       // 圖章起飛往魔法師身上飛去的影片時間點（約 3.0s 抵達正面轉身後的魔法師）
    loopStart: 7.65,       // 兩頂帽子出現且星塵完全散去後的倒轉循環起點
    loopEnd: 8.45,         // 倒轉循環終點（7.65s ⇄ 8.45s，避開 7.4s 前殘留星塵與 8.6s 閉眼轉頭）
    wizardPoint: { x: 0.49, y: 0.51 },
    hats: {
      left: {
        start: 8.65,       // 左帽開啟起點
        revealAt: 9.15,    // 左帽全開處（猜對時顯示發光 SVG 圖章）
        holdAt: 9.85,      // 猜對定格時間點
        wrongEnd: 10.9,    // 猜錯播完帽子蓋回結束點
        point: { x: 0.24, y: 0.62 }
      },
      right: {
        start: 12.4,       // 右帽開啟起點（跳過左帽）
        revealAt: 12.9,    // 右帽全開處（猜對時顯示發光 SVG 圖章）
        holdAt: 13.6,      // 猜對定格時間點
        wrongEnd: 14.45,   // 猜錯播完帽子蓋回結束點
        point: { x: 0.75, y: 0.62 }
      }
    }
  };
  const MAGIC_AUDIO = {
    enabled: true,
    src: "themes/mystic-wizard/magic_bgm.mp3?v=1", // 請將下載的配樂命名為 magic_bgm.mp3 放入 themes/mystic-wizard/
    volume: 0.72,          // 背景配樂音量（0～1）
    sfxVolume: 0.55,       // 互動音效音量（0～1）
    startAt: 7.6,          // 一蓋章立即從此處開播，不循環一路順播
    correctStart: 142.0,   // 猜對圖章現身時切入的強重音起點（2 分 22 秒）
    correctCrossfade: 0.08,// 切入強重音時的極短交疊，保留重音衝擊力
    wrongStart: 147.0,     // 猜錯打開帽子時熔接的結尾起點（2 分 27 秒）
    wrongCrossfade: 0.28,  // 猜錯熔接結尾段的交疊秒數
    timeoutAt: 147.0,      // 音樂播到此秒數（2 分 27 秒）仍未選帽，自動淡出並歸還圖章
    fadeOutSec: 0.65       // 異常中斷時的淡出秒數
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
  let floatingWizardCtrl = null;
  let magicAudioCtx = null;
  let cachedMagicAudioBuffer = null;
  let magicAudioLoadPromise = null;
  let cachedMagicAudioRaw = null;
  let magicAudioRawPromise = null;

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
        color: #f6d77a;
        text-shadow: 0 0 8px rgba(185, 154, 210, 0.72);
        opacity: 0.55;
        animation: mwAmbientFloat var(--dur, 7s) ease-in-out var(--delay, 0s) infinite;
      }
      @keyframes mwAmbientFloat {
        0%, 100% { transform: translateY(0) scale(0.92) rotate(0deg); opacity: 0.28; }
        50% { transform: translateY(-10px) scale(1.12) rotate(14deg); opacity: 0.78; }
      }

      /* 自訂設定按鈕：無圓框放大版魔法帽直接當按鈕 */
      html[data-theme="${THEME_ID}"] #btn-open-settings > svg:not(.mw-gear-svg),
      html[data-theme="${THEME_ID}"] .inline-gear-icon > svg:not(.mw-gear-svg) {
        display: none;
      }
      .mw-gear-svg {
        display: none;
        width: 100%;
        height: 100%;
        overflow: visible;
      }
      html[data-theme="${THEME_ID}"] #btn-open-settings .mw-gear-svg {
        display: block;
        filter: drop-shadow(0 3px 6px rgba(10, 8, 28, 0.58)) drop-shadow(0 0 8px rgba(246, 215, 122, 0.35));
      }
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

      /* 魔法加碼泡泡變出特效（放慢平滑展開） */
      .task-item.mw-bonus-appear {
        animation: mwBonusTaskPop 1.75s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }
      @keyframes mwBonusTaskPop {
        0% { opacity: 0; transform: scale(0.45) translateY(-14px); }
        55% { opacity: 1; transform: scale(1.04) translateY(2px); }
        100% { opacity: 1; transform: scale(1) translateY(0); }
      }
      /* 魔法加碼圖章延遲緩慢蓋入特效 */
      .stamp-box.mw-bonus-stamp-pending .stamp-anim {
        opacity: 0 !important;
        transform: scale(0.15) rotate(-24deg) !important;
      }
      .stamp-box.mw-bonus-stamp-reveal .stamp-anim {
        animation: mwBonusStampReveal 1.1s cubic-bezier(0.2, 1.28, 0.35, 1) forwards;
      }
      @keyframes mwBonusStampReveal {
        0% { opacity: 0; transform: scale(0.15) rotate(-24deg); }
        62% { opacity: 1; transform: scale(1.2) rotate(7deg); }
        100% { opacity: 1; transform: scale(1) rotate(0deg); }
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
      /* 互動影片舞台層 */
      .mw-video-backdrop {
        position: absolute;
        inset: 0;
        background: #141226;
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0;
        transition: opacity 0.42s ease;
        pointer-events: none;
      }
      .mw-video-backdrop.is-visible {
        opacity: 1;
        pointer-events: auto;
      }
      .mw-video-frame {
        position: relative;
        overflow: hidden;
        flex-shrink: 0;
      }
      .mw-show-video {
        width: 100%;
        height: 100%;
        display: block;
        object-fit: fill;
        pointer-events: none;
      }
      .mw-video-overlay {
        position: absolute;
        inset: 0;
        pointer-events: none;
      }

      /* 兩頂魔法帽點擊感應熱區（依影片實際比例對齊左右帽） */
      .mw-hat-hotspot {
        position: absolute;
        border: 2.5px dashed rgba(253, 224, 122, 0);
        border-radius: 50%;
        background: transparent;
        padding: 0;
        pointer-events: none;
        opacity: 0;
        transition: opacity 0.26s ease, transform 0.16s ease;
        -webkit-tap-highlight-color: transparent;
      }
      .mw-hat-left {
        left: 7%;
        top: 52%;
        width: 36%;
        height: 17%;
      }
      .mw-hat-right {
        left: 55%;
        top: 52%;
        width: 36%;
        height: 17%;
      }
      .mw-hat-hotspot.is-selectable {
        pointer-events: auto;
        cursor: pointer;
        opacity: 1;
        border-color: rgba(253, 224, 122, 0.85);
        box-shadow: 0 0 22px rgba(250, 204, 72, 0.55), inset 0 0 18px rgba(253, 224, 122, 0.25);
        animation: mwHotspotPulse 1.35s ease-in-out infinite;
      }
      .mw-hat-hotspot.is-selectable:active {
        transform: scale(0.92);
      }
      @keyframes mwHotspotPulse {
        0%, 100% { transform: scale(0.97); box-shadow: 0 0 16px rgba(250, 204, 72, 0.45), inset 0 0 12px rgba(253, 224, 122, 0.2); }
        50% { transform: scale(1.04); box-shadow: 0 0 28px rgba(253, 224, 122, 0.88), inset 0 0 22px rgba(253, 224, 122, 0.35); }
      }

      /* 影片下方引導提示氣泡 */
      .mw-speech-pill {
        position: fixed;
        left: 50%;
        bottom: max(28px, env(safe-area-inset-bottom, 20px));
        transform: translate(-50%, 12px) scale(0.92);
        background: linear-gradient(135deg, #49316f 0%, #271d4d 100%);
        color: #fff0b8;
        border: 2.5px solid #f6d77a;
        border-radius: 999px;
        padding: 9px 22px;
        font-size: 16px;
        font-weight: 900;
        letter-spacing: 0.4px;
        box-shadow: 0 8px 22px rgba(12, 10, 34, 0.65), 0 0 18px rgba(185, 154, 210, 0.52);
        opacity: 0;
        transition: opacity 0.28s ease, transform 0.28s cubic-bezier(0.22, 1.2, 0.36, 1);
        text-align: center;
        max-width: 90vw;
        white-space: nowrap;
        pointer-events: none;
        z-index: 368;
      }
      .mw-speech-pill.is-show {
        opacity: 1;
        transform: translate(-50%, 0) scale(1);
      }

      /* SVG 繪製的圖章發光光環 */
      .mw-stamp-glow-aura {
        position: absolute;
        inset: -38px;
        pointer-events: none;
        z-index: 1;
      }
      .mw-stamp-glow-svg {
        width: 100%;
        height: 100%;
        display: block;
        overflow: visible;
      }
      .mw-glow-rays {
        transform-origin: 60px 60px;
        animation: mwGlowSpin 5.5s linear infinite;
      }
      .mw-glow-ring {
        transform-origin: 60px 60px;
        animation: mwGlowPulse 1.15s ease-in-out infinite;
      }
      .mw-stamp-core {
        position: relative;
        z-index: 2;
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .mw-flying-stamp.is-pop-in {
        animation: mwStampGlowPop 0.42s cubic-bezier(0.2, 1.35, 0.35, 1) forwards;
      }
      @keyframes mwGlowSpin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      @keyframes mwGlowPulse {
        0%, 100% { transform: scale(0.92); opacity: 0.8; }
        50% { transform: scale(1.08); opacity: 1; }
      }
      @keyframes mwStampGlowPop {
        0% { transform: scale(0.2) rotate(-18deg); opacity: 0; }
        72% { transform: scale(1.18) rotate(6deg); opacity: 1; }
        100% { transform: scale(1) rotate(0deg); opacity: 1; }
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
      /* 猜對恭喜視窗（SVG 雕花卡片＋魔法消散特效） */
      .mw-victory-overlay {
        position: fixed;
        inset: 0;
        z-index: 380;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
        padding: 20px;
      }
      .mw-victory-card {
        position: relative;
        width: min(312px, 84vw);
        aspect-ratio: 320 / 214;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        will-change: transform, opacity, filter;
        animation: mwVictoryPopIn 0.9s cubic-bezier(0.2, 1.32, 0.36, 1) forwards;
      }
      .mw-victory-bg-svg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        overflow: visible;
        filter: drop-shadow(0 14px 30px rgba(10, 6, 30, 0.78)) drop-shadow(0 0 22px rgba(246, 215, 122, 0.38));
      }
      .mw-victory-content {
        position: relative;
        z-index: 2;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        padding: 16px 24px 12px;
        gap: 6px;
      }
      .mw-victory-stamp-wrap {
        width: 64px;
        height: 64px;
        margin-bottom: 2px;
        filter: drop-shadow(0 0 12px rgba(253, 224, 122, 0.85));
      }
      .mw-victory-title {
        font-size: 22px;
        font-weight: 900;
        letter-spacing: 1.5px;
        color: #fff3bd;
        text-shadow: 0 2px 10px rgba(20, 10, 48, 0.9), 0 0 14px rgba(246, 215, 122, 0.65);
        line-height: 1.2;
      }
      .mw-victory-sub {
        font-size: 15px;
        font-weight: 800;
        letter-spacing: 0.6px;
        color: #f4e6ff;
        text-shadow: 0 2px 8px rgba(18, 10, 42, 0.88);
        line-height: 1.3;
      }
      @keyframes mwVictoryPopIn {
        0% { opacity: 0; transform: scale(0.62) translateY(18px); }
        70% { opacity: 1; transform: scale(1.04) translateY(-3px); }
        100% { opacity: 1; transform: scale(1) translateY(0); }
      }
      .mw-dissolve-spark {
        position: fixed;
        pointer-events: none;
        z-index: 385;
        will-change: transform, opacity;
        animation: mwDissolveMote var(--d-dur, 980ms) cubic-bezier(0.18, 0.72, 0.32, 1) var(--d-delay, 0ms) forwards;
      }
      @keyframes mwDissolveMote {
        0% { opacity: 0; transform: translate3d(0, 0, 0) scale(0.35) rotate(0deg); }
        22% { opacity: 1; transform: translate3d(calc(var(--dx) * 0.25), calc(var(--dy) * 0.22), 0) scale(1.15) rotate(35deg); }
        100% { opacity: 0; transform: translate3d(var(--dx), var(--dy), 0) scale(0.15) rotate(145deg); }
      }
      /* === 漂浮互動紙娃娃小魔法師 === */
      .mw-wizard-layer {
        position: fixed;
        inset: 0;
        z-index: 45;
        pointer-events: none;
        overflow: hidden;
        opacity: 0;
        transition: opacity 0.35s ease;
      }
      html[data-theme="${THEME_ID}"] .mw-wizard-layer.is-ready {
        opacity: 1;
      }
      body.mw-stage-lock .mw-wizard-layer,
      body.midnight-lock .mw-wizard-layer {
        opacity: 0 !important;
        pointer-events: none !important;
      }
      .mw-wizard-actor {
        position: fixed;
        left: 0;
        top: 0;
        width: 220px;
        height: 260px;
        margin-left: -110px;
        margin-top: -130px;
        pointer-events: none;
        will-change: transform;
        transform-origin: center center;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
      }
      .mw-wizard-rig {
        position: relative;
        width: 220px;
        height: 260px;
        pointer-events: none;
      }
      .mw-wizard-rig.is-angry {
        animation: mwWizardAngryShake 0.36s ease-in-out 2;
      }
      .mw-wizard-rig.is-happy-pop {
        animation: mwWizardHappyBounce 0.52s cubic-bezier(0.22, 1.4, 0.36, 1);
      }
      @keyframes mwWizardAngryShake {
        0%, 100% { transform: translateX(0) rotate(0deg); }
        25% { transform: translateX(-5px) rotate(-3.5deg); }
        75% { transform: translateX(5px) rotate(3.5deg); }
      }
      @keyframes mwWizardHappyBounce {
        0% { transform: scale(1) translateY(0); }
        40% { transform: scale(1.08, 0.94) translateY(-10px); }
        72% { transform: scale(0.97, 1.04) translateY(2px); }
        100% { transform: scale(1) translateY(0); }
      }
      .mw-wp-img {
        position: absolute;
        display: block;
        pointer-events: none;
        user-select: none;
        -webkit-user-drag: none;
      }
      .mw-wp-group {
        position: absolute;
        pointer-events: none;
        will-change: transform;
      }
      .mw-wizard-turn-img {
        position: absolute;
        left: 10px;
        top: 6px;
        width: 200px;
        height: 248px;
        object-fit: contain;
        display: none;
        pointer-events: none;
        user-select: none;
        -webkit-user-drag: none;
        transform: scale(0.909);
        transform-origin: center center;        
      }
      .mw-wizard-hit {
        position: absolute;
        pointer-events: auto;
        touch-action: none;
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
        user-select: none;
        -webkit-user-select: none;
      }
      .mw-wizard-hit-head {
        left: 34px;
        top: 10px;
        width: 152px;
        height: 138px;
        border-radius: 50%;
        z-index: 22;
      }
      .mw-wizard-hit-body {
        left: 56px;
        top: 142px;
        width: 108px;
        height: 112px;
        border-radius: 42px;
        z-index: 20;
      }
      .mw-wizard-hit-staff {
        left: 146px;
        top: 98px;
        width: 78px;
        height: 144px;
        border-radius: 36px;
        z-index: 28;
        cursor: grab;
      }
      .mw-wizard-hit-staff:active {
        cursor: grabbing;
      }
      .mw-wizard-hit-orb {
        left: 14px;
        top: 112px;
        width: 64px;
        height: 64px;
        border-radius: 50%;
        z-index: 28;
        cursor: grab;
      }
      .mw-wizard-hit-orb:active {
        cursor: grabbing;
      }
      .mw-wizard-free-staff {
        position: fixed;
        left: 0;
        top: 0;
        z-index: 52;
        pointer-events: auto;
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
        -webkit-user-drag: none;
        filter: drop-shadow(0 8px 16px rgba(246, 215, 122, 0.55));
        will-change: transform;
      }
      .mw-wizard-glitter-layer {
        position: fixed;
        left: 0;
        top: 0;
        width: 0;
        height: 0;
        z-index: 48;
        pointer-events: none;
        overflow: visible;
      }
      .mw-wizard-glitter-svg {
        position: absolute;
        left: 0;
        top: 0;
        pointer-events: none;
        will-change: transform, opacity;
        filter: drop-shadow(0 0 5px var(--g-glow, rgba(246, 215, 122, 0.85)));
        opacity: 0;
        animation: mwWizardGlitterFall var(--g-dur, 1250ms) cubic-bezier(0.22, 0.62, 0.36, 1) var(--g-delay, 0ms) forwards;
      }
      @keyframes mwWizardGlitterFall {
        0% {
          opacity: 0;
          transform: translate3d(var(--gx0, 0px), var(--gy0, 0px), 0) scale(0.25) rotate(0deg);
        }
        18% {
          opacity: 1;
          transform: translate3d(calc(var(--gx0, 0px) + var(--g-sway, 8px)), calc(var(--gy0, 0px) + 20px), 0) scale(1.12) rotate(45deg);
        }
        58% {
          opacity: 0.92;
          transform: translate3d(calc(var(--gx0, 0px) - var(--g-sway, 8px)), calc(var(--gy0, 0px) + var(--g-drop, 120px) * 0.6), 0) scale(0.92) rotate(130deg);
        }
        100% {
          opacity: 0;
          transform: translate3d(calc(var(--gx0, 0px) + var(--g-drift, 6px)), calc(var(--gy0, 0px) + var(--g-drop, 120px)), 0) scale(0.18) rotate(220deg);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .mw-ambient-star,
        .mw-hat-hotspot.is-selectable,
        .mw-glow-rays,
        .mw-glow-ring {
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

  function getStampGlowSVG() {
    const seq = ++stampSeq;
    const rays = [];
    for (let i = 0; i < 12; i++) {
      const deg = i * 30;
      const len = i % 2 === 0 ? 54 : 44;
      const w = i % 2 === 0 ? 3.2 : 2;
      rays.push(`<path d="M 60 ${60 - len} L ${60 + w} 60 L ${60 - w} 60 Z" fill="url(#mw_gl_ray_${seq})" transform="rotate(${deg} 60 60)" />`);
    }
    return `
      <svg class="mw-stamp-glow-svg" viewBox="0 0 120 120" aria-hidden="true">
        <defs>
          <radialGradient id="mw_gl_bg_${seq}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="1" />
            <stop offset="32%" stop-color="#fff0a6" stop-opacity="0.95" />
            <stop offset="64%" stop-color="#f5b841" stop-opacity="0.48" />
            <stop offset="100%" stop-color="#c38ef0" stop-opacity="0" />
          </radialGradient>
          <linearGradient id="mw_gl_ray_${seq}" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stop-color="#fff8d6" stop-opacity="0" />
            <stop offset="45%" stop-color="#fde07a" stop-opacity="0.85" />
            <stop offset="100%" stop-color="#ffffff" stop-opacity="0.95" />
          </linearGradient>
        </defs>
        <circle class="mw-glow-ring" cx="60" cy="60" r="56" fill="url(#mw_gl_bg_${seq})" />
        <g class="mw-glow-rays">${rays.join("")}</g>
        <circle class="mw-glow-ring" cx="60" cy="60" r="34" fill="none" stroke="#fff4b8" stroke-width="2.2" stroke-dasharray="6 5" />
        <path d="M 22 26 L 24 31 L 29 33 L 24 35 L 22 40 L 20 35 L 15 33 L 20 31 Z" fill="#fff7cc" />
        <path d="M 98 28 L 99.8 32.2 L 104 34 L 99.8 35.8 L 98 40 L 96.2 35.8 L 92 34 L 96.2 32.2 Z" fill="#fde07a" />
        <path d="M 94 86 L 96 90.5 L 100.5 92.5 L 96 94.5 L 94 99 L 92 94.5 L 87.5 92.5 L 92 90.5 Z" fill="#fff7cc" />
        <path d="M 24 84 L 25.5 87.8 L 29.5 89.5 L 25.5 91.2 L 24 95 L 22.5 91.2 L 18.5 89.5 L 22.5 87.8 Z" fill="#d8b4fe" />
      </svg>`;
  }

  function getSettingsHatSVG() {
    return `
      <svg class="mw-gear-svg" viewBox="0 0 100 100" aria-hidden="true">
        <!-- 放大版滿版魔法帽直接當設定按鈕（無外圓框） -->
        <path d="M 4 76 Q 50 58 96 76 Q 50 93 4 76 Z" fill="#49316f" stroke="#f6d77a" stroke-width="3.6" stroke-linejoin="round" />
        <path d="M 10 75 Q 50 62 90 75 Q 50 87 10 75 Z" fill="#68458d" />
        <path d="M 22 72 C 28 45, 42 18, 66 8 C 75 5, 83 12, 77 21 C 71 29, 75 50, 81 72 Z" fill="#68458d" stroke="#f6d77a" stroke-width="3.6" stroke-linejoin="round" />
        <path d="M 25 71 C 30 48, 42 24, 62 13 C 54 32, 52 52, 55 71 Z" fill="#49316f" opacity="0.55" />
        <path d="M 23 63 Q 52 56 79 63 L 81 73 Q 52 67 22 73 Z" fill="#d6a84f" stroke="#191735" stroke-width="2.6" stroke-linejoin="round" />
        <path d="M 27 65 Q 52 59 76 65" fill="none" stroke="#fff0b8" stroke-width="2.2" stroke-linecap="round" opacity="0.85" />
        <polygon points="51,48 54.8,56.5 64,57.4 57,63.2 59.2,72.2 51,67.4 42.8,72.2 45,63.2 38,57.4 47.2,56.5" fill="#f6d77a" stroke="#191735" stroke-width="2.2" stroke-linejoin="round" />
        <circle cx="77" cy="15" r="4.5" fill="#fff0b8" stroke="#d6a84f" stroke-width="1.8" />
        <path d="M 17 26 L 19.6 32.8 L 26.4 35.4 L 19.6 38 L 17 44.8 L 14.4 38 L 7.6 35.4 L 14.4 32.8 Z" fill="#f6d77a" />
        <path d="M 87 38 L 88.8 42.4 L 93.2 44.2 L 88.8 46 L 87 50.4 L 85.2 46 L 80.8 44.2 L 85.2 42.4 Z" fill="#b99ad2" />
        <circle cx="31" cy="20" r="2.6" fill="#fff0b8" />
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
            <stop offset="0%" stop-color="#fff0b8" />
            <stop offset="48%" stop-color="#f6d77a" />
            <stop offset="100%" stop-color="#d6a84f" />
          </linearGradient>
        </defs>
        <g${transformAttr ? ` transform="${transformAttr}"` : ""}>
          <path d="M 3.5 4.2 L 21 3.2 L 21 17.5 L 17.5 17.5 L 17.5 21 L 3.2 21 Z"
            fill="#49316f" stroke="#191735" stroke-width="2.1" stroke-linejoin="round" />
          <path d="M 39 3 C 41.5 3, 41.8 6.4, 39.6 9.4 C 35 15.2, 28 16.5, 23.6 21 C 19.2 25.5, 15.2 35, 9.4 39.6 C 6.4 41.8, 3 41.5, 3 39 C 2.8 25.4, 5.2 15.4, 10.4 10.4 C 15.4 5.2, 25.4 2.8, 39 3 Z"
            fill="url(#${gid}_g)" stroke="#191735" stroke-width="2" stroke-linejoin="round" />
          <circle cx="16.5" cy="16.5" r="7.5" fill="#68458d" stroke="#191735" stroke-width="1.8" />
          <path d="M 16.5 11.2 Q 17.6 15.4, 21.8 16.5 Q 17.6 17.6, 16.5 21.8 Q 15.4 17.6, 11.2 16.5 Q 15.4 15.4, 16.5 11.2 Z"
            fill="#fff0b8" stroke="#191735" stroke-width="1.1" stroke-linejoin="round" />
          <circle cx="34.5" cy="7.2" r="2.2" fill="#b99ad2" stroke="#191735" stroke-width="1.1" />
          <circle cx="7.2" cy="34.5" r="2.2" fill="#b99ad2" stroke="#191735" stroke-width="1.1" />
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
            fill="#49316f" stroke="#191735" stroke-width="2.4" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 16 7 L 284 7" fill="none" stroke="#f6d77a" stroke-width="1.6" stroke-dasharray="14 8 3 8" stroke-linecap="round" />
        </svg>
        <svg class="wood-rail-bottom" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <path vector-effect="non-scaling-stroke" d="M 0 3 C 66 5, 138 1, 206 4 C 248 6, 278 2, 300 4 L 300 15 C 242 13, 178 17, 110 14 C 62 12, 26 16, 0 14 Z"
            fill="#3e2861" stroke="#191735" stroke-width="2.4" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 16 10 L 284 10" fill="none" stroke="#d6a84f" stroke-width="1.5" stroke-dasharray="14 8 3 8" stroke-linecap="round" />
        </svg>
        <svg class="wood-rail-left" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <path vector-effect="non-scaling-stroke" d="M 3 0 C 1 64, 5 132, 2 200 C 1 246, 4 278, 3 300 L 15 300 C 16 244, 12 178, 15 112 C 17 64, 13 28, 15 0 Z"
            fill="#49316f" stroke="#191735" stroke-width="2.4" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 8 16 L 8 284" fill="none" stroke="#f6d77a" stroke-width="1.5" stroke-dasharray="14 8 3 8" stroke-linecap="round" />
        </svg>
        <svg class="wood-rail-right" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <path vector-effect="non-scaling-stroke" d="M 3 0 C 5 66, 1 136, 4 204 C 6 248, 2 278, 4 300 L 15 300 C 13 242, 17 176, 14 108 C 12 62, 16 26, 14 0 Z"
            fill="#3e2861" stroke="#191735" stroke-width="2.4" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 10 16 L 10 284" fill="none" stroke="#d6a84f" stroke-width="1.5" stroke-dasharray="14 8 3 8" stroke-linecap="round" />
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
              <stop offset="0%" stop-color="#fff0b8" />
              <stop offset="50%" stop-color="#f6d77a" />
              <stop offset="100%" stop-color="#d6a84f" />
            </linearGradient>
          </defs>
          <path d="M 33 68 L 20 105 L 34 99 L 43 109 L 51 71 Z" fill="#49316f" stroke="#191735" stroke-width="3.4" stroke-linejoin="round" />
          <path d="M 63 68 L 76 105 L 62 99 L 53 109 L 45 71 Z" fill="#68458d" stroke="#191735" stroke-width="3.4" stroke-linejoin="round" />
          <circle cx="48" cy="51" r="32" fill="url(#mw_md_g_${seq})" stroke="#191735" stroke-width="3.6" />
          <circle cx="48" cy="51" r="24.5" fill="#fff6d6" stroke="#d6a84f" stroke-width="2.2" stroke-dasharray="4 3" />
          <path d="M 27 25 Q 48 18 69 25 Q 48 31 27 25 Z" fill="#49316f" stroke="#191735" stroke-width="2.8" stroke-linejoin="round" />
          <path d="M 36 23 C 39 12, 46 4, 57 3 C 60 3, 62 6, 59 9 C 56 12, 58 18, 61 23 Z" fill="#68458d" stroke="#191735" stroke-width="2.8" stroke-linejoin="round" />
          <path d="M 37 20 Q 48 17 60 20" fill="none" stroke="#f6d77a" stroke-width="3" stroke-linecap="round" />
          <text x="48" y="52" text-anchor="middle" dominant-baseline="central"
            fill="#191735" font-size="${fontSize}" font-weight="900"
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
              <stop offset="0%" stop-color="#68458d" />
              <stop offset="100%" stop-color="#352559" />
            </linearGradient>
          </defs>
          <path d="M 33 68 L 20 105 L 34 99 L 43 109 L 51 71 Z" fill="#3a2b5c" stroke="#191735" stroke-width="3.4" stroke-linejoin="round" />
          <path d="M 63 68 L 76 105 L 62 99 L 53 109 L 45 71 Z" fill="#4e3875" stroke="#191735" stroke-width="3.4" stroke-linejoin="round" />
          <circle cx="48" cy="51" r="32" fill="url(#mw_zm_${seq})" stroke="#191735" stroke-width="3.6" />
          <circle cx="48" cy="51" r="24.5" fill="#251d47" stroke="#b99ad2" stroke-width="2.2" stroke-dasharray="4 3" />
          <path d="M 41 16 C 45 11, 55 11, 57 18 C 52 15, 46 16, 41 16 Z" fill="#f6d77a" stroke="#191735" stroke-width="2" />
          <text x="48" y="52" text-anchor="middle" dominant-baseline="central"
            fill="#fff0b8" font-size="28" font-weight="900"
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
            <stop offset="0%" stop-color="#fff0b8" stop-opacity="1" />
            <stop offset="45%" stop-color="#f6d77a" stop-opacity="0.95" />
            <stop offset="76%" stop-color="#b99ad2" stop-opacity="0.48" />
            <stop offset="100%" stop-color="#b99ad2" stop-opacity="0" />
          </radialGradient>
        </defs>
        <circle cx="30" cy="30" r="24" fill="url(#${gid})" />
        <path d="M30 2 L35 23 L58 30 L35 37 L30 58 L25 37 L2 30 L25 23 Z" fill="#fff0b8" />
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
    grad.addColorStop(0, "#14122d");
    grad.addColorStop(0.52, "#191735");
    grad.addColorStop(1, "#241c4a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const glow1 = ctx.createRadialGradient(width * 0.16, height * 0.14, 10, width * 0.16, height * 0.14, width * 0.55);
    glow1.addColorStop(0, "rgba(104, 69, 141, 0.48)");
    glow1.addColorStop(1, "rgba(104, 69, 141, 0)");
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, width, height);

    const glow2 = ctx.createRadialGradient(width * 0.85, height * 0.35, 10, width * 0.85, height * 0.35, width * 0.5);
    glow2.addColorStop(0, "rgba(185, 154, 210, 0.24)");
    glow2.addColorStop(1, "rgba(185, 154, 210, 0)");
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    for (let y = 32; y < height; y += 92) {
      for (let x = 30; x < width; x += 96) {
        const ox = ((y / 92) % 2) * 38;
        const px = x + ox;
        if (px > width - 14) continue;
        ctx.fillStyle = (Math.floor(x + y) % 3 === 0) ? "rgba(185, 154, 210, 0.34)" : "rgba(246, 215, 122, 0.38)";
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
    ctx.shadowColor = "rgba(8, 6, 24, 0.45)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
    helpers.drawRoundRect(ctx, x, y, width, height, radius);
    const bgGrad = ctx.createLinearGradient(x, y, x + width, y + height);
    if (isSimple) {
      bgGrad.addColorStop(0, "#4b2d70");
      bgGrad.addColorStop(0.55, "#68458d");
      bgGrad.addColorStop(1, "#3c245a");
    } else {
      bgGrad.addColorStop(0, "#3c296e");
      bgGrad.addColorStop(0.56, "#49316f");
      bgGrad.addColorStop(1, "#2b1e4d");
    }
    ctx.fillStyle = bgGrad;
    ctx.fill();
    ctx.restore();

    ctx.save();
    helpers.drawRoundRect(ctx, x, y, width, height, radius);
    ctx.clip();
    ctx.fillStyle = isSimple ? "#e2c6f8" : "#f6d77a";
    ctx.fillRect(x, y, 6, height);

    const sx = x + width - 18;
    const sy = y + 16;
    ctx.fillStyle = isSimple ? "rgba(234, 216, 255, 0.42)" : "rgba(246, 215, 122, 0.45)";
    ctx.beginPath();
    ctx.moveTo(sx, sy - 6);
    ctx.quadraticCurveTo(sx + 1.4, sy - 1.4, sx + 6, sy);
    ctx.quadraticCurveTo(sx + 1.4, sy + 1.4, sx, sy + 6);
    ctx.quadraticCurveTo(sx - 1.4, sy + 1.4, sx - 6, sy);
    ctx.quadraticCurveTo(sx - 1.4, sy - 1.4, sx, sy - 6);
    ctx.fill();
    ctx.restore();

    helpers.drawRoundRect(ctx, x + 1, y + 1, width - 2, height - 2, radius - 1);
    ctx.strokeStyle = isSimple ? "#b99ad2" : "#d6a84f";
    ctx.lineWidth = 2;
    ctx.stroke();

    return isSimple
      ? {
          titleColor: "#fff0b8",
          metaColor: "#eee4fb",
          textShadowColor: "rgba(15, 10, 35, 0.7)",
          tagBg: "rgba(25, 23, 53, 0.66)",
          tagBorder: "rgba(185, 154, 210, 0.65)",
          tagColor: "#ead8ff",
          badgeBg: "#281c47",
          badgeBorder: "#b99ad2",
          badgeShadow: "rgba(185, 154, 210, 0.28)"
        }
      : {
          titleColor: "#fff0b8",
          metaColor: "#ddd0f0",
          textShadowColor: "rgba(15, 10, 35, 0.7)",
          tagBg: "rgba(25, 23, 53, 0.72)",
          tagBorder: "rgba(214, 168, 79, 0.6)",
          tagColor: "#f6d77a",
          badgeBg: "#221a42",
          badgeBorder: "#d6a84f",
          badgeShadow: "rgba(214, 168, 79, 0.3)"
        };
  }

  async function drawExportFrame(ctx, rect, helpers) {
    ctx.save();
    helpers.drawRoundRect(ctx, rect.x + 11, rect.y + 11, rect.width - 22, rect.height - 22, 10);
    ctx.clip();
    const sheen = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.width * 0.7, rect.y + rect.height);
    sheen.addColorStop(0, "rgba(185, 154, 210, 0.2)");
    sheen.addColorStop(0.52, "rgba(73, 49, 111, 0.12)");
    sheen.addColorStop(1, "rgba(246, 215, 122, 0.16)");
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

  function playVideoSafe(video) {
    if (!video) return Promise.resolve();
    const p = video.play();
    if (p && typeof p.catch === "function") {
      return p.catch(() => {
        video.muted = true;
        return video.play().catch(() => {});
      });
    }
    return Promise.resolve();
  }

  function seekVideoTo(video, targetSec, timeoutMs = 1000) {
    return new Promise((resolve) => {
      if (!video) return resolve();
      if (Math.abs((video.currentTime || 0) - targetSec) <= 0.03) return resolve();
      let done = false;
      const onSeeked = () => {
        if (Math.abs((video.currentTime || 0) - targetSec) > 0.35) return;
        finish();
      };
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        video.removeEventListener("seeked", onSeeked);
        resolve();
      };
      const timer = setTimeout(finish, timeoutMs);
      video.addEventListener("seeked", onSeeked);
      try {
        video.currentTime = targetSec;
      } catch (e) {
        finish();
      }
    });
  }

  function waitVideoTime(video, targetSec, maxWaitMs = 9000) {
    return new Promise((resolve) => {
      const startNow = performance.now();
      const tick = (now) => {
        if (!video || !video.isConnected || video.ended || video.currentTime >= targetSec || now - startNow >= maxWaitMs) {
          resolve();
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  function startPingPongLoop(video, startSec, endSec) {
    let stopped = false;
    let rafId = null;
    let dir = 1; // 1 = 正播, -1 = 倒轉
    let revCursor = endSec;
    let lastNow = performance.now();

    const tick = (now) => {
      if (stopped || !video || !video.isConnected) return;
      if (dir === 1) {
        if (!video.seeking && (video.currentTime >= endSec - 0.02 || video.ended)) {
          dir = -1;
          revCursor = endSec;
          lastNow = now;
          try { video.pause(); } catch (e) {}
        }
      } else {
        const dt = Math.min(0.08, Math.max(0, (now - lastNow) / 1000));
        lastNow = now;
        revCursor = Math.max(startSec, revCursor - dt);
        if (!video.seeking) {
          try { video.currentTime = revCursor; } catch (e) {}
        }
        if (revCursor <= startSec + 0.015) {
          dir = 1;
          try { video.currentTime = startSec; } catch (e) {}
          playVideoSafe(video);
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    playVideoSafe(video);
    rafId = requestAnimationFrame(tick);

    return {
      stop() {
        stopped = true;
        if (rafId) cancelAnimationFrame(rafId);
      }
    };
  }

  function createGlowingFlyingStamp(stampHTML, x, y, { popIn = false } = {}) {
    const el = document.createElement("div");
    el.className = `mw-flying-stamp${popIn ? " is-pop-in" : ""}`;
    el.innerHTML = `
      <div class="mw-stamp-glow-aura">${getStampGlowSVG()}</div>
      <div class="mw-stamp-core">${stampHTML}</div>`;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    return el;
  }
  async function showMagicVictoryModal({
    stage,
    audioCtrl,
    variant = "win",
    title = "恭喜猜對",
    subtitle = "獲得一枚魔法圖章"
  }) {
    const seq = ++stampSeq;
    const filterId = `mw_dissolve_flt_${seq}`;
    const reduced = prefersReducedMotion();
    const isMiss = variant === "miss";

    const bgStops = isMiss
      ? `<stop offset="0%" stop-color="#44356e" /><stop offset="58%" stop-color="#271e4c" /><stop offset="100%" stop-color="#14112c" />`
      : `<stop offset="0%" stop-color="#5a3b88" /><stop offset="58%" stop-color="#33225d" /><stop offset="100%" stop-color="#191536" />`;
    const borderStops = isMiss
      ? `<stop offset="0%" stop-color="#efe6ff" /><stop offset="50%" stop-color="#c3a4e8" /><stop offset="100%" stop-color="#8364ad" />`
      : `<stop offset="0%" stop-color="#fff4c4" /><stop offset="50%" stop-color="#f6d77a" /><stop offset="100%" stop-color="#cf9638" />`;
    const dashColor = isMiss ? "#c9aef0" : "#f6d77a";
    const starColor = isMiss ? "#e9dcff" : "#fff0b8";
    const emblemHTML = isMiss
      ? `<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
           <circle cx="50" cy="50" r="42" fill="#2b2152" stroke="#c3a4e8" stroke-width="2.6" stroke-dasharray="5 4" />
           <path d="M 16 68 Q 50 56 84 68 Q 50 79 16 68 Z" fill="#4e3778" stroke="#e9dcff" stroke-width="2.8" stroke-linejoin="round" />
           <path d="M 30 65 C 34 45, 45 24, 64 17 C 70 15, 74 20, 70 27 C 66 34, 68 49, 72 65 Z" fill="#6b4b99" stroke="#e9dcff" stroke-width="2.8" stroke-linejoin="round" />
           <path d="M 31 59 Q 51 54 71 59 L 72 65 Q 51 61 30 65 Z" fill="#f6d77a" stroke="#1e173d" stroke-width="2" />
           <path d="M 27 32 C 29 24, 38 22, 41 28 C 35 28, 32 32, 33 38 C 28 37, 26 35, 27 32 Z" fill="#fff0b8" />
           <circle cx="76" cy="40" r="2.6" fill="#d8b4fe" />
         </svg>`
      : renderThemeStamp(null, null);

    const overlay = document.createElement("div");
    overlay.className = "mw-victory-overlay";
    overlay.innerHTML = `
      <svg width="0" height="0" style="position:absolute;pointer-events:none;" aria-hidden="true">
        <defs>
          <filter id="${filterId}" x="-28%" y="-28%" width="156%" height="156%">
            <feTurbulence type="fractalNoise" baseFrequency="0.042" numOctaves="3" seed="${(seq % 19) + 3}" result="noise" />
            <feDisplacementMap class="mw-dissolve-disp" in="SourceGraphic" in2="noise" scale="0" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>
      <div class="mw-victory-card">
        <svg class="mw-victory-bg-svg" viewBox="0 0 320 214" aria-hidden="true">
          <defs>
            <radialGradient id="mw_vc_bg_${seq}" cx="50%" cy="35%" r="72%">
              ${bgStops}
            </radialGradient>
            <linearGradient id="mw_vc_gold_${seq}" x1="0%" y1="0%" x2="100%" y2="100%">
              ${borderStops}
            </linearGradient>
          </defs>
          <rect x="8" y="10" width="304" height="194" rx="26" fill="url(#mw_vc_bg_${seq})" stroke="url(#mw_vc_gold_${seq})" stroke-width="3.4" />
          <rect x="16" y="18" width="288" height="178" rx="20" fill="none" stroke="${dashColor}" stroke-opacity="0.45" stroke-width="1.4" stroke-dasharray="6 5" />
          <path d="M 32 28 L 35 35 L 42 38 L 35 41 L 32 48 L 29 41 L 22 38 L 29 35 Z" fill="${starColor}" />
          <path d="M 288 28 L 291 35 L 298 38 L 291 41 L 288 48 L 285 41 L 278 38 L 285 35 Z" fill="${starColor}" />
          <path d="M 32 166 L 34.4 171.6 L 40 174 L 34.4 176.4 L 32 182 L 29.6 176.4 L 24 174 L 29.6 171.6 Z" fill="#d8b4fe" />
          <path d="M 288 166 L 290.4 171.6 L 296 174 L 290.4 176.4 L 288 182 L 285.6 176.4 L 280 174 L 285.6 171.6 Z" fill="#d8b4fe" />
          <circle cx="160" cy="10" r="9" fill="#49316f" stroke="url(#mw_vc_gold_${seq})" stroke-width="2.4" />
          <path d="M 160 4 L 161.8 8.2 L 166 10 L 161.8 11.8 L 160 16 L 158.2 11.8 L 154 10 L 158.2 8.2 Z" fill="${starColor}" />
        </svg>
        <div class="mw-victory-content">
          <div class="mw-victory-stamp-wrap">${emblemHTML}</div>
          <div class="mw-victory-title">${escapeHTML(title)}</div>
          <div class="mw-victory-sub">${escapeHTML(subtitle)}</div>
        </div>
      </div>`;

    (stage || document.body).appendChild(overlay);
    if (!isMiss) audioCtrl?.playSfx?.("sparkle");

    const card = overlay.querySelector(".mw-victory-card");
    const dispEl = overlay.querySelector(".mw-dissolve-disp");
    const dissolveMs = isMiss ? (reduced ? 720 : 1550) : (reduced ? 960 : 2100);
    const remMs = !isMiss && audioCtrl?.getClimaxRemainingMs ? audioCtrl.getClimaxRemainingMs() : 0;
    const holdMs = isMiss
      ? 1500
      : (remMs > 0 ? Math.min(4800, Math.max(2400, remMs - dissolveMs)) : 2400);

    await sleep(holdMs);

    // 視窗開始如魔法星塵般消散
    const rect = card.getBoundingClientRect();
    const sparks = [];
    if (!reduced) {
      const colors = isMiss
        ? ["#e9dcff", "#c3a4e8", "#a78bfa", "#f6d77a", "#ffffff"]
        : ["#fff3bd", "#f6d77a", "#d8b4fe", "#fde07a", "#ffffff"];
      for (let i = 0; i < 26; i++) {
        const sp = document.createElement("div");
        sp.className = "mw-dissolve-spark";
        const px = rect.left + Math.random() * rect.width;
        const py = rect.top + Math.random() * rect.height;
        const dx = Math.round((Math.random() - 0.5) * 96);
        const dy = -Math.round(34 + Math.random() * 88);
        const size = 10 + Math.round(Math.random() * 10);
        const color = colors[i % colors.length];
        const delay = Math.round(Math.random() * 520);
        const dur = Math.round(1440 + Math.random() * 840);
        sp.style.left = `${Math.round(px)}px`;
        sp.style.top = `${Math.round(py)}px`;
        sp.style.width = `${size}px`;
        sp.style.height = `${size}px`;
        sp.style.setProperty("--dx", `${dx}px`);
        sp.style.setProperty("--dy", `${dy}px`);
        sp.style.setProperty("--d-delay", `${delay}ms`);
        sp.style.setProperty("--d-dur", `${dur}ms`);
        sp.innerHTML = `<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true"><path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="${color}" /></svg>`;
        (stage || document.body).appendChild(sp);
        sparks.push(sp);
      }
      card.style.animation = "none";
      card.style.filter = `url(#${filterId})`;
    } else {
      card.style.animation = "none";
    }

    await new Promise((resolve) => {
      const start = performance.now();
      const tick = (now) => {
        const t = Math.min(1, (now - start) / dissolveMs);
        const easeIn = t * t * t;
        if (!reduced && dispEl) {
          dispEl.setAttribute("scale", (easeIn * 54).toFixed(1));
        }
        card.style.opacity = String(Math.max(0, 1 - Math.pow(t, 1.35)));
        card.style.transform = reduced
          ? "scale(1)"
          : `translateY(${(-18 * t).toFixed(1)}px) scale(${(1 + 0.06 * t).toFixed(3)})`;
        if (t < 1) {
          requestAnimationFrame(tick);
        } else {
          resolve();
        }
      };
      requestAnimationFrame(tick);
    });

    await sleep(360);
    sparks.forEach((sp) => sp.remove());
    overlay.remove();
  }
  function getMagicAudioContext() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!magicAudioCtx) {
      magicAudioCtx = new Ctx();
    }
    if (magicAudioCtx.state === "suspended") {
      magicAudioCtx.resume().catch(() => {});
    }
    return magicAudioCtx;
  }

  function preloadMagicAudioRaw() {
    if (!MAGIC_AUDIO.enabled || !MAGIC_AUDIO.src) return Promise.resolve(null);
    if (cachedMagicAudioRaw) return Promise.resolve(cachedMagicAudioRaw);
    if (magicAudioRawPromise) return magicAudioRawPromise;

    magicAudioRawPromise = fetch(MAGIC_AUDIO.src)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((buf) => {
        if (buf) cachedMagicAudioRaw = buf;
        return buf;
      })
      .catch(() => null)
      .finally(() => {
        if (!cachedMagicAudioRaw) magicAudioRawPromise = null;
      });
    return magicAudioRawPromise;
  }

  function loadMagicAudioBuffer(ctx) {
    if (!ctx || !MAGIC_AUDIO.enabled || !MAGIC_AUDIO.src) return Promise.resolve(null);
    if (cachedMagicAudioBuffer) return Promise.resolve(cachedMagicAudioBuffer);
    if (magicAudioLoadPromise) return magicAudioLoadPromise;

    magicAudioLoadPromise = preloadMagicAudioRaw()
      .then((buf) => (buf ? ctx.decodeAudioData(buf.slice(0)) : null))
      .then((decoded) => {
        if (decoded) cachedMagicAudioBuffer = decoded;
        return decoded;
      })
      .catch(() => null)
      .finally(() => {
        if (!cachedMagicAudioBuffer) magicAudioLoadPromise = null;
      });
    return magicAudioLoadPromise;
  }

  function createMagicAudioController() {
    const ctx = getMagicAudioContext();
    const bufferPromise = loadMagicAudioBuffer(ctx);
    let currentSource = null;
    let currentGain = null;
    let bgmStopped = false;
    let climaxStarted = false;
    let climaxEndAt = 0;
    let wrongOutroStarted = false;
    let timeoutOutroStarted = false;
    let bgmStartCtxTime = null;
    let bgmStartOffset = 0;
    let fadingOut = false;
    let disposed = false;

    const stopCurrentBgm = (fadeSec = MAGIC_AUDIO.fadeOutSec ?? 0.65) => {
      bgmStopped = true;
      if (!ctx || !currentSource || !currentGain) return;
      const src = currentSource;
      const gain = currentGain;
      currentSource = null;
      currentGain = null;
      const now = ctx.currentTime;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
        if (fadeSec > 0) {
          gain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
          src.stop(now + fadeSec + 0.03);
        } else {
          gain.gain.setValueAtTime(0.0001, now);
          src.stop(now);
        }
      } catch (e) {}
    };

    const startContinuousBgm = (fadeInSec = 0.04) => {
      if (!ctx || disposed || bgmStopped || climaxStarted) return;

      const launch = (buffer) => {
        if (!buffer || disposed || bgmStopped || climaxStarted) return;
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = buffer;
        src.loop = false;

        const rawStart = MAGIC_AUDIO.startAt ?? 0;
        const safeStart = Math.max(0, Math.min(rawStart, Math.max(0, buffer.duration - 0.1)));

        const now = ctx.currentTime;
        const targetVol = MAGIC_AUDIO.volume ?? 0.72;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(targetVol, now + Math.max(0.02, fadeInSec));

        src.connect(gain);
        gain.connect(ctx.destination);
        src.onended = () => {
          if (currentSource === src) {
            currentSource = null;
            currentGain = null;
          }
        };
        src.start(now, safeStart);
        bgmStartCtxTime = now;
        bgmStartOffset = safeStart;

        currentSource = src;
        currentGain = gain;
      };

      if (cachedMagicAudioBuffer) {
        if (ctx.state === "suspended") ctx.resume().catch(() => {});
        launch(cachedMagicAudioBuffer);
      } else {
        bufferPromise.then((buffer) => {
          if (!buffer || disposed || bgmStopped || climaxStarted) return;
          if (ctx.state === "suspended") {
            ctx.resume().then(() => launch(buffer)).catch(() => launch(buffer));
          } else {
            launch(buffer);
          }
        });
      }
    };

    const playCorrectClimax = () => {
      if (!ctx || disposed || climaxStarted) return 0;
      climaxStarted = true;

      const launchClimax = (buffer) => {
        if (!buffer) return 0;
        const offset = Math.max(0, Math.min(MAGIC_AUDIO.correctStart ?? 142.0, Math.max(0, buffer.duration - 0.2)));
        const remainingSec = Math.max(0, buffer.duration - offset);
        const cf = MAGIC_AUDIO.correctCrossfade ?? 0.08;

        const prevSrc = currentSource;
        const prevGain = currentGain;
        currentSource = null;
        currentGain = null;

        const now = ctx.currentTime;
        if (prevSrc && prevGain) {
          try {
            prevGain.gain.cancelScheduledValues(now);
            prevGain.gain.setValueAtTime(Math.max(0.0001, prevGain.gain.value), now);
            prevGain.gain.linearRampToValueAtTime(0.0001, now + cf);
            prevSrc.stop(now + cf + 0.03);
          } catch (e) {}
        }

        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = buffer;
        src.loop = false;

        const targetVol = MAGIC_AUDIO.volume ?? 0.72;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(targetVol, now + 0.02);

        src.connect(gain);
        gain.connect(ctx.destination);
        src.onended = () => {
          if (currentSource === src) {
            currentSource = null;
            currentGain = null;
          }
        };
        src.start(now, offset);

        currentSource = src;
        currentGain = gain;
        climaxEndAt = performance.now() + remainingSec * 1000;
        return remainingSec;
      };

      if (cachedMagicAudioBuffer) {
        if (ctx.state === "suspended") ctx.resume().catch(() => {});
        return launchClimax(cachedMagicAudioBuffer);
      }

      bufferPromise.then(launchClimax);
      return 0;
    };

    const playWrongOutro = () => {
      if (!ctx || disposed || wrongOutroStarted) return;
      wrongOutroStarted = true;

      const launchWrong = (buffer) => {
        if (!buffer) return;
        const offset = Math.max(0, Math.min(MAGIC_AUDIO.wrongStart ?? 147.0, Math.max(0, buffer.duration - 0.2)));
        const cf = MAGIC_AUDIO.wrongCrossfade ?? 0.28;

        const prevSrc = currentSource;
        const prevGain = currentGain;
        currentSource = null;
        currentGain = null;

        const now = ctx.currentTime;
        if (prevSrc && prevGain) {
          try {
            prevGain.gain.cancelScheduledValues(now);
            prevGain.gain.setValueAtTime(Math.max(0.0001, prevGain.gain.value), now);
            prevGain.gain.linearRampToValueAtTime(0.0001, now + cf);
            prevSrc.stop(now + cf + 0.03);
          } catch (e) {}
        }

        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = buffer;
        src.loop = false;

        const targetVol = MAGIC_AUDIO.volume ?? 0.72;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(targetVol, now + cf);

        src.connect(gain);
        gain.connect(ctx.destination);
        src.onended = () => {
          if (currentSource === src) {
            currentSource = null;
            currentGain = null;
          }
        };
        src.start(now, offset);

        currentSource = src;
        currentGain = gain;
      };

      if (cachedMagicAudioBuffer) {
        if (ctx.state === "suspended") ctx.resume().catch(() => {});
        launchWrong(cachedMagicAudioBuffer);
      } else {
        bufferPromise.then(launchWrong);
      }
    };

    const fadeOutBgm = (fadeSec = MAGIC_AUDIO.fadeOutSec ?? 0.65) => {
      if (fadingOut) return;
      fadingOut = true;
      stopCurrentBgm(fadeSec);
    };

    const getClimaxRemainingMs = () => {
      if (!climaxStarted || !climaxEndAt) return 0;
      return Math.max(0, climaxEndAt - performance.now());
    };

    const playTone = (freqStart, freqEnd, duration, { type = "sine", delay = 0, vol = 0.22, pan = 0 } = {}) => {
      if (!ctx || disposed) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }
      const peak = vol * (MAGIC_AUDIO.sfxVolume ?? 0.55);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + Math.min(0.02, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      if (typeof ctx.createStereoPanner === "function" && pan !== 0) {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
        gain.connect(panner);
        panner.connect(ctx.destination);
      } else {
        gain.connect(ctx.destination);
      }
      osc.start(now);
      osc.stop(now + duration + 0.02);
    };

    const playSfx = (name, pan = 0) => {
      if (!ctx || disposed) return;
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      if (name === "sparkle") {
        [1046.5, 1318.5, 1568, 2093].forEach((f, idx) => {
          playTone(f, f * 1.03, 0.22, { type: "triangle", delay: idx * 0.045, vol: 0.2, pan });
        });
      } else if (name === "whoosh") {
        playTone(320, 980, 0.32, { type: "sine", vol: 0.18, pan });
        playTone(640, 1480, 0.26, { type: "triangle", delay: 0.05, vol: 0.12, pan });
      } else if (name === "hatOpen") {
        playTone(420, 880, 0.18, { type: "sine", vol: 0.24, pan });
        playTone(987.8, 1480, 0.24, { type: "triangle", delay: 0.07, vol: 0.2, pan });
      } else if (name === "win") {
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
          playTone(f, f, 0.34, { type: "triangle", delay: idx * 0.065, vol: 0.24, pan });
        });
      } else if (name === "bonus") {
        [783.99, 1046.5, 1318.5, 1568, 2093].forEach((f, idx) => {
          playTone(f, f * 1.02, 0.3, { type: "sine", delay: idx * 0.055, vol: 0.22, pan });
        });
      } else if (name === "miss") {
        playTone(587.33, 440, 0.22, { type: "triangle", delay: 0, vol: 0.22, pan });
        playTone(415.3, 311.13, 0.32, { type: "sine", delay: 0.16, vol: 0.2, pan });
      }
    };

    const onBgmReach = (targetSec, callback) => {
      if (!ctx || disposed || typeof callback !== "function") return () => {};
      let cancelled = false;
      let timerId = null;

      const check = () => {
        if (cancelled || disposed || bgmStopped || climaxStarted || wrongOutroStarted) return;
        if (bgmStartCtxTime !== null) {
          const cur = bgmStartOffset + Math.max(0, ctx.currentTime - bgmStartCtxTime);
          const remMs = (targetSec - cur) * 1000;
          if (remMs <= 20) {
            cancelled = true;
            timeoutOutroStarted = true;
            callback();
            return;
          }
          timerId = setTimeout(check, Math.min(250, Math.max(20, remMs)));
        } else {
          timerId = setTimeout(check, 120);
        }
      };

      check();
      return () => {
        cancelled = true;
        if (timerId) clearTimeout(timerId);
      };
    };

    return {
      startContinuousBgm,
      playCorrectClimax,
      playWrongOutro,
      onBgmReach,
      fadeOutBgm,
      getClimaxRemainingMs,
      playSfx,
      finishShow(fadeSec = MAGIC_AUDIO.fadeOutSec ?? 0.65) {
        disposed = true;
        if (!fadingOut && !climaxStarted && !wrongOutroStarted && !timeoutOutroStarted) {
          stopCurrentBgm(fadeSec);
        }
      }
    };
  }

  async function runWizardMagicShow({ task, stamp, slotIndex, boxEl, bridge }) {
    magicShowRunning = true;
    ensureThemeStyle();
    document.body.classList.add("mw-stage-lock", "theme-stage-lock");
    const audioCtrl = createMagicAudioController();
    audioCtrl.startContinuousBgm();

    // 動畫期間攔截滑動、滾輪、鍵盤與非選帽區域點擊
    const blockEvent = (e) => {
      if (e.target && e.target.closest && e.target.closest(".mw-hat-hotspot.is-selectable")) return;
      e.preventDefault();
      e.stopPropagation();
    };

    const stage = document.createElement("div");
    stage.className = "mw-magic-stage";
    stage.innerHTML = `
      <div class="mw-video-backdrop" id="mw-video-backdrop">
        <div class="mw-video-frame" id="mw-video-frame">
          <video class="mw-show-video" id="mw-show-video" muted playsinline webkit-playsinline preload="auto"></video>

          <div class="mw-video-overlay">
            <button type="button" class="mw-hat-hotspot mw-hat-left" data-side="left" aria-label="選擇左邊魔法帽"></button>
            <button type="button" class="mw-hat-hotspot mw-hat-right" data-side="right" aria-label="選擇右邊魔法帽"></button>
          </div>
        </div>
      </div>
      <div class="mw-speech-pill" id="mw-speech-pill"></div>`;

    document.body.appendChild(stage);
    window.addEventListener("touchmove", blockEvent, { passive: false, capture: true });
    window.addEventListener("wheel", blockEvent, { passive: false, capture: true });
    window.addEventListener("keydown", blockEvent, { capture: true });

    const videoBackdrop = stage.querySelector("#mw-video-backdrop");
    const videoFrame = stage.querySelector("#mw-video-frame");
    const video = stage.querySelector("#mw-show-video");
    const speechEl = stage.querySelector("#mw-speech-pill");
    const hotspots = [...stage.querySelectorAll(".mw-hat-hotspot")];

    const fitVideoFrame = () => {
      const vw = video.videoWidth || 9;
      const vh = video.videoHeight || 16;
      const scale = Math.min(window.innerWidth / vw, window.innerHeight / vh);
      videoFrame.style.width = `${Math.round(vw * scale)}px`;
      videoFrame.style.height = `${Math.round(vh * scale)}px`;
    };
    const getVideoPoint = (nx, ny) => {
      const r = videoFrame.getBoundingClientRect();
      return { x: r.left + r.width * nx, y: r.top + r.height * ny };
    };

    fitVideoFrame();
    window.addEventListener("resize", fitVideoFrame);

    // 同步觸發影片載入與播放（保留使用者點擊手勢權限）
    let videoFailed = false;
    const videoReadyPromise = new Promise((resolve) => {
      const finish = (ok) => {
        clearTimeout(readyTimer);
        video.removeEventListener("loadeddata", onOk);
        video.removeEventListener("canplay", onOk);
        video.removeEventListener("error", onErr);
        if (ok) fitVideoFrame();
        resolve(ok);
      };
      const onOk = () => finish(true);
      const onErr = () => { videoFailed = true; finish(false); };
      const readyTimer = setTimeout(() => finish(video.readyState >= 2), 6000);
      video.addEventListener("loadeddata", onOk, { once: true });
      video.addEventListener("canplay", onOk, { once: true });
      video.addEventListener("error", onErr, { once: true });
    });

    video.src = MAGIC_VIDEO.src;
    video.load();
    playVideoSafe(video);

    const stampHTML = bridge.renderStampHTML(stamp);
    let extraStamps = 0;
    let flyingStamp = null;
    let pingPong = null;

    const setSpeech = (text) => {
      if (!text) {
        speechEl.classList.remove("is-show");
        return;
      }
      speechEl.textContent = text;
      speechEl.classList.add("is-show");
    };

    try {
      // 1. 蓋下的圖章先出現魔法特效
      const liveBox = findLiveStampBox(task.id, slotIndex, boxEl);
      const startRect = liveBox
        ? liveBox.getBoundingClientRect()
        : { left: window.innerWidth / 2 - 24, top: window.innerHeight * 0.65, width: 48, height: 48 };
      const startX = startRect.left + startRect.width / 2;
      const startY = startRect.top + startRect.height / 2;

      await sleep(160);
      spawnMagicBurst(startX, startY, 1.0);
      audioCtrl.playSfx("sparkle");
      await sleep(220);

      // 2. 淡入播放影片，圖章帶特效往中間飛去並消失在魔法師身上
      const isReady = await videoReadyPromise;
      if (!isReady || videoFailed) {
        bridge.showToast("魔法影片載入失敗");
        return { extraStamps: 0 };
      }

      if (video.currentTime < MAGIC_VIDEO.introStart) {
        await seekVideoTo(video, MAGIC_VIDEO.introStart);
      }
      await playVideoSafe(video);
      videoBackdrop.classList.add("is-visible");

      setStolenStampHidden(task.id, slotIndex, true);
      flyingStamp = createGlowingFlyingStamp(stampHTML, startX, startY);
      stage.appendChild(flyingStamp);

      await waitVideoTime(video, MAGIC_VIDEO.flyStartAt, 3000);
      const wizPt = getVideoPoint(MAGIC_VIDEO.wizardPoint.x, MAGIC_VIDEO.wizardPoint.y);
      spawnMagicBurst(startX, startY, 0.82);
      audioCtrl.playSfx("whoosh");
      await animateArcMove(flyingStamp, startX, startY, wizPt.x, wizPt.y, 46, 920, { shrinkTo: 0.16, fadeOut: true });
      spawnMagicBurst(wizPt.x, wizPt.y, 1.05);
      audioCtrl.playSfx("sparkle");
      flyingStamp.remove();
      flyingStamp = null;

      // 3. 等到魔法師變出兩頂魔法帽後，進入 1 秒倒轉循環等待選擇
      await waitVideoTime(video, MAGIC_VIDEO.loopStart, 8000);
      pingPong = startPingPongLoop(video, MAGIC_VIDEO.loopStart, MAGIC_VIDEO.loopEnd);

      const winningSide = Math.random() < 0.5 ? "left" : "right";
      setSpeech("✨ 點選一頂魔法帽吧！");
      hotspots.forEach((btn) => btn.classList.add("is-selectable"));

      const pickedSide = await new Promise((resolve) => {
        let settled = false;
        let cancelTimeout = () => {};
        const cleanup = () => {
          cancelTimeout();
          hotspots.forEach((btn) => {
            btn.classList.remove("is-selectable");
            btn.removeEventListener("click", onPick);
          });
        };
        const onPick = (e) => {
          if (settled) return;
          settled = true;
          const side = e.currentTarget.dataset.side;
          cleanup();
          resolve(side);
        };
        hotspots.forEach((btn) => btn.addEventListener("click", onPick));
        cancelTimeout = audioCtrl.onBgmReach(MAGIC_AUDIO.timeoutAt ?? 147.0, () => {
          if (settled) return;
          settled = true;
          cleanup();
          resolve(null);
        });
      });

      // 4. 停止循環；若逾時未選帽則淡出影片並歸還原圖章（音樂自然播完），否則跳到選中帽子片段
      if (pingPong) {
        pingPong.stop();
        pingPong = null;
      }
      setSpeech("");

      if (!pickedSide) {
        try { video.pause(); } catch (e) {}
        videoBackdrop.classList.remove("is-visible");
        await sleep(420);

        const cx = window.innerWidth / 2;
        const cy = window.innerHeight / 2;
        spawnMagicBurst(cx, cy, 1.1);
        audioCtrl.playSfx("sparkle");
        flyingStamp = createGlowingFlyingStamp(stampHTML, cx, cy, { popIn: true });
        stage.appendChild(flyingStamp);
        await sleep(480);

        flyingStamp.classList.remove("is-pop-in");
        const currentOrigBox = findLiveStampBox(task.id, slotIndex, boxEl);
        const destRect = currentOrigBox ? currentOrigBox.getBoundingClientRect() : startRect;
        const destX = destRect.left + destRect.width / 2;
        const destY = destRect.top + destRect.height / 2;

        audioCtrl.playSfx("whoosh");
        await animateArcMove(flyingStamp, cx, cy, destX, destY, 48, 680);
        flyingStamp.remove();
        flyingStamp = null;

        setStolenStampHidden(task.id, slotIndex, false);
        const landedBox = findLiveStampBox(task.id, slotIndex, boxEl);
        if (landedBox) {
          spawnMagicBurst(destX, destY, 0.9);
          audioCtrl.playSfx("sparkle");
          landedBox.classList.add("mw-stamp-return-pop");
          setTimeout(() => landedBox.classList.remove("mw-stamp-return-pop"), 500);
        }
        await sleep(280);
        bridge.showToast("原圖章已回到集章框囉！");
        return { extraStamps: 0 };
      }

      const seg = MAGIC_VIDEO.hats[pickedSide] || MAGIC_VIDEO.hats.left;
      const hatPt = getVideoPoint(seg.point.x, seg.point.y);
      const hatPan = pickedSide === "left" ? -0.45 : 0.45;
      spawnMagicBurst(hatPt.x, hatPt.y, 0.72);
      audioCtrl.playSfx("hatOpen", hatPan);

      await seekVideoTo(video, seg.start);
      await playVideoSafe(video);

      const isCorrect = pickedSide === winningSide;

      if (isCorrect) {
        // === 選對流程：帽子打開 -> SVG 發光圖章現身並切入 2:22 強重音 -> 放慢節奏飛回並觸發加碼，與結尾音樂同步結束 ===
        await waitVideoTime(video, seg.revealAt, 3000);
        const revealPt = getVideoPoint(seg.point.x, seg.point.y);
        spawnMagicBurst(revealPt.x, revealPt.y, 1.12);
        audioCtrl.playCorrectClimax();
        audioCtrl.playSfx("win", hatPan);
        if (navigator.vibrate) navigator.vibrate([35, 30, 70]);

        flyingStamp = createGlowingFlyingStamp(stampHTML, revealPt.x, revealPt.y, { popIn: true });
        stage.appendChild(flyingStamp);

        await waitVideoTime(video, seg.holdAt, 2000);
        try { video.pause(); } catch (e) {}
        await sleep(420);

        // 淡出影片並讓發光圖章飛回原本的蓋章格（維持原速度）
        flyingStamp.classList.remove("is-pop-in");
        videoBackdrop.classList.remove("is-visible");

        const currentOrigBox = findLiveStampBox(task.id, slotIndex, boxEl);
        const destRect = currentOrigBox ? currentOrigBox.getBoundingClientRect() : startRect;
        const destX = destRect.left + destRect.width / 2;
        const destY = destRect.top + destRect.height / 2;

        audioCtrl.playSfx("whoosh");
        await animateArcMove(flyingStamp, revealPt.x, revealPt.y, destX, destY, 52, 720);
        flyingStamp.remove();
        flyingStamp = null;

        setStolenStampHidden(task.id, slotIndex, false);
        const landedBox = findLiveStampBox(task.id, slotIndex, boxEl);
        if (landedBox) {
          spawnMagicBurst(destX, destY, 1.05);
          audioCtrl.playSfx("sparkle");
          landedBox.classList.add("mw-stamp-return-pop");
          setTimeout(() => landedBox.classList.remove("mw-stamp-return-pop"), 520);
        }
        // 歸還後停頓半秒鐘
        await sleep(500);

        // 接續獎勵泡泡框動畫：先聚能星爆 -> 緩慢展開泡泡框 -> 再緩慢蓋上魔法加碼圖章
        const origRow = findLiveTaskRow(task.id);
        if (origRow) {
          const r = origRow.getBoundingClientRect();
          spawnMagicBurst(r.left + r.width / 2, Math.min(window.innerHeight - 60, r.bottom + 38), 1.32);
          audioCtrl.playSfx("bonus");
        }
        await sleep(700);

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
          const bonusBox = bonusRow ? bonusRow.querySelector(".stamp-box") : null;
          if (bonusRow) {
            if (bonusBox) bonusBox.classList.add("mw-bonus-stamp-pending");
            bonusRow.classList.add("mw-bonus-appear");
            bonusRow.scrollIntoView({ behavior: "smooth", block: "center" });
          }

          // 等泡泡框緩慢成形後，再浮現加碼圖章與星爆
          await sleep(1150);
          if (bonusBox) {
            const bRect = bonusBox.getBoundingClientRect();
            spawnMagicBurst(bRect.left + bRect.width / 2, bRect.top + bRect.height / 2, 1.05);
            audioCtrl.playSfx("sparkle");
            bonusBox.classList.remove("mw-bonus-stamp-pending");
            bonusBox.classList.add("mw-bonus-stamp-reveal");
          }

          // 等待加碼圖章緩慢蓋入完成後再接恭喜視窗
          await sleep(1350);
          if (bonusRow) bonusRow.classList.remove("mw-bonus-appear");
          if (bonusBox) bonusBox.classList.remove("mw-bonus-stamp-reveal");

          await showMagicVictoryModal({ stage, audioCtrl });
        }
      } else {
        // === 選錯流程：打開空帽即熔接 2:27 結尾音樂播完 -> 影片淡出關閉 -> 原圖章飛回原格 ===
        await waitVideoTime(video, seg.revealAt, 2000);
        audioCtrl.playWrongOutro();
        audioCtrl.playSfx("miss", hatPan);

        await waitVideoTime(video, seg.wrongEnd, 3500);
        try { video.pause(); } catch (e) {}
        videoBackdrop.classList.remove("is-visible");
        await sleep(420);

        const cx = window.innerWidth / 2;
        const cy = window.innerHeight / 2;
        spawnMagicBurst(cx, cy, 1.1);
        audioCtrl.playSfx("sparkle");
        flyingStamp = createGlowingFlyingStamp(stampHTML, cx, cy, { popIn: true });
        stage.appendChild(flyingStamp);
        await sleep(480);

        flyingStamp.classList.remove("is-pop-in");
        const currentOrigBox = findLiveStampBox(task.id, slotIndex, boxEl);
        const destRect = currentOrigBox ? currentOrigBox.getBoundingClientRect() : startRect;
        const destX = destRect.left + destRect.width / 2;
        const destY = destRect.top + destRect.height / 2;

        audioCtrl.playSfx("whoosh");
        await animateArcMove(flyingStamp, cx, cy, destX, destY, 48, 680);
        flyingStamp.remove();
        flyingStamp = null;

        setStolenStampHidden(task.id, slotIndex, false);
        const landedBox = findLiveStampBox(task.id, slotIndex, boxEl);
        if (landedBox) {
          spawnMagicBurst(destX, destY, 0.9);
          audioCtrl.playSfx("sparkle");
          landedBox.classList.add("mw-stamp-return-pop");
          setTimeout(() => landedBox.classList.remove("mw-stamp-return-pop"), 500);
        }
        await sleep(450);
        await showMagicVictoryModal({
          stage,
          audioCtrl,
          variant: "miss",
          title: "好可惜",
          subtitle: "下次再試試"
        });
      }
    } finally {
      audioCtrl.finishShow();
      if (pingPong) pingPong.stop();
      try {
        video.pause();
        video.removeAttribute("src");
        video.load();
      } catch (e) {}
      setStolenStampHidden(task.id, slotIndex, false);
      if (flyingStamp) flyingStamp.remove();
      window.removeEventListener("resize", fitVideoFrame);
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

    // 判定是否符合猜帽子互動舞台觸發條件（限當天單章非加碼任務）
    let shouldRunMagicShow = false;
    const ctx = bridge.getContext();
    if (stamp.date === ctx.today && Number(task.stampCount) === 1 && slotIndex === 0 && !task.themeBonus) {
      let allowed = true;
      if (ENABLE_ANTI_FARM) {
        if (hasRolledToday(stamp.date, stamp.kidId, task.id, bridge)) {
          allowed = false;
        } else {
          markRolledToday(stamp.date, stamp.kidId, task.id, bridge);
        }
      }
      if (allowed && Math.random() < TRIGGER_PROBABILITY) {
        shouldRunMagicShow = true;
      }
    }

    if (shouldRunMagicShow) {
      return runWizardMagicShow({ task, stamp, slotIndex, boxEl, bridge });
    }

    // 未觸發猜帽子動畫時，讓漂浮魔法師原地轉圈並從頭頂灑下亮粉
    if (floatingWizardCtrl && typeof floatingWizardCtrl.celebrateStamp === "function") {
      floatingWizardCtrl.celebrateStamp();
    }
    return null;
  }

  /* =========================================================
     6. 跨日動畫前：魔法能量流散消失，變為一般任務泡泡
     ========================================================= */
  async function beforeMidnightTransition({ listEl, scale = 1 } = {}) {
    if (!isThemeActive() || !listEl) return;
    const bonusRows = [...listEl.querySelectorAll(`.task-item[data-theme-bonus="${THEME_ID}"]:not(.magic-energy-dissipated)`)];
    if (bonusRows.length === 0) return;

    const dur = Math.round(780 * Math.min(1.4, Math.max(0.6, scale * 0.55)));
    const moteColors = ["#f6d77a", "#d6a84f", "#b99ad2", "#fff0b8"];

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
      || document.body.classList.contains("theme-stage-lock")
      || prefersReducedMotion();

    if (shouldPause) {
      try { bgVideoEl.pause(); } catch (e) {}
    } else {
      bgVideoEl.play().catch(() => {});
    }
  }
  /* =========================================================
     8. 漂浮互動紙娃娃小魔法師（themes/mystic-wizard/ch.webp）
     ========================================================= */
  const WIZARD_SPRITE_SRC = "themes/mystic-wizard/ch.webp?v=2";
  const WIZARD_SCALE = 0.682;
  const WIZARD_TURN_SEQ = ["front", "turnL45", "turnL90", "turnL135", "turnR135", "turnR90", "turnR45"];
  const WIZARD_ROIS = {
    hairBack: { x: 0.02, y: 0.02, w: 0.175, h: 0.168 },
    hairFront: { x: 0.19, y: 0.025, w: 0.155, h: 0.135 },
    faceNeutral: { x: 0.35, y: 0.035, w: 0.12, h: 0.11 },
    faceSmile: { x: 0.475, y: 0.035, w: 0.12, h: 0.11 },
    faceHappy: { x: 0.60, y: 0.035, w: 0.12, h: 0.11 },
    faceAngry: { x: 0.725, y: 0.035, w: 0.12, h: 0.11 },
    faceSad: { x: 0.85, y: 0.035, w: 0.12, h: 0.11 },
    torso: { x: 0.20, y: 0.155, w: 0.14, h: 0.125 },
    capeBack: { x: 0.505, y: 0.145, w: 0.20, h: 0.14 },
    capeFront: { x: 0.71, y: 0.165, w: 0.15, h: 0.068 },
    upperArmL: { x: 0.085, y: 0.28, w: 0.068, h: 0.058 },
    forearmL: { x: 0.165, y: 0.295, w: 0.095, h: 0.068 },
    handOpenL: { x: 0.285, y: 0.288, w: 0.10, h: 0.065 },
    handFistL: { x: 0.40, y: 0.29, w: 0.095, h: 0.062 },
    upperArmR: { x: 0.50, y: 0.28, w: 0.072, h: 0.058 },
    forearmR: { x: 0.638, y: 0.295, w: 0.092, h: 0.068 },
    handOpenR: { x: 0.742, y: 0.285, w: 0.102, h: 0.068 },
    handFistR: { x: 0.852, y: 0.29, w: 0.092, h: 0.062 },
    thighL: { x: 0.055, y: 0.362, w: 0.075, h: 0.095 },
    shinL: { x: 0.133, y: 0.388, w: 0.063, h: 0.095 },
    bootL: { x: 0.195, y: 0.43, w: 0.078, h: 0.062 },
    thighR: { x: 0.288, y: 0.362, w: 0.074, h: 0.095 },
    shinR: { x: 0.364, y: 0.412, w: 0.06, h: 0.072 },
    bootR: { x: 0.428, y: 0.43, w: 0.085, h: 0.062 },
    hatFront: {
      x: 0.525, y: 0.355, w: 0.245, h: 0.115,
      clip: (nx, ny) => ny < 0.464 - (nx - 0.55) * 0.325 && nx < 0.782 - (ny - 0.38) * 0.32
    },
    hatBack: {
      x: 0.535, y: 0.402, w: 0.235, h: 0.088,
      clip: (nx, ny) => ny >= 0.464 - (nx - 0.55) * 0.325 && nx < 0.782 - (ny - 0.38) * 0.32
    },
    staff: {
      x: 0.745, y: 0.352, w: 0.125, h: 0.145,
      clip: (nx, ny) => nx >= 0.782 - (ny - 0.38) * 0.32 && nx < 0.865 - (ny - 0.39) * 0.5
    },
    orb: {
      x: 0.848, y: 0.40, w: 0.115, h: 0.062,
      clip: (nx, ny) => nx >= 0.865 - (ny - 0.39) * 0.5
    },
    turnL45: { x: 0.035, y: 0.505, w: 0.285, h: 0.245 },
    turnL90: { x: 0.37, y: 0.505, w: 0.265, h: 0.245 },
    turnL135: { x: 0.695, y: 0.505, w: 0.275, h: 0.245 },
    turnR45: { x: 0.035, y: 0.752, w: 0.285, h: 0.246 },
    turnR90: { x: 0.365, y: 0.755, w: 0.265, h: 0.244 },
    turnR135: { x: 0.715, y: 0.76, w: 0.255, h: 0.238 }
  };

  let cachedWizardParts = null;
  let wizardPartsPromise = null;

  function loadWizardParts() {
    if (cachedWizardParts) return Promise.resolve(cachedWizardParts);
    if (wizardPartsPromise) return wizardPartsPromise;

    wizardPartsPromise = new Promise((resolve) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        try {
          const sw = img.naturalWidth;
          const sh = img.naturalHeight;
          const srcCanvas = document.createElement("canvas");
          srcCanvas.width = sw;
          srcCanvas.height = sh;
          const sctx = srcCanvas.getContext("2d", { willReadFrequently: true });
          sctx.drawImage(img, 0, 0);
          const fullData = sctx.getImageData(0, 0, sw, sh).data;

          // 偵測是否為白底未去背圖（若四角為不透明純白，自動將近白像素視為透明）
          const cornerA = fullData[3];
          const isOpaqueWhiteBg = cornerA > 240 && fullData[0] > 245 && fullData[1] > 245 && fullData[2] > 245;

          const parts = {};
          Object.keys(WIZARD_ROIS).forEach((key) => {
            const roi = WIZARD_ROIS[key];
            const sx = Math.max(0, Math.floor(roi.x * sw));
            const sy = Math.max(0, Math.floor(roi.y * sh));
            const ex = Math.min(sw, Math.ceil((roi.x + roi.w) * sw));
            const ey = Math.min(sh, Math.ceil((roi.y + roi.h) * sh));
            let minX = ex;
            let minY = ey;
            let maxX = sx;
            let maxY = sy;

            for (let py = sy; py < ey; py++) {
              const ny = py / sh;
              for (let px = sx; px < ex; px++) {
                if (roi.clip && !roi.clip(px / sw, ny)) continue;
                const idx = (py * sw + px) * 4;
                const a = fullData[idx + 3];
                if (a <= 18) continue;
                if (isOpaqueWhiteBg && fullData[idx] > 244 && fullData[idx + 1] > 244 && fullData[idx + 2] > 244) continue;
                if (px < minX) minX = px;
                if (px > maxX) maxX = px;
                if (py < minY) minY = py;
                if (py > maxY) maxY = py;
              }
            }

            if (maxX <= minX || maxY <= minY) return;
            const pad = 2;
            minX = Math.max(sx, minX - pad);
            minY = Math.max(sy, minY - pad);
            maxX = Math.min(ex - 1, maxX + pad);
            maxY = Math.min(ey - 1, maxY + pad);

            const cw = maxX - minX + 1;
            const ch = maxY - minY + 1;
            const c = document.createElement("canvas");
            c.width = cw;
            c.height = ch;
            const cctx = c.getContext("2d");
            const outImg = cctx.createImageData(cw, ch);
            const od = outImg.data;

            for (let y = 0; y < ch; y++) {
              const py = minY + y;
              const ny = py / sh;
              for (let x = 0; x < cw; x++) {
                const px = minX + x;
                if (roi.clip && !roi.clip(px / sw, ny)) continue;
                const si = (py * sw + px) * 4;
                const di = (y * cw + x) * 4;
                const r = fullData[si];
                const g = fullData[si + 1];
                const b = fullData[si + 2];
                const a = fullData[si + 3];
                if (isOpaqueWhiteBg && r > 244 && g > 244 && b > 244) continue;
                od[di] = r;
                od[di + 1] = g;
                od[di + 2] = b;
                od[di + 3] = a;
              }
            }
            cctx.putImageData(outImg, 0, 0);
            parts[key] = { src: c.toDataURL("image/png"), w: cw, h: ch, ratio: cw / ch };
          });

          cachedWizardParts = parts;
          resolve(parts);
        } catch (e) {
          resolve(null);
        }
      };
      img.onerror = () => {
        wizardPartsPromise = null;
        resolve(null);
      };
      img.src = WIZARD_SPRITE_SRC;
    });

    return wizardPartsPromise;
  }

  function createFloatingWizard() {
    let destroyed = false;
    let paused = false;
    let rafId = null;
    let exprTimer = null;
    let moodResetTimer = null;
    let spinTimer = null;
    let itemHoldTimer = null;
    let charHoldTimer = null;

    const layer = document.createElement("div");
    layer.className = "mw-wizard-layer";
    layer.setAttribute("aria-hidden", "true");

    const actor = document.createElement("div");
    actor.className = "mw-wizard-actor";

    const rig = document.createElement("div");
    rig.className = "mw-wizard-rig";

    const partsRoot = document.createElement("div");
    partsRoot.className = "mw-wp-group";
    partsRoot.style.inset = "0";

    const turnImg = document.createElement("img");
    turnImg.className = "mw-wizard-turn-img";
    turnImg.alt = "";

    const headHit = document.createElement("div");
    headHit.className = "mw-wizard-hit mw-wizard-hit-head";
    const bodyHit = document.createElement("div");
    bodyHit.className = "mw-wizard-hit mw-wizard-hit-body";
    const staffHit = document.createElement("div");
    staffHit.className = "mw-wizard-hit mw-wizard-hit-staff";
    const orbHit = document.createElement("div");
    orbHit.className = "mw-wizard-hit mw-wizard-hit-orb";

    rig.appendChild(partsRoot);
    rig.appendChild(turnImg);
    rig.appendChild(headHit);
    rig.appendChild(bodyHit);
    rig.appendChild(staffHit);
    rig.appendChild(orbHit);
    actor.appendChild(rig);
    layer.appendChild(actor);
    document.body.appendChild(layer);

    let parts = null;
    let els = {};
    let currentFace = "faceSmile";
    let moodLock = null; // null | "angry" | "sad" | "happy"
    let turnIndex = 0; // 0 = front
    let spinRunning = false;

    // 漂浮物理狀態
    let posX = Math.min(window.innerWidth - 78, Math.max(78, window.innerWidth * 0.78));
    let posY = Math.min(window.innerHeight - 110, Math.max(110, window.innerHeight * 0.34));
    let targetX = posX;
    let targetY = posY;
    let velX = 0;
    let velY = 0;
    let nextTargetAt = performance.now() + 2600;
    let lastFrameAt = performance.now();

    // 互動狀態
    let touchLockCount = 0;
    let dragItemType = null; // null | "staff" | "orb"
    let itemPressing = false;
    let itemDragging = false;
    let itemReturning = false;
    let itemPointerId = null;
    let itemStartX = 0;
    let itemStartY = 0;
    let itemCurX = 0;
    let itemCurY = 0;
    let freeItemEl = null;
    let freeItemPos = { x: 0, y: 0, rot: 0, w: 50, h: 72 };
    let charTouchActive = false;
    let charPointerId = null;
    let charStartX = 0;
    let charStartY = 0;
    let charLastX = 0;
    let charLastY = 0;
    let charMoveDist = 0;
    let charHorizTravel = 0;
    let charDidRub = false;
    let charDragging = false;
    let charDragOffsetX = 0;
    let charDragOffsetY = 0;

    const blockWindowTouchMove = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };

    function lockPageGestures() {
      if (touchLockCount === 0) {
        window.addEventListener("touchmove", blockWindowTouchMove, { passive: false, capture: true });
      }
      touchLockCount++;
    }

    function unlockPageGestures() {
      if (touchLockCount <= 0) return;
      touchLockCount--;
      if (touchLockCount === 0) {
        window.removeEventListener("touchmove", blockWindowTouchMove, { capture: true });
      }
    }

    function bindTouchBlocker(el) {
      const stopTouch = (e) => {
        e.preventDefault();
        e.stopPropagation();
      };
      el.addEventListener("touchstart", stopTouch, { passive: false });
      el.addEventListener("touchmove", stopTouch, { passive: false });
      el.addEventListener("touchend", stopTouch, { passive: false });
      el.addEventListener("touchcancel", stopTouch, { passive: false });
    }

    bindTouchBlocker(headHit);
    bindTouchBlocker(bodyHit);
    bindTouchBlocker(staffHit);
    bindTouchBlocker(orbHit);

    function makeImg(partKey, { left = 0, top = 0, width = 50, z = 1, origin = "50% 50%", rot = 0, scaleY = 1 } = {}) {
      const p = parts[partKey];
      const img = document.createElement("img");
      img.className = "mw-wp-img";
      img.alt = "";
      if (p) {
        img.src = p.src;
        img.style.width = `${width}px`;
        img.style.height = `${Math.round((width / p.ratio) * scaleY)}px`;
      }
      img.style.left = `${left}px`;
      img.style.top = `${top}px`;
      img.style.zIndex = String(z);
      img.style.transformOrigin = origin;
      if (rot) img.style.transform = `rotate(${rot}deg)`;
      return img;
    }

    function buildRigDOM() {
      partsRoot.innerHTML = "";

      // 1. 背後披風（壓扁縮短至高於鞋緣）、帽簷後片（同步順時針轉 10°）與背後長髮
      const capeBack = makeImg("capeBack", { left: 46, top: 142, width: 128, z: 1, origin: "50% 6%", scaleY: 0.6 });
      const hatBackGrp = document.createElement("div");
      hatBackGrp.className = "mw-wp-group";
      hatBackGrp.style.cssText = "left:110px;top:150px;z-index:2;transform-origin:0 0;";
      const hatBack = makeImg("hatBack", { left: -88, top: -92, width: 180, z: 1, origin: "90px 38px", rot: 6 });
      hatBackGrp.appendChild(hatBack);
      const hairBack = makeImg("hairBack", { left: 52, top: 72, width: 116, z: 3, origin: "50% 18%", scaleY: 0.86 });

      // 2. 雙腿（壓扁縮短比例，上移銜接較短身體）
      const legL = document.createElement("div");
      legL.className = "mw-wp-group";
      legL.style.cssText = "left:95px;top:188px;z-index:4;transform-origin:0 0;";
      legL.appendChild(makeImg("thighL", { left: -14, top: -4, width: 27, z: 2, scaleY: 0.8 }));
      legL.appendChild(makeImg("shinL", { left: -12, top: 12, width: 22, z: 1, scaleY: 0.8 }));
      legL.appendChild(makeImg("bootL", { left: -21, top: 24, width: 32, z: 3, scaleY: 0.84 }));

      const legR = document.createElement("div");
      legR.className = "mw-wp-group";
      legR.style.cssText = "left:125px;top:188px;z-index:4;transform-origin:0 0;";
      legR.appendChild(makeImg("thighR", { left: -13, top: -4, width: 27, z: 2, scaleY: 0.8 }));
      legR.appendChild(makeImg("shinR", { left: -10, top: 12, width: 21, z: 1, scaleY: 0.8 }));
      legR.appendChild(makeImg("bootR", { left: -11, top: 24, width: 32, z: 3, scaleY: 0.84 }));

      // 3. 身體（壓扁縮短）與放大版前領結披風（維持原比例）
      const torso = makeImg("torso", { left: 79, top: 145, width: 62, z: 5, origin: "50% 70%", scaleY: 0.82 });
      const capeFront = makeImg("capeFront", { left: 64, top: 146, width: 92, z: 9, origin: "50% 18%" });

      // 4. 左手（維持原比例：上臂下垂藏於前披風後 -> 手肘處前臂向外彎曲約 90° 舉起 + 漂浮星球）
      const armL = document.createElement("div");
      armL.className = "mw-wp-group";
      armL.style.cssText = "left:88px;top:156px;z-index:6;transform-origin:0 0;";
      armL.appendChild(makeImg("upperArmL", { left: -11, top: 0, width: 22, z: 1, rot: -22 }));

      const forearmLGrp = document.createElement("div");
      forearmLGrp.className = "mw-wp-group";
      forearmLGrp.style.cssText = "left:-2px;top:21px;z-index:2;transform-origin:0 0;";
      forearmLGrp.appendChild(makeImg("forearmL", { left: -29, top: -9, width: 32, z: 2, rot: 8 }));
      forearmLGrp.appendChild(makeImg("handOpenL", { left: -50, top: -11, width: 26, z: 1, rot: 4 }));
      armL.appendChild(forearmLGrp);

      // 5. 右手（維持原比例：上臂下垂藏於前披風後 -> 手肘處前臂向外彎曲約 90° 舉起 + 魔杖）
      const armR = document.createElement("div");
      armR.className = "mw-wp-group";
      armR.style.cssText = "left:132px;top:156px;z-index:7;transform-origin:0 0;";
      armR.appendChild(makeImg("upperArmR", { left: -11, top: 0, width: 22, z: 1, rot: 22 }));

      const forearmRGrp = document.createElement("div");
      forearmRGrp.className = "mw-wp-group";
      forearmRGrp.style.cssText = "left:2px;top:21px;z-index:2;transform-origin:0 0;";
      forearmRGrp.appendChild(makeImg("forearmR", { left: -3, top: -9, width: 32, z: 2, rot: -8 }));

      const handFistR = makeImg("handFistR", { left: 23, top: -11, width: 25, z: 4, rot: -4 });
      const handOpenR = makeImg("handOpenR", { left: 22, top: -12, width: 27, z: 4, rot: -4 });
      handOpenR.style.display = "none";

      const staffInHand = makeImg("staff", { left: -3, top: -62, width: 82, z: 3, origin: "46% 58%" });
      forearmRGrp.appendChild(staffInHand);
      forearmRGrp.appendChild(handFistR);
      forearmRGrp.appendChild(handOpenR);
      armR.appendChild(forearmRGrp);

      // 6. 頭部群組（臉部與前瀏海壓扁，魔法帽前片維持原比例並與帽簷後片邊界密合）
      const headGrp = document.createElement("div");
      headGrp.className = "mw-wp-group";
      headGrp.style.cssText = "left:110px;top:150px;z-index:10;transform-origin:0 0;";
      const faceImg = makeImg("faceSmile", { left: -41, top: -70, width: 82, z: 1, scaleY: 0.86 });
      const hairFront = makeImg("hairFront", { left: -53, top: -82, width: 106, z: 2, scaleY: 0.86 });
      const hatFront = makeImg("hatFront", { left: -90, top: -120, width: 184, z: 3, origin: "92px 66px", rot: 6 });
      headGrp.appendChild(faceImg);
      headGrp.appendChild(hairFront);
      headGrp.appendChild(hatFront);

      // 7. 漂浮魔法球置於最上層，避免被任何部件遮擋
      const orb = makeImg("orb", { left: 30, top: 131, width: 34, z: 15, origin: "50% 50%" });

      partsRoot.appendChild(capeBack);
      partsRoot.appendChild(hatBackGrp);
      partsRoot.appendChild(hairBack);
      partsRoot.appendChild(legL);
      partsRoot.appendChild(legR);
      partsRoot.appendChild(torso);
      partsRoot.appendChild(capeFront);
      partsRoot.appendChild(armL);
      partsRoot.appendChild(armR);
      partsRoot.appendChild(headGrp);
      partsRoot.appendChild(orb);

      els = {
        capeBack, hatBackGrp, hatBack, hairBack, legL, legR, torso, capeFront,
        armL, forearmLGrp, orb,
        armR, forearmRGrp, handFistR, handOpenR, staffInHand,
        headGrp, faceImg, hairFront, hatFront
      };
    }

    function setFace(faceKey) {
      if (!parts || !parts[faceKey] || !els.faceImg) return;
      currentFace = faceKey;
      els.faceImg.src = parts[faceKey].src;
    }

    function setTurnFrame(idx) {
      const len = WIZARD_TURN_SEQ.length;
      turnIndex = ((idx % len) + len) % len;
      const frameKey = WIZARD_TURN_SEQ[turnIndex];
      if (frameKey === "front" || !parts || !parts[frameKey]) {
        partsRoot.style.display = "block";
        turnImg.style.display = "none";
        staffHit.style.pointerEvents = "auto";
        orbHit.style.pointerEvents = "auto";
      } else {
        partsRoot.style.display = "none";
        turnImg.src = parts[frameKey].src;
        turnImg.style.display = "block";
        staffHit.style.pointerEvents = "none";
        orbHit.style.pointerEvents = "none";
      }
    }

    function scheduleIdleExpression() {
      clearTimeout(exprTimer);
      if (destroyed) return;
      const delay = 1600 + Math.random() * 1600;
      exprTimer = setTimeout(() => {
        if (!destroyed && !paused && !moodLock && !itemDragging && !spinRunning && turnIndex === 0) {
          const candidates = currentFace === "faceHappy"
            ? ["faceNeutral", "faceSmile"]
            : (currentFace === "faceNeutral" ? ["faceSmile", "faceHappy"] : ["faceHappy", "faceNeutral"]);
          const next = candidates[Math.floor(Math.random() * candidates.length)];
          setFace(next);
        }
        scheduleIdleExpression();
      }, delay);
    }

    function triggerAngry() {
      if (itemDragging || itemReturning || spinRunning || turnIndex !== 0) return;
      clearTimeout(moodResetTimer);
      moodLock = "angry";
      setFace("faceAngry");
      rig.classList.remove("is-angry", "is-happy-pop");
      void rig.offsetWidth;
      rig.classList.add("is-angry");
      moodResetTimer = setTimeout(() => {
        rig.classList.remove("is-angry");
        if (moodLock === "angry") {
          moodLock = null;
          setFace("faceNeutral");
        }
      }, 2000);
    }

    function triggerHappy() {
      clearTimeout(moodResetTimer);
      moodLock = "happy";
      setFace("faceHappy");
      rig.classList.remove("is-angry", "is-happy-pop");
      void rig.offsetWidth;
      rig.classList.add("is-happy-pop");
      moodResetTimer = setTimeout(() => {
        rig.classList.remove("is-happy-pop");
        if (moodLock === "happy") {
          moodLock = null;
          setFace("faceSmile");
        }
      }, 2200);
    }

    function playFullSpin() {
      if (destroyed || spinRunning || itemDragging || itemReturning) return;
      clearTimeout(spinTimer);
      clearTimeout(moodResetTimer);
      spinRunning = true;
      moodLock = "happy";
      setFace("faceHappy");

      // 隨機決定往左轉 (+1) 或往右轉 (-1)，依序播完一圈 7 步回到正面
      const dir = Math.random() < 0.5 ? 1 : -1;
      const totalSteps = WIZARD_TURN_SEQ.length;
      let step = 0;

      const advance = () => {
        if (destroyed) {
          spinRunning = false;
          return;
        }
        step++;
        if (step >= totalSteps) {
          setTurnFrame(0);
          spinRunning = false;
          triggerHappy();
          return;
        }
        setTurnFrame(dir * step);
        spinTimer = setTimeout(advance, 88);
      };

      advance();
    }
    function spawnGlitterShower() {
      if (destroyed || paused || prefersReducedMotion()) return;
      const shower = document.createElement("div");
      shower.className = "mw-wizard-glitter-layer";
      shower.style.left = `${Math.round(posX)}px`;
      shower.style.top = `${Math.round(posY - 82 * WIZARD_SCALE)}px`;

      const palette = [
        { fill: "#fff4c2", glow: "rgba(255, 244, 194, 0.95)" },
        { fill: "#f6d77a", glow: "rgba(246, 215, 122, 0.9)" },
        { fill: "#fde047", glow: "rgba(253, 224, 71, 0.85)" },
        { fill: "#e9d5ff", glow: "rgba(216, 180, 254, 0.9)" },
        { fill: "#d8b4fe", glow: "rgba(185, 154, 210, 0.88)" },
        { fill: "#ffffff", glow: "rgba(255, 255, 255, 0.92)" }
      ];

      let html = "";
      for (let i = 0; i < 24; i++) {
        const c = palette[i % palette.length];
        const size = 7 + Math.round(Math.random() * 10);
        const gx0 = Math.round((Math.random() - 0.5) * 96);
        const gy0 = Math.round((Math.random() - 0.5) * 26);
        const sway = Math.round((Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 12));
        const drift = Math.round((Math.random() - 0.5) * 24);
        const drop = Math.round(108 + Math.random() * 68);
        const delay = Math.round(Math.random() * 440);
        const dur = Math.round(980 + Math.random() * 520);
        const shapeType = i % 3;
        const inner = shapeType === 0
          ? `<path d="M12 1 L14.6 9.4 L23 12 L14.6 14.6 L12 23 L9.4 14.6 L1 12 L9.4 9.4 Z" fill="${c.fill}" />`
          : (shapeType === 1
            ? `<path d="M12 2 L16.2 12 L12 22 L7.8 12 Z" fill="${c.fill}" />`
            : `<circle cx="12" cy="12" r="5.5" fill="${c.fill}" /><circle cx="12" cy="12" r="2.6" fill="#ffffff" />`);

        html += `<svg class="mw-wizard-glitter-svg" viewBox="0 0 24 24" width="${size}" height="${size}" style="--gx0:${gx0}px;--gy0:${gy0}px;--g-sway:${sway}px;--g-drift:${drift}px;--g-drop:${drop}px;--g-delay:${delay}ms;--g-dur:${dur}ms;--g-glow:${c.glow};">${inner}</svg>`;
      }

      shower.innerHTML = html;
      layer.appendChild(shower);
      setTimeout(() => shower.remove(), 2100);
    }

    function pickNextWaypoint() {
      const marginX = 72;
      const marginTop = 98;
      const marginBottom = 112;
      const vw = Math.max(marginX * 2 + 20, window.innerWidth);
      const vh = Math.max(marginTop + marginBottom + 20, window.innerHeight);
      targetX = marginX + Math.random() * (vw - marginX * 2);
      targetY = marginTop + Math.random() * (vh - marginTop - marginBottom);
      nextTargetAt = performance.now() + 3400 + Math.random() * 3400;
    }

    function getDraggableEl(type) {
      return type === "orb" ? els.orb : els.staffInHand;
    }

    function getItemScreenRect(type) {
      const targetEl = getDraggableEl(type);
      if (!targetEl) {
        return type === "orb"
          ? { cx: posX - 38, cy: posY + 4, w: 28, h: 20 }
          : { cx: posX + 34, cy: posY + 18, w: 50, h: 72 };
      }
      const prevVis = targetEl.style.visibility;
      targetEl.style.visibility = "visible";
      const r = targetEl.getBoundingClientRect();
      targetEl.style.visibility = prevVis;
      return {
        cx: r.left + r.width / 2,
        cy: r.top + r.height / 2,
        w: Math.max(type === "orb" ? 22 : 36, r.width),
        h: Math.max(type === "orb" ? 16 : 52, r.height)
      };
    }

    function restoreItemVisual(type) {
      const targetEl = getDraggableEl(type);
      if (targetEl) targetEl.style.visibility = "visible";
      if (type === "staff") {
        if (els.handFistR) els.handFistR.style.display = "block";
        if (els.handOpenR) els.handOpenR.style.display = "none";
      }
    }

    function updateFreeItemTransform() {
      if (!freeItemEl) return;
      freeItemEl.style.width = `${freeItemPos.w}px`;
      freeItemEl.style.height = `${freeItemPos.h}px`;
      freeItemEl.style.transform = `translate3d(${(freeItemPos.x - freeItemPos.w / 2).toFixed(1)}px, ${(freeItemPos.y - freeItemPos.h / 2).toFixed(1)}px, 0) rotate(${freeItemPos.rot.toFixed(1)}deg)`;
    }

    function detachItem(type, x, y) {
      if (destroyed || !parts || !parts[type] || itemDragging || itemReturning || spinRunning || turnIndex !== 0) return;
      clearTimeout(itemHoldTimer);
      clearTimeout(moodResetTimer);
      itemDragging = true;
      moodLock = "sad";
      setFace("faceSad");
      if (navigator.vibrate) navigator.vibrate(16);
      if (type === "staff") {
        if (els.handFistR) els.handFistR.style.display = "none";
        if (els.handOpenR) els.handOpenR.style.display = "block";
      }

      const rect = getItemScreenRect(type);
      const targetEl = getDraggableEl(type);
      if (targetEl) targetEl.style.visibility = "hidden";

      freeItemEl = document.createElement("img");
      freeItemEl.className = "mw-wizard-free-staff";
      freeItemEl.alt = "";
      freeItemEl.src = parts[type].src;
      bindTouchBlocker(freeItemEl);
      freeItemPos = {
        x,
        y,
        rot: 0,
        w: rect.w,
        h: rect.h
      };
      updateFreeItemTransform();
      document.body.appendChild(freeItemEl);
    }

    function onWindowItemMove(e) {
      if (!itemPressing || e.pointerId !== itemPointerId) return;
      e.preventDefault();
      e.stopPropagation();
      itemCurX = e.clientX;
      itemCurY = e.clientY;

      if (!itemDragging) {
        if (Math.hypot(itemCurX - itemStartX, itemCurY - itemStartY) >= 10) {
          detachItem(dragItemType, itemCurX, itemCurY);
        }
        return;
      }

      const dx = itemCurX - freeItemPos.x;
      freeItemPos.x = itemCurX;
      freeItemPos.y = itemCurY;
      freeItemPos.rot = Math.max(-28, Math.min(28, dx * 1.1));
      updateFreeItemTransform();
    }

    function onWindowItemUp(e) {
      if (!itemPressing || (e && itemPointerId !== null && e.pointerId !== itemPointerId)) return;
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      clearTimeout(itemHoldTimer);
      window.removeEventListener("pointermove", onWindowItemMove, true);
      window.removeEventListener("pointerup", onWindowItemUp, true);
      window.removeEventListener("pointercancel", onWindowItemUp, true);
      const hitEl = dragItemType === "orb" ? orbHit : staffHit;
      if (itemPointerId !== null) {
        try { hitEl.releasePointerCapture(itemPointerId); } catch (err) {}
      }

      const activeType = dragItemType;
      const wasDragging = itemDragging;
      itemPressing = false;
      itemDragging = false;
      itemPointerId = null;
      unlockPageGestures();

      if (!wasDragging) {
        dragItemType = null;
        return;
      }

      if (!freeItemEl) {
        restoreItemVisual(activeType);
        dragItemType = null;
        triggerHappy();
        return;
      }

      itemReturning = true;
      const startX = freeItemPos.x;
      const startY = freeItemPos.y;
      const startRot = freeItemPos.rot;
      const startTime = performance.now();
      const duration = 420;

      const flyBack = (now) => {
        if (destroyed || !freeItemEl) {
          itemReturning = false;
          dragItemType = null;
          return;
        }
        const raw = Math.min(1, (now - startTime) / duration);
        const t = 1 - Math.pow(1 - raw, 3);
        const dest = getItemScreenRect(activeType);
        freeItemPos.x = startX + (dest.cx - startX) * t;
        freeItemPos.y = startY + (dest.cy - startY) * t - Math.sin(Math.PI * raw) * 32;
        freeItemPos.rot = startRot * (1 - t);
        freeItemPos.w = dest.w;
        freeItemPos.h = dest.h;
        updateFreeItemTransform();

        if (raw < 1) {
          requestAnimationFrame(flyBack);
        } else {
          freeItemEl.remove();
          freeItemEl = null;
          itemReturning = false;
          dragItemType = null;
          restoreItemVisual(activeType);
          spawnMagicBurst(dest.cx, dest.cy, 0.52);
          triggerHappy();
        }
      };
      requestAnimationFrame(flyBack);
    }

    function startItemPress(e, type) {
      if (destroyed || !parts || !parts[type] || itemPressing || itemDragging || itemReturning || spinRunning || turnIndex !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      lockPageGestures();

      dragItemType = type;
      itemPressing = true;
      itemPointerId = e.pointerId;
      itemStartX = e.clientX;
      itemStartY = e.clientY;
      itemCurX = e.clientX;
      itemCurY = e.clientY;

      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
      window.addEventListener("pointermove", onWindowItemMove, true);
      window.addEventListener("pointerup", onWindowItemUp, true);
      window.addEventListener("pointercancel", onWindowItemUp, true);

      clearTimeout(itemHoldTimer);
      itemHoldTimer = setTimeout(() => {
        if (itemPressing && !itemDragging && dragItemType === type) {
          detachItem(type, itemCurX, itemCurY);
        }
      }, 220);
    }

    function clampWizardPos(x, y) {
      const padX = 68;
      const padTop = 94;
      const padBottom = 104;
      return {
        x: Math.max(padX, Math.min(Math.max(padX, window.innerWidth - padX), x)),
        y: Math.max(padTop, Math.min(Math.max(padTop, window.innerHeight - padBottom), y))
      };
    }

    function onWindowCharMove(e) {
      if (!charTouchActive || e.pointerId !== charPointerId) return;
      e.preventDefault();
      e.stopPropagation();
      const dx = e.clientX - charLastX;
      const dy = e.clientY - charLastY;
      charLastX = e.clientX;
      charLastY = e.clientY;
      charMoveDist += Math.hypot(dx, dy);

      if (charDragging) {
        const clamped = clampWizardPos(e.clientX + charDragOffsetX, e.clientY + charDragOffsetY);
        posX = clamped.x;
        posY = clamped.y;
        velX = Math.max(-90, Math.min(90, dx * 6));
        const dragRot = Math.max(-10, Math.min(10, velX * 0.14));
        actor.style.transform = `translate3d(${posX.toFixed(1)}px, ${posY.toFixed(1)}px, 0) scale(${(WIZARD_SCALE * 1.05).toFixed(3)}) rotate(${dragRot.toFixed(2)}deg)`;
        return;
      }

      if (charMoveDist >= 12) {
        clearTimeout(charHoldTimer);
      }

      charHorizTravel += Math.abs(dx);
      if (charHorizTravel >= 18) {
        charDidRub = true;
        clearTimeout(charHoldTimer);
        if (!spinRunning) {
          charHorizTravel = 0;
          playFullSpin();
        }
      }
    }

    function onWindowCharUp(e) {
      if (!charTouchActive || (e && charPointerId !== null && e.pointerId !== charPointerId)) return;
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      clearTimeout(charHoldTimer);
      window.removeEventListener("pointermove", onWindowCharMove, true);
      window.removeEventListener("pointerup", onWindowCharUp, true);
      window.removeEventListener("pointercancel", onWindowCharUp, true);

      const wasDragging = charDragging;
      charDragging = false;
      charTouchActive = false;
      charPointerId = null;
      unlockPageGestures();

      if (wasDragging) {
        targetX = posX;
        targetY = posY;
        velX = 0;
        velY = 0;
        nextTargetAt = performance.now() + 2600;
        return;
      }

      if (!charDidRub && charMoveDist < 12) {
        triggerAngry();
      }
    }

    function startCharInteract(e) {
      if (destroyed || itemPressing || itemDragging || itemReturning || charTouchActive) return;
      e.preventDefault();
      e.stopPropagation();
      lockPageGestures();

      charTouchActive = true;
      charDragging = false;
      charPointerId = e.pointerId;
      charStartX = e.clientX;
      charStartY = e.clientY;
      charLastX = e.clientX;
      charLastY = e.clientY;
      charMoveDist = 0;
      charHorizTravel = 0;
      charDidRub = false;

      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
      window.addEventListener("pointermove", onWindowCharMove, true);
      window.addEventListener("pointerup", onWindowCharUp, true);
      window.addEventListener("pointercancel", onWindowCharUp, true);

      clearTimeout(charHoldTimer);
      charHoldTimer = setTimeout(() => {
        if (!destroyed && charTouchActive && !charDidRub && !spinRunning && charMoveDist < 12) {
          charDragging = true;
          charDragOffsetX = posX - charLastX;
          charDragOffsetY = posY - charLastY;
          velX = 0;
          velY = 0;
          if (navigator.vibrate) navigator.vibrate(18);
          actor.style.transform = `translate3d(${posX.toFixed(1)}px, ${posY.toFixed(1)}px, 0) scale(${(WIZARD_SCALE * 1.05).toFixed(3)}) rotate(0deg)`;
        }
      }, 260);
    }

    staffHit.addEventListener("pointerdown", (e) => startItemPress(e, "staff"));
    orbHit.addEventListener("pointerdown", (e) => startItemPress(e, "orb"));
    headHit.addEventListener("pointerdown", startCharInteract);
    bodyHit.addEventListener("pointerdown", startCharInteract);

    function tick(now) {
      if (destroyed) return;
      rafId = requestAnimationFrame(tick);
      if (paused || !parts) return;

      const elapsed = now - lastFrameAt;
      if (elapsed < 32) return;
      const dt = Math.min(0.05, Math.max(0.001, elapsed / 1000));
      lastFrameAt = now;
      const t = now / 1000;

      // 飄動位置更新（互動或轉圈中暫停移動，避免逃離手指）
      if (!itemPressing && !itemDragging && !itemReturning && !charTouchActive && !spinRunning && turnIndex === 0) {
        if (now >= nextTargetAt || Math.hypot(targetX - posX, targetY - posY) < 28) {
          pickNextWaypoint();
        }
        const dx = targetX - posX;
        const dy = targetY - posY;
        const dist = Math.hypot(dx, dy) || 1;
        const desiredSpeed = Math.min(46, dist * 0.42);
        const ax = ((dx / dist) * desiredSpeed - velX) * 1.8;
        const ay = ((dy / dist) * desiredSpeed - velY) * 1.8;
        velX += ax * dt;
        velY += ay * dt;
        posX += velX * dt;
        posY += velY * dt;
      } else {
        velX *= 0.85;
        velY *= 0.85;
      }

      // 視窗邊界保護
      const padX = 68;
      const padTop = 94;
      const padBottom = 104;
      posX = Math.max(padX, Math.min(Math.max(padX, window.innerWidth - padX), posX));
      posY = Math.max(padTop, Math.min(Math.max(padTop, window.innerHeight - padBottom), posY));

      const bobY = charDragging ? 0 : Math.sin(t * 2.35) * 7.5;
      const activeScale = charDragging ? WIZARD_SCALE * 1.05 : WIZARD_SCALE;
      const bankRot = Math.max(-7, Math.min(7, velX * 0.14));
      actor.style.transform = `translate3d(${posX.toFixed(1)}px, ${(posY + bobY).toFixed(1)}px, 0) scale(${activeScale.toFixed(3)}) rotate(${bankRot.toFixed(2)}deg)`;

      // 紙娃娃局部動態（呼吸、披風、頭髮、手臂、雙腿、星球、前後帽簷同步）
      if (turnIndex === 0 && els.headGrp) {
        let headTilt = Math.sin(t * 1.7) * 2.8;
        let armLRot = Math.sin(t * 2.2) * 2.2;
        let forearmLRot = Math.sin(t * 2.2 - 0.7) * 6.5;
        let armRRot = Math.sin(t * 2.1 + 0.8) * 2.2;
        let forearmRRot = Math.sin(t * 2.1 - 0.4) * 6;
        if (itemDragging && freeItemEl) {
          const lookDx = freeItemPos.x - posX;
          headTilt = Math.max(-14, Math.min(14, lookDx * 0.08));
          if (dragItemType === "staff") {
            armRRot = -5;
            forearmRRot = -22 + Math.sin(t * 6) * 5;
          } else if (dragItemType === "orb") {
            armLRot = 5;
            forearmLRot = 22 + Math.sin(t * 6) * 5;
          }
        }
        const headTransform = `translateY(${(Math.sin(t * 2.35 - 0.5) * 2.2).toFixed(2)}px) rotate(${headTilt.toFixed(2)}deg)`;
        els.headGrp.style.transform = headTransform;
        if (els.hatBackGrp) els.hatBackGrp.style.transform = headTransform;
        els.hairBack.style.transform = `rotate(${(headTilt * 0.7 + Math.sin(t * 2.35 - 1.1) * 3.2).toFixed(2)}deg)`;
        els.capeBack.style.transform = `scaleY(${(1 + Math.sin(t * 2.35 - 0.8) * 0.035).toFixed(3)}) skewX(${(Math.sin(t * 1.9) * 3.2).toFixed(2)}deg)`;
        els.legL.style.transform = `rotate(${(5 + Math.sin(t * 2.5) * 6.5).toFixed(2)}deg)`;
        els.legR.style.transform = `rotate(${(-5 + Math.sin(t * 2.5 + 1.2) * 6.5).toFixed(2)}deg)`;
        els.armL.style.transform = `rotate(${armLRot.toFixed(2)}deg)`;
        els.forearmLGrp.style.transform = `rotate(${forearmLRot.toFixed(2)}deg)`;
        els.armR.style.transform = `rotate(${armRRot.toFixed(2)}deg)`;
        els.forearmRGrp.style.transform = `rotate(${forearmRRot.toFixed(2)}deg)`;
        if (els.orb) {
          els.orb.style.transform = `translateY(${(Math.sin(t * 3.4) * 6.5).toFixed(2)}px) rotate(${(Math.sin(t * 1.8) * 10).toFixed(2)}deg)`;
        }
      }
    }

    loadWizardParts().then((loaded) => {
      if (destroyed || !loaded) return;
      parts = loaded;
      buildRigDOM();
      setFace("faceSmile");
      pickNextWaypoint();
      layer.classList.add("is-ready");
      scheduleIdleExpression();
      lastFrameAt = performance.now();
      rafId = requestAnimationFrame(tick);
    });

    return {
      setPaused(flag) {
        paused = Boolean(flag);
        if (!paused) lastFrameAt = performance.now();
      },
      celebrateStamp() {
        if (destroyed || paused || !parts) return;
        spawnGlitterShower();
        if (!spinRunning && !itemDragging && !itemReturning) {
          playFullSpin();
        }
      },
      destroy() {
        destroyed = true;
        clearTimeout(exprTimer);
        clearTimeout(moodResetTimer);
        clearTimeout(spinTimer);
        clearTimeout(itemHoldTimer);
        clearTimeout(charHoldTimer);
        if (rafId) cancelAnimationFrame(rafId);
        window.removeEventListener("pointermove", onWindowItemMove, true);
        window.removeEventListener("pointerup", onWindowItemUp, true);
        window.removeEventListener("pointercancel", onWindowItemUp, true);
        window.removeEventListener("pointermove", onWindowCharMove, true);
        window.removeEventListener("pointerup", onWindowCharUp, true);
        window.removeEventListener("pointercancel", onWindowCharUp, true);
        if (touchLockCount > 0) {
          touchLockCount = 0;
          window.removeEventListener("touchmove", blockWindowTouchMove, { capture: true });
        }
        if (freeItemEl) {
          freeItemEl.remove();
          freeItemEl = null;
        }
        layer.remove();
      }
    };
  }

  function syncFloatingWizard() {
    const active = isThemeActive();
    if (!active) {
      if (floatingWizardCtrl) {
        floatingWizardCtrl.destroy();
        floatingWizardCtrl = null;
      }
      return;
    }
    if (!floatingWizardCtrl) {
      floatingWizardCtrl = createFloatingWizard();
    }
    const shouldPause = document.hidden
      || document.body.classList.contains("midnight-lock")
      || document.body.classList.contains("theme-stage-lock");
    floatingWizardCtrl.setPaused(shouldPause);
  }

  function initRuntime() {
    if (runtimeInitialized) return;
    runtimeInitialized = true;
    ensureThemeStyle();
    syncSettingsIcon();
    syncBackgroundMedia();
    syncFloatingWizard();
    if (isThemeActive()) preloadMagicAudioRaw();
    const warmUpAudio = () => {
      if (!isThemeActive()) return;
      const ctx = getMagicAudioContext();
      if (ctx) loadMagicAudioBuffer(ctx);
    };
    window.addEventListener("pointerdown", warmUpAudio, { once: true, passive: true });

    themeObserver = new MutationObserver(() => {
      ensureThemeStyle();
      syncSettingsIcon();
      syncBackgroundMedia();
      syncFloatingWizard();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"]
    });

    const syncRuntimePlayback = () => {
      syncVideoPlayback();
      syncFloatingWizard();
    };
    midnightObserver = new MutationObserver(syncRuntimePlayback);
    midnightObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ["class"]
    });

    document.addEventListener("visibilitychange", syncRuntimePlayback);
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
