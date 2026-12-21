import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Gestures} from './gestures.mjs';

// Synthetic 4:3 camera landmarks with independently curled fingers.
function hand(y = 0.6, bend = 0, x = 0.37, mirror = 1, angle = 0, scale = 1) {
  const p = (u,v,z=0) => ({
    x: x + mirror * scale * (u*Math.cos(angle) - v*Math.sin(angle)),
    y: y + scale * (u*Math.sin(angle) + v*Math.cos(angle)) / 0.75,
    z: z*scale
  });
  const h = [p(0,.1), p(.04,.07), p(.08,.04), p(.1,.01), p(.11,-.01)];
  for (let i = 0; i < 4; i++) {
    const u = .06 - .04*i, v = -.025;
    h.push(p(u,v), p(u,v-.058,-.01));
    if (i < bend) h.push(p(u,v-.049,-.05), p(u,v-.012,-.054));
    else h.push(p(u,v-.096,-.012), p(u,v-.128,-.014));
  }
  return h;
}
function prime(g, dt = 33) {
  let s;
  for (let t = -8*dt; t <= 0; t += dt) s = g.update(hand(), t, 'ready');
  assert.ok(s.armed);
}
test('pose detection, neutral poses and raw palm coordinates', () => {
  const g = new Gestures();
  for (const mirror of [1,-1]) for (const angle of [0,1.4,3.14]) {
    for (const scale of [.6,1.3]) for (let c=0; c<=4; c++) {
      const s = g.update(hand(.58, c, .24, mirror, angle, scale), 1, 'idle');
      assert.equal(s.open, c<=1);
      assert.equal(s.fist, c>=3);
      assert.ok(Math.abs(s.x-.24) < 1e-6 && Math.abs(s.y-.58) < 1e-6);
      assert.equal(s.armed, false);
    }
  }
});
test('flicks register once, strength follows speed at different frame rates', () => {
  for (const dt of [16, 33, 50, 67, 100]) {
    const powers = [];
    for (const speed of [.65, 1.25, 2.35]) {
      const g = new Gestures();
      prime(g, dt < 24 ? 33 : dt);
      const launches = [];
      for (let i=1; i<=10; i++) {
        const s = g.update(hand(.6 - Math.min(.37, speed*i*dt/1000)), i*dt, 'ready');
        if (s.launch !== null) launches.push(s.launch);
      }
      assert.equal(launches.length, 1);
      powers.push(launches[0]);
    }
    assert.ok(powers[2] > powers[1] && powers[1] > powers[0] && powers[0] >= 0 && powers[2] <= 1);
  }
});
test('camera entry, slow drift, horizontal, downward and jitter movements do not launch', () => {
  const g = new Gestures();
  for (let i=0; i<5; i++) assert.equal(g.update(hand(.8 - .1*i), i*30, 'ready').launch, null);
  for (const move of [i=>hand(.6-i*.007), i=>hand(.6,0,.2+.02*i), i=>hand(.6+.01*i),
                       i=>hand(.6+Math.sin(i)*.016), i=>hand(i===9 ? .35 : .6)]) {
    g.reset();
    prime(g);
    for (let i=1; i<30; i++) assert.equal(g.update(move(i), 33*i, 'ready').launch, null);
  }
});
test('missing frames tolerated and stale motion discarded', () => {
  const g = new Gestures();
  prime(g);
  assert.equal(g.update(null, 30, 'ready').tracked, false);
  assert.equal(g.update(hand(.54), 68, 'ready').launch, null);
  assert.ok(g.update(hand(.48), 99, 'ready').launch > 0);
  g.reset();
  prime(g);
  assert.equal(g.update(hand(.38), 500, 'ready').armed, false);
  assert.equal(g.update(hand(.32), 535, 'ready').launch, null);
});
test('open throw into a fist catches exactly once despite release, loss and re-entry', () => {
  const g = new Gestures();
  prime(g);
  g.update(hand(.54), 33, 'ready');
  assert.ok(g.update(hand(.49), 66, 'ready').launch > 0);
  const catches = [];
  for (const [t,h] of [[99,hand(.5,4)], [132,hand()], [165,hand(.5,4)], [198,hand(.5,4)],
                       [231,hand(.5,4)], [264,hand()], [297,hand()], [330,hand(.5,4)],
                       [363,hand(.5,4)], [800,null], [833,hand()], [866,hand()],
                       [899,hand(.5,4)], [932,hand(.5,4)]]) {
    if (g.update(h,t,'flight').catch) catches.push(t);
  }
  assert.deepEqual(catches, [198]);
  for (let t=965; t<=1200; t+=33) g.update(hand(),t,'ready');
  assert.equal(g.update(hand(.54), 1230, 'ready').armed, true);
  assert.ok(g.update(hand(.48), 1263, 'ready').launch > 0);
});
test('no phantom catches from an already closed hand, stale pose or duplicate frame', () => {
  const g = new Gestures();
  for (const [t,c] of [[0,4],[33,4],[66,0],[99,0],[405,4],[438,4],[471,0],[504,0],[537,4],[537,4]])
    assert.equal(g.update(hand(.5,c),t,'flight').catch, false);
  assert.equal(g.update(hand(.5,4),570,'flight').catch, true);
});
test('discard incomplete and corrupt data gracefully', () => {
  const g = new Gestures();
  const bad = hand();
  bad[13].y = NaN;
  for (const h of [null,undefined,[],hand().slice(1),bad,Array(21).fill({x:.3,y:.4,z:0})]) {
    const s = g.update(h,33,'ready');
    assert.equal(s.tracked,false);
    assert.equal(s.launch,null);
    assert.equal(s.catch,false);
  }
});
