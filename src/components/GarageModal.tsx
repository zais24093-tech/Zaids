import { useState } from 'react';
import { X, Wrench } from 'lucide-react';
import { VehicleClass, VehicleTuning } from '../game/types';
import {
  CAMO_OPTIONS,
  getDefaultTuning,
  PAINT_SWATCHES,
  TIRE_OPTIONS,
  VEHICLE_CLASSES,
  VEHICLES,
} from '../game/vehicles';

interface GarageModalProps {
  selectedVehicleId: string;
  tunings: Record<string, VehicleTuning>;
  onSelectVehicle: (id: string, tuning: VehicleTuning) => void;
  onUpdateTuning: (id: string, tuning: VehicleTuning) => void;
  onRepair: () => void;
  onStartTankMission?: (tankId: string) => void;
  onClose: () => void;
}

export function GarageModal({
  selectedVehicleId,
  tunings,
  onSelectVehicle,
  onUpdateTuning,
  onRepair,
  onStartTankMission,
  onClose,
}: GarageModalProps) {
  const [filterClass, setFilterClass] = useState<VehicleClass | 'all'>('all');
  const [previewId, setPreviewId] = useState<string>(selectedVehicleId);

  const filtered =
    filterClass === 'all'
      ? VEHICLES
      : VEHICLES.filter((v) => v.vehicleClass === filterClass);

  const activeSpec = VEHICLES.find((v) => v.id === previewId) ?? VEHICLES[0];
  const activeTuning = tunings[activeSpec.id] ?? getDefaultTuning(activeSpec);

  const patchTuning = (patch: Partial<VehicleTuning>) => {
    const updated = { ...activeTuning, ...patch };
    onUpdateTuning(activeSpec.id, updated);
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-2 sm:p-4"
      role="dialog"
      aria-label="Qaraj və Tüninq"
    >
      <div className="hud-panel flex h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-lg sm:h-[86vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-700/60 px-4 py-3 sm:px-6 sm:py-4">
          <div>
            <h2 className="font-display text-xl font-bold text-stone-100">
              Qaraj və Tüninq
            </h2>
            <p className="text-xs text-stone-400">
              27 avtomobil və tank (5 müasir tank) — mühərrik, asqı, şinlər, kamuflyaj və taktiki optika
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRepair}
              className="flex items-center gap-1.5 rounded bg-stone-800 px-3 py-1.5 text-xs font-semibold text-stone-200 hover:bg-stone-700"
            >
              <Wrench className="h-3.5 w-3.5 text-amber-300" />
              Tam Təmir
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Qarajı bağla"
              className="rounded p-2 text-stone-300 hover:bg-stone-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-stone-700/60 px-6 py-3">
          {VEHICLE_CLASSES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setFilterClass(c.id)}
              className={`rounded px-3 py-1.5 text-xs font-semibold transition ${
                filterClass === c.id
                  ? 'bg-amber-500 text-stone-950'
                  : 'bg-stone-800/80 text-stone-300 hover:bg-stone-700'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Content Split: Vehicle List | Tuning Panel */}
        <div className="custom-scroll grid flex-1 grid-cols-1 overflow-y-auto md:grid-cols-12 md:overflow-hidden">
          {/* Left: Scrollable Vehicle Catalog */}
          <div className="custom-scroll col-span-1 max-h-[38dvh] overflow-y-auto border-b border-stone-700/60 p-3 md:col-span-5 md:max-h-none md:border-b-0 md:border-r md:p-4">
            <div className="flex flex-col gap-2">
              {filtered.map((v) => {
                const isSelected = v.id === previewId;
                const isCurrent = v.id === selectedVehicleId;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setPreviewId(v.id)}
                    className={`flex flex-col gap-1 rounded-md border p-3 text-left transition ${
                      isSelected
                        ? 'border-amber-400 bg-stone-800/90'
                        : 'border-stone-800 bg-stone-900/60 hover:border-stone-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-stone-100">{v.name}</span>
                      {isCurrent && (
                        <span className="text-[10px] font-semibold text-emerald-400">Aktiv</span>
                      )}
                    </div>
                    <div className="text-[11px] text-stone-400 font-mono-num">
                      {v.classLabel} · {v.horsepower} a.g. · {v.maxSpeedKmh} km/s · {v.driveType}
                      {v.cannonCaliberMm ? ` · ${v.cannonCaliberMm}mm` : ''}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Specs & Tuning */}
          <div className="custom-scroll col-span-1 flex flex-col gap-4 p-4 md:col-span-7 md:gap-5 md:overflow-y-auto md:p-6">
            <div>
              <div className="text-xs font-medium text-amber-300">{activeSpec.classLabel}</div>
              <h3 className="font-display text-2xl font-bold text-stone-100">{activeSpec.name}</h3>
              <p className="mt-1 text-xs leading-relaxed text-stone-300">{activeSpec.description}</p>
            </div>

            {/* Key Stats Strip */}
            <div className="grid grid-cols-2 gap-3 border-y border-stone-700/60 py-3 sm:grid-cols-4">
              <div>
                <div className="text-[10px] text-stone-400">Maks. Sürət</div>
                <div className="font-mono-num text-base font-bold text-stone-100">
                  {Math.round(activeSpec.maxSpeedKmh * (1 + activeTuning.engineLevel * 0.06 + activeTuning.turboLevel * 0.05))} km/s
                </div>
              </div>
              <div>
                <div className="text-[10px] text-stone-400">Mühərrik</div>
                <div className="font-mono-num text-base font-bold text-stone-100">
                  {Math.round(activeSpec.horsepower * (1 + activeTuning.engineLevel * 0.14 + activeTuning.turboLevel * 0.12))} a.g.
                </div>
              </div>
              <div>
                <div className="text-[10px] text-stone-400">Yolsuzluq</div>
                <div className="font-mono-num text-base font-bold text-stone-100">
                  {Math.round(activeSpec.offroadRating * 100)}%
                </div>
              </div>
              <div>
                <div className="text-[10px] text-stone-400">Zireh / Çəki</div>
                <div className="font-mono-num text-base font-bold text-stone-100">
                  {activeSpec.armorHp} HP
                </div>
              </div>
            </div>

            {/* Upgrade Levels */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {([
                { key: 'engineLevel', label: 'Mühərrik' },
                { key: 'turboLevel', label: 'Turbo' },
                { key: 'suspensionLevel', label: 'Asqı Sistemi' },
                { key: 'brakeLevel', label: 'Əyləc' },
              ] as const).map((item) => (
                <div key={item.key} className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-stone-300">{item.label}</span>
                    <span className="font-mono-num text-amber-300">Səviyyə {activeTuning[item.key]}/3</span>
                  </div>
                  <div className="flex gap-1">
                    {[0, 1, 2, 3].map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => patchTuning({ [item.key]: lvl })}
                        className={`h-7 flex-1 rounded text-xs font-semibold transition ${
                          activeTuning[item.key] === lvl
                            ? 'bg-amber-500 text-stone-950'
                            : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                        }`}
                      >
                        {lvl === 0 ? 'Std' : `+${lvl}`}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Tire Type */}
            <div className="flex flex-col gap-2">
              <div className="text-xs font-semibold text-stone-200">Şin Növü</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {TIRE_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => patchTuning({ tireType: t.id })}
                    className={`rounded border px-2 py-2 text-center text-xs font-medium transition ${
                      activeTuning.tireType === t.id
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-stone-700 bg-stone-800/70 text-stone-300 hover:border-stone-500'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Paint & Camouflage */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-2 text-xs font-semibold text-stone-200">Kuzov Rəngi</div>
                <div className="flex flex-wrap gap-2">
                  {PAINT_SWATCHES.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      title={sw.name}
                      aria-label={sw.name}
                      onClick={() => patchTuning({ paintColor: sw.hex, camoPattern: 'none' })}
                      className={`h-7 w-7 rounded border-2 transition ${
                        activeTuning.camoPattern === 'none' && activeTuning.paintColor === sw.hex
                          ? 'border-amber-400 scale-110'
                          : 'border-stone-600'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-2 text-xs font-semibold text-stone-200">Kamuflyaj</div>
                <div className="flex flex-wrap gap-1.5">
                  {CAMO_OPTIONS.map((co) => (
                    <button
                      key={co.id}
                      type="button"
                      onClick={() => patchTuning({ camoPattern: co.id })}
                      className={`rounded px-2.5 py-1 text-[11px] font-medium transition ${
                        activeTuning.camoPattern === co.id
                          ? 'bg-amber-500 text-stone-950'
                          : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                      }`}
                    >
                      {co.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Accessories */}
            <div className="flex flex-wrap gap-3 text-xs">
              <button
                type="button"
                onClick={() => patchTuning({ lightBar: !activeTuning.lightBar })}
                className={`rounded border px-3 py-1.5 font-medium ${activeTuning.lightBar ? 'border-amber-400 bg-amber-500/20 text-amber-200' : 'border-stone-700 bg-stone-800 text-stone-300'}`}
              >
                LED İşıq Barı: {activeTuning.lightBar ? 'Açıq' : 'Bağlı'}
              </button>
              <button
                type="button"
                onClick={() => patchTuning({ bullbar: !activeTuning.bullbar })}
                className={`rounded border px-3 py-1.5 font-medium ${activeTuning.bullbar ? 'border-amber-400 bg-amber-500/20 text-amber-200' : 'border-stone-700 bg-stone-800 text-stone-300'}`}
              >
                Qoruyucu Bamper: {activeTuning.bullbar ? 'Açıq' : 'Bağlı'}
              </button>
              <button
                type="button"
                onClick={() => patchTuning({ thermalOptics: !activeTuning.thermalOptics })}
                className={`rounded border px-3 py-1.5 font-medium ${activeTuning.thermalOptics ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200' : 'border-stone-700 bg-stone-800 text-stone-300'}`}
              >
                Termal Optika: {activeTuning.thermalOptics ? 'Açıq' : 'Bağlı'}
              </button>
            </div>

            <div className="mt-auto flex flex-wrap justify-end gap-2 pt-2 sm:gap-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md bg-stone-800 px-5 py-2.5 text-sm font-semibold text-stone-200 hover:bg-stone-700"
              >
                Geri
              </button>
              {activeSpec.vehicleClass === 'tank' && onStartTankMission && (
                <button
                  type="button"
                  data-testid="garage-tank-mission-btn"
                  onClick={() => {
                    onSelectVehicle(activeSpec.id, activeTuning);
                    onStartTankMission(activeSpec.id);
                  }}
                  className="rounded-md bg-rose-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-rose-500"
                >
                  Tank Missiyası
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onSelectVehicle(activeSpec.id, activeTuning);
                  onClose();
                }}
                className="rounded-md bg-amber-500 px-6 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-400"
              >
                Seç və Sür
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
