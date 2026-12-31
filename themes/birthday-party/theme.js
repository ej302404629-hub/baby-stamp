(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  const THEME_ID = "birthday-party";
  const PALETTES = ["red", "green", "blue"];
  const PALETTE_LABELS = { red: "草莓紅", green: "柔和綠", blue: "柔和藍" };
  let frameSeq = 0;
  let medalSeq = 0;
  let flashSeq = 0;
  let runtimeInitialized = false;
  let activeWelcomeCleanup = null;
  let lightsOff = false;
  let isBlowingOut = false;
  let blowOutTimer = null;
  let currentCakeIdx = Math.floor(Math.random() * 3);
  let originalGearHTML = null;

  function isActiveTheme() {
    return document.documentElement.getAttribute("data-theme") === THEME_ID;
  }

  function prefersReducedMotion() {
    return (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function ensureThemeStyle() {
    let style = document.getElementById("birthday-party-anim-style");
    if (!style) {
      style = document.createElement("style");
      style.id = "birthday-party-anim-style";
      document.head.appendChild(style);
    }
    style.textContent = `
      html[data-theme="${THEME_ID}"] .bp-flame {
        transform-box: fill-box;
        transform-origin: 50% 85%;
        animation: bp-flame-flicker 1.4s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .bp-balloon-float {
        animation: bp-float-y 3.2s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .bp-twinkle {
        animation: bp-twinkle 2.2s ease-in-out infinite;
      }
      html[data-theme="${THEME_ID}"] .bp-welcome-overlay {
        position: fixed;
        inset: 0;
        z-index: 9999;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
        background: radial-gradient(circle at 50% 45%, rgba(255, 247, 237, 0.86), rgba(255, 228, 230, 0.72));
        animation: bp-welcome-fade 2.1s ease forwards;
      }
      html[data-theme="${THEME_ID}"] .bp-welcome-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        padding: 22px 30px;
        border-radius: 28px;
        background: #fffdf9;
        border: 3px solid #fda4af;
        box-shadow: 0 18px 40px rgba(255, 107, 139, 0.28);
        animation: bp-welcome-pop 0.55s cubic-bezier(0.22, 1.25, 0.36, 1) forwards;
      }
      html[data-theme="${THEME_ID}"] .bp-welcome-title {
        font-size: 22px;
        font-weight: 800;
        color: #5c3a21;
        letter-spacing: 0.5px;
      }
      html[data-theme="${THEME_ID}"] .bp-welcome-sub {
        font-size: 13px;
        font-weight: 700;
        color: #e11d48;
      }
      html[data-theme="${THEME_ID}"] .bp-confetti-dot {
        position: fixed;
        width: 9px;
        height: 9px;
        border-radius: 3px;
        pointer-events: none;
        z-index: 9998;
        animation: bp-confetti-burst 0.75s cubic-bezier(0.16, 0.88, 0.32, 1) forwards;
      }
      @keyframes bp-flame-flicker {
        0%, 100% { transform: scale(1) rotate(-3deg); }
        50% { transform: scale(1.12, 0.94) rotate(4deg); }
      }
      @keyframes bp-float-y {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-4px); }
      }
      @keyframes bp-twinkle {
        0%, 100% { opacity: 0.95; transform: scale(1); }
        50% { opacity: 0.45; transform: scale(0.82); }
      }
      @keyframes bp-welcome-pop {
        0% { opacity: 0; transform: scale(0.75) translateY(20px); }
        100% { opacity: 1; transform: scale(1) translateY(0); }
      }
      @keyframes bp-welcome-fade {
        0%, 78% { opacity: 1; }
        100% { opacity: 0; }
      }
      @keyframes bp-confetti-burst {
        0% { opacity: 1; transform: translate(0, 0) scale(1) rotate(0deg); }
        100% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(0.5) rotate(220deg); }
      }
      html[data-theme="${THEME_ID}"] .bp-frame-bunting {
        position: absolute;
        top: 10px;
        left: 22px;
        width: calc(100% - 44px);
        height: 24px;
        pointer-events: none;
        z-index: 1;
        transition: opacity 0.25s ease;
      }
      html[data-theme="${THEME_ID}"] .history-frame-box.anim-frame-staging:not(.anim-corners-installed) .bp-frame-bunting {
        opacity: 0;
      }
      @media (prefers-reduced-motion: reduce) {
        html[data-theme="${THEME_ID}"] .bp-flame,
        html[data-theme="${THEME_ID}"] .bp-balloon-float,
        html[data-theme="${THEME_ID}"] .bp-twinkle {
          animation: none !important;
        }
      }
    `;
  }

  /* ---------- 1. 歷史畫框 SVG（標準 4 邊 + 4 角 + 玻璃層結構） ---------- */
  function getCornerSVG(posClass, transformAttr, gid) {
    return `
      <svg class="wood-corner ${posClass}" viewBox="0 0 40 40" aria-hidden="true">
        <defs>
          <linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#FDE68A"/>
            <stop offset="55%" stop-color="#F59E0B"/>
            <stop offset="100%" stop-color="#D97706"/>
          </linearGradient>
        </defs>
        <g${transformAttr ? ` transform="${transformAttr}"` : ""}>
          <path d="M 4 20 L 4 8 Q 4 4 8 4 L 20 4 L 20 15 L 15 15 L 15 20 Z" fill="url(#${gid})" stroke="#FFFDF9" stroke-width="1.8" stroke-linejoin="round"/>
          <circle cx="13" cy="13" r="8" fill="#FF6B8B" stroke="#FFFDF9" stroke-width="2.2"/>
          <circle cx="13" cy="13" r="3.2" fill="#FEF08A"/>
        </g>
      </svg>
    `;
  }

  function getFrameHTML() {
    const id = ++frameSeq;
    const goldH = `bp-rail-h-${id}`;
    const goldV = `bp-rail-v-${id}`;
    return `
      <div class="history-glass-layer" aria-hidden="true"></div>
      <div class="history-wood-frame" aria-hidden="true">
        <svg class="wood-rail-top" viewBox="0 0 300 18" preserveAspectRatio="none">
          <defs>
            <linearGradient id="${goldH}" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#FDE68A"/>
              <stop offset="50%" stop-color="#F59E0B"/>
              <stop offset="100%" stop-color="#FBBF24"/>
            </linearGradient>
          </defs>
          <rect x="0" y="2" width="300" height="12" rx="4" fill="url(#${goldH})" stroke="#FFFDF9" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
          <line x1="6" y1="14" x2="294" y2="14" stroke="#FF6B8B" stroke-width="2.5" stroke-dasharray="10 6" vector-effect="non-scaling-stroke"/>
        </svg>
        <svg class="wood-rail-bottom" viewBox="0 0 300 18" preserveAspectRatio="none">
          <rect x="0" y="4" width="300" height="12" rx="4" fill="url(#${goldH})" stroke="#FFFDF9" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
          <line x1="6" y1="4" x2="294" y2="4" stroke="#FF6B8B" stroke-width="2.5" stroke-dasharray="10 6" vector-effect="non-scaling-stroke"/>
        </svg>
        <svg class="wood-rail-left" viewBox="0 0 18 300" preserveAspectRatio="none">
          <defs>
            <linearGradient id="${goldV}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#FDE68A"/>
              <stop offset="50%" stop-color="#F59E0B"/>
              <stop offset="100%" stop-color="#FBBF24"/>
            </linearGradient>
          </defs>
          <rect x="2" y="0" width="12" height="300" rx="4" fill="url(#${goldV})" stroke="#FFFDF9" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
          <line x1="14" y1="6" x2="14" y2="294" stroke="#FF6B8B" stroke-width="2.5" stroke-dasharray="10 6" vector-effect="non-scaling-stroke"/>
        </svg>
        <svg class="wood-rail-right" viewBox="0 0 18 300" preserveAspectRatio="none">
          <rect x="4" y="0" width="12" height="300" rx="4" fill="url(#${goldV})" stroke="#FFFDF9" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
          <line x1="4" y1="6" x2="4" y2="294" stroke="#FF6B8B" stroke-width="2.5" stroke-dasharray="10 6" vector-effect="non-scaling-stroke"/>
        </svg>
        <svg class="bp-frame-bunting" viewBox="0 0 300 28" preserveAspectRatio="none">
          <path d="M 0 3 Q 150 18 300 3" fill="none" stroke="#F59E0B" stroke-width="1.8"/>
          <polygon points="24,6 46,8 33,22" fill="#FF6B8B"/>
          <polygon points="78,9 102,11 88,25" fill="#38BDF8"/>
          <polygon points="138,11 162,11 150,26" fill="#FBBF24"/>
          <polygon points="198,11 222,9 212,25" fill="#A78BFA"/>
          <polygon points="254,8 276,6 267,22" fill="#34D399"/>
        </svg>
        ${getCornerSVG("wood-corner-tl", "", `bp-c-tl-${id}`)}
        ${getCornerSVG("wood-corner-tr", "translate(40,0) scale(-1,1)", `bp-c-tr-${id}`)}
        ${getCornerSVG("wood-corner-bl", "translate(0,40) scale(1,-1)", `bp-c-bl-${id}`)}
        ${getCornerSVG("wood-corner-br", "translate(40,40) scale(-1,-1)", `bp-c-br-${id}`)}
      </div>
    `;
  }

  /* ---------- 2. 生日蛋糕燭光獎章 SVG ---------- */
  function getMedalSVG(count) {
    const id = ++medalSeq;
    const goldGrad = `bp-medal-gold-${id}`;
    const cakeGrad = `bp-medal-cake-${id}`;
    const safeCount = count !== "" && Number.isFinite(Number(count)) ? Number(count) : "";
    return `
      <svg viewBox="0 0 120 130" width="100%" height="100%" aria-hidden="true">
        <defs>
          <linearGradient id="${goldGrad}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#FEF08A"/>
            <stop offset="55%" stop-color="#F59E0B"/>
            <stop offset="100%" stop-color="#D97706"/>
          </linearGradient>
          <linearGradient id="${cakeGrad}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#FFFDF9"/>
            <stop offset="100%" stop-color="#FDE68A"/>
          </linearGradient>
        </defs>
        <!-- 下方派對緞帶 -->
        <polygon points="34,88 22,124 44,114 54,124 56,92" fill="#FF6B8B"/>
        <polygon points="86,88 98,124 76,114 66,124 64,92" fill="#38BDF8"/>
        <!-- 獎章圓底 -->
        <circle cx="60" cy="56" r="44" fill="url(#${goldGrad})" stroke="#FFFDF9" stroke-width="4"/>
        <circle cx="60" cy="56" r="36" fill="#FFF7ED" stroke="#FBBF24" stroke-width="2" stroke-dasharray="5 3"/>
        <!-- 生日小蛋糕 -->
        <rect x="38" y="56" width="44" height="22" rx="6" fill="url(#${cakeGrad})" stroke="#F59E0B" stroke-width="2"/>
        <path d="M38 62 Q45 68 52 62 Q60 68 68 62 Q75 68 82 62 L82 56 L38 56 Z" fill="#FF6B8B"/>
        <!-- 蠟燭與火苗 -->
        <rect x="57" y="40" width="6" height="16" rx="2" fill="#38BDF8"/>
        <path class="bp-flame" d="M60 27 C65 33 65 39 60 41 C55 39 55 33 60 27 Z" fill="#F59E0B"/>
        <path class="bp-flame" d="M60 32 C62.5 35 62.5 38.5 60 39.5 C57.5 38.5 57.5 35 60 32 Z" fill="#FEF08A"/>
        <!-- 章數角標 -->
        ${
          safeCount !== ""
            ? `<g>
                <circle cx="92" cy="86" r="16" fill="#E11D48" stroke="#FFFDF9" stroke-width="2.8"/>
                <text x="92" y="92" text-anchor="middle" font-size="16" font-weight="900" fill="#FFFFFF">${safeCount}</text>
              </g>`
            : ""
        }
      </svg>
    `;
  }

  function getMedalHTML(count) {
    const num = Number.isFinite(Number(count)) ? Number(count) : 0;
    return `<div class="history-medal-badge" aria-label="當日獲得 ${num} 章">${getMedalSVG(num)}</div>`;
  }

  /* ---------- 3. 0 章等待點亮杯子蛋糕 SVG ---------- */
  function getZeroMedalHTML() {
    const id = ++medalSeq;
    const cupGrad = `bp-zero-cup-${id}`;
    return `
      <div class="history-medal-badge history-medal-zero" aria-label="當日獲得 0 章">
        <svg viewBox="0 0 120 120" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="${cupGrad}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#FBCFE8"/>
              <stop offset="100%" stop-color="#F9A8D4"/>
            </linearGradient>
          </defs>
          <g class="bp-balloon-float">
            <!-- 杯子蛋糕底座 -->
            <polygon points="36,68 84,68 76,98 44,98" fill="url(#${cupGrad})" stroke="#EC4899" stroke-width="2.5" stroke-linejoin="round"/>
            <!-- 奶油頂 -->
            <path d="M32 68 C32 52 44 44 60 44 C76 44 88 52 88 68 Z" fill="#FFFDF9" stroke="#F472B6" stroke-width="2.5"/>
            <!-- 未點燃的小蠟燭 -->
            <rect x="57" y="28" width="6" height="16" rx="2" fill="#93C5FD" stroke="#3B82F6" stroke-width="1.5"/>
            <line x1="60" y1="24" x2="60" y2="28" stroke="#78716C" stroke-width="2" stroke-linecap="round"/>
            <!-- 可愛表情 -->
            <circle cx="51" cy="60" r="2.2" fill="#5C3A21"/>
            <circle cx="69" cy="60" r="2.2" fill="#5C3A21"/>
            <path d="M56 64 Q60 67 64 64" fill="none" stroke="#5C3A21" stroke-width="2" stroke-linecap="round"/>
          </g>
        </svg>
      </div>
    `;
  }

  /* ---------- 4. 角落拉炮閃光 SVG ---------- */
  function getCornerFlashSVG() {
    const id = ++flashSeq;
    const starGrad = `bp-flash-star-${id}`;
    return `
      <svg viewBox="0 0 80 80" width="80" height="80" aria-hidden="true">
        <defs>
          <radialGradient id="${starGrad}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#FEF08A"/>
            <stop offset="100%" stop-color="#F59E0B"/>
          </radialGradient>
        </defs>
        <path class="bp-twinkle" d="M40 8 L46 30 L68 36 L46 42 L40 64 L34 42 L12 36 L34 30 Z" fill="url(#${starGrad})"/>
        <circle cx="18" cy="18" r="4" fill="#FF6B8B"/>
        <circle cx="64" cy="20" r="3.5" fill="#38BDF8"/>
        <circle cx="60" cy="60" r="4" fill="#A78BFA"/>
        <circle cx="22" cy="58" r="3" fill="#34D399"/>
      </svg>
    `;
  }

  /* ---------- 5. 匯出卡片背景繪製 (Canvas) ---------- */
  function drawExportBackground(ctx, width, height) {
    // 暖香草漸層底色
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, "#FFF7ED");
    bgGrad.addColorStop(0.5, "#FFFDF9");
    bgGrad.addColorStop(1, "#FFF0F3");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 柔和斜條紋
    ctx.save();
    ctx.strokeStyle = "rgba(255, 182, 193, 0.16)";
    ctx.lineWidth = 18;
    for (let x = -height; x < width + height; x += 56) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + height, height);
      ctx.stroke();
    }
    ctx.restore();

    // 隨機感彩糖點（固定序列以確保匯出一致美觀）
    const colors = ["#FF6B8B", "#F59E0B", "#38BDF8", "#A78BFA", "#34D399"];
    for (let i = 0; i < 42; i++) {
      const px = ((i * 137) % 100) / 100 * width;
      const py = ((i * 293 + 17) % 100) / 100 * height;
      const r = 3 + (i % 4);
      ctx.fillStyle = colors[i % colors.length];
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- 6. 匯出卡片畫框繪製 (Canvas) ---------- */
  function drawExportFrame(ctx, rectOrX, yArg, wArg, hArg) {
    const isObj = rectOrX && typeof rectOrX === "object";
    const x = isObj ? rectOrX.x : rectOrX;
    const y = isObj ? rectOrX.y : yArg;
    const w = isObj ? rectOrX.width : wArg;
    const h = isObj ? rectOrX.height : hArg;
    ctx.save();
    const radius = 24;

    // 外層金色邊框
    const borderGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    borderGrad.addColorStop(0, "#FDE68A");
    borderGrad.addColorStop(0.5, "#F59E0B");
    borderGrad.addColorStop(1, "#FBBF24");

    ctx.lineWidth = 10;
    ctx.strokeStyle = borderGrad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.stroke();

    // 內層草莓虛線框
    ctx.setLineDash([10, 6]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#FF6B8B";
    ctx.beginPath();
    ctx.roundRect(x + 10, y + 10, w - 20, h - 20, Math.max(8, radius - 8));
    ctx.stroke();
    ctx.setLineDash([]);

    // 頂部派對三角旗
    const flagColors = ["#FF6B8B", "#38BDF8", "#FBBF24", "#A78BFA", "#34D399"];
    const flagCount = 7;
    const step = (w - 60) / flagCount;
    for (let i = 0; i < flagCount; i++) {
      const fx = x + 30 + i * step;
      ctx.fillStyle = flagColors[i % flagColors.length];
      ctx.beginPath();
      ctx.moveTo(fx + 4, y + 10);
      ctx.lineTo(fx + step - 4, y + 10);
      ctx.lineTo(fx + step / 2, y + 32);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  /* ---------- 選用 Hook：寶貝歡迎動畫 (SVG + CSS，無 WebM) ---------- */
  function playKidWelcome(kidName) {
    if (!isActiveTheme() || prefersReducedMotion()) return Promise.resolve();
    if (typeof activeWelcomeCleanup === "function") activeWelcomeCleanup();

    return new Promise((resolve) => {
      document.body.classList.add("theme-stage-lock");

      const overlay = document.createElement("div");
      overlay.className = "bp-welcome-overlay";
      const displayName = typeof kidName === "object" && kidName?.kid?.name ? kidName.kid.name : kidName;
      const safeName = String(displayName || "小壽星").replace(/[<>&"]/g, "");
      overlay.innerHTML = `
        <div class="bp-welcome-card">
          <div style="width:76px;height:76px;">${getMedalSVG("")}</div>
          <div class="bp-welcome-title">🎉 ${safeName}，派對開始囉！</div>
          <div class="bp-welcome-sub">今天也要開開心心集章喔 ✨</div>
        </div>
      `;
      document.body.appendChild(overlay);

      let finished = false;
      const cleanup = () => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        overlay.remove();
        document.body.classList.remove("theme-stage-lock");
        if (activeWelcomeCleanup === cleanup) activeWelcomeCleanup = null;
        resolve();
      };

      activeWelcomeCleanup = cleanup;
      const timer = setTimeout(cleanup, 2150);
    });
  }

  /* ---------- 選用 Hook：蓋章後彩紙噴發 ---------- */
  function onAfterStamp(targetEl) {
    if (!isActiveTheme() || prefersReducedMotion() || !targetEl) return;
    const rect = targetEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const colors = ["#FF6B8B", "#F59E0B", "#38BDF8", "#A78BFA", "#34D399"];

    for (let i = 0; i < 12; i++) {
      const dot = document.createElement("span");
      dot.className = "bp-confetti-dot";
      const angle = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.35;
      const dist = 34 + Math.random() * 30;
      dot.style.left = `${cx}px`;
      dot.style.top = `${cy}px`;
      dot.style.background = colors[i % colors.length];
      dot.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
      dot.style.setProperty("--dy", `${Math.sin(angle) * dist - 10}px`);
      document.body.appendChild(dot);
      setTimeout(() => dot.remove(), 780);
    }
  }

  /* ---------- 壽星帽設定按鈕 ---------- */
  function getPartyHatSVG() {
    return `
      <svg class="bp-hat-icon" viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
        <polygon points="20,6 7,31 33,31" fill="var(--bp-pink)" stroke="#fffdf9" stroke-width="2" stroke-linejoin="round"/>
        <path d="M13 20 L27 20" stroke="#fef08a" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M10 26 L30 26" stroke="#fffdf9" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="3 3"/>
        <circle cx="20" cy="6" r="4" fill="#fbbf24" stroke="#fffdf9" stroke-width="1.5"/>
        <rect x="6" y="29" width="28" height="5" rx="2.5" fill="#fbbf24" stroke="#fffdf9" stroke-width="1.5"/>
      </svg>
    `;
  }

  function applyPartyHatButton() {
    const btn = document.querySelector(".gear-btn");
    if (!btn) return;
    if (isActiveTheme()) {
      if (originalGearHTML === null) originalGearHTML = btn.innerHTML;
      if (!btn.querySelector(".bp-hat-icon")) {
        btn.innerHTML = getPartyHatSVG();
      }
    } else if (originalGearHTML !== null) {
      btn.innerHTML = originalGearHTML;
      originalGearHTML = null;
    }
  }

  /* ---------- 左下角主色切換按鈕 ---------- */
  function getSavedPalette() {
    try {
      const v = localStorage.getItem("bp-palette");
      return PALETTES.includes(v) ? v : "red";
    } catch {
      return "red";
    }
  }

  function applyPalette(palette) {
    document.documentElement.setAttribute("data-bp-palette", palette);
    try { localStorage.setItem("bp-palette", palette); } catch {}
    const fab = document.getElementById("bp-palette-fab");
    if (fab) fab.title = `切換主色（目前：${PALETTE_LABELS[palette]}）`;
  }

  function ensurePaletteFab() {
    let fab = document.getElementById("bp-palette-fab");
    if (!isActiveTheme()) {
      if (fab) fab.remove();
      return;
    }
    if (!fab) {
      fab = document.createElement("button");
      fab.id = "bp-palette-fab";
      fab.type = "button";
      fab.className = "bp-palette-fab";
      fab.textContent = "🎨";
      fab.setAttribute("aria-label", "切換生日主題主色");
      fab.addEventListener("click", () => {
        const cur = document.documentElement.getAttribute("data-bp-palette") || "red";
        const next = PALETTES[(PALETTES.indexOf(cur) + 1) % PALETTES.length];
        applyPalette(next);
      });
      document.body.appendChild(fab);
    }
    applyPalette(getSavedPalette());
  }

  /* ---------- 三款隨機生日大蛋糕 ---------- */
  function getBigCakeSVG(typeIdx) {
    const candleSticks = `
      <rect x="78" y="42" width="10" height="32" rx="4" fill="#38BDF8" stroke="#FFFDF9" stroke-width="2"/>
      <rect x="95" y="34" width="10" height="40" rx="4" fill="#FF6B8B" stroke="#FFFDF9" stroke-width="2"/>
      <rect x="112" y="42" width="10" height="32" rx="4" fill="#A78BFA" stroke="#FFFDF9" stroke-width="2"/>
    `;
    const fxLayer = `
      <g class="bp-cake-flame">
        <path d="M83 22 C89 31 89 39 83 41 C77 39 77 31 83 22 Z" fill="#F59E0B"/>
        <path d="M83 29 C86 33 86 38 83 39 C80 38 80 33 83 29 Z" fill="#FEF08A"/>
        <path d="M100 13 C106 23 106 31 100 33 C94 31 94 23 100 13 Z" fill="#F59E0B"/>
        <path d="M100 20 C103 25 103 30 100 31 C97 30 97 25 100 20 Z" fill="#FEF08A"/>
        <path d="M117 22 C123 31 123 39 117 41 C111 39 111 31 117 22 Z" fill="#F59E0B"/>
        <path d="M117 29 C120 33 120 38 117 39 C114 38 114 33 117 29 Z" fill="#FEF08A"/>
      </g>
      <g class="bp-blow-wind">
        <path d="M36 28 Q58 22 76 28"/>
        <path d="M30 38 Q56 32 82 36"/>
        <path d="M44 19 Q68 15 90 20"/>
      </g>
      <g class="bp-cake-smoke" fill="none" stroke="#CBD5E1" stroke-width="2.4" stroke-linecap="round">
        <path d="M83 39 Q80 32 85 26 Q88 21 84 15"/>
        <path d="M100 31 Q97 24 102 18 Q106 12 101 6"/>
        <path d="M117 39 Q114 32 119 26 Q122 21 118 15"/>
      </g>
    `;

    let body = "";
    if (typeIdx === 0) {
      body = `
        <ellipse cx="100" cy="176" rx="76" ry="12" fill="#E5E7EB" stroke="#CBD5E1" stroke-width="2"/>
        <rect x="34" y="114" width="132" height="58" rx="14" fill="#FFFDF9" stroke="#F59E0B" stroke-width="3"/>
        <path d="M34 126 Q50 144 66 126 Q83 144 100 126 Q117 144 134 126 Q150 144 166 126 L166 114 L34 114 Z" fill="#FF6B8B"/>
        <rect x="52" y="74" width="96" height="44" rx="12" fill="#FFF7ED" stroke="#F59E0B" stroke-width="3"/>
        <path d="M52 84 Q68 98 84 84 Q100 98 116 84 Q132 98 148 84 L148 74 L52 74 Z" fill="#FDA4AF"/>
        <circle cx="64" cy="150" r="5" fill="#FF6B8B"/>
        <circle cx="100" cy="152" r="5" fill="#38BDF8"/>
        <circle cx="136" cy="150" r="5" fill="#FBBF24"/>
      `;
    } else if (typeIdx === 1) {
      body = `
        <ellipse cx="100" cy="176" rx="76" ry="12" fill="#DCFCE7" stroke="#86EFAC" stroke-width="2"/>
        <rect x="36" y="100" width="128" height="70" rx="22" fill="#BBF7D0" stroke="#16A34A" stroke-width="3"/>
        <path d="M36 114 Q52 134 68 114 Q84 134 100 114 Q116 134 132 114 Q148 134 164 114 L164 100 L36 100 Z" fill="#FFFDF9"/>
        <rect x="54" y="74" width="92" height="32" rx="14" fill="#86EFAC" stroke="#16A34A" stroke-width="3"/>
        <circle cx="68" cy="146" r="6" fill="#F472B6"/>
        <circle cx="100" cy="150" r="6" fill="#FBBF24"/>
        <circle cx="132" cy="146" r="6" fill="#FFFDF9"/>
      `;
    } else {
      body = `
        <ellipse cx="100" cy="176" rx="76" ry="12" fill="#E0F2FE" stroke="#7DD3FC" stroke-width="2"/>
        <rect x="32" y="104" width="136" height="66" rx="18" fill="#DBEAFE" stroke="#0284C7" stroke-width="3"/>
        <path d="M32 118 Q50 136 68 118 Q84 138 100 118 Q116 138 132 118 Q150 136 168 118 L168 104 L32 104 Z" fill="#38BDF8"/>
        <rect x="50" y="72" width="100" height="36" rx="12" fill="#E0E7FF" stroke="#4F46E5" stroke-width="3"/>
        <circle cx="70" cy="148" r="5.5" fill="#6366F1"/>
        <circle cx="100" cy="148" r="5.5" fill="#FDE047"/>
        <circle cx="130" cy="148" r="5.5" fill="#6366F1"/>
      `;
    }

    return `
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <g class="bp-cake-body">
          ${body}
          ${candleSticks}
        </g>
        ${fxLayer}
      </svg>
    `;
  }

  /* ---------- 關燈 / 琉璃跑馬燈 ---------- */
  const MARQUEE_SELECTOR = [
    ".main-header",
    ".task-item",
    ".achievement-card",
    ".simple-goal-card",
    ".bank-stats",
    ".big-reward-card",
    ".quick-reward-card"
  ].join(",");

  function sampleRoundedRectPoint(x, y, rw, rh, r, dist) {
    const topLen = Math.max(0, rw - 2 * r);
    const sideLen = Math.max(0, rh - 2 * r);
    const arcLen = (Math.PI / 2) * r;
    let d = dist;

    if (d <= topLen) return { x: x + r + d, y };
    d -= topLen;
    if (d <= arcLen) {
      const a = -Math.PI / 2 + (d / (arcLen || 1)) * (Math.PI / 2);
      return { x: x + rw - r + Math.cos(a) * r, y: y + r + Math.sin(a) * r };
    }
    d -= arcLen;
    if (d <= sideLen) return { x: x + rw, y: y + r + d };
    d -= sideLen;
    if (d <= arcLen) {
      const a = (d / (arcLen || 1)) * (Math.PI / 2);
      return { x: x + rw - r + Math.cos(a) * r, y: y + rh - r + Math.sin(a) * r };
    }
    d -= arcLen;
    if (d <= topLen) return { x: x + rw - r - d, y: y + rh };
    d -= topLen;
    if (d <= arcLen) {
      const a = Math.PI / 2 + (d / (arcLen || 1)) * (Math.PI / 2);
      return { x: x + r + Math.cos(a) * r, y: y + rh - r + Math.sin(a) * r };
    }
    d -= arcLen;
    if (d <= sideLen) return { x, y: y + rh - r - d };
    d -= sideLen;
    const a = Math.PI + (d / (arcLen || 1)) * (Math.PI / 2);
    return { x: x + r + Math.cos(a) * r, y: y + r + Math.sin(a) * r };
  }

  function buildStringLightsSVG(el) {
    const rect = el.getBoundingClientRect();
    const w = Math.max(40, Math.round(rect.width + 12));
    const h = Math.max(32, Math.round(rect.height + 12));
    const pad = 4;
    const rw = w - pad * 2;
    const rh = h - pad * 2;
    const r = Math.min(20, rw / 2, rh / 2);
    const spacing = 32;
    const perim = 2 * Math.max(0, rw - 2 * r) + 2 * Math.max(0, rh - 2 * r) + 2 * Math.PI * r;
    const count = Math.max(10, Math.min(34, Math.round(perim / spacing)));

    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "bp-string-lights");
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.setAttribute("aria-hidden", "true");
    svg.dataset.bpSize = `${w}x${h}`;

    const wire = document.createElementNS(svgNS, "rect");
    wire.setAttribute("class", "bp-string-wire");
    wire.setAttribute("x", String(pad));
    wire.setAttribute("y", String(pad));
    wire.setAttribute("width", String(rw));
    wire.setAttribute("height", String(rh));
    wire.setAttribute("rx", String(r));
    svg.appendChild(wire);

    for (let i = 0; i < count; i++) {
      const pt = sampleRoundedRectPoint(pad, pad, rw, rh, r, (perim * i) / count);
      const px = pt.x.toFixed(1);
      const py = pt.y.toFixed(1);
      const bulbDur = 2.1 + Math.random() * 3.1;
      const durStr = `${bulbDur.toFixed(2)}s`;
      const delayStr = `${(-Math.random() * bulbDur).toFixed(2)}s`;

      const halo = document.createElementNS(svgNS, "circle");
      halo.setAttribute("class", "bp-string-bulb-halo");
      halo.setAttribute("cx", px);
      halo.setAttribute("cy", py);
      halo.setAttribute("r", "6");
      halo.style.setProperty("--bp-dur", durStr);
      halo.style.setProperty("--bp-delay", delayStr);
      svg.appendChild(halo);

      const core = document.createElementNS(svgNS, "circle");
      core.setAttribute("class", "bp-string-bulb-core");
      core.setAttribute("cx", px);
      core.setAttribute("cy", py);
      core.setAttribute("r", "2.6");
      core.style.setProperty("--bp-dur", durStr);
      core.style.setProperty("--bp-delay", delayStr);
      svg.appendChild(core);
    }
    return svg;
  }

  function syncMarqueeTargets() {
    document.querySelectorAll(MARQUEE_SELECTOR).forEach((el) => {
      const existingSvg = el.querySelector(":scope > .bp-string-lights");
      if (lightsOff && isActiveTheme()) {
        el.classList.add("bp-marquee-target");
        const rect = el.getBoundingClientRect();
        if (rect.width > 8 && rect.height > 8) {
          const sig = `${Math.round(rect.width + 12)}x${Math.round(rect.height + 12)}`;
          if (!existingSvg || existingSvg.dataset.bpSize !== sig) {
            if (existingSvg) existingSvg.remove();
            el.appendChild(buildStringLightsSVG(el));
          }
        }
      } else {
        el.classList.remove("bp-marquee-target");
        if (existingSvg) existingSvg.remove();
      }
    });
  }

  function setLightsOff(off) {
    if (blowOutTimer) {
      clearTimeout(blowOutTimer);
      blowOutTimer = null;
    }
    isBlowingOut = false;
    lightsOff = !!off;
    document.documentElement.setAttribute("data-bp-lights", lightsOff ? "off" : "on");
    syncMarqueeTargets();
    const hint = document.querySelector("#bp-cake-stage .bp-cake-hint");
    if (hint) {
      hint.textContent = lightsOff ? "再點一次蛋糕吹熄蠟燭開燈 💨" : "點一下蛋糕關燈許願 🕯️";
    }
  }

  function ensureCakeStage() {
    const existing = document.getElementById("bp-cake-stage");
    if (!isActiveTheme()) {
      if (existing) existing.remove();
      return;
    }
    const addBtn = document.querySelector(".task-add-btn");
    if (!addBtn || !addBtn.parentElement) return;
    if (existing) {
      syncMarqueeTargets();
      return;
    }
    const stage = document.createElement("div");
    stage.id = "bp-cake-stage";
    stage.className = "bp-cake-stage";
    stage.innerHTML = `
      ${getBigCakeSVG(currentCakeIdx)}
      <div class="bp-cake-hint">${lightsOff ? "再點一次蛋糕吹熄蠟燭開燈 💨" : "點一下蛋糕關燈許願 🕯️"}</div>
    `;
    stage.addEventListener("click", () => {
      if (isBlowingOut) return;
      if (!lightsOff) {
        setLightsOff(true);
      } else {
        isBlowingOut = true;
        stage.classList.add("is-blowing");
        // 0.9s 吹熄與慢慢變暗至全黑 + 1.5s 全黑停頓後開燈恢復
        blowOutTimer = setTimeout(() => {
          blowOutTimer = null;
          stage.classList.remove("is-blowing");
          setLightsOff(false);
        }, 2400);
      }
    });
    addBtn.insertAdjacentElement("afterend", stage);
  }

  function refreshBirthdayExtras() {
    applyPartyHatButton();
    ensurePaletteFab();
    ensureCakeStage();
    syncMarqueeTargets();
  }

  /* ---------- 主題切換與 DOM 更新監聽 ---------- */
  const themeObserver = new MutationObserver(() => {
    if (!isActiveTheme()) {
      if (typeof activeWelcomeCleanup === "function") activeWelcomeCleanup();
      setLightsOff(false);
      document.documentElement.removeAttribute("data-bp-palette");
    }
    refreshBirthdayExtras();
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"]
  });

  const domObserver = new MutationObserver(() => {
    if (!isActiveTheme()) return;
    refreshBirthdayExtras();
  });
  domObserver.observe(document.body, { childList: true, subtree: true });

  function getScrollContainer(el) {
    let cur = el ? el.parentElement : null;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      const st = window.getComputedStyle(cur);
      if (
        (st.overflowY === "auto" || st.overflowY === "scroll") &&
        cur.scrollHeight > cur.clientHeight + 2
      ) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return window;
  }

  function clampScrollAtCake(evt) {
    if (!isActiveTheme()) return;
    const stage = document.getElementById("bp-cake-stage");
    if (!stage || stage.offsetParent === null) return;
    const target = evt && evt.target;
    const scroller =
      target &&
      target !== document &&
      target !== document.documentElement &&
      target !== document.body &&
      target.scrollHeight > target.clientHeight + 2
        ? target
        : getScrollContainer(stage);
    const rect = stage.getBoundingClientRect();
    const pad = 10;

    if (scroller === window) {
      const viewBottom = window.innerHeight;
      if (window.scrollY > 0 && rect.bottom < viewBottom - pad) {
        const overshoot = viewBottom - pad - rect.bottom;
        window.scrollTo(0, Math.max(0, Math.floor(window.scrollY - overshoot)));
      }
    } else {
      const viewBottom = scroller.getBoundingClientRect().bottom;
      if (scroller.scrollTop > 0 && rect.bottom < viewBottom - pad) {
        const overshoot = viewBottom - pad - rect.bottom;
        scroller.scrollTop = Math.max(0, Math.floor(scroller.scrollTop - overshoot));
      }
    }
  }

  let bpLastTouchY = null;
  document.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches && e.touches.length === 1) bpLastTouchY = e.touches[0].clientY;
    },
    { passive: true }
  );

  document.addEventListener(
    "touchmove",
    (e) => {
      if (!isActiveTheme() || !e.touches || e.touches.length !== 1 || bpLastTouchY === null) return;
      const stage = document.getElementById("bp-cake-stage");
      if (!stage || stage.offsetParent === null) return;
      const curY = e.touches[0].clientY;
      const dy = curY - bpLastTouchY;
      bpLastTouchY = curY;
      if (dy < 0) {
        const scroller = getScrollContainer(stage);
        const viewBottom =
          scroller === window ? window.innerHeight : scroller.getBoundingClientRect().bottom;
        if (stage.getBoundingClientRect().bottom <= viewBottom - 8) {
          e.preventDefault();
        }
      }
    },
    { passive: false }
  );

  document.addEventListener(
    "wheel",
    (e) => {
      if (!isActiveTheme() || e.deltaY <= 0) return;
      const stage = document.getElementById("bp-cake-stage");
      if (!stage || stage.offsetParent === null) return;
      const scroller = getScrollContainer(stage);
      const viewBottom =
        scroller === window ? window.innerHeight : scroller.getBoundingClientRect().bottom;
      if (stage.getBoundingClientRect().bottom <= viewBottom - 8) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  document.addEventListener("scroll", clampScrollAtCake, { capture: true, passive: true });
  window.addEventListener("resize", () => {
    if (!isActiveTheme()) return;
    syncMarqueeTargets();
    clampScrollAtCake();
  }, { passive: true });

  setTimeout(refreshBirthdayExtras, 60);

  window.registerBabyStampTheme(THEME_ID, {
    getFrameHTML,
    getMedalHTML,
    getZeroMedalHTML,
    getCornerFlashSVG,
    drawExportBackground,
    drawExportFrame,
    playKidWelcome,
    onAfterStamp
  });

  if (!runtimeInitialized) {
    runtimeInitialized = true;
    ensureThemeStyle();
  }
})();
