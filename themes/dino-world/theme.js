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

      /* === 當日任務卡邊角：斜插在土坡上的考古小鏟子 === */
      .dn-task-sprout-svg {
        display: none;
        position: absolute;
        top: -14px;
        left: 11px;
        width: 30px;
        height: 28px;
        pointer-events: none;
        z-index: 3;
        overflow: visible;
        filter: drop-shadow(0 2px 2px rgba(62, 30, 8, 0.38));
      }
      html[data-theme="dino-world"] #task-wall-list > .task-item:not(.achievement-task):not(.past-task):not(.edit-mode-item) > .dn-task-sprout-svg {
        display: block;
      }
      /* === 任務泡泡底層：不規則挖掘化石坑與等比例半埋恐龍骨骼 === */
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

  /* 任務卡片左上角邊緣的考古小鏟子（斜插在化石坑土坡上） */
  function createTaskSproutSVG(taskId, idx) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "dn-task-sprout-svg");
    svg.setAttribute("viewBox", "0 0 32 30");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = `
      <g transform="translate(16, 15) rotate(-32) translate(-16, -15)">
        <!-- D 型木頭握把與木柄 -->
        <path d="M 12.2 2.4 L 19.8 2.4 C 21 2.4, 21.6 3.2, 21.4 4.4 L 20.4 7.4 C 20 8.3, 19.2 8.7, 18.2 8.7 L 13.8 8.7 C 12.8 8.7, 12 8.3, 11.6 7.4 L 10.6 4.4 C 10.4 3.2, 11 2.4, 12.2 2.4 Z"
          fill="#d97706" stroke="#5c2d0c" stroke-width="1.5" stroke-linejoin="round" />
        <rect x="13.8" y="4.5" width="4.4" height="2.4" rx="1" fill="#ebf9e6" stroke="#5c2d0c" stroke-width="0.9" />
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

  /* 三款完整直向大恐龍骨骼（320×420 原始畫布，上中下各 140 高，連續 3 個泡泡拼成一隻完整恐龍） */
  function getFullDinoSkeletonSVG(species, boneGradId) {
    if (species === 0) {
      // 0: 直向暴龍（上段：大頭骨與牙齒；中段：背椎肋骨、前爪與彎曲後腿；下段：骨盆與長尾）
      return `
        <g fill="url(#${boneGradId})" stroke="#6b4214" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">
          <!-- 上段：暴龍頭骨 -->
          <path d="M 164 20 C 190 18, 224 46, 232 92 C 236 116, 224 134, 202 136 C 184 138, 174 124, 172 104 L 154 44 C 150 30, 154 21, 164 20 Z" />
          <path d="M 136 46 L 166 114 C 172 128, 184 134, 198 134 L 168 136 C 154 134, 142 118, 134 94 L 128 54 Z" />
          <!-- 上下顎尖牙 -->
          <path d="M 154 46 L 145 51 L 157 55 M 158 58 L 149 63 L 161 67 M 162 70 L 153 75 L 165 79 M 166 82 L 157 87 L 169 91 M 170 94 L 162 98 L 172 102" fill="#c3954c" />
          <ellipse cx="204" cy="100" rx="14" ry="17" transform="rotate(-12 204 100)" fill="#8e5a16" stroke="#6b4214" stroke-width="1.7" />
          <ellipse cx="192" cy="64" rx="9" ry="12" transform="rotate(-18 192 64)" fill="#8e5a16" stroke="#6b4214" stroke-width="1.6" />
          <ellipse cx="176" cy="36" rx="5" ry="7" transform="rotate(-24 176 36)" fill="#8e5a16" stroke="#6b4214" stroke-width="1.4" />
          <!-- 頸椎與背椎（貫穿上中段） -->
          <rect x="196" y="136" width="14" height="12" rx="4" transform="rotate(14 203 142)" />
          <rect x="192" y="151" width="15" height="13" rx="4" transform="rotate(10 199 157)" />
          <rect x="188" y="167" width="16" height="13" rx="4" transform="rotate(6 196 173)" />
          <rect x="185" y="183" width="16" height="14" rx="4" transform="rotate(2 193 190)" />
          <rect x="184" y="200" width="16" height="14" rx="4" />
          <rect x="183" y="217" width="16" height="14" rx="4" transform="rotate(-2 191 224)" />
          <rect x="182" y="234" width="16" height="14" rx="4" transform="rotate(-6 190 241)" />
          <rect x="179" y="251" width="16" height="14" rx="4" transform="rotate(-10 187 258)" />
          <!-- 弧形肋骨群 -->
          <path d="M 188 168 C 166 164, 146 166, 132 174 L 136 181 C 148 174, 167 172, 187 176 Z" />
          <path d="M 185 184 C 160 180, 138 184, 122 194 L 126 202 C 141 193, 161 189, 184 193 Z" />
          <path d="M 184 201 C 158 198, 136 203, 120 214 L 125 222 C 140 212, 160 207, 184 210 Z" />
          <path d="M 183 218 C 158 216, 138 221, 124 232 L 129 239 C 142 230, 160 225, 183 227 Z" />
          <path d="M 182 235 C 160 234, 143 239, 132 248 L 137 255 C 147 247, 162 243, 181 244 Z" />
          <!-- 前肢小手與利爪 -->
          <path d="M 182 172 L 146 166 L 144 174 L 180 180 Z" />
          <path d="M 146 168 L 124 156 L 120 163 L 143 175 Z" />
          <path d="M 122 158 L 106 146 L 118 162 Z M 120 162 L 102 158 L 119 166 Z" />
          <!-- 強壯彎曲後腿與三趾大爪 -->
          <path d="M 164 268 C 176 266, 192 274, 190 288 C 188 302, 170 308, 156 300 C 146 294, 146 272, 164 268 Z" />
          <ellipse cx="170" cy="288" rx="6" ry="8" fill="#8e5a16" stroke="#6b4214" stroke-width="1.5" />
          <path d="M 156 276 L 122 214 L 112 220 L 146 282 Z" />
          <path d="M 122 216 L 94 246 L 102 254 L 130 224 Z" />
          <path d="M 96 244 L 84 206 L 92 204 L 104 242 Z" />
          <path d="M 86 206 L 76 184 L 90 202 Z M 90 205 L 88 180 L 95 204 Z M 94 206 L 102 186 L 99 208 Z" />
          <!-- 下段：向左弧彎長尾椎 -->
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
      // 1: 直向三角龍（上段：三犄角與扇形頭盾；中段：背椎肋骨與粗前腿；下段：後腿骨盆與尾巴）
      return `
        <g fill="url(#${boneGradId})" stroke="#6b4214" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">
          <!-- 上段：三角龍頭骨、三犄角與鋸齒頭盾 -->
          <path d="M 142 54 C 174 42, 224 62, 232 104 C 238 134, 212 152, 184 148 L 146 130 C 128 118, 120 92, 128 70 Z" />
          <path d="M 186 58 L 222 22 L 198 66 Z" />
          <path d="M 200 72 L 234 46 L 208 82 Z" />
          <path d="M 146 60 L 140 38 L 158 56 Z" />
          <path d="M 226 94 L 242 92 L 232 108 Z M 230 112 L 246 118 L 228 126 Z M 220 132 L 234 144 L 212 144 Z M 202 144 L 210 158 L 192 150 Z" />
          <ellipse cx="174" cy="96" rx="11" ry="13" fill="#8e5a16" stroke="#6b4214" stroke-width="1.7" />
          <ellipse cx="152" cy="76" rx="7" ry="9" fill="#8e5a16" stroke="#6b4214" stroke-width="1.5" />
          <!-- 左上伸出前掌 -->
          <path d="M 134 134 L 106 112 L 100 120 L 128 142 Z" />
          <path d="M 102 114 L 88 106 L 96 122 Z" />
          <!-- 中段：背椎與寬厚肋骨群 -->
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
          <!-- 中左粗壯前腿與腳掌 -->
          <path d="M 164 166 L 134 184 L 126 174 L 156 156 Z" />
          <path d="M 132 182 L 94 166 L 88 176 L 126 192 Z" />
          <path d="M 92 162 L 80 158 L 84 180 L 96 178 Z" />
          <!-- 下段：骨盆、粗壯後腿與向下漸細尾椎 -->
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
    // 2: 直向翼手龍（上段：朝上長喙頭冠與左上翼骨；中段：頸椎、胸肋與爪手；下段：向下大展翼與後爪）
    return `
      <g fill="url(#${boneGradId})" stroke="#6b4214" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">
        <!-- 上段：長喙頭骨與後伸長頭冠 -->
        <path d="M 166 18 L 222 106 L 244 166 L 198 118 L 182 96 L 166 18 Z" />
        <path d="M 148 40 L 182 100 L 170 106 L 140 46 Z" />
        <ellipse cx="204" cy="108" rx="11" ry="13" fill="#8e5a16" stroke="#6b4214" stroke-width="1.7" />
        <ellipse cx="188" cy="76" rx="6" ry="11" transform="rotate(-24 188 76)" fill="#8e5a16" stroke="#6b4214" stroke-width="1.5" />
        <!-- 左上折疊翼骨 -->
        <path d="M 156 166 L 122 132 L 114 140 L 148 174 Z" />
        <path d="M 118 134 L 106 42 L 116 42 L 128 134 Z" />
        <path d="M 108 44 L 146 116 L 138 122 L 102 48 Z" />
        <path d="M 144 118 L 162 162 L 154 166 L 136 122 Z" />
        <circle cx="122" cy="136" r="6" />
        <circle cx="142" cy="120" r="5.5" />
        <!-- 中段：細長頸椎與胸肋骨 -->
        <rect x="184" y="124" width="11" height="12" rx="3" transform="rotate(24 189 130)" />
        <rect x="176" y="139" width="12" height="12" rx="3" transform="rotate(22 182 145)" />
        <rect x="168" y="155" width="13" height="12" rx="3" transform="rotate(14 174 161)" />
        <rect x="164" y="172" width="14" height="13" rx="4" transform="rotate(4 171 178)" />
        <rect x="164" y="190" width="14" height="13" rx="4" />
        <rect x="166" y="208" width="14" height="13" rx="4" transform="rotate(-6 173 214)" />
        <path d="M 164 176 C 146 174, 134 182, 130 194 L 137 196 C 141 187, 150 182, 164 183 Z" />
        <path d="M 164 192 C 146 191, 134 199, 130 212 L 137 214 C 141 204, 150 198, 165 199 Z" />
        <path d="M 166 208 C 150 208, 138 216, 135 226 L 142 228 C 145 220, 154 215, 167 215 Z" />
        <!-- 中左與下左細長爪足 -->
        <path d="M 148 214 L 116 208 L 114 215 L 146 221 Z" />
        <path d="M 114 210 L 96 202 M 114 212 L 94 214 M 115 214 L 100 224" stroke="#c3954c" stroke-width="2.8" />
        <path d="M 152 246 L 118 282 L 124 288 L 158 252 Z" />
        <path d="M 120 284 L 98 284 M 120 286 L 100 296 M 122 288 L 108 306" stroke="#c3954c" stroke-width="2.8" />
        <!-- 下段：向下大幅展開的長翼三角骨架 -->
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

  /* 任務泡泡專屬：依最後一張圖造型繪製的挖掘化石坑（依直向順序 3 個泡泡拼出一隻完整恐龍） */
  function createTaskFossilPitSVG(dinoSlot) {
    const species = Math.floor(dinoSlot / 3) % 3; // 0: 暴龍, 1: 三角龍, 2: 翼手龍
    const part = dinoSlot % 3;                    // 0: 上段, 1: 中段, 2: 下段
    const seq = ++dnFossilSeq;
    const pitGradId = `dnPitFloor_${seq}`;
    const boneGradId = `dnBoneTone_${seq}`;
    const sliceY = part * 140;

    // 貼近參考圖的多段不規則凹洞輪廓（外斜坡壁 + 深內陰影壁 + 暖土黃坑底）
    const outerSlopePath = "M 18 14 C 52 7, 84 19, 126 11 C 168 4, 208 18, 250 10 C 288 4, 318 16, 342 13 C 349 32, 341 52, 347 72 C 351 86, 343 96, 341 100 C 306 107, 268 95, 228 102 C 188 109, 146 95, 104 102 C 66 108, 36 96, 17 99 C 9 82, 18 62, 12 42 C 9 28, 16 20, 18 14 Z";
    const innerRimPath = "M 24 20 C 56 13, 88 25, 128 17 C 168 10, 208 23, 248 16 C 284 10, 314 21, 336 19 C 342 36, 335 54, 340 71 C 344 83, 337 91, 335 94 C 302 100, 266 89, 228 96 C 189 102, 148 89, 108 96 C 72 101, 42 90, 24 93 C 17 78, 25 60, 19 42 C 17 31, 22 25, 24 20 Z";
    const pitFloorPath = "M 30 25 C 62 19, 92 29, 130 22 C 169 16, 208 28, 246 21 C 280 16, 309 25, 330 24 C 335 39, 329 55, 334 70 C 337 80, 331 86, 329 89 C 298 94, 264 85, 227 91 C 190 96, 150 85, 112 91 C 78 95, 48 86, 30 88 C 24 75, 31 59, 26 43 C 24 34, 28 29, 30 25 Z";

    const wrap = document.createElement("div");
    wrap.className = "dn-task-fossil-pit";
    wrap.dataset.slot = String(dinoSlot);
    wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML = `
      <!-- 底層：多層起伏土坡與暖土黃坑底 -->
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

      <!-- 中層：等比例直向大恐龍切片（中心一圈露出，四周 10px 短距淡出埋入土中） -->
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

      <!-- 頂層：坑緣覆土陰影與參考圖配置的小石礫 -->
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


  function syncTodayTaskSprouts() {
    if (document.documentElement.dataset.theme !== "dino-world") return;
    const listEl = document.getElementById("task-wall-list");
    if (!listEl) return;

    const items = [...listEl.children].filter(
      (el) => el.classList && el.classList.contains("task-item")
    );
    let dinoSlot = 0;
    items.forEach((item, idx) => {
      const taskId = item.dataset.taskId || `row_${idx}`;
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
