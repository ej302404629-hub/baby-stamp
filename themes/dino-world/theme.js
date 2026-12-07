/* === 主題外掛：恐龍世界 (dino-world) 專屬藤蔓畫框、恐龍蛋獎章、動態小恐龍與叢林小翼龍 === */
(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  let dnFrameSeq = 0;
  let dnMedalSeq = 0;
  let dnFlashSeq = 0;
  let dnRuntimeInitialized = false;
  let dnPteroResizeObserver = null;
  let dnPteroRafId = 0;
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

  function ensureDinoAnimStyle() {
    let style = document.getElementById("dino-world-corner-anim-style");
    if (!style) {
      style = document.createElement("style");
      style.id = "dino-world-corner-anim-style";
      document.head.appendChild(style);
    }
    style.textContent = `
      /* === 畫框與螢火蟲光流動畫 === */
      .history-frame-box .wood-rail-top,
      .history-frame-box .wood-rail-bottom,
      .history-frame-box .wood-rail-left,
      .history-frame-box .wood-rail-right {
        overflow: hidden;
      }
      .history-frame-box:not(.achievement-export-frame) .dn-head-animated .dn-head-float {
        transform-box: view-box;
        transform-origin: 0px 0px;
        animation: dnHeadFloat 2.8s ease-in-out infinite;
      }
      .history-frame-box:not(.achievement-export-frame) .dn-head-animated .dn-leaf-sway {
        transform-box: fill-box;
        transform-origin: bottom center;
        animation: dnLeafSway 2.4s ease-in-out infinite;
      }
      .history-frame-box:not(.achievement-export-frame) .dn-beam-top {
        animation: dnBeamTop 4.2s linear infinite;
        animation-delay: 0s;
      }
      .history-frame-box:not(.achievement-export-frame) .dn-beam-right {
        animation: dnBeamRight 4.2s linear infinite;
        animation-delay: -3.15s;
      }
      .history-frame-box:not(.achievement-export-frame) .dn-beam-bottom {
        animation: dnBeamBottom 4.2s linear infinite;
        animation-delay: -2.1s;
      }
      .history-frame-box:not(.achievement-export-frame) .dn-beam-left {
        animation: dnBeamLeft 4.2s linear infinite;
        animation-delay: -1.05s;
      }
      .history-frame-box.achievement-export-frame .dn-beam-top,
      .history-frame-box.achievement-export-frame .dn-beam-right,
      .history-frame-box.achievement-export-frame .dn-beam-bottom,
      .history-frame-box.achievement-export-frame .dn-beam-left {
        display: none;
      }
      @keyframes dnHeadFloat {
        0%, 100% { transform: translateY(0px) rotate(-3deg); }
        50% { transform: translateY(-1.8px) rotate(3deg); }
      }
      @keyframes dnLeafSway {
        0%, 100% { transform: rotate(-6deg); }
        50% { transform: rotate(6deg); }
      }
      @keyframes dnBeamTop {
        0% { transform: translateX(-140px); }
        32%, 100% { transform: translateX(300px); }
      }
      @keyframes dnBeamRight {
        0% { transform: translateY(-140px); }
        32%, 100% { transform: translateY(300px); }
      }
      @keyframes dnBeamBottom {
        0% { transform: translateX(300px); }
        32%, 100% { transform: translateX(-140px); }
      }
      @keyframes dnBeamLeft {
        0% { transform: translateY(300px); }
        32%, 100% { transform: translateY(-140px); }
      }

      /* === 恐龍世界主題：全頁面文字清晰度強化 === */
      html[data-theme="dino-world"] {
        --text-main: #effcf3;
        --text-sub: #c2e3cd;
        --theme-text-color: #86efac;
      }
      html[data-theme="dino-world"] body.main-page-active {
        color: #effcf3;
      }
      html[data-theme="dino-world"] #task-wall-scroll {
        position: relative;
      }
      html[data-theme="dino-world"] .sync-bar {
        color: #d6f3df;
      }
      html[data-theme="dino-world"] .header-kid-name {
        color: #f4fef7;
      }
      html[data-theme="dino-world"] .header-guardian-tag {
        color: #86efac;
      }
      html[data-theme="dino-world"] .tab-btn:not(.active) {
        color: #d7f2df;
      }
      html[data-theme="dino-world"] .date-text,
      html[data-theme="dino-world"] .daily-stamp-summary {
        color: #f2fdf5;
      }
      html[data-theme="dino-world"] .date-sub,
      html[data-theme="dino-world"] .empty-hint,
      html[data-theme="dino-world"] .zero-medal-caption {
        color: #c2e3cd;
      }
      html[data-theme="dino-world"] .date-nav-btn {
        color: #effcf3;
      }
      html[data-theme="dino-world"] .daily-stamp-count {
        color: #fde047;
      }
      html[data-theme="dino-world"] .task-item:not(.achievement-task):not(.edit-selected) .task-title {
        color: #f4fef7;
      }
      html[data-theme="dino-world"] .task-item:not(.achievement-task):not(.edit-selected) .task-meta {
        color: #c5e6d0;
      }
      html[data-theme="dino-world"] .task-item.edit-selected .task-title {
        color: #7f1d1d;
      }
      html[data-theme="dino-world"] .task-item.edit-selected .task-meta {
        color: #991b1b;
      }
      html[data-theme="dino-world"] .task-drag-handle {
        color: #c8e3d0;
      }
      html[data-theme="dino-world"] .task-add-btn {
        color: #bbf7d0;
      }

      /* 集點銀行與兌換紀錄文字提亮 */
      html[data-theme="dino-world"] .stat-main-num {
        color: #fde047;
      }
      html[data-theme="dino-world"] .stat-label,
      html[data-theme="dino-world"] .bank-stats-sub {
        color: #d3efdc;
      }
      html[data-theme="dino-world"] .bank-stats-sub strong {
        color: #f4fef7;
      }
      html[data-theme="dino-world"] .bank-subtab-btn:not(.active) {
        color: #d3efdc;
      }
      html[data-theme="dino-world"] .big-reward-name,
      html[data-theme="dino-world"] .quick-reward-name {
        color: #f4fef7 !important;
      }
      html[data-theme="dino-world"] .big-reward-img-box {
        color: #c5e6d0;
      }
      html[data-theme="dino-world"] .big-reward-edit-hint,
      html[data-theme="dino-world"] .big-reward-progress-text,
      html[data-theme="dino-world"] .quick-reward-card.empty {
        color: #c5e6d0;
      }
      html[data-theme="dino-world"] .big-reward-remain:not(.done),
      html[data-theme="dino-world"] .quick-reward-card:not(.ready):not(.is-cooldown) .quick-reward-cost {
        color: #86efac;
      }
      html[data-theme="dino-world"] .big-reward-remain.done {
        color: #fde047;
      }
      html[data-theme="dino-world"] .quick-reward-card.ready .quick-reward-name {
        color: #14532d !important;
      }
      html[data-theme="dino-world"] .quick-reward-card.ready .quick-reward-cost {
        color: #15803d !important;
      }
      html[data-theme="dino-world"] .redemption-item {
        background: rgba(24, 49, 34, 0.94) !important;
        color: #f2fdf5 !important;
        border: 1.5px solid rgba(134, 239, 172, 0.34);
      }
      html[data-theme="dino-world"] .redemption-title {
        color: #f4fef7;
      }
      html[data-theme="dino-world"] .redemption-meta,
      html[data-theme="dino-world"] .redemption-right {
        color: #d3efdc;
        opacity: 1;
      }

      /* === 成就牆：翡翠與琥珀光澤底色與清晰過濾列 === */
      html[data-theme="dino-world"] .ach-filter-label {
        color: #def7e6;
      }
      html[data-theme="dino-world"] .ach-filter-circle {
        border-color: #86efac;
        background: rgba(22, 46, 32, 0.8);
      }
      html[data-theme="dino-world"] .ach-filter-input:checked + .ach-filter-circle {
        border-color: #22c55e;
        background: #22c55e;
      }
      html[data-theme="dino-world"] .ach-filter-input:checked ~ .ach-filter-text {
        color: #f4fef7;
      }
      html[data-theme="dino-world"] .achievement-card {
        background:
          linear-gradient(118deg, rgba(220, 252, 231, 0.3) 0%, rgba(187, 247, 208, 0.4) 17%, rgba(255, 255, 255, 0.24) 25%, rgba(134, 239, 172, 0.12) 34%, rgba(74, 222, 128, 0) 42%),
          linear-gradient(130deg, #2b6e47 0%, #235c3b 44%, #31693a 76%, #1f5235 100%) !important;
        border: 2px solid rgba(134, 239, 172, 0.62) !important;
        border-left: 7px solid #4ade80 !important;
        box-shadow: 0 6px 18px rgba(7, 22, 13, 0.46), 0 0 14px rgba(34, 197, 94, 0.26), inset 0 1px 0 rgba(255, 255, 255, 0.36) !important;
      }
      html[data-theme="dino-world"] .achievement-card .achievement-name {
        color: #f4fef7 !important;
        text-shadow: 0 1px 2px rgba(8, 22, 13, 0.65);
      }
      html[data-theme="dino-world"] .achievement-card .achievement-meta {
        color: #dcfce7 !important;
        text-shadow: 0 1px 2px rgba(8, 22, 13, 0.55);
      }
      html[data-theme="dino-world"] .achievement-card .achievement-age-tag {
        background: rgba(10, 26, 17, 0.48) !important;
        border: 1px solid rgba(187, 247, 208, 0.48);
        color: #dcfce7 !important;
      }
      html[data-theme="dino-world"] .achievement-card.rose-gold {
        background:
          linear-gradient(118deg, rgba(254, 243, 199, 0.34) 0%, rgba(253, 230, 138, 0.42) 17%, rgba(255, 255, 255, 0.24) 25%, rgba(251, 191, 36, 0.14) 34%, rgba(245, 158, 11, 0) 43%),
          linear-gradient(130deg, #6e5320 0%, #5c4519 44%, #75511d 76%, #543e16 100%) !important;
        border: 2px solid rgba(253, 224, 71, 0.66) !important;
        border-left: 7px solid #fbbf24 !important;
        box-shadow: 0 6px 18px rgba(18, 14, 5, 0.46), 0 0 14px rgba(245, 158, 11, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.36) !important;
      }
      html[data-theme="dino-world"] .achievement-card.rose-gold .achievement-name {
        color: #fefce8 !important;
        text-shadow: 0 1px 2px rgba(22, 15, 5, 0.65);
      }
      html[data-theme="dino-world"] .achievement-card.rose-gold .achievement-meta {
        color: #fef3c7 !important;
        text-shadow: 0 1px 2px rgba(22, 15, 5, 0.55);
      }
      html[data-theme="dino-world"] .achievement-card.rose-gold .achievement-age-tag {
        background: rgba(24, 17, 6, 0.48) !important;
        border: 1px solid rgba(253, 224, 71, 0.52);
        color: #fef9c3 !important;
      }

      /* === 週期任務 / 目標模式切換箭頭改淺色 === */
      html[data-theme="dino-world"] .mode-switch-arrow {
        color: #dcfce7 !important;
        text-shadow: 0 0 8px rgba(74, 222, 128, 0.7);
      }

      /* === 目標模式全面套用叢林深綠主題與高對比字色 === */
      html[data-theme="dino-world"] .simple-mode-bar {
        background: rgba(16, 35, 24, 0.92);
        border-bottom: 2px solid rgba(134, 239, 172, 0.28);
      }
      html[data-theme="dino-world"] .simple-mode-title {
        color: #f2fdf5;
        text-shadow: 0 0 10px rgba(74, 222, 128, 0.35);
      }
      html[data-theme="dino-world"] .simple-goal-card {
        background: linear-gradient(145deg, rgba(27, 56, 38, 0.96) 0%, rgba(18, 39, 26, 0.96) 100%);
        border: 2.5px solid #4ade80;
        box-shadow: 0 6px 18px rgba(7, 20, 12, 0.45), 0 0 12px rgba(74, 222, 128, 0.18);
      }
      html[data-theme="dino-world"] .simple-goal-badge {
        background: rgba(245, 158, 11, 0.24);
        color: #fef3c7;
        border: 1.5px solid rgba(251, 191, 36, 0.72);
      }
      html[data-theme="dino-world"] .simple-goal-hint {
        color: #bbf7d0;
      }
      html[data-theme="dino-world"] .simple-goal-name {
        color: #f4fef7 !important;
      }
      html[data-theme="dino-world"] .simple-goal-card .big-reward-progress-track {
        background: rgba(10, 25, 16, 0.75);
        border: 1px solid rgba(134, 239, 172, 0.28);
      }
      html[data-theme="dino-world"] .simple-goal-card .big-reward-progress-text {
        color: #dcfce7;
      }
      html[data-theme="dino-world"] .simple-goal-deadline-row {
        border-top-color: rgba(134, 239, 172, 0.28);
        color: #d3efdc;
      }
      html[data-theme="dino-world"] .simple-goal-days:not(.overdue) {
        color: #86efac;
      }
      html[data-theme="dino-world"] .simple-goal-days.overdue {
        color: #fda4af;
      }
      html[data-theme="dino-world"] .simple-stamp-grid {
        background: rgba(19, 39, 27, 0.92);
        border: 2.5px solid rgba(134, 239, 172, 0.38);
        box-shadow: 0 6px 18px rgba(7, 20, 12, 0.42);
      }
      html[data-theme="dino-world"] .simple-stamp-box {
        background: rgba(11, 26, 17, 0.72);
        border-color: rgba(134, 239, 172, 0.42);
      }
      html[data-theme="dino-world"] .simple-stamp-box.is-next {
        background: rgba(74, 222, 128, 0.22);
        border-color: #4ade80;
        box-shadow: 0 0 10px rgba(74, 222, 128, 0.34);
      }
      html[data-theme="dino-world"] .simple-stamp-num {
        color: #a9d4b7;
      }
      html[data-theme="dino-world"] .simple-stamp-box.is-next .simple-stamp-num {
        color: #dcfce7;
      }

      /* === 彈窗與表單在深色叢林主題下的文字清晰度 === */
      html[data-theme="dino-world"] .modal-box {
        background: #152b1e;
        color: #effcf3;
        border: 2px solid rgba(134, 239, 172, 0.45);
      }
      html[data-theme="dino-world"] .modal-title,
      html[data-theme="dino-world"] .form-label,
      html[data-theme="dino-world"] .stamp-picker-section-title,
      html[data-theme="dino-world"] .crop-zoom-row,
      html[data-theme="dino-world"] .cd-input-unit {
        color: #f2fdf5;
      }
      html[data-theme="dino-world"] .modal-box p[style*="color:#4b5563"],
      html[data-theme="dino-world"] .modal-box p[style*="color:#6b7280"],
      html[data-theme="dino-world"] .modal-box p[style*="color:#374151"],
      html[data-theme="dino-world"] .modal-box p[style*="color:#1f2937"],
      html[data-theme="dino-world"] .modal-box p[style*="color:#9ca3af"],
      html[data-theme="dino-world"] .modal-box span[style*="color:#6b7280"],
      html[data-theme="dino-world"] .modal-box span[style*="color:#475569"],
      html[data-theme="dino-world"] .modal-box span[style*="color:#4b5563"],
      html[data-theme="dino-world"] .modal-box div[style*="color:#6b7280"],
      html[data-theme="dino-world"] .modal-box div[style*="color:#4b5563"],
      html[data-theme="dino-world"] .modal-box div[style*="color:#111827"],
      html[data-theme="dino-world"] .modal-box label[style*="color:#4b5563"] {
        color: #c2e3cd !important;
      }
      html[data-theme="dino-world"] .modal-box .form-input,
      html[data-theme="dino-world"] .modal-box .setting-select {
        background: #0c1c13;
        color: #f4fef7;
        border-color: rgba(134, 239, 172, 0.42);
      }
      html[data-theme="dino-world"] .modal-box .menu-list-btn,
      html[data-theme="dino-world"] .modal-box .setting-select-box,
      html[data-theme="dino-world"] .modal-box .theme-option-card,
      html[data-theme="dino-world"] .modal-box .frame-overview-card,
      html[data-theme="dino-world"] .modal-box .guide-section {
        background: #1d3a28;
        color: #f2fdf5;
        border-color: rgba(134, 239, 172, 0.34);
      }
      html[data-theme="dino-world"] .modal-box .theme-option-card.active {
        background: rgba(74, 222, 128, 0.2);
        border-color: #4ade80;
      }
      html[data-theme="dino-world"] .modal-box .theme-option-name,
      html[data-theme="dino-world"] .modal-box .frame-overview-title,
      html[data-theme="dino-world"] .modal-box .guide-scroll-area,
      html[data-theme="dino-world"] .modal-box .preset-stamp-label {
        color: #effcf3;
      }
      html[data-theme="dino-world"] .modal-box .theme-option-desc,
      html[data-theme="dino-world"] .modal-box .frame-overview-desc {
        color: #c2e3cd;
      }
      html[data-theme="dino-world"] .modal-box .chip-check:not(.chip-check-achievement) {
        background: #21422e !important;
        color: #effcf3 !important;
        border: 1px solid rgba(134, 239, 172, 0.34);
      }
      html[data-theme="dino-world"] .modal-box .btn-secondary {
        background: #284f37;
        color: #effcf3;
      }
      html[data-theme="dino-world"] .modal-box .guide-tabs {
        background: #0c1c13;
      }
      html[data-theme="dino-world"] .modal-box .guide-tab-btn:not(.active) {
        color: #c2e3cd;
      }
      html[data-theme="dino-world"] .modal-box .guide-table th {
        background: #183423;
        color: #f4fef7;
        border-color: rgba(134, 239, 172, 0.32);
      }
      html[data-theme="dino-world"] .modal-box .guide-table td {
        color: #def7e6;
        border-color: rgba(134, 239, 172, 0.26);
      }
      html[data-theme="dino-world"] .modal-box .invite-code-box {
        background: rgba(11, 26, 17, 0.72);
        border-color: #4ade80;
      }
      html[data-theme="dino-world"] .modal-box .invite-code-num {
        color: #86efac;
      }
      html[data-theme="dino-world"] .modal-box .frame-preview-nav-btn {
        background: #1d3a28;
        color: #effcf3;
        border-color: rgba(134, 239, 172, 0.4);
      }
      html[data-theme="dino-world"] .modal-box div[style*="border-radius:12px;background:#"] {
        color: #1f2937;
      }

      /* === 設定按鈕：Q 版小恐龍（笑臉 -> 打瞌睡 -> 驚醒 -> 笑臉） === */
      .dn-gear-dino-svg {
        display: none;
        width: 100%;
        height: 100%;
        pointer-events: none;
      }
      html[data-theme="dino-world"] #btn-open-settings {
        background: linear-gradient(145deg, #214530, #132a1d);
        border-color: #4ade80;
        padding: 3px;
        box-shadow: 0 0 12px rgba(74, 222, 128, 0.35);
      }
      html[data-theme="dino-world"] #btn-open-settings > svg:not(.dn-gear-dino-svg),
      html[data-theme="dino-world"] .inline-gear-icon > svg:not(.dn-gear-dino-svg) {
        display: none;
      }
      html[data-theme="dino-world"] #btn-open-settings > .dn-gear-dino-svg,
      html[data-theme="dino-world"] .inline-gear-icon > .dn-gear-dino-svg {
        display: block;
      }
      html[data-theme="dino-world"] .dn-gear-dino-head {
        transform-box: view-box;
        transform-origin: 50px 58px;
        animation: dnGearHeadMotion 8.5s ease-in-out infinite;
      }
      html[data-theme="dino-world"] .dn-gear-face-smile {
        animation: dnGearFaceSmile 8.5s linear infinite;
      }
      html[data-theme="dino-world"] .dn-gear-face-sleep {
        animation: dnGearFaceSleep 8.5s linear infinite;
      }
      html[data-theme="dino-world"] .dn-gear-face-wake {
        animation: dnGearFaceWake 8.5s linear infinite;
      }
      html[data-theme="dino-world"] .dn-gear-zzz {
        transform-box: fill-box;
        transform-origin: center;
        animation: dnGearZzzFloat 8.5s ease-in-out infinite;
      }
      html[data-theme="dino-world"] .dn-gear-wake-pop {
        transform-box: fill-box;
        transform-origin: center;
        animation: dnGearWakePop 8.5s ease-out infinite;
      }
      @keyframes dnGearHeadMotion {
        0%, 34% { transform: translateY(0px) rotate(0deg); }
        42%, 52% { transform: translateY(2.2px) rotate(-6deg); }
        58%, 68% { transform: translateY(3.2px) rotate(-9deg); }
        71% { transform: translateY(-3.5px) rotate(5deg); }
        75%, 91% { transform: translateY(0px) rotate(0deg); }
        100% { transform: translateY(0px) rotate(0deg); }
      }
      @keyframes dnGearFaceSmile {
        0%, 34% { opacity: 1; }
        36%, 93% { opacity: 0; }
        95%, 100% { opacity: 1; }
      }
      @keyframes dnGearFaceSleep {
        0%, 34% { opacity: 0; }
        36%, 68% { opacity: 1; }
        70%, 100% { opacity: 0; }
      }
      @keyframes dnGearFaceWake {
        0%, 68% { opacity: 0; }
        70%, 93% { opacity: 1; }
        95%, 100% { opacity: 0; }
      }
      @keyframes dnGearZzzFloat {
        0%, 35% { opacity: 0; transform: translate(0px, 3px) scale(0.8); }
        42% { opacity: 1; transform: translate(1px, 0px) scale(1); }
        56% { opacity: 0.95; transform: translate(2.5px, -3.5px) scale(1.08); }
        68% { opacity: 0; transform: translate(4px, -6.5px) scale(0.88); }
        100% { opacity: 0; }
      }
      @keyframes dnGearWakePop {
        0%, 69% { opacity: 0; transform: scale(0.35); }
        73% { opacity: 1; transform: scale(1.28); }
        79%, 92% { opacity: 1; transform: scale(1); }
        95%, 100% { opacity: 0; transform: scale(0.7); }
      }

      /* === 當日一般任務外框：Q 版小翼龍順時針繞行（排除解鎖成就任務） === */
      .dn-task-ptero-svg {
        display: none;
        position: absolute;
        left: 0;
        top: 0;
        width: 68px;
        height: 68px;
        margin-left: -34px;
        margin-top: -34px;
        pointer-events: none;
        z-index: 8;
        overflow: visible;
        will-change: transform;
        transform-origin: 50% 50%;
        filter: drop-shadow(0 0 6px rgba(163, 230, 53, 0.72));
      }
      html[data-theme="dino-world"] #task-wall-list > .task-item:not(.achievement-task):not(.edit-mode-item):not(.dragging):not(.task-pop-out):not(.task-pop-in-prep) > .dn-task-ptero-svg {
        display: block;
      }
      .dn-ptero-wing-top {
        transform-box: fill-box;
        transform-origin: 50% 100%;
        animation: dnWingFlapTop 0.34s ease-in-out infinite alternate;
      }
      .dn-ptero-wing-bot {
        transform-box: fill-box;
        transform-origin: 50% 0%;
        animation: dnWingFlapBot 0.34s ease-in-out infinite alternate;
      }
      @keyframes dnWingFlapTop {
        0% { transform: scaleY(0.68) skewX(-6deg); }
        100% { transform: scaleY(1.16) skewX(6deg); }
      }
      @keyframes dnWingFlapBot {
        0% { transform: scaleY(0.68) skewX(6deg); }
        100% { transform: scaleY(1.16) skewX(-6deg); }
      }

      /* === 跨日前小翼龍原地葉片星塵散開特效 === */
      .dn-ptero-puff {
        position: absolute;
        width: 54px;
        height: 54px;
        margin-left: -27px;
        margin-top: -27px;
        pointer-events: none;
        z-index: 40;
        transform-origin: center center;
        animation: dnPteroPuffPop 0.48s cubic-bezier(0.18, 0.89, 0.32, 1.2) forwards;
      }
      .dn-ptero-puff svg {
        width: 100%;
        height: 100%;
        display: block;
        overflow: visible;
      }
      .dn-ptero-puff-ring {
        transform-box: fill-box;
        transform-origin: center;
        animation: dnPteroPuffRing 0.46s ease-out forwards;
      }
      @keyframes dnPteroPuffPop {
        0% { transform: scale(0.28) rotate(-18deg); opacity: 1; }
        38% { transform: scale(1.18) rotate(8deg); opacity: 1; }
        72% { transform: scale(1.32) rotate(18deg); opacity: 0.85; }
        100% { transform: scale(1.52) rotate(26deg); opacity: 0; }
      }
      @keyframes dnPteroPuffRing {
        0% { transform: scale(0.35); opacity: 0.95; }
        100% { transform: scale(1.65); opacity: 0; }
      }

      @media (prefers-reduced-motion: reduce) {
        .history-frame-box .dn-head-animated .dn-head-float,
        .history-frame-box .dn-head-animated .dn-leaf-sway,
        .dn-ptero-wing-top,
        .dn-ptero-wing-bot,
        .dn-gear-dino-head {
          animation: none;
        }
        .history-frame-box .dn-beam-top,
        .history-frame-box .dn-beam-right,
        .history-frame-box .dn-beam-bottom,
        .history-frame-box .dn-beam-left {
          animation: none;
          opacity: 0;
        }
      }
    `;
  }

  /* 設定按鈕專屬：Q 版小恐龍（笑臉 -> 打瞌睡 -> 驚醒 -> 笑臉） */
  function ensureGearDinoIcon() {
    const btn = document.getElementById("btn-open-settings");
    if (!btn || btn.querySelector(".dn-gear-dino-svg")) return;
    btn.insertAdjacentHTML("beforeend", `
      <svg class="dn-gear-dino-svg" viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id="dnGearSkinGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#86efac" />
            <stop offset="55%" stop-color="#22c55e" />
            <stop offset="100%" stop-color="#15803d" />
          </linearGradient>
          <linearGradient id="dnGearBellyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#fef9c3" />
            <stop offset="100%" stop-color="#fde047" />
          </linearGradient>
        </defs>
        <g class="dn-gear-dino-head">
          <!-- 頭頂橘黃色小棘刺 -->
          <path d="M 38 22 L 45 8 L 52 20 Z" fill="#fb923c" stroke="#0b1f13" stroke-width="3.2" stroke-linejoin="round" />
          <path d="M 52 21 L 61 10 L 66 24 Z" fill="#fbbf24" stroke="#0b1f13" stroke-width="3.2" stroke-linejoin="round" />
          <path d="M 26 28 L 28 16 L 38 24 Z" fill="#fbbf24" stroke="#0b1f13" stroke-width="3.2" stroke-linejoin="round" />

          <!-- 圓滾滾恐龍頭主體 -->
          <rect x="16" y="20" width="68" height="62" rx="28" fill="url(#dnGearSkinGrad)" stroke="#0b1f13" stroke-width="4.4" />
          <!-- 淺黃下巴高光 -->
          <path d="M 28 69 Q 50 82, 72 69 Q 64 78, 50 79 Q 36 78, 28 69 Z" fill="url(#dnGearBellyGrad)" opacity="0.92" />
          <!-- 小斑點 -->
          <circle cx="26" cy="34" r="3.4" fill="#15803d" opacity="0.55" />
          <circle cx="74" cy="35" r="3.8" fill="#15803d" opacity="0.55" />

          <!-- 表情 1：笑臉 -->
          <g class="dn-gear-face-smile">
            <path d="M 32 46 Q 38 39, 44 46" fill="none" stroke="#0b1f13" stroke-width="4" stroke-linecap="round" />
            <path d="M 56 46 Q 62 39, 68 46" fill="none" stroke="#0b1f13" stroke-width="4" stroke-linecap="round" />
            <circle cx="30" cy="54" r="3.6" fill="#fb7185" opacity="0.65" />
            <circle cx="70" cy="54" r="3.6" fill="#fb7185" opacity="0.65" />
            <path d="M 41 56 Q 50 64, 59 56" fill="none" stroke="#0b1f13" stroke-width="3.8" stroke-linecap="round" />
            <!-- 可愛小尖牙 -->
            <path d="M 45 59 L 47.5 64 L 50 59.5 Z" fill="#ffffff" stroke="#0b1f13" stroke-width="1.4" stroke-linejoin="round" />
          </g>

          <!-- 表情 2：打瞌睡 -->
          <g class="dn-gear-face-sleep">
            <path d="M 31 47 Q 38 53, 45 47" fill="none" stroke="#0b1f13" stroke-width="3.8" stroke-linecap="round" />
            <path d="M 55 47 Q 62 53, 69 47" fill="none" stroke="#0b1f13" stroke-width="3.8" stroke-linecap="round" />
            <ellipse cx="50" cy="59" rx="3.6" ry="2.6" fill="#fb7185" stroke="#0b1f13" stroke-width="1.8" />
            <g class="dn-gear-zzz">
              <text x="64" y="37" fill="#fef08a" stroke="#0b1f13" stroke-width="0.9" font-size="13" font-weight="900" font-family="sans-serif">z</text>
              <text x="73" y="28" fill="#bbf7d0" stroke="#0b1f13" stroke-width="0.9" font-size="15" font-weight="900" font-family="sans-serif">Z</text>
            </g>
          </g>

          <!-- 表情 3：驚醒小吼 -->
          <g class="dn-gear-face-wake">
            <circle cx="38" cy="46" r="6.6" fill="#ffffff" stroke="#0b1f13" stroke-width="2.2" />
            <circle cx="38" cy="46" r="2.7" fill="#0b1f13" />
            <circle cx="62" cy="46" r="6.6" fill="#ffffff" stroke="#0b1f13" stroke-width="2.2" />
            <circle cx="62" cy="46" r="2.7" fill="#0b1f13" />
            <ellipse cx="50" cy="60" rx="6.5" ry="5.6" fill="#ef4444" stroke="#0b1f13" stroke-width="2.4" />
            <path d="M 45.5 55.8 L 47.5 59.5 L 49.5 55.6 Z" fill="#ffffff" />
            <path d="M 50.5 55.6 L 52.5 59.5 L 54.5 55.8 Z" fill="#ffffff" />
            <g class="dn-gear-wake-pop">
              <path d="M 80 16 L 84 27" stroke="#fde047" stroke-width="4.2" stroke-linecap="round" />
              <circle cx="85.5" cy="33" r="2.7" fill="#fde047" />
            </g>
          </g>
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

  function applyTaskPteroTransform(svg, nowMs) {
    const m = svg._pteroMetrics;
    if (!m || m.perim <= 0) return;
    const startRatio = Number(svg.dataset.startRatio) || 0;
    const dur = Number(svg.dataset.dur) || 10;
    const dist = (startRatio + (nowMs / 1000) / dur) * m.perim;
    const pt = sampleClockwiseRoundedRect(m, dist);
    svg.style.transform = `translate3d(${pt.x.toFixed(2)}px, ${pt.y.toFixed(2)}px, 0) rotate(${pt.deg.toFixed(2)}deg)`;
  }

  function startTaskPteroLoop() {
    if (dnPteroRafId) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tick = (nowMs) => {
      if (document.documentElement.dataset.theme !== "dino-world" || document.body.classList.contains("midnight-lock")) {
        dnPteroRafId = 0;
        return;
      }
      const listEl = document.getElementById("task-wall-list");
      if (!listEl) {
        dnPteroRafId = 0;
        return;
      }
      const pteros = listEl.querySelectorAll(":scope > .task-item > .dn-task-ptero-svg");
      if (pteros.length === 0) {
        dnPteroRafId = 0;
        return;
      }
      const tabTasks = document.getElementById("tab-tasks");
      if (!document.hidden && (!tabTasks || !tabTasks.classList.contains("hidden"))) {
        pteros.forEach((svg) => applyTaskPteroTransform(svg, nowMs));
      }
      dnPteroRafId = requestAnimationFrame(tick);
    };
    dnPteroRafId = requestAnimationFrame(tick);
  }

  function updateTaskPteroGeometry(item) {
    const svg = item.querySelector(":scope > .dn-task-ptero-svg");
    if (!svg) return;
    const w = Math.round(item.clientWidth);
    const h = Math.round(item.clientHeight);
    if (w < 40 || h < 30) return;

    const cs = window.getComputedStyle(item);
    const parsedR = parseFloat(cs.borderTopLeftRadius);
    const rad = Math.max(4, Math.min(Number.isFinite(parsedR) && parsedR > 0 ? parsedR : 18, w / 2 - 2, h / 2 - 2));
    const sizeKey = `${w}x${h}x${rad.toFixed(1)}`;
    if (svg.dataset.sizeKey === sizeKey && svg._pteroMetrics) return;
    svg.dataset.sizeKey = sizeKey;

    const sw = Math.max(0, w - 2 * rad);
    const sh = Math.max(0, h - 2 * rad);
    const arc = (Math.PI * rad) / 2;
    const perim = 2 * sw + 2 * sh + 4 * arc;
    svg._pteroMetrics = { w, h, rad, sw, sh, arc, perim };
    applyTaskPteroTransform(svg, performance.now());
  }

  function createTaskPteroSVG(taskId, index) {
    const svgNS = "http://www.w3.org/2000/svg";
    const seed = hashString(taskId || `idx_${index}`);
    const startEdge = (index + (seed % 4)) % 4;
    const startFrac = 0.18 + (((seed >>> 3) % 64) / 100);
    const startRatio = (startEdge + startFrac) / 4;
    const dur = +(8.8 + ((seed >>> 9) % 24) * 0.14).toFixed(2);

    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "dn-task-ptero-svg");
    svg.setAttribute("viewBox", "0 0 68 68");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("overflow", "visible");
    svg.dataset.startRatio = String(startRatio);
    svg.dataset.dur = String(dur);

    svg.innerHTML = `
      <g class="dn-ptero-body" transform="translate(34, 34) scale(1.18) translate(-18, -11)">
        <!-- 上方拍動翅膀 -->
        <g class="dn-ptero-wing-top">
          <path d="M 13 9.5 C 12 3.2, 16.5 -0.2, 22 2.2 C 20 5.4, 19.5 7.8, 19.5 9.5 Z"
            fill="#a3e635" stroke="#14532d" stroke-width="1.2" stroke-linejoin="round" />
          <path d="M 15.2 7.5 L 18.2 3.2" stroke="#ecfccb" stroke-width="0.9" stroke-linecap="round" opacity="0.85" />
        </g>
        <!-- 下方拍動翅膀 -->
        <g class="dn-ptero-wing-bot">
          <path d="M 13 12.5 C 12 18.8, 16.5 22.2, 22 19.8 C 20 16.6, 19.5 14.2, 19.5 12.5 Z"
            fill="#84cc16" stroke="#14532d" stroke-width="1.2" stroke-linejoin="round" />
          <path d="M 15.2 14.5 L 18.2 18.8" stroke="#ecfccb" stroke-width="0.9" stroke-linecap="round" opacity="0.8" />
        </g>
        <!-- 小尾羽與雙腳 -->
        <path d="M 8 11 L 2.5 8.5 L 5 11 L 2.5 13.5 Z" fill="#fbbf24" stroke="#78350f" stroke-width="1" stroke-linejoin="round" />
        <!-- 小翼龍身體（俯視＋微側，指向 +X） -->
        <ellipse cx="16.5" cy="11" rx="7.6" ry="3.6" fill="#4ade80" stroke="#14532d" stroke-width="1.2" />
        <!-- 頭冠與橘黃長喙 -->
        <path d="M 21.5 10.6 L 16.5 6.8 L 22.5 8.6 Z" fill="#fb923c" stroke="#7c2d12" stroke-width="1.05" stroke-linejoin="round" />
        <path d="M 22.2 8.2 L 34.5 11 L 22.2 13.8 Z" fill="#fde047" stroke="#92400e" stroke-width="1.2" stroke-linejoin="round" />
        <!-- 亮晶晶眼睛 -->
        <circle cx="22.8" cy="10.2" r="1.4" fill="#0b1f13" />
        <circle cx="23.2" cy="9.8" r="0.5" fill="#ffffff" />
      </g>
    `;
    return svg;
  }

  /* 跨日動畫啟動前：讓當下所有小翼龍原地化作葉片星塵散開 */
  function spawnPteroPuffAt(scrollEl, x, y) {
    const puff = document.createElement("div");
    puff.className = "dn-ptero-puff";
    puff.setAttribute("aria-hidden", "true");
    puff.style.left = `${Math.round(x)}px`;
    puff.style.top = `${Math.round(y)}px`;
    puff.innerHTML = `
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <circle class="dn-ptero-puff-ring" cx="30" cy="30" r="17" fill="none" stroke="#86efac" stroke-width="2.6" />
        <path d="M 30 6 C 36 14, 36 22, 30 28 C 24 22, 24 14, 30 6 Z" fill="#4ade80" stroke="#14532d" stroke-width="1.3" />
        <path d="M 54 30 C 46 36, 38 36, 32 30 C 38 24, 46 24, 54 30 Z" fill="#a3e635" stroke="#14532d" stroke-width="1.3" />
        <path d="M 30 54 C 24 46, 24 38, 30 32 C 36 38, 36 46, 30 54 Z" fill="#4ade80" stroke="#14532d" stroke-width="1.3" />
        <path d="M 6 30 C 14 24, 22 24, 28 30 C 22 36, 14 36, 6 30 Z" fill="#a3e635" stroke="#14532d" stroke-width="1.3" />
        <circle cx="30" cy="30" r="6" fill="#fef08a" />
        <circle cx="13" cy="15" r="2.4" fill="#fde047" />
        <circle cx="48" cy="14" r="2.2" fill="#86efac" />
        <circle cx="47" cy="46" r="2.3" fill="#fef08a" />
        <circle cx="14" cy="45" r="2.1" fill="#4ade80" />
      </svg>
    `;
    scrollEl.appendChild(puff);
    setTimeout(() => puff.remove(), 520);
  }

  function triggerMidnightPteroPuffs() {
    if (document.documentElement.dataset.theme !== "dino-world") return;
    const tabTasks = document.getElementById("tab-tasks");
    if (!tabTasks || tabTasks.classList.contains("hidden")) return;

    const scrollEl = document.getElementById("task-wall-scroll");
    const listEl = document.getElementById("task-wall-list");
    if (!scrollEl || !listEl) return;

    const scrollRect = scrollEl.getBoundingClientRect();
    const pteroSvgs = [...listEl.querySelectorAll(":scope > .task-item > .dn-task-ptero-svg")];
    if (pteroSvgs.length === 0) return;

    pteroSvgs.forEach((svg) => {
      const bodyEl = svg.querySelector(".dn-ptero-body");
      if (bodyEl) {
        const rRect = bodyEl.getBoundingClientRect();
        if (rRect.width > 0 && rRect.height > 0) {
          const cx = rRect.left + rRect.width / 2 - scrollRect.left + scrollEl.scrollLeft;
          const cy = rRect.top + rRect.height / 2 - scrollRect.top + scrollEl.scrollTop;
          spawnPteroPuffAt(scrollEl, cx, cy);
        }
      }
      svg.remove();
    });
  }

  function syncTodayTaskPteros() {
    if (document.documentElement.dataset.theme !== "dino-world") return;
    if (document.body.classList.contains("midnight-lock")) return;
    const listEl = document.getElementById("task-wall-list");
    if (!listEl) return;

    const todayItems = [...listEl.children].filter(
      (el) => el.classList && el.classList.contains("task-item")
    );
    todayItems.forEach((item, idx) => {
      if (item.classList.contains("achievement-task")) {
        item.querySelector(":scope > .dn-task-ptero-svg")?.remove();
        return;
      }
      if (!item.querySelector(":scope > .dn-task-ptero-svg")) {
        const taskId = item.dataset.taskId || `row_${idx}`;
        item.appendChild(createTaskPteroSVG(taskId, idx));
      }
      updateTaskPteroGeometry(item);
      if (dnPteroResizeObserver && !item.dataset.dnPteroObserved) {
        item.dataset.dnPteroObserved = "1";
        dnPteroResizeObserver.observe(item);
      }
    });
    startTaskPteroLoop();
  }

  function initDinoRuntime() {
    if (dnRuntimeInitialized) {
      ensureDinoAnimStyle();
      ensureGearDinoIcon();
      syncTodayTaskPteros();
      return;
    }
    dnRuntimeInitialized = true;
    wasMidnightLocked = document.body.classList.contains("midnight-lock");
    ensureDinoAnimStyle();
    ensureGearDinoIcon();

    if (typeof ResizeObserver === "function") {
      dnPteroResizeObserver = new ResizeObserver((entries) => {
        if (document.documentElement.dataset.theme !== "dino-world") return;
        entries.forEach((entry) => {
          if (entry.target && entry.target.classList?.contains("task-item")) {
            updateTaskPteroGeometry(entry.target);
          }
        });
      });
    }

    syncTodayTaskPteros();

    const listEl = document.getElementById("task-wall-list");
    if (listEl && typeof MutationObserver === "function") {
      const listObserver = new MutationObserver(() => {
        if (document.documentElement.dataset.theme === "dino-world") {
          syncTodayTaskPteros();
        }
      });
      listObserver.observe(listEl, { childList: true });
    }

    if (typeof MutationObserver === "function") {
      const themeObserver = new MutationObserver(() => {
        if (document.documentElement.dataset.theme === "dino-world") {
          ensureDinoAnimStyle();
          ensureGearDinoIcon();
          syncTodayTaskPteros();
        }
      });
      themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

      const bodyObserver = new MutationObserver(() => {
        const isLocked = document.body.classList.contains("midnight-lock");
        if (isLocked && !wasMidnightLocked) {
          wasMidnightLocked = true;
          triggerMidnightPteroPuffs();
        } else if (!isLocked && wasMidnightLocked) {
          wasMidnightLocked = false;
          if (document.documentElement.dataset.theme === "dino-world") {
            syncTodayTaskPteros();
          }
        }
      });
      bodyObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    }
  }

  /* 角落裝飾：Q 版叢林小恐龍頭 + 嫩芽小葉 */
  function getDinoCornerSVG(posClass, joinTransform, cx, cy, tiltDeg, gid, animated) {
    const animClass = animated ? " dn-head-animated" : "";
    return `
      <svg class="wood-corner ${posClass}${animClass}" viewBox="0 0 44 44" overflow="visible">
        <defs>
          <linearGradient id="${gid}_skin" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#86efac" />
            <stop offset="58%" stop-color="#22c55e" />
            <stop offset="100%" stop-color="#15803d" />
          </linearGradient>
        </defs>
        <!-- 轉角叢林木框底片（讓四邊藤蔓框無縫銜接） -->
        <g${joinTransform ? ` transform="${joinTransform}"` : ""}>
          <path d="M 5.6 7.2 Q 5.6 5.6, 7.2 5.6 L 21.2 5.6 L 21.2 19.6 L 18.6 19.6 L 18.6 21.2 L 5.6 21.2 Z"
            fill="#2d5738" stroke="#0c1a12" stroke-width="2.1" stroke-linejoin="round" />
        </g>
        <!-- Q 版小恐龍頭 -->
        <g transform="translate(${cx}, ${cy}) rotate(${tiltDeg}) scale(1.22)">
          <g class="dn-head-float">
            <!-- 可愛頭頂棘刺與小綠葉 -->
            <path d="M -5.2 -9.2 L -3.5 -13.2 L -0.4 -9.6 Z" fill="#fbbf24" stroke="#0c1a12" stroke-width="1.35" stroke-linejoin="round" />
            <path d="M 0.2 -9.6 L 3.2 -13.4 L 5.6 -9.0 Z" fill="#fb923c" stroke="#0c1a12" stroke-width="1.35" stroke-linejoin="round" />
            <path class="dn-leaf-sway" d="M -9.2 -6.5 C -13.2 -10.2, -13.4 -14.2, -8.8 -14.0 C -7.4 -11.4, -7.8 -8.8, -9.2 -6.5 Z"
              fill="#a3e635" stroke="#0c1a12" stroke-width="1.3" />
            <!-- 圓潤恐龍頭主體 -->
            <rect x="-10.2" y="-9.6" width="20.4" height="18.6" rx="8.8"
              fill="url(#${gid}_skin)" stroke="#0c1a12" stroke-width="1.85" />
            <!-- 淺黃下巴與腮紅 -->
            <path d="M -6.4 5.8 Q 0 9.0, 6.4 5.8 Q 3.6 8.2, 0 8.4 Q -3.6 8.2, -6.4 5.8 Z" fill="#fef08a" opacity="0.92" />
            <circle cx="-6.1" cy="1.8" r="1.45" fill="#fb7185" opacity="0.68" />
            <circle cx="6.1" cy="1.8" r="1.45" fill="#fb7185" opacity="0.68" />
            <!-- 閃亮大眼與微笑 -->
            <circle cx="-3.6" cy="-1.2" r="2.0" fill="#0c1a12" />
            <circle cx="-4.2" cy="-1.8" r="0.7" fill="#ffffff" />
            <circle cx="3.6" cy="-1.2" r="2.0" fill="#0c1a12" />
            <circle cx="3.0" cy="-1.8" r="0.7" fill="#ffffff" />
            <path d="M -2.4 2.4 Q 0 4.2, 2.4 2.4" fill="none" stroke="#0c1a12" stroke-width="1.4" stroke-linecap="round" />
          </g>
        </g>
      </svg>`;
  }

  function getDinoFrameHTML(context = "history") {
    ensureDinoAnimStyle();
    const seq = ++dnFrameSeq;
    const isAnimated = context === "history";
    return `
      <div class="history-glass-layer" aria-hidden="true"></div>
      <div class="history-wood-frame" aria-hidden="true">
        <!-- 上邊條：叢林苔蘚木條 + 嫩綠螢火蟲光流（順時針：左→右） -->
        <svg class="wood-rail-top" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <clipPath id="dnb_${seq}_top_clip">
              <rect x="0" y="3" width="300" height="12" />
            </clipPath>
            <linearGradient id="dnb_${seq}_top_glow" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#4ade80" stop-opacity="0" />
              <stop offset="30%" stop-color="#86efac" stop-opacity="0.34" />
              <stop offset="50%" stop-color="#fef9c3" stop-opacity="0.64" />
              <stop offset="70%" stop-color="#86efac" stop-opacity="0.34" />
              <stop offset="100%" stop-color="#4ade80" stop-opacity="0" />
            </linearGradient>
            <linearGradient id="dnb_${seq}_top_core" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#4ade80" stop-opacity="0" />
              <stop offset="28%" stop-color="#bbf7d0" stop-opacity="0.45" />
              <stop offset="50%" stop-color="#ffffff" stop-opacity="0.96" />
              <stop offset="72%" stop-color="#bbf7d0" stop-opacity="0.45" />
              <stop offset="100%" stop-color="#4ade80" stop-opacity="0" />
            </linearGradient>
          </defs>
          <path vector-effect="non-scaling-stroke" d="M 0 3 L 300 3 L 300 15 L 0 15 Z"
            fill="#346342" stroke="#0c1a12" stroke-width="2.3" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 10 6 L 290 6"
            fill="none" stroke="#8ec99f" stroke-width="1.8" stroke-linecap="round" opacity="0.72" />
          <path vector-effect="non-scaling-stroke" d="M 0 11.2 L 300 11.2"
            fill="none" stroke="#4ade80" stroke-width="2" stroke-linecap="round" opacity="0.82" />
          ${isAnimated ? `
          <g clip-path="url(#dnb_${seq}_top_clip)">
            <rect class="dn-beam-top" x="0" y="9.1" width="140" height="4.2" fill="url(#dnb_${seq}_top_glow)" />
            <rect class="dn-beam-top" x="0" y="10.2" width="140" height="2.0" fill="url(#dnb_${seq}_top_core)" />
          </g>` : ""}
        </svg>
        <!-- 下邊條：深林苔蘚木條 + 嫩綠螢火蟲光流（順時針：右→左） -->
        <svg class="wood-rail-bottom" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <clipPath id="dnb_${seq}_bot_clip">
              <rect x="0" y="3" width="300" height="12" />
            </clipPath>
            <linearGradient id="dnb_${seq}_bot_glow" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#4ade80" stop-opacity="0" />
              <stop offset="30%" stop-color="#86efac" stop-opacity="0.34" />
              <stop offset="50%" stop-color="#fef9c3" stop-opacity="0.64" />
              <stop offset="70%" stop-color="#86efac" stop-opacity="0.34" />
              <stop offset="100%" stop-color="#4ade80" stop-opacity="0" />
            </linearGradient>
            <linearGradient id="dnb_${seq}_bot_core" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#4ade80" stop-opacity="0" />
              <stop offset="28%" stop-color="#bbf7d0" stop-opacity="0.45" />
              <stop offset="50%" stop-color="#ffffff" stop-opacity="0.96" />
              <stop offset="72%" stop-color="#bbf7d0" stop-opacity="0.45" />
              <stop offset="100%" stop-color="#4ade80" stop-opacity="0" />
            </linearGradient>
          </defs>
          <path vector-effect="non-scaling-stroke" d="M 0 3 L 300 3 L 300 15 L 0 15 Z"
            fill="#2b5537" stroke="#0c1a12" stroke-width="2.3" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 10 6.2 L 290 6.2"
            fill="none" stroke="#7cb88e" stroke-width="1.6" stroke-linecap="round" opacity="0.65" />
          <path vector-effect="non-scaling-stroke" d="M 0 11.4 L 300 11.4"
            fill="none" stroke="#4ade80" stroke-width="2" stroke-linecap="round" opacity="0.82" />
          ${isAnimated ? `
          <g clip-path="url(#dnb_${seq}_bot_clip)">
            <rect class="dn-beam-bottom" x="0" y="9.3" width="140" height="4.2" fill="url(#dnb_${seq}_bot_glow)" />
            <rect class="dn-beam-bottom" x="0" y="10.4" width="140" height="2.0" fill="url(#dnb_${seq}_bot_core)" />
          </g>` : ""}
        </svg>
        <!-- 左邊條：藤蔓青綠木條 + 萊姆螢火蟲光流（順時針：下→上） -->
        <svg class="wood-rail-left" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <clipPath id="dnb_${seq}_left_clip">
              <rect x="3" y="0" width="12" height="300" />
            </clipPath>
            <linearGradient id="dnb_${seq}_left_glow" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#a3e635" stop-opacity="0" />
              <stop offset="30%" stop-color="#bef264" stop-opacity="0.34" />
              <stop offset="50%" stop-color="#fef9c3" stop-opacity="0.64" />
              <stop offset="70%" stop-color="#bef264" stop-opacity="0.34" />
              <stop offset="100%" stop-color="#a3e635" stop-opacity="0" />
            </linearGradient>
            <linearGradient id="dnb_${seq}_left_core" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#a3e635" stop-opacity="0" />
              <stop offset="28%" stop-color="#d9f99d" stop-opacity="0.45" />
              <stop offset="50%" stop-color="#ffffff" stop-opacity="0.96" />
              <stop offset="72%" stop-color="#d9f99d" stop-opacity="0.45" />
              <stop offset="100%" stop-color="#a3e635" stop-opacity="0" />
            </linearGradient>
          </defs>
          <path vector-effect="non-scaling-stroke" d="M 3 0 L 15 0 L 15 300 L 3 300 Z"
            fill="#325c38" stroke="#0c1a12" stroke-width="2.3" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 6.2 14 L 6.2 286"
            fill="none" stroke="#96c993" stroke-width="1.6" stroke-linecap="round" opacity="0.68" />
          <path vector-effect="non-scaling-stroke" d="M 11.4 0 L 11.4 300"
            fill="none" stroke="#a3e635" stroke-width="2" stroke-linecap="round" opacity="0.84" />
          ${isAnimated ? `
          <g clip-path="url(#dnb_${seq}_left_clip)">
            <rect class="dn-beam-left" x="9.3" y="0" width="4.2" height="140" fill="url(#dnb_${seq}_left_glow)" />
            <rect class="dn-beam-left" x="10.4" y="0" width="2.0" height="140" fill="url(#dnb_${seq}_left_core)" />
          </g>` : ""}
        </svg>
        <!-- 右邊條：藤蔓青綠木條 + 萊姆螢火蟲光流（順時針：上→下） -->
        <svg class="wood-rail-right" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <clipPath id="dnb_${seq}_right_clip">
              <rect x="3" y="0" width="12" height="300" />
            </clipPath>
            <linearGradient id="dnb_${seq}_right_glow" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#a3e635" stop-opacity="0" />
              <stop offset="30%" stop-color="#bef264" stop-opacity="0.34" />
              <stop offset="50%" stop-color="#fef9c3" stop-opacity="0.64" />
              <stop offset="70%" stop-color="#bef264" stop-opacity="0.34" />
              <stop offset="100%" stop-color="#a3e635" stop-opacity="0" />
            </linearGradient>
            <linearGradient id="dnb_${seq}_right_core" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#a3e635" stop-opacity="0" />
              <stop offset="28%" stop-color="#d9f99d" stop-opacity="0.45" />
              <stop offset="50%" stop-color="#ffffff" stop-opacity="0.96" />
              <stop offset="72%" stop-color="#d9f99d" stop-opacity="0.45" />
              <stop offset="100%" stop-color="#a3e635" stop-opacity="0" />
            </linearGradient>
          </defs>
          <path vector-effect="non-scaling-stroke" d="M 3 0 L 15 0 L 15 300 L 3 300 Z"
            fill="#295030" stroke="#0c1a12" stroke-width="2.3" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 6.2 14 L 6.2 286"
            fill="none" stroke="#84b882" stroke-width="1.6" stroke-linecap="round" opacity="0.65" />
          <path vector-effect="non-scaling-stroke" d="M 11.4 0 L 11.4 300"
            fill="none" stroke="#a3e635" stroke-width="2" stroke-linecap="round" opacity="0.84" />
          ${isAnimated ? `
          <g clip-path="url(#dnb_${seq}_right_clip)">
            <rect class="dn-beam-right" x="9.3" y="0" width="4.2" height="140" fill="url(#dnb_${seq}_right_glow)" />
            <rect class="dn-beam-right" x="10.4" y="0" width="2.0" height="140" fill="url(#dnb_${seq}_right_core)" />
          </g>` : ""}
        </svg>
        ${getDinoCornerSVG("wood-corner-tl", "", 17.5, 19.0, -20, `dnf_${seq}_tl`, isAnimated)}
        ${getDinoCornerSVG("wood-corner-tr", "translate(44,0) scale(-1,1)", 26.5, 19.0, 20, `dnf_${seq}_tr`, isAnimated)}
        ${getDinoCornerSVG("wood-corner-bl", "translate(0,44) scale(1,-1)", 17.5, 25.0, -14, `dnf_${seq}_bl`, isAnimated)}
        ${getDinoCornerSVG("wood-corner-br", "translate(44,44) scale(-1,-1)", 26.5, 25.0, 14, `dnf_${seq}_br`, isAnimated)}
      </div>`;
  }

  /* 專屬獎章：熱帶葉窩 + 斑點綠恐龍蛋 + 琥珀金立體數字 */
  function getDinoMedalHTML(count) {
    const seq = ++dnMedalSeq;
    const textStr = String(count ?? 0);
    const fontSize = textStr.length >= 3 ? 20 : (textStr.length === 2 ? 25 : 30);
    return `
      <div class="history-medal-badge" aria-label="當日獲得 ${escapeHTML(textStr)} 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <radialGradient id="dnm_${seq}_egg" cx="34%" cy="28%" r="74%">
              <stop offset="0%" stop-color="#dcfce7" />
              <stop offset="32%" stop-color="#4ade80" />
              <stop offset="76%" stop-color="#16a34a" />
              <stop offset="100%" stop-color="#14532d" />
            </radialGradient>
            <linearGradient id="dnm_${seq}_leaf_l" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#a3e635" />
              <stop offset="100%" stop-color="#15803d" />
            </linearGradient>
            <linearGradient id="dnm_${seq}_leaf_r" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#86efac" />
              <stop offset="100%" stop-color="#166534" />
            </linearGradient>
            <linearGradient id="dnm_${seq}_num" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#fff05a" />
              <stop offset="58%" stop-color="#ffc107" />
              <stop offset="100%" stop-color="#ff8a00" />
            </linearGradient>
          </defs>

          <!-- 後層熱帶棕櫚葉托盤 -->
          <path d="M 46 82 C 20 82, 7 66, 9 46 C 22 48, 36 58, 46 82 Z"
            fill="url(#dnm_${seq}_leaf_l)" stroke="#0c2615" stroke-width="2" stroke-linejoin="round" />
          <path d="M 50 82 C 76 82, 89 66, 87 46 C 74 48, 60 58, 50 82 Z"
            fill="url(#dnm_${seq}_leaf_r)" stroke="#0c2615" stroke-width="2" stroke-linejoin="round" />
          <path d="M 48 86 C 30 96, 16 90, 14 76 C 28 74, 40 78, 48 86 Z"
            fill="#22c55e" stroke="#0c2615" stroke-width="1.8" stroke-linejoin="round" />
          <path d="M 48 86 C 66 96, 80 90, 82 76 C 68 74, 56 78, 48 86 Z"
            fill="#16a34a" stroke="#0c2615" stroke-width="1.8" stroke-linejoin="round" />

          <!-- 恐龍蛋主體 -->
          <path d="M 48 16 C 64 16, 76 42, 76 62 C 76 80, 64 90, 48 90 C 32 90, 20 80, 20 62 C 20 42, 32 16, 48 16 Z"
            fill="url(#dnm_${seq}_egg)" stroke="#0c2615" stroke-width="2.4" stroke-linejoin="round" />

          <!-- 恐龍蛋斑點與光澤 -->
          <ellipse cx="34" cy="34" rx="5.2" ry="9.5" transform="rotate(20 34 34)" fill="#ffffff" opacity="0.45" />
          <ellipse cx="62" cy="38" rx="4.8" ry="6.2" transform="rotate(-18 62 38)" fill="#15803d" opacity="0.58" />
          <circle cx="29" cy="64" r="4.6" fill="#15803d" opacity="0.52" />
          <ellipse cx="66" cy="68" rx="5.2" ry="4.2" transform="rotate(24 66 68)" fill="#14532d" opacity="0.5" />
          <circle cx="56" cy="25" r="2.6" fill="#fde047" opacity="0.72" />
          <circle cx="36" cy="79" r="3.1" fill="#bbf7d0" opacity="0.45" />

          <!-- 蛋殼頂部可愛小裂紋 -->
          <path d="M 35 28 L 41 33 L 46 27 L 52 33 L 58 28"
            fill="none" stroke="#0c2615" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" opacity="0.65" />

          <!-- 前層小葉片包覆底座 -->
          <path d="M 24 78 Q 48 94, 72 78 Q 62 93, 48 94 Q 34 93, 24 78 Z"
            fill="#4ade80" stroke="#0c2615" stroke-width="1.8" stroke-linejoin="round" />

          <!-- 當日章數（鮮明琥珀黃橘漸層立體字） -->
          <text x="48.8" y="59.4" text-anchor="middle" dominant-baseline="central"
            fill="#0c2615" opacity="0.72"
            font-size="${fontSize}" font-weight="900"
            font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">${escapeHTML(textStr)}</text>
          <text x="48" y="58" text-anchor="middle" dominant-baseline="central"
            fill="url(#dnm_${seq}_num)" stroke="#14532d" stroke-width="2.6" paint-order="stroke"
            font-size="${fontSize}" font-weight="900"
            font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">${escapeHTML(textStr)}</text>
        </svg>
      </div>`;
  }

  /* 零章獎章：休眠灰岩化石恐龍蛋 */
  function getDinoZeroMedalHTML() {
    const seq = ++dnMedalSeq;
    return `
      <div class="history-medal-badge history-medal-zero" aria-label="當日獲得 0 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <radialGradient id="dnz_${seq}_egg" cx="34%" cy="28%" r="74%">
              <stop offset="0%" stop-color="#9caea2" />
              <stop offset="48%" stop-color="#607367" />
              <stop offset="100%" stop-color="#314037" />
            </radialGradient>
          </defs>

          <!-- 枯葉化石底座 -->
          <path d="M 46 82 C 20 82, 7 66, 9 46 C 22 48, 36 58, 46 82 Z"
            fill="#48594e" stroke="#1b2620" stroke-width="2" stroke-linejoin="round" />
          <path d="M 50 82 C 76 82, 89 66, 87 46 C 74 48, 60 58, 50 82 Z"
            fill="#3d4d43" stroke="#1b2620" stroke-width="2" stroke-linejoin="round" />

          <!-- 化石恐龍蛋主體 -->
          <path d="M 48 16 C 64 16, 76 42, 76 62 C 76 80, 64 90, 48 90 C 32 90, 20 80, 20 62 C 20 42, 32 16, 48 16 Z"
            fill="url(#dnz_${seq}_egg)" stroke="#1b2620" stroke-width="2.4" stroke-linejoin="round" />

          <!-- 灰岩斑點 -->
          <ellipse cx="62" cy="38" rx="4.8" ry="6.2" transform="rotate(-18 62 38)" fill="#39473e" opacity="0.65" />
          <circle cx="29" cy="64" r="4.6" fill="#39473e" opacity="0.6" />
          <ellipse cx="66" cy="68" rx="5.2" ry="4.2" transform="rotate(24 66 68)" fill="#2d3931" opacity="0.6" />

          <path d="M 24 78 Q 48 94, 72 78 Q 62 93, 48 94 Q 34 93, 24 78 Z"
            fill="#56695d" stroke="#1b2620" stroke-width="1.8" stroke-linejoin="round" />

          <!-- 數字 0 -->
          <text x="48" y="58" text-anchor="middle" dominant-baseline="central"
            fill="#dce8df" stroke="#1b2620" stroke-width="2.8" paint-order="stroke"
            font-size="29" font-weight="900"
            font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">0</text>
        </svg>
      </div>`;
  }

  function getDinoCornerFlashSVG(idx = 0) {
    const colors = [
      { mid: "#86efac", outer: "#16a34a", star: "#f0fdf4" },
      { mid: "#bef264", outer: "#65a30d", star: "#f7fee7" },
      { mid: "#fde047", outer: "#d97706", star: "#ffffff" },
      { mid: "#4ade80", outer: "#15803d", star: "#ecfdf5" }
    ];
    const c = colors[idx % colors.length];
    const gid = `dnFlash_${idx}_${++dnFlashSeq}`;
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
        <circle cx="46" cy="43" r="2.2" fill="#86efac" />
      </svg>`;
  }

  async function drawDinoExportBackground(ctx, width, height, helpers) {
    // 1. 深叢林綠底色
    ctx.fillStyle = "#0f2017";
    ctx.fillRect(0, 0, width, height);

    // 2. 層疊叢林樹冠波浪色塊（與 theme.css 保持一致）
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
    ctx.fillStyle = "#152c1f";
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
    ctx.fillStyle = "rgba(28, 57, 40, 0.82)";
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
    ctx.fillStyle = "rgba(19, 40, 28, 0.86)";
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
    ctx.fillStyle = "rgba(33, 67, 46, 0.78)";
    ctx.fill();

    // 波浪 5
    ctx.beginPath();
    ctx.moveTo(0, 1420);
    ctx.bezierCurveTo(340, 1560, 690, 1310, 1020, 1470);
    ctx.bezierCurveTo(1110, 1515, 1165, 1495, 1200, 1475);
    ctx.lineTo(1200, 1800);
    ctx.lineTo(0, 1800);
    ctx.closePath();
    ctx.fillStyle = "rgba(22, 48, 33, 0.92)";
    ctx.fill();

    ctx.restore();

    // 3. 疊加 360x360 熱帶葉影與叢林螢火蟲圖騰
    const jungleTileSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 360 360"><g><path d="M28 74 C36 42, 66 28, 94 34 C82 58, 60 76, 28 74 Z" fill="#2f6b46" opacity="0.26"/><path d="M28 74 Q58 54, 88 38" fill="none" stroke="#4ade80" stroke-width="1.1" opacity="0.24"/><path d="M52 84 C68 62, 92 58, 110 68 C94 84, 72 90, 52 84 Z" fill="#235737" opacity="0.24"/><circle cx="54" cy="46" r="2.1" fill="#fef08a" opacity="0.78"/><circle cx="54" cy="46" r="5" fill="#fde047" opacity="0.18"/><circle cx="82" cy="62" r="1.3" fill="#bef264" opacity="0.64"/><circle cx="106" cy="42" r="1.1" fill="#bbf7d0" opacity="0.52"/><path d="M264 56 C278 36, 304 34, 322 48 C302 62, 282 64, 264 56 Z" fill="#33734b" opacity="0.24"/><circle cx="286" cy="44" r="1.6" fill="#fef08a" opacity="0.7"/><circle cx="314" cy="72" r="1.2" fill="#86efac" opacity="0.55"/><circle cx="148" cy="154" r="1.3" fill="#d9f99d" opacity="0.48"/><path d="M242 214 C250 176, 282 158, 316 168 C306 198, 280 218, 242 214 Z" fill="#2c6642" opacity="0.28"/><path d="M242 214 Q276 190, 308 172" fill="none" stroke="#86efac" stroke-width="1.1" opacity="0.22"/><path d="M270 226 C288 206, 314 204, 330 216 C312 230, 290 234, 270 226 Z" fill="#1e4d30" opacity="0.26"/><circle cx="258" cy="180" r="2.0" fill="#fde047" opacity="0.8"/><circle cx="258" cy="180" r="4.8" fill="#fde047" opacity="0.18"/><circle cx="278" cy="196" r="1.2" fill="#bef264" opacity="0.6"/><circle cx="298" cy="176" r="1.5" fill="#bbf7d0" opacity="0.65"/><path d="M72 310 C82 284, 108 274, 132 282 C118 302, 98 314, 72 310 Z" fill="#295e3d" opacity="0.26"/><circle cx="92" cy="286" r="1.5" fill="#fef08a" opacity="0.68"/><circle cx="122" cy="312" r="1.1" fill="#bef264" opacity="0.52"/><circle cx="198" cy="296" r="1.8" fill="#fde047" opacity="0.74"/><circle cx="198" cy="296" r="4.2" fill="#fde047" opacity="0.16"/><circle cx="216" cy="312" r="1.1" fill="#86efac" opacity="0.54"/><circle cx="332" cy="324" r="1.2" fill="#d9f99d" opacity="0.48"/></g></svg>`;
    const tileUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(jungleTileSvg)}`;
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
    tintGrad.addColorStop(0, "rgba(74, 222, 128, 0.14)");
    tintGrad.addColorStop(0.46, "rgba(20, 42, 29, 0.08)");
    tintGrad.addColorStop(1, "rgba(250, 204, 21, 0.12)");
    ctx.fillStyle = tintGrad;
    ctx.fillRect(x, y, w, h);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    const diag = Math.hypot(w, h) + 320;
    const bands = [
      { offset: 22, width: 20, alpha: 0.14 },
      { offset: 58, width: 6, alpha: 0.2 },
      { offset: 150, width: 18, alpha: 0.12 }
    ];
    for (let base = -diag; base < diag; base += 280) {
      bands.forEach((b) => {
        ctx.fillStyle = `rgba(220, 252, 231, ${b.alpha})`;
        ctx.fillRect(base + b.offset, -diag, b.width, diag * 2);
      });
    }
    ctx.restore();

    helpers.drawRoundRect(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 13.5);
    ctx.strokeStyle = "rgba(187, 247, 208, 0.34)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  async function drawDinoExportFrame(ctx, rect, helpers) {
    drawDinoGlassSheen(ctx, rect.x + 11, rect.y + 11, rect.width - 22, rect.height - 22, helpers);

    const wrap = document.createElement("div");
    wrap.innerHTML = getDinoFrameHTML("achievement");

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
