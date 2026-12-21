// Image landmarks only. Preserve camera x/y for the caller's mirrored overlay.
const MAX_GAP = 240;
const DWELL = 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const distance = (a, b) => Math.hypot(a.x - b.x, 0.75 * (a.y - b.y), (a.z ?? 0) - (b.z ?? 0));

// Three of four long fingers must agree. Using bone lengths and wrist-relative
// reach instead of screen y keeps the result independent of roll and handedness.
function pose(hand) {
  if (!Array.isArray(hand) || hand.length !== 21) return null;
  let x = 0, y = 0, extended = 0, curled = 0;
  for (const p of hand) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y) ||
        !Number.isFinite(p.z ?? 0)) return null;
  }
  for (const i of [0, 5, 9, 13, 17]) {
    x += hand[i].x / 5;
    y += hand[i].y / 5;
  }
  const wrist = hand[0], size = distance(wrist, hand[9]);
  if (size < 0.025) return null;
  for (const i of [5, 9, 13, 17]) {
    const base = hand[i], pip = hand[i+1], dip = hand[i+2], tip = hand[i+3];
    const length = distance(base, pip) + distance(pip, dip) + distance(dip, tip);
    if (length < size * 0.18) continue;
    const straightness = distance(base, tip) / length;
    const reach = (distance(wrist, tip) - distance(wrist, pip)) / length;
    if (straightness > 0.88 && reach > 0.07) extended++;
    if (straightness < 0.74 || reach < -0.035) curled++;
  }
  return {x, y, size, open: extended >= 3, fist: curled >= 3};
}

export class Gestures {
  constructor() { this.reset(); }

  reset() {
    this.phase = 'idle';
    this.fired = false;
    this.x = this.y = 0.5;
    this.lastSeen = -Infinity;
    this.clearPose();
  }

  clearPose() {
    this.armed = false;
    this.origin = null;
    this.lastOpen = -Infinity;
    this.openFrames = this.closedFrames = 0;
    this.path = [];
  }

  // Pass one update per new video frame. All times are monotonic milliseconds.
  update(landmarksOrNull, timeMs, phase) {
    if (timeMs < this.lastSeen) this.reset();
    const gap = timeMs - this.lastSeen;
    if (phase !== this.phase) {
      const carry = this.phase === 'ready' && phase === 'flight' &&
        this.lastOpen === this.lastSeen && gap <= MAX_GAP;
      this.clearPose();
      this.armed = carry;
      this.phase = phase;
      this.fired = false;
    }
    if (gap > MAX_GAP) this.clearPose(); // Never re-fire within the same phase.
    const hand = pose(landmarksOrNull);
    const out = {
      launch: null, catch: false, open: !!hand?.open, fist: !!hand?.fist,
      armed: false, tracked: !!hand, x: hand?.x ?? this.x, y: hand?.y ?? this.y
    };
    if (!hand) return out;
    this.x = hand.x;
    this.y = hand.y;
    if (gap === 0 || this.fired || phase === 'idle') {
      this.lastSeen = timeMs;
      out.armed = this.armed;
      return out;
    }
    this.lastSeen = timeMs;
    if (hand.open) {
      this.lastOpen = timeMs;
      this.openFrames++;
    } else {
      this.openFrames = 0;
    }
    this.closedFrames = hand.fist ? this.closedFrames + 1 : 0;
    if (phase === 'ready') {
      if (this.closedFrames >= 2 || timeMs - this.lastOpen > 105) this.clearPose();
      if (hand.open) out.launch = this.checkThrow(hand, timeMs);
    } else if (phase === 'flight') {
      if (this.openFrames >= 2) this.armed = true;
      out.catch = this.armed && this.closedFrames >= 2;
    }
    if (out.launch !== null || out.catch) {
      this.fired = true;
      this.armed = false;
    }
    out.armed = this.armed;
    return out;
  }

  checkThrow({x, y, size}, t) {
    const travel = clamp(size * 0.7, 0.067, 0.11);
    if (!this.armed) {
      if (!this.origin || Math.abs(this.origin.y - y) > travel * 0.75)
        this.origin = {y, t};
      if (t - this.origin.t < DWELL || this.openFrames < 3) return null;
      this.armed = true;
    }
    const path = this.path;
    path.push({x, y, t});
    while (t - path[0].t > 220) path.shift();
    if (path.length < 3) return null;
    // Require the movement on two frames, so one bad landmark fit cannot launch.
    // Use the faster part of the stroke to distinguish quick flicks from lobs.
    const prev = path[path.length - 2];
    let speed = 0;
    for (let i = 0; i < path.length - 2; i++) {
      const p = path[i], dt = t - p.t, dy = p.y - y;
      if (dt < 38 || dy < travel || p.y - prev.y < travel * 0.32 ||
          Math.abs(p.x - x) > dy * 1.5) continue;
      speed = Math.max(speed, dy * 1000 / dt);
      if (prev.t - p.t >= 28 && p.y - prev.y >= travel * 0.85)
        speed = Math.max(speed, (p.y - prev.y) * 1000 / (prev.t - p.t));
    }
    return speed < 0.49 ? null : clamp((speed - 0.45) / 1.7, 0, 1);
  }
}
