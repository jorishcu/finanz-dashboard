/* Diagramme als SVG, ohne fremde Bibliothek. Farben kommen aus css/app.css. */
(function (g) {
  'use strict';
  const FD = (g.FD = g.FD || {});
  const h = FD.h;

  const ticks = (lo, hi, n) => {
    if (hi <= lo) hi = lo + 100;
    const roh = (hi - lo) / n, p = Math.pow(10, Math.floor(Math.log10(roh))), step = [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => x >= roh);
    const out = [];
    for (let v = Math.floor(lo / step) * step; v < hi + step * 0.999; v += step) out.push(Math.round(v));
    return { list: out, lo: out[0], hi: out[out.length - 1], step };
  };
  const zahl = (cent) => FD.num(cent / 100, 0);

  // Zeichnet neu, sobald sich die Breite ändert
  const mount = (hoehe, draw) => {
    const box = h('div', { class: 'chart', css: { 'min-height': hoehe + 'px' } });
    let last = 0;
    new ResizeObserver(() => { const w = Math.floor(box.clientWidth); if (w > 40 && w !== last) { last = w; box.replaceChildren(...draw(w, box)); } }).observe(box);
    return box;
  };

  const tip = () => {
    const el = h('div', { class: 'tip', role: 'status', hidden: true });
    return {
      el,
      zeig(x, w, titel, rows) {
        el.replaceChildren(h('b', null, titel), ...rows.map((r) => h('div', { class: 'tip-row' }, r.farbe && h('i', { class: 'strich', css: { '--c': r.farbe } }), h('strong', null, r.wert), h('span', null, r.name))));
        el.hidden = false;
        const b = el.offsetWidth;
        el.style.setProperty('left', Math.max(4, Math.min(w - b - 4, x > w / 2 ? x - b - 14 : x + 14)) + 'px');
      },
      weg() { el.hidden = true; },
    };
  };

  // Gemeinsame Zeitachse: wenige Monatsmarken
  const zeitachse = (days, x, w, y, links) => {
    const von = FD.iso(days[0]), bis = FD.iso(days[days.length - 1]);
    const ms = [];
    for (let m = FD.addMonths(von.slice(0, 7), 1); m <= bis.slice(0, 7); m = FD.addMonths(m, 1)) ms.push(m);
    if (ms.length < 2) return [0, days.length - 1].map((i) => h('text', { x: x(days[i]), y, 'text-anchor': i ? 'end' : 'start' }, FD.dShort(FD.iso(days[i]))));
    const jede = Math.ceil(ms.length / Math.max(2, Math.floor((w - links) / 62)));
    return ms.filter((_, i) => (ms.length - 1 - i) % jede === 0).map((m) => {
      const px = x(FD.day(m + '-01'));
      return h('text', { x: Math.min(px, w - 18), y, 'text-anchor': 'middle' }, m.endsWith('-01') || ms.length > 14 ? FD.dMonYear(m) : FD.dMonShort(m));
    });
  };

  // Fadenkreuz für Maus, Finger und Pfeiltasten
  const kreuz = (svg, box, n, xi, zeig, weg) => {
    let i = n - 1;
    const an = (k) => { i = Math.max(0, Math.min(n - 1, k)); zeig(i); };
    const naechster = (e) => {
      const px = e.clientX - svg.getBoundingClientRect().left;
      let b = 0;
      for (let k = 1; k < n; k++) if (Math.abs(xi(k) - px) < Math.abs(xi(b) - px)) b = k;
      an(b);
    };
    svg.addEventListener('pointermove', naechster);
    svg.addEventListener('pointerdown', naechster);
    svg.addEventListener('pointerleave', weg);
    svg.addEventListener('focus', () => svg.matches(':focus-visible') && an(i));
    svg.addEventListener('blur', weg);
    svg.addEventListener('keydown', (e) => {
      const s = { ArrowLeft: -1, ArrowRight: 1, PageUp: -10, PageDown: 10 }[e.key];
      if (s) { e.preventDefault(); an(i + s); }
      if (e.key === 'Escape') weg();
    });
  };

  /* Pegel: Gesamtvermögen als Wasserstand, die Achse ist eine Pegellatte. */
  FD.pegel = (v) => mount(260, (w) => {
    const H = 260, unten = 24, latte = 18, zahlen = 52, R = w - latte - zahlen, oben = 14, B = H - unten;
    const min = Math.min(...v.summe), max = Math.max(...v.summe), luft = Math.max((max - min) * 0.15, 5000);
    const t = ticks(min - luft, max + luft * 0.3, 4);
    const x = (d) => ((d - v.days[0]) / (v.days[v.days.length - 1] - v.days[0])) * R;
    const y = (c) => oben + (1 - (c - t.lo) / (t.hi - t.lo)) * (B - oben);
    const pts = v.summe.map((s, i) => `${x(v.days[i]).toFixed(1)},${y(s).toFixed(1)}`);
    const T = tip(), letzter = v.summe.length - 1;
    const linie = h('line', { class: 'faden', y1: oben, y2: B, hidden: true }), punkt = h('circle', { class: 'pegel-punkt', r: 5, cx: x(v.days[letzter]), cy: y(v.summe[letzter]) });
    // Pegellatte: je Teilung fünf versetzte Felder
    const felder = [];
    const f = (y(t.lo) - y(t.lo + t.step)) / 5, anz = Math.round((t.hi - t.lo) / t.step) * 5;
    for (let k = 0; k < anz; k++) felder.push(h('rect', { class: 'latte-feld', x: R + (k % 2 ? latte / 2 : 0), y: B - (k + 1) * f, width: latte / 2, height: f }));
    const svg = h('svg', { width: w, height: H, viewBox: `0 0 ${w} ${H}`, tabindex: 0, role: 'img', 'aria-label': `Gesamtvermögen von ${FD.eur0(v.summe[0])} am ${FD.dDate(FD.iso(v.days[0]))} bis ${FD.eur0(v.summe[letzter])} am ${FD.dDate(FD.iso(v.days[letzter]))}` },
      t.list.map((c) => h('line', { class: 'pegel-gitter', x1: 0, x2: R, y1: y(c), y2: y(c) })),
      h('path', { class: 'wasser', d: `M0,${B} L${pts.join(' L')} L${R},${B} Z` }),
      h('path', { class: 'wasserlinie', d: 'M' + pts.join(' L') }),
      h('rect', { class: 'latte', x: R, y: oben, width: latte, height: B - oben }), felder,
      t.list.map((c) => h('text', { class: 'pegel-zahl', x: w - zahlen + 7, y: y(c) + 4 }, zahl(c))),
      zeitachse(v.days, x, R, H - 6, 0), linie, punkt);
    kreuz(svg, null, v.days.length, (i) => x(v.days[i]), (i) => {
      const px = x(v.days[i]);
      linie.removeAttribute('hidden'); linie.setAttribute('x1', px); linie.setAttribute('x2', px);
      punkt.setAttribute('cx', px); punkt.setAttribute('cy', y(v.summe[i]));
      T.zeig(px, w, FD.dDate(FD.iso(v.days[i])), [{ wert: FD.eur(v.summe[i]), name: 'gesamt' }]);
    }, () => { linie.setAttribute('hidden', ''); punkt.setAttribute('cx', x(v.days[letzter])); punkt.setAttribute('cy', y(v.summe[letzter])); T.weg(); });
    return [svg, T.el];
  });

  /* Gestapelte Flächen: woraus das Vermögen besteht */
  FD.schichten = (v, farbe) => mount(300, (w) => {
    const H = 300, links = 56, oben = 10, B = H - 26, n = v.days.length;
    const auf = v.days.map(() => 0), ab = v.days.map(() => 0);
    const S = v.teile.map((t) => ({ t, a: t.werte.map((c, i) => { const u = c >= 0 ? auf : ab, von = u[i]; u[i] += c; return [von, u[i]]; }) }));
    const tk = ticks(Math.min(0, ...ab), Math.max(...auf, 100), 4);
    const x = (d) => links + ((d - v.days[0]) / (v.days[n - 1] - v.days[0])) * (w - links - 2);
    const y = (c) => oben + (1 - (c - tk.lo) / (tk.hi - tk.lo)) * (B - oben);
    const T = tip(), linie = h('line', { class: 'faden', y1: oben, y2: B, hidden: true });
    const svg = h('svg', { width: w, height: H, viewBox: `0 0 ${w} ${H}`, tabindex: 0, role: 'img', 'aria-label': 'Verlauf des Vermögens nach Konten. Mit den Pfeiltasten durch die Tage gehen.' },
      tk.list.map((c) => [h('line', { class: c === 0 ? 'null' : 'gitter', x1: links, x2: w, y1: y(c), y2: y(c) }), h('text', { x: links - 8, y: y(c) + 4, 'text-anchor': 'end' }, zahl(c))]),
      S.map(({ t, a }) => h('path', { class: 'schicht', css: { '--c': farbe(t.id) }, d: 'M' + a.map((p, i) => `${x(v.days[i]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(' L') + ' L' + a.map((p, i) => `${x(v.days[i]).toFixed(1)},${y(p[0]).toFixed(1)}`).reverse().join(' L') + ' Z' })),
      zeitachse(v.days, x, w, H - 6, links), linie);
    kreuz(svg, null, n, (i) => x(v.days[i]), (i) => {
      const px = x(v.days[i]);
      linie.removeAttribute('hidden'); linie.setAttribute('x1', px); linie.setAttribute('x2', px);
      T.zeig(px, w, FD.dDate(FD.iso(v.days[i])), [...v.teile.slice().reverse().map((t) => ({ farbe: farbe(t.id), wert: FD.eur0(t.werte[i]), name: t.name })), { wert: FD.eur0(v.summe[i]), name: 'gesamt' }]);
    }, () => { linie.setAttribute('hidden', ''); T.weg(); });
    return [svg, T.el];
  });

  /* Einnahmen und Ausgaben je Monat, Klick wählt den Monat */
  FD.saeulen = (monate, gewaehlt, waehle) => mount(230, (w) => {
    const platz = Math.max(3, Math.floor((w - 56) / 44)), L = monate.slice(-Math.min(12, platz));
    const H = 230, links = 56, oben = 10, B = H - 26;
    const tk = ticks(Math.min(0, ...L.flatMap((m) => [m.ein, m.aus])), Math.max(...L.flatMap((m) => [m.ein, m.aus]), 100), 4);
    const y = (c) => oben + (1 - (c - tk.lo) / (tk.hi - tk.lo)) * (B - oben), band = (w - links) / L.length, b = Math.min(16, band * 0.32);
    const T = tip();
    const saeule = (cls, x0, c) => {
      const a = y(Math.max(0, c)), z = y(Math.min(0, c)), r = Math.min(4, (z - a) / 2, b / 2);
      if (z - a < 0.5) return null;
      return h('path', { class: cls, d: c >= 0 ? `M${x0},${z} V${a + r} Q${x0},${a} ${x0 + r},${a} H${x0 + b - r} Q${x0 + b},${a} ${x0 + b},${a + r} V${z} Z` : `M${x0},${a} V${z - r} Q${x0},${z} ${x0 + r},${z} H${x0 + b - r} Q${x0 + b},${z} ${x0 + b},${z - r} V${a} Z` });
    };
    const svg = h('svg', { width: w, height: H, viewBox: `0 0 ${w} ${H}`, role: 'group', 'aria-label': 'Einnahmen und Ausgaben je Monat' },
      tk.list.map((c) => [h('line', { class: c === 0 ? 'null' : 'gitter', x1: links, x2: w, y1: y(c), y2: y(c) }), h('text', { x: links - 8, y: y(c) + 4, 'text-anchor': 'end' }, zahl(c))]),
      L.map((m, i) => {
        const x0 = links + i * band, mitte = x0 + band / 2;
        const zeig = () => T.zeig(mitte, w, FD.dMonth(m.ym), [{ farbe: 'var(--ein)', wert: FD.eur(m.ein), name: 'Einnahmen' }, { farbe: 'var(--aus)', wert: FD.eur(m.aus), name: 'Ausgaben' }, { wert: FD.eurSign(m.ein - m.aus), name: 'übrig' }]);
        const geh = () => waehle(m.ym);
        return h('g', { class: 'monat' + (m.ym === gewaehlt ? ' an' : ''), tabindex: 0, role: 'button', 'aria-pressed': String(m.ym === gewaehlt), 'aria-label': `${FD.dMonth(m.ym)}: Einnahmen ${FD.eur0(m.ein)}, Ausgaben ${FD.eur0(m.aus)}`, onpointerenter: zeig, onfocus: zeig, onpointerleave: T.weg, onblur: T.weg, onclick: geh, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); geh(); } } },
          h('rect', { class: 'feld', x: x0 + 1, y: 0, width: band - 2, height: H, rx: 4 }),
          saeule('s-ein', mitte - b - 1, m.ein), saeule('s-aus', mitte + 1, m.aus),
          h('text', { x: mitte, y: H - 8, 'text-anchor': 'middle' }, FD.dMonShort(m.ym)));
      }));
    return [svg, T.el];
  });
})(globalThis);
