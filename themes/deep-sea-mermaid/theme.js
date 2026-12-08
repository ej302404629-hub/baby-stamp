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
  let fishSpawnTimer = null;
  let fishSeq = 0;
  let bodyClassObserver = null;
  let visibilityBound = false;
  let achShellResizeObserver = null;

  const BG_MEDIA = {
    enabled: true,
    video: "themes/deep-sea-mermaid/bg.mp4",
    poster: "themes/deep-sea-mermaid/bg-poster.jpg",
    hideSvgSceneOnVideo: true
  };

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
        padding: 0 !important;
        width: auto !important;
        height: auto !important;
        min-width: 46px !important;
        min-height: 46px !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        overflow: visible !important;
      }
      html[data-theme="${THEME_ID}"] #btn-open-settings > svg:not(.mermaid-shell-icon),
      html[data-theme="${THEME_ID}"] .inline-gear-icon > svg:not(.mermaid-shell-icon) {
        display: none !important;
      }
      html[data-theme="${THEME_ID}"] .mermaid-shell-icon {
        display: block;
        width: 46px;
        height: 46px;
        overflow: visible;
        filter: drop-shadow(0 3px 8px rgba(45, 212, 191, 0.45));
        transition: transform 0.25s ease;
      }
      html[data-theme="${THEME_ID}"] .inline-gear-icon .mermaid-shell-icon {
        width: 24px;
        height: 24px;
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
      /* ---------- 動態深海背景層（光束、海底光影、水草、氣泡、小魚） ---------- */
      #mermaid-ocean-bg {
        display: none;
      }
      html[data-theme="${THEME_ID}"] #mermaid-ocean-bg {
        display: block;
        position: fixed;
        inset: 0;
        z-index: -1;
        pointer-events: none;
        overflow: hidden;
      }
      html[data-theme="${THEME_ID}"] .mermaid-bg-media,
      html[data-theme="${THEME_ID}"] .mermaid-svg-scene {
        position: absolute;
        inset: 0;
        transition: opacity 0.45s ease;
      }
      html[data-theme="${THEME_ID}"] .mermaid-bg-poster,
      html[data-theme="${THEME_ID}"] .mermaid-bg-video {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        opacity: 0;
        transition: opacity 0.45s ease;
      }
      html[data-theme="${THEME_ID}"] #mermaid-ocean-bg.has-poster-bg .mermaid-bg-poster {
        opacity: 1;
      }
      html[data-theme="${THEME_ID}"] #mermaid-ocean-bg.has-video-bg .mermaid-bg-video {
        opacity: 1;
      }
      html[data-theme="${THEME_ID}"] #mermaid-ocean-bg.hide-svg-scene.has-poster-bg .mermaid-svg-scene,
      html[data-theme="${THEME_ID}"] #mermaid-ocean-bg.hide-svg-scene.has-video-bg .mermaid-svg-scene {
        opacity: 0;
        visibility: hidden;
      }
      html[data-theme="${THEME_ID}"] .mermaid-surface-glow {
        position: absolute;
        top: -8%;
        left: 50%;
        width: 120%;
        height: 44%;
        transform: translateX(-50%);
        background: radial-gradient(ellipse 52% 68% at 50% 0%, rgba(240, 253, 255, 0.78) 0%, rgba(125, 211, 252, 0.32) 45%, rgba(14, 116, 174, 0) 78%);
        animation: mermaidSurfacePulse 6s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .mermaid-rays {
        position: absolute;
        top: -6%;
        left: 0;
        width: 100%;
        height: 78%;
      }
      html[data-theme="${THEME_ID}"] .mermaid-ray {
        position: absolute;
        top: 0;
        height: 100%;
        transform-origin: top center;
        background: linear-gradient(180deg, rgba(224, 252, 255, 0.42) 0%, rgba(125, 211, 252, 0.16) 48%, rgba(56, 189, 248, 0) 100%);
        clip-path: polygon(36% 0%, 64% 0%, 100% 100%, 0% 100%);
        filter: blur(2px);
      }
      html[data-theme="${THEME_ID}"] .mermaid-ray-1 {
        left: 16%;
        width: 24%;
        animation: mermaidRayShiftA 7s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .mermaid-ray-2 {
        left: 34%;
        width: 28%;
        animation: mermaidRayShiftB 8.5s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .mermaid-ray-3 {
        left: 48%;
        width: 24%;
        animation: mermaidRayShiftA 6.4s ease-in-out infinite reverse;
      }
      html[data-theme="${THEME_ID}"] .mermaid-ray-4 {
        left: 60%;
        width: 22%;
        animation: mermaidRayShiftB 9.2s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .mermaid-seabed-wrap {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 31vh;
        min-height: 170px;
        max-height: 300px;
      }
      html[data-theme="${THEME_ID}"] .mermaid-seabed-svg {
        width: 100%;
        height: 100%;
        display: block;
      }
      html[data-theme="${THEME_ID}"] .mermaid-caustic-a {
        animation: mermaidCausticDriftA 7.2s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .mermaid-caustic-b {
        animation: mermaidCausticDriftB 8.8s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .mermaid-seaweed {
        position: absolute;
        bottom: -8px;
        width: 155px;
        height: 54vh;
        min-height: 260px;
        max-height: 460px;
        opacity: 0.88;
      }
      html[data-theme="${THEME_ID}"] .mermaid-seaweed-left {
        left: -14px;
      }
      html[data-theme="${THEME_ID}"] .mermaid-seaweed-right {
        right: -14px;
      }
      html[data-theme="${THEME_ID}"] .mermaid-kelp-a {
        transform-box: fill-box;
        transform-origin: bottom center;
        animation: mermaidSeaweedSwayA 6.4s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .mermaid-kelp-b {
        transform-box: fill-box;
        transform-origin: bottom center;
        animation: mermaidSeaweedSwayB 7.8s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .mermaid-bubbles-layer,
      html[data-theme="${THEME_ID}"] .mermaid-fish-layer {
        position: absolute;
        inset: 0;
        overflow: hidden;
      }
      html[data-theme="${THEME_ID}"] .mermaid-bubble {
        position: absolute;
        bottom: -32px;
        border-radius: 50%;
        border: 1.4px solid rgba(207, 250, 254, 0.52);
        background: radial-gradient(circle at 32% 30%, rgba(255, 255, 255, 0.72) 0%, rgba(165, 243, 252, 0.16) 45%, rgba(56, 189, 248, 0.04) 100%);
        animation: mermaidBubbleRise var(--b-dur, 12s) linear infinite;
        animation-delay: var(--b-delay, 0s);
        will-change: transform, opacity;
      }
      html[data-theme="${THEME_ID}"] .mermaid-fish {
        position: absolute;
        top: var(--f-top, 45%);
        left: 0;
        width: var(--f-size, 56px);
        height: auto;
        opacity: 0.9;
        filter: drop-shadow(0 4px 8px rgba(3, 15, 38, 0.35));
        will-change: transform;
      }
      html[data-theme="${THEME_ID}"] .mermaid-fish.dir-ltr {
        animation: mermaidSwimLTR var(--f-dur, 15s) linear forwards;
      }
      html[data-theme="${THEME_ID}"] .mermaid-fish.dir-rtl {
        animation: mermaidSwimRTL var(--f-dur, 15s) linear forwards;
      }
      html[data-theme="${THEME_ID}"] .mermaid-fish-bob {
        animation: mermaidFishBob 3.2s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .mermaid-fish-tail {
        transform-box: fill-box;
        transform-origin: right center;
        animation: mermaidTailWag 0.7s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] body.midnight-lock .mermaid-surface-glow,
      html[data-theme="${THEME_ID}"] body.midnight-lock .mermaid-ray,
      html[data-theme="${THEME_ID}"] body.midnight-lock .mermaid-caustic-a,
      html[data-theme="${THEME_ID}"] body.midnight-lock .mermaid-caustic-b,
      html[data-theme="${THEME_ID}"] body.midnight-lock .mermaid-kelp-a,
      html[data-theme="${THEME_ID}"] body.midnight-lock .mermaid-kelp-b,
      html[data-theme="${THEME_ID}"] body.midnight-lock .mermaid-bubble,
      html[data-theme="${THEME_ID}"] body.midnight-lock .mermaid-fish,
      html[data-theme="${THEME_ID}"] body.midnight-lock .mermaid-fish-bob,
      html[data-theme="${THEME_ID}"] body.midnight-lock .mermaid-fish-tail {
        animation-play-state: paused !important;
      }

      @keyframes mermaidSurfacePulse {
        0%, 100% { opacity: 0.85; transform: translateX(-50%) scaleX(1); }
        50% { opacity: 1; transform: translateX(-50%) scaleX(1.08); }
      }
      @keyframes mermaidRayShiftA {
        0%, 100% { opacity: 0.32; transform: rotate(-16deg) scaleX(0.92); }
        33% { opacity: 0.68; transform: rotate(-10deg) scaleX(1.12); }
        66% { opacity: 0.45; transform: rotate(-19deg) scaleX(1.02); }
      }
      @keyframes mermaidRayShiftB {
        0%, 100% { opacity: 0.56; transform: rotate(12deg) scaleX(1.08); }
        35% { opacity: 0.28; transform: rotate(18deg) scaleX(0.9); }
        70% { opacity: 0.66; transform: rotate(7deg) scaleX(1.14); }
      }
      @keyframes mermaidCausticDriftA {
        0%, 100% { opacity: 0.45; transform: translateX(-18px) scaleX(0.96); }
        33% { opacity: 0.82; transform: translateX(14px) scaleX(1.06); }
        66% { opacity: 0.55; transform: translateX(-6px) scaleX(1.01); }
      }
      @keyframes mermaidCausticDriftB {
        0%, 100% { opacity: 0.68; transform: translateX(16px) scaleX(1.05); }
        40% { opacity: 0.36; transform: translateX(-16px) scaleX(0.94); }
        75% { opacity: 0.78; transform: translateX(6px) scaleX(1.02); }
      }
      @keyframes mermaidSeaweedSwayA {
        0%, 100% { transform: rotate(-4deg) skewX(-2deg); }
        50% { transform: rotate(5deg) skewX(3deg); }
      }
      @keyframes mermaidSeaweedSwayB {
        0%, 100% { transform: rotate(4deg) skewX(2deg); }
        50% { transform: rotate(-5deg) skewX(-3deg); }
      }
      @keyframes mermaidBubbleRise {
        0% {
          transform: translate3d(0, 0, 0) scale(0.32);
          opacity: 0;
        }
        12% {
          opacity: 0.68;
        }
        38% {
          transform: translate3d(8px, -38vh, 0) scale(0.68);
          opacity: 0.76;
        }
        70% {
          transform: translate3d(-7px, -72vh, 0) scale(1.08);
          opacity: 0.72;
        }
        92% {
          opacity: 0.55;
        }
        100% {
          transform: translate3d(5px, -108vh, 0) scale(1.42);
          opacity: 0;
        }
      }
      @keyframes mermaidSwimLTR {
        0% { transform: translate3d(-120px, 0, 0); }
        100% { transform: translate3d(calc(100vw + 140px), 0, 0); }
      }
      @keyframes mermaidSwimRTL {
        0% { transform: translate3d(calc(100vw + 120px), 0, 0) scaleX(-1); }
        100% { transform: translate3d(-140px, 0, 0) scaleX(-1); }
      }
      @keyframes mermaidFishBob {
        0%, 100% { transform: translateY(-4px); }
        50% { transform: translateY(5px); }
      }
      @keyframes mermaidTailWag {
        0%, 100% { transform: scaleX(1); }
        50% { transform: scaleX(0.76); }
      }

      @media (prefers-reduced-motion: reduce) {
        html[data-theme="${THEME_ID}"] .mermaid-surface-glow,
        html[data-theme="${THEME_ID}"] .mermaid-ray,
        html[data-theme="${THEME_ID}"] .mermaid-caustic-a,
        html[data-theme="${THEME_ID}"] .mermaid-caustic-b,
        html[data-theme="${THEME_ID}"] .mermaid-kelp-a,
        html[data-theme="${THEME_ID}"] .mermaid-kelp-b,
        html[data-theme="${THEME_ID}"] .mermaid-bubble,
        html[data-theme="${THEME_ID}"] .mermaid-fish,
        html[data-theme="${THEME_ID}"] .mermaid-fish-bob,
        html[data-theme="${THEME_ID}"] .mermaid-fish-tail {
          animation: none !important;
        }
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
        color: #bae6fd;
      }
      html[data-theme="${THEME_ID}"] .simple-stamp-box.is-next {
        border-color: #ff7eb6;
        box-shadow: 0 0 12px rgba(255, 126, 182, 0.45);
        color: #fde047;
      }
      html[data-theme="${THEME_ID}"] .mode-switch-arrow {
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
        outline: none !important;
        color: #99f6e4 !important;
      }
      html[data-theme="${THEME_ID}"] .achievement-card {
        margin-top: 18px !important;
        margin-bottom: 18px !important;
      }
      html[data-theme="${THEME_ID}"] .achievement-card {
        margin-top: 18px !important;
        margin-bottom: 18px !important;
      }
      html[data-theme="${THEME_ID}"] .mermaid-ach-shells {
        position: absolute;
        inset: 0;
        pointer-events: none;
        overflow: visible;
        z-index: 3;
      }
      html[data-theme="${THEME_ID}"] .mermaid-ach-shell {
        position: absolute;
        display: block;
        filter: drop-shadow(0 2px 4px rgba(2, 12, 28, 0.55));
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
      html[data-theme="${THEME_ID}"] [style*="color:#64748b"],
      html[data-theme="${THEME_ID}"] [style*="color: #64748b"],
      html[data-theme="${THEME_ID}"] [style*="color:#475569"],
      html[data-theme="${THEME_ID}"] [style*="color: #475569"],
      html[data-theme="${THEME_ID}"] [style*="color:#6b7280"],
      html[data-theme="${THEME_ID}"] [style*="color: #6b7280"],
      html[data-theme="${THEME_ID}"] [style*="color:#94a3b8"],
      html[data-theme="${THEME_ID}"] [style*="color: #94a3b8"],
      html[data-theme="${THEME_ID}"] [style*="color:#4b5563"],
      html[data-theme="${THEME_ID}"] [style*="color: #4b5563"],
      html[data-theme="${THEME_ID}"] [style*="color:#334155"],
      html[data-theme="${THEME_ID}"] [style*="color: #334155"],
      html[data-theme="${THEME_ID}"] [style*="color:#718096"],
      html[data-theme="${THEME_ID}"] [style*="color: #718096"],
      html[data-theme="${THEME_ID}"] [style*="color:#555"],
      html[data-theme="${THEME_ID}"] [style*="color: #555"],
      html[data-theme="${THEME_ID}"] [style*="color:#666"],
      html[data-theme="${THEME_ID}"] [style*="color: #666"],
      html[data-theme="${THEME_ID}"] [style*="color:#777"],
      html[data-theme="${THEME_ID}"] [style*="color: #777"],
      html[data-theme="${THEME_ID}"] [style*="color:#888"],
      html[data-theme="${THEME_ID}"] [style*="color: #888"],
      html[data-theme="${THEME_ID}"] [style*="color:#999"],
      html[data-theme="${THEME_ID}"] [style*="color: #999"] {
        color: #bae6fd !important;
      }
      html[data-theme="${THEME_ID}"] #my-families-switch-list .menu-list-btn,
      html[data-theme="${THEME_ID}"] #my-families-switch-list .menu-list-btn * {
        color: #1e293b !important;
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
      <svg class="mermaid-shell-icon" viewBox="0 0 64 60" aria-hidden="true">
        <defs>
          <linearGradient id="ms_shell_top_${id}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#ff8fb1"/>
            <stop offset="58%" stop-color="#ff658c"/>
            <stop offset="100%" stop-color="#ec4878"/>
          </linearGradient>
          <linearGradient id="ms_shell_bot_${id}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#ff6b93"/>
            <stop offset="100%" stop-color="#d63362"/>
          </linearGradient>
          <radialGradient id="ms_pearl_${id}" cx="36%" cy="32%" r="68%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="60%" stop-color="#fff0f5"/>
            <stop offset="100%" stop-color="#ffd6e5"/>
          </radialGradient>
        </defs>
        <!-- 粉紅七瓣扇貝上蓋（參考圖造型） -->
        <path d="M12 37
                 C5 34 4 24 11 21
                 C8 14 14 8 21 11
                 C22 4 31 3 34 8
                 C39 4 47 7 46 13
                 C53 12 58 19 54 24
                 C60 27 59 35 51 38
                 L12 37 Z"
              fill="url(#ms_shell_top_${id})" stroke="#111827" stroke-width="2.6" stroke-linejoin="round"/>
        <!-- 扇貝內部放射紋路 -->
        <path d="M11 21 Q22 25 26 33 M21 11 Q26 21 29 31 M34 8 Q33 19 33 30 M46 13 Q41 22 37 31 M54 24 Q45 27 40 33"
              fill="none" stroke="#d63362" stroke-width="1.35" stroke-linecap="round" opacity="0.65"/>
        <!-- 下殼外層深粉紅波浪緣 -->
        <path d="M7 40
                 C6 45 11 49 16 49
                 C19 54 27 56 32 54
                 C38 56 46 54 49 49
                 C54 49 58 45 57 40
                 C54 36 47 35 32 35
                 C17 35 10 36 7 40 Z"
              fill="url(#ms_shell_bot_${id})" stroke="#111827" stroke-width="2.6" stroke-linejoin="round"/>
        <!-- 下殼白色波浪內裡 -->
        <path d="M11 40
                 C12 35 20 33 32 33
                 C44 33 52 35 53 40
                 C50 41 48 44 44 44
                 C41 47 36 46 32 45
                 C28 46 23 47 20 44
                 C16 44 14 41 11 40 Z"
              fill="#ffffff" stroke="#111827" stroke-width="2.3" stroke-linejoin="round"/>
        <!-- 內裡淡灰陰影紋 -->
        <path d="M23 42 Q26 37 29 38 M35 38 Q38 37 41 42 M19 39 Q23 36 26 36 M38 36 Q41 36 45 39"
              fill="none" stroke="#cbd5e1" stroke-width="1.5" stroke-linecap="round"/>
        <!-- 中央大珍珠 -->
        <circle class="mermaid-shell-pearl" cx="32" cy="31" r="10.2" fill="url(#ms_pearl_${id})" stroke="#111827" stroke-width="2.5"/>
        <circle cx="28.3" cy="27.2" r="2.7" fill="#ffffff" opacity="0.95"/>
        <!-- 珍珠上會眨眼的可愛小眼睛與腮紅 -->
        <g class="mermaid-shell-eye">
          <ellipse cx="28.4" cy="31.8" rx="1.35" ry="1.8" fill="#111827"/>
          <circle cx="28" cy="31.1" r="0.5" fill="#ffffff"/>
        </g>
        <g class="mermaid-shell-eye">
          <ellipse cx="35.6" cy="31.8" rx="1.35" ry="1.8" fill="#111827"/>
          <circle cx="35.2" cy="31.1" r="0.5" fill="#ffffff"/>
        </g>
        <ellipse cx="25.8" cy="34.2" rx="1.6" ry="0.9" fill="#ff9ebb" opacity="0.8"/>
        <ellipse cx="38.2" cy="34.2" rx="1.6" ry="0.9" fill="#ff9ebb" opacity="0.8"/>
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
  function createMiniShellSVG(palette, shape) {
    const [c1, c2, stroke] = palette;
    if (shape === "conch") {
      return `
        <svg viewBox="0 0 28 28" aria-hidden="true">
          <path d="M5 17 C6 10 13 5 21 6 C25 7 26 12 22 17 C18 22 10 23 6 20 Z"
                fill="${c1}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
          <path d="M9 17 C10 12 15 9 20 10 C22 11 22 14 19 16 C16 18 12 18 11 16 C10 14 13 12 16 13"
                fill="none" stroke="${c2}" stroke-width="1.5" stroke-linecap="round"/>
          <circle cx="15" cy="14" r="1.4" fill="#fff7ed"/>
        </svg>`;
    }
    return `
      <svg viewBox="0 0 28 26" aria-hidden="true">
        <path d="M5 18 C3 12 6 6 11 6 C12 4 16 4 17 6 C22 6 25 12 23 18 L18 22 L10 22 Z"
              fill="${c1}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M14 6 L14 20 M9 8 L12 20 M19 8 L16 20"
              stroke="${c2}" stroke-width="1.2" stroke-linecap="round" opacity="0.85"/>
        <circle cx="14" cy="18.5" r="2.1" fill="#fff7ed"/>
      </svg>`;
  }

  function sampleRoundedRectPoint(d, w, h, r) {
    const topLen = Math.max(0, w - 2 * r);
    const sideLen = Math.max(0, h - 2 * r);
    const arcLen = 0.5 * Math.PI * r;

    if (d <= topLen) {
      return { x: r + d, y: 0, nx: 0, ny: -1, tx: 1, ty: 0, baseRot: 0 };
    }
    d -= topLen;
    if (d <= arcLen) {
      const a = -0.5 * Math.PI + (arcLen > 0 ? (d / arcLen) * (0.5 * Math.PI) : 0);
      return { x: w - r + Math.cos(a) * r, y: r + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a), tx: -Math.sin(a), ty: Math.cos(a), baseRot: 45 };
    }
    d -= arcLen;
    if (d <= sideLen) {
      return { x: w, y: r + d, nx: 1, ny: 0, tx: 0, ty: 1, baseRot: 90 };
    }
    d -= sideLen;
    if (d <= arcLen) {
      const a = arcLen > 0 ? (d / arcLen) * (0.5 * Math.PI) : 0;
      return { x: w - r + Math.cos(a) * r, y: h - r + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a), tx: -Math.sin(a), ty: Math.cos(a), baseRot: 135 };
    }
    d -= arcLen;
    if (d <= topLen) {
      return { x: w - r - d, y: h, nx: 0, ny: 1, tx: -1, ty: 0, baseRot: 180 };
    }
    d -= topLen;
    if (d <= arcLen) {
      const a = 0.5 * Math.PI + (arcLen > 0 ? (d / arcLen) * (0.5 * Math.PI) : 0);
      return { x: r + Math.cos(a) * r, y: h - r + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a), tx: -Math.sin(a), ty: Math.cos(a), baseRot: 225 };
    }
    d -= arcLen;
    if (d <= sideLen) {
      return { x: 0, y: h - r - d, nx: -1, ny: 0, tx: 0, ty: -1, baseRot: 270 };
    }
    d -= sideLen;
    const a = Math.PI + (arcLen > 0 ? (d / arcLen) * (0.5 * Math.PI) : 0);
    return { x: r + Math.cos(a) * r, y: r + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a), tx: -Math.sin(a), ty: Math.cos(a), baseRot: 315 };
  }

  function renderCardShellBorder(card, cardIdx) {
    const w = Math.round(card.offsetWidth);
    const h = Math.round(card.offsetHeight);
    if (w < 40 || h < 40) return;

    const dimsKey = `${w}x${h}`;
    let wrap = card.querySelector(".mermaid-ach-shells");
    if (wrap && wrap.dataset.dims === dimsKey) return;

    if (!wrap) {
      wrap = document.createElement("div");
      wrap.className = "mermaid-ach-shells";
      wrap.setAttribute("aria-hidden", "true");
      card.appendChild(wrap);
    }
    wrap.dataset.dims = dimsKey;

    const palettes = [
      ["#ff85b3", "#be185d", "#fff1f2"],
      ["#5eead4", "#0f766e", "#f0fdfa"],
      ["#d8b4fe", "#7e22ce", "#faf5ff"],
      ["#fde047", "#d97706", "#fefce8"],
      ["#7dd3fc", "#0369a1", "#f0f9ff"],
      ["#fdba74", "#ea580c", "#fff7ed"],
      ["#fbcfe8", "#db2777", "#ffffff"]
    ];

    const cs = window.getComputedStyle(card);
    const rawR = parseFloat(cs.borderRadius) || 18;
    const r = Math.min(rawR, w / 2, h / 2);
    const perimeter = 2 * Math.max(0, w - 2 * r) + 2 * Math.max(0, h - 2 * r) + 2 * Math.PI * r;
    const step = 15.5;
    const count = Math.max(18, Math.round(perimeter / step));
    const exactStep = perimeter / count;

    const pseudoRand = (n) => {
      const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
      return v - Math.floor(v);
    };

    let prevPal = -1;
    const items = [];
    for (let i = 0; i < count; i++) {
      const seed = (cardIdx + 1) * 1009 + i * 37;
      const r1 = pseudoRand(seed + 1);
      const r2 = pseudoRand(seed + 2);
      const r3 = pseudoRand(seed + 3);
      const r4 = pseudoRand(seed + 4);
      const r5 = pseudoRand(seed + 5);
      const r6 = pseudoRand(seed + 6);

      const pt = sampleRoundedRectPoint((i + 0.5) * exactStep, w, h, r);
      const size = Math.round(16 + r1 * 6.5);
      const radialJitter = (r2 - 0.5) * 6.5;
      const tangentJitter = (r3 - 0.5) * 3.8;
      const rot = Math.round(pt.baseRot + (r4 - 0.5) * 66);

      let palIdx = Math.floor(r5 * palettes.length);
      if (palIdx === prevPal) palIdx = (palIdx + 1) % palettes.length;
      prevPal = palIdx;

      const shape = r6 < 0.62 ? "scallop" : "conch";
      const cx = pt.x + pt.nx * radialJitter + pt.tx * tangentJitter;
      const cy = pt.y + pt.ny * radialJitter + pt.ty * tangentJitter;
      const left = (cx - size / 2).toFixed(1);
      const top = (cy - size / 2).toFixed(1);
      const z = (i % 3) + 1;

      items.push(
        `<span class="mermaid-ach-shell" style="left:${left}px;top:${top}px;width:${size}px;height:${size}px;z-index:${z};transform:rotate(${rot}deg);">${createMiniShellSVG(palettes[palIdx], shape)}</span>`
      );
    }

    wrap.innerHTML = items.join("");
  }

  function mountAchievementShells() {
    if (!isThemeActive()) return;
    const cards = document.querySelectorAll(".achievement-card");
    if (!cards.length) return;

    if (!achShellResizeObserver && typeof ResizeObserver === "function") {
      achShellResizeObserver = new ResizeObserver((entries) => {
        if (!isThemeActive()) return;
        const allCards = Array.from(document.querySelectorAll(".achievement-card"));
        entries.forEach((entry) => {
          const idx = allCards.indexOf(entry.target);
          if (idx >= 0) renderCardShellBorder(entry.target, idx);
        });
      });
    }

    cards.forEach((card, idx) => {
      if (achShellResizeObserver && !card.dataset.mermaidShellObserved) {
        card.dataset.mermaidShellObserved = "1";
        achShellResizeObserver.observe(card);
      }
      renderCardShellBorder(card, idx);
    });
  }

  function unmountAchievementShells() {
    if (achShellResizeObserver) {
      achShellResizeObserver.disconnect();
      achShellResizeObserver = null;
    }
    document.querySelectorAll(".achievement-card[data-mermaid-shell-observed]").forEach((card) => {
      delete card.dataset.mermaidShellObserved;
    });
    document.querySelectorAll(".mermaid-ach-shells").forEach((el) => el.remove());
  }

  function getFishSVG(type) {
    const id = ++fishSeq;
    if (type === "yellow") {
      return `
        <svg viewBox="0 0 80 76" aria-hidden="true">
          <defs>
            <clipPath id="mf_angel_${id}">
              <path d="M16 7 C38 5 55 11 63 24 C67 30 70 33 74 35 C71 37 71 39 74 41 C69 44 66 48 62 54 C54 65 37 71 16 69 C28 57 31 46 31 38 C31 30 28 19 16 7 Z"/>
            </clipPath>
          </defs>
          <!-- 扇形黃尾與深藍鰭條 -->
          <g class="mermaid-fish-tail">
            <path d="M31 38 L12 26 Q17 38 13 50 Z" fill="#f5b814"/>
            <path d="M30 37 L15 30 M30 38 L16 36 M30 39 L16 42 M30 40 L15 47" stroke="#0f3252" stroke-width="1.35" stroke-linecap="round"/>
          </g>
          <!-- 黃深藍條紋神仙魚身體 -->
          <g clip-path="url(#mf_angel_${id})">
            <rect x="12" y="4" width="66" height="68" fill="#f5b814"/>
            <path d="M14 5 L28 5 C35 20 36 56 28 71 L14 71 Z" fill="#0f3252"/>
            <path d="M43 5 L56 6 C59 24 59 52 56 70 L43 71 C46 52 46 24 43 5 Z" fill="#0f3252"/>
          </g>
          <!-- 眼睛 -->
          <circle cx="62" cy="31.5" r="3.1" fill="#ffffff" stroke="#0f3252" stroke-width="1.4"/>
          <circle cx="62.4" cy="31.5" r="1.35" fill="#0f3252"/>
          <circle cx="63" cy="30.8" r="0.5" fill="#ffffff"/>
        </svg>`;
    }
    if (type === "bluegold") {
      return `
        <svg viewBox="0 0 108 50" aria-hidden="true">
          <defs>
            <clipPath id="mf_teal_${id}">
              <path d="M21 21 C32 23 44 13 65 13 C81 13 94 17 103 24 C95 34 80 41 62 39 C45 37 33 31 21 28 Z"/>
            </clipPath>
          </defs>
          <!-- 深藍尾鰭 -->
          <path class="mermaid-fish-tail" d="M23 24 L11 8 Q6 16 4 32 Q12 31 23 27 Z" fill="#0e3554"/>
          <!-- 深藍背鰭與腹鰭 -->
          <path d="M43 18 Q54 6 69 15 Z" fill="#0e3554"/>
          <path d="M32 32 Q40 41 48 36 Z" fill="#0e3554"/>
          <path d="M52 36 Q56 44 59 38 Z" fill="#0e3554"/>
          <!-- 藍綠長身與淺藍魚頭、斑點 -->
          <g clip-path="url(#mf_teal_${id})">
            <rect x="18" y="10" width="88" height="34" fill="#1296b4"/>
            <path d="M82 11 Q74 26 84 42 L106 42 L106 11 Z" fill="#a9d8ea"/>
            <g fill="#a9d8ea">
              <ellipse cx="34" cy="25" rx="2.1" ry="1.4"/>
              <ellipse cx="42" cy="28" rx="2.8" ry="1.8"/>
              <ellipse cx="48" cy="22" rx="2.7" ry="1.6"/>
              <ellipse cx="56" cy="25" rx="3.4" ry="2"/>
              <ellipse cx="54" cy="31" rx="2.4" ry="1.5"/>
              <ellipse cx="63" cy="20" rx="2.6" ry="1.5"/>
              <ellipse cx="66" cy="28" rx="3.2" ry="1.9"/>
              <ellipse cx="72" cy="22" rx="2.5" ry="1.6"/>
              <ellipse cx="77" cy="25" rx="3.1" ry="2"/>
            </g>
          </g>
          <!-- 深藍胸鰭 -->
          <path d="M73 33 Q79 42 84 46 Q87 38 82 32 Z" fill="#0e3554"/>
          <!-- 眼睛 -->
          <circle cx="91" cy="22" r="2.9" fill="#ffffff" stroke="#0e3554" stroke-width="1.3"/>
          <circle cx="91.4" cy="22" r="1.25" fill="#0e3554"/>
          <circle cx="91.9" cy="21.4" r="0.45" fill="#ffffff"/>
        </svg>`;
    }
    return `
      <svg viewBox="0 0 92 64" aria-hidden="true">
        <defs>
          <clipPath id="mf_red_${id}">
            <path d="M22 32 C26 14 48 10 68 15 C78 18 84 26 88 32 C84 38 78 46 68 49 C48 54 26 50 22 32 Z"/>
          </clipPath>
        </defs>
        <!-- 深藍尾鰭 -->
        <g class="mermaid-fish-tail">
          <path d="M24 32 L5 22 Q7 32 8 42 Z" fill="#0e3554"/>
          <path d="M21 31 L9 26 M21 32 L9 32 M21 33 L10 38" stroke="#1e6b88" stroke-width="1.2" stroke-linecap="round"/>
        </g>
        <!-- 深藍上下背鰭與臀鰭 -->
        <path d="M21 30 C24 11 45 4 68 11 L65 18 C46 14 30 18 24 31 Z" fill="#0e3554"/>
        <path d="M31 19 L34 11 M39 16 L41 8 M47 15 L49 7 M55 15 L57 8 M62 16 L64 10" stroke="#1e6b88" stroke-width="1.15" stroke-linecap="round"/>
        <path d="M21 34 C24 53 45 60 68 53 L65 46 C46 50 30 46 24 33 Z" fill="#0e3554"/>
        <path d="M31 45 L34 53 M39 48 L41 56 M47 49 L49 57 M55 49 L57 56 M62 48 L64 54" stroke="#1e6b88" stroke-width="1.15" stroke-linecap="round"/>
        <!-- 紅底白點身體與淺膚色魚頭 -->
        <g clip-path="url(#mf_red_${id})">
          <rect x="20" y="10" width="70" height="44" fill="#ef3b19"/>
          <path d="M74 13 Q65 32 74 51 L90 51 L90 13 Z" fill="#f7d8c2"/>
          <g fill="#fff6eb">
            <circle cx="33" cy="34" r="2.2"/>
            <circle cx="40" cy="23" r="2.1"/>
            <circle cx="42" cy="40" r="2.3"/>
            <circle cx="49" cy="29" r="2.2"/>
            <circle cx="52" cy="18" r="1.9"/>
            <circle cx="54" cy="44" r="2.1"/>
            <circle cx="59" cy="35" r="2.3"/>
            <circle cx="61" cy="23" r="2.1"/>
            <circle cx="67" cy="31" r="2.2"/>
            <circle cx="66" cy="42" r="2"/>
          </g>
        </g>
        <!-- 眼睛 -->
        <circle cx="77" cy="29" r="3" fill="#ffffff" stroke="#0e3554" stroke-width="1.35"/>
        <circle cx="77.4" cy="29" r="1.3" fill="#0e3554"/>
        <circle cx="78" cy="28.3" r="0.45" fill="#ffffff"/>
      </svg>`;
  }


  function createOceanBackdropHTML() {
    const bubbles = [
      { left: 6, size: 12, dur: 11, delay: -2 },
      { left: 14, size: 18, dur: 14, delay: -7 },
      { left: 22, size: 10, dur: 10, delay: -4 },
      { left: 31, size: 15, dur: 13, delay: -9 },
      { left: 42, size: 11, dur: 12, delay: -1 },
      { left: 53, size: 17, dur: 15, delay: -6 },
      { left: 64, size: 10, dur: 10.5, delay: -3 },
      { left: 73, size: 16, dur: 13.5, delay: -8 },
      { left: 82, size: 13, dur: 11.5, delay: -5 },
      { left: 91, size: 19, dur: 14.5, delay: -10 }
    ];
    const bubblesHTML = bubbles
      .map(
        (b) =>
          `<span class="mermaid-bubble" style="left:${b.left}%;width:${b.size}px;height:${b.size}px;--b-dur:${b.dur}s;--b-delay:${b.delay}s;"></span>`
      )
      .join("");

    return `
      <div class="mermaid-bg-media"></div>
      <div class="mermaid-svg-scene">
      <div class="mermaid-surface-glow"></div>
      <div class="mermaid-rays">
        <div class="mermaid-ray mermaid-ray-1"></div>
        <div class="mermaid-ray mermaid-ray-2"></div>
        <div class="mermaid-ray mermaid-ray-3"></div>
        <div class="mermaid-ray mermaid-ray-4"></div>
      </div>

      <!-- 海底地形與會動的波光（越遠越深藍融入深海） -->
      <div class="mermaid-seabed-wrap">
        <svg class="mermaid-seabed-svg" viewBox="0 0 1200 260" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="msb_far" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#07224d" stop-opacity="0"/>
              <stop offset="45%" stop-color="#0a3269" stop-opacity="0.72"/>
              <stop offset="100%" stop-color="#114d8c" stop-opacity="0.92"/>
            </linearGradient>
            <linearGradient id="msb_mid" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#0f4782" stop-opacity="0.78"/>
              <stop offset="55%" stop-color="#1c6fa8" stop-opacity="0.9"/>
              <stop offset="100%" stop-color="#2a8ec2" stop-opacity="0.96"/>
            </linearGradient>
            <linearGradient id="msb_front" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#2889bd" stop-opacity="0.88"/>
              <stop offset="100%" stop-color="#53bce0" stop-opacity="0.94"/>
            </linearGradient>
            <linearGradient id="msb_caustic" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#e0f2fe" stop-opacity="0"/>
              <stop offset="50%" stop-color="#ccfbf1" stop-opacity="0.58"/>
              <stop offset="100%" stop-color="#e0f2fe" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <!-- 遠景融入深海的沙丘 -->
          <path d="M0 72 Q260 32 580 62 T1200 44 L1200 260 L0 260 Z" fill="url(#msb_far)"/>
          <!-- 中景海底起伏 -->
          <path d="M0 122 Q320 82 640 120 T1200 98 L1200 260 L0 260 Z" fill="url(#msb_mid)"/>
          <!-- 近景淺亮海底地面 -->
          <path d="M0 176 Q290 144 620 182 T1200 162 L1200 260 L0 260 Z" fill="url(#msb_front)"/>
          <!-- 流動的海底焦散水波光 -->
          <g class="mermaid-caustic-a">
            <ellipse cx="260" cy="196" rx="175" ry="12" fill="url(#msb_caustic)"/>
            <ellipse cx="760" cy="178" rx="210" ry="11" fill="url(#msb_caustic)"/>
            <path d="M80 226 Q240 212 420 226 T760 220" fill="none" stroke="rgba(224, 252, 255, 0.48)" stroke-width="2.5" stroke-linecap="round"/>
          </g>
          <g class="mermaid-caustic-b">
            <ellipse cx="510" cy="222" rx="220" ry="13" fill="url(#msb_caustic)"/>
            <ellipse cx="990" cy="206" rx="165" ry="10" fill="url(#msb_caustic)"/>
            <path d="M430 198 Q620 186 820 200 T1140 192" fill="none" stroke="rgba(186, 230, 253, 0.42)" stroke-width="2" stroke-linecap="round"/>
          </g>
          <!-- 右下角海底珊瑚礁剪影 -->
          <g opacity="0.65">
            <path d="M890 260 C895 215 928 205 942 260 Z" fill="#134e4a"/>
            <path d="M936 260 C942 194 985 186 998 260 Z" fill="#0f766e"/>
            <path d="M992 260 C1002 204 1044 198 1054 260 Z" fill="#115e59"/>
            <path d="M1046 260 C1058 182 1106 176 1118 260 Z" fill="#0d9488"/>
            <path d="M1112 260 C1122 208 1168 198 1190 260 Z" fill="#134e4a"/>
          </g>
        </svg>
      </div>

      <!-- 左側緩緩飄動的水草 -->
      <svg class="mermaid-seaweed mermaid-seaweed-left" viewBox="0 0 160 360" aria-hidden="true">
        <defs>
          <linearGradient id="ms_kelp_l1" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#064e3b"/>
            <stop offset="55%" stop-color="#16a34a"/>
            <stop offset="100%" stop-color="#86efac"/>
          </linearGradient>
          <linearGradient id="ms_kelp_l2" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#065f46"/>
            <stop offset="60%" stop-color="#22c55e"/>
            <stop offset="100%" stop-color="#bef264"/>
          </linearGradient>
        </defs>
        <path class="mermaid-kelp-a" d="M26 360 C12 290 48 235 28 165 C14 115 44 65 76 18 C64 78 38 118 52 170 C68 230 34 292 42 360 Z" fill="url(#ms_kelp_l1)"/>
        <path class="mermaid-kelp-b" d="M58 360 C46 305 84 252 68 190 C56 144 82 104 110 66 C94 118 76 150 88 198 C100 248 68 304 72 360 Z" fill="url(#ms_kelp_l2)" opacity="0.88"/>
        <path class="mermaid-kelp-a" d="M8 360 C-4 300 22 248 14 190 C8 145 24 108 42 78 C32 122 24 156 30 202 C38 256 16 306 20 360 Z" fill="#0d9488" opacity="0.78"/>
      </svg>

      <!-- 右側緩緩飄動的水草 -->
      <svg class="mermaid-seaweed mermaid-seaweed-right" viewBox="0 0 160 360" aria-hidden="true">
        <defs>
          <linearGradient id="ms_kelp_r1" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#064e3b"/>
            <stop offset="55%" stop-color="#16a34a"/>
            <stop offset="100%" stop-color="#86efac"/>
          </linearGradient>
          <linearGradient id="ms_kelp_r2" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#065f46"/>
            <stop offset="60%" stop-color="#22c55e"/>
            <stop offset="100%" stop-color="#bef264"/>
          </linearGradient>
        </defs>
        <path class="mermaid-kelp-b" d="M134 360 C148 290 112 235 132 165 C146 115 116 65 84 18 C96 78 122 118 108 170 C92 230 126 292 118 360 Z" fill="url(#ms_kelp_r1)"/>
        <path class="mermaid-kelp-a" d="M102 360 C114 305 76 252 92 190 C104 144 78 104 50 66 C66 118 84 150 72 198 C60 248 92 304 88 360 Z" fill="url(#ms_kelp_r2)" opacity="0.88"/>
        <path class="mermaid-kelp-b" d="M150 360 C162 300 136 248 144 190 C150 145 134 108 116 78 C126 122 134 156 128 202 C120 256 142 306 138 360 Z" fill="#0d9488" opacity="0.78"/>
      </svg>
      </div>

      <!-- 上升變大的氣泡層 -->
      <div class="mermaid-bubbles-layer">${bubblesHTML}</div>

      <!-- 隨機游過的三種小魚層 -->
      <div class="mermaid-fish-layer"></div>
    `;
  }

  function spawnRandomFish() {
    if (!isThemeActive()) return;
    const bg = document.getElementById("mermaid-ocean-bg");
    const layer = bg && bg.querySelector(".mermaid-fish-layer");
    if (!layer) return;

    const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion || (document.body && document.body.classList.contains("midnight-lock"))) return;
    if (layer.children.length >= 4) return;

    const types = ["yellow", "bluegold", "coral"];
    const type = types[Math.floor(Math.random() * types.length)];
    const dir = Math.random() < 0.5 ? "dir-ltr" : "dir-rtl";
    const top = Math.round(16 + Math.random() * 58);
    const size = Math.round(44 + Math.random() * 26);
    const dur = (11 + Math.random() * 9).toFixed(1);

    const fishEl = document.createElement("div");
    fishEl.className = `mermaid-fish ${dir}`;
    fishEl.style.setProperty("--f-top", `${top}%`);
    fishEl.style.setProperty("--f-size", `${size}px`);
    fishEl.style.setProperty("--f-dur", `${dur}s`);
    fishEl.innerHTML = `<div class="mermaid-fish-bob">${getFishSVG(type)}</div>`;

    const cleanup = () => {
      if (fishEl.parentNode) fishEl.remove();
    };
    fishEl.addEventListener("animationend", cleanup, { once: true });
    setTimeout(cleanup, (parseFloat(dur) + 1.5) * 1000);
    layer.appendChild(fishEl);
  }

  function scheduleNextFish() {
    if (fishSpawnTimer) {
      clearTimeout(fishSpawnTimer);
      fishSpawnTimer = null;
    }
    if (!isThemeActive()) return;
    const delay = 2800 + Math.random() * 3400;
    fishSpawnTimer = setTimeout(() => {
      spawnRandomFish();
      scheduleNextFish();
    }, delay);
  }

  function syncBgVideoPlayback() {
    const bg = document.getElementById("mermaid-ocean-bg");
    const video = bg && bg.querySelector(".mermaid-bg-video");
    if (!video) return;

    const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isLocked = document.body && document.body.classList.contains("midnight-lock");
    const shouldPause = !isThemeActive() || document.visibilityState === "hidden" || isLocked || reducedMotion;

    if (shouldPause) {
      if (!video.paused) video.pause();
    } else if (video.readyState >= 2 && video.paused) {
      video.play().catch(() => {});
    }
  }

  function initBgVideoMedia(bg) {
    if (!BG_MEDIA.enabled) return;
    const mediaWrap = bg.querySelector(".mermaid-bg-media");
    if (!mediaWrap) return;

    if (BG_MEDIA.hideSvgSceneOnVideo) {
      bg.classList.add("hide-svg-scene");
    }

    if (BG_MEDIA.poster) {
      const img = document.createElement("img");
      img.className = "mermaid-bg-poster";
      img.alt = "";
      img.decoding = "async";
      img.onload = () => bg.classList.add("has-poster-bg");
      img.onerror = () => img.remove();
      img.src = BG_MEDIA.poster;
      mediaWrap.appendChild(img);
    }

    if (BG_MEDIA.video) {
      const video = document.createElement("video");
      video.className = "mermaid-bg-video";
      video.autoplay = true;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = "metadata";
      video.setAttribute("muted", "");
      video.setAttribute("playsinline", "");
      if (BG_MEDIA.poster) video.poster = BG_MEDIA.poster;

      const onReady = () => {
        bg.classList.add("has-video-bg");
        syncBgVideoPlayback();
      };
      video.addEventListener("loadeddata", onReady, { once: true });
      video.addEventListener("canplay", onReady, { once: true });
      video.addEventListener("error", () => {
        bg.classList.remove("has-video-bg");
        video.remove();
      }, { once: true });

      video.src = BG_MEDIA.video;
      mediaWrap.appendChild(video);
    }
  }

  function mountOceanBackdrop() {
    if (!isThemeActive() || !document.body) return;
    let bg = document.getElementById("mermaid-ocean-bg");
    if (!bg) {
      bg = document.createElement("div");
      bg.id = "mermaid-ocean-bg";
      bg.setAttribute("aria-hidden", "true");
      bg.innerHTML = createOceanBackdropHTML();
      document.body.prepend(bg);
      initBgVideoMedia(bg);
      spawnRandomFish();
      setTimeout(spawnRandomFish, 1200);
    } else {
      syncBgVideoPlayback();
    }
    if (!fishSpawnTimer) {
      scheduleNextFish();
    }
  }

  function unmountOceanBackdrop() {
    if (fishSpawnTimer) {
      clearTimeout(fishSpawnTimer);
      fishSpawnTimer = null;
    }
    const bg = document.getElementById("mermaid-ocean-bg");
    if (bg) {
      const video = bg.querySelector(".mermaid-bg-video");
      if (video) {
        video.pause();
        video.removeAttribute("src");
        video.load();
      }
      bg.remove();
    }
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
                  font-size="26" font-weight="800" fill="#bae6fd"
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
    if (BG_MEDIA.enabled && BG_MEDIA.poster && helpers && typeof helpers.loadImage === "function") {
      try {
        const posterImg = await helpers.loadImage(BG_MEDIA.poster);
        if (posterImg && posterImg.width > 0 && posterImg.height > 0) {
          const imgRatio = posterImg.width / posterImg.height;
          const canvasRatio = width / height;
          let sx = 0, sy = 0, sw = posterImg.width, sh = posterImg.height;
          if (imgRatio > canvasRatio) {
            sw = posterImg.height * canvasRatio;
            sx = (posterImg.width - sw) / 2;
          } else {
            sh = posterImg.width / canvasRatio;
            sy = (posterImg.height - sh) / 2;
          }
          ctx.drawImage(posterImg, sx, sy, sw, sh, 0, 0, width, height);
          return;
        }
      } catch (_) {}
    }
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, "#48c6e0");
    grad.addColorStop(0.24, "#1d87bf");
    grad.addColorStop(0.55, "#0e4a8a");
    grad.addColorStop(0.8, "#082757");
    grad.addColorStop(1, "#051635");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const topGlow = ctx.createRadialGradient(width * 0.5, 0, 10, width * 0.5, 0, width * 0.65);
    topGlow.addColorStop(0, "rgba(240, 253, 255, 0.78)");
    topGlow.addColorStop(0.42, "rgba(125, 211, 252, 0.3)");
    topGlow.addColorStop(1, "rgba(14, 116, 174, 0)");
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    const rays = [
      [0.44, 0.08, 0.24],
      [0.48, 0.26, 0.46],
      [0.52, 0.5, 0.7],
      [0.56, 0.72, 0.92]
    ];
    rays.forEach(([topX, botL, botR]) => {
      const rGrad = ctx.createLinearGradient(width * topX, 0, width * ((botL + botR) / 2), height * 0.72);
      rGrad.addColorStop(0, "rgba(224, 252, 255, 0.28)");
      rGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = rGrad;
      ctx.beginPath();
      ctx.moveTo(width * (topX - 0.04), 0);
      ctx.lineTo(width * (topX + 0.04), 0);
      ctx.lineTo(width * botR, height * 0.72);
      ctx.lineTo(width * botL, height * 0.72);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();

    const floorY = height * 0.76;
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, height);
    floorGrad.addColorStop(0, "rgba(10, 50, 105, 0.2)");
    floorGrad.addColorStop(0.5, "rgba(28, 111, 168, 0.85)");
    floorGrad.addColorStop(1, "rgba(83, 188, 224, 0.92)");
    ctx.fillStyle = floorGrad;
    ctx.beginPath();
    ctx.moveTo(0, floorY + 26);
    ctx.quadraticCurveTo(width * 0.3, floorY - 14, width * 0.6, floorY + 22);
    ctx.quadraticCurveTo(width * 0.82, floorY + 42, width, floorY + 12);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.strokeStyle = "rgba(207, 250, 254, 0.42)";
    ctx.lineWidth = 1.6;
    const bubblePoints = [
      [0.12, 0.22, 11], [0.18, 0.48, 8], [0.24, 0.72, 5],
      [0.78, 0.18, 12], [0.85, 0.44, 9], [0.72, 0.68, 6],
      [0.46, 0.28, 9], [0.58, 0.56, 7], [0.9, 0.74, 5]
    ];
    bubblePoints.forEach(([bx, by, br]) => {
      ctx.beginPath();
      ctx.arc(width * bx, height * by, br, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.restore();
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
      mountOceanBackdrop();
      mountShellIcons();
      mountAchievementShells();
    } else {
      unmountOceanBackdrop();
      unmountShellIcons();
      unmountAchievementShells();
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
      if (isThemeActive()) {
        mountShellIcons();
        mountAchievementShells();
      }
    });

    if (document.body) {
      domObserver.observe(document.body, { childList: true, subtree: true });
    }
    if (document.body && !bodyClassObserver) {
      bodyClassObserver = new MutationObserver(syncBgVideoPlayback);
      bodyClassObserver.observe(document.body, {
        attributes: true,
        attributeFilter: ["class"]
      });
    }
    if (!visibilityBound) {
      visibilityBound = true;
      document.addEventListener("visibilitychange", syncBgVideoPlayback);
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
