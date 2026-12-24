/* Gemeinsame Helfer: Geld in Cent, Datum als "JJJJ-MM-TT", sicheres HTML. */
(function (g) {
  'use strict';
  const FD = (g.FD = g.FD || {});

  /* ---------- Geld ---------- */
  const nf2 = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
  const nf0 = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  FD.eur = (cent) => nf2.format((cent || 0) / 100);
  FD.eur0 = (cent) => nf0.format(Math.round((cent || 0) / 100) || 0);
  FD.eurSign = (cent) => (cent > 0 ? '+' : '') + FD.eur(cent);
  FD.eur0Sign = (cent) => (Math.round(cent / 100) > 0 ? '+' : '') + FD.eur0(cent);
  FD.num = (n, max) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: max === undefined ? 2 : max }).format(n);
  FD.pct = (n) => (n > 0 ? '+' : '') + new Intl.NumberFormat('de-DE', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n);

  /* Zahl aus Text lesen. dezimal: ',' oder '.' (Format der Quelle), sonst wird geraten. */
  FD.parseNum = function (raw, dezimal) {
    if (raw === null || raw === undefined) return null;
    let s = String(raw).replace(/[\s\u00a0\u202f€']/g, '').replace(/[−–]/g, '-').replace(/EUR/i, '');
    if (!s) return null;
    let neg = false;
    if (/-$/.test(s)) { neg = true; s = s.slice(0, -1); }
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
    const c = s.lastIndexOf(','), p = s.lastIndexOf('.');
    if (c >= 0 && p >= 0) dezimal = c > p ? ',' : '.';
    else if (!dezimal) dezimal = c >= 0 ? ',' : '.';
    s = dezimal === ',' ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    if (!/^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i.test(s)) return null;
    const n = Number(s);
    return Number.isFinite(n) ? (neg ? -n : n) : null;
  };
  /* Welches Zeichen trennt in diesem Wert die Nachkommastellen? null, wenn der Wert es nicht verrät (1.234). */
  const trenner = (raw) => {
    const s = String(raw || '').replace(/[^\d.,]/g, ''), i = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
    if (i < 0) return null;
    const z = s[i], andere = z === ',' ? '.' : ',';
    if (s.includes(andere)) return z;
    return s.split(z).length > 2 ? andere : s.length - i - 1 === 3 ? null : z;
  };
  /* Leser für eine ganze Spalte. Manche Haspa-Exporte schreiben 33.31, andere 33,31.
     Jeder eindeutige Wert zählt für sich, mehrdeutige folgen der Mehrheit der Datei. */
  FD.zahlLeser = (werte, sonst) => {
    let punkt = 0, komma = 0;
    for (const w of werte) { const t = trenner(w); if (t === '.') punkt++; else if (t === ',') komma++; }
    const d = punkt > komma ? '.' : komma > punkt ? ',' : sonst;
    return (raw) => FD.parseNum(raw, trenner(raw) || d);
  };
  /* Von Hand getippt, deutsche Schreibweise: 1.234 sind tausendzweihundertvierunddreißig. */
  FD.parseEingabe = (raw) => FD.parseNum(raw, trenner(raw) || ',');
  FD.cent = (n) => { const r = Math.round((Math.abs(n) + 1e-9) * 100); return r === 0 ? 0 : n < 0 ? -r : r; };

  /* ---------- Datum ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const mk = (y, m, d) => {
    y = +y; m = +m; d = +d;
    if (y < 100) y += 2000;
    const t = new Date(Date.UTC(y, m - 1, d));
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
    return `${y}-${pad(m)}-${pad(d)}`;
  };
  FD.parseDate = function (raw) {
    const s = String(raw || '').trim();
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return mk(m[1], m[2], m[3]);
    m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})\b/);
    if (m) return mk(m[3], m[2], m[1]);
    return null; // z. B. 03/04/2026: Tag und Monat nicht eindeutig, lieber nicht raten
  };
  FD.day = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 864e5;
  FD.iso = (day) => new Date(day * 864e5).toISOString().slice(0, 10);
  FD.today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  FD.addMonths = (ym, n) => { const i = +ym.slice(0, 4) * 12 + +ym.slice(5, 7) - 1 + n; return `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`; };
  FD.monthEnd = (ym) => FD.iso(FD.day(FD.addMonths(ym, 1) + '-01') - 1);
  const fmt = (o) => { const f = new Intl.DateTimeFormat('de-DE', Object.assign({ timeZone: 'UTC' }, o)); return (iso) => f.format(new Date(FD.day(iso.length === 7 ? iso + '-01' : iso) * 864e5)); };
  FD.dDate = fmt({ day: '2-digit', month: '2-digit', year: 'numeric' });
  FD.dShort = fmt({ day: 'numeric', month: 'short' });
  FD.dLong = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
  FD.dMonth = fmt({ month: 'long', year: 'numeric' });
  FD.dMonthOnly = fmt({ month: 'long' });
  FD.dMonShort = fmt({ month: 'short' });
  FD.dMonYear = fmt({ month: 'short', year: '2-digit' });

  /* ---------- Text ---------- */
  FD.norm = (s) => String(s || '').toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ').trim();
  FD.iban = (s) => String(s || '').replace(/\s+/g, '').toUpperCase();

  /* ---------- HTML ----------
     Texte aus Dateien landen immer als reiner Text im Dokument, nie als HTML. */
  const SVG = 'http://www.w3.org/2000/svg';
  const SVG_TAGS = new Set(['svg', 'path', 'rect', 'line', 'circle', 'g', 'text', 'defs', 'linearGradient', 'stop', 'title']);
  FD.h = function (tag, attrs, ...kids) {
    const el = SVG_TAGS.has(tag) ? document.createElementNS(SVG, tag) : document.createElement(tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'css') for (const p in v) el.style.setProperty(p, v[p]);
      else if (k === 'value' && 'value' in el) el.value = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    const add = (c) => {
      if (c === null || c === undefined || c === false) return;
      if (Array.isArray(c)) c.forEach(add);
      else el.append(c.nodeType ? c : document.createTextNode(String(c)));
    };
    add(kids);
    return el;
  };
})(globalThis);
