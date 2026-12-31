(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  const THEME_ID = "birthday-party";
  let frameSeq = 0;
  let medalSeq = 0;
  let flashSeq = 0;
  let runtimeInitialized = false;
  let activeWelcomeCleanup = null;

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
      @media (prefers-reduced-motion: reduce) {
        html[data-theme="${THEME_ID}"] .bp-flame,
        html[data-theme="${THEME_ID}"] .bp-balloon-float,
        html[data-theme="${THEME_ID}"] .bp-twinkle {
          animation: none !important;
        }
      }
    `;
  }

  /* ---------- 1. 歷史畫框 SVG ---------- */
  function getFrameHTML() {
    const id = ++frameSeq;
    const goldGrad = `bp-frame-gold-${id}`;
    const pinkGrad = `bp-frame-pink-${id}`;
    return `
      <svg class="history-frame-svg" viewBox="0 0 360 440" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="${goldGrad}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#FDE68A"/>
            <stop offset="50%" stop-color="#F59E0B"/>
            <stop offset="100%" stop-color="#FBBF24"/>
          </linearGradient>
          <linearGradient id="${pinkGrad}" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#FF6B8B"/>
            <stop offset="50%" stop-color="#FDA4AF"/>
            <stop offset="100%" stop-color="#FF6B8B"/>
          </linearGradient>
        </defs>
        <!-- 外層奶油金框 -->
        <rect x="6" y="6" width="348" height="428" rx="26" fill="none" stroke="url(#${goldGrad})" stroke-width="12"/>
        <!-- 內層草莓糖霜細框 -->
        <rect x="16" y="16" width="328" height="408" rx="18" fill="none" stroke="url(#${pinkGrad})" stroke-width="3" stroke-dasharray="10 6"/>
        <!-- 頂部派對三角旗 -->
        <path d="M 32 16 Q 180 42 328 16" fill="none" stroke="#F59E0B" stroke-width="2"/>
        <polygon points="56,21 78,24 64,44" fill="#FF6B8B"/>
        <polygon points="104,27 128,29 114,50" fill="#38BDF8"/>
        <polygon points="168,30 192,30 180,52" fill="#FBBF24"/>
        <polygon points="232,29 256,27 246,50" fill="#A78BFA"/>
        <polygon points="282,24 304,21 296,44" fill="#34D399"/>
        <!-- 四角糖霜花結與星點 -->
        <g fill="#FF6B8B" stroke="#FFFDF9" stroke-width="2">
          <circle cx="20" cy="20" r="8"/>
          <circle cx="340" cy="20" r="8"/>
          <circle cx="20" cy="420" r="8"/>
          <circle cx="340" cy="420" r="8"/>
        </g>
        <g fill="#FEF08A">
          <circle cx="20" cy="20" r="3"/>
          <circle cx="340" cy="20" r="3"/>
          <circle cx="20" cy="420" r="3"/>
          <circle cx="340" cy="420" r="3"/>
        </g>
      </svg>
    `;
  }

  /* ---------- 2. 生日蛋糕燭光獎章 SVG ---------- */
  function getMedalHTML(count) {
    const id = ++medalSeq;
    const goldGrad = `bp-medal-gold-${id}`;
    const cakeGrad = `bp-medal-cake-${id}`;
    const safeCount = Number.isFinite(Number(count)) ? Number(count) : "";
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
                <circle cx="92" cy="86" r="14" fill="#E11D48" stroke="#FFFDF9" stroke-width="2.5"/>
                <text x="92" y="91" text-anchor="middle" font-size="13" font-weight="800" fill="#FFFFFF">${safeCount}</text>
              </g>`
            : ""
        }
      </svg>
    `;
  }

  /* ---------- 3. 0 章等待點亮杯子蛋糕 SVG ---------- */
  function getZeroMedalHTML() {
    const id = ++medalSeq;
    const cupGrad = `bp-zero-cup-${id}`;
    return `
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
  function drawExportFrame(ctx, x, y, w, h) {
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
      const safeName = String(kidName || "小壽星").replace(/[<>&"]/g, "");
      overlay.innerHTML = `
        <div class="bp-welcome-card">
          <div style="width:76px;height:76px;">${getMedalHTML("")}</div>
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

  /* ---------- 主題切換時清理 ---------- */
  const themeObserver = new MutationObserver(() => {
    if (!isActiveTheme() && typeof activeWelcomeCleanup === "function") {
      activeWelcomeCleanup();
    }
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"]
  });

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
