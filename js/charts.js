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
    return { list: out, lo: out[0], hi: out[out.length - 1] };
  };
  const zahl = (cent) => FD.num(cent / 100, 0);

  // Zeichnet neu, sobald sich die Breite ändert
  const mount = (hoehe, draw) => {
    const box = h('div', { class: 'chart', css: { 'min-height': hoehe + 'px' } });
    let last = 0;
    new ResizeObserver(() => { const w = Math.floor(box.clientWidth); if (w > 40 && w !== last) { last = w; box.replaceChildren(...draw(w)); } }).observe(box);
    return box;
  };

  /* Weiche Kurve ohne Überschwinger: Zwischen zwei Punkten verlässt sie nie deren Wertebereich. */
  const weich = (p) => {
    const n = p.length, m = [], s = [];
    for (let i = 0; i < n - 1; i++) s.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0] || 1));
    for (let i = 0; i < n; i++) m.push(i === 0 ? s[0] || 0 : i === n - 1 ? s[n - 2] : s[i - 1] * s[i] <= 0 ? 0 : (2 * s[i - 1] * s[i]) / (s[i - 1] + s[i]));
    let d = '';
    for (let i = 0; i < n - 1; i++) { const dx = (p[i + 1][0] - p[i][0]) / 3; d += `C${(p[i][0] + dx).toFixed(1)},${(p[i][1] + m[i] * dx).toFixed(1)} ${(p[i + 1][0] - dx).toFixed(1)},${(p[i + 1][1] - m[i + 1] * dx).toFixed(1)} ${p[i + 1][0].toFixed(1)},${p[i + 1][1].toFixed(1)}`; }
    return d;
  };

  const tip = () => {
    const el = h('div', { class: 'tip', role: 'status', hidden: true });
    return {
      el,
      zeig(x, w, titel, rows) {
        el.replaceChildren(h('b', null, titel), ...rows.map((r) => h('div', { class: 'tip-row' }, r.farbe && h('i', { class: 'strich', css: { '--c': r.farbe } }), h('strong', null, r.wert), h('span', null, r.name))));
        el.hidden = false;
        const b = el.offsetWidth;
        el.style.setProperty('left', Math.max(0, Math.min(w - b, x > w / 2 ? x - b - 14 : x + 14)) + 'px');
      },
      weg() { el.hidden = true; },
    };
  };

  // Wenige Monatsmarken unter der Kurve
  const zeitachse = (days, x, w, y, links) => {
    const von = FD.iso(days[0]), bis = FD.iso(days[days.length - 1]), ms = [];
    for (let m = FD.addMonths(von.slice(0, 7), 1); m <= bis.slice(0, 7); m = FD.addMonths(m, 1)) ms.push(m);
    if (ms.length < 2) return [0, days.length - 1].map((i) => h('text', { x: Math.max(links + 4, Math.min(w - 4, x(days[i]))), y, 'text-anchor': i ? 'end' : 'start' }, FD.dShort(FD.iso(days[i]))));
    const jede = Math.ceil(ms.length / Math.max(2, Math.floor((w - links) / 66)));
    return ms.filter((_, i) => (ms.length - 1 - i) % jede === 0).map((m) => h('text', { x: Math.max(links + 16, Math.min(x(FD.day(m + '-01')), w - 20)), y, 'text-anchor': 'middle' }, ms.length > 14 ? FD.dMonYear(m) : FD.dMonShort(m)));
  };

  // Finger, Maus und Pfeiltasten suchen den nächsten Punkt
  const kreuz = (svg, n, xi, zeig, weg) => {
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
    for (const e of ['pointerleave', 'pointercancel', 'blur']) svg.addEventListener(e, weg);
    svg.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') weg(); });
    svg.addEventListener('focus', () => svg.matches(':focus-visible') && an(i));
    svg.addEventListener('keydown', (e) => {
      const s = { ArrowLeft: -1, ArrowRight: 1, PageUp: -10, PageDown: 10 }[e.key];
      if (s) { e.preventDefault(); an(i + s); }
      if (e.key === 'Escape') weg();
    });
  };

  /* Startseite: Das Vermögen ist der Wasserstand, das Boot zeigt den gewählten Tag.
     zeig(i) meldet den Tag unter dem Finger, zeig(null) heißt: wieder heute. */
  FD.see = (v, zeig) => mount(250, (w) => {
    const H = 250, n = v.days.length, min = Math.min(...v.summe), max = Math.max(...v.summe), sp = Math.max(max - min, 20000);
    const x = (d) => ((d - v.days[0]) / (v.days[n - 1] - v.days[0])) * w;
    const y = (c) => 58 + (1 - (c - min) / sp) * 100;
    const p = v.summe.map((s, i) => [x(v.days[i]), y(s)]);
    const d = `M${p[0][0]},${p[0][1].toFixed(1)}` + weich(p);
    const boot = FD.boot();
    const setz = (i) => {
      const px = Math.max(26, Math.min(w - 30, p[i][0]));
      let k = 0;
      while (k < n - 2 && p[k + 1][0] < px) k++;
      const t = Math.max(0, Math.min(1, (px - p[k][0]) / (p[k + 1][0] - p[k][0] || 1))), py = p[k][1] + (p[k + 1][1] - p[k][1]) * t;
      const a = p[Math.max(0, k - 1)], b = p[Math.min(n - 1, k + 2)];
      const wi = Math.max(-14, Math.min(14, (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI * 0.6));
      boot.style.setProperty('transform', `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) rotate(${wi.toFixed(1)}deg)`);
    };
    setz(n - 1);
    const faden = h('line', { class: 'faden', y1: 0, y2: H - 26, hidden: true });
    const svg = h('svg', { width: w, height: H, viewBox: `0 0 ${w} ${H}`, tabindex: 0, role: 'img', 'aria-label': `Gesamtvermögen von ${FD.eur0(v.summe[0])} am ${FD.dDate(FD.iso(v.days[0]))} bis ${FD.eur0(v.summe[n - 1])} am ${FD.dDate(FD.iso(v.days[n - 1]))}. Mit den Pfeiltasten durch die Tage gehen.` },
      h('defs', null, h('linearGradient', { id: 'see-verlauf', x1: 0, y1: 0, x2: 0, y2: 1 }, h('stop', { class: 'see-oben', offset: 0 }), h('stop', { class: 'see-unten', offset: 1 }))),
      h('path', { class: 'see-hinten', d: `M0,${H} L` + p.map((q, i) => `${q[0].toFixed(1)},${(q[1] + 5 + 6 * Math.sin(i * 0.9)).toFixed(1)}`).join(' L') + ` L${w},${H} Z` }),
      boot,
      h('path', { class: 'see-flaeche', d: d + `L${w},${H} L0,${H} Z` }), h('path', { class: 'see-linie', d }),
      faden, zeitachse(v.days, x, w, H - 8, 0));
    kreuz(svg, n, (i) => p[i][0], (i) => { faden.removeAttribute('hidden'); faden.setAttribute('x1', p[i][0]); faden.setAttribute('x2', p[i][0]); faden.setAttribute('y1', p[i][1]); setz(i); zeig(i); }, () => { faden.setAttribute('hidden', ''); setz(n - 1); zeig(null); });
    return [svg];
  });

  /* Gestapelte Flächen: woraus das Vermögen besteht */
  FD.schichten = (v, farbe) => mount(280, (w) => {
    const H = 280, links = 52, oben = 10, B = H - 28, n = v.days.length;
    const auf = v.days.map(() => 0), ab = v.days.map(() => 0);
    const S = v.teile.map((t) => ({ t, a: t.werte.map((c, i) => { const u = c >= 0 ? auf : ab, von = u[i]; u[i] += c; return [von, u[i]]; }) }));
    const tk = ticks(Math.min(0, ...ab), Math.max(...auf, 100), 4);
    const x = (d) => links + ((d - v.days[0]) / (v.days[n - 1] - v.days[0])) * (w - links - 1);
    const y = (c) => oben + (1 - (c - tk.lo) / (tk.hi - tk.lo)) * (B - oben);
    const T = tip(), linie = h('line', { class: 'faden', y1: oben, y2: B, hidden: true });
    const svg = h('svg', { width: w, height: H, viewBox: `0 0 ${w} ${H}`, tabindex: 0, role: 'img', 'aria-label': 'Verlauf des Vermögens nach Konten. Mit den Pfeiltasten durch die Tage gehen.' },
      tk.list.map((c) => [h('line', { class: c === 0 ? 'null' : 'gitter', x1: links, x2: w, y1: y(c), y2: y(c) }), h('text', { x: links - 8, y: y(c) + 4, 'text-anchor': 'end' }, zahl(c))]),
      S.map(({ t, a }) => {
        const o = a.map((q, i) => [x(v.days[i]), y(q[1])]), u = a.map((q, i) => [x(v.days[i]), y(q[0])]).reverse();
        return h('path', { class: 'schicht', css: { '--c': farbe(t.id) }, d: `M${o[0][0]},${o[0][1]}${weich(o)}L${u[0][0]},${u[0][1]}${weich(u)}Z` });
      }),
      zeitachse(v.days, x, w, H - 7, links), linie);
    kreuz(svg, n, (i) => x(v.days[i]), (i) => {
      const px = x(v.days[i]);
      linie.removeAttribute('hidden'); linie.setAttribute('x1', px); linie.setAttribute('x2', px);
      T.zeig(px, w, FD.dDate(FD.iso(v.days[i])), [...v.teile.slice().reverse().map((t) => ({ farbe: farbe(t.id), wert: FD.eur0(t.werte[i]), name: t.name })), { wert: FD.eur0(v.summe[i]), name: 'gesamt' }]);
    }, () => { linie.setAttribute('hidden', ''); T.weg(); });
    return [svg, T.el];
  });

  /* Einnahmen und Ausgaben je Monat, Antippen wählt den Monat */
  FD.saeulen = (monate, gewaehlt, waehle) => mount(220, (w) => {
    const links = 48, platz = Math.max(3, Math.floor((w - links) / 46)), L = monate.slice(-Math.min(12, platz));
    const H = 220, oben = 10, B = H - 28;
    const tk = ticks(Math.min(0, ...L.flatMap((m) => [m.ein, m.aus])), Math.max(...L.flatMap((m) => [m.ein, m.aus]), 100), 3);
    const y = (c) => oben + (1 - (c - tk.lo) / (tk.hi - tk.lo)) * (B - oben), band = (w - links) / L.length, b = Math.min(14, band * 0.28);
    const T = tip();
    const saeule = (cls, x0, c) => {
      const a = y(Math.max(0, c)), z = y(Math.min(0, c)), r = Math.min(b / 2, z - a);
      if (z - a < 0.5) return null;
      return h('path', { class: cls, d: c >= 0 ? `M${x0},${z} V${a + r} Q${x0},${a} ${x0 + b / 2},${a} T${x0 + b},${a + r} V${z} Z` : `M${x0},${a} V${z - r} Q${x0},${z} ${x0 + b / 2},${z} T${x0 + b},${z - r} V${a} Z` });
    };
    const svg = h('svg', { width: w, height: H, viewBox: `0 0 ${w} ${H}`, role: 'group', 'aria-label': 'Einnahmen und Ausgaben je Monat' },
      tk.list.map((c) => [h('line', { class: c === 0 ? 'null' : 'gitter', x1: links, x2: w, y1: y(c), y2: y(c) }), h('text', { x: links - 8, y: y(c) + 4, 'text-anchor': 'end' }, zahl(c))]),
      L.map((m, i) => {
        const x0 = links + i * band, mitte = x0 + band / 2;
        const zeig = () => T.zeig(mitte, w, FD.dMonth(m.ym), [{ farbe: 'var(--ein)', wert: FD.eur(m.ein), name: 'Einnahmen' }, { farbe: 'var(--aus)', wert: FD.eur(m.aus), name: 'Ausgaben' }, { wert: FD.eurSign(m.ein - m.aus), name: 'übrig' }]);
        const geh = () => waehle(m.ym);
        return h('g', { class: 'monat' + (m.ym === gewaehlt ? ' an' : ''), tabindex: 0, role: 'button', 'aria-pressed': String(m.ym === gewaehlt), 'aria-label': `${FD.dMonth(m.ym)}: Einnahmen ${FD.eur0(m.ein)}, Ausgaben ${FD.eur0(m.aus)}`, onpointerenter: (e) => e.pointerType === 'mouse' && zeig(), onfocus: (e) => e.target.matches(':focus-visible') && zeig(), onpointerleave: T.weg, onblur: T.weg, onclick: geh, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); geh(); } } },
          h('rect', { class: 'feld', x: x0 + 2, y: 0, width: band - 4, height: H, rx: 14 }),
          saeule('s-ein', mitte - b - 1.5, m.ein), saeule('s-aus', mitte + 1.5, m.aus),
          h('text', { x: mitte, y: H - 9, 'text-anchor': 'middle' }, FD.dMonShort(m.ym)));
      }));
    return [svg, T.el];
  });

  /* Ring aus runden Stücken. teile: [{name, wert, farbe}], ganz: Wert des vollen Kreises */
  FD.ring = (teile, ganz, groesse, dicke, mitte, waehle) => {
    const R = (groesse - dicke) / 2, U = 2 * Math.PI * R, c = groesse / 2, luecke = teile.length > 1 ? 4 : 0;
    let start = 0;
    const st = teile.map((t) => {
      const len = Math.max(0, Math.min(1, t.wert / (ganz || 1))) * U, von = start;
      start += len;
      if (len < 0.5) return null;
      const rund = len > dicke + luecke + 1, l = rund ? len - dicke - luecke : Math.max(1, len - Math.min(luecke, len / 2)), off = von + (rund ? (dicke + luecke) / 2 : 0);
      return h('circle', { class: 'ring-stueck', cx: c, cy: c, r: R, css: { '--c': t.farbe }, 'stroke-width': dicke, 'stroke-linecap': rund ? 'round' : 'butt', 'stroke-dasharray': `${l.toFixed(2)} ${(U - l).toFixed(2)}`, 'stroke-dashoffset': (-off).toFixed(2), onclick: waehle && (() => waehle(t)) }, h('title', null, `${t.name}: ${FD.eur(t.wert)}`));
    });
    return h('div', { class: 'ring', css: { width: groesse + 'px', height: groesse + 'px' } },
      h('svg', { width: groesse, height: groesse, viewBox: `0 0 ${groesse} ${groesse}`, role: 'img', 'aria-label': teile.map((t) => `${t.name} ${FD.eur0(t.wert)}`).join(', ') }, h('circle', { class: 'ring-bahn', cx: c, cy: c, r: R, 'stroke-width': dicke }), h('g', { transform: `rotate(-90 ${c} ${c})` }, st)),
      h('div', { class: 'ring-mitte' }, mitte));
  };
})(globalThis);
