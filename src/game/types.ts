export type VehicleClass =
  | 'suv'
  | 'military'
  | 'tank'
  | 'sport'
  | 'utility';

export type SilhouetteKind =
  | 'suv_lc'
  | 'suv_boxy'
  | 'suv_jeep'
  | 'apc_sandcat'
  | 'apc_marauder'
  | 'apc_btr'
  | 'tank_t90'
  | 'tank_t72'
  | 'tank_leopard'
  | 'tank_abrams'
  | 'tank_bmp3'
  | 'truck_military'
  | 'pickup_tactical'
  | 'sedan_sport'
  | 'coupe_sport'
  | 'wagon_sport'
  | 'niva_classic'
  | 'uaz_classic'
  | 'pickup_raptor'
  | 'van_sprinter'
  | 'truck_trailer';

export interface VehicleSpec {
  id: string;
  name: string;
  vehicleClass: VehicleClass;
  classLabel: string;
  silhouette: SilhouetteKind;
  description: string;
  maxSpeedKmh: number;
  horsepower: number;
  massKg: number;
  acceleration: number; // m/s^2 base
  braking: number; // m/s^2 base
  handling: number; // 0.5..1.4
  offroadRating: number; // 0.3..1.0
  armorHp: number;
  fuelCapacity: number;
  gears: number;
  length: number;
  width: number;
  height: number;
  wheelRadius: number;
  wheelWidth: number;
  groundClearance: number;
  defaultColor: string;
  engineTone: 'v8' | 'diesel' | 'btr' | 'tank' | 'turbine' | 'sport' | 'flat6' | 'i4' | 'truck';
  isArmored: boolean;
  isTracked?: boolean;
  hasTurret?: boolean;
  cannonCaliberMm?: number;
  reloadSec?: number;
  hasSiren?: boolean;
  hasTrailer?: boolean;
  driveType: 'AWD' | '4WD' | 'RWD' | '8x8' | 'TRACK';
}

export interface VehicleTuning {
  engineLevel: number; // 0..3
  turboLevel: number; // 0..3
  suspensionLevel: number; // 0..3
  brakeLevel: number; // 0..3
  tireType: 'asphalt' | 'allterrain' | 'mud' | 'snow';
  paintColor: string;
  camoPattern: 'none' | 'karabakh' | 'forest' | 'desert' | 'urban' | 'police';
  lightBar: boolean;
  bullbar: boolean;
  thermalOptics: boolean;
}

export type SurfaceType = 'asphalt' | 'gravel' | 'mud' | 'snow' | 'sand' | 'water';

export type WeatherMode = 'clear' | 'rain' | 'fog' | 'snow' | 'dust' | 'wind';

export type TimePreset = 'dawn' | 'noon' | 'golden' | 'night';

export type CameraMode = 'tps' | 'cockpit' | 'uav' | 'photo';

export type OpticsMode = 'normal' | 'nvg' | 'thermal';

export type TirePressureMode = 'normal' | 'mud' | 'sand' | 'snow';

export type MissionMode = 'freeroam' | 'convoy' | 'tactical' | 'rally' | 'coop';

export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export type OverlayModal = 'none' | 'garage' | 'map';

export type XtqOrder = 'hold' | 'advance' | 'flank' | 'rescue';

export interface RegionInfo {
  id: string;
  name: string;
  zone: 'karabakh' | 'south' | 'absheron' | 'west' | 'north' | 'central' | 'nakhchivan';
  zoneLabel: string;
  description: string;
  x: number;
  z: number;
  radius: number;
  mapX: number; // 0..100 for interactive SVG map of Azerbaijan
  mapY: number; // 0..100
  defaultWeather: WeatherMode;
  defaultSurface: SurfaceType;
  elevation: number;
  isHighlight?: boolean;
}

export interface Checkpoint {
  id: string;
  x: number;
  z: number;
  radius: number;
  label: string;
}

export interface TacticalTarget {
  id: string;
  x: number;
  z: number;
  kind: 'hostile' | 'perimeter' | 'hostage';
  detected: boolean;
  neutralized: boolean;
  label: string;
}

export interface MissionDefinition {
  id: string;
  mode: MissionMode;
  title: string;
  regionId: string;
  regionName: string;
  description: string;
  difficulty: 'Asan' | 'Orta' | 'Çətin';
  recommendedClass: VehicleClass;
  startX: number;
  startZ: number;
  startHeading: number;
  timeLimitSec: number; // 0 = no limit
  weather: WeatherMode;
  timePreset: TimePreset;
  checkpoints: Checkpoint[];
  tacticalTargets?: TacticalTarget[];
  rewardPoints: number;
}

export interface MissionRuntime {
  active: MissionDefinition | null;
  checkpointIndex: number;
  elapsedSec: number;
  cargoIntegrity: number; // 0..100
  targetsDetected: number;
  targetsNeutralized: number;
  hostagesRescued: number;
  totalTargets: number;
  totalHostages: number;
  xtqOrder: XtqOrder;
  xtqProgress: number; // 0..100
  allyCount: number;
  completed: boolean;
  failed: boolean;
  failReason: string;
  score: number;
}

export interface PhysicsVehicleState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  speedMs: number;
  speedKmh: number;
  heading: number; // radians, 0 = -Z (north)
  angularVelocity: number;
  steerAngle: number;
  rpm: number; // 800..8000
  gear: number; // -1 = R, 0 = N, 1..N
  manualMode: boolean;
  diffLock: boolean;
  lowRange: boolean;
  tirePressure: TirePressureMode;
  handbrake: boolean;
  winchActive: boolean;
  winchAnchorX: number;
  winchAnchorZ: number;
  winchDist: number;
  hp: number;
  maxHp: number;
  tireHealth: [number, number, number, number]; // FL, FR, RL, RR (0..100)
  fuel: number;
  maxFuel: number;
  suspensionCompression: number;
  bodyPitch: number;
  bodyRoll: number;
  wheelSpin: number;
  inTunnel: boolean;
  surface: SurfaceType;
  stuckFactor: number; // 0..1
  headlightsOn: boolean;
  sirenOn: boolean;
  hornActive: boolean;
}

export interface HudSnapshot {
  gameState: GameState;
  overlay: OverlayModal;
  regionId: string;
  regionName: string;
  zoneLabel: string;
  surface: SurfaceType;
  surfaceLabel: string;
  weather: WeatherMode;
  weatherLabel: string;
  timePreset: TimePreset;
  timeOfDayHours: number;
  speedKmh: number;
  rpm: number;
  gear: number;
  manualMode: boolean;
  diffLock: boolean;
  lowRange: boolean;
  tirePressure: TirePressureMode;
  winchActive: boolean;
  winchAvailable: boolean;
  stuckFactor: number;
  hp: number;
  maxHp: number;
  puncturedTires: number;
  fuel: number;
  maxFuel: number;
  cameraMode: CameraMode;
  opticsMode: OpticsMode;
  headlightsOn: boolean;
  sirenOn: boolean;
  inTunnel: boolean;
  vehicleId: string;
  vehicleName: string;
  vehicleClass: VehicleClass;
  hasTurret: boolean;
  hasSiren: boolean;
  isTracked: boolean;
  cannonCaliberMm: number;
  cannonCooldownSec: number;
  cannonMaxCooldownSec: number;
  shotsFired: number;
  kills: number;
  ammoRemaining: number;
  playerX: number;
  playerZ: number;
  heading: number;
  uavX: number;
  uavZ: number;
  uavBattery: number;
  radioMessage: string;
  radioSender: string;
  muted: boolean;
  score: number;
  bestScore: number;
  discoveredRegions: string[];
  mission: MissionRuntime;
  targetHeadingDeg: number | null;
  targetDistanceM: number | null;
  targetLabel: string;
  photoFilter: 'natural' | 'cinematic' | 'vintage' | 'bw';
  fpsHeadingLabel: string;
  coopAllies: { x: number; z: number; name: string }[];
  tacticalTargets: { x: number; z: number; kind: string; detected: boolean; neutralized: boolean }[];
}

export interface SavedProgress {
  selectedVehicleId: string;
  tunings: Record<string, VehicleTuning>;
  completedMissionIds: string[];
  bestRallyTimes: Record<string, number>;
  discoveredRegions: string[];
  bestScore: number;
  totalScore: number;
}
