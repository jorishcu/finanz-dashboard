// Start: node --test tests/test.mjs   (alle Beträge und Namen sind ausgedacht)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
for (const f of ['util', 'kategorien', 'import', 'analyse', 'demo']) vm.runInThisContext(fs.readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8'), { filename: f + '.js' });
const FD = globalThis.FD;
const enc = (s) => new TextEncoder().encode(s);
const EIGEN = 'DE02200505500000000000';

const HK = 'Auftragskonto;Buchungstag;Valutadatum;Buchungstext;Verwendungszweck;Beguenstigter/Zahlungspflichtiger;Kontonummer/IBAN;BIC (SWIFT-Code);Betrag;Waehrung;Info\n';
const h = (d, name, zweck, n, iban = 'DE1', info = 'Umsatz gebucht') => `${EIGEN};${d};${d};BUCHUNG;"${zweck}";"${name}";${iban};;${n};EUR;${info}\n`;
const PK = '"Datum","Uhrzeit","Zeitzone","Beschreibung","Währung","Brutto","Entgelt","Netto","Guthaben","Transaktionscode","Name","Zugehöriger Transaktionscode"\n';
const p = (d, art, cur, n, code, name = '', rel = '', saldo = '') => `"${d}","10:00:00","CET","${art}","${cur}","${n}","0,00","${n}","${saldo}","${code}","${name}","${rel}"\n`;
const TK = 'datetime,date,account_type,category,type,asset_class,name,symbol,shares,price,amount,fee,tax,currency,transaction_id,counterparty_name,counterparty_iban,mcc_code\n';
const t = (d, cat, type, o = {}) => [d + 'T10:00:00.000Z', d, 'DEFAULT', cat, type, o.asset || '', o.name || '', o.isin || '', o.n ?? '', o.p ?? '', o.a ?? '', o.fee ?? '', o.tax ?? '', 'EUR', o.id || Math.random(), o.cn || '', o.ci || '', o.mcc || ''].join(',') + '\n';
const lade = async (...texte) => { const s = FD.leererBestand(); for (const x of texte) FD.merge(s, await FD.readFile(typeof x === 'string' ? enc(x) : x)); return s; };

test('Zahlen und Daten', () => {
  assert.equal(FD.parseNum('1.234,56', ','), 1234.56);
  assert.equal(FD.parseNum('-1.234', ','), -1234);
  assert.equal(FD.parseNum('−12,50 €', ','), -12.5);
  assert.equal(FD.parseNum('-122.550000', '.'), -122.55);
  assert.equal(FD.parseNum('0.5000000000', '.'), 0.5);
  assert.equal(FD.parseNum('abc'), null);
  assert.equal(FD.cent(1.005), 101); assert.equal(FD.cent(-0.29), -29); assert.equal(FD.cent(-0.001), 0);
  assert.equal(FD.parseDate('24.12.26'), '2026-12-24');
  assert.equal(FD.parseDate('31.02.2026'), null);
  assert.equal(FD.parseDate('03/04/2026'), null);
  assert.equal(FD.addMonths('2026-12', 1), '2027-01'); assert.equal(FD.addMonths('2026-01', -1), '2025-12');
  assert.equal(FD.monthEnd('2028-02'), '2028-02-29');
});

test('Haspa: Umlaute in Windows-Kodierung, Vorgemerktes, doppelter Upload', async () => {
  const text = HK + h('01.12.26', 'Bäckerei Junge', 'Danke; bis bald', '-3,20') + h('01.12.26', 'Bäckerei Junge', 'Danke; bis bald', '-3,20') + h('02.12.26', 'X', 'Y', '-9,99', 'DE1', 'Umsatz vorgemerkt');
  const latin = Uint8Array.from([...text].map((c) => c.charCodeAt(0)));
  const s = await lade(latin, latin);
  assert.equal(s.tx.length, 2, 'zwei echte gleiche Käufe bleiben, der zweite Upload ändert nichts');
  assert.equal(s.tx[0].payee, 'Bäckerei Junge');
  const r = FD.rechne(s);
  assert.equal(r.monat('2026-12').aus, 640);
  assert.equal(r.monat('2026-12').kat.lebensmittel, 640);
});

test('PayPal und Haspa ergeben einen Eintrag mit Händlername', async () => {
  const s = await lade(
    HK + h('04.12.26', 'PayPal Europe S.a.r.l.', 'PP.1.PP Ihr Einkauf bei Lieferando', '-23,50'),
    PK + p('02.12.2026', 'PayPal Express-Zahlung', 'EUR', '-23,50', 'A1', 'Lieferando', '', '-23,50') + p('02.12.2026', 'Bankgutschrift auf PayPal-Konto', 'EUR', '23,50', 'A2', '', 'A1', '0,00'));
  const r = FD.rechne(s);
  assert.equal(r.monat('2026-12').aus, 2350);
  assert.equal(r.fragen.length, 0);
  const k = r.tx.find((x) => x.code === 'A1');
  assert.equal(k.bank.acc, 'haspa:' + EIGEN); assert.equal(k.kat, 'essen');
  assert.equal(r.konten.find((x) => x.id === 'paypal').stand, 0);
});

test('PayPal ohne Aufladezeile und Haspa ohne PayPal-Datei', async () => {
  const hs = HK + h('04.12.26', 'PayPal Europe S.a.r.l.', 'PP.1.PP Ihr Einkauf bei Spotify AB', '-12,99');
  const allein = FD.rechne(await lade(hs));
  assert.equal(allein.monat('2026-12').kat.abos, 1299, 'Händler aus dem Verwendungszweck');
  const r = FD.rechne(await lade(hs, PK + p('02.12.2026', 'Zahlung im Einzugsverfahren mit Zahlungsrechnung', 'EUR', '-12,99', 'B1', 'Spotify AB')));
  assert.equal(r.monat('2026-12').aus, 1299);
  assert.equal(r.konten.find((x) => x.id === 'paypal').stand, 0);
});

test('Später Einzug wird gefragt, Antwort wird beachtet', async () => {
  const s = await lade(
    HK + h('14.12.26', 'PayPal Europe S.a.r.l.', 'PP.1.PP', '-47,80'),
    PK + p('02.12.2026', 'PayPal Express-Zahlung', 'EUR', '-47,80', 'C1', 'Thalia') + p('02.12.2026', 'Bankgutschrift auf PayPal-Konto', 'EUR', '47,80', 'C2', '', 'C1'));
  let r = FD.rechne(s);
  assert.equal(r.fragen.length, 1); assert.equal(r.monat('2026-12').aus, 4780);
  s.pairs[r.fragen[0].key] = 'gleich';
  r = FD.rechne(s); assert.equal(r.fragen.length, 0); assert.equal(r.monat('2026-12').aus, 4780);
  s.pairs[Object.keys(s.pairs)[0]] = 'anders';
  r = FD.rechne(s); assert.equal(r.fragen.length, 0); assert.equal(r.monat('2026-12').aus, 9560);
});

test('PayPal: Fremdwährung in Euro, Reservierungen zählen nicht', async () => {
  const s = await lade(PK
    + p('01.12.2026', 'Allgemeine Autorisierung', 'USD', '-11,50', 'D0', 'Valve')
    + p('01.12.2026', 'PayPal Express-Zahlung', 'USD', '-11,50', 'D1', 'Steam')
    + p('01.12.2026', 'Allgemeine Währungsumrechnung', 'USD', '11,50', 'D2', '', 'D1')
    + p('01.12.2026', 'Allgemeine Währungsumrechnung', 'EUR', '-10,20', 'D3', '', 'D1')
    + p('01.12.2026', 'Bankgutschrift auf PayPal-Konto', 'EUR', '10,20', 'D4', '', 'D1'));
  const r = FD.rechne(s);
  assert.equal(r.tx.length, 2); assert.equal(r.monat('2026-12').aus, 1020); assert.equal(r.monat('2026-12').kat.freizeit, 1020);
});

test('Haspa an Trade Republic ist eine Umbuchung, Karte ist Ausgabe, Wertpapier nicht', async () => {
  const s = await lade(
    HK + h('01.12.26', 'Alex Beispiel', 'Sparen', '-500,00', 'DE00100123450000000001') + h('27.12.26', 'Firma', 'Gehalt', '2.000,00'),
    TK + t('2026-12-02', 'CASH', 'CUSTOMER_INBOUND', { a: '500.000000', ci: EIGEN, cn: 'Alex Beispiel' })
      + t('2026-12-03', 'TRADING', 'BUY', { name: 'ETF', isin: 'IE00DEMO0011', asset: 'FUND', n: '4.0', p: '100', a: '-400.00', fee: '-1.00' })
      + t('2026-12-04', 'CASH', 'CARD_TRANSACTION', { name: 'Laden', a: '-6.400000', mcc: '5462' })
      + t('2026-12-05', 'CASH', 'INTEREST_PAYMENT', { name: 'Zinsen', a: '4.120000', tax: '-1.09' }));
  const r = FD.rechne(s), m = r.monat('2026-12');
  assert.equal(m.aus, 640); assert.equal(m.ein, 200303); assert.equal(m.kat.lebensmittel, 640);
  const tr = r.konten.find((x) => x.id === 'tr');
  assert.equal(tr.stand, 50000 - 40100 - 640 + 303);
  assert.equal(r.depot.cost, 40100); assert.equal(r.depot.wert, 40000);
});

test('Überweisung zwischen Haspa und TR ohne klares Merkmal wird gefragt', async () => {
  const s = await lade(HK + h('01.12.26', 'Alex Beispiel', 'x', '-500,00', 'DE55'), TK + t('2026-12-02', 'CASH', 'CUSTOMER_INBOUND', { a: '500' }));
  const r = FD.rechne(s);
  assert.equal(r.fragen.length, 1); assert.equal(r.monat('2026-12').aus, 0);
});

test('Depot: FIFO, Teilverkauf, Split, Kurs von Hand', async () => {
  const i = { name: 'A', isin: 'DE000DEMO037', asset: 'STOCK' };
  const s = await lade(TK
    + t('2026-01-01', 'TRADING', 'BUY', { ...i, n: 10, p: 10, a: '-100' })
    + t('2026-02-01', 'TRADING', 'BUY', { ...i, n: 10, p: 20, a: '-200' })
    + t('2026-03-01', 'TRADING', 'SELL', { ...i, n: -15, p: 30, a: '450', tax: '-20' })
    + t('2026-04-01', 'CORPORATE_ACTION', 'SPLIT', { ...i, n: 5 }));
  FD.setPrice(s, i.isin, '2026-05-01', 16);
  const d = FD.rechne(s).depot;
  assert.equal(d.pos[0].n, 10); assert.equal(d.cost, 10000); assert.equal(d.wert, 16000);
  assert.equal(d.real, 43000 - 20000);
});

test('Kontostand: Rückrechnung, ältere und am selben Tag nachgeladene Buchungen', async () => {
  const s = await lade(HK + h('10.12.26', 'A', 'x', '-10,00'));
  const acc = s.tx[0].acc;
  FD.setAnchor(s, acc, '2026-12-10', 100000, false);
  assert.equal(FD.rechne(s).konten[0].stand, 100000);
  FD.merge(s, await FD.readFile(enc(HK + h('01.12.26', 'B', 'x', '-50,00') + h('10.12.26', 'C', 'x', '-5,00'))));
  const r = FD.rechne(s);
  assert.equal(r.konten[0].stand, 99500);
  assert.equal(r.konten[0].start, 106000);
});

test('Fixkosten werden erkannt, Einkäufe nicht', async () => {
  let x = HK;
  for (let m = 1; m <= 6; m++) x += h(`05.0${m}.26`, 'Vodafone GmbH', 'Rechnung', '-39,99') + h(`0${m}.0${m}.26`, 'REWE', 'k', `-${20 + m},10`);
  const f = FD.rechne(await lade(x)).fix;
  assert.deepEqual(f.map((a) => [a.name, a.takt, a.monat]), [['Vodafone GmbH', 'monatlich', 3999]]);
});

test('Haspa mit Punkt als Dezimalzeichen', async () => {
  const datei = (f) => HK + [['01.12.26', 'Lidl', 33.31], ['02.12.26', 'REWE', 5], ['03.12.26', 'Miete', 1234.5], ['04.12.26', 'Aldi', 0.99]].map(([d, n, b]) => h(d, n, 'x', f(-b))).join('');
  const soll = [-3331, -500, -123450, -99];
  for (const f of [(n) => n.toFixed(2), (n) => n.toFixed(2).replace('.', ','), (n) => String(n), (n) => n.toLocaleString('de-DE', { minimumFractionDigits: 2 }), (n) => n.toLocaleString('en-US', { minimumFractionDigits: 2 })])
    assert.deepEqual((await lade(datei(f))).tx.map((x) => x.cents), soll, f(1234.5));
  // Mehrdeutig (1.234): die Mehrheit der Datei entscheidet
  assert.deepEqual((await lade(HK + h('01.12.26', 'A', 'x', '-1.234') + h('02.12.26', 'B', 'x', '-5,50'))).tx.map((x) => x.cents), [-123400, -550]);
  assert.equal(FD.parseEingabe('12.989'), 12989); assert.equal(FD.parseEingabe('12989.72'), 12989.72); assert.equal(FD.parseEingabe('1.234,56'), 1234.56);
});

test('E-Roller werden erkannt, ähnliche Namen nicht', () => {
  const k = (payee, text = '', mcc = '') => FD.guess({ payee, text, mcc });
  for (const n of ['VOI SCOOTERS', 'Voi Technology AB', 'LIME*RIDE', 'Lime*2 RIDES +18885463345', 'Neutron Holdings Inc', 'DOTT', 'Dott emTransit B.V.', 'RYDE', 'Ryde Technology AS', 'TIER Mobility SE']) assert.equal(k(n, '', '4121'), 'eroller', n);
  for (const n of ['UBER *TRIP', 'hvv Deutschlandticket', 'Shell Hamburg', 'MILES Mobility']) assert.equal(k(n), 'mobil', n);
  for (const n of ['Limette GmbH', 'Tierarzt Meyer', 'Voith GmbH', 'Dotterblume']) assert.notEqual(k(n), 'eroller', n);
});

test('Alle Quellen: Punkt oder Komma ergibt dieselben Beträge und Stückzahlen', async () => {
  const lies = async (x) => (await FD.readFile(enc(x))).tx.map((b) => [b.cents, b.shares, b.price]);
  for (const [name, text] of FD.demoDateien('2026-12-24').dateien) {
    const soll = await lies(text);
    assert.deepEqual(await lies(text.replace(/"(-?\d+),(\d+)"/g, '"$1.$2"')), soll, name + ' mit Punkt');
    assert.deepEqual(await lies(text.replace(/"(-?\d+)\.(\d+)"/g, '"$1,$2"')), soll, name + ' mit Komma');
  }
  const k = async (a, b) => (await FD.readFile(enc(`ISIN;Kurs;Datum\nIE00DEMO0011;${a};24.12.2026\nDE000DEMO037;${b};24.12.2026`))).prices.map((x) => x.price);
  assert.deepEqual(await k('1.234,50', '17,4'), [1234.5, 17.4]); assert.deepEqual(await k('1234.50', '17.4'), [1234.5, 17.4]);
});

test('Falsch gespeicherte Haspa-Beträge werden repariert', async () => {
  let text = HK;
  for (let i = 1; i <= 9; i++) text += h(`0${i}.12.26`, 'Laden ' + 'abcdefghi'[i - 1], 'x', `-${i}.3${i}`);
  text += h('09.12.26', 'Laden i', 'x', '-9.39') + h('10.12.26', 'Kurz', 'x', '-7.5');
  const falsch = async () => { const o = await FD.readFile(enc(text)); const s = FD.leererBestand(); delete s.punktGeprueft; s.tx = o.tx.map((x) => { const c = Math.round(FD.parseNum(String(x.cents / 100).replace(/^-7.5$/, '-7.5'), ',') * 100), y = { ...x, cents: c, id: x.id.replace(`|${x.cents}|`, `|${c}|`) }; delete y.alt; return y; }); return s; };
  // a) beim Öffnen
  const a = await falsch();
  assert.equal(a.tx[0].cents, -13100);
  a.cats[a.tx[0].id] = 'reisen'; FD.setAnchor(a, a.tx[0].acc, '2026-12-10', 50000, false);
  assert.equal(FD.repariere(a), 11);
  assert.equal(a.tx[0].cents, -131); assert.equal(a.cats[a.tx[0].id], 'reisen');
  assert.equal(FD.repariere(a), 0, 'nur einmal');
  // danach dieselbe Datei laden: nichts doppelt, und 7.5 wird 7,50
  const r = FD.merge(a, await FD.readFile(enc(text)));
  assert.equal(r.neu, 0); assert.equal(r.korrigiert, 1); assert.equal(a.tx.length, 11);
  assert.equal(a.tx.at(-1).cents, -750); assert.deepEqual(a.anchors[a.tx[0].acc].same, [a.tx.at(-1).id]);
  // b) ohne Reparatur, nur durch erneutes Laden
  const b = await falsch(); b.cats[b.tx[1].id] = 'reisen';
  const q = FD.merge(b, await FD.readFile(enc(text)));
  assert.deepEqual([q.neu, q.korrigiert, b.tx.length], [0, 11, 11]);
  assert.deepEqual(b.tx.map((x) => x.cents).slice(0, 2), [-131, -232]); assert.equal(FD.rechne(b).tx[1].kat, 'reisen');
  assert.ok(b.tx.every((x) => !x.alt));
  // Richtige Bestände bleiben unangetastet
  const c = await lade(text.replace(/\.(\d+);EUR/g, ',$1;EUR')); c.punktGeprueft = false;
  assert.equal(FD.repariere(c), 0);
});

test('Unbekannte Dateien werden abgelehnt', async () => {
  await assert.rejects(FD.readFile(enc('a,b,c\n1,2,3')), /Kopfzeile/);
  await assert.rejects(FD.readFile(enc('%PDF-1.4')), /PDF/);
  await assert.rejects(FD.readFile(enc('')), /leer/);
});

test('Beispieldaten: Summen gehen auf', async () => {
  const s = await FD.demoBestand('2026-12-24');
  const r = FD.rechne(s), v = r.verlauf(r.ersterTag, FD.day('2026-12-24'));
  assert.equal(v.summe.at(-1), r.vermoegen, 'Verlauf endet beim Gesamtvermögen');
  assert.equal(r.fragen.length, 1);
  // Kontrolle: alle Geldbewegungen = Einnahmen - Ausgaben - Wertpapierkäufe (netto) + Umbuchungen ohne Gegenstück
  const alle = r.tx.filter((t) => !t.ohneSaldo).reduce((a, t) => a + t.cents, 0);
  const ein = [...r.monate.values()].reduce((a, m) => a + m.ein - m.aus, 0);
  const rest = r.tx.filter((t) => t.art === 'neutral' && !t.ohneSaldo).reduce((a, t) => a + t.cents, 0);
  assert.equal(alle, ein + rest);
  console.log({ v: r.vermoegen, start: r.konten.map((k) => [k.name, k.start, k.stand]), depot: [r.depot.wert, r.depot.cost, r.depot.real], fix: r.fix.map((f) => f.name + ' ' + f.takt + ' ' + f.cents), m: [...r.monate.values()].map((m) => m.ym + ' +' + m.ein + ' -' + m.aus), s: r.tx.filter((t) => t.kat === 'sonstiges').map((t) => t.name) });
});
