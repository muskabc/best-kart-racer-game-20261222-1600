// All sound is synthesised with WebAudio: a puttering kart engine whose
// pitch follows speed, item jingles, drift-charge pings, a countdown beep
// ladder, and a cheerful four-bar music loop written as note tables.
// Nothing loads from a file, and the whole thing mutes with one toggle.

const NOTE = {
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0,
  B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.0,
  C3: 130.81, F3: 174.61, G3: 196.0, A3: 220.0, E3: 164.81, D3: 146.83,
};

// A bouncy original loop in C major: melody over a walking bass.
const MELODY = [
  'E5', null, 'G5', 'E5', 'A5', null, 'G5', 'E5',
  'D5', null, 'E5', 'D5', 'C5', null, null, null,
  'E5', null, 'G5', 'E5', 'A5', null, 'G5', 'A5',
  'G5', 'E5', 'D5', 'E5', 'C5', null, null, null,
];
const BASS = [
  'C3', null, 'G3', null, 'A3', null, 'E3', null,
  'F3', null, 'C3', null, 'G3', null, 'D3', null,
  'C3', null, 'G3', null, 'A3', null, 'E3', null,
  'F3', null, 'G3', null, 'C3', null, 'G3', null,
];
const STEP_SECONDS = 0.21;

export function createAudioEngine() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;
  let musicTimer = null;
  let musicStep = 0;
  let nextStepAt = 0;
  let muted = false;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    master.connect(ctx.destination);
    startEngineVoice();
    return true;
  }

  function startEngineVoice() {
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(volume || 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  function noiseBurst(seconds, volume, filterFreq) {
    if (!ctx || muted) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq || 900;
    const gain = ctx.createGain();
    gain.gain.value = volume || 0.15;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
  }

  function scheduleMusic() {
    if (!ctx || muted) return;
    while (nextStepAt < ctx.currentTime + 0.35) {
      const melody = MELODY[musicStep % MELODY.length];
      const bass = BASS[musicStep % BASS.length];
      const delay = Math.max(0, nextStepAt - ctx.currentTime);
      if (melody) setTimeout(() => tone(NOTE[melody], STEP_SECONDS * 0.92, 'triangle', 0.075), delay * 1000);
      if (bass) setTimeout(() => tone(NOTE[bass], STEP_SECONDS * 0.95, 'sine', 0.13), delay * 1000);
      if (musicStep % 4 === 2) setTimeout(() => noiseBurst(0.05, 0.028, 5200), delay * 1000);
      musicStep++;
      nextStepAt += STEP_SECONDS;
    }
  }

  return {
    unlock() { ensureContext(); },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.85;
      if (muted) this.stopMusic();
    },
    isMuted() { return muted; },

    startMusic() {
      if (!ensureContext() || muted || musicTimer) return;
      musicStep = 0;
      nextStepAt = ctx.currentTime + 0.06;
      musicTimer = setInterval(scheduleMusic, 90);
      scheduleMusic();
    },
    stopMusic() {
      if (musicTimer) clearInterval(musicTimer);
      musicTimer = null;
    },

    // Engine voice follows the player's kart every frame.
    updateEngine(speedRatio, drifting, racing) {
      if (!ctx || !engineOsc) return;
      const target = racing && !muted ? 0.028 + Math.abs(speedRatio) * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.09);
      const pitch = 52 + Math.abs(speedRatio) * 165 + (drifting ? 26 : 0);
      engineOsc.frequency.setTargetAtTime(pitch, ctx.currentTime, 0.06);
      engineFilter.frequency.setTargetAtTime(360 + Math.abs(speedRatio) * 900, ctx.currentTime, 0.08);
    },

    countdownBeep(final) {
      tone(final ? 880 : 440, final ? 0.55 : 0.22, 'square', 0.14);
    },
    itemBox() {
      tone(NOTE.E5, 0.09, 'square', 0.09);
      setTimeout(() => tone(NOTE.G5, 0.09, 'square', 0.09), 70);
      setTimeout(() => tone(NOTE.A5, 0.16, 'square', 0.1), 140);
    },
    rouletteTick() { tone(1200 + Math.random() * 500, 0.04, 'square', 0.035); },
    boost() { noiseBurst(0.42, 0.16, 1400); tone(320, 0.4, 'sawtooth', 0.06, 920); },
    driftCharged() { tone(NOTE.A5, 0.14, 'square', 0.1); },
    dartFired() { tone(980, 0.24, 'sawtooth', 0.08, 340); },
    hit() { noiseBurst(0.3, 0.22, 500); tone(180, 0.32, 'square', 0.12, 70); },
    shieldBlock() { tone(NOTE.C5, 0.2, 'sine', 0.14, NOTE.G5); },
    slickDrop() { tone(520, 0.18, 'sine', 0.1, 190); },
    storm() { noiseBurst(0.7, 0.2, 2600); tone(1400, 0.5, 'sawtooth', 0.07, 220); },
    bump() { noiseBurst(0.12, 0.13, 380); },
    lapBell() {
      tone(NOTE.G5, 0.3, 'sine', 0.14);
      setTimeout(() => tone(NOTE.C5, 0.42, 'sine', 0.14), 150);
    },
    finalLap() {
      [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.A5].forEach((freq, i) =>
        setTimeout(() => tone(freq, 0.24, 'square', 0.11), i * 120));
    },
    finishFanfare() {
      [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C5 * 2].forEach((freq, i) =>
        setTimeout(() => tone(freq, 0.5, 'triangle', 0.15), i * 170));
    },
    click() { tone(700, 0.06, 'square', 0.07); },
  };
}
