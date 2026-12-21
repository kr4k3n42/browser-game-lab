import { MeshBuilder, ShaderMaterial, Vector3, type Scene, type FreeCamera } from '@babylonjs/core';
import type { TetherPoint } from './tether.ts';

// The beam is a camera-facing ribbon between two world positions. Widen the
// halo with depth to keep the core legible at the break distance.
export function createTetherDisplay(scene: Scene, camera: FreeCamera, compact: boolean) {
  const beam = MeshBuilder.CreatePlane('chest tether', { size: 1 }, scene);
  beam.isPickable = false;
  beam.alwaysSelectAsActiveMesh = true;
  beam.setEnabled(false);
  const shader = new ShaderMaterial('tether filament', scene, {
    vertexSource: `
      precision highp float;
      attribute vec3 position;
      uniform mat4 view, projection;
      uniform vec3 emitter, contact;
      varying vec3 ribbon;
      void main() {
        vec3 a = (view * vec4(emitter, 1.)).xyz;
        vec3 b = (view * vec4(contact, 1.)).xyz;
        vec2 aim = b.xy * a.z - a.xy * b.z;
        vec2 side = vec2(-aim.y, aim.x) / max(length(aim), .00001);
        float along = position.y + .5;
        vec3 p = mix(a, b, along);
        p.xy += side * (.009 * abs(p.z) + .002) * position.x * 2.;
        gl_Position = projection * vec4(p, 1.);
        // Interpolate in screen space so pulses stay visible down the beam.
        ribbon = vec3(position.x * 2., along, 1.) * gl_Position.w;
      }`,
    fragmentSource: `
      precision highp float;
      varying vec3 ribbon;
      uniform float phase, pulling, synced;
      void main() {
        vec2 uv = ribbon.xy / max(ribbon.z, .00001);
        float ripple = sin(uv.y * 28. + phase * 3.) * sin(uv.y * 3.14159);
        float x = abs(uv.x - .09 * ripple);
        float pulse = pow(.5 + .5 * cos(uv.y * 19. + phase * 8.), 12.) * pulling;
        float core = exp(-x*x*115.);
        float halo = exp(-x*x*5.);
        vec3 color = mix(vec3(.16,.63,1.), vec3(.22,1.,.78), synced);
        color = mix(color, vec3(.86,1.,1.), core * (.4 + pulse * .6));
        gl_FragColor = vec4(color, min(.95, .52 * core + (.21 + pulse * .68) * halo));
      }`
  }, {
    attributes: ['position'], uniforms: ['view', 'projection', 'emitter', 'contact', 'phase', 'pulling', 'synced'],
    needAlphaBlending: true
  });
  shader.backFaceCulling = false;
  shader.disableDepthWrite = true;
  beam.material = shader;

  const key = document.createElement('button');
  key.type = 'button';
  key.id = 'tether-key';
  key.textContent = compact ? 'TETHER' : 'K';
  key.title = 'Tether · tap to connect or release · hold to reel';
  key.setAttribute('aria-label', key.title);
  key.setAttribute('aria-keyshortcuts', 'K');
  document.querySelector(compact ? '.mobile-holds' : '.right-keys')!.append(key);

  const brackets = document.createElement('div');
  brackets.id = 'tether-target';
  brackets.hidden = true;
  brackets.setAttribute('aria-hidden', 'true');
  const range = document.createElement('span');
  brackets.append(range);
  document.body.append(brackets);

  function update(hit: TetherPoint | undefined, emitter: Vector3, connected: boolean,
      pulling: boolean, ready: boolean, clock: number, reduced: boolean) {
    key.classList.toggle('pressed', connected);
    key.classList.toggle('available', !!hit && !connected);
    key.setAttribute('aria-pressed', String(connected));
    beam.setEnabled(connected && !!hit);
    brackets.hidden = true;
    if (!hit) return;
    if (connected) {
      shader.setVector3('emitter', emitter).setVector3('contact', hit.point)
        .setFloat('phase', reduced ? 0 : clock).setFloat('pulling', Number(pulling))
        .setFloat('synced', Number(ready));
    }
    const local = hit.point.subtract(camera.position).applyRotationQuaternion(camera.rotationQuaternion!.conjugate());
    if (local.z <= .01) return;
    const halfHeight = local.z * Math.tan(camera.fov / 2);
    const x = local.x / (halfHeight * scene.getEngine().getAspectRatio(camera));
    const y = local.y / halfHeight;
    if (Math.abs(x) > .91 || Math.abs(y) > .86) return;
    brackets.style.left = (50 + x * 50) + '%';
    brackets.style.top = (50 - y * 50) + '%';
    brackets.dataset.state = ready ? 'ready' : connected ? 'linked' : 'aim';
    const label = hit.distance.toFixed(1) + ' m';
    if (range.textContent !== label) range.textContent = label;
    brackets.hidden = false;
  }

  return { key, update, marked: () => !brackets.hidden };
}
