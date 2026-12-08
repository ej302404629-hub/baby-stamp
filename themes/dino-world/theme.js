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
        inset: 11px 15px;
        z-index: 1;
        overflow: hidden;
        -webkit-mask-image: radial-gradient(ellipse 34% 28% at 50% 56%, rgba(0, 0, 0, 0.96) 0%, rgba(0, 0, 0, 0.92) 68%, rgba(0, 0, 0, 0.36) 86%, rgba(0, 0, 0, 0) 100%);
        mask-image: radial-gradient(ellipse 34% 28% at 50% 56%, rgba(0, 0, 0, 0.96) 0%, rgba(0, 0, 0, 0.92) 68%, rgba(0, 0, 0, 0.36) 86%, rgba(0, 0, 0, 0) 100%);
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

  /* 三款完整大恐龍骨骼（620×260 原始等比例畫布），用於在化石坑內隨機取景露出局部 */
  function getFullDinoSkeletonSVG(variant, boneGradId) {
    if (variant === 0) {
      // 完整暴龍骨骼（頭骨、脊椎、肋骨、小前爪、骨盆、強壯後腿與長尾）
      return `
        <g fill="url(#${boneGradId})" stroke="#6f3e19" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
          <!-- 頭骨與上下顎利齒 -->
          <path d="M 46 86 C 52 54, 96 34, 152 38 C 176 40, 192 58, 190 82 C 188 102, 168 118, 140 120 L 62 114 C 48 112, 42 100, 46 86 Z" />
          <path d="M 56 126 L 146 124 C 166 122, 178 110, 184 96 L 174 134 C 162 146, 134 150, 96 146 L 62 138 Z" />
          <path d="M 70 115 L 75 125 L 80 115 M 86 116 L 91 126 L 96 116 M 102 117 L 107 127 L 112 117 M 118 118 L 123 127 L 128 118 M 134 118 L 139 126 L 144 118" fill="#c39263" />
          <ellipse cx="144" cy="70" rx="18" ry="15" fill="#8d5326" stroke="#6f3e19" stroke-width="1.8" />
          <ellipse cx="104" cy="74" rx="11" ry="8" fill="#8d5326" stroke="#6f3e19" stroke-width="1.6" />
          <circle cx="72" cy="84" r="5" fill="#8d5326" stroke="#6f3e19" stroke-width="1.5" />
          <!-- 頸椎與背椎 -->
          <rect x="192" y="66" width="16" height="14" rx="4" transform="rotate(10 200 73)" />
          <rect x="212" y="70" width="17" height="14" rx="4" transform="rotate(8 220 77)" />
          <rect x="233" y="74" width="18" height="15" rx="4" transform="rotate(5 242 81)" />
          <rect x="255" y="76" width="18" height="15" rx="4" transform="rotate(3 264 83)" />
          <rect x="277" y="78" width="19" height="15" rx="4" />
          <rect x="300" y="79" width="19" height="15" rx="4" />
          <rect x="323" y="80" width="19" height="15" rx="4" transform="rotate(-2 332 87)" />
          <rect x="346" y="82" width="18" height="15" rx="4" transform="rotate(-4 355 89)" />
          <!-- 弧形肋骨群 -->
          <path d="M 224 84 C 216 108, 218 134, 232 154 L 241 150 C 228 132, 226 108, 233 86 Z" />
          <path d="M 246 88 C 238 114, 242 144, 258 168 L 267 163 C 252 142, 249 114, 256 90 Z" />
          <path d="M 270 90 C 262 118, 266 150, 284 174 L 293 168 C 277 146, 273 118, 280 92 Z" />
          <path d="M 294 92 C 287 120, 291 150, 309 172 L 318 166 C 302 146, 298 120, 304 94 Z" />
          <path d="M 318 93 C 313 118, 316 146, 333 166 L 341 160 C 327 142, 323 118, 328 95 Z" />
          <path d="M 342 95 C 338 116, 342 138, 355 156 L 363 150 C 352 135, 349 116, 352 97 Z" />
          <!-- 小前肢與二趾利爪 -->
          <path d="M 226 112 L 210 144 L 220 148 L 236 116 Z" />
          <path d="M 212 144 L 194 166 L 202 172 L 220 150 Z" />
          <path d="M 196 168 L 176 174 L 198 176 Z" />
          <path d="M 200 172 L 184 186 L 206 178 Z" />
          <!-- 骨盆與強壯後腿＋三趾爪 -->
          <path d="M 366 86 C 392 80, 424 92, 434 114 C 440 128, 422 142, 404 136 C 386 130, 368 114, 366 86 Z" />
          <ellipse cx="406" cy="112" rx="9" ry="7" fill="#8d5326" stroke="#6f3e19" stroke-width="1.6" />
          <path d="M 398 122 L 326 164 L 336 178 L 408 134 Z" />
          <path d="M 326 166 L 372 198 L 362 210 L 316 178 Z" />
          <path d="M 360 202 L 306 208 L 308 216 L 362 210 Z" />
          <path d="M 310 206 L 278 202 L 308 214 Z" />
          <path d="M 310 212 L 276 220 L 310 220 Z" />
          <path d="M 314 218 L 288 232 L 318 224 Z" />
          <!-- 掃尾脊椎群 -->
          <rect x="434" y="114" width="18" height="14" rx="4" transform="rotate(14 443 121)" />
          <rect x="455" y="122" width="17" height="13" rx="4" transform="rotate(16 463 128)" />
          <rect x="475" y="130" width="16" height="12" rx="4" transform="rotate(14 483 136)" />
          <rect x="494" y="137" width="15" height="11" rx="4" transform="rotate(10 501 142)" />
          <rect x="512" y="142" width="14" height="10" rx="3" transform="rotate(6 519 147)" />
          <rect x="529" y="145" width="13" height="9" rx="3" transform="rotate(0 535 149)" />
          <rect x="545" y="145" width="12" height="8" rx="3" transform="rotate(-8 551 149)" />
          <rect x="560" y="142" width="11" height="7" rx="3" transform="rotate(-14 565 145)" />
          <path d="M 573 140 L 594 134 L 575 146 Z" />
        </g>`;
    }
    if (variant === 1) {
      // 完整三角龍骨骼（三犄角頭盾、厚實肋骨、四肢粗腿與漸細尾巴）
      return `
        <g fill="url(#${boneGradId})" stroke="#6f3e19" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
          <!-- 鋸齒頭盾與三支大角 -->
          <path d="M 118 52 C 154 24, 206 38, 212 86 C 216 122, 190 154, 152 152 L 106 146 C 84 144, 70 128, 72 108 C 74 90, 92 68, 118 52 Z" />
          <path d="M 164 34 L 176 18 L 184 38 Z M 186 42 L 204 32 L 202 52 Z M 204 58 L 224 54 L 214 72 Z M 212 82 L 230 84 L 214 96 Z M 210 106 L 226 114 L 206 120 Z" />
          <path d="M 122 68 L 60 36 L 114 82 Z" />
          <path d="M 140 58 L 86 24 L 130 72 Z" />
          <path d="M 86 98 L 62 78 L 76 112 Z" />
          <ellipse cx="148" cy="100" rx="15" ry="12" fill="#8d5326" stroke="#6f3e19" stroke-width="1.8" />
          <ellipse cx="110" cy="112" rx="10" ry="8" fill="#8d5326" stroke="#6f3e19" stroke-width="1.6" />
          <!-- 粗壯背椎 -->
          <rect x="218" y="84" width="18" height="14" rx="4" transform="rotate(-4 227 91)" />
          <rect x="240" y="80" width="19" height="14" rx="4" transform="rotate(-2 249 87)" />
          <rect x="263" y="78" width="20" height="15" rx="4" />
          <rect x="287" y="78" width="20" height="15" rx="4" />
          <rect x="311" y="79" width="20" height="15" rx="4" transform="rotate(2 321 86)" />
          <rect x="335" y="82" width="19" height="15" rx="4" transform="rotate(5 344 89)" />
          <rect x="358" y="86" width="19" height="15" rx="4" transform="rotate(8 367 93)" />
          <!-- 寬厚肋骨群 -->
          <path d="M 244 94 C 236 120, 240 150, 254 172 L 264 168 C 252 148, 248 120, 255 96 Z" />
          <path d="M 268 92 C 260 122, 264 156, 280 180 L 290 175 C 276 152, 272 122, 279 94 Z" />
          <path d="M 294 92 C 288 122, 292 156, 308 180 L 318 175 C 304 152, 300 122, 305 94 Z" />
          <path d="M 320 94 C 314 122, 318 152, 334 174 L 343 169 C 329 148, 326 122, 331 96 Z" />
          <path d="M 344 98 C 340 122, 344 148, 358 168 L 366 162 C 354 144, 351 122, 355 100 Z" />
          <!-- 前肢與後肢粗壯腿骨 -->
          <path d="M 222 106 L 244 150 L 228 158 L 206 114 Z" />
          <path d="M 242 152 L 216 198 L 234 206 L 258 160 Z" />
          <path d="M 206 198 L 240 206 L 234 220 L 198 214 Z" />
          <path d="M 374 96 C 398 96, 424 112, 424 134 C 424 150, 404 158, 386 150 L 372 132 Z" />
          <path d="M 400 136 L 376 178 L 392 186 L 416 144 Z" />
          <path d="M 380 180 L 396 212 L 378 218 L 362 186 Z" />
          <path d="M 358 210 L 400 212 L 394 226 L 352 222 Z" />
          <!-- 尾巴脊椎 -->
          <rect x="428" y="114" width="18" height="13" rx="4" transform="rotate(14 437 120)" />
          <rect x="450" y="122" width="17" height="12" rx="4" transform="rotate(15 458 128)" />
          <rect x="470" y="130" width="16" height="11" rx="4" transform="rotate(14 478 135)" />
          <rect x="490" y="138" width="15" height="10" rx="3" transform="rotate(12 497 143)" />
          <rect x="509" y="144" width="14" height="9" rx="3" transform="rotate(8 516 148)" />
          <rect x="527" y="148" width="13" height="8" rx="3" transform="rotate(4 533 152)" />
          <rect x="544" y="150" width="12" height="7" rx="3" />
          <path d="M 559 151 L 584 150 L 560 157 Z" />
        </g>`;
    }
    // 完整翼龍骨骼（長喙頭冠、細長頸椎、左右展開大翼指骨架與小爪腳）
    return `
      <g fill="url(#${boneGradId})" stroke="#6f3e19" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
        <!-- 長喙頭骨與後伸長頭冠 -->
        <path d="M 46 130 L 170 68 L 264 42 L 194 96 L 160 112 L 46 130 Z" />
        <path d="M 78 144 L 164 114 L 172 126 L 84 152 Z" />
        <ellipse cx="176" cy="88" rx="14" ry="12" fill="#8d5326" stroke="#6f3e19" stroke-width="1.8" />
        <ellipse cx="136" cy="102" rx="12" ry="6" transform="rotate(-24 136 102)" fill="#8d5326" stroke="#6f3e19" stroke-width="1.5" />
        <!-- 頸椎與小胸腔肋骨 -->
        <rect x="198" y="96" width="14" height="11" rx="3" transform="rotate(24 205 101)" />
        <rect x="215" y="104" width="14" height="11" rx="3" transform="rotate(24 222 109)" />
        <rect x="232" y="112" width="15" height="11" rx="3" transform="rotate(22 239 117)" />
        <rect x="250" y="119" width="16" height="12" rx="4" transform="rotate(14 258 125)" />
        <rect x="270" y="124" width="17" height="13" rx="4" transform="rotate(6 278 130)" />
        <rect x="292" y="126" width="17" height="13" rx="4" />
        <path d="M 272 136 C 266 154, 270 172, 282 184 L 290 180 C 279 169, 276 154, 281 138 Z" />
        <path d="M 290 138 C 285 156, 289 174, 302 186 L 310 181 C 298 170, 295 156, 299 140 Z" />
        <path d="M 308 138 C 304 154, 308 170, 319 182 L 326 177 C 316 167, 313 154, 316 140 Z" />
        <!-- 左側折疊翼骨架 -->
        <path d="M 262 134 L 210 144 L 214 154 L 266 144 Z" />
        <path d="M 212 146 L 86 206 L 94 214 L 216 156 Z" />
        <path d="M 214 152 L 188 206 L 198 210 L 222 156 Z" />
        <path d="M 90 210 L 194 204 L 194 212 L 90 216 Z" />
        <path d="M 194 204 L 264 152 L 268 160 L 200 212 Z" />
        <circle cx="212" cy="150" r="7" />
        <circle cx="192" cy="208" r="6" />
        <!-- 右側大幅展開翼骨架 -->
        <path d="M 314 132 L 372 78 L 382 88 L 324 142 Z" />
        <path d="M 378 80 L 494 96 L 492 108 L 376 92 Z" />
        <path d="M 494 98 L 592 178 L 584 186 L 486 108 Z" />
        <path d="M 378 90 L 404 154 L 392 158 L 368 94 Z" />
        <path d="M 398 152 L 490 156 L 490 166 L 396 162 Z" />
        <path d="M 490 156 L 588 180 L 584 188 L 486 166 Z" />
        <path d="M 326 138 L 398 154 L 394 162 L 322 146 Z" />
        <path d="M 492 106 L 486 158 L 494 160 L 500 108 Z" />
        <circle cx="376" cy="84" r="8" />
        <circle cx="492" cy="102" r="7.5" />
        <circle cx="398" cy="156" r="6.5" />
        <!-- 兩隻細長後腳與爪子 -->
        <path d="M 320 154 L 302 188 L 310 192 L 328 158 Z" />
        <path d="M 304 188 L 332 204 L 328 212 L 300 196 Z" />
        <path d="M 328 206 L 304 222 M 330 208 L 316 228 M 332 208 L 330 230" stroke="#c39263" stroke-width="3.2" />
        <path d="M 338 156 L 376 196 L 368 204 L 330 164 Z" />
        <path d="M 374 198 L 404 210 L 400 218 L 370 206 Z" />
        <path d="M 402 212 L 424 206 M 402 214 L 426 218 M 400 216 L 418 228" stroke="#c39263" stroke-width="3.2" />
      </g>`;
  }

  /* 任務泡泡專屬：不規則挖掘化石坑（完整大恐龍隨機座標取景，不壓縮變形、四周埋入土中） */
  function createTaskFossilPitSVG(taskId, idx) {
    const seed = hashString(taskId || `fossil_${idx}`);
    const variant = seed % 3;
    const seq = ++dnFossilSeq;
    const pitGradId = `dnPitFloor_${seq}`;
    const boneGradId = `dnBoneTone_${seq}`;

    // 在完整恐龍 (620×260) 的有效骨架範圍內隨機取一點作為泡泡正中心，超出範圍自動被土遮罩
    const focusX = 155 + ((seed >>> 3) % 311);   // 155 ~ 465
    const focusY = 82 + ((seed >>> 12) % 96);    // 82 ~ 177
    const rotDeg = (((seed >>> 20) % 21) - 10);  // -10° ~ +10°
    const flipX = ((seed >>> 25) & 1) ? -1 : 1;
    const dinoTransform = `translate(160, 52) scale(${flipX}, 1) rotate(${rotDeg}) translate(${-focusX}, ${-focusY})`;

    const pitWallPath = "M 15 15 C 44 10, 66 20, 98 13 C 132 7, 162 19, 198 13 C 232 8, 266 18, 298 12 C 322 9, 336 16, 346 15 C 351 31, 344 48, 349 66 C 352 80, 344 90, 345 98 C 316 103, 286 94, 254 100 C 218 105, 186 95, 152 101 C 118 106, 86 95, 52 100 C 32 103, 22 96, 14 97 C 9 80, 16 62, 11 45 C 8 31, 16 23, 15 15 Z";
    const pitFloorPath = "M 20 20 C 48 15, 69 25, 100 18 C 133 12, 162 24, 198 18 C 231 13, 264 23, 296 17 C 318 14, 332 21, 340 20 C 344 35, 338 50, 343 66 C 345 78, 339 86, 340 93 C 312 97, 284 89, 253 95 C 219 99, 187 90, 153 96 C 120 100, 88 90, 55 95 C 36 97, 27 91, 19 92 C 15 77, 22 61, 17 46 C 14 34, 21 27, 20 20 Z";

    const wrap = document.createElement("div");
    wrap.className = "dn-task-fossil-pit";
    wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML = `
      <!-- 底層：外圈土坡與不規則凹洞坑底 -->
      <svg class="dn-pit-bg" viewBox="0 0 360 112" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="${pitGradId}" cx="50%" cy="50%" r="62%">
            <stop offset="0%" stop-color="#985b2c" />
            <stop offset="68%" stop-color="#8b5124" />
            <stop offset="100%" stop-color="#744019" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width="360" height="112" fill="#be7538" />
        <path d="M 0 13 C 42 5, 86 14, 134 8 C 188 3, 236 14, 288 8 C 322 5, 342 12, 360 11 L 360 0 L 0 0 Z" fill="#d28a4c" opacity="0.58" />
        <path d="${pitWallPath}" fill="#6b3915" />
        <path d="${pitFloorPath}" fill="url(#${pitGradId})" />
      </svg>

      <!-- 中層：等比例完整大恐龍（隨機位移取景、四周漸層埋入土中，絕不變形） -->
      <div class="dn-pit-fossil-mask">
        <svg class="dn-pit-fossil-svg" viewBox="0 0 320 104" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="${boneGradId}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#c39263" />
              <stop offset="55%" stop-color="#b48050" />
              <stop offset="100%" stop-color="#9e6b3d" />
            </linearGradient>
          </defs>
          <g transform="${dinoTransform}">
            ${getFullDinoSkeletonSVG(variant, boneGradId)}
          </g>
        </svg>
      </div>

      <!-- 頂層：不規則坑緣覆土陰影與周圍小石礫 -->
      <svg class="dn-pit-fg" viewBox="0 0 360 112" preserveAspectRatio="none" aria-hidden="true">
        <path d="M 19 19 C 47 14, 68 24, 99 17 C 132 11, 162 23, 198 17 C 231 12, 264 22, 296 16 C 318 13, 332 20, 341 19"
          fill="none" stroke="#5b2f10" stroke-width="3.4" opacity="0.52" />
        <ellipse cx="14" cy="17" rx="6.5" ry="4" transform="rotate(-18 14 17)" fill="#a87d56" stroke="#6b3b17" stroke-width="1.2" />
        <ellipse cx="148" cy="8" rx="5.6" ry="3.2" transform="rotate(8 148 8)" fill="#9f744f" stroke="#6b3b17" stroke-width="1.1" />
        <ellipse cx="268" cy="9" rx="4.6" ry="2.8" transform="rotate(-12 268 9)" fill="#a87d56" stroke="#6b3b17" stroke-width="1" />
        <ellipse cx="345" cy="17" rx="5.2" ry="3.2" transform="rotate(14 345 17)" fill="#a87d56" stroke="#6b3b17" stroke-width="1.1" />
        <ellipse cx="22" cy="99" rx="5.8" ry="3.3" transform="rotate(12 22 99)" fill="#9c714c" stroke="#6b3b17" stroke-width="1.1" />
        <ellipse cx="206" cy="103" rx="5" ry="2.9" transform="rotate(-6 206 103)" fill="#a87d56" stroke="#6b3b17" stroke-width="1" />
        <ellipse cx="332" cy="99" rx="6.5" ry="3.8" transform="rotate(-14 332 99)" fill="#a87d56" stroke="#6b3b17" stroke-width="1.2" />
        <circle cx="88" cy="7" r="2.1" fill="#7c451b" opacity="0.65" />
        <circle cx="288" cy="103" r="2.2" fill="#7c451b" opacity="0.65" />
        <circle cx="351" cy="58" r="2.5" fill="#9c714c" stroke="#6b3b17" stroke-width="0.9" />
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
