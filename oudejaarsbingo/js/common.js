/* Oudejaarsbingo: gedeelde code voor tv en bingomaster */
const BINGO = {
  LETTERS: ['B', 'I', 'N', 'G', 'O'],
  COLORS: [
    { main: '#2f7bff', light: '#8fc0ff', dark: '#0b2f80' }, // B blauw
    { main: '#ff3b4e', light: '#ff9aa4', dark: '#7a0714' }, // I rood
    { main: '#d9dde8', light: '#ffffff', dark: '#6b7286' }, // N wit/zilver
    { main: '#21c45d', light: '#8ff0b1', dark: '#0a5a27' }, // G groen
    { main: '#ffc21a', light: '#ffe58f', dark: '#8a5a00' }, // O geel
  ],
  // Vaste opbouw: na "Volle kaart" gaan alle ballen terug en begint het opnieuw
  RULES: [
    { id: 'h', name: 'Horizontale lijn', short: 'Vijf op een rij, van links naar rechts', clip: 'r_h' },
    { id: 'v', name: 'Verticale lijn', short: 'Vijf op een rij, van boven naar beneden', clip: 'r_v' },
    { id: '2', name: 'Twee lijnen', short: 'Twee volle rijen, horizontaal of verticaal', clip: 'r_2' },
    { id: 'k', name: 'Volle kaart', short: 'Alle nummers op je kaart', clip: 'r_v_k' },
  ],
  PEER_PREFIX: 'oudejaarsbingo26-',
  letterIdx(n) { return Math.floor((n - 1) / 15); },
  letter(n) { return this.LETTERS[this.letterIdx(n)]; },
  color(n) { return this.COLORS[this.letterIdx(n)]; },
  label(n) { return this.letter(n) + '-' + n; },
  newCode() {
    const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    let c = '';
    for (let i = 0; i < 4; i++) c += a[Math.floor(Math.random() * a.length)];
    return c;
  },
  baseUrl() {
    return location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '');
  },
};

/* Bal als HTML (gebruikt op tv en telefoon) */
function ballHTML(n, extraClass = '') {
  const c = BINGO.color(n);
  return `<div class="ball ${extraClass}" style="--c:${c.main};--cl:${c.light};--cd:${c.dark}">
    <div class="ball-face"><span class="ball-letter">${BINGO.letter(n)}</span><span class="ball-num">${n}</span></div>
    <div class="ball-shine"></div></div>`;
}

/* Kaartpatroon voor de bingoregel (5x5, midden is vrij) */
function patternHTML(ruleId) {
  let h = `<div class="pattern p-${ruleId}">`;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    h += `<i data-r="${r}" data-c="${c}" class="${r === 2 && c === 2 ? 'free' : ''}"></i>`;
  }
  return h + '</div>';
}

/* Laat het patroon bewegen zodat iedereen snapt wat telt */
function animatePattern(el, ruleId) {
  if (!el) return () => {};
  const cells = [...el.querySelectorAll('i')];
  let step = 0;
  const frames = {
    h: [0, 1, 2, 3, 4].map(r => cells.filter(x => +x.dataset.r === r)),
    v: [0, 1, 2, 3, 4].map(c => cells.filter(x => +x.dataset.c === c)),
    '2': [[0, 'r', 3, 'r'], [1, 'c', 4, 'c'], [4, 'r', 2, 'c'], [1, 'r', 3, 'r'], [0, 'c', 2, 'r']].map(([a, ta, b, tb]) =>
      cells.filter(x => (ta === 'r' ? +x.dataset.r === a : +x.dataset.c === a) || (tb === 'r' ? +x.dataset.r === b : +x.dataset.c === b))),
    k: [cells],
  }[ruleId] || [cells];
  const tick = () => {
    cells.forEach(x => x.classList.remove('on'));
    frames[step % frames.length].forEach(x => x.classList.add('on'));
    step++;
  };
  tick();
  const id = setInterval(tick, 900);
  return () => clearInterval(id);
}

/* Scherm aan laten (laptop en telefoon) */
let wakeLock = null;
async function keepAwake() {
  try {
    if ('wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
      document.addEventListener('visibilitychange', async () => {
        if (document.visibilityState === 'visible') {
          try { wakeLock = await navigator.wakeLock.request('screen'); } catch (e) {}
        }
      });
    }
  } catch (e) {}
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

/* ---------- Verbinding tv <-> telefoon ----------
   Via twee openbare MQTT-servers tegelijk (over gewone https/websocket),
   zodat het op elk netwerk werkt, ook als één server hapert.
   Berichten krijgen een id, zodat dubbele (via beide servers) maar één keer tellen. */
const LINK_BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
function createLink({ code, role, onMessage, onStatus }) {
  const params = new URLSearchParams(location.search);
  const base = 'oudejaarsbingo26/' + code;
  const inTopic = base + (role === 'tv' ? '/to-tv' : '/to-master');
  const outTopic = base + (role === 'tv' ? '/to-master' : '/to-tv');
  const stateTopic = base + '/state';
  const seen = new Set();
  const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const deliver = raw => {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || !m.id || seen.has(m.id)) return;
    seen.add(m.id); if (seen.size > 500) seen.delete(seen.values().next().value);
    onMessage(m.d);
  };

  // Testmodus zonder internet: tv en telefoon als twee tabbladen in dezelfde browser
  if (params.has('local')) {
    const bc = new BroadcastChannel('oudejaarsbingo-local-' + code);
    bc.onmessage = e => { if (e.data && e.data.to === role) deliver(e.data.raw); };
    setTimeout(() => onStatus && onStatus(1, 1), 50);
    return {
      send(d) { bc.postMessage({ to: role === 'tv' ? 'master' : 'tv', raw: JSON.stringify({ id: rid(), d }) }); },
      sendState(d) { this.send(d); },
      close() { bc.close(); },
    };
  }

  const urls = params.get('broker') ? params.get('broker').split(',') : LINK_BROKERS;
  const clients = urls.map(url => {
    const c = mqtt.connect(url, {
      clientId: 'ojb_' + role + '_' + rid(), clean: true, keepalive: 20,
      reconnectPeriod: 2000, connectTimeout: 8000, protocolVersion: 4,
    });
    c.on('connect', () => {
      c.subscribe(role === 'tv' ? [inTopic] : [inTopic, stateTopic], { qos: 0 });
      report();
    });
    ['close', 'offline', 'error', 'reconnect'].forEach(ev => c.on(ev, report));
    c.on('message', (topic, payload) => deliver(payload.toString()));
    return c;
  });
  function report() { onStatus && onStatus(clients.filter(c => c.connected).length, clients.length); }
  function publish(topic, d, retain) {
    const raw = JSON.stringify({ id: rid(), d });
    clients.forEach(c => { if (c.connected) c.publish(topic, raw, { qos: 0, retain: !!retain }); });
  }
  return {
    send(d) { publish(outTopic, d, false); },
    sendState(d) { publish(stateTopic, d, true); }, // laatste stand blijft klaarstaan voor een telefoon die (opnieuw) verbindt
    close() { clients.forEach(c => c.end(true)); },
    get up() { return clients.filter(c => c.connected).length; },
  };
}
