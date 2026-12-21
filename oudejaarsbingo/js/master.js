/* Oudejaarsbingo: bediening voor de bingomaster (telefoon) */
(() => {
  const $ = id => document.getElementById(id);
  const CODE_KEY = 'oudejaarsbingo_code';
  let code = (new URLSearchParams(location.search).get('code') || localStorage.getItem(CODE_KEY) || '').toUpperCase();
  let link = null, connected = false, lastPong = 0, connecting = false, serversUp = 0, connectStart = 0, lastSeq = 0;
  let S = null;          // spelstand van de tv
  let sel = null;        // gekozen nummer
  let view = null;       // tijdelijke schermen: 'pickName'

  /* ---------- verbinding (via internet, zie createLink in common.js) ---------- */
  function connect() {
    if (!code) return render();
    localStorage.setItem(CODE_KEY, code);
    if (link) link.close();
    S = null; lastSeq = 0; connected = false; connecting = true; connectStart = Date.now(); serversUp = 0;
    link = createLink({
      code, role: 'master',
      onStatus: up => { serversUp = up; if (up) link.send({ t: 'ping' }); render(); },
      onMessage: d => {
        if (!d || !d.t) return;
        if (d.t === 'pong') alive();
        if (d.t === 'state' && d.s) {
          if (d.s.seq && d.s.seq < lastSeq) return; // ouder bericht via de andere server
          lastSeq = d.s.seq || lastSeq;
          S = d.s; if (S.drawn.includes(sel)) sel = null;
          render();
        }
      },
    });
    render();
  }
  function alive() {
    lastPong = Date.now();
    if (!connected) { connected = true; connecting = false; keepAwake(); vibrate(40); toast('Verbonden met de tv!'); render(); }
  }
  setInterval(() => {
    if (!link || !code) return;
    link.send({ t: 'ping' });
    if (connected && Date.now() - lastPong > 12000) { connected = false; connecting = true; connectStart = Date.now(); toast('Verbinding met de tv kwijt, opnieuw zoeken…'); render(); }
    else if (!connected) render(); // statusregel bijwerken
  }, 3000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && link) link.send({ t: 'ping' }); });

  function send(cmd) {
    if (!connected || !link) { toast('Niet verbonden met de tv'); return false; }
    link.send(cmd); vibrate(25); return true;
  }
  function vibrate(ms) { if (navigator.vibrate) navigator.vibrate(ms); }

  /* ---------- weergave ---------- */
  const app = $('app'), bottom = $('bottom');
  let stopPat = () => {};
  function ruleBar() {
    return `<div class="panel rulebar"><div id="pat">${patternHTML(S.rule.id)}</div><div><span>Spelregel nu</span><b>${S.rule.name}</b><span>Spel ${S.game} · ronde ${S.round} · ${S.drawn.length} ballen</span></div></div>`;
  }
  function colsHead(i) { const c = BINGO.COLORS[i]; return `style="--c:${c.main};--cl:${c.light};--cd:${c.dark}"`; }

  function render() {
    stopPat();
    document.body.classList.remove('fit');
    $('dot').classList.toggle('ok', connected);
    $('sub').textContent = connected ? `Verbonden met tv · code ${code}` : connecting ? 'Tv zoeken…' : 'Niet verbonden';
    bottom.classList.add('hidden'); bottom.innerHTML = '';

    if (!code || !connected || !S) return renderConnect();
    if (!S) { app.innerHTML = '<div class="panel"><h2>Verbinden…</h2><p>Even geduld.</p></div>'; return; }

    if (view === 'pickName') return renderPickName();

    switch (S.phase) {
      case 'ready': return renderReady();
      case 'playing': return renderPlaying();
      case 'check': return renderCheck();
      case 'win': return renderWin();
      case 'false': case 'karaoke': return renderKaraoke();
    }
  }
  function afterRender() { const p = document.querySelector('#pat .pattern'); if (p) stopPat = animatePattern(p, S.rule.id); }

  function statusText() {
    if (!connecting) return '';
    const secs = (Date.now() - connectStart) / 1000;
    if (!serversUp) return secs > 10 ? '&#9888;&#65039; Geen internet? Controleer de wifi of mobiele data.' : 'Verbinden met internet…';
    if (connected && !S) return 'Spelstand ophalen…';
    return secs > 8 ? `&#9888;&#65039; Tv met code <b>${esc(code)}</b> niet gevonden. Staat het tv-scherm open en klopt de code?` : 'Tv zoeken…';
  }
  function renderConnect() {
    const typing = document.activeElement && document.activeElement.id === 'codeIn';
    if (typing && document.querySelector('.status-line')) { document.querySelector('.status-line').innerHTML = statusText(); return; }
    app.innerHTML = `
      <div class="panel" style="text-align:center">
        <h2 class="gold-text" style="font-size:2rem">Oudejaarsbingo</h2>
        <p>Typ de code die op de tv staat</p>
        <input type="text" class="codeinput" id="codeIn" maxlength="4" value="${esc(code)}" autocomplete="off" autocapitalize="characters">
        <button class="btn btn-gold bigbtn" id="goBtn">Verbinden</button>
        <div class="status-line">${statusText()}</div>
      </div>
      <div class="panel"><p>Tip: scan de QR-code op de tv met je camera, dan gaat het vanzelf.</p></div>`;
    $('goBtn').onclick = () => { code = $('codeIn').value.trim().toUpperCase(); if (code.length === 4) connect(); else toast('De code heeft 4 tekens'); };
  }

  function renderReady() {
    app.innerHTML = `
      <div class="panel"><h2>Klaar voor de start</h2>
        <p>Vul eventueel de namen van de spelers in. Dan kun je bij een bingo met één tik kiezen wie het is, en staat de naam groot op de tv.</p>
        <div class="chips">${(S.players || []).map(p => `<span class="chip">${esc(p)}</span>`).join('') || '<span class="mutedsmall">Nog geen namen</span>'}</div>
        <button class="btn bigbtn" id="namesBtn">&#9999;&#65039; Namen invullen</button>
      </div>
      <div class="panel"><h2>Opbouw van de rondes</h2>
        <p>1. Horizontale lijn &rarr; 2. Verticale lijn &rarr; 3. Twee lijnen &rarr; 4. Volle kaart. Daarna gaan alle ballen terug en begint het opnieuw.</p>
      </div>
      <button class="btn btn-gold bigbtn" id="startBtn" style="font-size:1.6rem;padding:22px">&#127881; Start de bingo!</button>`;
    $('namesBtn').onclick = openNames;
    $('startBtn').onclick = () => send({ t: 'start' });
  }

  function renderPlaying() {
    const drawn = new Set(S.drawn), last = S.drawn[S.drawn.length - 1];
    let g = '<div class="grid">';
    for (let i = 0; i < 5; i++) g += `<div class="ghead" ${colsHead(i)}>${BINGO.LETTERS[i]}</div>`;
    for (let r = 1; r <= 15; r++) for (let c = 0; c < 5; c++) {
      const n = c * 15 + r;
      g += `<button class="num ${drawn.has(n) ? 'drawn' : ''} ${n === last ? 'last' : ''} ${n === sel ? 'sel' : ''}" data-n="${n}" ${colsHead(c)}>${n}</button>`;
    }
    g += '</div>';
    document.body.classList.add('fit');
    app.innerHTML = `<div class="strip"><b>${S.rule.name}</b><span>${S.drawn.length} ballen · tik het nummer uit de molen</span></div>` + g;
    app.querySelectorAll('.num').forEach(b => b.onclick = () => {
      const n = +b.dataset.n;
      if (drawn.has(n)) { toast(`${BINGO.label(n)} is al getrokken`); return; }
      sel = sel === n ? null : n; vibrate(10); render();
    });
    bottom.classList.remove('hidden');
    bottom.innerHTML = `
      <div class="row">
        <button class="btn" id="undoBtn" ${S.drawn.length ? '' : 'disabled'}>&#8630; Terug</button>
        <button class="btn btn-gold" id="sendBtn" ${sel ? '' : 'disabled'}>${sel ? ballHTML(sel) + ' Toon ' + BINGO.label(sel) : 'Kies een nummer'}</button>
      </div>
      <div class="row"><button class="btn btn-pink" id="bingoBtn">&#127881; BINGO GEROEPEN</button></div>`;
    $('sendBtn').onclick = () => { if (sel && send({ t: 'draw', n: sel })) { sel = null; render(); } };
    $('undoBtn').onclick = () => {
      if (!S.drawn.length) return;
      if (confirm(`Laatste bal ${BINGO.label(S.drawn[S.drawn.length - 1])} terugnemen?`)) send({ t: 'undo' });
    };
    $('bingoBtn').onclick = () => {
      if (S.players && S.players.length) { view = 'pickName'; render(); }
      else send({ t: 'bingo', name: '' });
    };
    afterRender();
  }

  function renderPickName() {
    app.innerHTML = `<div class="panel"><h2>Wie roept bingo?</h2>
      <div class="chips">${S.players.map((p, i) => `<button class="chip" data-i="${i}">${esc(p)}</button>`).join('')}</div>
      <button class="btn bigbtn" id="noName">Zonder naam</button>
      <button class="btn bigbtn" id="backBtn">Annuleren</button></div>`;
    app.querySelectorAll('.chip').forEach(b => b.onclick = () => { view = null; send({ t: 'bingo', name: S.players[+b.dataset.i] }); });
    $('noName').onclick = () => { view = null; send({ t: 'bingo', name: '' }); };
    $('backBtn').onclick = () => { view = null; render(); };
  }

  function renderCheck() {
    const byCol = [[], [], [], [], []];
    S.drawn.forEach(n => byCol[BINGO.letterIdx(n)].push(n));
    byCol.forEach(c => c.sort((a, b) => a - b));
    app.innerHTML = ruleBar() + `
      <div class="panel"><h2>&#128269; Controleer de kaart</h2>
        <p>${S.checkName ? `<b style="color:var(--gold)">${esc(S.checkName)}</b> roept bingo.` : 'Er is bingo geroepen.'}
        Laat de nummers voorlezen en kijk of ze hieronder staan. Geldt voor: <b>${S.rule.name}</b>. Het middelste vakje is vrij.</p>
        <div class="drawnByCol">${byCol.map((c, i) => `<div class="col"><div class="ghead" ${colsHead(i)}>${BINGO.LETTERS[i]}</div>${c.map(n => `<div class="n" ${colsHead(i)}>${n}</div>`).join('')}</div>`).join('')}</div>
      </div>`;
    bottom.classList.remove('hidden');
    bottom.innerHTML = `
      <div class="row"><button class="btn btn-green" id="okBtn">&#9989; Klopt!</button><button class="btn btn-red" id="falseBtn">&#10060; Valse bingo</button></div>
      <div class="row"><button class="btn" id="cancelBtn">Per ongeluk, ga verder</button></div>`;
    $('okBtn').onclick = () => send({ t: 'verdict', ok: true });
    $('falseBtn').onclick = () => send({ t: 'verdict', ok: false });
    $('cancelBtn').onclick = () => send({ t: 'cancel' });
    afterRender();
  }

  function renderWin() {
    const isFull = S.rule.id === 'k';
    app.innerHTML = ruleBar() + `
      <div class="panel" style="text-align:center"><h2 class="gold-text" style="font-size:2.2rem">&#127881; BINGO! &#127881;</h2>
        <p>${S.checkName ? esc(S.checkName) + ' mag' : 'De winnaar mag'} een cadeautje uitzoeken. Druk daarna op de knop hieronder.</p></div>
      <button class="btn btn-gold bigbtn" id="nextBtn">${isFull ? '&#128260; Nieuw spel: alle ballen terug' : `&#9654; Doorspelen: ${S.nextRule.name}`}</button>
      <button class="btn bigbtn" id="sameBtn">&#127873; Nog een prijs op ${S.rule.name.toLowerCase()}</button>
      ${isFull ? '' : '<button class="btn bigbtn" id="newBtn">&#128260; Nieuw spel: alle ballen terug</button>'}
      <p class="mutedsmall">Doorspelen = iedereen houdt zijn kaart, de getrokken ballen blijven gelden.</p>`;
    $('nextBtn').onclick = () => send({ t: 'next', mode: 'auto' });
    $('sameBtn').onclick = () => send({ t: 'next', mode: 'same' });
    if (!isFull) $('newBtn').onclick = () => send({ t: 'next', mode: 'new' });
    afterRender();
  }

  function renderKaraoke() {
    app.innerHTML = `<div class="panel" style="text-align:center"><h2 style="font-size:2rem">&#127908; Strafliedje!</h2>
      <p>${S.checkName ? esc(S.checkName) + ' moet' : 'De valse bingoroeper moet'} zingen. De tekst staat op de tv. Na het liedje gaat het spel vanzelf verder.</p></div>
      <button class="btn btn-gold bigbtn" id="doneBtn">&#128079; Klaar (applaus en verder)</button>`;
    $('doneBtn').onclick = () => send({ t: 'karaokeDone' });
  }

  /* ---------- menu ---------- */
  function openSheet(html) { $('sheetInner').innerHTML = html; $('sheet').classList.remove('hidden'); }
  function closeSheet() { $('sheet').classList.add('hidden'); }
  $('sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
  function openNames() {
    openSheet(`<h3>Namen van de spelers</h3><p class="mutedsmall">Eén naam per regel (of met komma's).</p>
      <textarea id="namesIn">${esc((S && S.players || []).join('\n'))}</textarea>
      <button class="btn btn-gold" id="saveNames">Opslaan</button><button class="btn" id="closeS">Sluiten</button>`);
    $('saveNames').onclick = () => {
      const list = $('namesIn').value.split(/[\n,]/).map(x => x.trim()).filter(Boolean);
      send({ t: 'players', list }); closeSheet();
    };
    $('closeS').onclick = closeSheet;
  }
  $('menuBtn').onclick = () => {
    openSheet(`<h3>Menu</h3>
      <button class="btn" id="mNames">&#9999;&#65039; Namen van de spelers</button>
      <button class="btn" id="mMusic">${S && S.music === false ? '&#127925; Muziek aanzetten' : '&#128263; Muziek uitzetten'}</button>
      <button class="btn" id="mWelkom">&#128226; Welkomstwoord afspelen</button>
      <button class="btn btn-gold" id="mNY">&#127878; Gelukkig nieuwjaar! (vuurwerk)</button>
      <button class="btn" id="mNew">&#128260; Nieuw spel: alle ballen terug</button>
      <button class="btn" id="mCode">&#128279; Andere tv-code</button>
      <button class="btn btn-red" id="mReset">&#9888;&#65039; Alles wissen en opnieuw</button>
      <button class="btn" id="closeS">Sluiten</button>`);
    $('mNames').onclick = openNames;
    $('mMusic').onclick = () => { send({ t: 'music', on: S && S.music === false }); closeSheet(); };
    $('mWelkom').onclick = () => { send({ t: 'welkom' }); closeSheet(); };
    $('mNY').onclick = () => { send({ t: 'newyear' }); closeSheet(); };
    $('mNew').onclick = () => { if (confirm('Alle ballen terug en opnieuw beginnen met een horizontale lijn?')) send({ t: 'newgame' }); closeSheet(); };
    $('mCode').onclick = () => { closeSheet(); code = ''; connected = false; connecting = false; S = null; if (link) link.close(); link = null; localStorage.removeItem(CODE_KEY); render(); };
    $('mReset').onclick = () => { if (confirm('Echt alles wissen? Ook de getrokken ballen en de namen.')) send({ t: 'reset' }); closeSheet(); };
    $('closeS').onclick = closeSheet;
  };

  let toastT;
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); t.style.opacity = 1;
    clearTimeout(toastT); toastT = setTimeout(() => { t.style.opacity = 0; setTimeout(() => t.classList.add('hidden'), 300); }, 2600);
  }

  render();
  if (code) connect();
})();
