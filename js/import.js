/* Liest Dateien von Haspa (CSV-CAMT, CAMT-XML, ZIP mit XML), PayPal (CSV) und
   Trade Republic (CSV Transaktionsexport). Alles passiert im Browser.

   Ergebnis einer Datei:
   { src, label, tx: [...], anchors: [{acc,date,cents,exact}], prices: [{isin,date,price}],
     skipped: {Grund: Anzahl}, warn: [Text] }

   Eine Buchung:
   { id, src, acc, date, cents, payee, text, kind, iban?, code?, rel?, mcc?, isin?, shares?, price?, asset? }
   kind: ''       normale Buchung
         'bank'   PayPal lädt vom Bankkonto auf oder zahlt dorthin aus
         'in'     Geld kommt auf das Trade-Republic-Konto    'out' Geld geht raus
         'trade'  Wertpapierkauf/-verkauf     'corp' Bestandsänderung ohne Geldfluss
         'kapital', 'abgaben'  feste Kategorie                                      */
(function (g) {
  'use strict';
  const FD = (g.FD = g.FD || {});
  const Fehler = (FD.ImportFehler = class extends Error {});

  /* ---------- CSV ---------- */
  FD.decode = function (buf) {
    const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(b); }
    catch { return new TextDecoder('windows-1252').decode(b); }
  };

  FD.csv = function (text) {
    text = text.replace(/^\ufeff/, '');
    const first = text.split(/\r?\n/, 25).join('\n');
    let sep = ',', best = 0;
    for (const s of [';', ',', '\t']) {
      // Trennzeichen außerhalb von Anführungszeichen zählen
      const n = first.replace(/"[^"]*"/g, '').split(s).length;
      if (n > best) { best = n; sep = s; }
    }
    const rows = [];
    let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
        else f += c;
      } else if (c === '"' && f.trim() === '') { q = true; f = ''; }
      else if (c === sep) { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(f); f = '';
        if (row.some((x) => x.trim())) rows.push(row);
        row = [];
      } else f += c;
    }
    row.push(f);
    if (row.some((x) => x.trim())) rows.push(row);
    return rows;
  };

  // Kopfzeile suchen (manche Exporte haben Vorspann) und Zeilen als Objekt mit get(...) liefern
  function table(rows) {
    for (let h = 0; h < Math.min(rows.length, 20); h++) {
      const head = rows[h].map(FD.norm);
      const has = (...n) => n.every((x) => head.includes(x));
      let src = null;
      if (has('datetime', 'type', 'shares', 'amount')) src = 'tr';
      else if (has('transaktionscode') && (has('brutto') || has('netto'))) src = 'paypal';
      else if (has('transaction id', 'gross')) throw new Fehler('Diese PayPal-Datei ist auf Englisch. Stelle PayPal auf Deutsch um und lade den Bericht noch einmal herunter.');
      else if (has('buchungstag', 'betrag')) src = 'haspa';
      else if (has('isin') && (has('kurs') || has('price'))) src = 'kurse';
      if (!src) continue;
      const ix = new Map();
      head.forEach((n, i) => { if (!ix.has(n)) ix.set(n, i); });
      return {
        src,
        rows: rows.slice(h + 1).map((r) => (...names) => {
          for (const n of names) { const i = ix.get(n); if (i !== undefined && r[i] !== undefined && r[i].trim()) return r[i].trim(); }
          return '';
        }),
        has: (n) => ix.has(n),
      };
    }
    return null;
  }

  const leer = (src, label) => ({ src, label, tx: [], anchors: [], prices: [], skipped: {}, warn: [] });
  const skip = (o, grund) => { o.skipped[grund] = (o.skipped[grund] || 0) + 1; };

  // Gleiche Buchungen am selben Tag bekommen #1, #2 ... So bleiben zwei echte gleiche Käufe
  // erhalten, und dieselbe Datei doppelt hochzuladen ändert trotzdem nichts.
  function number(o) {
    const seen = new Map();
    for (const t of o.tx) {
      const n = (seen.get(t.id) || 0) + 1;
      seen.set(t.id, n);
      if (n > 1) { t.id += '#' + n; if (t.alt) t.alt = t.alt.map((a) => a + '#' + n); }
    }
    return o;
  }

  /* ---------- Haspa ---------- */
  // Bewusst nur Tag, Betrag und Gegenkonto: Texte unterscheiden sich zwischen CSV und CAMT.
  const haspaId = (acc, date, cents, iban, payee) => ['h', acc.slice(-6), date, cents, iban || FD.payeeKey(payee).slice(0, 24)].join('|');
  const haspaAcc = (iban) => 'haspa:' + (FD.iban(iban) || 'konto');

  function haspaCsv(t) {
    const o = leer('haspa', 'Haspa, CSV'), zahl = FD.zahlLeser(t.rows.map((r) => r('betrag')), ',');
    for (const r of t.rows) {
      if (/vorgemerkt/i.test(r('info'))) { skip(o, 'vorgemerkt, noch nicht gebucht'); continue; }
      const date = FD.parseDate(r('buchungstag')), n = zahl(r('betrag'));
      if (!date || n === null) { skip(o, 'Datum oder Betrag nicht lesbar'); continue; }
      const cur = r('waehrung') || 'EUR';
      if (cur !== 'EUR') { skip(o, 'andere Währung als Euro'); continue; }
      const acc = haspaAcc(r('auftragskonto', 'iban auftragskonto'));
      const payee = r('beguenstigter zahlungspflichtiger', 'name zahlungsbeteiligter', 'beguenstigter', 'empfaenger') || r('buchungstext') || 'Haspa';
      const iban = FD.iban(r('kontonummer iban', 'iban zahlungsbeteiligter', 'kontonummer', 'iban'));
      const cents = FD.cent(n);
      o.tx.push({
        id: haspaId(acc, date, cents, iban, payee), src: 'haspa', acc, date, cents, payee, iban, kind: '',
        text: [r('buchungstext'), r('verwendungszweck')].filter(Boolean).join(' · '),
        bic: r('bic swift code', 'bic'),
      });
      // So hat die erste Version Beträge mit Punkt gelesen (33.31 als 3331). merge() ersetzt solche Buchungen.
      const falsch = FD.parseNum(r('betrag'), ',');
      if (falsch !== null && FD.cent(falsch) !== cents) o.tx[o.tx.length - 1].alt = [FD.cent(falsch), Math.round(falsch)].filter((c) => c !== cents).map((c) => haspaId(acc, date, c, iban, payee));
    }
    return number(o);
  }

  const kids = (n, name) => (n ? [...n.children].filter((c) => c.localName === name) : []);
  const at = (n, path) => path.split('/').reduce((x, p) => (x ? kids(x, p)[0] : null), n);
  const txt = (n, path) => { const e = at(n, path); return e ? e.textContent.trim() : ''; };

  function haspaCamt(xmls) {
    const o = leer('haspa', 'Haspa, CAMT');
    let gefunden = false;
    for (const x of xmls) {
      if (/<!DOCTYPE|<!ENTITY/i.test(x)) throw new Fehler('Die XML-Datei enthält unerlaubte Definitionen und wird nicht gelesen.');
      const doc = new DOMParser().parseFromString(x, 'application/xml');
      if (doc.getElementsByTagName('parsererror').length) throw new Fehler('Die XML-Datei ist beschädigt.');
      const stmts = [...doc.getElementsByTagName('*')].filter((e) => ['Stmt', 'Rpt', 'Ntfctn'].includes(e.localName));
      for (const s of stmts) {
        gefunden = true;
        const acc = haspaAcc(txt(s, 'Acct/Id/IBAN'));
        for (const b of kids(s, 'Bal')) {
          const code = txt(b, 'Tp/CdOrPrtry/Cd'), date = FD.parseDate(txt(b, 'Dt/Dt') || txt(b, 'Dt/DtTm')), n = FD.parseNum(txt(b, 'Amt'), '.');
          if (!date || n === null || !['CLBD', 'ITBD'].includes(code)) continue;
          o.anchors.push({ acc, date, cents: FD.cent(txt(b, 'CdtDbtInd') === 'DBIT' ? -n : n), exact: code !== 'ITBD' });
        }
        for (const e of kids(s, 'Ntry')) {
          const sts = txt(e, 'Sts/Cd') || txt(e, 'Sts');
          if (sts && sts !== 'BOOK') { skip(o, 'vorgemerkt, noch nicht gebucht'); continue; }
          const date = FD.parseDate(txt(e, 'BookgDt/Dt') || txt(e, 'BookgDt/DtTm')), n = FD.parseNum(txt(e, 'Amt'), '.');
          if (!date || n === null) { skip(o, 'Datum oder Betrag nicht lesbar'); continue; }
          if ((at(e, 'Amt').getAttribute('Ccy') || 'EUR') !== 'EUR') { skip(o, 'andere Währung als Euro'); continue; }
          const debit = txt(e, 'CdtDbtInd') === 'DBIT', d = at(e, 'NtryDtls/TxDtls');
          const p = at(d, 'RltdPties'), role = debit ? 'Cdtr' : 'Dbtr';
          const payee = txt(p, role + '/Nm') || txt(p, role + '/Pty/Nm') || txt(e, 'AddtlNtryInf') || 'Haspa';
          const iban = FD.iban(txt(p, role + 'Acct/Id/IBAN'));
          const cents = FD.cent(debit ? -n : n);
          o.tx.push({
            id: haspaId(acc, date, cents, iban, payee), src: 'haspa', acc, date, cents, payee, iban, kind: '',
            text: [txt(e, 'AddtlNtryInf'), kids(at(d, 'RmtInf'), 'Ustrd').map((u) => u.textContent.trim()).join('')].filter(Boolean).join(' · '),
            bic: txt(d, `RltdAgts/${role}Agt/FinInstnId/BIC`) || txt(d, `RltdAgts/${role}Agt/FinInstnId/BICFI`),
          });
        }
      }
    }
    if (!gefunden) throw new Fehler('In der XML-Datei steckt kein CAMT-Kontoauszug.');
    return number(o);
  }

  /* ---------- PayPal ---------- */
  function paypal(t) {
    const o = leer('paypal', 'PayPal, CSV');
    const all = [], zahl = FD.zahlLeser(t.rows.flatMap((r) => [r('netto'), r('brutto')]), ',');
    for (const r of t.rows) {
      const art = r('beschreibung', 'typ'), a = FD.norm(art), status = FD.norm(r('status'));
      const wirkung = FD.norm(r('auswirkung auf guthaben'));
      if (/autorisierung|einbehalt|einbehaltung|zahlungsanforderung|geldanforderung|rechnung gesendet|bestellung/.test(a) || wirkung === 'memo') { skip(o, 'nur vorgemerkt oder reserviert'); continue; }
      if (status && !/^(abgeschlossen|teilweise rueckzahlung|rueckzahlung|zurueckgezahlt|teilweise zurueckgezahlt)/.test(status)) { skip(o, 'bei PayPal nicht abgeschlossen'); continue; }
      const date = FD.parseDate(r('datum')), n = zahl(r('netto') || r('brutto'));
      if (!date || n === null) { skip(o, 'Datum oder Betrag nicht lesbar'); continue; }
      all.push({
        date, time: r('uhrzeit'), n, cur: r('waehrung') || 'EUR', code: r('transaktionscode'), rel: r('zugehoeriger transaktionscode'),
        name: r('name'), art, conv: /waehrungsumrechnung/.test(a),
        bank: /bankgutschrift|bankkonto|kreditkarten?(gutschrift|abbuchung|einzahlung)|gutschrift auf kreditkarte|^allgemeine (abbuchung|einzahlung|auszahlung)|vom nutzer eingeleitete abbuchung|^auszahlung/.test(a),
        artikel: r('artikelbezeichnung', 'betreff'), saldo: zahl(r('guthaben')),
      });
    }
    // Fremdwährung: Der Eurobetrag steht in der zugehörigen Umrechnungszeile.
    const umr = new Map();
    for (const x of all) if (x.conv && x.cur === 'EUR' && x.rel) umr.set(x.rel, x);
    const verbraucht = new Set();
    for (const x of all) if (!x.conv && x.cur !== 'EUR') {
      const u = umr.get(x.code);
      if (u) { verbraucht.add(u); x.fremd = `${FD.num(Math.abs(x.n))} ${x.cur}`; x.n = u.n; x.cur = 'EUR'; }
    }
    for (const x of all) {
      if (verbraucht.has(x)) continue;
      if (x.cur !== 'EUR') { if (!x.conv) skip(o, 'Fremdwährung ohne Eurobetrag'); continue; }
      const cents = FD.cent(x.n);
      if (!cents) continue;
      o.tx.push({
        id: 'p|' + (x.code || [x.date, x.time, cents, FD.norm(x.name)].join('|')), src: 'paypal', acc: 'paypal', date: x.date, cents,
        payee: x.name || (x.bank ? 'Eigenes Bankkonto' : x.art || 'PayPal'),
        text: [x.art, x.artikel, x.fremd].filter(Boolean).join(' · '),
        kind: x.bank || x.conv ? 'bank' : '', code: x.code, rel: x.rel,
      });
    }
    const mitSaldo = all.filter((x) => x.saldo !== null && x.cur === 'EUR');
    if (mitSaldo.length) {
      const key = (x) => x.date + (x.time || '');
      const auf = key(all[0]) <= key(all[all.length - 1]);
      const last = auf ? mitSaldo[mitSaldo.length - 1] : mitSaldo[0];
      o.anchors.push({ acc: 'paypal', date: last.date, cents: FD.cent(last.saldo), exact: false });
    }
    return number(o);
  }

  /* ---------- Trade Republic ---------- */
  function trade(t) {
    const o = leer('tr', 'Trade Republic, CSV');
    const unbekannt = new Set(), zahl = FD.zahlLeser(t.rows.flatMap((r) => [r('amount'), r('fee'), r('tax'), r('price'), r('shares')]), '.');
    for (const r of t.rows) {
      const date = FD.parseDate(r('date') || r('datetime')), cat = r('category').toUpperCase(), type = r('type').toUpperCase();
      if (!date) { skip(o, 'Datum nicht lesbar'); continue; }
      const z = (n) => zahl(r(n));
      const amount = z('amount'), fee = z('fee') || 0, tax = z('tax') || 0, shares = z('shares');
      if ((r('currency') || 'EUR') !== 'EUR') { skip(o, 'andere Währung als Euro'); continue; }
      let kind = '';
      if (cat === 'TRADING' && (type === 'BUY' || type === 'SELL')) kind = 'trade';
      else if (cat === 'TRADING' || cat === 'DELIVERY' || cat === 'CORPORATE_ACTION') kind = 'corp';
      else if (/DIVIDEND|DISTRIBUTION|INTEREST|EARNINGS|COUPON|SAVEBACK|BONUS|REWARD/.test(type)) kind = 'kapital';
      else if (/TAX|FEE/.test(type)) kind = 'abgaben';
      else if (/^CARD/.test(type)) kind = '';
      else if (/INBOUND|INPAYMENT|TRANSFER_IN|DEPOSIT/.test(type)) kind = 'in';
      else if (/OUTBOUND|OUTPAYMENT|TRANSFER_OUT|WITHDRAW|DIRECT_DEBIT/.test(type)) kind = 'out';
      else unbekannt.add(type || cat || '(leer)');

      const cents = FD.cent((amount || 0) + fee + tax);
      if (!cents && !shares) { skip(o, 'ohne Betrag'); continue; }
      if (kind === 'trade' && (!shares || !r('symbol'))) o.warn.push(`Ein Kauf oder Verkauf am ${FD.dDate(date)} hat keine Stückzahl. Das Depot kann dort abweichen.`);
      const isin = r('symbol').toUpperCase(), price = z('price');
      const id = ['t', r('transaction id') || r('datetime'), type, cents, isin].join('|');
      const x = {
        id, src: 'tr', acc: 'tr', date, cents, kind, type,
        payee: (kind === 'in' || kind === 'out' ? r('counterparty name') : '') || r('name') || r('counterparty name') || r('description') || type,
        text: r('payment reference') || r('description'), iban: FD.iban(r('counterparty iban')), mcc: r('mcc code'),
      };
      if (isin) { x.isin = isin; x.asset = r('asset class'); x.wert = r('name'); }
      if ((kind === 'trade' || kind === 'corp') && shares && isin) {
        // Manche Exporte führen Verkäufe ohne Minus, deshalb zählt die Buchungsart.
        x.shares = kind === 'trade' ? (type === 'SELL' ? -Math.abs(shares) : Math.abs(shares)) : shares;
        x.price = price || (amount ? Math.abs(amount / shares) : null);
      }
      o.tx.push(x);
    }
    if (unbekannt.size) o.warn.push(`Unbekannte Buchungsarten, bitte prüfen: ${[...unbekannt].join(', ')}`);
    if (o.tx.some((x) => x.kind === 'corp')) o.warn.push('Die Datei enthält Splits oder Überträge. Vergleiche danach die Stückzahlen im Depot mit der App.');
    return number(o);
  }

  function kurse(t) {
    const o = leer('kurse', 'Kursliste'), zahl = FD.zahlLeser(t.rows.map((r) => r('kurs', 'price')), ',');
    for (const r of t.rows) {
      const isin = r('isin').toUpperCase(), price = zahl(r('kurs', 'price')), date = FD.parseDate(r('datum', 'date')) || FD.today();
      if (!/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(isin) || !price || price < 0) { skip(o, 'ISIN oder Kurs nicht lesbar'); continue; }
      o.prices.push({ isin, date, price });
    }
    return o;
  }

  /* ---------- ZIP (nur lesen) ---------- */
  async function unzip(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let e = b.length - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Fehler('Die ZIP-Datei ist beschädigt.');
    const n = v.getUint16(e + 10, true), out = [];
    let p = v.getUint32(e + 16, true), total = 0;
    if (n > 2000) throw new Fehler('Die ZIP-Datei enthält zu viele Dateien.');
    for (let i = 0; i < n; i++) {
      if (v.getUint32(p, true) !== 0x02014b50) throw new Fehler('Die ZIP-Datei ist beschädigt.');
      const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true), size = v.getUint32(p + 24, true);
      const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
      const name = FD.decode(b.subarray(p + 46, p + 46 + nl));
      p += 46 + nl + xl + cl;
      if (!/\.xml$/i.test(name) || /^__MACOSX/.test(name)) continue;
      total += size;
      if (total > 80e6) throw new Fehler('Die ZIP-Datei ist entpackt zu groß.');
      const start = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true);
      const raw = b.subarray(start, start + csize);
      if (method === 0) out.push(raw);
      else if (method === 8) out.push(new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()));
      else throw new Fehler('Die ZIP-Datei ist mit einem unbekannten Verfahren gepackt.');
    }
    if (!out.length) throw new Fehler('In der ZIP-Datei steckt keine XML-Datei.');
    return out;
  }

  /* ---------- Einstieg ---------- */
  FD.readFile = async function (buf) {
    const b = new Uint8Array(buf);
    if (!b.length) throw new Fehler('Die Datei ist leer.');
    if (b.length > 40e6) throw new Fehler('Die Datei ist zu groß (über 40 MB).');
    if (b[0] === 0x50 && b[1] === 0x4b) return haspaCamt((await unzip(b)).map(FD.decode));
    if (b[0] === 0x25 && b[1] === 0x50) throw new Fehler('Das ist eine PDF-Datei. Lade den Export als CSV oder CAMT herunter.');
    const text = FD.decode(b);
    if (/^\s*(\ufeff)?\s*<(\?xml|Document)/.test(text)) return haspaCamt([text]);
    const t = table(FD.csv(text));
    if (!t) throw new Fehler('Kopfzeile nicht erkannt. Erwartet wird ein Export von Haspa, PayPal oder Trade Republic.');
    return { haspa: haspaCsv, paypal, tr: trade, kurse }[t.src](t);
  };

  const ohneAlt = (t) => { const x = Object.assign({}, t); delete x.alt; return x; };
  // Kennungen haben sich geändert: Kategorien, Antworten und Kontostände mitnehmen
  function umbenennen(state, m) {
    const n = (id) => m.get(id) || id;
    state.cats = Object.fromEntries(Object.entries(state.cats).map(([k, v]) => [n(k), v]));
    state.pairs = Object.fromEntries(Object.entries(state.pairs).map(([k, v]) => [k.split('||').map(n).sort().join('||'), v]));
    for (const a of Object.values(state.anchors)) if (a.same) a.same = a.same.map(n);
  }

  /* Repariert Bestände der ersten Version: Haspa-Beträge mit Punkt wurden 100-fach gespeichert.
     Kennzeichen ist, dass ein Konto ausschließlich glatte Eurobeträge hat. Liefert die Anzahl. */
  FD.repariere = function (state) {
    if (state.punktGeprueft) return 0;
    state.punktGeprueft = true;
    let zahl = 0;
    for (const acc of new Set(state.tx.filter((t) => t.src === 'haspa').map((t) => t.acc))) {
      const l = state.tx.filter((t) => t.acc === acc);
      if (l.length < 8 || l.some((t) => t.cents % 100)) continue;
      const m = new Map();
      for (const t of l) {
        const p = t.id.split('|'), alt = t.id;
        t.cents /= 100; p[3] = String(t.cents); t.id = p.join('|');
        m.set(alt, t.id);
      }
      umbenennen(state, m);
      zahl += l.length;
    }
    return zahl;
  };

  /* Übernimmt eine gelesene Datei in den Bestand. Bekannte Buchungen werden übersprungen. */
  FD.merge = function (state, o) {
    const da = new Set(state.tx.map((t) => t.id)), richtig = new Set(o.tx.map((t) => t.id)), um = new Map();
    for (const t of o.tx) for (const a of t.alt || []) if (da.has(a) && !richtig.has(a) && !da.has(t.id)) { um.set(a, t); break; }
    if (um.size) {
      state.tx = state.tx.map((t) => (um.has(t.id) ? ohneAlt(um.get(t.id)) : t));
      umbenennen(state, new Map([...um].map(([a, t]) => [a, t.id])));
    }
    // Reste der falschen Fassung, wenn die richtige Buchung schon da ist
    const weg = new Set(o.tx.filter((t) => da.has(t.id)).flatMap((t) => t.alt || []).filter((a) => da.has(a) && !richtig.has(a)));
    if (weg.size) state.tx = state.tx.filter((t) => !weg.has(t.id));
    const jetzt = new Set(state.tx.map((t) => t.id));
    const neu = o.tx.filter((t) => !jetzt.has(t.id)).map(ohneAlt);
    state.tx.push(...neu);
    for (const a of o.anchors) {
      const alt = state.anchors[a.acc];
      if (alt && (alt.date > a.date || (alt.date === a.date && !a.exact))) continue;
      FD.setAnchor(state, a.acc, a.date, a.cents, a.exact);
    }
    for (const p of o.prices) FD.setPrice(state, p.isin, p.date, p.price);
    return { neu: neu.length, korrigiert: um.size, bekannt: o.tx.length - neu.length - um.size };
  };

  /* Kontostand festhalten. Ist er nicht der Tagesendstand, merkt sich die App, welche
     Buchungen des Tages schon enthalten sind. Später nachgeladene zählen dann dazu. */
  FD.setAnchor = function (state, acc, date, cents, exact) {
    state.anchors[acc] = { date, cents, same: exact ? null : state.tx.filter((t) => t.acc === acc && t.date === date).map((t) => t.id) };
  };
  FD.setPrice = function (state, isin, date, price) {
    const l = (state.prices[isin] = (state.prices[isin] || []).filter((p) => p.date !== date));
    l.push({ date, price });
    l.sort((a, b) => (a.date < b.date ? -1 : 1));
  };

  FD.leererBestand = () => ({ v: 1, tx: [], anchors: {}, prices: {}, cash: [], cats: {}, rules: {}, pairs: {}, imports: [], punktGeprueft: true });
})(globalThis);
