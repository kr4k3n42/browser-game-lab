import { RawTexture, Scene, Texture } from '@babylonjs/core';

// A single tiling noise atlas shared by the sky, weather and surface shaders.
// Channels are independent, so warping one field by another avoids repeated shapes.
export function createNoiseAtlas(scene: Scene, compact: boolean) {
  const width = compact ? 256 : 512;
  const pixels = new Uint8Array(width * width * 4);
  const field = new Float32Array(width * width);
  let seed = 8729;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647 - .5;
  }
  const smooth = (t: number) => t * t * (3 - 2 * t);
  for (let channel = 0; channel < 3; channel++) {
    field.fill(0);
    for (let size = 8; size <= width; size *= 2) {
      const grid = Float32Array.from({length:size*size}, random);
      const weight = .59 ** Math.log2(size/8);
      for (let y = 0; y < width; y++) {
        const v = y * size / width, j = Math.floor(v), f = smooth(v - j);
        const row = j * size, next = ((j + 1) % size) * size;
        for (let x = 0; x < width; x++) {
          const u = x * size / width, i = Math.floor(u), h = (i + 1) % size, t = smooth(u - i);
          const a = grid[row+i] * (1-t) + grid[row+h] * t;
          const b = grid[next+i] * (1-t) + grid[next+h] * t;
          field[y*width+x] += (a * (1-f) + b * f) * weight;
        }
      }
    }
    for (let i = 0; i < field.length; i++) {
      pixels[i*4 + channel] = Math.max(0, Math.min(255, 128 + field[i]*180));
      if (channel === 0) pixels[i*4 + 3] = 128 + random()*254;
    }
  }
  const atlas = RawTexture.CreateRGBATexture(pixels,width,width,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);
  atlas.name = 'orbital-noise';
  atlas.wrapU = atlas.wrapV = Texture.WRAP_ADDRESSMODE;
  return atlas;
}

// Sample on two planes so the poles and the longitude seam never pinch.
export const noiseGLSL = `
uniform sampler2D atlas;
vec3 field(vec3 p) {
  vec3 a = texture2D(atlas, p.xy + p.z * vec2(.32, -.16)).rgb;
  vec3 b = texture2D(atlas, p.zy + p.x * vec2(-.25, .72)).rgb;
  return (a + b - 1.0) * .72;
}
`;
