import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GameAudioEngine } from './audio';
import {
  compassLabelFromHeading,
  countPuncturedTires,
  createInitialVehicleState,
  createMissionRuntime,
  setXtqOrderState,
  stepMissionLogic,
  stepVehiclePhysics,
} from './physics';
import { createProceduralTextures, ProceduralTexturePack } from './textures';
import {
  CameraMode,
  GameState,
  HudSnapshot,
  MissionDefinition,
  MissionRuntime,
  OpticsMode,
  OverlayModal,
  PhysicsVehicleState,
  TimePreset,
  TirePressureMode,
  VehicleTuning,
  WeatherMode,
  XtqOrder,
} from './types';
import { buildVehicleMesh, getVehicleSideProfile, VehicleMeshRig } from './vehicleMesh';
import { getDefaultTuning, getVehicleById } from './vehicles';
import {
  AZERBAIJAN_RADIO_LINES,
  findNearestWinchAnchor,
  getRegionAt,
  getRegionById,
  getRoadDistance,
  groundHeightAt,
  MISSIONS,
  ROAD_HALF_WIDTH,
  SURFACE_LABELS,
  WEATHER_LABELS,
} from './worldData';
import { buildAzerbaijanWorld, WorldVisuals } from './worldMesh';

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _dummy = new THREE.Object3D();

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onMissionComplete: (mission: MissionDefinition, score: number, elapsedSec: number) => void;
  onRegionDiscover: (regionId: string) => void;
}

export class AzerbaijanGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: ProceduralTexturePack;
  private world: WorldVisuals;
  private audio = new GameAudioEngine();

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private headSpotLight: THREE.PointLight;

  // Game State
  private gameState: GameState = 'title';
  private overlay: OverlayModal = 'none';
  private selectedVehicleId = 'lc300';
  private tunings: Record<string, VehicleTuning> = {};
  private vehicleState: PhysicsVehicleState;
  private vehicleRig: VehicleMeshRig | null = null;
  private missionRuntime: MissionRuntime = createMissionRuntime(null);

  private weather: WeatherMode = 'clear';
  private timePreset: TimePreset = 'noon';
  private timeOfDayHours = 17.0;
  private cameraMode: CameraMode = 'tps';
  private opticsMode: OpticsMode = 'normal';
  private photoFilter: HudSnapshot['photoFilter'] = 'natural';

  private uavX = -40;
  private uavZ = 10;
  private uavBattery = 100;

  private discoveredRegions = new Set<string>(['agdam']);
  private score = 0;
  private bestScore = 0;
  private radioMessage = 'Mərkəz: Qarabağ & Xəzər əməliyyat bölgəsinə xoş gəlmisiniz.';
  private radioSender = 'Dispetçer';
  private radioTimer = 0;

  // Input state (Keyboard + Mobile Touch Virtual Joystick)
  private keys = new Set<string>();
  private shiftUpPending = false;
  private shiftDownPending = false;
  private virtualSteer = 0;
  private virtualThrottle = 0;
  private virtualBrake = 0;
  private virtualHandbrake = false;
  private virtualUavX = 0;
  private virtualUavZ = 0;

  // Camera & Juice
  private camPos = new THREE.Vector3(-40, 14, 30);
  private camLook = new THREE.Vector3(-40, 4, 10);
  private trauma = 0;
  private hitstop = 0;
  private titleOrbitAngle = 0.65;
  private gaugeTimer = 0;
  private hudTimer = 0;
  private clockPrev = performance.now();
  private frameId = 0;
  private disposed = false;

  // Fixed-capacity pooled weather/dust particle system (zero GC in loop)
  private readonly particleCount = 160;
  private particlesMesh: THREE.InstancedMesh;
  private pPosX = new Float32Array(160);
  private pPosY = new Float32Array(160);
  private pPosZ = new Float32Array(160);
  private pVelX = new Float32Array(160);
  private pVelY = new Float32Array(160);
  private pVelZ = new Float32Array(160);
  private pLife = new Float32Array(160);

  // Coop ally positions
  private allies = [
    { x: -34, z: 16, name: 'Qrup Alpha' },
    { x: -46, z: 18, name: 'Qrup Bravo' },
  ];

  private targetMarkerMeshes: { mesh: THREE.Object3D; id: string }[] = [];

  // Tank / Turret Combat State
  private cannonCooldownSec = 0;
  private cannonMaxCooldownSec = 2.0;
  private shotsFired = 0;
  private kills = 0;
  private ammoRemaining = 40;
  private recoilOffset = 0;
  private muzzleFlashTimer = 0;
  private turretYaw = 0;
  private lastReloadReady = true;
  private projectiles: {
    mesh: THREE.Mesh;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    damageRadius: number;
    caliberMm: number;
  }[] = [];
  private explosions: {
    fireball: THREE.Mesh;
    ring: THREE.Mesh;
    age: number;
    maxAge: number;
  }[] = [];
  private pointerDownClient = { x: 0, y: 0 };

  constructor(
    container: HTMLElement,
    callbacks: EngineCallbacks,
    initialVehicleId: string,
    initialTunings: Record<string, VehicleTuning>,
    initialDiscovered: string[],
    initialBestScore: number,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.selectedVehicleId = initialVehicleId;
    this.tunings = { ...initialTunings };
    this.discoveredRegions = new Set(initialDiscovered.length > 0 ? initialDiscovered : ['agdam']);
    this.bestScore = initialBestScore;

    // Detect software WebGL strictly from renderer string
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc9b89c);
    this.scene.fog = new THREE.FogExp2(0xc9b89c, 0.0022);

    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.25,
      1350,
    );

    // Mandatory Studio Environment Reflections (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Balanced warm/cool lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xbad7f2, 0x705d42, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffdfb0, 2.2);
    this.sunLight.position.set(80, 110, 60);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      const d = 85;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.headSpotLight = new THREE.PointLight(0xfff1cc, 0, 42, 1.5);
    this.scene.add(this.headSpotLight);

    // Procedural textures & seamless Azerbaijan open world
    this.textures = createProceduralTextures(
      this.isSoftwareGl ? 1 : this.renderer.capabilities.getMaxAnisotropy(),
    );
    this.world = buildAzerbaijanWorld(this.textures);
    this.scene.add(this.world.group);

    // Instanced particle ring buffer (dust / mud spray / rain / snow)
    const pGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xe6dcc8, transparent: true, opacity: 0.55 });
    this.particlesMesh = new THREE.InstancedMesh(pGeo, pMat, this.particleCount);
    this.particlesMesh.frustumCulled = false;
    this.scene.add(this.particlesMesh);
    for (let i = 0; i < this.particleCount; i++) {
      this.pLife[i] = 0;
    }

    // Spawn player directly on the paved Aghdam-Shusha highway corridor facing Shusha Fortress
    const spec = getVehicleById(this.selectedVehicleId);
    const roadHeading = Math.atan2(75, -35); // forward (-sin, -cos) points along (-75, +35) towards Shusha
    this.vehicleState = createInitialVehicleState(spec, -40, 10, roadHeading);
    this.rebuildVehicleMesh();
    this.applyAtmosphere();

    // Events
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);
    this.renderer.domElement.addEventListener('pointerdown', this.handleCanvasPointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handleCanvasPointerUp);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Autostart support via URL query param (skip audio unlock until real user gesture)
    if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      this.startGame(false);
    } else {
      document.body.dataset.state = 'title';
    }

    this.pushHudSnapshot();
    this.clockPrev = performance.now();
    this.tick();
  }

  private getCurrentTuning() {
    const spec = getVehicleById(this.selectedVehicleId);
    return this.tunings[spec.id] ?? getDefaultTuning(spec);
  }

  private rebuildVehicleMesh(): void {
    if (this.vehicleRig) {
      this.scene.remove(this.vehicleRig.root);
      this.scene.remove(this.vehicleRig.winchLine);
      this.vehicleRig.dispose();
    }
    const spec = getVehicleById(this.selectedVehicleId);
    const tuning = this.getCurrentTuning();
    this.vehicleRig = buildVehicleMesh(spec, tuning, this.textures, this.isSoftwareGl);
    this.scene.add(this.vehicleRig.root);
    this.scene.add(this.vehicleRig.winchLine);
    this.vehicleRig.root.position.set(this.vehicleState.x, this.vehicleState.y, this.vehicleState.z);
    this.vehicleRig.root.rotation.y = this.vehicleState.heading;
  }

  private rebuildTacticalMarkers(): void {
    while (this.world.targetMarkersGroup.children.length > 0) {
      this.world.targetMarkersGroup.remove(this.world.targetMarkersGroup.children[0]);
    }
    this.targetMarkerMeshes = [];
    const targets = this.missionRuntime.active?.tacticalTargets ?? [];
    for (const t of targets) {
      const grp = new THREE.Group();
      const color = t.kind === 'hostage' ? 0x38bdf8 : t.kind === 'perimeter' ? 0xf59e0b : 0xef4444;

      if (t.kind === 'hostile') {
        // Armored hostile concrete bunker + dark turret block + red hazard beacon
        const base = new THREE.Mesh(
          new THREE.BoxGeometry(5.6, 2.3, 4.4),
          new THREE.MeshStandardMaterial({ color: 0x4b514c, roughness: 0.9, metalness: 0.15 }),
        );
        base.position.y = 1.15;
        base.castShadow = !this.isSoftwareGl;
        base.receiveShadow = !this.isSoftwareGl;

        const sandbag = new THREE.Mesh(
          new THREE.BoxGeometry(6.4, 0.95, 5.2),
          new THREE.MeshStandardMaterial({ color: 0x8f7d5e, roughness: 0.96 }),
        );
        sandbag.position.y = 0.48;

        const turretBox = new THREE.Mesh(
          new THREE.BoxGeometry(2.6, 1.15, 2.8),
          new THREE.MeshStandardMaterial({ color: 0x313834, roughness: 0.65, metalness: 0.45 }),
        );
        turretBox.position.y = 2.85;

        const slit = new THREE.Mesh(
          new THREE.BoxGeometry(3.8, 0.42, 4.5),
          new THREE.MeshBasicMaterial({ color: 0x111518 }),
        );
        slit.position.y = 1.75;

        const gun = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.14, 2.8, 8),
          new THREE.MeshStandardMaterial({ color: 0x1c2124, metalness: 0.65, roughness: 0.4 }),
        );
        gun.rotation.x = Math.PI / 2;
        gun.position.set(0, 2.85, 1.8);

        const beacon = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.9, 0),
          new THREE.MeshBasicMaterial({ color }),
        );
        beacon.position.y = 5.4;

        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.1, 14, 6),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35 }),
        );
        pole.position.y = 7.5;

        grp.add(sandbag, base, slit, turretBox, gun, beacon, pole);
      } else {
        const body = new THREE.Mesh(
          new THREE.OctahedronGeometry(1.1, 0),
          new THREE.MeshBasicMaterial({ color }),
        );
        body.position.y = 2.6;
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.12, 0.12, 16, 6),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.4 }),
        );
        pole.position.y = 8;
        grp.add(body, pole);
      }

      grp.position.set(t.x, groundHeightAt(t.x, t.z), t.z);
      this.world.targetMarkersGroup.add(grp);
      this.targetMarkerMeshes.push({ mesh: grp, id: t.id });
    }
  }

  private applyAtmosphere(): void {
    let skyHex = 0x89b7de;
    let fogDensity = 0.0014;
    let sunColor = 0xfff0d4;
    let sunInt = 2.25;
    let hemiSky = 0xb8daf5;
    let hemiGnd = 0x6b5c46;
    let hemiInt = 0.88;
    let sunY = 120;
    let sunX = 75;

    if (this.timePreset === 'dawn') {
      skyHex = 0xd8a88b;
      sunColor = 0xffb380;
      sunInt = 1.6;
      sunY = 48;
      sunX = 140;
      this.timeOfDayHours = 6.5;
    } else if (this.timePreset === 'noon') {
      skyHex = 0x85b9e8;
      sunColor = 0xfffaf0;
      sunInt = 2.45;
      sunY = 170;
      sunX = 35;
      this.timeOfDayHours = 12.5;
    } else if (this.timePreset === 'golden') {
      skyHex = 0xd2a878;
      sunColor = 0xffcf88;
      sunInt = 2.1;
      sunY = 54;
      sunX = -120;
      this.timeOfDayHours = 17.5;
    } else if (this.timePreset === 'night') {
      skyHex = 0x0f1826;
      sunColor = 0x7096c4;
      sunInt = 0.52;
      hemiSky = 0x243854;
      hemiGnd = 0x11151b;
      hemiInt = 0.48;
      sunY = 95;
      this.timeOfDayHours = 22.5;
    }

    if (this.weather === 'fog') {
      skyHex = this.timePreset === 'night' ? 0x1a222c : 0xb4bec4;
      fogDensity = 0.0085;
      sunInt *= 0.65;
    } else if (this.weather === 'rain') {
      skyHex = this.timePreset === 'night' ? 0x121922 : 0x6c7a88;
      fogDensity = 0.0038;
      sunInt *= 0.62;
      this.world.roadMaterial.roughness = 0.22; // Wet asphalt shader reflection!
      this.world.roadMaterial.metalness = 0.48;
    } else if (this.weather === 'snow') {
      skyHex = this.timePreset === 'night' ? 0x1a2433 : 0xcdd6de;
      fogDensity = 0.0048;
      this.world.roadMaterial.roughness = 0.52;
      this.world.roadMaterial.metalness = 0.14;
    } else if (this.weather === 'dust') {
      skyHex = this.timePreset === 'night' ? 0x221b14 : 0xc9aa7d;
      fogDensity = 0.0046;
      this.world.roadMaterial.roughness = 0.85;
      this.world.roadMaterial.metalness = 0.04;
    } else {
      this.world.roadMaterial.roughness = 0.72;
      this.world.roadMaterial.metalness = 0.08;
    }

    (this.scene.background as THREE.Color).setHex(skyHex);
    (this.scene.fog as THREE.FogExp2).color.setHex(skyHex);
    (this.scene.fog as THREE.FogExp2).density = fogDensity;
    this.sunLight.color.setHex(sunColor);
    this.sunLight.intensity = sunInt;
    this.sunLight.position.set(this.vehicleState.x + sunX, sunY, this.vehicleState.z + 65);
    this.hemiLight.color.setHex(hemiSky);
    this.hemiLight.groundColor.setHex(hemiGnd);
    this.hemiLight.intensity = hemiInt;

    // Sync atmospheric gradient sky dome & sun disc
    let topHex = 0x2c68ad;
    if (this.timePreset === 'dawn') topHex = 0x3a527a;
    else if (this.timePreset === 'noon') topHex = 0x1e64b8;
    else if (this.timePreset === 'golden') topHex = 0x2d5894;
    else if (this.timePreset === 'night') topHex = 0x050a14;

    if (this.weather === 'fog') topHex = this.timePreset === 'night' ? 0x121922 : 0x8d9aa4;
    else if (this.weather === 'rain') topHex = this.timePreset === 'night' ? 0x0c131c : 0x455464;
    else if (this.weather === 'snow') topHex = this.timePreset === 'night' ? 0x111926 : 0xa5b4c2;
    else if (this.weather === 'dust') topHex = this.timePreset === 'night' ? 0x18130e : 0xa0825a;

    this.world.skyUniforms.horizonColor.value.setHex(skyHex);
    this.world.skyUniforms.topColor.value.setHex(topHex);
    this.world.skyUniforms.sunColor.value.setHex(sunColor);
    this.world.skyUniforms.sunDir.value.set(sunX, sunY, 65).normalize();

    let cloudHex = 0xf6f1e7;
    let cloudOpacity = 0.48;
    if (this.timePreset === 'dawn') cloudHex = 0xffdec8;
    else if (this.timePreset === 'golden') cloudHex = 0xffdfa8;
    else if (this.timePreset === 'night') {
      cloudHex = 0x1e2c40;
      cloudOpacity = 0.28;
    }
    if (this.weather === 'rain') {
      cloudHex = this.timePreset === 'night' ? 0x18222e : 0x7b8996;
      cloudOpacity = 0.62;
    } else if (this.weather === 'fog') {
      cloudHex = this.timePreset === 'night' ? 0x1b2430 : 0xc8d0d6;
      cloudOpacity = 0.56;
    } else if (this.weather === 'dust') {
      cloudHex = this.timePreset === 'night' ? 0x261e16 : 0xd8be96;
      cloudOpacity = 0.52;
    }
    this.world.cloudMaterial.color.setHex(cloudHex);
    this.world.cloudMaterial.opacity = cloudOpacity;
  }

  // Public Controls called from React UI
  public startGame(unlockAudio = true): void {
    if (unlockAudio) this.audio.unlock();
    this.gameState = 'playing';
    this.overlay = 'none';
    document.body.dataset.state = 'playing';
    this.keys.clear();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.pushHudSnapshot();
  }

  public setPaused(paused: boolean): void {
    if (this.gameState === 'title' || this.gameState === 'gameover') return;
    this.gameState = paused ? 'paused' : 'playing';
    if (!paused) this.overlay = 'none';
    document.body.dataset.state = this.gameState;
    this.keys.clear();
    this.pushHudSnapshot();
  }

  public openOverlay(modal: OverlayModal): void {
    if (modal === 'none') {
      this.overlay = 'none';
      if (this.gameState === 'paused') {
        this.gameState = 'playing';
        document.body.dataset.state = 'playing';
      }
    } else {
      this.overlay = modal;
      if (this.gameState === 'playing') {
        this.gameState = 'paused';
        document.body.dataset.state = 'paused';
      }
      this.keys.clear();
    }
    this.pushHudSnapshot();
  }

  public selectVehicle(id: string, tuning?: VehicleTuning): void {
    this.selectedVehicleId = id;
    if (tuning) {
      this.tunings[id] = tuning;
    } else if (!this.tunings[id]) {
      this.tunings[id] = getDefaultTuning(getVehicleById(id));
    }
    const spec = getVehicleById(id);
    this.vehicleState = createInitialVehicleState(
      spec,
      this.vehicleState.x,
      this.vehicleState.z,
      this.vehicleState.heading,
    );
    this.ammoRemaining = 40;
    this.cannonCooldownSec = 0;
    this.cannonMaxCooldownSec = spec.reloadSec ?? 2.0;
    this.recoilOffset = 0;
    this.muzzleFlashTimer = 0;
    this.turretYaw = 0;
    this.lastReloadReady = true;
    this.rebuildVehicleMesh();
    this.pushHudSnapshot();
  }

  public updateTuning(vehicleId: string, tuning: VehicleTuning): void {
    this.tunings[vehicleId] = { ...tuning };
    if (vehicleId === this.selectedVehicleId) {
      this.rebuildVehicleMesh();
    }
    this.pushHudSnapshot();
  }

  private snapChaseCamera(): void {
    const spec = getVehicleById(this.selectedVehicleId);
    const fwdX = -Math.sin(this.vehicleState.heading);
    const fwdZ = -Math.cos(this.vehicleState.heading);
    const isPortrait = this.camera.aspect < 0.85;
    const followDist = spec.length * (isPortrait ? 1.75 : 1.4) + (isPortrait ? 4.4 : 2.9);
    const followH = spec.height * 1.12 + (isPortrait ? 2.5 : 1.85);
    const desX = this.vehicleState.x - fwdX * followDist;
    const desZ = this.vehicleState.z - fwdZ * followDist;
    const desY = Math.max(groundHeightAt(desX, desZ) + 1.6, this.vehicleState.y + followH);
    this.camPos.set(desX, desY, desZ);
    this.camLook.set(this.vehicleState.x + fwdX * 6, this.vehicleState.y + 1.4, this.vehicleState.z + fwdZ * 6);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  public fastTravelToRegion(regionId: string): void {
    const reg = getRegionById(regionId);
    const spec = getVehicleById(this.selectedVehicleId);
    this.vehicleState = createInitialVehicleState(spec, reg.x, reg.z, 0.4);
    this.weather = reg.defaultWeather;
    this.uavX = reg.x;
    this.uavZ = reg.z;
    this.missionRuntime = createMissionRuntime(null);
    this.rebuildTacticalMarkers();
    this.discoveredRegions.add(reg.id);
    this.callbacks.onRegionDiscover(reg.id);
    this.applyAtmosphere();
    this.snapChaseCamera();
    this.setRadio(`${reg.name} bölgəsinə keçid edildi. Hava: ${WEATHER_LABELS[this.weather]}.`, 'Mərkəz');
    this.startGame();
  }

  public startMission(mission: MissionDefinition): void {
    const spec = getVehicleById(this.selectedVehicleId);
    this.vehicleState = createInitialVehicleState(spec, mission.startX, mission.startZ, mission.startHeading);
    this.missionRuntime = createMissionRuntime(mission);
    this.weather = mission.weather;
    this.timePreset = mission.timePreset;
    this.uavX = mission.startX;
    this.uavZ = mission.startZ;
    this.uavBattery = 100;
    this.opticsMode = 'normal';
    this.allies = [
      { x: mission.startX + 8, z: mission.startZ + 8, name: 'Qrup Alpha' },
      { x: mission.startX - 8, z: mission.startZ + 10, name: 'Qrup Bravo' },
    ];
    this.ammoRemaining = 40;
    this.cannonCooldownSec = 0;
    this.cannonMaxCooldownSec = spec.reloadSec ?? 2.0;
    this.recoilOffset = 0;
    this.muzzleFlashTimer = 0;
    this.turretYaw = 0;
    this.lastReloadReady = true;
    this.clearCombatEntities();
    this.rebuildTacticalMarkers();
    this.applyAtmosphere();
    this.snapChaseCamera();
    const lines = AZERBAIJAN_RADIO_LINES[mission.mode] ?? AZERBAIJAN_RADIO_LINES.freeroam;
    this.setRadio(lines[0], mission.mode === 'tactical' ? 'Qərargah' : 'Dispetçer');
    this.startGame();
  }

  public startTankMission(tankVehicleId?: string): void {
    const curSpec = getVehicleById(this.selectedVehicleId);
    const chosenId = tankVehicleId ?? (curSpec.vehicleClass === 'tank' ? curSpec.id : 't90s');
    const chosenSpec = getVehicleById(chosenId);
    this.selectedVehicleId = chosenSpec.id;
    if (!this.tunings[chosenSpec.id]) {
      this.tunings[chosenSpec.id] = getDefaultTuning(chosenSpec);
    }
    this.rebuildVehicleMesh();
    const tankMission =
      MISSIONS.find((m) => m.id === 'tactical_agdam_tanks') ??
      MISSIONS.find((m) => m.recommendedClass === 'tank') ??
      MISSIONS[0];
    this.startMission(tankMission);
  }

  public restartCurrentMission(): void {
    if (this.missionRuntime.active) {
      this.startMission(this.missionRuntime.active);
    } else {
      const reg = getRegionAt(this.vehicleState.x, this.vehicleState.z);
      this.fastTravelToRegion(reg.id);
    }
  }

  public returnToTitle(): void {
    this.gameState = 'title';
    this.overlay = 'none';
    document.body.dataset.state = 'title';
    this.keys.clear();
    this.pushHudSnapshot();
  }

  public setWeather(weather: WeatherMode): void {
    this.weather = weather;
    this.applyAtmosphere();
    this.pushHudSnapshot();
  }

  public setTimePreset(preset: TimePreset): void {
    this.timePreset = preset;
    this.applyAtmosphere();
    this.pushHudSnapshot();
  }

  public toggleCameraMode(): void {
    if (this.cameraMode === 'tps') this.cameraMode = 'cockpit';
    else this.cameraMode = 'tps';
    this.pushHudSnapshot();
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    if (mode === 'uav') {
      this.uavX = this.vehicleState.x;
      this.uavZ = this.vehicleState.z;
    }
    this.pushHudSnapshot();
  }

  public cycleOptics(): void {
    const order: OpticsMode[] = ['normal', 'nvg', 'thermal'];
    this.opticsMode = order[(order.indexOf(this.opticsMode) + 1) % order.length];
    this.pushHudSnapshot();
  }

  public toggleDiffLock(): void {
    this.vehicleState.diffLock = !this.vehicleState.diffLock;
    this.pushHudSnapshot();
  }

  public toggleLowRange(): void {
    this.vehicleState.lowRange = !this.vehicleState.lowRange;
    this.pushHudSnapshot();
  }

  public toggleManualMode(): void {
    this.vehicleState.manualMode = !this.vehicleState.manualMode;
    this.pushHudSnapshot();
  }

  public cycleTirePressure(): void {
    const modes: TirePressureMode[] = ['normal', 'mud', 'sand', 'snow'];
    this.vehicleState.tirePressure = modes[(modes.indexOf(this.vehicleState.tirePressure) + 1) % modes.length];
    this.pushHudSnapshot();
  }

  public toggleWinch(): void {
    if (this.vehicleState.winchActive) {
      this.vehicleState.winchActive = false;
    } else {
      const anchor = findNearestWinchAnchor(this.vehicleState.x, this.vehicleState.z, 55);
      if (anchor) {
        this.vehicleState.winchActive = true;
        this.vehicleState.winchAnchorX = anchor.x;
        this.vehicleState.winchAnchorZ = anchor.z;
        this.setRadio(`Vinç qoşuldu: ${anchor.label}`, 'Sistem');
      } else {
        this.setRadio('Yaxında vinç dayağı yoxdur.', 'Sistem');
      }
    }
    this.pushHudSnapshot();
  }

  public toggleHeadlights(): void {
    this.vehicleState.headlightsOn = !this.vehicleState.headlightsOn;
    this.pushHudSnapshot();
  }

  public toggleSiren(): void {
    this.vehicleState.sirenOn = !this.vehicleState.sirenOn;
    this.pushHudSnapshot();
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.pushHudSnapshot();
  }

  public setXtqOrder(order: XtqOrder): void {
    setXtqOrderState(this.missionRuntime, order);
    const label =
      order === 'advance'
        ? 'XTQ: İrəliləyin, hədəfləri təmizləyin!'
        : order === 'flank'
          ? 'XTQ: Cinahdan perimetri bağlayın!'
          : order === 'rescue'
            ? 'XTQ: Girov qrupunu xilas edin!'
            : 'XTQ: Mövqeni saxlayın.';
    this.setRadio(label, 'Komandir');
    this.pushHudSnapshot();
  }

  public cyclePhotoFilter(): void {
    const arr: HudSnapshot['photoFilter'][] = ['natural', 'cinematic', 'vintage', 'bw'];
    this.photoFilter = arr[(arr.indexOf(this.photoFilter) + 1) % arr.length];
    this.pushHudSnapshot();
  }

  public repairVehicle(): void {
    const spec = getVehicleById(this.selectedVehicleId);
    this.vehicleState.hp = spec.armorHp;
    this.vehicleState.tireHealth = [100, 100, 100, 100];
    this.vehicleState.fuel = spec.fuelCapacity;
    this.ammoRemaining = 40;
    this.cannonCooldownSec = 0;
    this.vehicleRig?.setDamageVisual(0);
    this.setRadio('Texniki xidmət: Avtomobil tam təmir edildi, yanacaq və döyüş sursatı dolduruldu.', 'Qaraj');
    this.pushHudSnapshot();
  }

  private setRadio(msg: string, sender: string): void {
    this.radioMessage = msg;
    this.radioSender = sender;
    this.radioTimer = 0;
    this.audio.playRadioBeep();
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public setVirtualDriveInput(
    steer: number,
    throttle: number,
    brake: number,
    handbrake: boolean,
  ): void {
    this.virtualSteer = Math.max(-1, Math.min(1, steer));
    this.virtualThrottle = Math.max(0, Math.min(1, throttle));
    this.virtualBrake = Math.max(0, Math.min(1, brake));
    this.virtualHandbrake = handbrake;
  }

  public setVirtualUavInput(dx: number, dz: number): void {
    this.virtualUavX = Math.max(-1, Math.min(1, dx));
    this.virtualUavZ = Math.max(-1, Math.min(1, dz));
  }

  public shiftGearUp(): void {
    this.shiftUpPending = true;
  }

  public shiftGearDown(): void {
    this.shiftDownPending = true;
  }

  public honkHorn(): void {
    this.audio.playHorn();
  }

  private clearAllInputs(): void {
    this.keys.clear();
    this.virtualSteer = 0;
    this.virtualThrottle = 0;
    this.virtualBrake = 0;
    this.virtualHandbrake = false;
    this.virtualUavX = 0;
    this.virtualUavZ = 0;
  }

  private handleBlur = (): void => {
    this.clearAllInputs();
  };

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.clearAllInputs();
    }
  };

  private handleCanvasPointerDown = (e: PointerEvent): void => {
    this.pointerDownClient.x = e.clientX;
    this.pointerDownClient.y = e.clientY;
  };

  private handleCanvasPointerUp = (e: PointerEvent): void => {
    if (this.gameState !== 'playing' || this.overlay !== 'none' || this.cameraMode === 'uav' || this.cameraMode === 'photo') {
      return;
    }
    const move = Math.hypot(e.clientX - this.pointerDownClient.x, e.clientY - this.pointerDownClient.y);
    if (move < 10 && e.button === 0) {
      const spec = getVehicleById(this.selectedVehicleId);
      if (spec.hasTurret) {
        this.fireCannon();
      }
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }

    if (this.gameState === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.overlay !== 'none') this.openOverlay('none');
      else if (this.gameState === 'playing') this.setPaused(true);
      else if (this.gameState === 'paused') this.setPaused(false);
      return;
    }

    // One-shot bindings
    if (!e.repeat) {
      if (code === 'KeyV') this.toggleCameraMode();
      else if (code === 'KeyM') this.openOverlay(this.overlay === 'map' ? 'none' : 'map');
      else if (code === 'KeyB') this.openOverlay(this.overlay === 'garage' ? 'none' : 'garage');
      else if (code === 'KeyU') this.setCameraMode(this.cameraMode === 'uav' ? 'tps' : 'uav');
      else if (code === 'KeyN') this.cycleOptics();
      else if (code === 'KeyL') this.toggleDiffLock();
      else if (code === 'KeyK') this.toggleLowRange();
      else if (code === 'KeyT') this.toggleManualMode();
      else if (code === 'KeyJ') this.toggleWinch();
      else if (code === 'KeyF') this.setCameraMode(this.cameraMode === 'photo' ? 'tps' : 'photo');
      else if (code === 'KeyO') this.toggleMute();
      else if (code === 'KeyH') this.toggleHeadlights();
      else if (code === 'KeyG') this.audio.playHorn();
      else if (code === 'KeyE') this.shiftUpPending = true;
      else if (code === 'KeyQ') this.shiftDownPending = true;
      else if (code === 'Digit1') this.setXtqOrder('advance');
      else if (code === 'Digit2') this.setXtqOrder('flank');
      else if (code === 'Digit3') this.setXtqOrder('rescue');
      else if (code === 'KeyC' || (code === 'Enter' && this.gameState === 'playing' && getVehicleById(this.selectedVehicleId).hasTurret)) {
        this.fireCannon();
      }
      else if (code === 'KeyR' && this.gameState === 'playing') this.restartCurrentMission();
    }

    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private spawnParticle(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number): void {
    for (let i = 0; i < this.particleCount; i++) {
      if (this.pLife[i] <= 0) {
        this.pPosX[i] = x;
        this.pPosY[i] = y;
        this.pPosZ[i] = z;
        this.pVelX[i] = vx;
        this.pVelY[i] = vy;
        this.pVelZ[i] = vz;
        this.pLife[i] = life;
        return;
      }
    }
  }

  private clearCombatEntities(): void {
    for (const p of this.projectiles) {
      this.scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
    }
    this.projectiles = [];
    for (const ex of this.explosions) {
      this.scene.remove(ex.fireball);
      this.scene.remove(ex.ring);
      ex.fireball.geometry.dispose();
      (ex.fireball.material as THREE.Material).dispose();
      ex.ring.geometry.dispose();
      (ex.ring.material as THREE.Material).dispose();
    }
    this.explosions = [];
  }

  private findNearestHostileTarget(maxDist: number, maxConeRad: number): { x: number; z: number; dist: number; yawOffset: number } | null {
    const targets = this.missionRuntime.active?.tacticalTargets ?? [];
    let best: { x: number; z: number; dist: number; yawOffset: number } | null = null;
    for (const t of targets) {
      if (t.neutralized || t.kind === 'hostage') continue;
      const dx = t.x - this.vehicleState.x;
      const dz = t.z - this.vehicleState.z;
      const dist = Math.hypot(dx, dz);
      if (dist > maxDist || dist < 4) continue;
      const worldYaw = Math.atan2(-dx, -dz);
      let diff = worldYaw - this.vehicleState.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) <= maxConeRad) {
        if (!best || dist < best.dist) {
          best = { x: t.x, z: t.z, dist, yawOffset: diff };
        }
      }
    }
    return best;
  }

  public fireCannon(): boolean {
    const spec = getVehicleById(this.selectedVehicleId);
    if (!spec.hasTurret || !this.vehicleRig) return false;
    if (this.gameState !== 'playing' || this.overlay !== 'none') return false;
    if (this.cannonCooldownSec > 0 || this.ammoRemaining <= 0) return false;

    this.audio.unlock();
    const caliberMm = spec.cannonCaliberMm ?? (spec.isTracked ? 125 : 30);
    const maxCd = spec.reloadSec ?? (spec.isTracked ? 2.0 : 0.45);
    this.cannonMaxCooldownSec = maxCd;
    this.cannonCooldownSec = maxCd;
    this.lastReloadReady = false;
    this.ammoRemaining = Math.max(0, this.ammoRemaining - 1);
    this.shotsFired += 1;

    // Auto-orient turret smoothly to nearest hostile target in forward cone
    const lock = this.findNearestHostileTarget(165, Math.PI * 0.65);
    if (lock && this.vehicleRig.turretGroup) {
      this.turretYaw = lock.yawOffset;
      this.vehicleRig.turretGroup.rotation.y = this.turretYaw;
      this.vehicleRig.root.updateMatrixWorld(true);
    }

    // Spawn bright tracer projectile directly from cannon muzzle
    const spawnPos = _vec3A;
    if (this.vehicleRig.muzzlePoint) {
      this.vehicleRig.muzzlePoint.getWorldPosition(spawnPos);
    } else {
      const fx = -Math.sin(this.vehicleState.heading + this.turretYaw);
      const fz = -Math.cos(this.vehicleState.heading + this.turretYaw);
      spawnPos.set(this.vehicleState.x + fx * 4.5, this.vehicleState.y + 2.1, this.vehicleState.z + fz * 4.5);
    }

    const fireYaw = this.vehicleState.heading + this.turretYaw;
    const speed = spec.isTracked ? 145 : 115;
    let dirX = -Math.sin(fireYaw);
    let dirY = -0.015;
    let dirZ = -Math.cos(fireYaw);
    if (lock) {
      const targetY = groundHeightAt(lock.x, lock.z) + 1.6;
      const dx = lock.x - spawnPos.x;
      const dy = targetY - spawnPos.y;
      const dz = lock.z - spawnPos.z;
      const len = Math.max(0.01, Math.hypot(dx, dy, dz));
      dirX = dx / len;
      dirY = dy / len;
      dirZ = dz / len;
    }

    const radius = spec.isTracked ? 0.28 : 0.14;
    const shellGeo = new THREE.SphereGeometry(radius, 8, 8);
    const shellMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
    const shell = new THREE.Mesh(shellGeo, shellMat);
    shell.scale.set(1, 1, spec.isTracked ? 3.8 : 2.8);
    shell.position.copy(spawnPos);
    shell.lookAt(spawnPos.x + dirX, spawnPos.y + dirY, spawnPos.z + dirZ);
    this.scene.add(shell);

    this.projectiles.push({
      mesh: shell,
      x: spawnPos.x,
      y: spawnPos.y,
      z: spawnPos.z,
      vx: dirX * speed,
      vy: dirY * speed,
      vz: dirZ * speed,
      life: 2.2,
      damageRadius: spec.isTracked ? 11.5 : 6.5,
      caliberMm,
    });

    // Recoil, muzzle flash, hull kickback, camera shake & sound
    this.recoilOffset = spec.isTracked ? 0.72 : 0.28;
    this.muzzleFlashTimer = spec.isTracked ? 0.14 : 0.08;
    if (this.vehicleRig.muzzleFlash) {
      this.vehicleRig.muzzleFlash.visible = true;
    }
    this.vehicleState.bodyPitch = Math.max(-0.14, this.vehicleState.bodyPitch - (spec.isTracked ? 0.065 : 0.025));
    this.trauma = Math.min(1, this.trauma + (spec.isTracked ? 0.58 : 0.24));
    if (spec.isTracked) this.hitstop = 0.025;
    this.audio.playCannonFire(caliberMm, this.vehicleState.inTunnel);

    // Muzzle blast smoke burst
    for (let i = 0; i < (spec.isTracked ? 16 : 6); i++) {
      this.spawnParticle(
        spawnPos.x + (Math.random() - 0.5) * 0.6,
        spawnPos.y + (Math.random() - 0.5) * 0.4,
        spawnPos.z + (Math.random() - 0.5) * 0.6,
        dirX * (5 + Math.random() * 14) + (Math.random() - 0.5) * 6,
        1.5 + Math.random() * 4.5,
        dirZ * (5 + Math.random() * 14) + (Math.random() - 0.5) * 6,
        0.55 + Math.random() * 0.55,
      );
    }

    this.pushHudSnapshot();
    return true;
  }

  private spawnExplosion(x: number, y: number, z: number, scale = 1): void {
    const fbGeo = new THREE.SphereGeometry(1.1 * scale, 12, 10);
    const fbMat = new THREE.MeshBasicMaterial({
      color: 0xff8c1a,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const fireball = new THREE.Mesh(fbGeo, fbMat);
    fireball.position.set(x, y + 0.8 * scale, z);
    this.scene.add(fireball);

    const ringGeo = new THREE.RingGeometry(0.6, 1.35 * scale, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffe49e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, y + 0.35, z);
    this.scene.add(ring);

    this.explosions.push({ fireball, ring, age: 0, maxAge: 0.68 });

    // Debris & fiery plume particles
    for (let i = 0; i < 20; i++) {
      this.spawnParticle(
        x + (Math.random() - 0.5) * 1.8 * scale,
        y + 0.8,
        z + (Math.random() - 0.5) * 1.8 * scale,
        (Math.random() - 0.5) * 16 * scale,
        6 + Math.random() * 12 * scale,
        (Math.random() - 0.5) * 16 * scale,
        0.85 + Math.random() * 0.6,
      );
    }

    const dist = Math.hypot(x - this.vehicleState.x, z - this.vehicleState.z);
    const distScale = Math.max(0.2, Math.min(1, 1 - dist / 180));
    this.audio.playExplosion(distScale);
    this.trauma = Math.min(1, this.trauma + distScale * 0.55);
  }

  private updateProjectilesAndExplosions(dt: number): void {
    // Reload timer
    if (this.cannonCooldownSec > 0) {
      this.cannonCooldownSec = Math.max(0, this.cannonCooldownSec - dt);
      if (this.cannonCooldownSec === 0 && !this.lastReloadReady) {
        this.lastReloadReady = true;
        this.audio.playReloadComplete();
      }
    }
    // Recoil & muzzle flash decay
    if (this.recoilOffset > 0) {
      this.recoilOffset = Math.max(0, this.recoilOffset - dt * 1.9);
    }
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    }

    const targets = this.missionRuntime.active?.tacticalTargets ?? [];

    // Advance shells
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.vy -= 9.8 * 0.35 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);

      // Subtle smoke tracer
      if (Math.random() < 0.7) {
        this.spawnParticle(p.x, p.y, p.z, (Math.random() - 0.5) * 0.8, 0.3, (Math.random() - 0.5) * 0.8, 0.25);
      }

      let hit = false;
      const gY = groundHeightAt(p.x, p.z);
      if (p.y <= gY + 0.55) {
        hit = true;
      } else {
        for (const t of targets) {
          if (t.neutralized || t.kind === 'hostage') continue;
          const d = Math.hypot(p.x - t.x, p.z - t.z);
          if (d < 5.5) {
            hit = true;
            break;
          }
        }
      }

      if (hit || p.life <= 0) {
        if (hit) {
          this.spawnExplosion(p.x, Math.max(gY, p.y), p.z, p.caliberMm >= 100 ? 1.45 : 0.9);
          // Splash damage against hostile tactical targets
          for (const t of targets) {
            if (t.neutralized || t.kind === 'hostage') continue;
            const d = Math.hypot(p.x - t.x, p.z - t.z);
            if (d <= p.damageRadius) {
              t.detected = true;
              t.neutralized = true;
              this.missionRuntime.targetsNeutralized += 1;
              this.kills += 1;
              this.score += 500;
              if (this.score > this.bestScore) this.bestScore = this.score;
              this.setRadio(`Hədəf məhv edildi: ${t.label}! (+500 xal)`, 'Qərargah');
            }
          }
          // Check instant victory if all tactical targets destroyed
          if (
            this.missionRuntime.active &&
            !this.missionRuntime.completed &&
            this.missionRuntime.totalTargets > 0 &&
            this.missionRuntime.targetsNeutralized >= this.missionRuntime.totalTargets
          ) {
            this.missionRuntime.completed = true;
            this.missionRuntime.score =
              this.missionRuntime.active.rewardPoints + Math.max(0, 300 - Math.round(this.missionRuntime.elapsedSec));
            this.score += this.missionRuntime.score;
            if (this.score > this.bestScore) this.bestScore = this.score;
            this.callbacks.onMissionComplete(
              this.missionRuntime.active,
              this.missionRuntime.score,
              this.missionRuntime.elapsedSec,
            );
            this.gameState = 'gameover';
            document.body.dataset.state = 'gameover';
          }
          this.pushHudSnapshot();
        }
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }

    // Advance explosions
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.age += dt;
      const t = Math.min(1, ex.age / ex.maxAge);
      ex.fireball.scale.setScalar(1 + t * 5.2);
      (ex.fireball.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.95;
      ex.ring.scale.setScalar(1 + t * 9.5);
      (ex.ring.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      if (ex.age >= ex.maxAge) {
        this.scene.remove(ex.fireball);
        this.scene.remove(ex.ring);
        ex.fireball.geometry.dispose();
        (ex.fireball.material as THREE.Material).dispose();
        ex.ring.geometry.dispose();
        (ex.ring.material as THREE.Material).dispose();
        this.explosions.splice(i, 1);
      }
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.clockPrev) / 1000));
    this.clockPrev = now;

    // Hitstop pauses simulation physics briefly while rendering/shake continue
    const simDt = this.hitstop > 0 ? 0 : rawDt;
    if (this.hitstop > 0) this.hitstop = Math.max(0, this.hitstop - rawDt);

    const spec = getVehicleById(this.selectedVehicleId);
    const tuning = this.getCurrentTuning();

    // Rotate wind turbines continuously & drift clouds
    for (let i = 0; i < this.world.windTurbineBlades.length; i++) {
      this.world.windTurbineBlades[i].rotation.z -= rawDt * (this.weather === 'wind' ? 2.8 : 1.3);
    }
    this.world.cloudsGroup.rotation.y += rawDt * (this.weather === 'wind' ? 0.018 : 0.008);

    // Gentle Caspian wave shimmer & scrolling water texture
    this.world.seaMaterial.color.setHex(
      this.weather === 'rain' ? 0x1e4054 : this.timePreset === 'night' ? 0x0b2234 : 0x164c6b,
    );
    this.textures.waterAlbedo.offset.y = (this.textures.waterAlbedo.offset.y + rawDt * 0.035) % 1;
    this.textures.waterAlbedo.offset.x = (this.textures.waterAlbedo.offset.x + rawDt * 0.012) % 1;

    let throttle = 0;
    let brake = 0;
    let steer = 0;

    if (this.gameState === 'title') {
      // Live World Camera Tour orbiting selected vehicle (closer automotive showroom angle + portrait safe)
      this.titleOrbitAngle += rawDt * 0.14;
      const isPortrait = this.camera.aspect < 0.85;
      const spec = getVehicleById(this.selectedVehicleId);
      const tankBoost = spec.isTracked ? 2.4 : 0;
      const r = (isPortrait ? 14.0 : 10.2) + tankBoost;
      const cx = this.vehicleState.x + Math.sin(this.titleOrbitAngle) * r;
      const cz = this.vehicleState.z + Math.cos(this.titleOrbitAngle) * r;
      const cy = Math.max(groundHeightAt(cx, cz) + 1.9, this.vehicleState.y + (isPortrait ? 3.5 : 2.85));
      this.camera.position.set(cx, cy, cz);
      this.camera.lookAt(this.vehicleState.x, this.vehicleState.y + 1.25, this.vehicleState.z);
    } else if (this.gameState === 'playing' && simDt > 0) {
      if (this.cameraMode === 'uav') {
        // Fly UAV drone over Azerbaijan terrain (keyboard + virtual joystick)
        const droneSpeed = 55;
        const moveX =
          (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
          (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) +
          this.virtualUavX;
        const moveZ =
          (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) -
          (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) +
          this.virtualUavZ;
        this.uavX += Math.max(-1, Math.min(1, moveX)) * droneSpeed * simDt;
        this.uavZ += Math.max(-1, Math.min(1, moveZ)) * droneSpeed * simDt;
        this.uavBattery = Math.max(10, this.uavBattery - simDt * 1.1);
        const uavRes = stepMissionLogic(
          this.missionRuntime,
          this.vehicleState,
          true,
          this.uavX,
          this.uavZ,
          simDt,
          0,
        );
        if (uavRes.eventMessage) {
          this.setRadio(uavRes.eventMessage, 'Qərargah');
        }
      } else {
        const keyThrottle = this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0;
        const keyBrake = this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0;
        const keySteer =
          (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
          (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
        throttle = Math.max(keyThrottle, this.virtualThrottle);
        brake = Math.max(keyBrake, this.virtualBrake);
        steer = Math.max(-1, Math.min(1, keySteer + this.virtualSteer));
        const handbrake = this.keys.has('Space') || this.virtualHandbrake;

        const { impactIntensity } = stepVehiclePhysics(
          this.vehicleState,
          spec,
          tuning,
          {
            throttle,
            brake,
            steer,
            handbrake,
            shiftUp: this.shiftUpPending,
            shiftDown: this.shiftDownPending,
          },
          this.weather,
          simDt,
        );
        this.shiftUpPending = false;
        this.shiftDownPending = false;

        if (impactIntensity > 0.3) {
          this.trauma = Math.min(1, this.trauma + impactIntensity * 0.7);
          this.hitstop = Math.min(0.06, impactIntensity * 0.04);
          this.audio.playImpact(impactIntensity);
        }

        // Check newly discovered regions
        const reg = getRegionAt(this.vehicleState.x, this.vehicleState.z);
        if (!this.discoveredRegions.has(reg.id)) {
          this.discoveredRegions.add(reg.id);
          this.score += 150;
          this.callbacks.onRegionDiscover(reg.id);
          this.setRadio(`Yeni bölgə kəşf edildi: ${reg.name}`, 'Naviqator');
        }

        // Mission logic update
        const mRes = stepMissionLogic(
          this.missionRuntime,
          this.vehicleState,
          false,
          this.uavX,
          this.uavZ,
          simDt,
          impactIntensity,
        );
        if (mRes.eventMessage) {
          this.setRadio(mRes.eventMessage, 'Qərargah');
        }
        if (this.missionRuntime.completed && this.missionRuntime.active) {
          this.score += this.missionRuntime.score;
          if (this.score > this.bestScore) this.bestScore = this.score;
          this.callbacks.onMissionComplete(
            this.missionRuntime.active,
            this.missionRuntime.score,
            this.missionRuntime.elapsedSec,
          );
          this.gameState = 'gameover';
          document.body.dataset.state = 'gameover';
          this.pushHudSnapshot();
        } else if (this.missionRuntime.failed) {
          this.gameState = 'gameover';
          document.body.dataset.state = 'gameover';
          this.pushHudSnapshot();
        }
      }

      // Dynamic camera update with exponential damping
      this.updateActiveCamera(rawDt);

      // Periodic radio ambience chatter
      this.radioTimer += rawDt;
      if (this.radioTimer > 22) {
        const modeKey = this.missionRuntime.active?.mode ?? 'freeroam';
        const lines = AZERBAIJAN_RADIO_LINES[modeKey] ?? AZERBAIJAN_RADIO_LINES.freeroam;
        const pick = lines[Math.floor(Math.random() * lines.length)];
        this.setRadio(pick, 'Dispetçer');
      }
    }

    // Update vehicle 3D rig transform grounded cleanly to terrain slope, suspension, steering wheel, brake lights & sirens
    if (this.vehicleRig) {
      const fwdXLocal = -Math.sin(this.vehicleState.heading);
      const fwdZLocal = -Math.cos(this.vehicleState.heading);
      const rgtXLocal = Math.cos(this.vehicleState.heading);
      const rgtZLocal = -Math.sin(this.vehicleState.heading);
      const halfAxle = spec.length * 0.31;
      const halfTrack = spec.width * 0.48;
      const surfaceAt = (px: number, pz: number): number =>
        groundHeightAt(px, pz) + (getRoadDistance(px, pz) <= ROAD_HALF_WIDTH + 0.35 ? 0.16 : 0);
      const hFront = surfaceAt(this.vehicleState.x + fwdXLocal * halfAxle, this.vehicleState.z + fwdZLocal * halfAxle);
      const hRear = surfaceAt(this.vehicleState.x - fwdXLocal * halfAxle, this.vehicleState.z - fwdZLocal * halfAxle);
      const hRight = surfaceAt(this.vehicleState.x + rgtXLocal * halfTrack, this.vehicleState.z + rgtZLocal * halfTrack);
      const hLeft = surfaceAt(this.vehicleState.x - rgtXLocal * halfTrack, this.vehicleState.z - rgtZLocal * halfTrack);
      const avgY = (hFront + hRear + hLeft + hRight) * 0.25;
      const slopePitch = Math.atan2(hFront - hRear, halfAxle * 2);
      const slopeRoll = Math.atan2(hRight - hLeft, halfTrack * 2);

      this.vehicleRig.root.position.set(this.vehicleState.x, Math.max(this.vehicleState.y + (getRoadDistance(this.vehicleState.x, this.vehicleState.z) <= ROAD_HALF_WIDTH + 0.35 ? 0.16 : 0), avgY), this.vehicleState.z);
      this.vehicleRig.root.rotation.order = 'YXZ';
      this.vehicleRig.root.rotation.set(slopePitch, this.vehicleState.heading, slopeRoll);
      this.vehicleRig.bodyGroup.position.y = -this.vehicleState.suspensionCompression;
      this.vehicleRig.bodyGroup.rotation.x = this.vehicleState.bodyPitch;
      this.vehicleRig.bodyGroup.rotation.z = this.vehicleState.bodyRoll;

      for (const wp of this.vehicleRig.frontWheelPivots) {
        wp.rotation.y = -this.vehicleState.steerAngle;
      }
      for (const w of this.vehicleRig.wheels) {
        w.rotation.x = -this.vehicleState.wheelSpin;
      }
      if (this.vehicleRig.scrollTracks) {
        const fwdDot = this.vehicleState.vx * fwdXLocal + this.vehicleState.vz * fwdZLocal;
        this.vehicleRig.scrollTracks(fwdDot * rawDt);
      }
      this.vehicleRig.steeringWheel.rotation.z = -this.vehicleState.steerAngle * 2.2;
      const inCockpit = this.cameraMode === 'cockpit' && this.gameState === 'playing';
      this.vehicleRig.cockpitGroup.visible = inCockpit;
      this.vehicleRig.exteriorCabinGroup.visible = !inCockpit || Boolean(spec.isTracked);
      this.vehicleRig.brakeLightsMat.emissiveIntensity =
        this.keys.has('KeyS') || this.keys.has('Space') || this.virtualBrake > 0.1 || this.virtualHandbrake ? 3.2 : 0.45;
      for (const hl of this.vehicleRig.headLightMeshes) {
        hl.visible = this.vehicleState.headlightsOn;
      }
      if (this.vehicleRig.sirenRed && this.vehicleRig.sirenBlue) {
        const flash = Math.floor(now / 180) % 2 === 0;
        this.vehicleRig.sirenRed.emissiveIntensity = this.vehicleState.sirenOn && flash ? 4.5 : 0.25;
        this.vehicleRig.sirenBlue.emissiveIntensity = this.vehicleState.sirenOn && !flash ? 4.5 : 0.25;
      }
      if (this.vehicleRig.turretGroup) {
        if (this.gameState === 'playing') {
          const lock = this.findNearestHostileTarget(165, Math.PI * 0.72);
          const desiredYaw = lock ? lock.yawOffset : 0;
          let delta = desiredYaw - this.turretYaw;
          while (delta > Math.PI) delta -= Math.PI * 2;
          while (delta < -Math.PI) delta += Math.PI * 2;
          this.turretYaw += delta * Math.min(1, rawDt * 4.2);
          this.vehicleRig.turretGroup.rotation.y = this.turretYaw;
        } else {
          this.vehicleRig.turretGroup.rotation.y = Math.sin(now * 0.0005) * 0.25;
        }
      }
      if (this.vehicleRig.barrelGroup) {
        const baseZ = spec.isTracked ? -1.15 : -0.7;
        this.vehicleRig.barrelGroup.position.z = baseZ + this.recoilOffset;
      }
      if (this.vehicleRig.muzzleFlash) {
        this.vehicleRig.muzzleFlash.visible = this.muzzleFlashTimer > 0;
        if (this.muzzleFlashTimer > 0) {
          this.vehicleRig.muzzleFlash.rotation.z += rawDt * 35;
        }
      }

      // Winch cable line
      if (this.vehicleState.winchActive) {
        const pts = this.vehicleRig.winchLine.geometry.attributes.position as THREE.BufferAttribute;
        pts.setXYZ(0, this.vehicleState.x, this.vehicleState.y + 1.0, this.vehicleState.z);
        pts.setXYZ(
          1,
          this.vehicleState.winchAnchorX,
          groundHeightAt(this.vehicleState.winchAnchorX, this.vehicleState.winchAnchorZ) + 1.2,
          this.vehicleState.winchAnchorZ,
        );
        pts.needsUpdate = true;
        this.vehicleRig.winchLine.visible = true;
      } else {
        this.vehicleRig.winchLine.visible = false;
      }

      const dmgRatio = 1 - this.vehicleState.hp / Math.max(1, this.vehicleState.maxHp);
      this.vehicleRig.setDamageVisual(dmgRatio);

      // Update live cockpit gauge canvas at ~10Hz
      this.gaugeTimer += rawDt;
      if (this.gaugeTimer >= 0.1) {
        this.gaugeTimer = 0;
        this.vehicleRig.updateCockpitGauges(
          this.vehicleState.speedKmh,
          this.vehicleState.rpm,
          this.vehicleState.gear,
          this.vehicleState.fuel / Math.max(1, this.vehicleState.maxFuel),
          this.vehicleState.diffLock,
          this.vehicleState.lowRange,
        );
      }
    }

    // Update headlights point light
    const fwdX = -Math.sin(this.vehicleState.heading);
    const fwdZ = -Math.cos(this.vehicleState.heading);
    this.headSpotLight.position.set(
      this.vehicleState.x + fwdX * 6,
      this.vehicleState.y + 2.2,
      this.vehicleState.z + fwdZ * 6,
    );
    this.headSpotLight.intensity =
      this.vehicleState.headlightsOn && (this.timePreset === 'night' || this.weather === 'fog' || this.vehicleState.inTunnel)
        ? 4.2
        : 0;

    // Follow sun shadow frustum around player
    this.sunLight.target.position.set(this.vehicleState.x, this.vehicleState.y, this.vehicleState.z);
    if (this.timePreset !== 'night') {
      this.sunLight.position.set(
        this.vehicleState.x + 70,
        this.timePreset === 'noon' ? 160 : 65,
        this.vehicleState.z + 55,
      );
    }

    // Update Checkpoint Beacon
    const cp = this.missionRuntime.active?.checkpoints[this.missionRuntime.checkpointIndex];
    if (cp && !this.missionRuntime.completed) {
      this.world.checkpointBeacon.visible = true;
      this.world.checkpointBeacon.position.set(cp.x, groundHeightAt(cp.x, cp.z), cp.z);
      this.world.checkpointBeacon.rotation.y += rawDt * 1.4;
    } else {
      this.world.checkpointBeacon.visible = false;
    }

    // Update Tactical Target Markers
    const targets = this.missionRuntime.active?.tacticalTargets ?? [];
    for (const m of this.targetMarkerMeshes) {
      const t = targets.find((x) => x.id === m.id);
      if (t) {
        m.mesh.visible = !t.neutralized;
        m.mesh.rotation.y += rawDt * 2.2;
      }
    }

    // Update Co-op Patrol Allies
    const showAllies = this.missionRuntime.active?.mode === 'coop';
    this.world.allyRigs.forEach((rig, i) => {
      rig.visible = showAllies;
      if (showAllies) {
        const targetX = this.vehicleState.x + (i === 0 ? 7.5 : -7.5) - fwdX * (10 + i * 5);
        const targetZ = this.vehicleState.z + (i === 0 ? 4 : -4) - fwdZ * (10 + i * 5);
        this.allies[i].x += (targetX - this.allies[i].x) * Math.min(1, rawDt * 1.8);
        this.allies[i].z += (targetZ - this.allies[i].z) * Math.min(1, rawDt * 1.8);
        rig.position.set(this.allies[i].x, groundHeightAt(this.allies[i].x, this.allies[i].z), this.allies[i].z);
        rig.rotation.y = this.vehicleState.heading;
      }
    });

    // Update UAV 3D mesh
    this.world.uavGroup.visible = this.cameraMode === 'uav';
    if (this.cameraMode === 'uav') {
      const uY = groundHeightAt(this.uavX, this.uavZ) + 28;
      this.world.uavGroup.position.set(this.uavX, uY, this.uavZ);
      for (const r of this.world.uavRotors) r.rotation.y += rawDt * 26;
    }

    // Update tank cannon projectiles & explosions
    this.updateProjectilesAndExplosions(rawDt);

    // Update dust / mud / rain / snow pooled particles
    this.updateParticles(rawDt, fwdX, fwdZ);

    // Update Procedural Web Audio
    this.audio.update(
      rawDt,
      spec,
      this.vehicleState.rpm,
      this.vehicleState.speedKmh,
      throttle,
      this.vehicleState.surface,
      this.weather,
      this.vehicleState.inTunnel,
      this.gameState === 'playing',
    );

    // Render scene
    this.renderer.render(this.scene, this.camera);

    // Throttled HUD updates (<= 10Hz)
    this.hudTimer += rawDt;
    if (this.hudTimer >= 0.12) {
      this.hudTimer = 0;
      this.pushHudSnapshot();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateActiveCamera(dt: number): void {
    const spec = getVehicleById(this.selectedVehicleId);
    const fwdX = -Math.sin(this.vehicleState.heading);
    const fwdZ = -Math.cos(this.vehicleState.heading);

    if (this.cameraMode === 'cockpit') {
      // First-person cockpit eye (gunner optic sight over barrel for tanks!)
      const sinH = Math.sin(this.vehicleState.heading);
      const cosH = Math.cos(this.vehicleState.heading);
      if (spec.isTracked) {
        const fireYaw = this.vehicleState.heading + this.turretYaw;
        const aimX = -Math.sin(fireYaw);
        const aimZ = -Math.cos(fireYaw);
        const eyeY = this.vehicleState.y + spec.height + 0.42;
        _vec3A.set(
          this.vehicleState.x - aimX * 0.55,
          eyeY,
          this.vehicleState.z - aimZ * 0.55,
        );
        _vec3B.set(
          _vec3A.x + aimX * 36,
          _vec3A.y - 1.2 + this.vehicleState.bodyPitch * 14,
          _vec3A.z + aimZ * 36,
        );
        this.camera.position.copy(_vec3A);
        this.camera.lookAt(_vec3B);
        this.camera.fov = this.camera.aspect < 0.85 ? 58 : 48;
        this.camera.updateProjectionMatrix();
      } else {
        const cl = spec.groundClearance + this.getCurrentTuning().suspensionLevel * 0.035;
        const bodyH = spec.height - spec.groundClearance;
        const profile = getVehicleSideProfile(spec);
        const dashZ = profile.cabinStartZ + 0.34;
        const dashTopY = cl + bodyH * 0.48;
        const eyeLocalZ = dashZ + 0.90;
        const eyeLocalX = -spec.width * 0.20;
        const eyeLocalY = dashTopY + 0.44 - this.vehicleState.suspensionCompression * 0.5;

        _vec3A.set(
          this.vehicleState.x + eyeLocalX * cosH + eyeLocalZ * sinH,
          this.vehicleState.y + eyeLocalY,
          this.vehicleState.z - eyeLocalX * sinH + eyeLocalZ * cosH,
        );
        _vec3B.set(
          _vec3A.x + fwdX * 16,
          _vec3A.y - 1.55 + this.vehicleState.bodyPitch * 12,
          _vec3A.z + fwdZ * 16,
        );
        this.camera.position.copy(_vec3A);
        this.camera.lookAt(_vec3B);
        this.camera.fov = (this.camera.aspect < 0.85 ? 82 : 72) + Math.min(10, this.vehicleState.speedKmh / 24);
        this.camera.updateProjectionMatrix();
      }
    } else if (this.cameraMode === 'uav') {
      const droneY = groundHeightAt(this.uavX, this.uavZ) + 46;
      _vec3A.set(this.uavX, droneY, this.uavZ + 18);
      _vec3B.set(this.uavX, groundHeightAt(this.uavX, this.uavZ), this.uavZ);
      this.camera.position.lerp(_vec3A, 1 - Math.exp(-5 * dt));
      this.camera.lookAt(_vec3B);
      this.camera.fov = 56;
      this.camera.updateProjectionMatrix();
    } else if (this.cameraMode === 'photo') {
      // Dramatic low hero framing for Photo Mode
      const orbit = performance.now() * 0.0002;
      _vec3A.set(
        this.vehicleState.x + Math.sin(orbit) * 9.5,
        Math.max(groundHeightAt(this.vehicleState.x, this.vehicleState.z) + 1.8, this.vehicleState.y + 2.4),
        this.vehicleState.z + Math.cos(orbit) * 9.5,
      );
      this.camera.position.lerp(_vec3A, 1 - Math.exp(-4 * dt));
      this.camera.lookAt(this.vehicleState.x, this.vehicleState.y + 1.3, this.vehicleState.z);
    } else {
      // TPS Chase Camera with exponential damping, speed FOV kick, portrait scaling & wall clearance
      const isPortrait = this.camera.aspect < 0.85;
      const followDist =
        spec.length * (isPortrait ? 1.75 : 1.4) + (isPortrait ? 4.4 : 2.9) + Math.min(2.6, this.vehicleState.speedKmh / 85);
      const followH = spec.height * 1.12 + (isPortrait ? 2.5 : 1.85);
      const desX = this.vehicleState.x - fwdX * followDist;
      const desZ = this.vehicleState.z - fwdZ * followDist;
      const desY = Math.max(groundHeightAt(desX, desZ) + 1.6, this.vehicleState.y + followH);

      _vec3A.set(desX, desY, desZ);
      _vec3B.set(this.vehicleState.x + fwdX * 6, this.vehicleState.y + 1.4, this.vehicleState.z + fwdZ * 6);

      const damp = 1 - Math.exp(-8.5 * dt);
      this.camPos.lerp(_vec3A, damp);
      this.camLook.lerp(_vec3B, damp);

      // Trauma shake
      this.trauma = Math.max(0, this.trauma - dt * 1.8);
      const shake = this.trauma * this.trauma * 0.55;
      this.camera.position.set(
        this.camPos.x + (Math.random() - 0.5) * shake,
        this.camPos.y + (Math.random() - 0.5) * shake,
        this.camPos.z + (Math.random() - 0.5) * shake,
      );
      this.camera.lookAt(this.camLook);

      const targetFov = 60 + Math.min(12, this.vehicleState.speedKmh / 20);
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-6 * dt));
      this.camera.updateProjectionMatrix();
    }
  }

  private updateParticles(dt: number, fwdX: number, fwdZ: number): void {
    // Tire dust / mud / snow kick-up
    if (this.vehicleState.speedKmh > 14 && this.vehicleState.surface !== 'asphalt') {
      this.spawnParticle(
        this.vehicleState.x - fwdX * 2.2 + (Math.random() - 0.5) * 1.8,
        this.vehicleState.y + 0.35,
        this.vehicleState.z - fwdZ * 2.2 + (Math.random() - 0.5) * 1.8,
        (Math.random() - 0.5) * 2.4,
        1.2 + Math.random() * 1.8,
        (Math.random() - 0.5) * 2.4,
        0.75,
      );
    }

    // Weather rain / snow / dust particles around vehicle
    if (this.weather === 'rain' || this.weather === 'snow' || this.weather === 'dust') {
      for (let k = 0; k < 2; k++) {
        this.spawnParticle(
          this.vehicleState.x + (Math.random() - 0.5) * 52,
          this.vehicleState.y + (this.weather === 'dust' ? 2 + Math.random() * 4 : 20),
          this.vehicleState.z + (Math.random() - 0.5) * 52,
          this.weather === 'dust' ? 14 : 2,
          this.weather === 'rain' ? -24 : this.weather === 'snow' ? -5.5 : 0.2,
          this.weather === 'dust' ? 4 : 1,
          1.2,
        );
      }
    }

    const mat = this.particlesMesh.material as THREE.MeshBasicMaterial;
    if (this.weather === 'rain') mat.color.setHex(0xb8d0e6);
    else if (this.weather === 'snow') mat.color.setHex(0xf1f5f9);
    else if (this.vehicleState.surface === 'mud') mat.color.setHex(0x5c4632);
    else mat.color.setHex(0xd6c3a1);

    for (let i = 0; i < this.particleCount; i++) {
      if (this.pLife[i] > 0) {
        this.pLife[i] -= dt;
        this.pPosX[i] += this.pVelX[i] * dt;
        this.pPosY[i] += this.pVelY[i] * dt;
        this.pPosZ[i] += this.pVelZ[i] * dt;
        const s = this.weather === 'rain' ? 0.55 : Math.max(0.2, this.pLife[i] * 1.4);
        _dummy.position.set(this.pPosX[i], this.pPosY[i], this.pPosZ[i]);
        _dummy.scale.set(
          this.weather === 'rain' ? 0.16 : s,
          this.weather === 'rain' ? 2.4 : s,
          this.weather === 'rain' ? 0.16 : s,
        );
      } else {
        _dummy.position.set(0, -100, 0);
        _dummy.scale.set(0.001, 0.001, 0.001);
      }
      _dummy.updateMatrix();
      this.particlesMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.particlesMesh.instanceMatrix.needsUpdate = true;
  }

  private pushHudSnapshot(): void {
    const spec = getVehicleById(this.selectedVehicleId);
    const reg = getRegionAt(this.vehicleState.x, this.vehicleState.z);
    const cp = this.missionRuntime.active?.checkpoints[this.missionRuntime.checkpointIndex];
    let targetDist: number | null = null;
    let targetHeadingDeg: number | null = null;
    let targetLabel = '';
    if (cp) {
      const dx = cp.x - this.vehicleState.x;
      const dz = cp.z - this.vehicleState.z;
      targetDist = Math.round(Math.hypot(dx, dz));
      targetHeadingDeg = Math.round((Math.atan2(dx, -dz) * 180) / Math.PI);
      targetLabel = cp.label;
    }

    const winchAvailable = findNearestWinchAnchor(this.vehicleState.x, this.vehicleState.z, 55) !== null;

    this.callbacks.onHudUpdate({
      gameState: this.gameState,
      overlay: this.overlay,
      regionId: reg.id,
      regionName: reg.name,
      zoneLabel: reg.zoneLabel,
      surface: this.vehicleState.surface,
      surfaceLabel: SURFACE_LABELS[this.vehicleState.surface],
      weather: this.weather,
      weatherLabel: WEATHER_LABELS[this.weather],
      timePreset: this.timePreset,
      timeOfDayHours: this.timeOfDayHours,
      speedKmh: Math.round(this.vehicleState.speedKmh),
      rpm: Math.round(this.vehicleState.rpm),
      gear: this.vehicleState.gear,
      manualMode: this.vehicleState.manualMode,
      diffLock: this.vehicleState.diffLock,
      lowRange: this.vehicleState.lowRange,
      tirePressure: this.vehicleState.tirePressure,
      winchActive: this.vehicleState.winchActive,
      winchAvailable,
      stuckFactor: this.vehicleState.stuckFactor,
      hp: Math.round(this.vehicleState.hp),
      maxHp: Math.round(this.vehicleState.maxHp),
      puncturedTires: countPuncturedTires(this.vehicleState),
      fuel: Math.round(this.vehicleState.fuel),
      maxFuel: Math.round(this.vehicleState.maxFuel),
      cameraMode: this.cameraMode,
      opticsMode: this.opticsMode,
      headlightsOn: this.vehicleState.headlightsOn,
      sirenOn: this.vehicleState.sirenOn,
      inTunnel: this.vehicleState.inTunnel,
      vehicleId: spec.id,
      vehicleName: spec.name,
      vehicleClass: spec.vehicleClass,
      hasTurret: Boolean(spec.hasTurret),
      hasSiren: Boolean(spec.hasSiren),
      isTracked: Boolean(spec.isTracked),
      cannonCaliberMm: spec.cannonCaliberMm ?? (spec.isTracked ? 125 : spec.hasTurret ? 30 : 0),
      cannonCooldownSec: Number(this.cannonCooldownSec.toFixed(2)),
      cannonMaxCooldownSec: this.cannonMaxCooldownSec,
      shotsFired: this.shotsFired,
      kills: this.kills,
      ammoRemaining: this.ammoRemaining,
      playerX: this.vehicleState.x,
      playerZ: this.vehicleState.z,
      heading: this.vehicleState.heading,
      uavX: this.uavX,
      uavZ: this.uavZ,
      uavBattery: Math.round(this.uavBattery),
      radioMessage: this.radioMessage,
      radioSender: this.radioSender,
      muted: this.audio.isMuted(),
      score: this.score,
      bestScore: this.bestScore,
      discoveredRegions: Array.from(this.discoveredRegions),
      mission: { ...this.missionRuntime },
      targetHeadingDeg,
      targetDistanceM: targetDist,
      targetLabel,
      photoFilter: this.photoFilter,
      fpsHeadingLabel: compassLabelFromHeading(this.vehicleState.heading),
      coopAllies: this.allies.map((a) => ({ x: a.x, z: a.z, name: a.name })),
      tacticalTargets: (this.missionRuntime.active?.tacticalTargets ?? []).map((t) => ({
        x: t.x,
        z: t.z,
        kind: t.kind,
        detected: t.detected,
        neutralized: t.neutralized,
      })),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.renderer.domElement.removeEventListener('pointerdown', this.handleCanvasPointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handleCanvasPointerUp);
    this.clearCombatEntities();
    this.vehicleRig?.dispose();
    this.world.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
