/* Oudejaarsbingo: tv-scherm (laptop aan de tv). Dit scherm bewaart de spelstand. */
(() => {
  const $ = id => document.getElementById(id);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const KEY = 'oudejaarsbingo_tv_v1';

  /* ---------- schaal 1920x1080 passend op elk scherm ---------- */
  let scale = 1;
  function fit() {
    const w = document.documentElement.clientWidth || innerWidth, h = document.documentElement.clientHeight || innerHeight;
    scale = Math.min(w / 1920, h / 1080);
    $('stage').style.transform = `translate(-50%, -50%) scale(${scale})`;
  }
  document.addEventListener('fullscreenchange', () => setTimeout(fit, 100));
  addEventListener('resize', fit); fit();

  /* ---------- spelstand ---------- */
  const fresh = () => ({ code: BINGO.newCode(), phase: 'ready', drawn: [], ruleIdx: 0, game: 1, round: 1, checkName: '', players: [], winners: [], lastSong: -1 });
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch (e) { S = fresh(); }
  if (['check', 'false', 'karaoke'].includes(S.phase)) S.phase = 'playing'; // na herladen netjes verder
  const shown = new Set(S.drawn);   // ballen die al op het bord staan
  const queue = [];
  let animating = false;
  let audioOn = false;

  const rule = () => BINGO.RULES[S.ruleIdx];
  function save() { localStorage.setItem(KEY, JSON.stringify(S)); }
  function publicState() {
    return { ...S, busy: animating || queue.length > 0, rule: rule(), nextRule: BINGO.RULES[(S.ruleIdx + 1) % BINGO.RULES.length] };
  }
  function commit() { save(); renderAll(); broadcast(); }

  /* ---------- verbinding met de telefoon (via internet, zie createLink in common.js) ---------- */
  let link = null, lastPhone = 0, wasPhone = false, serversUp = 0, seq = Date.now();
  const phoneOk = () => Date.now() - lastPhone < 15000;
  function startLink() {
    setConn(false, 'Verbinden met internet…');
    link = createLink({
      code: S.code, role: 'tv',
      onStatus: up => { serversUp = up; updateConn(); if (up) broadcast(); },
      onMessage: d => {
        if (!d || !d.t) return;
        lastPhone = Date.now();
        if (!wasPhone) { wasPhone = true; updateConn(); toast('Bingomaster verbonden'); broadcast(); }
        if (d.t === 'ping') { link.send({ t: 'pong' }); return; }
        handle(d);
      },
    });
  }
  setInterval(() => { // telefoon die niets meer laat horen = niet verbonden
    if (wasPhone && !phoneOk()) { wasPhone = false; updateConn(); }
  }, 3000);
  function broadcast() { if (link) link.sendState({ t: 'state', s: { ...publicState(), seq: ++seq } }); }
  function setConn(ok, text) { $('connDot').classList.toggle('ok', ok); $('connText').textContent = text; }
  function updateConn() {
    const ok = phoneOk();
    setConn(ok, ok ? 'Telefoon verbonden' : serversUp ? 'Code ' + S.code : 'Geen internet? Code ' + S.code);
    renderPairVisibility();
  }

  /* ---------- QR ---------- */
  function masterUrl() { return BINGO.baseUrl() + 'master.html?code=' + S.code; }
  function qrSvg(text) {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    return q.createSvgTag({ cellSize: 8, margin: 0, scalable: true });
  }
  function renderPair() {
    $('qr').innerHTML = qrSvg(masterUrl());
    $('qrMini').innerHTML = qrSvg(masterUrl());
    $('pairCode').textContent = S.code; $('miniCode').textContent = S.code;
    $('pairUrl').textContent = BINGO.baseUrl().replace(/^https?:\/\//, '');
    updateConn();
  }
  function renderPairVisibility() {
    const none = !phoneOk();
    $('ovPair').classList.toggle('hidden', !(audioOn && none && S.phase === 'ready'));
    $('miniPair').classList.toggle('hidden', !(audioOn && none && S.phase !== 'ready'));
  }

  /* ---------- bord, rail, regel ---------- */
  function buildBoard() {
    let h = '';
    for (let r = 0; r < 5; r++) {
      const c = BINGO.COLORS[r];
      h += `<div class="brow" style="--c:${c.main};--cl:${c.light};--cd:${c.dark}"><div class="bletter">${BINGO.LETTERS[r]}</div>`;
      for (let i = 1; i <= 15; i++) { const n = r * 15 + i; h += `<div class="cell" id="cell${n}">${n}</div>`; }
      h += '</div>';
    }
    $('board').innerHTML = h;
  }
  function renderBoard() {
    const on = S.drawn.filter(n => shown.has(n));
    const last = on[on.length - 1];
    for (let n = 1; n <= 75; n++) {
      const el = $('cell' + n);
      el.classList.toggle('on', on.includes(n));
      el.classList.toggle('last', n === last);
    }
    $('count').textContent = on.length;
  }
  function renderRail() {
    const on = S.drawn.filter(n => shown.has(n)).slice(-5).reverse();
    let h = on.map(n => ballHTML(n)).join('');
    for (let i = on.length; i < 5; i++) h += '<div class="slot-empty"></div>';
    $('rail').innerHTML = h;
  }
  let stopRulePattern = () => {};
  let renderedRule = null;
  function renderRule() {
    const r = rule();
    if (renderedRule !== r.id) {
      stopRulePattern();
      $('rulePattern').innerHTML = patternHTML(r.id);
      stopRulePattern = animatePattern($('rulePattern').firstChild, r.id);
      renderedRule = r.id;
    }
    $('ruleName').textContent = r.name;
    $('ruleShort').textContent = r.short;
    const wins = S.winners.length;
    $('ruleMeta').textContent = `Spel ${S.game} · ronde ${S.round}` + (wins ? ` · ${wins} cadeau${wins === 1 ? '' : 's'} uitgedeeld` : '');
  }
  function renderAll() {
    renderBoard(); renderRail(); renderRule(); renderPairVisibility();
    $('ovReady').classList.toggle('hidden', !(audioOn && S.phase === 'ready' && phoneOk()));
  }

  /* ---------- machine (wachtstand) ---------- */
  function buildMachine() {
    const nums = [7, 22, 38, 51, 69, 12, 44, 60];
    $('orbits').innerHTML = nums.map((n, i) =>
      `<div class="orbit" style="animation-duration:${3 + i * 0.7}s;animation-direction:${i % 2 ? 'reverse' : 'normal'};transform:rotate(${i * 45}deg)">${ballHTML(n)}</div>`).join('');
  }

  /* ---------- bal trekken: de show ---------- */
  async function runQueue() {
    if (animating) return;
    animating = true; broadcast();
    while (queue.length) {
      const n = queue.shift();
      if (!S.drawn.includes(n)) continue; // intussen teruggenomen
      await showBall(n);
    }
    animating = false; broadcast();
  }
  function stageRect(el) {
    const r = el.getBoundingClientRect(), s = $('stage').getBoundingClientRect();
    return { x: (r.left - s.left) / scale, y: (r.top - s.top) / scale, w: r.width / scale, h: r.height / scale };
  }
  async function showBall(n) {
    const mach = $('machine'), big = $('bigBall'), call = $('callText');
    mach.classList.add('rolling'); $('machineLabel').textContent = '';
    const intro = Math.random() < 0.35 ? SFX.say('intro' + (1 + Math.floor(Math.random() * 5))) : null;
    SFX.drumroll(1.15);
    await Promise.all([sleep(1150), intro]);
    mach.style.opacity = 0; mach.classList.remove('rolling');
    big.innerHTML = ballHTML(n, 'ball-enter');
    big.classList.remove('hidden');
    SFX.whoosh(0.5, true);
    await sleep(560);
    const c = BINGO.color(n);
    ['burst1', 'burst2'].forEach((id, i) => { const b = $(id); b.style.borderColor = c.main; b.classList.remove('go'); void b.offsetWidth; setTimeout(() => b.classList.add('go'), i * 180); });
    FX.burst(550, 405, c.main === '#d9dde8' ? '#ffffff' : c.main);
    SFX.sparkle();
    big.firstElementChild.classList.add('ball-pulse');
    call.textContent = BINGO.letter(n) + ' ' + n; call.classList.add('show');
    const t0 = performance.now();
    await SFX.say('n' + n);
    const held = performance.now() - t0;
    await sleep(Math.max(0, 2300 - held));
    // naar het bord vliegen
    call.classList.remove('show');
    const cell = $('cell' + n);
    const from = stageRect(big), to = stageRect(cell);
    const fly = document.createElement('div');
    fly.style.cssText = `position:absolute;left:${from.x}px;top:${from.y}px;width:${from.w}px;height:${from.h}px;z-index:20;`;
    fly.innerHTML = ballHTML(n); fly.firstElementChild.style.setProperty('--size', from.w + 'px');
    $('stage').appendChild(fly);
    big.classList.add('hidden'); big.innerHTML = '';
    SFX.whoosh(0.55, false);
    const dx = to.x + to.w / 2 - (from.x + from.w / 2), dy = to.y + to.h / 2 - (from.y + from.h / 2);
    const sc = Math.min(to.w, to.h) / from.w;
    await fly.animate([
      { transform: 'translate(0,0) scale(1) rotate(0)' },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.35 - 120}px) scale(${(1 + sc) / 2}) rotate(200deg)`, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(${sc}) rotate(360deg)` },
    ], { duration: 750, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' }).finished;
    fly.remove();
    if (S.drawn.includes(n)) {
      shown.add(n);
      SFX.ding();
      renderBoard(); renderRail();
      cell.classList.remove('flash'); void cell.offsetWidth; cell.classList.add('flash');
      FX.burst(to.x + to.w / 2, to.y + to.h / 2, c.main === '#d9dde8' ? '#ffffff' : c.main);
    }
    mach.style.opacity = 1; $('machineLabel').innerHTML = 'Draai de molen&hellip;';
    await sleep(250);
  }

  /* ---------- overlays ---------- */
  function hideOverlays(...ids) { ids.forEach(id => $(id).classList.add('hidden')); }
  let stopRoundPattern = () => {};
  async function showRound(prefaceClip) {
    const r = rule();
    $('roundNo').textContent = `Spel ${S.game} · ronde ${S.round}`;
    $('roundName').textContent = r.name; $('roundShort').textContent = r.short;
    $('roundPattern').innerHTML = patternHTML(r.id);
    stopRoundPattern(); stopRoundPattern = animatePattern($('roundPattern').firstChild, r.id);
    const ov = $('ovRound'); ov.classList.remove('hidden');
    ov.querySelector('h2').classList.remove('zoom-in'); void ov.offsetWidth; ov.querySelector('h2').classList.add('zoom-in');
    SFX.sting(); FX.confetti(120);
    if (prefaceClip) { await sleep(400); await SFX.say(prefaceClip); }
    await sleep(prefaceClip ? 200 : 1300);
    await SFX.say(r.clip);
    await sleep(1500);
    ov.classList.add('hidden'); stopRoundPattern();
  }

  function showCheck() {
    $('checkWho').textContent = S.checkName ? `${S.checkName} roept bingo!` : 'Iemand roept bingo!';
    $('ovCheck').classList.remove('hidden'); SFX.pauseMusic(true);
    SFX.bingoAlert();
    setTimeout(() => SFX.say('geroepen'), 900);
    setTimeout(() => { if (S.phase === 'check') SFX.heartbeatStart(); }, 4500);
  }

  function letterBall(i) {
    const c = BINGO.COLORS[i];
    return `<div class="ball" style="--c:${c.main};--cl:${c.light};--cd:${c.dark};animation-delay:${i * 0.12}s,${1 + i * 0.15}s"><div class="ball-face"><span class="ball-num" style="font-size:.36em">${BINGO.LETTERS[i]}</span></div><div class="ball-shine"></div></div>`;
  }
  async function showWin() {
    SFX.heartbeatStop(); hideOverlays('ovCheck');
    $('winLetters').innerHTML = [0, 1, 2, 3, 4].map(letterBall).join('');
    $('winWho').textContent = S.checkName ? `BINGO voor ${S.checkName}!` : 'Het is een echte BINGO!';
    $('ovWin').classList.remove('hidden');
    SFX.pauseMusic(true);
    SFX.fanfare(); FX.confetti(300); FX.show(10);
    setTimeout(() => FX.confetti(200), 2500);
    await sleep(2600);
    await SFX.say(Math.random() < .5 ? 'ok1' : 'ok2');
    setTimeout(() => SFX.applause(4), 200);
  }

  let karaokeAbort = null;
  async function showFalse() {
    SFX.heartbeatStop(); hideOverlays('ovCheck');
    $('falseWho').textContent = S.checkName ? `Sorry ${S.checkName}...` : 'Sorry...';
    $('ovFalse').classList.remove('hidden');
    SFX.pauseMusic(true);
    SFX.buzzer(); setTimeout(() => SFX.sadTrombone(), 700);
    await sleep(3900);
    if (S.phase !== 'false') return;
    await SFX.say(Math.random() < .5 ? 'vals1' : 'vals2');
    await sleep(600);
    if (S.phase !== 'false') return;
    S.phase = 'karaoke'; commit();
    $('ovFalse').classList.add('hidden');
    await karaoke();
  }

  async function karaoke() {
    let idx;
    do { idx = Math.floor(Math.random() * SONGS.length); } while (idx === S.lastSong && SONGS.length > 1);
    S.lastSong = idx; save();
    const song = SONGS[idx];
    $('kTitle').textContent = song.title;
    $('kTune').textContent = 'op de melodie van: ' + song.tune;
    $('kSinger').innerHTML = S.checkName ? `Zanger(es): <b>${esc(S.checkName)}</b> &middot; iedereen mag meezingen!` : 'Iedereen mag meezingen!';
    // regels opbouwen met lettergrepen
    const lines = song.lines.map(l => {
      const words = l.text.split(' ').map(w => w.split('-'));
      const syl = words.flat();
      return { words, sylCount: syl.length, noteCount: l.notes.length };
    });
    const box = $('kLines');
    const lineHTML = (li, cls) => {
      if (li >= lines.length) return `<div class="kline ${cls}"></div>`;
      let k = 0;
      return `<div class="kline ${cls}" data-l="${li}">` + lines[li].words.map(w => w.map(s => `<span data-k="${k++}">${esc(s)}</span>`).join('')).join(' ') + '</div>';
    };
    const showLines = cur => { box.innerHTML = lineHTML(cur, 'cur') + lineHTML(cur + 1, 'next'); };
    showLines(0);
    $('ovKaraoke').classList.remove('hidden');
    SFX.pauseMusic(true);
    // aftellen
    const kc = $('kCount'); kc.classList.remove('hidden');
    box.style.visibility = 'hidden';
    const startAt = SFX.countIn(song.bpm);
    const spb = 60 / song.bpm;
    const labels = ['3', '2', '1', 'Zing!'];
    let aborted = false;
    karaokeAbort = () => { aborted = true; };
    for (let i = 0; i < 4; i++) {
      kc.textContent = labels[i]; kc.classList.remove('zoom-in'); void kc.offsetWidth; kc.classList.add('zoom-in');
      await sleep(spb * 1000);
      if (aborted) break;
    }
    kc.classList.add('hidden'); box.style.visibility = 'visible';
    if (aborted) return;
    const { timings, end } = SFX.playSong(song, startAt);
    // lettergreep i -> noot
    await new Promise(resolve => {
      let curLine = 0;
      const tick = () => {
        if (aborted) return resolve();
        const now = SFX.now();
        if (now > end + 0.6) return resolve();
        // welke regel?
        let li = timings.findIndex((lt, i) => now < (timings[i + 1] ? timings[i + 1][0].t : end + 10));
        if (li < 0) li = timings.length - 1;
        if (li !== curLine) { curLine = li; showLines(li); }
        const L = lines[li], lt = timings[li];
        const spans = box.querySelectorAll('.kline.cur span');
        spans.forEach(sp => {
          const k = +sp.dataset.k;
          const noteIdx = Math.min(lt.length - 1, Math.floor(k * L.noteCount / L.sylCount));
          const st = lt[noteIdx].t;
          const sung = now >= st;
          const isNow = sung && (k === L.sylCount - 1 || now < lt[Math.min(lt.length - 1, Math.floor((k + 1) * L.noteCount / L.sylCount))].t);
          sp.classList.toggle('sung', sung && !isNow);
          if (isNow && !sp.classList.contains('now')) sp.classList.add('now');
          if (!isNow) sp.classList.remove('now');
        });
        requestAnimationFrame(tick);
      };
      tick();
    });
    if (!aborted && S.phase === 'karaoke') await endKaraoke();
  }
  async function endKaraoke() {
    if (karaokeAbort) karaokeAbort();
    SFX.stopSong(); SFX.pauseMusic(false);
    hideOverlays('ovKaraoke', 'ovFalse');
    S.phase = 'playing'; S.checkName = ''; commit();
    SFX.applause(4); FX.confetti(150);
    await SFX.say('applaus');
  }

  /* ---------- opdrachten van de bingomaster ---------- */
  async function handle(cmd) {
    if (!cmd || !cmd.t) return;
    switch (cmd.t) {
      case 'hello': broadcast(); break;
      case 'start':
        if (S.phase !== 'ready') break;
        S.phase = 'playing'; commit();
        await SFX.say('welkom');
        await showRound();
        break;
      case 'draw': {
        const n = +cmd.n;
        if (S.phase !== 'playing' || !(n >= 1 && n <= 75) || S.drawn.includes(n)) break;
        S.drawn.push(n); queue.push(n); commit(); runQueue();
        break;
      }
      case 'undo': {
        if (!S.drawn.length || !['playing', 'check'].includes(S.phase)) break;
        const n = S.drawn.pop(); shown.delete(n);
        const qi = queue.indexOf(n); if (qi >= 0) queue.splice(qi, 1);
        commit(); toast(`Bal ${BINGO.label(n)} is teruggenomen`);
        break;
      }
      case 'bingo':
        if (S.phase !== 'playing') break;
        S.phase = 'check'; S.checkName = (cmd.name || '').slice(0, 30); commit(); showCheck();
        break;
      case 'cancel':
        if (S.phase !== 'check') break;
        S.phase = 'playing'; S.checkName = ''; SFX.heartbeatStop(); hideOverlays('ovCheck'); SFX.pauseMusic(false); commit();
        break;
      case 'verdict':
        if (S.phase !== 'check') break;
        if (cmd.ok) {
          S.phase = 'win'; S.winners.push({ name: S.checkName, rule: rule().name, game: S.game, at: Date.now() }); commit(); showWin();
        } else {
          S.phase = 'false'; commit(); showFalse();
        }
        break;
      case 'next': {
        if (S.phase !== 'win') break;
        FX.stop(); hideOverlays('ovWin'); SFX.pauseMusic(false);
        let preface = null;
        const mode = cmd.mode === 'same' ? 'same' : cmd.mode === 'new' ? 'new' : (rule().id === 'k' ? 'new' : 'next');
        if (mode === 'next') { S.ruleIdx = (S.ruleIdx + 1) % BINGO.RULES.length; preface = 'doorspelen'; }
        if (mode === 'new') { S.drawn = []; shown.clear(); queue.length = 0; S.ruleIdx = 0; S.game++; preface = 'nieuwspel'; }
        if (mode === 'same') preface = 'doorspelen';
        S.round++; S.phase = 'playing'; S.checkName = ''; commit();
        await showRound(preface);
        break;
      }
      case 'newgame': // handmatig: alle ballen terug
        if (!['playing', 'win'].includes(S.phase)) break;
        FX.stop(); hideOverlays('ovWin'); SFX.pauseMusic(false);
        S.drawn = []; shown.clear(); queue.length = 0; S.ruleIdx = 0; S.game++; S.round++; S.phase = 'playing'; commit();
        await showRound('nieuwspel');
        break;
      case 'karaokeDone':
        if (S.phase === 'karaoke' || S.phase === 'false') await endKaraoke();
        break;
      case 'players':
        S.players = (cmd.list || []).map(x => String(x).slice(0, 30)).slice(0, 30); commit();
        break;
      case 'welkom': SFX.say('welkom'); break;
      case 'music': SFX.setMusic(!!cmd.on); S.music = !!cmd.on; commit(); break;
      case 'newyear':
        $('ovNewYear').classList.remove('hidden'); SFX.fanfare('fanfare2'); FX.show(14); FX.confetti(300);
        setTimeout(() => SFX.say('nieuwjaar'), 1200);
        setTimeout(() => $('ovNewYear').classList.add('hidden'), 15000);
        break;
      case 'reset': {
        const code = S.code;
        FX.stop(); SFX.heartbeatStop(); SFX.stopSong();
        hideOverlays('ovWin', 'ovCheck', 'ovFalse', 'ovKaraoke', 'ovRound', 'ovNewYear');
        S = fresh(); S.code = code; shown.clear(); queue.length = 0; commit();
        break;
      }
    }
  }

  /* ---------- noodbediening toetsenbord ---------- */
  let keyBuf = '';
  addEventListener('keydown', e => {
    if (!audioOn) return;
    const k = e.key;
    if (/^[0-9]$/.test(k)) { keyBuf = (keyBuf + k).slice(-2); $('keyInput').textContent = keyBuf; $('keyInput').classList.remove('hidden'); return; }
    if (k === 'Backspace') { keyBuf = keyBuf.slice(0, -1); $('keyInput').textContent = keyBuf; if (!keyBuf) $('keyInput').classList.add('hidden'); return; }
    if (k === 'Enter' && keyBuf) { handle({ t: 'draw', n: +keyBuf }); keyBuf = ''; $('keyInput').classList.add('hidden'); return; }
    const l = k.toLowerCase();
    if (l === 'h') $('help').classList.toggle('hidden');
    if (l === 'm') handle({ t: 'music', on: !SFX.musicOn });
    if (l === 'f') toggleFull();
    if (l === 'z') handle({ t: 'undo' });
    if (l === 'b') handle({ t: 'bingo', name: '' });
    if (l === 'j') handle({ t: 'verdict', ok: true });
    if (l === 'n') handle({ t: 'verdict', ok: false });
    if (l === 's') handle({ t: 'start' });
    if (k === 'Escape') { keyBuf = ''; $('keyInput').classList.add('hidden'); handle({ t: 'cancel' }); }
    if (k === ' ') { e.preventDefault(); if (S.phase === 'win') handle({ t: 'next', mode: 'auto' }); else if (S.phase === 'karaoke') handle({ t: 'karaokeDone' }); }
  });
  function toggleFull() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
    else document.exitFullscreen();
  }
  let toastT = null;
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); t.style.opacity = 1;
    clearTimeout(toastT); toastT = setTimeout(() => { t.style.opacity = 0; setTimeout(() => t.classList.add('hidden'), 400); }, 2500);
  }


  /* ---------- menu rechtsboven: verschijnt bij muisbeweging, verdwijnt vanzelf ---------- */
  let idleT = null;
  function wake() {
    $('ctrl').classList.remove('idle'); $('viewport').classList.remove('nocursor');
    clearTimeout(idleT);
    idleT = setTimeout(() => {
      if (!$('ctrlMenu').classList.contains('hidden')) return;
      $('ctrl').classList.add('idle'); if (document.fullscreenElement) $('viewport').classList.add('nocursor');
    }, 3500);
  }
  ['mousemove', 'mousedown', 'touchstart'].forEach(ev => addEventListener(ev, wake, { passive: true }));
  function ctrlLabels() {
    $('ctrlFullTxt').textContent = document.fullscreenElement ? 'Volledig scherm uit' : 'Volledig scherm aan';
    $('ctrlMusicTxt').textContent = SFX.musicOn ? 'Muziek uit' : 'Muziek aan';
  }
  $('ctrlBtn').addEventListener('click', e => { e.stopPropagation(); ctrlLabels(); $('ctrlMenu').classList.toggle('hidden'); wake(); });
  addEventListener('click', e => { if (!$('ctrl').contains(e.target)) $('ctrlMenu').classList.add('hidden'); });
  $('ctrlMenu').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.a;
    $('ctrlMenu').classList.add('hidden');
    if (a === 'full') toggleFull();
    if (a === 'music') handle({ t: 'music', on: !SFX.musicOn });
    if (a === 'help') $('help').classList.toggle('hidden');
    if (a === 'stop') stopApp();
  });
  function stopApp() {
    SFX.stopSong(); SFX.heartbeatStop(); SFX.suspend();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    $('ovStop').classList.remove('hidden'); $('ctrl').classList.add('hidden');
    try { window.close(); } catch (e) {}
  }
  $('stopResume').addEventListener('click', () => {
    $('ovStop').classList.add('hidden'); $('ctrl').classList.remove('hidden');
    SFX.resume(); toggleFull(); wake();
  });
  document.addEventListener('fullscreenchange', ctrlLabels);
  wake();

  /* ---------- opstarten ---------- */
  buildBoard(); buildMachine(); FX.sparkles(); renderAll(); renderPair();
  startLink();
  // geluid laden mag pas na een klik (regels van de browser), dus eerst de knop
  $('loadbar').querySelector('i').style.width = '100%';
  $('startBtn').classList.remove('hidden');
  $('startBtn').addEventListener('click', async () => {
    $('startBtn').textContent = 'Geluid laden…'; $('startBtn').disabled = true;
    $('loadbar').querySelector('i').style.width = '0';
    SFX.init();
    toggleFull();
    keepAwake();
    await Promise.all([SFX.preload(p => { $('loadbar').querySelector('i').style.width = Math.round(p * 100) + '%'; }), SFX.loadMusic()]);
    if (S.music === false) SFX.setMusic(false);
    SFX.startMusic();
    SFX.ding();
    audioOn = true;
    $('ovStart').classList.add('hidden');
    renderAll();
    toast('Menu en afsluiten: beweeg de muis, knop rechtsboven');
  });
})();
