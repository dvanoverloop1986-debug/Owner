/* Geluid: stemfragmenten + zelf gesynthetiseerde effecten (geen externe bestanden nodig) */
const SFX = (() => {
  let ctx = null, master = null, voiceGain = null, fxGain = null, jingleGain = null;
  const JINGLE_VOL = 0.8, JINGLE_DUCK = 0.3;
  const buffers = {};
  const CLIPS = [];
  for (let n = 1; n <= 75; n++) CLIPS.push('n' + n);
  CLIPS.push('intro1', 'intro2', 'intro3', 'intro4', 'intro5', 'welkom', 'r_h', 'r_v', 'r_2', 'r_v_k',
    'geroepen', 'ok1', 'ok2', 'vals1', 'vals2', 'nieuwspel', 'doorspelen', 'applaus', 'nieuwjaar');
  // echte opgenomen fanfares (sfx/), met de oude synth-versie als reserve
  const JINGLES = ['fanfare1', 'fanfare2', 'sting', 'trombone1', 'trombone2', 'buzzer', 'alert'];
  CLIPS.push(...JINGLES);

  function init() {
    if (ctx) { ctx.resume(); return; }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createDynamicsCompressor();
    master.threshold.value = -10; master.ratio.value = 4;
    master.connect(ctx.destination);
    voiceGain = ctx.createGain(); voiceGain.gain.value = 1.0; voiceGain.connect(master);
    fxGain = ctx.createGain(); fxGain.gain.value = 0.55; fxGain.connect(master);
    jingleGain = ctx.createGain(); jingleGain.gain.value = JINGLE_VOL; jingleGain.connect(master);
  }

  async function preload(onProgress) {
    let done = 0;
    await Promise.all(CLIPS.map(async name => {
      try {
        const r = await fetch((JINGLES.includes(name) ? 'sfx/' : 'audio/') + name + '.mp3');
        const ab = await r.arrayBuffer();
        buffers[name] = await ctx.decodeAudioData(ab);
      } catch (e) { console.warn('clip', name, e); }
      done++; onProgress && onProgress(done / CLIPS.length);
    }));
  }

  let currentVoice = null, talking = 0;
  function say(name) {
    return new Promise(res => {
      const b = buffers[name];
      if (!ctx || !b) return res();
      if (currentVoice) { try { currentVoice.stop(); } catch (e) {} }
      const s = ctx.createBufferSource();
      s.buffer = b; s.connect(voiceGain);
      talking++; duck();
      s.onended = () => { talking = Math.max(0, talking - 1); duck(); res(); };
      s.start(); currentVoice = s;
    });
  }

  /* ---------- achtergrondmuziek: zachte lus die wegzakt als de presentator praat ---------- */
  let musicBuf = null, musicGain = null, musicOn = true, musicPaused = false, musicTimer = null, musicSrcs = [];
  const MUSIC_VOL = 0.22, MUSIC_DUCK = 0.07, XFADE = 2.5;
  async function loadMusic() {
    try { const r = await fetch('music/bed.mp3'); musicBuf = await ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { console.warn('muziek', e); }
    musicGain = ctx.createGain(); musicGain.gain.value = 0; musicGain.connect(master);
  }
  function musicTarget() { return (!musicOn || musicPaused) ? 0 : talking ? MUSIC_DUCK : MUSIC_VOL; }
  function duck() {
    if (jingleGain) jingleGain.gain.setTargetAtTime(talking ? JINGLE_DUCK : JINGLE_VOL, ctx.currentTime, talking ? 0.1 : 0.4);
    if (musicGain) musicGain.gain.setTargetAtTime(musicTarget(), ctx.currentTime, talking ? 0.08 : 0.6); }
  function startMusic() {
    if (!musicBuf || musicTimer) return;
    const play = (at) => {
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = musicBuf; src.connect(g); g.connect(musicGain);
      const d = musicBuf.duration;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + XFADE);
      g.gain.setValueAtTime(1, at + d - XFADE); g.gain.linearRampToValueAtTime(0, at + d);
      src.start(at); src.stop(at + d + 0.1);
      musicSrcs.push(src); src.onended = () => { musicSrcs = musicSrcs.filter(x => x !== src); };
      musicTimer = setTimeout(() => { musicTimer = null; play(at + d - XFADE); }, (at + d - XFADE - ctx.currentTime - 1) * 1000);
    };
    play(ctx.currentTime + 0.1);
    duck();
  }
  function setMusic(on) { musicOn = on; duck(); }
  function pauseMusic(p) { musicPaused = p; if (musicGain) musicGain.gain.setTargetAtTime(musicTarget(), ctx.currentTime, p ? 0.3 : 1.2); }
  function clipDuration(name) { return buffers[name] ? buffers[name].duration : 0; }

  /* ---------- bouwstenen ---------- */
  function noiseBuffer(sec = 1) {
    const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  let _noise = null;
  function noise() { return _noise || (_noise = noiseBuffer(2)); }

  function tone(freq, start, dur, { type = 'sine', vol = 0.3, attack = 0.005, release = 0.1, out = fxGain, detune = 0, slideTo = null } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, start); o.detune.value = detune;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(vol, start + attack);
    g.gain.setValueAtTime(vol, Math.max(start + attack, start + dur - release));
    g.gain.linearRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(out); o.start(start); o.stop(start + dur + 0.05);
    return o;
  }
  function noiseHit(start, dur, { freq = 2000, q = 1, type = 'bandpass', vol = 0.4, out = fxGain } = {}) {
    const s = ctx.createBufferSource(); s.buffer = noise();
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, start); g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    s.connect(f); f.connect(g); g.connect(out);
    s.start(start, Math.random()); s.stop(start + dur + 0.05);
    return { s, f, g };
  }

  /* ---------- effecten ---------- */
  function drumroll(sec = 1.2) {
    const t = ctx.currentTime;
    let x = 0;
    while (x < sec) {
      const intensity = 0.15 + 0.35 * (x / sec);
      noiseHit(t + x, 0.06, { freq: 1800, q: 0.7, vol: intensity });
      x += 0.045;
    }
    // slotklap
    noiseHit(t + sec, 0.35, { freq: 1200, q: 0.5, vol: 0.9 });
    tone(110, t + sec, 0.3, { type: 'sine', vol: 0.7, slideTo: 50 });
    tone(1600, t + sec, 0.6, { type: 'triangle', vol: 0.12 });
    return sec;
  }
  function whoosh(dur = 0.6, up = true) {
    const t = ctx.currentTime;
    const n = noiseHit(t, dur, { freq: up ? 400 : 3000, q: 1.5, vol: 0.5 });
    n.f.frequency.exponentialRampToValueAtTime(up ? 4000 : 300, t + dur);
    n.g.gain.setValueAtTime(0.01, t); n.g.gain.linearRampToValueAtTime(0.45, t + dur * 0.6);
    n.g.gain.linearRampToValueAtTime(0.0001, t + dur);
  }
  function ding() {
    const t = ctx.currentTime;
    [1318.5, 1975.5, 2637].forEach((f, i) => tone(f, t + i * 0.03, 1.2, { vol: 0.18 / (i + 1), release: 1.1 }));
  }
  function pop() {
    const t = ctx.currentTime;
    tone(600, t, 0.12, { type: 'sine', vol: 0.4, slideTo: 1400 });
  }
  function sparkle() {
    const t = ctx.currentTime;
    for (let i = 0; i < 8; i++) tone(2000 + Math.random() * 3000, t + i * 0.05, 0.25, { vol: 0.06, release: 0.2 });
  }
  function jingle(name) {
    const b = buffers[name];
    if (!ctx || !b) return false;
    const s = ctx.createBufferSource(); s.buffer = b; s.connect(jingleGain); s.start();
    return true;
  }
  // grote winnaarsfanfare: afwisselend een van de twee opnames
  function fanfare(which) {
    const name = which || (Math.random() < .5 ? 'fanfare1' : 'fanfare2');
    if (!jingle(name)) synthFanfare();
  }
  // korte tune bij de start van een ronde
  function sting() { if (!jingle('sting')) synthFanfare(); }
  function synthFanfare() {
    const t = ctx.currentTime;
    const brass = (f, s, d, v = 0.13) => {
      tone(f, t + s, d, { type: 'sawtooth', vol: v, attack: 0.03, release: 0.15 });
      tone(f, t + s, d, { type: 'sawtooth', vol: v * 0.6, attack: 0.03, release: 0.15, detune: 9 });
    };
    // ta-ta-ta-taaa
    [[523.25, 0, 0.14], [523.25, 0.16, 0.14], [523.25, 0.32, 0.14], [659.25, 0.48, 0.3], [523.25, 0.8, 0.15], [659.25, 0.96, 0.15], [783.99, 1.12, 1.2]]
      .forEach(([f, s, d]) => brass(f, s, d));
    [392, 523.25, 659.25].forEach(f => brass(f, 1.12, 1.2, 0.08));
    noiseHit(t + 1.12, 1.4, { freq: 6000, type: 'highpass', vol: 0.3 }); // bekken
    tone(65, t + 1.12, 0.5, { vol: 0.6, slideTo: 40 });
  }
  // valse bingo: echte trombone-opname, afwisselend een van de twee
  function sadTrombone() { if (!jingle(Math.random() < .5 ? 'trombone1' : 'trombone2')) synthTrombone(); }
  function synthTrombone() {
    const t = ctx.currentTime;
    const notes = [[392, 0, 0.45], [370, 0.5, 0.45], [349.2, 1.0, 0.45], [329.6, 1.5, 1.4]];
    notes.forEach(([f, s, d], i) => {
      const o = tone(f, t + s, d, { type: 'sawtooth', vol: 0.18, attack: 0.04, release: 0.2 });
      if (i === 3) { // wah-wah vibrato
        const lfo = ctx.createOscillator(), lg = ctx.createGain();
        lfo.frequency.value = 6; lg.gain.value = 12; lfo.connect(lg); lg.connect(o.frequency);
        lfo.start(t + s); lfo.stop(t + s + d);
        o.frequency.setValueAtTime(f, t + s); o.frequency.linearRampToValueAtTime(f * 0.85, t + s + d);
      }
    });
  }
  // valse bingo: echte quizzoemer
  function buzzer() { if (!jingle('buzzer')) synthBuzzer(); }
  // bingo geroepen: knop + belletje
  function bingoAlert() { if (!jingle('alert')) synthBuzzer(); }
  function synthBuzzer() {
    const t = ctx.currentTime;
    tone(110, t, 0.7, { type: 'square', vol: 0.22 });
    tone(116, t, 0.7, { type: 'square', vol: 0.18 });
  }
  let heartTimer = null;
  function heartbeatStart() {
    heartbeatStop();
    const beat = () => {
      const t = ctx.currentTime;
      tone(70, t, 0.15, { vol: 0.8, slideTo: 45 });
      tone(65, t + 0.22, 0.18, { vol: 0.6, slideTo: 42 });
    };
    beat(); heartTimer = setInterval(beat, 900);
  }
  function heartbeatStop() { if (heartTimer) clearInterval(heartTimer); heartTimer = null; }
  function applause(sec = 4) {
    const t = ctx.currentTime;
    for (let i = 0; i < sec * 60; i++) {
      const s = t + Math.random() * sec;
      const fade = 1 - Math.max(0, (s - t) - sec * 0.6) / (sec * 0.4);
      noiseHit(s, 0.03 + Math.random() * 0.03, { freq: 1500 + Math.random() * 2500, q: 2, vol: 0.25 * fade });
    }
  }
  function firework() {
    const t = ctx.currentTime + Math.random() * 0.2;
    const n = noiseHit(t, 0.5, { freq: 300, type: 'lowpass', q: 0.5, vol: 0.7 });
    for (let i = 0; i < 14; i++) noiseHit(t + 0.15 + Math.random() * 0.6, 0.02, { freq: 5000, type: 'highpass', vol: 0.12 });
  }

  /* ---------- karaoke-muziek ---------- */
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function freqOf(name) { // bv. 'C5', 'F#4', 'Bb3'
    const m = name.match(/^([A-G])([#b]?)(\d)$/);
    let semi = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (parseInt(m[3], 10) + 1) * 12;
    return 440 * Math.pow(2, (semi - 69) / 12);
  }
  let songNodes = [];
  function playSong(song, startAt) {
    stopSong();
    const spb = 60 / song.bpm;
    let tt = startAt;
    const bassOut = ctx.createGain(); bassOut.gain.value = 1; bassOut.connect(fxGain);
    const leadOut = ctx.createGain(); leadOut.gain.value = 1; leadOut.connect(fxGain);
    songNodes.push(bassOut, leadOut);
    const timings = []; // per regel: lijst met starttijden per noot
    song.lines.forEach(line => {
      const lt = [];
      line.notes.forEach(([n, beats]) => {
        const d = beats * spb;
        lt.push({ t: tt, d });
        if (n !== 'R') {
          const f = freqOf(n);
          tone(f, tt, d * 0.92, { type: 'square', vol: 0.07, attack: 0.01, release: 0.05, out: leadOut });
          tone(f, tt, d * 0.92, { type: 'triangle', vol: 0.16, attack: 0.01, release: 0.05, out: leadOut });
        }
        tt += d;
      });
      timings.push(lt);
    });
    // beat + bas onder het hele liedje
    const end = tt;
    let b = 0;
    for (let x = startAt; x < end - 0.01; x += spb, b++) {
      tone(60, x, 0.18, { vol: 0.55, slideTo: 40, out: bassOut });        // kick
      if (b % 2 === 1) noiseHit(x, 0.12, { freq: 1800, q: 0.8, vol: 0.25, out: bassOut }); // snare
      noiseHit(x + spb / 2, 0.04, { freq: 8000, type: 'highpass', vol: 0.08, out: bassOut }); // hihat
      tone(freqOf(song.bass[b % song.bass.length]), x, spb * 0.8, { type: 'sawtooth', vol: 0.06, out: bassOut, release: 0.08 });
    }
    return { timings, end };
  }
  function stopSong() {
    songNodes.forEach(g => { try { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setValueAtTime(0, ctx.currentTime); g.disconnect(); } catch (e) {} });
    songNodes = [];
  }
  function countIn(bpm) {
    const spb = 60 / bpm, t = ctx.currentTime + 0.1;
    for (let i = 0; i < 4; i++) tone(i === 0 ? 1760 : 1320, t + i * spb, 0.08, { vol: 0.25 });
    return t + 4 * spb;
  }

  return {
    init, preload, say, clipDuration, loadMusic, startMusic, setMusic, pauseMusic, get musicOn() { return musicOn; }, drumroll, whoosh, ding, pop, sparkle, fanfare, sting, sadTrombone, buzzer, bingoAlert,
    heartbeatStart, heartbeatStop, applause, firework, playSong, stopSong, countIn,
    suspend: () => ctx && ctx.suspend(), resume: () => ctx && ctx.resume(),
    now: () => (ctx ? ctx.currentTime : 0),
    get ready() { return !!ctx; },
  };
})();
