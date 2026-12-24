/* Rechnet aus dem Bestand alles aus, was die Oberfläche zeigt.
   Der Bestand selbst wird dabei nicht verändert. */
(function (g) {
  'use strict';
  const FD = (g.FD = g.FD || {});
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

  /* ---------- Zusammengehörige Buchungen finden ----------
     - Haspa-Abbuchung durch PayPal und PayPal-Kauf: ein Eintrag, Händlername von PayPal
     - Haspa und Trade Republic (oder zwei eigene Haspa-Konten): Umbuchung
     Unsichere Paare landen in "fragen". Bis zur Antwort zählen sie als ein Eintrag. */
  FD.link = function (state) {
    const L = state.tx.map((t) => Object.assign({}, t, { d: FD.day(t.date) }));
    L.sort((a, b) => a.d - b.d || cmp(a.id, b.id));
    const fragen = [];
    const pk = (a, b) => [a.id, b.id].sort().join('||');

    const pair = (As, Bs, o, done) => {
      const byCents = new Map();
      for (const b of Bs) { const l = byCents.get(b.cents) || []; l.push(b); byCents.set(b.cents, l); }
      const used = new Set();
      const run = (max, test, frage) => {
        for (const a of As) {
          if (a.mit) continue;
          const c = (byCents.get(o.gleich ? a.cents : -a.cents) || []).filter((b) => {
            if (used.has(b) || b.mit || state.pairs[pk(a, b)] === 'anders') return false;
            const gap = a.d - b.d;
            return (gap >= o.min && gap <= max && (!o.kann || o.kann(a, b)) && test(a, b)) || (state.pairs[pk(a, b)] === 'gleich' && test === ja);
          });
          if (!c.length) continue;
          // Gleicher Händlername schlägt Reihenfolge, sonst die älteste offene Buchung.
          const b = c.find((x) => state.pairs[pk(a, x)] === 'gleich') || (o.passt && c.find((x) => o.passt(a, x))) || c[0];
          used.add(b);
          a.mit = b; b.mit = a;
          done(a, b);
          if (frage && !state.pairs[pk(a, b)]) fragen.push({ key: pk(a, b), a, b, art: o.art });
        }
      };
      const ja = (a, b) => state.pairs[pk(a, b)] === 'gleich';
      run(-1e9, ja, false);
      run(o.max, o.sicher, false);
      run(o.fragMax, (a, b) => !o.fragbar || o.fragbar(a, b), true);
    };

    const haspa = L.filter((t) => t.src === 'haspa'), pp = L.filter((t) => t.src === 'paypal'), tr = L.filter((t) => t.src === 'tr');
    const istPP = (t) => /paypal/i.test(t.payee + ' ' + t.text);
    const hPP = haspa.filter(istPP);
    const byCode = new Map(pp.filter((t) => t.code && t.kind !== 'bank').map((t) => [t.code, t]));
    // "Ihr Einkauf bei Spotify AB" im Verwendungszweck der Haspa
    const shop = (t) => { const m = t.text.replace(/\s+/g, ' ').match(/ihr einkauf bei\s*,?\s*([^,/·]{2,60})/i); return m ? m[1].trim() : ''; };
    const sameShop = (a, b) => {
      const s = FD.payeeKey(shop(a)).split(' ')[0], p = b.kind === 'bank' ? byCode.get(b.rel) : b;
      return !!(s && s.length > 2 && p && FD.payeeKey(p.payee).includes(s));
    };

    // 1. Haspa <-> Aufladung oder Auszahlung bei PayPal
    pair(hPP, pp.filter((t) => t.kind === 'bank'), {
      min: -1, max: 7, fragMax: 16, sicher: () => true, passt: sameShop, art: 'paypal',
    }, (a, b) => {
      const kauf = byCode.get(b.rel);
      a.intern = b.intern = true;
      if (kauf) { kauf.bank = a; a.fuer = kauf; }
    });

    // 2. Export ohne Aufladezeilen: Haspa <-> Kauf direkt
    const geladen = new Set(pp.filter((t) => t.kind === 'bank' && t.rel).map((t) => t.rel));
    const direkt = !geladen.size;
    pair(hPP, pp.filter((t) => t.kind !== 'bank' && t.cents < 0 && !geladen.has(t.code)), {
      gleich: true, min: -1, max: 7, fragMax: 16, sicher: (a, b) => direkt || sameShop(a, b), passt: sameShop, art: 'paypal',
    }, (a, b) => { a.intern = true; b.bank = a; a.fuer = b; b.ohneSaldo = true; });

    // 3. Haspa <-> Trade Republic
    const eigene = new Set(haspa.map((t) => t.acc.slice(6)).filter((x) => x !== 'konto'));
    // Ältere Exporte nennen statt der IBAN nur die Kontonummer.
    const istEigen = (iban) => !!iban && (eigene.has(iban) || [...eigene].some((e) => /^\d{4,10}$/.test(e) && iban.endsWith(e.padStart(10, '0'))));
    const anTR = (t) => /trade ?republic/i.test(t.payee + ' ' + t.text) || /^TRBK/i.test(t.bic || '') || /^DE\d\d10012345/.test(t.iban || '');
    const kannTR = (a, b) => !b.iban || !eigene.size || istEigen(b.iban);
    pair(haspa.filter((t) => !istPP(t)), tr.filter((t) => t.kind === 'in' || t.kind === 'out'), {
      min: -4, max: 4, fragMax: 4, kann: kannTR, sicher: (a, b) => anTR(a) || istEigen(b.iban),
      fragbar: (a) => !FD.guess(a), art: 'tr',
    }, (a, b) => { a.intern = b.intern = true; });

    /* ---------- Name und Kategorie ---------- */
    const kat = (t) => {
      const man = state.cats[t.id];
      if (man && FD.KAT[man]) return man;
      if (t.intern) return 'umbuchung';
      if (t.kind === 'trade' || t.kind === 'corp') return 'wertpapier';
      if (t.kind === 'bank') return 'umbuchung';
      if (t.src === 'haspa' && (anTR(t) || istEigen(t.iban))) return 'umbuchung';
      // Überweisung ohne Gegenstück: nur dann echt, wenn klar ein fremdes Konto dahintersteht.
      if ((t.kind === 'in' || t.kind === 'out') && (!t.iban || !eigene.size || istEigen(t.iban))) return 'umbuchung';
      const regel = state.rules[FD.payeeKey(t.name)];
      if (regel && FD.KAT[regel]) return regel;
      if (t.kind === 'kapital') return 'kapital';
      if (t.kind === 'abgaben') return 'abgaben';
      const k = FD.guess(t, t.name);
      if (t.cents > 0) return k || 'einnahme'; // positive Buchung beim Händler = Erstattung in dessen Kategorie
      return k && FD.KAT[k].art === 'aus' ? k : 'sonstiges';
    };
    for (const t of L) {
      t.name = t.fuer ? t.fuer.payee : (istPP(t) && t.src === 'haspa' && shop(t)) || t.payee;
      t.kat = kat(t);
      t.art = FD.KAT[t.kat].art;
      // Steckt schon im PayPal-Eintrag (Abbuchung bei der Haspa, Aufladezeile): in Listen ausblenden
      t.gekoppelt = !!t.fuer || (t.kind === 'bank' && (!!t.mit || byCode.has(t.rel)));
    }
    return { tx: L, fragen };
  };

  /* ---------- Depot ----------
     Einstand nach FIFO (zuerst gekaufte Stücke werden zuerst verkauft), inklusive Gebühren. */
  function depotRechner(L, prices) {
    const m = new Map();
    for (const t of L) {
      if (!t.isin || !t.shares) continue;
      let w = m.get(t.isin);
      if (!w) m.set(t.isin, (w = { isin: t.isin, name: t.wert || t.payee, asset: t.asset, ev: [], kurse: [] }));
      if (t.wert) w.name = t.wert;
      w.ev.push(t);
      if (t.price) w.kurse.push({ d: t.d, price: t.price });
    }
    for (const [isin, w] of m) {
      for (const p of prices[isin] || []) w.kurse.push({ d: FD.day(p.date), price: p.price, hand: true });
      w.kurse.sort((a, b) => a.d - b.d || (a.hand ? 1 : 0) - (b.hand ? 1 : 0));
    }
    return m;
  }
  function position(w, day) {
    const lots = [];
    let real = 0;
    for (const t of w.ev) {
      if (t.d > day) break;
      if (t.shares > 0) {
        // Split oder Einlieferung: Stücke kommen dazu, Kosten nur bei bekanntem Kurs einer Gratisaktie
        const cost = t.kind === 'trade' ? -t.cents : /FREE_RECEIPT/.test(t.type || '') && t.price ? FD.cent(t.shares * t.price) : 0;
        lots.push({ n: t.shares, cost });
      } else {
        let n = -t.shares, cost = 0;
        while (n > 1e-9 && lots.length) {
          const l = lots[0], take = Math.min(n, l.n), c = l.cost * (take / l.n);
          cost += c; l.cost -= c; l.n -= take; n -= take;
          if (l.n <= 1e-9) lots.shift();
        }
        if (t.kind === 'trade') real += t.cents - cost;
        else if (lots.length) lots[0].cost += cost; // Ausbuchung ohne Verkauf, Kosten bleiben erhalten
      }
    }
    let k = null;
    for (const x of w.kurse) { if (x.d > day) break; k = x; }
    if (!k) k = w.kurse[0] || null;
    const n = lots.reduce((s, l) => s + l.n, 0), cost = Math.round(lots.reduce((s, l) => s + l.cost, 0));
    const stueck = n < 1e-7 ? 0 : n;
    return { isin: w.isin, name: w.name, asset: w.asset, n: stueck, cost, real: Math.round(real), kurs: k ? k.price : null, kursTag: k ? FD.iso(k.d) : null, wert: k ? FD.cent(stueck * k.price) : 0 };
  }

  /* ---------- Alles zusammen ---------- */
  const ASSET = { STOCK: 'Aktien', FUND: 'Fonds & ETFs', ETF: 'Fonds & ETFs', CRYPTO: 'Krypto', BOND: 'Anleihen', DERIVATIVE: 'Derivate' };
  FD.assetName = (a) => ASSET[String(a || '').toUpperCase()] || 'Andere';

  FD.rechne = function (state) {
    const { tx, fragen } = FD.link(state);
    const heute = FD.day(FD.today());

    /* Konten */
    const konten = new Map();
    const ord = (id) => (id.startsWith('haspa') ? 0 : id === 'paypal' ? 1 : 2);
    for (const id of new Set([...tx.map((t) => t.acc), ...Object.keys(state.anchors)])) {
      konten.set(id, { id, src: id.startsWith('haspa') ? 'haspa' : id, tx: [], anchor: state.anchors[id] || null });
    }
    for (const t of tx) if (!t.ohneSaldo) konten.get(t.acc).tx.push(t); else konten.get(t.acc).letzte = t.date;
    const mehrere = [...konten.keys()].filter((k) => k.startsWith('haspa')).length > 1;
    const liste = [...konten.values()].sort((a, b) => ord(a.id) - ord(b.id) || cmp(a.id, b.id));
    for (const k of liste) {
      k.name = k.src === 'haspa' ? 'Haspa' + (mehrere ? ' …' + k.id.slice(-4) : '') : k.src === 'paypal' ? 'PayPal' : 'Trade Republic';
      k.erste = k.tx.length ? k.tx[0].d : k.anchor ? FD.day(k.anchor.date) : heute;
      const l = k.tx.length ? k.tx[k.tx.length - 1].date : '';
      k.letzte = [l, k.letzte || '', k.anchor ? k.anchor.date : ''].sort().pop();
      // Anfangsstand so wählen, dass der bekannte Kontostand genau herauskommt
      k.start = 0;
      if (k.anchor) {
        const same = k.anchor.same ? new Set(k.anchor.same) : null;
        k.start = k.anchor.cents - k.tx.reduce((s, t) => s + (t.date < k.anchor.date || (t.date === k.anchor.date && (!same || same.has(t.id))) ? t.cents : 0), 0);
      }
      // Trade Republic exportiert ab Kontoeröffnung, da ist 0 als Anfang richtig.
      k.offen = !k.anchor && k.src !== 'tr' && k.tx.length > 0;
      k.stand = k.start + k.tx.reduce((s, t) => s + t.cents, 0);
    }
    const reihe = (k, days) => { let i = 0, s = k.start; return days.map((d) => { while (i < k.tx.length && k.tx[i].d <= d) s += k.tx[i++].cents; return s; }); };

    /* Depot */
    const w = depotRechner(tx, state.prices);
    const alle = [...w.values()].map((x) => position(x, 1e9));
    const pos = alle.filter((p) => p.n > 0).sort((a, b) => b.wert - a.wert);
    const depot = {
      pos, wert: pos.reduce((s, p) => s + p.wert, 0), cost: pos.reduce((s, p) => s + p.cost, 0), real: alle.reduce((s, p) => s + p.real, 0),
      ertrag: tx.filter((t) => t.src === 'tr' && t.kat === 'kapital').reduce((s, t) => s + t.cents, 0),
      stand: pos.map((p) => p.kursTag).sort()[0] || null,
    };

    /* Bargeld */
    const cash = (state.cash || []).slice().sort((a, b) => cmp(a.date, b.date));
    const cashAm = (d) => { let v = cash.length ? cash[0].cents : 0; for (const c of cash) if (FD.day(c.date) <= d) v = c.cents; return v; };
    const bar = cash.length ? cash[cash.length - 1].cents : 0;

    const vermoegen = liste.reduce((s, k) => s + k.stand, 0) + depot.wert + bar;

    const letzterTag = tx.length ? tx[tx.length - 1].d : heute;
    const ersterTag = tx.length ? tx[0].d : heute;

    /* Verlauf: höchstens rund 160 (oder punkte) Werte, letzter Punkt ist der neueste Stand */
    const verlauf = (von, bis, punkte) => {
      von = Math.max(von, ersterTag); bis = Math.max(bis, von + 1);
      const step = Math.max(1, Math.ceil((bis - von) / (punkte || 160))), days = [];
      for (let d = bis; d >= von; d -= step) days.unshift(d);
      if (days[0] !== von) days.unshift(von);
      const teile = [];
      if (w.size) teile.push({ id: 'depot', name: 'Depot', werte: days.map((d) => [...w.values()].reduce((s, x) => s + position(x, d).wert, 0)) });
      for (const k of liste.slice().reverse()) teile.push({ id: k.id, src: k.src, name: k.src === 'tr' ? 'Trade Republic Guthaben' : k.name, werte: reihe(k, days) });
      if (cash.length) teile.push({ id: 'bar', name: 'Bargeld', werte: days.map(cashAm) });
      return { days, teile, summe: days.map((_, i) => teile.reduce((s, t) => s + t.werte[i], 0)) };
    };

    /* Monate */
    const monate = new Map();
    const M = (ym) => { let m = monate.get(ym); if (!m) monate.set(ym, (m = { ym, ein: 0, aus: 0, kat: {} })); return m; };
    if (tx.length) for (let ym = tx[0].date.slice(0, 7), e = tx[tx.length - 1].date.slice(0, 7); ym <= e; ym = FD.addMonths(ym, 1)) M(ym);
    for (const t of tx) {
      if (t.art === 'neutral') continue;
      const m = M(t.date.slice(0, 7));
      if (t.art === 'ein') m.ein += t.cents;
      else { m.aus -= t.cents; m.kat[t.kat] = (m.kat[t.kat] || 0) - t.cents; }
    }

    return {
      tx, fragen, konten: liste, depot, bar, barTag: cash.length ? cash[cash.length - 1].date : null, vermoegen, verlauf, monate, ersterTag, letzterTag,
      monat: (ym) => monate.get(ym) || { ym, ein: 0, aus: 0, kat: {} },
      fix: fixkosten(tx, letzterTag),
    };
  };

  /* ---------- Fixkosten ----------
     Gleicher Empfänger, regelmäßiger Abstand, ähnlicher Betrag. */
  const TAKT = [
    { name: 'monatlich', min: 26, max: 35, proJahr: 12, n: 3 },
    { name: 'vierteljährlich', min: 85, max: 97, proJahr: 4, n: 3 },
    { name: 'halbjährlich', min: 175, max: 190, proJahr: 2, n: 2 },
    { name: 'jährlich', min: 355, max: 376, proJahr: 1, n: 2 },
  ];
  const median = (a) => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  function fixkosten(tx, letzterTag) {
    const gr = new Map();
    for (const t of tx) {
      if (t.art !== 'aus' || t.cents >= 0 || t.kat === 'bargeld') continue;
      const k = FD.payeeKey(t.name);
      if (k) (gr.get(k) || gr.set(k, []).get(k)).push(t);
    }
    const out = [];
    for (const l of gr.values()) {
      if (l.length < 2) continue;
      // Ein Empfänger kann mehrere Verträge haben, deshalb nach ähnlichem Betrag trennen.
      const reihen = [];
      const spontan = ['lebensmittel', 'essen', 'einkauf', 'freizeit', 'eroller'].includes(l[0].kat); // hier nur exakt gleiche Beträge
      for (const t of l) {
        const r = reihen.find((x) => Math.abs(x[x.length - 1].cents - t.cents) <= (spontan ? 0 : Math.max(100, Math.abs(t.cents) * 0.12)) && t.d - x[x.length - 1].d > 20);
        if (r) r.push(t); else reihen.push([t]);
      }
      for (const r of reihen) {
        const ab = r.slice(1).map((t, i) => t.d - r[i].d);
        if (!ab.length) continue;
        const md = median(ab), takt = TAKT.find((x) => md >= x.min && md <= x.max);
        if (!takt || r.length < takt.n) continue;
        const regel = ab.filter((a) => a >= takt.min - 4 && a <= takt.max + 4).length / ab.length;
        const last = r[r.length - 1];
        if (regel < 0.75 || letzterTag - last.d > takt.max * 1.4) continue;
        const cents = -last.cents;
        out.push({ name: last.name, kat: last.kat, takt: takt.name, cents, monat: Math.round((cents * takt.proJahr) / 12), naechste: FD.iso(last.d + Math.round(md)), id: last.id });
      }
    }
    return out.sort((a, b) => b.monat - a.monat);
  }
})(globalThis);
