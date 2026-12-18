const M = Modifier, P = ColorProvider, { Normal, SemiBold, Bold } = FontWeight, HOUR = 3600000, DAY = 86400000;
const K = { ground: P("#0B0A2A", "#06051A"), ink: P("#F4F2FF", "#F4F2FF"), soft: P("#B9B4DE", "#B9B4DE"), muted: P("#A19BC9", "#A19BC9"), box: P("#1B1650", "#17134A"), line: P("#5B5699", "#5B5699"), accent: P("#46E6FF", "#46E6FF"), track: P("#2A2660", "#2A2660") };   // the colors of the Dagplanner: deep night blue, cyan accent
// SYSTEM
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));
const text = v => (typeof v === "string" ? v.trim() : "");
const heroSize = (value, room, most = 34) => [48, 34, 28].find(s => s <= most && [...String(value)].reduce((w, c) => w + (/[a-z .,:]/.test(c) ? 0.52 : c > '\u2E7F' ? 1 : 0.6), 0) * s <= room * 0.92) ?? 20;
const well = (K, m, ...kids) => Column(m.background(K.box, RoundedCornerShape(16)).padding({ horizontal: 14, vertical: 12 }), ...kids);
const tile = (K, icon) => Box(M.size(36).background(K.ground, RoundedCornerShape(12)), { contentAlignment: Alignment.Center }, Icon(icon, M.size(20), { tint: K.ink }));
// DATES
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
// The minute of the day in the phone's zone, and the times of the plan
const clock = (now, zone) => { const p = {}; for (const { type, value } of formatOf("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date(now))) p[type] = +value; return { min: p.hour * 60 + p.minute, sec: p.second }; };
const minOf = v => { const m = /^(\d{1,2}):(\d{2})$/.exec(text(v)); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };
const hm = m => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
const OLD = 2 * DAY + HOUR;
const view = ctx => {
  const s = ctx.state, now = clock(ctx.now, ctx.timeZone).min, fresh = s.at > 0 && dayOf(s.dag, ctx.timeZone) === dayOf(ctx.now, ctx.timeZone), items = fresh ? s.agenda : [];
  const cur = items.find(a => a.van <= now && a.tot > now), next = items.find(a => a.van > now), lead = cur || next || null, done = fresh && items.length > 0 && !lead;
  const list = lead ? [lead, ...items.filter(a => a !== lead && a.tot > now)] : [];
  const age = ctx.now - s.at, label = !s.at ? "Dagplanner" : !fresh ? (age >= OLD ? Math.floor(age / DAY) + " d oud" : "Dagplanner") : cur ? "Nu, tot" : next ? "Straks om" : "Vandaag";
  const hero = !s.at ? "Komt eraan" : !fresh ? "Geen plan" : cur ? hm(cur.tot) : next ? hm(next.van) : done ? "Klaar" : "Vrij";
  const note = !s.at ? "Eerste plan om 7:22" : !fresh ? "Nieuw plan om 7:22" : done ? "Alles gedaan" : "Geen afspraken";
  return { now, fresh, items, cur, next, lead, done, list, label, hero, note };
};
// The day as a lane: a block for each item at its time. What is over is pale, what comes is lit
const lane = (v, m) => {
  const it = v.items, track = Box(M.fillMaxWidth().height(12).background(K.track, CircleShape));
  if (!it.length) return Box(m.height(12).semantics({ contentDescription: "Geen afspraken" }), track, Box(M.width(24).height(12).background(K.accent, CircleShape)));
  const a = it[0].van, span = Math.max(60, Math.max(...it.map(i => i.tot)) - a), parts = []; let at = a;
  for (const i of it) {
    const from = Math.max(at, i.van), to = Math.max(from, i.tot);
    if (from > at) parts.push(Spacer(M.weight((from - at) / span)));
    if (to > from) parts.push(Box(M.weight(Math.max((to - from) / span, 0.04)).height(12).background(v.done || i.tot > v.now ? K.accent : K.line, CircleShape)));
    at = Math.max(at, to);
  }
  const left = it.filter(i => i.tot > v.now).length;
  return Box(m.height(12).semantics({ contentDescription: v.done ? "Alle afspraken geweest" : left + " van " + it.length + " afspraken nog te gaan" }), track, Row(M.fillMaxWidth(), parts));
};

widget = {
  initialState: { at: 0, dag: "", agenda: [], sport: "" }, refreshMinutes: 60,
  async load(ctx) {
    const d = storage.get("data", null), at = d && typeof d.at === "string" ? Date.parse(d.at) : NaN;
    ctx.state.at = isNaN(at) ? 0 : at;
    ctx.state.dag = d && /^\d{4}-\d{2}-\d{2}$/.test(text(d.dag)) ? text(d.dag) : "";
    ctx.state.agenda = (d && Array.isArray(d.agenda) ? d.agenda : []).filter(a => a && text(a.titel) && minOf(a.van) !== null).slice(0, 30)
      .map(a => { const van = minOf(a.van), tot = minOf(a.tot); return { van, tot: tot !== null && tot > van ? tot : Math.min(van + 60, 1439), titel: text(a.titel) }; }).sort((a, b) => a.van - b.van);
    ctx.state.sport = d ? text(d.sport) : "";
  },
  // A new picture at each start and end of an item, at midnight and when the data gets old
  timeline(ctx) {
    const c = clock(ctx.now, ctx.timeZone), v = view(ctx), at = m => ctx.now + ((m - c.min) * 60 - c.sec) * 1000 + 1000;
    const marks = [...new Set(v.items.flatMap(a => [a.van, a.tot]).filter(m => m > c.min))].sort((a, b) => a - b).slice(0, 50).map(at);
    const old = ctx.state.at ? [ctx.state.at + OLD, ctx.state.at + 3 * DAY].filter(t => t > ctx.now && t - ctx.now <= DAY) : [];
    return [...marks, at(1440), ...old].sort((a, b) => a - b).map(t => ({ at: t, state: {} }));
  },
  render(ctx) {
    const W = ctx.width, H = ctx.height, fs = ctx.fontScale, s = ctx.state, E = edge(ctx), v = view(ctx), narrow = W < 250, flat = H < 160, high = H >= 280, large = high && !narrow, side = !narrow && !high;
    const headW = large ? 110 : 92, listW = side ? W - 2 * E - headW - 16 : W - 2 * E, two = listW >= 260, middle = { verticalAlignment: Alignment.CenterVertically };
    const linesOf = (t, room, most) => { const x = String(t).length * 0.52 * 13 * fs / room, l = Math.ceil(x); return Math.min(most, Math.max(1, l + (x > 1 && l - x < 0.4 ? 1 : 0))); };
    const hs = heroSize(v.hero, narrow ? W - 2 * E : headW, flat || narrow && H < 190 ? 28 : 34);
    const label = say(v.label, 15, Normal, K.soft), hero = say(v.hero, hs, Bold, K.ink, M, { maxLines: 2, fontFeatureSettings: "tnum" });
    const headH = (22 + hs * 1.2 * (hs === 20 && narrow ? 2 : 1)) * fs;
    const extra = high && v.fresh && H >= 380 ? [s.sport && ["Training", s.sport]].filter(Boolean).map(([k, t]) => [k, t, linesOf(t, W - 2 * E - 28, 5)]) : [];
    const box = extra.length ? well(K, M.fillMaxWidth(), { verticalArrangement: Arrangement.spacedBy(8) }, extra.map(([k, t, l]) => Column({ verticalArrangement: Arrangement.spacedBy(4) }, say(k, 13, SemiBold, K.ink), say(t, 13, Normal, K.soft, M, { maxLines: l })))) : null;
    const boxH = extra.length ? 24 + extra.reduce((x, e) => x + (22 + e[2] * 17) * fs + 8, 0) + E : 0, ends = large && v.items.length > 0;
    // Rows: each as high as its own lines, and the k that show whole share the list
    const rows = v.list.map(a => { const first = v.lead === a, words = two || first ? a.titel : hm(a.van) + " " + a.titel, l = linesOf(first ? words + "  " : words, two ? listW - 92 : listW, 6); return { a, first, words, l, h: l * 17 + 12 }; });
    const room = (large ? H - E - Math.max(headH, 40) - 8 - boxH - 8 : side ? H - E - 8 : H - E - headH - 12 - 12 - 8 - boxH - 8) - 6;
    const bare = narrow && !high && rows.length > 0 && rows[0].h * fs > room, roomy = bare ? room + 24 : room;
    let k = 1; const sum = c => rows.slice(0, c).reduce((x, r) => x + r.h, 0) * fs; while (k < rows.length && sum(k + 1) <= roomy) k++;
    const share = sum(k) / fs || 1;
    const row = (i, r) => {
      const m = M.fillMaxWidth().fillParentMaxHeight(r.h / share), weight = r.first ? SemiBold : Normal;
      if (!two) return Box(m, { contentAlignment: Alignment.CenterStart }, say(r.words, 13, weight, K.ink, M, { maxLines: r.l }));
      return Row(m, { ...middle, horizontalArrangement: Arrangement.spacedBy(12) }, say(r.words, 13, weight, K.ink, M.weight(1), { maxLines: r.l }),
        say(r.first ? (v.cur ? "vanaf " + hm(r.a.van) : "tot " + hm(r.a.tot)) : hm(r.a.van), 13, Normal, r.first ? K.accent : K.muted, M, { fontFeatureSettings: "tnum" }));
    };
    const list = m => rows.length ? LazyColumn(m, itemsIndexed(rows, { key: (i, r) => r.a.van + "-" + i }, row))
      : narrow && !high ? Box(m, { contentAlignment: Alignment.CenterStart }, say(v.note, 13, Normal, K.soft, M, { maxLines: 3 }))
      : Row(m.background(K.box, RoundedCornerShape(16)).padding(12), { ...middle, horizontalArrangement: Arrangement.spacedBy(12, Alignment.CenterHorizontally) }, listW >= 200 ? tile(K, "calendar") : null, say(v.note, 13, Normal, K.ink, listW >= 200 ? M : M.weight(1), { maxLines: 4 }));
    const names = ends ? Row(M.fillMaxWidth().padding({ top: 4 }), { horizontalArrangement: Arrangement.SpaceBetween }, say(hm(v.items[0].van), 13, Normal, K.muted), say(hm(Math.max(...v.items.map(a => a.tot))), 13, Normal, K.muted)) : null;
    const flatWords = v.lead ? v.lead.titel : v.note;
    const body = flat
      ? Column(M.fillMaxSize().padding({ horizontal: E, vertical: 12 }), { verticalArrangement: Arrangement.Center },
        Row({ ...middle, horizontalArrangement: Arrangement.spacedBy(12) }, hero, say(flatWords, 13, SemiBold, K.ink, M.weight(1), { maxLines: 2 })), Spacer(M.height(8)), lane(v, M.fillMaxWidth()))
      : large
        ? Column(M.fillMaxSize().padding({ horizontal: E, top: E, bottom: 8 }),
          Row(M.fillMaxWidth(), { verticalAlignment: Alignment.Bottom, horizontalArrangement: Arrangement.spacedBy(16) }, Column(M.width(headW), label, Spacer(M.height(4)), hero), Column(M.weight(1).padding({ bottom: 4 }), lane(v, M.fillMaxWidth()), names)),
          Spacer(M.height(8)), list(M.weight(1).fillMaxWidth()), box, box ? Spacer(M.height(E - 8)) : null)
        : side
          ? Column(M.fillMaxSize().padding({ horizontal: E, top: E, bottom: 8 }),
            Row(M.weight(1).fillMaxWidth(), { horizontalArrangement: Arrangement.spacedBy(16) }, Column(M.width(headW).fillMaxHeight().padding({ bottom: E - 8 }), label, Spacer(M.height(4)), hero, Spacer(M.weight(1)), lane(v, M.fillMaxWidth())), list(M.weight(1).fillMaxHeight())))
          : Column(M.fillMaxSize().padding({ horizontal: E, top: E, bottom: 8 }), label, Spacer(M.height(4)), hero, bare ? null : Spacer(M.height(12)), bare ? null : lane(v, M.fillMaxWidth()), Spacer(M.height(8)),
            list(M.weight(1).fillMaxWidth()), box, box ? Spacer(M.height(E - 8)) : null);
    return MaterialTheme({ colorScheme: { primary: K.accent, onPrimary: K.ground } }, Surface({ color: K.ground, contentColor: K.ink }, body));
  },
};
