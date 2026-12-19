import * as THREE from 'three';
import { ProceduralTexturePack } from './textures';
import {
  CASPIAN_COAST_X,
  getRegionAt,
  getRoadDistance,
  groundHeightAt,
  REGIONS,
  ROAD_HALF_WIDTH,
  ROAD_SEGMENTS,
  TUNNELS,
  WINCH_ANCHORS,
  WORLD_HALF_H,
  WORLD_HALF_W,
} from './worldData';

export interface WorldVisuals {
  group: THREE.Group;
  roadMaterial: THREE.MeshStandardMaterial;
  seaMaterial: THREE.MeshStandardMaterial;
  windTurbineBlades: THREE.Object3D[];
  checkpointBeacon: THREE.Group;
  uavGroup: THREE.Group;
  uavRotors: THREE.Object3D[];
  allyRigs: THREE.Group[];
  targetMarkersGroup: THREE.Group;
  cloudsGroup: THREE.Group;
  cloudMaterial: THREE.MeshBasicMaterial;
  skyUniforms: {
    topColor: { value: THREE.Color };
    horizonColor: { value: THREE.Color };
    sunDir: { value: THREE.Vector3 };
    sunColor: { value: THREE.Color };
  };
  dispose: () => void;
}

export function buildAzerbaijanWorld(textures: ProceduralTexturePack): WorldVisuals {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  const group = new THREE.Group();
  const windTurbineBlades: THREE.Object3D[] = [];

  // 0. Atmospheric Gradient Sky Dome + Glowing Sun Disc + Drifting Layered Clouds
  const skyUniforms = {
    topColor: { value: new THREE.Color(0x3a72a8) },
    horizonColor: { value: new THREE.Color(0xdcc39e) },
    sunDir: { value: new THREE.Vector3(0.45, 0.35, -0.82).normalize() },
    sunColor: { value: new THREE.Color(0xffe6b3) },
  };
  const skyGeo = track(new THREE.SphereGeometry(980, 24, 16));
  const skyMat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(vWorldPos.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, topColor, pow(h, 0.58));
          float sunAmt = max(dot(normalize(vWorldPos), normalize(sunDir)), 0.0);
          col += sunColor * pow(sunAmt, 14.0) * 0.32;
          col += sunColor * smoothstep(0.9965, 0.9992, sunAmt) * 0.95;
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  const cloudsGroup = new THREE.Group();
  const cloudMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf6f1e7,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );
  const cloudPuffGeo = track(new THREE.SphereGeometry(1, 8, 6));
  for (let i = 0; i < 24; i++) {
    const cg = new THREE.Group();
    const ang = (i / 24) * Math.PI * 2;
    const dist = 140 + (i % 5) * 95;
    cg.position.set(Math.cos(ang) * dist, 96 + (i % 4) * 16, Math.sin(ang) * dist);
    for (let p = 0; p < 3; p++) {
      const puff = new THREE.Mesh(cloudPuffGeo, cloudMat);
      puff.position.set((p - 1) * 20, (p === 1 ? 5 : 0), (p % 2) * 8);
      puff.scale.set(22 + (i % 3) * 8, 6.5 + (p === 1 ? 4 : 0), 14 + (i % 2) * 6);
      cg.add(puff);
    }
    cloudsGroup.add(cg);
  }
  group.add(cloudsGroup);

  // 1. High-Resolution Seamless Azerbaijan Terrain Mesh with Biome + Slope Cliff Vertex Colors & Organic Albedo
  const terrainW = WORLD_HALF_W * 2 + 460;
  const terrainH = WORLD_HALF_H * 2 + 460;
  const segX = 164;
  const segZ = 140;
  const tGeo = track(new THREE.PlaneGeometry(terrainW, terrainH, segX, segZ));
  tGeo.rotateX(-Math.PI / 2);

  const pos = tGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = groundHeightAt(x, z);
    pos.setY(i, y);

    // Sample terrain slope so steep mountain faces reveal rugged limestone/slate cliffs!
    const slopeX = groundHeightAt(x + 3.5, z) - y;
    const slopeZ = groundHeightAt(x, z + 3.5) - y;
    const slope = Math.hypot(slopeX, slopeZ) / 3.5;

    const reg = getRegionAt(x, z);
    if (x > CASPIAN_COAST_X - 24) {
      // Caspian sandy coast
      c.setHex(0xcab286);
    } else if (y > 27 || reg.id === 'kelbajar') {
      // Snow-capped Murovdağ / high Karabakh
      c.setHex(y > 32 ? 0xeaf0f6 : slope > 0.36 ? 0x6f747c : 0xa5b0bc);
    } else if (slope > 0.44) {
      // Dramatic Caucasus rocky cliff faces
      c.setHex(reg.id === 'nakhchivan' ? 0x8a5d42 : 0x6e6a60);
    } else if (reg.zone === 'south') {
      // Lush Hirkan forest & Lerik moss
      c.setHex(reg.id === 'lerik' ? 0x3a5c34 : 0x2c6134);
    } else if (reg.id === 'nakhchivan' || reg.id === 'qobustan' || reg.id === 'jabrayil') {
      // Arid terracotta / sandstone highlands
      c.setHex(reg.id === 'nakhchivan' ? 0xa37454 : 0xaa926b);
    } else if (reg.zone === 'north') {
      // Greater Caucasus forested foothills
      c.setHex(0x3f663a);
    } else if (reg.id === 'agdam' || reg.id === 'aran') {
      // Sunlit Karabakh & Aran steppe plains
      c.setHex(0x6f7b3e);
    } else if (reg.id === 'baku') {
      // Absheron steppe limestone
      c.setHex(0x94866a);
    } else {
      c.setHex(0x526935);
    }

    // Multi-frequency organic variation so hills & valleys have natural meadow patchiness
    const noise =
      0.82 +
      (Math.sin(x * 0.09) * Math.cos(z * 0.08) + 1) * 0.11 +
      (Math.sin(x * 0.24 + z * 0.17) + 1) * 0.05;
    c.multiplyScalar(noise);

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  tGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  tGeo.computeVertexNormals();

  const tMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: textures.terrainAlbedo,
      bumpMap: textures.terrainBump,
      bumpScale: 0.48,
      roughness: 0.90,
      metalness: 0.03,
    }),
  );
  const terrain = new THREE.Mesh(tGeo, tMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  // 2. Animated Caspian Sea Water Plane + Baku Coastal Seawall Promenade
  const seaGeo = track(new THREE.PlaneGeometry(680, terrainH + 260, 1, 1));
  seaGeo.rotateX(-Math.PI / 2);
  const seaMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0x1b5c80,
      map: textures.waterAlbedo,
      roughness: 0.16,
      metalness: 0.42,
      transparent: true,
      opacity: 0.92,
    }),
  );
  const sea = new THREE.Mesh(seaGeo, seaMaterial);
  sea.position.set(CASPIAN_COAST_X + 330, -0.35, 0);
  group.add(sea);

  // Baku Caspian Boulevard stone embankment seawall
  const seawall = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.5, 4.2, 165)),
    track(new THREE.MeshStandardMaterial({ map: textures.stoneAlbedo, roughness: 0.85 })),
  );
  seawall.position.set(CASPIAN_COAST_X - 4, 0.2, -32);
  group.add(seawall);

  // 3. Highway Ribbon Network (upward-facing winding + 3-vertex crown sitting cleanly above terrain)
  const roadMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.roadAlbedo,
      bumpMap: textures.roadBump,
      bumpScale: 0.12,
      roughness: 0.72,
      metalness: 0.08,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    }),
  );

  for (const [x1, z1, x2, z2] of ROAD_SEGMENTS) {
    const segLen = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(10, Math.ceil(segLen / 4.5));
    const dx = (x2 - x1) / segLen;
    const dz = (z2 - z1) / segLen;
    const rx = -dz * ROAD_HALF_WIDTH;
    const rz = dx * ROAD_HALF_WIDTH;

    const verts: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const cx = x1 + (x2 - x1) * t;
      const cz = z1 + (z2 - z1) * t;
      const hL = groundHeightAt(cx + rx, cz + rz);
      const hC = groundHeightAt(cx, cz);
      const hR = groundHeightAt(cx - rx, cz - rz);

      verts.push(cx + rx, hL + 0.12, cz + rz);
      verts.push(cx, hC + 0.18, cz);
      verts.push(cx - rx, hR + 0.12, cz - rz);
      const vCoord = (t * segLen) / 14;
      uvs.push(0, vCoord, 0.5, vCoord, 1, vCoord);

      if (s < steps) {
        const b = s * 3;
        // Upward-facing (+Y) CCW winding
        indices.push(b, b + 3, b + 1, b + 1, b + 3, b + 4);
        indices.push(b + 1, b + 4, b + 2, b + 2, b + 4, b + 5);
      }
    }

    const rGeo = track(new THREE.BufferGeometry());
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    rGeo.setIndex(indices);
    rGeo.computeVertexNormals();
    const rMesh = new THREE.Mesh(rGeo, roadMaterial);
    rMesh.receiveShadow = true;
    group.add(rMesh);
  }

  // 3b. Highway Guardrail Reflector Posts & Streetlight Poles along corridors
  const postPositions: [number, number, number][] = [];
  const lampPositions: [number, number, number][] = [];
  for (const [x1, z1, x2, z2] of ROAD_SEGMENTS) {
    const segLen = Math.hypot(x2 - x1, z2 - z1);
    const dx = (x2 - x1) / segLen;
    const dz = (z2 - z1) / segLen;
    const rx = -dz * (ROAD_HALF_WIDTH + 0.85);
    const rz = dx * (ROAD_HALF_WIDTH + 0.85);
    const stepCount = Math.floor(segLen / 18);
    for (let s = 1; s < stepCount; s++) {
      const px = x1 + (x2 - x1) * (s / stepCount);
      const pz = z1 + (z2 - z1) * (s / stepCount);
      for (const side of [-1, 1]) {
        const x = px + rx * side;
        const z = pz + rz * side;
        postPositions.push([x, groundHeightAt(x, z), z]);
      }
      if (s % 2 === 0 && (Math.hypot(px - 285, pz + 45) < 110 || Math.hypot(px + 40, pz - 10) < 95 || Math.hypot(px + 115, pz - 45) < 85)) {
        const lx = px + rx * 1.18;
        const lz = pz + rz * 1.18;
        lampPositions.push([lx, groundHeightAt(lx, lz), lz]);
      }
    }
  }
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  if (postPositions.length > 0) {
    const postGeo = track(new THREE.BoxGeometry(0.14, 0.78, 0.14));
    const postMat = track(new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.65, metalness: 0.35 }));
    const posts = new THREE.InstancedMesh(postGeo, postMat, postPositions.length);
    postPositions.forEach(([x, y, z], i) => {
      dummy.position.set(x, y + 0.42, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      posts.setMatrixAt(i, dummy.matrix);
    });
    posts.instanceMatrix.needsUpdate = true;
    posts.computeBoundingSphere();
    group.add(posts);
  }
  if (lampPositions.length > 0) {
    const lPoleGeo = track(new THREE.CylinderGeometry(0.08, 0.12, 6.2, 6));
    const lHeadGeo = track(new THREE.BoxGeometry(0.55, 0.16, 0.35));
    const lPoleMat = track(new THREE.MeshStandardMaterial({ color: 0x2c333b, roughness: 0.5, metalness: 0.7 }));
    const lHeadMat = track(new THREE.MeshBasicMaterial({ color: 0xffe49e }));
    const lPoles = new THREE.InstancedMesh(lPoleGeo, lPoleMat, lampPositions.length);
    const lHeads = new THREE.InstancedMesh(lHeadGeo, lHeadMat, lampPositions.length);
    lampPositions.forEach(([x, y, z], i) => {
      dummy.position.set(x, y + 3.1, z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lPoles.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, y + 6.25, z);
      dummy.updateMatrix();
      lHeads.setMatrixAt(i, dummy.matrix);
    });
    lPoles.instanceMatrix.needsUpdate = true;
    lHeads.instanceMatrix.needsUpdate = true;
    group.add(lPoles, lHeads);
  }

  // 4. Mountain Tunnels (Laçın & Murovdağ/Kəlbəcər)
  const concreteMat = track(new THREE.MeshStandardMaterial({ color: 0x5c6066, roughness: 0.88 }));
  for (const t of TUNNELS) {
    const len = Math.hypot(t.x2 - t.x1, t.z2 - t.z1);
    const midX = (t.x1 + t.x2) / 2;
    const midZ = (t.z1 + t.z2) / 2;
    const midY = groundHeightAt(midX, midZ);
    const angle = Math.atan2(t.x2 - t.x1, t.z2 - t.z1);

    const archGroup = new THREE.Group();
    const archGeo = track(new THREE.CylinderGeometry(t.halfWidth + 0.8, t.halfWidth + 0.8, len, 14, 1, true, 0, Math.PI));
    const archMat = track(new THREE.MeshStandardMaterial({ color: 0x4b4f54, roughness: 0.9, side: THREE.DoubleSide }));
    const arch = new THREE.Mesh(archGeo, archMat);
    arch.rotation.z = Math.PI / 2;
    arch.rotation.y = Math.PI / 2;
    arch.position.y = 0.2;
    archGroup.add(arch);

    // Portal stone rims
    const portalGeo = track(new THREE.BoxGeometry(t.halfWidth * 2.4, 2.2, 2.0));
    const p1 = new THREE.Mesh(portalGeo, concreteMat);
    p1.position.set(0, t.halfWidth + 0.6, len / 2);
    const p2 = p1.clone();
    p2.position.z = -len / 2;
    archGroup.add(p1, p2);

    archGroup.position.set(midX, midY, midZ);
    archGroup.rotation.y = angle;
    group.add(archGroup);
  }

  // 5. Iconic Azerbaijani Regional Landmarks (composite 3-10 part groups!)
  const stoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.stoneAlbedo,
      bumpMap: textures.stoneBump,
      bumpScale: 0.25,
      roughness: 0.82,
    }),
  );
  const glassTowerMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x1b3a5f,
      emissive: 0x0e2a4a,
      emissiveIntensity: 0.45,
      roughness: 0.14,
      metalness: 0.85,
      clearcoat: 1.0,
    }),
  );
  const goldDomeMat = track(
    new THREE.MeshStandardMaterial({ color: 0xc9a04e, roughness: 0.3, metalness: 0.85 }),
  );
  const roofTerracotta = track(new THREE.MeshStandardMaterial({ color: 0x8f4734, roughness: 0.8 }));

  // 5a. Baku: Flame Towers (3 iconic flame-curved towers placed cleanly off highways on Absheron ridge)
  const bakuFlameX = 256;
  const bakuFlameZ = -88;
  const bakuY = Math.min(
    groundHeightAt(bakuFlameX - 14, bakuFlameZ - 8),
    groundHeightAt(bakuFlameX + 14, bakuFlameZ + 8),
  );
  const flameGroup = new THREE.Group();
  const flameOffsets = [
    { x: 0, z: 0, h: 48, r: 0.2 },
    { x: 12, z: -8, h: 40, r: -0.3 },
    { x: -12, z: -6, h: 35, r: 0.45 },
  ];
  for (const ft of flameOffsets) {
    const fg = track(new THREE.ConeGeometry(5.6, ft.h, 12));
    const fm = new THREE.Mesh(fg, glassTowerMat);
    fm.position.set(ft.x, ft.h * 0.5 - 2.0, ft.z);
    fm.rotation.z = ft.r * 0.18;
    fm.castShadow = true;
    flameGroup.add(fm);
    const ribMat = track(new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.65 }));
    const rib = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, ft.h * 0.85, 1.0)), ribMat);
    rib.position.set(ft.x + 1.8, ft.h * 0.45 - 2.0, ft.z + 1.6);
    rib.rotation.z = ft.r * 0.20;
    flameGroup.add(rib);
    const tip = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 8, 2.6)), goldDomeMat);
    tip.position.set(ft.x - ft.r * 2.5, ft.h - 4, ft.z);
    flameGroup.add(tip);
  }
  flameGroup.position.set(bakuFlameX, bakuY, bakuFlameZ);
  group.add(flameGroup);

  // Iconic Absheron Oil Derrick Towers placed cleanly off Baku highways
  const derrickMat = track(new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.6, metalness: 0.7 }));
  for (const [ox, oz] of [[272, -112], [292, -120], [310, -105]]) {
    const dg = new THREE.Group();
    const lattice = new THREE.Mesh(track(new THREE.ConeGeometry(2.2, 13, 4, 1, true)), derrickMat);
    lattice.position.y = 6.5;
    const beam = new THREE.Mesh(track(new THREE.BoxGeometry(0.7, 0.5, 5.2)), goldDomeMat);
    beam.position.y = 12.8;
    dg.add(lattice, beam);
    dg.position.set(ox, groundHeightAt(ox, oz), oz);
    group.add(dg);
  }

  // Maiden Tower silhouette near coast
  const maidenY = groundHeightAt(308, -26);
  const maidenGroup = new THREE.Group();
  const mtBody = new THREE.Mesh(track(new THREE.CylinderGeometry(3.8, 4.4, 18, 16)), stoneMat);
  mtBody.position.y = 9;
  const mtButtress = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 16, 4.2)), stoneMat);
  mtButtress.position.set(3.2, 8, 0);
  maidenGroup.add(mtBody, mtButtress);
  maidenGroup.position.set(308, maidenY, -26);
  group.add(maidenGroup);

  // Absheron Wind Turbines
  const poleMat = track(new THREE.MeshStandardMaterial({ color: 0xe8ecee, roughness: 0.4, metalness: 0.2 }));
  const turbineCoords = [
    [252, -16],
    [268, -2],
    [245, 16],
    [262, -74],
    [278, -90],
  ];
  for (const [tx, tz] of turbineCoords) {
    const tg = new THREE.Group();
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.78, 22, 8)), poleMat);
    pole.position.y = 11;
    const hub = new THREE.Group();
    hub.position.set(0, 22, 0.9);
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 9.2, 0.16)), poleMat);
      blade.position.y = 4.6;
      const pivot = new THREE.Group();
      pivot.rotation.z = (b * Math.PI * 2) / 3;
      pivot.add(blade);
      hub.add(pivot);
    }
    tg.add(pole, hub);
    tg.position.set(tx, groundHeightAt(tx, tz), tz);
    group.add(tg);
    windTurbineBlades.push(hub);
  }

  // 5b. Shusha: Historic Fortress Walls & Twin Gates (deep stone skirt grounded into slope)
  const shushaY = groundHeightAt(-115, 45);
  const shushaWall = new THREE.Group();
  const wallLeft = new THREE.Mesh(track(new THREE.BoxGeometry(24, 18, 3.0)), stoneMat);
  wallLeft.position.set(-18, -0.2, -14);
  const wallRight = new THREE.Mesh(track(new THREE.BoxGeometry(24, 18, 3.0)), stoneMat);
  wallRight.position.set(18, -0.2, -14);
  const gateArch = new THREE.Mesh(track(new THREE.BoxGeometry(11, 3.6, 3.2)), stoneMat);
  gateArch.position.set(0, 8.2, -14);
  const t1 = new THREE.Mesh(track(new THREE.CylinderGeometry(2.8, 3.4, 21, 12)), stoneMat);
  t1.position.set(-6.5, 2.5, -14);
  const t2 = t1.clone();
  t2.position.x = 6.5;
  const shushaCap1 = new THREE.Mesh(track(new THREE.ConeGeometry(3.2, 3.2, 12)), roofTerracotta);
  shushaCap1.position.set(-6.5, 14.4, -14);
  const shushaCap2 = shushaCap1.clone();
  shushaCap2.position.x = 6.5;
  shushaWall.add(wallLeft, wallRight, gateArch, t1, t2, shushaCap1, shushaCap2);
  shushaWall.position.set(-115, shushaY, 45);
  shushaWall.rotation.y = Math.PI * 0.56;
  group.add(shushaWall);

  // 5c. Aghdam: Rebuilt Town Square & Iconic Twin-Minaret Mosque Landmark (24m clear of all highways)
  const mosqX = -86;
  const mosqZ = -16;
  const agdamMinY = Math.min(
    groundHeightAt(mosqX - 9, mosqZ - 7),
    groundHeightAt(mosqX + 9, mosqZ - 7),
    groundHeightAt(mosqX - 9, mosqZ + 7),
    groundHeightAt(mosqX + 9, mosqZ + 7),
  );
  const agdamLandmark = new THREE.Group();
  const mBase = new THREE.Mesh(track(new THREE.BoxGeometry(16, 17, 12)), stoneMat);
  mBase.position.y = -0.5;
  const mDome = new THREE.Mesh(track(new THREE.SphereGeometry(5.2, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2)), goldDomeMat);
  mDome.position.y = 8.0;
  const min1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.9, 1.4, 30, 12)), stoneMat);
  min1.position.set(-6.8, 7.5, -4.5);
  const min2 = min1.clone();
  min2.position.x = 6.8;
  const minCap1 = new THREE.Mesh(track(new THREE.ConeGeometry(1.1, 3.4, 12)), goldDomeMat);
  minCap1.position.set(-6.8, 24.0, -4.5);
  const minCap2 = minCap1.clone();
  minCap2.position.x = 6.8;
  agdamLandmark.add(mBase, mDome, min1, min2, minCap1, minCap2);
  agdamLandmark.position.set(mosqX, agdamMinY, mosqZ);
  group.add(agdamLandmark);

  // 5d. Detailed Azerbaijani Regional Towns & Cities (Windowed Facades + Terracotta Shingled Roofs!)
  const bldgGeo = track(new THREE.BoxGeometry(7.5, 6.2, 7.5));
  const bldgMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.buildingFacadeAlbedo,
      bumpMap: textures.stoneBump,
      bumpScale: 0.12,
      roughness: 0.72,
      metalness: 0.14,
    }),
  );
  const roofGeo = track(new THREE.ConeGeometry(6.1, 2.4, 4));
  const roofMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.roofTileAlbedo,
      roughness: 0.82,
    }),
  );
  const bldgCoords: [number, number, number][] = [];
  for (const reg of REGIONS) {
    const count = reg.id === 'baku' ? 26 : reg.isHighlight ? 8 : 4;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + 0.4;
      const dist = 24 + (i % 4) * 12;
      const bx = reg.x + Math.cos(ang) * dist;
      const bz = reg.z + Math.sin(ang) * dist;
      if (bx < CASPIAN_COAST_X - 18 && getRoadDistance(bx, bz) > ROAD_HALF_WIDTH + 6.5) {
        bldgCoords.push([bx, bz, reg.id === 'baku' ? 1.5 + (i % 4) * 1.1 : 0.85 + (i % 3) * 0.4]);
      }
    }
  }
  const bldgMesh = new THREE.InstancedMesh(bldgGeo, bldgMat, bldgCoords.length);
  const roofMesh = new THREE.InstancedMesh(roofGeo, roofMat, bldgCoords.length);
  bldgCoords.forEach(([bx, bz, sy], i) => {
    const minY = Math.min(
      groundHeightAt(bx - 4, bz - 4),
      groundHeightAt(bx + 4, bz - 4),
      groundHeightAt(bx - 4, bz + 4),
      groundHeightAt(bx + 4, bz + 4),
    );
    const totalSy = sy + 0.65;
    const rotY = (i * 0.9) % (Math.PI * 2);
    const sx = 0.9 + (i % 3) * 0.25;
    const sz = 0.9 + ((i + 1) % 3) * 0.25;
    const centerY = minY + totalSy * 3.1 - 2.6;
    dummy.position.set(bx, centerY, bz);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(sx, totalSy, sz);
    dummy.updateMatrix();
    bldgMesh.setMatrixAt(i, dummy.matrix);
    tint.setHex(i % 3 === 0 ? 0xf6f0e6 : i % 3 === 1 ? 0xdfd3be : 0xcdc2b0);
    bldgMesh.setColorAt(i, tint);

    // Pitched terracotta roof cap flush on top of each building
    dummy.position.set(bx, centerY + totalSy * 3.1 + 1.0, bz);
    dummy.rotation.set(0, rotY + Math.PI / 4, 0);
    dummy.scale.set(sx * 1.02, 0.92, sz * 1.02);
    dummy.updateMatrix();
    roofMesh.setMatrixAt(i, dummy.matrix);
  });
  bldgMesh.instanceMatrix.needsUpdate = true;
  if (bldgMesh.instanceColor) bldgMesh.instanceColor.needsUpdate = true;
  roofMesh.instanceMatrix.needsUpdate = true;
  bldgMesh.computeBoundingSphere();
  roofMesh.computeBoundingSphere();
  group.add(bldgMesh, roofMesh);

  // 5e. Lankaran Lighthouse on Caspian coast
  const lhY = groundHeightAt(296, 260);
  const lh = new THREE.Group();
  const lhTower = new THREE.Mesh(track(new THREE.CylinderGeometry(1.4, 2.5, 19, 12)), track(new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.5 })));
  lhTower.position.y = 9.5;
  const lhTop = new THREE.Mesh(track(new THREE.CylinderGeometry(1.8, 1.8, 2.8, 12)), track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.6 })));
  lhTop.position.y = 20.2;
  lh.add(lhTower, lhTop);
  lh.position.set(296, lhY, 260);
  group.add(lh);

  // 6. Multi-Tier Realistic Instanced Forests (bark trunks + 3-tier pine crowns) & Low Meadow Shrubs!
  const treeCount = 620;
  const trunkGeo = track(new THREE.CylinderGeometry(0.24, 0.44, 3.8, 7));
  const trunkMat = track(new THREE.MeshStandardMaterial({ map: textures.barkAlbedo, roughness: 0.96 }));
  const tier1Geo = track(new THREE.ConeGeometry(2.7, 3.6, 8));
  const tier2Geo = track(new THREE.ConeGeometry(2.05, 3.2, 8));
  const tier3Geo = track(new THREE.ConeGeometry(1.25, 2.6, 7));
  const canopyMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 }));
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const tiers1 = new THREE.InstancedMesh(tier1Geo, canopyMat, treeCount);
  const tiers2 = new THREE.InstancedMesh(tier2Geo, canopyMat, treeCount);
  const tiers3 = new THREE.InstancedMesh(tier3Geo, canopyMat, treeCount);

  let tIdx = 0;
  for (let i = 0; i < 1600 && tIdx < treeCount; i++) {
    const a = i * 2.39996;
    const rad = 28 + Math.sqrt(i / 1600) * 480;
    const tx = Math.cos(a) * rad * 1.05 - 15;
    const tz = Math.sin(a) * rad * 0.85 + 25;
    if (tx > CASPIAN_COAST_X - 24 || Math.abs(tz) > WORLD_HALF_H - 35 || tx < -WORLD_HALF_W + 40) continue;
    if (getRoadDistance(tx, tz) < ROAD_HALF_WIDTH + 6.0) continue;
    if (Math.hypot(tx + 12, tz + 62) < 18) continue;
    if (Math.abs(tx + 12) < 9 && tz < -60 && tz > -128) continue;
    const reg = getRegionAt(tx, tz);
    if (reg.id === 'nakhchivan' || reg.id === 'qobustan' || reg.id === 'baku') {
      if (i % 4 !== 0) continue;
    }
    const ty = groundHeightAt(tx, tz);
    if (ty > 31) continue;
    const s = 0.82 + ((i * 17) % 100) / 145;

    dummy.position.set(tx, ty + 1.85 * s, tz);
    dummy.rotation.set(0, a, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunks.setMatrixAt(tIdx, dummy.matrix);

    dummy.position.set(tx, ty + 3.8 * s, tz);
    dummy.updateMatrix();
    tiers1.setMatrixAt(tIdx, dummy.matrix);
    dummy.position.set(tx, ty + 5.7 * s, tz);
    dummy.rotation.set(0, a + 0.5, 0);
    dummy.updateMatrix();
    tiers2.setMatrixAt(tIdx, dummy.matrix);
    dummy.position.set(tx, ty + 7.5 * s, tz);
    dummy.rotation.set(0, a + 1.1, 0);
    dummy.updateMatrix();
    tiers3.setMatrixAt(tIdx, dummy.matrix);

    tint.setHex(
      ty > 24
        ? 0xcbd9e6
        : reg.zone === 'south'
          ? i % 3 === 0
            ? 0x204d28
            : i % 3 === 1
              ? 0x2f6331
              : 0x3f7036
          : i % 3 === 0
            ? 0x31522a
            : i % 3 === 1
              ? 0x456934
              : 0x5c7336,
    );
    tiers1.setColorAt(tIdx, tint);
    tiers2.setColorAt(tIdx, tint);
    tiers3.setColorAt(tIdx, tint);
    tIdx++;
  }
  trunks.count = tIdx;
  tiers1.count = tIdx;
  tiers2.count = tIdx;
  tiers3.count = tIdx;
  [trunks, tiers1, tiers2, tiers3].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  });
  group.add(trunks, tiers1, tiers2, tiers3);

  // Low Mediterranean / Steppe Clustered Shrub Bushes sunk naturally into slopes
  const bushCount = 260;
  const bushGeo = track(new THREE.DodecahedronGeometry(0.95, 1));
  const bushMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96 }));
  const bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushCount * 3);
  let bIdx = 0;
  for (let i = 0; i < 820 && bIdx + 3 <= bushCount * 3; i++) {
    const a = i * 2.39996 + 0.7;
    const rad = 18 + Math.sqrt(i / 820) * 420;
    const bx = Math.cos(a) * rad;
    const bz = Math.sin(a) * rad - 15;
    if (bx > CASPIAN_COAST_X - 20 || getRoadDistance(bx, bz) < ROAD_HALF_WIDTH + 4.0) continue;
    const by = groundHeightAt(bx, bz);
    if (by > 28) continue;
    const s = 0.55 + (i % 5) * 0.16;
    const offsets: Array<[number, number, number, number]> = [
      [0, s * 0.26, 0, 1.0],
      [s * 0.78, s * 0.14, s * 0.35, 0.78],
      [-s * 0.68, s * 0.12, -s * 0.42, 0.72],
    ];
    for (let k = 0; k < 3; k++) {
      const [ox, oy, oz, os] = offsets[k];
      dummy.position.set(bx + ox, by + oy - 0.12, bz + oz);
      dummy.rotation.set(k * 0.4, a + k * 1.1, 0);
      dummy.scale.set(s * os * 1.25, s * os * 0.68, s * os * 1.1);
      dummy.updateMatrix();
      bushes.setMatrixAt(bIdx, dummy.matrix);
      tint.setHex((i + k) % 3 === 0 ? 0x354b25 : (i + k) % 3 === 1 ? 0x455c2b : 0x2d4322);
      bushes.setColorAt(bIdx, tint);
      bIdx++;
    }
  }
  bushes.count = bIdx;
  bushes.instanceMatrix.needsUpdate = true;
  if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
  bushes.computeBoundingSphere();
  group.add(bushes);

  // Rocks & Winch Anchors
  const rockGeo = track(new THREE.DodecahedronGeometry(2.1, 0));
  const rockMat = track(new THREE.MeshStandardMaterial({ color: 0x736c62, roughness: 0.94 }));
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, WINCH_ANCHORS.length);
  WINCH_ANCHORS.forEach((a, i) => {
    const ry = groundHeightAt(a.x, a.z);
    const s = 0.75 + (i % 4) * 0.25;
    dummy.position.set(a.x, ry + s * 0.65, a.z);
    dummy.rotation.set(i * 0.4, i * 1.1, 0);
    dummy.scale.set(s * 1.2, s * 0.9, s);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  });
  rocks.instanceMatrix.needsUpdate = true;
  rocks.computeBoundingSphere();
  group.add(rocks);

  // 7. Mission Checkpoint Beacon Ring
  const checkpointBeacon = new THREE.Group();
  const ringMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xe09f3e,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    }),
  );
  const ring = new THREE.Mesh(track(new THREE.TorusGeometry(6.5, 0.36, 8, 28)), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.9;
  const pillar = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.35, 3.2, 42, 12, 1, true)),
    track(new THREE.MeshBasicMaterial({ color: 0xe09f3e, transparent: true, opacity: 0.16, depthWrite: false })),
  );
  pillar.position.y = 21;
  checkpointBeacon.add(ring, pillar);
  checkpointBeacon.visible = false;
  group.add(checkpointBeacon);

  // 8. Tactical Target Markers Container (Hostiles, Perimeter, Hostages)
  const targetMarkersGroup = new THREE.Group();
  group.add(targetMarkersGroup);

  // 9. UAV Reconnaissance Drone 3D Mesh
  const uavGroup = new THREE.Group();
  const droneBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.1, 0.32, 1.1)),
    track(new THREE.MeshStandardMaterial({ color: 0x20262e, roughness: 0.35, metalness: 0.7 })),
  );
  const droneEye = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.18, 10, 10)),
    track(new THREE.MeshBasicMaterial({ color: 0x4ade80 })),
  );
  droneEye.position.set(0, -0.18, -0.35);
  uavGroup.add(droneBody, droneEye);
  const uavRotors: THREE.Object3D[] = [];
  for (const rx of [-0.72, 0.72]) {
    for (const rz of [-0.72, 0.72]) {
      const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.08, 0.65)), droneBody.material);
      arm.position.set(rx * 0.6, 0.04, rz * 0.6);
      arm.lookAt(0, 0.04, 0);
      const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, 0.02, 0.08)), poleMat);
      blade.position.set(rx, 0.18, rz);
      uavGroup.add(arm, blade);
      uavRotors.push(blade);
    }
  }
  uavGroup.visible = false;
  group.add(uavGroup);

  // 10. Co-op / Escort Patrol Ally Vehicles (2 distinct tactical units)
  const allyRigs: THREE.Group[] = [];
  const allyBodyMat = track(new THREE.MeshStandardMaterial({ color: 0x3b4d38, roughness: 0.68, metalness: 0.3 }));
  const allyBeaconMat = track(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  for (let i = 0; i < 2; i++) {
    const ag = new THREE.Group();
    const hull = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.9, 4.6)), allyBodyMat);
    hull.position.y = 0.85;
    const cab = new THREE.Mesh(track(new THREE.BoxGeometry(1.9, 0.7, 2.5)), allyBodyMat);
    cab.position.set(0, 1.65, 0.2);
    const beacon = new THREE.Mesh(track(new THREE.SphereGeometry(0.35, 8, 8)), allyBeaconMat);
    beacon.position.set(0, 2.6, 0);
    ag.add(hull, cab, beacon);
    ag.visible = false;
    group.add(ag);
    allyRigs.push(ag);
  }

  return {
    group,
    roadMaterial,
    seaMaterial,
    windTurbineBlades,
    checkpointBeacon,
    uavGroup,
    uavRotors,
    allyRigs,
    targetMarkersGroup,
    cloudsGroup,
    cloudMaterial: cloudMat,
    skyUniforms,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
