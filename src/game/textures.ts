import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export interface ProceduralTexturePack {
  roadAlbedo: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  terrainBump: THREE.CanvasTexture;
  stoneAlbedo: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  tireTreadBump: THREE.CanvasTexture;
  grilleAlbedo: THREE.CanvasTexture;
  plateAlbedo: THREE.CanvasTexture;
  panelBump: THREE.CanvasTexture;
  trackAlbedo: THREE.CanvasTexture;
  trackBump: THREE.CanvasTexture;
  headlightAlbedo: THREE.CanvasTexture;
  terrainAlbedo: THREE.CanvasTexture;
  buildingFacadeAlbedo: THREE.CanvasTexture;
  roofTileAlbedo: THREE.CanvasTexture;
  barkAlbedo: THREE.CanvasTexture;
  waterAlbedo: THREE.CanvasTexture;
  camoTextures: Record<string, THREE.CanvasTexture>;
  dispose: () => void;
}

export function createProceduralTextures(maxAniso: number): ProceduralTexturePack {
  const disposables: THREE.Texture[] = [];

  // 1. Road asphalt with crisp lane markings
  const [rc, rctx] = makeCanvas(512, 512);
  rctx.fillStyle = '#2d3138';
  rctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197 + Math.floor(i / 512) * 13) % 512;
    const v = 34 + (i % 24);
    rctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    rctx.fillRect(x, y, 2, 2);
  }
  // Subtle worn dark tire tracks in both lanes
  rctx.fillStyle = 'rgba(18,20,24,0.34)';
  rctx.fillRect(102, 0, 36, 512);
  rctx.fillRect(166, 0, 36, 512);
  rctx.fillRect(310, 0, 36, 512);
  rctx.fillRect(374, 0, 36, 512);
  // Subtle shoulder wear & curb lines
  rctx.fillStyle = '#dcd6c6';
  rctx.fillRect(20, 0, 12, 512);
  rctx.fillRect(480, 0, 12, 512);
  // Dashed amber center line
  rctx.fillStyle = '#e5a93c';
  for (let y = 0; y < 512; y += 96) {
    rctx.fillRect(249, y + 10, 14, 54);
  }
  const roadAlbedo = new THREE.CanvasTexture(rc);
  roadAlbedo.wrapS = THREE.RepeatWrapping;
  roadAlbedo.wrapT = THREE.RepeatWrapping;
  roadAlbedo.colorSpace = THREE.SRGBColorSpace;
  roadAlbedo.anisotropy = maxAniso;
  disposables.push(roadAlbedo);

  // Road bump map (linear)
  const [rbc, rbctx] = makeCanvas(256, 256);
  rbctx.fillStyle = '#808080';
  rbctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const x = (i * 53) % 256;
    const y = (i * 131) % 256;
    const g = 90 + (i % 75);
    rbctx.fillStyle = `rgb(${g},${g},${g})`;
    rbctx.fillRect(x, y, 2, 2);
  }
  const roadBump = new THREE.CanvasTexture(rbc);
  roadBump.wrapS = THREE.RepeatWrapping;
  roadBump.wrapT = THREE.RepeatWrapping;
  disposables.push(roadBump);

  // 2. Terrain micro-relief bump map
  const [tbc, tbctx] = makeCanvas(256, 256);
  tbctx.fillStyle = '#808080';
  tbctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const x = (i * 37) % 256;
    const y = (i * 89) % 256;
    const s = 1 + (i % 5);
    const g = 78 + (i % 96);
    tbctx.fillStyle = `rgba(${g},${g},${g},0.45)`;
    tbctx.fillRect(x, y, s, s);
  }
  const terrainBump = new THREE.CanvasTexture(tbc);
  terrainBump.wrapS = THREE.RepeatWrapping;
  terrainBump.wrapT = THREE.RepeatWrapping;
  terrainBump.repeat.set(40, 40);
  disposables.push(terrainBump);

  // 3. Azerbaijani limestone masonry (Shusha fortress / Maiden Tower / buildings)
  const [sc, sctx] = makeCanvas(256, 256);
  sctx.fillStyle = '#cfc2ab';
  sctx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : 24;
    for (let x = -24; x < 280; x += 48) {
      const shade = 185 + ((r * 13 + x * 7) & 31);
      sctx.fillStyle = `rgb(${shade},${shade - 12},${shade - 30})`;
      sctx.fillRect(x + offset + 2, r * rh + 2, 44, rh - 4);
    }
  }
  const stoneAlbedo = new THREE.CanvasTexture(sc);
  stoneAlbedo.wrapS = THREE.RepeatWrapping;
  stoneAlbedo.wrapT = THREE.RepeatWrapping;
  stoneAlbedo.colorSpace = THREE.SRGBColorSpace;
  stoneAlbedo.anisotropy = maxAniso;
  disposables.push(stoneAlbedo);

  const [sbc, sbctx] = makeCanvas(256, 256);
  sbctx.fillStyle = '#a0a0a0';
  sbctx.fillRect(0, 0, 256, 256);
  sbctx.strokeStyle = '#383838';
  sbctx.lineWidth = 3;
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    sbctx.beginPath();
    sbctx.moveTo(0, y);
    sbctx.lineTo(256, y);
    sbctx.stroke();
    const offset = r % 2 === 0 ? 0 : 24;
    for (let x = offset; x < 256; x += 48) {
      sbctx.beginPath();
      sbctx.moveTo(x, y);
      sbctx.lineTo(x, y + rh);
      sbctx.stroke();
    }
  }
  const stoneBump = new THREE.CanvasTexture(sbc);
  stoneBump.wrapS = THREE.RepeatWrapping;
  stoneBump.wrapT = THREE.RepeatWrapping;
  disposables.push(stoneBump);

  // 4. Soft radial contact shadow disc
  const [csc, csctx] = makeCanvas(128, 128);
  const grad = csctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  csctx.fillStyle = grad;
  csctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(csc);
  disposables.push(contactShadow);

  // 5. Tire chevron tread bump map (linear)
  const [ttc, ttctx] = makeCanvas(256, 256);
  ttctx.fillStyle = '#303030';
  ttctx.fillRect(0, 0, 256, 256);
  ttctx.fillStyle = '#d8d8d8';
  for (let y = 0; y < 256; y += 24) {
    // Left tread lug angled
    ttctx.beginPath();
    ttctx.moveTo(12, y);
    ttctx.lineTo(118, y + 10);
    ttctx.lineTo(118, y + 20);
    ttctx.lineTo(12, y + 10);
    ttctx.closePath();
    ttctx.fill();
    // Right tread lug staggered
    ttctx.beginPath();
    ttctx.moveTo(244, y + 8);
    ttctx.lineTo(138, y + 18);
    ttctx.lineTo(138, y + 28);
    ttctx.lineTo(244, y + 18);
    ttctx.closePath();
    ttctx.fill();
  }
  const tireTreadBump = new THREE.CanvasTexture(ttc);
  tireTreadBump.wrapS = THREE.RepeatWrapping;
  tireTreadBump.wrapT = THREE.RepeatWrapping;
  tireTreadBump.repeat.set(1, 5);
  disposables.push(tireTreadBump);

  // 6. Radiator honeycomb grille texture
  const [grc, grctx] = makeCanvas(256, 128);
  grctx.fillStyle = '#0f1216';
  grctx.fillRect(0, 0, 256, 128);
  grctx.strokeStyle = '#3b424c';
  grctx.lineWidth = 3;
  for (let y = 8; y < 128; y += 16) {
    grctx.beginPath();
    grctx.moveTo(0, y);
    grctx.lineTo(256, y);
    grctx.stroke();
  }
  for (let x = 0; x < 256; x += 22) {
    grctx.beginPath();
    grctx.moveTo(x, 0);
    grctx.lineTo(x + 12, 128);
    grctx.stroke();
    grctx.beginPath();
    grctx.moveTo(x + 12, 0);
    grctx.lineTo(x, 128);
    grctx.stroke();
  }
  // Chrome horizontal center louver bars
  grctx.fillStyle = '#9aa3af';
  grctx.fillRect(10, 34, 236, 7);
  grctx.fillRect(10, 62, 236, 7);
  grctx.fillRect(10, 90, 236, 7);
  const grilleAlbedo = new THREE.CanvasTexture(grc);
  grilleAlbedo.colorSpace = THREE.SRGBColorSpace;
  grilleAlbedo.anisotropy = maxAniso;
  disposables.push(grilleAlbedo);

  // 7. Authentic Azerbaijani License Plate (AZ 90-AA-777)
  const [plc, plctx] = makeCanvas(256, 64);
  plctx.fillStyle = '#f2f3f5';
  plctx.fillRect(0, 0, 256, 64);
  plctx.strokeStyle = '#181c22';
  plctx.lineWidth = 4;
  plctx.strokeRect(2, 2, 252, 60);
  // Subtle tricolor strip + AZ badge
  plctx.fillStyle = '#0092bc';
  plctx.fillRect(6, 6, 36, 17);
  plctx.fillStyle = '#e4002b';
  plctx.fillRect(6, 23, 36, 18);
  plctx.fillStyle = '#00af66';
  plctx.fillRect(6, 41, 36, 17);
  plctx.fillStyle = '#ffffff';
  plctx.font = 'bold 14px sans-serif';
  plctx.fillText('AZ', 12, 54);
  plctx.fillStyle = '#11151b';
  plctx.font = 'bold 34px monospace';
  plctx.fillText('90-AZ-777', 50, 45);
  const plateAlbedo = new THREE.CanvasTexture(plc);
  plateAlbedo.colorSpace = THREE.SRGBColorSpace;
  plateAlbedo.anisotropy = maxAniso;
  disposables.push(plateAlbedo);

  // 8. Body panel seam & armor rivet bump map (linear)
  const [pbc, pbctx] = makeCanvas(512, 512);
  pbctx.fillStyle = '#9e9e9e';
  pbctx.fillRect(0, 0, 512, 512);
  pbctx.strokeStyle = '#303030';
  pbctx.lineWidth = 4;
  pbctx.strokeRect(20, 20, 472, 472);
  pbctx.beginPath();
  pbctx.moveTo(256, 20);
  pbctx.lineTo(256, 492);
  pbctx.moveTo(20, 236);
  pbctx.lineTo(492, 236);
  pbctx.stroke();
  // Subtle bolted armor rivets along seams
  pbctx.fillStyle = '#d4d4d4';
  for (let i = 44; i < 480; i += 44) {
    pbctx.beginPath();
    pbctx.arc(i, 36, 4, 0, Math.PI * 2);
    pbctx.arc(i, 476, 4, 0, Math.PI * 2);
    pbctx.arc(36, i, 4, 0, Math.PI * 2);
    pbctx.arc(476, i, 4, 0, Math.PI * 2);
    pbctx.fill();
  }
  const panelBump = new THREE.CanvasTexture(pbc);
  panelBump.wrapS = THREE.RepeatWrapping;
  panelBump.wrapT = THREE.RepeatWrapping;
  disposables.push(panelBump);

  // 9. Steel Tank Track Links Albedo & Bump
  const [trc, trctx] = makeCanvas(256, 256);
  trctx.fillStyle = '#1f2124';
  trctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    trctx.fillStyle = '#34373b';
    trctx.fillRect(10, y + 4, 108, 22);
    trctx.fillRect(138, y + 4, 108, 22);
    trctx.fillStyle = '#4c4f54';
    trctx.fillRect(20, y + 8, 88, 6);
    trctx.fillRect(148, y + 8, 88, 6);
    // Steel center guide horn & pins
    trctx.fillStyle = '#121315';
    trctx.fillRect(120, y, 16, 32);
    trctx.fillStyle = '#6c6860';
    trctx.fillRect(0, y + 12, 256, 4);
  }
  const trackAlbedo = new THREE.CanvasTexture(trc);
  trackAlbedo.wrapS = THREE.RepeatWrapping;
  trackAlbedo.wrapT = THREE.RepeatWrapping;
  trackAlbedo.repeat.set(1, 6);
  trackAlbedo.colorSpace = THREE.SRGBColorSpace;
  trackAlbedo.anisotropy = maxAniso;
  disposables.push(trackAlbedo);

  const [trbc, trbctx] = makeCanvas(256, 256);
  trbctx.fillStyle = '#303030';
  trbctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    trbctx.fillStyle = '#e4e4e4';
    trbctx.fillRect(10, y + 4, 108, 22);
    trbctx.fillRect(138, y + 4, 108, 22);
  }
  const trackBump = new THREE.CanvasTexture(trbc);
  trackBump.wrapS = THREE.RepeatWrapping;
  trackBump.wrapT = THREE.RepeatWrapping;
  trackBump.repeat.set(1, 6);
  disposables.push(trackBump);

  // 10. High-detail Projector LED Headlight Lens Texture
  const [hlc, hlctx] = makeCanvas(128, 128);
  const hlGrad = hlctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  hlGrad.addColorStop(0, '#ffffff');
  hlGrad.addColorStop(0.35, '#fff4cf');
  hlGrad.addColorStop(0.7, '#d8e6ff');
  hlGrad.addColorStop(1, '#262d38');
  hlctx.fillStyle = hlGrad;
  hlctx.fillRect(0, 0, 128, 128);
  hlctx.strokeStyle = 'rgba(255,255,255,0.6)';
  hlctx.lineWidth = 3;
  hlctx.beginPath();
  hlctx.arc(64, 64, 42, 0, Math.PI * 2);
  hlctx.stroke();
  const headlightAlbedo = new THREE.CanvasTexture(hlc);
  headlightAlbedo.colorSpace = THREE.SRGBColorSpace;
  disposables.push(headlightAlbedo);

  // 10b. Soft Organic Terrain Albedo (subtle meadow/soil tonal variation — multiplies biome vertex color!)
  const [terc, terctx] = makeCanvas(512, 512);
  terctx.fillStyle = '#e2e4da';
  terctx.fillRect(0, 0, 512, 512);
  // Broad soft organic tonal patches (no pixelated dots or hard edges)
  for (let i = 0; i < 420; i++) {
    const px = (i * 173 + Math.floor(i / 24) * 53) % 512;
    const py = (i * 257 + Math.floor(i / 19) * 37) % 512;
    const rad = 22 + (i % 44);
    const rg = terctx.createRadialGradient(px, py, 2, px, py, rad);
    const tint = i % 3 === 0 ? 'rgba(135,146,118,0.16)' : i % 3 === 1 ? 'rgba(248,244,228,0.14)' : 'rgba(164,156,128,0.13)';
    rg.addColorStop(0, tint);
    rg.addColorStop(1, 'rgba(226,228,218,0)');
    terctx.fillStyle = rg;
    terctx.beginPath();
    terctx.arc(px, py, rad, 0, Math.PI * 2);
    terctx.fill();
  }
  // Fine subtle grass grain strokes
  terctx.lineWidth = 1.2;
  for (let i = 0; i < 2400; i++) {
    const gx = (i * 97 + Math.floor(i / 64) * 29) % 512;
    const gy = (i * 193 + Math.floor(i / 48) * 41) % 512;
    const len = 4 + (i % 7);
    terctx.strokeStyle = i % 2 === 0 ? 'rgba(105,118,88,0.18)' : 'rgba(242,240,224,0.16)';
    terctx.beginPath();
    terctx.moveTo(gx, gy);
    terctx.lineTo(gx + ((i % 3) - 1) * 2, gy - len);
    terctx.stroke();
  }
  const terrainAlbedo = new THREE.CanvasTexture(terc);
  terrainAlbedo.wrapS = THREE.RepeatWrapping;
  terrainAlbedo.wrapT = THREE.RepeatWrapping;
  terrainAlbedo.repeat.set(26, 26);
  terrainAlbedo.colorSpace = THREE.SRGBColorSpace;
  terrainAlbedo.anisotropy = maxAniso;
  disposables.push(terrainAlbedo);

  // 10c. Azerbaijani Building Facade Albedo (limestone blocks + window grids + warm interior hints)
  const [bfc, bfctx] = makeCanvas(256, 256);
  bfctx.fillStyle = '#ddd3c0';
  bfctx.fillRect(0, 0, 256, 256);
  // Subtle masonry horizontal bands
  for (let y = 0; y < 256; y += 64) {
    bfctx.fillStyle = '#c4b8a2';
    bfctx.fillRect(0, y, 256, 6);
    bfctx.fillStyle = '#ede5d6';
    bfctx.fillRect(0, y + 6, 256, 3);
  }
  // Recessed glass window grid (4 rows x 4 columns)
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const wx = 14 + col * 60;
      const wy = 16 + row * 64;
      // Stone window sill & frame
      bfctx.fillStyle = '#8b8272';
      bfctx.fillRect(wx - 3, wy - 2, 42, 40);
      bfctx.fillStyle = '#6c6558';
      bfctx.fillRect(wx - 5, wy + 38, 46, 5);
      // Glass pane (occasional warm amber lit room)
      const lit = (row * 7 + col * 11) % 5 === 0;
      bfctx.fillStyle = lit ? '#c49b5c' : '#26384d';
      bfctx.fillRect(wx, wy, 36, 36);
      // Crisp sky reflection diagonal highlight + mullion cross
      bfctx.fillStyle = lit ? 'rgba(255,240,190,0.35)' : 'rgba(130,175,215,0.28)';
      bfctx.fillRect(wx + 2, wy + 2, 16, 32);
      bfctx.fillStyle = '#ddd3c0';
      bfctx.fillRect(wx + 17, wy, 2, 36);
      bfctx.fillRect(wx, wy + 17, 36, 2);
    }
  }
  const buildingFacadeAlbedo = new THREE.CanvasTexture(bfc);
  buildingFacadeAlbedo.wrapS = THREE.RepeatWrapping;
  buildingFacadeAlbedo.wrapT = THREE.RepeatWrapping;
  buildingFacadeAlbedo.colorSpace = THREE.SRGBColorSpace;
  buildingFacadeAlbedo.anisotropy = maxAniso;
  disposables.push(buildingFacadeAlbedo);

  // 10d. Terracotta Roof Shingle Texture
  const [rtc, rtctx] = makeCanvas(128, 128);
  rtctx.fillStyle = '#8e4532';
  rtctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    const off = (y / 16) % 2 === 0 ? 0 : 8;
    for (let x = -8; x < 136; x += 16) {
      const sh = (x * 7 + y * 13) & 15;
      rtctx.fillStyle = `rgb(${132 + sh},${60 + (sh >> 1)},${44 + (sh >> 2)})`;
      rtctx.fillRect(x + off + 1, y + 1, 14, 14);
    }
  }
  const roofTileAlbedo = new THREE.CanvasTexture(rtc);
  roofTileAlbedo.wrapS = THREE.RepeatWrapping;
  roofTileAlbedo.wrapT = THREE.RepeatWrapping;
  roofTileAlbedo.colorSpace = THREE.SRGBColorSpace;
  disposables.push(roofTileAlbedo);

  // 10e. Woody Tree Bark Texture
  const [bkc, bkctx] = makeCanvas(128, 128);
  bkctx.fillStyle = '#4c3828';
  bkctx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 6) {
    bkctx.fillStyle = x % 12 === 0 ? '#38271b' : '#5e4733';
    bkctx.fillRect(x, 0, 3, 128);
  }
  const barkAlbedo = new THREE.CanvasTexture(bkc);
  barkAlbedo.wrapS = THREE.RepeatWrapping;
  barkAlbedo.wrapT = THREE.RepeatWrapping;
  barkAlbedo.colorSpace = THREE.SRGBColorSpace;
  disposables.push(barkAlbedo);

  // 10f. Caspian Sea Water Ripple Albedo (scrolls gently)
  const [wtc, wtctx] = makeCanvas(256, 256);
  wtctx.fillStyle = '#185478';
  wtctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const wx = (i * 61) % 256;
    const wy = (i * 113) % 256;
    const wl = 18 + (i % 34);
    wtctx.fillStyle = i % 3 === 0 ? 'rgba(130,200,235,0.22)' : 'rgba(10,45,70,0.25)';
    wtctx.fillRect(wx, wy, wl, 2 + (i % 3));
  }
  const waterAlbedo = new THREE.CanvasTexture(wtc);
  waterAlbedo.wrapS = THREE.RepeatWrapping;
  waterAlbedo.wrapT = THREE.RepeatWrapping;
  waterAlbedo.repeat.set(14, 24);
  waterAlbedo.colorSpace = THREE.SRGBColorSpace;
  disposables.push(waterAlbedo);

  // 11. High-Res Camouflage canvas textures (512x512 crisp digital/organic military camo)
  const camoTextures: Record<string, THREE.CanvasTexture> = {};
  const palettes: Record<string, string[]> = {
    karabakh: ['#48563f', '#2f3829', '#6b6043', '#232820'],
    forest: ['#23412b', '#3a5936', '#17271c', '#544a32'],
    desert: ['#b89c72', '#8f7450', '#d4bd97', '#5c4b36'],
    urban: ['#252a32', '#3d4550', '#16191e', '#555d69'],
    police: ['#18263b', '#e8ecef', '#101928', '#22457a'],
  };
  for (const [key, colors] of Object.entries(palettes)) {
    const [cc, cctx] = makeCanvas(512, 512);
    cctx.fillStyle = colors[0];
    cctx.fillRect(0, 0, 512, 512);
    if (key === 'police') {
      cctx.fillStyle = colors[1];
      cctx.fillRect(0, 176, 512, 160);
      cctx.fillStyle = '#0e6bb8';
      cctx.fillRect(0, 320, 512, 32);
      cctx.fillStyle = '#d1262e';
      cctx.fillRect(0, 152, 512, 24);
    } else {
      for (let i = 0; i < 68; i++) {
        cctx.fillStyle = colors[1 + (i % 3)];
        cctx.beginPath();
        const px = (i * 97) % 512;
        const py = (i * 151) % 512;
        const rx = 28 + (i % 56);
        const ry = 20 + ((i * 13) % 44);
        cctx.ellipse(px, py, rx, ry, (i % 7) * 0.45, 0, Math.PI * 2);
        cctx.fill();
      }
      // Subtle pixel/grit weathering flecks
      for (let i = 0; i < 320; i++) {
        cctx.fillStyle = i % 2 === 0 ? 'rgba(20,22,18,0.12)' : 'rgba(220,210,180,0.08)';
        cctx.fillRect((i * 137) % 512, (i * 223) % 512, 6, 6);
      }
    }
    const tex = new THREE.CanvasTexture(cc);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(0.32, 0.32);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    camoTextures[key] = tex;
    disposables.push(tex);
  }

  return {
    roadAlbedo,
    roadBump,
    terrainBump,
    stoneAlbedo,
    stoneBump,
    contactShadow,
    tireTreadBump,
    grilleAlbedo,
    plateAlbedo,
    panelBump,
    trackAlbedo,
    trackBump,
    headlightAlbedo,
    terrainAlbedo,
    buildingFacadeAlbedo,
    roofTileAlbedo,
    barkAlbedo,
    waterAlbedo,
    camoTextures,
    dispose: () => {
      disposables.forEach((t) => t.dispose());
    },
  };
}

// Create dynamic gauge cluster texture for FPS cockpit
export function createCockpitGaugeTexture(): {
  texture: THREE.CanvasTexture;
  draw: (speedKmh: number, rpm: number, gear: number, fuelPct: number, diffLock: boolean, lowRange: boolean) => void;
} {
  const [c, ctx] = makeCanvas(512, 160);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;

  const draw = (
    speedKmh: number,
    rpm: number,
    gear: number,
    fuelPct: number,
    diffLock: boolean,
    lowRange: boolean,
  ) => {
    ctx.fillStyle = '#0c1015';
    ctx.fillRect(0, 0, 512, 160);

    // Subtle amber bezel lines
    ctx.strokeStyle = 'rgba(224,159,62,0.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 504, 152);

    // Left RPM arc bar
    const rpmPct = Math.max(0, Math.min(1, rpm / 8000));
    ctx.fillStyle = '#1f2630';
    ctx.fillRect(28, 108, 150, 14);
    ctx.fillStyle = rpmPct > 0.82 ? '#dc4c3f' : '#e09f3e';
    ctx.fillRect(28, 108, 150 * rpmPct, 14);

    ctx.fillStyle = '#a8b0bc';
    ctx.font = '600 16px sans-serif';
    ctx.fillText('RPM', 28, 42);
    ctx.fillStyle = '#f4f1ea';
    ctx.font = '700 32px monospace';
    ctx.fillText(`${Math.round(rpm)}`, 28, 86);

    // Center Digital Speed
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4f1ea';
    ctx.font = '700 66px monospace';
    ctx.fillText(`${Math.round(speedKmh)}`, 256, 92);
    ctx.fillStyle = '#e09f3e';
    ctx.font = '600 16px sans-serif';
    ctx.fillText('KM/S', 256, 124);

    // Right Gear & Flags
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e09f3e';
    ctx.font = '700 44px monospace';
    ctx.fillText(gear === -1 ? 'R' : gear === 0 ? 'N' : `D${gear}`, 484, 72);

    ctx.font = '600 14px sans-serif';
    ctx.fillStyle = diffLock ? '#4ade80' : '#4a5568';
    ctx.fillText('DIFF', 420, 114);
    ctx.fillStyle = lowRange ? '#fbbf24' : '#4a5568';
    ctx.fillText('LOW', 484, 114);

    // Fuel bar bottom
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1f2630';
    ctx.fillRect(340, 128, 144, 10);
    ctx.fillStyle = fuelPct < 0.2 ? '#dc4c3f' : '#4ade80';
    ctx.fillRect(340, 128, 144 * Math.max(0, Math.min(1, fuelPct)), 10);

    texture.needsUpdate = true;
  };

  draw(0, 850, 1, 1, false, false);
  return { texture, draw };
}

// Crisp GPS/Navigation infotainment screen texture for FPS passenger cockpit
export function createInfotainmentTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 224);
  const bg = ctx.createLinearGradient(0, 0, 512, 224);
  bg.addColorStop(0, '#0f1722');
  bg.addColorStop(1, '#142030');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 224);

  // Subtle top status bar
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(0, 0, 512, 28);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 14px sans-serif';
  ctx.fillText('14:32  ·  NAVİQASİYA', 14, 19);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('24°C  ·  AZ', 498, 19);

  // Stylized map grid lines
  ctx.strokeStyle = 'rgba(148,163,184,0.12)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx < 350; gx += 40) {
    ctx.beginPath(); ctx.moveTo(gx, 28); ctx.lineTo(gx, 224); ctx.stroke();
  }
  for (let gy = 28; gy < 224; gy += 36) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(350, gy); ctx.stroke();
  }

  // Secondary road network lines
  ctx.strokeStyle = 'rgba(100,116,139,0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(20, 185); ctx.lineTo(130, 140); ctx.lineTo(255, 162); ctx.lineTo(340, 118);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(130, 140); ctx.lineTo(185, 55); ctx.lineTo(295, 72);
  ctx.stroke();

  // Active illuminated GPS route line
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(64, 200); ctx.lineTo(130, 140); ctx.lineTo(212, 110); ctx.lineTo(302, 74);
  ctx.stroke();

  // Player GPS arrow marker
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(130, 140, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f1722';
  ctx.beginPath();
  ctx.arc(130, 140, 4, 0, Math.PI * 2);
  ctx.fill();

  // Right-side telemetry panel
  ctx.fillStyle = 'rgba(15,23,34,0.85)';
  ctx.fillRect(352, 28, 160, 196);
  ctx.strokeStyle = 'rgba(148,163,184,0.18)';
  ctx.beginPath(); ctx.moveTo(352, 28); ctx.lineTo(352, 224); ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 12px sans-serif';
  ctx.fillText('MƏNTƏQƏ', 368, 60);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 20px sans-serif';
  ctx.fillText('QARABAĞ', 368, 86);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '600 14px monospace';
  ctx.fillText('M-2 / R-41', 368, 110);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 12px sans-serif';
  ctx.fillText('RADIO · AZ FM', 368, 152);
  ctx.fillStyle = '#4ade80';
  ctx.fillRect(368, 166, 92, 6);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(460, 166, 36, 6);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
