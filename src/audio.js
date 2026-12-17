// Procedural WebAudio SFX & gentle storybook BGM (zero external audio files)

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.chapterIndex = 0;
    this.lastStretchTick = 0;
    this.bgmDucked = false;
  }

  setBgmDucking(flag) {
    this.bgmDucked = Boolean(flag);
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.startBgm();
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    if (this.muted) {
      this.stopBgm();
    } else if (this.ctx) {
      this.startBgm();
    }
  }

  setChapter(idx) {
    this.chapterIndex = idx || 0;
  }

  startBgm() {
    if (this.muted || this.bgmTimer || !this.ctx) return;
    // Gentle low-volume storybook music-box / marimba loop
    const melodies = [
      // Chapter 0: Acorn Meadow (C major pentatonic joyful marimba)
      [523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 523.25, 0, 440.0, 523.25, 659.25, 587.33, 523.25, 0, 392.0, 0],
      // Chapter 1: Windmill Valley (F major warm breeze waltz)
      [349.23, 440.0, 523.25, 587.33, 523.25, 440.0, 392.0, 440.0, 523.25, 698.46, 659.25, 523.25, 440.0, 0, 392.0, 0],
      // Chapter 2: Starlight Peaks (A minor / C dreamy celesta)
      [659.25, 783.99, 987.77, 783.99, 880.0, 659.25, 587.33, 0, 523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 440.0, 0],
    ];

    this.bgmTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const seq = melodies[this.chapterIndex % melodies.length];
      const freq = seq[this.bgmStep % seq.length];
      this.bgmStep++;
      if (!freq) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = this.chapterIndex === 2 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      const bgmPeak = this.bgmDucked ? 0.009 : 0.028;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(bgmPeak, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.45);
    }, 390);
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  _tone(freqStart, freqEnd, dur, type = 'sine', vol = 0.14, delay = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  _noise(dur, filterFreq = 1200, vol = 0.12) {
    if (this.muted || !this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
  }

  stretchTick(ratio) {
    const now = performance.now();
    if (now - this.lastStretchTick < 75) return;
    this.lastStretchTick = now;
    this._tone(160 + ratio * 140, 145 + ratio * 140, 0.055, 'triangle', 0.05);
  }

  launch(critterId) {
    // Elastic rubber twang
    this._tone(120, 310, 0.14, 'triangle', 0.16);
    // Cute critter voice!
    if (critterId === 'squirrel') {
      this._tone(520, 880, 0.14, 'sine', 0.12, 0.03);
    } else if (critterId === 'frog') {
      this._tone(240, 560, 0.16, 'sine', 0.14, 0.02);
      this._tone(360, 680, 0.12, 'triangle', 0.1, 0.1);
    } else if (critterId === 'bear') {
      this._tone(175, 115, 0.24, 'sawtooth', 0.08, 0.02);
    } else if (critterId === 'hummingbird') {
      this._tone(780, 1280, 0.1, 'sine', 0.1, 0.02);
      this._tone(920, 1480, 0.1, 'sine', 0.09, 0.08);
    } else {
      this._tone(420, 740, 0.15, 'sine', 0.12, 0.02);
    }
  }

  ability(critterId) {
    if (critterId === 'squirrel') {
      this._tone(540, 1080, 0.16, 'triangle', 0.14);
      this._noise(0.12, 1600, 0.08);
    } else if (critterId === 'frog') {
      this._tone(260, 720, 0.22, 'sine', 0.16);
    } else if (critterId === 'bear') {
      this._tone(360, 90, 0.26, 'sawtooth', 0.11);
    } else if (critterId === 'hummingbird') {
      this._tone(660, 1100, 0.1, 'sine', 0.12, 0);
      this._tone(880, 1320, 0.1, 'sine', 0.12, 0.05);
      this._tone(1040, 1560, 0.12, 'sine', 0.12, 0.1);
    } else if (critterId === 'hedgehog') {
      this._tone(190, 480, 0.2, 'sine', 0.16);
      this._noise(0.18, 700, 0.14);
    }
  }

  impact(material, intensity = 0.5) {
    const v = Math.min(0.16, 0.04 + intensity * 0.12);
    if (material === 'ice' || material === 'iceSlope') {
      this._tone(1100 + Math.random() * 350, 880, 0.09, 'sine', v);
    } else if (material === 'stone' || material === 'solid' || material === 'boulder') {
      this._tone(145, 72, 0.11, 'triangle', v * 1.1);
      this._noise(0.08, 480, v * 0.6);
    } else {
      this._tone(260 + Math.random() * 70, 130, 0.09, 'triangle', v);
      this._noise(0.06, 950, v * 0.5);
    }
  }

  breakBlock(material) {
    if (material === 'ice') {
      this._tone(1320, 1860, 0.1, 'sine', 0.12, 0);
      this._tone(1560, 920, 0.12, 'sine', 0.1, 0.04);
      this._noise(0.1, 3400, 0.08);
    } else if (material === 'stone') {
      this._tone(110, 58, 0.2, 'triangle', 0.16);
      this._noise(0.16, 420, 0.14);
    } else {
      this._tone(310, 140, 0.12, 'square', 0.07);
      this._noise(0.11, 1200, 0.11);
    }
  }

  bounce() {
    this._tone(190, 620, 0.22, 'sine', 0.18);
    this._tone(340, 740, 0.14, 'triangle', 0.09, 0.05);
  }

  enemyPop() {
    // Cheerful soap-bubble pop + chime!
    this._tone(360, 980, 0.12, 'sine', 0.15, 0);
    this._tone(660, 1320, 0.14, 'sine', 0.12, 0.07);
    this._tone(880, 1560, 0.16, 'triangle', 0.1, 0.12);
  }

  starfruit() {
    this._tone(784, 784, 0.14, 'sine', 0.13, 0);
    this._tone(1046.5, 1046.5, 0.16, 'sine', 0.13, 0.06);
    this._tone(1318.5, 1568, 0.24, 'triangle', 0.12, 0.12);
  }

  explosion(source = 'puffberry') {
    this._tone(source === 'slam' ? 140 : 210, 55, 0.3, 'triangle', 0.18);
    this._noise(0.24, source === 'slam' ? 360 : 880, 0.18);
  }

  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone(n, n, 0.26, 'triangle', 0.14, i * 0.11);
    });
  }

  retry() {
    this._tone(392, 349.23, 0.18, 'triangle', 0.11, 0);
    this._tone(349.23, 293.66, 0.25, 'triangle', 0.11, 0.16);
  }

  reinforce() {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, i) => {
      this._tone(n, n * 1.02, 0.18, 'triangle', 0.13, i * 0.075);
    });
  }

  uiClick() {
    this._tone(580, 720, 0.06, 'sine', 0.08);
  }
}
