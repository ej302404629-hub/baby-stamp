/* === 主題外掛：酷萌太空人 (cool-astronaut) 專屬畫框、獎章、動態頭盔與任務火箭 === */
(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  let spFrameSeq = 0;
  let spMedalSeq = 0;
  let spFlashSeq = 0;
  let spRuntimeInitialized = false;
  let spRocketResizeObserver = null;
  let spRocketRafId = 0;
  let wasMidnightLocked = false;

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

  function ensureAstronautAnimStyle() {
    let style = document.getElementById("cool-astronaut-corner-anim-style");
    if (!style) {
      style = document.createElement("style");
      style.id = "cool-astronaut-corner-anim-style";
      document.head.appendChild(style);
    }
    style.textContent = `
      /* === 畫框與光束動畫 === */
      .history-frame-box .wood-rail-top,
      .history-frame-box .wood-rail-bottom,
      .history-frame-box .wood-rail-left,
      .history-frame-box .wood-rail-right {
        overflow: hidden;
      }
      .history-frame-box:not(.achievement-export-frame) .sp-helmet-animated .sp-helmet-float {
        transform-box: view-box;
        transform-origin: 0px 0px;
        animation: spHelmetFloat 2.8s ease-in-out infinite;
      }
      .history-frame-box:not(.achievement-export-frame) .sp-helmet-animated .sp-antenna-glow {
        animation: spAntennaPulse 1.8s ease-in-out infinite;
      }
      .history-frame-box:not(.achievement-export-frame) .sp-beam-top {
        animation: spBeamTop 4s linear infinite;
        animation-delay: 0s;
      }
      .history-frame-box:not(.achievement-export-frame) .sp-beam-right {
        animation: spBeamRight 4s linear infinite;
        animation-delay: -3s;
      }
      .history-frame-box:not(.achievement-export-frame) .sp-beam-bottom {
        animation: spBeamBottom 4s linear infinite;
        animation-delay: -2s;
      }
      .history-frame-box:not(.achievement-export-frame) .sp-beam-left {
        animation: spBeamLeft 4s linear infinite;
        animation-delay: -1s;
      }
      .history-frame-box.achievement-export-frame .sp-beam-top,
      .history-frame-box.achievement-export-frame .sp-beam-right,
      .history-frame-box.achievement-export-frame .sp-beam-bottom,
      .history-frame-box.achievement-export-frame .sp-beam-left {
        display: none;
      }
      @keyframes spHelmetFloat {
        0%, 100% { transform: translateY(0px) rotate(-3deg); }
        50% { transform: translateY(-1.8px) rotate(3deg); }
      }
      @keyframes spAntennaPulse {
        0%, 100% { opacity: 0.72; }
        50% { opacity: 1; }
      }
      @keyframes spBeamTop {
        0% { transform: translateX(-140px); }
        32%, 100% { transform: translateX(300px); }
      }
      @keyframes spBeamRight {
        0% { transform: translateY(-140px); }
        32%, 100% { transform: translateY(300px); }
      }
      @keyframes spBeamBottom {
        0% { transform: translateX(300px); }
        32%, 100% { transform: translateX(-140px); }
      }
      @keyframes spBeamLeft {
        0% { transform: translateY(300px); }
        32%, 100% { transform: translateY(-140px); }
      }

      /* === 太空人主題：全頁面文字清晰度強化 === */
      html[data-theme="cool-astronaut"] {
        --text-main: #eef4ff;
        --text-sub: #c6d4ee;
        --theme-text-color: #7dd3fc;
      }
      html[data-theme="cool-astronaut"] body.main-page-active {
        color: #eef4ff;
      }
      html[data-theme="cool-astronaut"] #task-wall-scroll {
        position: relative;
      }
      html[data-theme="cool-astronaut"] .sync-bar {
        color: #dbe7fa;
      }
      html[data-theme="cool-astronaut"] .header-kid-name {
        color: #f8fbff;
      }
      html[data-theme="cool-astronaut"] .header-guardian-tag {
        color: #7dd3fc;
      }
      html[data-theme="cool-astronaut"] .tab-btn:not(.active) {
        color: #dbe7fa;
      }
      html[data-theme="cool-astronaut"] .date-text,
      html[data-theme="cool-astronaut"] .daily-stamp-summary {
        color: #f4f8ff;
      }
      html[data-theme="cool-astronaut"] .date-sub,
      html[data-theme="cool-astronaut"] .empty-hint,
      html[data-theme="cool-astronaut"] .zero-medal-caption {
        color: #cbd8f0;
      }
      html[data-theme="cool-astronaut"] .date-nav-btn {
        color: #f1f6ff;
      }
      html[data-theme="cool-astronaut"] .daily-stamp-count {
        color: #7dd3fc;
      }
      html[data-theme="cool-astronaut"] .task-item:not(.achievement-task):not(.edit-selected) .task-title {
        color: #f8fbff;
      }
      html[data-theme="cool-astronaut"] .task-item:not(.achievement-task):not(.edit-selected) .task-meta {
        color: #cbd8f0;
      }
      html[data-theme="cool-astronaut"] .task-item.edit-selected .task-title {
        color: #7f1d1d;
      }
      html[data-theme="cool-astronaut"] .task-item.edit-selected .task-meta {
        color: #991b1b;
      }
      html[data-theme="cool-astronaut"] .task-drag-handle {
        color: #cbd5e1;
      }
      html[data-theme="cool-astronaut"] .task-add-btn {
        color: #bae6fd;
      }

      /* 集點銀行與兌換紀錄文字提亮 */
      html[data-theme="cool-astronaut"] .stat-main-num {
        color: #7dd3fc;
      }
      html[data-theme="cool-astronaut"] .stat-label,
      html[data-theme="cool-astronaut"] .bank-stats-sub {
        color: #d6e2f5;
      }
      html[data-theme="cool-astronaut"] .bank-stats-sub strong {
        color: #f8fbff;
      }
      html[data-theme="cool-astronaut"] .bank-subtab-btn:not(.active) {
        color: #d6e2f5;
      }
      html[data-theme="cool-astronaut"] .big-reward-name,
      html[data-theme="cool-astronaut"] .quick-reward-name {
        color: #f8fbff !important;
      }
      html[data-theme="cool-astronaut"] .big-reward-img-box {
        color: #cbd8f0;
      }
      html[data-theme="cool-astronaut"] .big-reward-edit-hint,
      html[data-theme="cool-astronaut"] .big-reward-progress-text,
      html[data-theme="cool-astronaut"] .quick-reward-card.empty {
        color: #cbd8f0;
      }
      html[data-theme="cool-astronaut"] .big-reward-remain:not(.done),
      html[data-theme="cool-astronaut"] .quick-reward-card:not(.ready):not(.is-cooldown) .quick-reward-cost {
        color: #7dd3fc;
      }
      html[data-theme="cool-astronaut"] .big-reward-remain.done {
        color: #86efac;
      }
      html[data-theme="cool-astronaut"] .quick-reward-card.ready .quick-reward-name {
        color: #14532d !important;
      }
      html[data-theme="cool-astronaut"] .quick-reward-card.ready .quick-reward-cost {
        color: #15803d !important;
      }
      html[data-theme="cool-astronaut"] .redemption-item {
        background: rgba(29, 40, 66, 0.94) !important;
        color: #f4f8ff !important;
        border: 1.5px solid rgba(125, 211, 252, 0.32);
      }
      html[data-theme="cool-astronaut"] .redemption-title {
        color: #f8fbff;
      }
      html[data-theme="cool-astronaut"] .redemption-meta,
      html[data-theme="cool-astronaut"] .redemption-right {
        color: #d6e2f5;
        opacity: 1;
      }

      /* === 成就牆：更亮的成就紀錄底色與清晰過濾列 === */
      html[data-theme="cool-astronaut"] .ach-filter-label {
        color: #e2ecfc;
      }
      html[data-theme="cool-astronaut"] .ach-filter-circle {
        border-color: #93c5fd;
        background: rgba(30, 41, 66, 0.78);
      }
      html[data-theme="cool-astronaut"] .ach-filter-input:checked + .ach-filter-circle {
        border-color: #38bdf8;
        background: #38bdf8;
      }
      html[data-theme="cool-astronaut"] .ach-filter-input:checked ~ .ach-filter-text {
        color: #f8fbff;
      }
      html[data-theme="cool-astronaut"] .achievement-card {
        background:
          linear-gradient(118deg, rgba(224, 242, 254, 0.34) 0%, rgba(203, 224, 255, 0.44) 17%, rgba(255, 255, 255, 0.26) 25%, rgba(165, 180, 252, 0.12) 34%, rgba(129, 140, 248, 0) 42%),
          linear-gradient(130deg, #475896 0%, #3d4885 44%, #4b3f8a 76%, #384378 100%) !important;
        border: 2px solid rgba(147, 197, 253, 0.62) !important;
        border-left: 7px solid #56d4ff !important;
        box-shadow: 0 6px 18px rgba(10, 16, 36, 0.46), 0 0 14px rgba(99, 102, 241, 0.26), inset 0 1px 0 rgba(255, 255, 255, 0.38) !important;
      }
      html[data-theme="cool-astronaut"] .achievement-card .achievement-name {
        color: #f8fbff !important;
        text-shadow: 0 1px 2px rgba(15, 23, 42, 0.62);
      }
      html[data-theme="cool-astronaut"] .achievement-card .achievement-meta {
        color: #dbeafe !important;
        text-shadow: 0 1px 2px rgba(15, 23, 42, 0.52);
      }
      html[data-theme="cool-astronaut"] .achievement-card .achievement-age-tag {
        background: rgba(15, 23, 42, 0.48) !important;
        border: 1px solid rgba(186, 230, 253, 0.46);
        color: #e0f2fe !important;
      }
      html[data-theme="cool-astronaut"] .achievement-card.rose-gold {
        background:
          linear-gradient(118deg, rgba(243, 232, 255, 0.36) 0%, rgba(221, 214, 254, 0.46) 17%, rgba(255, 255, 255, 0.26) 25%, rgba(196, 181, 253, 0.14) 34%, rgba(168, 85, 247, 0) 43%),
          linear-gradient(130deg, #534d9c 0%, #4a4091 44%, #61459c 76%, #434085 100%) !important;
        border: 2px solid rgba(196, 181, 253, 0.66) !important;
        border-left: 7px solid #c084fc !important;
        box-shadow: 0 6px 18px rgba(10, 16, 36, 0.46), 0 0 14px rgba(168, 85, 247, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.38) !important;
      }
      html[data-theme="cool-astronaut"] .achievement-card.rose-gold .achievement-name {
        color: #faf5ff !important;
        text-shadow: 0 1px 2px rgba(15, 23, 42, 0.62);
      }
      html[data-theme="cool-astronaut"] .achievement-card.rose-gold .achievement-meta {
        color: #ede9fe !important;
        text-shadow: 0 1px 2px rgba(15, 23, 42, 0.52);
      }
      html[data-theme="cool-astronaut"] .achievement-card.rose-gold .achievement-age-tag {
        background: rgba(15, 23, 42, 0.48) !important;
        border: 1px solid rgba(216, 180, 254, 0.5);
        color: #f3e8ff !important;
      }

      /* === 週期任務 / 目標模式切換箭頭改淺色 === */
      html[data-theme="cool-astronaut"] .mode-switch-arrow {
        color: #e0f2fe !important;
        text-shadow: 0 0 8px rgba(56, 189, 248, 0.7);
      }

      /* === 目標模式全面套用太空人深色主題與高對比字色 === */
      html[data-theme="cool-astronaut"] .simple-mode-bar {
        background: rgba(22, 30, 48, 0.92);
        border-bottom: 2px solid rgba(125, 211, 252, 0.28);
      }
      html[data-theme="cool-astronaut"] .simple-mode-title {
        color: #f4f8ff;
        text-shadow: 0 0 10px rgba(56, 189, 248, 0.35);
      }
      html[data-theme="cool-astronaut"] .simple-goal-card {
        background: linear-gradient(145deg, rgba(31, 43, 70, 0.96) 0%, rgba(22, 31, 52, 0.96) 100%);
        border: 2.5px solid #56d4ff;
        box-shadow: 0 6px 18px rgba(10, 16, 30, 0.45), 0 0 12px rgba(86, 212, 255, 0.18);
      }
      html[data-theme="cool-astronaut"] .simple-goal-badge {
        background: rgba(168, 85, 247, 0.28);
        color: #f3e8ff;
        border: 1.5px solid rgba(192, 132, 252, 0.72);
      }
      html[data-theme="cool-astronaut"] .simple-goal-hint {
        color: #bae6fd;
      }
      html[data-theme="cool-astronaut"] .simple-goal-name {
        color: #f8fbff !important;
      }
      html[data-theme="cool-astronaut"] .simple-goal-card .big-reward-progress-track {
        background: rgba(15, 23, 42, 0.75);
        border: 1px solid rgba(125, 211, 252, 0.28);
      }
      html[data-theme="cool-astronaut"] .simple-goal-card .big-reward-progress-text {
        color: #dbeafe;
      }
      html[data-theme="cool-astronaut"] .simple-goal-deadline-row {
        border-top-color: rgba(148, 163, 184, 0.35);
        color: #d6e2f5;
      }
      html[data-theme="cool-astronaut"] .simple-goal-days:not(.overdue) {
        color: #7dd3fc;
      }
      html[data-theme="cool-astronaut"] .simple-goal-days.overdue {
        color: #fda4af;
      }
      html[data-theme="cool-astronaut"] .simple-stamp-grid {
        background: rgba(24, 33, 54, 0.92);
        border: 2.5px solid rgba(125, 211, 252, 0.38);
        box-shadow: 0 6px 18px rgba(10, 16, 30, 0.42);
      }
      html[data-theme="cool-astronaut"] .simple-stamp-box {
        background: rgba(15, 23, 42, 0.72);
        border-color: rgba(148, 163, 184, 0.48);
      }
      html[data-theme="cool-astronaut"] .simple-stamp-box.is-next {
        background: rgba(56, 189, 248, 0.22);
        border-color: #56d4ff;
        box-shadow: 0 0 10px rgba(86, 212, 255, 0.34);
      }
      html[data-theme="cool-astronaut"] .simple-stamp-num {
        color: #b4c4de;
      }
      html[data-theme="cool-astronaut"] .simple-stamp-box.is-next .simple-stamp-num {
        color: #e0f2fe;
      }

      /* === 彈窗與表單在深色太空人主題下的文字清晰度 === */
      html[data-theme="cool-astronaut"] .modal-box {
        background: #1b2438;
        color: #eef4ff;
        border: 2px solid rgba(125, 211, 252, 0.45);
      }
      html[data-theme="cool-astronaut"] .modal-title,
      html[data-theme="cool-astronaut"] .form-label,
      html[data-theme="cool-astronaut"] .stamp-picker-section-title,
      html[data-theme="cool-astronaut"] .crop-zoom-row,
      html[data-theme="cool-astronaut"] .cd-input-unit {
        color: #f4f8ff;
      }
      html[data-theme="cool-astronaut"] .modal-box p[style*="color:#4b5563"],
      html[data-theme="cool-astronaut"] .modal-box p[style*="color:#6b7280"],
      html[data-theme="cool-astronaut"] .modal-box p[style*="color:#374151"],
      html[data-theme="cool-astronaut"] .modal-box p[style*="color:#1f2937"],
      html[data-theme="cool-astronaut"] .modal-box p[style*="color:#9ca3af"],
      html[data-theme="cool-astronaut"] .modal-box span[style*="color:#6b7280"],
      html[data-theme="cool-astronaut"] .modal-box span[style*="color:#475569"],
      html[data-theme="cool-astronaut"] .modal-box span[style*="color:#4b5563"],
      html[data-theme="cool-astronaut"] .modal-box div[style*="color:#6b7280"],
      html[data-theme="cool-astronaut"] .modal-box div[style*="color:#4b5563"],
      html[data-theme="cool-astronaut"] .modal-box div[style*="color:#111827"],
      html[data-theme="cool-astronaut"] .modal-box label[style*="color:#4b5563"] {
        color: #cbd8f0 !important;
      }
      html[data-theme="cool-astronaut"] .modal-box .form-input,
      html[data-theme="cool-astronaut"] .modal-box .setting-select {
        background: #0f172a;
        color: #f8fbff;
        border-color: rgba(125, 211, 252, 0.42);
      }
      html[data-theme="cool-astronaut"] .modal-box .menu-list-btn,
      html[data-theme="cool-astronaut"] .modal-box .setting-select-box,
      html[data-theme="cool-astronaut"] .modal-box .theme-option-card,
      html[data-theme="cool-astronaut"] .modal-box .frame-overview-card,
      html[data-theme="cool-astronaut"] .modal-box .guide-section {
        background: #24304a;
        color: #f4f8ff;
        border-color: rgba(148, 163, 184, 0.36);
      }
      html[data-theme="cool-astronaut"] .modal-box .theme-option-card.active {
        background: rgba(56, 189, 248, 0.2);
        border-color: #56d4ff;
      }
      html[data-theme="cool-astronaut"] .modal-box .theme-option-name,
      html[data-theme="cool-astronaut"] .modal-box .frame-overview-title,
      html[data-theme="cool-astronaut"] .modal-box .guide-scroll-area,
      html[data-theme="cool-astronaut"] .modal-box .preset-stamp-label {
        color: #f1f6ff;
      }
      html[data-theme="cool-astronaut"] .modal-box .theme-option-desc,
      html[data-theme="cool-astronaut"] .modal-box .frame-overview-desc {
        color: #cbd8f0;
      }
      html[data-theme="cool-astronaut"] .modal-box .chip-check:not(.chip-check-achievement) {
        background: #283654 !important;
        color: #eef4ff !important;
        border: 1px solid rgba(148, 163, 184, 0.35);
      }
      html[data-theme="cool-astronaut"] .modal-box .btn-secondary {
        background: #33415c;
        color: #f1f6ff;
      }
      html[data-theme="cool-astronaut"] .modal-box .guide-tabs {
        background: #0f172a;
      }
      html[data-theme="cool-astronaut"] .modal-box .guide-tab-btn:not(.active) {
        color: #cbd8f0;
      }
      html[data-theme="cool-astronaut"] .modal-box .guide-table th {
        background: #1e2a44;
        color: #f8fbff;
        border-color: rgba(148, 163, 184, 0.35);
      }
      html[data-theme="cool-astronaut"] .modal-box .guide-table td {
        color: #e2ecfc;
        border-color: rgba(148, 163, 184, 0.3);
      }
      html[data-theme="cool-astronaut"] .modal-box .invite-code-box {
        background: rgba(15, 23, 42, 0.72);
        border-color: #56d4ff;
      }
      html[data-theme="cool-astronaut"] .modal-box .invite-code-num {
        color: #7dd3fc;
      }
      html[data-theme="cool-astronaut"] .modal-box .frame-preview-nav-btn {
        background: #24304a;
        color: #f1f6ff;
        border-color: rgba(125, 211, 252, 0.4);
      }
      html[data-theme="cool-astronaut"] .modal-box div[style*="border-radius:12px;background:#"] {
        color: #1f2937;
      }

      /* === 設定按鈕：太空人頭盔（笑臉 -> 打瞌睡 -> 驚醒 -> 笑臉） === */
      .sp-gear-helmet-svg {
        display: none;
        width: 100%;
        height: 100%;
        overflow: visible;
        pointer-events: none;
      }
      html[data-theme="cool-astronaut"] #btn-open-settings {
        background: transparent !important;
        border: none !important;
        border-color: transparent !important;
        padding: 0 !important;
        box-shadow: none !important;
        overflow: visible !important;
      }
      html[data-theme="cool-astronaut"] #btn-open-settings > svg:not(.sp-gear-helmet-svg),
      html[data-theme="cool-astronaut"] .inline-gear-icon > svg:not(.sp-gear-helmet-svg) {
        display: none;
      }
      html[data-theme="cool-astronaut"] #btn-open-settings > .sp-gear-helmet-svg,
      html[data-theme="cool-astronaut"] .inline-gear-icon > .sp-gear-helmet-svg {
        display: block;
      }
      html[data-theme="cool-astronaut"] #btn-open-settings > .sp-gear-helmet-svg {
        transform: scale(1.24);
        transform-origin: center center;
        filter: drop-shadow(0 2px 8px rgba(86, 212, 255, 0.48));
      }
      html[data-theme="cool-astronaut"] .sp-gear-helmet-head {
        transform-box: view-box;
        transform-origin: 50px 58px;
        animation: spGearHeadMotion 8.5s ease-in-out infinite;
      }
      html[data-theme="cool-astronaut"] .sp-gear-face-smile {
        animation: spGearFaceSmile 8.5s linear infinite;
      }
      html[data-theme="cool-astronaut"] .sp-gear-face-sleep {
        animation: spGearFaceSleep 8.5s linear infinite;
      }
      html[data-theme="cool-astronaut"] .sp-gear-face-wake {
        animation: spGearFaceWake 8.5s linear infinite;
      }
      html[data-theme="cool-astronaut"] .sp-gear-zzz {
        transform-box: fill-box;
        transform-origin: center;
        animation: spGearZzzFloat 8.5s ease-in-out infinite;
      }
      html[data-theme="cool-astronaut"] .sp-gear-wake-pop {
        transform-box: fill-box;
        transform-origin: center;
        animation: spGearWakePop 8.5s ease-out infinite;
      }
      @keyframes spGearHeadMotion {
        0%, 34% { transform: translateY(0px) rotate(0deg); }
        42%, 52% { transform: translateY(2.2px) rotate(-6deg); }
        58%, 68% { transform: translateY(3.2px) rotate(-9deg); }
        71% { transform: translateY(-3.5px) rotate(5deg); }
        75%, 91% { transform: translateY(0px) rotate(0deg); }
        100% { transform: translateY(0px) rotate(0deg); }
      }
      @keyframes spGearFaceSmile {
        0%, 34% { opacity: 1; }
        36%, 93% { opacity: 0; }
        95%, 100% { opacity: 1; }
      }
      @keyframes spGearFaceSleep {
        0%, 34% { opacity: 0; }
        36%, 68% { opacity: 1; }
        70%, 100% { opacity: 0; }
      }
      @keyframes spGearFaceWake {
        0%, 68% { opacity: 0; }
        70%, 93% { opacity: 1; }
        95%, 100% { opacity: 0; }
      }
      @keyframes spGearZzzFloat {
        0%, 35% { opacity: 0; transform: translate(0px, 3px) scale(0.8); }
        42% { opacity: 1; transform: translate(1px, 0px) scale(1); }
        56% { opacity: 0.95; transform: translate(2.5px, -3.5px) scale(1.08); }
        68% { opacity: 0; transform: translate(4px, -6.5px) scale(0.88); }
        100% { opacity: 0; }
      }
      @keyframes spGearWakePop {
        0%, 69% { opacity: 0; transform: scale(0.35); }
        73% { opacity: 1; transform: scale(1.28); }
        79%, 92% { opacity: 1; transform: scale(1); }
        95%, 100% { opacity: 0; transform: scale(0.7); }
      }

      /* === 當日一般任務外框：酷萌單推進器火箭順時針繞行（排除解鎖成就任務） === */
      .sp-task-rocket-svg {
        display: none;
        position: absolute;
        left: 0;
        top: 0;
        width: 56px;
        height: 56px;
        margin-left: -28px;
        margin-top: -28px;
        pointer-events: none;
        z-index: 8;
        overflow: visible;
        will-change: transform;
        transform-origin: 50% 50%;
        filter: drop-shadow(0 0 5px rgba(56, 189, 248, 0.72));
      }
      html[data-theme="cool-astronaut"] #task-wall-list > .task-item:not(.achievement-task):not(.edit-mode-item):not(.dragging):not(.task-pop-out):not(.task-pop-in-prep) > .sp-task-rocket-svg {
        display: block;
      }
      .sp-rocket-flame {
        transform-box: fill-box;
        transform-origin: 100% 50%;
        animation: spRocketFlameFlicker 0.22s ease-in-out infinite alternate;
      }
      @keyframes spRocketFlameFlicker {
        0% { transform: scaleX(0.76) scaleY(0.88); opacity: 0.86; }
        100% { transform: scaleX(1.25) scaleY(1.08); opacity: 1; }
      }

      /* === 跨日前火箭原地小爆炸特效 === */
      .sp-rocket-boom {
        position: absolute;
        width: 54px;
        height: 54px;
        margin-left: -27px;
        margin-top: -27px;
        pointer-events: none;
        z-index: 40;
        transform-origin: center center;
        animation: spRocketBoomPop 0.48s cubic-bezier(0.18, 0.89, 0.32, 1.2) forwards;
      }
      .sp-rocket-boom svg {
        width: 100%;
        height: 100%;
        display: block;
        overflow: visible;
      }
      .sp-rocket-boom-ring {
        transform-box: fill-box;
        transform-origin: center;
        animation: spRocketBoomRing 0.46s ease-out forwards;
      }
      @keyframes spRocketBoomPop {
        0% { transform: scale(0.28) rotate(-18deg); opacity: 1; }
        38% { transform: scale(1.18) rotate(8deg); opacity: 1; }
        72% { transform: scale(1.32) rotate(18deg); opacity: 0.85; }
        100% { transform: scale(1.52) rotate(26deg); opacity: 0; }
      }
      @keyframes spRocketBoomRing {
        0% { transform: scale(0.35); opacity: 0.95; }
        100% { transform: scale(1.65); opacity: 0; }
      }

      @media (prefers-reduced-motion: reduce) {
        .history-frame-box .sp-helmet-animated .sp-helmet-float,
        .history-frame-box .sp-helmet-animated .sp-antenna-glow,
        .sp-rocket-flame,
        .sp-gear-helmet-head {
          animation: none;
        }
        .history-frame-box .sp-beam-top,
        .history-frame-box .sp-beam-right,
        .history-frame-box .sp-beam-bottom,
        .history-frame-box .sp-beam-left {
          animation: none;
          opacity: 0;
        }
      }
    `;
  }

  /* 設定按鈕專屬：太空人頭盔（笑臉 -> 打瞌睡 -> 驚醒 -> 笑臉） */
  function ensureGearHelmetIcon() {
    const btn = document.getElementById("btn-open-settings");
    if (!btn || btn.querySelector(".sp-gear-helmet-svg")) return;
    btn.insertAdjacentHTML("beforeend", `
      <svg class="sp-gear-helmet-svg" viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id="spGearShellGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ffffff" />
            <stop offset="60%" stop-color="#dbeafe" />
            <stop offset="100%" stop-color="#93c5fd" />
          </linearGradient>
          <linearGradient id="spGearVisorGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#1e2948" />
            <stop offset="55%" stop-color="#282366" />
            <stop offset="100%" stop-color="#0f172a" />
          </linearGradient>
        </defs>
        <g class="sp-gear-helmet-head">
          <!-- 小天線 -->
          <line x1="50" y1="16" x2="50" y2="8" stroke="#0f172a" stroke-width="4.5" stroke-linecap="round" />
          <circle cx="50" cy="7" r="5" fill="#56d4ff" stroke="#0f172a" stroke-width="3" />
          <!-- 兩側紫耳罩 -->
          <rect x="8" y="42" width="11" height="22" rx="5" fill="#a855f7" stroke="#0f172a" stroke-width="3.5" />
          <rect x="81" y="42" width="11" height="22" rx="5" fill="#a855f7" stroke="#0f172a" stroke-width="3.5" />
          <!-- 圓潤頭盔外殼 -->
          <rect x="16" y="18" width="68" height="66" rx="30" fill="url(#spGearShellGrad)" stroke="#0f172a" stroke-width="4.5" />
          <!-- 深空面罩 -->
          <rect x="24" y="30" width="52" height="40" rx="18" fill="url(#spGearVisorGrad)" stroke="#0f172a" stroke-width="3.5" />

          <!-- 表情 1：笑臉 -->
          <g class="sp-gear-face-smile">
            <path d="M 34 49 Q 39 42, 44 49" fill="none" stroke="#7dd3fc" stroke-width="3.8" stroke-linecap="round" />
            <path d="M 56 49 Q 61 42, 66 49" fill="none" stroke="#7dd3fc" stroke-width="3.8" stroke-linecap="round" />
            <circle cx="33" cy="54" r="2.8" fill="#f472b6" opacity="0.72" />
            <circle cx="67" cy="54" r="2.8" fill="#f472b6" opacity="0.72" />
            <path d="M 43 56 Q 50 63, 57 56" fill="none" stroke="#fde047" stroke-width="3.6" stroke-linecap="round" />
          </g>

          <!-- 表情 2：打瞌睡 -->
          <g class="sp-gear-face-sleep">
            <path d="M 33 49 Q 39 54.5, 45 49" fill="none" stroke="#93c5fd" stroke-width="3.6" stroke-linecap="round" />
            <path d="M 55 49 Q 61 54.5, 67 49" fill="none" stroke="#93c5fd" stroke-width="3.6" stroke-linecap="round" />
            <ellipse cx="50" cy="59.5" rx="3.4" ry="2.5" fill="#fde047" opacity="0.92" />
            <g class="sp-gear-zzz">
              <text x="63" y="38" fill="#fef08a" font-size="13" font-weight="900" font-family="sans-serif">z</text>
              <text x="72" y="29" fill="#bae6fd" font-size="15" font-weight="900" font-family="sans-serif">Z</text>
            </g>
          </g>

          <!-- 表情 3：驚醒 -->
          <g class="sp-gear-face-wake">
            <circle cx="39" cy="48" r="6.3" fill="#e0f2fe" />
            <circle cx="39" cy="48" r="2.5" fill="#0f172a" />
            <circle cx="61" cy="48" r="6.3" fill="#e0f2fe" />
            <circle cx="61" cy="48" r="2.5" fill="#0f172a" />
            <ellipse cx="50" cy="60" rx="4.2" ry="5.3" fill="#fde047" stroke="#0f172a" stroke-width="1.6" />
            <g class="sp-gear-wake-pop">
              <path d="M 79 18 L 83 28" stroke="#fde047" stroke-width="4" stroke-linecap="round" />
              <circle cx="84.5" cy="33.5" r="2.6" fill="#fde047" />
            </g>
          </g>

          <!-- 領環高光 -->
          <path d="M 32 78 Q 50 84, 68 78" fill="none" stroke="#38bdf8" stroke-width="4" stroke-linecap="round" />
        </g>
      </svg>
    `);
  }

  /* 依順時針圓角矩形軌道取樣座標與切線角度（純剛體位移＋旋轉，不變形） */
  function sampleClockwiseRoundedRect(m, dist) {
    const { w, h, rad, sw, sh, arc, perim } = m;
    let d = ((dist % perim) + perim) % perim;

    if (d < sw) {
      return { x: rad + d, y: 0, deg: 0 };
    }
    d -= sw;
    if (d < arc) {
      const t = d / arc;
      const a = -Math.PI / 2 + t * (Math.PI / 2);
      return { x: (w - rad) + rad * Math.cos(a), y: rad + rad * Math.sin(a), deg: t * 90 };
    }
    d -= arc;
    if (d < sh) {
      return { x: w, y: rad + d, deg: 90 };
    }
    d -= sh;
    if (d < arc) {
      const t = d / arc;
      const a = t * (Math.PI / 2);
      return { x: (w - rad) + rad * Math.cos(a), y: (h - rad) + rad * Math.sin(a), deg: 90 + t * 90 };
    }
    d -= arc;
    if (d < sw) {
      return { x: (w - rad) - d, y: h, deg: 180 };
    }
    d -= sw;
    if (d < arc) {
      const t = d / arc;
      const a = Math.PI / 2 + t * (Math.PI / 2);
      return { x: rad + rad * Math.cos(a), y: (h - rad) + rad * Math.sin(a), deg: 180 + t * 90 };
    }
    d -= arc;
    if (d < sh) {
      return { x: 0, y: (h - rad) - d, deg: 270 };
    }
    d -= sh;
    const t = Math.min(1, d / arc);
    const a = Math.PI + t * (Math.PI / 2);
    return { x: rad + rad * Math.cos(a), y: rad + rad * Math.sin(a), deg: 270 + t * 90 };
  }

  function applyTaskRocketTransform(svg, nowMs) {
    const m = svg._rocketMetrics;
    if (!m || m.perim <= 0) return;
    const startRatio = Number(svg.dataset.startRatio) || 0;
    const dur = Number(svg.dataset.dur) || 10;
    const dist = (startRatio + (nowMs / 1000) / dur) * m.perim;
    const pt = sampleClockwiseRoundedRect(m, dist);
    svg.style.transform = `translate3d(${pt.x.toFixed(2)}px, ${pt.y.toFixed(2)}px, 0) rotate(${pt.deg.toFixed(2)}deg)`;
  }

  function startTaskRocketLoop() {
    if (spRocketRafId) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tick = (nowMs) => {
      if (document.documentElement.dataset.theme !== "cool-astronaut" || document.body.classList.contains("midnight-lock")) {
        spRocketRafId = 0;
        return;
      }
      const listEl = document.getElementById("task-wall-list");
      if (!listEl) {
        spRocketRafId = 0;
        return;
      }
      const rockets = listEl.querySelectorAll(":scope > .task-item > .sp-task-rocket-svg");
      if (rockets.length === 0) {
        spRocketRafId = 0;
        return;
      }
      const tabTasks = document.getElementById("tab-tasks");
      if (!document.hidden && (!tabTasks || !tabTasks.classList.contains("hidden"))) {
        rockets.forEach((svg) => applyTaskRocketTransform(svg, nowMs));
      }
      spRocketRafId = requestAnimationFrame(tick);
    };
    spRocketRafId = requestAnimationFrame(tick);
  }

  function updateTaskRocketGeometry(item) {
    const svg = item.querySelector(":scope > .sp-task-rocket-svg");
    if (!svg) return;
    const w = Math.round(item.clientWidth);
    const h = Math.round(item.clientHeight);
    if (w < 40 || h < 30) return;

    const cs = window.getComputedStyle(item);
    const parsedR = parseFloat(cs.borderTopLeftRadius);
    const rad = Math.max(4, Math.min(Number.isFinite(parsedR) && parsedR > 0 ? parsedR : 18, w / 2 - 2, h / 2 - 2));
    const sizeKey = `${w}x${h}x${rad.toFixed(1)}`;
    if (svg.dataset.sizeKey === sizeKey && svg._rocketMetrics) return;
    svg.dataset.sizeKey = sizeKey;

    const sw = Math.max(0, w - 2 * rad);
    const sh = Math.max(0, h - 2 * rad);
    const arc = (Math.PI * rad) / 2;
    const perim = 2 * sw + 2 * sh + 4 * arc;
    svg._rocketMetrics = { w, h, rad, sw, sh, arc, perim };
    applyTaskRocketTransform(svg, performance.now());
  }

  function createTaskRocketSVG(taskId, index) {
    const svgNS = "http://www.w3.org/2000/svg";
    const seed = hashString(taskId || `idx_${index}`);
    const startEdge = (index + (seed % 4)) % 4;
    const startFrac = 0.18 + (((seed >>> 3) % 64) / 100);
    const startRatio = (startEdge + startFrac) / 4;
    const dur = +(8.6 + ((seed >>> 9) % 24) * 0.14).toFixed(2); // 8.6s ~ 11.8s 錯開速度

    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "sp-task-rocket-svg");
    svg.setAttribute("viewBox", "0 0 56 56");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("overflow", "visible");
    svg.dataset.startRatio = String(startRatio);
    svg.dataset.dur = String(dur);

    const clipId = `spRocketClip_${seed}_${index}`;
    const bodyGradId = `spRocketBody_${seed}_${index}`;

    svg.innerHTML = `
      <defs>
        <clipPath id="${clipId}">
          <path d="M -10.5 -7.0 C -4 -7.8, 3.5 -7.6, 10.5 -4.4 C 13.4 -3.0, 14.8 -1.4, 14.8 0 C 14.8 1.4, 13.4 3.0, 10.5 4.4 C 3.5 7.6, -4 7.8, -10.5 7.0 Z" />
        </clipPath>
        <linearGradient id="${bodyGradId}" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#f8fafc" />
          <stop offset="52%" stop-color="#bae6fd" />
          <stop offset="100%" stop-color="#60a5fa" />
        </linearGradient>
      </defs>
      <g class="sp-rocket-body" transform="translate(28, 28) scale(0.84)">
        <!-- 單一推進器噴射火焰 -->
        <g class="sp-rocket-flame">
          <path d="M -15.2 -3.3 C -18.8 -4.4, -21.5 -2.2, -24.2 0 C -21.5 2.2, -18.8 4.4, -15.2 3.3 Z" fill="#f97316" />
          <path d="M -15.2 -1.9 C -17.8 -2.5, -19.6 -1.2, -21.2 0 C -19.6 1.2, -17.8 2.5, -15.2 1.9 Z" fill="#fef08a" />
        </g>
        <!-- 單一梯形推進器噴嘴 -->
        <path d="M -10.5 -3.4 L -15.5 -4.6 L -15.5 4.6 L -10.5 3.4 Z"
          fill="#94a3b8" stroke="#1e293b" stroke-width="1.15" stroke-linejoin="round" />
        <line x1="-11.6" y1="-2.2" x2="-14.4" y2="-2.9" stroke="#e2e8f0" stroke-width="1.1" stroke-linecap="round" />
        <!-- 兩側平底尾翼（底部齊平機尾，無勾角） -->
        <path d="M -1.5 -7.0 C -4.5 -10.8, -7.8 -12.8, -9.8 -12.8 Q -10.5 -12.8, -10.5 -11.8 L -10.5 -6.8 Z"
          fill="#fb7185" stroke="#1e293b" stroke-width="1.15" stroke-linejoin="round" />
        <path d="M -1.5 7.0 C -4.5 10.8, -7.8 12.8, -9.8 12.8 Q -10.5 12.8, -10.5 11.8 L -10.5 6.8 Z"
          fill="#fb7185" stroke="#1e293b" stroke-width="1.15" stroke-linejoin="round" />
        <!-- 圓潤流線火箭本體（指向 +X） -->
        <path d="M -10.5 -7.0 C -4 -7.8, 3.5 -7.6, 10.5 -4.4 C 13.4 -3.0, 14.8 -1.4, 14.8 0 C 14.8 1.4, 13.4 3.0, 10.5 4.4 C 3.5 7.6, -4 7.8, -10.5 7.0 Z"
          fill="url(#${bodyGradId})" />
        <!-- 機身條紋、小星星與高光（裁切於機身輪廓內） -->
        <g clip-path="url(#${clipId})">
          <rect x="-10.5" y="-9" width="2.1" height="18" fill="#38bdf8" />
          <rect x="-5.5" y="-9" width="3.3" height="18" fill="#a855f7" />
          <rect x="-0.6" y="-9" width="1.3" height="18" fill="#fde047" />
          <polygon points="-7.0,2.0 -6.55,3.15 -5.35,3.25 -6.28,4.02 -5.98,5.18 -7.0,4.55 -8.02,5.18 -7.72,4.02 -8.65,3.25 -7.45,3.15"
            fill="#fde047" />
          <path d="M -9.2 -5.4 C -3.5 -6.2, 3.2 -6.0, 9.6 -3.3"
            fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity="0.72" />
        </g>
        <!-- 機身外框描邊 -->
        <path d="M -10.5 -7.0 C -4 -7.8, 3.5 -7.6, 10.5 -4.4 C 13.4 -3.0, 14.8 -1.4, 14.8 0 C 14.8 1.4, 13.4 3.0, 10.5 4.4 C 3.5 7.6, -4 7.8, -10.5 7.0 Z"
          fill="none" stroke="#1e293b" stroke-width="1.2" stroke-linejoin="round" />
        <!-- 大圓形舷窗 -->
        <circle cx="5.2" cy="0" r="4.1" fill="#6d28d9" stroke="#1e293b" stroke-width="1.05" />
        <circle cx="5.2" cy="0" r="2.6" fill="#38bdf8" stroke="#e0f2fe" stroke-width="0.7" />
        <circle cx="6.1" cy="-0.9" r="0.85" fill="#ffffff" />
      </g>
    `;
    return svg;

  }

  /* 跨日動畫啟動前：讓當下所有火箭在原地小爆炸後消失 */
  function spawnRocketBoomAt(scrollEl, x, y) {
    const boom = document.createElement("div");
    boom.className = "sp-rocket-boom";
    boom.setAttribute("aria-hidden", "true");
    boom.style.left = `${Math.round(x)}px`;
    boom.style.top = `${Math.round(y)}px`;
    boom.innerHTML = `
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <circle class="sp-rocket-boom-ring" cx="30" cy="30" r="17" fill="none" stroke="#fde047" stroke-width="2.6" />
        <path d="M 30 5 L 35 19 L 49 12 L 42 25 L 56 30 L 42 35 L 49 48 L 35 41 L 30 55 L 25 41 L 11 48 L 18 35 L 4 30 L 18 25 L 11 12 L 25 19 Z"
          fill="#fb923c" stroke="#7c2d12" stroke-width="1.6" stroke-linejoin="round" />
        <path d="M 30 13 L 33.5 23.5 L 44 21 L 38 30 L 44 39 L 33.5 36.5 L 30 47 L 26.5 36.5 L 16 39 L 22 30 L 16 21 L 26.5 23.5 Z"
          fill="#fef08a" />
        <circle cx="30" cy="30" r="6" fill="#ffffff" />
        <circle cx="11" cy="22" r="2.4" fill="#fde047" />
        <circle cx="49" cy="20" r="2.2" fill="#fb923c" />
        <circle cx="46" cy="44" r="2.3" fill="#fef08a" />
        <circle cx="14" cy="43" r="2" fill="#f97316" />
      </svg>
    `;
    scrollEl.appendChild(boom);
    setTimeout(() => boom.remove(), 520);
  }

  function triggerMidnightRocketExplosions() {
    if (document.documentElement.dataset.theme !== "cool-astronaut") return;
    const tabTasks = document.getElementById("tab-tasks");
    if (!tabTasks || tabTasks.classList.contains("hidden")) return;

    const scrollEl = document.getElementById("task-wall-scroll");
    const listEl = document.getElementById("task-wall-list");
    if (!scrollEl || !listEl) return;

    const scrollRect = scrollEl.getBoundingClientRect();
    const rocketSvgs = [...listEl.querySelectorAll(":scope > .task-item > .sp-task-rocket-svg")];
    if (rocketSvgs.length === 0) return;

    rocketSvgs.forEach((svg) => {
      const bodyEl = svg.querySelector(".sp-rocket-body") || svg.querySelector(".sp-rocket-mover");
      if (bodyEl) {
        const rRect = bodyEl.getBoundingClientRect();
        if (rRect.width > 0 && rRect.height > 0) {
          const cx = rRect.left + rRect.width / 2 - scrollRect.left + scrollEl.scrollLeft;
          const cy = rRect.top + rRect.height / 2 - scrollRect.top + scrollEl.scrollTop;
          spawnRocketBoomAt(scrollEl, cx, cy);
        }
      }
      svg.remove();
    });
  }

  function syncTodayTaskRockets() {
    if (document.documentElement.dataset.theme !== "cool-astronaut") return;
    if (document.body.classList.contains("midnight-lock")) return;
    const listEl = document.getElementById("task-wall-list");
    if (!listEl) return;

    const todayItems = [...listEl.children].filter(
      (el) => el.classList && el.classList.contains("task-item")
    );
    todayItems.forEach((item, idx) => {
      if (item.classList.contains("achievement-task")) {
        item.querySelector(":scope > .sp-task-rocket-svg")?.remove();
        return;
      }
      if (!item.querySelector(":scope > .sp-task-rocket-svg")) {
        const taskId = item.dataset.taskId || `row_${idx}`;
        item.appendChild(createTaskRocketSVG(taskId, idx));
      }
      updateTaskRocketGeometry(item);
      if (spRocketResizeObserver && !item.dataset.spRocketObserved) {
        item.dataset.spRocketObserved = "1";
        spRocketResizeObserver.observe(item);
      }
    });
    startTaskRocketLoop();

  }

  function initAstronautRuntime() {
    if (spRuntimeInitialized) {
      ensureAstronautAnimStyle();
      ensureGearHelmetIcon();
      syncTodayTaskRockets();
      return;
    }
    spRuntimeInitialized = true;
    wasMidnightLocked = document.body.classList.contains("midnight-lock");
    ensureAstronautAnimStyle();
    ensureGearHelmetIcon();

    if (typeof ResizeObserver === "function") {
      spRocketResizeObserver = new ResizeObserver((entries) => {
        if (document.documentElement.dataset.theme !== "cool-astronaut") return;
        entries.forEach((entry) => {
          if (entry.target && entry.target.classList?.contains("task-item")) {
            updateTaskRocketGeometry(entry.target);
          }
        });
      });
    }

    syncTodayTaskRockets();

    const listEl = document.getElementById("task-wall-list");
    if (listEl && typeof MutationObserver === "function") {
      const listObserver = new MutationObserver(() => {
        if (document.documentElement.dataset.theme === "cool-astronaut") {
          syncTodayTaskRockets();
        }
      });
      listObserver.observe(listEl, { childList: true });
    }

    if (typeof MutationObserver === "function") {
      const themeObserver = new MutationObserver(() => {
        if (document.documentElement.dataset.theme === "cool-astronaut") {
          ensureAstronautAnimStyle();
          ensureGearHelmetIcon();
          syncTodayTaskRockets();
        }
      });
      themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

      const bodyObserver = new MutationObserver(() => {
        const isLocked = document.body.classList.contains("midnight-lock");
        if (isLocked && !wasMidnightLocked) {
          wasMidnightLocked = true;
          triggerMidnightRocketExplosions();
        } else if (!isLocked && wasMidnightLocked) {
          wasMidnightLocked = false;
          if (document.documentElement.dataset.theme === "cool-astronaut") {
            syncTodayTaskRockets();
          }
        }
      });
      bodyObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    }
  }

  /* 角落裝飾：放大版 Q 版太空人頭盔（無面罩藍色反光條） */
  function getAstronautCornerSVG(posClass, joinTransform, cx, cy, tiltDeg, gid, animated) {
    const animClass = animated ? " sp-helmet-animated" : "";
    return `
      <svg class="wood-corner ${posClass}${animClass}" viewBox="0 0 44 44" overflow="visible">
        <defs>
          <linearGradient id="${gid}_shell" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ffffff" />
            <stop offset="60%" stop-color="#dbe7f8" />
            <stop offset="100%" stop-color="#9fb4d4" />
          </linearGradient>
          <linearGradient id="${gid}_visor" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#1e2948" />
            <stop offset="55%" stop-color="#282366" />
            <stop offset="100%" stop-color="#0f172a" />
          </linearGradient>
        </defs>
        <!-- 轉角金屬底片（讓四邊太空艙框無縫銜接） -->
        <g${joinTransform ? ` transform="${joinTransform}"` : ""}>
          <path d="M 5.6 7.2 Q 5.6 5.6, 7.2 5.6 L 21.2 5.6 L 21.2 19.6 L 18.6 19.6 L 18.6 21.2 L 5.6 21.2 Z"
            fill="#34425e" stroke="#0f1523" stroke-width="2.1" stroke-linejoin="round" />
        </g>
        <!-- 放大版 Q 版太空人頭盔 -->
        <g transform="translate(${cx}, ${cy}) rotate(${tiltDeg}) scale(1.26)">
          <g class="sp-helmet-float">
            <!-- 可愛小天線 -->
            <path d="M 0 -10.2 L 0 -13.2" stroke="#0f1523" stroke-width="1.9" stroke-linecap="round" />
            <circle class="sp-antenna-glow" cx="0" cy="-14.4" r="2.3" fill="#56d4ff" stroke="#0f1523" stroke-width="1.4" />
            <!-- 兩側耳罩 -->
            <rect x="-12.2" y="-3.2" width="3.4" height="6.8" rx="1.6" fill="#a855f7" stroke="#0f1523" stroke-width="1.5" />
            <rect x="8.8" y="-3.2" width="3.4" height="6.8" rx="1.6" fill="#a855f7" stroke="#0f1523" stroke-width="1.5" />
            <!-- 頭盔主體 -->
            <rect x="-10.2" y="-10.2" width="20.4" height="19.4" rx="9.2"
              fill="url(#${gid}_shell)" stroke="#0f1523" stroke-width="1.9" />
            <!-- 酷炫深空面罩 -->
            <rect x="-7.4" y="-6.4" width="14.8" height="11.2" rx="5.2"
              fill="url(#${gid}_visor)" stroke="#0f1523" stroke-width="1.5" />
            <!-- 可愛閃亮眼與微笑 -->
            <circle cx="-3.1" cy="-1.2" r="1.45" fill="#7dd3fc" />
            <circle cx="3.1" cy="-1.2" r="1.45" fill="#7dd3fc" />
            <path d="M -1.7 1.6 Q 0 3.0, 1.7 1.6" fill="none" stroke="#fde047" stroke-width="1.35" stroke-linecap="round" />
            <!-- 下巴底座領環 -->
            <path d="M -6.2 7.8 Q 0 9.8, 6.2 7.8" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" />
          </g>
        </g>
      </svg>`;
  }

  function getAstronautFrameHTML(context = "history") {
    ensureAstronautAnimStyle();
    const seq = ++spFrameSeq;
    const isAnimated = context === "history";
    return `
      <div class="history-glass-layer" aria-hidden="true"></div>
      <div class="history-wood-frame" aria-hidden="true">
        <!-- 上邊條：太空艙銀藍金屬條 + 青藍實線與平滑漸層跑馬光束（順時針：左→右） -->
        <svg class="wood-rail-top" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <clipPath id="spb_${seq}_top_clip">
              <rect x="0" y="3" width="300" height="12" />
            </clipPath>
            <linearGradient id="spb_${seq}_top_glow" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#56d4ff" stop-opacity="0" />
              <stop offset="30%" stop-color="#7dd3fc" stop-opacity="0.34" />
              <stop offset="50%" stop-color="#e0f2fe" stop-opacity="0.62" />
              <stop offset="70%" stop-color="#7dd3fc" stop-opacity="0.34" />
              <stop offset="100%" stop-color="#56d4ff" stop-opacity="0" />
            </linearGradient>
            <linearGradient id="spb_${seq}_top_core" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#56d4ff" stop-opacity="0" />
              <stop offset="28%" stop-color="#bae6fd" stop-opacity="0.45" />
              <stop offset="50%" stop-color="#ffffff" stop-opacity="0.96" />
              <stop offset="72%" stop-color="#bae6fd" stop-opacity="0.45" />
              <stop offset="100%" stop-color="#56d4ff" stop-opacity="0" />
            </linearGradient>
          </defs>
          <path vector-effect="non-scaling-stroke" d="M 0 3 L 300 3 L 300 15 L 0 15 Z"
            fill="#3a4a68" stroke="#0f1523" stroke-width="2.3" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 10 6 L 290 6"
            fill="none" stroke="#9fb6d8" stroke-width="1.8" stroke-linecap="round" opacity="0.72" />
          <path vector-effect="non-scaling-stroke" d="M 0 11.2 L 300 11.2"
            fill="none" stroke="#56d4ff" stroke-width="2" stroke-linecap="round" opacity="0.82" />
          ${isAnimated ? `
          <g clip-path="url(#spb_${seq}_top_clip)">
            <rect class="sp-beam-top" x="0" y="9.1" width="140" height="4.2" fill="url(#spb_${seq}_top_glow)" />
            <rect class="sp-beam-top" x="0" y="10.2" width="140" height="2.0" fill="url(#spb_${seq}_top_core)" />
          </g>` : ""}
        </svg>
        <!-- 下邊條：太空艙深藍金屬條 + 青藍實線與平滑漸層跑馬光束（順時針：右→左） -->
        <svg class="wood-rail-bottom" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <clipPath id="spb_${seq}_bot_clip">
              <rect x="0" y="3" width="300" height="12" />
            </clipPath>
            <linearGradient id="spb_${seq}_bot_glow" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#56d4ff" stop-opacity="0" />
              <stop offset="30%" stop-color="#7dd3fc" stop-opacity="0.34" />
              <stop offset="50%" stop-color="#e0f2fe" stop-opacity="0.62" />
              <stop offset="70%" stop-color="#7dd3fc" stop-opacity="0.34" />
              <stop offset="100%" stop-color="#56d4ff" stop-opacity="0" />
            </linearGradient>
            <linearGradient id="spb_${seq}_bot_core" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#56d4ff" stop-opacity="0" />
              <stop offset="28%" stop-color="#bae6fd" stop-opacity="0.45" />
              <stop offset="50%" stop-color="#ffffff" stop-opacity="0.96" />
              <stop offset="72%" stop-color="#bae6fd" stop-opacity="0.45" />
              <stop offset="100%" stop-color="#56d4ff" stop-opacity="0" />
            </linearGradient>
          </defs>
          <path vector-effect="non-scaling-stroke" d="M 0 3 L 300 3 L 300 15 L 0 15 Z"
            fill="#32405c" stroke="#0f1523" stroke-width="2.3" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 10 6.2 L 290 6.2"
            fill="none" stroke="#8da6cc" stroke-width="1.6" stroke-linecap="round" opacity="0.65" />
          <path vector-effect="non-scaling-stroke" d="M 0 11.4 L 300 11.4"
            fill="none" stroke="#56d4ff" stroke-width="2" stroke-linecap="round" opacity="0.82" />
          ${isAnimated ? `
          <g clip-path="url(#spb_${seq}_bot_clip)">
            <rect class="sp-beam-bottom" x="0" y="9.3" width="140" height="4.2" fill="url(#spb_${seq}_bot_glow)" />
            <rect class="sp-beam-bottom" x="0" y="10.4" width="140" height="2.0" fill="url(#spb_${seq}_bot_core)" />
          </g>` : ""}
        </svg>
        <!-- 左邊條：冷灰紫調金屬條 + 星雲紫實線與平滑漸層跑馬光束（順時針：下→上） -->
        <svg class="wood-rail-left" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <clipPath id="spb_${seq}_left_clip">
              <rect x="3" y="0" width="12" height="300" />
            </clipPath>
            <linearGradient id="spb_${seq}_left_glow" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#c084fc" stop-opacity="0" />
              <stop offset="30%" stop-color="#e879f9" stop-opacity="0.34" />
              <stop offset="50%" stop-color="#fae8ff" stop-opacity="0.62" />
              <stop offset="70%" stop-color="#e879f9" stop-opacity="0.34" />
              <stop offset="100%" stop-color="#c084fc" stop-opacity="0" />
            </linearGradient>
            <linearGradient id="spb_${seq}_left_core" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#c084fc" stop-opacity="0" />
              <stop offset="28%" stop-color="#f0abfc" stop-opacity="0.45" />
              <stop offset="50%" stop-color="#ffffff" stop-opacity="0.96" />
              <stop offset="72%" stop-color="#f0abfc" stop-opacity="0.45" />
              <stop offset="100%" stop-color="#c084fc" stop-opacity="0" />
            </linearGradient>
          </defs>
          <path vector-effect="non-scaling-stroke" d="M 3 0 L 15 0 L 15 300 L 3 300 Z"
            fill="#374363" stroke="#0f1523" stroke-width="2.3" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 6.2 14 L 6.2 286"
            fill="none" stroke="#9eb2d6" stroke-width="1.6" stroke-linecap="round" opacity="0.68" />
          <path vector-effect="non-scaling-stroke" d="M 11.4 0 L 11.4 300"
            fill="none" stroke="#c084fc" stroke-width="2" stroke-linecap="round" opacity="0.84" />
          ${isAnimated ? `
          <g clip-path="url(#spb_${seq}_left_clip)">
            <rect class="sp-beam-left" x="9.3" y="0" width="4.2" height="140" fill="url(#spb_${seq}_left_glow)" />
            <rect class="sp-beam-left" x="10.4" y="0" width="2.0" height="140" fill="url(#spb_${seq}_left_core)" />
          </g>` : ""}
        </svg>
        <!-- 右邊條：冷灰紫調金屬條 + 星雲紫實線與平滑漸層跑馬光束（順時針：上→下） -->
        <svg class="wood-rail-right" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <clipPath id="spb_${seq}_right_clip">
              <rect x="3" y="0" width="12" height="300" />
            </clipPath>
            <linearGradient id="spb_${seq}_right_glow" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#c084fc" stop-opacity="0" />
              <stop offset="30%" stop-color="#e879f9" stop-opacity="0.34" />
              <stop offset="50%" stop-color="#fae8ff" stop-opacity="0.62" />
              <stop offset="70%" stop-color="#e879f9" stop-opacity="0.34" />
              <stop offset="100%" stop-color="#c084fc" stop-opacity="0" />
            </linearGradient>
            <linearGradient id="spb_${seq}_right_core" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#c084fc" stop-opacity="0" />
              <stop offset="28%" stop-color="#f0abfc" stop-opacity="0.45" />
              <stop offset="50%" stop-color="#ffffff" stop-opacity="0.96" />
              <stop offset="72%" stop-color="#f0abfc" stop-opacity="0.45" />
              <stop offset="100%" stop-color="#c084fc" stop-opacity="0" />
            </linearGradient>
          </defs>
          <path vector-effect="non-scaling-stroke" d="M 3 0 L 15 0 L 15 300 L 3 300 Z"
            fill="#303b59" stroke="#0f1523" stroke-width="2.3" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 6.2 14 L 6.2 286"
            fill="none" stroke="#8fa6cc" stroke-width="1.6" stroke-linecap="round" opacity="0.65" />
          <path vector-effect="non-scaling-stroke" d="M 11.4 0 L 11.4 300"
            fill="none" stroke="#c084fc" stroke-width="2" stroke-linecap="round" opacity="0.84" />
          ${isAnimated ? `
          <g clip-path="url(#spb_${seq}_right_clip)">
            <rect class="sp-beam-right" x="9.3" y="0" width="4.2" height="140" fill="url(#spb_${seq}_right_glow)" />
            <rect class="sp-beam-right" x="10.4" y="0" width="2.0" height="140" fill="url(#spb_${seq}_right_core)" />
          </g>` : ""}
        </svg>
        ${getAstronautCornerSVG("wood-corner-tl", "", 17.5, 19.0, -22, `spf_${seq}_tl`, isAnimated)}
        ${getAstronautCornerSVG("wood-corner-tr", "translate(44,0) scale(-1,1)", 26.5, 19.0, 22, `spf_${seq}_tr`, isAnimated)}
        ${getAstronautCornerSVG("wood-corner-bl", "translate(0,44) scale(1,-1)", 17.5, 25.0, -16, `spf_${seq}_bl`, isAnimated)}
        ${getAstronautCornerSVG("wood-corner-br", "translate(44,44) scale(-1,-1)", 26.5, 25.0, 16, `spf_${seq}_br`, isAnimated)}
      </div>`;
  }

  /* 專屬獎章：凹凸紫色小行星 + 鏤空間隙 + 左寬右窄不對稱平面粉紫星環 + 黃橘漸層數字 */
  function getAstronautMedalHTML(count) {
    const seq = ++spMedalSeq;
    const textStr = String(count ?? 0);
    const fontSize = textStr.length >= 3 ? 20 : (textStr.length === 2 ? 25 : 30);
    return `
      <div class="history-medal-badge" aria-label="當日獲得 ${escapeHTML(textStr)} 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <radialGradient id="spm_${seq}_body" cx="34%" cy="28%" r="72%">
              <stop offset="0%" stop-color="#c364ff" />
              <stop offset="38%" stop-color="#8b32f2" />
              <stop offset="76%" stop-color="#5317b8" />
              <stop offset="100%" stop-color="#320b7a" />
            </radialGradient>
            <linearGradient id="spm_${seq}_crater" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#2a0a69" />
              <stop offset="100%" stop-color="#5d20c4" />
            </linearGradient>
            <linearGradient id="spm_${seq}_ring_back" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stop-color="#9333ea" />
              <stop offset="50%" stop-color="#a855f7" />
              <stop offset="100%" stop-color="#d946ef" />
            </linearGradient>
            <linearGradient id="spm_${seq}_ring_front" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stop-color="#b63cff" />
              <stop offset="52%" stop-color="#e046f0" />
              <stop offset="100%" stop-color="#ff6ad5" />
            </linearGradient>
            <linearGradient id="spm_${seq}_num" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#fff05a" />
              <stop offset="58%" stop-color="#ffc107" />
              <stop offset="100%" stop-color="#ff8a00" />
            </linearGradient>
          </defs>

          <!-- 不對稱平面星環後半段（左寬右窄、與星球保留清楚縫隙） -->
          <g transform="translate(48, 56) rotate(-24)">
            <path d="M -47 0.6 A 44.5 14.8 0 0 1 42 0.6 L 32.5 0.6 A 32.5 9.4 0 0 0 -32.5 0.6 Z"
              fill="url(#spm_${seq}_ring_back)" opacity="0.88" />
            <path d="M -41.5 0.4 A 39.75 12.6 0 0 1 38 0.4"
              fill="none" stroke="#f0abfc" stroke-width="0.85" opacity="0.44" />
          </g>

          <!-- 凹凸不規則紫色小行星本體（略微收束以拉開與星環間的鏤空縫隙） -->
          <g transform="translate(48, 56) scale(0.81) translate(-48, -56)">
            <path d="M 48 21
              C 53 19, 58 21, 63 23 C 68 25, 70 28, 72 33 C 76 36, 77 41, 78 46
              C 80 51, 79 57, 77 62 C 77 68, 74 73, 69 76 C 67 81, 62 84, 56 85
              C 52 89, 45 90, 40 86 C 34 86, 30 82, 27 77 C 22 74, 20 68, 20 63
              C 17 58, 17 51, 20 46 C 20 40, 23 34, 28 31 C 31 25, 36 24, 41 24
              C 44 22, 46 21, 48 21 Z"
              fill="url(#spm_${seq}_body)" stroke="#310d78" stroke-width="2.1" stroke-linejoin="round" />

            <!-- 左上柔和表層反光與亮斑 -->
            <path d="M 27 36 C 31 29, 39 25, 48 24 C 41 28, 34 32, 29 38 Z"
              fill="#e9b8ff" opacity="0.72" />
            <path d="M 25 38 C 26.5 35.5, 29.5 33.5, 31.5 34.5 C 30.2 37.2, 27.6 39.2, 25 38 Z"
              fill="#ffffff" opacity="0.82" />
            <ellipse cx="34" cy="28.2" rx="2.4" ry="1.2" transform="rotate(-24 34 28.2)"
              fill="#ffffff" opacity="0.78" />

            <!-- 立體隕石坑群 -->
            <g transform="translate(57.5, 28) rotate(22)">
              <ellipse cx="0" cy="0" rx="7.6" ry="4.4" fill="#d8a2ff" opacity="0.72" />
              <ellipse cx="-0.4" cy="-0.6" rx="6.6" ry="3.6" fill="url(#spm_${seq}_crater)" />
            </g>
            <g transform="translate(31.5, 42.5) rotate(-38)">
              <ellipse cx="0" cy="0" rx="5.8" ry="3.2" fill="#c084fc" opacity="0.58" />
              <ellipse cx="-0.4" cy="-0.4" rx="5.0" ry="2.6" fill="url(#spm_${seq}_crater)" />
            </g>
            <g transform="translate(21.5, 55.5) rotate(-14)">
              <ellipse cx="0" cy="0" rx="2.8" ry="4.4" fill="#c084fc" opacity="0.55" />
              <ellipse cx="-0.3" cy="-0.3" rx="2.2" ry="3.6" fill="url(#spm_${seq}_crater)" />
            </g>
            <g transform="translate(49.5, 81.5) rotate(-16)">
              <ellipse cx="0" cy="0" rx="6.0" ry="3.4" fill="#b46eff" opacity="0.52" />
              <ellipse cx="-0.4" cy="-0.5" rx="5.1" ry="2.7" fill="url(#spm_${seq}_crater)" />
            </g>
            <g transform="translate(63.5, 73.5) rotate(-28)">
              <ellipse cx="0" cy="0" rx="4.4" ry="2.8" fill="#a855f7" opacity="0.48" />
              <ellipse cx="-0.3" cy="-0.4" rx="3.7" ry="2.2" fill="url(#spm_${seq}_crater)" />
            </g>
            <ellipse cx="42" cy="36" rx="2.7" ry="2.1" transform="rotate(-18 42 36)" fill="#581cc4" opacity="0.72" />
            <ellipse cx="66.5" cy="44" rx="2.5" ry="2.2" fill="#43129c" opacity="0.78" />
            <ellipse cx="35.5" cy="56.5" rx="3.0" ry="2.1" transform="rotate(-14 35.5 56.5)" fill="#4c15ad" opacity="0.75" />
            <circle cx="65.5" cy="57" r="2.2" fill="#3a0f8a" opacity="0.78" />
            <circle cx="51" cy="32" r="1.6" fill="#4a14a8" opacity="0.75" />
            <circle cx="31" cy="65.5" r="1.9" fill="#43129c" opacity="0.75" />
          </g>

          <!-- 不對稱平面星環前半段（左側寬厚展開、右側俐落收窄，並與星球保持清晰間隙） -->
          <g transform="translate(48, 56) rotate(-24)">
            <!-- 主平面環帶 -->
            <path d="M -47 0 A 44.5 16.0 0 0 0 42 0 L 32.5 0 A 32.5 9.4 0 0 1 -32.5 0 Z"
              fill="url(#spm_${seq}_ring_front)" opacity="0.94" />
            <!-- 細緻平面環縫線（強化薄片圓盤感） -->
            <path d="M -41.5 0 A 39.75 13.4 0 0 0 38 0"
              fill="none" stroke="#4c1d95" stroke-width="1.15" opacity="0.46" />
            <!-- 外緣細亮邊 -->
            <path d="M -46.4 0 A 43.9 15.6 0 0 0 41.4 0"
              fill="none" stroke="#fbcfe8" stroke-width="0.9" opacity="0.72" />
            <!-- 環平面外圍星塵碎片 -->
            <ellipse cx="-43.5" cy="-6.8" rx="2.5" ry="0.85" fill="#d946ef" opacity="0.85" />
            <ellipse cx="-35" cy="15.8" rx="2.7" ry="0.85" fill="#c026d3" opacity="0.82" />
            <ellipse cx="39.5" cy="7.2" rx="2.3" ry="0.8" fill="#f472b6" opacity="0.84" />
          </g>

          <!-- 當日章數（鮮明黃橘漸層立體字） -->
          <text x="48.8" y="54.2" text-anchor="middle" dominant-baseline="central"
            fill="#2d0a6e" opacity="0.72"
            font-size="${fontSize}" font-weight="900"
            font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">${escapeHTML(textStr)}</text>
          <text x="48" y="52.8" text-anchor="middle" dominant-baseline="central"
            fill="url(#spm_${seq}_num)" stroke="#3c1187" stroke-width="2.5" paint-order="stroke"
            font-size="${fontSize}" font-weight="900"
            font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">${escapeHTML(textStr)}</text>
        </svg>
      </div>`;
  }

  /* 零章獎章：休眠冷灰銀小行星 + 不對稱平面星環版本 */
  function getAstronautZeroMedalHTML() {
    const seq = ++spMedalSeq;
    return `
      <div class="history-medal-badge history-medal-zero" aria-label="當日獲得 0 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <radialGradient id="spz_${seq}_body" cx="34%" cy="28%" r="72%">
              <stop offset="0%" stop-color="#7c8aa6" />
              <stop offset="45%" stop-color="#53607a" />
              <stop offset="100%" stop-color="#2c3549" />
            </radialGradient>
            <linearGradient id="spz_${seq}_ring" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stop-color="#64708a" />
              <stop offset="55%" stop-color="#8795b3" />
              <stop offset="100%" stop-color="#a5b2cc" />
            </linearGradient>
          </defs>

          <!-- 休眠不對稱平面星環後半段 -->
          <g transform="translate(48, 56) rotate(-24)">
            <path d="M -47 0.6 A 44.5 14.8 0 0 1 42 0.6 L 32.5 0.6 A 32.5 9.4 0 0 0 -32.5 0.6 Z"
              fill="#525d75" opacity="0.88" />
          </g>

          <!-- 凹凸冷灰銀小行星 -->
          <g transform="translate(48, 56) scale(0.81) translate(-48, -56)">
            <path d="M 48 21
              C 53 19, 58 21, 63 23 C 68 25, 70 28, 72 33 C 76 36, 77 41, 78 46
              C 80 51, 79 57, 77 62 C 77 68, 74 73, 69 76 C 67 81, 62 84, 56 85
              C 52 89, 45 90, 40 86 C 34 86, 30 82, 27 77 C 22 74, 20 68, 20 63
              C 17 58, 17 51, 20 46 C 20 40, 23 34, 28 31 C 31 25, 36 24, 41 24
              C 44 22, 46 21, 48 21 Z"
              fill="url(#spz_${seq}_body)" stroke="#1e2536" stroke-width="2.1" stroke-linejoin="round" />

            <!-- 霧銀隕石坑 -->
            <ellipse cx="57.5" cy="28" rx="6.6" ry="3.6" transform="rotate(22 57.5 28)" fill="#354057" />
            <ellipse cx="31.5" cy="42.5" rx="5.0" ry="2.6" transform="rotate(-38 31.5 42.5)" fill="#354057" />
            <ellipse cx="21.5" cy="55.5" rx="2.2" ry="3.6" transform="rotate(-14 21.5 55.5)" fill="#354057" />
            <ellipse cx="49.5" cy="81.5" rx="5.1" ry="2.7" transform="rotate(-16 49.5 81.5)" fill="#354057" />
            <ellipse cx="63.5" cy="73.5" rx="3.7" ry="2.2" transform="rotate(-28 63.5 73.5)" fill="#354057" />
            <circle cx="65.5" cy="57" r="2.2" fill="#354057" opacity="0.8" />
          </g>

          <!-- 休眠不對稱平面星環前半段 -->
          <g transform="translate(48, 56) rotate(-24)">
            <path d="M -47 0 A 44.5 16.0 0 0 0 42 0 L 32.5 0 A 32.5 9.4 0 0 1 -32.5 0 Z"
              fill="url(#spz_${seq}_ring)" opacity="0.92" />
            <path d="M -41.5 0 A 39.75 13.4 0 0 0 38 0"
              fill="none" stroke="#1e2538" stroke-width="1.1" opacity="0.42" />
            <path d="M -46.4 0 A 43.9 15.6 0 0 0 41.4 0"
              fill="none" stroke="#cbd5e1" stroke-width="0.85" opacity="0.55" />
          </g>

          <!-- 數字 0 -->
          <text x="48" y="52.8" text-anchor="middle" dominant-baseline="central"
            fill="#d8e1f0" stroke="#1e2538" stroke-width="2.8" paint-order="stroke"
            font-size="29" font-weight="900"
            font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">0</text>
        </svg>
      </div>`;
  }

  function getAstronautCornerFlashSVG(idx = 0) {
    const colors = [
      { mid: "#7dd3fc", outer: "#0284c7", star: "#f0f9ff" },
      { mid: "#d8b4fe", outer: "#9333ea", star: "#faf5ff" },
      { mid: "#fde047", outer: "#d97706", star: "#ffffff" },
      { mid: "#67e8f9", outer: "#4f46e5", star: "#ecfeff" }
    ];
    const c = colors[idx % colors.length];
    const gid = `spFlash_${idx}_${++spFlashSeq}`;
    return `
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <defs>
          <radialGradient id="${gid}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="1" />
            <stop offset="44%" stop-color="${c.mid}" stop-opacity="0.92" />
            <stop offset="78%" stop-color="${c.outer}" stop-opacity="0.38" />
            <stop offset="100%" stop-color="${c.outer}" stop-opacity="0" />
          </radialGradient>
        </defs>
        <circle cx="30" cy="30" r="25" fill="url(#${gid})" />
        <path d="M30 2 L34.2 23.8 L58 30 L34.2 36.2 L30 58 L25.8 36.2 L2 30 L25.8 23.8 Z" fill="${c.star}" />
        <path d="M13 13 L14.6 17.4 L19 19 L14.6 20.6 L13 25 L11.4 20.6 L7 19 L11.4 17.4 Z" fill="#fde047" />
        <circle cx="46" cy="43" r="2.2" fill="#7dd3fc" />
      </svg>`;
  }

  async function drawAstronautExportBackground(ctx, width, height, helpers) {
    // 1. 深冷灰藍底色
    ctx.fillStyle = "#151a26";
    ctx.fillRect(0, 0, width, height);

    // 2. 大波浪形交疊色塊（與 theme.css 保持一致的相近灰冷深色）
    const sx = width / 1200;
    const sy = height / 1800;

    ctx.save();
    ctx.scale(sx, sy);

    // 波浪 1
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(1200, 0);
    ctx.lineTo(1200, 420);
    ctx.bezierCurveTo(940, 530, 680, 280, 380, 410);
    ctx.bezierCurveTo(190, 490, 80, 440, 0, 380);
    ctx.closePath();
    ctx.fillStyle = "#1c2333";
    ctx.fill();

    // 波浪 2
    ctx.beginPath();
    ctx.moveTo(0, 290);
    ctx.bezierCurveTo(280, 180, 560, 440, 860, 320);
    ctx.bezierCurveTo(1030, 250, 1130, 290, 1200, 340);
    ctx.lineTo(1200, 940);
    ctx.bezierCurveTo(910, 810, 640, 1070, 320, 930);
    ctx.bezierCurveTo(160, 860, 70, 900, 0, 940);
    ctx.closePath();
    ctx.fillStyle = "rgba(35, 44, 64, 0.82)";
    ctx.fill();

    // 波浪 3
    ctx.beginPath();
    ctx.moveTo(0, 640);
    ctx.bezierCurveTo(310, 780, 620, 510, 940, 670);
    ctx.bezierCurveTo(1080, 740, 1150, 710, 1200, 680);
    ctx.lineTo(1200, 1320);
    ctx.bezierCurveTo(930, 1440, 620, 1180, 290, 1340);
    ctx.bezierCurveTo(150, 1410, 60, 1370, 0, 1330);
    ctx.closePath();
    ctx.fillStyle = "rgba(25, 32, 47, 0.86)";
    ctx.fill();

    // 波浪 4
    ctx.beginPath();
    ctx.moveTo(0, 1060);
    ctx.bezierCurveTo(270, 940, 590, 1210, 910, 1070);
    ctx.bezierCurveTo(1060, 1005, 1140, 1040, 1200, 1080);
    ctx.lineTo(1200, 1620);
    ctx.bezierCurveTo(920, 1500, 580, 1740, 260, 1590);
    ctx.bezierCurveTo(130, 1530, 55, 1560, 0, 1600);
    ctx.closePath();
    ctx.fillStyle = "rgba(40, 51, 74, 0.78)";
    ctx.fill();

    // 波浪 5
    ctx.beginPath();
    ctx.moveTo(0, 1420);
    ctx.bezierCurveTo(340, 1560, 690, 1310, 1020, 1470);
    ctx.bezierCurveTo(1110, 1515, 1165, 1495, 1200, 1475);
    ctx.lineTo(1200, 1800);
    ctx.lineTo(0, 1800);
    ctx.closePath();
    ctx.fillStyle = "rgba(29, 37, 54, 0.92)";
    ctx.fill();

    ctx.restore();

    // 3. 疊加 360x360 不規則聚落星空圖騰
    const starTileSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 360 360"><g fill="#e8f2ff"><circle cx="46" cy="42" r="1.7" opacity="0.88"/><circle cx="58" cy="52" r="1.0" opacity="0.52"/><circle cx="71" cy="38" r="1.3" opacity="0.72"/><circle cx="64" cy="66" r="0.9" opacity="0.44"/><circle cx="88" cy="57" r="1.5" fill="#bae6fd" opacity="0.82"/><path d="M52 78 L53.4 82.4 L57.8 83.8 L53.4 85.2 L52 89.6 L50.6 85.2 L46.2 83.8 L50.6 82.4 Z" fill="#fef08a" opacity="0.85"/><circle cx="278" cy="54" r="1.4" opacity="0.66"/><circle cx="302" cy="76" r="0.95" fill="#ddd6fe" opacity="0.48"/><circle cx="144" cy="158" r="1.1" opacity="0.46"/><circle cx="252" cy="182" r="1.6" fill="#bae6fd" opacity="0.84"/><circle cx="269" cy="194" r="1.1" opacity="0.58"/><circle cx="241" cy="203" r="0.9" opacity="0.44"/><circle cx="286" cy="174" r="1.3" opacity="0.68"/><circle cx="277" cy="212" r="1.5" fill="#e9d5ff" opacity="0.78"/><path d="M298 197 L299 200.5 L302.5 201.5 L299 202.5 L298 206 L297 202.5 L293.5 201.5 L297 200.5 Z" fill="#e0f2fe" opacity="0.82"/><circle cx="82" cy="286" r="1.2" opacity="0.55"/><circle cx="116" cy="308" r="0.9" fill="#fef08a" opacity="0.48"/><circle cx="192" cy="296" r="1.4" opacity="0.72"/><circle cx="206" cy="310" r="1.0" opacity="0.48"/><circle cx="217" cy="292" r="1.2" fill="#bae6fd" opacity="0.66"/><circle cx="330" cy="324" r="1.1" opacity="0.45"/></g></svg>`;
    const tileUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(starTileSvg)}`;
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

  function drawAstronautGlassSheen(ctx, x, y, w, h, helpers) {
    ctx.save();
    helpers.drawRoundRect(ctx, x, y, w, h, 14);
    ctx.clip();

    const tintGrad = ctx.createLinearGradient(x, y, x + w * 0.72, y + h);
    tintGrad.addColorStop(0, "rgba(56, 189, 248, 0.14)");
    tintGrad.addColorStop(0.46, "rgba(30, 41, 59, 0.08)");
    tintGrad.addColorStop(1, "rgba(168, 85, 247, 0.14)");
    ctx.fillStyle = tintGrad;
    ctx.fillRect(x, y, w, h);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    const diag = Math.hypot(w, h) + 320;
    const bands = [
      { offset: 22, width: 20, alpha: 0.16 },
      { offset: 58, width: 6, alpha: 0.22 },
      { offset: 150, width: 18, alpha: 0.14 }
    ];
    for (let base = -diag; base < diag; base += 280) {
      bands.forEach((b) => {
        ctx.fillStyle = `rgba(224, 242, 254, ${b.alpha})`;
        ctx.fillRect(base + b.offset, -diag, b.width, diag * 2);
      });
    }
    ctx.restore();

    helpers.drawRoundRect(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 13.5);
    ctx.strokeStyle = "rgba(186, 230, 253, 0.36)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  async function drawAstronautExportFrame(ctx, rect, helpers) {
    drawAstronautGlassSheen(ctx, rect.x + 11, rect.y + 11, rect.width - 22, rect.height - 22, helpers);

    const wrap = document.createElement("div");
    wrap.innerHTML = getAstronautFrameHTML("achievement");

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

  window.registerBabyStampTheme("cool-astronaut", {
    getFrameHTML: getAstronautFrameHTML,
    getMedalHTML: getAstronautMedalHTML,
    getZeroMedalHTML: getAstronautZeroMedalHTML,
    getCornerFlashSVG: getAstronautCornerFlashSVG,
    drawExportBackground: drawAstronautExportBackground,
    drawExportFrame: drawAstronautExportFrame
  });

  initAstronautRuntime();
})();
