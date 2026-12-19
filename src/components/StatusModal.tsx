import { HudSnapshot } from '../game/types';

interface StatusModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onOpenGarage: () => void;
  onOpenMap: () => void;
  onTitle: () => void;
}

export function StatusModal({
  hud,
  onResume,
  onRestart,
  onOpenGarage,
  onOpenMap,
  onTitle,
}: StatusModalProps) {
  const isPause = hud.gameState === 'paused';
  const isVictory = hud.gameState === 'gameover' && hud.mission.completed;
  const isFail = hud.gameState === 'gameover' && !hud.mission.completed;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-label={isPause ? 'Fasilə' : isVictory ? 'Tapşırıq Tamamlandı' : 'Missiya Bitdi'}
    >
      <div className="hud-panel flex w-full max-w-md flex-col gap-5 rounded-lg p-6 text-center">
        <div>
          <div className="text-xs font-medium tracking-wider text-amber-300 uppercase">
            {isPause ? 'Oyun Dayandırılıb' : isVictory ? 'Qələbə' : 'Uğursuzluq'}
          </div>
          <h2 className="mt-1 font-display text-2xl font-bold text-stone-100">
            {isPause
              ? 'Fasilə'
              : isVictory
                ? hud.mission.active?.title ?? 'Tapşırıq Tamamlandı'
                : 'Əməliyyat Dayandırıldı'}
          </h2>
          {isFail && hud.mission.failReason && (
            <p className="mt-1 text-xs text-rose-300">{hud.mission.failReason}</p>
          )}
        </div>

        {/* Tabular Stats */}
        <div className="grid grid-cols-3 gap-2 border-y border-stone-700/60 py-4 text-xs">
          <div>
            <div className="text-stone-400">Xal</div>
            <div className="font-mono-num text-lg font-bold text-amber-300">
              {isVictory ? hud.mission.score : hud.score}
            </div>
          </div>
          <div>
            <div className="text-stone-400">Bölgə</div>
            <div className="font-mono-num text-lg font-bold text-stone-100">
              {hud.discoveredRegions.length}/23
            </div>
          </div>
          <div>
            <div className="text-stone-400">Vaxt</div>
            <div className="font-mono-num text-lg font-bold text-stone-100">
              {Math.round(hud.mission.elapsedSec)}s
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          {isPause ? (
            <button
              type="button"
              onClick={onResume}
              className="w-full rounded-md bg-amber-500 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-400"
            >
              Davam Et
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="w-full rounded-md bg-amber-500 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-400"
            >
              Yenidən Başla
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenGarage}
              className="rounded-md bg-stone-800 py-2 text-xs font-semibold text-stone-100 hover:bg-stone-700"
            >
              Qaraj
            </button>
            <button
              type="button"
              onClick={onOpenMap}
              className="rounded-md bg-stone-800 py-2 text-xs font-semibold text-stone-100 hover:bg-stone-700"
            >
              Xəritə
            </button>
          </div>
          <button
            type="button"
            onClick={onTitle}
            className="mt-1 w-full rounded-md border border-stone-700 py-2 text-xs font-medium text-stone-300 hover:bg-stone-800"
          >
            Başlanğıc Ekranı
          </button>
        </div>
      </div>
    </div>
  );
}
