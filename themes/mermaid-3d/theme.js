(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  const THEME_ID = "mermaid-3d";
  const MODEL_URL = "themes/mermaid-3d/mermaid.glb";
  const FACE_ATLAS_URL = "image/facial/001.png";
  const FACE_ATLAS_GRID = { cols: 3, rows: 3, count: 9 };
  const HAPPY_EXPR_INDICES = [0, 1, 2, 3, 7, 8];

  // =========================================================
  // 可自由微調的 3D 美人魚與臉部表情膜參數（之後要改都很方便）
  // =========================================================
  const FACE_MEMBRANE_CONFIG = {
    // 依 mermaid.glb 的 bone_5 局部座標量測結果配置（配合方法 2 自動等比例置中）
    centerX: -0.006,
    centerY: 0.146,
    width: 0.36,
    height: 0.24,
    scale: 0.92, // 單一整體縮放倍率（不變形，調小 < 0.92、調大 > 0.92）
    // 貼合臉部曲面的多項式係數與前推距離（避免 z-fighting 破面）
    zBase: 0.1866,
    zSlopeX: -0.0404,
    zSlopeY: 0.9776,
    curveX: -2.1839,
    curveY: -2.8280,
    zOffset: 0.020 // 往前微浮 2.0cm，確保兩頰邊緣服貼不穿模
  };

  const SWIM_CONFIG = {
    fps: 30,             // 手機省電節流
    modelScale: 0.525,   // 美人魚整體縮小一半
    cruiseSpeed: 0.82,   // 換位時的舒緩巡游速度
    dashSpeed: 2.75,     // 點擊驚喜快速往旁邊游的速度
    maxTurnRate: 1.30,   // 一般巡游最大轉彎角速度（rad/s，決定繞彎圓弧大小）
    rightingTurnRate: 1.75, // 繞弧回正時的轉彎角速度
    flipTurnRate: 2.05,  // 挺身翻轉回正時的轉彎角速度
    dashTurnRate: 3.0,   // 點擊加速時的轉彎角速度
    hoverMinSec: 3.0,    // 定點停留最短秒數
    hoverMaxSec: 5.0,    // 定點停留最長秒數
    tailFreq: 2.8,       // 尾鰭擺動頻率
    rangeX: 2.35,        // 左右游動範圍
    rangeY: 1.65,        // 上下游動範圍
    minZ: -1.45,         // 往深處游的最遠 Z（遠離鏡頭）
    maxZ: 1.25           // 往鏡頭方向游的最近 Z（靠近鏡頭）
  };
  const OUTLINE_CONFIG = {
    enabled: true,       // 是否開啟卡通描邊線
    color: "#1e3a5f",    // 深海墨藍邊框（也可改 "#2c2238" 或 "#000000"）
    thickness: 0.024     // 邊框粗細（加粗一倍）
  };
  const CERAMIC_MATERIAL_CONFIG = {
    roughness: 0.24,          // 陶瓷基底粗糙度（越小越光滑）
    clearcoat: 1.0,           // 外層釉面光澤強度（0 ~ 1）
    clearcoatRoughness: 0.06, // 釉面高光銳利度（越小反光越亮越銳利）
    ior: 1.52,                // 瓷釉折射率
    reflectivity: 0.9,        // 反射強度
    envMapIntensity: 0.85,    // 環境柔光箱反射強度
    exposure: 1.05,           // 整體亮度曝光
    hemiIntensity: 0.95,      // 上下環境補光強度
    keyIntensity: 1.55,       // 主光強度
    fillIntensity: 0.45,      // 暗面冷色柔補光強度
    rimIntensity: 0.85        // 背面邊緣高光強度
  };

  let frameSeq = 0;
  let medalSeq = 0;
  let flashSeq = 0;
  let runtimeInitialized = false;

  // 3D 場景狀態
  let sceneRootEl = null;
  let threeState = {
    loading: false,
    ready: false,
    failed: false,
    THREE: null,
    renderer: null,
    scene: null,
    camera: null,
    mermaidPivot: null,
    bones: {},
    bindPose: {},
    faceMesh: null,
    faceCanvas: null,
    faceCtx: null,
    faceTex: null,
    faceAtlasImg: null,
    faceAtlasLoaded: false,
    faceAtlasMeta: null,
    exprIndex: 0,
    exprTimer: 0,
    exprSwitchDelay: 3.6,
    happyBurst: 0,
    // 3D 自由游動 + 繞弧回正 / 挺身翻轉 + 定點停留 3~5 秒 + 點擊快速游走狀態
    swimMode: "hover",
    hoverTimer: 3.5,
    rightingStyle: "arc",
    rightingArcSign: 1,
    rightingTimer: 0,
    rightingElapsed: 0,
    pos: { x: 0, y: 0.2, z: -0.25 },
    vel: { x: 0, y: 0, z: 0 },
    dir: { x: 0, y: 1, z: 0 },
    front: { x: 0, y: 0, z: 1 },
    target: { x: 0, y: 0.2, z: -0.25 },
    speed: 0,
    turnBend: 0,
    archBend: 0,
    waypointTimer: 0,
    spinRemain: 0,
    spinCooldown: 7.5,
    dashTimer: 0,
    tailPhase: 0,
    armPhase: 0,
    _vRight: null,
    _vUp: null,
    _vFront: null,
    _matBasis: null,
    // 游動氣泡粒子池
    bubbles: [],
    bubbleSpawnAcc: 0,
    rafId: 0,
    lastFrameTime: 0,
    elapsed: 0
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

  function isReducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function ensureThemeStyle() {
    let style = document.getElementById(`${THEME_ID}-anim-style`);
    if (!style) {
      style = document.createElement("style");
      style.id = `${THEME_ID}-anim-style`;
      document.head.appendChild(style);
    }
    style.textContent = `
      html[data-theme="${THEME_ID}"] .mermaid-3d-stage {
        position: fixed;
        inset: 0;
        z-index: 0;
        pointer-events: none;
        overflow: hidden;
      }
      html[data-theme="${THEME_ID}"] .mermaid-3d-canvas {
        width: 100%;
        height: 100%;
        display: block;
      }
      html[data-theme="${THEME_ID}"] .mermaid-caustics {
        position: absolute;
        inset: -10%;
        background:
          radial-gradient(circle at 22% 18%, rgba(255, 255, 255, 0.42), transparent 38%),
          radial-gradient(circle at 78% 12%, rgba(186, 230, 253, 0.45), transparent 42%),
          radial-gradient(circle at 50% 88%, rgba(56, 189, 248, 0.22), transparent 52%);
        animation: mmCausticsFloat 9s ease-in-out infinite alternate;
      }
      html[data-theme="${THEME_ID}"] .mermaid-bubbles-layer {
        position: absolute;
        inset: 0;
        overflow: hidden;
      }
      html[data-theme="${THEME_ID}"] .mermaid-bubble {
        position: absolute;
        bottom: -24px;
        border-radius: 50%;
        border: 1.5px solid rgba(255, 255, 255, 0.78);
        background: radial-gradient(circle at 30% 30%, rgba(255, 255, 255, 0.7), rgba(186, 230, 253, 0.15));
        animation: mmBubbleRise var(--dur, 10s) linear infinite;
        animation-delay: var(--delay, 0s);
        left: var(--x, 50%);
        width: var(--sz, 14px);
        height: var(--sz, 14px);
        opacity: 0;
      }
      @keyframes mmCausticsFloat {
        0% { transform: translate3d(-1.5%, -1%, 0) scale(1); }
        100% { transform: translate3d(1.5%, 1.5%, 0) scale(1.04); }
      }
      @keyframes mmBubbleRise {
        0% { transform: translate3d(0, 0, 0) scale(0.75); opacity: 0; }
        12% { opacity: 0.72; }
        85% { opacity: 0.55; }
        100% { transform: translate3d(var(--drift, 14px), -108vh, 0) scale(1.1); opacity: 0; }
      }

      /* 進場歡迎泡泡動畫 */
      html[data-theme="${THEME_ID}"] .mermaid-welcome-stage {
        position: fixed;
        inset: 0;
        pointer-events: none;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      html[data-theme="${THEME_ID}"] .mermaid-welcome-banner {
        padding: 10px 22px;
        border-radius: 999px;
        background: linear-gradient(135deg, rgba(255, 255, 255, 0.94), rgba(224, 247, 255, 0.94));
        border: 2px solid rgba(56, 189, 248, 0.6);
        color: #0f3d57;
        font-weight: 800;
        font-size: 16px;
        box-shadow: 0 10px 26px rgba(14, 165, 233, 0.25);
        animation: mmWelcomePop 1.65s ease-out forwards;
      }
      @keyframes mmWelcomePop {
        0% { opacity: 0; transform: translateY(18px) scale(0.86); }
        18% { opacity: 1; transform: translateY(0) scale(1.03); }
        78% { opacity: 1; transform: translateY(-4px) scale(1); }
        100% { opacity: 0; transform: translateY(-18px) scale(0.95); }
      }

      /* 珍珠畫框微光動畫（僅限 history） */
      html[data-theme="${THEME_ID}"] .mm-frame-pearl-pulse {
        animation: mmPearlShimmer 3.2s ease-in-out infinite;
      }
      @keyframes mmPearlShimmer {
        0%, 100% { opacity: 0.75; }
        50% { opacity: 1; }
      }
      .achievement-export-frame .mm-frame-pearl-pulse {
        animation: none !important;
      }

      @media (prefers-reduced-motion: reduce) {
        html[data-theme="${THEME_ID}"] .mermaid-caustics,
        html[data-theme="${THEME_ID}"] .mermaid-bubble,
        html[data-theme="${THEME_ID}"] .mm-frame-pearl-pulse {
          animation: none !important;
        }
      }
    `;
  }

  // =========================================================
  // 去背表情圖集貼圖切換（image/facial/001.png，3x3 共 9 種表情）
  // =========================================================
  function analyzeFaceAtlas(img) {
    const { cols, rows, count } = FACE_ATLAS_GRID;
    const cw = img.naturalWidth / cols;
    const ch = img.naturalHeight / rows;
    const scanCanvas = document.createElement("canvas");
    scanCanvas.width = img.naturalWidth;
    scanCanvas.height = img.naturalHeight;
    const sCtx = scanCanvas.getContext("2d");
    sCtx.drawImage(img, 0, 0);

    const cells = [];
    let maxW = 1;
    let maxH = 1;
    try {
      for (let i = 0; i < count; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x0 = Math.floor(col * cw);
        const y0 = Math.floor(row * ch);
        const w = Math.floor(cw);
        const h = Math.floor(ch);
        const trim = Math.floor(Math.min(w, h) * 0.02);
        const data = sCtx.getImageData(x0, y0, w, h).data;

        let minX = w, minY = h, maxX = -1, maxY = -1;
        for (let y = trim; y < h - trim; y++) {
          for (let x = trim; x < w - trim; x++) {
            if (data[(y * w + x) * 4 + 3] > 20) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
        const hasContent = maxX >= minX && maxY >= minY;
        const sw = hasContent ? (maxX - minX + 1) : (w - trim * 2);
        const sh = hasContent ? (maxY - minY + 1) : (h - trim * 2);
        const sx = hasContent ? (x0 + minX) : (x0 + trim);
        const sy = hasContent ? (y0 + minY) : (y0 + trim);
        cells.push({ sx, sy, sw, sh });
        if (sw > maxW) maxW = sw;
        if (sh > maxH) maxH = sh;
      }
    } catch (e) {
      return null;
    }
    return { cells, maxW, maxH };
  }

  function loadFaceAtlas() {
    if (threeState.faceAtlasImg) return;
    const img = new Image();
    img.onload = () => {
      threeState.faceAtlasMeta = analyzeFaceAtlas(img);
      threeState.faceAtlasLoaded = true;
      updateFaceExpressionIndex(threeState.exprIndex);
    };
    img.onerror = () => {
      console.warn(`[${THEME_ID}] 表情圖集載入失敗：${FACE_ATLAS_URL}`);
    };
    img.src = FACE_ATLAS_URL;
    threeState.faceAtlasImg = img;
  }

  function pickRandomExprIndex(pool = null) {
    const list = Array.isArray(pool) && pool.length > 0
      ? pool
      : Array.from({ length: FACE_ATLAS_GRID.count }, (_, i) => i);
    const filtered = list.filter((i) => i !== threeState.exprIndex);
    const candidates = filtered.length > 0 ? filtered : list;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  function updateFaceExpressionIndex(index) {
    const safeIdx = ((Math.floor(Number(index) || 0) % FACE_ATLAS_GRID.count) + FACE_ATLAS_GRID.count) % FACE_ATLAS_GRID.count;
    threeState.exprIndex = safeIdx;
    if (!threeState.faceCtx || !threeState.faceTex || !threeState.faceAtlasLoaded || !threeState.faceAtlasImg) return;

    const img = threeState.faceAtlasImg;
    const cfg = FACE_MEMBRANE_CONFIG;
    const scaleFactor = cfg.scale ?? 0.92;
    const meta = threeState.faceAtlasMeta;
    const faceCtx = threeState.faceCtx;
    faceCtx.clearRect(0, 0, 512, 512);

    if (meta && meta.cells && meta.cells[safeIdx]) {
      const cell = meta.cells[safeIdx];
      // 依透明膜實際寬高比等比例繪製，保持五官 1:1 不變形並自動置中
      const sharedScale = Math.min(
        (cfg.width * scaleFactor) / meta.maxW,
        (cfg.height * scaleFactor) / meta.maxH
      );
      const dw = (cell.sw * sharedScale / cfg.width) * 512;
      const dh = (cell.sh * sharedScale / cfg.height) * 512;
      faceCtx.drawImage(img, cell.sx, cell.sy, cell.sw, cell.sh, (512 - dw) / 2, (512 - dh) / 2, dw, dh);
    } else {
      // 若環境無法讀取像素（例如受限跨域），退回均分裁切並保持原圖比例
      const cols = FACE_ATLAS_GRID.cols;
      const rows = FACE_ATLAS_GRID.rows;
      const cellW = img.naturalWidth / cols;
      const cellH = img.naturalHeight / rows;
      const col = safeIdx % cols;
      const row = Math.floor(safeIdx / cols);
      const trimX = cellW * 0.02;
      const trimY = cellH * 0.02;
      const sw = cellW - trimX * 2;
      const sh = cellH - trimY * 2;
      const sharedScale = Math.min((cfg.width * scaleFactor) / sw, (cfg.height * scaleFactor) / sh);
      const dw = (sw * sharedScale / cfg.width) * 512;
      const dh = (sh * sharedScale / cfg.height) * 512;
      faceCtx.drawImage(
        img,
        col * cellW + trimX,
        row * cellH + trimY,
        sw,
        sh,
        (512 - dw) / 2,
        (512 - dh) / 2,
        dw,
        dh
      );
    }
    threeState.faceTex.needsUpdate = true;
  }

  // 建立服貼在美人魚臉上的彎曲透明膜網格（位於 bone_5 局部空間）
  function createFaceMembraneGeometry(THREE) {
    const cfg = FACE_MEMBRANE_CONFIG;
    const segX = 16;
    const segY = 14;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY;
      const y = cfg.centerY + (v - 0.5) * cfg.height;
      for (let ix = 0; ix <= segX; ix++) {
        const u = ix / segX;
        const x = cfg.centerX + (u - 0.5) * cfg.width;
        const z =
          cfg.zBase +
          cfg.zSlopeX * x +
          cfg.zSlopeY * y +
          cfg.curveX * x * x +
          cfg.curveY * y * y +
          cfg.zOffset;
        positions.push(x, y, z);
        uvs.push(u, v);
      }
    }

    for (let iy = 0; iy < segY; iy++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = iy * (segX + 1) + ix;
        const b = a + 1;
        const c = a + (segX + 1);
        const d = c + 1;
        indices.push(a, b, d, a, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  // =========================================================
  // 3D 場景初始化與骨架游動控制
  // =========================================================
  function ensureStageContainer() {
    if (sceneRootEl && document.body.contains(sceneRootEl)) return sceneRootEl;
    sceneRootEl = document.createElement("div");
    sceneRootEl.id = `${THEME_ID}-stage`;
    sceneRootEl.className = "mermaid-3d-stage";
    sceneRootEl.setAttribute("aria-hidden", "true");

    const bubblesHTML = Array.from({ length: 12 }, (_, i) => {
      const x = ((i * 8.3 + 5) % 94).toFixed(1);
      const sz = 8 + (i % 4) * 5;
      const dur = 8 + (i % 5) * 2.2;
      const delay = -(i * 1.15);
      const drift = (i % 2 === 0 ? 1 : -1) * (10 + (i % 3) * 8);
      return `<span class="mermaid-bubble" style="--x:${x}%;--sz:${sz}px;--dur:${dur}s;--delay:${delay}s;--drift:${drift}px;"></span>`;
    }).join("");

    sceneRootEl.innerHTML = `
      <div class="mermaid-caustics"></div>
      <div class="mermaid-bubbles-layer">${bubblesHTML}</div>
      <canvas class="mermaid-3d-canvas"></canvas>
    `;
    document.body.appendChild(sceneRootEl);
    return sceneRootEl;
  }

  async function initThreeMermaid() {
    if (threeState.ready || threeState.loading || threeState.failed) return;
    threeState.loading = true;
    ensureStageContainer();
    const canvas = sceneRootEl.querySelector(".mermaid-3d-canvas");

    try {
      const [THREE, gltfMod] = await Promise.all([
        import("https://esm.sh/three@0.169.0"),
        import("https://esm.sh/three@0.169.0/examples/jsm/loaders/GLTFLoader.js")
      ]);
      const { GLTFLoader } = gltfMod;

      const renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "low-power"
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = CERAMIC_MATERIAL_CONFIG.exposure;
      renderer.shadowMap.enabled = false;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 40);
      camera.position.set(0, 0, 7.2);

      // 程序化柔和攝影棚環境貼圖（免外部檔案，讓陶瓷釉面產生滑順亮麗的弧形反光）
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const envCanvas = document.createElement("canvas");
      envCanvas.width = 512;
      envCanvas.height = 256;
      const ec = envCanvas.getContext("2d");
      const envBgGrad = ec.createLinearGradient(0, 0, 0, 256);
      envBgGrad.addColorStop(0.0, "#9ab8c8");
      envBgGrad.addColorStop(0.5, "#6c8391");
      envBgGrad.addColorStop(1.0, "#8c7d88");
      ec.fillStyle = envBgGrad;
      ec.fillRect(0, 0, 512, 256);

      const drawSoftbox = (cx, cy, rx, ry, alpha) => {
        const maxR = Math.max(rx, ry);
        const g = ec.createRadialGradient(cx, cy, maxR * 0.08, cx, cy, maxR);
        g.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
        g.addColorStop(0.55, `rgba(255, 255, 255, ${alpha * 0.55})`);
        g.addColorStop(1, "rgba(255, 255, 255, 0)");
        ec.save();
        ec.translate(cx, cy);
        ec.scale(rx / maxR, ry / maxR);
        ec.beginPath();
        ec.arc(0, 0, maxR, 0, Math.PI * 2);
        ec.fillStyle = g;
        ec.fill();
        ec.restore();
      };
      drawSoftbox(256, 36, 155, 38, 0.98);
      drawSoftbox(146, 86, 76, 52, 0.92);
      drawSoftbox(382, 92, 64, 46, 0.78);
      drawSoftbox(256, 198, 140, 34, 0.42);

      const envTex = new THREE.CanvasTexture(envCanvas);
      envTex.mapping = THREE.EquirectangularReflectionMapping;
      envTex.colorSpace = THREE.SRGBColorSpace;
      const envRT = pmrem.fromEquirectangular(envTex);
      scene.environment = envRT.texture;
      envTex.dispose();
      pmrem.dispose();

      // 明亮柔和三點打光（讓陶瓷公仔暗面粉嫩通透、亮面溫潤有立體感）
      const hemiLight = new THREE.HemisphereLight(0xf5fcff, 0xffeef6, CERAMIC_MATERIAL_CONFIG.hemiIntensity);
      scene.add(hemiLight);
      const keyLight = new THREE.DirectionalLight(0xffffff, CERAMIC_MATERIAL_CONFIG.keyIntensity);
      keyLight.position.set(2.4, 3.8, 5.2);
      scene.add(keyLight);
      const fillLight = new THREE.DirectionalLight(0xe0f7ff, CERAMIC_MATERIAL_CONFIG.fillIntensity);
      fillLight.position.set(-3.2, 1.0, 3.6);
      scene.add(fillLight);
      const rimLight = new THREE.DirectionalLight(0xffffff, CERAMIC_MATERIAL_CONFIG.rimIntensity);
      rimLight.position.set(0.0, 2.2, -4.2);
      scene.add(rimLight);

      // 外層 Pivot 用來控制整隻美人魚在畫面中自由游動
      const mermaidPivot = new THREE.Group();
      scene.add(mermaidPivot);

      const loader = new GLTFLoader();
      const gltf = await new Promise((resolve, reject) => {
        loader.load(MODEL_URL, resolve, undefined, reject);
      });

      const model = gltf.scene;
      const outlineTargets = [];
      // 轉換為陶瓷光澤 3D 材質（MeshPhysicalMaterial + Clearcoat 釉面）
      model.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = false;
          obj.receiveShadow = false;
          obj.frustumCulled = false;
          const oldMats = Array.isArray(obj.material) ? obj.material : [obj.material];
          const newMats = oldMats.map((m) => {
            const map = m && m.map ? m.map : null;
            if (map) {
              map.colorSpace = THREE.SRGBColorSpace;
              map.needsUpdate = true;
            }
            return new THREE.MeshPhysicalMaterial({
              map,
              color: 0xffffff,
              roughness: CERAMIC_MATERIAL_CONFIG.roughness,
              metalness: 0.0,
              clearcoat: CERAMIC_MATERIAL_CONFIG.clearcoat,
              clearcoatRoughness: CERAMIC_MATERIAL_CONFIG.clearcoatRoughness,
              ior: CERAMIC_MATERIAL_CONFIG.ior,
              reflectivity: CERAMIC_MATERIAL_CONFIG.reflectivity,
              envMapIntensity: CERAMIC_MATERIAL_CONFIG.envMapIntensity,
              side: THREE.DoubleSide,
              vertexColors: false
            });
          });
          obj.material = Array.isArray(obj.material) ? newMats : newMats[0];
          if (OUTLINE_CONFIG.enabled && obj.geometry) {
            outlineTargets.push(obj);
          }
        }
        if (obj.isBone) {
          threeState.bones[obj.name] = obj;
          threeState.bindPose[obj.name] = {
            x: obj.rotation.x,
            y: obj.rotation.y,
            z: obj.rotation.z
          };
        }
      });

      // 為美人魚加上卡通邊框線（Inverted Hull 背面法線外擴，完整支援骨架蒙皮）
      if (OUTLINE_CONFIG.enabled && outlineTargets.length > 0) {
        const outlineMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(OUTLINE_CONFIG.color),
          side: THREE.BackSide,
          depthWrite: true,
          toneMapped: false
        });
        outlineMat.onBeforeCompile = (shader) => {
          shader.uniforms.uOutlineThickness = { value: OUTLINE_CONFIG.thickness };
          shader.vertexShader =
            `uniform float uOutlineThickness;\n` +
            shader.vertexShader.replace(
              "#include <skinning_vertex>",
              `#include <skinning_vertex>
              #ifdef USE_SKINNING
                float mmNLen = length( objectNormal );
                if ( mmNLen > 0.0001 ) {
                  transformed += ( objectNormal / mmNLen ) * uOutlineThickness;
                }
              #else
                float mmNLen = length( normal );
                if ( mmNLen > 0.0001 ) {
                  transformed += ( normal / mmNLen ) * uOutlineThickness;
                }
              #endif`
            );
        };

        outlineTargets.forEach((srcMesh) => {
          let outlineMesh;
          if (srcMesh.isSkinnedMesh && srcMesh.skeleton) {
            outlineMesh = new THREE.SkinnedMesh(srcMesh.geometry, outlineMat);
            outlineMesh.bind(srcMesh.skeleton, srcMesh.bindMatrix);
          } else {
            outlineMesh = new THREE.Mesh(srcMesh.geometry, outlineMat);
          }
          outlineMesh.name = `${srcMesh.name || "mesh"}_outline`;
          outlineMesh.position.copy(srcMesh.position);
          outlineMesh.quaternion.copy(srcMesh.quaternion);
          outlineMesh.scale.copy(srcMesh.scale);
          outlineMesh.frustumCulled = false;
          outlineMesh.castShadow = false;
          outlineMesh.receiveShadow = false;
          outlineMesh.renderOrder = -1;
          if (srcMesh.parent) {
            srcMesh.parent.add(outlineMesh);
          }
        });
      }

      // 將模型重心置中於 Pivot（依縮放比例對齊腰胸中心，避免用頭當軸心甩動）
      model.position.set(0, -0.95 * SWIM_CONFIG.modelScale, 0);
      model.scale.setScalar(SWIM_CONFIG.modelScale);
      mermaidPivot.add(model);

      // 建立服貼臉部的透明表情膜並掛載到 bone_5（頭部骨骼）
      const faceCanvas = document.createElement("canvas");
      faceCanvas.width = 512;
      faceCanvas.height = 512;
      const faceCtx = faceCanvas.getContext("2d");
      const faceTex = new THREE.CanvasTexture(faceCanvas);
      faceTex.colorSpace = THREE.SRGBColorSpace;
      faceTex.needsUpdate = true;

      const faceGeo = createFaceMembraneGeometry(THREE);
      const faceMat = new THREE.MeshBasicMaterial({
        map: faceTex,
        transparent: true,
        alphaTest: 0.01,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        toneMapped: false
      });
      const faceMesh = new THREE.Mesh(faceGeo, faceMat);
      faceMesh.name = "mermaid_face_svg_membrane";
      faceMesh.renderOrder = 2;

      const headBone = threeState.bones["bone_5"] || threeState.bones["bone_4"] || model;
      headBone.add(faceMesh);

      initBubblePool(THREE, scene);

      threeState.THREE = THREE;
      threeState.renderer = renderer;
      threeState.scene = scene;
      threeState.camera = camera;
      threeState.mermaidPivot = mermaidPivot;
      threeState.faceMesh = faceMesh;
      threeState.faceCanvas = faceCanvas;
      threeState.faceCtx = faceCtx;
      threeState.faceTex = faceTex;
      threeState._vRight = new THREE.Vector3();
      threeState._vUp = new THREE.Vector3();
      threeState._vFront = new THREE.Vector3();
      threeState._matBasis = new THREE.Matrix4();
      threeState.ready = true;
      threeState.loading = false;

      loadFaceAtlas();
      updateFaceExpressionIndex(0);
      threeState.swimMode = "hover";
      threeState.hoverTimer =
        SWIM_CONFIG.hoverMinSec + Math.random() * (SWIM_CONFIG.hoverMaxSec - SWIM_CONFIG.hoverMinSec);
      threeState.speed = 0;
      threeState.dir = { x: 0, y: 1, z: 0 };
      threeState.front = { x: 0, y: 0, z: 1 };
      handleResize();
      window.addEventListener("resize", handleResize);
      window.addEventListener("pointerdown", handlePointerDown, { passive: true });
      startAnimLoop();
    } catch (err) {
      console.warn(`[${THEME_ID}] 3D 美人魚載入失敗（請確認 ${MODEL_URL} 是否已放置）：`, err);
      threeState.loading = false;
      threeState.failed = true;
    }
  }

  function handleResize() {
    if (!threeState.ready || !threeState.renderer || !threeState.camera) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    threeState.camera.aspect = w / h;
    threeState.camera.updateProjectionMatrix();
    threeState.renderer.setSize(w, h, false);
  }

  function setBoneRot(name, dx, dy, dz) {
    const b = threeState.bones[name];
    const base = threeState.bindPose[name];
    if (!b || !base) return;
    b.rotation.set(base.x + dx, base.y + dy, base.z + dz);
  }

  function vec3Len(v) {
    return Math.hypot(v.x, v.y, v.z);
  }

  function vec3Dot(a, b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
  }

  function vec3Cross(a, b) {
    return {
      x: a.y * b.z - a.z * b.y,
      y: a.z * b.x - a.x * b.z,
      z: a.x * b.y - a.y * b.x
    };
  }

  function vec3Norm(v, fallback = { x: 0, y: 1, z: 0 }) {
    const n = vec3Len(v);
    if (n < 1e-6) return { x: fallback.x, y: fallback.y, z: fallback.z };
    return { x: v.x / n, y: v.y / n, z: v.z / n };
  }

  function rotateVecAxis(v, axis, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const k = vec3Cross(axis, v);
    const d = vec3Dot(axis, v) * (1 - c);
    return {
      x: v.x * c + k.x * s + axis.x * d,
      y: v.y * c + k.y * s + axis.y * d,
      z: v.z * c + k.z * s + axis.z * d
    };
  }

  function rotateDirToward(cur, target, maxAngle) {
    const a = vec3Norm(cur);
    const b = vec3Norm(target);
    const dot = Math.max(-1, Math.min(1, vec3Dot(a, b)));
    const angle = Math.acos(dot);
    if (angle < 1e-5) {
      return { dir: b, step: 0, axis: { x: 0, y: 0, z: 1 } };
    }
    let axis = vec3Cross(a, b);
    if (vec3Len(axis) < 1e-5) {
      axis = vec3Cross(a, { x: 0, y: 0, z: 1 });
      if (vec3Len(axis) < 1e-5) axis = { x: 1, y: 0, z: 0 };
    }
    axis = vec3Norm(axis, { x: 0, y: 0, z: 1 });
    const step = Math.min(angle, maxAngle);
    return { dir: vec3Norm(rotateVecAxis(a, axis, step)), step, axis };
  }

  function alignFrontToDesired(front, dir, desiredFront, maxRoll, prefSign = 1) {
    // 先維持與 dir 垂直（平行移動框架，避免萬向節死鎖與突兀翻轉）
    const dDot = vec3Dot(front, dir);
    let f = {
      x: front.x - dir.x * dDot,
      y: front.y - dir.y * dDot,
      z: front.z - dir.z * dDot
    };
    if (vec3Len(f) < 1e-4) {
      f = vec3Cross({ x: 1, y: 0, z: 0 }, dir);
      if (vec3Len(f) < 1e-4) f = vec3Cross({ x: 0, y: 1, z: 0 }, dir);
    }
    f = vec3Norm(f, { x: 0, y: 0, z: 1 });

    const tDot = vec3Dot(desiredFront, dir);
    const tfRaw = {
      x: desiredFront.x - dir.x * tDot,
      y: desiredFront.y - dir.y * tDot,
      z: desiredFront.z - dir.z * tDot
    };
    if (vec3Len(tfRaw) < 0.08) return f;

    const tf = vec3Norm(tfRaw, { x: 0, y: 0, z: 1 });
    const sinA = vec3Dot(dir, vec3Cross(f, tf));
    const cosA = Math.max(-1, Math.min(1, vec3Dot(f, tf)));
    let err = Math.atan2(sinA, cosA);
    if (cosA < -0.98 && Math.abs(sinA) < 0.05) {
      err = prefSign * Math.PI;
    }
    const step = Math.max(-maxRoll, Math.min(maxRoll, err));
    return vec3Norm(rotateVecAxis(f, dir, step), { x: 0, y: 0, z: 1 });
  }

  function getSwimBounds(zPos = 0) {
    const aspect = Math.min(1.45, Math.max(0.52, window.innerWidth / window.innerHeight));
    // 越靠近鏡頭時微微收窄 XY 範圍，避免游近時超出畫面
    const depthScale = Math.max(0.72, Math.min(1.16, (7.2 - zPos) / 7.2));
    return {
      rx: SWIM_CONFIG.rangeX * aspect * depthScale,
      ry: SWIM_CONFIG.rangeY * depthScale
    };
  }

  function pickNewWaypoint(initial = false) {
    const cur = threeState.pos;
    // 立體 Z 軸目標：偶爾刻意往鏡頭方向游近，或往深處游開
    let nz;
    if (!initial && cur.z < 0.25 && Math.random() < 0.42) {
      nz = 0.55 + Math.random() * (SWIM_CONFIG.maxZ - 0.55);
    } else if (!initial && cur.z > 0.35 && Math.random() < 0.65) {
      nz = SWIM_CONFIG.minZ + Math.random() * 0.95;
    } else {
      nz = SWIM_CONFIG.minZ + Math.random() * (SWIM_CONFIG.maxZ - SWIM_CONFIG.minZ);
    }

    const { rx, ry } = getSwimBounds(nz);
    let nx = (Math.random() * 2 - 1) * rx * 0.92;
    let ny = (Math.random() * 2 - 1) * ry * 0.88;
    if (!initial && Math.hypot(nx - cur.x, ny - cur.y, nz - cur.z) < 1.35) {
      nx = cur.x > 0 ? -rx * (0.45 + Math.random() * 0.4) : rx * (0.45 + Math.random() * 0.4);
      ny = cur.y > 0 ? -ry * (0.4 + Math.random() * 0.42) : ry * (0.4 + Math.random() * 0.42);
    }

    threeState.target.x = nx;
    threeState.target.y = ny;
    threeState.target.z = nz;
    threeState.waypointTimer = 4.2 + Math.random() * 2.8;
  }

  function initBubblePool(THREE, scene) {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(22, 20, 4, 32, 32, 28);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
    grad.addColorStop(0.35, "rgba(224, 247, 255, 0.55)");
    grad.addColorStop(0.82, "rgba(125, 211, 252, 0.25)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0.9)");
    g.beginPath();
    g.arc(32, 32, 26, 0, Math.PI * 2);
    g.fillStyle = grad;
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = "rgba(255, 255, 255, 0.92)";
    g.stroke();
    g.beginPath();
    g.arc(21, 20, 6, 0, Math.PI * 2);
    g.fillStyle = "rgba(255, 255, 255, 0.96)";
    g.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    threeState.bubbles = [];

    for (let i = 0; i < 42; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      scene.add(sprite);
      threeState.bubbles.push({
        sprite,
        active: false,
        age: 0,
        life: 1.4,
        vx: 0,
        vy: 0.7,
        baseScale: 0.1,
        wobblePhase: Math.random() * Math.PI * 2
      });
    }
  }

  function spawnBubble(origin, extraBoost = 1) {
    const slot = threeState.bubbles.find((b) => !b.active);
    if (!slot) return;
    slot.active = true;
    slot.age = 0;
    slot.life = 1.0 + Math.random() * 1.1;
    slot.baseScale = (0.07 + Math.random() * 0.11) * (0.85 + Math.min(0.45, extraBoost * 0.15));
    slot.vx = (Math.random() - 0.5) * 0.45 * extraBoost;
    slot.vy = 0.65 + Math.random() * 0.75;
    slot.wobblePhase = Math.random() * Math.PI * 2;
    slot.sprite.position.set(
      origin.x + (Math.random() - 0.5) * 0.42,
      origin.y + (Math.random() - 0.5) * 0.42,
      origin.z + (Math.random() - 0.5) * 0.25
    );
    slot.sprite.scale.setScalar(slot.baseScale * 0.5);
    slot.sprite.material.opacity = 0.85;
    slot.sprite.visible = true;
  }

  function updateBubbles(dt, speed) {
    // 游得越快，冒出的氣泡越多
    const spawnRate = 1.8 + speed * 4.8;
    threeState.bubbleSpawnAcc += dt * spawnRate;
    while (threeState.bubbleSpawnAcc >= 1) {
      threeState.bubbleSpawnAcc -= 1;
      spawnBubble(threeState.pos, 0.7 + speed * 0.35);
    }

    for (let i = 0; i < threeState.bubbles.length; i++) {
      const b = threeState.bubbles[i];
      if (!b.active) continue;
      b.age += dt;
      if (b.age >= b.life) {
        b.active = false;
        b.sprite.visible = false;
        continue;
      }
      const p = b.age / b.life;
      b.sprite.position.x += (b.vx + Math.sin(b.wobblePhase + b.age * 5.2) * 0.22) * dt;
      b.sprite.position.y += b.vy * dt;
      const sc = b.baseScale * (0.55 + p * 0.85);
      b.sprite.scale.setScalar(sc);
      b.sprite.material.opacity = p < 0.15 ? (p / 0.15) * 0.88 : (1 - p) * 0.88;
    }
  }

  function startHoverPause() {
    threeState.swimMode = "hover";
    threeState.hoverTimer =
      SWIM_CONFIG.hoverMinSec + Math.random() * (SWIM_CONFIG.hoverMaxSec - SWIM_CONFIG.hoverMinSec);
  }

  function startRightingOrHover() {
    const d = threeState.dir;
    // 若已經大致朝上且沒有大幅前後俯仰，直接優雅減速停留
    if (d.y > 0.90 && Math.abs(d.z) < 0.36) {
      startHoverPause();
      return;
    }

    // 否則進入「繞弧回正」或「挺身翻轉」階段，保持前進弧線、不原地硬翻
    threeState.swimMode = "righting";
    threeState.rightingTimer = 3.6;
    threeState.rightingElapsed = 0;
    threeState.rightingArcSign = threeState.pos.x >= 0 ? -1 : 1;

    const canFlip = d.y < 0.05 && threeState.pos.z < SWIM_CONFIG.maxZ - 0.35;
    threeState.rightingStyle = canFlip && Math.random() < 0.5 ? "flip" : "arc";
  }

  function handlePointerDown(e) {
    if (!isThemeActive() || !threeState.ready || !threeState.mermaidPivot || !threeState.camera) return;
    if (document.body.classList.contains("midnight-lock")) return;

    const proj = threeState.mermaidPivot.position.clone().project(threeState.camera);
    const sx = (proj.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-proj.y * 0.5 + 0.5) * window.innerHeight;
    const dist = Math.hypot(e.clientX - sx, e.clientY - sy);
    if (dist > 78) return;

    // 點擊到美人魚：立刻中斷停留或回正，往另一側與立體深度快速游走
    const nextZ = threeState.pos.z > 0.3 ? -0.55 - Math.random() * 0.55 : 0.25 + Math.random() * 0.7;
    const { rx, ry } = getSwimBounds(nextZ);
    const dirX = threeState.pos.x <= 0 ? 1 : -1;

    threeState.swimMode = "swim";
    threeState.hoverTimer = 0;
    threeState.dashTimer = 1.45;
    threeState.target.x = dirX * rx * (0.70 + Math.random() * 0.18);
    threeState.target.y = Math.max(-ry * 0.72, Math.min(ry * 0.72, threeState.pos.y + (Math.random() - 0.5) * 0.8));
    threeState.target.z = nextZ;
    threeState.waypointTimer = 2.6;

    // 換上開心或驚訝表情 + 噴出一串氣泡
    triggerHappyMermaid("dash", 2.2);
    for (let i = 0; i < 9; i++) {
      spawnBubble(threeState.pos, 2.0);
    }
  }

  function updateMermaidAnimation(dt) {
    const t = threeState.elapsed;
    const burst = threeState.happyBurst;
    if (threeState.happyBurst > 0) {
      threeState.happyBurst = Math.max(0, threeState.happyBurst - dt);
    }

    // 1. 表情圖集隨機切換（每 3~5 秒隨機換一個表情）
    threeState.exprTimer += dt;
    if (burst <= 0 && threeState.exprTimer >= threeState.exprSwitchDelay) {
      threeState.exprTimer = 0;
      threeState.exprSwitchDelay = 3.0 + Math.random() * 2.0;
      updateFaceExpressionIndex(pickRandomExprIndex());
    }

    // 2. 3D 自由巡游 -> 繞弧回正 / 挺身翻轉 -> 定點停留 3~5 秒
    const pos = threeState.pos;
    const vel = threeState.vel;
    const tgt = threeState.target;
    let dir = threeState.dir;
    let front = threeState.front;
    const { rx, ry } = getSwimBounds(pos.z);

    if (threeState.dashTimer > 0) {
      threeState.dashTimer = Math.max(0, threeState.dashTimer - dt);
    }

    let bobY = 0;
    let targetTurnBend = 0;
    let targetArchBend = 0;

    if (threeState.swimMode === "hover" && threeState.dashTimer <= 0) {
      threeState.hoverTimer -= dt;
      threeState.speed += (0 - threeState.speed) * Math.min(1, dt * 3.6);
      vel.x *= Math.max(0, 1 - dt * 4.5);
      vel.y *= Math.max(0, 1 - dt * 4.5);
      vel.z *= Math.max(0, 1 - dt * 4.5);

      pos.x = Math.max(-rx, Math.min(rx, pos.x + vel.x * dt));
      pos.y = Math.max(-ry, Math.min(ry, pos.y + vel.y * dt));
      pos.z = Math.max(SWIM_CONFIG.minZ, Math.min(SWIM_CONFIG.maxZ, pos.z + vel.z * dt));
      bobY = Math.sin(t * 2.1) * 0.045;

      // 停留時緩慢維持直立，並輕輕左右望向鏡頭
      const res = rotateDirToward(dir, { x: 0, y: 1, z: 0 }, 1.4 * dt);
      dir = res.dir;
      if (res.step > 1e-5) front = vec3Norm(rotateVecAxis(front, res.axis, res.step), { x: 0, y: 0, z: 1 });
      const idleFront = vec3Norm({ x: Math.sin(t * 0.85) * 0.18, y: 0, z: 1 }, { x: 0, y: 0, z: 1 });
      front = alignFrontToDesired(front, dir, idleFront, 2.0 * dt, 1);

      if (threeState.hoverTimer <= 0) {
        pickNewWaypoint(false);
        threeState.swimMode = "swim";
      }
    } else if (threeState.swimMode === "righting" && threeState.dashTimer <= 0) {
      threeState.rightingTimer -= dt;
      threeState.rightingElapsed += dt;

      let desiredDir;
      let turnRate;
      if (threeState.rightingStyle === "flip") {
        // 挺身翻轉：先往鏡頭前上方挺身拉起，再優雅收成直立
        if (dir.y < 0.25 && threeState.rightingElapsed < 1.15) {
          desiredDir = vec3Norm({ x: threeState.rightingArcSign * 0.12, y: 0.22, z: 1.0 });
        } else {
          desiredDir = { x: 0, y: 1, z: 0 };
        }
        turnRate = SWIM_CONFIG.flipTurnRate;
      } else {
        // 繞弧回正：朝畫面內側拉出圓滑 J 形／U 形弧線，一路游回正上方
        if (dir.y < 0.22) {
          desiredDir = vec3Norm({ x: threeState.rightingArcSign * 0.96, y: 0.36, z: 0.14 });
        } else {
          desiredDir = { x: 0, y: 1, z: 0 };
        }
        turnRate = SWIM_CONFIG.rightingTurnRate;
      }

      const res = rotateDirToward(dir, desiredDir, turnRate * dt);
      dir = res.dir;
      if (res.step > 1e-5) {
        front = vec3Norm(rotateVecAxis(front, res.axis, res.step), { x: 0, y: 0, z: 1 });
        const rightAxis = vec3Norm(vec3Cross(dir, front), { x: 1, y: 0, z: 0 });
        const normStep = res.step / Math.max(1e-4, turnRate * dt);
        targetTurnBend = Math.max(-1, Math.min(1, vec3Dot(res.axis, front) * normStep));
        targetArchBend = Math.max(-1, Math.min(1, vec3Dot(res.axis, rightAxis) * normStep));
      }

      // 身體順著翻轉慢慢轉回面向鏡頭（+Z）
      const rollRate = threeState.rightingStyle === "flip"
        ? (dir.y > 0.1 ? 2.6 : 1.0)
        : 2.0;
      front = alignFrontToDesired(front, dir, { x: 0, y: 0, z: 1 }, rollRate * dt, threeState.rightingArcSign);

      // 邊繞弧邊緩慢減速，不會原地急停
      const upFactor = Math.max(0, dir.y);
      const targetSpd = 0.64 * (1 - 0.72 * upFactor * upFactor);
      threeState.speed += (targetSpd - threeState.speed) * Math.min(1, dt * 3.0);

      vel.x = dir.x * threeState.speed;
      vel.y = dir.y * threeState.speed;
      vel.z = dir.z * threeState.speed;
      pos.x = Math.max(-rx * 1.05, Math.min(rx * 1.05, pos.x + vel.x * dt));
      pos.y = Math.max(-ry * 1.05, Math.min(ry * 1.05, pos.y + vel.y * dt));
      pos.z = Math.max(SWIM_CONFIG.minZ, Math.min(SWIM_CONFIG.maxZ, pos.z + vel.z * dt));

      if ((dir.y > 0.965 && front.z > 0.90) || threeState.rightingTimer <= 0) {
        startHoverPause();
      }
    } else {
      threeState.waypointTimer -= dt;
      const dx = tgt.x - pos.x;
      const dy = tgt.y - pos.y;
      const dz = tgt.z - pos.z;
      const distToTarget = Math.hypot(dx, dy, dz);

      if (threeState.dashTimer <= 0 && (distToTarget < 0.44 || threeState.waypointTimer <= 0)) {
        startRightingOrHover();
      } else {
        const desiredSpeed = threeState.dashTimer > 0
          ? SWIM_CONFIG.cruiseSpeed + (SWIM_CONFIG.dashSpeed - SWIM_CONFIG.cruiseSpeed) * (threeState.dashTimer / 1.45)
          : SWIM_CONFIG.cruiseSpeed;
        threeState.speed += (desiredSpeed - threeState.speed) * Math.min(1, dt * 3.2);

        const desiredDir = vec3Norm({ x: dx, y: dy, z: dz }, dir);
        const turnRate = threeState.dashTimer > 0 ? SWIM_CONFIG.dashTurnRate : SWIM_CONFIG.maxTurnRate;
        const res = rotateDirToward(dir, desiredDir, turnRate * dt);
        dir = res.dir;
        if (res.step > 1e-5) {
          front = vec3Norm(rotateVecAxis(front, res.axis, res.step), { x: 0, y: 0, z: 1 });
          const rightAxis = vec3Norm(vec3Cross(dir, front), { x: 1, y: 0, z: 0 });
          const normStep = res.step / Math.max(1e-4, turnRate * dt);
          targetTurnBend = Math.max(-1, Math.min(1, vec3Dot(res.axis, front) * normStep));
          targetArchBend = Math.max(-1, Math.min(1, vec3Dot(res.axis, rightAxis) * normStep));
        }

        // 偶爾在順暢巡游時繞脊柱做一圈 3D 優雅轉身
        threeState.spinCooldown -= dt;
        if (threeState.spinCooldown <= 0 && threeState.dashTimer <= 0 && Math.abs(threeState.spinRemain) < 0.05) {
          threeState.spinCooldown = 8.5 + Math.random() * 5.0;
          threeState.spinRemain = (Math.random() < 0.5 ? 1 : -1) * Math.PI * 2;
        }
        if (Math.abs(threeState.spinRemain) > 0.02) {
          const spinStep = Math.sign(threeState.spinRemain) * Math.min(Math.abs(threeState.spinRemain), 2.4 * dt);
          threeState.spinRemain -= spinStep;
          front = vec3Norm(rotateVecAxis(front, dir, spinStep), { x: 0, y: 0, z: 1 });
        } else {
          // 游動時臉部溫和傾向鏡頭（往鏡頭游時自然呈微微俯游姿態）
          const desiredFront = vec3Norm({ x: dir.x * 0.25, y: 0.12, z: 1.0 }, { x: 0, y: 0, z: 1 });
          front = alignFrontToDesired(front, dir, desiredFront, 1.8 * dt, 1);
        }

        vel.x = dir.x * threeState.speed;
        vel.y = dir.y * threeState.speed;
        vel.z = dir.z * threeState.speed;
        pos.x = Math.max(-rx * 1.04, Math.min(rx * 1.04, pos.x + vel.x * dt));
        pos.y = Math.max(-ry * 1.04, Math.min(ry * 1.04, pos.y + vel.y * dt));
        pos.z = Math.max(SWIM_CONFIG.minZ, Math.min(SWIM_CONFIG.maxZ, pos.z + vel.z * dt));
      }
    }

    threeState.dir = dir;
    threeState.front = front;
    threeState.turnBend += (targetTurnBend - threeState.turnBend) * Math.min(1, dt * 4.5);
    threeState.archBend += (targetArchBend - threeState.archBend) * Math.min(1, dt * 4.5);

    const speed = threeState.speed;
    const isHovering = threeState.swimMode === "hover" && threeState.dashTimer <= 0;

    // 透過 3D 正交基底建立四元數：完全無萬向節死鎖，支援任意方向與 3D 挺身翻轉
    const pivot = threeState.mermaidPivot;
    pivot.position.set(pos.x, pos.y + bobY, pos.z);
    threeState._vUp.set(dir.x, dir.y, dir.z).normalize();
    threeState._vFront.set(front.x, front.y, front.z).normalize();
    threeState._vRight.crossVectors(threeState._vUp, threeState._vFront).normalize();
    threeState._vFront.crossVectors(threeState._vRight, threeState._vUp).normalize();
    threeState._matBasis.makeBasis(threeState._vRight, threeState._vUp, threeState._vFront);
    pivot.quaternion.setFromRotationMatrix(threeState._matBasis);

    // 3. 骨架動畫：停留時輕柔漂浮擺尾，游動與翻轉時尾巴推進並順著 3D 弧度彎曲挺身
    const speedFactor = isHovering
      ? 0.42
      : Math.max(0.75, Math.min(2.6, speed / SWIM_CONFIG.cruiseSpeed));
    threeState.tailPhase += dt * SWIM_CONFIG.tailFreq * speedFactor;
    threeState.armPhase += dt * (2.2 * speedFactor);

    const w = threeState.tailPhase;
    const ap = threeState.armPhase;
    const bend = threeState.turnBend;
    const arch = threeState.archBend;

    // 上半身前後擺幅小，隨 3D 轉彎／挺身翻轉微微順勢彎曲
    setBoneRot("bone_0", Math.sin(w) * 0.025 + arch * 0.09, 0, bend * 0.08);
    setBoneRot("bone_1", Math.sin(w - 0.35) * 0.018 + arch * 0.07, 0, bend * 0.06);
    setBoneRot("bone_2", Math.sin(w - 0.65) * 0.014 + arch * 0.06, 0, bend * 0.05);
    setBoneRot("bone_3", -Math.sin(w - 0.9) * 0.012 + arch * 0.05, 0, bend * 0.04);

    // 頭抬高一點（-X 仰角），往鏡頭方向游時也自然抬頭看鏡頭
    const camLookPitch = dir.z > 0.25 ? -dir.z * 0.18 : 0;
    setBoneRot("bone_4", -0.16 + camLookPitch + Math.sin(t * 1.0) * 0.02, Math.sin(t * 0.65) * 0.05, bend * 0.06);
    setBoneRot("bone_5", -0.14 + camLookPitch + Math.sin(t * 1.2) * 0.02, Math.sin(t * 0.75) * 0.05, bend * 0.05);

    // 魚尾波浪推進（結合側彎與挺身弧度）
    const tailAmp = isHovering ? 0.55 : (0.85 + Math.min(0.45, (speedFactor - 1) * 0.25));
    setBoneRot("tail_0", Math.sin(w - 0.45) * 0.20 * tailAmp - arch * 0.14, 0, -bend * 0.14 + Math.sin(w * 0.5 - 0.4) * 0.05);
    setBoneRot("tail_1", Math.sin(w - 0.95) * 0.30 * tailAmp - arch * 0.18, 0, -bend * 0.18 + Math.sin(w * 0.5 - 0.8) * 0.07);
    setBoneRot("tail_2", Math.sin(w - 1.50) * 0.38 * tailAmp - arch * 0.20, 0, -bend * 0.20 + Math.sin(w * 0.5 - 1.2) * 0.09);
    setBoneRot("tail_3", Math.sin(w - 2.05) * 0.44 * tailAmp - arch * 0.22, 0, -bend * 0.22 + Math.sin(w * 0.5 - 1.6) * 0.10);
    setBoneRot("tail_fin_L", Math.sin(w - 2.55) * 0.38 * tailAmp - arch * 0.14, 0.10, -bend * 0.16 + Math.sin(w - 2.55) * 0.10);
    setBoneRot("tail_fin_R", Math.sin(w - 2.55) * 0.38 * tailAmp - arch * 0.14, -0.10, -bend * 0.16 - Math.sin(w - 2.55) * 0.10);

    // 雙手往前、往外斜舉不穿插身體；游泳時往前往上伸展再往外划水
    const swimWeight = isHovering ? 0 : 1;
    const reach = Math.sin(ap);      // +1 往前往上伸展、-1 往外划開
    const liftArc = Math.cos(ap);
    const armFwd = (0.36 + swimWeight * 0.14) + reach * (isHovering ? 0.08 : 0.26);
    const armLift = (0.52 + swimWeight * 0.16) + reach * (isHovering ? 0.09 : 0.24) + liftArc * (isHovering ? 0.04 : 0.10);
    const armPitch = -0.14 - swimWeight * 0.08 - reach * (isHovering ? 0.04 : 0.12);

    // 左臂（+X 側：-Y 往前伸、+Z 往外上方舉起）
    setBoneRot("bone_6", armPitch, -armFwd, armLift);
    setBoneRot("bone_7", -0.05, -0.12 - reach * (isHovering ? 0.03 : 0.10), 0.16 + liftArc * (isHovering ? 0.03 : 0.08));
    setBoneRot("bone_8", -0.04, -0.10 - liftArc * (isHovering ? 0.03 : 0.10), 0.08);

    // 右臂（-X 側：+Y 往前伸、-Z 往外上方舉起）
    setBoneRot("bone_13", armPitch, armFwd, -armLift);
    setBoneRot("bone_14", -0.05, 0.12 + reach * (isHovering ? 0.03 : 0.10), -0.16 - liftArc * (isHovering ? 0.03 : 0.08));
    setBoneRot("bone_15", -0.04, 0.10 + liftArc * (isHovering ? 0.03 : 0.10), -0.08);

    // 4. 更新游動氣泡（停留時稀疏，游得越快越多）
    updateBubbles(dt, isHovering ? 0.05 : speed);
  }

  function triggerHappyMermaid(mood = "sparkle", duration = 2.6) {
    threeState.happyBurst = duration;
    threeState.exprTimer = 0;
    const pool = mood === "dash" ? [3, 7, 8, 0] : HAPPY_EXPR_INDICES;
    updateFaceExpressionIndex(pickRandomExprIndex(pool));
  }

  function stopAnimLoop() {
    if (threeState.rafId) {
      cancelAnimationFrame(threeState.rafId);
      threeState.rafId = 0;
    }
  }

  function startAnimLoop() {
    if (!threeState.ready || !isThemeActive()) return;
    if (threeState.rafId) return;

    const frameInterval = 1000 / SWIM_CONFIG.fps;
    threeState.lastFrameTime = performance.now();

    const tick = (now) => {
      if (!isThemeActive()) {
        stopAnimLoop();
        return;
      }
      threeState.rafId = requestAnimationFrame(tick);

      if (document.hidden || document.body.classList.contains("midnight-lock")) return;
      const deltaMs = now - threeState.lastFrameTime;
      if (deltaMs < frameInterval) return;

      threeState.lastFrameTime = now - (deltaMs % frameInterval);
      const dt = Math.min(0.08, deltaMs / 1000);

      if (!isReducedMotion()) {
        threeState.elapsed += dt;
        updateMermaidAnimation(dt);
      } else if (threeState.elapsed === 0) {
        threeState.elapsed = 0.5;
        updateMermaidAnimation(0.016);
      }

      threeState.renderer.render(threeState.scene, threeState.camera);
    };
    threeState.rafId = requestAnimationFrame(tick);
  }

  function syncThemeVisibility() {
    const active = isThemeActive();
    if (active) {
      ensureStageContainer();
      sceneRootEl.style.display = "block";
      if (!threeState.ready && !threeState.loading && !threeState.failed) {
        initThreeMermaid();
      } else if (threeState.ready) {
        startAnimLoop();
      }
    } else {
      stopAnimLoop();
      if (sceneRootEl) sceneRootEl.style.display = "none";
    }
  }

  // =========================================================
  // 寶貝集章外掛必備繪圖與視覺 Hook
  // =========================================================
  function getFrameHTML(context = "history") {
    ensureThemeStyle();
    const seq = ++frameSeq;
    const pulseCls = context === "history" ? "mm-frame-pearl-pulse" : "";
    const gRail = `mmRailGrad_${seq}`;
    const gPearl = `mmPearlGrad_${seq}`;
    const gShell = `mmShellGrad_${seq}`;

    const cornerSVG = (cls, rot) => `
      <svg class="wood-corner ${cls}" viewBox="0 0 44 44" overflow="visible">
        <defs>
          <radialGradient id="${gPearl}_${cls}" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="65%" stop-color="#e0f2fe"/>
            <stop offset="100%" stop-color="#7dd3fc"/>
          </radialGradient>
          <linearGradient id="${gShell}_${cls}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fda4af"/>
            <stop offset="100%" stop-color="#fb7185"/>
          </linearGradient>
        </defs>
        <g transform="rotate(${rot} 22 22)">
          <path d="M8 28 Q22 4 36 28 Q22 36 8 28 Z" fill="url(#${gShell}_${cls})" stroke="#ffffff" stroke-width="1.8"/>
          <path d="M22 10 L16 28 M22 10 L22 30 M22 10 L28 28" stroke="#ffe4e6" stroke-width="1.2" opacity="0.8"/>
          <circle class="${pulseCls}" cx="22" cy="24" r="6.5" fill="url(#${gPearl}_${cls})" stroke="#ffffff" stroke-width="1.4"/>
        </g>
      </svg>
    `;

    return `
      <div class="history-glass-layer" aria-hidden="true"></div>
      <div class="history-wood-frame" aria-hidden="true">
        <svg class="wood-rail-top" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="${gRail}_t" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#38bdf8"/>
              <stop offset="50%" stop-color="#7dd3fc"/>
              <stop offset="100%" stop-color="#fb7185"/>
            </linearGradient>
          </defs>
          <rect x="0" y="2" width="300" height="14" rx="7" fill="url(#${gRail}_t)" stroke="#ffffff" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
          <path d="M0 9 Q25 4 50 9 T100 9 T150 9 T200 9 T250 9 T300 9" fill="none" stroke="#ffffff" stroke-opacity="0.65" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
        </svg>
        <svg class="wood-rail-bottom" viewBox="0 0 300 18" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="${gRail}_b" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#fb7185"/>
              <stop offset="50%" stop-color="#7dd3fc"/>
              <stop offset="100%" stop-color="#38bdf8"/>
            </linearGradient>
          </defs>
          <rect x="0" y="2" width="300" height="14" rx="7" fill="url(#${gRail}_b)" stroke="#ffffff" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
          <path d="M0 9 Q25 14 50 9 T100 9 T150 9 T200 9 T250 9 T300 9" fill="none" stroke="#ffffff" stroke-opacity="0.65" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
        </svg>
        <svg class="wood-rail-left" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="${gRail}_l" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#38bdf8"/>
              <stop offset="50%" stop-color="#a5f3fc"/>
              <stop offset="100%" stop-color="#fb7185"/>
            </linearGradient>
          </defs>
          <rect x="2" y="0" width="14" height="300" rx="7" fill="url(#${gRail}_l)" stroke="#ffffff" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
        </svg>
        <svg class="wood-rail-right" viewBox="0 0 18 300" preserveAspectRatio="none" overflow="hidden">
          <defs>
            <linearGradient id="${gRail}_r" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#fb7185"/>
              <stop offset="50%" stop-color="#a5f3fc"/>
              <stop offset="100%" stop-color="#38bdf8"/>
            </linearGradient>
          </defs>
          <rect x="2" y="0" width="14" height="300" rx="7" fill="url(#${gRail}_r)" stroke="#ffffff" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
        </svg>
        ${cornerSVG("wood-corner-tl", -35)}
        ${cornerSVG("wood-corner-tr", 35)}
        ${cornerSVG("wood-corner-bl", -145)}
        ${cornerSVG("wood-corner-br", 145)}
      </div>`;
  }

  function getMedalHTML(count) {
    const seq = ++medalSeq;
    const textStr = String(count ?? 0);
    const fontSize = textStr.length >= 3 ? 20 : (textStr.length === 2 ? 25 : 30);
    const gStar = `mmMedalStar_${seq}`;
    const gRib = `mmMedalRib_${seq}`;
    return `
      <div class="history-medal-badge" aria-label="當日獲得 ${escapeHTML(textStr)} 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <linearGradient id="${gRib}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#38bdf8"/>
              <stop offset="100%" stop-color="#0284c7"/>
            </linearGradient>
            <radialGradient id="${gStar}" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stop-color="#fff1f2"/>
              <stop offset="55%" stop-color="#fda4af"/>
              <stop offset="100%" stop-color="#f43f5e"/>
            </radialGradient>
          </defs>
          <path d="M30 74 L22 108 L40 96 L48 108 L48 74 Z" fill="url(#${gRib})" stroke="#ffffff" stroke-width="1.5"/>
          <path d="M66 74 L74 108 L56 96 L48 108 L48 74 Z" fill="url(#${gRib})" stroke="#ffffff" stroke-width="1.5"/>
          <path d="M48 8 L58 32 L84 35 L64 52 L70 78 L48 64 L26 78 L32 52 L12 35 L38 32 Z"
                fill="url(#${gStar})" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/>
          <circle cx="48" cy="48" r="19" fill="rgba(255,255,255,0.9)" stroke="#7dd3fc" stroke-width="2"/>
          <text x="48" y="50" text-anchor="middle" dominant-baseline="central"
                font-size="${fontSize}" font-weight="900" fill="#0369a1">${escapeHTML(textStr)}</text>
        </svg>
      </div>`;
  }

  function getZeroMedalHTML() {
    const seq = ++medalSeq;
    const gZero = `mmZeroShell_${seq}`;
    return `
      <div class="history-medal-badge history-medal-zero" aria-label="當日獲得 0 章">
        <svg viewBox="0 0 96 112" aria-hidden="true">
          <defs>
            <linearGradient id="${gZero}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#e2e8f0"/>
              <stop offset="100%" stop-color="#cbd5e1"/>
            </linearGradient>
          </defs>
          <circle cx="48" cy="50" r="32" fill="url(#${gZero})" stroke="#ffffff" stroke-width="2.5"/>
          <text x="48" y="52" text-anchor="middle" dominant-baseline="central"
                font-size="28" font-weight="800" fill="#64748b">0</text>
        </svg>
      </div>`;
  }

  function getCornerFlashSVG(idx = 0) {
    const gid = `mm_flash_${idx}_${++flashSeq}`;
    return `
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <defs>
          <radialGradient id="${gid}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="55%" stop-color="#7dd3fc"/>
            <stop offset="100%" stop-color="#fb7185" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <path d="M30 4 L35 25 L56 30 L35 35 L30 56 L25 35 L4 30 L25 25 Z" fill="url(#${gid})"/>
      </svg>`;
  }

  function getEarlyFrameButtonHTML({ isSimExit }) {
    if (isSimExit) {
      return `<span>🐚</span><span>結束預覽</span>`;
    }
    return `<span>🧜‍♀️</span><span>提早裝框</span>`;
  }

  async function playKidWelcome(ctx) {
    ensureThemeStyle();
    triggerHappyMermaid("sparkle", 2.8);
    const kidName = escapeHTML(ctx && ctx.kid && ctx.kid.name ? ctx.kid.name : "小寶貝");
    ctx.container.innerHTML = `
      <div class="mermaid-welcome-stage">
        <div class="mermaid-welcome-banner">🧜‍♀️ 歡迎 ${kidName} 來到美人魚珊瑚海！</div>
      </div>`;
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, 1750);
      ctx.registerCleanup(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  function onAfterStamp() {
    if (!isThemeActive()) return;
    triggerHappyMermaid("sparkle", 2.6);
  }

  async function drawExportBackground(ctx, width, height) {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, "#b8ecff");
    grad.addColorStop(0.5, "#ddf6ff");
    grad.addColorStop(1, "#c5ecff");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      const bx = ((i * 137) % width);
      const by = ((i * 211) % height);
      const br = 8 + (i % 5) * 6;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  async function drawExportFrame(ctx, rect, helpers) {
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
    const scale = helpers.scale || 2;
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
      prepared.map((p) => helpers.svgElementToImage(p.el, p.dw * scale, p.dh * scale, scale))
    );
    prepared.forEach((p, idx) => {
      if (imgs[idx]) ctx.drawImage(imgs[idx], p.dx, p.dy, p.dw, p.dh);
    });
  }

  function initRuntime() {
    if (runtimeInitialized) return;
    runtimeInitialized = true;
    ensureThemeStyle();

    const observer = new MutationObserver(syncThemeVisibility);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"]
    });

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && isThemeActive() && threeState.ready) {
        startAnimLoop();
      }
    });

    syncThemeVisibility();
  }

  window.registerBabyStampTheme(THEME_ID, {
    getFrameHTML,
    getMedalHTML,
    getZeroMedalHTML,
    getCornerFlashSVG,
    playKidWelcome,
    getEarlyFrameButtonHTML,
    onAfterStamp,
    drawExportBackground,
    drawExportFrame
  });

  initRuntime();
})();
