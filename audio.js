// Web Audio Chiptune SFX + 6-Track Dynamic Cyber-Synthwave BGM Engine (Zero external dependencies!)
window.CyberAudio = (() => {
  let ctx = null;
  let sfxEnabled = true;
  let bgmEnabled = true;
  let bgmTimer = null, film = false;
  let bgmTrack = "club";
  let bgmStep = 0;
  let musicBus, effectsBus, musicVolume = 0.65, effectsVolume = 0.8;
  let mood = "normal", duck = false, warning = false;
  // Audio noise must never advance the dungeon or loot generator.
  let noiseSeed = 7139;
  let lastImpact = -1, lastBlast = -1, lastWeight = 0;
  function randomAudio() {
    noiseSeed = (Math.imul(noiseSeed, 1664525) + 1013904223) >>> 0;
    return noiseSeed / 4294967296;
  }
  function updateMix() {
    if (!ctx) return;
    musicBus.gain.value = bgmEnabled ? musicVolume * (duck ? 0.28 : warning ? 0.55 : 1) : 0;
    effectsBus.gain.value = sfxEnabled ? effectsVolume : 0;
  }


  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        ctx = new AC();
        musicBus = ctx.createGain();
        effectsBus = ctx.createGain();
        musicBus.connect(ctx.destination);
        effectsBus.connect(ctx.destination);
        updateMix();
      }
    }
    if (ctx && ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type = "square", gain = 0.08, endFreq = null, delay = 0, priority = false) {
    if (!sfxEnabled || !effectsVolume) return;
    const c = ensure();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    g.gain.setValueAtTime(warning && !priority ? gain*.42 : gain, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g).connect(effectsBus);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  function bgmNote(freq, dur, type, vol, cutoff = 1800) {
    if (!bgmEnabled || !ctx || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    flt.type = "lowpass";
    flt.frequency.setValueAtTime(cutoff, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0006, now + dur);
    osc.connect(flt).connect(g).connect(musicBus);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function bgmKick(vol = 0.075) {
    if (!bgmEnabled || !ctx || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g).connect(musicBus);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  function bgmHat(vol = 0.022) {
    if (!bgmEnabled || !ctx || ctx.state !== "running") return;
    const dur = 0.03;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (randomAudio() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = "highpass"; flt.frequency.value = 6500;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(flt).connect(g).connect(musicBus);
    src.start();
  }

  function noise(dur = 0.12, gain = 0.1) {
    if (!sfxEnabled || !effectsVolume) return;
    const c = ensure();
    if (!c) return;
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (randomAudio() * 2 - 1) * (1 - i / data.length);
    const src = c.createBufferSource();
    src.buffer = buf;
    const g = c.createGain();
    g.gain.value = warning ? gain*.4 : gain;
    src.connect(g).connect(effectsBus);
    src.start();
  }

  // 6 Original Cyber-Synthwave Patterns (MIDI-like Hz arrays, 16-step loops)
  const TRACKS = {
    club: {
      ms: 148, // 101 BPM chill neon lounge
      bass: [110, 0, 0, 110, 130.8, 0, 0, 0, 98, 0, 0, 98, 123.5, 0, 110, 0],
      lead: [440, 0, 523.3, 0, 659.3, 0, 587.3, 0, 392, 0, 493.9, 0, 523.3, 0, 0, 0],
      leadType: "triangle", bassType: "sine", cutoff: 1300, kickMod: 4,
    },
    neon_bar: {
      ms: 122, // 123 BPM outrun neon street
      bass: [110, 110, 220, 110, 130.8, 130.8, 261.6, 130.8, 98, 98, 196, 98, 146.8, 146.8, 220, 164.8],
      lead: [440, 0, 523.3, 659.3, 0, 587.3, 523.3, 0, 392, 0, 493.9, 587.3, 659.3, 0, 523.3, 0],
      leadType: "sawtooth", bassType: "sawtooth", cutoff: 1700, kickMod: 4,
    },
    reactor: {
      ms: 114, // 131 BPM heavy molten industrial
      bass: [82.4, 82.4, 0, 82.4, 98, 82.4, 110, 0, 73.4, 73.4, 0, 73.4, 92.5, 82.4, 73.4, 65.4],
      lead: [329.6, 0, 349.2, 329.6, 0, 293.7, 329.6, 0, 246.9, 0, 293.7, 329.6, 392, 0, 349.2, 0],
      leadType: "square", bassType: "sawtooth", cutoff: 1400, kickMod: 4,
    },
    cryo: {
      ms: 136, // 110 BPM ethereal cryo crystal (Sloth)
      bass: [146.8, 0, 220, 0, 130.8, 0, 196, 0, 116.5, 0, 174.6, 0, 130.8, 0, 196, 0],
      lead: [587.3, 698.5, 880, 0, 784, 698.5, 659.3, 0, 523.3, 659.3, 784, 0, 880, 0, 698.5, 0],
      leadType: "triangle", bassType: "triangle", cutoff: 2400, kickMod: 8,
    },
    lust: {
      ms: 127, // 118 BPM hypnotic crimson dark-disco cabaret (Lust)
      bass: [116.5, 0, 233.1, 116.5, 138.6, 0, 277.2, 138.6, 103.8, 0, 207.7, 103.8, 130.8, 0, 155.6, 138.6],
      lead: [466.2, 0, 554.4, 622.3, 0, 554.4, 466.2, 0, 415.3, 0, 466.2, 554.4, 698.5, 0, 622.3, 0],
      leadType: "triangle", bassType: "sawtooth", cutoff: 1850, kickMod: 4,
    },
    envy: {
      ms: 112, // 134 BPM sharp glitch emerald arpeggios (Envy)
      bass: [98, 98, 196, 0, 110, 98, 146.8, 0, 92.5, 92.5, 185, 0, 123.5, 110, 98, 92.5],
      lead: [392, 493.9, 587.3, 740, 587.3, 493.9, 392, 0, 370, 440, 554.4, 659.3, 740, 0, 587.3, 0],
      leadType: "square", bassType: "sawtooth", cutoff: 2200, kickMod: 4,
    },
    astral: {
      ms: 120, // 125 BPM cosmic temple anthem
      bass: [123.5, 0, 185, 123.5, 146.8, 0, 220, 146.8, 110, 0, 164.8, 110, 138.6, 0, 207.7, 164.8],
      lead: [493.9, 0, 587.3, 740, 880, 0, 740, 587.3, 440, 0, 554.4, 659.3, 740, 0, 987.8, 0],
      leadType: "sawtooth", bassType: "triangle", cutoff: 2100, kickMod: 4,
    },
    boss: {
      ms: 104, // 144 BPM high-octane boss shred!
      bass: [110, 110, 164.8, 110, 130.8, 110, 146.8, 130.8, 98, 98, 146.8, 98, 123.5, 130.8, 146.8, 164.8],
      lead: [440, 523.3, 659.3, 523.3, 587.3, 659.3, 784, 659.3, 587.3, 523.3, 493.9, 587.3, 659.3, 784, 880, 0],
      leadType: "square", bassType: "sawtooth", cutoff: 2500, kickMod: 2,
    },
  };

  function startBgmLoop() {
    if (bgmTimer) clearInterval(bgmTimer);
    const t = TRACKS[bgmTrack] || TRACKS.club;
    bgmTimer = setInterval(() => {
      if (film || !bgmEnabled || !musicVolume || !ctx || ctx.state !== "running") return;
      const st = bgmStep % 16;
      const b = t.bass[st], l = t.lead[st];
      if (mood === "danger" && st % 8 === 2) bgmKick(0.045);
      if (mood === "rage" && st % 2 === 0) {
        bgmNote(t.lead[(st + 4) % 16] / 2, 0.09, "triangle", 0.038, 2100);
        if (st % 4 === 2) bgmHat(0.024);
      }
      if (b > 0) bgmNote(b, (t.ms / 1000) * 0.9, t.bassType, 0.042, 620);
      if (l > 0 && (mood !== "danger" || st % 2 === 0)) bgmNote(l, (t.ms / 1000) * 0.85, t.leadType, 0.024, t.cutoff);
      if (st % t.kickMod === 0) bgmKick(bgmTrack === "boss" ? 0.08 : 0.055);
      if (st % 2 === 1) bgmHat(bgmTrack === "boss" ? 0.028 : 0.015);
      bgmStep++;
    }, t.ms);
  }

  return {
    get enabled() { return sfxEnabled; },
    get bgmEnabled() { return bgmEnabled; },
    get mood() { return mood; },
    // The prologue uses short, frame-cued notes. No score timers survive a skip.
    setFilm(on) { film=on; },
    filmBeat(beat,shot) {
      const bass=[73.42,58.27,55,55,49,46.25,73.42,87.31,73.42][shot];
      if (shot===3 || (shot===6 && beat%4)) return;
      if (beat%4===0) {
        bgmNote(bass,1.78,"triangle",.105,420);
        bgmNote(bass*1.5,1.7,"sine",.046,580);
      }
      if (shot===2 || shot===4) bgmKick(.065);
      if (shot!==4) {
        const note=[4,6,8,9,6,4.7568,3,6][beat%8];
        bgmNote(bass*note,.74,"sine",beat%2 ? .012 : .035);
      }
      if (shot===0 || shot>=6) noise(.72,.009);
    },
    filmCue(shot) {
      if (shot===1 || shot===2) tone(170,.46,"triangle",.09,48);
      if (shot===4) { noise(.25,.08); tone(370,.5,"sawtooth",.06,36); }
      if (shot===5) { noise(.8,.045); tone(196,.8,"sine",.08,46); }
      if (shot===6) { noise(.55,.07); tone(115,.5,"sine",.12,27); }
      if (shot===8) { noise(.09,.04); tone(880,.07,"triangle",.04,330); }
    },
    chapterBeat({kind,i},beat,shot) {
      const end=kind==="ending", defeat=kind==="out";
      const base=end ? [65.41,46.25,73.42][i] : [55,46.25,65.41,73.42,51.91,61.74][i];
      const chord=end && i!==1 ? [4,5,6,8,10,8,6,5] : [4,3,4.7568,6,8,6,4.7568,3];
      if (beat%4===0) {
        bgmNote(base,1.8,"triangle",.094,520);
        bgmNote(base*1.5,1.5,"sine",.041,670);
      }
      if (kind==="in" || (kind==="road" && beat%2===0)) bgmKick(.052);
      const offset=defeat ? 7-beat%8 : (beat+i+shot*2)%8;
      bgmNote(base*chord[offset],.76, i===1?"triangle":"sine",.035);
      if (end && shot>=3 && beat%2===0) bgmNote(base*chord[offset]*1.5,1.1,"sine",.022);
    },
    chapterCue({kind,i},shot) {
      if (kind==="out") { noise(.35,.07);tone(210,.49,"triangle",.095,34); }
      else if (kind==="in" && shot) {
        const high=[247,147,740,554,415,330][i];
        tone(high,.63,"triangle",.075,high/4);
        noise(.19,.041);
      } else if (kind==="road") { noise(.57,.025); tone(170,.25,"sine",.038,340); }
      else if (kind==="ending") tone([523,392,659][i],.68,"sine",.048);
    },
    filmSeal(i) { tone([294,349,440,523,587,698][i],.32,"sine",.068); },
    setMood(next) { mood = next; },
    setWarning(on) { if (warning !== on) { warning = on; updateMix(); } },
    setDucked(on) { if (duck !== on) { duck = on; updateMix(); } },
    setVolumes(music, effects) {
      musicVolume = music; effectsVolume = effects; updateMix();
    },
    toggle() { sfxEnabled = !sfxEnabled; updateMix(); return sfxEnabled; },
    toggleBgm() {
      bgmEnabled = !bgmEnabled;
      updateMix();
      if (bgmEnabled) { ensure(); startBgmLoop(); }
      return bgmEnabled;
    },
    setBgm(trackName) {
      if (!TRACKS[trackName]) trackName = "neon_bar";
      if (bgmTrack === trackName && bgmTimer) return;
      bgmTrack = trackName;
      bgmStep = 0;
      startBgmLoop();
    },
    unlock() {
      ensure();
      if (!bgmTimer) startBgmLoop();
    },
    shoot(pitch = 1.0) { tone(680 * pitch, 0.06, "square", 0.05, 200 * pitch); },
    shootSmg() { tone(720, 0.055, "square", 0.045, 220); },
    shootRail() { tone(1180, 0.16, "sawtooth", 0.075, 180); tone(540, 0.14, "triangle", 0.05, 920); },
    shootShotgun() { noise(0.11, 0.09); tone(240, 0.1, "sawtooth", 0.07, 70); },
    shootGuitar() {
      const notes = [330, 392, 440, 523, 587, 659];
      const f = notes[Math.floor(randomAudio() * notes.length)];
      tone(f, 0.14, "sawtooth", 0.06, f * 1.02);
      tone(f * 1.5, 0.12, "triangle", 0.04, f * 1.5);
    },
    shootSingularity() { tone(190, 0.24, "sine", 0.08, 62); tone(460, 0.2, "triangle", 0.05, 140); },
    slash() { noise(0.08, 0.06); tone(880, 0.09, "triangle", 0.07, 260); },
    skillUlt() { tone(260, 0.12, "sawtooth", 0.08, 920); tone(520, 0.22, "square", 0.07, 1320, 0.08); noise(0.15, 0.08); },
    footstep() { noise(0.055, 0.032); tone(120, 0.095, "sine", 0.085, 46); },
    jump() { tone(260, 0.09, "triangle", 0.06, 540); },
    dash() { noise(0.06, 0.05); tone(480, 0.07, "sine", 0.05, 960); },
    bounce() { tone(520, 0.05, "triangle", 0.04, 780); },
    hit() {
      if (!sfxEnabled || !effectsVolume || !ensure() || ctx.currentTime-lastImpact < .032) return;
      lastImpact = ctx.currentTime;
      tone(340, .04, "square", .043, 95);
      tone(148, .085, "sine", .095, 56);
    },
    crit() {
      if (!sfxEnabled || !effectsVolume || !ensure() || ctx.currentTime-lastImpact < .016) return;
      lastImpact = ctx.currentTime;
      tone(1060, .065, "square", .047, 1550);
      tone(228, .14, "triangle", .15, 53);
      tone(1860, .065, "sine", .038, 880, .045);
    },
    hurt() { noise(0.14, 0.11); tone(150, 0.16, "sawtooth", 0.09, 55); },
    explode(weight = 1) {
      // Merge simultaneous blasts, but let a bigger finish cut through.
      if (!sfxEnabled || !effectsVolume || !ensure()) return;
      if (ctx.currentTime-lastBlast < .072 && weight <= lastWeight) return;
      lastBlast = ctx.currentTime;
      lastWeight = weight;
      noise(.17+.048*weight, .11);
      tone(180, .1, "sawtooth", .074, 44);
      tone(112, .19+.065*weight, "sine", .16, 34);
      if (weight > 1) tone(144, .24, "triangle", .12, 48, .082);
      if (weight === 3) tone(94, .42, "sine", .15, 32, .28);
    },
    pickup() { tone(660, 0.06, "square", 0.06, 880); tone(990, 0.09, "square", 0.06, 1320, 0.06); },
    relic() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.12, "triangle", 0.075, f * 1.03, i * 0.065));
    },
    gacha() {
      [440, 554, 659, 880, 1108].forEach((f, i) => tone(f, 0.07, "square", 0.05, f * 1.04, i * 0.05));
    },
    shrine() {
      [293, 440, 587, 880].forEach((f, i) => tone(f, 0.16, "sine", 0.07, f * 1.01, i * 0.08));
    },
    jukebox() {
      [523, 587, 659, 784, 659, 880, 1046].forEach((f, i) => tone(f, 0.09, "triangle", 0.06, f, i * 0.07));
    },
    pianoNote(idx) {
      const scale = [261.6, 293.7, 329.6, 392.0, 440.0];
      const f = scale[idx % scale.length];
      tone(f, 0.26, "triangle", 0.095, f * 0.995);
      tone(f * 2, 0.18, "sine", 0.04, f * 2);
    },
    errorBuzz() { tone(135, 0.16, "sawtooth", 0.08, 85); },
    typeBlip(pitch = 680) { tone(pitch + randomAudio() * 80, 0.025, "square", 0.022, pitch * 0.9); },
    warning(laser) {
      const pitch = laser ? 670 : 390;
      tone(pitch, 0.105, "triangle", 0.08, pitch * 1.25, 0, true);
      tone(pitch * 1.5, 0.13, "sine", 0.075, pitch * 1.75, 0.115, true);
    },
    shield() {
      tone(905, 0.15, "sine", 0.09, 530);
      tone(1390, 0.13, "triangle", 0.05, 720, 0.025);
    },
    counter() {
      tone(495, 0.09, "triangle", 0.08, 1000);
      tone(1245, 0.13, "sine", 0.065, 1660, 0.055);
    },
    phase() {
      tone(165, 0.32, "sawtooth", 0.085, 55);
      tone(330, 0.25, "triangle", 0.07, 110, 0.14);
    },
    victory() {
      [330, 494, 659, 831, 988].forEach((f, i) => tone(f, 0.34, "triangle", 0.075, f, i * 0.085));
    },
    bossSpawn() {
      tone(140, 0.25, "sawtooth", 0.1, 70);
      tone(110, 0.35, "square", 0.08, 55, 0.15);
    },
  };
})();
