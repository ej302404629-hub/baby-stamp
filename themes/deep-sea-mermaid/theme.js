(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  const THEME_ID = "deep-sea-mermaid";
  let frameSeq = 0;
  let medalSeq = 0;
  let flashSeq = 0;
  let shellSeq = 0;
  let runtimeInitialized = false;
  let themeObserver = null;
  let domObserver = null;

  function escapeHTML(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function isThemeActive() {
    return document.documentElement.getAttribute("data-theme") === THEME_ID;
  }

  function ensureThemeStyle() {
    let style = document.getElementById(`${THEME_ID}-anim-style`);
    if (!style) {
      style = document.createElement("style");
      style.id = `${THEME_ID}-anim-style`;
      document.head.appendChild(style);
    }
    style.textContent = `
      /* ---------- 眨眼貝殼設定按鈕 ---------- */
      html[data-theme="${THEME_ID}"] #btn-open-settings {
        background: transparent !important;
        border-color: transparent !important;
        box-shadow: none !important;
        padding: 2px !important;
        overflow: visible !important;
      }
      html[data-theme="${THEME_ID}"] #btn-open-settings > svg:not(.mermaid-shell-icon),
      html[data-theme="${THEME_ID}"] .inline-gear-icon > svg:not(.mermaid-shell-icon) {
        display: none !important;
      }
      html[data-theme="${THEME_ID}"] .mermaid-shell-icon {
        display: block;
        width: 34px;
        height: 34px;
        overflow: visible;
        filter: drop-shadow(0 3px 8px rgba(45, 212, 191, 0.45));
        transition: transform 0.25s ease;
      }
      html[data-theme="${THEME_ID}"] .inline-gear-icon .mermaid-shell-icon {
        width: 20px;
        height: 20px;
        display: inline-block;
        vertical-align: middle;
      }
      html[data-theme="${THEME_ID}"] #btn-open-settings:hover .mermaid-shell-icon {
        transform: scale(1.08) rotate(-4deg);
      }
      html[data-theme="${THEME_ID}"] .mermaid-shell-eye {
        transform-box: fill-box;
        transform-origin: center;
        animation: mermaidShellBlink 4.6s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .mermaid-shell-pearl {
        animation: mermaidPearlGlow 3.2s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .mermaid-shell-bubble {
        animation: mermaidTinyBubble 3.8s ease-in-out infinite;
      }

      /* ---------- 畫框珍珠與珊瑚微動畫 ---------- */
      html[data-theme="${THEME_ID}"] .mermaid-frame-anim .mermaid-coral-sway {
        transform-box: fill-box;
        transform-origin: bottom center;
        animation: mermaidCoralSway 5.5s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .mermaid-frame-anim .mermaid-pearl-twinkle {
        animation: mermaidPearlGlow 3.6s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .achievement-export-frame .mermaid-coral-sway,
      html[data-theme="${THEME_ID}"] .achievement-export-frame .mermaid-pearl-twinkle,
      html[data-theme="${THEME_ID}"] body.midnight-lock .mermaid-shell-eye,
      html[data-theme="${THEME_ID}"] body.midnight-lock .mermaid-coral-sway,
      html[data-theme="${THEME_ID}"] body.midnight-lock .mermaid-pearl-twinkle,
      html[data-theme="${THEME_ID}"] body.midnight-lock .mermaid-shell-bubble {
        animation: none !important;
      }

      /* ---------- 簡易目標模式與深色對比修正 ---------- */
      html[data-theme="${THEME_ID}"] .simple-mode-bar {
        background: rgba(9, 32, 62, 0.88);
        border: 1px solid rgba(94, 234, 212, 0.3);
        color: #ecfeff;
      }
      html[data-theme="${THEME_ID}"] .simple-mode-title {
        color: #f0fdfa;
      }
      html[data-theme="${THEME_ID}"] .simple-goal-card {
        background: linear-gradient(145deg, rgba(13, 44, 82, 0.92), rgba(16, 52, 92, 0.88));
        border: 1px solid rgba(94, 234, 212, 0.34);
        color: #ecfeff;
      }
      html[data-theme="${THEME_ID}"] .simple-stamp-grid {
        background: rgba(6, 22, 44, 0.62);
        border: 1px solid rgba(94, 234, 212, 0.22);
      }
      html[data-theme="${THEME_ID}"] .simple-stamp-box {
        background: rgba(10, 34, 64, 0.78);
        border-color: rgba(94, 234, 212, 0.34);
        color: #a5d8e8;
      }
      html[data-theme="${THEME_ID}"] .simple-stamp-box.is-next {
        border-color: #ff7eb6;
        box-shadow: 0 0 12px rgba(255, 126, 182, 0.45);
        color: #fde047;
      }
      html[data-theme="${THEME_ID}"] .mode-switch-arrow {
        background: rgba(14, 48, 86, 0.88);
        border: 1px solid rgba(94, 234, 212, 0.35);
        color: #99f6e4;
      }
      html[data-theme="${THEME_ID}"] .ach-filter-bar,
      html[data-theme="${THEME_ID}"] .ach-filter-wrap {
        background: rgba(7, 25, 48, 0.76);
        border-color: rgba(94, 234, 212, 0.24);
      }
      html[data-theme="${THEME_ID}"] .ach-filter-btn {
        background: rgba(13, 42, 78, 0.82);
        border-color: rgba(94, 234, 212, 0.28);
        color: #bae6fd;
      }
      html[data-theme="${THEME_ID}"] .ach-filter-btn.active {
        background: linear-gradient(135deg, #14b8a6, #0ea5e9);
        color: #ffffff;
        border-color: transparent;
      }
      html[data-theme="${THEME_ID}"] .modal-box input:not([type="checkbox"]):not([type="radio"]):not([type="color"]),
      html[data-theme="${THEME_ID}"] .modal-box select,
      html[data-theme="${THEME_ID}"] .modal-box textarea {
        background: rgba(6, 22, 44, 0.85);
        color: #ecfeff;
        border: 1px solid rgba(94, 234, 212, 0.35);
      }
      html[data-theme="${THEME_ID}"] .modal-box table {
        color: #ecfeff;
      }
      html[data-theme="${THEME_ID}"] .modal-box th,
      html[data-theme="${THEME_ID}"] .modal-box td {
        border-color: rgba(94, 234, 212, 0.2);
      }
      html[data-theme="${THEME_ID}"] .modal-box [style*="color:#64748b"],
      html[data-theme="${THEME_ID}"] .modal-box [style*="color: #64748b"],
      html[data-theme="${THEME_ID}"] .modal-box [style*="color:#475569"],
      html[data-theme="${THEME_ID}"] .modal-box [style*="color: #475569"],
      html[data-theme="${THEME_ID}"] .modal-box [style*="color:#6b7280"],
      html[data-theme="${THEME_ID}"] .modal-box [style*="color: #6b7280"] {
        color: #a5d8e8 !important;
      }

      @keyframes mermaidShellBlink {
        0%, 44%, 52%, 100% { transform: scaleY(1); }
        47%, 49% { transform: scaleY(0.12); }
      }
      @keyframes mermaidPearlGlow {
        0%, 100% { opacity: 0.88; }
        50% { opacity: 1; filter: drop-shadow(0 0 4px rgba(255, 247, 237, 0.9)); }
      }
      @keyframes mermaidTinyBubble {
        0%, 100% { transform: translateY(0); opacity: 0.45; }
        50% { transform: translateY(-2.5px); opacity: 0.95; }
      }
      @keyframes mermaidCoralSway {
        0%, 100% { transform: rotate(0deg); }
        50% { transform: rotate(2.6deg); }
      }

      @media (prefers-reduced-motion: reduce) {
        html[data-theme="${THEME_ID}"] .mermaid-shell-eye,
        html[data-theme="${THEME_ID}"] .mermaid-shell-pearl,
        html[data-theme="${THEME_ID}"] .mermaid-shell-bubble,
        html[data-theme="${THEME_ID}"] .mermaid-coral-sway,
        html[data-theme="${THEME_ID}"] .mermaid-pearl-twinkle {
          animation: none !important;
        }
      }
    `;
  }

  function createBlinkingShellSVG() {
    const id = ++shellSeq;
    return `
      <svg class="mermaid-shell-icon" viewBox="0 0 48 48" aria-hidden="true">
        <defs>
          <linearGradient id="ms_shell_top_${id}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#ffd1e8"/>
            <stop offset="50%" stop-color="#ff8ec7"/>
            <stop offset="100%" stop-color="#a855f7"/>
          </linearGradient>
          <linearGradient id="ms_shell_in_${id}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1e3a6d"/>
            <stop offset="100%" stop-color="#0f2547"/>
          </linearGradient>
          <radialGradient id="ms_pearl_${id}" cx="35%" cy="32%" r="65%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="55%" stop-color="#fff1f2"/>
            <stop offset="100%" stop-color="#bae6fd"/>
          </radialGradient>
        </defs>
        <!-- 小氣泡 -->
        <circle class="mermaid-shell-bubble" cx="40" cy="9" r="2.2" fill="none" stroke="#99f6e4" stroke-width="1.2"/>
        <circle class="mermaid-shell-bubble" cx="9" cy="11" r="1.6" fill="none" stroke="#bae6fd" stroke-width="1.1"/>
        <!-- 上扇貝殼 -->
        <path d="M7 27 C7 14 15 8 24 8 C33 8 41 14 41 27 L36 33 L12 33 Z"
              fill="url(#ms_shell_top_${id})" stroke="#fff7ed" stroke-width="1.5" stroke-linejoin="round"/>
        <!-- 貝殼扇紋 -->
        <path d="M24 9 L24 27 M17 11 L20 27 M31 11 L28 27 M11 16 L16 27 M37 16 L32 27"
              stroke="rgba(255,255,255,0.45)" stroke-width="1.1" stroke-linecap="round"/>
        <!-- 張開的貝殼內腔 -->
        <ellipse cx="24" cy="31" rx="14.5" ry="7.2" fill="url(#ms_shell_in_${id})" stroke="#5eead4" stroke-width="1.3"/>
        <!-- 發光珍珠 -->
        <circle class="mermaid-shell-pearl" cx="24" cy="30.5" r="5.3" fill="url(#ms_pearl_${id})" stroke="#fde68a" stroke-width="0.9"/>
        <circle cx="22.3" cy="28.8" r="1.4" fill="#ffffff" opacity="0.95"/>
        <!-- 下唇緣 -->
        <path d="M10 33 Q24 41 38 33 Q33 41 24 41 Q15 41 10 33 Z"
              fill="#f472b6" stroke="#fff7ed" stroke-width="1.2"/>
        <!-- 會眨眼的可愛眼睛 -->
        <g class="mermaid-shell-eye">
          <ellipse cx="18.2" cy="21.5" rx="2.1" ry="2.5" fill="#0f172a"/>
          <circle cx="17.5" cy="20.6" r="0.8" fill="#ffffff"/>
        </g>
        <g class="mermaid-shell-eye">
          <ellipse cx="29.8" cy="21.5" rx="2.1" ry="2.5" fill="#0f172a"/>
          <circle cx="29.1" cy="20.6" r="0.8" fill="#ffffff"/>
        </g>
        <!-- 小腮紅 -->
        <ellipse cx="14.2" cy="24.2" rx="2" ry="1.1" fill="#fecdd3" opacity="0.75"/>
        <ellipse cx="33.8" cy="24.2" rx="2" ry="1.1" fill="#fecdd3" opacity="0.75"/>
      </svg>`;
  }

  function mountShellIcons() {
    if (!isThemeActive()) return;
    const targets = [
      document.getElementById("btn-open-settings"),
      ...document.querySelectorAll(".inline-gear-icon")
    ].filter(Boolean);

    targets.forEach((btn) => {
      if (!btn.querySelector(".mermaid-shell-icon")) {
        btn.insertAdjacentHTML("beforeend", createBlinkingShellSVG());
      }
    });
  }

  function unmountShellIcons() {
    document.querySelectorAll(".mermaid-shell-icon").forEach((el) => el.remove());
  }

  function getCornerCoralSVG(seq, flipX, flipY) {
    const sx = flipX ? -1 : 1;
    const sy = flipY ? -1 : 1;
    const tx = flipX ? 44 : 0;
    const ty = flipY ? 44 : 0;
    return `
      <defs>
        <linearGradient id="mc_coral_p_${seq}" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stop-color="#e11d48"/>
          <stop offset="55%" stop-color="#ff7eb6"/>
          <stop offset="100%" stop-color="#fbcfe8"/>
        </linearGradient>
        <linearGradient id="mc_coral_t_${seq}" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stop-color="#0f766e"/>
          <stop offset="55%" stop-color="#2dd4bf"/>
          <stop offset="100%" stop-color="#99f6e4"/>
        </linearGradient>
        <radialGradient id="mc_pearl_${seq}" cx="35%" cy="32%" r="68%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="60%" stop-color="#fff7ed"/>
          <stop offset="100%" stop-color="#bae6fd"/>
        </radialGradient>
      </defs>
      <g transform="translate(${tx} ${ty}) scale(${sx} ${sy})">
        <!-- 水青珊瑚枝 -->
        <g class="mermaid-coral-sway">
          <path d="M10 34 C9 25 11 19 6 12 C9 15 11 17 13 21 C14 14 18 10 21 5 C20 11 18 15 17 20 C21 17 25 16 29 14 C24 19 20 22 17 27 Z"
                fill="url(#mc_coral_t_${seq})" stroke="#ccfbf1" stroke-width="0.9" stroke-linejoin="round"/>
          <!-- 粉紅珊瑚枝 -->
          <path d="M6 16 C12 13 18 14 25 10 C22 14 19 16 15 18 C22 18 28 19 35 16 C29 21 23 23 16 22 C13 26 11 30 9 36 C7 29 7 23 6 16 Z"
                fill="url(#mc_coral_p_${seq})" stroke="#ffe4e6" stroke-width="0.9" stroke-linejoin="round"/>
        </g>
        <!-- 貝殼角座 -->
        <circle cx="13" cy="13" r="6.6" fill="#0e3a66" stroke="#5eead4" stroke-width="1.3"/>
        <!-- 主珍珠 -->
        <circle class="mermaid-pearl-twinkle" cx="13" cy="13" r="4.8" fill="url(#mc_pearl_${seq})" stroke="#fde68a" stroke-width="0.8"/>
        <circle cx="11.4" cy="11.4" r="1.4" fill="#ffffff"/>
        <!-- 裝飾小珍珠 -->
        <circle cx="22.5" cy="10.5" r="2.6" fill="url(#mc_pearl_${seq})" stroke="#99f6e4" stroke-width="0.7"/>
        <circle cx="10.5" cy="22.5" r="2.6" fill="url(#mc_pearl_${seq})" stroke="#99f6e4" stroke-width="0.7"/>
        <!-- 小氣泡 -->
        <circle cx="29" cy="6" r="1.8" fill="none" stroke="#bae6fd" stroke-width="1"/>
        <circle cx="6" cy="29" r="1.5" fill="none" stroke="#99f6e4" stroke-width="1"/>
      </g>`;
  }

  function getFrameHTML(context = "history") {
    ensureThemeStyle();
    const seq = ++frameSeq;
    const isAnimated = context === "history";
    const animClass = isAnimated ? " mermaid-frame-anim" : "";

    return `
      <div class="history-glass-layer" aria-hidden="true"></div>
      <div class="history-wood-frame${animClass}" aria-hidden="true">
        <svg class="wood-rail-top" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="mr_h_${seq}" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#0f4c75"/>
              <stop offset="30%" stop-color="#14b8a6"/>
              <stop offset="50%" stop-color="#38bdf8"/>
              <stop offset="70%" stop-color="#f472b6"/>
              <stop offset="100%" stop-color="#0f4c75"/>
            </linearGradient>
          </defs>
          <rect x="0" y="2" width="300" height="14" rx="5" fill="url(#mr_h_${seq})" stroke="#99f6e4" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
          <path d="M0 9 Q15 4 30 9 T60 9 T90 9 T120 9 T150 9 T180 9 T210 9 T240 9 T270 9 T300 9"
                fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
          <g class="mermaid-pearl-twinkle">
            <circle cx="50" cy="9" r="3" fill="#fff7ed" stroke="#bae6fd" stroke-width="0.7" vector-effect="non-scaling-stroke"/>
            <circle cx="100" cy="9" r="3" fill="#fff7ed" stroke="#fbcfe8" stroke-width="0.7" vector-effect="non-scaling-stroke"/>
            <circle cx="150" cy="9" r="3.4" fill="#ffffff" stroke="#fde68a" stroke-width="0.8" vector-effect="non-scaling-stroke"/>
            <circle cx="200" cy="9" r="3" fill="#fff7ed" stroke="#fbcfe8" stroke-width="0.7" vector-effect="non-scaling-stroke"/>
            <circle cx="250" cy="9" r="3" fill="#fff7ed" stroke="#bae6fd" stroke-width="0.7" vector-effect="non-scaling-stroke"/>
          </g>
        </svg>

        <svg class="wood-rail-bottom" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="mr_hb_${seq}" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#0f4c75"/>
              <stop offset="30%" stop-color="#f472b6"/>
              <stop offset="50%" stop-color="#38bdf8"/>
              <stop offset="70%" stop-color="#14b8a6"/>
              <stop offset="100%" stop-color="#0f4c75"/>
            </linearGradient>
          </defs>
          <rect x="0" y="2" width="300" height="14" rx="5" fill="url(#mr_hb_${seq})" stroke="#99f6e4" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
          <path d="M0 9 Q15 14 30 9 T60 9 T90 9 T120 9 T150 9 T180 9 T210 9 T240 9 T270 9 T300 9"
                fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
          <g class="mermaid-pearl-twinkle">
            <circle cx="50" cy="9" r="3" fill="#fff7ed" stroke="#fbcfe8" stroke-width="0.7" vector-effect="non-scaling-stroke"/>
            <circle cx="100" cy="9" r="3" fill="#fff7ed" stroke="#bae6fd" stroke-width="0.7" vector-effect="non-scaling-stroke"/>
            <circle cx="150" cy="9" r="3.4" fill="#ffffff" stroke="#fde68a" stroke-width="0.8" vector-effect="non-scaling-stroke"/>
            <circle cx="200" cy="9" r="3" fill="#fff7ed" stroke="#bae6fd" stroke-width="0.7" vector-effect="non-scaling-stroke"/>
            <circle cx="250" cy="9" r="3" fill="#fff7ed" stroke="#fbcfe8" stroke-width="0.7" vector-effect="non-scaling-stroke"/>
          </g>
        </svg>

        <svg class="wood-rail-left" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="mr_vl_${seq}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#0f4c75"/>
              <stop offset="35%" stop-color="#14b8a6"/>
              <stop offset="65%" stop-color="#38bdf8"/>
              <stop offset="100%" stop-color="#0f4c75"/>
            </linearGradient>
          </defs>
          <rect x="2" y="0" width="14" height="300" rx="5" fill="url(#mr_vl_${seq})" stroke="#99f6e4" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
          <path d="M9 0 Q4 15 9 30 T9 60 T9 90 T9 120 T9 150 T9 180 T9 210 T9 240 T9 270 T9 300"
                fill="none" stroke="rgba(255,255,255,0.42)" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
          <g class="mermaid-pearl-twinkle">
            <circle cx="9" cy="60" r="3" fill="#fff7ed" stroke="#bae6fd" stroke-width="0.7" vector-effect="non-scaling-stroke"/>
            <circle cx="9" cy="150" r="3.4" fill="#ffffff" stroke="#fde68a" stroke-width="0.8" vector-effect="non-scaling-stroke"/>
            <circle cx="9" cy="240" r="3" fill="#fff7ed" stroke="#fbcfe8" stroke-width="0.7" vector-effect="non-scaling-stroke"/>
          </g>
        </svg>

        <svg class="wood-rail-right" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="mr_vr_${seq}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#0f4c75"/>
              <stop offset="35%" stop-color="#38bdf8"/>
              <stop offset="65%" stop-color="#14b8a6"/>
              <stop offset="100%" stop-color="#0f4c75"/>
            </linearGradient>
          </defs>
          <rect x="2" y="0" width="14" height="300" rx="5" fill="url(#mr_vr_${seq})" stroke="#99f6e4" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
          <path d="M9 0 Q14 15 9 30 T9 60 T9 90 T9 120 T9 150 T9 180 T9 210 T9 240 T9 270 T9 300"
                fill="none" stroke="rgba(255,255,255,0.42)" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
          <g class="mermaid-pearl-twinkle">
            <circle cx="9" cy="60" r="3" fill="#fff7ed" stroke="#fbcfe8" stroke-width="0.7" vector-effect="non-scaling-stroke"/>
            <circle cx="9" cy="150" r="3.4" fill="#ffffff" stroke="#fde68a" stroke-width="0.8" vector-effect="non-scaling-stroke"/>
            <circle cx="9" cy="240" r="3" fill="#fff7ed" stroke="#bae6fd" stroke-width="0.7" vector-effect="non-scaling-stroke"/>
          </g>
        </svg>

        <svg class="wood-corner wood-corner-tl" viewBox="0 0 44 44" overflow="visible">${getCornerCoralSVG(`${seq}_tl`, false, false)}</svg>
        <svg class="wood-corner wood-corner-tr" viewBox="0 0 44 44" overflow="visible">${getCornerCoralSVG(`${seq}_tr`, true, false)}</svg>
        <svg class="wood-corner wood-corner-bl" viewBox="0 0 44 44" overflow="visible">${getCornerCoralSVG(`${seq}_bl`, false, true)}</svg>
        <svg class="wood-corner wood-corner-br" viewBox="0 0 44 44" overflow="visible">${getCornerCoralSVG(`${seq}_br`, true, true)}</svg>
      </div>`;
  }

  function getMedalHTML(count) {
    const seq = ++medalSeq;
    const textStr = String(count ?? 0);
    const fontSize = textStr.length >= 3 ? 20 : (textStr.length === 2 ? 25 : 30);

    return `
      <div class="history-medal-badge" aria-label="當日獲得 ${escapeHTML(textStr)} 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <linearGradient id="ms_rib_${seq}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#2dd4bf"/>
              <stop offset="100%" stop-color="#0284c7"/>
            </linearGradient>
            <radialGradient id="ms_star_${seq}" cx="45%" cy="38%" r="62%">
              <stop offset="0%" stop-color="#fef08a"/>
              <stop offset="45%" stop-color="#fb923c"/>
              <stop offset="85%" stop-color="#f43f5e"/>
              <stop offset="100%" stop-color="#be185d"/>
            </radialGradient>
            <radialGradient id="ms_core_${seq}" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stop-color="#fff7ed"/>
              <stop offset="65%" stop-color="#fde68a"/>
              <stop offset="100%" stop-color="#f59e0b"/>
            </radialGradient>
          </defs>
          <!-- 海洋緞帶 -->
          <path d="M31 6 L45 34 L34 38 L22 10 Z" fill="url(#ms_rib_${seq})" stroke="#99f6e4" stroke-width="1.2"/>
          <path d="M65 6 L51 34 L62 38 L74 10 Z" fill="url(#ms_rib_${seq})" stroke="#99f6e4" stroke-width="1.2"/>
          <!-- 頂部珍珠扣環 -->
          <circle cx="48" cy="24" r="5" fill="#fff7ed" stroke="#5eead4" stroke-width="1.4"/>
          <!-- 海星本體（圓潤五角） -->
          <path d="M48 24
                   C52 24 55 37 59 42
                   C65 44 79 44 82 49
                   C84 54 73 63 70 68
                   C71 75 76 88 71 93
                   C66 96 55 88 48 86
                   C41 88 30 96 25 93
                   C20 88 25 75 26 68
                   C23 63 12 54 14 49
                   C17 44 31 44 37 42
                   C41 37 44 24 48 24 Z"
                fill="url(#ms_star_${seq})" stroke="#fff7ed" stroke-width="2.2" stroke-linejoin="round"/>
          <!-- 海星紋路圓點 -->
          <g fill="#fff7ed" opacity="0.72">
            <circle cx="48" cy="34" r="2.1"/>
            <circle cx="48" cy="40" r="1.6"/>
            <circle cx="71" cy="53" r="2.1"/>
            <circle cx="65" cy="55" r="1.6"/>
            <circle cx="25" cy="53" r="2.1"/>
            <circle cx="31" cy="55" r="1.6"/>
            <circle cx="64" cy="82" r="2.1"/>
            <circle cx="32" cy="82" r="2.1"/>
          </g>
          <!-- 中央珍珠圓徽 -->
          <circle cx="48" cy="61" r="19" fill="url(#ms_core_${seq})" stroke="#fffbeb" stroke-width="2"/>
          <circle cx="48" cy="61" r="15.5" fill="none" stroke="rgba(190, 24, 93, 0.28)" stroke-width="1.2" stroke-dasharray="2.5 2.5"/>
          <text x="48" y="61" text-anchor="middle" dominant-baseline="central"
                font-size="${fontSize}" font-weight="900" fill="#7c2d12"
                font-family="system-ui, -apple-system, sans-serif">${escapeHTML(textStr)}</text>
        </svg>
      </div>`;
  }

  function getZeroMedalHTML() {
    const seq = ++medalSeq;
    return `
      <div class="history-medal-badge history-medal-zero" aria-label="當日獲得 0 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <radialGradient id="ms_zero_${seq}" cx="45%" cy="38%" r="65%">
              <stop offset="0%" stop-color="#334155"/>
              <stop offset="70%" stop-color="#1e293b"/>
              <stop offset="100%" stop-color="#0f172a"/>
            </radialGradient>
          </defs>
          <ellipse class="zero-medal-shadow" cx="48" cy="96" rx="26" ry="6"/>
          <g class="zero-wind-main">
            <!-- 沉睡透明感海星 -->
            <path d="M48 26
                     C52 26 55 38 59 43
                     C65 45 78 45 80 50
                     C82 55 72 63 69 68
                     C70 74 74 86 70 90
                     C65 93 55 86 48 84
                     C41 86 31 93 26 90
                     C22 86 26 74 27 68
                     C24 63 14 55 16 50
                     C18 45 31 45 37 43
                     C41 38 44 26 48 26 Z"
                  fill="url(#ms_zero_${seq})" stroke="#64748b" stroke-width="1.8" stroke-dasharray="4 3"/>
            <!-- 氣泡與水波 -->
            <circle cx="72" cy="30" r="3" fill="none" stroke="#93c5fd" stroke-width="1.2" opacity="0.7"/>
            <circle cx="78" cy="22" r="2" fill="none" stroke="#99f6e4" stroke-width="1.1" opacity="0.6"/>
            <text x="48" y="61" text-anchor="middle" dominant-baseline="central"
                  font-size="26" font-weight="800" fill="#94a3b8"
                  font-family="system-ui, -apple-system, sans-serif">0</text>
          </g>
          <text class="zero-medal-caption" x="48" y="106" text-anchor="middle" font-size="10">深海休息中</text>
        </svg>
      </div>`;
  }

  function getCornerFlashSVG(idx = 0) {
    const gid = `ms_flash_${idx}_${++flashSeq}`;
    return `
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <defs>
          <radialGradient id="${gid}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="45%" stop-color="#99f6e4"/>
            <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="30" cy="30" r="22" fill="url(#${gid})" opacity="0.85"/>
        <path d="M30 6 L34 25 L54 30 L34 35 L30 54 L26 35 L6 30 L26 25 Z" fill="#fff7ed"/>
        <circle cx="46" cy="14" r="3" fill="none" stroke="#fbcfe8" stroke-width="1.6"/>
      </svg>`;
  }

  async function drawExportBackground(ctx, width, height, helpers) {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, "#061830");
    grad.addColorStop(0.45, "#0b2b52");
    grad.addColorStop(0.78, "#082140");
    grad.addColorStop(1, "#041022");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const glow1 = ctx.createRadialGradient(width * 0.2, height * 0.1, 10, width * 0.2, height * 0.1, width * 0.55);
    glow1.addColorStop(0, "rgba(45, 212, 191, 0.24)");
    glow1.addColorStop(1, "rgba(45, 212, 191, 0)");
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, width, height);

    const glow2 = ctx.createRadialGradient(width * 0.85, height * 0.18, 10, width * 0.85, height * 0.18, width * 0.48);
    glow2.addColorStop(0, "rgba(255, 126, 182, 0.18)");
    glow2.addColorStop(1, "rgba(255, 126, 182, 0)");
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, width, height);

    const bubbleSvg =
      "data:image/svg+xml," +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220" viewBox="0 0 220 220">
          <g fill="none">
            <circle cx="34" cy="46" r="11" stroke="#99f6e4" stroke-opacity="0.26" stroke-width="1.5"/>
            <circle cx="30" cy="42" r="3" fill="#ffffff" fill-opacity="0.35"/>
            <circle cx="148" cy="34" r="6" stroke="#bae6fd" stroke-opacity="0.24" stroke-width="1.2"/>
            <circle cx="186" cy="112" r="14" stroke="#5eead4" stroke-opacity="0.22" stroke-width="1.6"/>
            <circle cx="181" cy="107" r="3.6" fill="#ffffff" fill-opacity="0.32"/>
            <circle cx="78" cy="144" r="8" stroke="#fbcfe8" stroke-opacity="0.24" stroke-width="1.3"/>
            <circle cx="128" cy="188" r="5" stroke="#99f6e4" stroke-opacity="0.26" stroke-width="1.1"/>
            <circle cx="196" cy="186" r="7" stroke="#5eead4" stroke-opacity="0.22" stroke-width="1.2"/>
          </g>
        </svg>`
      );

    if (helpers && typeof helpers.loadImage === "function") {
      try {
        const tile = await helpers.loadImage(bubbleSvg);
        const pattern = ctx.createPattern(tile, "repeat");
        if (pattern) {
          ctx.save();
          ctx.fillStyle = pattern;
          ctx.fillRect(0, 0, width, height);
          ctx.restore();
        }
      } catch (_) {}
    }
  }

  async function drawExportFrame(ctx, rect, helpers) {
    if (helpers && typeof helpers.drawRoundRect === "function") {
      ctx.save();
      helpers.drawRoundRect(ctx, rect.x + 11, rect.y + 11, rect.width - 22, rect.height - 22, 12);
      const glassGrad = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.width, rect.y + rect.height);
      glassGrad.addColorStop(0, "rgba(224, 242, 254, 0.16)");
      glassGrad.addColorStop(0.4, "rgba(94, 234, 212, 0.06)");
      glassGrad.addColorStop(0.7, "rgba(255, 255, 255, 0)");
      glassGrad.addColorStop(1, "rgba(255, 126, 182, 0.09)");
      ctx.fillStyle = glassGrad;
      ctx.fill();
      ctx.restore();
    }

    const wrap = document.createElement("div");
    wrap.innerHTML = getFrameHTML("achievement");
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

    const scale = (helpers && helpers.scale) || 2;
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
      prepared.map((p) => (p.el ? helpers.svgElementToImage(p.el, p.dw * scale, p.dh * scale, scale) : null))
    );
    prepared.forEach((p, idx) => {
      if (imgs[idx]) ctx.drawImage(imgs[idx], p.dx, p.dy, p.dw, p.dh);
    });
  }

  function syncThemeRuntime() {
    if (isThemeActive()) {
      ensureThemeStyle();
      mountShellIcons();
    } else {
      unmountShellIcons();
    }
  }

  function initRuntime() {
    if (runtimeInitialized) return;
    runtimeInitialized = true;
    ensureThemeStyle();
    syncThemeRuntime();

    themeObserver = new MutationObserver(syncThemeRuntime);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"]
    });

    domObserver = new MutationObserver(() => {
      if (isThemeActive()) mountShellIcons();
    });
    if (document.body) {
      domObserver.observe(document.body, { childList: true, subtree: true });
    }
  }

  window.registerBabyStampTheme(THEME_ID, {
    getFrameHTML,
    getMedalHTML,
    getZeroMedalHTML,
    getCornerFlashSVG,
    drawExportBackground,
    drawExportFrame
  });

  initRuntime();
})();
