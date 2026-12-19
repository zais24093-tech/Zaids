import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Flame, Volume2 } from 'lucide-react';

interface TouchControlsProps {
  cameraMode: string;
  manualMode: boolean;
  hasTurret?: boolean;
  cannonReady?: boolean;
  reloadPct?: number;
  ammoRemaining?: number;
  cannonCaliberMm?: number;
  onDriveInput: (steer: number, throttle: number, brake: number, handbrake: boolean) => void;
  onUavInput: (dx: number, dz: number) => void;
  onShiftUp: () => void;
  onShiftDown: () => void;
  onHorn: () => void;
  onFireCannon?: () => void;
}

const MAX_RADIUS = 46;
const DEADZONE = 0.08;

export function TouchControls({
  cameraMode,
  manualMode,
  hasTurret = false,
  cannonReady = false,
  reloadPct = 100,
  ammoRemaining = 0,
  cannonCaliberMm = 125,
  onDriveInput,
  onUavInput,
  onShiftUp,
  onShiftDown,
  onHorn,
  onFireCannon,
}: TouchControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);

  const joyVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const gasRef = useRef(false);
  const brakeRef = useRef(false);
  const handbrakeRef = useRef(false);

  const [gasPressed, setGasPressed] = useState(false);
  const [brakePressed, setBrakePressed] = useState(false);
  const [hbPressed, setHbPressed] = useState(false);

  const emitCombined = () => {
    const { x, y } = joyVecRef.current;
    if (cameraMode === 'uav') {
      onUavInput(x, y);
      onDriveInput(0, 0, 0, false);
      return;
    }
    onUavInput(0, 0);
    // Joystick X steers smoothly; Joystick Y also supports push-forward gas / pull-back brake
    const joyThrottle = y < -0.18 ? Math.min(1, (-y - 0.18) / 0.82) : 0;
    const joyBrake = y > 0.22 ? Math.min(1, (y - 0.22) / 0.78) : 0;
    const throttle = gasRef.current ? 1 : joyThrottle;
    const brake = brakeRef.current ? 1 : joyBrake;
    onDriveInput(x, throttle, brake, handbrakeRef.current);
  };

  const resetAll = () => {
    activePointerId.current = null;
    joyVecRef.current = { x: 0, y: 0 };
    gasRef.current = false;
    brakeRef.current = false;
    handbrakeRef.current = false;
    setKnobOffset({ x: 0, y: 0 });
    setJoyActive(false);
    setGasPressed(false);
    setBrakePressed(false);
    setHbPressed(false);
    onDriveInput(0, 0, 0, false);
    onUavInput(0, 0);
  };

  useEffect(() => {
    window.addEventListener('blur', resetAll);
    return () => {
      window.removeEventListener('blur', resetAll);
      onDriveInput(0, 0, 0, false);
      onUavInput(0, 0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    emitCombined();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraMode]);

  const updateJoystickFromEvent = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS) {
      const scale = MAX_RADIUS / dist;
      dx *= scale;
      dy *= scale;
    }
    setKnobOffset({ x: dx, y: dy });

    let nx = dx / MAX_RADIUS;
    let ny = dy / MAX_RADIUS;
    if (Math.abs(nx) < DEADZONE) nx = 0;
    if (Math.abs(ny) < DEADZONE) ny = 0;
    joyVecRef.current = { x: nx, y: ny };
    emitCombined();
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (activePointerId.current !== null) return;
    activePointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setJoyActive(true);
    updateJoystickFromEvent(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    updateJoystickFromEvent(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    activePointerId.current = null;
    joyVecRef.current = { x: 0, y: 0 };
    setKnobOffset({ x: 0, y: 0 });
    setJoyActive(false);
    emitCombined();
  };

  const bindPedal = (
    ref: React.MutableRefObject<boolean>,
    setPressed: (v: boolean) => void,
  ) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      ref.current = true;
      setPressed(true);
      emitCombined();
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      ref.current = false;
      setPressed(false);
      emitCombined();
    },
    onPointerCancel: () => {
      ref.current = false;
      setPressed(false);
      emitCombined();
    },
    onPointerLeave: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.buttons === 0 && ref.current) {
        ref.current = false;
        setPressed(false);
        emitCombined();
      }
    },
  });

  if (cameraMode === 'photo') return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* LEFT THUMB: Virtual Analog Steering / UAV Joystick */}
      <div
        className="pointer-events-auto fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-[max(0.9rem,env(safe-area-inset-left))] flex flex-col items-center gap-1.5"
        style={{ touchAction: 'none' }}
      >
        <div
          ref={padRef}
          data-testid="virtual-joystick"
          role="application"
          aria-label={cameraMode === 'uav' ? 'UAV Dron Joystick' : 'Sükan Joystick'}
          onPointerDown={handleJoyDown}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyUp}
          onPointerCancel={handleJoyUp}
          className={`relative flex h-32 w-32 items-center justify-center rounded-full border-2 transition-colors sm:h-36 sm:w-36 ${
            joyActive
              ? 'border-amber-400/90 bg-stone-950/75'
              : 'border-stone-200/30 bg-stone-950/55'
          }`}
          style={{
            touchAction: 'none',
            boxShadow: 'inset 0 0 24px rgba(0,0,0,0.65), 0 8px 24px rgba(0,0,0,0.45)',
          }}
        >
          {/* Outer guide rings & crosshairs */}
          <div className="pointer-events-none absolute inset-3 rounded-full border border-stone-200/15" />
          <div className="pointer-events-none absolute h-[1px] w-[72%] bg-stone-200/15" />
          <div className="pointer-events-none absolute h-[72%] w-[1px] bg-stone-200/15" />

          {/* Directional subtle chevrons */}
          <span className="pointer-events-none absolute top-1.5 text-[9px] font-bold tracking-wider text-stone-300/60">
            {cameraMode === 'uav' ? 'İRƏLİ' : 'QAZ'}
          </span>
          <span className="pointer-events-none absolute bottom-1.5 text-[9px] font-bold tracking-wider text-stone-300/60">
            {cameraMode === 'uav' ? 'GERİ' : 'ƏYLƏC'}
          </span>
          <span className="pointer-events-none absolute left-2 text-[10px] font-bold text-stone-300/60">
            ‹
          </span>
          <span className="pointer-events-none absolute right-2 text-[10px] font-bold text-stone-300/60">
            ›
          </span>

          {/* Movable tactile thumb nub */}
          <div
            data-testid="virtual-joystick-knob"
            className={`pointer-events-none flex h-12 w-12 items-center justify-center rounded-full border-2 shadow-lg sm:h-14 sm:w-14 ${
              joyActive
                ? 'border-amber-200 bg-amber-500 text-stone-950'
                : 'border-amber-400/75 bg-stone-800/90 text-amber-300'
            }`}
            style={{
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
              transition: joyActive ? 'none' : 'transform 110ms ease-out',
            }}
          >
            <div
              className={`h-4 w-4 rounded-full ${
                joyActive ? 'bg-stone-950/40' : 'bg-amber-400/80'
              }`}
            />
          </div>
        </div>
        <div className="text-[10px] font-semibold tracking-wider text-stone-200/80 uppercase hud-text-shadow">
          {cameraMode === 'uav' ? 'Dron' : 'Joystick'}
        </div>
      </div>

      {/* RIGHT THUMB: Gas, Brake/Reverse, Handbrake & Optional Manual Shift / Horn */}
      {cameraMode !== 'uav' && (
        <div
          className="pointer-events-auto fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(0.9rem,env(safe-area-inset-right))] flex items-end gap-2"
          style={{ touchAction: 'none' }}
        >
          {/* Secondary stacked utility buttons (Handbrake, Horn, Manual +/-) */}
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-1.5">
              {hasTurret && onFireCannon && (
                <button
                  type="button"
                  data-testid="touch-fire"
                  aria-label="Tank top atəşi"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onFireCannon();
                  }}
                  className={`relative flex h-12 items-center gap-1.5 overflow-hidden rounded-full border-2 px-3.5 font-display text-xs font-bold tracking-wider uppercase shadow-lg active:scale-95 sm:h-14 sm:px-4 ${
                    cannonReady
                      ? 'border-amber-200 bg-rose-600/95 text-white'
                      : 'border-stone-500/70 bg-stone-900/85 text-stone-300'
                  }`}
                  style={{ touchAction: 'none' }}
                >
                  {!cannonReady && (
                    <div
                      className="pointer-events-none absolute inset-y-0 left-0 bg-amber-500/35"
                      style={{ width: `${Math.max(0, Math.min(100, reloadPct))}%` }}
                    />
                  )}
                  <Flame className="relative z-10 h-4 w-4 text-amber-200" />
                  <span className="relative z-10 leading-none">
                    {cannonReady ? 'ATƏŞ' : `${Math.round(reloadPct)}%`}
                  </span>
                  <span className="relative z-10 font-mono-num text-[9px] opacity-85">
                    {cannonCaliberMm}·{ammoRemaining}
                  </span>
                </button>
              )}
              <button
                type="button"
                aria-label="Siqnal"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onHorn();
                }}
                className="hud-panel flex h-10 w-10 items-center justify-center rounded-full text-amber-300 active:scale-95 active:bg-stone-700"
                style={{ touchAction: 'none' }}
              >
                <Volume2 className="h-4 w-4" />
              </button>
              {manualMode && (
                <>
                  <button
                    type="button"
                    aria-label="Sürəti artır"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onShiftUp();
                    }}
                    className="hud-panel flex h-10 w-10 items-center justify-center rounded-full text-emerald-300 active:scale-95 active:bg-stone-700"
                    style={{ touchAction: 'none' }}
                  >
                    <ChevronUp className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Sürəti azalt"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onShiftDown();
                    }}
                    className="hud-panel flex h-10 w-10 items-center justify-center rounded-full text-amber-300 active:scale-95 active:bg-stone-700"
                    style={{ touchAction: 'none' }}
                  >
                    <ChevronDown className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            <div className="flex items-end gap-2">
              {/* Handbrake (P) */}
              <button
                type="button"
                data-testid="touch-handbrake"
                aria-label="Əl əyləci"
                {...bindPedal(handbrakeRef, setHbPressed)}
                className={`flex h-12 w-12 items-center justify-center rounded-full border-2 font-display text-sm font-bold shadow-lg active:scale-95 ${
                  hbPressed
                    ? 'border-amber-200 bg-amber-500 text-stone-950'
                    : 'border-amber-400/55 bg-stone-950/75 text-amber-300'
                }`}
                style={{ touchAction: 'none' }}
              >
                P
              </button>

              {/* Brake / Reverse Pedal */}
              <button
                type="button"
                data-testid="touch-brake"
                aria-label="Əyləc və Geri"
                {...bindPedal(brakeRef, setBrakePressed)}
                className={`flex h-[4.5rem] w-14 flex-col items-center justify-center rounded-lg border-2 font-display text-[11px] font-bold tracking-wider uppercase shadow-lg active:scale-95 sm:h-20 sm:w-16 ${
                  brakePressed
                    ? 'border-rose-200 bg-rose-600 text-white'
                    : 'border-rose-400/55 bg-stone-950/75 text-rose-300'
                }`}
                style={{ touchAction: 'none' }}
              >
                <span className="text-base leading-none">R</span>
                <span className="mt-1 text-[9px]">Əyləc</span>
              </button>

              {/* Gas Pedal */}
              <button
                type="button"
                data-testid="touch-gas"
                aria-label="Qaz pedalı"
                {...bindPedal(gasRef, setGasPressed)}
                className={`flex h-24 w-16 flex-col items-center justify-center rounded-lg border-2 font-display text-xs font-bold tracking-wider uppercase shadow-lg active:scale-95 sm:h-28 sm:w-[4.5rem] ${
                  gasPressed
                    ? 'border-emerald-200 bg-emerald-500 text-stone-950'
                    : 'border-emerald-400/65 bg-stone-950/75 text-emerald-300'
                }`}
                style={{ touchAction: 'none' }}
              >
                <span className="text-xl leading-none">▲</span>
                <span className="mt-1.5 text-[10px]">Qaz</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
