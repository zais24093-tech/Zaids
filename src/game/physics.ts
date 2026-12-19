import {
  MissionDefinition,
  MissionRuntime,
  PhysicsVehicleState,
  SurfaceType,
  TirePressureMode,
  VehicleSpec,
  VehicleTuning,
  WeatherMode,
  XtqOrder,
} from './types';
import {
  CASPIAN_COAST_X,
  findNearestWinchAnchor,
  getSurfaceType,
  groundHeightAt,
  isPointInTunnel,
  WORLD_HALF_H,
  WORLD_HALF_W,
} from './worldData';

export interface VehicleInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (left)..1 (right)
  handbrake: boolean;
  shiftUp?: boolean;
  shiftDown?: boolean;
}

// Tire grip multiplier matrix [surface][tireType]
export const SURFACE_BASE_GRIP: Record<SurfaceType, number> = {
  asphalt: 1.0,
  gravel: 0.78,
  mud: 0.48,
  snow: 0.50,
  sand: 0.58,
  water: 0.35,
};

export function computeEffectiveGrip(
  surface: SurfaceType,
  tireType: VehicleTuning['tireType'],
  tirePressure: TirePressureMode,
  diffLock: boolean,
  offroadRating: number,
  weather: WeatherMode,
  puncturedCount: number,
): number {
  let grip = SURFACE_BASE_GRIP[surface];

  // Wet asphalt shader effect during rain
  if (surface === 'asphalt' && weather === 'rain') {
    grip *= 0.80;
  }

  // Tire type synergy
  if (surface === 'asphalt') {
    grip *= tireType === 'asphalt' ? 1.12 : tireType === 'allterrain' ? 0.98 : 0.86;
  } else if (surface === 'mud') {
    grip *= tireType === 'mud' ? 1.48 : tireType === 'allterrain' ? 1.14 : tireType === 'snow' ? 1.05 : 0.65;
  } else if (surface === 'snow') {
    grip *= tireType === 'snow' ? 1.52 : tireType === 'mud' ? 1.16 : tireType === 'allterrain' ? 1.02 : 0.55;
  } else if (surface === 'sand') {
    grip *= tireType === 'allterrain' ? 1.18 : tireType === 'mud' ? 1.24 : 0.84;
  } else if (surface === 'gravel') {
    grip *= tireType === 'allterrain' ? 1.16 : tireType === 'mud' ? 1.10 : 0.92;
  }

  // Tire pressure tuning synergy
  if (tirePressure === 'mud' && surface === 'mud') grip *= 1.26;
  else if (tirePressure === 'sand' && surface === 'sand') grip *= 1.28;
  else if (tirePressure === 'snow' && surface === 'snow') grip *= 1.24;
  else if (tirePressure !== 'normal' && surface === 'asphalt') grip *= 0.85;

  // Vehicle off-road DNA
  if (surface !== 'asphalt') {
    grip *= 0.65 + offroadRating * 0.52;
  }

  // Diff lock helps on mud, snow, sand, gravel
  if (diffLock && surface !== 'asphalt') {
    grip *= 1.18;
  }

  // Punctured tire penalty
  grip *= Math.max(0.45, 1 - puncturedCount * 0.14);

  return Math.max(0.28, Math.min(1.25, grip));
}

export function createInitialVehicleState(
  spec: VehicleSpec,
  x: number,
  z: number,
  heading: number,
): PhysicsVehicleState {
  const y = groundHeightAt(x, z);
  return {
    x,
    y,
    z,
    vx: 0,
    vz: 0,
    speedMs: 0,
    speedKmh: 0,
    heading,
    angularVelocity: 0,
    steerAngle: 0,
    rpm: 850,
    gear: 1,
    manualMode: false,
    diffLock: spec.vehicleClass === 'military',
    lowRange: false,
    tirePressure: 'normal',
    handbrake: false,
    winchActive: false,
    winchAnchorX: 0,
    winchAnchorZ: 0,
    winchDist: 0,
    hp: spec.armorHp,
    maxHp: spec.armorHp,
    tireHealth: [100, 100, 100, 100],
    fuel: spec.fuelCapacity,
    maxFuel: spec.fuelCapacity,
    suspensionCompression: 0,
    bodyPitch: 0,
    bodyRoll: 0,
    wheelSpin: 0,
    inTunnel: isPointInTunnel(x, z),
    surface: getSurfaceType(x, z, 'clear'),
    stuckFactor: 0,
    headlightsOn: true,
    sirenOn: false,
    hornActive: false,
  };
}

export function createMissionRuntime(mission: MissionDefinition | null): MissionRuntime {
  const targets = mission?.tacticalTargets ?? [];
  const totalTargets = targets.filter((t) => t.kind !== 'hostage').length;
  const totalHostages = targets.filter((t) => t.kind === 'hostage').length;
  return {
    active: mission,
    checkpointIndex: 0,
    elapsedSec: 0,
    cargoIntegrity: 100,
    targetsDetected: 0,
    targetsNeutralized: 0,
    hostagesRescued: 0,
    totalTargets,
    totalHostages,
    xtqOrder: 'hold',
    xtqProgress: 0,
    allyCount: mission?.mode === 'coop' ? 2 : 0,
    completed: false,
    failed: false,
    failReason: '',
    score: 0,
  };
}

export function countPuncturedTires(state: PhysicsVehicleState): number {
  let count = 0;
  for (let i = 0; i < 4; i++) {
    if (state.tireHealth[i] <= 15) count++;
  }
  return count;
}

export function stepVehiclePhysics(
  state: PhysicsVehicleState,
  spec: VehicleSpec,
  tuning: VehicleTuning,
  input: VehicleInput,
  weather: WeatherMode,
  rawDt: number,
): { impactIntensity: number } {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  let impactIntensity = 0;

  if (state.hp <= 0) {
    state.vx *= Math.pow(0.08, dt);
    state.vz *= Math.pow(0.08, dt);
    state.speedMs = Math.hypot(state.vx, state.vz);
    state.speedKmh = state.speedMs * 3.6;
    return { impactIntensity: 0 };
  }

  // Determine terrain & surface
  const prevY = state.y;
  const groundY = groundHeightAt(state.x, state.z);
  state.surface = getSurfaceType(state.x, state.z, weather);
  state.inTunnel = isPointInTunnel(state.x, state.z);

  const punctured = countPuncturedTires(state);
  const grip = computeEffectiveGrip(
    state.surface,
    tuning.tireType,
    state.tirePressure,
    state.diffLock,
    spec.offroadRating,
    weather,
    punctured,
  );

  // Tuning multipliers
  const engineMult = 1 + tuning.engineLevel * 0.14 + tuning.turboLevel * 0.12;
  const brakeMult = 1 + tuning.brakeLevel * 0.15;
  const suspMult = 1 + tuning.suspensionLevel * 0.12;
  const maxSpeedMs = (spec.maxSpeedKmh / 3.6) * (1 + tuning.engineLevel * 0.06 + tuning.turboLevel * 0.05) * (state.lowRange ? 0.52 : 1.0);

  // Forward & right vectors (heading 0 faces -Z)
  const sinH = Math.sin(state.heading);
  const cosH = Math.cos(state.heading);
  const fwdX = -sinH;
  const fwdZ = -cosH;
  const rightX = cosH;
  const rightZ = -sinH;

  let forwardSpeed = state.vx * fwdX + state.vz * fwdZ;
  let lateralSpeed = state.vx * rightX + state.vz * rightZ;

  // Manual shifting edge inputs
  if (state.manualMode) {
    if (input.shiftUp && state.gear < spec.gears) state.gear += 1;
    if (input.shiftDown && state.gear > -1) state.gear -= 1;
  } else {
    // Automatic transmission shifting
    const absKmh = Math.abs(forwardSpeed) * 3.6;
    if (input.brake > 0.1 && forwardSpeed < 0.8 && input.throttle < 0.1) {
      state.gear = -1;
    } else if (input.throttle > 0.05 && state.gear < 1) {
      state.gear = 1;
    } else if (state.gear >= 1) {
      const ratio = absKmh / Math.max(25, maxSpeedMs * 3.6);
      const targetGear = Math.min(spec.gears, Math.max(1, Math.ceil(ratio * spec.gears)));
      state.gear = targetGear;
    }
  }

  // Stuck factor in deep mud/snow without low range or diff lock
  if ((state.surface === 'mud' || state.surface === 'snow') && Math.abs(forwardSpeed) < 3.2 && !state.diffLock) {
    state.stuckFactor = Math.min(1, state.stuckFactor + dt * (1.1 - spec.offroadRating * 0.7) * (1.1 - grip * 0.5));
  } else {
    state.stuckFactor = Math.max(0, state.stuckFactor - dt * (state.lowRange || state.diffLock || state.winchActive ? 1.8 : 0.7));
  }

  // Drive force calculation
  const gearTorqueMult = state.gear === -1 ? 0.9 : state.gear === 0 ? 0 : 1.05 + (spec.gears - state.gear) * 0.08;
  const lowRangeTorque = state.lowRange ? 1.65 : 1.0;
  const fuelFactor = state.fuel > 0 ? 1.0 : 0.12;
  const stuckResist = 1 - state.stuckFactor * 0.65;

  let accel = 0;
  if (state.gear === -1) {
    if (input.brake > 0.01) {
      accel = -spec.acceleration * 0.65 * engineMult * fuelFactor * Math.min(1.1, grip);
    } else if (input.throttle > 0.01) {
      accel = spec.braking * brakeMult * grip * 0.8;
    }
  } else if (state.gear >= 1) {
    accel = input.throttle * spec.acceleration * engineMult * gearTorqueMult * lowRangeTorque * grip * fuelFactor * stuckResist * 0.78;
    if (input.brake > 0.01) {
      const sign = forwardSpeed >= 0 ? -1 : 1;
      accel += sign * input.brake * spec.braking * brakeMult * grip;
    }
  }

  // Slope gravity contribution (climb slows vehicle, descent speeds up)
  const sampleAhead = groundHeightAt(state.x + fwdX * 2.5, state.z + fwdZ * 2.5);
  const sampleBehind = groundHeightAt(state.x - fwdX * 2.5, state.z - fwdZ * 2.5);
  const slopeSin = Math.max(-0.55, Math.min(0.55, (sampleAhead - sampleBehind) / 5.0));
  accel -= slopeSin * 8.2;

  // Winch pulling force toward nearest anchor
  if (state.winchActive) {
    const anchor = findNearestWinchAnchor(state.x, state.z, 55);
    if (!anchor) {
      state.winchActive = false;
      state.winchDist = 0;
    } else {
      state.winchAnchorX = anchor.x;
      state.winchAnchorZ = anchor.z;
      const dx = anchor.x - state.x;
      const dz = anchor.z - state.z;
      const dist = Math.hypot(dx, dz);
      state.winchDist = dist;
      if (dist > 3.5) {
        const pull = 7.8;
        state.vx += (dx / dist) * pull * dt;
        state.vz += (dz / dist) * pull * dt;
        state.stuckFactor = Math.max(0, state.stuckFactor - dt * 2.0);
      } else {
        state.winchActive = false;
      }
    }
  }

  // Apply longitudinal acceleration & rolling/aero drag
  forwardSpeed += accel * dt;
  const rollingDrag = (state.surface === 'mud' ? 2.4 : state.surface === 'sand' ? 1.8 : state.surface === 'snow' ? 1.5 : 0.42);
  const aeroDrag = 0.0042 * forwardSpeed * Math.abs(forwardSpeed);
  forwardSpeed -= (forwardSpeed * rollingDrag * 0.25 + aeroDrag) * dt;

  // Handbrake locks rear wheels
  state.handbrake = input.handbrake;
  if (input.handbrake) {
    const decel = spec.braking * 0.85 * dt;
    if (Math.abs(forwardSpeed) <= decel) forwardSpeed = 0;
    else forwardSpeed -= Math.sign(forwardSpeed) * decel;
  }

  // Clamp top speed
  forwardSpeed = Math.max(-16, Math.min(maxSpeedMs, forwardSpeed));

  // Steering & yaw dynamics
  const targetSteer = input.steer * (0.58 - Math.min(0.28, Math.abs(forwardSpeed) / 110));
  state.steerAngle += (targetSteer - state.steerAngle) * Math.min(1, dt * 8.5);
  const speedTurnFactor = Math.min(1, Math.abs(forwardSpeed) / 4.2);
  const dirSign = forwardSpeed >= -0.2 ? 1 : -1;
  const handbrakeDrift = input.handbrake ? 1.35 : 1.0;
  const targetAngVel =
    -state.steerAngle *
    (2.35 * spec.handling * (0.65 + grip * 0.35)) *
    speedTurnFactor *
    dirSign *
    handbrakeDrift;
  state.angularVelocity += (targetAngVel - state.angularVelocity) * Math.min(1, dt * 9.0);
  state.heading += state.angularVelocity * dt;

  // Lateral grip damping (gives authentic drift vs grip feel)
  const lateralDamp = input.handbrake ? 2.6 * grip : (7.8 + spec.handling * 2.5) * grip;
  lateralSpeed *= Math.exp(-lateralDamp * dt);

  // Recombine velocity in world space
  const nSin = Math.sin(state.heading);
  const nCos = Math.cos(state.heading);
  const nFwdX = -nSin;
  const nFwdZ = -nCos;
  const nRightX = nCos;
  const nRightZ = -nSin;

  state.vx = nFwdX * forwardSpeed + nRightX * lateralSpeed;
  state.vz = nFwdZ * forwardSpeed + nRightZ * lateralSpeed;

  // Integrate position
  state.x += state.vx * dt;
  state.z += state.vz * dt;

  // World natural boundaries (Caspian Sea coast & outer mountain walls)
  const maxX = CASPIAN_COAST_X + 1;
  const minX = -WORLD_HALF_W + 45;
  const maxZ = WORLD_HALF_H - 45;
  const minZ = -WORLD_HALF_H + 45;

  if (state.x > maxX) {
    state.x = maxX;
    impactIntensity = Math.max(impactIntensity, Math.abs(state.vx) / 14);
    state.vx = -Math.abs(state.vx) * 0.3;
  } else if (state.x < minX) {
    state.x = minX;
    impactIntensity = Math.max(impactIntensity, Math.abs(state.vx) / 14);
    state.vx = Math.abs(state.vx) * 0.3;
  }
  if (state.z > maxZ) {
    state.z = maxZ;
    impactIntensity = Math.max(impactIntensity, Math.abs(state.vz) / 14);
    state.vz = -Math.abs(state.vz) * 0.3;
  } else if (state.z < minZ) {
    state.z = minZ;
    impactIntensity = Math.max(impactIntensity, Math.abs(state.vz) / 14);
    state.vz = Math.abs(state.vz) * 0.3;
  }

  // Ground following & suspension kinematics
  const newY = groundHeightAt(state.x, state.z);
  const verticalVel = (newY - prevY) / Math.max(dt, 0.001);
  state.y = newY;
  const bumpImpulse =
    state.surface === 'asphalt'
      ? 0
      : Math.sin(state.x * 1.4 + state.z * 1.2) * (Math.abs(forwardSpeed) / 18) * (0.045 / suspMult);
  const targetSusp = Math.max(-0.22, Math.min(0.28, -verticalVel * 0.015 / suspMult + bumpImpulse));
  state.suspensionCompression += (targetSusp - state.suspensionCompression) * Math.min(1, dt * 11);

  // Body pitch & roll weight transfer
  const targetPitch = Math.max(-0.12, Math.min(0.12, -accel * 0.0055 / suspMult + slopeSin * 0.55));
  const targetRoll = Math.max(-0.16, Math.min(0.16, lateralSpeed * 0.014 / suspMult - state.angularVelocity * 0.045));
  state.bodyPitch += (targetPitch - state.bodyPitch) * Math.min(1, dt * 8.5);
  state.bodyRoll += (targetRoll - state.bodyRoll) * Math.min(1, dt * 8.5);

  // Final derived readouts
  state.speedMs = Math.hypot(state.vx, state.vz);
  state.speedKmh = state.speedMs * 3.6;
  state.wheelSpin += (forwardSpeed / Math.max(0.25, spec.wheelRadius)) * dt;

  // RPM simulation
  const gearBand = Math.max(10, (maxSpeedMs * 3.6) / Math.max(1, spec.gears));
  const ratioInGear = state.gear === -1
    ? Math.min(1, state.speedKmh / 40)
    : state.gear === 0
      ? input.throttle
      : ((state.speedKmh % gearBand) / gearBand) * 0.68 + (state.speedKmh / (maxSpeedMs * 3.6)) * 0.32;
  const targetRpm = Math.max(850, Math.min(7800, 900 + ratioInGear * 6400 + input.throttle * 650));
  state.rpm += (targetRpm - state.rpm) * Math.min(1, dt * 9.0);

  // Fuel consumption
  const burnRate = (0.004 + input.throttle * 0.018) * (spec.massKg / 2600) * (1 + tuning.turboLevel * 0.08);
  state.fuel = Math.max(0, state.fuel - burnRate * dt);

  // Impact damage on harsh boundary hits
  if (impactIntensity > 0.35) {
    applyVehicleDamage(state, impactIntensity * 12);
  }

  return { impactIntensity };
}

export function applyVehicleDamage(state: PhysicsVehicleState, amount: number): void {
  if (amount <= 0) return;
  state.hp = Math.max(0, state.hp - amount);
  // Subtle chance to degrade a tire on heavy off-road hits
  if (amount > 6) {
    const idx = Math.floor(Math.abs(state.x * 3 + state.z * 7)) % 4;
    state.tireHealth[idx] = Math.max(0, state.tireHealth[idx] - amount * 1.6);
  }
}

export function stepMissionLogic(
  runtime: MissionRuntime,
  vehicle: PhysicsVehicleState,
  uavActive: boolean,
  uavX: number,
  uavZ: number,
  dt: number,
  impactIntensity: number,
): { eventMessage: string | null } {
  const m = runtime.active;
  if (!m || runtime.completed || runtime.failed) return { eventMessage: null };

  runtime.elapsedSec += dt;
  let eventMessage: string | null = null;

  // Time limit check
  if (m.timeLimitSec > 0 && runtime.elapsedSec >= m.timeLimitSec) {
    runtime.failed = true;
    runtime.failReason = 'Vaxt bitdi — tapşırıq yerinə yetirilmədi.';
    return { eventMessage: runtime.failReason };
  }

  // Vehicle destroyed check
  if (vehicle.hp <= 0) {
    runtime.failed = true;
    runtime.failReason = 'Avtomobil ağır zədələndi.';
    return { eventMessage: runtime.failReason };
  }

  // Convoy cargo integrity degradation on impacts
  if (m.mode === 'convoy' && impactIntensity > 0.2) {
    runtime.cargoIntegrity = Math.max(0, runtime.cargoIntegrity - impactIntensity * 14);
    if (runtime.cargoIntegrity <= 0) {
      runtime.failed = true;
      runtime.failReason = 'Konvoy yükü məhv oldu.';
      return { eventMessage: runtime.failReason };
    }
  }

  // Tactical target scanning via UAV or close vehicle proximity
  if (m.mode === 'tactical' && m.tacticalTargets) {
    for (let i = 0; i < m.tacticalTargets.length; i++) {
      const t = m.tacticalTargets[i];
      if (!t.detected) {
        const dPlayer = Math.hypot(vehicle.x - t.x, vehicle.z - t.z);
        const dUav = uavActive ? Math.hypot(uavX - t.x, uavZ - t.z) : 9999;
        if (dPlayer < 46 || dUav < 52) {
          t.detected = true;
          eventMessage = `Aşkarlandı: ${t.label}`;
        }
      }
      if (t.detected && !t.neutralized) {
        const dPlayer = Math.hypot(vehicle.x - t.x, vehicle.z - t.z);
        const orderBoost =
          runtime.xtqOrder === 'advance' && t.kind === 'hostile'
            ? 1.5
            : runtime.xtqOrder === 'flank' && t.kind === 'perimeter'
              ? 1.6
              : runtime.xtqOrder === 'rescue' && t.kind === 'hostage'
                ? 2.0
                : 0.45;
        if (dPlayer < 65 || runtime.xtqOrder !== 'hold') {
          runtime.xtqProgress = Math.min(100, runtime.xtqProgress + dt * 16 * orderBoost);
          if (runtime.xtqProgress >= 100 || (dPlayer < 16 && t.kind === 'hostage')) {
            t.neutralized = true;
            runtime.xtqProgress = 0;
            eventMessage =
              t.kind === 'hostage'
                ? `Xilas edildi: ${t.label}`
                : `Zərərsizləşdirildi: ${t.label}`;
          }
        }
      }
    }

    runtime.targetsDetected = m.tacticalTargets.filter((t) => t.detected).length;
    runtime.targetsNeutralized = m.tacticalTargets.filter(
      (t) => t.kind !== 'hostage' && t.neutralized,
    ).length;
    runtime.hostagesRescued = m.tacticalTargets.filter(
      (t) => t.kind === 'hostage' && t.neutralized,
    ).length;

    if (
      runtime.targetsNeutralized >= runtime.totalTargets &&
      runtime.hostagesRescued >= runtime.totalHostages
    ) {
      runtime.completed = true;
      const timeBonus = Math.max(0, Math.round((m.timeLimitSec - runtime.elapsedSec) * 6));
      runtime.score = m.rewardPoints + timeBonus;
      return { eventMessage: 'Əməliyyat uğurla başa çatdı!' };
    }
  }

  // Checkpoint progression (Convoy, Rally, Co-op, and Tactical staging)
  const cp = m.checkpoints[runtime.checkpointIndex];
  if (cp) {
    const d = Math.hypot(vehicle.x - cp.x, vehicle.z - cp.z);
    if (d <= cp.radius) {
      runtime.checkpointIndex += 1;
      eventMessage = `Keçid tamamlandı: ${cp.label}`;
      if (m.mode !== 'tactical' && runtime.checkpointIndex >= m.checkpoints.length) {
        runtime.completed = true;
        const timeBonus = m.timeLimitSec > 0 ? Math.max(0, Math.round((m.timeLimitSec - runtime.elapsedSec) * 5)) : 0;
        const cargoBonus = m.mode === 'convoy' ? Math.round(runtime.cargoIntegrity * 4) : 0;
        runtime.score = m.rewardPoints + timeBonus + cargoBonus;
        return { eventMessage: 'Tapşırıq uğurla tamamlandı!' };
      }
    }
  }

  return { eventMessage };
}

export function setXtqOrderState(runtime: MissionRuntime, order: XtqOrder): void {
  runtime.xtqOrder = order;
}

export function compassLabelFromHeading(heading: number): string {
  // heading 0 = North (-Z), clockwise when steering right (heading decreases)
  const deg = ((-heading * 180) / Math.PI % 360 + 360) % 360;
  const dirs = ['Şm', 'Şm-Şq', 'Şq', 'Cn-Şq', 'Cn', 'Cn-Qb', 'Qb', 'Şm-Qb'];
  const idx = Math.round(deg / 45) % 8;
  return `${Math.round(deg)}° ${dirs[idx]}`;
}
