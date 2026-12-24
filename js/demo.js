/* Erfundene Beispieldaten. Sie werden als echte CSV-Texte in den drei Formaten erzeugt und
   laufen durch denselben Import wie echte Dateien. Namen und Beträge sind ausgedacht. */
(function (g) {
  'use strict';
  const FD = (g.FD = g.FD || {});

  FD.demoDateien = function (heute) {
    let seed = 20261;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const zw = (a, b) => a + rnd() * (b - a);
    const wahl = (l) => l[Math.floor(rnd() * l.length)];
    const ende = FD.day(heute), startYm = FD.addMonths(heute.slice(0, 7), -13);
    const EIGEN = 'DE02200505500000000000';
    const de = (n) => n.toFixed(2).replace('.', ',');
    const dd = (d, kurz) => { const s = FD.iso(d); return `${s.slice(8)}.${s.slice(5, 7)}.${kurz ? s.slice(2, 4) : s.slice(0, 4)}`; };
    const H = [], P = [], T = [];
    let nr = 1000;

    const haspa = (d, art, name, zweck, n, iban) => { if (d <= ende) H.push([d, art, name, zweck, n, iban || 'DE00' + String(100000 + (FD.norm(name).length * 7919) % 90000).padEnd(18, '0')]); };
    const kauf = (d, name, n, gap) => {
      if (d > ende) return;
      const c = 'DEMO' + nr++;
      P.push([d, 'PayPal Express-Zahlung', name, -n, c, '']);
      P.push([d, 'Bankgutschrift auf PayPal-Konto', '', n, 'DEMO' + nr++, c]);
      haspa(d + (gap === undefined ? 1 + Math.floor(rnd() * 3) : gap), 'FOLGELASTSCHRIFT', 'PayPal Europe S.a.r.l. et Cie S.C.A', `${1e12 + nr * 7}/PP.1000.PP/. ${name}, Ihr Einkauf bei ${name}`, -n, 'DE00500000000000000001');
    };
    const tr = (d, cat, type, asset, name, sym, shares, price, amount, fee, tax, extra) => { if (d <= ende) T.push([d, cat, type, asset, name, sym, shares, price, amount, fee, tax, extra || {}]); };

    const W = [
      { name: 'Welt-ETF (Beispiel)', isin: 'IE00DEMO0011', asset: 'FUND', p: 92, trend: 0.012, auf: 0.028 },
      { name: 'Schwellenländer-ETF (Beispiel)', isin: 'IE00DEMO0029', asset: 'FUND', p: 31, trend: 0.007, auf: 0.035 },
      { name: 'Hafenlogistik AG (Beispiel)', isin: 'DE000DEMO037', asset: 'STOCK', p: 17.4, trend: -0.012, auf: 0.06 },
      { name: 'Nordwind Energie SE (Beispiel)', isin: 'DE000DEMO045', asset: 'STOCK', p: 58, trend: 0.016, auf: 0.07 },
      { name: 'Bitcoin (Beispiel)', isin: 'XF000DEMO052', asset: 'CRYPTO', p: 61000, trend: 0.01, auf: 0.1 },
    ];
    const kurse = [];

    for (let m = 0; m <= 13; m++) {
      const ym = FD.addMonths(startYm, m), t1 = FD.day(ym + '-01'), len = FD.day(FD.monthEnd(ym)) - t1 + 1;
      const tag = (n) => t1 + Math.min(n, len) - 1;
      const mon = +ym.slice(5, 7);

      haspa(tag(1), 'LOHN GEHALT', 'Kontorhaus Digital GmbH', `Gehalt ${ym}`, m > 7 ? 2912.4 : 2784.15);
      if (mon === 11) haspa(tag(27), 'LOHN GEHALT', 'Kontorhaus Digital GmbH', 'Gehalt Sonderzahlung', 1350);
      haspa(tag(2), 'DAUERAUFTRAG', 'Hausverwaltung Elbkante', 'Miete Wohnung 12', -865);
      haspa(tag(3), 'FOLGELASTSCHRIFT', 'Lichtblick SE', 'Abschlag Strom', m > 6 ? -54 : -49);
      haspa(tag(5), 'FOLGELASTSCHRIFT', 'Vodafone GmbH', 'Internet Rechnung', -39.99);
      haspa(tag(6), 'FOLGELASTSCHRIFT', 'congstar GmbH', 'Mobilfunk', -22);
      haspa(tag(1), 'FOLGELASTSCHRIFT', 'hvv Deutschlandticket', 'Abo', -63);
      haspa(tag(15), 'FOLGELASTSCHRIFT', 'Urban Sports GmbH', 'Mitgliedschaft', -36);
      if (mon % 3 === 1) haspa(tag(15), 'FOLGELASTSCHRIFT', 'Rundfunk ARD, ZDF, DRadio', 'Beitragsservice', -55.08);
      if (mon % 3 === 0) haspa(len + t1 - 1, 'ENTGELTABSCHLUSS', 'Haspa', 'Entgelt Kontoführung', -14.85);
      if (mon === 1) haspa(tag(8), 'FOLGELASTSCHRIFT', 'HanseMerkur Versicherung', 'Haftpflicht Jahresbeitrag', -58.4);
      for (let i = 0; i < 6; i++) haspa(tag(1 + Math.floor(rnd() * 28)), 'KARTENZAHLUNG', wahl(['REWE Markt GmbH', 'EDEKA Struve', 'Lidl', 'Budni']), 'Kartenzahlung girocard', -zw(9, 68));
      if (rnd() > 0.35) haspa(tag(10 + Math.floor(rnd() * 12)), 'BARGELDAUSZAHLUNG', 'Haspa Geldautomat', 'GA Nr 0815', -wahl([50, 50, 100]));

      kauf(tag(8), 'Spotify AB', 12.99);
      kauf(tag(18), 'Netflix International B.V.', 13.99);
      for (let i = 0; i < 2 + Math.floor(rnd() * 3); i++) kauf(tag(1 + Math.floor(rnd() * 27)), wahl(['Lieferando', 'Zalando SE', 'Deutsche Bahn', 'eBay S.a.r.l.', 'CTS Eventim', 'Decathlon', 'Steam']), Math.round(zw(11, mon === 12 ? 120 : 74) * 100) / 100);

      // Sparen bei Trade Republic
      haspa(tag(3), 'UEBERWEISUNG', 'Alex Beispiel', 'Sparen', -600, 'DE00100123450000000001');
      tr(tag(4), 'CASH', 'CUSTOMER_INBOUND', '', '', '', '', '', 600, '', '', { cn: 'Alex Beispiel', ci: EIGEN });
      for (const w of W) {
        w.p *= 1 + w.trend + (rnd() - 0.45) * w.auf;
        kurse.push([w.isin, Math.min(tag(28), ende), w.p]);
      }
      const buy = (w, eur, d, fee) => { const q = eur / w.p; tr(d, 'TRADING', 'BUY', w.asset, w.name, w.isin, q.toFixed(10), w.p.toFixed(6), -eur, fee ? -1 : '', ''); };
      buy(W[0], 250, tag(5)); buy(W[1], 75, tag(5));
      if (m === 1) buy(W[2], 520, tag(12), 1);
      if (m === 3) buy(W[3], 700, tag(9), 1);
      if (m === 5) buy(W[4], 300, tag(20), 1);
      if (m === 9) { const q = 12; tr(tag(11), 'TRADING', 'SELL', W[2].asset, W[2].name, W[2].isin, -q, W[2].p.toFixed(6), +(q * W[2].p).toFixed(2), -1, ''); }
      if (mon % 3 === 2) tr(tag(16), 'CASH', 'DISTRIBUTION', 'FUND', W[0].name, W[0].isin, '', '', +zw(9, 17).toFixed(2), '', -(zw(1, 3).toFixed(2)));
      tr(tag(1), 'CASH', 'INTEREST_PAYMENT', '', 'Zinsen', '', '', '', +zw(1.5, 4).toFixed(2), '', '');
      for (let i = 0; i < 5; i++) {
        const s = wahl([['Café Elbgold', 5814, 3, 9], ['Bäckerei Junge', 5462, 2, 11], ['Rossmann', 5977, 6, 28], ['Shell Hamburg', 5541, 28, 64], ['UCI Kino', 7832, 11, 27], ['VOI SCOOTERS', 4121, 2, 6], ['LIME*RIDE', 7999, 2, 7], ['Pizzeria Slim', 5812, 13, 38], ['Edeka Center', 5411, 12, 57]]);
        tr(tag(2 + Math.floor(rnd() * 26)), 'CASH', 'CARD_TRANSACTION', '', s[0], '', '', '', -(+zw(s[2], s[3]).toFixed(2)), '', '', { mcc: s[1] });
      }
    }
    // Ein unsicherer Fall: ungewöhnlich spät abgebucht
    kauf(ende - 19, 'Thalia Bücher GmbH', 47.8, 11);
    tr(FD.day(startYm + '-02'), 'CASH', 'CUSTOMER_INBOUND', '', '', '', '', '', 1500, '', '', { cn: 'Alex Beispiel', ci: EIGEN });

    const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
    const sort = (l) => l.sort((a, b) => a[0] - b[0]);
    const hz = sort(H).map((x) => [EIGEN, dd(x[0], 1), dd(x[0], 1), x[1], x[3], '', '', '', '', '', '', x[2], x[5], '', de(x[4]), 'EUR', 'Umsatz gebucht'].map(q).join(';'));
    let saldo = 0;
    const pz = sort(P).map((x) => { saldo += x[3]; return [dd(x[0]), '12:00:00', 'CET', x[1], 'EUR', de(x[3]), '0,00', de(x[3]), de(38.2 + saldo), x[4], '', x[2], '', '', '0,00', '0,00', '', x[5]].map(q).join(','); });
    const tz = sort(T).map((x, i) => [FD.iso(x[0]) + 'T09:00:00.000Z', FD.iso(x[0]), 'DEFAULT', x[1], x[2], x[3], x[4], x[5], x[6], x[7], x[8], x[9], x[10], 'EUR', '', '', '', '', 'demo-' + i, x[11].cn || '', x[11].ci || '', '', x[11].mcc || ''].map(q).join(','));

    return {
      dateien: [
        ['Haspa-Beispiel.csv', '"Auftragskonto";"Buchungstag";"Valutadatum";"Buchungstext";"Verwendungszweck";"Glaeubiger ID";"Mandatsreferenz";"Kundenreferenz (End-to-End)";"Sammlerreferenz";"Lastschrift Ursprungsbetrag";"Auslagenersatz Ruecklastschrift";"Beguenstigter/Zahlungspflichtiger";"Kontonummer/IBAN";"BIC (SWIFT-Code)";"Betrag";"Waehrung";"Info"\n' + hz.join('\n')],
        ['PayPal-Beispiel.csv', '"Datum","Uhrzeit","Zeitzone","Beschreibung","Währung","Brutto","Entgelt","Netto","Guthaben","Transaktionscode","Absender E-Mail-Adresse","Name","Name der Bank","Bankkonto","Versand- und Bearbeitungsgebühr","Umsatzsteuer","Rechnungsnummer","Zugehöriger Transaktionscode"\n' + pz.join('\n')],
        ['Trade-Republic-Beispiel.csv', '"datetime","date","account_type","category","type","asset_class","name","symbol","shares","price","amount","fee","tax","currency","original_amount","original_currency","fx_rate","description","transaction_id","counterparty_name","counterparty_iban","payment_reference","mcc_code"\n' + tz.join('\n')],
      ],
      kurse, stand: 1298972,
    };
  };

  FD.demoBestand = async function (heute) {
    const s = FD.leererBestand(), d = FD.demoDateien(heute);
    for (const [name, text] of d.dateien) {
      const o = await FD.readFile(new TextEncoder().encode(text));
      const r = FD.merge(s, o);
      s.imports.push({ name, src: o.src, am: heute, neu: r.neu });
    }
    const acc = s.tx.find((t) => t.src === 'haspa').acc;
    FD.setAnchor(s, acc, heute, d.stand, false);
    for (const [isin, day, p] of d.kurse) FD.setPrice(s, isin, FD.iso(day), +p.toFixed(4));
    s.cash = [{ date: heute, cents: 6500 }];
    return s;
  };
})(globalThis);
