(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  const THEME_ID = "mermaid-3d";
  const MODEL_URL = "themes/mermaid-3d/mermaid.glb";

  // =========================================================
  // 可自由微調的 3D 美人魚與臉部表情膜參數（之後要改都很方便）
  // =========================================================
  const FACE_MEMBRANE_CONFIG = {
    // 依 mermaid.glb 的 bone_5 局部座標量測結果配置（放大外擴均勻佈滿臉部）
    centerX: -0.006,
    centerY: 0.140,
    width: 0.39,
    height: 0.22,
    // 貼合臉部曲面的多項式係數與前推距離（避免 z-fighting 破面）
    zBase: 0.1866,
    zSlopeX: -0.0404,
    zSlopeY: 0.9776,
    curveX: -2.1839,
    curveY: -2.8280,
    zOffset: 0.018 // 往前微浮 1.8cm，確保外擴後仍服貼不穿模
  };

  const SWIM_CONFIG = {
    fps: 30,             // 手機省電節流
    modelScale: 0.525,   // 美人魚整體縮小一半
    cruiseSpeed: 0.58,   // 舒緩自然的一般巡游速度
    dashSpeed: 2.75,     // 點擊驚喜快速往旁邊游的速度
    maxTurnRate: 1.15,   // 一般巡游最大轉彎角速度（rad/s，決定繞彎圓弧大小）
    dashTurnRate: 3.0,   // 點擊加速時的轉彎角速度
    tailFreq: 2.8,       // 尾鰭擺動頻率
    rangeX: 2.35,        // 左右游動範圍
    rangeY: 1.65         // 上下游動範圍
  };
  const OUTLINE_CONFIG = {
    enabled: true,       // 是否開啟卡通描邊線
    color: "#1e3a5f",    // 深海墨藍邊框（也可改 "#2c2238" 或 "#000000"）
    thickness: 0.024     // 邊框粗細（加粗一倍）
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
    exprState: "smile",
    exprTimer: 0,
    blinkTimer: 2.8,
    isBlinking: false,
    happyBurst: 0,
    // 自由游動、圓弧轉向與點擊加速狀態
    pos: { x: 0, y: 0.2, z: -0.25 },
    vel: { x: 0.5, y: 0.15, z: 0 },
    target: { x: 1.4, y: -0.6, z: -0.25 },
    heading: -Math.PI * 0.4,
    speed: 0.58,
    turnBend: 0,
    waypointTimer: 0,
    currentRoll: -Math.PI * 0.4,
    currentYaw: 0,
    spinAngle: 0,
    spinTarget: 0,
    spinCooldown: 7.5,
    dashTimer: 0,
    tailPhase: 0,
    armPhase: 0,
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
  // 動態 SVG 臉部表情繪製器（日系 Q 版紫眸風格，放大外擴平均分佈）
  // =========================================================
  function buildExpressionSVG(mood, blink) {
    const defs = `
      <defs>
        <linearGradient id="mmEyeIris" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#2e1042"/>
          <stop offset="48%" stop-color="#6b21a8"/>
          <stop offset="85%" stop-color="#c084fc"/>
          <stop offset="100%" stop-color="#f3e8ff"/>
        </linearGradient>
        <radialGradient id="mmBlushGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ff7aa8" stop-opacity="0.62"/>
          <stop offset="100%" stop-color="#ff7aa8" stop-opacity="0"/>
        </radialGradient>
      </defs>
    `;

    // 外擴的雙頰紅暈 + 日系可愛斜線 ///
    const blush = `
      <g>
        <ellipse cx="78" cy="336" rx="46" ry="26" fill="url(#mmBlushGrad)"/>
        <path d="M58 342 L66 328 M72 344 L80 330 M86 342 L94 328" stroke="#f43f5e" stroke-width="4.5" stroke-linecap="round" opacity="0.55"/>
        <ellipse cx="434" cy="336" rx="46" ry="26" fill="url(#mmBlushGrad)"/>
        <path d="M418 342 L426 328 M432 344 L440 330 M446 342 L454 328" stroke="#f43f5e" stroke-width="4.5" stroke-linecap="round" opacity="0.55"/>
      </g>
    `;

    // 細緻小眉毛
    const brows = `
      <path d="M84 128 Q126 108 168 124" fill="none" stroke="#8b3a62" stroke-width="8" stroke-linecap="round"/>
      <path d="M344 124 Q386 108 428 128" fill="none" stroke="#8b3a62" stroke-width="8" stroke-linecap="round"/>
    `;

    const drawBigPurpleEye = (cx, isRight, isSparkle) => {
      const dir = isRight ? 1 : -1;
      const hiX = cx - 22 * dir;
      const smallX = cx + 22 * dir;
      const lashOuter1 = `M${cx + 46 * dir} 198 Q${cx + 70 * dir} 184 ${cx + 76 * dir} 166`;
      const lashOuter2 = `M${cx + 52 * dir} 218 Q${cx + 72 * dir} 210 ${cx + 78 * dir} 196`;
      const starHi = isSparkle
        ? `<path d="M${cx} 186 L${cx + 10} 214 L${cx + 36} 224 L${cx + 10} 234 L${cx} 262 L${cx - 10} 234 L${cx - 36} 224 L${cx - 10} 214 Z" fill="#ffffff"/>`
        : `<ellipse cx="${hiX}" cy="200" rx="19" ry="22" fill="#ffffff"/>`;

      return `
        <g>
          <ellipse cx="${cx}" cy="236" rx="58" ry="68" fill="#ffffff" stroke="#3b1636" stroke-width="7"/>
          <ellipse cx="${cx}" cy="240" rx="51" ry="61" fill="url(#mmEyeIris)"/>
          <ellipse cx="${cx}" cy="244" rx="27" ry="33" fill="#230b33"/>
          <ellipse cx="${cx}" cy="280" rx="34" ry="14" fill="#e9d5ff" opacity="0.55"/>
          ${starHi}
          <circle cx="${smallX}" cy="268" r="10" fill="#ffffff"/>
          <circle cx="${cx + 10 * dir}" cy="192" r="5" fill="#ffffff" opacity="0.9"/>
          <path d="M${cx - 58 * dir} 226 Q${cx} 142 ${cx + 60 * dir} 218" fill="none" stroke="#3b1636" stroke-width="15" stroke-linecap="round"/>
          <path d="${lashOuter1}" fill="none" stroke="#3b1636" stroke-width="10" stroke-linecap="round"/>
          <path d="${lashOuter2}" fill="none" stroke="#3b1636" stroke-width="8" stroke-linecap="round"/>
        </g>
      `;
    };

    let eyes = "";
    let mouth = "";

    if (blink) {
      eyes = `
        <path d="M72 246 Q128 282 184 246" fill="none" stroke="#3b1636" stroke-width="15" stroke-linecap="round"/>
        <path d="M328 246 Q384 282 440 246" fill="none" stroke="#3b1636" stroke-width="15" stroke-linecap="round"/>
      `;
    } else if (mood === "sparkle") {
      eyes = drawBigPurpleEye(128, false, true) + drawBigPurpleEye(384, true, true);
    } else if (mood === "happy") {
      eyes = `
        <path d="M72 254 Q128 190 184 254" fill="none" stroke="#3b1636" stroke-width="16" stroke-linecap="round"/>
        <path d="M328 254 Q384 190 440 254" fill="none" stroke="#3b1636" stroke-width="16" stroke-linecap="round"/>
      `;
    } else if (mood === "wink") {
      eyes =
        drawBigPurpleEye(128, false, false) +
        `<path d="M328 246 Q384 202 440 246" fill="none" stroke="#3b1636" stroke-width="16" stroke-linecap="round"/>
         <path d="M432 234 L452 218" fill="none" stroke="#3b1636" stroke-width="9" stroke-linecap="round"/>`;
    } else {
      eyes = drawBigPurpleEye(128, false, false) + drawBigPurpleEye(384, true, false);
    }

    if (mood === "sparkle" || mood === "happy" || mood === "smile") {
      // 參考附圖的可愛張口 D 型甜笑
      mouth = `
        <path d="M212 346 Q256 352 300 346 Q296 416 256 416 Q216 416 212 346 Z" fill="#f43f5e" stroke="#4a1830" stroke-width="7.5" stroke-linejoin="round"/>
        <ellipse cx="256" cy="392" rx="28" ry="15" fill="#fda4af"/>
      `;
    } else if (mood === "sing") {
      mouth = `
        <ellipse cx="256" cy="378" rx="25" ry="30" fill="#f43f5e" stroke="#4a1830" stroke-width="7.5"/>
        <ellipse cx="256" cy="392" rx="16" ry="10" fill="#fda4af"/>
      `;
    } else {
      mouth = `
        <path d="M220 356 Q256 392 292 354" fill="none" stroke="#4a1830" stroke-width="10" stroke-linecap="round"/>
      `;
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
      ${defs}
      ${blush}
      ${brows}
      ${eyes}
      ${mouth}
    </svg>`;
  }

  function updateFaceExpressionTexture(mood, blink) {
    if (!threeState.faceCtx || !threeState.faceTex) return;
    const svgStr = buildExpressionSVG(mood, blink);
    const img = new Image();
    img.onload = () => {
      if (!threeState.faceCtx || !threeState.faceTex) return;
      threeState.faceCtx.clearRect(0, 0, 512, 512);
      threeState.faceCtx.drawImage(img, 0, 0, 512, 512);
      threeState.faceTex.needsUpdate = true;
    };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgStr);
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
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.shadowMap.enabled = false;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 40);
      camera.position.set(0, 0, 7.2);

      // 外層 Pivot 用來控制整隻美人魚在畫面中自由游動
      const mermaidPivot = new THREE.Group();
      scene.add(mermaidPivot);

      const loader = new GLTFLoader();
      const gltf = await new Promise((resolve, reject) => {
        loader.load(MODEL_URL, resolve, undefined, reject);
      });

      const model = gltf.scene;
      const outlineTargets = [];
      // 轉換為無光影卡通材質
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
            return new THREE.MeshBasicMaterial({
              map,
              color: 0xffffff,
              side: THREE.DoubleSide,
              vertexColors: false,
              toneMapped: false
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

      // 使用 ZXY 旋轉順序：先自轉(Y)再微傾(X)，最後由 Z 軸對齊畫面游動方向（往下游時頭朝下）
      mermaidPivot.rotation.order = "ZXY";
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
      threeState.ready = true;
      threeState.loading = false;

      updateFaceExpressionTexture("smile", false);
      pickNewWaypoint(true);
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

  function shortestAngleDiff(from, to) {
    let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  function getSwimBounds() {
    const aspect = Math.min(1.45, Math.max(0.52, window.innerWidth / window.innerHeight));
    return {
      rx: SWIM_CONFIG.rangeX * aspect,
      ry: SWIM_CONFIG.rangeY
    };
  }

  function pickNewWaypoint(initial = false) {
    const { rx, ry } = getSwimBounds();
    const cur = threeState.pos;
    // 傾向選離現在位置稍遠的點，讓上下俯衝與左右巡游更明顯
    let nx = (Math.random() * 2 - 1) * rx;
    let ny = (Math.random() * 2 - 1) * ry;
    if (!initial && Math.hypot(nx - cur.x, ny - cur.y) < 1.2) {
      nx = cur.x > 0 ? -rx * (0.55 + Math.random() * 0.4) : rx * (0.55 + Math.random() * 0.4);
      ny = cur.y > 0 ? -ry * (0.45 + Math.random() * 0.45) : ry * (0.45 + Math.random() * 0.45);
    }
    threeState.target.x = nx;
    threeState.target.y = ny;
    threeState.target.z = -0.15 - Math.random() * 0.65;
    threeState.waypointTimer = 3.2 + Math.random() * 3.0;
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

  function handlePointerDown(e) {
    if (!isThemeActive() || !threeState.ready || !threeState.mermaidPivot || !threeState.camera) return;
    if (document.body.classList.contains("midnight-lock")) return;

    const proj = threeState.mermaidPivot.position.clone().project(threeState.camera);
    const sx = (proj.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-proj.y * 0.5 + 0.5) * window.innerHeight;
    const dist = Math.hypot(e.clientX - sx, e.clientY - sy);
    if (dist > 78) return;

    // 點擊到美人魚：往另一側設定加速目標，順著圓弧快速游開
    const { rx, ry } = getSwimBounds();
    const goRight = threeState.pos.x <= 0;
    const dirX = goRight ? 1 : -1;

    threeState.dashTimer = 1.45;
    threeState.target.x = dirX * rx * (0.72 + Math.random() * 0.18);
    threeState.target.y = Math.max(-ry * 0.72, Math.min(ry * 0.72, threeState.pos.y + (Math.random() - 0.5) * 0.75));
    threeState.waypointTimer = 2.4;

    // 換上俏皮表情 + 噴出一串氣泡
    triggerHappyMermaid(Math.random() < 0.5 ? "wink" : "sparkle", 2.0);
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

    // 1. 動態 SVG 臉部表情與自然眨眼
    threeState.blinkTimer -= dt;
    if (threeState.blinkTimer <= 0) {
      if (!threeState.isBlinking) {
        threeState.isBlinking = true;
        threeState.blinkTimer = 0.14;
        updateFaceExpressionTexture(threeState.exprState, true);
      } else {
        threeState.isBlinking = false;
        threeState.blinkTimer = 2.6 + Math.random() * 2.4;
        updateFaceExpressionTexture(threeState.exprState, false);
      }
    }

    threeState.exprTimer += dt;
    if (burst <= 0 && threeState.exprTimer > 5.5) {
      threeState.exprTimer = 0;
      const moods = ["smile", "happy", "wink", "sing", "sparkle"];
      threeState.exprState = moods[Math.floor(Math.random() * moods.length)];
      if (!threeState.isBlinking) {
        updateFaceExpressionTexture(threeState.exprState, false);
      }
    }

    // 2. 圓弧導引游動（固定朝身體前方推進 + 限制轉彎角速度，優雅繞彎不甩尾）
    const { rx, ry } = getSwimBounds();
    const pos = threeState.pos;
    const vel = threeState.vel;
    const tgt = threeState.target;

    if (threeState.dashTimer > 0) {
      threeState.dashTimer = Math.max(0, threeState.dashTimer - dt);
    }

    threeState.waypointTimer -= dt;
    const distToTarget = Math.hypot(tgt.x - pos.x, tgt.y - pos.y);
    const nearEdge = Math.abs(pos.x) > rx * 0.88 || Math.abs(pos.y) > ry * 0.88;
    if (threeState.dashTimer <= 0 && (distToTarget < 0.55 || threeState.waypointTimer <= 0 || nearEdge)) {
      if (nearEdge) {
        // 靠近邊界時先溫和指向畫面內側，讓美人魚自然劃圓弧繞回來
        tgt.x = -Math.sign(pos.x || 1) * rx * (0.35 + Math.random() * 0.35);
        tgt.y = -Math.sign(pos.y || 1) * ry * (0.25 + Math.random() * 0.4);
        threeState.waypointTimer = 3.0;
      } else {
        pickNewWaypoint(false);
      }
    }

    const desiredSpeed = threeState.dashTimer > 0
      ? SWIM_CONFIG.cruiseSpeed + (SWIM_CONFIG.dashSpeed - SWIM_CONFIG.cruiseSpeed) * (threeState.dashTimer / 1.45)
      : SWIM_CONFIG.cruiseSpeed;
    threeState.speed += (desiredSpeed - threeState.speed) * Math.min(1, dt * 3.0);

    // 計算目標方向角（+Y 頭部朝向目標：atan2(-dx, dy)）
    const dx = tgt.x - pos.x;
    const dy = tgt.y - pos.y;
    const desiredHeading = Math.atan2(-dx, dy);
    const angleDiff = shortestAngleDiff(threeState.heading, desiredHeading);

    const maxTurn = (threeState.dashTimer > 0 ? SWIM_CONFIG.dashTurnRate : SWIM_CONFIG.maxTurnRate) * dt;
    const appliedTurn = Math.max(-maxTurn, Math.min(maxTurn, angleDiff));
    threeState.heading += appliedTurn;

    // 紀錄轉彎弧度，讓身體與魚尾順著轉彎方向自然彎曲
    const normalizedTurn = maxTurn > 0 ? appliedTurn / maxTurn : 0;
    threeState.turnBend += (normalizedTurn - threeState.turnBend) * Math.min(1, dt * 4.5);

    // 永遠沿著目前頭朝向（-sin(h), cos(h)）前進
    vel.x = -Math.sin(threeState.heading) * threeState.speed;
    vel.y = Math.cos(threeState.heading) * threeState.speed;
    vel.z = (tgt.z - pos.z) * 0.6;

    pos.x = Math.max(-rx * 1.05, Math.min(rx * 1.05, pos.x + vel.x * dt));
    pos.y = Math.max(-ry * 1.05, Math.min(ry * 1.05, pos.y + vel.y * dt));
    pos.z += vel.z * dt;

    const speed = threeState.speed;

    // 偶爾在順暢平游時優雅轉身一圈（避開急轉彎時）
    threeState.spinCooldown -= dt;
    if (threeState.spinCooldown <= 0 && threeState.dashTimer <= 0 && Math.abs(angleDiff) < 0.7) {
      threeState.spinCooldown = 8.5 + Math.random() * 5.5;
      threeState.spinTarget += (Math.random() < 0.5 ? 1 : -1) * Math.PI * 2;
    }
    threeState.spinAngle += (threeState.spinTarget - threeState.spinAngle) * Math.min(1, dt * 1.45);

    // Z 軸直接平滑貼合前進方向（往下游頭自然朝下），Y 軸輕微側傾朝向鏡頭
    threeState.currentRoll += shortestAngleDiff(threeState.currentRoll, threeState.heading) * Math.min(1, dt * 6.5);
    const sideYaw = Math.max(-0.34, Math.min(0.34, vel.x * 0.25));
    threeState.currentYaw += (sideYaw - threeState.currentYaw) * Math.min(1, dt * 2.8);

    const pivot = threeState.mermaidPivot;
    pivot.position.set(pos.x, pos.y, pos.z);
    pivot.rotation.set(
      0.08 + (burst > 0 ? Math.sin(t * 7) * 0.04 : 0),
      threeState.currentYaw + threeState.spinAngle,
      threeState.currentRoll
    );

    // 3. 骨架動畫：上半身穩定、主要靠尾巴推進、轉彎時身體順著弧線彎曲
    const speedFactor = Math.max(0.75, Math.min(2.6, speed / SWIM_CONFIG.cruiseSpeed));
    threeState.tailPhase += dt * SWIM_CONFIG.tailFreq * speedFactor;
    threeState.armPhase += dt * (2.0 * speedFactor);

    const w = threeState.tailPhase;
    const ap = threeState.armPhase;
    const bend = threeState.turnBend;

    // 上半身前後擺幅小，左右隨轉彎微微順勢彎曲
    setBoneRot("bone_0", Math.sin(w) * 0.03, 0, bend * 0.08);
    setBoneRot("bone_1", Math.sin(w - 0.35) * 0.02, 0, bend * 0.06);
    setBoneRot("bone_2", Math.sin(w - 0.65) * 0.015, 0, bend * 0.05);
    setBoneRot("bone_3", -Math.sin(w - 0.9) * 0.012, 0, bend * 0.04);

    // 頭部輕柔看向前進方向
    setBoneRot("bone_4", -0.04 + Math.sin(t * 1.0) * 0.025, Math.sin(t * 0.65) * 0.07, bend * 0.08);
    setBoneRot("bone_5", Math.sin(t * 1.2) * 0.025, Math.sin(t * 0.75) * 0.08, bend * 0.06);

    // 魚尾海豚式波浪推進 + 順著轉彎弧度微彎
    const tailAmp = 0.85 + Math.min(0.45, (speedFactor - 1) * 0.25);
    setBoneRot("tail_0", Math.sin(w - 0.45) * 0.20 * tailAmp, 0, -bend * 0.14 + Math.sin(w * 0.5 - 0.4) * 0.05);
    setBoneRot("tail_1", Math.sin(w - 0.95) * 0.30 * tailAmp, 0, -bend * 0.18 + Math.sin(w * 0.5 - 0.8) * 0.07);
    setBoneRot("tail_2", Math.sin(w - 1.50) * 0.38 * tailAmp, 0, -bend * 0.20 + Math.sin(w * 0.5 - 1.2) * 0.09);
    setBoneRot("tail_3", Math.sin(w - 2.05) * 0.44 * tailAmp, 0, -bend * 0.22 + Math.sin(w * 0.5 - 1.6) * 0.10);
    setBoneRot("tail_fin_L", Math.sin(w - 2.55) * 0.38 * tailAmp, 0.10, -bend * 0.16 + Math.sin(w - 2.55) * 0.10);
    setBoneRot("tail_fin_R", Math.sin(w - 2.55) * 0.38 * tailAmp, -0.10, -bend * 0.16 - Math.sin(w - 2.55) * 0.10);

    // 雙手往前伸（+Z 方向），隨游速舒緩滑水
    const stroke = Math.sin(ap);
    const strokeArc = Math.cos(ap);

    setBoneRot("bone_6", 0.14 + stroke * 0.11, -0.82 + stroke * 0.34, -0.34 + strokeArc * 0.22);
    setBoneRot("bone_7", 0.06, -0.24 + stroke * 0.13, -0.12 + strokeArc * 0.09);
    setBoneRot("bone_8", 0.08, -0.20 + strokeArc * 0.13, -0.06);

    setBoneRot("bone_13", 0.14 + stroke * 0.11, 0.82 - stroke * 0.34, 0.34 - strokeArc * 0.22);
    setBoneRot("bone_14", 0.06, 0.24 - stroke * 0.13, 0.12 - strokeArc * 0.09);
    setBoneRot("bone_15", 0.08, 0.20 - strokeArc * 0.13, 0.06);

    // 4. 更新游動氣泡
    updateBubbles(dt, speed);
  }

  function triggerHappyMermaid(mood = "sparkle", duration = 2.6) {
    threeState.happyBurst = duration;
    threeState.exprState = mood;
    threeState.exprTimer = 0;
    threeState.isBlinking = false;
    updateFaceExpressionTexture(mood, false);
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
