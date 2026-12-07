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
      .history-frame-box:not(.achievement-export-frame) .sp-helmet-animated .sp-helmet-float {
        transform-box: view-box;
        transform-origin: 0px 0px;
        animation: spHelmetFloat 2.8s ease-in-out infinite;
      }
      .history-frame-box:not(.achievement-export-frame) .sp-helmet-animated .sp-antenna-glow {
        animation: spAntennaPulse 1.8s ease-in-out infinite;
      }
      @keyframes spHelmetFloat {
        0%, 100% { transform: translateY(0px) rotate(-3deg); }
        50% { transform: translateY(-1.8px) rotate(3deg); }
      }
      @keyframes spAntennaPulse {
        0%, 100% { opacity: 0.72; }
        50% { opacity: 1; }
      }
      @media (prefers-reduced-motion: reduce) {
        .history-frame-box .sp-helmet-animated .sp-helmet-float,
        .history-frame-box .sp-helmet-animated .sp-antenna-glow {
          animation: none;
        }
      }
    `;
    document.head.appendChild(style);
  }

  /* 角落裝飾：又酷又可愛的 Q 版太空人頭盔 */
  function getAstronautCornerSVG(posClass, joinTransform, cx, cy, tiltDeg, gid, animated) {
    const animClass = animated ? " sp-helmet-animated" : "";
    return `
      <svg class="wood-corner ${posClass}${animClass}" viewBox="0 0 44 44">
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
        <!-- Q 版太空人頭盔 -->
        <g transform="translate(${cx}, ${cy}) rotate(${tiltDeg})">
          <g class="sp-helmet-float">
            <!-- 可愛小天線 -->
            <path d="M 0 -10.5 L 0 -15.2" stroke="#0f1523" stroke-width="2" stroke-linecap="round" />
            <circle class="sp-antenna-glow" cx="0" cy="-16.5" r="2.7" fill="#56d4ff" stroke="#0f1523" stroke-width="1.5" />
            <!-- 兩側耳罩 -->
            <rect x="-12.2" y="-3.2" width="3.4" height="6.8" rx="1.6" fill="#a855f7" stroke="#0f1523" stroke-width="1.6" />
            <rect x="8.8" y="-3.2" width="3.4" height="6.8" rx="1.6" fill="#a855f7" stroke="#0f1523" stroke-width="1.6" />
            <!-- 頭盔主體 -->
            <rect x="-10.2" y="-10.4" width="20.4" height="19.6" rx="9.2"
              fill="url(#${gid}_shell)" stroke="#0f1523" stroke-width="2" />
            <!-- 酷炫深空面罩 -->
            <rect x="-7.4" y="-6.6" width="14.8" height="11.2" rx="5.2"
              fill="url(#${gid}_visor)" stroke="#0f1523" stroke-width="1.6" />
            <!-- 面罩帥氣反光與可愛閃亮眼 -->
            <path d="M -4.8 -4.2 Q -1.8 -5.4, 2.2 -4.4" fill="none" stroke="#67e8f9" stroke-width="1.6" stroke-linecap="round" opacity="0.92" />
            <circle cx="-3.1" cy="-0.4" r="1.25" fill="#7dd3fc" />
            <circle cx="3.1" cy="-0.4" r="1.25" fill="#7dd3fc" />
            <path d="M -1.5 1.8 Q 0 3.0, 1.5 1.8" fill="none" stroke="#fde047" stroke-width="1.25" stroke-linecap="round" />
            <!-- 下巴底座領環 -->
            <path d="M -6.2 7.8 Q 0 9.8, 6.2 7.8" fill="none" stroke="#38bdf8" stroke-width="2.1" stroke-linecap="round" />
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
        <!-- 上邊條：太空艙銀藍金屬條 + 青藍能源燈線 -->
        <svg class="wood-rail-top" viewBox="0 0 300 18" preserveAspectRatio="none">
          <path vector-effect="non-scaling-stroke" d="M 0 3 L 300 3 L 300 15 L 0 15 Z"
            fill="#3a4a68" stroke="#0f1523" stroke-width="2.3" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 10 6 L 290 6"
            fill="none" stroke="#9fb6d8" stroke-width="1.8" stroke-linecap="round" opacity="0.72" />
          <path vector-effect="non-scaling-stroke" d="M 18 11.2 L 282 11.2"
            fill="none" stroke="#56d4ff" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="10 8" opacity="0.92" />
        </svg>
        <!-- 下邊條：太空艙深藍金屬條 + 青藍能源燈線 -->
        <svg class="wood-rail-bottom" viewBox="0 0 300 18" preserveAspectRatio="none">
          <path vector-effect="non-scaling-stroke" d="M 0 3 L 300 3 L 300 15 L 0 15 Z"
            fill="#32405c" stroke="#0f1523" stroke-width="2.3" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 10 6.2 L 290 6.2"
            fill="none" stroke="#8da6cc" stroke-width="1.6" stroke-linecap="round" opacity="0.65" />
          <path vector-effect="non-scaling-stroke" d="M 18 11.4 L 282 11.4"
            fill="none" stroke="#56d4ff" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="10 8" opacity="0.9" />
        </svg>
        <!-- 左邊條：冷灰紫調金屬條 + 星雲紫能源燈線 -->
        <svg class="wood-rail-left" viewBox="0 0 18 300" preserveAspectRatio="none">
          <path vector-effect="non-scaling-stroke" d="M 3 0 L 15 0 L 15 300 L 3 300 Z"
            fill="#374363" stroke="#0f1523" stroke-width="2.3" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 6.2 14 L 6.2 286"
            fill="none" stroke="#9eb2d6" stroke-width="1.6" stroke-linecap="round" opacity="0.68" />
          <path vector-effect="non-scaling-stroke" d="M 11.4 18 L 11.4 282"
            fill="none" stroke="#c084fc" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="10 8" opacity="0.92" />
        </svg>
        <!-- 右邊條：冷灰紫調金屬條 + 星雲紫能源燈線 -->
        <svg class="wood-rail-right" viewBox="0 0 18 300" preserveAspectRatio="none">
          <path vector-effect="non-scaling-stroke" d="M 3 0 L 15 0 L 15 300 L 3 300 Z"
            fill="#303b59" stroke="#0f1523" stroke-width="2.3" stroke-linejoin="round" />
          <path vector-effect="non-scaling-stroke" d="M 6.2 14 L 6.2 286"
            fill="none" stroke="#8fa6cc" stroke-width="1.6" stroke-linecap="round" opacity="0.65" />
          <path vector-effect="non-scaling-stroke" d="M 11.4 18 L 11.4 282"
            fill="none" stroke="#c084fc" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="10 8" opacity="0.9" />
        </svg>
        ${getAstronautCornerSVG("wood-corner-tl", "", 15.5, 16.5, -24, `spf_${seq}_tl`, isAnimated)}
        ${getAstronautCornerSVG("wood-corner-tr", "translate(44,0) scale(-1,1)", 28.5, 16.5, 24, `spf_${seq}_tr`, isAnimated)}
        ${getAstronautCornerSVG("wood-corner-bl", "translate(0,44) scale(1,-1)", 15.5, 27.5, -18, `spf_${seq}_bl`, isAnimated)}
        ${getAstronautCornerSVG("wood-corner-br", "translate(44,44) scale(-1,-1)", 28.5, 27.5, 18, `spf_${seq}_br`, isAnimated)}
      </div>`;
  }

  /* 專屬獎章：依手繪圖還原——深紫藍星球 + 亮藍隕石坑 + 斜向寬厚亮紫星環 + 暖橘黃數字 */
  function getAstronautMedalHTML(count) {
    const seq = ++spMedalSeq;
    const textStr = String(count ?? 0);
    const fontSize = textStr.length >= 3 ? 21 : (textStr.length === 2 ? 26 : 31);
    return `
      <div class="history-medal-badge" aria-label="當日獲得 ${escapeHTML(textStr)} 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <radialGradient id="spm_${seq}_planet" cx="38%" cy="32%" r="68%">
              <stop offset="0%" stop-color="#4328c9" />
              <stop offset="58%" stop-color="#311a9e" />
              <stop offset="100%" stop-color="#20106e" />
            </radialGradient>
            <linearGradient id="spm_${seq}_ring" x1="0%" y1="65%" x2="100%" y2="25%">
              <stop offset="0%" stop-color="#b43be6" />
              <stop offset="50%" stop-color="#9b27cf" />
              <stop offset="100%" stop-color="#b942ec" />
            </linearGradient>
          </defs>

          <!-- 星環後半段（繞過星球背後，斜向右上方） -->
          <path d="M 21 63 C 7 69, 6 77, 13 82 C 19 86, 30 85, 42 82 M 71 45 C 83 41, 90 42, 91 48 C 92 53, 86 60, 76 66"
            fill="none" stroke="#180d4a" stroke-width="14.5" stroke-linecap="round" />
          <path d="M 21 63 C 7 69, 6 77, 13 82 C 19 86, 30 85, 42 82 M 71 45 C 83 41, 90 42, 91 48 C 92 53, 86 60, 76 66"
            fill="none" stroke="url(#spm_${seq}_ring)" stroke-width="10.2" stroke-linecap="round" />

          <!-- 深紫藍星球本體 -->
          <circle cx="48" cy="56" r="29.5" fill="url(#spm_${seq}_planet)" stroke="#180d4a" stroke-width="3.2" />

          <!-- 星球左上方柔和高光弧 -->
          <path d="M 27 42 C 32 32, 43 28, 54 30" fill="none" stroke="#6348e8" stroke-width="2.6" stroke-linecap="round" opacity="0.55" />

          <!-- 手繪風格亮藍色隕石坑與斑紋 -->
          <!-- 左上彎弧坑 -->
          <path d="M 28 48 C 28 38, 35 34, 39 39 C 42 42, 39 46, 34 45"
            fill="none" stroke="#1677ff" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" />
          <!-- 右側橢圓坑 -->
          <ellipse cx="67.5" cy="54.5" rx="4.2" ry="6.2" transform="rotate(-12 67.5 54.5)"
            fill="none" stroke="#1677ff" stroke-width="4" />
          <!-- 左下小斑紋 -->
          <path d="M 38 69 C 35 72, 35 76, 39 76"
            fill="none" stroke="#1677ff" stroke-width="3.8" stroke-linecap="round" />

          <!-- 星環前半段（從左下寬厚斜繞過星球前側至右上方） -->
          <path d="M 20 64 C 6 70, 5 81, 16 86 C 32 92, 66 80, 84 61 C 92 53, 92 45, 84 44"
            fill="none" stroke="#180d4a" stroke-width="15.2" stroke-linecap="round" />
          <path d="M 20 64 C 6 70, 5 81, 16 86 C 32 92, 66 80, 84 61 C 92 53, 92 45, 84 44"
            fill="none" stroke="url(#spm_${seq}_ring)" stroke-width="10.8" stroke-linecap="round" />
          <!-- 星環亮紫高光線 -->
          <path d="M 15 81 C 32 87, 63 76, 82 57"
            fill="none" stroke="#d880ff" stroke-width="2.2" stroke-linecap="round" opacity="0.65" />

          <!-- 周圍微小可愛星芒點綴 -->
          <path d="M 76 26 L 77.3 29.3 L 80.6 30.6 L 77.3 31.9 L 76 35.2 L 74.7 31.9 L 71.4 30.6 L 74.7 29.3 Z" fill="#fde047" />
          <circle cx="20" cy="33" r="2" fill="#7dd3fc" opacity="0.9" />

          <!-- 當日章數（鮮明暖橘黃色） -->
          <text x="48" y="54" text-anchor="middle" dominant-baseline="central"
            fill="#ffb703" stroke="#1e1063" stroke-width="4.2" paint-order="stroke"
            font-size="${fontSize}" font-weight="900"
            font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', sans-serif">${escapeHTML(textStr)}</text>
        </svg>
      </div>`;
  }

  /* 零章獎章：休眠冷灰銀星球版本 */
  function getAstronautZeroMedalHTML() {
    return `
      <div class="history-medal-badge history-medal-zero" aria-label="當日獲得 0 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <!-- 霧灰紫星環後半段 -->
          <path d="M 21 63 C 7 69, 6 77, 13 82 C 19 86, 30 85, 42 82 M 71 45 C 83 41, 90 42, 91 48 C 92 53, 86 60, 76 66"
            fill="none" stroke="#1b2234" stroke-width="14.5" stroke-linecap="round" />
          <path d="M 21 63 C 7 69, 6 77, 13 82 C 19 86, 30 85, 42 82 M 71 45 C 83 41, 90 42, 91 48 C 92 53, 86 60, 76 66"
            fill="none" stroke="#646d87" stroke-width="10.2" stroke-linecap="round" />

          <!-- 休眠冷灰藍星球 -->
          <circle cx="48" cy="56" r="29.5" fill="#3a445e" stroke="#1b2234" stroke-width="3.2" />

          <!-- 霧藍隕石坑 -->
          <path d="M 28 48 C 28 38, 35 34, 39 39 C 42 42, 39 46, 34 45"
            fill="none" stroke="#5c6c8f" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" />
          <ellipse cx="67.5" cy="54.5" rx="4.2" ry="6.2" transform="rotate(-12 67.5 54.5)"
            fill="none" stroke="#5c6c8f" stroke-width="4" />
          <path d="M 38 69 C 35 72, 35 76, 39 76"
            fill="none" stroke="#5c6c8f" stroke-width="3.8" stroke-linecap="round" />

          <!-- 霧灰紫星環前半段 -->
          <path d="M 20 64 C 6 70, 5 81, 16 86 C 32 92, 66 80, 84 61 C 92 53, 92 45, 84 44"
            fill="none" stroke="#1b2234" stroke-width="15.2" stroke-linecap="round" />
          <path d="M 20 64 C 6 70, 5 81, 16 86 C 32 92, 66 80, 84 61 C 92 53, 92 45, 84 44"
            fill="none" stroke="#6f7996" stroke-width="10.8" stroke-linecap="round" />
          <path d="M 15 81 C 32 87, 63 76, 82 57"
            fill="none" stroke="#9aa5c2" stroke-width="2" stroke-linecap="round" opacity="0.55" />

          <!-- 數字 0 -->
          <text x="48" y="54" text-anchor="middle" dominant-baseline="central"
            fill="#cbd5e1" stroke="#1e2538" stroke-width="3.8" paint-order="stroke"
            font-size="30" font-weight="900"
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
