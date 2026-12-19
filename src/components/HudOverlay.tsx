import {
  Camera,
  Crosshair,
  Eye,
  Flame,
  Gamepad2,
  Lightbulb,
  Map as MapIcon,
  Pause,
  Plane,
  Radio,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { HudSnapshot, XtqOrder } from '../game/types';
import { CASPIAN_COAST_X, ROAD_SEGMENTS, WORLD_HALF_H, WORLD_HALF_W } from '../game/worldData';

interface HudOverlayProps {
  hud: HudSnapshot;
  onToggleCamera: () => void;
  onOpenMap: () => void;
  onOpenGarage: () => void;
  onToggleUav: () => void;
  onCycleOptics: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onToggleDiffLock: () => void;
  onToggleLowRange: () => void;
  onToggleManual: () => void;
  onCycleTirePressure: () => void;
  onToggleWinch: () => void;
  onToggleHeadlights: () => void;
  onToggleSiren: () => void;
  onTogglePhoto: () => void;
  onCyclePhotoFilter: () => void;
  onXtqOrder: (order: XtqOrder) => void;
  onFireCannon: () => void;
  showTouchControls: boolean;
  onToggleTouchControls: () => void;
}

const PRESSURE_LABELS: Record<string, string> = {
  normal: 'Normal',
  mud: 'Palçıq',
  sand: 'Qum',
  snow: 'Qar',
};

export function HudOverlay({
  hud,
  onToggleCamera,
  onOpenMap,
  onOpenGarage,
  onToggleUav,
  onCycleOptics,
  onToggleMute,
  onTogglePause,
  onToggleDiffLock,
  onToggleLowRange,
  onToggleManual,
  onCycleTirePressure,
  onToggleWinch,
  onToggleHeadlights,
  onToggleSiren,
  onTogglePhoto,
  onCyclePhotoFilter,
  onXtqOrder,
  onFireCannon,
  showTouchControls,
  onToggleTouchControls,
}: HudOverlayProps) {
  // Convert world coordinates to mini-map SVG (112x92)
  const toMiniX = (wx: number) => ((wx + WORLD_HALF_W) / (WORLD_HALF_W * 2)) * 112;
  const toMiniY = (wz: number) => ((wz + WORLD_HALF_H) / (WORLD_HALF_H * 2)) * 92;

  const rpmPct = Math.min(100, Math.max(0, (hud.rpm / 8000) * 100));
  const hpPct = Math.min(100, Math.max(0, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const fuelPct = Math.min(100, Math.max(0, (hud.fuel / Math.max(1, hud.maxFuel)) * 100));
  const activeMission = hud.mission.active;
  const cannonReady = hud.hasTurret && hud.cannonCooldownSec <= 0 && hud.ammoRemaining > 0;
  const reloadPct =
    hud.cannonMaxCooldownSec > 0
      ? Math.min(100, Math.max(0, (1 - hud.cannonCooldownSec / hud.cannonMaxCooldownSec) * 100))
      : 100;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {/* Optics overlays (Night Vision / Thermal) */}
      {hud.opticsMode === 'nvg' && (
        <div className="optics-nvg pointer-events-none fixed inset-0 z-0" />
      )}
      {hud.opticsMode === 'thermal' && (
        <div className="optics-thermal pointer-events-none fixed inset-0 z-0" />
      )}

      {/* Photo Mode subtle frame */}
      {hud.cameraMode === 'photo' && (
        <div className="pointer-events-auto fixed bottom-6 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-md hud-panel px-4 py-2 text-xs">
          <span className="font-semibold text-amber-300">Foto Rejim</span>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onCyclePhotoFilter();
            }}
            className="rounded bg-stone-800 px-3 py-1 text-stone-100 hover:bg-stone-700"
          >
            Filtr: {hud.photoFilter}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePhoto();
            }}
            className="rounded bg-amber-500 px-3 py-1 font-semibold text-stone-950 hover:bg-amber-400"
          >
            Çıxış (F)
          </button>
        </div>
      )}

      {/* UAV Reticle in center when flying drone */}
      {hud.cameraMode === 'uav' && (
        <div className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-emerald-300/80">
          <svg viewBox="0 0 120 120" className="h-32 w-32">
            <circle cx="60" cy="60" r="46" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="6 6" />
            <line x1="60" y1="22" x2="60" y2="48" stroke="currentColor" strokeWidth="1.2" />
            <line x1="60" y1="72" x2="60" y2="98" stroke="currentColor" strokeWidth="1.2" />
            <line x1="22" y1="60" x2="48" y2="60" stroke="currentColor" strokeWidth="1.2" />
            <line x1="72" y1="60" x2="98" y2="60" stroke="currentColor" strokeWidth="1.2" />
            <circle cx="60" cy="60" r="3" fill="currentColor" />
          </svg>
          <div className="mt-1 text-center font-mono-num text-[11px] hud-text-shadow">
            UAV · Batareya {hud.uavBattery}%
          </div>
        </div>
      )}

      {/* Tank Gunner Optical Sight Reticle in FPS cockpit view */}
      {hud.hasTurret && hud.cameraMode === 'cockpit' && (
        <div className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-amber-300/85">
          <svg viewBox="0 0 180 120" className="h-32 w-48 sm:h-40 sm:w-60">
            <line x1="18" y1="60" x2="78" y2="60" stroke="currentColor" strokeWidth="1.4" />
            <line x1="102" y1="60" x2="162" y2="60" stroke="currentColor" strokeWidth="1.4" />
            <line x1="90" y1="16" x2="90" y2="48" stroke="currentColor" strokeWidth="1.4" />
            <line x1="90" y1="72" x2="90" y2="108" stroke="currentColor" strokeWidth="1.4" />
            <line x1="80" y1="78" x2="100" y2="78" stroke="currentColor" strokeWidth="1" />
            <line x1="84" y1="90" x2="96" y2="90" stroke="currentColor" strokeWidth="1" />
            <polygon points="90,56 86,62 94,62" fill="currentColor" />
            <circle cx="90" cy="60" r="30" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" />
          </svg>
          <div className="mt-0.5 text-center font-mono-num text-[10px] font-bold tracking-wider hud-text-shadow">
            {hud.cannonCaliberMm}MM · {cannonReady ? 'HAZIR' : `DOLUR ${hud.cannonCooldownSec.toFixed(1)}s`} · {hud.ammoRemaining} MƏRMİ
          </div>
        </div>
      )}

      {/* Photo mode hides clutter HUD */}
      {hud.cameraMode !== 'photo' && (
        <>
          {/* TOP-LEFT CORNER: Region, Minimap & Compact Mission/Radio */}
          <div className="fixed left-[max(0.5rem,env(safe-area-inset-left))] top-[max(0.5rem,env(safe-area-inset-top))] flex items-start gap-2 sm:left-4 sm:top-4 sm:gap-3">
            {/* Real Projected Minimap SVG */}
            <div className="hud-panel hidden overflow-hidden rounded-md md:block">
              <svg viewBox="0 0 112 92" className="h-[88px] w-[108px] bg-[#161c22]">
                {/* Caspian Sea water strip */}
                <rect
                  x={toMiniX(CASPIAN_COAST_X)}
                  y={0}
                  width={112}
                  height={92}
                  fill="#153c56"
                />
                {/* Road network */}
                {ROAD_SEGMENTS.map(([x1, z1, x2, z2], idx) => (
                  <line
                    key={idx}
                    x1={toMiniX(x1)}
                    y1={toMiniY(z1)}
                    x2={toMiniX(x2)}
                    y2={toMiniY(z2)}
                    stroke="#6b7280"
                    strokeWidth="1.1"
                  />
                ))}
                {/* Tactical Targets */}
                {hud.tacticalTargets.map((t, i) =>
                  !t.neutralized ? (
                    <circle
                      key={i}
                      cx={toMiniX(t.x)}
                      cy={toMiniY(t.z)}
                      r="2.4"
                      fill={t.kind === 'hostage' ? '#38bdf8' : '#ef4444'}
                    />
                  ) : null,
                )}
                {/* Co-op Allies */}
                {hud.coopAllies.map((a, i) =>
                  hud.mission.active?.mode === 'coop' ? (
                    <circle
                      key={i}
                      cx={toMiniX(a.x)}
                      cy={toMiniY(a.z)}
                      r="2.2"
                      fill="#38bdf8"
                    />
                  ) : null,
                )}
                {/* Player arrow */}
                <g
                  transform={`translate(${toMiniX(hud.playerX)}, ${toMiniY(hud.playerZ)}) rotate(${(-hud.heading * 180) / Math.PI})`}
                >
                  <polygon points="0,-4.5 3.2,3.5 0,2 -3.2,3.5" fill="#e09f3e" />
                </g>
              </svg>
            </div>

            {/* Region & Active Objective text stack */}
            <div className="flex max-w-[175px] flex-col gap-1 sm:max-w-[260px] sm:gap-1.5">
              <div className="hud-panel rounded-md px-2.5 py-1.5 sm:px-3 sm:py-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-display text-xs font-bold text-stone-100 sm:text-sm">
                    {hud.regionName}
                  </span>
                  <span className="shrink-0 font-mono-num text-[10px] text-amber-300 sm:text-[11px]">
                    {hud.fpsHeadingLabel}
                  </span>
                </div>
                <div className="mt-0.5 truncate text-[10px] text-stone-300/90 sm:text-[11px]">
                  {hud.surfaceLabel} · {hud.weatherLabel}
                  {hud.inTunnel ? ' · Tunel' : ''}
                </div>
              </div>

              {activeMission && (
                <div className="hud-panel rounded-md px-2.5 py-1 text-[10px] sm:px-3 sm:py-1.5 sm:text-[11px]">
                  <div className="truncate font-semibold text-amber-300">{activeMission.title}</div>
                  <div className="mt-0.5 flex items-center justify-between gap-2 text-stone-200 font-mono-num">
                    {hud.targetDistanceM !== null ? (
                      <span className="truncate">
                        {hud.targetLabel}: {hud.targetDistanceM} m
                      </span>
                    ) : (
                      <span>
                        {hud.mission.targetsNeutralized}/{hud.mission.totalTargets} · {hud.mission.hostagesRescued}/{hud.mission.totalHostages}
                      </span>
                    )}
                    {activeMission.timeLimitSec > 0 && (
                      <span className="shrink-0 text-amber-200">
                        {Math.max(0, Math.ceil(activeMission.timeLimitSec - hud.mission.elapsedSec))}s
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* TOP-RIGHT CORNER: Compact Square Utility Controls (wraps cleanly on phones) */}
          <div className="pointer-events-auto fixed right-[max(0.5rem,env(safe-area-inset-right))] top-[max(0.5rem,env(safe-area-inset-top))] flex max-w-[54vw] flex-wrap justify-end gap-1 sm:right-4 sm:top-4 sm:max-w-none sm:flex-nowrap sm:gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="toggle-joystick-btn"
              data-touch-on={showTouchControls ? 'true' : 'false'}
              aria-label="Joystick idarəetməsini aç/bağla"
              title="Joystick"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleTouchControls();
              }}
              className={`hud-panel flex h-8 w-8 items-center justify-center rounded sm:h-9 sm:w-9 hover:border-amber-400/70 ${showTouchControls ? 'border-amber-400 text-amber-300' : 'text-stone-300'}`}
            >
              <Gamepad2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Kamera rejimi (V)"
              title="Kamera (V)"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleCamera();
              }}
              className="hud-panel flex h-8 items-center gap-1 rounded px-2 text-xs font-semibold text-stone-100 sm:h-9 sm:gap-1.5 sm:px-2.5 hover:border-amber-400/70"
            >
              <Eye className="h-4 w-4 text-amber-300" />
              <span className="hidden sm:inline">
                {hud.cameraMode === 'cockpit' ? 'FPS' : hud.cameraMode === 'uav' ? 'UAV' : 'TPS'}
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="UAV Dron (U)"
              title="UAV Dron (U)"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleUav();
              }}
              className={`hud-panel flex h-8 w-8 items-center justify-center rounded sm:h-9 sm:w-9 hover:border-amber-400/70 ${hud.cameraMode === 'uav' ? 'border-emerald-400 text-emerald-300' : 'text-stone-100'}`}
            >
              <Plane className="h-4 w-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Optika: Normal / Gecəgörmə / Termal (N)"
              title="Optika (N)"
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleOptics();
              }}
              className={`hud-panel flex h-8 w-8 items-center justify-center rounded sm:h-9 sm:w-9 hover:border-amber-400/70 ${hud.opticsMode !== 'normal' ? 'border-emerald-400 text-emerald-300' : 'text-stone-100'}`}
            >
              <Crosshair className="h-4 w-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Foto Rejim (F)"
              title="Foto Rejim (F)"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePhoto();
              }}
              className="hud-panel hidden h-8 w-8 items-center justify-center rounded text-stone-100 sm:flex sm:h-9 sm:w-9 hover:border-amber-400/70"
            >
              <Camera className="h-4 w-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Xəritə və Missiyalar (M)"
              title="Xəritə (M)"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenMap();
              }}
              className="hud-panel flex h-8 w-8 items-center justify-center rounded text-stone-100 sm:h-9 sm:w-9 hover:border-amber-400/70"
            >
              <MapIcon className="h-4 w-4 text-amber-300" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Qaraj (B)"
              title="Qaraj (B)"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenGarage();
              }}
              className="hud-panel flex h-8 w-8 items-center justify-center rounded text-stone-100 sm:h-9 sm:w-9 hover:border-amber-400/70"
            >
              <Wrench className="h-4 w-4 text-amber-300" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Səsi aç (O)' : 'Səsi bağla (O)'}
              title="Səs (O)"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="hud-panel hidden h-8 w-8 items-center justify-center rounded text-stone-100 sm:flex sm:h-9 sm:w-9 hover:border-amber-400/70"
            >
              {hud.muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Fasilə (Esc)"
              title="Fasilə (Esc)"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="hud-panel flex h-8 w-8 items-center justify-center rounded text-stone-100 sm:h-9 sm:w-9 hover:border-amber-400/70"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          {/* BOTTOM-LEFT CORNER (shifts above joystick when touch controls are ON) */}
          {!showTouchControls && (
            <div className="fixed bottom-4 left-4 hidden max-w-sm flex-col gap-2 sm:flex">
              {activeMission?.mode === 'tactical' && (
                <div className="pointer-events-auto hud-panel flex flex-wrap items-center gap-1.5 rounded-md p-2 text-[11px]">
                  <span className="mr-1 font-semibold text-amber-300">XTQ:</span>
                  {(['advance', 'flank', 'rescue'] as XtqOrder[]).map((ord, idx) => (
                    <button
                      key={ord}
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onXtqOrder(ord);
                      }}
                      className={`rounded px-2 py-1 font-medium transition ${hud.mission.xtqOrder === ord ? 'bg-amber-500 text-stone-950' : 'bg-stone-800 text-stone-200 hover:bg-stone-700'}`}
                    >
                      [{idx + 1}] {ord === 'advance' ? 'İrəli' : ord === 'flank' ? 'Perimetr' : 'Xilas'}
                    </button>
                  ))}
                </div>
              )}

              <div className="hud-panel flex items-center gap-2 rounded-md px-3 py-2 text-[11px] text-stone-200">
                <Radio className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <div className="truncate">
                  <span className="font-semibold text-amber-300">{hud.radioSender}: </span>
                  <span>{hud.radioMessage}</span>
                </div>
              </div>
            </div>
          )}

          {/* Compact XTQ & Radio bar above Joystick when Touch Controls are ON */}
          {showTouchControls && (
            <div className="fixed bottom-[10.8rem] left-[max(0.75rem,env(safe-area-inset-left))] flex max-w-[56vw] flex-col gap-1.5 sm:bottom-[12rem] sm:max-w-xs">
              {activeMission?.mode === 'tactical' && (
                <div className="pointer-events-auto hud-panel flex flex-wrap items-center gap-1 rounded-md p-1.5 text-[10px]">
                  {(['advance', 'flank', 'rescue'] as XtqOrder[]).map((ord) => (
                    <button
                      key={ord}
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onXtqOrder(ord);
                      }}
                      className={`rounded px-2 py-1 font-medium transition ${hud.mission.xtqOrder === ord ? 'bg-amber-500 text-stone-950' : 'bg-stone-800 text-stone-200'}`}
                    >
                      {ord === 'advance' ? 'İrəli' : ord === 'flank' ? 'Perimetr' : 'Xilas'}
                    </button>
                  ))}
                </div>
              )}
              <div className="hud-panel hidden items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10px] text-stone-200 sm:flex">
                <Radio className="h-3 w-3 shrink-0 text-amber-300" />
                <div className="truncate">
                  <span className="font-semibold text-amber-300">{hud.radioSender}: </span>
                  <span>{hud.radioMessage}</span>
                </div>
              </div>
            </div>
          )}

          {/* BOTTOM-RIGHT CORNER (or shifted cleanly above right-thumb pedals when touch controls are ON) */}
          <div
            className={`pointer-events-auto fixed flex flex-col items-end gap-1.5 sm:gap-2 ${
              showTouchControls
                ? hud.hasTurret
                  ? 'bottom-[11.2rem] right-[max(0.75rem,env(safe-area-inset-right))] sm:bottom-[12.8rem]'
                  : 'bottom-[9.2rem] right-[max(0.75rem,env(safe-area-inset-right))] sm:bottom-[10.8rem]'
                : 'bottom-4 right-4'
            }`}
          >
            {/* Tank / Turret Weapon Controls */}
            {hud.hasTurret && hud.cameraMode !== 'uav' && (
              <div className="flex items-center gap-1.5">
                <div className="hud-panel flex items-center gap-2 rounded px-2.5 py-1 font-mono-num text-[10px] text-stone-200 sm:text-[11px]">
                  <span className="font-bold text-amber-300">{hud.cannonCaliberMm}mm</span>
                  <span>Mərmi: {hud.ammoRemaining}</span>
                  <span className="text-rose-300">Məhv: {hud.kills}</span>
                </div>
                {!showTouchControls && (
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="hud-fire-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onFireCannon();
                    }}
                    disabled={!cannonReady}
                    className={`relative overflow-hidden rounded border px-4 py-1.5 font-display text-xs font-bold tracking-wider uppercase shadow-lg transition active:scale-95 ${
                      cannonReady
                        ? 'border-amber-300 bg-rose-600 text-white hover:bg-rose-500'
                        : 'border-stone-600 bg-stone-800/90 text-stone-400'
                    }`}
                  >
                    <span className="relative z-10 flex items-center gap-1.5">
                      <Flame className="h-3.5 w-3.5" />
                      {cannonReady ? 'ATƏŞ (C)' : `${Math.round(reloadPct)}%`}
                    </span>
                    {!cannonReady && (
                      <div
                        className="absolute inset-y-0 left-0 bg-amber-500/30 transition-all duration-100"
                        style={{ width: `${reloadPct}%` }}
                      />
                    )}
                  </button>
                )}
              </div>
            )}

            {/* Compact Off-Road Drivetrain Controls */}
            <div className="flex max-w-[168px] flex-wrap justify-end gap-1 text-[10px] sm:max-w-none sm:gap-1.5 sm:text-[11px]">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleDiffLock();
                }}
                className={`hud-panel rounded px-1.5 py-1 font-medium transition sm:px-2 ${hud.diffLock ? 'border-emerald-400 text-emerald-300' : 'text-stone-300'}`}
              >
                Diff<span className="hidden sm:inline"> (L)</span>
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleLowRange();
                }}
                className={`hud-panel rounded px-1.5 py-1 font-medium transition sm:px-2 ${hud.lowRange ? 'border-amber-400 text-amber-300' : 'text-stone-300'}`}
              >
                Low<span className="hidden sm:inline"> (K)</span>
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCycleTirePressure();
                }}
                className="hud-panel rounded px-1.5 py-1 font-medium text-stone-200 hover:border-amber-400/60 sm:px-2"
              >
                <span className="hidden sm:inline">Təkər: </span>
                {PRESSURE_LABELS[hud.tirePressure]}
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleWinch();
                }}
                className={`hud-panel rounded px-1.5 py-1 font-medium transition sm:px-2 ${hud.winchActive ? 'border-amber-400 text-amber-300' : hud.winchAvailable ? 'text-stone-200' : 'text-stone-500'}`}
              >
                Vinç<span className="hidden sm:inline"> (J)</span>
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleHeadlights();
                }}
                aria-label="İşıqlar (H)"
                className={`hud-panel rounded px-1.5 py-1 font-medium transition sm:px-2 ${hud.headlightsOn ? 'text-amber-300' : 'text-stone-400'}`}
              >
                <Lightbulb className="h-3.5 w-3.5" />
              </button>
              {hud.hasSiren && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleSiren();
                  }}
                  className={`hud-panel rounded px-1.5 py-1 font-medium transition sm:px-2 ${hud.sirenOn ? 'border-blue-400 text-blue-300' : 'text-stone-300'}`}
                >
                  Siren
                </button>
              )}
            </div>

            {/* Primary Gauge Cluster */}
            <div className="hud-panel min-w-[146px] rounded-md px-2.5 py-2 sm:min-w-[235px] sm:px-4 sm:py-3">
              <div className="flex items-end justify-between gap-2.5 sm:gap-4">
                <div>
                  <div className="font-mono-num text-2xl font-bold leading-none text-stone-100 sm:text-4xl" data-testid="hud-speed">
                    {hud.speedKmh}
                  </div>
                  <div className="mt-1 text-[9px] tracking-wider text-stone-400 uppercase sm:text-[10px]">
                    KM/S · {hud.vehicleName.split(' ')[0]}
                  </div>
                </div>
                <div className="text-right">
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleManual();
                    }}
                    className="font-display text-xl font-bold leading-none text-amber-400 sm:text-2xl"
                    title="Manual / Avtomatik sürət qutusu (T)"
                  >
                    {hud.gear === -1 ? 'R' : hud.gear === 0 ? 'N' : `${hud.manualMode ? 'M' : 'D'}${hud.gear}`}
                  </button>
                  <div className="mt-1 font-mono-num text-[9px] text-stone-300 sm:text-[10px]">
                    {hud.rpm} RPM
                  </div>
                </div>
              </div>

              {/* RPM bar */}
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-sm bg-stone-800 sm:mt-2.5">
                <div
                  className={`h-full transition-all duration-100 ${rpmPct > 84 ? 'bg-rose-500' : 'bg-amber-400'}`}
                  style={{ width: `${rpmPct}%` }}
                />
              </div>

              {/* Health & Fuel compact micro bars */}
              <div className="mt-2 flex items-center justify-between gap-3 text-[10px] text-stone-300 font-mono-num">
                <div className="flex flex-1 items-center gap-1.5">
                  <span>Z</span>
                  <div className="h-1 flex-1 overflow-hidden rounded-sm bg-stone-800">
                    <div
                      className={`h-full ${hpPct < 35 ? 'bg-rose-500' : 'bg-emerald-400'}`}
                      style={{ width: `${hpPct}%` }}
                    />
                  </div>
                </div>
                <div className="flex flex-1 items-center gap-1.5">
                  <span>Y</span>
                  <div className="h-1 flex-1 overflow-hidden rounded-sm bg-stone-800">
                    <div
                      className={`h-full ${fuelPct < 20 ? 'bg-amber-500' : 'bg-sky-400'}`}
                      style={{ width: `${fuelPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
