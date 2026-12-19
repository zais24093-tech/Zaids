import * as THREE from 'three';
import { VehicleSpec, VehicleTuning } from './types';
import { createCockpitGaugeTexture, createInfotainmentTexture, ProceduralTexturePack } from './textures';
import { buildTankMesh } from './tankMesh';

export interface VehicleMeshRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Object3D[];
  steeringWheel: THREE.Object3D;
  brakeLightsMat: THREE.MeshStandardMaterial;
  headLightMeshes: THREE.Mesh[];
  sirenRed?: THREE.MeshStandardMaterial;
  sirenBlue?: THREE.MeshStandardMaterial;
  turretGroup?: THREE.Group;
  barrelGroup?: THREE.Group;
  muzzlePoint?: THREE.Object3D;
  muzzleFlash?: THREE.Mesh;
  winchLine: THREE.Line;
  glassMaterial: THREE.MeshPhysicalMaterial;
  cockpitGroup: THREE.Group;
  exteriorCabinGroup: THREE.Group;
  scrollTracks?: (deltaDist: number) => void;
  updateCockpitGauges: (
    speedKmh: number,
    rpm: number,
    gear: number,
    fuelPct: number,
    diffLock: boolean,
    lowRange: boolean,
  ) => void;
  setDamageVisual: (damageRatio: number) => void;
  dispose: () => void;
}

// Helper: build beveled extruded side-profile body centered along X and Z (-Z is front)
function createProfileExtrude(
  points: [number, number][],
  width: number,
  bevelSize = 0.08,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // Shape coords: x = vehicle Z (negative = front, positive = rear), y = height from ground clearance
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const innerW = Math.max(0.2, width - bevelSize * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerW,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize,
    bevelThickness: bevelSize,
  });
  // Rotate so shape.x maps to world +Z and extrude depth maps to world X, centered on X=0
  geo.translate(0, 0, -innerW / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function getVehicleSideProfile(spec: VehicleSpec): {
  lowerPts: [number, number][];
  glassPts: [number, number][];
  cabinStartZ: number;
  cabinEndZ: number;
} {
  const hL = spec.length * 0.5;
  const H = spec.height;
  const bodyH = H - spec.groundClearance;

  if (spec.silhouette === 'coupe_sport') {
    return {
      lowerPts: [
        [-hL, 0.08],
        [-hL + 0.14, bodyH * 0.36],
        [-hL + 0.65, bodyH * 0.44],
        [-hL + 1.25, bodyH * 0.46],
        [-hL + 1.85, bodyH * 0.94],
        [hL - 1.35, bodyH * 0.98],
        [hL - 0.55, bodyH * 0.62],
        [hL - 0.06, bodyH * 0.52],
        [hL, 0.10],
      ],
      glassPts: [
        [-hL + 1.30, bodyH * 0.50],
        [-hL + 1.82, bodyH * 0.88],
        [hL - 1.32, bodyH * 0.90],
        [hL - 0.72, bodyH * 0.58],
      ],
      cabinStartZ: -hL + 1.25,
      cabinEndZ: hL - 0.65,
    };
  }

  if (spec.silhouette === 'sedan_sport' || spec.silhouette === 'wagon_sport') {
    const isWagon = spec.silhouette === 'wagon_sport';
    return {
      lowerPts: [
        [-hL, 0.06],
        [-hL + 0.12, bodyH * 0.42],
        [-hL + 1.15, bodyH * 0.48],
        [-hL + 1.85, bodyH * 0.96],
        [isWagon ? hL - 0.35 : hL - 1.25, bodyH * 0.96],
        [isWagon ? hL - 0.10 : hL - 0.68, bodyH * 0.54],
        [hL, 0.46],
        [hL, 0.10],
      ],
      glassPts: [
        [-hL + 1.22, bodyH * 0.52],
        [-hL + 1.82, bodyH * 0.88],
        [isWagon ? hL - 0.42 : hL - 1.22, bodyH * 0.88],
        [isWagon ? hL - 0.22 : hL - 0.78, bodyH * 0.56],
      ],
      cabinStartZ: -hL + 1.2,
      cabinEndZ: isWagon ? hL - 0.2 : hL - 0.7,
    };
  }

  if (spec.silhouette === 'apc_btr') {
    // Iconic sloped armored boat-like 8x8 BTR-82A hull
    return {
      lowerPts: [
        [-hL, 0.26],
        [-hL + 0.95, bodyH * 0.56],
        [-hL + 1.65, bodyH * 0.78],
        [hL - 0.85, bodyH * 0.78],
        [hL, bodyH * 0.46],
        [hL - 0.28, 0.16],
        [-hL + 0.55, 0.10],
      ],
      glassPts: [
        [-hL + 1.25, bodyH * 0.60],
        [-hL + 1.62, bodyH * 0.73],
        [-hL + 2.25, bodyH * 0.73],
        [-hL + 2.25, bodyH * 0.60],
      ],
      cabinStartZ: -hL + 1.3,
      cabinEndZ: hL - 0.8,
    };
  }

  if (spec.silhouette === 'apc_sandcat' || spec.silhouette === 'apc_marauder') {
    // Faceted ballistic MRAP / SandCat armor hull
    return {
      lowerPts: [
        [-hL, 0.18],
        [-hL + 0.15, bodyH * 0.50],
        [-hL + 1.20, bodyH * 0.56],
        [-hL + 1.68, bodyH * 0.96],
        [hL - 0.28, bodyH * 0.96],
        [hL, bodyH * 0.72],
        [hL, 0.18],
      ],
      glassPts: [
        [-hL + 1.30, bodyH * 0.60],
        [-hL + 1.66, bodyH * 0.88],
        [hL - 0.65, bodyH * 0.88],
        [hL - 0.55, bodyH * 0.60],
      ],
      cabinStartZ: -hL + 1.25,
      cabinEndZ: hL - 0.35,
    };
  }

  if (spec.silhouette === 'pickup_raptor' || spec.silhouette === 'pickup_tactical') {
    return {
      lowerPts: [
        [-hL, 0.08],
        [-hL + 0.10, bodyH * 0.48],
        [-hL + 1.28, bodyH * 0.52],
        [-hL + 1.82, bodyH * 0.98],
        [0.45, bodyH * 0.98],
        [0.58, bodyH * 0.52],
        [hL, bodyH * 0.52],
        [hL, 0.12],
      ],
      glassPts: [
        [-hL + 1.36, bodyH * 0.56],
        [-hL + 1.80, bodyH * 0.90],
        [0.36, bodyH * 0.90],
        [0.40, bodyH * 0.56],
      ],
      cabinStartZ: -hL + 1.35,
      cabinEndZ: 0.45,
    };
  }

  if (spec.silhouette === 'van_sprinter') {
    return {
      lowerPts: [
        [-hL, 0.06],
        [-hL + 0.12, bodyH * 0.36],
        [-hL + 0.65, bodyH * 0.44],
        [-hL + 1.30, bodyH * 0.98],
        [hL - 0.12, bodyH * 0.98],
        [hL, bodyH * 0.86],
        [hL, 0.08],
      ],
      glassPts: [
        [-hL + 0.72, bodyH * 0.48],
        [-hL + 1.28, bodyH * 0.88],
        [-hL + 2.35, bodyH * 0.88],
        [-hL + 2.35, bodyH * 0.48],
      ],
      cabinStartZ: -hL + 0.7,
      cabinEndZ: hL - 0.2,
    };
  }

  if (spec.silhouette === 'truck_military' || spec.silhouette === 'truck_trailer') {
    const cabEnd = spec.silhouette === 'truck_trailer' ? -hL + 2.6 : -hL + 2.4;
    return {
      lowerPts: [
        [-hL, 0.12],
        [-hL + 0.14, bodyH * 0.58],
        [-hL + 0.32, bodyH * 0.92],
        [cabEnd, bodyH * 0.92],
        [cabEnd, 0.14],
      ],
      glassPts: [
        [-hL + 0.20, bodyH * 0.58],
        [-hL + 0.34, bodyH * 0.84],
        [cabEnd - 0.45, bodyH * 0.84],
        [cabEnd - 0.45, bodyH * 0.58],
      ],
      cabinStartZ: -hL + 0.2,
      cabinEndZ: cabEnd,
    };
  }

  // Flagship SUV / Classic 4x4 (LC300, LX600, Defender, G63, Wrangler, Patrol, Niva, UAZ)
  const boxy = spec.silhouette === 'suv_boxy' || spec.silhouette === 'suv_jeep' || spec.silhouette === 'uaz_classic';
  return {
    lowerPts: [
      [-hL, 0.06],
      [-hL + 0.10, bodyH * 0.46],
      [-hL + 1.28, bodyH * 0.50],
      [-hL + (boxy ? 1.56 : 1.88), bodyH * 0.98],
      [hL - (boxy ? 0.16 : 0.42), bodyH * 0.98],
      [hL, bodyH * 0.62],
      [hL, 0.10],
    ],
    glassPts: [
      [-hL + 1.36, bodyH * 0.54],
      [-hL + (boxy ? 1.58 : 1.84), bodyH * 0.89],
      [hL - (boxy ? 0.24 : 0.50), bodyH * 0.89],
      [hL - 0.16, bodyH * 0.56],
    ],
    cabinStartZ: -hL + 1.3,
    cabinEndZ: hL - 0.2,
  };
}

export function buildVehicleMesh(
  spec: VehicleSpec,
  tuning: VehicleTuning,
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean,
): VehicleMeshRig {
  if (spec.isTracked) {
    return buildTankMesh(spec, tuning, textures);
  }
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const L = spec.length;
  const W = spec.width;
  const H = spec.height;
  const cl = spec.groundClearance + tuning.suspensionLevel * 0.035;
  const bodyH = H - spec.groundClearance;

  // Soft radial contact shadow plane directly beneath chassis
  const shadowGeo = track(new THREE.PlaneGeometry(W * 1.52, L * 1.24));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
  );
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.03;
  root.add(shadowDisc);

  // Calibrated Studio PBR Materials
  const useCamo = tuning.camoPattern !== 'none' && textures.camoTextures[tuning.camoPattern];
  const bodyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: useCamo ? 0xffffff : new THREE.Color(tuning.paintColor),
      map: useCamo ? textures.camoTextures[tuning.camoPattern] : null,
      bumpMap: textures.panelBump,
      bumpScale: spec.isArmored ? 0.06 : 0.015,
      roughness: spec.isArmored || useCamo ? 0.62 : spec.vehicleClass === 'sport' ? 0.16 : 0.24,
      metalness: spec.isArmored || useCamo ? 0.30 : spec.vehicleClass === 'sport' ? 0.78 : 0.62,
      clearcoat: spec.isArmored || useCamo ? 0.12 : 1.0,
      clearcoatRoughness: spec.vehicleClass === 'sport' ? 0.05 : 0.09,
      envMapIntensity: 1.35,
    }),
  );

  const trimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x16191f,
      roughness: 0.58,
      metalness: 0.42,
    }),
  );

  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdce2ea,
      roughness: 0.12,
      metalness: 0.96,
      envMapIntensity: 1.45,
    }),
  );

  const caliperMat = track(
    new THREE.MeshStandardMaterial({
      color: spec.vehicleClass === 'sport' || spec.id === 'lc300' || spec.id === 'g63_4x4' ? 0xc8232c : 0xd99a26,
      roughness: 0.28,
      metalness: 0.55,
    }),
  );

  const glassMaterial = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0c1724,
      roughness: 0.05,
      metalness: 0.22,
      transparent: true,
      opacity: isSoftwareGl ? 0.82 : 0.72,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.6,
    }),
  );

  const headlightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.headlightAlbedo,
      emissive: 0xfff3c9,
      emissiveIntensity: 3.1,
      roughness: 0.08,
    }),
  );

  const drlMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4f8ff,
      emissive: 0xdbeafe,
      emissiveIntensity: 2.2,
      roughness: 0.1,
    }),
  );

  const amberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    }),
  );

  const brakeLightsMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      emissive: 0xef4444,
      emissiveIntensity: 0.8,
      roughness: 0.18,
    }),
  );

  const tireMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x16181c,
      bumpMap: textures.tireTreadBump,
      bumpScale: 0.16,
      roughness: 0.94,
      metalness: 0.04,
    }),
  );

  const rimMat = track(
    new THREE.MeshStandardMaterial({
      color: spec.isArmored ? 0x353c34 : spec.vehicleClass === 'sport' ? 0xd9dee6 : 0xa3aab5,
      roughness: spec.isArmored ? 0.58 : 0.18,
      metalness: spec.isArmored ? 0.45 : 0.92,
      envMapIntensity: 1.3,
    }),
  );

  // 1. Sculpted Beveled Main Body (Exterior Shell)
  const profile = getVehicleSideProfile(spec);
  const exteriorCabinGroup = new THREE.Group();
  bodyGroup.add(exteriorCabinGroup);

  const bodyBevel = spec.isArmored ? 0.04 : 0.085;
  const frontZ = -L * 0.5 - bodyBevel;
  const rearZ = L * 0.5 + bodyBevel;

  const mainGeo = track(
    createProfileExtrude(profile.lowerPts, W * 0.96, bodyBevel),
  );
  const mainBody = new THREE.Mesh(mainGeo, bodyMat);
  mainBody.position.y = cl;
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  exteriorCabinGroup.add(mainBody);

  // 2. Sculpted Recessed Cabin Glass Band (wrapped neatly over side windows & flush windshields)
  const glassGeo = track(
    createProfileExtrude(profile.glassPts, W * 0.99, 0.032),
  );
  const glassMesh = new THREE.Mesh(glassGeo, glassMaterial);
  glassMesh.position.y = cl;
  exteriorCabinGroup.add(glassMesh);

  // Angled dark reflective front windshield & rear hatch glass flush OUTSIDE outer body bevel
  if (spec.silhouette !== 'apc_btr') {
    const outerWsBot = profile.lowerPts[2];
    const outerWsTop = profile.lowerPts[3];
    const wsDx = outerWsTop[0] - outerWsBot[0];
    const wsDy = outerWsTop[1] - outerWsBot[1];
    const wsLen = Math.hypot(wsDx, wsDy);
    const wsGeo = track(new THREE.BoxGeometry(W * 0.86, wsLen * 0.82, 0.05));
    const wsPane = new THREE.Mesh(wsGeo, glassMaterial);
    wsPane.position.set(
      0,
      cl + (outerWsBot[1] + outerWsTop[1]) * 0.5,
      (outerWsBot[0] + outerWsTop[0]) * 0.5 - bodyBevel * 1.15,
    );
    wsPane.rotation.x = Math.atan2(wsDx, wsDy);
    exteriorCabinGroup.add(wsPane);

    // Subtle twin windshield wipers at bottom of front glass
    const wiperGeo = track(new THREE.BoxGeometry(W * 0.30, 0.024, 0.03));
    for (const wx of [-W * 0.20, W * 0.14]) {
      const wiper = new THREE.Mesh(wiperGeo, trimMat);
      wiper.position.set(wx, cl + outerWsBot[1] + 0.08, outerWsBot[0] - bodyBevel * 1.25);
      wiper.rotation.z = -0.14;
      exteriorCabinGroup.add(wiper);
    }

    if (
      profile.lowerPts.length >= 6 &&
      spec.silhouette !== 'truck_military' &&
      spec.silhouette !== 'truck_trailer' &&
      spec.silhouette !== 'pickup_raptor' &&
      spec.silhouette !== 'pickup_tactical'
    ) {
      const outerRwTop = profile.lowerPts[4];
      const outerRwBot = profile.lowerPts[5];
      const rwDx = outerRwBot[0] - outerRwTop[0];
      const rwDy = outerRwTop[1] - outerRwBot[1];
      const rwLen = Math.hypot(rwDx, rwDy);
      const rwGeo = track(new THREE.BoxGeometry(W * 0.80, rwLen * 0.78, 0.055));
      const rwPane = new THREE.Mesh(rwGeo, glassMaterial);
      rwPane.position.set(
        0,
        cl + (outerRwTop[1] + outerRwBot[1]) * 0.5 + 0.02,
        (outerRwTop[0] + outerRwBot[0]) * 0.5 + bodyBevel * 1.22,
      );
      rwPane.rotation.x = -Math.atan2(rwDx, rwDy);
      exteriorCabinGroup.add(rwPane);

      // Rear window dark wiper blade on SUVs & wagons
      if (spec.vehicleClass === 'suv' || spec.silhouette === 'wagon_sport' || spec.silhouette === 'niva_classic' || spec.silhouette === 'uaz_classic') {
        const rWiper = new THREE.Mesh(track(new THREE.BoxGeometry(W * 0.26, 0.024, 0.03)), trimMat);
        rWiper.position.set(0.08, cl + outerRwBot[1] + 0.14, outerRwBot[0] + bodyBevel * 1.32);
        rWiper.rotation.z = 0.24;
        exteriorCabinGroup.add(rWiper);
      }
    }
  }

  // Crisp metallic side shoulder beltline & lower door crease moldings
  if (!spec.isArmored && !spec.hasTrailer && spec.silhouette !== 'truck_military') {
    const beltGeo = track(new THREE.BoxGeometry(0.035, 0.035, Math.max(1.2, profile.cabinEndZ - profile.cabinStartZ - 0.1)));
    const lowerCreaseGeo = track(new THREE.BoxGeometry(0.04, 0.055, L * 0.44));
    for (const side of [-1, 1]) {
      const belt = new THREE.Mesh(beltGeo, chromeMat);
      belt.position.set(side * (W * 0.495), cl + bodyH * 0.54, (profile.cabinStartZ + profile.cabinEndZ) * 0.5);
      const crease = new THREE.Mesh(lowerCreaseGeo, trimMat);
      crease.position.set(side * (W * 0.492), cl + 0.24, 0.02);
      exteriorCabinGroup.add(belt, crease);
    }
  }

  // Dark B/C pillars across glass band for authentic multi-window separation
  const pSpan = profile.cabinEndZ - profile.cabinStartZ;
  if (pSpan > 1.8 && spec.silhouette !== 'apc_btr') {
    const pillarGeo = track(new THREE.BoxGeometry(W * 1.005, bodyH * 0.38, 0.09));
    for (const frac of [0.46, 0.76]) {
      if (frac > 0.6 && (spec.silhouette === 'coupe_sport' || spec.silhouette === 'pickup_raptor' || spec.silhouette === 'pickup_tactical')) continue;
      const pil = new THREE.Mesh(pillarGeo, trimMat);
      pil.position.set(0, cl + bodyH * 0.72, profile.cabinStartZ + pSpan * frac);
      exteriorCabinGroup.add(pil);
    }
  }

  // 3. Lower Chassis Frame / Skid Plate / Side Steps (visible in both TPS & FPS)
  const chassisH = 0.18;
  const chassisGeo = track(new THREE.BoxGeometry(W * 0.86, chassisH, L * 0.90));
  const chassis = new THREE.Mesh(chassisGeo, trimMat);
  chassis.position.set(0, cl + 0.06, 0);
  bodyGroup.add(chassis);

  // Hood plane kept visible in FPS cockpit so driver sees real painted hood ahead!
  const hoodGeo = track(new THREE.BoxGeometry(W * 0.90, 0.14, L * 0.28));
  const hood = new THREE.Mesh(hoodGeo, bodyMat);
  hood.position.set(0, cl + bodyH * 0.44, -L * 0.33);
  bodyGroup.add(hood);

  // Power bulge / air scoop on sport & SUV hoods
  const scoopGeo = track(new THREE.BoxGeometry(W * 0.42, 0.07, L * 0.18));
  const scoop = new THREE.Mesh(scoopGeo, spec.vehicleClass === 'sport' ? trimMat : bodyMat);
  scoop.position.set(0, cl + bodyH * 0.51, -L * 0.31);
  bodyGroup.add(scoop);

  // Side steps / aero skirts
  const stepGeo = track(new THREE.BoxGeometry(W * 1.08, 0.08, L * 0.48));
  const sideStep = new THREE.Mesh(stepGeo, trimMat);
  sideStep.position.set(0, cl + 0.05, 0.05);
  bodyGroup.add(sideStep);

  // Sculpted Front & Rear Bumpers + Metallic Skid Guards (positioned outside bevel)
  const frontBumper = new THREE.Mesh(
    track(new THREE.BoxGeometry(W * 1.03, 0.28, 0.28)),
    trimMat,
  );
  frontBumper.position.set(0, cl + 0.18, frontZ + 0.06);
  const rearBumper = new THREE.Mesh(
    track(new THREE.BoxGeometry(W * 1.03, 0.28, 0.26)),
    trimMat,
  );
  rearBumper.position.set(0, cl + 0.18, rearZ - 0.05);
  bodyGroup.add(frontBumper, rearBumper);

  if (!spec.isArmored && spec.vehicleClass === 'suv') {
    const fSkid = new THREE.Mesh(track(new THREE.BoxGeometry(W * 0.56, 0.11, 0.28)), chromeMat);
    fSkid.position.set(0, cl + 0.07, frontZ + 0.04);
    const rSkid = fSkid.clone();
    rSkid.position.z = rearZ - 0.04;
    bodyGroup.add(fSkid, rSkid);
  }

  // 4. Pronounced Fender Arch Flares & Door Handles
  const axleZs =
    spec.silhouette === 'apc_btr'
      ? [-L * 0.34, -L * 0.11, L * 0.12, L * 0.34]
      : spec.silhouette === 'truck_military' || spec.hasTrailer
        ? [-L * 0.32, L * 0.08, L * 0.32]
        : [-L * 0.31, L * 0.31];

  const flareMat = spec.vehicleClass === 'sport' ? bodyMat : trimMat;
  const flareGeo = track(new THREE.TorusGeometry(spec.wheelRadius + 0.07, 0.065, 8, 16, Math.PI));
  axleZs.forEach((az) => {
    for (const side of [-1, 1]) {
      const flare = new THREE.Mesh(flareGeo, flareMat);
      flare.rotation.y = Math.PI / 2;
      flare.position.set(side * (W * 0.50), spec.wheelRadius + 0.02, az);
      bodyGroup.add(flare);
    }
  });

  // Door handles, vertical door seam trim & Fuel Filler Cap
  const handleGeo = track(new THREE.BoxGeometry(0.05, 0.04, 0.18));
  const doorSeamGeo = track(new THREE.BoxGeometry(0.015, bodyH * 0.42, 0.018));
  for (const side of [-1, 1]) {
    const h1 = new THREE.Mesh(handleGeo, chromeMat);
    h1.position.set(side * (W * 0.495), cl + bodyH * 0.48, -L * 0.04);
    bodyGroup.add(h1);
    if (!spec.isArmored && !spec.hasTrailer && spec.silhouette !== 'truck_military') {
      const seamFront = new THREE.Mesh(doorSeamGeo, trimMat);
      seamFront.position.set(side * (W * 0.49), cl + bodyH * 0.30, -L * 0.17);
      const seamMid = new THREE.Mesh(doorSeamGeo, trimMat);
      seamMid.position.set(side * (W * 0.49), cl + bodyH * 0.30, L * 0.05);
      bodyGroup.add(seamFront, seamMid);
    }
    if (spec.silhouette !== 'coupe_sport' && spec.silhouette !== 'truck_military' && spec.silhouette !== 'truck_trailer') {
      const h2 = h1.clone();
      h2.position.z = L * 0.16;
      bodyGroup.add(h2);
    }
  }
  if (!spec.isArmored) {
    const fuelCap = new THREE.Mesh(track(new THREE.BoxGeometry(0.025, 0.15, 0.18)), trimMat);
    fuelCap.position.set(W * 0.49, cl + bodyH * 0.44, L * 0.33);
    bodyGroup.add(fuelCap);
  }

  // 5. Detailed Honeycomb Grille + Dual Azerbaijani License Plates (flush outside bevel)
  const grilleW = spec.isArmored ? W * 0.52 : W * 0.58;
  const grilleH = spec.vehicleClass === 'sport' ? 0.24 : 0.36;
  const grilleMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(grilleW, grilleH)),
    track(new THREE.MeshStandardMaterial({ map: textures.grilleAlbedo, roughness: 0.4, metalness: 0.7 })),
  );
  grilleMesh.position.set(0, cl + (spec.vehicleClass === 'sport' ? 0.30 : 0.40), frontZ - 0.09);
  grilleMesh.rotation.y = Math.PI;
  bodyGroup.add(grilleMesh);

  const grilleFrame = new THREE.Mesh(
    track(new THREE.BoxGeometry(grilleW + 0.06, grilleH + 0.05, 0.05)),
    spec.isArmored ? trimMat : chromeMat,
  );
  grilleFrame.position.set(0, cl + (spec.vehicleClass === 'sport' ? 0.30 : 0.40), frontZ - 0.06);
  bodyGroup.add(grilleFrame);

  const plateMat = track(new THREE.MeshBasicMaterial({ map: textures.plateAlbedo }));
  const plateGeo = track(new THREE.PlaneGeometry(0.56, 0.14));
  const fPlate = new THREE.Mesh(plateGeo, plateMat);
  fPlate.position.set(0, cl + 0.16, frontZ - 0.105);
  fPlate.rotation.y = Math.PI;
  const rPlate = new THREE.Mesh(plateGeo, plateMat);
  rPlate.position.set(0, cl + 0.22, rearZ + 0.10);
  bodyGroup.add(fPlate, rPlate);

  const headLightMeshes: THREE.Mesh[] = [];
  // Lower bumper air intake + twin projector fog lamps
  if (!spec.isArmored) {
    const lowerIntake = new THREE.Mesh(track(new THREE.BoxGeometry(W * 0.56, 0.11, 0.08)), trimMat);
    lowerIntake.position.set(0, cl + 0.11, frontZ - 0.05);
    bodyGroup.add(lowerIntake);
    const fogGeo = track(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 10));
    for (const fx of [-W * 0.38, W * 0.38]) {
      const fogBezel = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.11, 0.08)), trimMat);
      fogBezel.position.set(fx, cl + 0.15, frontZ - 0.04);
      const fogLamp = new THREE.Mesh(fogGeo, drlMat);
      fogLamp.rotation.x = Math.PI / 2;
      fogLamp.position.set(fx, cl + 0.15, frontZ - 0.075);
      bodyGroup.add(fogBezel, fogLamp);
      headLightMeshes.push(fogLamp);
    }
  }

  // 6. Multi-Element Projector Headlights, LED DRLs & Sculpted 3D LED Taillights
  const hlHousingGeo = track(new THREE.BoxGeometry(W * 0.22, 0.17, 0.12));
  const projGeo = track(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 12));
  const drlGeo = track(new THREE.BoxGeometry(W * 0.21, 0.032, 0.06));
  const ambGeo = track(new THREE.BoxGeometry(0.045, 0.12, 0.06));
  const tlBarGeo = track(new THREE.BoxGeometry(W * 0.84, 0.055, 0.06));
  const tlClusterGeo = track(new THREE.BoxGeometry(W * 0.24, 0.15, 0.09));
  const hlY = cl + (spec.vehicleClass === 'sport' ? 0.35 : 0.46);
  const tlY = cl + (spec.vehicleClass === 'sport' ? 0.44 : 0.50);

  for (const sx of [-W * 0.35, W * 0.35]) {
    const housing = new THREE.Mesh(hlHousingGeo, trimMat);
    housing.position.set(sx, hlY, frontZ - 0.03);
    bodyGroup.add(housing);

    const lens = new THREE.Mesh(projGeo, headlightMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(sx, hlY, frontZ - 0.04);
    bodyGroup.add(lens);
    headLightMeshes.push(lens);

    const drl = new THREE.Mesh(drlGeo, drlMat);
    drl.position.set(sx, hlY - 0.075, frontZ - 0.075);
    bodyGroup.add(drl);
    headLightMeshes.push(drl);

    const amber = new THREE.Mesh(ambGeo, amberMat);
    amber.position.set(sx + Math.sign(sx) * (W * 0.105), hlY, frontZ - 0.065);
    bodyGroup.add(amber);

    // Sculpted rear LED tail cluster
    const tl = new THREE.Mesh(tlClusterGeo, brakeLightsMat);
    tl.position.set(sx, tlY, rearZ + 0.01);
    bodyGroup.add(tl);
  }

  // Modern full-width LED rear light bar for SUVs & Sports cars
  if (!spec.isArmored && !spec.hasTrailer && spec.silhouette !== 'truck_military') {
    const bar = new THREE.Mesh(tlBarGeo, brakeLightsMat);
    bar.position.set(0, tlY, rearZ + 0.02);
    bodyGroup.add(bar);
  }

  // 7. Chrome Exhaust Pipes (dual or quad for sport/SUV)
  const exhGeo = track(new THREE.CylinderGeometry(0.058, 0.058, 0.30, 12));
  const exhOffsets =
    spec.vehicleClass === 'sport'
      ? [-W * 0.32, -W * 0.24, W * 0.24, W * 0.32]
      : [-W * 0.30, W * 0.30];
  for (const ex of exhOffsets) {
    const exh = new THREE.Mesh(exhGeo, chromeMat);
    exh.rotation.x = Math.PI / 2;
    exh.position.set(ex, cl + 0.10, rearZ + 0.02);
    bodyGroup.add(exh);
  }
  // Rear lower aero diffuser fins on sport & luxury SUVs
  if (!spec.isArmored && !spec.hasTrailer && spec.silhouette !== 'truck_military') {
    const diffuser = new THREE.Mesh(track(new THREE.BoxGeometry(W * 0.62, 0.11, 0.08)), trimMat);
    diffuser.position.set(0, cl + 0.09, rearZ + 0.05);
    bodyGroup.add(diffuser);
    for (let f = -2; f <= 2; f++) {
      const fin = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.11, 0.12)), chromeMat);
      fin.position.set(f * (W * 0.11), cl + 0.09, rearZ + 0.07);
      bodyGroup.add(fin);
    }
  }

  // 8. Class-Specific Hero Details (Roof Racks, Snorkel, Spare Wheel, Spoilers, Fuel Tanker, Turret!)
  if (spec.silhouette === 'truck_military') {
    // Ribbed military cargo bed with canvas ribs
    const bedGeo = track(new THREE.BoxGeometry(W * 0.96, H * 0.54, L * 0.62));
    const bedMat = track(new THREE.MeshStandardMaterial({ color: 0x3a4332, roughness: 0.92, bumpMap: textures.panelBump, bumpScale: 0.1 }));
    const bed = new THREE.Mesh(bedGeo, bedMat);
    bed.position.set(0, cl + bodyH * 0.58, L * 0.16);
    bed.castShadow = true;
    exteriorCabinGroup.add(bed);
    // Vertical exhaust stack
    const stack = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 10)), chromeMat);
    stack.position.set(W * 0.48, cl + bodyH * 0.72, -L * 0.16);
    exteriorCabinGroup.add(stack);
  } else if (spec.hasTrailer) {
    // Gleaming cylindrical chrome Fuel Tanker Semi-Trailer + ladder + frame
    const tankGeo = track(new THREE.CylinderGeometry(W * 0.42, W * 0.42, L * 0.64, 20));
    const tankMat = track(new THREE.MeshPhysicalMaterial({ color: 0xd9dee6, roughness: 0.18, metalness: 0.92, clearcoat: 0.9, envMapIntensity: 1.5 }));
    const tank = new THREE.Mesh(tankGeo, tankMat);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(0, cl + H * 0.50, L * 0.16);
    tank.castShadow = true;
    exteriorCabinGroup.add(tank);
    const hazardBand = new THREE.Mesh(track(new THREE.CylinderGeometry(W * 0.428, W * 0.428, 0.55, 20)), amberMat);
    hazardBand.rotation.x = Math.PI / 2;
    hazardBand.position.set(0, cl + H * 0.50, L * 0.24);
    exteriorCabinGroup.add(hazardBand);
    const flatBed = new THREE.Mesh(track(new THREE.BoxGeometry(W * 0.94, 0.24, L * 0.68)), trimMat);
    flatBed.position.set(0, cl + 0.34, L * 0.16);
    bodyGroup.add(flatBed);
  } else if (spec.vehicleClass === 'sport') {
    // Sculpted Rear GT Wing with twin uprights + rear diffuser
    const wingBlade = new THREE.Mesh(track(new THREE.BoxGeometry(W * 0.96, 0.06, 0.34)), trimMat);
    wingBlade.position.set(0, cl + bodyH * 0.78, L * 0.44);
    wingBlade.rotation.x = 0.12;
    exteriorCabinGroup.add(wingBlade);
    for (const wx of [-W * 0.28, W * 0.28]) {
      const strut = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.28, 0.18)), trimMat);
      strut.position.set(wx, cl + bodyH * 0.64, L * 0.42);
      exteriorCabinGroup.add(strut);
    }
    const splitter = new THREE.Mesh(track(new THREE.BoxGeometry(W * 1.04, 0.06, 0.30)), trimMat);
    splitter.position.set(0, cl + 0.06, -L * 0.50);
    bodyGroup.add(splitter);
  } else if (spec.silhouette === 'suv_boxy' || spec.silhouette === 'suv_lc' || spec.silhouette === 'suv_jeep' || spec.silhouette === 'niva_classic' || spec.silhouette === 'uaz_classic') {
    // Open Slatted Expedition Roof Rack + Side Rails + Compact Fuel Can + Snorkel + Spare Tire
    for (const rx of [-W * 0.36, W * 0.36]) {
      const rail = new THREE.Mesh(track(new THREE.CylinderGeometry(0.026, 0.026, L * 0.48, 8)), trimMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(rx, cl + bodyH + 0.09, 0.34);
      exteriorCabinGroup.add(rail);
      for (const fz of [-L * 0.14, 0.34, L * 0.18]) {
        const foot = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.075, 0.07)), trimMat);
        foot.position.set(rx, cl + bodyH + 0.045, fz + 0.18);
        exteriorCabinGroup.add(foot);
      }
    }
    for (let cb = 0; cb < 5; cb++) {
      const bar = new THREE.Mesh(track(new THREE.BoxGeometry(W * 0.72, 0.026, 0.045)), chromeMat);
      bar.position.set(0, cl + bodyH + 0.088, -0.18 + cb * 0.27);
      exteriorCabinGroup.add(bar);
    }
    // Dark expedition gear case + slim red fuel Jerry can strapped on rack
    const gearCase = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.12, 0.54)), trimMat);
    gearCase.position.set(W * 0.16, cl + bodyH + 0.155, 0.46);
    exteriorCabinGroup.add(gearCase);
    const jerry = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.11, 0.34)), track(new THREE.MeshStandardMaterial({ color: 0x9e2424, roughness: 0.46, metalness: 0.18 })));
    jerry.position.set(-W * 0.20, cl + bodyH + 0.15, 0.52);
    exteriorCabinGroup.add(jerry);
    // Air Snorkel on right A-pillar
    const snorkel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.045, bodyH * 0.56, 8)), trimMat);
    snorkel.position.set(W * 0.50, cl + bodyH * 0.70, -L * 0.14);
    exteriorCabinGroup.add(snorkel);
    // Rear-mounted full-size spare tire with hub cap (flush outside rear bevel)
    const spareTire = new THREE.Mesh(track(new THREE.CylinderGeometry(spec.wheelRadius * 0.90, spec.wheelRadius * 0.90, spec.wheelWidth * 0.85, 20)), tireMat);
    spareTire.rotation.x = Math.PI / 2;
    spareTire.position.set(0, cl + bodyH * 0.54, rearZ + spec.wheelWidth * 0.42);
    const spareRim = new THREE.Mesh(track(new THREE.CylinderGeometry(spec.wheelRadius * 0.48, spec.wheelRadius * 0.48, spec.wheelWidth * 0.90, 12)), rimMat);
    spareRim.rotation.x = Math.PI / 2;
    spareRim.position.copy(spareTire.position);
    exteriorCabinGroup.add(spareTire, spareRim);
  } else if (spec.silhouette === 'pickup_raptor' || spec.silhouette === 'pickup_tactical') {
    // Tubular sports roll cage behind pickup cab
    const rollHoop = new THREE.Mesh(track(new THREE.TorusGeometry(W * 0.42, 0.05, 8, 16, Math.PI)), trimMat);
    rollHoop.position.set(0, cl + bodyH * 0.56, 0.65);
    exteriorCabinGroup.add(rollHoop);
  }

  // Optional Armored Turret (SandCat, Marauder, Matador, BTR-82A) + Smoke Launchers + Recoiling Barrel + Muzzle Flash
  let turretGroup: THREE.Group | undefined;
  let barrelGroup: THREE.Group | undefined;
  let muzzlePoint: THREE.Object3D | undefined;
  let muzzleFlash: THREE.Mesh | undefined;
  if (spec.hasTurret) {
    turretGroup = new THREE.Group();
    const turBase = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.56, 0.74, 0.46, 8)),
      bodyMat,
    );
    turBase.castShadow = true;
    turretGroup.add(turBase);
    const hatch = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 10)), trimMat);
    hatch.position.set(0.18, 0.25, 0.14);
    turretGroup.add(hatch);

    barrelGroup = new THREE.Group();
    barrelGroup.position.set(0, 0.06, -0.52);
    const barrelLen = spec.silhouette === 'apc_btr' ? 2.8 : 1.5;
    const mantlet = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.24, 0.34)), trimMat);
    barrelGroup.add(mantlet);
    const barrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.08, barrelLen, 10)), trimMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0, -barrelLen * 0.5);
    barrelGroup.add(barrel);
    muzzlePoint = new THREE.Object3D();
    muzzlePoint.position.set(0, 0, -barrelLen - 0.08);
    barrelGroup.add(muzzlePoint);
    muzzleFlash = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.38, 1.1, 8)),
      track(new THREE.MeshBasicMaterial({ color: 0xffd275, transparent: true, opacity: 0.9, depthWrite: false })),
    );
    muzzleFlash.rotation.x = -Math.PI / 2;
    muzzleFlash.position.set(0, 0, -barrelLen - 0.55);
    muzzleFlash.visible = false;
    barrelGroup.add(muzzleFlash);
    turretGroup.add(barrelGroup);

    // Smoke grenade dischargers on sides of turret
    for (const sx of [-0.62, 0.62]) {
      const smokePod = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.16, 0.34)), trimMat);
      smokePod.position.set(sx, 0.02, -0.22);
      turretGroup.add(smokePod);
    }
    turretGroup.position.set(0, cl + bodyH + (spec.silhouette === 'apc_btr' ? -0.18 : 0.14), spec.silhouette === 'apc_btr' ? -0.25 : 0.1);
    exteriorCabinGroup.add(turretGroup);
  }

  // Whip Radio Antenna (military & expedition SUVs) or sleek Shark-Fin Roof Antenna (modern sedans/sports/wagons)
  if (spec.isArmored || spec.vehicleClass === 'suv') {
    const ant = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.02, 1.35, 6)), trimMat);
    ant.position.set(-W * 0.42, cl + bodyH + 0.62, L * 0.36);
    exteriorCabinGroup.add(ant);
  } else if (!spec.hasTrailer && spec.silhouette !== 'truck_military') {
    const sharkFin = new THREE.Mesh(track(new THREE.ConeGeometry(0.045, 0.16, 4)), bodyMat);
    sharkFin.scale.set(0.65, 1, 1.85);
    sharkFin.position.set(0, cl + bodyH + 0.04, L * 0.18);
    exteriorCabinGroup.add(sharkFin);
  }

  // Tuning: Reinforced Steel Bullbar
  if (tuning.bullbar) {
    const bbMain = new THREE.Mesh(track(new THREE.BoxGeometry(W * 0.90, 0.36, 0.22)), trimMat);
    bbMain.position.set(0, cl + 0.30, frontZ - 0.14);
    const bbBar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.035, W * 0.86, 8)), trimMat);
    bbBar.rotation.z = Math.PI / 2;
    bbBar.position.set(0, cl + 0.54, frontZ - 0.20);
    bodyGroup.add(bbMain, bbBar);
  }

  // Tuning: Roof LED Light Bar (attached to exteriorCabinGroup so FPS windshield stays clear!)
  if (tuning.lightBar) {
    const lbY = cl + bodyH + 0.08;
    const lbZ = profile.cabinStartZ + 0.28;
    const lbFrame = new THREE.Mesh(track(new THREE.BoxGeometry(W * 0.72, 0.10, 0.14)), trimMat);
    lbFrame.position.set(0, lbY, lbZ);
    exteriorCabinGroup.add(lbFrame);
    const lbGlow = new THREE.Mesh(track(new THREE.BoxGeometry(W * 0.66, 0.06, 0.05)), headlightMat);
    lbGlow.position.set(0, lbY, lbZ - 0.065);
    exteriorCabinGroup.add(lbGlow);
  }

  // Police / DTX Siren Light Bar
  let sirenRed: THREE.MeshStandardMaterial | undefined;
  let sirenBlue: THREE.MeshStandardMaterial | undefined;
  if (spec.hasSiren || tuning.camoPattern === 'police') {
    sirenRed = track(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.5 }));
    sirenBlue = track(new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.5 }));
    const sGeo = track(new THREE.BoxGeometry(0.42, 0.13, 0.20));
    const sr = new THREE.Mesh(sGeo, sirenRed);
    sr.position.set(-0.28, cl + bodyH + 0.10, 0.0);
    const sb = new THREE.Mesh(sGeo, sirenBlue);
    sb.position.set(0.28, cl + bodyH + 0.10, 0.0);
    exteriorCabinGroup.add(sr, sb);
  }

  // Side Wing Mirrors with reflective glass caps & amber LED blinker strip
  const mirrorHousing = track(new THREE.BoxGeometry(0.24, 0.135, 0.15));
  const mirrorStem = track(new THREE.BoxGeometry(0.14, 0.05, 0.06));
  const mirrorLens = track(new THREE.PlaneGeometry(0.19, 0.10));
  const mirrorBlinker = track(new THREE.BoxGeometry(0.16, 0.022, 0.03));
  for (const side of [-1, 1]) {
    const mh = new THREE.Mesh(mirrorHousing, bodyMat);
    mh.position.set(side * (W * 0.555), cl + bodyH * 0.56, profile.cabinStartZ + 0.24);
    const ms = new THREE.Mesh(mirrorStem, trimMat);
    ms.position.set(side * (W * 0.49), cl + bodyH * 0.53, profile.cabinStartZ + 0.24);
    const ml = new THREE.Mesh(mirrorLens, chromeMat);
    ml.position.set(side * (W * 0.555), cl + bodyH * 0.56, profile.cabinStartZ + 0.318);
    const mb = new THREE.Mesh(mirrorBlinker, amberMat);
    mb.position.set(side * (W * 0.555), cl + bodyH * 0.545, profile.cabinStartZ + 0.162);
    exteriorCabinGroup.add(mh, ms, ml, mb);
  }

  // 9. Realistic Multi-Spoke Alloy Wheels with Deep-Dish Barrel, Tread Bump & Brake Calipers!
  const wheels: THREE.Object3D[] = [];
  const frontWheelPivots: THREE.Object3D[] = [];
  const wr = spec.wheelRadius + tuning.suspensionLevel * 0.015;
  const ww = spec.wheelWidth;
  const tireGeo = track(new THREE.CylinderGeometry(wr, wr, ww, 24));
  const innerRimGeo = track(new THREE.CylinderGeometry(wr * 0.62, wr * 0.62, ww + 0.01, 18));
  const spokeGeo = track(new THREE.BoxGeometry(ww + 0.025, wr * 1.12, wr * 0.12));
  const hubGeo = track(new THREE.CylinderGeometry(wr * 0.19, wr * 0.19, ww + 0.05, 12));
  const brakeDiscGeo = track(new THREE.CylinderGeometry(wr * 0.46, wr * 0.46, 0.04, 16));
  const caliperGeo = track(new THREE.BoxGeometry(0.08, wr * 0.30, wr * 0.20));

  axleZs.forEach((az, axleIdx) => {
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * (W * 0.50 + ww * 0.08), wr, az);

      // Fixed brake caliper inside wheel hub (does not spin!)
      const caliper = new THREE.Mesh(caliperGeo, caliperMat);
      caliper.position.set(-side * ww * 0.18, wr * 0.18, wr * 0.24);
      pivot.add(caliper);

      const wheelGrp = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;

      // Dark inner rim recess + metallic brake disc
      const rimBarrel = new THREE.Mesh(innerRimGeo, trimMat);
      rimBarrel.rotation.z = Math.PI / 2;
      const brakeDisc = new THREE.Mesh(brakeDiscGeo, chromeMat);
      brakeDisc.rotation.z = Math.PI / 2;
      brakeDisc.position.x = side * (ww * 0.05);

      wheelGrp.add(tire, rimBarrel, brakeDisc);

      // 6 sculpted alloy spokes (3 crossing bars)
      for (let sp = 0; sp < 3; sp++) {
        const spoke = new THREE.Mesh(spokeGeo, rimMat);
        spoke.rotation.x = (sp * Math.PI) / 3;
        spoke.position.x = side * 0.015;
        wheelGrp.add(spoke);
      }
      const hub = new THREE.Mesh(hubGeo, chromeMat);
      hub.rotation.z = Math.PI / 2;
      wheelGrp.add(hub);
      // 5 metallic wheel lug nuts ring
      const lugGeo = track(new THREE.CylinderGeometry(wr * 0.045, wr * 0.045, ww + 0.04, 6));
      for (let ln = 0; ln < 5; ln++) {
        const ang = (ln * Math.PI * 2) / 5;
        const lug = new THREE.Mesh(lugGeo, chromeMat);
        lug.rotation.z = Math.PI / 2;
        lug.position.set(side * 0.015, Math.sin(ang) * wr * 0.28, Math.cos(ang) * wr * 0.28);
        wheelGrp.add(lug);
      }

      pivot.add(wheelGrp);
      root.add(pivot);
      wheels.push(wheelGrp);
      if (axleIdx === 0 || (spec.silhouette === 'apc_btr' && axleIdx === 1)) {
        frontWheelPivots.push(pivot);
      }
    }
  });

  // 10. First-Person Cockpit Interior (dashboard, bezel, live gauges, A-pillars, animated wheel)
  const cockpitGroup = new THREE.Group();
  const dashZ = profile.cabinStartZ + 0.34;
  const dashTopY = cl + bodyH * 0.48;

  const dashMat = track(new THREE.MeshStandardMaterial({ color: 0x15191f, roughness: 0.72 }));
  const dash = new THREE.Mesh(track(new THREE.BoxGeometry(W * 0.90, 0.38, 0.56)), dashMat);
  dash.position.set(0, dashTopY - 0.10, dashZ);
  cockpitGroup.add(dash);

  const bezel = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.22, 0.16)), dashMat);
  bezel.position.set(-W * 0.20, dashTopY + 0.22, dashZ + 0.12);
  cockpitGroup.add(bezel);

  const gauge = createCockpitGaugeTexture();
  track(gauge.texture);
  const gaugePlane = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.52, 0.17)),
    track(new THREE.MeshBasicMaterial({ map: gauge.texture })),
  );
  gaugePlane.position.set(-W * 0.20, dashTopY + 0.22, dashZ + 0.21);
  gaugePlane.rotation.x = -0.06;
  cockpitGroup.add(gaugePlane);

  // Windshield A-pillars framing the clean unobstructed 3D road ahead
  const pillarGeo = track(new THREE.BoxGeometry(0.08, bodyH * 0.52, 0.08));
  for (const sx of [-W * 0.43, W * 0.43]) {
    const p = new THREE.Mesh(pillarGeo, dashMat);
    p.position.set(sx, dashTopY + bodyH * 0.24, dashZ - 0.18);
    p.rotation.x = -0.22;
    cockpitGroup.add(p);
  }
  const topHeader = new THREE.Mesh(track(new THREE.BoxGeometry(W * 0.92, 0.09, 0.12)), dashMat);
  topHeader.position.set(0, dashTopY + bodyH * 0.48, dashZ - 0.06);
  cockpitGroup.add(topHeader);

  // Animated 3-spoke Leather/Chrome Steering Wheel (positioned cleanly below gauge cluster)
  const steeringWheel = new THREE.Group();
  const swRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.165, 0.024, 10, 26)), trimMat);
  const swSpoke = new THREE.Mesh(track(new THREE.BoxGeometry(0.31, 0.032, 0.022)), chromeMat);
  const swCenter = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 14)), dashMat);
  swCenter.rotation.x = Math.PI / 2;
  steeringWheel.add(swRing, swSpoke, swCenter);
  steeringWheel.position.set(-W * 0.20, dashTopY - 0.02, dashZ + 0.46);
  steeringWheel.rotation.x = -0.34;
  cockpitGroup.add(steeringWheel);

  const shifter = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.018, 0.15, 8)), chromeMat);
  shifter.position.set(0.04, dashTopY - 0.04, dashZ + 0.34);
  const shifterKnob = new THREE.Mesh(track(new THREE.SphereGeometry(0.025, 10, 8)), trimMat);
  shifterKnob.position.set(0.04, dashTopY + 0.04, dashZ + 0.34);
  cockpitGroup.add(shifter, shifterKnob);

  // Recessed Center GPS Infotainment Screen, metallic dash accent strip & Stem-Mounted Rearview Mirror
  const infoScreen = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.31, 0.145, 0.03)),
    dashMat,
  );
  infoScreen.position.set(0.18, dashTopY + 0.16, dashZ + 0.15);
  infoScreen.rotation.y = -0.14;
  const infoTex = track(createInfotainmentTexture());
  const infoGlow = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.285, 0.125)),
    track(new THREE.MeshBasicMaterial({ map: infoTex })),
  );
  infoGlow.position.set(0.18 - 0.0025, dashTopY + 0.16, dashZ + 0.167);
  infoGlow.rotation.y = -0.14;
  const dashTrim = new THREE.Mesh(track(new THREE.BoxGeometry(W * 0.86, 0.02, 0.03)), chromeMat);
  dashTrim.position.set(0, dashTopY + 0.02, dashZ + 0.27);
  const rvStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.009, 0.012, bodyH * 0.14, 8)), trimMat);
  rvStem.position.set(0, dashTopY + bodyH * 0.425, dashZ - 0.065);
  const rvMirror = new THREE.Mesh(track(new THREE.BoxGeometry(0.20, 0.056, 0.032)), trimMat);
  rvMirror.position.set(0, dashTopY + bodyH * 0.355, dashZ - 0.065);
  const rvGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(0.18, 0.042)), chromeMat);
  rvGlass.position.set(0, dashTopY + bodyH * 0.355, dashZ - 0.048);
  cockpitGroup.add(infoScreen, infoGlow, dashTrim, rvStem, rvMirror, rvGlass);

  cockpitGroup.visible = false;
  bodyGroup.add(cockpitGroup);

  // Winch Cable Line
  const winchGeo = track(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]));
  const winchMat = track(new THREE.LineBasicMaterial({ color: 0xe09f3e, linewidth: 2 }));
  const winchLine = new THREE.Line(winchGeo, winchMat);
  winchLine.visible = false;
  winchLine.frustumCulled = false;

  return {
    root,
    bodyGroup,
    wheels,
    frontWheelPivots,
    steeringWheel,
    brakeLightsMat,
    headLightMeshes,
    sirenRed,
    sirenBlue,
    turretGroup,
    barrelGroup,
    muzzlePoint,
    muzzleFlash,
    winchLine,
    glassMaterial,
    cockpitGroup,
    exteriorCabinGroup,
    updateCockpitGauges: gauge.draw,
    setDamageVisual: (ratio: number) => {
      const clamped = Math.max(0, Math.min(1, ratio));
      bodyGroup.scale.set(1, 1 - clamped * 0.04, 1 - clamped * 0.03);
      glassMaterial.color.setHex(clamped > 0.45 ? 0x6b7280 : 0x0c1724);
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
