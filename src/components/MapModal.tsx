import { useState } from 'react';
import { X } from 'lucide-react';
import { MissionDefinition, TimePreset, WeatherMode } from '../game/types';
import { AZERBAIJAN_OUTLINE_PATH, MISSIONS, REGIONS, WEATHER_LABELS } from '../game/worldData';

interface MapModalProps {
  currentRegionId: string;
  discoveredRegions: string[];
  completedMissionIds: string[];
  weather: WeatherMode;
  timePreset: TimePreset;
  onFastTravel: (regionId: string) => void;
  onStartMission: (mission: MissionDefinition) => void;
  onSetWeather: (w: WeatherMode) => void;
  onSetTimePreset: (t: TimePreset) => void;
  onClose: () => void;
}

const TIME_LABELS: Record<TimePreset, string> = {
  dawn: 'Səhər',
  noon: 'Günorta',
  golden: 'Qürub',
  night: 'Gecə',
};

const MODE_LABELS: Record<string, string> = {
  convoy: 'Konvoy & Logistika',
  tactical: 'Taktiki / Anti-Terror',
  rally: 'Rally & Time Attack',
  coop: 'Online / Co-op Patrul',
};

export function MapModal({
  currentRegionId,
  discoveredRegions,
  completedMissionIds,
  weather,
  timePreset,
  onFastTravel,
  onStartMission,
  onSetWeather,
  onSetTimePreset,
  onClose,
}: MapModalProps) {
  const [selectedRegionId, setSelectedRegionId] = useState(currentRegionId);
  const [tab, setTab] = useState<'map' | 'missions'>('map');
  const selectedRegion = REGIONS.find((r) => r.id === selectedRegionId) ?? REGIONS[0];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-2 sm:p-4"
      role="dialog"
      aria-label="Azərbaycan Xəritəsi və Missiyalar"
    >
      <div className="hud-panel flex h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-lg sm:h-[86vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-700/60 px-3 py-3 sm:px-6 sm:py-4">
          <div className="flex items-center gap-4">
            <h2 className="font-display text-xl font-bold text-stone-100">
              Azərbaycan Xəritəsi
            </h2>
            <div className="flex gap-1 rounded bg-stone-800/90 p-1 text-xs">
              <button
                type="button"
                onClick={() => setTab('map')}
                className={`rounded px-3 py-1 font-semibold ${tab === 'map' ? 'bg-amber-500 text-stone-950' : 'text-stone-300'}`}
              >
                Bölgələr ({REGIONS.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('missions')}
                className={`rounded px-3 py-1 font-semibold ${tab === 'missions' ? 'bg-amber-500 text-stone-950' : 'text-stone-300'}`}
              >
                Missiyalar ({MISSIONS.length})
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Xəritəni bağla"
            className="rounded p-2 text-stone-300 hover:bg-stone-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Weather & Day/Night Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-700/60 px-6 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-stone-400">Hava:</span>
            {(['clear', 'rain', 'fog', 'snow', 'dust', 'wind'] as WeatherMode[]).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => onSetWeather(w)}
                className={`rounded px-2.5 py-1 font-medium transition ${
                  weather === w ? 'bg-amber-500 text-stone-950' : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                }`}
              >
                {WEATHER_LABELS[w].split('/')[0].trim()}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="mr-1 text-stone-400">Vaxt:</span>
            {(['dawn', 'noon', 'golden', 'night'] as TimePreset[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onSetTimePreset(t)}
                className={`rounded px-2.5 py-1 font-medium transition ${
                  timePreset === t ? 'bg-sky-500 text-stone-950' : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                }`}
              >
                {TIME_LABELS[t]}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        {tab === 'map' ? (
          <div className="custom-scroll grid flex-1 grid-cols-1 overflow-y-auto md:grid-cols-12 md:overflow-hidden">
            {/* Interactive Azerbaijan SVG Map */}
            <div className="relative col-span-1 flex items-center justify-center bg-[#0f1720] p-2 sm:p-4 md:col-span-8">
              <svg viewBox="0 0 100 100" className="h-full max-h-[500px] w-full">
                {/* Caspian Sea Background */}
                <rect x="74" y="0" width="26" height="100" fill="#143952" opacity="0.7" />
                <text x="86" y="70" fill="#7aa7c7" fontSize="3.2" textAnchor="middle" transform="rotate(-90 86 70)">
                  XƏZƏR DƏNİZİ
                </text>
                {/* Azerbaijan silhouette */}
                <path
                  d={AZERBAIJAN_OUTLINE_PATH}
                  fill="#263327"
                  stroke="#e09f3e"
                  strokeWidth="0.65"
                />
                {/* All Region Markers */}
                {REGIONS.map((r) => {
                  const isSel = r.id === selectedRegionId;
                  const isCur = r.id === currentRegionId;
                  const isDisc = discoveredRegions.includes(r.id);
                  return (
                    <g
                      key={r.id}
                      className="cursor-pointer"
                      onClick={() => setSelectedRegionId(r.id)}
                    >
                      <circle
                        cx={r.mapX}
                        cy={r.mapY}
                        r={isSel ? 2.4 : r.isHighlight ? 1.85 : 1.35}
                        fill={isCur ? '#4ade80' : isSel ? '#f59e0b' : r.isHighlight ? '#e09f3e' : isDisc ? '#d6d3d1' : '#78716c'}
                        stroke="#0f1720"
                        strokeWidth="0.45"
                      />
                      {(r.isHighlight || isSel) && (
                        <text
                          x={r.mapX}
                          y={r.mapY - 2.6}
                          fontSize={isSel ? '2.8' : '2.1'}
                          fill={isSel ? '#fde68a' : '#e7e5e4'}
                          textAnchor="middle"
                          fontWeight={isSel ? 'bold' : 'normal'}
                        >
                          {r.name.split(' ')[0]}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Selected Region Details & Fast Travel */}
            <div className="custom-scroll col-span-1 flex flex-col justify-between gap-4 overflow-y-auto border-l border-stone-700/60 p-6 md:col-span-4">
              <div className="flex flex-col gap-3">
                <div className="text-xs font-medium text-amber-300">{selectedRegion.zoneLabel}</div>
                <h3 className="font-display text-2xl font-bold text-stone-100">{selectedRegion.name}</h3>
                <p className="text-xs leading-relaxed text-stone-300">{selectedRegion.description}</p>
                <div className="mt-2 grid grid-cols-2 gap-2 border-y border-stone-700/60 py-3 text-xs">
                  <div>
                    <div className="text-stone-400">Hava</div>
                    <div className="font-semibold text-stone-100">{WEATHER_LABELS[selectedRegion.defaultWeather]}</div>
                  </div>
                  <div>
                    <div className="text-stone-400">Yüksəklik</div>
                    <div className="font-mono-num font-semibold text-stone-100">{selectedRegion.elevation * 50} m</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onFastTravel(selectedRegion.id)}
                  className="mt-2 w-full rounded-md bg-amber-500 px-4 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-400"
                >
                  Bu Bölgəyə Get
                </button>
              </div>

              <div className="text-[11px] text-stone-400">
                Kəşf edilmiş bölgələr: <span className="font-mono-num text-stone-200">{discoveredRegions.length}/{REGIONS.length}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="custom-scroll flex-1 overflow-y-auto p-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {MISSIONS.map((m) => {
                const done = completedMissionIds.includes(m.id);
                return (
                  <div
                    key={m.id}
                    className="flex flex-col justify-between gap-3 rounded-md border border-stone-700/70 bg-stone-900/70 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-medium text-amber-300">
                          {MODE_LABELS[m.mode] ?? m.mode} · {m.difficulty}
                        </span>
                        {done && <span className="font-semibold text-emerald-400">Tamamlandı</span>}
                      </div>
                      <h3 className="mt-1 font-display text-lg font-bold text-stone-100">{m.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-stone-300">{m.description}</p>
                    </div>
                    <div className="flex items-center justify-between border-t border-stone-800 pt-3">
                      <span className="font-mono-num text-xs text-stone-400">
                        {m.regionName} · +{m.rewardPoints} xal
                      </span>
                      <button
                        type="button"
                        onClick={() => onStartMission(m)}
                        className="rounded bg-amber-500 px-4 py-1.5 text-xs font-bold text-stone-950 hover:bg-amber-400"
                      >
                        Başla
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
