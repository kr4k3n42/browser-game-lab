// Web Audio one-shots. All pitches and noise are synthesized on the device.
export class Sound {
  constructor() {
    this.muted = false;
    this.voices = new Set();
  }

  unlock() {
    try {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Audio) return;
      if (!this.ctx || this.ctx.state === 'closed') {
        const c = this.ctx = new Audio();
        this.voices.clear();
        this.out = c.createGain();
        this.out.gain.value = 0.58;
        this.out.connect(c.destination);
        this.air = c.createBuffer(1, c.sampleRate, c.sampleRate);
        const data = this.air.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state !== 'running') this.ctx.resume()?.catch(() => {});
    } catch { /* A disabled audio device should never prevent a throw. */ }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.muted) this.play('stop');
  }

  play(name, value = 0) {
    const c = this.ctx;
    if (!c || c.state === 'closed') return;
    try {
      const t = c.currentTime;
      // A short separate gate cuts off even notes scheduled to start later.
      if (['throw', 'catch', 'perfect', 'smash', 'bank', 'stop'].includes(name)) {
        for (const v of this.voices) {
          if (name !== 'stop' && !v.flight) continue;
          v.gate.gain.setTargetAtTime(0, t, 0.003);
          v.source.stop(t + 0.018);
          this.voices.delete(v);
        }
      }
      if (this.muted || name === 'stop' || !this.air) return;
      const flight = ['throw', 'apex', 'fall', 'now', 'gold'].includes(name);
      const span = Math.min(10, Math.max(0.12, Number(value) || 1));
      function sweep(param, a, b, from, to) {
        param.setValueAtTime(from, a);
        param.exponentialRampToValueAtTime(to, b);
      }
      const voice = (wave, delay, duration, from, to, volume, peak = 0.006, hold = 0) => {
        const a = t + delay, b = a + duration;
        const env = c.createGain(), gate = c.createGain();
        let source;
        if (wave === 'wind') {
          source = c.createBufferSource();
          source.buffer = this.air;
          source.loop = true;
          const filter = c.createBiquadFilter();
          filter.type = 'bandpass';
          filter.Q.value = 1.25;
          sweep(filter.frequency, a, b, from, to);
          source.connect(filter).connect(env);
        } else {
          source = c.createOscillator();
          source.type = wave;
          sweep(source.frequency, a, b, from, to);
          source.connect(env);
        }
        env.gain.setValueAtTime(0, a);
        env.gain.linearRampToValueAtTime(volume, a + Math.min(peak, duration * 0.96));
        if (hold) env.gain.setValueAtTime(volume, a + duration * hold);
        env.gain.exponentialRampToValueAtTime(0.0001, b);
        env.connect(gate).connect(this.out);
        const v = {source, gate, flight};
        this.voices.add(v);
        source.onended = () => { this.voices.delete(v); gate.disconnect(); };
        source.start(a);
        source.stop(b + 0.01);
      };
      const chime = (notes, step) => notes.forEach((hz, i) => {
        voice('triangle', i * step, 0.26, hz, hz, 0.18);
        voice('sine', i * step, 0.16, hz * 2, hz * 2, 0.035);
      });
      switch (name) {
        case 'click':
          voice('triangle', 0, 0.09, 850, 470, 0.13);
          break;
        case 'ready':
          chime([392, 587], 0.08);
          break;
        case 'throw':
          voice('triangle', 0, 0.18, 97, 390, 0.18);
          voice('wind', 0, span, 300, 2600, 0.28, span * 0.22, 0.46);
          voice('sine', 0, span, 280, 1250, 0.066, span * 0.22, 0.53);
          break;
        case 'apex':
          voice('sine', 0, 0.38, 1568, 1568, 0.054);
          voice('sine', 0.05, 0.29, 1976, 1976, 0.035);
          break;
        case 'fall':
          voice('wind', 0, span, 2100, 550, 0.31, span * 0.8);
          voice('sine', 0, span, 1180, 236, 0.086, span * 0.82);
          break;
        case 'now':
          voice('square', 0, 0.14, 784, 784, 0.053, 0.004, 0.36);
          voice('triangle', 0.025, 0.14, 1175, 1175, 0.088);
          break;
        case 'gold':
          chime([1175, 1568], 0.045);
          break;
        case 'catch':
        case 'perfect':
          voice('sine', 0, 0.16, 240, 63, 0.23);
          voice('wind', 0, 0.09, 2000, 300, 0.23);
          chime(name === 'perfect' ? [587, 784, 988, 1568] : [494, 784], 0.062);
          break;
        case 'smash':
          voice('triangle', 0, 0.32, 180, 44, 0.31);
          voice('wind', 0, 0.28, 4300, 460, 0.48, 0.003);
          [2300, 1420, 3180, 925, 1760, 1230, 2570, 840].forEach((hz, i) => {
            const d = i * i * 0.008;
            voice('sine', d, 0.22, hz, hz * 0.96, 0.084 - i * 0.008, 0.002);
            voice('wind', d, 0.09, 4200, 1100, 0.15 - i * 0.014, 0.002);
          });
          break;
        case 'bank':
          chime([392, 494, 587, 784, 1175, 1568], 0.061);
          voice('sine', 0.3, 0.55, 784, 784, 0.09);
          break;
      }
    } catch { /* Keep gameplay responsive if the audio context is interrupted. */ }
  }
}
