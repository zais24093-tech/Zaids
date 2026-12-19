import { MissionDefinition, RegionInfo, SurfaceType, WeatherMode } from './types';

export const WORLD_HALF_W = 500;
export const WORLD_HALF_H = 420;
export const CASPIAN_COAST_X = 335;
export const ROAD_HALF_WIDTH = 7.5;

export const SURFACE_LABELS: Record<SurfaceType, string> = {
  asphalt: 'Asfalt',
  gravel: 'Çınqıl',
  mud: 'Palçıq',
  snow: 'Qar',
  sand: 'Qum',
  water: 'Su / Sahil',
};

export const WEATHER_LABELS: Record<WeatherMode, string> = {
  clear: 'Açıq / Günəşli',
  rain: 'Yağışlı / Yaş Asfalt',
  fog: 'Lerik Dumanı',
  snow: 'Qış Qarı',
  dust: 'Toz Burulğanı',
  wind: 'Xəzər Küləyi',
};

// All requested Azerbaijan regions & highlight zones mapped across our seamless 3D open world
export const REGIONS: RegionInfo[] = [
  // Highlight Zone 1: Ağdam, Qarabağ & Şərqi Zəngəzur
  {
    id: 'agdam',
    name: 'Ağdam',
    zone: 'karabakh',
    zoneLabel: 'Qarabağ & Şərqi Zəngəzur',
    description: 'Geniş düzənliklər, bərpa olunan şəhər perimetri və əsas konvoy dəhlizi.',
    x: -40,
    z: 10,
    radius: 75,
    mapX: 43,
    mapY: 50,
    defaultWeather: 'clear',
    defaultSurface: 'asphalt',
    elevation: 4,
    isHighlight: true,
  },
  {
    id: 'shusha',
    name: 'Şuşa',
    zone: 'karabakh',
    zoneLabel: 'Qarabağ & Şərqi Zəngəzur',
    description: 'Serpantin dağ yolları, tarixi qala divarları və Cıdır düzü yüksəkliyi.',
    x: -115,
    z: 45,
    radius: 58,
    mapX: 36,
    mapY: 56,
    defaultWeather: 'clear',
    defaultSurface: 'gravel',
    elevation: 28,
    isHighlight: true,
  },
  {
    id: 'lachin',
    name: 'Laçın',
    zone: 'karabakh',
    zoneLabel: 'Qarabağ & Şərqi Zəngəzur',
    description: 'Sıldırım dərələr, dağ tunelləri, körpülər və Zəngəzur keçidi.',
    x: -205,
    z: 30,
    radius: 65,
    mapX: 28,
    mapY: 55,
    defaultWeather: 'fog',
    defaultSurface: 'gravel',
    elevation: 32,
    isHighlight: true,
  },
  {
    id: 'kelbajar',
    name: 'Kəlbəcər',
    zone: 'karabakh',
    zoneLabel: 'Qarabağ & Şərqi Zəngəzur',
    description: 'Murovdağ qış yolları, qar örtüklü zirvələr və çətin dağ aşırımları.',
    x: -215,
    z: -70,
    radius: 72,
    mapX: 27,
    mapY: 42,
    defaultWeather: 'snow',
    defaultSurface: 'snow',
    elevation: 42,
    isHighlight: true,
  },
  {
    id: 'fuzuli',
    name: 'Füzuli',
    zone: 'karabakh',
    zoneLabel: 'Qarabağ & Şərqi Zəngəzur',
    description: 'Zəfər yolu magistralı, hava limanı dəhlizi və açıq düzənliklər.',
    x: -15,
    z: 110,
    radius: 60,
    mapX: 46,
    mapY: 64,
    defaultWeather: 'dust',
    defaultSurface: 'gravel',
    elevation: 5,
    isHighlight: true,
  },
  {
    id: 'jabrayil',
    name: 'Cəbrayıl',
    zone: 'karabakh',
    zoneLabel: 'Qarabağ & Şərqi Zəngəzur',
    description: 'Arazboyu magistral, Xudafərin istiqaməti və quru dağətəyi landşaft.',
    x: -95,
    z: 145,
    radius: 58,
    mapX: 38,
    mapY: 69,
    defaultWeather: 'dust',
    defaultSurface: 'sand',
    elevation: 7,
  },
  {
    id: 'zangilan',
    name: 'Zəngilan',
    zone: 'karabakh',
    zoneLabel: 'Qarabağ & Şərqi Zəngəzur',
    description: 'Ağalı ağıllı kənd marşrutu, sərhəd çay dərəsi və yaşıl təpələr.',
    x: -195,
    z: 165,
    radius: 58,
    mapX: 29,
    mapY: 73,
    defaultWeather: 'clear',
    defaultSurface: 'gravel',
    elevation: 10,
  },
  {
    id: 'qubadli',
    name: 'Qubadlı',
    zone: 'karabakh',
    zoneLabel: 'Qarabağ & Şərqi Zəngəzur',
    description: 'Həkəri və Bərgüşad çay vadisi, kənd yolları və təhlükəsizlik postları.',
    x: -170,
    z: 105,
    radius: 52,
    mapX: 32,
    mapY: 65,
    defaultWeather: 'clear',
    defaultSurface: 'gravel',
    elevation: 14,
  },

  // Highlight Zone 2: Lerik, Lənkəran & Cənub Zonası
  {
    id: 'lerik',
    name: 'Lerik',
    zone: 'south',
    zoneLabel: 'Cənub Zonası',
    description: 'Sıx dumanlı dağ kəndləri, yosunlu cığırlar, palçıqlı enişlər və çay dərələri.',
    x: 115,
    z: 270,
    radius: 62,
    mapX: 60,
    mapY: 84,
    defaultWeather: 'fog',
    defaultSurface: 'mud',
    elevation: 26,
    isHighlight: true,
  },
  {
    id: 'lankaran',
    name: 'Lənkəran',
    zone: 'south',
    zoneLabel: 'Cənub Zonası',
    description: 'Hirkan meşələri, yaşıl çay plantasiyaları və Xəzər sahili yağışlı trassası.',
    x: 225,
    z: 255,
    radius: 68,
    mapX: 70,
    mapY: 82,
    defaultWeather: 'rain',
    defaultSurface: 'asphalt',
    elevation: 2,
    isHighlight: true,
  },
  {
    id: 'astara',
    name: 'Astara',
    zone: 'south',
    zoneLabel: 'Cənub Zonası',
    description: 'Cənub sahil yolu, subtropik sitrus bağları və sərhəd keçid dəhlizi.',
    x: 235,
    z: 345,
    radius: 56,
    mapX: 72,
    mapY: 92,
    defaultWeather: 'rain',
    defaultSurface: 'asphalt',
    elevation: 1,
  },
  {
    id: 'masalli',
    name: 'Masallı',
    zone: 'south',
    zoneLabel: 'Cənub Zonası',
    description: 'İstisu istiqaməti, sıx meşəliklər və cənub magistral qovşağı.',
    x: 185,
    z: 195,
    radius: 52,
    mapX: 67,
    mapY: 75,
    defaultWeather: 'rain',
    defaultSurface: 'mud',
    elevation: 4,
  },
  {
    id: 'yardimli',
    name: 'Yardımlı',
    zone: 'south',
    zoneLabel: 'Cənub Zonası',
    description: 'Dumanlı şəlalə dərələri və yalnız 4x4 texnikanın keçə bildiyi dağ yolları.',
    x: 55,
    z: 220,
    radius: 55,
    mapX: 54,
    mapY: 78,
    defaultWeather: 'fog',
    defaultSurface: 'mud',
    elevation: 22,
  },
  {
    id: 'jalilabad',
    name: 'Cəlilabad',
    zone: 'south',
    zoneLabel: 'Cənub Zonası',
    description: 'Geniş təpəlik əkin sahələri və Bakı-Lənkəran magistral yolu.',
    x: 170,
    z: 130,
    radius: 58,
    mapX: 65,
    mapY: 67,
    defaultWeather: 'clear',
    defaultSurface: 'asphalt',
    elevation: 3,
  },

  // Other Regions across Azerbaijan
  {
    id: 'baku',
    name: 'Bakı & Abşeron',
    zone: 'absheron',
    zoneLabel: 'Bakı & Abşeron',
    description: 'İçərişəhər ətrafı, Xəzər bulvarı, Alov Qüllələri, külək turbinləri və neft terminalları.',
    x: 285,
    z: -45,
    radius: 85,
    mapX: 83,
    mapY: 46,
    defaultWeather: 'wind',
    defaultSurface: 'asphalt',
    elevation: 1,
    isHighlight: true,
  },
  {
    id: 'qobustan',
    name: 'Qobustan',
    zone: 'central',
    zoneLabel: 'Dağlıq Şirvan',
    description: 'Qayaüstü landşaft, palçıq vulkanları və səhra sınaq yolları.',
    x: 220,
    z: 35,
    radius: 55,
    mapX: 74,
    mapY: 54,
    defaultWeather: 'dust',
    defaultSurface: 'sand',
    elevation: 6,
  },
  {
    id: 'shamakhi',
    name: 'Şamaxı & İsmayıllı (Lahıc)',
    zone: 'central',
    zoneLabel: 'Dağlıq Şirvan',
    description: 'Dağ aşırımları, Lahıc kanyon cığırları və sürətli asfalt serpantinləri.',
    x: 110,
    z: -95,
    radius: 68,
    mapX: 61,
    mapY: 36,
    defaultWeather: 'clear',
    defaultSurface: 'gravel',
    elevation: 19,
  },
  {
    id: 'shirvan',
    name: 'Şirvan - Salyan',
    zone: 'central',
    zoneLabel: 'Şirvan & Salyan',
    description: 'Xəzərə yaxın düzənlik magistralı, Kür körpüsü və logistika dəhlizi.',
    x: 185,
    z: 65,
    radius: 58,
    mapX: 69,
    mapY: 59,
    defaultWeather: 'wind',
    defaultSurface: 'asphalt',
    elevation: 2,
  },
  {
    id: 'aran',
    name: 'Mərkəzi Aran',
    zone: 'central',
    zoneLabel: 'Mərkəzi Aran',
    description: 'Yevlax-Bərdə-Ağdam düzənliyi, yüksək sürətli magistral və qumlu kənd yolları.',
    x: 55,
    z: -10,
    radius: 75,
    mapX: 54,
    mapY: 48,
    defaultWeather: 'clear',
    defaultSurface: 'asphalt',
    elevation: 2,
  },
  {
    id: 'ganja',
    name: 'Gəncə - Daşkəsən',
    zone: 'west',
    zoneLabel: 'Gəncə & Qərb',
    description: 'Böyük Qərb magistralı, Göygöl dağ yüksəklikləri və sərt dağ yolları.',
    x: -135,
    z: -135,
    radius: 70,
    mapX: 34,
    mapY: 33,
    defaultWeather: 'clear',
    defaultSurface: 'gravel',
    elevation: 18,
  },
  {
    id: 'qazax',
    name: 'Qazax - Tovuz',
    zone: 'west',
    zoneLabel: 'Qərb Zonası',
    description: 'Qərb sərhəd postları, geniş təpəliklər və daşlı yolsuzluq sahələri.',
    x: -290,
    z: -165,
    radius: 75,
    mapX: 19,
    mapY: 28,
    defaultWeather: 'clear',
    defaultSurface: 'gravel',
    elevation: 16,
  },
  {
    id: 'sheki',
    name: 'Şəki - Zaqatala',
    zone: 'north',
    zoneLabel: 'Şimal-Qərb',
    description: 'Böyük Qafqaz meşə yamacları, dağ kəndləri və sərin şimal yolları.',
    x: -55,
    z: -245,
    radius: 82,
    mapX: 43,
    mapY: 21,
    defaultWeather: 'rain',
    defaultSurface: 'mud',
    elevation: 22,
  },
  {
    id: 'nakhchivan',
    name: 'Naxçıvan',
    zone: 'nakhchivan',
    zoneLabel: 'Naxçıvan MR',
    description: 'Sərt dağ günəşi, qırmızı qayalıqlar, Əlincə qalası və sərhəd xətti patrulu.',
    x: -355,
    z: 215,
    radius: 85,
    mapX: 15,
    mapY: 79,
    defaultWeather: 'dust',
    defaultSurface: 'sand',
    elevation: 24,
    isHighlight: true,
  },
];

export function getRegionById(id: string): RegionInfo {
  return REGIONS.find((r) => r.id === id) ?? REGIONS[0];
}

// Connected highway corridors linking all Azerbaijan regions seamlessly
export const ROAD_SEGMENTS: Array<[number, number, number, number]> = [
  // Baku <-> Central Aran <-> Aghdam <-> Shusha <-> Lachin <-> Kelbajar
  [285, -45, 220, 35], // Baku - Qobustan
  [220, 35, 185, 65], // Qobustan - Salyan
  [185, 65, 55, -10], // Salyan - Aran
  [55, -10, -40, 10], // Aran - Aghdam
  [-40, 10, -115, 45], // Aghdam - Shusha (serpentine core)
  [-115, 45, -150, 42], // Shusha ridge
  [-150, 42, -205, 30], // Shusha - Lachin tunnel
  [-205, 30, -215, -70], // Lachin - Kelbajar

  // Zafar Yolu / Southern Karabakh corridor
  [-40, 10, -15, 110], // Aghdam - Fuzuli
  [-15, 110, -95, 145], // Fuzuli - Jabrayil
  [-95, 145, -195, 165], // Jabrayil - Zangilan
  [-195, 165, -170, 105], // Zangilan - Qubadli
  [-170, 105, -205, 30], // Qubadli - Lachin

  // Nakhchivan corridor (bridge across canyon)
  [-195, 165, -280, 195],
  [-280, 195, -355, 215],

  // Southern Caspian corridor: Salyan -> Jalilabad -> Masalli -> Lankaran -> Astara & Lerik
  [185, 65, 170, 130], // Salyan - Jalilabad
  [170, 130, 185, 195], // Jalilabad - Masalli
  [185, 195, 225, 255], // Masalli - Lankaran
  [225, 255, 235, 345], // Lankaran - Astara
  [225, 255, 115, 270], // Lankaran - Lerik serpentine
  [115, 270, 55, 220], // Lerik - Yardimli

  // Northern & Western corridor: Baku -> Shamakhi -> Sheki -> Ganja -> Qazax -> Kelbajar
  [285, -45, 110, -95], // Baku - Shamakhi
  [110, -95, 55, -10], // Shamakhi - Aran
  [110, -95, -55, -245], // Shamakhi - Sheki
  [-55, -245, -135, -135], // Sheki - Ganja
  [-135, -135, -290, -165], // Ganja - Qazax
  [-135, -135, -215, -70], // Ganja - Kelbajar
  [-135, -135, -40, 10], // Ganja - Aghdam highway

  // Baku Absheron Coastal Loop
  [285, -45, 312, 20],
  [312, 20, 290, 95],
  [290, 95, 225, 255], // Coastal boulevard to Lankaran
];

export interface TunnelSegment {
  id: string;
  name: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  halfWidth: number;
}

export const TUNNELS: TunnelSegment[] = [
  {
    id: 'lachin_tunnel',
    name: 'Laçın Dağ Tuneli',
    x1: -165,
    z1: 39,
    x2: -195,
    z2: 32,
    halfWidth: 9.5,
  },
  {
    id: 'kelbajar_tunnel',
    name: 'Murovdağ Tuneli',
    x1: -182,
    z1: -98,
    x2: -206,
    z2: -80,
    halfWidth: 9.5,
  },
];

// Distance from point (x, z) to line segment (x1,z1)-(x2,z2)
export function distToSegment(
  x: number,
  z: number,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
): number {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return Math.hypot(x - x1, z - z1);
  let t = ((x - x1) * dx + (z - z1) * dz) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const px = x1 + t * dx;
  const pz = z1 + t * dz;
  return Math.hypot(x - px, z - pz);
}

export function getRoadDistance(x: number, z: number): number {
  let minD = 9999;
  for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
    const s = ROAD_SEGMENTS[i];
    const d = distToSegment(x, z, s[0], s[1], s[2], s[3]);
    if (d < minD) minD = d;
  }
  return minD;
}

export function isPointInTunnel(x: number, z: number): boolean {
  for (let i = 0; i < TUNNELS.length; i++) {
    const t = TUNNELS[i];
    if (distToSegment(x, z, t.x1, t.z1, t.x2, t.z2) <= t.halfWidth) {
      return true;
    }
  }
  return false;
}

// Deterministic pseudo-noise for smooth organic rolling mountains
function smoothNoise(x: number, z: number): number {
  return (
    Math.sin(x * 0.017 + 0.4) * Math.cos(z * 0.015 - 0.2) * 0.5 +
    Math.sin(x * 0.039 - z * 0.031) * 0.28 +
    Math.cos(x * 0.071 + z * 0.063) * 0.14
  );
}

function gauss(x: number, z: number, cx: number, cz: number, sigma: number): number {
  const dx = x - cx;
  const dz = z - cz;
  return Math.exp(-(dx * dx + dz * dz) / (2 * sigma * sigma));
}

// Pure base elevation before road grading
function rawTerrainHeight(x: number, z: number): number {
  // Caspian Sea east depression
  if (x > CASPIAN_COAST_X + 35) {
    return -3.2;
  }

  let h = 1.2 + smoothNoise(x, z) * 3.0;

  // Lesser Caucasus / Karabakh highlands (Shusha, Lachin, Kelbajar)
  h += 24 * gauss(x, z, -115, 45, 58); // Shusha plateau
  h += 30 * gauss(x, z, -205, 30, 62); // Lachin canyon mountains
  h += 42 * gauss(x, z, -215, -70, 74); // Kelbajar Murovdağ peaks

  // Greater Caucasus (Sheki, Shamakhi)
  h += 26 * gauss(x, z, -55, -245, 80);
  h += 18 * gauss(x, z, 110, -95, 65);
  h += 16 * gauss(x, z, -135, -135, 68);
  h += 14 * gauss(x, z, -290, -165, 70);

  // Talysh Mountains (Lerik, Yardimli)
  h += 28 * gauss(x, z, 115, 270, 56);
  h += 22 * gauss(x, z, 55, 220, 54);

  // Nakhchivan Alinja & border peaks
  h += 25 * gauss(x, z, -355, 215, 76);

  // Aghdam & Central Aran broad flat plains
  const agdamFlat = Math.max(gauss(x, z, -40, 10, 56), gauss(x, z, 55, -10, 68));
  h = h * (1 - agdamFlat * 0.65) + 3.2 * (agdamFlat * 0.65);

  // Smooth coast drop towards Caspian Sea
  if (x > CASPIAN_COAST_X - 45) {
    const t = Math.min(1, Math.max(0, (x - (CASPIAN_COAST_X - 45)) / 80));
    const smoothT = t * t * (3 - 2 * t);
    h = h * (1 - smoothT) + -2.8 * smoothT;
  }

  // Outer perimeter mountain ring capped smoothly so distant Caucasus peaks frame the sky dome
  const edgeX = Math.max(0, Math.abs(x) - (WORLD_HALF_W - 55)) / 95;
  const edgeZ = Math.max(0, Math.abs(z) - (WORLD_HALF_H - 55)) / 95;
  if (x < 0 || Math.abs(z) > WORLD_HALF_H - 55) {
    const rawEdge = Math.min(1, Math.hypot(edgeX, edgeZ) * 0.55);
    const ridgeNoise =
      0.72 +
      Math.sin(x * 0.014 + z * 0.011) * 0.18 +
      Math.cos(x * 0.029 - z * 0.023) * 0.12;
    h += rawEdge * rawEdge * (3 - 2 * rawEdge) * 44 * ridgeNoise;
  }

  return h;
}

export function groundHeightAt(x: number, z: number): number {
  const base = rawTerrainHeight(x, z);
  const roadD = getRoadDistance(x, z);
  if (roadD < ROAD_HALF_WIDTH * 2.2) {
    // Gently grade around roads to prevent crazy cliffs slicing highways
    const blend = Math.max(0, Math.min(1, (roadD - ROAD_HALF_WIDTH) / (ROAD_HALF_WIDTH * 1.2)));
    const smoothBlend = blend * blend * (3 - 2 * blend);
    // Average nearby heights along axis for cleaner road bench
    const avg =
      (base +
        rawTerrainHeight(x + 4, z) +
        rawTerrainHeight(x - 4, z) +
        rawTerrainHeight(x, z + 4) +
        rawTerrainHeight(x, z - 4)) /
      5;
    return Math.max(0.6, avg * (1 - smoothBlend) + base * smoothBlend);
  }
  return base;
}

export function getRegionAt(x: number, z: number): RegionInfo {
  let closest = REGIONS[0];
  let bestScore = Infinity;
  for (let i = 0; i < REGIONS.length; i++) {
    const r = REGIONS[i];
    const d = Math.hypot(x - r.x, z - r.z) / (r.radius * 0.9);
    if (d < bestScore) {
      bestScore = d;
      closest = r;
    }
  }
  return closest;
}

export function getSurfaceType(x: number, z: number, weather: WeatherMode = 'clear'): SurfaceType {
  if (x > CASPIAN_COAST_X + 4) return 'water';
  if (getRoadDistance(x, z) <= ROAD_HALF_WIDTH + 1.0) {
    return 'asphalt';
  }
  if (x > CASPIAN_COAST_X - 28 && x <= CASPIAN_COAST_X + 4) {
    return 'sand';
  }

  const h = groundHeightAt(x, z);
  const region = getRegionAt(x, z);

  if (weather === 'snow' && h > 5) return 'snow';
  if (region.id === 'kelbajar' || h > 27) return 'snow';
  if (
    region.id === 'lerik' ||
    region.id === 'yardimli' ||
    region.id === 'masalli' ||
    (weather === 'rain' && region.zone === 'south')
  ) {
    return 'mud';
  }
  if (region.id === 'nakhchivan' || region.id === 'qobustan' || region.id === 'jabrayil') {
    return 'sand';
  }
  if (region.id === 'lankaran' || region.id === 'astara' || region.id === 'sheki') {
    return weather === 'rain' ? 'mud' : 'gravel';
  }
  return 'gravel';
}

// Generate deterministic winch anchor points near off-road zones (trees/boulders/posts)
export interface WinchAnchor {
  x: number;
  z: number;
  label: string;
}

export const WINCH_ANCHORS: WinchAnchor[] = (() => {
  const anchors: WinchAnchor[] = [];
  for (let i = 0; i < 64; i++) {
    const angle = i * 2.39996;
    const rad = 40 + (i % 8) * 44;
    const ax = Math.cos(angle) * rad * 0.9 - 30;
    const az = Math.sin(angle) * rad * 0.8 + 40;
    if (
      ax < CASPIAN_COAST_X - 25 &&
      Math.abs(az) < WORLD_HALF_H - 40 &&
      Math.hypot(ax + 12, az + 62) > 24 &&
      Math.hypot(ax + 40, az - 10) > 18
    ) {
      anchors.push({ x: ax, z: az, label: 'Dayaq Ağacı / Qaya' });
    }
  }
  // Ensure explicit anchors near Lerik mud & Shusha switchbacks
  anchors.push(
    { x: 112, z: 256, label: 'Lerik Çinarı' },
    { x: 132, z: 280, label: 'Dərə Qayası' },
    { x: -102, z: 32, label: 'Şuşa Qala Dayağı' },
    { x: -200, z: 12, label: 'Laçın Körpü Dayağı' },
    { x: -205, z: -55, label: 'Kəlbəcər Qayası' },
    { x: -28, z: -8, label: 'Ağdam Postu' },
  );
  return anchors;
})();

export function findNearestWinchAnchor(
  x: number,
  z: number,
  maxDist = 42,
): WinchAnchor | null {
  let best: WinchAnchor | null = null;
  let bestD = maxDist;
  for (let i = 0; i < WINCH_ANCHORS.length; i++) {
    const a = WINCH_ANCHORS[i];
    const d = Math.hypot(a.x - x, a.z - z);
    if (d >= 4 && d < bestD) {
      bestD = d;
      best = a;
    }
  }
  return best;
}

// Mission catalog covering ALL requested gameplay modes
export const MISSIONS: MissionDefinition[] = [
  {
    id: 'tactical_agdam_tanks',
    mode: 'tactical',
    title: 'Ağdam Tank Hücumu: Zirehli Yarma',
    regionId: 'agdam',
    regionName: 'Ağdam Cəbhəsi',
    description: 'T-90S və ya digər tank ilə düşmən istehkamlarına və zirehli hədəflərə top atəşi açaraq ərazini təmizləyin.',
    difficulty: 'Orta',
    recommendedClass: 'tank',
    startX: -12,
    startZ: -62,
    startHeading: 0.0,
    timeLimitSec: 260,
    weather: 'clear',
    timePreset: 'golden',
    rewardPoints: 2500,
    checkpoints: [
      { id: 'tk1', x: -12, z: -102, radius: 18, label: 'Zirehli Müdafiə Xətti' },
      { id: 'tk2', x: -12, z: -136, radius: 20, label: 'Əsas Yüksəklik' },
    ],
    tacticalTargets: [
      { id: 'at1', x: -12, z: -96, kind: 'hostile', detected: true, neutralized: false, label: 'Düşmən Bunker 1' },
      { id: 'at2', x: -30, z: -108, kind: 'hostile', detected: true, neutralized: false, label: 'Zirehli Atəş Nöqtəsi' },
      { id: 'at3', x: 8, z: -106, kind: 'hostile', detected: true, neutralized: false, label: 'Artilleriya Mövqeyi' },
      { id: 'at4', x: -12, z: -134, kind: 'hostile', detected: true, neutralized: false, label: 'Komanda Postu' },
    ],
  },
  {
    id: 'tactical_fuzuli_tanks',
    mode: 'tactical',
    title: 'Füzuli – Cəbrayıl Tank Əməliyyatı',
    regionId: 'fuzuli',
    regionName: 'Füzuli → Cəbrayıl',
    description: 'Ağır tanklarla Zəfər Yolu boyunca 5 möhkəmləndirilmiş hədəfi məhv edib perimetri ələ keçirin.',
    difficulty: 'Çətin',
    recommendedClass: 'tank',
    startX: -15,
    startZ: 110,
    startHeading: 1.15,
    timeLimitSec: 300,
    weather: 'dust',
    timePreset: 'noon',
    rewardPoints: 3200,
    checkpoints: [
      { id: 'fz1', x: -55, z: 126, radius: 18, label: 'Birinci İstehkam' },
      { id: 'fz2', x: -95, z: 145, radius: 20, label: 'Cəbrayıl Girişi' },
    ],
    tacticalTargets: [
      { id: 'ft1', x: -42, z: 118, kind: 'hostile', detected: true, neutralized: false, label: 'Tank Maneəsi 1' },
      { id: 'ft2', x: -62, z: 132, kind: 'hostile', detected: true, neutralized: false, label: 'Bunker Alpha' },
      { id: 'ft3', x: -74, z: 124, kind: 'hostile', detected: true, neutralized: false, label: 'Bunker Bravo' },
      { id: 'ft4', x: -88, z: 142, kind: 'hostile', detected: true, neutralized: false, label: 'Düşmən Texnikası' },
      { id: 'ft5', x: -102, z: 150, kind: 'hostile', detected: true, neutralized: false, label: 'Mərkəzi Qərargah' },
    ],
  },
  {
    id: 'convoy_agdam_shusha',
    mode: 'convoy',
    title: 'Ağdam — Şuşa Təchizat Konvoyu',
    regionId: 'agdam',
    regionName: 'Ağdam → Şuşa',
    description: 'Zirehli yükü Ağdam postundan Şuşa qala yüksəkliyinə zərərsiz və vaxtında çatdırın.',
    difficulty: 'Orta',
    recommendedClass: 'military',
    startX: -40,
    startZ: 10,
    startHeading: Math.PI * 0.62,
    timeLimitSec: 210,
    weather: 'clear',
    timePreset: 'golden',
    rewardPoints: 1200,
    checkpoints: [
      { id: 'c1', x: -72, z: 25, radius: 14, label: 'Ağdam Çıxışı' },
      { id: 'c2', x: -96, z: 36, radius: 14, label: 'Serpantin Girişi' },
      { id: 'c3', x: -115, z: 45, radius: 16, label: 'Şuşa Qala Qapısı' },
    ],
  },
  {
    id: 'convoy_baku_agdam',
    mode: 'convoy',
    title: 'Bakı — Ağdam Logistika Dəhlizi',
    regionId: 'baku',
    regionName: 'Bakı → Ağdam',
    description: 'Yanacaq və tikinti avadanlığını Xəzər sahilindən Qarabağ düzənliyinə daşıyın.',
    difficulty: 'Orta',
    recommendedClass: 'utility',
    startX: 280,
    startZ: -40,
    startHeading: Math.PI * 0.72,
    timeLimitSec: 260,
    weather: 'wind',
    timePreset: 'noon',
    rewardPoints: 1500,
    checkpoints: [
      { id: 'b1', x: 220, z: 35, radius: 16, label: 'Qobustan Keçidi' },
      { id: 'b2', x: 185, z: 65, radius: 16, label: 'Salyan Qovşağı' },
      { id: 'b3', x: 55, z: -10, radius: 16, label: 'Mərkəzi Aran' },
      { id: 'b4', x: -40, z: 10, radius: 18, label: 'Ağdam Logistika Bazası' },
    ],
  },
  {
    id: 'tactical_lachin',
    mode: 'tactical',
    title: 'Laçın Dərəsi Anti-Terror Əməliyyatı',
    regionId: 'lachin',
    regionName: 'Laçın & Qubadlı',
    description: 'UAV Dron ilə ərazini skan edin, perimetri bağlayın və XTQ komandasına girovları xilas etmə əmri verin.',
    difficulty: 'Çətin',
    recommendedClass: 'military',
    startX: -168,
    startZ: 70,
    startHeading: 0.45,
    timeLimitSec: 240,
    weather: 'fog',
    timePreset: 'dawn',
    rewardPoints: 2000,
    checkpoints: [
      { id: 't1', x: -186, z: 48, radius: 16, label: 'Müşahidə Məntəqəsi' },
      { id: 't2', x: -205, z: 30, radius: 18, label: 'Əsas Perimetr' },
    ],
    tacticalTargets: [
      { id: 'h1', x: -192, z: 22, kind: 'hostile', detected: false, neutralized: false, label: 'Hədəf Alpha' },
      { id: 'h2', x: -218, z: 38, kind: 'hostile', detected: false, neutralized: false, label: 'Hədəf Bravo' },
      { id: 'h3', x: -202, z: 14, kind: 'perimeter', detected: false, neutralized: false, label: 'Blok-Post' },
      { id: 'g1', x: -210, z: 24, kind: 'hostage', detected: false, neutralized: false, label: 'Girov Qrupu 1' },
    ],
  },
  {
    id: 'tactical_nakhchivan',
    mode: 'tactical',
    title: 'Naxçıvan Sərhəd Xətti Müdaxiləsi',
    regionId: 'nakhchivan',
    regionName: 'Naxçıvan MR',
    description: 'Gecəgörmə və termal optika ilə sərhəd perimetrində təxribatçı qrupu aşkarlayın.',
    difficulty: 'Çətin',
    recommendedClass: 'military',
    startX: -322,
    startZ: 205,
    startHeading: 1.25,
    timeLimitSec: 220,
    weather: 'dust',
    timePreset: 'night',
    rewardPoints: 2200,
    checkpoints: [
      { id: 'n1', x: -348, z: 214, radius: 16, label: 'Əlincə Postu' },
      { id: 'n2', x: -368, z: 222, radius: 18, label: 'Sərhəd Zirvəsi' },
    ],
    tacticalTargets: [
      { id: 'nh1', x: -360, z: 202, kind: 'hostile', detected: false, neutralized: false, label: 'Kəşfiyyatçı 1' },
      { id: 'nh2', x: -372, z: 228, kind: 'hostile', detected: false, neutralized: false, label: 'Kəşfiyyatçı 2' },
      { id: 'ng1', x: -355, z: 225, kind: 'hostage', detected: false, neutralized: false, label: 'Nəzarətçi Postu' },
    ],
  },
  {
    id: 'rally_lerik',
    mode: 'rally',
    title: 'Lerik Dumanlı Serpantin Rallisi',
    regionId: 'lerik',
    regionName: 'Lənkəran → Lerik',
    description: 'Yağışlı Hirkan meşəsindən dumanlı Lerik dağlarına ən sürətli vaxtla qalxın.',
    difficulty: 'Orta',
    recommendedClass: 'suv',
    startX: 225,
    startZ: 255,
    startHeading: 1.44,
    timeLimitSec: 150,
    weather: 'rain',
    timePreset: 'dawn',
    rewardPoints: 1400,
    checkpoints: [
      { id: 'r1', x: 188, z: 260, radius: 14, label: 'Hirkan Keçidi' },
      { id: 'r2', x: 150, z: 265, radius: 14, label: 'Çay Dərəsi' },
      { id: 'r3', x: 115, z: 270, radius: 15, label: 'Lerik Meydanı' },
    ],
  },
  {
    id: 'rally_baku_coast',
    mode: 'rally',
    title: 'Xəzər Sahil Time Attack',
    regionId: 'baku',
    regionName: 'Bakı Bulvar → Qobustan',
    description: 'İdman avtomobili ilə sahil trassasında maksimum sürət və təmiz döngələrlə rekord qırın.',
    difficulty: 'Asan',
    recommendedClass: 'sport',
    startX: 285,
    startZ: -45,
    startHeading: Math.PI - 0.35,
    timeLimitSec: 95,
    weather: 'wind',
    timePreset: 'golden',
    rewardPoints: 1100,
    checkpoints: [
      { id: 'rb1', x: 306, z: 5, radius: 14, label: 'Bulvar Döngəsi' },
      { id: 'rb2', x: 292, z: 75, radius: 14, label: 'Neft Terminalı' },
      { id: 'rb3', x: 220, z: 35, radius: 16, label: 'Qobustan Finişi' },
    ],
  },
  {
    id: 'coop_karabakh_patrol',
    mode: 'coop',
    title: 'Birgə Patrul: Şuşa — Füzuli (Co-op)',
    regionId: 'shusha',
    regionName: 'Qarabağ Birgə Patrul',
    description: '2 müşayiətçi texnika (AI/Co-op konvoy) ilə birlikdə Şuşa, Ağdam və Füzuli marşrutunu patrul edin.',
    difficulty: 'Asan',
    recommendedClass: 'suv',
    startX: -115,
    startZ: 45,
    startHeading: -Math.PI * 0.35,
    timeLimitSec: 220,
    weather: 'clear',
    timePreset: 'noon',
    rewardPoints: 1300,
    checkpoints: [
      { id: 'cp1', x: -40, z: 10, radius: 16, label: 'Ağdam Nəzarət' },
      { id: 'cp2', x: -15, z: 110, radius: 16, label: 'Füzuli Postu' },
      { id: 'cp3', x: -95, z: 145, radius: 18, label: 'Cəbrayıl Toplanış' },
    ],
  },
];

export const AZERBAIJAN_OUTLINE_PATH =
  'M 18 22 L 29 14 L 44 12 L 59 19 L 70 28 L 80 39 L 89 45 L 84 52 L 77 56 L 76 68 L 79 81 L 76 94 L 66 93 L 58 84 L 50 76 L 44 68 L 35 74 L 25 75 L 22 65 L 24 52 L 19 42 L 13 33 Z M 7 72 L 17 70 L 23 79 L 18 86 L 8 83 Z';

export const AZERBAIJAN_RADIO_LINES: Record<string, string[]> = {
  freeroam: [
    'Mərkəz: Bütün bölgələrdə yollar açıqdır. Təhlükəsiz sürüş!',
    'Dispetçer: Şuşa və Ağdam istiqamətində hava şəraiti əlverişlidir.',
    'Dispetçer: Lerik aşırımında duman müşahidə olunur, işıqları yandırın.',
  ],
  convoy: [
    'Konvoy Komandiri: Məsafəni qoruyun, yükün bütövlüyü əsas prioritetdir.',
    'Mərkəz: Növbəti nəzarət məntəqəsinə yaşıl işıq verildi.',
    'Dispetçer: Serpantinlərdə aşağı ötürmə (K) və diff kilidindən (L) istifadə edin.',
  ],
  tactical: [
    'Qərargah: UAV dronunu (U) havaya qaldırıb hədəfləri nişanlayın.',
    'XTQ-1: Perimetr bağlanmağa hazırdır, əmr gözləyirik.',
    'Qərargah: Gecəgörmə/Termal optika üçün (N) düyməsini basın.',
  ],
  rally: [
    'Hakim: Vaxt işləyir! Hər döngədə əl əyləcindən dəqiq istifadə edin.',
    'Mərkəz: Yeni rekord tempi! Sürəti qoruyun.',
  ],
  coop: [
    'Qrup Alpha: Sizinlə bərabər patruldayıq, arxanızdayıq.',
    'Qrup Bravo: Sağ cinah təmizdir, növbəti məntəqəyə irəliləyirik.',
  ],
};
