/* === 主題外掛：恐龍世界・考古挖掘版 (dino-world) 中點展開定長骨頭畫框、暴龍頭骨角框、稜角琥珀獎章與化石坑拼圖 === */
(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  let dnFrameSeq = 0;
  let dnMedalSeq = 0;
  let dnFlashSeq = 0;
  let dnFossilSeq = 0;
  let dnRuntimeInitialized = false;
  let dnSyncRafId = 0;
  let dnFrameResizeObserver = null;
  let wasMidnightLocked = false;

  const DN_BONE_THICKNESS = 32; // 原邊條約 16px 的兩倍寬
  const DN_DIG_CELL = 2; // 空白區考古深度圖取樣步長（2px 兼顧細膩度與效能）
  const DN_FOSSIL_REVEAL_RATIO = 0.9; // 化石本體挖出達 90% 時掉落木頭名牌
  const DN_DINO_SPECIES = [
    { id: 0, name: "暴龍" },
    { id: 1, name: "三角龍" },
    { id: 2, name: "翼手龍" },
    { id: 3, name: "劍龍" },
    { id: 4, name: "腕龍" },
    { id: 5, name: "甲龍" },
    { id: 6, name: "棘龍" },
    { id: 7, name: "副櫛龍" },
    { id: 8, name: "迅猛龍" },
    { id: 9, name: "蛇頸龍" }
  ];
  const DN_LIVING_SHEET_URL = (() => {
    const src = document.currentScript && document.currentScript.src;
    if (src) {
      try {
        return new URL("dino-living-sheet.webp", src).href;
      } catch (e) {}
    }
    return "themes/dino-world/dino-living-sheet.webp";
  })();
  // 對應 10 種恐龍在 dino-living-sheet.webp 中的精準裁切比例 [x, y, w, h]（自動避開下方文字標籤）
  const DN_LIVING_CROP_RECTS = [
    [0.012, 0.128, 0.196, 0.294], // 0: 暴龍
    [0.207, 0.168, 0.192, 0.252], // 1: 三角龍
    [0.404, 0.134, 0.188, 0.244], // 2: 翼手龍
    [0.600, 0.182, 0.195, 0.240], // 3: 劍龍
    [0.800, 0.090, 0.186, 0.332], // 4: 腕龍
    [0.020, 0.610, 0.182, 0.240], // 5: 甲龍
    [0.203, 0.592, 0.204, 0.258], // 6: 棘龍
    [0.418, 0.558, 0.178, 0.292], // 7: 副櫛龍
    [0.591, 0.590, 0.200, 0.262], // 8: 迅猛龍
    [0.796, 0.568, 0.184, 0.282]  // 9: 蛇頸龍
  ];
  const dnDigState = {
    zone: null,
    pitArea: null,
    canvas: null,
    ctx: null,
    terrainCanvas: null,
    terrainCtx: null,
    shadowCanvas: null,
    shadowCtx: null,
    maskCanvas: null,
    maskCtx: null,
    compCanvas: null,
    compCtx: null,
    fossilHitCanvas: null,
    fossilHitCtx: null,
    fossilMask: null,
    fossilTotalCells: 0,
    fossilMaskKey: "",
    cssW: 0,
    cssH: 0,
    gw: 0,
    gh: 0,
    depth: null,
    hasDig: false,
    speciesIdx: -1,
    signShown: false,
    signEl: null,
    signTimer: 0,
    livingEl: null,
    livingShown: false,
    livingSheetImg: null,
    livingSheetStatus: "idle",
    resetBtn: null,
    dustTimer: 0,
    refillTimer: 0,
    speciesImgs: new Array(DN_DINO_SPECIES.length).fill(null),
    speciesLoading: false
  };

  function escapeHTML(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function ensureDinoAnimStyle() {
    let style = document.getElementById("dino-world-theme-style");
    if (!style) {
      style = document.createElement("style");
      style.id = "dino-world-theme-style";
      document.head.appendChild(style);
    }
    style.textContent = `
      /* === 恐龍世界主題：土色底文字清晰度與目標模式 === */
      html[data-theme="dino-world"] {
        --text-main: #3b1e08;
        --text-sub: #6e411d;
        --theme-text-color: #92400e;
      }
      html[data-theme="dino-world"] .mode-switch-arrow {
        color: #fff6e5 !important;
        text-shadow: 0 1px 3px rgba(68, 34, 10, 0.72);
      }
      html[data-theme="dino-world"] .empty-hint,
      html[data-theme="dino-world"] .ach-filter-label {
        color: #fff7e8;
        text-shadow: 0 1px 2px rgba(68, 34, 10, 0.7);
      }
      html[data-theme="dino-world"] .ach-filter-circle {
        border-color: #fff3dc;
        background: rgba(110, 58, 18, 0.55);
      }
      html[data-theme="dino-world"] .ach-filter-input:checked + .ach-filter-circle {
        border-color: #fde047;
        background: #f59e0b;
      }
      html[data-theme="dino-world"] .achievement-card.rose-gold {
        background: linear-gradient(128deg, #fffbeb 0%, #fef3c7 36%, #fde68a 100%) !important;
        border: 2.2px solid #d97706 !important;
        border-left: 7px solid #b45309 !important;
        color: #78350f !important;
      }
      html[data-theme="dino-world"] .achievement-card.rose-gold .achievement-name {
        color: #78350f !important;
      }
      html[data-theme="dino-world"] .achievement-card.rose-gold .achievement-meta {
        color: #92400e !important;
      }
      html[data-theme="dino-world"] .achievement-card.rose-gold .achievement-age-tag {
        background: #ffffff !important;
        border: 1px solid #f59e0b;
        color: #b45309 !important;
      }
      html[data-theme="dino-world"] .simple-mode-bar {
        background: rgba(255, 249, 238, 0.94);
        border-bottom: 2px solid #7d451b;
      }
      html[data-theme="dino-world"] .simple-mode-title {
        color: #451a03;
      }
      html[data-theme="dino-world"] .simple-goal-card {
        background: linear-gradient(145deg, #fffdf8 0%, #f6e7cc 100%);
        border: 2.5px solid #6c3914;
        box-shadow: 0 5px 0 rgba(78, 39, 12, 0.28);
      }
      html[data-theme="dino-world"] .simple-stamp-grid {
        background: rgba(255, 250, 240, 0.94);
        border: 2.5px solid #7d451b;
      }
      html[data-theme="dino-world"] .simple-stamp-box {
        background: #faf0dd;
        border-color: #c28e5c;
      }
      html[data-theme="dino-world"] .simple-stamp-box.is-next {
        background: #fef9c3;
        border-color: #d97706;
      }

      /* === 恐龍骨頭畫框：雙倍寬骨條與四角暴龍頭骨角框 === */
      html[data-theme="dino-world"] .history-frame-box .wood-rail-top {
        top: -8px;
        height: 32px;
        overflow: visible;
      }
      html[data-theme="dino-world"] .history-frame-box .wood-rail-bottom {
        bottom: -8px;
        height: 32px;
        overflow: visible;
      }
      html[data-theme="dino-world"] .history-frame-box .wood-rail-left {
        left: -8px;
        width: 32px;
        overflow: visible;
      }
      html[data-theme="dino-world"] .history-frame-box .wood-rail-right {
        right: -8px;
        width: 32px;
        overflow: visible;
      }
      html[data-theme="dino-world"] .history-frame-box .wood-corner {
        width: 52px;
        height: 52px;
        overflow: visible;
        z-index: 4;
      }
      html[data-theme="dino-world"] .history-frame-box .wood-corner-tl { top: -13px; left: -13px; }
      html[data-theme="dino-world"] .history-frame-box .wood-corner-tr { top: -13px; right: -13px; }
      html[data-theme="dino-world"] .history-frame-box .wood-corner-bl { bottom: -13px; left: -13px; }
      html[data-theme="dino-world"] .history-frame-box .wood-corner-br { bottom: -13px; right: -13px; }

      /* 非裱框動畫時隱藏內建角落閃光 */
      html[data-theme="dino-world"] .dn-corner-flash {
        opacity: 0;
        pointer-events: none;
      }

      /* === 設定按鈕：無圓框、朝左看的暴龍頭骨（按下時張嘴） === */
      .dn-gear-skull-svg {
        display: none;
        width: 100%;
        height: 100%;
        pointer-events: none;
        overflow: visible;
        transform: scale(1.14);
        filter: drop-shadow(0 2px 2px rgba(62, 30, 8, 0.34));
      }
      html[data-theme="dino-world"] #btn-open-settings {
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
        padding: 0 !important;
        overflow: visible;
      }
      html[data-theme="dino-world"] #btn-open-settings > svg:not(.dn-gear-skull-svg),
      html[data-theme="dino-world"] .inline-gear-icon > svg:not(.dn-gear-skull-svg) {
        display: none;
      }
      html[data-theme="dino-world"] #btn-open-settings > .dn-gear-skull-svg,
      html[data-theme="dino-world"] .inline-gear-icon > .dn-gear-skull-svg {
        display: block;
      }
      html[data-theme="dino-world"] .dn-gear-cranium,
      html[data-theme="dino-world"] .dn-gear-jaw {
        transform-box: view-box;
        transform-origin: 74px 58px;
        transition: transform 0.16s cubic-bezier(0.22, 1.32, 0.36, 1);
      }
      html[data-theme="dino-world"] #btn-open-settings:active .dn-gear-cranium,
      html[data-theme="dino-world"] #btn-open-settings.dn-skull-chomp .dn-gear-cranium {
        transform: rotate(7deg);
      }
      html[data-theme="dino-world"] #btn-open-settings:active .dn-gear-jaw,
      html[data-theme="dino-world"] #btn-open-settings.dn-skull-chomp .dn-gear-jaw {
        transform: rotate(-28deg);
      }

      /* === 當日任務卡左上角：略縮小、往左上方移動（把手露出泡泡外） === */
      .dn-task-sprout-svg {
        display: none;
        position: absolute;
        top: -20px;
        left: -18px;
        width: 48px;
        height: 45px;
        pointer-events: none;
        z-index: 4;
        overflow: visible;
        filter: drop-shadow(0 3px 3px rgba(58, 28, 8, 0.44));
      }
      html[data-theme="dino-world"] #task-wall-list > .task-item:not(.achievement-task):not(.past-task):not(.edit-mode-item) > .dn-task-sprout-svg {
        display: block;
      }

      /* === 任務泡泡（含當日與歷史紀錄）底層：不規則挖掘化石坑與等比例直向恐龍切片 === */
      html[data-theme="dino-world"] .task-item:not(.achievement-task):not(.edit-selected) {
        position: relative;
      }
      html[data-theme="dino-world"] .task-item > :not(.dn-task-fossil-pit):not(.dn-task-sprout-svg) {
        position: relative;
        z-index: 2;
      }
      .dn-task-fossil-pit {
        display: none;
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        border-radius: inherit;
        overflow: hidden;
        pointer-events: none;
        z-index: 0;
      }
      html[data-theme="dino-world"] .task-item:not(.achievement-task):not(.edit-selected) > .dn-task-fossil-pit {
        display: block;
      }
      .dn-pit-bg,
      .dn-pit-fg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        display: block;
      }
      .dn-pit-bg { z-index: 0; }
      .dn-pit-fossil-mask {
        position: absolute;
        inset: 5px 6px;
        z-index: 1;
        overflow: hidden;
        -webkit-mask-image: radial-gradient(ellipse 49% 48% at 50% 51%, rgba(0, 0, 0, 0.98) 0%, rgba(0, 0, 0, 0.96) calc(100% - 7px), rgba(0, 0, 0, 0) 100%);
        mask-image: radial-gradient(ellipse 49% 48% at 50% 51%, rgba(0, 0, 0, 0.98) 0%, rgba(0, 0, 0, 0.96) calc(100% - 7px), rgba(0, 0, 0, 0) 100%);
      }
      .dn-pit-fossil-svg {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 320px;
        height: 140px;
        transform: translate(-50%, -50%);
        display: block;
      }
      .dn-pit-fg { z-index: 2; }

      /* === 任務牆下方：連續土堆圍起的固定範圍互動挖掘區（約 5 個一章任務框高） === */
      .dn-dig-zone {
        display: none;
        position: relative;
        width: 100%;
        margin: 12px 0 0;
        padding: 14px 12px;
        box-sizing: border-box;
        overflow: visible;
      }
      html[data-theme="dino-world"] #tab-tasks .dn-dig-zone {
        display: block;
      }
      html[data-theme="dino-world"] #tab-tasks .dn-dig-zone.dn-dig-hidden {
        display: none;
      }
      body.midnight-lock .dn-dig-zone {
        pointer-events: none;
      }
      .dn-dig-pit-area {
        position: relative;
        width: 100%;
        height: 100%;
        border-radius: 20px;
        overflow: hidden;
        cursor: pointer;
        background-color: #aa6227;
        background-image:
          url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cg%3E%3Ccircle cx='14' cy='18' r='1.7' fill='%23814516' opacity='0.58'/%3E%3Ccircle cx='46' cy='11' r='1.2' fill='%23723b12' opacity='0.52'/%3E%3Ccircle cx='88' cy='22' r='2.1' fill='%23874919' opacity='0.55'/%3E%3Ccircle cx='106' cy='40' r='1.3' fill='%23c0773b' opacity='0.45'/%3E%3Ccircle cx='28' cy='46' r='1.4' fill='%23be7539' opacity='0.42'/%3E%3Ccircle cx='64' cy='38' r='1.9' fill='%237a4014' opacity='0.54'/%3E%3Ccircle cx='16' cy='76' r='2.2' fill='%23854718' opacity='0.52'/%3E%3Ccircle cx='52' cy='68' r='1.3' fill='%23723b12' opacity='0.56'/%3E%3Ccircle cx='82' cy='62' r='1.5' fill='%23c1783c' opacity='0.4'/%3E%3Ccircle cx='104' cy='82' r='1.8' fill='%237e4315' opacity='0.55'/%3E%3Ccircle cx='34' cy='98' r='1.6' fill='%23783f13' opacity='0.56'/%3E%3Ccircle cx='70' cy='92' r='2.0' fill='%23894b1a' opacity='0.52'/%3E%3Ccircle cx='96' cy='108' r='1.3' fill='%23be7539' opacity='0.44'/%3E%3Ccircle cx='12' cy='110' r='1.2' fill='%23723b12' opacity='0.5'/%3E%3C/g%3E%3C/svg%3E"),
          linear-gradient(180deg, #b0672b 0%, #a86025 54%, #9f5920 100%);
        background-size: 120px 120px, 100% 100%;
        box-shadow: inset 0 3px 10px rgba(68, 32, 8, 0.32);
        user-select: none;
        -webkit-user-select: none;
        -webkit-tap-highlight-color: transparent;
        touch-action: pan-y;
      }
      .dn-dig-mound-svg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        z-index: 4;
        overflow: visible;
        filter: drop-shadow(0 3px 4px rgba(58, 28, 8, 0.34));
      }
      .dn-dig-canvas {
        display: block;
        width: 100%;
        height: 100%;
      }
      .dn-dig-crumb {
        position: absolute;
        width: var(--crumb-sz, 7px);
        height: var(--crumb-sz, 7px);
        border-radius: 42% 58% 52% 48%;
        background: var(--crumb-bg, #8f4f1f);
        box-shadow: 0 1px 2px rgba(52, 24, 7, 0.45);
        pointer-events: none;
        z-index: 3;
        will-change: transform, opacity;
        animation: dnDigCrumbPop 0.44s cubic-bezier(0.18, 0.82, 0.32, 1) forwards;
      }
      @keyframes dnDigCrumbPop {
        0% {
          opacity: 1;
          transform: translate(-50%, -50%) translate3d(0px, 0px, 0) scale(1) rotate(0deg);
        }
        100% {
          opacity: 0;
          transform: translate(-50%, -50%) translate3d(var(--dx, 0px), var(--dy, -26px), 0) scale(0.35) rotate(var(--rot, 90deg));
        }
      }
      .dn-dig-sign {
        position: absolute;
        left: 16px;
        bottom: 12px;
        width: 118px;
        height: 74px;
        pointer-events: auto;
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
        z-index: 4;
        transform-origin: 50% 88%;
        filter: drop-shadow(0 4px 5px rgba(52, 24, 6, 0.45));
        will-change: transform, opacity;
        animation: dnSignDropIn 0.56s cubic-bezier(0.24, 0.88, 0.34, 1) forwards;
        transition: filter 0.18s ease;
      }
      .dn-dig-sign.is-active {
        filter: drop-shadow(0 0 8px rgba(253, 224, 71, 0.85)) drop-shadow(0 4px 5px rgba(52, 24, 6, 0.45));
      }
      .dn-dig-living {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 18px 20px 30px;
        pointer-events: none;
        z-index: 3;
        background: radial-gradient(ellipse 72% 66% at 50% 50%, rgba(255, 246, 224, 0.52) 0%, rgba(176, 103, 43, 0.18) 68%, rgba(159, 89, 32, 0) 100%);
        will-change: transform, opacity;
        animation: dnLivingPopIn 0.32s cubic-bezier(0.22, 1.24, 0.36, 1) forwards;
      }
      .dn-dig-living.is-vanishing {
        animation: dnLivingFadeOut 0.24s ease-in forwards;
      }
      .dn-dig-living svg,
      .dn-dig-living canvas {
        max-width: min(100%, 290px);
        max-height: min(100%, 290px);
        width: auto;
        height: auto;
        object-fit: contain;
        display: block;
        filter: drop-shadow(0 8px 10px rgba(58, 28, 8, 0.34));
      }
      .dn-dig-living svg {
        width: 100%;
        height: 100%;
      }
      @keyframes dnLivingPopIn {
        0% { opacity: 0; transform: scale(0.76) translate3d(0, 14px, 0); }
        100% { opacity: 1; transform: scale(1) translate3d(0, 0, 0); }
      }
      @keyframes dnLivingFadeOut {
        0% { opacity: 1; transform: scale(1); }
        100% { opacity: 0; transform: scale(0.86) translate3d(0, 8px, 0); }
      }
      .dn-dig-sign svg {
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
      }
      .dn-dig-sign.is-vanishing {
        animation: dnSignVanish 0.54s ease-in forwards;
      }
      @keyframes dnSignDropIn {
        0% {
          opacity: 0;
          transform: translate3d(0, -290px, 0) rotate(-7deg) scale(0.96);
        }
        12% {
          opacity: 1;
        }
        62% {
          opacity: 1;
          transform: translate3d(0, 4px, 0) rotate(-1.5deg) scale(1.05, 0.91);
        }
        78% {
          opacity: 1;
          transform: translate3d(0, -6px, 0) rotate(-3deg) scale(0.98, 1.03);
        }
        90% {
          opacity: 1;
          transform: translate3d(0, 1px, 0) rotate(-1.8deg) scale(1.01, 0.99);
        }
        100% {
          opacity: 1;
          transform: translate3d(0, 0, 0) rotate(-2deg) scale(1);
        }
      }
      @keyframes dnSignVanish {
        0% {
          opacity: 1;
          transform: translate3d(0, 0, 0) rotate(-2deg) scale(1);
        }
        100% {
          opacity: 0;
          transform: translate3d(-4px, 8px, 0) rotate(-5deg) scale(0.9);
        }
      }
      .dn-dig-reset-btn {
        position: absolute;
        right: 18px;
        bottom: 18px;
        z-index: 6;
        width: 38px;
        height: 38px;
        padding: 0;
        border-radius: 50%;
        border: 2.2px solid #6c3914;
        background: linear-gradient(180deg, #fffdf7 0%, #f6e7cc 100%);
        color: #92400e;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: 0 3px 0 rgba(78, 39, 12, 0.34), 0 4px 10px rgba(58, 28, 8, 0.26);
        transition: transform 0.14s ease, filter 0.18s ease;
        -webkit-tap-highlight-color: transparent;
      }
      .dn-dig-reset-btn:active {
        transform: scale(0.92);
      }
      .dn-dig-reset-btn svg {
        width: 21px;
        height: 21px;
        display: block;
        pointer-events: none;
      }
      .dn-dig-reset-btn.is-spinning svg {
        animation: dnDigResetSpin 0.42s cubic-bezier(0.22, 1.15, 0.36, 1);
      }
      @keyframes dnDigResetSpin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
      .dn-dig-dust-layer {
        position: absolute;
        inset: 0;
        pointer-events: none;
        z-index: 5;
        overflow: hidden;
      }
      .dn-dust-haze {
        position: absolute;
        inset: -12%;
        background:
          radial-gradient(ellipse 68% 58% at 28% 32%, rgba(154, 92, 42, 0.78) 0%, rgba(188, 122, 62, 0.36) 56%, rgba(188, 122, 62, 0) 100%),
          radial-gradient(ellipse 72% 62% at 72% 68%, rgba(138, 80, 32, 0.8) 0%, rgba(178, 114, 56, 0.38) 56%, rgba(178, 114, 56, 0) 100%),
          radial-gradient(ellipse 88% 78% at 50% 50%, rgba(176, 112, 52, 0.68) 0%, rgba(206, 146, 86, 0.28) 68%, rgba(206, 146, 86, 0) 100%);
        opacity: 0;
        will-change: transform, opacity;
        animation: dnDustHazeFlow 2s ease-out forwards;
      }
      .dn-dig-dust-puff {
        position: absolute;
        width: var(--dust-sz, 110px);
        height: var(--dust-sz, 110px);
        border-radius: 50%;
        background: radial-gradient(
          circle at 46% 44%,
          var(--dust-c1, rgba(156, 94, 42, 0.92)) 0%,
          var(--dust-c2, rgba(196, 134, 74, 0.52)) 48%,
          rgba(196, 134, 74, 0) 76%
        );
        opacity: 0;
        will-change: transform, opacity;
        animation: dnDustPuffFlow var(--dust-dur, 1.95s) cubic-bezier(0.22, 0.78, 0.36, 1) var(--dust-delay, 0ms) forwards;
      }
      @keyframes dnDustHazeFlow {
        0% { opacity: 0; transform: scale(0.9) translate3d(0, 12px, 0); }
        24% { opacity: 0.96; transform: scale(1.02) translate3d(0, 0, 0); }
        40% { opacity: 0.92; transform: scale(1.05) translate3d(0, -4px, 0); }
        100% { opacity: 0; transform: scale(1.16) translate3d(0, -18px, 0); }
      }
      @keyframes dnDustPuffFlow {
        0% {
          opacity: 0;
          transform: translate(-50%, -50%) translate3d(0px, 16px, 0) scale(0.35);
        }
        24% {
          opacity: var(--dust-op, 0.88);
          transform: translate(-50%, -50%) translate3d(calc(var(--dx, 0px) * 0.2), calc(var(--dy, -26px) * 0.18), 0) scale(1.04);
        }
        42% {
          opacity: calc(var(--dust-op, 0.88) * 0.92);
          transform: translate(-50%, -50%) translate3d(calc(var(--dx, 0px) * 0.44), calc(var(--dy, -26px) * 0.4), 0) scale(1.16);
        }
        100% {
          opacity: 0;
          transform: translate(-50%, -50%) translate3d(var(--dx, 0px), var(--dy, -26px), 0) scale(1.48);
        }
      }

      /* === 跨日裱框動畫 1：鏟子往左邊螢幕旋轉一圈拋物線丟出 === */
      .dn-shovel-toss-x {
        position: fixed;
        pointer-events: none;
        z-index: 9999;
        will-change: transform;
        animation: dnShovelTossX 1.05s cubic-bezier(0.22, 0.08, 0.72, 0.96) var(--toss-delay, 0ms) forwards;
      }
      .dn-shovel-toss-y {
        width: 100%;
        height: 100%;
        transform-origin: center center;
        will-change: transform, opacity;
        animation: dnShovelTossY 1.05s linear var(--toss-delay, 0ms) forwards;
      }
      .dn-shovel-toss-y svg {
        width: 100%;
        height: 100%;
        display: block;
        overflow: visible;
      }
      @keyframes dnShovelTossX {
        0% { transform: translate3d(0px, 0px, 0); }
        100% { transform: translate3d(-115vw, 0px, 0); }
      }
      @keyframes dnShovelTossY {
        0% { transform: translate3d(0px, 0px, 0) rotate(0deg) scale(1); opacity: 1; }
        28% { transform: translate3d(0px, -86px, 0) rotate(-135deg) scale(1.06); opacity: 1; }
        56% { transform: translate3d(0px, -46px, 0) rotate(-255deg) scale(1.02); opacity: 1; }
        82% { transform: translate3d(0px, 72px, 0) rotate(-355deg) scale(0.95); opacity: 0.92; }
        100% { transform: translate3d(0px, 176px, 0) rotate(-420deg) scale(0.86); opacity: 0; }
      }

      /* === 跨日裱框動畫 2：四邊從中點同時往兩側生成骨頭（0.10s ~ 0.62s） === */
      html[data-theme="dino-world"] .history-frame-box.anim-frame-staging .dn-bone-piece {
        opacity: 0;
        transform-box: fill-box;
        transform-origin: center;
        animation: dnBonePopIn 0.22s cubic-bezier(0.22, 1.32, 0.36, 1) var(--bone-delay, 0.1s) forwards;
      }
      @keyframes dnBonePopIn {
        0% { opacity: 0; transform: scale(0.22) rotate(-10deg); }
        68% { opacity: 1; transform: scale(1.1) rotate(2deg); }
        100% { opacity: 1; transform: scale(1) rotate(0deg); }
      }

      /* === 跨日裱框動畫 3：四邊在角落相交時觸發閃光特效（0.56s ~ 0.88s） === */
      html[data-theme="dino-world"] .history-frame-box.anim-frame-staging:not(.achievement-export-frame) .dn-corner-flash {
        transform-box: fill-box;
        transform-origin: center;
        animation: dnCornerSpark 0.32s ease-out 0.56s forwards;
      }
      @keyframes dnCornerSpark {
        0% { opacity: 0; transform: scale(0.2) rotate(-25deg); }
        42% { opacity: 1; transform: scale(1.32) rotate(12deg); }
        100% { opacity: 0; transform: scale(1.65) rotate(36deg); }
      }

      /* === 跨日裱框動畫 4：閃光結束後放上四角暴龍頭骨角框（0.76s ~ 1.02s） === */
      html[data-theme="dino-world"] .history-frame-box.anim-frame-staging .dn-skull-corner {
        opacity: 0;
        transform-box: fill-box;
        transform-origin: center;
        animation: dnSkullPopIn 0.26s cubic-bezier(0.22, 1.34, 0.36, 1) 0.76s forwards;
      }
      @keyframes dnSkullPopIn {
        0% { opacity: 0; transform: scale(0.25) rotate(-18deg); }
        70% { opacity: 1; transform: scale(1.14) rotate(4deg); }
        100% { opacity: 1; transform: scale(1) rotate(0deg); }
      }

      /* === 跨日裱框動畫 5：最後琥珀獎章落上右上角（0.94s ~ 1.28s，確保換頁前完成） === */
      html[data-theme="dino-world"] .history-frame-box.anim-frame-staging .history-medal-badge {
        transform-origin: center center;
        animation: dnAmberDropIn 0.34s cubic-bezier(0.22, 1.28, 0.36, 1) 0.94s both !important;
      }
      @keyframes dnAmberDropIn {
        0% { opacity: 0; transform: translate3d(16px, -38px, 0) scale(1.24) rotate(14deg); }
        68% { opacity: 1; transform: translate3d(0px, 4px, 0) scale(0.94) rotate(-3deg); }
        100% { opacity: 1; transform: translate3d(0px, 0px, 0) scale(1) rotate(0deg); }
      }

      @media (prefers-reduced-motion: reduce) {
        .dn-shovel-toss-x,
        .dn-shovel-toss-y,
        html[data-theme="dino-world"] .history-frame-box.anim-frame-staging .dn-bone-piece,
        html[data-theme="dino-world"] .history-frame-box.anim-frame-staging .dn-skull-corner,
        html[data-theme="dino-world"] .history-frame-box.anim-frame-staging .history-medal-badge {
          animation: none !important;
          opacity: 1 !important;
        }
        html[data-theme="dino-world"] .history-frame-box.anim-frame-staging .dn-corner-flash {
          animation: none;
          opacity: 0;
        }
        .dn-dig-crumb,
        .dn-dig-dust-layer {
          display: none;
        }
        .dn-dig-sign {
          animation: none !important;
        }
      }
    `;
  }

  /* 設定按鈕專屬：朝左看的暴龍頭骨（無圓框，按下時嘴巴張開） */
  function ensureGearSkullIcon() {
    const btn = document.getElementById("btn-open-settings");
    if (!btn) return;
    btn.querySelector(".dn-gear-egg-svg")?.remove();
    if (!btn.querySelector(".dn-gear-skull-svg")) {
      btn.insertAdjacentHTML("beforeend", `
        <svg class="dn-gear-skull-svg" viewBox="0 0 100 100" aria-hidden="true">
          <defs>
            <linearGradient id="dnGearSkullGrad" x1="15%" y1="10%" x2="85%" y2="90%">
              <stop offset="0%" stop-color="#fffaf0" />
              <stop offset="56%" stop-color="#f1dfb9" />
              <stop offset="100%" stop-color="#d2af75" />
            </linearGradient>
          </defs>
          <!-- 下顎骨（按下時繞右側關節往下張嘴） -->
          <g class="dn-gear-jaw">
            <path d="M 16 61 L 66 59 C 75 59, 80 54, 83 47 L 78 72 C 72 80, 56 84, 34 80 L 18 72 C 14 70, 13 64, 16 61 Z"
              fill="url(#dnGearSkullGrad)" stroke="#582c0e" stroke-width="4" stroke-linejoin="round" />
            <path d="M 24 61 L 28.5 53.5 L 33 61 M 36 60.5 L 40.5 53.5 L 45 60.5 M 48 60 L 52.5 53.5 L 57 60"
              fill="#fffdf5" stroke="#582c0e" stroke-width="2.2" stroke-linejoin="round" />
          </g>
          <!-- 上頭骨與上排利齒 -->
          <g class="dn-gear-cranium">
            <path d="M 17 55 L 22 64.5 L 27 55 M 29 55.5 L 34 65 L 39 55.5 M 41 56 L 46 64.5 L 51 56 M 53 56 L 57.5 63.5 L 62 55.5"
              fill="#fffdf5" stroke="#582c0e" stroke-width="2.4" stroke-linejoin="round" />
            <path d="M 10 43 C 12 24, 35 14, 65 18 C 80 20, 91 31, 89 46 C 87 56, 77 61, 63 60 L 19 58 C 11 57, 9 50, 10 43 Z"
              fill="url(#dnGearSkullGrad)" stroke="#582c0e" stroke-width="4.2" stroke-linejoin="round" />
            <path d="M 26 26 Q 46 20, 68 25" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" opacity="0.84" />
            <path d="M 56 18.5 L 53 27.5" fill="none" stroke="#8c5a2b" stroke-width="2.2" stroke-linecap="round" opacity="0.72" />
            <ellipse cx="64" cy="37" rx="10.5" ry="9.2" fill="#5b2e10" stroke="#3b1e08" stroke-width="2.6" />
            <ellipse cx="40" cy="39.5" rx="7" ry="5.4" fill="#6b3814" stroke="#3b1e08" stroke-width="2.2" />
            <circle cx="22.5" cy="43" r="4" fill="#6b3814" />
          </g>
        </svg>
      `);
    }
    if (!btn.dataset.dnSkullBound) {
      btn.dataset.dnSkullBound = "1";
      let chompTimer = 0;
      const triggerChomp = () => {
        if (document.documentElement.dataset.theme !== "dino-world") return;
        btn.classList.add("dn-skull-chomp");
        clearTimeout(chompTimer);
        chompTimer = setTimeout(() => btn.classList.remove("dn-skull-chomp"), 340);
      };
      btn.addEventListener("pointerdown", triggerChomp);
      btn.addEventListener("click", triggerChomp);
    }
  }

  /* 任務卡片左上角邊緣的考古小鏟子 */
  function createTaskShovelSVG() {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "dn-task-sprout-svg");
    svg.setAttribute("viewBox", "0 0 32 30");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = `
      <g transform="translate(16, 15) rotate(-34) translate(-16, -15)">
        <path d="M 12.2 2.4 L 19.8 2.4 C 21 2.4, 21.6 3.2, 21.4 4.4 L 20.4 7.4 C 20 8.3, 19.2 8.7, 18.2 8.7 L 13.8 8.7 C 12.8 8.7, 12 8.3, 11.6 7.4 L 10.6 4.4 C 10.4 3.2, 11 2.4, 12.2 2.4 Z"
          fill="#d97706" stroke="#5c2d0c" stroke-width="1.5" stroke-linejoin="round" />
        <rect x="13.8" y="4.5" width="4.4" height="2.4" rx="1" fill="#c07639" stroke="#5c2d0c" stroke-width="0.9" />
        <rect x="14.3" y="8.2" width="3.4" height="8.2" rx="1.2" fill="#b45309" stroke="#5c2d0c" stroke-width="1.4" />
        <rect x="13.4" y="15.2" width="5.2" height="2.6" rx="1" fill="#94a3b8" stroke="#334155" stroke-width="1.2" />
        <path d="M 10.6 17.6 L 21.4 17.6 L 20.6 22.8 C 20.2 25.4, 18 27.6, 16 28.4 C 14 27.6, 11.8 25.4, 11.4 22.8 Z"
          fill="#cbd5e1" stroke="#334155" stroke-width="1.5" stroke-linejoin="round" />
        <path d="M 13.2 19.2 L 13.8 23.6" stroke="#f8fafc" stroke-width="1.4" stroke-linecap="round" opacity="0.9" />
      </g>
      <path d="M 14 26.8 Q 20 22.5, 26.5 26.8 Q 20.5 28.8, 14 26.8 Z"
        fill="#8f5122" stroke="#5b2e10" stroke-width="1.2" stroke-linejoin="round" />
    `;
    return svg;
  }

  /* 跨日動畫步驟 1：所有任務泡泡左上角的鏟子往左邊螢幕轉一圈、帶拋物線慢速丟出去 */
  function triggerMidnightShovelToss() {
    if (document.documentElement.dataset.theme !== "dino-world") return;
    const tabTasks = document.getElementById("tab-tasks");
    if (!tabTasks || tabTasks.classList.contains("hidden")) return;

    const listEl = document.getElementById("task-wall-list");
    if (!listEl) return;

    const shovels = [...listEl.querySelectorAll(":scope > .task-item > .dn-task-sprout-svg")];
    if (shovels.length === 0) return;

    shovels.forEach((svg, idx) => {
      const rect = svg.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const outer = document.createElement("div");
        outer.className = "dn-shovel-toss-x";
        outer.setAttribute("aria-hidden", "true");
        outer.style.left = `${rect.left}px`;
        outer.style.top = `${rect.top}px`;
        outer.style.width = `${rect.width}px`;
        outer.style.height = `${rect.height}px`;
        outer.style.setProperty("--toss-delay", `${idx * 60}ms`);

        const inner = document.createElement("div");
        inner.className = "dn-shovel-toss-y";
        const clone = svg.cloneNode(true);
        clone.removeAttribute("class");
        inner.appendChild(clone);
        outer.appendChild(inner);
        document.body.appendChild(outer);

        setTimeout(() => outer.remove(), 1160 + idx * 60);
      }
      svg.remove();
    });
  }

  /* 解剖學長骨生成器：兩端關節球狀膨大、中間骨幹收細 */
  function makeDinoBone(x1, y1, x2, y2, r1, rm, r2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const t1 = Math.min(0.26, (r1 * 1.18) / len);
    const t2 = Math.max(0.74, 1 - (r2 * 1.18) / len);
    const pt = (t, n) => `${(x1 + ux * len * t + nx * n).toFixed(1)} ${(y1 + uy * len * t + ny * n).toFixed(1)}`;
    const d = [
      `M ${pt(0.03, 0)}`,
      `C ${pt(-0.02, r1 * 0.68)}, ${pt(t1 * 0.34, r1 * 1.14)}, ${pt(t1, r1 * 0.96)}`,
      `C ${pt(t1 + (0.5 - t1) * 0.44, rm * 1.04)}, ${pt(0.5 - (0.5 - t1) * 0.36, rm)}, ${pt(0.5, rm)}`,
      `C ${pt(0.5 + (t2 - 0.5) * 0.36, rm)}, ${pt(t2 - (t2 - 0.5) * 0.44, rm * 1.04)}, ${pt(t2, r2 * 0.96)}`,
      `C ${pt(1 - (1 - t2) * 0.34, r2 * 1.14)}, ${pt(1.02, r2 * 0.68)}, ${pt(0.97, 0)}`,
      `C ${pt(1.02, -r2 * 0.68)}, ${pt(1 - (1 - t2) * 0.34, -r2 * 1.14)}, ${pt(t2, -r2 * 0.96)}`,
      `C ${pt(t2 - (t2 - 0.5) * 0.44, -rm * 1.04)}, ${pt(0.5 + (t2 - 0.5) * 0.36, -rm)}, ${pt(0.5, -rm)}`,
      `C ${pt(0.5 - (0.5 - t1) * 0.36, -rm)}, ${pt(t1 + (0.5 - t1) * 0.44, -rm * 1.04)}, ${pt(t1, -r1 * 0.96)}`,
      `C ${pt(t1 * 0.34, -r1 * 1.14)}, ${pt(-0.02, -r1 * 0.68)}, ${pt(0.03, 0)} Z`
    ].join(" ");
    const groove = len >= 22
      ? `<path d="M ${pt(t1 + 0.06, 0)} L ${pt(t2 - 0.06, 0)}" fill="none" stroke="#8a5a22" stroke-width="1.15" opacity="0.45" />`
      : "";
    return `<path d="${d}" />${groove}`;
  }

  /* 沙漏狀脊椎骨（兩端微寬、中段收細，附背側棘突） */
  function makeVertebra(cx, cy, h, endW, midW, rotDeg, spineLen) {
    const hh = h / 2;
    const ew = endW / 2;
    const mw = midW / 2;
    const spine = spineLen
      ? `<path d="M ${(mw * 0.7).toFixed(1)} ${(-hh * 0.45).toFixed(1)} L ${(ew + spineLen).toFixed(1)} ${(-hh * 0.25).toFixed(1)} L ${(ew + spineLen * 0.85).toFixed(1)} ${(hh * 0.32).toFixed(1)} L ${(mw * 0.7).toFixed(1)} ${(hh * 0.45).toFixed(1)} Z" />`
      : "";
    return `
      <g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${rotDeg})">
        ${spine}
        <path d="M ${(-ew).toFixed(1)} ${(-hh).toFixed(1)} Q 0 ${(-hh * 0.72).toFixed(1)}, ${ew.toFixed(1)} ${(-hh).toFixed(1)} Q ${mw.toFixed(1)} 0, ${ew.toFixed(1)} ${hh.toFixed(1)} Q 0 ${(hh * 0.72).toFixed(1)}, ${(-ew).toFixed(1)} ${hh.toFixed(1)} Q ${(-mw).toFixed(1)} 0, ${(-ew).toFixed(1)} ${(-hh).toFixed(1)} Z" />
      </g>`;
  }

  /* 三款完整直向大恐龍骨骼（320×420 原始畫布，上中下各 140 高，連續 3 個泡泡拼成一隻完整恐龍） */
  function getFullDinoSkeletonSVG(species, boneGradId) {
    if (species === 0) {
      const spine = [
        [198, 126, 12, 13, 8.5, 16, 6],
        [194, 141, 13, 14, 9, 12, 7],
        [191, 157, 14, 15, 9.5, 8, 9],
        [189, 174, 15, 16, 10, 4, 10],
        [188, 192, 15, 16, 10, 0, 10],
        [187, 210, 15, 16, 10, -2, 10],
        [186, 228, 15, 16, 10, -5, 9],
        [184, 246, 15, 16, 10, -8, 8]
      ].map((v) => makeVertebra(...v)).join("");
      const tail = [
        [194, 288, 13, 14, 8.5, -24, 7],
        [204, 303, 13, 13, 8, -28, 6],
        [215, 318, 12, 12, 7.2, -26, 5],
        [226, 333, 12, 11, 6.6, -16, 4],
        [233, 349, 11, 10, 6, -4, 3],
        [235, 365, 10, 9, 5.4, 8, 2.5],
        [233, 380, 9, 8, 4.8, 16, 2],
        [228, 394, 8, 7, 4.2, 22, 0]
      ].map((v) => makeVertebra(...v)).join("");
      return `
        <g fill="url(#${boneGradId})" stroke="#6b4214" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round">
          <!-- 暴龍遠側後腿（比例合宜：大腿骨、脛骨、蹠骨與三爪） -->
          <g opacity="0.82">
            ${makeDinoBone(182, 276, 152, 316, 8.4, 3.8, 7.6)}
            ${makeDinoBone(152, 316, 174, 364, 6.8, 3.0, 6.0)}
            ${makeDinoBone(174, 364, 156, 392, 5.2, 2.2, 4.8)}
            <path d="M 155 391 L 136 398 L 154 396 Z M 157 392 L 146 408 L 160 396 Z M 160 391 L 166 405 L 164 391 Z" />
          </g>
          <!-- 暴龍頭骨與上下顎利齒 -->
          <path d="M 162 18 C 190 16, 224 44, 232 90 C 236 114, 222 132, 200 134 C 184 136, 174 122, 170 102 L 152 42 C 148 28, 152 19, 162 18 Z" />
          <path d="M 134 46 L 164 112 C 170 126, 182 132, 196 132 L 166 134 C 152 132, 140 116, 132 92 L 126 54 Z" />
          <path d="M 152 46 L 143 51 L 155 55 M 156 58 L 147 63 L 159 67 M 160 70 L 151 75 L 163 79 M 164 82 L 155 87 L 167 91 M 168 94 L 160 98 L 170 102" fill="#d2a559" />
          <ellipse cx="204" cy="98" rx="13.5" ry="16" transform="rotate(-12 204 98)" fill="#8e5a16" stroke="#6b4214" stroke-width="1.65" />
          <ellipse cx="190" cy="62" rx="8.5" ry="11.5" transform="rotate(-18 190 62)" fill="#8e5a16" stroke="#6b4214" stroke-width="1.55" />
          <ellipse cx="174" cy="34" rx="4.6" ry="6.6" transform="rotate(-24 174 34)" fill="#8e5a16" stroke="#6b4214" stroke-width="1.4" />
          <!-- 脊椎與肋骨 -->
          ${spine}
          <path d="M 185 162 C 164 158, 146 162, 133.5 172 Q 130.5 174.8, 134.5 175.2 C 146.5 168.5, 164.5 166, 184 169 Z" />
          <path d="M 184 177 C 159 173, 138 179, 122.5 191.5 Q 119.5 194.5, 123.8 194.8 C 138.5 186, 159.5 181, 183 184 Z" />
          <path d="M 183 194 C 157 191, 135 198, 119.5 211.5 Q 116.5 214.5, 120.8 214.8 C 136 205, 158 199, 183 201 Z" />
          <path d="M 182 212 C 158 210, 138 216, 124.5 229.5 Q 121.8 232.5, 125.8 232.6 C 139 223, 159 218, 182 219 Z" />
          <path d="M 181 230 C 160 229, 143 235, 131.5 246.5 Q 129 249.2, 132.8 249.2 C 144 241, 161 236, 180 237 Z" />
          <!-- 肩胛骨與比例迷你的暴龍前肢 -->
          ${makeDinoBone(184, 156, 154, 174, 5.4, 2.5, 6.2)}
          ${makeDinoBone(154, 174, 134, 164, 4.6, 2.0, 4.2)}
          ${makeDinoBone(134, 164, 120, 172, 3.6, 1.6, 3.2)}
          <path d="M 120 170 L 108 164 L 118 173 Z M 120 173 L 108 176 L 119 176 Z" />
          <!-- 骨盆（腸骨、恥骨、坐骨） -->
          <path d="M 164 252 C 180 250, 198 260, 198 278 C 196 292, 180 296, 166 288 C 156 282, 154 258, 164 252 Z" />
          ${makeDinoBone(166, 282, 144, 304, 5.0, 2.4, 6.0)}
          ${makeDinoBone(184, 282, 206, 300, 4.6, 2.1, 4.2)}
          <ellipse cx="174" cy="272" rx="5.5" ry="6.5" fill="#8e5a16" stroke="#6b4214" stroke-width="1.4" />
          <!-- 暴龍近側粗壯後腿（大腿骨 > 脛骨/腓骨 > 蹠骨 + 三爪） -->
          ${makeDinoBone(172, 272, 122, 308, 9.6, 4.3, 8.8)}
          ${makeDinoBone(125, 310, 149, 358, 4.2, 1.8, 3.8)}
          ${makeDinoBone(122, 308, 146, 360, 8.0, 3.4, 7.0)}
          ${makeDinoBone(146, 360, 120, 388, 6.0, 2.5, 5.4)}
          <path d="M 119 387 L 95 393 L 118 392 Z M 121 388 L 106 408 L 124 393 Z M 124 387 L 135 404 L 128 387 Z" />
          <!-- 尾椎 -->
          ${tail}
          <path d="M 225 400 L 218 414 L 230 403 Z" />
        </g>`;
    }
    if (species === 1) {
      const spine = [
        [188, 148, 14, 15, 9.5, -6, 8],
        [191, 165, 15, 16, 10, -3, 10],
        [193, 183, 15, 16, 10.5, 0, 11],
        [193, 201, 15, 16, 10.5, 2, 11],
        [191, 219, 15, 16, 10, 5, 10],
        [188, 237, 15, 16, 10, 8, 9]
      ].map((v) => makeVertebra(...v)).join("");
      const tail = [
        [194, 290, 13, 14, 8.5, -22, 6],
        [204, 305, 13, 13, 8, -24, 5],
        [214, 320, 12, 12, 7.2, -18, 4],
        [222, 336, 11, 11, 6.6, -8, 3],
        [226, 352, 10, 10, 6, 4, 2.5],
        [225, 368, 9.5, 9, 5.2, 14, 2],
        [220, 383, 8.5, 8, 4.6, 20, 0]
      ].map((v) => makeVertebra(...v)).join("");
      return `
        <g fill="url(#${boneGradId})" stroke="#6b4214" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round">
          <!-- 遠側前肢與遠側後肢 -->
          <g opacity="0.82">
            ${makeDinoBone(156, 164, 130, 186, 7.0, 3.2, 6.4)}
            ${makeDinoBone(130, 186, 104, 192, 5.8, 2.6, 5.2)}
            <path d="M 102 187 L 90 185 L 92 198 L 104 196 Z" />
            ${makeDinoBone(182, 280, 150, 316, 8.2, 3.8, 7.4)}
            ${makeDinoBone(150, 316, 160, 358, 6.6, 3.0, 6.0)}
            ${makeDinoBone(160, 358, 144, 382, 5.4, 2.5, 5.0)}
            <path d="M 142 378 L 128 382 L 136 392 L 148 386 Z" />
          </g>
          <!-- 三角龍頸盾、三角與喙嘴頭骨 -->
          <path d="M 142 54 C 174 42, 224 62, 232 104 C 238 134, 212 150, 184 146 L 146 128 C 128 116, 120 92, 128 70 Z" />
          <path d="M 182 58 L 218 20 L 195 66 Z" />
          <path d="M 196 72 L 232 44 L 206 82 Z" />
          <path d="M 144 60 L 136 38 L 156 56 Z" />
          <path d="M 226 94 L 242 92 L 232 108 Z M 230 112 L 246 118 L 228 126 Z M 220 130 L 234 142 L 212 142 Z M 202 142 L 210 156 L 192 148 Z" />
          <ellipse cx="174" cy="96" rx="11" ry="13" fill="#8e5a16" stroke="#6b4214" stroke-width="1.65" />
          <ellipse cx="152" cy="76" rx="7" ry="9" fill="#8e5a16" stroke="#6b4214" stroke-width="1.5" />
          <path d="M 134 130 L 108 110 L 102 118 L 128 138 Z" />
          <path d="M 104 112 L 88 104 L 96 120 Z" />
          <!-- 脊椎與寬厚肋骨 -->
          ${spine}
          <path d="M 188 164 C 164 160, 142 166, 127.5 179.5 Q 124.5 182.5, 128.8 182.8 C 143 174, 164 169, 188 171 Z" />
          <path d="M 190 181 C 163 178, 139 185, 122.5 199.5 Q 119.5 202.8, 124 203 C 140 193, 163 187, 190 189 Z" />
          <path d="M 190 199 C 163 197, 140 204, 125.5 218.5 Q 122.5 221.8, 127 222 C 141 212, 164 206, 190 207 Z" />
          <path d="M 188 217 C 165 216, 145 223, 132.5 236.5 Q 129.8 239.5, 134 239.6 C 146 231, 166 224, 188 225 Z" />
          <!-- 肩胛骨與比例粗壯的前肢 -->
          ${makeDinoBone(188, 158, 152, 178, 6.6, 3.1, 7.2)}
          ${makeDinoBone(152, 178, 124, 210, 8.0, 3.6, 7.2)}
          ${makeDinoBone(124, 210, 98, 226, 6.6, 3.0, 6.0)}
          <path d="M 96 220 L 82 222 L 86 236 L 99 232 Z" />
          <!-- 骨盆與比例合宜的粗壯後肢（大腿骨 > 脛骨 > 粗短腳掌） -->
          <path d="M 172 248 C 190 248, 204 264, 198 284 C 194 296, 178 300, 166 290 L 160 268 Z" />
          ${makeDinoBone(172, 274, 124, 304, 9.4, 4.3, 8.6)}
          ${makeDinoBone(124, 304, 132, 352, 7.8, 3.5, 6.8)}
          ${makeDinoBone(132, 352, 112, 378, 6.2, 2.9, 5.8)}
          <path d="M 110 374 L 94 380 L 104 392 L 118 384 Z" />
          <!-- 尾椎 -->
          ${tail}
          <path d="M 218 390 L 210 408 L 222 393 Z" />
        </g>`;
    }
    if (species === 2) {
      const spine = [
        [182, 126, 12, 11, 6.5, 22, 3],
        [175, 140, 12, 11, 6.5, 18, 3],
        [170, 155, 12, 12, 7, 10, 4],
        [168, 171, 13, 13, 7.5, 4, 4],
        [168, 188, 13, 13, 7.5, 0, 4],
        [169, 205, 13, 13, 7.5, -4, 4],
        [171, 222, 12, 12, 7, -8, 3]
      ].map((v) => makeVertebra(...v)).join("");
      return `
        <g fill="url(#${boneGradId})" stroke="#6b4214" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
          <!-- 翼手龍尖喙與後掠頭冠 -->
          <path d="M 134 20 L 216 102 L 240 156 L 194 114 L 178 92 L 134 20 Z" />
          <path d="M 128 38 L 176 96 L 166 102 L 122 44 Z" />
          <ellipse cx="200" cy="106" rx="10" ry="12" fill="#8e5a16" stroke="#6b4214" stroke-width="1.6" />
          <ellipse cx="182" cy="76" rx="5.5" ry="10.5" transform="rotate(-28 182 76)" fill="#8e5a16" stroke="#6b4214" stroke-width="1.45" />
          <!-- 脊椎、胸骨與輕巧肋骨 -->
          ${spine}
          <path d="M 164 174 C 148 172, 136 180, 132.2 192.5 Q 131.6 196, 135 194.2 C 139.5 185, 149.5 180, 164 181 Z" />
          <path d="M 164 190 C 148 189, 136 197, 133.2 209.5 Q 132.6 213, 136 211.2 C 140.5 202, 150.5 196, 165 197 Z" />
          <path d="M 166 206 C 151 206, 141 213, 138.2 224.5 Q 137.6 228, 141 226.2 C 145 217, 153.5 212, 167 213 Z" />
          <!-- 上側翼骨（兩端膨大、中段細長：肱骨 → 尺橈骨 → 掌骨 → 長翼指） -->
          ${makeDinoBone(164, 166, 126, 142, 6.8, 3.0, 6.4)}
          ${makeDinoBone(126, 142, 102, 92, 5.8, 2.5, 5.4)}
          ${makeDinoBone(102, 92, 110, 38, 4.8, 2.0, 4.2)}
          ${makeDinoBone(110, 38, 134, 14, 3.6, 1.5, 2.4)}
          <path d="M 101 92 L 88 86 M 101 94 L 86 96 M 102 96 L 90 104" stroke="#c3954c" stroke-width="2.4" />
          <!-- 骨盆、短尾與比例細長的後腳（大腿骨 + 較長脛骨 + 四趾細腳） -->
          <path d="M 162 232 C 174 232, 182 242, 178 256 C 174 264, 162 266, 156 258 Z" />
          <path d="M 176 256 L 184 274 L 172 260 Z" />
          <g opacity="0.82">
            ${makeDinoBone(168, 256, 148, 294, 5.0, 2.1, 4.5)}
            ${makeDinoBone(148, 294, 142, 348, 4.3, 1.8, 3.8)}
            <path d="M 141 348 L 126 356 M 142 349 L 130 364 M 143 349 L 138 368 M 144 348 L 148 365" stroke="#c3954c" stroke-width="2.2" />
          </g>
          ${makeDinoBone(160, 252, 126, 286, 5.4, 2.2, 4.8)}
          ${makeDinoBone(126, 286, 112, 342, 4.6, 1.9, 4.0)}
          <path d="M 111 342 L 94 348 M 112 343 L 98 358 M 113 343 L 106 364 M 114 342 L 118 361" stroke="#c3954c" stroke-width="2.4" />
          <!-- 下側展開翼骨（肱骨 → 尺橈骨 → 掌骨 → 細長翼指延伸至底） -->
          ${makeDinoBone(176, 182, 214, 224, 6.8, 3.0, 6.4)}
          ${makeDinoBone(214, 224, 232, 284, 5.8, 2.5, 5.4)}
          ${makeDinoBone(232, 284, 206, 354, 5.0, 2.1, 4.4)}
          ${makeDinoBone(206, 354, 162, 408, 3.8, 1.6, 2.4)}
          <path d="M 233 284 L 246 280 M 233 286 L 246 290 M 231 288 L 241 298" stroke="#c3954c" stroke-width="2.4" />
        </g>`;
    }
    if (species === 3) {
      // 劍龍：小頭、拱背雙排菱形骨板、前短後長四肢與四根尾刺
      const spine = [
        [152, 92, 11, 11, 7, -18, 4],
        [162, 108, 12, 12, 7.5, -22, 5],
        [173, 125, 13, 13, 8, -20, 6],
        [182, 143, 14, 14, 8.8, -14, 7],
        [189, 162, 15, 15, 9.4, -8, 8],
        [194, 182, 15, 16, 10, -2, 9],
        [196, 202, 15, 16, 10, 4, 9],
        [194, 222, 15, 16, 10, 10, 8],
        [188, 242, 15, 15, 9.5, 16, 7]
      ].map((v) => makeVertebra(...v)).join("");
      const tail = [
        [186, 290, 13, 13, 8, -10, 5],
        [191, 306, 12, 12, 7.4, -14, 4.5],
        [197, 322, 12, 11, 6.8, -12, 4],
        [202, 338, 11, 10, 6.2, -6, 3.5],
        [204, 354, 10, 9, 5.5, 4, 3],
        [202, 370, 9, 8, 4.8, 12, 2],
        [197, 385, 8, 7, 4.2, 18, 0]
      ].map((v) => makeVertebra(...v)).join("");
      return `
        <g fill="url(#${boneGradId})" stroke="#6b4214" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round">
          <!-- 遠側五邊形背板與遠側四肢 -->
          <g opacity="0.82">
            <path d="M 182 126 L 202 108 L 224 108 L 218 130 L 190 144 Z" />
            <path d="M 194 158 L 222 138 L 256 146 L 242 174 L 200 184 Z" />
            <path d="M 198 200 L 232 190 L 258 212 L 236 234 L 196 228 Z" />
            <path d="M 190 246 L 218 242 L 238 260 L 218 274 L 186 270 Z" />
            ${makeDinoBone(156, 146, 132, 166, 6.2, 2.8, 5.6)}
            ${makeDinoBone(132, 166, 106, 174, 5.2, 2.3, 4.8)}
            <path d="M 104 170 L 92 170 L 94 182 L 106 178 Z" />
            ${makeDinoBone(174, 274, 142, 312, 8.2, 3.7, 7.4)}
            ${makeDinoBone(142, 312, 148, 356, 6.8, 3.0, 6.0)}
            <path d="M 146 356 L 130 364 L 138 374 L 154 364 Z" />
          </g>
          <!-- 劍龍小頭骨 -->
          <path d="M 122 44 C 138 36, 160 44, 164 64 C 166 78, 156 88, 142 86 L 116 68 C 108 60, 112 49, 122 44 Z" />
          <path d="M 114 66 L 136 86 L 146 84 L 122 72 Z" />
          <ellipse cx="148" cy="64" rx="6.2" ry="7.4" fill="#8e5a16" stroke="#6b4214" stroke-width="1.45" />
          <circle cx="128" cy="56" r="3.4" fill="#8e5a16" stroke="#6b4214" stroke-width="1.3" />
          <!-- 標誌性近側尖頂五邊形骨板 -->
          <path d="M 162 100 L 182 82 L 206 82 L 200 104 L 174 118 Z" />
          <path d="M 182 134 L 210 110 L 246 114 L 236 144 L 194 158 Z" />
          <path d="M 195 172 L 230 154 L 268 178 L 242 208 L 198 206 Z" />
          <path d="M 194 218 L 228 212 L 254 236 L 230 258 L 188 248 Z" />
          <path d="M 188 268 L 212 268 L 230 284 L 212 298 L 186 292 Z" />
          <path d="M 194 306 L 212 308 L 226 320 L 212 332 L 195 326 Z" />
          <!-- 脊椎與肋骨 -->
          ${spine}
          <path d="M 178 144 C 156 144, 138 152, 126 166 Q 123 169, 127.5 169.2 C 140 160, 158 152, 178 152 Z" />
          <path d="M 186 164 C 160 162, 138 170, 122 186 Q 119 189, 123.5 189.2 C 139 178, 160 171, 186 172 Z" />
          <path d="M 190 184 C 162 182, 138 190, 120 206 Q 117 209, 121.8 209.2 C 138 198, 162 191, 190 192 Z" />
          <path d="M 190 204 C 163 203, 140 211, 124 226 Q 121 229, 125.5 229.2 C 141 218, 164 211, 190 212 Z" />
          <path d="M 186 224 C 164 224, 144 231, 132 244 Q 129.5 247, 133.5 247 C 145 238, 165 231, 186 232 Z" />
          <!-- 較短的近側前肢 -->
          ${makeDinoBone(178, 142, 148, 166, 6.2, 2.8, 6.6)}
          ${makeDinoBone(148, 166, 122, 192, 6.8, 3.1, 6.2)}
          ${makeDinoBone(122, 192, 98, 206, 5.6, 2.6, 5.2)}
          <path d="M 96 201 L 82 203 L 86 216 L 99 212 Z" />
          <!-- 骨盆與高大粗壯的近側後肢 -->
          <path d="M 166 248 C 184 248, 198 262, 192 282 C 188 294, 172 296, 160 286 L 156 266 Z" />
          ${makeDinoBone(168, 270, 118, 304, 9.2, 4.2, 8.4)}
          ${makeDinoBone(118, 304, 126, 356, 7.6, 3.4, 6.8)}
          ${makeDinoBone(126, 356, 108, 382, 6.2, 2.8, 5.6)}
          <path d="M 106 378 L 90 384 L 100 395 L 114 387 Z" />
          <!-- 尾椎與四根尾刺（尾鎚刺） -->
          ${tail}
          <path d="M 204 358 L 244 348 L 208 366 Z" />
          <path d="M 202 372 L 246 372 L 204 380 Z" />
          <path d="M 196 364 L 166 372 L 194 372 Z" />
          <path d="M 194 380 L 164 396 L 196 388 Z" />
          <path d="M 195 391 L 188 408 L 200 394 Z" />
        </g>`;
    }
    if (species === 4) {
      // 腕龍：極長優雅頸椎、圓頂小頭冠、前肢長於後肢
      const neck = [
        [158, 58, 11, 10, 6, 10, 2.5],
        [154, 72, 12, 10.5, 6.2, 12, 2.5],
        [150, 87, 13, 11, 6.6, 8, 3],
        [149, 103, 13, 11.5, 7, 2, 3],
        [151, 119, 14, 12, 7.4, -6, 3.5],
        [156, 135, 14, 12.5, 7.8, -14, 4],
        [164, 151, 14, 13.5, 8.4, -20, 4.5],
        [174, 167, 15, 14.5, 9, -22, 5.5]
      ].map((v) => makeVertebra(...v)).join("");
      const spine = [
        [185, 184, 15, 16, 10, -14, 8],
        [192, 202, 15, 16.5, 10.4, -4, 9],
        [194, 220, 15, 16.5, 10.4, 4, 9],
        [192, 238, 15, 16, 10, 10, 8],
        [187, 256, 15, 15.5, 9.6, 14, 7]
      ].map((v) => makeVertebra(...v)).join("");
      const tail = [
        [186, 304, 13, 13, 8, -18, 5],
        [194, 320, 12, 12, 7.2, -20, 4],
        [203, 336, 12, 11, 6.6, -14, 3.5],
        [210, 352, 11, 10, 5.8, -4, 3],
        [213, 368, 10, 8.8, 5.2, 8, 2],
        [211, 383, 9, 7.8, 4.5, 16, 0]
      ].map((v) => makeVertebra(...v)).join("");
      return `
        <g fill="url(#${boneGradId})" stroke="#6b4214" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round">
          <!-- 遠側長前肢與遠側後肢 -->
          <g opacity="0.82">
            ${makeDinoBone(156, 198, 126, 222, 7.4, 3.4, 6.8)}
            ${makeDinoBone(126, 222, 92, 232, 6.4, 3.0, 5.8)}
            <path d="M 90 227 L 78 228 L 80 241 L 92 238 Z" />
            ${makeDinoBone(174, 290, 144, 322, 7.6, 3.5, 6.8)}
            ${makeDinoBone(144, 322, 132, 358, 6.2, 2.8, 5.6)}
            <path d="M 130 356 L 116 360 L 122 370 L 136 365 Z" />
          </g>
          <!-- 腕龍圓頂鼻冠小頭骨 -->
          <path d="M 136 22 C 154 14, 174 22, 174 40 C 174 52, 164 58, 150 56 L 126 42 C 120 35, 126 26, 136 22 Z" />
          <path d="M 124 41 L 146 56 L 154 54 L 130 46 Z" />
          <ellipse cx="160" cy="36" rx="6.4" ry="7.6" fill="#8e5a16" stroke="#6b4214" stroke-width="1.45" />
          <ellipse cx="144" cy="28" rx="4.4" ry="5.6" fill="#8e5a16" stroke="#6b4214" stroke-width="1.35" />
          <!-- 長頸椎與軀幹脊椎 -->
          ${neck}
          ${spine}
          <!-- 寬大桶狀肋骨 -->
          <path d="M 182 186 C 156 184, 134 192, 118 206 Q 115 209, 119.5 209.4 C 136 199, 158 192, 182 193 Z" />
          <path d="M 188 204 C 158 202, 132 211, 114 228 Q 111 231, 115.8 231.2 C 134 219, 160 211, 188 212 Z" />
          <path d="M 190 222 C 160 221, 135 230, 118 247 Q 115 250, 119.8 250.2 C 136 238, 162 229, 190 230 Z" />
          <path d="M 188 240 C 162 240, 140 248, 126 263 Q 123.5 266, 127.8 266 C 142 255, 164 248, 188 248 Z" />
          <!-- 超長粗壯前肢（腕龍標誌特徵） -->
          ${makeDinoBone(184, 184, 142, 206, 7.6, 3.6, 8.2)}
          ${makeDinoBone(142, 206, 108, 242, 8.4, 3.8, 7.6)}
          ${makeDinoBone(108, 242, 74, 266, 7.2, 3.3, 6.6)}
          <path d="M 72 260 L 58 264 L 64 278 L 78 272 Z" />
          <!-- 骨盆與稍短的粗壯後肢 -->
          <path d="M 164 264 C 182 264, 194 276, 190 294 C 186 306, 170 308, 158 298 L 154 280 Z" />
          ${makeDinoBone(166, 286, 124, 314, 8.6, 3.9, 7.8)}
          ${makeDinoBone(124, 314, 116, 358, 7.0, 3.2, 6.2)}
          <path d="M 114 355 L 98 360 L 106 373 L 120 365 Z" />
          <!-- 長尾椎 -->
          ${tail}
          <path d="M 209 390 L 201 408 L 214 393 Z" />
        </g>`;
    }
    if (species === 5) {
      // 甲龍：寬盾帶角頭骨、厚重骨甲刺與巨大尾鎚
      const spine = [
        [160, 106, 12, 13, 8.5, 0, 0],
        [160, 122, 13, 14, 9, 0, 0],
        [160, 140, 14, 16, 10, 0, 0],
        [160, 159, 15, 17, 10.5, 0, 0],
        [160, 179, 15, 17, 10.5, 0, 0],
        [160, 199, 15, 17, 10.5, 0, 0],
        [160, 219, 15, 16, 10, 0, 0],
        [160, 238, 14, 15, 9.5, 0, 0]
      ].map((v) => makeVertebra(...v)).join("");
      const tail = [
        [160, 286, 12, 13, 8, 0, 0],
        [160, 302, 12, 12, 7.5, 0, 0],
        [160, 318, 12, 11, 7, 0, 0],
        [160, 334, 11, 10.5, 6.6, 0, 0],
        [160, 350, 11, 10.5, 6.6, 0, 0]
      ].map((v) => makeVertebra(...v)).join("");
      return `
        <g fill="url(#${boneGradId})" stroke="#6b4214" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round">
          <!-- 甲龍寬盾頭骨與四角棘刺 -->
          <path d="M 160 22 C 180 22, 198 38, 200 66 C 202 84, 186 96, 160 96 C 134 96, 118 84, 120 66 C 122 38, 140 22, 160 22 Z" />
          <path d="M 196 58 L 218 48 L 200 72 Z" />
          <path d="M 124 58 L 102 48 L 120 72 Z" />
          <path d="M 194 78 L 214 88 L 186 92 Z" />
          <path d="M 126 78 L 106 88 L 134 92 Z" />
          <ellipse cx="144" cy="54" rx="7" ry="8.5" fill="#8e5a16" stroke="#6b4214" stroke-width="1.5" />
          <ellipse cx="176" cy="54" rx="7" ry="8.5" fill="#8e5a16" stroke="#6b4214" stroke-width="1.5" />
          <circle cx="152" cy="34" r="3.4" fill="#8e5a16" />
          <circle cx="168" cy="34" r="3.4" fill="#8e5a16" />
          <!-- 寬闊對稱肋骨與粗壯四肢 -->
          <path d="M 152 138 C 126 134, 106 144, 98 162 Q 97 166, 101 164 C 110 150, 128 143, 152 145 Z" />
          <path d="M 168 138 C 194 134, 214 144, 222 162 Q 223 166, 219 164 C 210 150, 192 143, 168 145 Z" />
          <path d="M 152 158 C 120 154, 96 168, 90 190 Q 89 194, 93 192 C 102 174, 124 164, 152 166 Z" />
          <path d="M 168 158 C 200 154, 224 168, 230 190 Q 231 194, 227 192 C 218 174, 196 164, 168 166 Z" />
          <path d="M 152 180 C 120 178, 96 192, 92 214 Q 91 218, 95 216 C 104 198, 124 188, 152 188 Z" />
          <path d="M 168 180 C 200 178, 224 192, 228 214 Q 229 218, 225 216 C 216 198, 196 188, 168 188 Z" />
          <path d="M 152 202 C 124 202, 104 214, 100 232 Q 99 236, 103 234 C 110 218, 128 210, 152 210 Z" />
          <path d="M 168 202 C 196 202, 216 214, 220 232 Q 221 236, 217 234 C 210 218, 192 210, 168 210 Z" />
          <!-- 四肢長骨 -->
          ${makeDinoBone(114, 146, 82, 134, 6.8, 3.2, 6.2)}
          ${makeDinoBone(82, 134, 64, 152, 5.8, 2.7, 5.2)}
          <path d="M 64 148 L 50 152 L 56 164 L 68 158 Z" />
          ${makeDinoBone(206, 146, 238, 134, 6.8, 3.2, 6.2)}
          ${makeDinoBone(238, 134, 256, 152, 5.8, 2.7, 5.2)}
          <path d="M 256 148 L 270 152 L 264 164 L 252 158 Z" />
          ${makeDinoBone(126, 248, 92, 268, 7.6, 3.5, 6.8)}
          ${makeDinoBone(92, 268, 76, 294, 6.2, 2.9, 5.6)}
          <path d="M 76 290 L 62 298 L 70 308 L 82 298 Z" />
          ${makeDinoBone(194, 248, 228, 268, 7.6, 3.5, 6.8)}
          ${makeDinoBone(228, 268, 244, 294, 6.2, 2.9, 5.6)}
          <path d="M 244 290 L 258 298 L 250 308 L 238 298 Z" />
          <!-- 脊椎、骨盆與兩側尖甲棘刺 -->
          ${spine}
          <path d="M 134 246 C 148 242, 172 242, 186 246 C 194 256, 190 274, 176 278 L 144 278 C 130 274, 126 256, 134 246 Z" />
          <path d="M 102 126 L 80 116 L 96 140 Z M 218 126 L 240 116 L 224 140 Z" />
          <path d="M 90 172 L 66 172 L 88 188 Z M 230 172 L 254 172 L 232 188 Z" />
          <path d="M 92 208 L 68 214 L 94 224 Z M 228 208 L 252 214 L 226 224 Z" />
          <!-- 背部骨質鱗甲（橢圓盾片） -->
          <ellipse cx="132" cy="156" rx="10" ry="6.5" transform="rotate(-14 132 156)" />
          <ellipse cx="188" cy="156" rx="10" ry="6.5" transform="rotate(14 188 156)" />
          <ellipse cx="128" cy="186" rx="11" ry="7" transform="rotate(-8 128 186)" />
          <ellipse cx="192" cy="186" rx="11" ry="7" transform="rotate(8 192 186)" />
          <ellipse cx="132" cy="216" rx="10" ry="6.5" transform="rotate(10 132 216)" />
          <ellipse cx="188" cy="216" rx="10" ry="6.5" transform="rotate(-10 188 216)" />
          <!-- 硬直尾椎與巨大骨質尾鎚 -->
          ${tail}
          <path d="M 160 356 C 180 356, 192 368, 190 384 C 188 398, 174 406, 160 404 C 146 406, 132 398, 130 384 C 128 368, 140 356, 160 356 Z" />
          <path d="M 160 362 L 160 398" fill="none" stroke="#8a5a22" stroke-width="1.6" opacity="0.6" />
        </g>`;
    }
    if (species === 6) {
      // 棘龍：細長鱷魚吻部、壯觀半圓背帆棘骨與粗壯帶爪前肢
      const spine = [
        [174, 118, 12, 12, 7.6, 16, 8],
        [170, 134, 13, 13, 8.2, 10, 26],
        [168, 151, 14, 14, 9, 4, 52],
        [167, 169, 15, 15, 9.6, 0, 74],
        [167, 187, 15, 15.5, 10, -2, 86],
        [167, 205, 15, 15.5, 10, -4, 84],
        [167, 223, 15, 15, 9.6, -6, 70],
        [166, 241, 14, 14.5, 9.2, -8, 46]
      ].map((v) => makeVertebra(...v)).join("");
      const tail = [
        [174, 286, 13, 13.5, 8.4, -22, 22],
        [184, 302, 13, 12.5, 7.8, -24, 20],
        [194, 318, 12, 11.5, 7.2, -20, 17],
        [203, 334, 11, 10.5, 6.4, -12, 14],
        [208, 350, 10.5, 9.5, 5.8, -2, 11],
        [209, 366, 10, 8.5, 5.2, 8, 8],
        [206, 382, 9, 7.6, 4.6, 16, 5],
        [200, 396, 8, 6.8, 4.0, 22, 0]
      ].map((v) => makeVertebra(...v)).join("");
      return `
        <g fill="url(#${boneGradId})" stroke="#6b4214" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round">
          <!-- 遠側後肢 -->
          <g opacity="0.82">
            ${makeDinoBone(164, 274, 138, 314, 8.0, 3.6, 7.2)}
            ${makeDinoBone(138, 314, 156, 360, 6.6, 2.9, 5.8)}
            ${makeDinoBone(156, 360, 140, 388, 5.2, 2.2, 4.6)}
            <path d="M 139 387 L 122 394 L 138 392 Z M 141 388 L 130 404 L 144 392 Z M 144 387 L 150 401 L 148 387 Z" />
          </g>
          <!-- 棘龍細長鱷魚狀頭骨、鼻冠與尖錐齒 -->
          <path d="M 136 16 C 154 14, 176 36, 192 84 C 198 104, 188 120, 172 122 C 158 124, 150 112, 146 92 L 128 32 C 125 22, 129 17, 136 16 Z" />
          <path d="M 176 58 L 194 46 L 184 68 Z" />
          <path d="M 118 32 L 142 104 C 148 116, 158 122, 170 120 L 144 122 C 132 120, 122 106, 116 82 L 112 38 Z" />
          <path d="M 129 36 L 121 40 L 132 44 M 133 48 L 125 52 L 136 56 M 137 60 L 129 64 L 140 68 M 141 72 L 133 76 L 144 80 M 145 84 L 137 88 L 148 92" fill="#d2a559" />
          <ellipse cx="176" cy="92" rx="10" ry="12.5" transform="rotate(-14 176 92)" fill="#8e5a16" stroke="#6b4214" stroke-width="1.55" />
          <ellipse cx="160" cy="60" rx="6.2" ry="10.5" transform="rotate(-20 160 60)" fill="#8e5a16" stroke="#6b4214" stroke-width="1.45" />
          <!-- 脊椎、高聳背帆與肋骨 -->
          ${spine}
          <path d="M 164 162 C 142 160, 122 166, 110 178 Q 107.5 181, 111.5 181.2 C 124 173, 143 168, 164 169 Z" />
          <path d="M 163 180 C 138 178, 116 185, 102 199 Q 99.5 202, 103.8 202.2 C 118 192, 139 186, 163 187 Z" />
          <path d="M 163 198 C 138 197, 117 204, 104 218 Q 101.5 221, 105.8 221.2 C 119 211, 140 205, 163 206 Z" />
          <path d="M 162 216 C 140 216, 121 223, 110 236 Q 107.5 239, 111.5 239 C 123 229, 141 223, 162 224 Z" />
          <!-- 強壯帶三長爪的前肢 -->
          ${makeDinoBone(164, 154, 132, 174, 6.2, 2.8, 6.6)}
          ${makeDinoBone(132, 174, 104, 164, 5.8, 2.6, 5.4)}
          ${makeDinoBone(104, 164, 82, 180, 4.8, 2.1, 4.4)}
          <path d="M 81 178 L 62 172 L 78 182 Z M 81 181 L 62 186 L 80 185 Z M 82 183 L 70 196 L 84 186 Z" />
          <!-- 骨盆與近側後肢 -->
          <path d="M 148 248 C 164 246, 180 256, 178 274 C 176 288, 162 292, 148 284 C 138 278, 138 254, 148 248 Z" />
          ${makeDinoBone(154, 268, 108, 304, 9.0, 4.0, 8.2)}
          ${makeDinoBone(108, 304, 130, 356, 7.6, 3.3, 6.8)}
          ${makeDinoBone(130, 356, 106, 384, 5.8, 2.5, 5.2)}
          <path d="M 105 383 L 82 390 L 104 388 Z M 107 384 L 92 404 L 110 389 Z M 110 383 L 120 400 L 114 383 Z" />
          <!-- 帶帆尾椎 -->
          ${tail}
          <path d="M 198 402 L 192 414 L 203 404 Z" />
        </g>`;
    }
    if (species === 7) {
      // 副櫛龍：標誌性後掠長管狀頭冠、鴨嘴吻部與厚實扁平尾
      const spine = [
        [168, 114, 12, 12, 7.4, 24, 4],
        [164, 129, 12, 12.5, 7.8, 16, 5],
        [164, 145, 13, 13.5, 8.4, 6, 7],
        [168, 162, 14, 14.5, 9, -6, 9],
        [174, 179, 15, 15.5, 9.6, -10, 11],
        [179, 197, 15, 16, 10, -4, 12],
        [182, 215, 15, 16, 10, 2, 12],
        [182, 233, 15, 15.5, 9.6, 8, 11]
      ].map((v) => makeVertebra(...v)).join("");
      const tail = [
        [188, 286, 13, 14, 8.6, -20, 13],
        [197, 302, 13, 13, 8, -22, 12],
        [206, 318, 12, 12, 7.4, -18, 11],
        [214, 334, 12, 11, 6.8, -10, 9],
        [219, 350, 11, 10, 6.2, 0, 7],
        [220, 366, 10, 9, 5.4, 10, 5],
        [217, 382, 9, 8, 4.8, 18, 3],
        [211, 396, 8, 7, 4.2, 24, 0]
      ].map((v) => makeVertebra(...v)).join("");
      return `
        <g fill="url(#${boneGradId})" stroke="#6b4214" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round">
          <!-- 遠側後肢 -->
          <g opacity="0.82">
            ${makeDinoBone(174, 272, 144, 312, 8.2, 3.7, 7.4)}
            ${makeDinoBone(144, 312, 164, 358, 6.8, 3.0, 6.0)}
            ${makeDinoBone(164, 358, 146, 386, 5.4, 2.4, 4.8)}
            <path d="M 145 384 L 128 392 L 138 400 L 152 390 Z" />
          </g>
          <!-- 副櫛龍長管頭冠與鴨嘴頭骨 -->
          <path d="M 164 62 C 192 40, 226 20, 250 14 C 256 13, 258 21, 252 26 C 228 38, 198 56, 178 78 Z" />
          <path d="M 122 50 C 138 42, 166 52, 178 76 C 184 90, 176 106, 160 108 C 146 110, 136 98, 130 82 L 110 66 C 104 60, 110 54, 122 50 Z" />
          <path d="M 110 72 L 138 102 C 144 108, 154 110, 164 108 L 138 110 C 126 108, 116 94, 108 78 Z" />
          <ellipse cx="160" cy="84" rx="8.5" ry="10.5" transform="rotate(-14 160 84)" fill="#8e5a16" stroke="#6b4214" stroke-width="1.5" />
          <ellipse cx="136" cy="68" rx="5.4" ry="7.4" transform="rotate(-24 136 68)" fill="#8e5a16" stroke="#6b4214" stroke-width="1.4" />
          <!-- 脊椎與肋骨 -->
          ${spine}
          <path d="M 164 164 C 142 162, 124 168, 112 180 Q 109.5 183, 113.5 183.2 C 126 175, 144 170, 164 171 Z" />
          <path d="M 170 182 C 144 180, 122 187, 108 201 Q 105.5 204, 109.8 204.2 C 124 194, 146 188, 170 189 Z" />
          <path d="M 174 200 C 148 199, 126 206, 112 220 Q 109.5 223, 113.8 223.2 C 128 213, 150 207, 174 208 Z" />
          <path d="M 176 218 C 152 218, 132 225, 120 238 Q 117.5 241, 121.5 241 C 134 231, 154 225, 176 226 Z" />
          <!-- 修長前肢 -->
          ${makeDinoBone(164, 158, 132, 178, 5.8, 2.6, 6.2)}
          ${makeDinoBone(132, 178, 102, 198, 5.4, 2.4, 5.0)}
          ${makeDinoBone(102, 198, 82, 218, 4.4, 2.0, 4.0)}
          <path d="M 81 215 L 68 220 L 74 230 L 86 223 Z" />
          <!-- 骨盆與強健後肢 -->
          <path d="M 160 246 C 178 244, 194 256, 192 276 C 190 288, 174 292, 160 284 C 150 278, 150 254, 160 246 Z" />
          ${makeDinoBone(166, 268, 116, 304, 9.2, 4.2, 8.4)}
          ${makeDinoBone(116, 304, 138, 356, 7.6, 3.4, 6.8)}
          ${makeDinoBone(138, 356, 114, 384, 6.0, 2.6, 5.4)}
          <path d="M 112 381 L 92 388 L 104 402 L 120 390 Z" />
          <!-- 厚實尾椎 -->
          ${tail}
          <path d="M 209 402 L 202 414 L 214 404 Z" />
        </g>`;
    }
    if (species === 8) {
      // 迅猛龍：修長低矮頭骨、三指利爪長前肢、招牌彎鐮腳爪與平衡長尾
      const spine = [
        [176, 112, 11, 10.5, 6.4, 24, 3],
        [168, 126, 11, 10.5, 6.4, 20, 3.5],
        [164, 141, 12, 11.5, 7, 8, 4.5],
        [166, 157, 12, 12, 7.4, -4, 5.5],
        [170, 174, 13, 13, 8, -8, 6.5],
        [173, 191, 13, 13, 8, -4, 6.5],
        [174, 208, 13, 13, 8, 0, 6],
        [173, 225, 13, 12.5, 7.6, 6, 5.5]
      ].map((v) => makeVertebra(...v)).join("");
      const tail = [
        [182, 272, 12, 11.5, 6.8, -26, 4],
        [193, 286, 12, 10.5, 6.2, -28, 3.5],
        [205, 300, 11, 9.8, 5.6, -26, 3],
        [216, 315, 11, 9, 5.2, -22, 2.5],
        [226, 330, 10.5, 8.2, 4.8, -16, 2],
        [234, 346, 10, 7.6, 4.4, -10, 2],
        [239, 362, 9.5, 7, 4, -4, 1.5],
        [241, 378, 9, 6.4, 3.6, 4, 0],
        [240, 394, 8, 5.6, 3.2, 10, 0]
      ].map((v) => makeVertebra(...v)).join("");
      return `
        <g fill="url(#${boneGradId})" stroke="#6b4214" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
          <!-- 遠側敏捷後肢 -->
          <g opacity="0.82">
            ${makeDinoBone(170, 260, 142, 296, 6.8, 3.0, 6.0)}
            ${makeDinoBone(142, 296, 162, 344, 5.8, 2.5, 5.0)}
            ${makeDinoBone(162, 344, 144, 374, 4.6, 2.0, 4.0)}
            <path d="M 143 373 L 126 378 L 142 378 Z M 145 374 L 136 390 L 148 378 Z" />
          </g>
          <!-- 迅猛龍狹長頭骨與細密利齒 -->
          <path d="M 146 22 C 166 20, 194 42, 200 78 C 204 96, 194 110, 178 112 C 164 114, 154 102, 150 86 L 136 38 C 134 28, 138 22, 146 22 Z" />
          <path d="M 126 42 L 148 96 C 154 106, 164 112, 176 110 L 152 112 C 140 110, 130 98, 124 78 L 120 48 Z" />
          <path d="M 137 44 L 130 48 L 140 51 M 140 54 L 133 58 L 143 61 M 143 64 L 136 68 L 146 71 M 146 74 L 139 78 L 149 81" fill="#d2a559" />
          <ellipse cx="180" cy="84" rx="9.5" ry="11.5" transform="rotate(-12 180 84)" fill="#8e5a16" stroke="#6b4214" stroke-width="1.5" />
          <ellipse cx="166" cy="54" rx="6.2" ry="9.2" transform="rotate(-18 166 54)" fill="#8e5a16" stroke="#6b4214" stroke-width="1.4" />
          <!-- 脊椎與輕巧肋骨 -->
          ${spine}
          <path d="M 166 162 C 148 160, 132 166, 122 178 Q 119.5 181, 123.5 181 C 134 173, 149 168, 166 169 Z" />
          <path d="M 169 178 C 148 176, 130 183, 118 196 Q 115.5 199, 119.5 199 C 132 190, 149 184, 169 185 Z" />
          <path d="M 170 195 C 150 194, 134 201, 122 213 Q 119.5 216, 123.5 216 C 135 207, 151 201, 170 202 Z" />
          <path d="M 170 212 C 152 212, 138 218, 128 229 Q 126 232, 129.5 232 C 139 224, 153 219, 170 219 Z" />
          <!-- 長而靈活的三指利爪前肢 -->
          ${makeDinoBone(164, 156, 132, 174, 5.2, 2.3, 5.6)}
          ${makeDinoBone(132, 174, 102, 156, 4.8, 2.0, 4.4)}
          ${makeDinoBone(102, 156, 82, 176, 4.0, 1.7, 3.6)}
          <path d="M 81 174 C 68 166, 62 172, 60 182 C 66 176, 73 176, 80 178 Z" />
          <path d="M 81 177 C 68 176, 63 184, 64 194 C 69 186, 74 182, 82 181 Z" />
          <path d="M 83 179 C 74 186, 72 194, 76 202 C 78 194, 81 188, 86 182 Z" />
          <!-- 骨盆與帶招牌鐮刀爪的近側後肢 -->
          <path d="M 156 238 C 170 236, 184 246, 182 264 C 180 274, 166 278, 154 270 C 146 264, 146 244, 156 238 Z" />
          ${makeDinoBone(160, 256, 114, 290, 7.6, 3.3, 7.0)}
          ${makeDinoBone(114, 290, 136, 344, 6.6, 2.8, 5.8)}
          ${makeDinoBone(136, 344, 108, 374, 5.2, 2.2, 4.6)}
          <!-- 招牌高舉彎鐮殺手爪 -->
          <path d="M 106 372 C 88 358, 72 362, 66 378 C 76 370, 88 370, 104 377 Z" />
          <path d="M 108 375 L 90 392 L 111 380 Z M 111 374 L 118 394 L 115 375 Z" />
          <!-- 細長平衡尾椎 -->
          ${tail}
          <path d="M 239 400 L 234 414 L 243 402 Z" />
        </g>`;
    }
    // species === 9：蛇頸龍（長蛇頸、寬橢圓肋骨與四片菱形鰭狀肢）
    const neck = [
      [160, 62, 10, 9.5, 5.6, 6, 0],
      [158, 74, 10, 9.8, 5.8, 10, 0],
      [155, 86, 10.5, 10.2, 6, 8, 0],
      [153, 98, 10.5, 10.6, 6.4, 0, 0],
      [154, 110, 11, 11, 6.6, -8, 0],
      [157, 122, 11, 11.4, 7, -12, 0],
      [161, 134, 11.5, 12, 7.4, -10, 0],
      [163, 146, 12, 12.6, 7.8, -4, 0],
      [163, 159, 12.5, 13.5, 8.4, 2, 0]
    ].map((v) => makeVertebra(...v)).join("");
    const spine = [
      [160, 174, 14, 15, 9.5, 0, 0],
      [160, 192, 15, 16, 10, 0, 0],
      [160, 210, 15, 16, 10, 0, 0],
      [160, 228, 15, 16, 10, 0, 0],
      [160, 246, 15, 16, 10, 0, 0],
      [160, 264, 14, 15, 9.4, 0, 0],
      [160, 282, 14, 14, 8.8, 0, 0]
    ].map((v) => makeVertebra(...v)).join("");
    const tail = [
      [160, 302, 12, 12.5, 7.6, 0, 0],
      [160, 318, 11.5, 11.5, 7, 2, 0],
      [159, 334, 11, 10.2, 6.2, 4, 0],
      [157, 350, 10, 9, 5.4, 6, 0],
      [155, 366, 9, 7.8, 4.6, 8, 0],
      [152, 381, 8, 6.6, 4.0, 10, 0]
    ].map((v) => makeVertebra(...v)).join("");
    return `
      <g fill="url(#${boneGradId})" stroke="#6b4214" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
        <!-- 蛇頸龍尖小頭骨 -->
        <path d="M 160 16 C 172 18, 180 34, 178 48 C 176 56, 168 60, 160 60 C 152 60, 144 56, 142 48 C 140 34, 148 18, 160 16 Z" />
        <ellipse cx="152" cy="38" rx="4.6" ry="6.2" fill="#8e5a16" stroke="#6b4214" stroke-width="1.35" />
        <ellipse cx="168" cy="38" rx="4.6" ry="6.2" fill="#8e5a16" stroke="#6b4214" stroke-width="1.35" />
        <!-- 蜿蜒長頸與胸腰脊椎 -->
        ${neck}
        ${spine}
        <!-- 對稱寬桶狀肋骨 -->
        <path d="M 152 178 C 130 176, 114 186, 110 202 Q 109.5 206, 113 204 C 120 190, 134 184, 152 185 Z" />
        <path d="M 168 178 C 190 176, 206 186, 210 202 Q 210.5 206, 207 204 C 200 190, 186 184, 168 185 Z" />
        <path d="M 152 198 C 124 196, 104 208, 100 228 Q 99.5 232, 103 230 C 110 214, 128 205, 152 206 Z" />
        <path d="M 168 198 C 196 196, 216 208, 220 228 Q 220.5 232, 217 230 C 210 214, 192 205, 168 206 Z" />
        <path d="M 152 218 C 124 218, 106 230, 104 248 Q 103.5 252, 107 250 C 114 235, 130 226, 152 226 Z" />
        <path d="M 168 218 C 196 218, 214 230, 216 248 Q 216.5 252, 213 250 C 206 235, 190 226, 168 226 Z" />
        <path d="M 152 238 C 128 240, 114 250, 112 266 Q 112 270, 115 268 C 122 254, 134 246, 152 246 Z" />
        <path d="M 168 238 C 192 240, 206 250, 208 266 Q 208 270, 205 268 C 198 254, 186 246, 168 246 Z" />
        <!-- 肩帶與骨盆帶 -->
        <path d="M 134 166 C 148 162, 172 162, 186 166 L 178 182 L 142 182 Z" />
        <path d="M 136 270 C 148 266, 172 266, 184 270 L 176 288 L 144 288 Z" />
        <!-- 前側左右大鰭狀肢（肱骨 + 扇形指骨） -->
        ${makeDinoBone(136, 176, 98, 192, 6.8, 3.4, 7.2)}
        <path d="M 96 184 L 44 214 L 56 226 L 98 198 Z" />
        <path d="M 98 196 L 60 232 L 74 236 L 106 202 Z" />
        <path d="M 102 200 L 78 236 L 90 234 L 112 200 Z" />
        ${makeDinoBone(184, 176, 222, 192, 6.8, 3.4, 7.2)}
        <path d="M 224 184 L 276 214 L 264 226 L 222 198 Z" />
        <path d="M 222 196 L 260 232 L 246 236 L 214 202 Z" />
        <path d="M 218 200 L 242 236 L 230 234 L 208 200 Z" />
        <!-- 後側左右大鰭狀肢（股骨 + 扇形指骨） -->
        ${makeDinoBone(138, 278, 102, 298, 6.6, 3.2, 7.0)}
        <path d="M 100 290 L 52 324 L 64 334 L 104 304 Z" />
        <path d="M 102 302 L 68 338 L 82 340 L 110 308 Z" />
        <path d="M 106 306 L 86 340 L 96 336 L 116 304 Z" />
        ${makeDinoBone(182, 278, 218, 298, 6.6, 3.2, 7.0)}
        <path d="M 220 290 L 268 324 L 256 334 L 216 304 Z" />
        <path d="M 218 302 L 252 338 L 238 340 L 210 308 Z" />
        <path d="M 214 306 L 234 340 L 224 336 L 204 304 Z" />
        <!-- 短尖尾椎 -->
        ${tail}
        <path d="M 151 388 L 146 406 L 155 390 Z" />
      </g>`;
  }

  /* 任務泡泡（當日＋歷史紀錄）專屬：加大坑底範圍的不規則挖掘化石坑與直向三段恐龍拼圖 */
  function createTaskFossilPitSVG(dinoSlot) {
    const species = Math.floor(dinoSlot / 3) % 3;
    const part = dinoSlot % 3;
    const seq = ++dnFossilSeq;
    const pitGradId = `dnPitFloor_${seq}`;
    const boneGradId = `dnBoneTone_${seq}`;
    const sliceY = part * 140;

    const outerSlopePath = "M 10 9 C 46 3, 82 13, 126 6 C 168 1, 208 12, 250 6 C 288 1, 320 11, 350 8 C 355 28, 349 52, 354 74 C 357 88, 351 98, 349 104 C 312 110, 270 100, 228 106 C 188 111, 146 100, 104 106 C 64 111, 32 100, 10 103 C 4 86, 11 64, 6 42 C 4 26, 9 16, 10 9 Z";
    const innerRimPath = "M 14 13 C 48 8, 84 17, 127 11 C 168 6, 208 16, 249 10 C 286 6, 317 15, 345 12 C 350 30, 344 53, 349 73 C 352 86, 346 95, 344 99 C 309 105, 269 95, 228 101 C 188 106, 147 95, 106 101 C 68 106, 36 96, 14 98 C 9 82, 16 62, 11 42 C 9 28, 13 19, 14 13 Z";
    const pitFloorPath = "M 18 17 C 52 12, 86 20, 128 15 C 169 10, 208 19, 248 14 C 284 10, 314 18, 341 16 C 345 33, 340 54, 344 72 C 347 84, 342 92, 340 95 C 306 100, 268 92, 228 97 C 189 101, 148 92, 108 97 C 72 101, 40 92, 18 94 C 14 79, 20 60, 15 42 C 14 30, 17 22, 18 17 Z";

    const wrap = document.createElement("div");
    wrap.className = "dn-task-fossil-pit";
    wrap.dataset.slot = String(dinoSlot);
    wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML = `
      <svg class="dn-pit-bg" viewBox="0 0 360 112" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="${pitGradId}" cx="50%" cy="54%" r="62%">
            <stop offset="0%" stop-color="#9e6718" />
            <stop offset="70%" stop-color="#8f5b15" />
            <stop offset="100%" stop-color="#764713" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width="360" height="112" fill="#c07639" />
        <path d="M 0 9 C 48 3, 96 10, 152 5 C 210 1, 264 10, 316 5 C 336 3, 350 7, 360 8 L 360 0 L 0 0 Z" fill="#d38b4e" opacity="0.54" />
        <path d="${outerSlopePath}" fill="#7f471c" />
        <path d="${innerRimPath}" fill="#673714" />
        <path d="${pitFloorPath}" fill="url(#${pitGradId})" />
      </svg>

      <div class="dn-pit-fossil-mask">
        <svg class="dn-pit-fossil-svg" viewBox="0 ${sliceY} 320 140" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <defs>
            <linearGradient id="${boneGradId}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#c3954c" />
              <stop offset="55%" stop-color="#b1823c" />
              <stop offset="100%" stop-color="#9a6c2c" />
            </linearGradient>
          </defs>
          ${getFullDinoSkeletonSVG(species, boneGradId)}
        </svg>
      </div>

      <svg class="dn-pit-fg" viewBox="0 0 360 112" preserveAspectRatio="none" aria-hidden="true">
        <path d="M 14 13 C 48 8, 84 17, 127 11 C 168 6, 208 16, 249 10 C 286 6, 317 15, 345 12"
          fill="none" stroke="#572c0e" stroke-width="3.2" opacity="0.54" />
        <ellipse cx="10" cy="11" rx="5.4" ry="3.2" transform="rotate(-18 10 11)" fill="#ad8662" stroke="#683a16" stroke-width="1.2" />
        <ellipse cx="176" cy="5.5" rx="5" ry="2.8" transform="rotate(-8 176 5.5)" fill="#a57e5a" stroke="#683a16" stroke-width="1.1" />
        <ellipse cx="348" cy="10" rx="4.6" ry="2.6" transform="rotate(14 348 10)" fill="#ad8662" stroke="#683a16" stroke-width="1.1" />
        <ellipse cx="7" cy="60" rx="3.8" ry="3.2" transform="rotate(-24 7 60)" fill="#b28c68" stroke="#683a16" stroke-width="1.1" />
        <ellipse cx="22" cy="105" rx="4.8" ry="2.6" transform="rotate(10 22 105)" fill="#a17955" stroke="#683a16" stroke-width="1" />
        <ellipse cx="222" cy="106" rx="4.6" ry="2.5" transform="rotate(-6 222 106)" fill="#ad8662" stroke="#683a16" stroke-width="1" />
        <ellipse cx="342" cy="104" rx="5.4" ry="3" transform="rotate(-14 342 104)" fill="#ad8662" stroke="#683a16" stroke-width="1.2" />
        <ellipse cx="353" cy="68" rx="3.4" ry="2.6" transform="rotate(16 353 68)" fill="#a17955" stroke="#683a16" stroke-width="1" />
      </svg>
    `;
    return wrap;
  }
  /* === 任務牆下方空白區：3 層深度圖考古挖掘（獨立隨機埋入 1 隻完整恐龍化石，10 種彩蛋） === */
  function pickRandomDigSpecies(excludeIdx) {
    const total = DN_DINO_SPECIES.length;
    if (total <= 1) return 0;
    let next = Math.floor(Math.random() * total);
    if (next === excludeIdx) {
      next = (next + 1 + Math.floor(Math.random() * (total - 1))) % total;
    }
    return next;
  }

  function getDigFossilDrawRect(targetW, targetH, padPx) {
    const pad = Math.max(0, padPx || 0);
    const availW = Math.max(20, targetW - pad * 2);
    const availH = Math.max(20, targetH - pad * 2);
    const scale = Math.min(availW / 320, availH / 420);
    const w = 320 * scale;
    const h = 420 * scale;
    return {
      x: (targetW - w) / 2,
      y: (targetH - h) / 2,
      w,
      h
    };
  }

  function rebuildFossilMask() {
    const { fossilHitCanvas, fossilHitCtx, gw, gh, speciesIdx, speciesImgs } = dnDigState;
    if (!fossilHitCanvas || !fossilHitCtx || gw < 1 || gh < 1 || speciesIdx < 0) return;
    const img = speciesImgs[speciesIdx];
    if (!img) return;

    const key = `${speciesIdx}_${gw}x${gh}`;
    if (dnDigState.fossilMaskKey === key && dnDigState.fossilMask) return;

    fossilHitCtx.clearRect(0, 0, gw, gh);
    const rect = getDigFossilDrawRect(gw, gh, 22 / DN_DIG_CELL);
    fossilHitCtx.drawImage(img, 0, 0, 640, 840, rect.x, rect.y, rect.w, rect.h);

    const data = fossilHitCtx.getImageData(0, 0, gw, gh).data;
    const totalPixels = gw * gh;
    const mask = new Uint8Array(totalPixels);
    let fossilCount = 0;
    for (let i = 0; i < totalPixels; i++) {
      if (data[i * 4 + 3] > 24) {
        mask[i] = 1;
        fossilCount += 1;
      }
    }

    dnDigState.fossilMask = mask;
    dnDigState.fossilTotalCells = fossilCount;
    dnDigState.fossilMaskKey = key;
  }

  function getLivingDinoSVG(species) {
    const stroke = "#3f200d";
    if (species === 0) {
      // 01. 暴龍（朝右咆哮、紅棕身軀、深棕條紋、米白胸腹、強健三趾後腿與迷你雙指前爪）
      return `<svg viewBox="0 0 320 260" aria-hidden="true">
        <defs>
          <linearGradient id="dnLv0_b" x1="20%" y1="8%" x2="78%" y2="94%">
            <stop offset="0%" stop-color="#ce6746" />
            <stop offset="56%" stop-color="#b44f34" />
            <stop offset="100%" stop-color="#8b3520" />
          </linearGradient>
          <linearGradient id="dnLv0_v" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#f2d5ad" />
            <stop offset="100%" stop-color="#d7ab79" />
          </linearGradient>
        </defs>
        <g stroke="${stroke}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
          <!-- 遠側右後腿與三爪 -->
          <path d="M 164 166 C 178 176, 184 192, 176 210 L 188 224 L 214 226 C 218 222, 212 216, 202 215 L 210 230 C 204 233, 194 230, 184 227 L 194 235 C 186 237, 176 234, 168 226 L 160 212 C 154 198, 152 182, 158 168 Z" fill="#923b26" />
          <!-- 遠側前肢 -->
          <path d="M 206 144 C 218 148, 228 154, 232 162 L 236 168 M 228 160 L 228 170" fill="none" stroke-width="5.5" stroke="#8e3b27" />
          <path d="M 206 144 C 218 148, 228 154, 232 162 L 236 168 M 228 160 L 228 170" fill="none" stroke-width="2.4" />
          <!-- 尾巴、軀幹、頸部與上頭骨 -->
          <path d="M 16 106 C 46 100, 68 122, 98 118 C 122 114, 146 96, 172 86 C 180 62, 196 36, 222 30 C 234 28, 244 34, 250 32 C 266 30, 286 42, 294 58 C 298 68, 294 78, 282 82 C 266 86, 246 84, 226 84 C 224 94, 232 104, 248 116 C 262 126, 274 128, 278 134 C 276 144, 260 144, 240 134 C 224 126, 214 118, 210 116 C 212 146, 200 176, 168 186 C 126 196, 78 176, 46 144 C 32 128, 24 116, 16 106 Z" fill="url(#dnLv0_b)" />
          <!-- 張嘴口腔與舌頭 -->
          <path d="M 224 84 C 244 82, 268 82, 284 78 C 274 96, 266 112, 274 128 C 258 124, 236 112, 222 96 Z" fill="#8f2f38" />
          <path d="M 234 102 C 248 96, 262 100, 268 116 C 256 118, 244 114, 234 102 Z" fill="#d9757c" stroke-width="2" />
          <!-- 下顎與喉部米白腹側 -->
          <path d="M 224 96 C 238 110, 256 122, 274 126 C 276 134, 268 140, 252 136 C 234 130, 220 118, 208 114 C 210 144, 194 172, 166 180 C 176 164, 184 142, 186 118 C 194 106, 208 98, 224 96 Z" fill="url(#dnLv0_v)" stroke-width="2.4" />
          <!-- 尾巴下緣米白 -->
          <path d="M 48 142 C 74 166, 114 182, 152 182 C 122 174, 88 158, 56 138 Z" fill="#e5bf91" stroke="none" opacity="0.88" />
          <!-- 上下排尖銳利齒 -->
          <path d="M 234 83 L 238 92 L 243 83 L 248 93 L 253 83 L 258 93 L 263 82 L 268 92 L 273 81 L 278 90 L 283 80 L 287 87 L 290 78" fill="#fffdf6" stroke-width="1.8" />
          <path d="M 244 115 L 250 107 L 253 119 L 260 112 L 263 123 L 269 116 L 273 126" fill="#fffdf6" stroke-width="1.8" />
          <!-- 深棕虎斑條紋與斑點 -->
          <g fill="#7c2d1b" stroke="none" opacity="0.68">
            <path d="M 56 114 C 66 120, 74 126, 78 134 C 70 128, 62 122, 54 118 Z" />
            <path d="M 86 118 C 94 126, 98 136, 96 146 C 90 136, 86 128, 80 120 Z" />
            <path d="M 114 112 C 122 122, 126 134, 124 146 C 118 134, 112 124, 108 114 Z" />
            <path d="M 142 100 C 150 110, 154 122, 150 134 C 144 122, 140 112, 136 102 Z" />
            <path d="M 166 88 C 174 96, 178 106, 174 116 C 168 106, 164 98, 160 90 Z" />
            <ellipse cx="192" cy="70" rx="6" ry="3.5" transform="rotate(-24 192 70)" />
            <ellipse cx="204" cy="84" rx="5" ry="3" transform="rotate(-18 204 84)" />
          </g>
          <!-- 眉脊、眼睛與鼻孔 -->
          <path d="M 216 44 C 228 38, 244 40, 254 46" fill="none" stroke-width="3.2" />
          <circle cx="228" cy="54" r="7.2" fill="#f6c85f" stroke-width="2.4" />
          <circle cx="229.5" cy="54" r="4.2" fill="#231208" stroke="none" />
          <circle cx="227.5" cy="51.8" r="1.8" fill="#ffffff" stroke="none" />
          <ellipse cx="281" cy="54" rx="3.4" ry="2.2" transform="rotate(14 281 54)" fill="#5c2112" stroke="none" />
          <!-- 近側強壯左後腿與三趾利爪 -->
          <path d="M 118 136 C 98 154, 96 184, 112 204 C 110 214, 102 222, 92 232 C 88 236, 94 242, 102 238 L 110 232 L 106 242 C 110 246, 118 242, 122 234 L 128 240 C 136 242, 144 236, 138 228 C 132 220, 128 214, 130 204 C 148 190, 156 164, 148 140" fill="url(#dnLv0_b)" />
          <path d="M 102 236 L 90 240 M 114 238 L 108 244 M 132 234 L 140 238" stroke="#2d1508" stroke-width="2.6" />
          <path d="M 122 162 C 132 172, 134 186, 126 196" fill="none" stroke="#7c2d1b" stroke-width="2.4" opacity="0.65" />
          <!-- 近側迷你雙指前肢 -->
          <path d="M 182 146 C 192 156, 200 162, 208 164 C 214 166, 214 172, 208 174 M 204 166 L 204 176" fill="none" stroke-width="6.5" stroke="#b85438" />
          <path d="M 182 146 C 192 156, 200 162, 208 164 C 214 166, 214 172, 208 174 M 204 166 L 204 176" fill="none" stroke-width="2.6" />
        </g>
      </svg>`;
    }
    if (species === 1) {
      // 02. 三角龍（朝右、暖褐皮膚與斑點、荷葉波浪頸盾、三根象牙角、鸚鵡喙嘴、四條粗腿）
      return `<svg viewBox="0 0 320 260" aria-hidden="true">
        <defs>
          <linearGradient id="dnLv1_b" x1="18%" y1="10%" x2="82%" y2="92%">
            <stop offset="0%" stop-color="#d4a768" />
            <stop offset="58%" stop-color="#ba8d50" />
            <stop offset="100%" stop-color="#966c37" />
          </linearGradient>
          <linearGradient id="dnLv1_h" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fff8e8" />
            <stop offset="72%" stop-color="#e8d8b7" />
            <stop offset="100%" stop-color="#bfa67c" />
          </linearGradient>
        </defs>
        <g stroke="${stroke}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
          <!-- 遠側右後腿與右前腿 -->
          <path d="M 116 176 L 114 218 C 114 224, 138 226, 142 218 L 146 178 Z" fill="#946b38" />
          <path d="M 196 174 L 194 216 C 194 222, 218 224, 222 216 L 226 176 Z" fill="#946b38" />
          <!-- 尾巴與厚實身體 -->
          <path d="M 18 176 C 46 178, 64 156, 78 134 C 98 106, 136 92, 184 98 C 214 102, 232 126, 234 154 C 234 182, 206 198, 158 198 C 112 198, 72 204, 40 192 C 26 188, 18 182, 18 176 Z" fill="url(#dnLv1_b)" />
          <!-- 淺色腹部 -->
          <path d="M 116 186 C 148 196, 186 194, 212 182 C 190 184, 154 184, 116 186 Z" fill="#e6c896" stroke="none" />
          <!-- 荷葉波浪大頸盾 -->
          <path d="M 164 114 C 154 104, 158 92, 166 86 C 160 76, 168 64, 178 64 C 178 52, 192 44, 202 50 C 210 40, 226 42, 230 52 C 242 46, 254 56, 252 68 C 264 68, 270 82, 262 94 C 266 106, 254 118, 242 120 L 210 156 C 194 162, 180 156, 174 146 C 164 144, 160 132, 166 124 C 158 122, 158 116, 164 114 Z" fill="url(#dnLv1_b)" />
          <!-- 頸盾內圈淺色與斑塊 -->
          <path d="M 176 92 C 184 68, 216 56, 242 70 C 254 78, 254 96, 242 110 C 220 96, 194 94, 176 92 Z" fill="#dfc08b" stroke="none" opacity="0.55" />
          <!-- 遠側長眉角 -->
          <path d="M 224 94 C 246 74, 268 58, 286 48 C 282 68, 264 88, 240 104 Z" fill="url(#dnLv1_h)" />
          <!-- 臉部與鸚鵡喙嘴 -->
          <path d="M 186 112 C 204 94, 236 94, 256 108 C 272 120, 282 134, 284 150 C 286 164, 274 176, 262 178 C 248 180, 232 170, 218 164 C 202 158, 184 148, 180 134 C 178 124, 180 118, 186 112 Z" fill="url(#dnLv1_b)" />
          <!-- 微張下顎與舌頭 -->
          <path d="M 244 166 C 256 162, 268 166, 274 174 C 266 184, 250 184, 238 176 Z" fill="#9c6e3b" />
          <path d="M 248 170 C 256 168, 264 171, 267 176 C 260 179, 252 178, 248 170 Z" fill="#d97b7c" stroke-width="1.6" />
          <!-- 近側長眉角與鼻角 -->
          <path d="M 212 96 C 228 74, 242 54, 254 44 C 252 64, 242 86, 224 106 Z" fill="url(#dnLv1_h)" />
          <path d="M 264 126 C 276 114, 286 102, 290 96 C 292 110, 288 124, 276 134 Z" fill="url(#dnLv1_h)" />
          <!-- 背部與頸部斑點 -->
          <g fill="#8c6230" stroke="none" opacity="0.62">
            <ellipse cx="104" cy="126" rx="7" ry="4.5" transform="rotate(-14 104 126)" />
            <ellipse cx="126" cy="116" rx="8.5" ry="5" transform="rotate(-8 126 116)" />
            <ellipse cx="148" cy="122" rx="6.5" ry="4" />
            <ellipse cx="118" cy="140" rx="6" ry="3.8" />
            <ellipse cx="142" cy="142" rx="5.5" ry="3.5" />
            <circle cx="88" cy="142" r="4" />
            <circle cx="194" cy="76" r="4.5" />
            <circle cx="216" cy="68" r="5" />
          </g>
          <!-- 臉頰骨突、眼睛與鼻孔 -->
          <circle cx="234" cy="128" r="7.5" fill="#fffdf6" stroke-width="2.4" />
          <circle cx="235.8" cy="128" r="4.5" fill="#231208" stroke="none" />
          <circle cx="233.6" cy="125.6" r="1.9" fill="#ffffff" stroke="none" />
          <ellipse cx="272" cy="142" rx="3.4" ry="2.2" transform="rotate(24 272 142)" fill="#5c3916" stroke="none" />
          <!-- 近側左後腿與左前腿 -->
          <path d="M 74 156 C 72 178, 72 204, 72 224 C 76 232, 102 232, 108 224 C 106 204, 110 184, 118 164" fill="url(#dnLv1_b)" />
          <path d="M 156 164 C 156 186, 158 210, 158 228 C 164 236, 188 236, 194 228 C 194 210, 198 188, 204 166" fill="url(#dnLv1_b)" />
          <!-- 腳趾甲 -->
          <path d="M 76 226 C 78 220, 84 220, 85 228 M 88 228 C 90 222, 96 222, 97 229 M 100 226 C 102 220, 106 220, 106 226" fill="#ede0c5" stroke-width="1.8" />
          <path d="M 162 230 C 164 224, 170 224, 171 232 M 174 232 C 176 226, 182 226, 183 233 M 186 230 C 188 224, 192 224, 192 230" fill="#ede0c5" stroke-width="1.8" />
        </g>
      </svg>`;
    }
    if (species === 2) {
      // 03. 翼手龍（朝右展翅俯衝、寬大淡橘翼膜與翼骨褶紋、尖銳後掠頭冠、張開長喙）
      return `<svg viewBox="0 0 320 260" aria-hidden="true">
        <defs>
          <linearGradient id="dnLv2_b" x1="20%" y1="12%" x2="82%" y2="88%">
            <stop offset="0%" stop-color="#da9257" />
            <stop offset="56%" stop-color="#bf763f" />
            <stop offset="100%" stop-color="#965628" />
          </linearGradient>
          <linearGradient id="dnLv2_w" x1="15%" y1="10%" x2="85%" y2="90%">
            <stop offset="0%" stop-color="#f0c492" />
            <stop offset="62%" stop-color="#dca26c" />
            <stop offset="100%" stop-color="#bd7d48" />
          </linearGradient>
        </defs>
        <g stroke="${stroke}" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round">
          <!-- 右側遠端展開大翼 -->
          <path d="M 170 112 C 194 82, 232 54, 278 36 C 254 68, 236 102, 204 134 C 190 130, 178 122, 170 112 Z" fill="url(#dnLv2_w)" />
          <path d="M 174 110 C 202 80, 238 56, 278 36" fill="none" stroke="#a66130" stroke-width="4.5" />
          <path d="M 196 96 L 222 106 M 214 78 L 240 86" fill="none" stroke="#a66130" stroke-width="2" opacity="0.65" />
          <!-- 細小後腿與爪 -->
          <path d="M 118 168 C 108 182, 98 192, 86 196 L 80 202 M 88 196 L 88 206 M 92 194 L 98 202" fill="none" stroke-width="6" stroke="#b56c38" />
          <path d="M 118 168 C 108 182, 98 192, 86 196 L 80 202 M 88 196 L 88 206 M 92 194 L 98 202" fill="none" stroke-width="2.4" />
          <path d="M 140 174 C 134 188, 126 198, 118 204 L 114 212 M 122 204 L 126 212" fill="none" stroke-width="6" stroke="#b56c38" />
          <path d="M 140 174 C 134 188, 126 198, 118 204 L 114 212 M 122 204 L 126 212" fill="none" stroke-width="2.4" />
          <!-- 身體與短尾 -->
          <path d="M 64 156 C 84 162, 102 158, 124 142 C 142 126, 158 110, 174 114 C 186 120, 184 142, 168 158 C 150 176, 122 180, 96 172 C 80 168, 70 162, 64 156 Z" fill="url(#dnLv2_b)" />
          <path d="M 106 164 C 128 172, 154 164, 170 144 C 152 154, 130 158, 106 164 Z" fill="#f0cba0" stroke="none" opacity="0.82" />
          <!-- 左側近端展開大翼與翼爪 -->
          <path d="M 148 134 C 136 106, 132 82, 128 62 C 94 42, 54 32, 20 34 C 46 56, 66 78, 74 96 C 90 108, 104 134, 104 162 C 118 156, 134 146, 148 134 Z" fill="url(#dnLv2_w)" />
          <path d="M 146 130 C 134 106, 130 82, 128 62 C 96 44, 58 34, 20 34" fill="none" stroke="#b36b36" stroke-width="5.5" />
          <path d="M 128 62 L 134 52 M 126 60 L 122 50" stroke-width="2.4" />
          <path d="M 126 66 L 76 96 M 128 72 L 104 130 M 134 94 L 116 146" fill="none" stroke="#a66130" stroke-width="2" opacity="0.65" />
          <!-- 頭部、後掠長冠與張開長喙 -->
          <path d="M 178 96 L 154 66 L 194 84 C 208 90, 218 98, 226 104 L 288 148 L 222 124 L 204 128 C 188 130, 174 120, 174 106 Z" fill="url(#dnLv2_b)" />
          <!-- 張開下喙與紅色口腔 -->
          <path d="M 206 118 L 280 146 L 266 164 L 198 128 Z" fill="#9c383e" />
          <path d="M 204 124 L 268 164 L 256 168 L 194 128 Z" fill="#c77d44" />
          <path d="M 222 104 L 288 148 L 218 120 Z" fill="#e6ac6e" />
          <!-- 眼睛 -->
          <circle cx="198" cy="106" r="6.4" fill="#fffdf6" stroke-width="2.2" />
          <circle cx="199.5" cy="106" r="3.8" fill="#231208" stroke="none" />
          <circle cx="197.8" cy="104" r="1.6" fill="#ffffff" stroke="none" />
        </g>
      </svg>`;
    }
    if (species === 3) {
      // 04. 劍龍（朝左、橄欖綠身軀與深綠斑點、雙排橘紅稜角背板、四根象牙尾刺）
      return `<svg viewBox="0 0 320 260" aria-hidden="true">
        <defs>
          <linearGradient id="dnLv3_b" x1="25%" y1="10%" x2="78%" y2="92%">
            <stop offset="0%" stop-color="#9cb258" />
            <stop offset="56%" stop-color="#7f9642" />
            <stop offset="100%" stop-color="#5d702c" />
          </linearGradient>
          <linearGradient id="dnLv3_p" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#dc7548" />
            <stop offset="65%" stop-color="#bc5230" />
            <stop offset="100%" stop-color="#8c351b" />
          </linearGradient>
        </defs>
        <g stroke="${stroke}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
          <!-- 遠側背板（後排交錯） -->
          <path d="M 96 122 L 106 94 L 122 106 L 116 128 Z" fill="#9c4225" />
          <path d="M 122 108 L 138 72 L 158 92 L 148 118 Z" fill="#9c4225" />
          <path d="M 164 102 L 186 68 L 204 94 L 192 118 Z" fill="#9c4225" />
          <path d="M 206 118 L 228 96 L 238 118 L 224 134 Z" fill="#9c4225" />
          <!-- 遠側左前腿與左後腿 -->
          <path d="M 86 178 L 82 214 C 82 220, 102 222, 106 214 L 112 178 Z" fill="#61732f" />
          <path d="M 168 176 L 166 214 C 166 220, 188 222, 192 214 L 198 176 Z" fill="#61732f" />
          <!-- 四根象牙尾刺 -->
          <path d="M 262 154 L 274 128 L 272 156 Z" fill="#f2e7cf" />
          <path d="M 272 154 L 292 128 L 282 158 Z" fill="#fff8e8" />
          <path d="M 282 154 L 304 136 L 288 162 Z" fill="#f2e7cf" />
          <!-- 近側主背板（五邊形帶紋理） -->
          <path d="M 76 136 L 82 116 L 96 124 L 92 142 Z" fill="url(#dnLv3_p)" />
          <path d="M 102 122 L 112 84 L 136 96 L 128 128 Z" fill="url(#dnLv3_p)" />
          <path d="M 136 110 L 156 64 L 182 86 L 168 120 Z" fill="url(#dnLv3_p)" />
          <path d="M 178 114 L 204 74 L 224 102 L 208 130 Z" fill="url(#dnLv3_p)" />
          <path d="M 216 132 L 242 108 L 250 132 L 234 148 Z" fill="url(#dnLv3_p)" />
          <path d="M 118 96 L 118 118 M 160 80 L 156 112 M 204 88 L 198 120" fill="none" stroke="#7d2b16" stroke-width="2" opacity="0.6" />
          <!-- 劍龍身體、小頭與尾巴（朝左） -->
          <path d="M 22 156 C 24 144, 38 132, 54 130 C 66 128, 76 134, 86 128 C 110 108, 152 94, 194 110 C 224 122, 248 148, 274 154 C 288 156, 298 152, 306 146 C 296 168, 274 178, 242 180 C 216 182, 192 186, 154 186 C 116 186, 86 178, 66 168 C 52 172, 34 174, 24 166 C 20 162, 20 158, 22 156 Z" fill="url(#dnLv3_b)" />
          <!-- 淺色下顎與腹部 -->
          <path d="M 32 166 C 50 168, 76 176, 114 182 C 148 186, 186 184, 224 176 C 192 178, 146 178, 102 172 C 74 168, 52 164, 32 166 Z" fill="#cad492" stroke="none" />
          <!-- 背側深綠斑點 -->
          <g fill="#5b6e2c" stroke="none" opacity="0.65">
            <ellipse cx="122" cy="134" rx="7" ry="4.5" transform="rotate(-10 122 134)" />
            <ellipse cx="148" cy="124" rx="8.5" ry="5" />
            <ellipse cx="176" cy="128" rx="8" ry="4.8" transform="rotate(10 176 128)" />
            <ellipse cx="202" cy="142" rx="6.5" ry="4" transform="rotate(18 202 142)" />
            <circle cx="136" cy="146" r="4.5" />
            <circle cx="164" cy="144" r="5" />
            <circle cx="188" cy="152" r="4" />
          </g>
          <!-- 眼睛與微笑嘴線 -->
          <circle cx="48" cy="146" r="5.5" fill="#fffdf6" stroke-width="2.2" />
          <circle cx="46.8" cy="146" r="3.2" fill="#231208" stroke="none" />
          <circle cx="45.6" cy="144.4" r="1.4" fill="#ffffff" stroke="none" />
          <path d="M 24 162 C 34 164, 44 162, 52 158" fill="none" stroke-width="2.2" />
          <!-- 近側右前腿（較短）與右後腿（較高壯） -->
          <path d="M 102 166 C 102 186, 102 208, 102 224 C 108 232, 130 232, 136 224 C 134 206, 136 186, 140 166" fill="url(#dnLv3_b)" />
          <path d="M 192 154 C 194 178, 196 206, 196 226 C 202 234, 224 234, 230 226 C 230 204, 232 180, 230 158" fill="url(#dnLv3_b)" />
          <!-- 腳趾甲 -->
          <path d="M 106 226 C 108 221, 113 221, 114 228 M 117 228 C 119 222, 124 222, 125 229" fill="#e6dcb8" stroke-width="1.8" />
          <path d="M 200 228 C 202 222, 208 222, 209 229 M 212 229 C 214 223, 219 223, 220 230" fill="#e6dcb8" stroke-width="1.8" />
        </g>
      </svg>`;
    }
    if (species === 4) {
      // 05. 腕龍（朝左、鼠尾草綠長頸高聳、圓頂鼻冠小頭、前高後低四柱腿）
      return `<svg viewBox="0 0 320 260" aria-hidden="true">
        <defs>
          <linearGradient id="dnLv4_b" x1="20%" y1="8%" x2="80%" y2="92%">
            <stop offset="0%" stop-color="#96ad90" />
            <stop offset="56%" stop-color="#7c9477" />
            <stop offset="100%" stop-color="#5d7358" />
          </linearGradient>
        </defs>
        <g stroke="${stroke}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
          <!-- 遠側左前腿與左後腿 -->
          <path d="M 134 178 L 132 232 C 136 240, 156 240, 160 232 L 164 180 Z" fill="#61755c" />
          <path d="M 204 182 L 204 230 C 208 238, 226 238, 230 230 L 232 184 Z" fill="#61755c" />
          <!-- 長頸、圓頂頭、傾斜背部與長尾（朝左） -->
          <path d="M 52 54 C 52 44, 60 38, 66 36 C 68 24, 80 18, 92 22 C 106 28, 114 44, 118 68 C 122 96, 126 118, 144 128 C 174 130, 206 144, 232 168 C 254 186, 276 196, 304 188 C 284 208, 254 214, 218 206 C 186 204, 154 200, 122 192 C 104 182, 98 156, 98 126 C 98 100, 96 76, 86 64 C 76 66, 62 66, 54 60 C 52 58, 52 56, 52 54 Z" fill="url(#dnLv4_b)" />
          <!-- 淡米綠頸腹與胸口 -->
          <path d="M 76 64 C 92 78, 96 106, 98 136 C 100 162, 110 182, 132 192 C 122 178, 116 154, 114 126 C 110 96, 102 72, 86 60 Z" fill="#cfd9c2" stroke="none" opacity="0.88" />
          <!-- 深鼠尾草綠斑點 -->
          <g fill="#5b7056" stroke="none" opacity="0.62">
            <ellipse cx="146" cy="144" rx="7" ry="4.5" transform="rotate(14 146 144)" />
            <ellipse cx="172" cy="150" rx="8.5" ry="5" transform="rotate(20 172 150)" />
            <ellipse cx="198" cy="164" rx="7.5" ry="4.5" transform="rotate(24 198 164)" />
            <circle cx="114" cy="94" r="4" />
            <circle cx="122" cy="116" r="4.5" />
            <circle cx="164" cy="166" r="4" />
          </g>
          <!-- 眼睛與微笑嘴線 -->
          <circle cx="80" cy="40" r="5" fill="#fffdf6" stroke-width="2" />
          <circle cx="78.8" cy="40" r="2.8" fill="#231208" stroke="none" />
          <circle cx="77.8" cy="38.6" r="1.2" fill="#ffffff" stroke="none" />
          <path d="M 54 56 C 64 58, 74 56, 82 52" fill="none" stroke-width="2.2" />
          <!-- 近側右前腿（較長）與右後腿 -->
          <path d="M 108 166 C 108 192, 108 218, 106 238 C 112 246, 134 246, 140 238 C 138 216, 140 192, 144 166" fill="url(#dnLv4_b)" />
          <path d="M 184 176 C 186 198, 186 218, 184 236 C 190 244, 210 244, 216 236 C 216 216, 218 196, 220 176" fill="url(#dnLv4_b)" />
          <!-- 腳趾甲與膝紋 -->
          <path d="M 110 240 C 112 234, 118 234, 119 242 M 122 242 C 124 235, 130 235, 131 242" fill="#d9e0cc" stroke-width="1.8" />
          <path d="M 188 238 C 190 232, 196 232, 197 240 M 200 240 C 202 233, 208 233, 209 240" fill="#d9e0cc" stroke-width="1.8" />
        </g>
      </svg>`;
    }
    if (species === 5) {
      // 06. 甲龍（朝右、厚重分節棕色背甲、側排象牙尖刺、雙球大尾鎚、裝甲頭）
      return `<svg viewBox="0 0 320 260" aria-hidden="true">
        <defs>
          <linearGradient id="dnLv5_b" x1="20%" y1="10%" x2="80%" y2="92%">
            <stop offset="0%" stop-color="#b5986b" />
            <stop offset="56%" stop-color="#967a50" />
            <stop offset="100%" stop-color="#6e5735" />
          </linearGradient>
          <linearGradient id="dnLv5_s" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fff8e8" />
            <stop offset="100%" stop-color="#d4be96" />
          </linearGradient>
        </defs>
        <g stroke="${stroke}" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round">
          <!-- 遠側右後腿與右前腿 -->
          <path d="M 122 184 L 118 220 C 122 228, 144 228, 148 220 L 152 184 Z" fill="#755c39" />
          <path d="M 208 182 L 208 220 C 212 228, 232 228, 236 220 L 238 182 Z" fill="#755c39" />
          <!-- 上揚尾巴與雙球大尾鎚 -->
          <path d="M 88 158 C 56 146, 38 120, 42 86 L 56 88 C 54 114, 68 134, 96 142 Z" fill="url(#dnLv5_b)" />
          <path d="M 30 74 C 24 60, 38 46, 52 54 C 66 52, 76 66, 68 80 C 60 90, 44 92, 34 84 C 30 80, 30 78, 30 74 Z" fill="url(#dnLv5_s)" />
          <path d="M 50 56 C 52 68, 50 78, 46 86" fill="none" stroke="#8c724c" stroke-width="2" />
          <!-- 背脊頂排小尖刺 -->
          <path d="M 82 118 L 88 104 L 98 112 Z M 106 106 L 116 90 L 126 102 Z M 136 98 L 148 82 L 158 96 Z M 168 100 L 180 86 L 190 100 Z M 198 110 L 210 98 L 218 112 Z" fill="url(#dnLv5_s)" />
          <!-- 裝甲身軀與腹部 -->
          <path d="M 74 166 C 80 120, 118 96, 168 98 C 204 100, 230 116, 248 138 C 254 162, 238 188, 198 194 C 154 198, 102 194, 74 166 Z" fill="url(#dnLv5_b)" />
          <path d="M 88 176 C 122 194, 186 196, 224 182 C 200 180, 134 180, 88 176 Z" fill="#cfb68e" stroke="none" />
          <!-- 分節骨甲盾片 -->
          <g fill="#7d633e" stroke-width="2">
            <path d="M 96 138 C 106 118, 128 110, 146 110 L 140 156 C 122 156, 104 150, 96 138 Z" />
            <path d="M 148 110 C 166 110, 184 114, 198 122 L 190 162 C 174 160, 158 158, 142 156 Z" />
            <path d="M 200 124 C 214 130, 226 140, 234 152 L 222 168 C 210 166, 200 164, 192 162 Z" />
          </g>
          <!-- 兩排象牙圓錐骨刺 -->
          <path d="M 106 128 L 116 118 L 122 132 Z M 136 124 L 148 114 L 154 128 Z M 168 126 L 180 118 L 186 132 Z M 198 136 L 210 128 L 214 142 Z" fill="url(#dnLv5_s)" stroke-width="2" />
          <path d="M 86 154 L 100 146 L 102 162 Z M 116 158 L 132 148 L 136 166 Z M 152 162 L 168 152 L 172 168 Z M 188 164 L 204 154 L 208 170 Z M 220 166 L 236 158 L 238 172 Z" fill="url(#dnLv5_s)" stroke-width="2.2" />
          <!-- 帶角裝甲頭部 -->
          <path d="M 234 142 C 248 130, 272 132, 286 146 C 296 156, 296 172, 286 180 C 272 188, 250 184, 238 174 C 230 164, 228 152, 234 142 Z" fill="url(#dnLv5_b)" />
          <path d="M 244 136 L 254 124 L 260 136 Z M 272 138 L 284 128 L 284 142 Z M 234 164 L 246 168 L 236 176 Z" fill="url(#dnLv5_s)" stroke-width="2" />
          <circle cx="268" cy="156" r="5" fill="#fffdf6" stroke-width="2" />
          <circle cx="269.4" cy="156" r="2.8" fill="#231208" stroke="none" />
          <circle cx="268" cy="154.6" r="1.2" fill="#ffffff" stroke="none" />
          <path d="M 272 174 C 280 174, 286 172, 290 168" fill="none" stroke-width="2.2" />
          <!-- 近側左後腿與左前腿 -->
          <path d="M 88 176 C 88 196, 86 216, 86 232 C 92 240, 114 240, 120 232 C 118 214, 120 194, 124 176" fill="url(#dnLv5_b)" />
          <path d="M 168 180 C 170 200, 172 218, 172 234 C 178 242, 200 242, 206 234 C 204 216, 206 196, 208 180" fill="url(#dnLv5_b)" />
          <!-- 腳趾甲 -->
          <path d="M 90 234 C 92 228, 97 228, 98 236 M 102 236 C 104 230, 109 230, 110 236" fill="#e8dcc2" stroke-width="1.8" />
          <path d="M 176 236 C 178 230, 183 230, 184 238 M 188 238 C 190 232, 195 232, 196 238" fill="#e8dcc2" stroke-width="1.8" />
        </g>
      </svg>`;
    }
    if (species === 6) {
      // 07. 棘龍（朝右咆哮、青藍灰色身軀、橘紅條紋半圓大背帆、細長鱷魚吻部與強壯三爪臂）
      return `<svg viewBox="0 0 320 260" aria-hidden="true">
        <defs>
          <linearGradient id="dnLv6_b" x1="20%" y1="10%" x2="80%" y2="92%">
            <stop offset="0%" stop-color="#70a3a8" />
            <stop offset="56%" stop-color="#56858a" />
            <stop offset="100%" stop-color="#3c6166" />
          </linearGradient>
          <linearGradient id="dnLv6_s" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#e37d44" />
            <stop offset="65%" stop-color="#c45c2c" />
            <stop offset="100%" stop-color="#56858a" />
          </linearGradient>
        </defs>
        <g stroke="${stroke}" stroke-width="2.9" stroke-linejoin="round" stroke-linecap="round">
          <!-- 標誌性大背帆與棘骨 -->
          <path d="M 88 124 C 96 68, 128 46, 160 54 C 180 60, 192 80, 196 106 L 184 128 L 96 136 Z" fill="url(#dnLv6_s)" />
          <path d="M 106 88 L 112 126 M 120 68 L 126 124 M 136 58 L 140 122 M 152 58 L 154 120 M 168 64 L 166 118 M 182 78 L 178 116" fill="none" stroke="#853516" stroke-width="2.2" opacity="0.72" />
          <!-- 遠側右後腿與三爪 -->
          <path d="M 164 168 C 176 180, 180 198, 174 214 L 188 226 L 210 228 C 210 222, 200 216, 194 214 L 200 232 C 192 234, 182 230, 174 224 L 158 206 C 154 192, 154 178, 164 168 Z" fill="#41686d" />
          <!-- 遠側帶爪手臂 -->
          <path d="M 204 150 C 218 158, 226 168, 226 178 L 234 186 M 224 178 L 226 190 M 220 176 L 216 188" fill="none" stroke-width="6" stroke="#426a70" />
          <path d="M 204 150 C 218 158, 226 168, 226 178 L 234 186 M 224 178 L 226 190 M 220 176 L 216 188" fill="none" stroke-width="2.4" />
          <!-- 尾巴、軀幹、長頸與細長鱷魚狀頭骨 -->
          <path d="M 12 128 C 44 128, 72 132, 102 122 C 134 112, 168 106, 190 92 C 204 72, 214 48, 234 44 C 248 42, 260 50, 274 54 C 290 58, 304 64, 306 72 C 306 80, 294 84, 274 82 C 258 80, 244 80, 234 82 C 244 92, 262 104, 286 116 C 292 120, 292 128, 282 130 C 266 130, 244 118, 222 106 C 218 138, 198 172, 164 180 C 122 188, 78 168, 44 146 C 30 138, 20 132, 12 128 Z" fill="url(#dnLv6_b)" />
          <!-- 口腔與舌頭 -->
          <path d="M 234 82 C 256 80, 280 80, 298 78 C 284 94, 278 104, 284 118 C 264 112, 246 98, 234 82 Z" fill="#8f2f38" />
          <path d="M 246 94 C 260 92, 272 98, 276 110 C 264 110, 252 104, 246 94 Z" fill="#d9757c" stroke-width="1.8" />
          <!-- 米色喉部與胸腹 -->
          <path d="M 222 106 C 242 118, 264 128, 280 128 C 276 134, 258 132, 236 122 C 224 116, 218 112, 216 116 C 214 144, 196 168, 168 176 C 178 160, 188 138, 192 116 C 202 106, 212 102, 222 106 Z" fill="#e5d9c3" stroke-width="2.2" />
          <!-- 利齒 -->
          <path d="M 246 81 L 250 89 L 254 81 L 259 90 L 264 81 L 269 90 L 274 81 L 279 89 L 284 81 L 289 89 L 294 81 L 298 87 L 302 79" fill="#fffdf6" stroke-width="1.7" />
          <path d="M 252 104 L 257 98 L 260 109 L 266 103 L 269 113 L 275 107 L 278 116 L 283 111 L 286 118" fill="#fffdf6" stroke-width="1.7" />
          <!-- 橘紅色條紋與斑點 -->
          <g fill="#cc6536" stroke="none" opacity="0.78">
            <path d="M 242 46 C 254 46, 268 52, 278 58 C 266 56, 254 52, 242 52 Z" />
            <path d="M 102 124 C 110 132, 114 142, 112 152 C 106 142, 102 134, 98 126 Z" />
            <path d="M 128 118 C 136 128, 140 138, 138 148 C 132 138, 128 128, 124 120 Z" />
            <path d="M 154 114 C 162 124, 166 134, 164 144 C 158 134, 154 124, 150 116 Z" />
            <circle cx="80" cy="136" r="3.5" />
            <circle cx="118" cy="158" r="3.5" />
            <circle cx="144" cy="154" r="3.2" />
          </g>
          <!-- 眼睛與鼻孔 -->
          <circle cx="242" cy="60" r="5.8" fill="#f5c65b" stroke-width="2.2" />
          <circle cx="243.4" cy="60" r="3.2" fill="#231208" stroke="none" />
          <circle cx="242" cy="58.2" r="1.4" fill="#ffffff" stroke="none" />
          <ellipse cx="292" cy="65" rx="3" ry="1.8" transform="rotate(12 292 65)" fill="#2a484c" stroke="none" />
          <!-- 近側強健左後腿與三爪 -->
          <path d="M 114 144 C 98 162, 98 188, 114 206 C 112 218, 104 228, 96 238 C 94 242, 102 246, 108 240 L 114 234 L 114 244 C 120 246, 126 242, 128 234 L 136 240 C 142 240, 146 234, 140 226 C 134 218, 130 212, 132 202 C 146 188, 152 164, 144 144" fill="url(#dnLv6_b)" />
          <!-- 近側強壯三爪手臂 -->
          <path d="M 178 150 C 190 162, 198 172, 200 184 L 208 192 M 198 184 L 198 196 M 194 182 L 188 194" fill="none" stroke-width="7" stroke="#5c8e94" />
          <path d="M 178 150 C 190 162, 198 172, 200 184 L 208 192 M 198 184 L 198 196 M 194 182 L 188 194" fill="none" stroke-width="2.6" />
        </g>
      </svg>`;
    }
    if (species === 7) {
      // 08. 副櫛龍（朝左、金黃虎紋身體、紅棕後掠長管頭冠、鴨嘴吻部、修長雙腿與長尾）
      return `<svg viewBox="0 0 320 260" aria-hidden="true">
        <defs>
          <linearGradient id="dnLv7_b" x1="20%" y1="10%" x2="80%" y2="92%">
            <stop offset="0%" stop-color="#e8be5e" />
            <stop offset="56%" stop-color="#d4a342" />
            <stop offset="100%" stop-color="#ad7c28" />
          </linearGradient>
          <linearGradient id="dnLv7_c" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#c9743e" />
            <stop offset="100%" stop-color="#964920" />
          </linearGradient>
        </defs>
        <g stroke="${stroke}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
          <!-- 遠側左後腿與左前肢 -->
          <path d="M 142 172 C 138 192, 146 212, 134 226 L 122 234 C 122 240, 136 240, 146 236 L 156 238 C 162 236, 162 228, 156 222 C 166 206, 170 186, 166 172 Z" fill="#b3842d" />
          <path d="M 104 156 C 94 170, 88 182, 88 194 C 88 200, 96 200, 98 194 C 100 184, 108 172, 118 162" fill="#b3842d" />
          <!-- 紅棕後掠長管頭冠 -->
          <path d="M 88 64 C 110 40, 138 24, 156 28 C 166 30, 166 42, 154 46 C 136 52, 118 66, 106 82 Z" fill="url(#dnLv7_c)" />
          <!-- 頭部、優雅頸部、圓潤軀幹與長尾（朝左） -->
          <path d="M 52 98 C 52 88, 66 72, 84 62 C 100 54, 114 64, 116 80 C 118 96, 120 112, 134 114 C 166 112, 198 124, 224 146 C 248 166, 274 178, 304 178 C 282 198, 252 200, 220 188 C 194 188, 166 190, 140 182 C 116 174, 104 154, 102 128 C 98 112, 92 104, 82 108 C 72 114, 62 114, 54 106 C 52 104, 52 100, 52 98 Z" fill="url(#dnLv7_b)" />
          <!-- 米黃胸腹與喉部 -->
          <path d="M 86 104 C 100 116, 104 144, 116 164 C 128 178, 150 184, 174 182 C 154 176, 138 164, 128 144 C 120 126, 114 108, 102 98 Z" fill="#f7e3b0" stroke="none" />
          <!-- 深棕虎紋條紋 -->
          <g fill="#996824" stroke="none" opacity="0.72">
            <path d="M 142 114 C 148 124, 150 136, 146 146 C 140 136, 138 124, 136 114 Z" />
            <path d="M 164 116 C 170 128, 172 140, 168 152 C 162 140, 160 128, 158 116 Z" />
            <path d="M 188 124 C 194 136, 196 148, 190 158 C 186 146, 182 136, 180 122 Z" />
            <path d="M 212 138 C 218 148, 218 160, 212 168 C 208 158, 206 148, 204 136 Z" />
            <path d="M 238 156 C 244 166, 244 174, 238 182 C 234 172, 232 164, 232 154 Z" />
            <path d="M 264 170 C 268 178, 268 184, 262 190 C 258 182, 258 176, 258 168 Z" />
          </g>
          <!-- 眼睛、鼻孔與微笑喙嘴 -->
          <circle cx="90" cy="80" r="6" fill="#fffdf6" stroke-width="2.2" />
          <circle cx="88.6" cy="80" r="3.4" fill="#231208" stroke="none" />
          <circle cx="87.4" cy="78.2" r="1.4" fill="#ffffff" stroke="none" />
          <path d="M 54 102 C 66 104, 78 100, 84 94" fill="none" stroke-width="2.2" />
          <!-- 近側右前肢 -->
          <path d="M 122 152 C 114 168, 108 182, 106 196 C 106 202, 114 204, 118 196 C 122 186, 130 172, 138 160" fill="url(#dnLv7_b)" />
          <!-- 近側強健右後腿與三趾 -->
          <path d="M 170 152 C 166 178, 174 200, 188 214 C 186 226, 180 234, 172 242 C 172 248, 186 248, 196 242 L 204 246 C 212 244, 212 234, 206 226 C 212 208, 214 182, 206 156" fill="url(#dnLv7_b)" />
          <path d="M 178 176 C 188 184, 192 196, 188 206" fill="none" stroke="#996824" stroke-width="2.4" opacity="0.65" />
        </g>
      </svg>`;
    }
    if (species === 8) {
      // 09. 迅猛龍（朝右奔跑、橘棕身軀配青藍條紋、頭頂與手臂羽簇、招牌彎鐮腳爪）
      return `<svg viewBox="0 0 320 260" aria-hidden="true">
        <defs>
          <linearGradient id="dnLv8_b" x1="18%" y1="10%" x2="82%" y2="92%">
            <stop offset="0%" stop-color="#e38244" />
            <stop offset="56%" stop-color="#c96530" />
            <stop offset="100%" stop-color="#9c451d" />
          </linearGradient>
        </defs>
        <g stroke="${stroke}" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round">
          <!-- 遠側右後腿與彎爪 -->
          <path d="M 154 168 C 166 184, 174 202, 166 218 L 178 228 L 202 232 C 204 226, 194 220, 186 218 L 194 236 C 184 238, 172 232, 162 226 L 146 206 C 142 192, 144 178, 154 168 Z" fill="#a64f24" />
          <!-- 遠側帶羽前肢 -->
          <path d="M 204 146 C 218 152, 232 162, 240 174 L 246 184 M 236 174 L 236 186 M 230 172 L 226 184" fill="none" stroke-width="5.5" stroke="#a64f24" />
          <path d="M 204 146 C 218 152, 232 162, 240 174 L 246 184 M 236 174 L 236 186 M 230 172 L 226 184" fill="none" stroke-width="2.4" />
          <!-- 頭頂青藍羽簇 -->
          <path d="M 206 60 L 188 52 L 204 68 L 184 66 L 202 76 L 188 80 L 206 84 Z" fill="#507685" />
          <!-- 長尾、流線軀幹、修長頸部與狹長頭骨 -->
          <path d="M 12 104 C 46 102, 76 116, 112 122 C 144 116, 174 106, 194 88 C 202 68, 214 50, 236 48 C 254 48, 276 58, 288 70 C 292 76, 288 84, 274 84 C 258 84, 244 82, 234 82 C 248 92, 266 104, 280 112 C 282 118, 274 122, 260 118 C 244 114, 230 104, 222 100 C 222 130, 206 164, 172 174 C 134 182, 92 160, 56 132 C 38 118, 24 110, 12 104 Z" fill="url(#dnLv8_b)" />
          <!-- 張嘴口腔與上下利齒 -->
          <path d="M 234 82 C 254 82, 274 82, 286 78 C 276 92, 272 102, 278 112 C 260 106, 244 94, 234 82 Z" fill="#8f2f38" />
          <path d="M 244 82 L 248 89 L 252 82 L 257 90 L 262 82 L 267 89 L 272 82 L 277 88 L 282 81" fill="#fffdf6" stroke-width="1.6" />
          <path d="M 250 100 L 255 94 L 258 104 L 264 98 L 267 108 L 273 102 L 276 111" fill="#fffdf6" stroke-width="1.6" />
          <!-- 米白喉胸與腹側 -->
          <path d="M 222 100 C 238 110, 256 118, 272 118 C 266 124, 246 120, 226 110 C 220 138, 202 162, 174 170 C 184 154, 194 134, 198 110 C 206 102, 214 98, 222 100 Z" fill="#f5dec0" stroke-width="2" />
          <!-- 青藍條紋斑紋 -->
          <g fill="#456e7d" stroke="none" opacity="0.86">
            <path d="M 222 52 C 238 50, 256 54, 270 62 C 256 58, 238 56, 222 58 Z" />
            <path d="M 78 116 C 86 124, 90 134, 88 144 C 82 134, 78 126, 74 118 Z" />
            <path d="M 106 122 C 114 132, 118 144, 114 154 C 108 144, 104 134, 100 124 Z" />
            <path d="M 134 118 C 142 128, 146 140, 142 152 C 136 140, 132 130, 128 120 Z" />
            <path d="M 160 112 C 168 122, 172 134, 168 146 C 162 134, 158 124, 154 114 Z" />
          </g>
          <!-- 眼睛與鼻孔 -->
          <circle cx="236" cy="64" r="6" fill="#f7c852" stroke-width="2.2" />
          <circle cx="237.4" cy="64" r="3.4" fill="#231208" stroke="none" />
          <circle cx="236" cy="62.2" r="1.4" fill="#ffffff" stroke="none" />
          <ellipse cx="276" cy="68" rx="2.8" ry="1.8" transform="rotate(14 276 68)" fill="#5c2112" stroke="none" />
          <!-- 近側敏捷左後腿與招牌高舉彎鐮殺手爪 -->
          <path d="M 118 144 C 104 162, 108 188, 122 206 C 114 218, 102 226, 94 234 L 114 236 C 122 242, 136 244, 144 238 C 134 232, 126 228, 124 220 C 138 204, 148 176, 144 146" fill="url(#dnLv8_b)" />
          <!-- 高舉彎鐮利爪 -->
          <path d="M 116 224 C 128 214, 140 218, 144 232 C 134 224, 126 224, 118 230 Z" fill="#3b2010" stroke-width="2" />
          <!-- 近側帶藍灰羽簇前肢與三長爪 -->
          <path d="M 178 156 C 174 170, 178 184, 188 190 L 182 178 L 196 186 L 192 174 L 204 178 L 196 164 Z" fill="#688896" stroke-width="2" />
          <path d="M 182 148 C 196 158, 208 168, 214 182 L 222 190 M 212 182 L 210 194 M 206 180 L 200 192" fill="none" stroke-width="6.2" stroke="#d47238" />
          <path d="M 182 148 C 196 158, 208 168, 214 182 L 222 190 M 212 182 L 210 194 M 206 180 L 200 192" fill="none" stroke-width="2.4" />
        </g>
      </svg>`;
    }
    // 10. 蛇頸龍（朝右、海藍色優雅長頸、水藍圓斑、淡藍胸腹、四片流線鰭狀肢）
    return `<svg viewBox="0 0 320 260" aria-hidden="true">
      <defs>
        <linearGradient id="dnLv9_b" x1="18%" y1="8%" x2="82%" y2="92%">
          <stop offset="0%" stop-color="#76b2d4" />
          <stop offset="56%" stop-color="#5a94b8" />
          <stop offset="100%" stop-color="#3d6f91" />
        </linearGradient>
        <linearGradient id="dnLv9_v" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#e3f3fa" />
          <stop offset="100%" stop-color="#b4d6e6" />
        </linearGradient>
      </defs>
      <g stroke="${stroke}" stroke-width="2.9" stroke-linejoin="round" stroke-linecap="round">
        <!-- 遠側右後鰭與右前鰭 -->
        <path d="M 138 186 C 122 204, 102 216, 86 218 C 82 212, 92 194, 114 176 Z" fill="#427494" />
        <path d="M 208 166 C 232 184, 248 206, 252 222 C 240 226, 218 210, 194 184 Z" fill="#427494" />
        <!-- 長尾、流線圓潤軀幹、優雅 S 形長頸與微笑小頭（朝右） -->
        <path d="M 14 176 C 48 182, 74 162, 102 146 C 134 128, 174 126, 200 104 C 216 88, 218 60, 224 42 C 230 24, 250 18, 268 26 C 282 32, 294 42, 296 52 C 296 60, 286 64, 272 62 C 260 60, 252 56, 248 64 C 242 86, 242 120, 228 152 C 210 192, 158 210, 102 202 C 66 198, 36 188, 14 176 Z" fill="url(#dnLv9_b)" />
        <!-- 冰藍色流線胸腹與頸前 -->
        <path d="M 248 62 C 242 88, 238 122, 220 154 C 202 186, 156 200, 110 194 C 146 188, 182 174, 204 146 C 224 120, 232 88, 240 60 Z" fill="url(#dnLv9_v)" stroke="none" />
        <!-- 深海藍圓斑點 -->
        <g fill="#3f7396" stroke="none" opacity="0.65">
          <ellipse cx="114" cy="156" rx="9" ry="5" transform="rotate(-14 114 156)" />
          <ellipse cx="144" cy="146" rx="10" ry="5.5" transform="rotate(-6 144 146)" />
          <ellipse cx="174" cy="144" rx="8.5" ry="4.8" transform="rotate(8 174 144)" />
          <circle cx="132" cy="164" r="5" />
          <circle cx="160" cy="162" r="4.5" />
          <circle cx="92" cy="170" r="4.5" />
          <circle cx="222" cy="86" r="4" />
          <circle cx="212" cy="108" r="4.5" />
        </g>
        <!-- 近側左後鰭與左前鰭（大鰭狀肢） -->
        <path d="M 96 182 C 74 202, 54 218, 40 222 C 36 212, 48 190, 74 170" fill="url(#dnLv9_b)" />
        <path d="M 168 174 C 148 202, 126 226, 108 234 C 102 224, 116 198, 144 166" fill="url(#dnLv9_b)" />
        <!-- 鰭面高光線 -->
        <path d="M 148 174 C 134 192, 122 208, 114 222" fill="none" stroke="#a7d4eb" stroke-width="2.4" opacity="0.7" />
        <!-- 眼睛、鼻孔與微笑嘴線 -->
        <circle cx="256" cy="40" r="6" fill="#fffdf6" stroke-width="2.2" />
        <circle cx="257.6" cy="40" r="3.4" fill="#231208" stroke="none" />
        <circle cx="256" cy="38.2" r="1.5" fill="#ffffff" stroke="none" />
        <path d="M 256 54 C 268 58, 282 58, 294 54" fill="none" stroke-width="2.2" />
        <circle cx="286" cy="44" r="1.8" fill="#2e5673" stroke="none" />
      </g>
    </svg>`;
  }

  function hideDigLiving(immediate) {
    dnDigState.livingShown = false;
    if (dnDigState.signEl) {
      dnDigState.signEl.classList.remove("is-active");
      dnDigState.signEl.setAttribute("aria-pressed", "false");
    }
    const el = dnDigState.livingEl;
    if (!el) return;
    dnDigState.livingEl = null;
    if (immediate) {
      el.remove();
      return;
    }
    el.classList.add("is-vanishing");
    setTimeout(() => el.remove(), 250);
  }

  function ensureLivingSheetLoaded() {
    if (dnDigState.livingSheetStatus !== "idle") return;
    dnDigState.livingSheetStatus = "loading";
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        dnDigState.livingSheetImg = img;
        dnDigState.livingSheetStatus = "ready";
        if (dnDigState.livingShown && dnDigState.livingEl && dnDigState.speciesIdx >= 0) {
          renderLivingDinoContent(dnDigState.livingEl, dnDigState.speciesIdx);
        }
      } else {
        dnDigState.livingSheetStatus = "error";
      }
    };
    img.onerror = () => {
      dnDigState.livingSheetImg = null;
      dnDigState.livingSheetStatus = "error";
    };
    img.src = DN_LIVING_SHEET_URL;
  }

  function createLivingDinoCanvas(species) {
    const img = dnDigState.livingSheetImg;
    const rect = DN_LIVING_CROP_RECTS[species];
    if (!img || !rect || img.naturalWidth < 1 || img.naturalHeight < 1) return null;

    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    const sx = Math.round(rect[0] * nw);
    const sy = Math.round(rect[1] * nh);
    const sw = Math.max(1, Math.round(rect[2] * nw));
    const sh = Math.max(1, Math.round(rect[3] * nh));

    const canvas = document.createElement("canvas");
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

    // 清除 08 副櫛龍與 09 迅猛龍交界處可能擦邊的極細尾尖
    if (species === 7) {
      ctx.clearRect(Math.floor(sw * 0.97), 0, Math.ceil(sw * 0.03), Math.ceil(sh * 0.42));
    } else if (species === 8) {
      ctx.clearRect(0, Math.floor(sh * 0.52), Math.ceil(sw * 0.03), Math.ceil(sh * 0.48));
    }
    return canvas;
  }

  function renderLivingDinoContent(wrap, species) {
    if (!wrap) return;
    if (dnDigState.livingSheetStatus === "ready") {
      const canvas = createLivingDinoCanvas(species);
      if (canvas) {
        wrap.innerHTML = "";
        wrap.appendChild(canvas);
        return;
      }
    }
    wrap.innerHTML = getLivingDinoSVG(species);
  }

  function toggleDigLiving() {
    const pitArea = dnDigState.pitArea;
    if (!pitArea || !dnDigState.signShown || dnDigState.speciesIdx < 0) return;
    if (dnDigState.livingShown) {
      hideDigLiving(false);
      return;
    }
    if (dnDigState.livingEl) {
      dnDigState.livingEl.remove();
      dnDigState.livingEl = null;
    }
    ensureLivingSheetLoaded();
    const wrap = document.createElement("div");
    wrap.className = "dn-dig-living";
    wrap.setAttribute("aria-hidden", "true");
    renderLivingDinoContent(wrap, dnDigState.speciesIdx);
    pitArea.appendChild(wrap);
    dnDigState.livingEl = wrap;
    dnDigState.livingShown = true;
    if (dnDigState.signEl) {
      dnDigState.signEl.classList.add("is-active");
      dnDigState.signEl.setAttribute("aria-pressed", "true");
    }
  }

  function createDigSignElement(dinoName) {
    const sign = document.createElement("div");
    sign.className = "dn-dig-sign";
    sign.setAttribute("role", "button");
    sign.setAttribute("tabindex", "0");
    sign.setAttribute("aria-pressed", "false");
    sign.setAttribute("aria-label", `發現恐龍化石：${dinoName}，點擊切換生前樣貌`);
    sign.addEventListener("click", (e) => {
      e.stopPropagation();
      if (document.documentElement.dataset.theme !== "dino-world") return;
      if (document.body.classList.contains("midnight-lock")) return;
      toggleDigLiving();
    });
    const fontSize = dinoName.length >= 4 ? 17 : 20;
    const gid = `dnSign_${++dnFossilSeq}`;
    sign.innerHTML = `
      <svg viewBox="0 0 124 78" aria-hidden="true">
        <defs>
          <linearGradient id="${gid}_post" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#8c5222" />
            <stop offset="48%" stop-color="#a86832" />
            <stop offset="100%" stop-color="#6e3d16" />
          </linearGradient>
          <linearGradient id="${gid}_board" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#d29252" />
            <stop offset="52%" stop-color="#b67336" />
            <stop offset="100%" stop-color="#8d5220" />
          </linearGradient>
        </defs>
        <!-- 中央木樁（黏在木牌後方正中並插進土裡） -->
        <path d="M 55 36 L 69 36 L 68 70 L 62 74 L 56 70 Z"
          fill="url(#${gid}_post)" stroke="#4c250a" stroke-width="2.2" stroke-linejoin="round" />
        <path d="M 60 44 L 60 68" stroke="#6f3e16" stroke-width="1.2" opacity="0.55" />
        <!-- 插入土裡的土堆接縫 -->
        <ellipse cx="62" cy="70.5" rx="18" ry="4.4" fill="#6f3b14" opacity="0.72" />
        <path d="M 46 71 Q 54 65.5, 62 67.5 Q 70 65.5, 78 71 Q 62 74.5, 46 71 Z"
          fill="#8c4d1e" stroke="#53280a" stroke-width="1.5" stroke-linejoin="round" />
        <!-- 方形橫向木頭牌子 -->
        <rect x="6" y="6" width="112" height="44" rx="5"
          fill="url(#${gid}_board)" stroke="#4c250a" stroke-width="2.5" stroke-linejoin="round" />
        <!-- 木紋與四顆小釘子 -->
        <path d="M 12 16 Q 48 13, 86 16.5 Q 102 18, 112 15.5" fill="none" stroke="#854b1c" stroke-width="1.2" opacity="0.45" />
        <path d="M 12 40 Q 54 43, 112 39.5" fill="none" stroke="#784216" stroke-width="1.2" opacity="0.48" />
        <path d="M 12 10 L 112 10" fill="none" stroke="#f0c188" stroke-width="1.6" stroke-linecap="round" opacity="0.52" />
        <circle cx="14" cy="14" r="2.1" fill="#5e3210" stroke="#e8ba82" stroke-width="0.7" />
        <circle cx="110" cy="14" r="2.1" fill="#5e3210" stroke="#e8ba82" stroke-width="0.7" />
        <circle cx="14" cy="42" r="2.1" fill="#5e3210" stroke="#e8ba82" stroke-width="0.7" />
        <circle cx="110" cy="42" r="2.1" fill="#5e3210" stroke="#e8ba82" stroke-width="0.7" />
        <!-- 恐龍名稱 -->
        <text x="62" y="29" text-anchor="middle" dominant-baseline="central"
          fill="#fff9eb" stroke="#4c250a" stroke-width="3.2" paint-order="stroke"
          font-size="${fontSize}" font-weight="900" letter-spacing="1.5"
          font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">${escapeHTML(dinoName)}</text>
      </svg>`;
    return sign;
  }

  function showDigSign(dinoName) {
    const pitArea = dnDigState.pitArea;
    if (!pitArea) return;
    if (dnDigState.signEl) {
      dnDigState.signEl.remove();
      dnDigState.signEl = null;
    }
    if (dnDigState.signTimer) {
      clearTimeout(dnDigState.signTimer);
      dnDigState.signTimer = 0;
    }
    const signEl = createDigSignElement(dinoName);
    dnDigState.signEl = signEl;
    pitArea.appendChild(signEl);

    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) {
      dnDigState.signTimer = setTimeout(() => {
        dnDigState.signTimer = 0;
        if (!dnDigState.pitArea || !dnDigState.signEl) return;
        const impactX = 16 + 59;
        const impactY = Math.max(24, dnDigState.cssH - 18);
        spawnDigCrumbs(impactX, impactY, 2);
      }, 330);
    }
  }

  function checkDigSignReveal() {
    if (dnDigState.signShown) return;
    if (!dnDigState.fossilMask || dnDigState.fossilTotalCells <= 0) {
      rebuildFossilMask();
    }
    const { depth, fossilMask, fossilTotalCells, speciesIdx } = dnDigState;
    if (!depth || !fossilMask || fossilTotalCells <= 0 || speciesIdx < 0) return;

    let uncovered = 0;
    const len = Math.min(depth.length, fossilMask.length);
    for (let i = 0; i < len; i++) {
      if (fossilMask[i] === 1 && depth[i] >= 3) {
        uncovered += 1;
      }
    }

    if (uncovered / fossilTotalCells >= DN_FOSSIL_REVEAL_RATIO) {
      dnDigState.signShown = true;
      const spec = DN_DINO_SPECIES[speciesIdx] || DN_DINO_SPECIES[0];
      showDigSign(spec.name);
    }
  }

  function ensureDigSpeciesImages() {
    if (dnDigState.speciesLoading) return;
    dnDigState.speciesLoading = true;
    ensureLivingSheetLoaded();
    for (let sp = 0; sp < DN_DINO_SPECIES.length; sp++) {
      const boneGradId = `dnDigBone_sp_${sp}`;
      const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 420" width="640" height="840"><defs><linearGradient id="${boneGradId}" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#d2a559"/><stop offset="55%" stop-color="#ba8940"/><stop offset="100%" stop-color="#9e6e2c"/></linearGradient></defs>${getFullDinoSkeletonSVG(sp, boneGradId)}</svg>`;
      const img = new Image();
      img.onload = () => {
        dnDigState.speciesImgs[sp] = img;
        if (sp === dnDigState.speciesIdx) {
          rebuildFossilMask();
          renderDigCanvas();
          checkDigSignReveal();
        }
      };
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;
    }
  }

  function computeDigZoneHeight() {
    const unitH = getReferenceBoneLength(null);
    return Math.round(unitH * 5);
  }

  function createDigMoundSVG() {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "dn-dig-mound-svg");
    svg.setAttribute("viewBox", "0 0 360 440");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    const outerRing = "M 24 6 Q 48 1, 74 7 Q 104 0, 134 6 Q 166 1, 198 7 Q 230 0, 262 6 Q 294 1, 326 7 Q 344 4, 352 16 Q 359 38, 353 68 Q 360 102, 354 136 Q 359 172, 353 208 Q 360 244, 354 280 Q 359 316, 353 352 Q 359 386, 352 418 Q 348 434, 330 434 Q 302 439, 272 433 Q 240 440, 208 434 Q 176 439, 144 433 Q 112 440, 80 434 Q 50 439, 24 433 Q 8 432, 6 414 Q 0 382, 7 348 Q 1 312, 6 276 Q 0 240, 7 204 Q 1 168, 6 132 Q 0 96, 7 60 Q 1 32, 8 16 Q 12 7, 24 6 Z";
    const innerHole = "M 30 26 Q 22 52, 29 82 Q 21 118, 28 154 Q 20 192, 29 228 Q 22 266, 28 304 Q 21 342, 29 378 Q 24 402, 34 412 Q 62 418, 94 411 Q 128 419, 162 412 Q 198 418, 232 411 Q 266 419, 298 412 Q 320 417, 331 408 Q 339 380, 332 346 Q 340 310, 333 272 Q 341 234, 332 196 Q 339 158, 333 120 Q 340 82, 332 48 Q 337 30, 326 25 Q 296 19, 264 26 Q 230 18, 196 25 Q 160 19, 126 26 Q 92 18, 60 25 Q 40 20, 30 26 Z";
    svg.innerHTML = `
      <defs>
        <linearGradient id="dnDigMoundRing" x1="12%" y1="0%" x2="88%" y2="100%">
          <stop offset="0%" stop-color="#b8692c" />
          <stop offset="48%" stop-color="#984f1c" />
          <stop offset="100%" stop-color="#7c3e14" />
        </linearGradient>
      </defs>
      <!-- 內緣柔和落影 -->
      <path d="${innerHole}" fill="none" stroke="#5a2b0c" stroke-width="5.5" stroke-linejoin="round" opacity="0.34" />
      <!-- 連續不斷角、內外皆不規則的圍欄土堆（無石頭） -->
      <path d="${outerRing} ${innerHole}" fill="url(#dnDigMoundRing)" fill-rule="evenodd" stroke="#5c2d0e" stroke-width="2.2" stroke-linejoin="round" />
      <!-- 連續土脊受光線 -->
      <path d="M 28 14 Q 68 9, 112 15 Q 162 9, 214 15 Q 266 9, 322 15 Q 342 18, 344 42 Q 348 118, 344 198 Q 348 286, 343 386 Q 341 420, 316 423 Q 254 428, 184 423 Q 112 428, 38 422 Q 16 419, 15 384 Q 11 294, 15 204 Q 11 114, 16 38 Q 17 17, 28 14 Z"
        fill="none" stroke="#cf8446" stroke-width="2.4" stroke-linecap="round" opacity="0.52" />
    `;
    return svg;
  }

  function resetDigSoil(rerollSpecies = false) {
    dnDigState.hasDig = false;
    dnDigState.signShown = false;
    if (dnDigState.signTimer) {
      clearTimeout(dnDigState.signTimer);
      dnDigState.signTimer = 0;
    }
    hideDigLiving(true);
    if (dnDigState.signEl) {
      dnDigState.signEl.remove();
      dnDigState.signEl = null;
    }
    if (dnDigState.depth) dnDigState.depth.fill(0);
    if (dnDigState.pitArea) {
      dnDigState.pitArea.querySelectorAll(".dn-dig-crumb, .dn-dig-sign, .dn-dig-living").forEach((el) => el.remove());
    }
    if (rerollSpecies || dnDigState.speciesIdx < 0) {
      dnDigState.speciesIdx = pickRandomDigSpecies(dnDigState.speciesIdx);
      dnDigState.fossilMaskKey = "";
      dnDigState.fossilMask = null;
      dnDigState.fossilTotalCells = 0;
      rebuildFossilMask();
    }
    renderDigCanvas();
  }

  function createDigResetButton() {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dn-dig-reset-btn";
    btn.title = "重新填土";
    btn.setAttribute("aria-label", "重新填土");
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M17.6 18.2 A8.4 8.4 0 1 1 19.1 7.6" />
        <polyline points="19.8 3.2 19.2 7.8 14.6 7.3" />
      </svg>`;
    return btn;
  }

  function clearDigDustLayer() {
    if (dnDigState.refillTimer) {
      clearTimeout(dnDigState.refillTimer);
      dnDigState.refillTimer = 0;
    }
    if (dnDigState.dustTimer) {
      clearTimeout(dnDigState.dustTimer);
      dnDigState.dustTimer = 0;
    }
    if (dnDigState.pitArea) {
      dnDigState.pitArea.querySelectorAll(".dn-dig-dust-layer").forEach((el) => el.remove());
    }
  }

  function playDigResetWithDust() {
    const pitArea = dnDigState.pitArea;
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!pitArea || reduced) {
      resetDigSoil(true);
      return;
    }

    clearDigDustLayer();
    if (dnDigState.signEl) {
      dnDigState.signEl.classList.add("is-vanishing");
    }
    if (dnDigState.livingEl) {
      dnDigState.livingEl.classList.add("is-vanishing");
    }

    const layer = document.createElement("div");
    layer.className = "dn-dig-dust-layer";
    layer.setAttribute("aria-hidden", "true");

    const haze = document.createElement("div");
    haze.className = "dn-dust-haze";
    layer.appendChild(haze);

    // 6 個土塵聚落：每處由「濃核心」與「淡外圍」疊加出濃淡層次
    const clusters = [
      { cx: 22, cy: 20, density: 1.0 },
      { cx: 74, cy: 24, density: 0.92 },
      { cx: 46, cy: 46, density: 1.0 },
      { cx: 24, cy: 68, density: 0.88 },
      { cx: 76, cy: 66, density: 0.96 },
      { cx: 50, cy: 84, density: 0.9 }
    ];

    const densePalettes = [
      ["rgba(136, 76, 30, 0.94)", "rgba(176, 110, 52, 0.56)"],
      ["rgba(154, 88, 36, 0.92)", "rgba(192, 126, 66, 0.52)"],
      ["rgba(122, 66, 24, 0.9)", "rgba(166, 102, 46, 0.5)"]
    ];
    const lightPalettes = [
      ["rgba(208, 146, 84, 0.62)", "rgba(228, 178, 120, 0.28)"],
      ["rgba(224, 170, 110, 0.54)", "rgba(242, 200, 148, 0.22)"],
      ["rgba(192, 128, 68, 0.58)", "rgba(218, 162, 102, 0.24)"]
    ];

    const frag = document.createDocumentFragment();
    clusters.forEach((cl, cIdx) => {
      // 濃核心（2 團）
      for (let i = 0; i < 2; i++) {
        const puff = document.createElement("span");
        puff.className = "dn-dig-dust-puff";
        const px = cl.cx + (Math.random() - 0.5) * 14;
        const py = cl.cy + (Math.random() - 0.5) * 12;
        const sz = 118 + Math.random() * 68;
        const pal = densePalettes[(cIdx + i) % densePalettes.length];
        const delay = Math.round(Math.random() * 90);
        const dur = (2000 - delay) / 1000;
        puff.style.left = `${px.toFixed(1)}%`;
        puff.style.top = `${py.toFixed(1)}%`;
        puff.style.setProperty("--dust-sz", `${Math.round(sz)}px`);
        puff.style.setProperty("--dust-c1", pal[0]);
        puff.style.setProperty("--dust-c2", pal[1]);
        puff.style.setProperty("--dust-op", (0.86 * cl.density + Math.random() * 0.1).toFixed(2));
        puff.style.setProperty("--dx", `${((Math.random() - 0.5) * 44).toFixed(1)}px`);
        puff.style.setProperty("--dy", `${(-18 - Math.random() * 34).toFixed(1)}px`);
        puff.style.setProperty("--dust-delay", `${delay}ms`);
        puff.style.setProperty("--dust-dur", `${dur.toFixed(2)}s`);
        frag.appendChild(puff);
      }
      // 淡外圍（3 團）
      for (let i = 0; i < 3; i++) {
        const puff = document.createElement("span");
        puff.className = "dn-dig-dust-puff";
        const px = cl.cx + (Math.random() - 0.5) * 32;
        const py = cl.cy + (Math.random() - 0.5) * 26;
        const sz = 92 + Math.random() * 76;
        const pal = lightPalettes[(cIdx + i) % lightPalettes.length];
        const delay = Math.round(40 + Math.random() * 140);
        const dur = (2000 - delay) / 1000;
        puff.style.left = `${px.toFixed(1)}%`;
        puff.style.top = `${py.toFixed(1)}%`;
        puff.style.setProperty("--dust-sz", `${Math.round(sz)}px`);
        puff.style.setProperty("--dust-c1", pal[0]);
        puff.style.setProperty("--dust-c2", pal[1]);
        puff.style.setProperty("--dust-op", (0.48 + Math.random() * 0.24).toFixed(2));
        puff.style.setProperty("--dx", `${((Math.random() - 0.5) * 62).toFixed(1)}px`);
        puff.style.setProperty("--dy", `${(-24 - Math.random() * 42).toFixed(1)}px`);
        puff.style.setProperty("--dust-delay", `${delay}ms`);
        puff.style.setProperty("--dust-dur", `${dur.toFixed(2)}s`);
        frag.appendChild(puff);
      }
    });

    layer.appendChild(frag);
    pitArea.appendChild(layer);

    // 土塵最濃覆蓋挖掘區時（約 580ms）在底層恢復填滿土並重抽恐龍，待土塵飄散即現出新土
    dnDigState.refillTimer = setTimeout(() => {
      dnDigState.refillTimer = 0;
      resetDigSoil(true);
    }, 580);

    // 2 秒飄散完畢後移除特效層
    dnDigState.dustTimer = setTimeout(() => {
      dnDigState.dustTimer = 0;
      layer.remove();
    }, 2050);
  }

  function ensureDigOffscreenCanvases() {
    if (!dnDigState.terrainCanvas) {
      dnDigState.terrainCanvas = document.createElement("canvas");
      dnDigState.terrainCtx = dnDigState.terrainCanvas.getContext("2d");
      dnDigState.shadowCanvas = document.createElement("canvas");
      dnDigState.shadowCtx = dnDigState.shadowCanvas.getContext("2d");
      dnDigState.maskCanvas = document.createElement("canvas");
      dnDigState.maskCtx = dnDigState.maskCanvas.getContext("2d");
      dnDigState.compCanvas = document.createElement("canvas");
      dnDigState.compCtx = dnDigState.compCanvas.getContext("2d");
      dnDigState.fossilHitCanvas = document.createElement("canvas");
      dnDigState.fossilHitCtx = dnDigState.fossilHitCanvas.getContext("2d");
    }
  }

  function renderDigCanvas() {
    const {
      canvas, ctx, terrainCanvas, terrainCtx, shadowCanvas, shadowCtx,
      maskCanvas, maskCtx, compCanvas, compCtx, gw, gh, depth,
      speciesImgs, speciesIdx
    } = dnDigState;
    if (!canvas || !ctx || !depth || gw < 1 || gh < 1) return;

    const cw = canvas.width;
    const ch = canvas.height;
    ctx.clearRect(0, 0, cw, ch);

    const terrainImg = terrainCtx.createImageData(gw, gh);
    const shadowImg = shadowCtx.createImageData(gw, gh);
    const maskImg = maskCtx.createImageData(gw, gh);
    const tData = terrainImg.data;
    const sData = shadowImg.data;
    const mData = maskImg.data;

    let hasAnyDig = false;
    let hasDepth3 = false;

    for (let y = 0; y < gh; y++) {
      const rowOff = y * gw;
      for (let x = 0; x < gw; x++) {
        const idx = rowOff + x;
        const d = depth[idx];
        if (d === 0) continue;

        hasAnyDig = true;
        const p = idx * 4;
        const grain = (((x * 374761393 + y * 668265263) ^ (x * y)) & 15) - 8;

        if (d === 1) {
          tData[p] = 158 + grain;
          tData[p + 1] = 90 + Math.round(grain * 0.6);
          tData[p + 2] = 38 + Math.round(grain * 0.4);
          tData[p + 3] = 255;
        } else if (d === 2) {
          tData[p] = 122 + grain;
          tData[p + 1] = 65 + Math.round(grain * 0.6);
          tData[p + 2] = 23 + Math.round(grain * 0.4);
          tData[p + 3] = 255;
        } else {
          hasDepth3 = true;
          tData[p] = 144 + Math.round(grain * 0.7);
          tData[p + 1] = 92 + Math.round(grain * 0.5);
          tData[p + 2] = 22 + Math.round(grain * 0.3);
          tData[p + 3] = 255;
          mData[p + 3] = 255;
        }

        const dUp1 = y > 0 ? depth[idx - gw] : 0;
        const dUp2 = y > 1 ? depth[idx - gw * 2] : 0;
        const dLeft1 = x > 0 ? depth[idx - 1] : 0;
        const dDiag = (x > 0 && y > 0) ? depth[idx - gw - 1] : 0;

        if (d > dUp1 || d > dLeft1 || d > dDiag) {
          sData[p] = d === 3 ? 34 : (d === 2 ? 44 : 58);
          sData[p + 1] = d === 3 ? 14 : (d === 2 ? 19 : 26);
          sData[p + 2] = d === 3 ? 3 : (d === 2 ? 5 : 7);
          sData[p + 3] = d === 3 ? 218 : (d === 2 ? 202 : 182);
        } else if (d > dUp2) {
          sData[p] = 52;
          sData[p + 1] = 23;
          sData[p + 2] = 6;
          sData[p + 3] = 88;
        } else {
          const dDown1 = y < gh - 1 ? depth[idx + gw] : 0;
          const dRight1 = x < gw - 1 ? depth[idx + 1] : 0;
          if (d > dDown1 || d > dRight1) {
            sData[p] = d === 3 ? 196 : (d === 2 ? 186 : 218);
            sData[p + 1] = d === 3 ? 142 : (d === 2 ? 122 : 152);
            sData[p + 2] = d === 3 ? 68 : (d === 2 ? 66 : 92);
            sData[p + 3] = d === 3 ? 62 : (d === 2 ? 72 : 86);
          }
        }
      }
    }

    if (!hasAnyDig) return;

    terrainCtx.putImageData(terrainImg, 0, 0);
    shadowCtx.putImageData(shadowImg, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(terrainCanvas, 0, 0, cw, ch);

    if (hasDepth3) {
      const img = speciesIdx >= 0 ? speciesImgs[speciesIdx] : null;
      if (img) {
        maskCtx.putImageData(maskImg, 0, 0);
        compCtx.clearRect(0, 0, cw, ch);
        compCtx.globalCompositeOperation = "source-over";
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = getDigFossilDrawRect(cw, ch, 22 * dpr);
        compCtx.drawImage(img, 0, 0, 640, 840, Math.round(rect.x), Math.round(rect.y), Math.round(rect.w), Math.round(rect.h));
        compCtx.globalCompositeOperation = "destination-in";
        compCtx.imageSmoothingEnabled = true;
        compCtx.drawImage(maskCanvas, 0, 0, cw, ch);
        compCtx.globalCompositeOperation = "source-over";
        ctx.drawImage(compCanvas, 0, 0);
      }
    }

    ctx.drawImage(shadowCanvas, 0, 0, cw, ch);
  }

  function resizeDigCanvas(preserveDepth) {
    const pitArea = dnDigState.pitArea;
    const canvas = dnDigState.canvas;
    if (!pitArea || !canvas) return;

    const w = Math.round(pitArea.clientWidth);
    const h = Math.round(pitArea.clientHeight);
    if (w < 40 || h < 40) return;

    const gw = Math.max(1, Math.ceil(w / DN_DIG_CELL));
    const gh = Math.max(1, Math.ceil(h / DN_DIG_CELL));
    if (dnDigState.cssW === w && dnDigState.cssH === h && dnDigState.depth) return;

    ensureDigOffscreenCanvases();
    const nextDepth = new Uint8Array(gw * gh);
    if (preserveDepth && dnDigState.depth && dnDigState.gw > 0 && dnDigState.gh > 0) {
      const copyW = Math.min(gw, dnDigState.gw);
      const copyH = Math.min(gh, dnDigState.gh);
      for (let y = 0; y < copyH; y++) {
        nextDepth.set(dnDigState.depth.subarray(y * dnDigState.gw, y * dnDigState.gw + copyW), y * gw);
      }
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    dnDigState.terrainCanvas.width = gw;
    dnDigState.terrainCanvas.height = gh;
    dnDigState.shadowCanvas.width = gw;
    dnDigState.shadowCanvas.height = gh;
    dnDigState.maskCanvas.width = gw;
    dnDigState.maskCanvas.height = gh;
    dnDigState.compCanvas.width = canvas.width;
    dnDigState.compCanvas.height = canvas.height;
    dnDigState.fossilHitCanvas.width = gw;
    dnDigState.fossilHitCanvas.height = gh;

    dnDigState.cssW = w;
    dnDigState.cssH = h;
    dnDigState.gw = gw;
    dnDigState.gh = gh;
    dnDigState.depth = nextDepth;
    dnDigState.fossilMaskKey = "";
    rebuildFossilMask();
    renderDigCanvas();
  }

  function spawnDigCrumbs(x, y, maxDepthHit) {
    const pitArea = dnDigState.pitArea;
    if (!pitArea) return;
    const colors = maxDepthHit >= 3
      ? ["#c3954c", "#8f5b15", "#7c4318", "#d2a559"]
      : (maxDepthHit === 2 ? ["#7c4318", "#9e5a26", "#633312"] : ["#b36a30", "#9e5a26", "#c07639"]);
    const count = 7;
    for (let i = 0; i < count; i++) {
      const crumb = document.createElement("span");
      crumb.className = "dn-dig-crumb";
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.55;
      const dist = 16 + Math.random() * 26;
      crumb.style.left = `${x}px`;
      crumb.style.top = `${y}px`;
      crumb.style.setProperty("--dx", `${(Math.cos(ang) * dist).toFixed(1)}px`);
      crumb.style.setProperty("--dy", `${(Math.sin(ang) * dist - 14).toFixed(1)}px`);
      crumb.style.setProperty("--rot", `${Math.round((Math.random() - 0.5) * 240)}deg`);
      crumb.style.setProperty("--crumb-sz", `${(5 + Math.random() * 5).toFixed(1)}px`);
      crumb.style.setProperty("--crumb-bg", colors[i % colors.length]);
      pitArea.appendChild(crumb);
      setTimeout(() => crumb.remove(), 460);
    }
  }

  function carveIrregularHole(cssX, cssY) {
    if (!dnDigState.depth) resizeDigCanvas(false);
    const { depth, gw, gh } = dnDigState;
    if (!depth || gw < 1 || gh < 1) return;

    const cx = cssX / DN_DIG_CELL;
    const cy = cssY / DN_DIG_CELL;
    const rGrid = (34 + Math.random() * 10) / DN_DIG_CELL;
    const a1 = 0.08 + Math.random() * 0.08;
    const a2 = 0.06 + Math.random() * 0.07;
    const a3 = 0.03 + Math.random() * 0.05;
    const p1 = Math.random() * Math.PI * 2;
    const p2 = Math.random() * Math.PI * 2;
    const p3 = Math.random() * Math.PI * 2;
    const maxR = rGrid * (1 + a1 + a2 + a3) + 1;
    const maxRSq = maxR * maxR;

    const minX = Math.max(0, Math.floor(cx - maxR));
    const maxX = Math.min(gw - 1, Math.ceil(cx + maxR));
    const minY = Math.max(0, Math.floor(cy - maxR));
    const maxY = Math.min(gh - 1, Math.ceil(cy + maxR));

    let maxHit = 1;
    for (let y = minY; y <= maxY; y++) {
      const dy = y - cy;
      const rowOff = y * gw;
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        const distSq = dx * dx + dy * dy;
        if (distSq > maxRSq) continue;
        const ang = Math.atan2(dy, dx);
        const lim = rGrid * (
          1 +
          a1 * Math.sin(2 * ang + p1) +
          a2 * Math.cos(3 * ang + p2) +
          a3 * Math.sin(5 * ang + p3)
        );
        if (distSq <= lim * lim) {
          const idx = rowOff + x;
          if (depth[idx] < 3) depth[idx] += 1;
          if (depth[idx] > maxHit) maxHit = depth[idx];
        }
      }
    }

    dnDigState.hasDig = true;
    renderDigCanvas();
    spawnDigCrumbs(cssX, cssY, maxHit);
    checkDigSignReveal();
  }

  function syncDigZone(isTodayWall) {
    const tabTasks = document.getElementById("tab-tasks");
    if (!tabTasks) return;

    let zone = dnDigState.zone;
    if (!zone || !zone.isConnected) {
      zone = tabTasks.querySelector(".dn-dig-zone");
      if (!zone) {
        zone = document.createElement("div");
        zone.className = "dn-dig-zone";
        const pitArea = document.createElement("div");
        pitArea.className = "dn-dig-pit-area";
        pitArea.setAttribute("aria-label", "點擊土堆圍欄內挖掘恐龍化石");
        const canvas = document.createElement("canvas");
        canvas.className = "dn-dig-canvas";
        pitArea.appendChild(canvas);
        zone.appendChild(pitArea);
        zone.appendChild(createDigMoundSVG());
        zone.appendChild(createDigResetButton());
        const anchor = tabTasks.querySelector(".task-add-btn") || document.getElementById("task-wall-list");
        if (anchor && anchor.parentElement) {
          anchor.insertAdjacentElement("afterend", zone);
        } else {
          tabTasks.appendChild(zone);
        }
      }
      dnDigState.zone = zone;
      dnDigState.pitArea = zone.querySelector(".dn-dig-pit-area");
      dnDigState.canvas = zone.querySelector(".dn-dig-canvas");
      dnDigState.ctx = dnDigState.canvas ? dnDigState.canvas.getContext("2d") : null;
      let resetBtn = zone.querySelector(".dn-dig-reset-btn");
      if (!resetBtn) {
        resetBtn = createDigResetButton();
        zone.appendChild(resetBtn);
      }
      dnDigState.resetBtn = resetBtn;
      if (!resetBtn.dataset.dnResetBound) {
        resetBtn.dataset.dnResetBound = "1";
        resetBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (document.documentElement.dataset.theme !== "dino-world") return;
          if (document.body.classList.contains("midnight-lock")) return;
          playDigResetWithDust();
          resetBtn.classList.remove("is-spinning");
          void resetBtn.offsetWidth;
          resetBtn.classList.add("is-spinning");
        });
      }
      if (!zone.dataset.dnSwipeBlockBound) {
        zone.dataset.dnSwipeBlockBound = "1";
        const stopSwipeBubble = (e) => e.stopPropagation();
        zone.addEventListener("touchstart", stopSwipeBubble, { passive: true });
        zone.addEventListener("touchmove", stopSwipeBubble, { passive: true });
        zone.addEventListener("touchend", stopSwipeBubble, { passive: true });
        zone.addEventListener("touchcancel", stopSwipeBubble, { passive: true });
      }
      if (dnDigState.pitArea && !dnDigState.pitArea.dataset.dnDigBound) {
        dnDigState.pitArea.dataset.dnDigBound = "1";
        dnDigState.pitArea.addEventListener("click", (e) => {
          if (document.documentElement.dataset.theme !== "dino-world") return;
          if (document.body.classList.contains("midnight-lock")) return;
          const rect = dnDigState.pitArea.getBoundingClientRect();
          if (rect.width < 40 || rect.height < 40) return;
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          if (x < 0 || y < 0 || x > rect.width || y > rect.height) return;
          carveIrregularHole(x, y);
        });
      }
    }

    if (!isTodayWall) {
      zone.classList.add("dn-dig-hidden");
      return;
    }
    zone.classList.remove("dn-dig-hidden");

    if (!tabTasks.classList.contains("hidden")) {
      const targetHStr = `${computeDigZoneHeight()}px`;
      if (zone.style.height !== targetHStr) {
        zone.style.height = targetHStr;
      }
    }

    if (dnDigState.speciesIdx < 0) {
      dnDigState.speciesIdx = pickRandomDigSpecies(-1);
      dnDigState.fossilMaskKey = "";
    }

    ensureDigSpeciesImages();
    resizeDigCanvas(true);
  }

  /* 取得單根骨頭的固定長度：以最小任務泡泡的高度為基準 */
  function getReferenceBoneLength(frameBox) {
    let minH = Infinity;
    const candidates = [
      ...(frameBox ? frameBox.querySelectorAll(".task-item") : []),
      ...document.querySelectorAll("#task-wall-list > .task-item")
    ];
    candidates.forEach((el) => {
      const h = el.offsetHeight;
      if (h >= 50 && h < minH) minH = h;
    });
    if (!Number.isFinite(minH)) return 88;
    return Math.round(Math.max(68, Math.min(116, minH)));
  }

  /* 計算一條邊上需要幾根固定長度骨頭，讓相鄰骨節微幅交疊、不拉伸骨頭 */
  function computeFixedBonePlacements(railLen, boneLen) {
    const L = Math.max(1, railLen);
    if (L <= boneLen * 1.12) {
      return [(L - boneLen) / 2];
    }
    const maxStep = boneLen * 0.88;
    const count = Math.max(2, Math.ceil((L - boneLen) / maxStep) + 1);
    const step = (L - boneLen) / (count - 1);
    const positions = [];
    for (let i = 0; i < count; i++) {
      positions.push(i * step);
    }
    return positions;
  }

  /* 計算每根骨頭從該邊中點往兩端展開的延遲時間（0.10s 起跑，四邊同步於 0.40s 抵達角落） */
  function computeCenterOutDelay(index, total) {
    const mid = (total - 1) / 2;
    const minDist = total % 2 === 0 ? 0.5 : 0;
    const span = mid - minDist;
    if (span <= 0) return "0.100s";
    const ratio = (Math.abs(index - mid) - minDist) / span;
    return `${(0.10 + ratio * 0.30).toFixed(3)}s`;
  }

  /* 單根橫向恐龍骨頭（固定長度 boneLen、雙倍寬度 t = 32px） */
  function getHorizontalBoneMarkup(x, w, t, tiltDeg, delayStr, gradId) {
    const cx = x + w / 2;
    const cy = t / 2;
    const shaftTop = t * 0.28;
    const shaftBot = t * 0.72;
    const knobOutTop = t * 0.08;
    const knobOutBot = t * 0.92;
    const knobW = Math.min(14, w * 0.16);
    return `
      <g class="dn-bone-piece" style="--bone-delay:${delayStr};" transform="rotate(${tiltDeg} ${cx.toFixed(1)} ${cy.toFixed(1)})">
        <path
          d="M ${(x + knobW).toFixed(1)} ${shaftTop.toFixed(1)}
             C ${(x + knobW * 0.28).toFixed(1)} ${knobOutTop.toFixed(1)}, ${(x - 2).toFixed(1)} ${(t * 0.24).toFixed(1)}, ${(x + 3.2).toFixed(1)} ${cy.toFixed(1)}
             C ${(x - 2).toFixed(1)} ${(t * 0.76).toFixed(1)}, ${(x + knobW * 0.28).toFixed(1)} ${knobOutBot.toFixed(1)}, ${(x + knobW).toFixed(1)} ${shaftBot.toFixed(1)}
             L ${(x + w - knobW).toFixed(1)} ${shaftBot.toFixed(1)}
             C ${(x + w - knobW * 0.28).toFixed(1)} ${knobOutBot.toFixed(1)}, ${(x + w + 2).toFixed(1)} ${(t * 0.76).toFixed(1)}, ${(x + w - 3.2).toFixed(1)} ${cy.toFixed(1)}
             C ${(x + w + 2).toFixed(1)} ${(t * 0.24).toFixed(1)}, ${(x + w - knobW * 0.28).toFixed(1)} ${knobOutTop.toFixed(1)}, ${(x + w - knobW).toFixed(1)} ${shaftTop.toFixed(1)} Z"
          fill="url(#${gradId})" stroke="#582c0e" stroke-width="2.4" stroke-linejoin="round" />
        <path
          d="M ${(x + knobW + 4).toFixed(1)} ${(t * 0.39).toFixed(1)} L ${(x + w - knobW - 4).toFixed(1)} ${(t * 0.39).toFixed(1)}"
          fill="none" stroke="#fffdf5" stroke-width="2.2" stroke-linecap="round" opacity="0.82" />
        <path
          d="M ${(x + w * 0.43).toFixed(1)} ${(shaftBot - 0.5).toFixed(1)} L ${(x + w * 0.47).toFixed(1)} ${(t * 0.54).toFixed(1)}"
          fill="none" stroke="#8c5a2b" stroke-width="1.4" stroke-linecap="round" opacity="0.65" />
      </g>`;
  }

  /* 單根直向恐龍骨頭（固定長度 boneLen、雙倍寬度 t = 32px） */
  function getVerticalBoneMarkup(y, h, t, tiltDeg, delayStr, gradId) {
    const cx = t / 2;
    const cy = y + h / 2;
    const shaftLeft = t * 0.28;
    const shaftRight = t * 0.72;
    const knobOutLeft = t * 0.08;
    const knobOutRight = t * 0.92;
    const knobH = Math.min(14, h * 0.16);
    return `
      <g class="dn-bone-piece" style="--bone-delay:${delayStr};" transform="rotate(${tiltDeg} ${cx.toFixed(1)} ${cy.toFixed(1)})">
        <path
          d="M ${shaftLeft.toFixed(1)} ${(y + knobH).toFixed(1)}
             C ${knobOutLeft.toFixed(1)} ${(y + knobH * 0.28).toFixed(1)}, ${(t * 0.24).toFixed(1)} ${(y - 2).toFixed(1)}, ${cx.toFixed(1)} ${(y + 3.2).toFixed(1)}
             C ${(t * 0.76).toFixed(1)} ${(y - 2).toFixed(1)}, ${knobOutRight.toFixed(1)} ${(y + knobH * 0.28).toFixed(1)}, ${shaftRight.toFixed(1)} ${(y + knobH).toFixed(1)}
             L ${shaftRight.toFixed(1)} ${(y + h - knobH).toFixed(1)}
             C ${knobOutRight.toFixed(1)} ${(y + h - knobH * 0.28).toFixed(1)}, ${(t * 0.76).toFixed(1)} ${(y + h + 2).toFixed(1)}, ${cx.toFixed(1)} ${(y + h - 3.2).toFixed(1)}
             C ${(t * 0.24).toFixed(1)} ${(y + h + 2).toFixed(1)}, ${knobOutLeft.toFixed(1)} ${(y + h - knobH * 0.28).toFixed(1)}, ${shaftLeft.toFixed(1)} ${(y + h - knobH).toFixed(1)} Z"
          fill="url(#${gradId})" stroke="#582c0e" stroke-width="2.4" stroke-linejoin="round" />
        <path
          d="M ${(t * 0.39).toFixed(1)} ${(y + knobH + 4).toFixed(1)} L ${(t * 0.39).toFixed(1)} ${(y + h - knobH - 4).toFixed(1)}"
          fill="none" stroke="#fffdf5" stroke-width="2.2" stroke-linecap="round" opacity="0.82" />
        <path
          d="M ${(shaftRight - 0.5).toFixed(1)} ${(y + h * 0.57).toFixed(1)} L ${(t * 0.54).toFixed(1)} ${(y + h * 0.53).toFixed(1)}"
          fill="none" stroke="#8c5a2b" stroke-width="1.4" stroke-linecap="round" opacity="0.65" />
      </g>`;
  }

  function buildHorizontalRailInner(railLen, boneLen, gradId, isBottom) {
    const positions = computeFixedBonePlacements(railLen, boneLen);
    const total = positions.length;
    const stop0 = isBottom ? "#fff5df" : "#fff8e8";
    const stop1 = isBottom ? "#ebd5a7" : "#f1dfb9";
    const stop2 = isBottom ? "#cca66b" : "#d5b37b";
    let pieces = "";
    positions.forEach((pos, i) => {
      const delayStr = computeCenterOutDelay(i, total);
      const tilt = (i % 2 === 0 ? -1.4 : 1.3);
      pieces += getHorizontalBoneMarkup(pos, boneLen, DN_BONE_THICKNESS, tilt, delayStr, gradId);
    });
    return `
      <defs>
        <linearGradient id="${gradId}" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${stop0}" />
          <stop offset="56%" stop-color="${stop1}" />
          <stop offset="100%" stop-color="${stop2}" />
        </linearGradient>
      </defs>
      ${pieces}`;
  }

  function buildVerticalRailInner(railLen, boneLen, gradId, isRight) {
    const positions = computeFixedBonePlacements(railLen, boneLen);
    const total = positions.length;
    const stop0 = isRight ? "#fff5df" : "#fff8e8";
    const stop1 = isRight ? "#ebd5a7" : "#f1dfb9";
    const stop2 = isRight ? "#cca66b" : "#d5b37b";
    let pieces = "";
    positions.forEach((pos, i) => {
      const delayStr = computeCenterOutDelay(i, total);
      const tilt = (i % 2 === 0 ? 1.2 : -1.3);
      pieces += getVerticalBoneMarkup(pos, boneLen, DN_BONE_THICKNESS, tilt, delayStr, gradId);
    });
    return `
      <defs>
        <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="${stop0}" />
          <stop offset="58%" stop-color="${stop1}" />
          <stop offset="100%" stop-color="${stop2}" />
        </linearGradient>
      </defs>
      ${pieces}`;
  }

  /* 依每個畫框實際像素尺寸，動態以固定骨頭長度排列四邊骨頭（中點向兩側同步展開） */
  function layoutBoneFrame(frameBox) {
    if (!frameBox) return;
    const topEl = frameBox.querySelector(".wood-rail-top");
    const botEl = frameBox.querySelector(".wood-rail-bottom");
    const leftEl = frameBox.querySelector(".wood-rail-left");
    const rightEl = frameBox.querySelector(".wood-rail-right");
    if (!topEl || !botEl || !leftEl || !rightEl) return;

    const topW = Math.round(topEl.clientWidth);
    const leftH = Math.round(leftEl.clientHeight);
    if (topW < 24 || leftH < 24) return;

    const boneLen = getReferenceBoneLength(frameBox);
    const key = `${topW}x${leftH}x${boneLen}`;
    if (frameBox.dataset.dnBoneLayout === key) return;
    frameBox.dataset.dnBoneLayout = key;

    const seq = ++dnFrameSeq;

    topEl.setAttribute("viewBox", `0 0 ${topW} ${DN_BONE_THICKNESS}`);
    topEl.setAttribute("preserveAspectRatio", "xMidYMid meet");
    topEl.innerHTML = buildHorizontalRailInner(topW, boneLen, `dnb_t_${seq}`, false);

    rightEl.setAttribute("viewBox", `0 0 ${DN_BONE_THICKNESS} ${leftH}`);
    rightEl.setAttribute("preserveAspectRatio", "xMidYMid meet");
    rightEl.innerHTML = buildVerticalRailInner(leftH, boneLen, `dnb_r_${seq}`, true);

    botEl.setAttribute("viewBox", `0 0 ${topW} ${DN_BONE_THICKNESS}`);
    botEl.setAttribute("preserveAspectRatio", "xMidYMid meet");
    botEl.innerHTML = buildHorizontalRailInner(topW, boneLen, `dnb_b_${seq}`, true);

    leftEl.setAttribute("viewBox", `0 0 ${DN_BONE_THICKNESS} ${leftH}`);
    leftEl.setAttribute("preserveAspectRatio", "xMidYMid meet");
    leftEl.innerHTML = buildVerticalRailInner(leftH, boneLen, `dnb_l_${seq}`, false);
  }

  /* 同步一個容器內的所有任務泡泡（每個容器從 slot 0 開始拼暴龍 → 三角龍 → 翼手龍） */
  function syncContainerFossilPits(container, allowShovel) {
    if (!container) return;
    const items = [...container.querySelectorAll(":scope > .task-item")];
    let dinoSlot = 0;
    items.forEach((item) => {
      if (item.classList.contains("achievement-task")) {
        item.querySelector(":scope > .dn-task-sprout-svg")?.remove();
        item.querySelector(":scope > .dn-task-fossil-pit")?.remove();
        return;
      }
      const existingPit = item.querySelector(":scope > .dn-task-fossil-pit");
      if (!existingPit || existingPit.dataset.slot !== String(dinoSlot)) {
        existingPit?.remove();
        item.insertBefore(createTaskFossilPitSVG(dinoSlot), item.firstChild);
      }
      dinoSlot += 1;

      if (!allowShovel || item.classList.contains("past-task") || document.body.classList.contains("midnight-lock")) {
        item.querySelector(":scope > .dn-task-sprout-svg")?.remove();
        return;
      }
      if (!item.querySelector(":scope > .dn-task-sprout-svg")) {
        item.appendChild(createTaskShovelSVG());
      }
    });
    return dinoSlot;
  }

  function isViewingTodayTaskWall() {
    const readonlyTag = document.querySelector("#display-date .readonly-tag");
    if (readonlyTag && readonlyTag.textContent.includes("歷史唯讀")) return false;
    const nextBtn = document.getElementById("btn-next-day");
    if (nextBtn) return Boolean(nextBtn.disabled);
    return true;
  }

  function syncAllTaskFossilPitsAndFrames() {
    if (document.documentElement.dataset.theme !== "dino-world") return;

    const listEl = document.getElementById("task-wall-list");
    const isTodayWall = isViewingTodayTaskWall();
    const framedContent = listEl ? listEl.querySelector(":scope > .history-frame-box > .history-frame-content") : null;
    const activeTaskContainer = framedContent || listEl;
    if (activeTaskContainer) {
      syncContainerFossilPits(activeTaskContainer, !framedContent && isTodayWall);
    }
    syncDigZone(isTodayWall);

    const historyContainers = new Set();
    document.querySelectorAll(".history-frame-content .task-item").forEach((item) => {
      if (item.parentElement && item.parentElement !== activeTaskContainer) {
        historyContainers.add(item.parentElement);
      }
    });
    historyContainers.forEach((container) => syncContainerFossilPits(container, false));

    document.querySelectorAll(".history-frame-box").forEach((box) => {
      layoutBoneFrame(box);
      if (dnFrameResizeObserver && !box.dataset.dnFrameObserved) {
        box.dataset.dnFrameObserved = "1";
        dnFrameResizeObserver.observe(box);
      }
    });
  }

  function scheduleSyncAll() {
    if (dnSyncRafId) return;
    dnSyncRafId = requestAnimationFrame(() => {
      dnSyncRafId = 0;
      syncAllTaskFossilPitsAndFrames();
    });
  }

  function initDinoRuntime() {
    if (dnRuntimeInitialized) {
      ensureDinoAnimStyle();
      ensureGearSkullIcon();
      syncAllTaskFossilPitsAndFrames();
      return;
    }
    dnRuntimeInitialized = true;
    wasMidnightLocked = document.body.classList.contains("midnight-lock");
    ensureDinoAnimStyle();
    ensureGearSkullIcon();

    if (typeof ResizeObserver === "function") {
      dnFrameResizeObserver = new ResizeObserver((entries) => {
        if (document.documentElement.dataset.theme !== "dino-world") return;
        entries.forEach((entry) => {
          if (entry.target && entry.target.classList?.contains("history-frame-box")) {
            layoutBoneFrame(entry.target);
          }
        });
      });
    }

    syncAllTaskFossilPitsAndFrames();
    window.addEventListener("resize", scheduleSyncAll);

    if (typeof MutationObserver === "function") {
      const domObserver = new MutationObserver((mutations) => {
        if (document.documentElement.dataset.theme !== "dino-world") return;
        const hasRealChange = mutations.some((m) => (
          [...m.addedNodes, ...m.removedNodes].some((n) => !(n.nodeType === 1 && (n.classList?.contains("dn-dig-crumb") || n.classList?.contains("dn-dig-dust-layer") || n.classList?.contains("dn-dig-sign") || n.classList?.contains("dn-dig-living"))))
        ));
        if (hasRealChange) {
          scheduleSyncAll();
        }
      });
      domObserver.observe(document.body, { childList: true, subtree: true });

      const themeObserver = new MutationObserver(() => {
        if (document.documentElement.dataset.theme === "dino-world") {
          ensureDinoAnimStyle();
          ensureGearSkullIcon();
          syncAllTaskFossilPitsAndFrames();
        }
      });
      themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

      const bodyObserver = new MutationObserver(() => {
        const isLocked = document.body.classList.contains("midnight-lock");
        if (isLocked && !wasMidnightLocked) {
          wasMidnightLocked = true;
          triggerMidnightShovelToss();
        } else if (!isLocked && wasMidnightLocked) {
          wasMidnightLocked = false;
          if (document.documentElement.dataset.theme === "dino-world") {
            syncAllTaskFossilPitsAndFrames();
          }
        }
      });
      bodyObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    }
  }

  /* 四角暴龍頭骨造型角框（0° 為橫向往左看，依四角各自角度純旋轉，無鏡像翻轉） */
  function getBoneCornerSVG(posClass, joinTransform, cx, cy, skullDeg, gid, includeFlash = true) {
    return `
      <svg class="wood-corner ${posClass}" viewBox="0 0 54 54" overflow="visible">
        <defs>
          <linearGradient id="${gid}_skull" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fffaf0" />
            <stop offset="56%" stop-color="#f1dfb9" />
            <stop offset="100%" stop-color="#d2af75" />
          </linearGradient>
          <radialGradient id="${gid}_spark" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="1" />
            <stop offset="45%" stop-color="#fde047" stop-opacity="0.92" />
            <stop offset="80%" stop-color="#f59e0b" stop-opacity="0.34" />
            <stop offset="100%" stop-color="#f59e0b" stop-opacity="0" />
          </radialGradient>
        </defs>
        <!-- 兩側銜接骨端 -->
        <g${joinTransform ? ` transform="${joinTransform}"` : ""}>
          <g class="dn-skull-corner">
            <path d="M 16 12 L 38 12 L 38 24 L 16 24 Z" fill="url(#${gid}_skull)" stroke="#582c0e" stroke-width="2.2" stroke-linejoin="round" />
            <path d="M 12 16 L 24 16 L 24 38 L 12 38 Z" fill="url(#${gid}_skull)" stroke="#582c0e" stroke-width="2.2" stroke-linejoin="round" />
          </g>
        </g>
        <!-- 暴龍頭骨（0° = 橫向往左看，依 skullDeg 旋轉） -->
        <g transform="translate(${cx}, ${cy}) rotate(${skullDeg})">
          <g class="dn-skull-corner">
            <path d="M -15 6 L 7 5 C 12 5, 15 2, 16 -2 L 12 10 C 9 14, 1 15, -8 13 L -14 10 Z"
              fill="url(#${gid}_skull)" stroke="#582c0e" stroke-width="2.2" stroke-linejoin="round" />
            <path d="M -12 2 L -9.8 7 L -7.6 2 M -6.5 2 L -4.2 7.2 L -2 2 M -1 2 L 1.2 6.8 L 3.4 2"
              fill="#fffdf5" stroke="#582c0e" stroke-width="1.4" stroke-linejoin="round" />
            <path d="M -18 -4 C -17 -13, -6 -18, 8 -16 C 15 -15, 20 -10, 19 -3 C 18 2, 13 4, 6 4 L -14 3 C -17.5 2.5, -18.5 -0.5, -18 -4 Z"
              fill="url(#${gid}_skull)" stroke="#582c0e" stroke-width="2.3" stroke-linejoin="round" />
            <path d="M -10 -12 Q -1 -14.5, 9 -12.5" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity="0.82" />
            <path d="M 4 -15.5 L 2.5 -11" fill="none" stroke="#8c5a2b" stroke-width="1.2" stroke-linecap="round" opacity="0.7" />
            <ellipse cx="7.5" cy="-6.8" rx="5.2" ry="4.5" fill="#5b2e10" stroke="#3b1e08" stroke-width="1.4" />
            <ellipse cx="-3.5" cy="-5.8" rx="3.4" ry="2.6" fill="#6b3814" stroke="#3b1e08" stroke-width="1.2" />
            <circle cx="-11.8" cy="-4.2" r="2" fill="#6b3814" />
          </g>
        </g>
        ${includeFlash ? `
        <!-- 角落相交時的閃光特效 -->
        <g transform="translate(${cx}, ${cy})">
          <g class="dn-corner-flash">
            <circle cx="0" cy="0" r="22" fill="url(#${gid}_spark)" />
            <path d="M 0 -23 L 3.8 -5.2 L 23 0 L 3.8 5.2 L 0 23 L -3.8 5.2 L -23 0 L -3.8 -5.2 Z" fill="#ffffff" />
            <path d="M -12 -12 L -4 -4 M 12 -12 L 4 -4 M -12 12 L -4 4 M 12 12 L 4 4" stroke="#fef08a" stroke-width="2.2" stroke-linecap="round" />
          </g>
        </g>` : ""}
      </svg>`;
  }

  /* 恐龍骨頭畫框（初始結構，插入 DOM 後會依實際尺寸與最小泡泡高度精準排列定長骨頭） */
  function getDinoFrameHTML() {
    ensureDinoAnimStyle();
    const seq = ++dnFrameSeq;
    const boneLen = getReferenceBoneLength(null);
    return `
      <div class="history-glass-layer" aria-hidden="true"></div>
      <div class="history-wood-frame" aria-hidden="true">
        <svg class="wood-rail-top" viewBox="0 0 300 ${DN_BONE_THICKNESS}" preserveAspectRatio="xMidYMid meet" overflow="visible">${buildHorizontalRailInner(300, boneLen, `dnb_init_t_${seq}`, false)}</svg>
        <svg class="wood-rail-bottom" viewBox="0 0 300 ${DN_BONE_THICKNESS}" preserveAspectRatio="xMidYMid meet" overflow="visible">${buildHorizontalRailInner(300, boneLen, `dnb_init_b_${seq}`, true)}</svg>
        <svg class="wood-rail-left" viewBox="0 0 ${DN_BONE_THICKNESS} 300" preserveAspectRatio="xMidYMid meet" overflow="visible">${buildVerticalRailInner(300, boneLen, `dnb_init_l_${seq}`, false)}</svg>
        <svg class="wood-rail-right" viewBox="0 0 ${DN_BONE_THICKNESS} 300" preserveAspectRatio="xMidYMid meet" overflow="visible">${buildVerticalRailInner(300, boneLen, `dnb_init_r_${seq}`, true)}</svg>
        ${getBoneCornerSVG("wood-corner-tl", "", 21, 21, 45, `dnf_${seq}_tl`, true)}
        ${getBoneCornerSVG("wood-corner-tr", "translate(54,0) scale(-1,1)", 33, 21, 135, `dnf_${seq}_tr`, true)}
        ${getBoneCornerSVG("wood-corner-br", "translate(54,54) scale(-1,-1)", 33, 33, -135, `dnf_${seq}_br`, true)}
        ${getBoneCornerSVG("wood-corner-bl", "translate(0,54) scale(1,-1)", 21, 33, -45, `dnf_${seq}_bl`, true)}
      </div>`;
  }

  /* 專屬獎章：有稜有角的多面體金黃琥珀塊（放大數字封存在半透明琥珀內部） */
  function getDinoMedalHTML(count) {
    const seq = ++dnMedalSeq;
    const textStr = String(count ?? 0);
    const fontSize = textStr.length >= 3 ? 28 : (textStr.length === 2 ? 36 : 45);
    const clipId = `dnm_${seq}_clip`;
    const amberPoly = "M 55 7 L 72 13 L 85 27 L 93 47 L 89 70 L 76 85 L 56 93 L 36 93 L 18 81 L 9 63 L 9 43 L 19 26 L 36 14 Z";
    return `
      <div class="history-medal-badge" aria-label="當日獲得 ${escapeHTML(textStr)} 章">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <defs>
            <linearGradient id="dnm_${seq}_base" x1="16%" y1="10%" x2="88%" y2="92%">
              <stop offset="0%" stop-color="#ffe95e" />
              <stop offset="34%" stop-color="#f8b600" />
              <stop offset="72%" stop-color="#db8200" />
              <stop offset="100%" stop-color="#9e4e00" />
            </linearGradient>
            <radialGradient id="dnm_${seq}_glaze" cx="38%" cy="32%" r="64%">
              <stop offset="0%" stop-color="#fff9bd" stop-opacity="0.44" />
              <stop offset="48%" stop-color="#ffd52e" stop-opacity="0.2" />
              <stop offset="100%" stop-color="#b86000" stop-opacity="0.16" />
            </radialGradient>
            <clipPath id="${clipId}">
              <path d="${amberPoly}" />
            </clipPath>
          </defs>

          <path d="${amberPoly}" fill="url(#dnm_${seq}_base)" stroke="#9a4e00" stroke-width="3.6" stroke-linejoin="round" />
          <g clip-path="url(#${clipId})">
            <polygon points="9,43 36,14 55,7 72,13 54,36 22,49" fill="#ffeb6e" opacity="0.76" />
            <polygon points="54,36 72,13 85,27 93,47 72,56 54,44" fill="#f3a400" opacity="0.58" />
            <polygon points="9,43 22,49 46,56 32,74 18,81 9,63" fill="#e08d00" opacity="0.56" />
            <polygon points="46,56 72,56 89,70 76,85 56,93 36,93 32,74" fill="#b85d00" opacity="0.68" />
            <polygon points="72,56 93,47 89,70 76,85" fill="#994700" opacity="0.72" />

            <g transform="rotate(-7 50 53)">
              <text x="52.2" y="55.8" text-anchor="middle" dominant-baseline="central"
                fill="#692c00" opacity="0.34"
                font-size="${fontSize}" font-weight="900"
                font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">${escapeHTML(textStr)}</text>
              <text x="50" y="53" text-anchor="middle" dominant-baseline="central"
                fill="#592200" stroke="#ffe47a" stroke-width="1.3" paint-order="stroke" opacity="0.92"
                font-size="${fontSize}" font-weight="900"
                font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">${escapeHTML(textStr)}</text>
            </g>

            <rect x="6" y="4" width="90" height="92" fill="url(#dnm_${seq}_glaze)" />
            <polygon points="18,36 37,19 59,13 48,30 25,41" fill="#fff8b5" opacity="0.46" />
            <polygon points="28,66 56,50 72,44 58,64 38,73" fill="#fff4a3" opacity="0.36" />
            <ellipse cx="26" cy="36" rx="7.2" ry="4.4" transform="rotate(-34 26 36)" fill="#fffce0" opacity="0.62" />
            <circle cx="31" cy="65" r="2.1" fill="#fff7b2" opacity="0.64" />
            <circle cx="66" cy="34" r="1.7" fill="#fff7b2" opacity="0.6" />
          </g>

          <path d="${amberPoly}" fill="none" stroke="#9a4e00" stroke-width="3.4" stroke-linejoin="round" />
          <path d="M 47 16 L 49.4 24.4 L 57.6 26.8 L 49.4 29.2 L 47 37.6 L 44.6 29.2 L 36.4 26.8 L 44.6 24.4 Z" fill="#ffffff" opacity="0.96" />
          <path d="M 73 48 L 75.3 56.8 L 84 59 L 75.3 61.2 L 73 70 L 70.7 61.2 L 62 59 L 70.7 56.8 Z" fill="#ffffff" opacity="0.96" />
        </svg>
      </div>`;
  }

  /* 零章獎章：未拋光的多面體灰霧原石（0 封存在內部） */
  function getDinoZeroMedalHTML() {
    const seq = ++dnMedalSeq;
    const clipId = `dnz_${seq}_clip`;
    const amberPoly = "M 55 7 L 72 13 L 85 27 L 93 47 L 89 70 L 76 85 L 56 93 L 36 93 L 18 81 L 9 63 L 9 43 L 19 26 L 36 14 Z";
    return `
      <div class="history-medal-badge history-medal-zero" aria-label="當日獲得 0 章">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <defs>
            <linearGradient id="dnz_${seq}_base" x1="16%" y1="10%" x2="88%" y2="92%">
              <stop offset="0%" stop-color="#d8cab6" />
              <stop offset="50%" stop-color="#b09c82" />
              <stop offset="100%" stop-color="#7a664e" />
            </linearGradient>
            <clipPath id="${clipId}">
              <path d="${amberPoly}" />
            </clipPath>
          </defs>
          <path d="${amberPoly}" fill="url(#dnz_${seq}_base)" stroke="#5c4b37" stroke-width="3.6" stroke-linejoin="round" />
          <g clip-path="url(#${clipId})">
            <polygon points="9,43 36,14 55,7 72,13 54,36 22,49" fill="#e8dcc8" opacity="0.54" />
            <polygon points="46,56 72,56 89,70 76,85 56,93 36,93 32,74" fill="#6b5842" opacity="0.56" />
            <text x="50" y="53" text-anchor="middle" dominant-baseline="central" transform="rotate(-7 50 53)"
              fill="#4a3c2c" stroke="#efe6d8" stroke-width="1.3" paint-order="stroke" opacity="0.86"
              font-size="44" font-weight="900"
              font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">0</text>
            <polygon points="18,36 37,19 59,13 48,30 25,41" fill="#f5efe6" opacity="0.34" />
          </g>
          <path d="${amberPoly}" fill="none" stroke="#5c4b37" stroke-width="3.4" stroke-linejoin="round" />
        </svg>
      </div>`;
  }

  function getDinoCornerFlashSVG(idx = 0) {
    const colors = [
      { mid: "#fde047", outer: "#d97706", star: "#ffffff" },
      { mid: "#fef08a", outer: "#f59e0b", star: "#fffbeb" },
      { mid: "#fed7aa", outer: "#c2410c", star: "#ffffff" },
      { mid: "#fde68a", outer: "#b45309", star: "#fffdf5" }
    ];
    const c = colors[idx % colors.length];
    const gid = `dnFlash_${idx}_${++dnFlashSeq}`;
    return `
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <defs>
          <radialGradient id="${gid}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="1" />
            <stop offset="44%" stop-color="${c.mid}" stop-opacity="0.92" />
            <stop offset="78%" stop-color="${c.outer}" stop-opacity="0.34" />
            <stop offset="100%" stop-color="${c.outer}" stop-opacity="0" />
          </radialGradient>
        </defs>
        <circle cx="30" cy="30" r="24" fill="url(#${gid})" />
        <path d="M30 4 L34 24 L56 30 L34 36 L30 56 L26 36 L4 30 L26 24 Z" fill="${c.star}" />
        <circle cx="44" cy="15" r="2.4" fill="#fde047" />
        <circle cx="15" cy="44" r="2.6" fill="#fef08a" />
      </svg>`;
  }

  async function drawDinoExportBackground(ctx, width, height, helpers) {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, "#c97f42");
    bgGrad.addColorStop(0.48, "#c07639");
    bgGrad.addColorStop(1, "#b3692d");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    const stoneTileSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320"><g><ellipse cx="42" cy="38" rx="9" ry="5.8" transform="rotate(-18 42 38)" fill="#ad8662" stroke="#683a16" stroke-width="1.5"/><ellipse cx="40" cy="36.5" rx="4.2" ry="2.1" transform="rotate(-18 40 36.5)" fill="#c8a482" opacity="0.65"/><circle cx="66" cy="52" r="2.6" fill="#8c5222" opacity="0.6"/><ellipse cx="88" cy="28" rx="5.2" ry="3.4" transform="rotate(14 88 28)" fill="#a27a57" stroke="#683a16" stroke-width="1.2"/><ellipse cx="236" cy="46" rx="7.2" ry="4.6" transform="rotate(16 236 46)" fill="#b28c68" stroke="#683a16" stroke-width="1.4"/><circle cx="216" cy="62" r="2.2" fill="#7c451b" opacity="0.58"/><ellipse cx="286" cy="78" rx="5.8" ry="3.8" transform="rotate(-12 286 78)" fill="#9f7754" stroke="#683a16" stroke-width="1.2"/><ellipse cx="148" cy="128" rx="6.4" ry="4.1" transform="rotate(-8 148 128)" fill="#ab8460" stroke="#683a16" stroke-width="1.3"/><circle cx="126" cy="144" r="2.4" fill="#854d1f" opacity="0.55"/><circle cx="178" cy="112" r="2.1" fill="#7c451b" opacity="0.55"/><ellipse cx="46" cy="186" rx="5.4" ry="3.5" transform="rotate(22 46 186)" fill="#a57e5a" stroke="#683a16" stroke-width="1.2"/><ellipse cx="262" cy="192" rx="8.4" ry="5.2" transform="rotate(-16 262 192)" fill="#ad8662" stroke="#683a16" stroke-width="1.4"/><ellipse cx="260" cy="190.5" rx="3.8" ry="1.9" transform="rotate(-16 260 190.5)" fill="#c8a482" opacity="0.6"/><ellipse cx="96" cy="268" rx="7.8" ry="4.8" transform="rotate(12 96 268)" fill="#b08965" stroke="#683a16" stroke-width="1.4"/><circle cx="122" cy="282" r="2.8" fill="#854d1f" opacity="0.58"/><ellipse cx="198" cy="256" rx="5.5" ry="3.4" transform="rotate(-20 198 256)" fill="#9f7754" stroke="#683a16" stroke-width="1.2"/><ellipse cx="292" cy="286" rx="6.6" ry="4.2" transform="rotate(18 292 286)" fill="#a8815d" stroke="#683a16" stroke-width="1.3"/><circle cx="28" cy="292" r="2.5" fill="#7c451b" opacity="0.56"/><circle cx="164" cy="298" r="2.2" fill="#8c5222" opacity="0.56"/></g></svg>`;
    const tileUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(stoneTileSvg)}`;
    const tileImg = await helpers.loadImage(tileUrl);
    if (tileImg) {
      const pattern = ctx.createPattern(tileImg, "repeat");
      if (pattern) {
        ctx.save();
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
    }
  }

  function drawDinoGlassSheen(ctx, x, y, w, h, helpers) {
    ctx.save();
    helpers.drawRoundRect(ctx, x, y, w, h, 14);
    ctx.clip();

    const tintGrad = ctx.createLinearGradient(x, y, x + w * 0.72, y + h);
    tintGrad.addColorStop(0, "rgba(255, 250, 235, 0.16)");
    tintGrad.addColorStop(0.5, "rgba(192, 118, 57, 0.04)");
    tintGrad.addColorStop(1, "rgba(251, 191, 36, 0.12)");
    ctx.fillStyle = tintGrad;
    ctx.fillRect(x, y, w, h);

    helpers.drawRoundRect(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 13.5);
    ctx.strokeStyle = "rgba(255, 245, 222, 0.42)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  async function drawDinoExportFrame(ctx, rect, helpers) {
    drawDinoGlassSheen(ctx, rect.x + 11, rect.y + 11, rect.width - 22, rect.height - 22, helpers);

    const railW = Math.max(40, Math.round(rect.width - 24));
    const railH = Math.max(40, Math.round(rect.height - 24));
    const boneLen = getReferenceBoneLength(null);
    const seq = ++dnFrameSeq;

    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <svg class="wood-rail-top" viewBox="0 0 ${railW} ${DN_BONE_THICKNESS}" overflow="visible">${buildHorizontalRailInner(railW, boneLen, `dnb_exp_t_${seq}`, false)}</svg>
      <svg class="wood-rail-bottom" viewBox="0 0 ${railW} ${DN_BONE_THICKNESS}" overflow="visible">${buildHorizontalRailInner(railW, boneLen, `dnb_exp_b_${seq}`, true)}</svg>
      <svg class="wood-rail-left" viewBox="0 0 ${DN_BONE_THICKNESS} ${railH}" overflow="visible">${buildVerticalRailInner(railH, boneLen, `dnb_exp_l_${seq}`, false)}</svg>
      <svg class="wood-rail-right" viewBox="0 0 ${DN_BONE_THICKNESS} ${railH}" overflow="visible">${buildVerticalRailInner(railH, boneLen, `dnb_exp_r_${seq}`, true)}</svg>
      ${getBoneCornerSVG("wood-corner-tl", "", 21, 21, 45, `dnf_exp_${seq}_tl`, false)}
      ${getBoneCornerSVG("wood-corner-tr", "translate(54,0) scale(-1,1)", 33, 21, 135, `dnf_exp_${seq}_tr`, false)}
      ${getBoneCornerSVG("wood-corner-bl", "translate(0,54) scale(1,-1)", 21, 33, -45, `dnf_exp_${seq}_bl`, false)}
      ${getBoneCornerSVG("wood-corner-br", "translate(54,54) scale(-1,-1)", 33, 33, -135, `dnf_exp_${seq}_br`, false)}

    `;

    const parts = [
      { sel: ".wood-rail-top", x: rect.x + 12, y: rect.y - 8, w: railW, h: DN_BONE_THICKNESS, bx: 6, by: 6 },
      { sel: ".wood-rail-bottom", x: rect.x + 12, y: rect.y + rect.height - DN_BONE_THICKNESS + 8, w: railW, h: DN_BONE_THICKNESS, bx: 6, by: 6 },
      { sel: ".wood-rail-left", x: rect.x - 8, y: rect.y + 12, w: DN_BONE_THICKNESS, h: railH, bx: 6, by: 6 },
      { sel: ".wood-rail-right", x: rect.x + rect.width - DN_BONE_THICKNESS + 8, y: rect.y + 12, w: DN_BONE_THICKNESS, h: railH, bx: 6, by: 6 },
      { sel: ".wood-corner-tl", x: rect.x - 13, y: rect.y - 13, w: 52, h: 52, bx: 10, by: 10 },
      { sel: ".wood-corner-tr", x: rect.x + rect.width - 39, y: rect.y - 13, w: 52, h: 52, bx: 10, by: 10 },
      { sel: ".wood-corner-bl", x: rect.x - 13, y: rect.y + rect.height - 39, w: 52, h: 52, bx: 10, by: 10 },
      { sel: ".wood-corner-br", x: rect.x + rect.width - 39, y: rect.y + rect.height - 39, w: 52, h: 52, bx: 10, by: 10 }
    ];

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

    const scale = helpers.scale || 2;
    const imgs = await Promise.all(prepared.map((p) => (
      helpers.svgElementToImage(p.el, p.dw * scale, p.dh * scale, scale)
    )));

    prepared.forEach((p, idx) => {
      const img = imgs[idx];
      if (img) ctx.drawImage(img, p.dx, p.dy, p.dw, p.dh);
    });
  }

  window.registerBabyStampTheme("dino-world", {
    getFrameHTML: getDinoFrameHTML,
    getMedalHTML: getDinoMedalHTML,
    getZeroMedalHTML: getDinoZeroMedalHTML,
    getCornerFlashSVG: getDinoCornerFlashSVG,
    drawExportBackground: drawDinoExportBackground,
    drawExportFrame: drawDinoExportFrame
  });

  initDinoRuntime();
})();
