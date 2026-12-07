/* === 主題外掛：酷萌太空人 (cool-astronaut) 專屬畫框、獎章與 PNG 匯出繪製 === */
(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  let spFrameSeq = 0;
  let spMedalSeq = 0;
  let spFlashSeq = 0;

  function escapeHTML(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function ensureAstronautAnimStyle() {
    if (document.getElementById("cool-astronaut-corner-anim-style")) return;
    const style = document.createElement("style");
    style.id = "cool-astronaut-corner-anim-style";
    style.textContent = `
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
      @media (prefers-reduced-motion: reduce) {
        .history-frame-box .sp-helmet-animated .sp-helmet-float,
        .history-frame-box .sp-helmet-animated .sp-antenna-glow {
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
    document.head.appendChild(style);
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
})();
