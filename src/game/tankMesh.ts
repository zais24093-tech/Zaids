import * as THREE from 'three';
import { VehicleSpec, VehicleTuning } from './types';
import { createCockpitGaugeTexture, ProceduralTexturePack } from './textures';
import { VehicleMeshRig } from './vehicleMesh';

function createArmorExtrude(
  pts: [number, number][],
  width: number,
  bevelSize = 0.05,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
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
  geo.translate(0, 0, -innerW / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildTankMesh(
  spec: VehicleSpec,
  tuning: VehicleTuning,
  textures: ProceduralTexturePack,
): VehicleMeshRig {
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
  const hL = L * 0.5;
  const cl = spec.groundClearance + tuning.suspensionLevel * 0.025;
  const hullH = spec.silhouette === 'tank_bmp3' ? 0.92 : 0.86;
  const isWestern = spec.silhouette === 'tank_leopard' || spec.silhouette === 'tank_abrams';
  const isRussianMbt = spec.silhouette === 'tank_t90' || spec.silhouette === 'tank_t72';
  const isBmp = spec.silhouette === 'tank_bmp3';

  // Soft wide contact shadow
  const shadowDisc = new THREE.Mesh(
    track(new THREE.PlaneGeometry(W * 1.48, L * 1.32)),
    track(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    ),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.03;
  root.add(shadowDisc);

  // Calibrated Matte Tactical Steel Armor PBR Materials
  const useCamo = tuning.camoPattern !== 'none' && textures.camoTextures[tuning.camoPattern];
  const armorMat = track(
    new THREE.MeshPhysicalMaterial({
      color: useCamo ? 0xffffff : new THREE.Color(tuning.paintColor),
      map: useCamo ? textures.camoTextures[tuning.camoPattern] : null,
      bumpMap: textures.panelBump,
      bumpScale: 0.085,
      roughness: 0.62,
      metalness: 0.36,
      clearcoat: 0.08,
      envMapIntensity: 1.15,
    }),
  );

  const darkSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1b1e21,
      roughness: 0.55,
      metalness: 0.72,
    }),
  );

  const gunSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x262a2e,
      roughness: 0.42,
      metalness: 0.84,
      envMapIntensity: 1.25,
    }),
  );

  const rubberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x141517,
      roughness: 0.94,
      metalness: 0.04,
    }),
  );

  // Dedicated scrolling clone of track texture per vehicle instance
  const trackAlbedoInst = track(textures.trackAlbedo.clone());
  trackAlbedoInst.needsUpdate = true;
  const trackBumpInst = track(textures.trackBump.clone());
  trackBumpInst.needsUpdate = true;
  const trackMat = track(
    new THREE.MeshStandardMaterial({
      map: trackAlbedoInst,
      bumpMap: trackBumpInst,
      bumpScale: 0.22,
      roughness: 0.82,
      metalness: 0.58,
    }),
  );

  const headlightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.headlightAlbedo,
      emissive: 0xfff0c2,
      emissiveIntensity: 2.6,
      roughness: 0.1,
    }),
  );

  const brakeLightsMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xef4444,
      emissiveIntensity: 0.8,
      roughness: 0.2,
    }),
  );

  const shtoraRedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xff2222,
      emissive: 0xef4444,
      emissiveIntensity: 2.4,
      roughness: 0.15,
    }),
  );

  const eraMat = track(
    new THREE.MeshStandardMaterial({
      color: useCamo ? 0x3b4433 : new THREE.Color(tuning.paintColor).multiplyScalar(0.88),
      bumpMap: textures.panelBump,
      bumpScale: 0.06,
      roughness: 0.68,
      metalness: 0.34,
    }),
  );

  const glassMaterial = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1d1c,
      roughness: 0.08,
      metalness: 0.45,
      clearcoat: 1.0,
    }),
  );

  const exteriorCabinGroup = new THREE.Group();
  bodyGroup.add(exteriorCabinGroup);

  // 1. Sloped Armored Hull Extrusion
  const hullPts: [number, number][] = isBmp
    ? [
        [-hL, 0.22],
        [-hL + 1.05, hullH * 0.72],
        [-hL + 1.9, hullH],
        [hL - 0.15, hullH],
        [hL, hullH * 0.65],
        [hL - 0.22, 0.12],
        [-hL + 0.55, 0.04],
      ]
    : [
        [-hL, 0.34],
        [-hL + 1.15, hullH],
        [hL - 0.35, hullH],
        [hL, hullH * 0.78],
        [hL - 0.24, 0.14],
        [-hL + 0.72, 0.04],
      ];

  const innerHullW = W - spec.wheelWidth * 1.45;
  const hullGeo = track(createArmorExtrude(hullPts, innerHullW, 0.05));
  const hullMesh = new THREE.Mesh(hullGeo, armorMat);
  hullMesh.position.y = cl;
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  exteriorCabinGroup.add(hullMesh);

  // Driver periscope hatch & front glacis ERA bricks
  const drvHatch = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.1, 0.56)), darkSteelMat);
  drvHatch.position.set(0, cl + hullH + 0.06, -hL + 1.45);
  bodyGroup.add(drvHatch);

  // Front glacis Kontakt-5 / reactive armor wedges on T-90S & T-72B3M
  if (isRussianMbt) {
    const eraGeo = track(new THREE.BoxGeometry(0.46, 0.14, 0.32));
    for (let row = 0; row < 2; row++) {
      for (const ex of [-0.72, -0.24, 0.24, 0.72]) {
        const brick = new THREE.Mesh(eraGeo, eraMat);
        brick.position.set(ex, cl + hullH * (0.58 + row * 0.24), -hL + 0.52 + row * 0.44);
        brick.rotation.x = 0.52;
        exteriorCabinGroup.add(brick);
      }
    }
  } else if (isWestern) {
    // Crisp flat front mud flaps + composite front deck reinforcement
    const flapGeo = track(new THREE.BoxGeometry(spec.wheelWidth + 0.08, 0.42, 0.08));
    for (const side of [-1, 1]) {
      const flap = new THREE.Mesh(flapGeo, darkSteelMat);
      flap.position.set(side * (W * 0.5 - spec.wheelWidth * 0.45), cl + 0.26, -hL + 0.12);
      flap.rotation.x = 0.24;
      exteriorCabinGroup.add(flap);
    }
  }

  // Rear engine deck cooling louver grilles + exhaust ports
  const deckGrilleGeo = track(new THREE.PlaneGeometry(innerHullW * 0.72, 1.35));
  const deckGrille = new THREE.Mesh(
    deckGrilleGeo,
    track(new THREE.MeshStandardMaterial({ map: textures.grilleAlbedo, roughness: 0.7, metalness: 0.6 })),
  );
  deckGrille.rotation.x = -Math.PI / 2;
  deckGrille.position.set(0, cl + hullH + 0.055, hL - 1.25);
  exteriorCabinGroup.add(deckGrille);

  // Twin cylindrical rear auxiliary fuel drums (classic T-90S / T-72B3M silhouette!)
  if (isRussianMbt) {
    const drumGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 0.86, 14));
    for (const sx of [-0.58, 0.58]) {
      const drum = new THREE.Mesh(drumGeo, armorMat);
      drum.rotation.z = Math.PI / 2;
      drum.position.set(sx, cl + hullH * 0.86, hL + 0.26);
      drum.castShadow = true;
      exteriorCabinGroup.add(drum);
    }
  }

  // Rear log / tow cable beam across stern
  const towCable = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.055, innerHullW * 0.9, 8)), darkSteelMat);
  towCable.rotation.z = Math.PI / 2;
  towCable.position.set(0, cl + 0.52, hL + 0.08);
  exteriorCabinGroup.add(towCable);

  // Headlights & armored brush guards + rear taillights + Azerbaijani plate
  const headLightMeshes: THREE.Mesh[] = [];
  for (const sx of [-W * 0.32, W * 0.32]) {
    const hl = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 12)), headlightMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(sx, cl + hullH * 0.84, -hL + 0.44);
    bodyGroup.add(hl);
    headLightMeshes.push(hl);

    const tl = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.11, 0.08)), brakeLightsMat);
    tl.position.set(sx, cl + hullH * 0.72, hL + 0.02);
    bodyGroup.add(tl);
  }
  const plateMat = track(new THREE.MeshBasicMaterial({ map: textures.plateAlbedo }));
  const rPlate = new THREE.Mesh(track(new THREE.PlaneGeometry(0.56, 0.14)), plateMat);
  rPlate.position.set(0, cl + 0.58, hL + 0.05);
  bodyGroup.add(rPlate);

  // 2. Full Armored Track Running Gear (Dual Road Wheels + Drive Sprocket + Idler + Steel Track Loop + Side Skirts!)
  const wheels: THREE.Object3D[] = [];
  const wr = spec.wheelRadius;
  const tw = spec.wheelWidth;
  const wheelCount = isWestern ? 7 : 6;
  const wheelSpan = L * 0.78;
  const roadTireGeo = track(new THREE.CylinderGeometry(wr, wr, tw * 0.92, 18));
  const roadHubGeo = track(new THREE.CylinderGeometry(wr * 0.62, wr * 0.62, tw * 0.96, 10));
  const sprocketGeo = track(new THREE.CylinderGeometry(wr * 0.84, wr * 0.84, tw * 0.98, 12));

  const trackTopY = cl + wr * 1.15;
  const trackLen = wheelSpan + wr * 1.75;
  const trackSideGeo = track(new THREE.BoxGeometry(tw, 0.08, trackLen));
  const trackFrontWrapGeo = track(new THREE.CylinderGeometry(wr * 0.92, wr * 0.92, tw, 12, 1, false, 0, Math.PI));

  for (const side of [-1, 1]) {
    const trackX = side * (W * 0.5 - tw * 0.5);

    // Armored side skirt plates protecting upper track run + rubber lower edge strip
    const skirtPanels = isRussianMbt ? 5 : 4;
    const panelLen = (L * 0.86) / skirtPanels;
    for (let p = 0; p < skirtPanels; p++) {
      const skZ = -L * 0.43 + panelLen * (p + 0.5);
      const skirt = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.14, isWestern ? 0.62 : 0.52, panelLen - 0.03)),
        isRussianMbt && p < 3 ? eraMat : armorMat,
      );
      skirt.position.set(side * (W * 0.5 - 0.02), cl + hullH * 0.52, skZ);
      skirt.castShadow = true;
      exteriorCabinGroup.add(skirt);

      // Subtle dark rubber lower apron along each skirt segment
      const rubberStrip = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.10, 0.14, panelLen - 0.02)),
        rubberMat,
      );
      rubberStrip.position.set(side * (W * 0.5 - 0.02), cl + hullH * 0.25, skZ);
      exteriorCabinGroup.add(rubberStrip);
    }

    // Road wheels
    for (let i = 0; i < wheelCount; i++) {
      const wz = -wheelSpan * 0.5 + (i / (wheelCount - 1)) * wheelSpan;
      const wGrp = new THREE.Group();
      wGrp.position.set(trackX, wr, wz);
      const rubber = new THREE.Mesh(roadTireGeo, rubberMat);
      rubber.rotation.z = Math.PI / 2;
      rubber.castShadow = true;
      const hub = new THREE.Mesh(roadHubGeo, armorMat);
      hub.rotation.z = Math.PI / 2;
      wGrp.add(rubber, hub);
      root.add(wGrp);
      wheels.push(wGrp);
    }

    // Front idler + Rear toothed drive sprocket
    const idler = new THREE.Mesh(sprocketGeo, darkSteelMat);
    idler.rotation.z = Math.PI / 2;
    idler.position.set(trackX, wr * 1.28, -wheelSpan * 0.5 - wr * 1.05);
    const sprocket = new THREE.Mesh(sprocketGeo, darkSteelMat);
    sprocket.rotation.z = Math.PI / 2;
    sprocket.position.set(trackX, wr * 1.28, wheelSpan * 0.5 + wr * 1.05);
    root.add(idler, sprocket);
    wheels.push(idler, sprocket);

    // Steel Track Bands (bottom ground run + top return run + front/rear wrap arcs)
    const botTrack = new THREE.Mesh(trackSideGeo, trackMat);
    botTrack.position.set(trackX, 0.06, 0);
    const topTrack = new THREE.Mesh(trackSideGeo, trackMat);
    topTrack.position.set(trackX, trackTopY, 0);
    const frontArc = new THREE.Mesh(trackFrontWrapGeo, trackMat);
    frontArc.rotation.z = Math.PI / 2;
    frontArc.rotation.y = Math.PI / 2;
    frontArc.position.set(trackX, wr * 0.92, -wheelSpan * 0.5 - wr * 0.85);
    const rearArc = new THREE.Mesh(trackFrontWrapGeo, trackMat);
    rearArc.rotation.z = Math.PI / 2;
    rearArc.rotation.y = -Math.PI / 2;
    rearArc.position.set(trackX, wr * 0.92, wheelSpan * 0.5 + wr * 0.85);
    root.add(botTrack, topTrack, frontArc, rearArc);
  }

  // 3. Detailed Model-Specific Rotating Turret + Recoiling Cannon Barrel + Muzzle Flash!
  const turretGroup = new THREE.Group();
  const turY = cl + hullH + 0.04;
  turretGroup.position.set(0, turY, isBmp ? -0.15 : -0.25);
  exteriorCabinGroup.add(turretGroup);

  const turH = isBmp ? 0.56 : 0.68;

  if (spec.silhouette === 'tank_leopard') {
    // Sharp iconic angular Leopard 2A6 wedge turret + bustle
    const core = new THREE.Mesh(track(new THREE.BoxGeometry(W * 0.62, turH, 3.25)), armorMat);
    core.position.set(0, turH * 0.5, 0.45);
    core.castShadow = true;
    turretGroup.add(core);
    for (const sx of [-1, 1]) {
      const cheek = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, turH * 0.92, 1.45)), armorMat);
      cheek.position.set(sx * 0.68, turH * 0.48, -1.18);
      cheek.rotation.y = -sx * 0.48;
      cheek.castShadow = true;
      turretGroup.add(cheek);
    }
  } else if (spec.silhouette === 'tank_abrams') {
    // Broad flat-angled M1A2 Abrams Chobham composite turret + rear bustle rack
    const mainTur = new THREE.Mesh(track(new THREE.BoxGeometry(W * 0.68, turH, 3.55)), armorMat);
    mainTur.position.set(0, turH * 0.5, 0.45);
    mainTur.castShadow = true;
    turretGroup.add(mainTur);
    for (const sx of [-1, 1]) {
      const cheek = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, turH * 0.94, 1.35)), armorMat);
      cheek.position.set(sx * 0.84, turH * 0.48, -1.25);
      cheek.rotation.y = -sx * 0.36;
      turretGroup.add(cheek);
    }
    const bustleRack = new THREE.Mesh(track(new THREE.BoxGeometry(W * 0.64, 0.38, 0.72)), darkSteelMat);
    bustleRack.position.set(0, turH * 0.58, 2.48);
    turretGroup.add(bustleRack);
  } else if (isBmp) {
    // Low sleek BMP-3 twin-gun turret
    const tur = new THREE.Mesh(track(new THREE.CylinderGeometry(1.02, 1.24, turH, 10)), armorMat);
    tur.position.set(0, turH * 0.5, 0);
    tur.castShadow = true;
    turretGroup.add(tur);
  } else {
    // Low wide Soviet Cast Dome Turret + Kontakt-5 wedge ERA cheeks + rear stowage rack (T-90S / T-72B3M)
    const dome = new THREE.Mesh(track(new THREE.CylinderGeometry(1.18, 1.56, turH * 0.9, 18)), armorMat);
    dome.position.set(0, turH * 0.46, 0);
    dome.castShadow = true;
    turretGroup.add(dome);
    const bustleBox = new THREE.Mesh(track(new THREE.BoxGeometry(1.45, 0.36, 0.56)), darkSteelMat);
    bustleBox.position.set(0, turH * 0.5, 1.38);
    turretGroup.add(bustleBox);
    // Kontakt-5 arrowhead ERA wedges on front cheeks
    const eraCheekGeo = track(new THREE.BoxGeometry(0.84, 0.46, 0.72));
    for (const sx of [-1, 1]) {
      const wedge = new THREE.Mesh(eraCheekGeo, eraMat);
      wedge.position.set(sx * 0.88, turH * 0.42, -1.16);
      wedge.rotation.y = -sx * 0.44;
      wedge.rotation.x = 0.14;
      turretGroup.add(wedge);
    }
    // Iconic glowing red Shtora-1 IR dazzler eyes on T-90S!
    if (spec.silhouette === 'tank_t90') {
      for (const sx of [-0.62, 0.62]) {
        const box = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.24, 0.28)), darkSteelMat);
        box.position.set(sx, turH * 0.46, -1.48);
        const eye = new THREE.Mesh(track(new THREE.CircleGeometry(0.085, 12)), shtoraRedMat);
        eye.position.set(sx, turH * 0.46, -1.625);
        eye.rotation.y = Math.PI;
        turretGroup.add(box, eye);
      }
    }
  }

  // Commander cupola, gunner thermal sight box, heavy pintle MG, smoke grenade pods & twin antennas
  const cupola = new THREE.Mesh(track(new THREE.CylinderGeometry(0.36, 0.42, 0.20, 12)), darkSteelMat);
  cupola.position.set(0.42, turH + 0.08, 0.15);
  const sightBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.28, 0.38)), darkSteelMat);
  sightBox.position.set(-0.56, turH + 0.10, -0.35);
  const sightLens = new THREE.Mesh(track(new THREE.PlaneGeometry(0.22, 0.16)), glassMaterial);
  sightLens.position.set(-0.56, turH + 0.12, -0.545);
  sightLens.rotation.y = Math.PI;
  const mg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.032, 1.05, 8)), gunSteelMat);
  mg.rotation.x = Math.PI / 2;
  mg.position.set(0.42, turH + 0.26, -0.45);
  turretGroup.add(cupola, sightBox, sightLens, mg);

  for (const sx of [-1.18, 1.18]) {
    const pod = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.22, 0.48)), darkSteelMat);
    pod.position.set(sx, turH * 0.56, -0.25);
    pod.rotation.x = -0.32;
    const ant = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.022, 1.95, 6)), darkSteelMat);
    ant.position.set(sx * 0.85, turH + 0.92, 0.85);
    turretGroup.add(pod, ant);
  }

  // Recoiling Cannon Barrel Group (slides back on Z when firing!)
  const barrelGroup = new THREE.Group();
  barrelGroup.position.set(0, turH * 0.48, -1.15);
  turretGroup.add(barrelGroup);

  const mantlet = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.42, 0.58)), gunSteelMat);
  barrelGroup.add(mantlet);

  const barrelLen =
    spec.silhouette === 'tank_leopard'
      ? 5.4
      : isBmp
        ? 3.1
        : 4.5;
  const mainBarrel = new THREE.Mesh(
    track(new THREE.CylinderGeometry(isBmp ? 0.07 : 0.09, isBmp ? 0.095 : 0.12, barrelLen, 14)),
    gunSteelMat,
  );
  mainBarrel.rotation.x = Math.PI / 2;
  mainBarrel.position.z = -barrelLen * 0.5;
  mainBarrel.castShadow = true;
  barrelGroup.add(mainBarrel);

  // Bore evacuator / Fume extractor sleeve halfway along MBT cannon
  if (!isBmp) {
    const fume = new THREE.Mesh(track(new THREE.CylinderGeometry(0.145, 0.145, 0.88, 14)), gunSteelMat);
    fume.rotation.x = Math.PI / 2;
    fume.position.z = -barrelLen * 0.48;
    barrelGroup.add(fume);
    // Muzzle reference sensor ring at tip
    const muzzleRing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 14)), darkSteelMat);
    muzzleRing.rotation.x = Math.PI / 2;
    muzzleRing.position.z = -barrelLen + 0.05;
    barrelGroup.add(muzzleRing);
  } else {
    // Coaxial 30mm autocannon alongside 100mm tube on BMP-3
    const auto30 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.04, 3.25, 10)), gunSteelMat);
    auto30.rotation.x = Math.PI / 2;
    auto30.position.set(0.14, 0.02, -1.62);
    barrelGroup.add(auto30);
  }

  // Exact muzzle spawn anchor + bright Muzzle Flash starburst
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0, -barrelLen - 0.15);
  barrelGroup.add(muzzlePoint);

  const flashMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffd275,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    }),
  );
  const muzzleFlash = new THREE.Mesh(track(new THREE.ConeGeometry(0.95, 2.8, 10)), flashMat);
  muzzleFlash.rotation.x = -Math.PI / 2;
  muzzleFlash.position.set(0, 0, -barrelLen - 1.35);
  muzzleFlash.visible = false;
  barrelGroup.add(muzzleFlash);

  // 4. Gunner Sight FPS Cockpit (when pressing V inside a tank!)
  const cockpitGroup = new THREE.Group();
  const dashTopY = cl + hullH + 0.56;
  const dashZ = -1.2;
  const gauge = createCockpitGaugeTexture();
  track(gauge.texture);
  const bezel = new THREE.Mesh(track(new THREE.BoxGeometry(0.75, 0.26, 0.12)), darkSteelMat);
  bezel.position.set(0, dashTopY - 0.18, dashZ);
  const gaugePlane = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.68, 0.20)),
    track(new THREE.MeshBasicMaterial({ map: gauge.texture })),
  );
  gaugePlane.position.set(0, dashTopY - 0.18, dashZ + 0.068);
  const steeringWheel = new THREE.Group(); // yoke bar
  const yoke = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.06, 0.06)), darkSteelMat);
  steeringWheel.add(yoke);
  steeringWheel.position.set(0, dashTopY - 0.44, dashZ + 0.26);
  cockpitGroup.add(bezel, gaugePlane, steeringWheel);
  cockpitGroup.visible = false;
  bodyGroup.add(cockpitGroup);

  // Winch Cable
  const winchGeo = track(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]));
  const winchLine = new THREE.Line(winchGeo, track(new THREE.LineBasicMaterial({ color: 0xe09f3e })));
  winchLine.visible = false;
  winchLine.frustumCulled = false;

  return {
    root,
    bodyGroup,
    wheels,
    frontWheelPivots: [],
    steeringWheel,
    brakeLightsMat,
    headLightMeshes,
    turretGroup,
    barrelGroup,
    muzzlePoint,
    muzzleFlash,
    winchLine,
    glassMaterial,
    cockpitGroup,
    exteriorCabinGroup,
    scrollTracks: (deltaDist: number) => {
      trackAlbedoInst.offset.y -= deltaDist * 0.45;
      trackBumpInst.offset.y -= deltaDist * 0.45;
    },
    updateCockpitGauges: gauge.draw,
    setDamageVisual: (ratio: number) => {
      const clamped = Math.max(0, Math.min(1, ratio));
      bodyGroup.scale.set(1, 1 - clamped * 0.03, 1 - clamped * 0.02);
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
