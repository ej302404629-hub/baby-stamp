/* === 主題外掛：恐龍世界・陽光叢林版 (dino-world) 竹節藤蔓畫框、遠古琥珀獎章、破殼小恐龍蛋與微風蕨芽 === */
(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  let dnFrameSeq = 0;
  let dnMedalSeq = 0;
  let dnFlashSeq = 0;
  let dnFossilSeq = 0;
  let dnRuntimeInitialized = false;

  function escapeHTML(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function hashString(str) {
    let h = 2166136261;
    const s = String(str || "");
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function ensureDinoAnimStyle() {
    let style = document.getElementById("dino-world-theme-style");
    if (!style) {
      style = document.createElement("style");
      style.id = "dino-world-theme-style";
      document.head.appendChild(style);
    }
    style.textContent = `
      /* === 畫框熱帶葉簇微風擺動 === */
      .history-frame-box:not(.achievement-export-frame) .dn-leaf-cluster {
        transform-box: view-box;
        transform-origin: 22px 22px;
        animation: dnJungleBreeze 3.6s ease-in-out infinite;
      }
      .history-frame-box:not(.achievement-export-frame) .wood-corner-tr .dn-leaf-cluster {
        animation-delay: -0.9s;
      }
      .history-frame-box:not(.achievement-export-frame) .wood-corner-bl .dn-leaf-cluster {
        animation-delay: -1.8s;
      }
      .history-frame-box:not(.achievement-export-frame) .wood-corner-br .dn-leaf-cluster {
        animation-delay: -2.7s;
      }
      @keyframes dnJungleBreeze {
        0%, 100% { transform: rotate(-2.8deg) scale(1); }
        50% { transform: rotate(2.8deg) scale(1.03); }
      }

      /* === 恐龍世界主題：明亮叢林配色與目標模式 === */
      html[data-theme="dino-world"] {
        --text-main: #173a22;
        --text-sub: #436e50;
        --theme-text-color: #15803d;
      }
      html[data-theme="dino-world"] .mode-switch-arrow {
        color: #15803d !important;
      }
      html[data-theme="dino-world"] .achievement-card.rose-gold {
        background: linear-gradient(128deg, #fffbeb 0%, #fef3c7 36%, #fde68a 100%) !important;
        border: 2.2px solid #f59e0b !important;
        border-left: 7px solid #d97706 !important;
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
        border: 1px solid #fbbf24;
        color: #b45309 !important;
      }
      html[data-theme="dino-world"] .simple-mode-bar {
        background: rgba(244, 253, 238, 0.94);
        border-bottom: 2px solid #86efac;
      }
      html[data-theme="dino-world"] .simple-mode-title {
        color: #14532d;
      }
      html[data-theme="dino-world"] .simple-goal-card {
        background: linear-gradient(145deg, #ffffff 0%, #f0fdf4 100%);
        border: 2.5px solid #4ade80;
        box-shadow: 0 5px 0 rgba(22, 101, 52, 0.2);
      }
      html[data-theme="dino-world"] .simple-stamp-grid {
        background: rgba(255, 255, 255, 0.92);
        border: 2.5px solid #86efac;
      }
      html[data-theme="dino-world"] .simple-stamp-box {
        background: #f0fdf4;
        border-color: #86efac;
      }
      html[data-theme="dino-world"] .simple-stamp-box.is-next {
        background: #fef9c3;
        border-color: #f59e0b;
      }

      /* === 設定按鈕：搖晃破殼的恐龍蛋（眨眼偷看） === */
      .dn-gear-egg-svg {
        display: none;
        width: 100%;
        height: 100%;
        pointer-events: none;
      }
      html[data-theme="dino-world"] #btn-open-settings {
        background: linear-gradient(180deg, #fffef5 0%, #dcfce7 100%);
        border-color: #22c55e;
        padding: 3px;
        box-shadow: 0 3px 0 rgba(21, 128, 61, 0.28);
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

      /* === 當日任務卡邊角：隨微風輕擺的小蕨芽 + 淡淡恐龍小腳印 === */
      .dn-task-sprout-svg {
        display: none;
        position: absolute;
        top: -11px;
        left: 14px;
        width: 28px;
        height: 22px;
        pointer-events: none;
        z-index: 3;
        overflow: visible;
      }
      html[data-theme="dino-world"] #task-wall-list > .task-item:not(.achievement-task):not(.past-task):not(.edit-mode-item) > .dn-task-sprout-svg {
        display: block;
      }
      .dn-sprout-sway {
        transform-box: view-box;
        transform-origin: 14px 20px;
        animation: dnSproutSway 3.4s ease-in-out infinite;
      }
      @keyframes dnSproutSway {
        0%, 100% { transform: rotate(-6deg); }
        50% { transform: rotate(7deg); }
      }
      /* === 任務泡泡底層：挖掘化石坑與半埋恐龍局部骨骼 === */
      html[data-theme="dino-world"] #task-wall-list > .task-item:not(.achievement-task):not(.edit-selected) {
        position: relative;
      }
      html[data-theme="dino-world"] #task-wall-list > .task-item > :not(.dn-task-fossil-pit):not(.dn-task-sprout-svg) {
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
      html[data-theme="dino-world"] #task-wall-list > .task-item:not(.achievement-task):not(.edit-selected) > .dn-task-fossil-pit {
        display: block;
      }
      .dn-task-fossil-pit svg {
        width: 100%;
        height: 100%;
        display: block;
      }

      @media (prefers-reduced-motion: reduce) {
        .history-frame-box .dn-leaf-cluster,
        .dn-egg-wobble,
        .dn-egg-top-cap,
        .dn-egg-pupils,
        .dn-sprout-sway {
          animation: none;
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
        <!-- 底部小草葉墊 -->
        <path d="M 18 82 Q 34 74, 50 84 Q 66 74, 82 82 Q 66 93, 50 92 Q 34 93, 18 82 Z"
          fill="#22c55e" stroke="#14532d" stroke-width="3.2" stroke-linejoin="round" />

        <g class="dn-egg-wobble">
          <!-- 蛋殼裡暗處與好奇小恐龍眼 -->
          <ellipse cx="50" cy="48" rx="23" ry="13" fill="#14532d" />
          <g class="dn-egg-pupils">
            <circle cx="40" cy="48" r="5.2" fill="#ffffff" />
            <circle cx="40.8" cy="48" r="2.6" fill="#0f172a" />
            <circle cx="42" cy="46.8" r="1" fill="#ffffff" />
            <circle cx="60" cy="48" r="5.2" fill="#ffffff" />
            <circle cx="60.8" cy="48" r="2.6" fill="#0f172a" />
            <circle cx="62" cy="46.8" r="1" fill="#ffffff" />
          </g>

          <!-- 下半蛋殼 -->
          <path d="M 22 50 L 32 57 L 43 49 L 52 58 L 63 49 L 78 52 C 78 74, 67 86, 50 86 C 33 86, 22 74, 22 50 Z"
            fill="url(#dnEggGrad)" stroke="#14532d" stroke-width="4" stroke-linejoin="round" />
          <!-- 下半蛋殼綠色恐龍斑點 -->
          <circle cx="34" cy="70" r="5.5" fill="#4ade80" opacity="0.85" />
          <circle cx="64" cy="68" r="6.2" fill="#84cc16" opacity="0.82" />
          <circle cx="51" cy="77" r="3.6" fill="#22c55e" opacity="0.75" />

          <!-- 上半蓋子蛋殼（會微微掀開） -->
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

  /* 任務卡片頂部邊緣的小蕨芽（靜態定位、微風搖晃，不繞框也不遮擋文字） */
  function createTaskSproutSVG(taskId, idx) {
    const svgNS = "http://www.w3.org/2000/svg";
    const seed = hashString(taskId || `row_${idx}`);
    const delay = -(((seed % 34) / 10).toFixed(1));
    const hasFlower = seed % 3 === 0;

    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "dn-task-sprout-svg");
    svg.setAttribute("viewBox", "0 0 28 22");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = `
      <g class="dn-sprout-sway" style="animation-delay:${delay}s;">
        <path d="M 14 20 C 14 14, 10 9, 4 8 C 5 14, 9 18, 14 17 Z"
          fill="#4ade80" stroke="#15803d" stroke-width="1.35" stroke-linejoin="round" />
        <path d="M 14 20 C 14 13, 18 7, 24 6 C 23 13, 19 17, 14 17 Z"
          fill="#a3e635" stroke="#15803d" stroke-width="1.35" stroke-linejoin="round" />
        ${hasFlower ? `<circle cx="14.5" cy="9.5" r="2.8" fill="#fbbf24" stroke="#92400e" stroke-width="1" />` : ""}
      </g>
    `;
    return svg;
  }
  /* 任務泡泡專屬：挖掘化石坑（隨機 3 種放大局部恐龍化石，色調略亮於土色、邊緣埋於土中） */
  function createTaskFossilPitSVG(taskId, idx) {
    const seed = hashString(taskId || `fossil_${idx}`);
    const variant = seed % 3;
    const seq = ++dnFossilSeq;
    const maskId = `dnFossilMask_${seq}`;
    const pitGradId = `dnPitFloor_${seq}`;
    const boneGradId = `dnBoneTone_${seq}`;

    // 三種恐龍放大局部（僅取軀幹/前肢/翼骨局部填滿坑底，顏色略亮於 #8f5427 土色）
    let partialBones = "";
    if (variant === 0) {
      // 暴龍局部：粗壯脊椎、弧形肋骨群與前肢小爪手
      partialBones = `
        <g fill="url(#${boneGradId})" stroke="#6f3e19" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
          <!-- 放大肋骨群（上下延伸沒入土中） -->
          <path d="M 108 18 C 98 42, 102 68, 120 92 L 130 88 C 114 66, 110 44, 118 20 Z" />
          <path d="M 136 16 C 126 42, 130 70, 150 96 L 160 91 C 143 68, 139 44, 146 18 Z" />
          <path d="M 164 15 C 156 42, 160 72, 180 96 L 190 90 C 173 68, 169 44, 175 17 Z" />
          <path d="M 192 17 C 186 44, 190 70, 208 94 L 217 88 C 202 66, 198 44, 203 19 Z" />
          <path d="M 220 20 C 216 44, 220 68, 236 88 L 244 82 C 231 64, 227 44, 231 22 Z" />
          <!-- 上緣粗大脊椎節 -->
          <rect x="82" y="10" width="18" height="14" rx="5" transform="rotate(6 91 17)" />
          <rect x="104" y="11" width="20" height="15" rx="5" transform="rotate(3 114 18)" />
          <rect x="128" y="11" width="21" height="15" rx="5" />
          <rect x="154" y="11" width="21" height="15" rx="5" />
          <rect x="180" y="12" width="21" height="15" rx="5" transform="rotate(-3 190 19)" />
          <rect x="206" y="14" width="20" height="15" rx="5" transform="rotate(-5 216 21)" />
          <rect x="232" y="17" width="19" height="14" rx="5" transform="rotate(-7 241 24)" />
          <!-- 暴龍前肢小手與二趾爪（中左焦點） -->
          <path d="M 104 28 C 94 42, 86 52, 78 60 C 74 64, 80 71, 86 67 C 95 58, 104 47, 114 33 Z" />
          <path d="M 80 62 C 68 68, 58 72, 48 74 C 54 79, 66 78, 82 70 Z" />
          <path d="M 84 66 C 74 75, 65 82, 56 88 C 65 88, 76 82, 89 72 Z" />
          <circle cx="82" cy="64" r="5.5" />
        </g>`;
    } else if (variant === 1) {
      // 三角龍局部：頭盾鋸齒後緣、寬厚肩胛骨與粗壯前腿骨
      partialBones = `
        <g fill="url(#${boneGradId})" stroke="#6f3e19" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
          <!-- 左側放大頭盾邊緣與骨棘 -->
          <path d="M 28 -4 C 66 4, 88 26, 86 54 C 84 74, 68 92, 34 100 L 14 96 L 14 0 Z" />
          <path d="M 76 14 L 94 6 L 86 24 Z" />
          <path d="M 84 32 L 103 28 L 88 44 Z" />
          <path d="M 84 52 L 101 54 L 84 64 Z" />
          <ellipse cx="56" cy="48" rx="14" ry="11" fill="#8d5326" stroke="#6f3e19" stroke-width="1.5" />
          <!-- 粗壯前肩胛與前腿關節（中央） -->
          <path d="M 118 22 C 132 24, 146 38, 148 56 C 150 66, 138 72, 130 64 C 122 54, 114 38, 112 26 Z" />
          <path d="M 134 62 C 126 76, 118 86, 112 96 L 128 96 C 135 86, 142 75, 147 64 Z" />
          <!-- 右側粗大肋骨與背椎 -->
          <path d="M 164 20 C 158 46, 162 72, 174 96 L 185 92 C 174 70, 170 46, 176 22 Z" />
          <path d="M 192 18 C 186 46, 192 74, 206 96 L 217 90 C 204 70, 199 46, 204 20 Z" />
          <path d="M 220 20 C 216 46, 222 72, 236 92 L 246 86 C 234 68, 229 46, 232 22 Z" />
          <rect x="114" y="10" width="20" height="14" rx="5" />
          <rect x="139" y="10" width="21" height="14" rx="5" />
          <rect x="165" y="10" width="21" height="14" rx="5" />
          <rect x="191" y="11" width="21" height="14" rx="5" />
          <rect x="217" y="13" width="20" height="14" rx="5" />
        </g>`;
    } else {
      // 翼龍局部：折疊長翼指關節、胸腔細肋骨與細長小爪
      partialBones = `
        <g fill="url(#${boneGradId})" stroke="#6f3e19" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
          <!-- 左至右上揚的放大翼骨長節與三角翼框 -->
          <path d="M 38 78 L 138 24 L 146 34 L 46 88 Z" />
          <path d="M 142 26 L 266 16 L 268 27 L 144 37 Z" />
          <path d="M 142 32 L 198 76 L 188 84 L 134 38 Z" />
          <path d="M 192 78 L 284 44 L 288 54 L 198 88 Z" />
          <circle cx="142" cy="31" r="8.5" />
          <circle cx="194" cy="80" r="7.5" />
          <!-- 中央細緻翼龍胸肋骨 -->
          <path d="M 122 46 C 114 60, 116 74, 128 86 L 135 81 C 125 71, 124 60, 130 49 Z" />
          <path d="M 142 50 C 136 64, 138 76, 150 88 L 157 83 C 147 73, 146 63, 150 53 Z" />
          <path d="M 162 54 C 158 66, 160 76, 170 86 L 176 81 C 168 73, 167 64, 170 56 Z" />
          <!-- 細小爪指 -->
          <path d="M 136 22 L 122 10 L 130 26 Z" />
          <path d="M 142 20 L 136 6 L 146 21 Z" />
        </g>`;
    }

    const wrap = document.createElement("div");
    wrap.className = "dn-task-fossil-pit";
    wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML = `
      <svg viewBox="0 0 360 112" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="${pitGradId}" cx="50%" cy="50%" r="62%">
            <stop offset="0%" stop-color="#985b2c" />
            <stop offset="68%" stop-color="#8b5124" />
            <stop offset="100%" stop-color="#744019" />
          </radialGradient>
          <linearGradient id="${boneGradId}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#c39263" />
            <stop offset="55%" stop-color="#b48050" />
            <stop offset="100%" stop-color="#9e6b3d" />
          </linearGradient>
          <radialGradient id="${maskId}_grad" cx="50%" cy="50%" r="46%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.96" />
            <stop offset="46%" stop-color="#ffffff" stop-opacity="0.86" />
            <stop offset="74%" stop-color="#808080" stop-opacity="0.34" />
            <stop offset="94%" stop-color="#000000" stop-opacity="0" />
            <stop offset="100%" stop-color="#000000" stop-opacity="0" />
          </radialGradient>
          <mask id="${maskId}">
            <rect x="0" y="0" width="320" height="96" fill="url(#${maskId}_grad)" />
          </mask>
        </defs>

        <!-- 外圈土坡高光與立體邊緣 -->
        <rect x="0" y="0" width="360" height="112" fill="#be7538" />
        <path d="M 0 12 Q 60 4, 128 11 T 256 9 T 360 12 L 360 0 L 0 0 Z" fill="#d28a4c" opacity="0.58" />

        <!-- 內凹不規則波浪化石坑壁與陰影 -->
        <path d="M 16 14 C 74 9, 134 17, 194 12 C 254 8, 304 16, 344 14 C 351 38, 346 74, 344 98 C 288 103, 224 95, 166 100 C 106 104, 54 96, 16 98 C 10 72, 15 38, 16 14 Z"
          fill="#6f3c16" />
        <path d="M 20 19 C 78 14, 136 22, 196 17 C 254 13, 302 20, 340 19 C 345 42, 341 72, 340 94 C 286 99, 224 91, 166 96 C 108 100, 56 92, 20 94 C 15 70, 19 42, 20 19 Z"
          fill="url(#${pitGradId})" />

        <!-- 內嵌等比例局部恐龍化石（邊緣漸層埋入土中，只露中間） -->
        <svg x="18" y="10" width="324" height="92" viewBox="0 0 320 96" preserveAspectRatio="xMidYMid slice">
          <g mask="url(#${maskId})">
            ${partialBones}
          </g>
        </svg>

        <!-- 坑緣覆土陰影與小石礫點綴 -->
        <path d="M 18 18 C 78 13, 136 21, 196 16 C 254 12, 302 19, 342 18" fill="none" stroke="#5b2f10" stroke-width="3.2" opacity="0.48" />
        <ellipse cx="14" cy="18" rx="6.5" ry="4" transform="rotate(-18 14 18)" fill="#a87d56" stroke="#6b3b17" stroke-width="1.2" />
        <ellipse cx="184" cy="9" rx="5.5" ry="3.2" fill="#9f744f" stroke="#6b3b17" stroke-width="1.1" />
        <ellipse cx="344" cy="16" rx="5.2" ry="3.2" transform="rotate(14 344 16)" fill="#a87d56" stroke="#6b3b17" stroke-width="1.1" />
        <ellipse cx="22" cy="98" rx="5.5" ry="3.2" transform="rotate(12 22 98)" fill="#9c714c" stroke="#6b3b17" stroke-width="1.1" />
        <ellipse cx="332" cy="99" rx="6.5" ry="3.8" transform="rotate(-14 332 99)" fill="#a87d56" stroke="#6b3b17" stroke-width="1.2" />
        <circle cx="96" cy="8" r="2.1" fill="#7c451b" opacity="0.65" />
        <circle cx="272" cy="103" r="2.2" fill="#7c451b" opacity="0.65" />
        <circle cx="350" cy="62" r="2.4" fill="#9c714c" stroke="#6b3b17" stroke-width="0.9" />
      </svg>
    `;
    return wrap;
  }

  function syncTodayTaskSprouts() {
    if (document.documentElement.dataset.theme !== "dino-world") return;
    const listEl = document.getElementById("task-wall-list");
    if (!listEl) return;

    const items = [...listEl.children].filter(
      (el) => el.classList && el.classList.contains("task-item")
    );
    items.forEach((item, idx) => {
      const taskId = item.dataset.taskId || `row_${idx}`;
      if (item.classList.contains("achievement-task")) {
        item.querySelector(":scope > .dn-task-sprout-svg")?.remove();
        item.querySelector(":scope > .dn-task-fossil-pit")?.remove();
        return;
      }
      if (!item.querySelector(":scope > .dn-task-fossil-pit")) {
        item.insertBefore(createTaskFossilPitSVG(taskId, idx), item.firstChild);
      }
      if (item.classList.contains("past-task")) {
        item.querySelector(":scope > .dn-task-sprout-svg")?.remove();
        return;
      }
      if (!item.querySelector(":scope > .dn-task-sprout-svg")) {
        item.appendChild(createTaskSproutSVG(taskId, idx));
      }
    });
  }


  function initDinoRuntime() {
    if (dnRuntimeInitialized) {
      ensureDinoAnimStyle();
      ensureGearEggIcon();
      syncTodayTaskSprouts();
      return;
    }
    dnRuntimeInitialized = true;
    ensureDinoAnimStyle();
    ensureGearEggIcon();
    syncTodayTaskSprouts();

    const listEl = document.getElementById("task-wall-list");
    if (listEl && typeof MutationObserver === "function") {
      const listObserver = new MutationObserver(() => {
        if (document.documentElement.dataset.theme === "dino-world") {
          syncTodayTaskSprouts();
        }
      });
      listObserver.observe(listEl, { childList: true });
    }

    if (typeof MutationObserver === "function") {
      const themeObserver = new MutationObserver(() => {
        if (document.documentElement.dataset.theme === "dino-world") {
          ensureDinoAnimStyle();
          ensureGearEggIcon();
          syncTodayTaskSprouts();
        }
      });
      themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    }
  }

  /* 角落裝飾：展開的熱帶龜背葉＋蕨芽＋點綴小橘花（非角色頭像） */
  function getDinoCornerSVG(posClass, joinTransform, leafTransform, withFlower, gid) {
    return `
      <svg class="wood-corner ${posClass}" viewBox="0 0 44 44" overflow="visible">
        <defs>
          <linearGradient id="${gid}_leaf" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#86efac" />
            <stop offset="55%" stop-color="#22c55e" />
            <stop offset="100%" stop-color="#15803d" />
          </linearGradient>
        </defs>
        <!-- 竹節轉角木塊（銜接四邊竹條） -->
        <g${joinTransform ? ` transform="${joinTransform}"` : ""}>
          <path d="M 5.6 7.2 Q 5.6 5.6, 7.2 5.6 L 21.2 5.6 L 21.2 19.6 L 18.6 19.6 L 18.6 21.2 L 5.6 21.2 Z"
            fill="#8ac959" stroke="#1a4d28" stroke-width="2.1" stroke-linejoin="round" />
        </g>
        <!-- 熱帶葉簇 -->
        <g class="dn-leaf-cluster">
          <g transform="${leafTransform}">
            <!-- 後側青檸蕨葉 -->
            <path d="M 0 0 C -11 -4, -17 -13, -12 -19 C -5 -16, 1 -9, 0 0 Z"
              fill="#a3e635" stroke="#14532d" stroke-width="1.6" stroke-linejoin="round" />
            <path d="M 0 0 C 6 -11, 15 -16, 20 -10 C 16 -3, 9 2, 0 0 Z"
              fill="#4ade80" stroke="#14532d" stroke-width="1.6" stroke-linejoin="round" />
            <!-- 前側主龜背葉 -->
            <path d="M -2 2 C -12 0, -16 -9, -10 -15 C -3 -18, 8 -14, 11 -6 C 12 1, 5 5, -2 2 Z"
              fill="url(#${gid}_leaf)" stroke="#14532d" stroke-width="1.7" stroke-linejoin="round" />
            <path d="M -3 1 Q 1 -6, 6 -10" fill="none" stroke="#dcfce7" stroke-width="1.3" stroke-linecap="round" />
            ${withFlower ? `
            <!-- 可愛陽光小花苞 -->
            <circle cx="3" cy="-3" r="4.2" fill="#fde047" stroke="#92400e" stroke-width="1.4" />
            <circle cx="3" cy="-3" r="1.6" fill="#f97316" />` : `
            <!-- 亮綠露珠 -->
            <circle cx="3.5" cy="-4.5" r="2.1" fill="#fef08a" stroke="#15803d" stroke-width="1" />`}
          </g>
        </g>
      </svg>`;
  }

  /* 手繪青竹藤蔓畫框（無跑馬光束，改為明亮竹節與纏繞藤蔓） */
  function getDinoFrameHTML() {
    ensureDinoAnimStyle();
    const seq = ++dnFrameSeq;
    return `
      <div class="history-glass-layer" aria-hidden="true"></div>
      <div class="history-wood-frame" aria-hidden="true">
        <!-- 上邊條：青竹節條 + 纏繞小藤蔓 -->
        <svg class="wood-rail-top" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <path vector-effect="non-scaling-stroke" d="M 0 3.5 L 300 3.5 L 300 14.5 L 0 14.5 Z"
            fill="#86c959" stroke="#184a26" stroke-width="2.2" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 6 6.2 L 294 6.2"
            fill="none" stroke="#d9f99d" stroke-width="2.1" stroke-linecap="round" opacity="0.85" />
          <!-- 竹節分節線 -->
          <path vector-effect="non-scaling-stroke" d="M 76 3.5 L 76 14.5 M 152 3.5 L 152 14.5 M 228 3.5 L 228 14.5"
            stroke="#1f5c30" stroke-width="2" opacity="0.7" />
          <!-- 纏繞青藤 -->
          <path vector-effect="non-scaling-stroke" d="M 18 11 Q 52 5, 88 11 T 160 11 T 232 11 T 286 9"
            fill="none" stroke="#15803d" stroke-width="1.8" stroke-linecap="round" opacity="0.72" />
        </svg>
        <!-- 下邊條：青竹節條 + 纏繞小藤蔓 -->
        <svg class="wood-rail-bottom" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <path vector-effect="non-scaling-stroke" d="M 0 3.5 L 300 3.5 L 300 14.5 L 0 14.5 Z"
            fill="#73ba49" stroke="#184a26" stroke-width="2.2" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 6 6.4 L 294 6.4"
            fill="none" stroke="#bef264" stroke-width="1.8" stroke-linecap="round" opacity="0.78" />
          <path vector-effect="non-scaling-stroke" d="M 76 3.5 L 76 14.5 M 152 3.5 L 152 14.5 M 228 3.5 L 228 14.5"
            stroke="#1f5c30" stroke-width="2" opacity="0.7" />
          <path vector-effect="non-scaling-stroke" d="M 16 10 Q 56 14, 96 9 T 176 10 T 252 10 T 288 8"
            fill="none" stroke="#15803d" stroke-width="1.8" stroke-linecap="round" opacity="0.72" />
        </svg>
        <!-- 左邊條：青竹節條 -->
        <svg class="wood-rail-left" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <path vector-effect="non-scaling-stroke" d="M 3.5 0 L 14.5 0 L 14.5 300 L 3.5 300 Z"
            fill="#80c253" stroke="#184a26" stroke-width="2.2" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 6.2 8 L 6.2 292"
            fill="none" stroke="#d9f99d" stroke-width="1.9" stroke-linecap="round" opacity="0.8" />
          <path vector-effect="non-scaling-stroke" d="M 3.5 76 L 14.5 76 M 3.5 152 L 14.5 152 M 3.5 228 L 14.5 228"
            stroke="#1f5c30" stroke-width="2" opacity="0.7" />
        </svg>
        <!-- 右邊條：青竹節條 -->
        <svg class="wood-rail-right" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <path vector-effect="non-scaling-stroke" d="M 3.5 0 L 14.5 0 L 14.5 300 L 3.5 300 Z"
            fill="#6fb344" stroke="#184a26" stroke-width="2.2" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 6.4 8 L 6.4 292"
            fill="none" stroke="#bef264" stroke-width="1.8" stroke-linecap="round" opacity="0.75" />
          <path vector-effect="non-scaling-stroke" d="M 3.5 76 L 14.5 76 M 3.5 152 L 14.5 152 M 3.5 228 L 14.5 228"
            stroke="#1f5c30" stroke-width="2" opacity="0.7" />
        </svg>
        ${getDinoCornerSVG("wood-corner-tl", "", "translate(17, 19) rotate(-18)", true, `dnf_${seq}_tl`)}
        ${getDinoCornerSVG("wood-corner-tr", "translate(44,0) scale(-1,1)", "translate(27, 19) rotate(72)", false, `dnf_${seq}_tr`)}
        ${getDinoCornerSVG("wood-corner-bl", "translate(0,44) scale(1,-1)", "translate(17, 25) rotate(-108)", false, `dnf_${seq}_bl`)}
        ${getDinoCornerSVG("wood-corner-br", "translate(44,44) scale(-1,-1)", "translate(27, 25) rotate(162)", true, `dnf_${seq}_br`)}
      </div>`;
  }

  /* 專屬獎章：遠古陽光琥珀圓盾 + 翠綠蕨葉花環 + 恐龍三趾腳印底紋 */
  function getDinoMedalHTML(count) {
    const seq = ++dnMedalSeq;
    const textStr = String(count ?? 0);
    const fontSize = textStr.length >= 3 ? 21 : (textStr.length === 2 ? 26 : 31);
    return `
      <div class="history-medal-badge" aria-label="當日獲得 ${escapeHTML(textStr)} 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <radialGradient id="dnm_${seq}_amber" cx="35%" cy="28%" r="72%">
              <stop offset="0%" stop-color="#fef9c3" />
              <stop offset="35%" stop-color="#facc15" />
              <stop offset="76%" stop-color="#f59e0b" />
              <stop offset="100%" stop-color="#b45309" />
            </radialGradient>
            <linearGradient id="dnm_${seq}_rim" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#86efac" />
              <stop offset="50%" stop-color="#22c55e" />
              <stop offset="100%" stop-color="#15803d" />
            </linearGradient>
          </defs>

          <!-- 底部交叉熱帶葉緞帶 -->
          <path d="M 30 78 L 18 104 L 34 97 L 42 106 L 46 82 Z"
            fill="#22c55e" stroke="#14532d" stroke-width="2" stroke-linejoin="round" />
          <path d="M 66 78 L 78 104 L 62 97 L 54 106 L 50 82 Z"
            fill="#16a34a" stroke="#14532d" stroke-width="2" stroke-linejoin="round" />

          <!-- 外圈翠綠蕨葉環 -->
          <circle cx="48" cy="52" r="37" fill="url(#dnm_${seq}_rim)" stroke="#14532d" stroke-width="2.5" />
          <!-- 四向小葉片凸飾 -->
          <path d="M 10 52 C 4 44, 6 34, 15 36 C 14 42, 13 48, 10 52 Z" fill="#a3e635" stroke="#14532d" stroke-width="1.6" />
          <path d="M 86 52 C 92 44, 90 34, 81 36 C 82 42, 83 48, 86 52 Z" fill="#a3e635" stroke="#14532d" stroke-width="1.6" />
          <path d="M 48 14 C 42 7, 54 7, 48 14 Z" fill="#fef08a" stroke="#14532d" stroke-width="1.5" />

          <!-- 內圈晶透琥珀寶石 -->
          <circle cx="48" cy="52" r="29" fill="url(#dnm_${seq}_amber)" stroke="#92400e" stroke-width="2.2" />
          <!-- 琥珀左上高光 -->
          <path d="M 27 42 C 29 31, 38 25, 50 25 C 40 29, 33 34, 27 42 Z" fill="#ffffff" opacity="0.65" />

          <!-- 淡淡的遠古恐龍三趾腳印底紋 -->
          <g transform="translate(48, 56)" fill="#b45309" opacity="0.22">
            <ellipse cx="0" cy="8" rx="11" ry="8" />
            <ellipse cx="-11" cy="-6" rx="4.5" ry="9" transform="rotate(-22 -11 -6)" />
            <ellipse cx="0" cy="-11" rx="4.8" ry="10" />
            <ellipse cx="11" cy="-6" rx="4.5" ry="9" transform="rotate(22 11 -6)" />
          </g>

          <!-- 當日章數（高對比深琥珀白邊立體字） -->
          <text x="48" y="54" text-anchor="middle" dominant-baseline="central"
            fill="#ffffff" stroke="#78350f" stroke-width="5" paint-order="stroke"
            font-size="${fontSize}" font-weight="900"
            font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">${escapeHTML(textStr)}</text>
        </svg>
      </div>`;
  }

  /* 零章獎章：淺石膏考古化石圓盤 */
  function getDinoZeroMedalHTML() {
    const seq = ++dnMedalSeq;
    return `
      <div class="history-medal-badge history-medal-zero" aria-label="當日獲得 0 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <radialGradient id="dnz_${seq}_stone" cx="35%" cy="30%" r="72%">
              <stop offset="0%" stop-color="#f8faf8" />
              <stop offset="60%" stop-color="#dbe7de" />
              <stop offset="100%" stop-color="#a8bfb0" />
            </radialGradient>
          </defs>
          <path d="M 30 78 L 20 102 L 35 96 L 43 104 L 46 82 Z"
            fill="#9cb5a4" stroke="#476351" stroke-width="2" stroke-linejoin="round" />
          <path d="M 66 78 L 76 102 L 61 96 L 53 104 L 50 82 Z"
            fill="#8ba694" stroke="#476351" stroke-width="2" stroke-linejoin="round" />
          <circle cx="48" cy="52" r="36" fill="#c7d9cc" stroke="#476351" stroke-width="2.4" />
          <circle cx="48" cy="52" r="28" fill="url(#dnz_${seq}_stone)" stroke="#6c8775" stroke-width="2" />
          <g transform="translate(48, 56)" fill="#647d6d" opacity="0.2">
            <ellipse cx="0" cy="8" rx="11" ry="8" />
            <ellipse cx="-11" cy="-6" rx="4.5" ry="9" transform="rotate(-22 -11 -6)" />
            <ellipse cx="0" cy="-11" rx="4.8" ry="10" />
            <ellipse cx="11" cy="-6" rx="4.5" ry="9" transform="rotate(22 11 -6)" />
          </g>
          <text x="48" y="54" text-anchor="middle" dominant-baseline="central"
            fill="#ffffff" stroke="#476351" stroke-width="4.5" paint-order="stroke"
            font-size="30" font-weight="900"
            font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">0</text>
        </svg>
      </div>`;
  }

  function getDinoCornerFlashSVG(idx = 0) {
    const colors = [
      { mid: "#86efac", outer: "#22c55e", star: "#ffffff" },
      { mid: "#fde047", outer: "#f59e0b", star: "#fffbeb" },
      { mid: "#bef264", outer: "#65a30d", star: "#f7fee7" },
      { mid: "#4ade80", outer: "#16a34a", star: "#f0fdf4" }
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
        <path d="M44 10 C49 12, 51 17, 46 21 C42 19, 41 14, 44 10 Z" fill="#4ade80" />
        <circle cx="15" cy="44" r="2.6" fill="#fde047" />
      </svg>`;
  }

  async function drawDinoExportBackground(ctx, width, height, helpers) {
    // 1. 明亮陽光叢林綠漸層底色
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, "#f3fce8");
    bgGrad.addColorStop(0.48, "#e4f8dc");
    bgGrad.addColorStop(1, "#d2f2cb");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. 斜射林間日光束
    ctx.save();
    const sunGrad = ctx.createLinearGradient(0, 0, width * 0.85, height * 0.75);
    sunGrad.addColorStop(0, "rgba(254, 249, 195, 0.56)");
    sunGrad.addColorStop(0.28, "rgba(254, 249, 195, 0.08)");
    sunGrad.addColorStop(0.42, "rgba(255, 255, 255, 0)");
    sunGrad.addColorStop(0.54, "rgba(254, 240, 138, 0.28)");
    sunGrad.addColorStop(0.68, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // 3. 疊加 340x340 熱帶龜背葉與恐龍腳印明亮暗紋
    const tileSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="340" height="340" viewBox="0 0 340 340"><g fill="none"><path d="M22 84 C16 48, 42 20, 78 24 C96 48, 86 78, 56 88 C42 92, 28 90, 22 84 Z" fill="#86efac" opacity="0.34"/><path d="M24 82 Q52 54, 76 28" stroke="#22c55e" stroke-width="1.5" stroke-linecap="round" opacity="0.3"/><path d="M42 64 L54 44 M54 54 L72 52 M36 74 L56 72" stroke="#ebf9e6" stroke-width="2.6" stroke-linecap="round" opacity="0.85"/><g transform="translate(262, 54) rotate(22)" fill="#4ade80" opacity="0.26"><ellipse cx="0" cy="10" rx="10" ry="7.5"/><ellipse cx="-10" cy="-4" rx="4.2" ry="8.5" transform="rotate(-22 -10 -4)"/><ellipse cx="0" cy="-9" rx="4.4" ry="9.5"/><ellipse cx="10" cy="-4" rx="4.2" ry="8.5" transform="rotate(22 10 -4)"/></g><circle cx="126" cy="144" r="16" fill="#fef08a" opacity="0.35"/><circle cx="146" cy="160" r="7" fill="#fde047" opacity="0.3"/><path d="M238 206 C252 174, 282 162, 310 172 C298 198, 272 212, 238 206 Z" fill="#a3e635" opacity="0.28"/><path d="M238 206 Q272 188, 302 176" stroke="#65a30d" stroke-width="1.3" opacity="0.3"/><path d="M256 218 C276 204, 302 204, 318 218 C298 232, 274 232, 256 218 Z" fill="#4ade80" opacity="0.26"/><g transform="translate(86, 268) rotate(-18) scale(0.92)" fill="#84cc16" opacity="0.24"><ellipse cx="0" cy="10" rx="10" ry="7.5"/><ellipse cx="-10" cy="-4" rx="4.2" ry="8.5" transform="rotate(-22 -10 -4)"/><ellipse cx="0" cy="-9" rx="4.4" ry="9.5"/><ellipse cx="10" cy="-4" rx="4.2" ry="8.5" transform="rotate(22 10 -4)"/></g><circle cx="192" cy="286" r="5" fill="#fef08a" opacity="0.5"/><circle cx="210" cy="274" r="3" fill="#4ade80" opacity="0.35"/><path d="M168 62 C176 48, 190 46, 198 56 C188 66, 176 68, 168 62 Z" fill="#bef264" opacity="0.38"/></g></svg>`;
    const tileUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(tileSvg)}`;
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
    tintGrad.addColorStop(0, "rgba(255, 255, 255, 0.24)");
    tintGrad.addColorStop(0.5, "rgba(220, 252, 231, 0.1)");
    tintGrad.addColorStop(1, "rgba(254, 240, 138, 0.16)");
    ctx.fillStyle = tintGrad;
    ctx.fillRect(x, y, w, h);

    helpers.drawRoundRect(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 13.5);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  async function drawDinoExportFrame(ctx, rect, helpers) {
    drawDinoGlassSheen(ctx, rect.x + 11, rect.y + 11, rect.width - 22, rect.height - 22, helpers);

    const wrap = document.createElement("div");
    wrap.innerHTML = getDinoFrameHTML();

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
