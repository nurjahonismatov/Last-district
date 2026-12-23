import * as THREE from 'three';

let cachedSoftwareGl: boolean | null = null;

/**
 * Detects software WebGL rasterizers strictly from the GPU renderer string.
 * Used only to calibrate rendering cost (pixelRatio, shadows, AA, frame pacing).
 */
export function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

export function configureRenderer(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  quality: 'low' | 'medium' | 'high' = 'medium',
): void {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  applyRendererQuality(renderer, quality, isSoftwareGl);
}

export function applyRendererQuality(
  renderer: THREE.WebGLRenderer,
  quality: 'low' | 'medium' | 'high',
  isSoftwareGl: boolean,
): void {
  const nativeDpr = window.devicePixelRatio || 1;
  const maxDpr = isSoftwareGl
    ? 1
    : quality === 'high'
      ? Math.min(nativeDpr, 2.0)
      : quality === 'medium'
        ? Math.min(nativeDpr, 1.35)
        : 1;
  renderer.setPixelRatio(maxDpr);
  renderer.shadowMap.enabled = !isSoftwareGl && quality !== 'low';
  renderer.shadowMap.type = quality === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  renderer.shadowMap.needsUpdate = true;
}

export function afterSoftwareDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void,
  schedule: (fn: () => void, delayMs: number) => number,
): void {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (!gl || typeof gl.fenceSync !== 'function') {
    schedule(cb, 80);
    return;
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
    if (state === gl.UNSIGNALED) {
      schedule(poll, 5);
    } else {
      if (sync) gl.deleteSync(sync);
      schedule(cb, 80);
    }
  };
  schedule(poll, 5);
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// PBR WEAPON & ARMOR PROCEDURAL TEXTURE LIBRARY
// ============================================================================

let pbrCache: {
  carbonAlbedo: THREE.CanvasTexture;
  carbonBump: THREE.CanvasTexture;
  titaniumAlbedo: THREE.CanvasTexture;
  titaniumBump: THREE.CanvasTexture;
  ceramicAlbedo: THREE.CanvasTexture;
  weatheredBump: THREE.CanvasTexture;
  novaFaceTex: THREE.CanvasTexture;
  holoScopeTex: THREE.CanvasTexture;
  solarPanelTex: THREE.CanvasTexture;
} | null = null;

export function getPbrLibrary() {
  if (pbrCache) return pbrCache;

  // 1. Woven Carbon Fiber (Albedo + Bump)
  const cSize = 256;
  const cc = document.createElement('canvas');
  cc.width = cSize;
  cc.height = cSize;
  const cCtx = cc.getContext('2d')!;
  cCtx.fillStyle = '#151922';
  cCtx.fillRect(0, 0, cSize, cSize);
  const cb = document.createElement('canvas');
  cb.width = cSize;
  cb.height = cSize;
  const cbCtx = cb.getContext('2d')!;
  cbCtx.fillStyle = '#606060';
  cbCtx.fillRect(0, 0, cSize, cSize);
  const step = 16;
  for (let y = 0; y < cSize; y += step) {
    for (let x = 0; x < cSize; x += step) {
      const diag = ((x + y) / step) % 2 === 0;
      cCtx.fillStyle = diag ? '#252c38' : '#10141c';
      cCtx.fillRect(x + 1, y + 1, step - 2, step - 2);
      cCtx.fillStyle = diag ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.22)';
      cCtx.fillRect(x + 2, y + 2, diag ? step - 4 : 4, diag ? 4 : step - 4);

      cbCtx.fillStyle = diag ? '#d0d0d0' : '#404040';
      cbCtx.fillRect(x + 1, y + 1, step - 2, step - 2);
    }
  }

  // 2. Brushed Titanium (Anisotropic streaks)
  const tc = document.createElement('canvas');
  tc.width = 256;
  tc.height = 256;
  const tCtx = tc.getContext('2d')!;
  tCtx.fillStyle = '#8b97a8';
  tCtx.fillRect(0, 0, 256, 256);
  const tb = document.createElement('canvas');
  tb.width = 256;
  tb.height = 256;
  const tbCtx = tb.getContext('2d')!;
  tbCtx.fillStyle = '#808080';
  tbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const y = (i * 31) % 256;
    const alpha = 0.04 + ((i * 17) % 10) * 0.01;
    tCtx.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(15,23,42,${alpha})`;
    tCtx.fillRect(0, y, 256, 1 + (i % 2));
    tbCtx.fillStyle = i % 2 === 0 ? 'rgba(220,220,220,0.18)' : 'rgba(30,30,30,0.18)';
    tbCtx.fillRect(0, y, 256, 1);
  }

  // 3. Ceramic Armor Hex Panel
  const ce = document.createElement('canvas');
  ce.width = 256;
  ce.height = 256;
  const ceCtx = ce.getContext('2d')!;
  ceCtx.fillStyle = '#e5edf5';
  ceCtx.fillRect(0, 0, 256, 256);
  ceCtx.strokeStyle = 'rgba(15,23,42,0.12)';
  ceCtx.lineWidth = 2;
  for (let i = 0; i < 256; i += 64) {
    ceCtx.strokeRect(i + 2, 2, 60, 124);
    ceCtx.strokeRect(i + 2, 130, 60, 124);
  }
  // Micro rivets
  ceCtx.fillStyle = 'rgba(51,65,85,0.28)';
  for (let y = 12; y < 256; y += 128) {
    for (let x = 12; x < 256; x += 64) {
      ceCtx.beginPath();
      ceCtx.arc(x, y, 2.5, 0, Math.PI * 2);
      ceCtx.fill();
    }
  }

  // 4. Weathered Tactical Armor Bump (for TITAN)
  const wb = document.createElement('canvas');
  wb.width = 256;
  wb.height = 256;
  const wCtx = wb.getContext('2d')!;
  wCtx.fillStyle = '#808080';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    wCtx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(20,20,20,0.28)';
    wCtx.fillRect(x, y, 2 + (i % 6), 2 + (i % 4));
  }

  // 5. NOVA Glowing Smiley Visor Face (directly matching image_dd0c4da7.png)
  const nf = document.createElement('canvas');
  nf.width = 256;
  nf.height = 256;
  const nfCtx = nf.getContext('2d')!;
  nfCtx.fillStyle = '#07141f';
  nfCtx.fillRect(0, 0, 256, 256);
  nfCtx.strokeStyle = '#34d399';
  nfCtx.shadowColor = '#10b981';
  nfCtx.shadowBlur = 14;
  nfCtx.lineWidth = 14;
  nfCtx.lineCap = 'round';
  // Left X eye
  nfCtx.beginPath();
  nfCtx.moveTo(64, 72);
  nfCtx.lineTo(106, 114);
  nfCtx.moveTo(106, 72);
  nfCtx.lineTo(64, 114);
  // Right X eye
  nfCtx.moveTo(150, 72);
  nfCtx.lineTo(192, 114);
  nfCtx.moveTo(192, 72);
  nfCtx.lineTo(150, 114);
  // Grin + tongue
  nfCtx.moveTo(68, 154);
  nfCtx.quadraticCurveTo(128, 168, 192, 146);
  nfCtx.stroke();
  nfCtx.beginPath();
  nfCtx.arc(146, 174, 19, 0, Math.PI, false);
  nfCtx.stroke();

  // 6. Holographic Optic Reticle (for Shadow Pulse / ARC-7)
  const hs = document.createElement('canvas');
  hs.width = 256;
  hs.height = 128;
  const hsCtx = hs.getContext('2d')!;
  hsCtx.fillStyle = 'rgba(14, 116, 224, 0.25)';
  hsCtx.fillRect(0, 0, 256, 128);
  hsCtx.strokeStyle = '#38bdf8';
  hsCtx.lineWidth = 3;
  hsCtx.strokeRect(8, 8, 240, 112);
  hsCtx.beginPath();
  hsCtx.arc(128, 64, 34, 0, Math.PI * 2);
  hsCtx.stroke();
  hsCtx.beginPath();
  hsCtx.moveTo(32, 64);
  hsCtx.lineTo(224, 64);
  hsCtx.moveTo(128, 16);
  hsCtx.lineTo(128, 112);
  hsCtx.stroke();
  hsCtx.fillStyle = '#7dd3fc';
  for (let i = 0; i < 6; i++) {
    hsCtx.fillRect(20, 22 + i * 14, 18 + (i % 3) * 8, 4);
    hsCtx.fillRect(204, 22 + i * 14, 24, 4);
  }

  // 7. Solar Panel Cell Texture (for NOVA Plasma Claw Tool)
  const sp = document.createElement('canvas');
  sp.width = 256;
  sp.height = 128;
  const spCtx = sp.getContext('2d')!;
  spCtx.fillStyle = '#0c4a9e';
  spCtx.fillRect(0, 0, 256, 128);
  spCtx.strokeStyle = '#7dd3fc';
  spCtx.lineWidth = 3;
  for (let x = 0; x <= 256; x += 32) {
    spCtx.beginPath();
    spCtx.moveTo(x, 0);
    spCtx.lineTo(x, 128);
    spCtx.stroke();
  }
  for (let y = 0; y <= 128; y += 32) {
    spCtx.beginPath();
    spCtx.moveTo(0, y);
    spCtx.lineTo(256, y);
    spCtx.stroke();
  }

  pbrCache = {
    carbonAlbedo: finalizeTexture(cc, 2, 2, 4, true),
    carbonBump: finalizeTexture(cb, 2, 2, 4, false),
    titaniumAlbedo: finalizeTexture(tc, 2, 2, 4, true),
    titaniumBump: finalizeTexture(tb, 2, 2, 4, false),
    ceramicAlbedo: finalizeTexture(ce, 2, 2, 4, true),
    weatheredBump: finalizeTexture(wb, 2, 2, 4, false),
    novaFaceTex: finalizeTexture(nf, 1, 1, 4, true),
    holoScopeTex: finalizeTexture(hs, 1, 1, 4, true),
    solarPanelTex: finalizeTexture(sp, 1, 1, 4, true),
  };
  return pbrCache;
}

export function createGradientSkyDome(
  topColor: string,
  midColor: string,
  horizonColor: string,
  radius = 220,
): THREE.Mesh {
  const geo = new THREE.SphereGeometry(radius, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(topColor) },
      midColor: { value: new THREE.Color(midColor) },
      horizonColor: { value: new THREE.Color(horizonColor) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = mix(horizonColor, midColor, smoothstep(-0.08, 0.25, h));
        col = mix(col, topColor, smoothstep(0.22, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

export function createGridFloorTexture(
  baseColor: string,
  lineColor: string,
  accentColor: string,
  repeat: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 480; i++) {
    const x = (i * 73) % size;
    const y = (i * 137) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 5, 5);
  }

  // Diagonal architectural sheen band
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(120, 0);
  ctx.lineTo(0, 120);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  ctx.fillStyle = accentColor;
  ctx.fillRect(10, 10, 18, 3);
  ctx.fillRect(10, 10, 3, 18);
  ctx.fillRect(size - 28, size - 13, 18, 3);
  ctx.fillRect(size - 13, size - 28, 3, 18);

  return finalizeTexture(c, repeat, repeat, maxAnisotropy, true);
}

export function createBuildingFacadeTexture(
  bodyColor: string,
  windowLitA: string,
  windowLitB: string,
  maxAnisotropy: number,
  seed = 1,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, bodyColor);
  grad.addColorStop(1, '#070b14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Structural vertical mullions
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 0, 10, 512);
  ctx.fillRect(246, 0, 10, 512);
  ctx.fillRect(123, 0, 10, 512);

  const cols = 8;
  const rows = 26;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const hash = Math.sin((r + seed) * 23.7 + col * 61.3 + seed * 13.1) * 43758.5453;
      const frac = hash - Math.floor(hash);
      const x = 14 + col * 29;
      const y = 10 + r * 19;
      if (frac > 0.5) {
        ctx.fillStyle = frac > 0.84 ? windowLitB : windowLitA;
        ctx.globalAlpha = 0.52 + (frac - 0.5) * 0.9;
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.globalAlpha = 0.72;
      }
      ctx.fillRect(x, y, 21, 9);
    }
  }
  ctx.globalAlpha = 1;

  // Crisp glowing horizon trims
  ctx.fillStyle = windowLitA;
  ctx.fillRect(0, 14, 256, 6);
  ctx.fillStyle = windowLitB;
  ctx.fillRect(0, 160, 256, 4);
  ctx.fillRect(0, 492, 256, 5);

  return finalizeTexture(c, 1, 1, maxAnisotropy, true);
}

export function createHazardWallTexture(
  baseColor: string,
  stripeColor: string,
  repeatX: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 128);

  // Clean recessed seam
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.fillRect(0, 92, 256, 36);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 96, 256, 22);
  ctx.clip();
  ctx.fillStyle = stripeColor;
  for (let i = -128; i < 384; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 96);
    ctx.lineTo(i + 14, 96);
    ctx.lineTo(i + 2, 118);
    ctx.lineTo(i - 12, 118);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillRect(0, 24, 256, 4);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 28, 256, 3);

  return finalizeTexture(c, repeatX, 1, maxAnisotropy, true);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.25)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNeonSignTexture(
  label: string,
  accentColor: string,
  bgColor = '#0A1326',
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.fillStyle = accentColor;
  ctx.fillRect(24, 24, 14, 112);
  ctx.fillRect(474, 24, 14, 112);

  ctx.font = '700 56px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText(label, 256, 82);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSandTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#E8D5A8';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const x = (i * 59) % 256;
    const y = (i * 113) % 256;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(180,145,86,0.18)';
    ctx.fillRect(x, y, 5, 3);
  }
  return finalizeTexture(c, 16, 16, maxAnisotropy, true);
}

export function createSandstoneTexture(maxAnisotropy: number, base = '#E6D4B8', accent = '#C7AA7F'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle horizontal plaster coursing
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? 'rgba(120,86,48,0.10)' : 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, y, 256, 2);
  }
  // Stone blocks lower band
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.25;
  ctx.fillRect(0, 196, 256, 60);
  ctx.globalAlpha = 1;

  for (let i = 0; i < 650; i++) {
    const x = (i * 71) % 256;
    const y = (i * 127) % 256;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(130,96,55,0.14)';
    ctx.fillRect(x, y, 4 + (i % 5), 3);
  }
  return finalizeTexture(c, 2, 1, maxAnisotropy, true);
}

export function createCorrugatedSteelTexture(
  baseColor: string,
  ribColor: string,
  repeatX: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = ribColor;
    ctx.globalAlpha = 0.32;
    ctx.fillRect(x, 0, 6, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x + 7, 0, 3, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x + 12, 0, 3, 256);
  }
  ctx.globalAlpha = 1;
  // Horizontal seam bolts
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(0, 126, 256, 4);
  return finalizeTexture(c, repeatX, 1, maxAnisotropy, true);
}

export function createConcreteYardTexture(repeatX: number, repeatZ: number, maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5c6470';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 820; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.09)';
    ctx.fillRect(x, y, 4 + (i % 4), 4);
  }
  ctx.strokeStyle = 'rgba(30,41,59,0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 252);
  ctx.strokeStyle = 'rgba(245,158,11,0.25)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 12);
  ctx.lineTo(128, 244);
  ctx.stroke();
  return finalizeTexture(c, repeatX, repeatZ, maxAnisotropy, true);
}

// ============================================================================
// VFX TEXTURES: MUZZLE FLASH, SMOKE PUFF, BULLET DECAL & GROUND BUMP
// ============================================================================

export function createMuzzleFlashTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const cx = 64;
  const cy = 64;

  // Radial core glow
  const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 60);
  grad.addColorStop(0, 'rgba(255,255,245,1)');
  grad.addColorStop(0.22, 'rgba(255,220,145,0.92)');
  grad.addColorStop(0.55, 'rgba(255,140,40,0.42)');
  grad.addColorStop(1, 'rgba(255,90,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Star spikes for sharp realistic muzzle blast
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    const sg = ctx.createLinearGradient(0, -6, 0, -58);
    sg.addColorStop(0, 'rgba(255,255,255,0.9)');
    sg.addColorStop(0.5, 'rgba(255,210,120,0.45)');
    sg.addColorStop(1, 'rgba(255,120,20,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(0, i % 2 === 0 ? -58 : -42);
    ctx.lineTo(6, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSmokePuffTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const blobs = [
    [64, 64, 48, 0.45],
    [46, 56, 32, 0.3],
    [82, 58, 30, 0.28],
    [60, 44, 28, 0.24],
    [70, 80, 26, 0.22],
  ];
  for (const [bx, by, br, alpha] of blobs) {
    const g = ctx.createRadialGradient(bx, by, 2, bx, by, br);
    g.addColorStop(0, `rgba(226,232,240,${alpha})`);
    g.addColorStop(0.55, `rgba(180,192,208,${alpha * 0.5})`);
    g.addColorStop(1, 'rgba(148,163,184,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBulletDecalTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  // Outer scorch ring
  const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 28);
  g.addColorStop(0, 'rgba(5,8,12,0.95)');
  g.addColorStop(0.32, 'rgba(20,24,30,0.82)');
  g.addColorStop(0.6, 'rgba(48,52,60,0.38)');
  g.addColorStop(1, 'rgba(48,52,60,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);

  // Subtle radial cracks
  ctx.strokeStyle = 'rgba(10,12,16,0.55)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    ctx.beginPath();
    ctx.moveTo(32 + Math.cos(a) * 6, 32 + Math.sin(a) * 6);
    ctx.lineTo(32 + Math.cos(a + 0.12) * 18, 32 + Math.sin(a + 0.12) * 18);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGroundBumpTexture(repeatX: number, repeatZ: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const x = (i * 67) % 256;
    const y = (i * 113) % 256;
    const s = 1 + (i % 5);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(220,220,220,0.22)' : 'rgba(30,30,30,0.24)';
    ctx.fillRect(x, y, s, s);
  }
  // Subtle expansion seams
  ctx.strokeStyle = 'rgba(20,20,20,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, 252, 252);
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();
  return finalizeTexture(c, repeatX, repeatZ, 4, false);
}
