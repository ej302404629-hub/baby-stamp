(function () {
  if (typeof window.registerBabyStampTheme !== "function") return;

  const THEME_ID = "mermaid-3d";
  const MODEL_URL = "themes/mermaid-3d/mermaid.glb";

  // =========================================================
  // 可自由微調的 3D 美人魚與臉部表情膜參數（之後要改都很方便）
  // =========================================================
  const FACE_MEMBRANE_CONFIG = {
    // 依 mermaid.glb 的 bone_5 局部座標量測結果配置
    centerX: -0.006,
    centerY: 0.145,
    width: 0.32,
    height: 0.19,
    // 貼合臉部曲面的多項式係數與前推距離（避免 z-fighting 破面）
    zBase: 0.1866,
    zSlopeX: -0.0404,
    zSlopeY: 0.9776,
    curveX: -2.1839,
    curveY: -2.8280,
    zOffset: 0.015 // 往前微浮 1.5cm，確保服貼又不穿模
  };

  const SWIM_CONFIG = {
    fps: 30,             // 手機省電節流
    modelScale: 1.05,    // 美人魚整體大小
    swimSpeed: 0.55,     // 巡游速度
    tailFreq: 3.4,       // 尾鰭擺動頻率
    rangeX: 2.35,        // 左右游動範圍
    rangeY: 1.55         // 上下游動範圍
  };
  const OUTLINE_CONFIG = {
    enabled: true,       // 是否開啟卡通描邊線
    color: "#1e3a5f",    // 深海墨藍邊框（也可改 "#2c2238" 或 "#000000"）
    thickness: 0.012     // 邊框粗細（建議 0.008 ~ 0.02）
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
  // 動態 SVG 臉部表情繪製器（貼在透明膜上）
  // =========================================================
  function buildExpressionSVG(mood, blink) {
    const blush = `
      <ellipse cx="118" cy="296" rx="34" ry="18" fill="#ff7aa2" opacity="0.48"/>
      <ellipse cx="394" cy="296" rx="34" ry="18" fill="#ff7aa2" opacity="0.48"/>
      <circle cx="106" cy="291" r="4" fill="#ffffff" opacity="0.55"/>
      <circle cx="382" cy="291" r="4" fill="#ffffff" opacity="0.55"/>
    `;

    let eyes = "";
    let mouth = "";

    if (blink) {
      eyes = `
        <path d="M126 232 Q168 258 210 232" fill="none" stroke="#2c2238" stroke-width="14" stroke-linecap="round"/>
        <path d="M302 232 Q344 258 386 232" fill="none" stroke="#2c2238" stroke-width="14" stroke-linecap="round"/>
      `;
    } else if (mood === "sparkle") {
      eyes = `
        <g>
          <ellipse cx="168" cy="226" rx="42" ry="48" fill="#1e293b"/>
          <ellipse cx="168" cy="240" rx="32" ry="26" fill="#0ea5e9"/>
          <path d="M168 188 L175 208 L195 215 L175 222 L168 242 L161 222 L141 215 L161 208 Z" fill="#ffffff"/>
          <circle cx="188" cy="252" r="8" fill="#ffffff"/>
          <path d="M122 198 Q166 168 214 196" fill="none" stroke="#2c2238" stroke-width="12" stroke-linecap="round"/>
        </g>
        <g>
          <ellipse cx="344" cy="226" rx="42" ry="48" fill="#1e293b"/>
          <ellipse cx="344" cy="240" rx="32" ry="26" fill="#0ea5e9"/>
          <path d="M344 188 L351 208 L371 215 L351 222 L344 242 L337 222 L317 215 L337 208 Z" fill="#ffffff"/>
          <circle cx="364" cy="252" r="8" fill="#ffffff"/>
          <path d="M298 196 Q346 168 390 198" fill="none" stroke="#2c2238" stroke-width="12" stroke-linecap="round"/>
        </g>
      `;
    } else if (mood === "happy") {
      eyes = `
        <path d="M126 240 Q168 192 210 240" fill="none" stroke="#2c2238" stroke-width="15" stroke-linecap="round"/>
        <path d="M302 240 Q344 192 386 240" fill="none" stroke="#2c2238" stroke-width="15" stroke-linecap="round"/>
      `;
    } else if (mood === "wink") {
      eyes = `
        <g>
          <ellipse cx="168" cy="228" rx="40" ry="46" fill="#1e293b"/>
          <ellipse cx="168" cy="242" rx="30" ry="24" fill="#38bdf8"/>
          <circle cx="152" cy="208" r="14" fill="#ffffff"/>
          <circle cx="186" cy="246" r="7" fill="#ffffff"/>
          <path d="M124 198 Q168 172 212 198" fill="none" stroke="#2c2238" stroke-width="12" stroke-linecap="round"/>
        </g>
        <path d="M302 234 Q344 198 386 234" fill="none" stroke="#2c2238" stroke-width="15" stroke-linecap="round"/>
      `;
    } else {
      // normal / smile / sing
      eyes = `
        <g>
          <ellipse cx="168" cy="228" rx="40" ry="46" fill="#1e293b"/>
          <ellipse cx="168" cy="242" rx="30" ry="24" fill="#38bdf8"/>
          <circle cx="152" cy="208" r="14" fill="#ffffff"/>
          <circle cx="186" cy="246" r="7" fill="#ffffff"/>
          <path d="M124 198 Q168 172 212 198" fill="none" stroke="#2c2238" stroke-width="12" stroke-linecap="round"/>
        </g>
        <g>
          <ellipse cx="344" cy="228" rx="40" ry="46" fill="#1e293b"/>
          <ellipse cx="344" cy="242" rx="30" ry="24" fill="#38bdf8"/>
          <circle cx="328" cy="208" r="14" fill="#ffffff"/>
          <circle cx="362" cy="246" r="7" fill="#ffffff"/>
          <path d="M300 198 Q344 172 388 198" fill="none" stroke="#2c2238" stroke-width="12" stroke-linecap="round"/>
        </g>
      `;
    }

    if (mood === "sparkle" || mood === "happy") {
      mouth = `
        <path d="M214 316 Q256 382 298 316 Q256 326 214 316 Z" fill="#f43f5e" stroke="#7f1d1d" stroke-width="7" stroke-linejoin="round"/>
        <ellipse cx="256" cy="348" rx="22" ry="11" fill="#fda4af"/>
      `;
    } else if (mood === "sing") {
      mouth = `
        <ellipse cx="256" cy="336" rx="22" ry="26" fill="#f43f5e" stroke="#7f1d1d" stroke-width="7"/>
        <ellipse cx="256" cy="348" rx="14" ry="9" fill="#fda4af"/>
      `;
    } else if (mood === "wink") {
      mouth = `
        <path d="M222 324 Q256 356 292 320" fill="none" stroke="#9f1239" stroke-width="11" stroke-linecap="round"/>
      `;
    } else {
      mouth = `
        <path d="M224 326 Q256 354 288 326" fill="none" stroke="#9f1239" stroke-width="10" stroke-linecap="round"/>
      `;
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
      ${blush}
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

      // 將模型中心置中於 Pivot
      model.position.set(0, -0.95, 0);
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
      handleResize();
      window.addEventListener("resize", handleResize);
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

    // 2. 畫面內優美 8 字巡游路徑
    const aspect = Math.min(1.4, Math.max(0.55, window.innerWidth / window.innerHeight));
    const rx = SWIM_CONFIG.rangeX * aspect;
    const ry = SWIM_CONFIG.rangeY;
    const s = t * SWIM_CONFIG.swimSpeed;

    const posX = Math.sin(s) * rx;
    const posY = Math.sin(s * 0.65) * ry * 0.72 + Math.cos(s * 1.3) * 0.25;
    const posZ = Math.cos(s) * 0.65 - 0.35;

    const velX = Math.cos(s) * rx * SWIM_CONFIG.swimSpeed;
    const velY = Math.cos(s * 0.65) * ry * 0.72 * 0.65 * SWIM_CONFIG.swimSpeed;

    const pivot = threeState.mermaidPivot;
    pivot.position.set(posX, posY, posZ);

    // 游向哪裡身體微微側傾，同時保持臉部大部分朝向畫面讓小朋友看到表情
    const targetYaw = Math.max(-0.58, Math.min(0.58, velX * 0.55));
    const targetRoll = -velX * 0.26;
    const targetPitch = 0.22 - velY * 0.18 + (burst > 0 ? Math.sin(t * 10) * 0.12 : 0);
    pivot.rotation.set(targetPitch, targetYaw, targetRoll);

    // 3. 骨架波浪游泳動畫
    const w = t * (SWIM_CONFIG.tailFreq + (burst > 0 ? 2.4 : 0));

    // 軀幹律動
    setBoneRot("bone_0", Math.sin(w) * 0.12, 0, Math.sin(w * 0.5) * 0.06);
    setBoneRot("bone_1", Math.sin(w - 0.35) * 0.08, 0, 0);
    setBoneRot("bone_2", Math.sin(w - 0.65) * 0.07, 0, 0);
    setBoneRot("bone_3", -Math.sin(w - 0.9) * 0.07, 0, 0);

    // 頭部微微晃動看四周
    setBoneRot("bone_4", -0.06 + Math.sin(t * 1.3) * 0.06, Math.sin(t * 0.8) * 0.12, Math.cos(t * 1.1) * 0.05);
    setBoneRot("bone_5", Math.sin(t * 1.6) * 0.05, Math.sin(t * 0.9) * 0.14, Math.sin(t * 1.2) * 0.06);

    // 魚尾海豚式波浪推進 + 左右尾鰭跟隨搖曳
    setBoneRot("tail_0", Math.sin(w - 0.5) * 0.22, 0, Math.sin(w * 0.5 - 0.4) * 0.1);
    setBoneRot("tail_1", Math.sin(w - 1.0) * 0.28, 0, Math.sin(w * 0.5 - 0.8) * 0.12);
    setBoneRot("tail_2", Math.sin(w - 1.55) * 0.34, 0, Math.sin(w * 0.5 - 1.2) * 0.14);
    setBoneRot("tail_3", Math.sin(w - 2.1) * 0.38, 0, Math.sin(w * 0.5 - 1.6) * 0.15);
    setBoneRot("tail_fin_L", Math.sin(w - 2.55) * 0.32, 0.1, Math.sin(w - 2.55) * 0.12);
    setBoneRot("tail_fin_R", Math.sin(w - 2.55) * 0.32, -0.1, -Math.sin(w - 2.55) * 0.12);

    // 雙臂放鬆自然划水（從 T-pose 往下收並輕柔擺動）
    const armWave = Math.sin(w * 0.5);
    setBoneRot("bone_6", 0.12 + armWave * 0.12, 0.18, -0.45 - armWave * 0.14);
    setBoneRot("bone_7", 0.08, 0.12, -0.22 - armWave * 0.12);
    setBoneRot("bone_8", 0.12, 0.15, -0.15 - Math.sin(w * 0.5 - 0.5) * 0.14);

    setBoneRot("bone_13", 0.12 - armWave * 0.12, -0.18, 0.45 - armWave * 0.14);
    setBoneRot("bone_14", 0.08, -0.12, 0.22 - armWave * 0.12);
    setBoneRot("bone_15", 0.12, -0.15, 0.15 - Math.sin(w * 0.5 - 0.5) * 0.14);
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
