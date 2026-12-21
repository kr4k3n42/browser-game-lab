import { Vector3, type Quaternion } from '@babylonjs/core';
import { stationBounds, surfaceGap } from './collision.ts';
import type { Body, RingField } from './rings.ts';

export const acquisitionRange = 40;
export const breakRange = 50;
const standOff = 2;
const maxClosing = 3;
const acceleration = 1.2;
const holdDelay = .18;
const maxSpin = .85;

type Pilot = { position: Vector3; velocity: Vector3; angular: Vector3; body: Quaternion };
// Compare motion at the pilot's position in the rotating object's frame.
export function motionRelativeTo(pilot: Pilot, c: Body) {
  const tangent = Vector3.Cross(c.spin, pilot.position.subtract(c.root.position));
  return {
    velocity: pilot.velocity.subtract(c.velocity).subtractInPlace(tangent),
    angular: pilot.angular.subtract(c.spin.applyRotationQuaternion(pilot.body.conjugate()))
  };
}

type Lock = { index: number; local: Vector3 };
export function canMatchTetherSpin(target: Body, pilotPosition: Vector3) {
  const spin = target.spin.length();
  const offset = pilotPosition.subtract(target.root.position);
  return spin <= maxSpin && Vector3.Cross(target.spin, offset).length() * spin <= acceleration;
}
export type TetherEvent = 'linked' | 'rock' | 'spin' | 'lost' | 'fast' | 'unsafe';
export type TetherPoint = { index: number; point: Vector3; distance: number };

function limited(v: Vector3, max: number) {
  const speed = v.length();
  return speed > max ? v.scaleInPlace(max / speed) : v;
}

// March the same signed-distance surfaces used by the grip solver. This
// keeps the bore open and the point fixed on the rotating rim or deck.
export function pickTether(origin: Vector3, direction: Vector3, cargo: Body[],
    available: (index: number) => boolean, limit = acquisitionRange): TetherPoint | undefined {
  let hit: TetherPoint | undefined;
  for (let i = 0; i < cargo.length; i++) {
    const c = cargo[i];
    if (!available(i)) continue;
    const bound = c.radius || stationBounds;
    const offset = origin.subtract(c.root.position);
    if (offset.lengthSquared() > (limit + bound) ** 2) continue;
    const along = -Vector3.Dot(offset, direction);
    const halfChord2 = bound ** 2 - (offset.lengthSquared() - along ** 2);
    if (halfChord2 < 0) continue;
    const halfChord = Math.sqrt(halfChord2);
    let distance = Math.max(0, along - halfChord);
    const end = Math.min(limit, along + halfChord);
    if (distance > end) continue;
    const inverse = c.orientation.conjugate();
    const start = offset.applyRotationQuaternion(inverse);
    const ray = direction.applyRotationQuaternion(inverse);
    for (let step = 0; step < 48 && distance <= end; step++) {
      const gap = surfaceGap(start.add(ray.scale(distance)), i, c.radius);
      if (gap < .002) {
        hit = { index: i, point: origin.add(direction.scale(distance)), distance };
        limit = distance;
        break;
      }
      distance += gap;
    }
  }
  return hit;
}

export class GravitationalTether {
  private lock?: Lock;
  private downTime = 0;
  private down = false;
  private disconnectOnTap = false;
  private warnedSpin = false;
  private warnedSpeed = false;
  private retrieved = false;
  private cargo: Body[];
  private field: RingField;
  private pilotMass: number;
  private notify: (event: TetherEvent) => void;

  constructor(cargo: Body[], field: RingField, pilotMass: number, notify: (event: TetherEvent) => void) {
    this.cargo = cargo;
    this.field = field;
    this.pilotMass = pilotMass;
    this.notify = notify;
  }

  get index() { return this.lock?.index ?? -1; }
  get connected() { return !!this.lock; }
  get reeling() { return this.down && this.downTime >= holdDelay; }

  point(position: Vector3): TetherPoint | undefined {
    if (!this.lock) return;
    const { index, local } = this.lock;
    const target = this.cargo[index];
    const point = target.root.position.add(local.applyRotationQuaternion(target.orientation));
    return { index, point, distance: Vector3.Distance(position, point) };
  }

  press(hit?: TetherPoint) {
    if (this.down) return;
    this.disconnectOnTap = this.connected;
    if (!this.lock) {
      if (!hit || hit.distance > acquisitionRange) return;
      const c = this.cargo[hit.index];
      if (c.spin.length() > maxSpin) {
        this.notify('unsafe');
        return;
      }
      const local = hit.point.subtract(c.root.position).applyRotationQuaternion(c.orientation.conjugate());
      this.lock = { index: hit.index, local };
      this.warnedSpin = this.warnedSpeed = this.retrieved = false;
      this.notify('linked');
    }
    this.down = true;
    this.downTime = 0;
  }

  release() {
    if (this.down && this.disconnectOnTap && !this.reeling) this.disconnect();
    else this.cancelInput();
  }

  cancelInput() {
    this.down = this.disconnectOnTap = false;
    this.downTime = 0;
  }

  disconnect(reason?: 'lost' | 'unsafe') {
    this.cancelInput();
    this.lock = undefined;
    if (reason) this.notify(reason);
  }

  step(dt: number, pilot: Pilot, braking: boolean, turning: boolean) {
    const hit = this.point(pilot.position);
    if (!hit) return;
    if (hit.distance > breakRange) return this.disconnect('lost');
    const c = this.cargo[hit.index];
    const offset = pilot.position.subtract(c.root.position);
    const spin = c.spin.length();
    // A long lever arm on a spinning platform can demand more lateral
    // acceleration than the field can supply even at modest angular rates.
    if (!canMatchTetherSpin(c, pilot.position)) {
      return this.disconnect('unsafe');
    }
    if (this.down) this.downTime += dt;
    const relative = motionRelativeTo(pilot, c);
    const spinError = relative.angular.negate();
    if (!turning || braking) {
      pilot.angular.addInPlace(limited(spinError.scale(1 - Math.exp(-3 * dt)), .75 * dt));
    }
    // A passive lock assists attitude only. Release K to coast freely.
    if (!this.reeling && !braking) return;
    const normal = hit.point.subtract(pilot.position).scaleInPlace(1 / Math.max(.001, hit.distance));
    const closing = Vector3.Dot(relative.velocity, normal);
    const gap = surfaceGap(offset.applyRotationQuaternion(c.orientation.conjugate()), hit.index, c.radius);
    const remaining = Math.max(0, Math.min(gap, hit.distance) - standOff);
    const syncing = spinError.length() > .28 || spin > .25;
    if (syncing && !this.warnedSpin) {
      this.warnedSpin = true;
      this.notify('spin');
    }
    if (closing > 1 && closing * closing > 2 * acceleration * gap && !this.warnedSpeed) {
      this.warnedSpeed = true;
      this.notify('fast');
    }
    if (c.mass < this.pilotMass * 1.2 && gap < 2.5 && !this.retrieved) {
      this.retrieved = true;
      this.notify('rock');
    }
    // Reserve room to brake. On a rotating surface also match the local
    // tangential velocity, so the hand-grip speed test is meaningful.
    const safeSpeed = Math.sqrt(2 * acceleration * remaining) * .86;
    const approach = braking ? 0 : Math.min(syncing ? .55 : maxClosing, safeSpeed, remaining * 2);
    const dv = limited(normal.scale(approach).subtractInPlace(relative.velocity), acceleration * dt);
    const linked = this.field.includes(hit.index);
    const mass = linked ? this.field.mass(hit.index) : c.mass;
    const total = mass + this.pilotMass;
    pilot.velocity.addInPlace(dv.scale(mass / total));
    const reaction = dv.scale(-this.pilotMass / total);
    if (linked) {
      for (const member of this.field.linked) this.cargo[member].velocity.addInPlace(reaction);
    } else c.velocity.addInPlace(reaction);
  }
}
