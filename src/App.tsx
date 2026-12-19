import { useEffect, useRef, useState } from 'react';
import { GarageModal } from './components/GarageModal';
import { HudOverlay } from './components/HudOverlay';
import { MapModal } from './components/MapModal';
import { StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { AzerbaijanGameEngine } from './game/engine';
import { HudSnapshot, MissionDefinition, SavedProgress, VehicleTuning } from './game/types';
import { getDefaultTuning, getVehicleById } from './game/vehicles';

const STORAGE_KEY = 'az4x4_progress_v1';

function loadProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedProgress>;
      return {
        selectedVehicleId: parsed.selectedVehicleId ?? 'lc300',
        tunings: parsed.tunings ?? {},
        completedMissionIds: parsed.completedMissionIds ?? [],
        bestRallyTimes: parsed.bestRallyTimes ?? {},
        discoveredRegions: parsed.discoveredRegions ?? ['agdam'],
        bestScore: parsed.bestScore ?? 0,
        totalScore: parsed.totalScore ?? 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    selectedVehicleId: 'lc300',
    tunings: {},
    completedMissionIds: [],
    bestRallyTimes: {},
    discoveredRegions: ['agdam'],
    bestScore: 0,
    totalScore: 0,
  };
}

function saveProgress(p: SavedProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AzerbaijanGameEngine | null>(null);
  const [progress, setProgress] = useState<SavedProgress>(() => loadProgress());
  const progressRef = useRef(progress);
  progressRef.current = progress;

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const manualTouchOverrideRef = useRef<boolean | null>(null);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const touch = navigator.maxTouchPoints > 0;
    const narrow = window.innerWidth < 1024;
    return coarse || touch || narrow;
  });

  useEffect(() => {
    const syncTouch = () => {
      if (manualTouchOverrideRef.current !== null) return;
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      const touch = navigator.maxTouchPoints > 0;
      setShowTouchControls(coarse || touch || window.innerWidth < 1024);
    };
    window.addEventListener('resize', syncTouch);
    return () => window.removeEventListener('resize', syncTouch);
  }, []);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const initial = progressRef.current;
    const engine = new AzerbaijanGameEngine(
      el,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onMissionComplete: (mission: MissionDefinition, score: number, elapsedSec: number) => {
          setProgress((prev) => {
            const completedMissionIds = prev.completedMissionIds.includes(mission.id)
              ? prev.completedMissionIds
              : [...prev.completedMissionIds, mission.id];
            const bestRallyTimes = { ...prev.bestRallyTimes };
            if (mission.mode === 'rally') {
              const cur = bestRallyTimes[mission.id];
              if (!cur || elapsedSec < cur) bestRallyTimes[mission.id] = Math.round(elapsedSec);
            }
            const next: SavedProgress = {
              ...prev,
              completedMissionIds,
              bestRallyTimes,
              totalScore: prev.totalScore + score,
              bestScore: Math.max(prev.bestScore, prev.totalScore + score),
            };
            saveProgress(next);
            return next;
          });
        },
        onRegionDiscover: (regionId: string) => {
          setProgress((prev) => {
            if (prev.discoveredRegions.includes(regionId)) return prev;
            const next: SavedProgress = {
              ...prev,
              discoveredRegions: [...prev.discoveredRegions, regionId],
            };
            saveProgress(next);
            return next;
          });
        },
      },
      initial.selectedVehicleId,
      initial.tunings,
      initial.discoveredRegions,
      initial.bestScore,
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectVehicle = (id: string, tuning: VehicleTuning) => {
    setProgress((prev) => {
      const next: SavedProgress = {
        ...prev,
        selectedVehicleId: id,
        tunings: { ...prev.tunings, [id]: tuning },
      };
      saveProgress(next);
      return next;
    });
    engineRef.current?.selectVehicle(id, tuning);
  };

  const handleUpdateTuning = (id: string, tuning: VehicleTuning) => {
    setProgress((prev) => {
      const next: SavedProgress = {
        ...prev,
        tunings: { ...prev.tunings, [id]: tuning },
      };
      saveProgress(next);
      return next;
    });
    engineRef.current?.updateTuning(id, tuning);
  };

  const selectedSpec = getVehicleById(progress.selectedVehicleId);
  const effectiveFilter =
    hud?.cameraMode === 'photo'
      ? hud.photoFilter === 'cinematic'
        ? 'contrast(1.18) saturate(1.22)'
        : hud.photoFilter === 'vintage'
          ? 'sepia(0.45) contrast(1.05)'
          : hud.photoFilter === 'bw'
            ? 'grayscale(1) contrast(1.15)'
            : undefined
      : undefined;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-stone-950">
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={mountRef}
        data-testid="game-canvas"
        className="h-full w-full"
        style={{
          touchAction: 'none',
          ...(effectiveFilter ? { filter: effectiveFilter } : {}),
        }}
      />

      {/* Title Screen */}
      {hud?.gameState === 'title' && hud.overlay === 'none' && (
        <TitleScreen
          vehicleName={selectedSpec.name}
          onStart={() => engineRef.current?.startGame()}
          onOpenGarage={() => engineRef.current?.openOverlay('garage')}
          onOpenMap={() => engineRef.current?.openOverlay('map')}
        />
      )}

      {/* Playing HUD */}
      {hud && hud.gameState === 'playing' && (
        <>
          <HudOverlay
            hud={hud}
            onToggleCamera={() => engineRef.current?.toggleCameraMode()}
            onOpenMap={() => engineRef.current?.openOverlay('map')}
            onOpenGarage={() => engineRef.current?.openOverlay('garage')}
            onToggleUav={() =>
              engineRef.current?.setCameraMode(hud.cameraMode === 'uav' ? 'tps' : 'uav')
            }
            onCycleOptics={() => engineRef.current?.cycleOptics()}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onTogglePause={() => engineRef.current?.setPaused(true)}
            onToggleDiffLock={() => engineRef.current?.toggleDiffLock()}
            onToggleLowRange={() => engineRef.current?.toggleLowRange()}
            onToggleManual={() => engineRef.current?.toggleManualMode()}
            onCycleTirePressure={() => engineRef.current?.cycleTirePressure()}
            onToggleWinch={() => engineRef.current?.toggleWinch()}
            onToggleHeadlights={() => engineRef.current?.toggleHeadlights()}
            onToggleSiren={() => engineRef.current?.toggleSiren()}
            onTogglePhoto={() =>
              engineRef.current?.setCameraMode(hud.cameraMode === 'photo' ? 'tps' : 'photo')
            }
            onCyclePhotoFilter={() => engineRef.current?.cyclePhotoFilter()}
            onXtqOrder={(o) => engineRef.current?.setXtqOrder(o)}
            onFireCannon={() => engineRef.current?.fireCannon()}
            showTouchControls={showTouchControls}
            onToggleTouchControls={() =>
              setShowTouchControls((v) => {
                manualTouchOverrideRef.current = !v;
                return !v;
              })
            }
          />
          {showTouchControls && hud.overlay === 'none' && (
            <TouchControls
              cameraMode={hud.cameraMode}
              manualMode={hud.manualMode}
              hasTurret={hud.hasTurret}
              cannonReady={hud.hasTurret && hud.cannonCooldownSec <= 0 && hud.ammoRemaining > 0}
              reloadPct={
                hud.cannonMaxCooldownSec > 0
                  ? Math.min(100, Math.max(0, (1 - hud.cannonCooldownSec / hud.cannonMaxCooldownSec) * 100))
                  : 100
              }
              ammoRemaining={hud.ammoRemaining}
              cannonCaliberMm={hud.cannonCaliberMm}
              onDriveInput={(steer, throttle, brake, handbrake) =>
                engineRef.current?.setVirtualDriveInput(steer, throttle, brake, handbrake)
              }
              onUavInput={(dx, dz) => engineRef.current?.setVirtualUavInput(dx, dz)}
              onShiftUp={() => engineRef.current?.shiftGearUp()}
              onShiftDown={() => engineRef.current?.shiftGearDown()}
              onHorn={() => engineRef.current?.honkHorn()}
              onFireCannon={() => engineRef.current?.fireCannon()}
            />
          )}
        </>
      )}

      {/* Pause / Victory / Defeat Modal */}
      {hud && (hud.gameState === 'paused' || hud.gameState === 'gameover') && hud.overlay === 'none' && (
        <StatusModal
          hud={hud}
          onResume={() => engineRef.current?.setPaused(false)}
          onRestart={() => engineRef.current?.restartCurrentMission()}
          onOpenGarage={() => engineRef.current?.openOverlay('garage')}
          onOpenMap={() => engineRef.current?.openOverlay('map')}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* Garage & Tuning Modal */}
      {hud?.overlay === 'garage' && (
        <GarageModal
          selectedVehicleId={progress.selectedVehicleId}
          tunings={{
            ...progress.tunings,
            [selectedSpec.id]: progress.tunings[selectedSpec.id] ?? getDefaultTuning(selectedSpec),
          }}
          onSelectVehicle={handleSelectVehicle}
          onUpdateTuning={handleUpdateTuning}
          onRepair={() => engineRef.current?.repairVehicle()}
          onStartTankMission={(tankId) => engineRef.current?.startTankMission(tankId)}
          onClose={() => {
            if (hud.gameState === 'title') {
              engineRef.current?.returnToTitle();
            } else {
              engineRef.current?.openOverlay('none');
            }
          }}
        />
      )}

      {/* Map & Missions Modal */}
      {hud?.overlay === 'map' && (
        <MapModal
          currentRegionId={hud.regionId}
          discoveredRegions={progress.discoveredRegions}
          completedMissionIds={progress.completedMissionIds}
          weather={hud.weather}
          timePreset={hud.timePreset}
          onFastTravel={(rid) => engineRef.current?.fastTravelToRegion(rid)}
          onStartMission={(m) => engineRef.current?.startMission(m)}
          onSetWeather={(w) => engineRef.current?.setWeather(w)}
          onSetTimePreset={(t) => engineRef.current?.setTimePreset(t)}
          onClose={() => {
            if (hud.gameState === 'title') {
              engineRef.current?.returnToTitle();
            } else {
              engineRef.current?.openOverlay('none');
            }
          }}
        />
      )}
    </div>
  );
}
