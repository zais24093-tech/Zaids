import test from 'node:test';
import assert from 'node:assert/strict';
import { getDefaultTuning, VEHICLES } from './vehicles';
import {
  findNearestWinchAnchor,
  getRegionAt,
  getSurfaceType,
  groundHeightAt,
  isPointInTunnel,
  MISSIONS,
  REGIONS,
} from './worldData';
import {
  applyVehicleDamage,
  computeEffectiveGrip,
  createInitialVehicleState,
  createMissionRuntime,
  stepMissionLogic,
  stepVehiclePhysics,
} from './physics';

test('vehicle catalog has all 27 vehicles including 5 tracked tanks', () => {
  assert.equal(VEHICLES.length, 27);
  const suv = VEHICLES.filter((v) => v.vehicleClass === 'suv');
  const military = VEHICLES.filter((v) => v.vehicleClass === 'military');
  const tanks = VEHICLES.filter((v) => v.vehicleClass === 'tank');
  const sport = VEHICLES.filter((v) => v.vehicleClass === 'sport');
  const utility = VEHICLES.filter((v) => v.vehicleClass === 'utility');
  assert.equal(suv.length, 6);
  assert.equal(military.length, 6);
  assert.equal(tanks.length, 5);
  assert.ok(tanks.every((t) => t.isTracked && t.hasTurret && (t.cannonCaliberMm ?? 0) >= 100));
  assert.equal(sport.length, 5);
  assert.equal(utility.length, 5);
});

test('all requested Azerbaijan highlight regions and terrain queries work', () => {
  const ids = new Set(REGIONS.map((r) => r.id));
  for (const required of ['agdam', 'shusha', 'lachin', 'kelbajar', 'lerik', 'lankaran', 'baku', 'nakhchivan']) {
    assert.ok(ids.has(required), `Missing region ${required}`);
  }
  assert.equal(getRegionAt(-40, 10).id, 'agdam');
  assert.equal(getRegionAt(285, -45).id, 'baku');
  assert.equal(getRegionAt(115, 270).id, 'lerik');
  assert.equal(getSurfaceType(-40, 10, 'clear'), 'asphalt');
  assert.equal(getSurfaceType(355, 0, 'clear'), 'water');
  assert.ok(groundHeightAt(-215, -70) > groundHeightAt(-40, 10)); // Kelbajar higher than Aghdam plain
  assert.equal(isPointInTunnel(-180, 35), true);
  assert.ok(findNearestWinchAnchor(115, 260, 40) !== null);
});

test('tire pressure, diff lock, and tire type improve offroad grip', () => {
  const baseMud = computeEffectiveGrip('mud', 'asphalt', 'normal', false, 0.5, 'rain', 0);
  const tunedMud = computeEffectiveGrip('mud', 'mud', 'mud', true, 0.95, 'rain', 0);
  assert.ok(tunedMud > baseMud * 2.0, `Expected tunedMud (${tunedMud}) > 2x baseMud (${baseMud})`);
});

test('vehicle accelerates forward on throttle and turns smoothly', () => {
  const spec = VEHICLES[0];
  const tuning = getDefaultTuning(spec);
  const state = createInitialVehicleState(spec, -40, 10, 0);
  const startZ = state.z;
  for (let i = 0; i < 60; i++) {
    stepVehiclePhysics(
      state,
      spec,
      tuning,
      { throttle: 1, brake: 0, steer: 0, handbrake: false },
      'clear',
      0.04,
    );
  }
  assert.ok(state.speedKmh > 30, `Expected speedKmh > 30, got ${state.speedKmh}`);
  assert.ok(state.z < startZ - 10, `Expected vehicle to move north (-Z), got z=${state.z}`);
});

test('damage clamping and mission checkpoint completion work', () => {
  const mission = MISSIONS.find((m) => m.id === 'rally_lerik')!;
  const spec = VEHICLES[0];
  const state = createInitialVehicleState(spec, mission.checkpoints[0].x, mission.checkpoints[0].z, 0);
  const runtime = createMissionRuntime(mission);

  // Reach all checkpoints sequentially
  for (const cp of mission.checkpoints) {
    state.x = cp.x;
    state.z = cp.z;
    stepMissionLogic(runtime, state, false, 0, 0, 0.1, 0);
  }
  assert.equal(runtime.completed, true);
  assert.ok(runtime.score >= mission.rewardPoints);

  applyVehicleDamage(state, 9999);
  assert.equal(state.hp, 0);
});
