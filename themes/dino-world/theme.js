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
  const dnDigState = {
    zone: null,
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
    cssW: 0,
    cssH: 0,
    gw: 0,
    gh: 0,
    depth: null,
    slot: -1,
    fossilImg: null,
    fossilSlot: -1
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
        width: 100%;
        height: 100%;
        display: block;
      }
      .dn-pit-fg { z-index: 2; }

      /* === 任務牆下方空白區域：可點擊越挖越深的互動考古區 === */
      .dn-dig-zone {
        display: none;
        position: relative;
        width: 100%;
        min-height: 220px;
        margin-top: 8px;
        overflow: hidden;
        cursor: pointer;
        user-select: none;
        -webkit-user-select: none;
        -webkit-tap-highlight-color: transparent;
        touch-action: pan-y;
      }
      html[data-theme="dino-world"] #tab-tasks .dn-dig-zone {
        display: block;
      }
      body.midnight-lock .dn-dig-zone {
        pointer-events: none;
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
        .dn-dig-crumb {
          display: none;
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

  /* 三款完整直向大恐龍骨骼（320×420 原始畫布，上中下各 140 高，連續 3 個泡泡拼成一隻完整恐龍） */
  function getFullDinoSkeletonSVG(species, boneGradId) {
    if (species === 0) {
      return `
        <g fill="url(#${boneGradId})" stroke="#6b4214" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">
          <path d="M 164 20 C 190 18, 224 46, 232 92 C 236 116, 224 134, 202 136 C 184 138, 174 124, 172 104 L 154 44 C 150 30, 154 21, 164 20 Z" />
          <path d="M 136 46 L 166 114 C 172 128, 184 134, 198 134 L 168 136 C 154 134, 142 118, 134 94 L 128 54 Z" />
          <path d="M 154 46 L 145 51 L 157 55 M 158 58 L 149 63 L 161 67 M 162 70 L 153 75 L 165 79 M 166 82 L 157 87 L 169 91 M 170 94 L 162 98 L 172 102" fill="#c3954c" />
          <ellipse cx="204" cy="100" rx="14" ry="17" transform="rotate(-12 204 100)" fill="#8e5a16" stroke="#6b4214" stroke-width="1.7" />
          <ellipse cx="192" cy="64" rx="9" ry="12" transform="rotate(-18 192 64)" fill="#8e5a16" stroke="#6b4214" stroke-width="1.6" />
          <ellipse cx="176" cy="36" rx="5" ry="7" transform="rotate(-24 176 36)" fill="#8e5a16" stroke="#6b4214" stroke-width="1.4" />
          <rect x="196" y="136" width="14" height="12" rx="4" transform="rotate(14 203 142)" />
          <rect x="192" y="151" width="15" height="13" rx="4" transform="rotate(10 199 157)" />
          <rect x="188" y="167" width="16" height="13" rx="4" transform="rotate(6 196 173)" />
          <rect x="185" y="183" width="16" height="14" rx="4" transform="rotate(2 193 190)" />
          <rect x="184" y="200" width="16" height="14" rx="4" />
          <rect x="183" y="217" width="16" height="14" rx="4" transform="rotate(-2 191 224)" />
          <rect x="182" y="234" width="16" height="14" rx="4" transform="rotate(-6 190 241)" />
          <rect x="179" y="251" width="16" height="14" rx="4" transform="rotate(-10 187 258)" />
          <path d="M 188 168 C 166 164, 146 166, 132 174 L 136 181 C 148 174, 167 172, 187 176 Z" />
          <path d="M 185 184 C 160 180, 138 184, 122 194 L 126 202 C 141 193, 161 189, 184 193 Z" />
          <path d="M 184 201 C 158 198, 136 203, 120 214 L 125 222 C 140 212, 160 207, 184 210 Z" />
          <path d="M 183 218 C 158 216, 138 221, 124 232 L 129 239 C 142 230, 160 225, 183 227 Z" />
          <path d="M 182 235 C 160 234, 143 239, 132 248 L 137 255 C 147 247, 162 243, 181 244 Z" />
          <path d="M 182 172 L 146 166 L 144 174 L 180 180 Z" />
          <path d="M 146 168 L 124 156 L 120 163 L 143 175 Z" />
          <path d="M 122 158 L 106 146 L 118 162 Z M 120 162 L 102 158 L 119 166 Z" />
          <path d="M 164 268 C 176 266, 192 274, 190 288 C 188 302, 170 308, 156 300 C 146 294, 146 272, 164 268 Z" />
          <ellipse cx="170" cy="288" rx="6" ry="8" fill="#8e5a16" stroke="#6b4214" stroke-width="1.5" />
          <path d="M 156 276 L 122 214 L 112 220 L 146 282 Z" />
          <path d="M 122 216 L 94 246 L 102 254 L 130 224 Z" />
          <path d="M 96 244 L 84 206 L 92 204 L 104 242 Z" />
          <path d="M 86 206 L 76 184 L 90 202 Z M 90 205 L 88 180 L 95 204 Z M 94 206 L 102 186 L 99 208 Z" />
          <rect x="150" y="298" width="15" height="13" rx="4" transform="rotate(24 157 304)" />
          <rect x="140" y="312" width="14" height="12" rx="4" transform="rotate(20 147 318)" />
          <rect x="132" y="326" width="13" height="11" rx="3" transform="rotate(14 138 331)" />
          <rect x="126" y="340" width="13" height="10" rx="3" transform="rotate(8 132 345)" />
          <rect x="123" y="353" width="12" height="9" rx="3" transform="rotate(2 129 357)" />
          <rect x="122" y="366" width="11" height="8" rx="3" transform="rotate(-6 127 370)" />
          <rect x="124" y="378" width="10" height="7" rx="3" transform="rotate(-12 129 381)" />
          <path d="M 128 388 L 136 408 L 135 388 Z" />
        </g>`;
    }
    if (species === 1) {
      return `
        <g fill="url(#${boneGradId})" stroke="#6b4214" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">
          <path d="M 142 54 C 174 42, 224 62, 232 104 C 238 134, 212 152, 184 148 L 146 130 C 128 118, 120 92, 128 70 Z" />
          <path d="M 186 58 L 222 22 L 198 66 Z" />
          <path d="M 200 72 L 234 46 L 208 82 Z" />
          <path d="M 146 60 L 140 38 L 158 56 Z" />
          <path d="M 226 94 L 242 92 L 232 108 Z M 230 112 L 246 118 L 228 126 Z M 220 132 L 234 144 L 212 144 Z M 202 144 L 210 158 L 192 150 Z" />
          <ellipse cx="174" cy="96" rx="11" ry="13" fill="#8e5a16" stroke="#6b4214" stroke-width="1.7" />
          <ellipse cx="152" cy="76" rx="7" ry="9" fill="#8e5a16" stroke="#6b4214" stroke-width="1.5" />
          <path d="M 134 134 L 106 112 L 100 120 L 128 142 Z" />
          <path d="M 102 114 L 88 106 L 96 122 Z" />
          <rect x="184" y="154" width="16" height="13" rx="4" transform="rotate(-6 192 160)" />
          <rect x="188" y="170" width="16" height="14" rx="4" transform="rotate(-2 196 177)" />
          <rect x="190" y="187" width="16" height="14" rx="4" />
          <rect x="190" y="204" width="16" height="14" rx="4" transform="rotate(2 198 211)" />
          <rect x="188" y="221" width="16" height="14" rx="4" transform="rotate(5 196 228)" />
          <rect x="185" y="238" width="16" height="14" rx="4" transform="rotate(8 193 245)" />
          <path d="M 186 172 C 162 168, 140 174, 126 184 L 130 192 C 144 182, 163 177, 187 180 Z" />
          <path d="M 188 189 C 162 186, 138 192, 122 204 L 127 212 C 142 201, 163 195, 189 198 Z" />
          <path d="M 189 206 C 162 204, 140 210, 126 222 L 131 230 C 144 219, 164 213, 189 215 Z" />
          <path d="M 187 223 C 164 222, 144 228, 132 240 L 137 247 C 148 237, 166 231, 187 232 Z" />
          <path d="M 164 166 L 134 184 L 126 174 L 156 156 Z" />
          <path d="M 132 182 L 94 166 L 88 176 L 126 192 Z" />
          <path d="M 92 162 L 80 158 L 84 180 L 96 178 Z" />
          <path d="M 176 254 C 192 254, 204 268, 198 286 C 194 298, 178 302, 166 292 L 160 272 Z" />
          <path d="M 168 274 L 134 260 L 128 270 L 162 284 Z" />
          <path d="M 132 262 L 102 276 L 108 286 L 138 272 Z" />
          <path d="M 100 264 L 88 260 L 92 288 L 106 286 Z" />
          <rect x="164" y="298" width="15" height="12" rx="4" transform="rotate(18 171 304)" />
          <rect x="155" y="313" width="14" height="11" rx="4" transform="rotate(16 162 318)" />
          <rect x="148" y="327" width="13" height="10" rx="3" transform="rotate(12 154 332)" />
          <rect x="143" y="341" width="12" height="9" rx="3" transform="rotate(8 149 345)" />
          <rect x="140" y="354" width="11" height="8" rx="3" transform="rotate(2 145 358)" />
          <rect x="139" y="366" width="10" height="7" rx="3" transform="rotate(-4 144 369)" />
          <path d="M 142 376 L 146 402 L 148 376 Z" />
        </g>`;
    }
    return `
      <g fill="url(#${boneGradId})" stroke="#6b4214" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">
        <path d="M 166 18 L 222 106 L 244 166 L 198 118 L 182 96 L 166 18 Z" />
        <path d="M 148 40 L 182 100 L 170 106 L 140 46 Z" />
        <ellipse cx="204" cy="108" rx="11" ry="13" fill="#8e5a16" stroke="#6b4214" stroke-width="1.7" />
        <ellipse cx="188" cy="76" rx="6" ry="11" transform="rotate(-24 188 76)" fill="#8e5a16" stroke="#6b4214" stroke-width="1.5" />
        <path d="M 156 166 L 122 132 L 114 140 L 148 174 Z" />
        <path d="M 118 134 L 106 42 L 116 42 L 128 134 Z" />
        <path d="M 108 44 L 146 116 L 138 122 L 102 48 Z" />
        <path d="M 144 118 L 162 162 L 154 166 L 136 122 Z" />
        <circle cx="122" cy="136" r="6" />
        <circle cx="142" cy="120" r="5.5" />
        <rect x="184" y="124" width="11" height="12" rx="3" transform="rotate(24 189 130)" />
        <rect x="176" y="139" width="12" height="12" rx="3" transform="rotate(22 182 145)" />
        <rect x="168" y="155" width="13" height="12" rx="3" transform="rotate(14 174 161)" />
        <rect x="164" y="172" width="14" height="13" rx="4" transform="rotate(4 171 178)" />
        <rect x="164" y="190" width="14" height="13" rx="4" />
        <rect x="166" y="208" width="14" height="13" rx="4" transform="rotate(-6 173 214)" />
        <path d="M 164 176 C 146 174, 134 182, 130 194 L 137 196 C 141 187, 150 182, 164 183 Z" />
        <path d="M 164 192 C 146 191, 134 199, 130 212 L 137 214 C 141 204, 150 198, 165 199 Z" />
        <path d="M 166 208 C 150 208, 138 216, 135 226 L 142 228 C 145 220, 154 215, 167 215 Z" />
        <path d="M 148 214 L 116 208 L 114 215 L 146 221 Z" />
        <path d="M 114 210 L 96 202 M 114 212 L 94 214 M 115 214 L 100 224" stroke="#c3954c" stroke-width="2.8" />
        <path d="M 152 246 L 118 282 L 124 288 L 158 252 Z" />
        <path d="M 120 284 L 98 284 M 120 286 L 100 296 M 122 288 L 108 306" stroke="#c3954c" stroke-width="2.8" />
        <path d="M 176 228 L 216 268 L 208 276 L 168 236 Z" />
        <path d="M 212 272 L 198 346 L 188 344 L 202 270 Z" />
        <path d="M 194 346 L 150 404 L 144 398 L 186 340 Z" />
        <path d="M 208 272 L 160 282 L 158 272 L 206 262 Z" />
        <path d="M 158 276 L 156 346 L 166 346 L 168 276 Z" />
        <path d="M 160 344 L 194 344 L 194 352 L 160 352 Z" />
        <path d="M 160 348 L 148 402 L 156 402 L 168 348 Z" />
        <circle cx="210" cy="272" r="7" />
        <circle cx="162" cy="276" r="6" />
        <circle cx="192" cy="346" r="6.5" />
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
        <svg class="dn-pit-fossil-svg" viewBox="0 ${sliceY} 320 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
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
  /* === 任務牆下方空白區：3 層深度圖考古挖掘（重疊會越挖越深並即時改寫坑緣） === */
  function loadDigFossilImage(slot) {
    const species = Math.floor(slot / 3) % 3;
    const part = slot % 3;
    const sliceY = part * 140;
    const boneGradId = `dnDigBone_${slot}`;
    const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${sliceY} 320 140" width="640" height="280"><defs><linearGradient id="${boneGradId}" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#d2a559"/><stop offset="55%" stop-color="#ba8940"/><stop offset="100%" stop-color="#9e6e2c"/></linearGradient></defs>${getFullDinoSkeletonSVG(species, boneGradId)}</svg>`;
    const img = new Image();
    img.onload = () => {
      if (dnDigState.slot === slot) {
        dnDigState.fossilImg = img;
        dnDigState.fossilSlot = slot;
        renderDigCanvas();
      }
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;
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
    }
  }

  function renderDigCanvas() {
    const {
      canvas, ctx, terrainCanvas, terrainCtx, shadowCanvas, shadowCtx,
      maskCanvas, maskCtx, compCanvas, compCtx, gw, gh, depth,
      fossilImg, fossilSlot, slot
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

    if (hasDepth3 && fossilImg && fossilSlot === slot) {
      maskCtx.putImageData(maskImg, 0, 0);
      compCtx.clearRect(0, 0, cw, ch);
      compCtx.globalCompositeOperation = "source-over";
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const drawW = cw;
      const drawH = Math.round(cw * (140 / 320));
      const drawY = Math.max(0, Math.min(Math.round((ch - drawH) * 0.42), Math.round(64 * dpr)));
      compCtx.drawImage(fossilImg, 0, drawY, drawW, drawH);
      compCtx.globalCompositeOperation = "destination-in";
      compCtx.imageSmoothingEnabled = true;
      compCtx.drawImage(maskCanvas, 0, 0, cw, ch);
      compCtx.globalCompositeOperation = "source-over";
      ctx.drawImage(compCanvas, 0, 0);
    }

    ctx.drawImage(shadowCanvas, 0, 0, cw, ch);
  }

  function resizeDigCanvas(preserveDepth) {
    const zone = dnDigState.zone;
    const canvas = dnDigState.canvas;
    if (!zone || !canvas) return;

    const w = Math.round(zone.clientWidth);
    const h = Math.round(zone.clientHeight);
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

    dnDigState.cssW = w;
    dnDigState.cssH = h;
    dnDigState.gw = gw;
    dnDigState.gh = gh;
    dnDigState.depth = nextDepth;
    renderDigCanvas();
  }

  function spawnDigCrumbs(x, y, maxDepthHit) {
    const zone = dnDigState.zone;
    if (!zone) return;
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
      zone.appendChild(crumb);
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

    renderDigCanvas();
    spawnDigCrumbs(cssX, cssY, maxHit);
  }

  function syncDigZone(nextSlot) {
    const tabTasks = document.getElementById("tab-tasks");
    if (!tabTasks) return;

    let zone = dnDigState.zone;
    if (!zone || !zone.isConnected) {
      zone = tabTasks.querySelector(".dn-dig-zone");
      if (!zone) {
        zone = document.createElement("div");
        zone.className = "dn-dig-zone";
        zone.setAttribute("aria-label", "點擊空白土層挖掘恐龍化石");
        const canvas = document.createElement("canvas");
        canvas.className = "dn-dig-canvas";
        zone.appendChild(canvas);
        const anchor = tabTasks.querySelector(".task-add-btn") || document.getElementById("task-wall-list");
        if (anchor && anchor.parentElement) {
          anchor.insertAdjacentElement("afterend", zone);
        } else {
          tabTasks.appendChild(zone);
        }
      }
      dnDigState.zone = zone;
      dnDigState.canvas = zone.querySelector(".dn-dig-canvas");
      dnDigState.ctx = dnDigState.canvas ? dnDigState.canvas.getContext("2d") : null;
      if (!zone.dataset.dnDigBound) {
        zone.dataset.dnDigBound = "1";
        zone.addEventListener("click", (e) => {
          if (document.documentElement.dataset.theme !== "dino-world") return;
          if (document.body.classList.contains("midnight-lock")) return;
          const rect = zone.getBoundingClientRect();
          if (rect.width < 40 || rect.height < 40) return;
          carveIrregularHole(e.clientX - rect.left, e.clientY - rect.top);
        });
      }
    }

    if (!tabTasks.classList.contains("hidden")) {
      const top = zone.getBoundingClientRect().top;
      if (top > 0) {
        const targetH = Math.max(220, Math.floor(window.innerHeight - top - 16));
        const targetHStr = `${targetH}px`;
        if (zone.style.height !== targetHStr) {
          zone.style.height = targetHStr;
        }
      }
    }

    if (dnDigState.slot !== nextSlot) {
      dnDigState.slot = nextSlot;
      dnDigState.fossilImg = null;
      dnDigState.fossilSlot = -1;
      if (dnDigState.depth) dnDigState.depth.fill(0);
      loadDigFossilImage(nextSlot);
      resizeDigCanvas(false);
      renderDigCanvas();
    } else {
      resizeDigCanvas(true);
    }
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

  function syncAllTaskFossilPitsAndFrames() {
    if (document.documentElement.dataset.theme !== "dino-world") return;

    const listEl = document.getElementById("task-wall-list");
    const nextSlot = listEl ? syncContainerFossilPits(listEl, true) : 0;
    syncDigZone(nextSlot);

    const historyContainers = new Set();
    document.querySelectorAll(".history-frame-content .task-item").forEach((item) => {
      if (item.parentElement && item.parentElement !== listEl) {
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
      const domObserver = new MutationObserver(() => {
        if (document.documentElement.dataset.theme === "dino-world") {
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
