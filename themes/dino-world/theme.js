/* === 主題外掛：恐龍世界・考古挖掘版 (dino-world) 恐龍骨頭畫框、透光琥珀獎章、化石坑拼圖與跨日拋鏟裱框動畫 === */
(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  let dnFrameSeq = 0;
  let dnMedalSeq = 0;
  let dnFlashSeq = 0;
  let dnFossilSeq = 0;
  let dnRuntimeInitialized = false;
  let dnSyncRafId = 0;
  let wasMidnightLocked = false;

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

      /* === 設定按鈕：搖晃破殼的恐龍蛋（眨眼偷看） === */
      .dn-gear-egg-svg {
        display: none;
        width: 100%;
        height: 100%;
        pointer-events: none;
      }
      html[data-theme="dino-world"] #btn-open-settings {
        background: linear-gradient(180deg, #fffdf5 0%, #f5e5c7 100%);
        border-color: #6c3914;
        padding: 3px;
        box-shadow: 0 3px 0 rgba(78, 39, 12, 0.3);
      }
      html[data-theme="dino-world"] #btn-open-settings > svg:not(.dn-gear-egg-svg),
      html[data-theme="dino-world"] .inline-gear-icon > svg:not(.dn-gear-egg-svg) {
        display: none;
      }
      html[data-theme="dino-world"] #btn-open-settings > .dn-gear-egg-svg,
      html[data-theme="dino-world"] .inline-gear-icon > .dn-gear-egg-svg {
        display: block;
      }
      html[data-theme="dino-world"] .dn-egg-wobble {
        transform-box: view-box;
        transform-origin: 50px 84px;
        animation: dnEggWobble 4.8s ease-in-out infinite;
      }
      html[data-theme="dino-world"] .dn-egg-top-cap {
        transform-box: view-box;
        transform-origin: 50px 44px;
        animation: dnEggCapLift 4.8s ease-in-out infinite;
      }
      html[data-theme="dino-world"] .dn-egg-pupils {
        animation: dnEggLook 4.8s ease-in-out infinite;
      }
      @keyframes dnEggWobble {
        0%, 62%, 100% { transform: rotate(0deg); }
        68% { transform: rotate(-7deg); }
        74% { transform: rotate(6deg); }
        80% { transform: rotate(-4deg); }
        86% { transform: rotate(0deg); }
      }
      @keyframes dnEggCapLift {
        0%, 18%, 60%, 100% { transform: translateY(0px) rotate(0deg); }
        26%, 48% { transform: translateY(-4.5px) rotate(-5deg); }
      }
      @keyframes dnEggLook {
        0%, 22%, 58%, 100% { transform: translateX(0px); }
        30%, 37% { transform: translateX(-2.2px); }
        42%, 49% { transform: translateX(2.2px); }
      }

      /* === 當日任務卡左上角：加大一倍、往左下移的考古小鏟子 === */
      .dn-task-sprout-svg {
        display: none;
        position: absolute;
        top: -8px;
        left: -14px;
        width: 60px;
        height: 56px;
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
        inset: 12px 16px;
        z-index: 1;
        overflow: hidden;
        -webkit-mask-image: radial-gradient(ellipse 34% 31% at 50% 54%, rgba(0, 0, 0, 0.96) 0%, rgba(0, 0, 0, 0.95) calc(100% - 10px), rgba(0, 0, 0, 0) 100%);
        mask-image: radial-gradient(ellipse 34% 31% at 50% 54%, rgba(0, 0, 0, 0.96) 0%, rgba(0, 0, 0, 0.95) calc(100% - 10px), rgba(0, 0, 0, 0) 100%);
      }
      .dn-pit-fossil-svg {
        width: 100%;
        height: 100%;
        display: block;
      }
      .dn-pit-fg { z-index: 2; }

      /* === 跨日裱框動畫 1：鏟子往左邊螢幕旋轉一圈拋物線丟出 === */
      .dn-shovel-toss-x {
        position: fixed;
        pointer-events: none;
        z-index: 9999;
        will-change: transform;
        animation: dnShovelTossX 0.68s cubic-bezier(0.22, 0.08, 0.72, 0.96) var(--toss-delay, 0ms) forwards;
      }
      .dn-shovel-toss-y {
        width: 100%;
        height: 100%;
        transform-origin: center center;
        will-change: transform, opacity;
        animation: dnShovelTossY 0.68s linear var(--toss-delay, 0ms) forwards;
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
        28% { transform: translate3d(0px, -82px, 0) rotate(-135deg) scale(1.06); opacity: 1; }
        56% { transform: translate3d(0px, -44px, 0) rotate(-255deg) scale(1.02); opacity: 1; }
        82% { transform: translate3d(0px, 68px, 0) rotate(-355deg) scale(0.95); opacity: 0.9; }
        100% { transform: translate3d(0px, 168px, 0) rotate(-420deg) scale(0.86); opacity: 0; }
      }

      /* === 跨日裱框動畫 2：四周恐龍骨頭一根一根冒出來接成畫框 === */
      html[data-theme="dino-world"] .history-frame-box.anim-frame-staging .dn-bone-piece {
        opacity: 0;
        transform-box: fill-box;
        transform-origin: center;
        animation: dnBonePopIn 0.3s cubic-bezier(0.22, 1.32, 0.36, 1) forwards;
        animation-delay: calc(0.36s + var(--bone-order, 0) * 0.065s);
      }
      @keyframes dnBonePopIn {
        0% { opacity: 0; transform: scale(0.18) rotate(-14deg); }
        68% { opacity: 1; transform: scale(1.13) rotate(3deg); }
        100% { opacity: 1; transform: scale(1) rotate(0deg); }
      }

      /* === 跨日裱框動畫 3：最後琥珀獎章落上右上角 === */
      html[data-theme="dino-world"] .history-frame-box.anim-frame-staging .history-medal-badge {
        opacity: 0;
        transform-origin: center center;
        animation: dnAmberDropIn 0.46s cubic-bezier(0.22, 1.28, 0.36, 1) 1.62s forwards;
      }
      @keyframes dnAmberDropIn {
        0% { opacity: 0; transform: translate3d(18px, -42px, 0) scale(1.26) rotate(14deg); }
        66% { opacity: 1; transform: translate3d(0px, 4px, 0) scale(0.94) rotate(-3deg); }
        100% { opacity: 1; transform: translate3d(0px, 0px, 0) scale(1) rotate(0deg); }
      }

      @media (prefers-reduced-motion: reduce) {
        .dn-egg-wobble,
        .dn-egg-top-cap,
        .dn-egg-pupils,
        .dn-shovel-toss-x,
        .dn-shovel-toss-y,
        html[data-theme="dino-world"] .history-frame-box.anim-frame-staging .dn-bone-piece,
        html[data-theme="dino-world"] .history-frame-box.anim-frame-staging .history-medal-badge {
          animation: none;
          opacity: 1;
        }
      }
    `;
  }

  /* 設定按鈕專屬：快孵出來的搖晃恐龍蛋（裂縫露出好奇大眼睛） */
  function ensureGearEggIcon() {
    const btn = document.getElementById("btn-open-settings");
    if (!btn || btn.querySelector(".dn-gear-egg-svg")) return;
    btn.insertAdjacentHTML("beforeend", `
      <svg class="dn-gear-egg-svg" viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <radialGradient id="dnEggGrad" cx="35%" cy="30%" r="72%">
            <stop offset="0%" stop-color="#ffffff" />
            <stop offset="55%" stop-color="#fef9c3" />
            <stop offset="100%" stop-color="#fde68a" />
          </radialGradient>
        </defs>
        <path d="M 18 82 Q 34 74, 50 84 Q 66 74, 82 82 Q 66 93, 50 92 Q 34 93, 18 82 Z"
          fill="#22c55e" stroke="#14532d" stroke-width="3.2" stroke-linejoin="round" />
        <g class="dn-egg-wobble">
          <ellipse cx="50" cy="48" rx="23" ry="13" fill="#14532d" />
          <g class="dn-egg-pupils">
            <circle cx="40" cy="48" r="5.2" fill="#ffffff" />
            <circle cx="40.8" cy="48" r="2.6" fill="#0f172a" />
            <circle cx="42" cy="46.8" r="1" fill="#ffffff" />
            <circle cx="60" cy="48" r="5.2" fill="#ffffff" />
            <circle cx="60.8" cy="48" r="2.6" fill="#0f172a" />
            <circle cx="62" cy="46.8" r="1" fill="#ffffff" />
          </g>
          <path d="M 22 50 L 32 57 L 43 49 L 52 58 L 63 49 L 78 52 C 78 74, 67 86, 50 86 C 33 86, 22 74, 22 50 Z"
            fill="url(#dnEggGrad)" stroke="#14532d" stroke-width="4" stroke-linejoin="round" />
          <circle cx="34" cy="70" r="5.5" fill="#4ade80" opacity="0.85" />
          <circle cx="64" cy="68" r="6.2" fill="#84cc16" opacity="0.82" />
          <circle cx="51" cy="77" r="3.6" fill="#22c55e" opacity="0.75" />
          <g class="dn-egg-top-cap">
            <path d="M 23 44 C 25 22, 37 12, 50 12 C 63 12, 75 22, 77 44 L 64 39 L 53 46 L 43 38 L 32 45 Z"
              fill="url(#dnEggGrad)" stroke="#14532d" stroke-width="4" stroke-linejoin="round" />
            <circle cx="42" cy="24" r="4.6" fill="#4ade80" opacity="0.82" />
            <circle cx="61" cy="28" r="3.8" fill="#a3e635" opacity="0.82" />
          </g>
        </g>
      </svg>
    `);
  }

  /* 任務卡片左上角邊緣的考古小鏟子（加大一倍、斜插在化石坑左上土坡） */
  function createTaskShovelSVG() {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "dn-task-sprout-svg");
    svg.setAttribute("viewBox", "0 0 32 30");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = `
      <g transform="translate(16, 15) rotate(-34) translate(-16, -15)">
        <!-- D 型木頭握把與木柄 -->
        <path d="M 12.2 2.4 L 19.8 2.4 C 21 2.4, 21.6 3.2, 21.4 4.4 L 20.4 7.4 C 20 8.3, 19.2 8.7, 18.2 8.7 L 13.8 8.7 C 12.8 8.7, 12 8.3, 11.6 7.4 L 10.6 4.4 C 10.4 3.2, 11 2.4, 12.2 2.4 Z"
          fill="#d97706" stroke="#5c2d0c" stroke-width="1.5" stroke-linejoin="round" />
        <rect x="13.8" y="4.5" width="4.4" height="2.4" rx="1" fill="#c07639" stroke="#5c2d0c" stroke-width="0.9" />
        <rect x="14.3" y="8.2" width="3.4" height="8.2" rx="1.2" fill="#b45309" stroke="#5c2d0c" stroke-width="1.4" />
        <!-- 金屬套環與尖頭鏟面 -->
        <rect x="13.4" y="15.2" width="5.2" height="2.6" rx="1" fill="#94a3b8" stroke="#334155" stroke-width="1.2" />
        <path d="M 10.6 17.6 L 21.4 17.6 L 20.6 22.8 C 20.2 25.4, 18 27.6, 16 28.4 C 14 27.6, 11.8 25.4, 11.4 22.8 Z"
          fill="#cbd5e1" stroke="#334155" stroke-width="1.5" stroke-linejoin="round" />
        <path d="M 13.2 19.2 L 13.8 23.6" stroke="#f8fafc" stroke-width="1.4" stroke-linecap="round" opacity="0.9" />
      </g>
      <!-- 鏟尖插入處的小土堆 -->
      <path d="M 14 26.8 Q 20 22.5, 26.5 26.8 Q 20.5 28.8, 14 26.8 Z"
        fill="#8f5122" stroke="#5b2e10" stroke-width="1.2" stroke-linejoin="round" />
    `;
    return svg;
  }

  /* 跨日動畫步驟 1：所有任務泡泡左上角的鏟子往左邊螢幕轉一圈、帶拋物線丟出去 */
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
        outer.style.setProperty("--toss-delay", `${idx * 45}ms`);

        const inner = document.createElement("div");
        inner.className = "dn-shovel-toss-y";
        const clone = svg.cloneNode(true);
        clone.removeAttribute("class");
        inner.appendChild(clone);
        outer.appendChild(inner);
        document.body.appendChild(outer);

        setTimeout(() => outer.remove(), 760 + idx * 45);
      }
      svg.remove();
    });
  }

  /* 三款完整直向大恐龍骨骼（320×420 原始畫布，上中下各 140 高，連續 3 個泡泡拼成一隻完整恐龍） */
  function getFullDinoSkeletonSVG(species, boneGradId) {
    if (species === 0) {
      // 0: 直向暴龍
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
      // 1: 直向三角龍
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
    // 2: 直向翼手龍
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

  /* 任務泡泡（當日＋歷史紀錄）專屬：不規則挖掘化石坑與直向三段恐龍拼圖 */
  function createTaskFossilPitSVG(dinoSlot) {
    const species = Math.floor(dinoSlot / 3) % 3; // 0: 暴龍, 1: 三角龍, 2: 翼手龍
    const part = dinoSlot % 3;                    // 0: 上段, 1: 中段, 2: 下段
    const seq = ++dnFossilSeq;
    const pitGradId = `dnPitFloor_${seq}`;
    const boneGradId = `dnBoneTone_${seq}`;
    const sliceY = part * 140;

    const outerSlopePath = "M 18 14 C 52 7, 84 19, 126 11 C 168 4, 208 18, 250 10 C 288 4, 318 16, 342 13 C 349 32, 341 52, 347 72 C 351 86, 343 96, 341 100 C 306 107, 268 95, 228 102 C 188 109, 146 95, 104 102 C 66 108, 36 96, 17 99 C 9 82, 18 62, 12 42 C 9 28, 16 20, 18 14 Z";
    const innerRimPath = "M 24 20 C 56 13, 88 25, 128 17 C 168 10, 208 23, 248 16 C 284 10, 314 21, 336 19 C 342 36, 335 54, 340 71 C 344 83, 337 91, 335 94 C 302 100, 266 89, 228 96 C 189 102, 148 89, 108 96 C 72 101, 42 90, 24 93 C 17 78, 25 60, 19 42 C 17 31, 22 25, 24 20 Z";
    const pitFloorPath = "M 30 25 C 62 19, 92 29, 130 22 C 169 16, 208 28, 246 21 C 280 16, 309 25, 330 24 C 335 39, 329 55, 334 70 C 337 80, 331 86, 329 89 C 298 94, 264 85, 227 91 C 190 96, 150 85, 112 91 C 78 95, 48 86, 30 88 C 24 75, 31 59, 26 43 C 24 34, 28 29, 30 25 Z";

    const wrap = document.createElement("div");
    wrap.className = "dn-task-fossil-pit";
    wrap.dataset.slot = String(dinoSlot);
    wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML = `
      <svg class="dn-pit-bg" viewBox="0 0 360 112" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="${pitGradId}" cx="50%" cy="54%" r="60%">
            <stop offset="0%" stop-color="#9e6718" />
            <stop offset="68%" stop-color="#8f5b15" />
            <stop offset="100%" stop-color="#764713" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width="360" height="112" fill="#c07639" />
        <path d="M 0 12 C 48 4, 96 14, 152 7 C 210 2, 264 13, 316 7 C 336 5, 350 9, 360 10 L 360 0 L 0 0 Z" fill="#d38b4e" opacity="0.56" />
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
        <path d="M 24 20 C 56 13, 88 25, 128 17 C 168 10, 208 23, 248 16 C 284 10, 314 21, 336 19"
          fill="none" stroke="#572c0e" stroke-width="3.6" opacity="0.54" />
        <ellipse cx="18" cy="18" rx="6.8" ry="4.2" transform="rotate(-18 18 18)" fill="#ad8662" stroke="#683a16" stroke-width="1.3" />
        <ellipse cx="176" cy="9" rx="5.8" ry="3.6" transform="rotate(-10 176 9)" fill="#a57e5a" stroke="#683a16" stroke-width="1.2" />
        <ellipse cx="334" cy="15" rx="5.4" ry="3.2" transform="rotate(14 334 15)" fill="#ad8662" stroke="#683a16" stroke-width="1.2" />
        <ellipse cx="16" cy="64" rx="5.4" ry="4.4" transform="rotate(-24 16 64)" fill="#b28c68" stroke="#683a16" stroke-width="1.2" />
        <ellipse cx="34" cy="96" rx="5.2" ry="3.1" transform="rotate(12 34 96)" fill="#a17955" stroke="#683a16" stroke-width="1.1" />
        <ellipse cx="222" cy="102" rx="5.2" ry="3.1" transform="rotate(-8 222 102)" fill="#ad8662" stroke="#683a16" stroke-width="1.1" />
        <ellipse cx="328" cy="98" rx="6.6" ry="3.9" transform="rotate(-14 328 98)" fill="#ad8662" stroke="#683a16" stroke-width="1.3" />
        <ellipse cx="346" cy="84" rx="4.4" ry="2.8" transform="rotate(16 346 84)" fill="#a17955" stroke="#683a16" stroke-width="1.1" />
        <circle cx="72" cy="8" r="2.2" fill="#7c451b" opacity="0.68" />
        <circle cx="268" cy="8" r="2.1" fill="#7c451b" opacity="0.65" />
        <circle cx="116" cy="103" r="2.2" fill="#7c451b" opacity="0.65" />
      </svg>
    `;
    return wrap;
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
  }

  function syncAllTaskFossilPits() {
    if (document.documentElement.dataset.theme !== "dino-world") return;

    // 1. 當日任務牆（有鏟子＋化石坑）
    const listEl = document.getElementById("task-wall-list");
    if (listEl) syncContainerFossilPits(listEl, true);

    // 2. 歷史紀錄畫框內的任務泡泡（無鏟子，同樣依序繪製化石坑與直向恐龍拼圖）
    const historyContainers = new Set();
    document.querySelectorAll(".history-frame-content .task-item").forEach((item) => {
      if (item.parentElement && item.parentElement !== listEl) {
        historyContainers.add(item.parentElement);
      }
    });
    historyContainers.forEach((container) => syncContainerFossilPits(container, false));
  }

  function scheduleSyncAllTaskFossilPits() {
    if (dnSyncRafId) return;
    dnSyncRafId = requestAnimationFrame(() => {
      dnSyncRafId = 0;
      syncAllTaskFossilPits();
    });
  }

  function initDinoRuntime() {
    if (dnRuntimeInitialized) {
      ensureDinoAnimStyle();
      ensureGearEggIcon();
      syncAllTaskFossilPits();
      return;
    }
    dnRuntimeInitialized = true;
    wasMidnightLocked = document.body.classList.contains("midnight-lock");
    ensureDinoAnimStyle();
    ensureGearEggIcon();
    syncAllTaskFossilPits();

    if (typeof MutationObserver === "function") {
      // 監聽整個主要區域的任務／歷史紀錄節點變動，確保歷史泡泡也即時套用化石坑
      const domObserver = new MutationObserver(() => {
        if (document.documentElement.dataset.theme === "dino-world") {
          scheduleSyncAllTaskFossilPits();
        }
      });
      domObserver.observe(document.body, { childList: true, subtree: true });

      const themeObserver = new MutationObserver(() => {
        if (document.documentElement.dataset.theme === "dino-world") {
          ensureDinoAnimStyle();
          ensureGearEggIcon();
          syncAllTaskFossilPits();
        }
      });
      themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

      // 監聽跨日鎖定（含管理員模擬跨日動畫）：先拋出所有小鏟子，解鎖後恢復
      const bodyObserver = new MutationObserver(() => {
        const isLocked = document.body.classList.contains("midnight-lock");
        if (isLocked && !wasMidnightLocked) {
          wasMidnightLocked = true;
          triggerMidnightShovelToss();
        } else if (!isLocked && wasMidnightLocked) {
          wasMidnightLocked = false;
          if (document.documentElement.dataset.theme === "dino-world") {
            syncAllTaskFossilPits();
          }
        }
      });
      bodyObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    }
  }

  /* 單根橫向恐龍骨頭 SVG 片段（帶骨節圓端與手繪裂紋） */
  function getHorizontalBoneMarkup(x, y, w, tiltDeg, order, gradId) {
    const cx = x + w / 2;
    const cy = y + 9;
    return `
      <g class="dn-bone-piece" style="--bone-order:${order};" transform="rotate(${tiltDeg} ${cx} ${cy})">
        <path vector-effect="non-scaling-stroke"
          d="M ${x + 7} ${y + 5.2} C ${x + 2} ${y + 1.8}, ${x - 2} ${y + 4.8}, ${x + 1.8} ${y + 8.8} C ${x - 1.8} ${y + 12.6}, ${x + 2.4} ${y + 16.2}, ${x + 8.5} ${y + 12.6}
             L ${x + w - 8.5} ${y + 12.6}
             C ${x + w - 2.4} ${y + 16.2}, ${x + w + 1.8} ${y + 12.6}, ${x + w - 1.8} ${y + 8.8} C ${x + w + 2} ${y + 4.8}, ${x + w - 2} ${y + 1.8}, ${x + w - 7} ${y + 5.2} Z"
          fill="url(#${gradId})" stroke="#582c0e" stroke-width="2" stroke-linejoin="round" />
        <path vector-effect="non-scaling-stroke"
          d="M ${x + 11} ${y + 7.2} L ${x + w - 12} ${y + 7.2}"
          fill="none" stroke="#fffdf5" stroke-width="1.5" stroke-linecap="round" opacity="0.82" />
        <path vector-effect="non-scaling-stroke"
          d="M ${x + w * 0.44} ${y + 12.2} L ${x + w * 0.48} ${y + 9.4}"
          fill="none" stroke="#8c5a2b" stroke-width="1.1" stroke-linecap="round" opacity="0.65" />
      </g>`;
  }

  /* 單根直向恐龍骨頭 SVG 片段 */
  function getVerticalBoneMarkup(x, y, h, tiltDeg, order, gradId) {
    const cx = x + 9;
    const cy = y + h / 2;
    return `
      <g class="dn-bone-piece" style="--bone-order:${order};" transform="rotate(${tiltDeg} ${cx} ${cy})">
        <path vector-effect="non-scaling-stroke"
          d="M ${x + 5.2} ${y + 7} C ${x + 1.8} ${y + 2}, ${x + 4.8} ${y - 2}, ${x + 8.8} ${y + 1.8} C ${x + 12.6} ${y - 1.8}, ${x + 16.2} ${y + 2.4}, ${x + 12.6} ${y + 8.5}
             L ${x + 12.6} ${y + h - 8.5}
             C ${x + 16.2} ${y + h - 2.4}, ${x + 12.6} ${y + h + 1.8}, ${x + 8.8} ${y + h - 1.8} C ${x + 4.8} ${y + h + 2}, ${x + 1.8} ${y + h - 2}, ${x + 5.2} ${y + h - 7} Z"
          fill="url(#${gradId})" stroke="#582c0e" stroke-width="2" stroke-linejoin="round" />
        <path vector-effect="non-scaling-stroke"
          d="M ${x + 7.2} ${y + 11} L ${x + 7.2} ${y + h - 12}"
          fill="none" stroke="#fffdf5" stroke-width="1.5" stroke-linecap="round" opacity="0.82" />
        <path vector-effect="non-scaling-stroke"
          d="M ${x + 12.2} ${y + h * 0.56} L ${x + 9.4} ${y + h * 0.52}"
          fill="none" stroke="#8c5a2b" stroke-width="1.1" stroke-linecap="round" opacity="0.65" />
      </g>`;
  }

  /* 四角交疊骨頭關節 */
  function getBoneCornerSVG(posClass, joinTransform, order, gid) {
    return `
      <svg class="wood-corner ${posClass}" viewBox="0 0 44 44" overflow="visible">
        <defs>
          <linearGradient id="${gid}_cbone" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fff8e8" />
            <stop offset="58%" stop-color="#f1dfb9" />
            <stop offset="100%" stop-color="#d7b680" />
          </linearGradient>
        </defs>
        <g${joinTransform ? ` transform="${joinTransform}"` : ""}>
          <g class="dn-bone-piece" style="--bone-order:${order};">
            <!-- 橫向伸入骨端 -->
            <path d="M 8 8 C 5 4, 1 7, 4 11 C 1 15, 5 19, 10 15 L 25 16 L 25 8 Z"
              fill="url(#${gid}_cbone)" stroke="#582c0e" stroke-width="2" stroke-linejoin="round" />
            <!-- 縱向交疊骨端 -->
            <path d="M 8 10 C 4 6, 8 2, 12 5 C 16 2, 20 6, 16 11 L 16 25 L 8 25 Z"
              fill="url(#${gid}_cbone)" stroke="#582c0e" stroke-width="2" stroke-linejoin="round" />
            <!-- 骨節交會高光 -->
            <circle cx="11.5" cy="11.5" r="2.8" fill="#fffdf6" opacity="0.72" />
          </g>
        </g>
      </svg>`;
  }

  /* 恐龍骨頭畫框（多根骨頭圍成一圈，跨日裱框時依順時針逐根冒出） */
  function getDinoFrameHTML() {
    ensureDinoAnimStyle();
    const seq = ++dnFrameSeq;
    const hGrad = `dnb_h_${seq}`;
    const vGrad = `dnb_v_${seq}`;
    return `
      <div class="history-glass-layer" aria-hidden="true"></div>
      <div class="history-wood-frame" aria-hidden="true">
        <!-- 上邊條：4 根交錯恐龍骨頭（順序 1~4） -->
        <svg class="wood-rail-top" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="visible">
          <defs>
            <linearGradient id="${hGrad}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#fff8e8" />
              <stop offset="56%" stop-color="#f1dfb9" />
              <stop offset="100%" stop-color="#d5b37b" />
            </linearGradient>
          </defs>
          ${getHorizontalBoneMarkup(2, 0, 78, -1.6, 1, hGrad)}
          ${getHorizontalBoneMarkup(74, 0, 80, 1.4, 2, hGrad)}
          ${getHorizontalBoneMarkup(148, 0, 78, -1.5, 3, hGrad)}
          ${getHorizontalBoneMarkup(220, 0, 78, 1.2, 4, hGrad)}
        </svg>

        <!-- 下邊條：4 根交錯恐龍骨頭（順時針順序 10~13） -->
        <svg class="wood-rail-bottom" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="visible">
          <defs>
            <linearGradient id="${hGrad}_b" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#fff5df" />
              <stop offset="56%" stop-color="#ebd5a7" />
              <stop offset="100%" stop-color="#cca66b" />
            </linearGradient>
          </defs>
          ${getHorizontalBoneMarkup(220, 0, 78, -1.4, 10, `${hGrad}_b`)}
          ${getHorizontalBoneMarkup(148, 0, 78, 1.5, 11, `${hGrad}_b`)}
          ${getHorizontalBoneMarkup(74, 0, 80, -1.3, 12, `${hGrad}_b`)}
          ${getHorizontalBoneMarkup(2, 0, 78, 1.6, 13, `${hGrad}_b`)}
        </svg>

        <!-- 左邊條：3 根直向恐龍骨頭（順時針順序 15~17） -->
        <svg class="wood-rail-left" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="visible">
          <defs>
            <linearGradient id="${vGrad}" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#fff8e8" />
              <stop offset="58%" stop-color="#f1dfb9" />
              <stop offset="100%" stop-color="#d5b37b" />
            </linearGradient>
          </defs>
          ${getVerticalBoneMarkup(0, 198, 100, -1.2, 15, vGrad)}
          ${getVerticalBoneMarkup(0, 100, 104, 1.3, 16, vGrad)}
          ${getVerticalBoneMarkup(0, 2, 102, -1.1, 17, vGrad)}
        </svg>

        <!-- 右邊條：3 根直向恐龍骨頭（順時針順序 6~8） -->
        <svg class="wood-rail-right" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="visible">
          <defs>
            <linearGradient id="${vGrad}_r" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#fff5df" />
              <stop offset="58%" stop-color="#ebd5a7" />
              <stop offset="100%" stop-color="#cca66b" />
            </linearGradient>
          </defs>
          ${getVerticalBoneMarkup(0, 2, 102, 1.2, 6, `${vGrad}_r`)}
          ${getVerticalBoneMarkup(0, 100, 104, -1.3, 7, `${vGrad}_r`)}
          ${getVerticalBoneMarkup(0, 198, 100, 1.1, 8, `${vGrad}_r`)}
        </svg>

        <!-- 四角交疊骨頭關節（順時針順序 0, 5, 9, 14） -->
        ${getBoneCornerSVG("wood-corner-tl", "", 0, `dnf_${seq}_tl`)}
        ${getBoneCornerSVG("wood-corner-tr", "translate(44,0) scale(-1,1)", 5, `dnf_${seq}_tr`)}
        ${getBoneCornerSVG("wood-corner-br", "translate(44,44) scale(-1,-1)", 9, `dnf_${seq}_br`)}
        ${getBoneCornerSVG("wood-corner-bl", "translate(0,44) scale(1,-1)", 14, `dnf_${seq}_bl`)}
      </div>`;
  }

  /* 專屬獎章：切面金黃琥珀塊（數字封存包覆在半透明琥珀內部） */
  function getDinoMedalHTML(count) {
    const seq = ++dnMedalSeq;
    const textStr = String(count ?? 0);
    const fontSize = textStr.length >= 3 ? 21 : (textStr.length === 2 ? 27 : 33);
    const clipId = `dnm_${seq}_clip`;
    return `
      <div class="history-medal-badge" aria-label="當日獲得 ${escapeHTML(textStr)} 章">
        <svg viewBox="0 0 96 108" aria-hidden="true">
          <defs>
            <linearGradient id="dnm_${seq}_base" x1="18%" y1="10%" x2="86%" y2="92%">
              <stop offset="0%" stop-color="#ffe759" />
              <stop offset="36%" stop-color="#f8b600" />
              <stop offset="74%" stop-color="#db8200" />
              <stop offset="100%" stop-color="#a85600" />
            </linearGradient>
            <radialGradient id="dnm_${seq}_glaze" cx="38%" cy="32%" r="64%">
              <stop offset="0%" stop-color="#fff8b8" stop-opacity="0.46" />
              <stop offset="48%" stop-color="#ffd52e" stop-opacity="0.22" />
              <stop offset="100%" stop-color="#c26b00" stop-opacity="0.14" />
            </radialGradient>
            <clipPath id="${clipId}">
              <path d="M 48 11 C 59 10, 72 19, 80 30 C 88 42, 88 59, 82 72 C 75 84, 59 94, 44 96 C 30 97, 17 87, 13 73 C 8 58, 10 42, 18 30 C 26 18, 37 12, 48 11 Z" />
            </clipPath>
          </defs>

          <!-- 1. 琥珀主體切面底層 -->
          <path d="M 48 11 C 59 10, 72 19, 80 30 C 88 42, 88 59, 82 72 C 75 84, 59 94, 44 96 C 30 97, 17 87, 13 73 C 8 58, 10 42, 18 30 C 26 18, 37 12, 48 11 Z"
            fill="url(#dnm_${seq}_base)" stroke="#9a4f00" stroke-width="3.2" stroke-linejoin="round" />

          <g clip-path="url(#${clipId})">
            <!-- 內部多角折射深淺切面 -->
            <polygon points="10,40 38,14 66,18 46,42 18,52" fill="#ffe966" opacity="0.68" />
            <polygon points="46,42 78,28 88,54 62,64" fill="#e69400" opacity="0.58" />
            <polygon points="14,72 44,62 64,74 44,96 18,86" fill="#c76e00" opacity="0.62" />
            <polygon points="62,64 86,54 84,78 58,92" fill="#a85700" opacity="0.72" />

            <!-- 2. 封存在琥珀內部的數字（略微傾斜＋內深層陰影） -->
            <g transform="rotate(-7 48 55)">
              <text x="50" y="57.5" text-anchor="middle" dominant-baseline="central"
                fill="#733400" opacity="0.34"
                font-size="${fontSize}" font-weight="900"
                font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">${escapeHTML(textStr)}</text>
              <text x="48" y="55" text-anchor="middle" dominant-baseline="central"
                fill="#5e2600" stroke="#ffe27a" stroke-width="1.2" paint-order="stroke" opacity="0.92"
                font-size="${fontSize}" font-weight="900"
                font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">${escapeHTML(textStr)}</text>
            </g>

            <!-- 3. 覆蓋在數字上方的半透明樹脂層、斜向光帶與懸浮小氣泡（製造包在內部的透光感） -->
            <rect x="8" y="8" width="80" height="90" fill="url(#dnm_${seq}_glaze)" />
            <path d="M 18 34 C 24 22, 42 14, 58 15 C 50 26, 36 36, 18 44 Z" fill="#fff7b2" opacity="0.46" />
            <path d="M 24 68 C 36 56, 54 46, 70 40 C 62 56, 48 68, 30 74 Z" fill="#fff3a1" opacity="0.36" />
            <ellipse cx="26" cy="36" rx="7.5" ry="4.6" transform="rotate(-32 26 36)" fill="#fffbe0" opacity="0.58" />
            <circle cx="31" cy="64" r="2.2" fill="#fff7b2" opacity="0.65" />
            <circle cx="64" cy="37" r="1.7" fill="#fff7b2" opacity="0.62" />
            <circle cx="59" cy="72" r="2.5" fill="#ffe57f" opacity="0.48" />
          </g>

          <!-- 外輪廓補線與兩顆亮白星芒反光 -->
          <path d="M 48 11 C 59 10, 72 19, 80 30 C 88 42, 88 59, 82 72 C 75 84, 59 94, 44 96 C 30 97, 17 87, 13 73 C 8 58, 10 42, 18 30 C 26 18, 37 12, 48 11 Z"
            fill="none" stroke="#9a4f00" stroke-width="3" stroke-linejoin="round" />
          <path d="M 45 18 L 47.4 26.2 L 55.5 28.5 L 47.4 30.8 L 45 39 L 42.6 30.8 L 34.5 28.5 L 42.6 26.2 Z" fill="#ffffff" opacity="0.95" />
          <path d="M 70 50 L 72.2 58.6 L 80.8 60.8 L 72.2 63 L 70 71.6 L 67.8 63 L 59.2 60.8 L 67.8 58.6 Z" fill="#ffffff" opacity="0.95" />
        </svg>
      </div>`;
  }

  /* 零章獎章：未拋光的灰霧原石琥珀（0 包覆在內部） */
  function getDinoZeroMedalHTML() {
    const seq = ++dnMedalSeq;
    const clipId = `dnz_${seq}_clip`;
    return `
      <div class="history-medal-badge history-medal-zero" aria-label="當日獲得 0 章">
        <svg viewBox="0 0 96 108" aria-hidden="true">
          <defs>
            <linearGradient id="dnz_${seq}_base" x1="18%" y1="10%" x2="86%" y2="92%">
              <stop offset="0%" stop-color="#d6c7b2" />
              <stop offset="50%" stop-color="#b09c82" />
              <stop offset="100%" stop-color="#7c6850" />
            </linearGradient>
            <clipPath id="${clipId}">
              <path d="M 48 11 C 59 10, 72 19, 80 30 C 88 42, 88 59, 82 72 C 75 84, 59 94, 44 96 C 30 97, 17 87, 13 73 C 8 58, 10 42, 18 30 C 26 18, 37 12, 48 11 Z" />
            </clipPath>
          </defs>
          <path d="M 48 11 C 59 10, 72 19, 80 30 C 88 42, 88 59, 82 72 C 75 84, 59 94, 44 96 C 30 97, 17 87, 13 73 C 8 58, 10 42, 18 30 C 26 18, 37 12, 48 11 Z"
            fill="url(#dnz_${seq}_base)" stroke="#5c4b37" stroke-width="3.2" stroke-linejoin="round" />
          <g clip-path="url(#${clipId})">
            <polygon points="10,40 38,14 66,18 46,42 18,52" fill="#e6d9c5" opacity="0.52" />
            <polygon points="62,64 86,54 84,78 58,92" fill="#6b5842" opacity="0.56" />
            <text x="48" y="55" text-anchor="middle" dominant-baseline="central" transform="rotate(-7 48 55)"
              fill="#4a3c2c" stroke="#efe6d8" stroke-width="1.2" paint-order="stroke" opacity="0.86"
              font-size="32" font-weight="900"
              font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">0</text>
            <path d="M 18 34 C 24 22, 42 14, 58 15 C 50 26, 36 36, 18 44 Z" fill="#f5efe6" opacity="0.34" />
          </g>
          <path d="M 48 11 C 59 10, 72 19, 80 30 C 88 42, 88 59, 82 72 C 75 84, 59 94, 44 96 C 30 97, 17 87, 13 73 C 8 58, 10 42, 18 30 C 26 18, 37 12, 48 11 Z"
            fill="none" stroke="#5c4b37" stroke-width="3" stroke-linejoin="round" />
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
    // 1. 與化石坑表層一致的暖土色漸層底
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, "#c97f42");
    bgGrad.addColorStop(0.48, "#c07639");
    bgGrad.addColorStop(1, "#b3692d");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. 疊加 320x320 隨機小石頭與泥土顆粒圖騰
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

    const wrap = document.createElement("div");
    wrap.innerHTML = getDinoFrameHTML();

    const parts = [
      { sel: ".wood-rail-top", x: rect.x + 12, y: rect.y, w: rect.width - 24, h: 17, bx: 0, by: 4 },
      { sel: ".wood-rail-bottom", x: rect.x + 12, y: rect.y + rect.height - 17, w: rect.width - 24, h: 17, bx: 0, by: 4 },
      { sel: ".wood-rail-left", x: rect.x, y: rect.y + 12, w: 16, h: rect.height - 24, bx: 4, by: 0 },
      { sel: ".wood-rail-right", x: rect.x + rect.width - 16, y: rect.y + 12, w: 16, h: rect.height - 24, bx: 4, by: 0 },
      { sel: ".wood-corner-tl", x: rect.x - 2, y: rect.y - 2, w: 36, h: 36, bx: 12, by: 12 },
      { sel: ".wood-corner-tr", x: rect.x + rect.width - 34, y: rect.y - 2, w: 36, h: 36, bx: 12, by: 12 },
      { sel: ".wood-corner-bl", x: rect.x - 2, y: rect.y + rect.height - 34, w: 36, h: 36, bx: 12, by: 12 },
      { sel: ".wood-corner-br", x: rect.x + rect.width - 34, y: rect.y + rect.height - 34, w: 36, h: 36, bx: 12, by: 12 }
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
