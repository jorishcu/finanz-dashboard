// Prüft die App im echten Browser. Start: node tests/browser.mjs [Ordner für Bilder]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright');
const root = path.resolve(import.meta.dirname, '..'), out = process.argv[2] || fs.mkdtempSync('/tmp/fd-');
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff': 'font/woff', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const angekommen = [];
const srv = http.createServer((q, a) => { angekommen.push(q.url); const f = path.join(root, q.url === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f)) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'content-type': TYP[path.extname(f)] || 'text/plain' }); a.end(fs.readFileSync(f)); }).listen(0, '127.0.0.1');
await new Promise((r) => srv.on('listening', r));
const url = `http://localhost:${srv.address().port}/`;
const b = await chromium.launch();
const probleme = [], anfragen = [];
const seite = async (o) => { const c = await b.newContext({ locale: 'de-DE', acceptDownloads: true, ...o }), p = await c.newPage(); p.on('pageerror', (e) => probleme.push(String(e))); p.on('console', (m) => m.type() === 'error' && probleme.push(m.text())); p.on('request', (r) => anfragen.push(r.url())); await p.goto(url); return p; };
const breite = async (p, wo) => { const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(x <= 0, `${wo}: Seite ist ${x}px zu breit`); };

const reiter = (p, name) => p.locator('.nav').getByRole('button', { name }).click();
const ansicht = (p, name) => p.locator('.seg.voll').getByRole('button', { name }).click();

// 1. Beispieldaten in allen Ansichten
for (const [name, o] of [['handy', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }], ['klein', { viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true }], ['breit', { viewport: { width: 1280, height: 900 } }], ['dunkel', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark' }]]) {
  const p = await seite(o);
  await p.locator('.tor input[name=pw]').waitFor();
  await p.screenshot({ path: `${out}/${name}-tor.png` });
  await p.getByText('Erst mit Beispieldaten ansehen').click();
  for (const [r, l] of [['Übersicht', [null]], ['Ausgaben', ['Monat', 'Fixkosten', 'Buchungen']], ['Vermögen', ['Verlauf', 'Depot']], ['Einstellungen', ['Dateien', 'Sicherheit']]]) {
    await reiter(p, r);
    for (const a of l) {
      if (a) await ansicht(p, a);
      await p.waitForTimeout(450);
      await breite(p, `${name} ${r} ${a}`);
      await p.screenshot({ path: `${out}/${name}-${a || r}.png`, fullPage: true });
    }
  }
  await p.context().close();
}

// 1b. Wischen wechselt den Reiter
{
  const p = await seite({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await p.getByText('Erst mit Beispieldaten ansehen').click();
  const cdp = await p.context().newCDPSession(p);
  const wisch = async (von, bis, y = 700) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: von, y }] }); for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: von + ((bis - von) * i) / 6, y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(450); };
  const aktiv = () => p.locator('.nav [aria-current]').getAttribute('data-tab');
  await p.evaluate(() => scrollTo(0, 900)); await p.waitForTimeout(200);
  await wisch(320, 60); assert.equal(await aktiv(), 'ausgaben');
  await wisch(320, 60); assert.equal(await aktiv(), 'vermoegen');
  await wisch(60, 320); assert.equal(await aktiv(), 'ausgaben');
  await wisch(200, 170); assert.equal(await aktiv(), 'ausgaben', 'kurzes Zucken wechselt nicht');
  await p.context().close();
}

// 2. Eigener Tresor: anlegen, Dateien laden, sperren, öffnen
const p = await seite({ viewport: { width: 390, height: 844 } });
const PW = 'vier zufaellige worte test';
await p.locator('.tor input[name=pw]').fill(PW); await p.locator('.tor input[name=pw2]').fill(PW);
await p.getByRole('button', { name: 'Tresor anlegen' }).click();
await p.getByRole('button', { name: 'Dateien auswählen' }).waitFor();
const camt = (tag, eintraege, saldo) => `<?xml version="1.0" encoding="UTF-8"?><Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.052.001.08"><BkToCstmrAcctRpt><Rpt><Acct><Id><IBAN>DE02200505500000000000</IBAN></Id></Acct><Bal><Tp><CdOrPrtry><Cd>CLBD</Cd></CdOrPrtry></Tp><Amt Ccy="EUR">${saldo}</Amt><CdtDbtInd>CRDT</CdtDbtInd><Dt><Dt>${tag}</Dt></Dt></Bal>${eintraege}</Rpt></BkToCstmrAcctRpt></Document>`;
const ntry = (tag, n, dir, name, zweck, iban) => `<Ntry><Amt Ccy="EUR">${n}</Amt><CdtDbtInd>${dir}</CdtDbtInd><Sts><Cd>BOOK</Cd></Sts><BookgDt><Dt>${tag}</Dt></BookgDt><NtryDtls><TxDtls><RltdPties><${dir === 'DBIT' ? 'Cdtr' : 'Dbtr'}><Pty><Nm>${name}</Nm></Pty></${dir === 'DBIT' ? 'Cdtr' : 'Dbtr'}><${dir === 'DBIT' ? 'Cdtr' : 'Dbtr'}Acct><Id><IBAN>${iban}</IBAN></Id></${dir === 'DBIT' ? 'Cdtr' : 'Dbtr'}Acct></RltdPties><RmtInf><Ustrd>${zweck}</Ustrd></RmtInf></TxDtls></NtryDtls><AddtlNtryInf>Buchung</AddtlNtryInf></Ntry>`;
const zip = (files) => { const l = [], c = []; let off = 0; for (const [n, t] of files) { const nb = Buffer.from(n), d = Buffer.from(t), z = zlib.deflateRawSync(d), crc = zlib.crc32(d); const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(z.length, 18); lh.writeUInt32LE(d.length, 22); lh.writeUInt16LE(nb.length, 26); const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(z.length, 20); ch.writeUInt32LE(d.length, 24); ch.writeUInt16LE(nb.length, 28); ch.writeUInt32LE(off, 42); l.push(lh, nb, z); c.push(ch, nb); off += 30 + nb.length + z.length; } const cd = Buffer.concat(c), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16); return Buffer.concat([...l, cd, e]); };
const z = zip([['a.xml', camt('2026-12-01', ntry('2026-12-01', '10.50', 'DBIT', 'REWE &lt;img src=x onerror=alert(1)&gt;', 'Einkauf', 'DE11'), '989.50')], ['b.xml', camt('2026-12-04', ntry('2026-12-04', '2000.00', 'CRDT', 'Firma', 'Gehalt', 'DE22') + ntry('2026-12-04', '12.99', 'DBIT', 'PayPal Europe', 'Ihr Einkauf bei Spotify AB', 'DE33'), '2976.51')]]);
// Dieselbe Rewe-Buchung noch einmal als CSV: darf nicht doppelt erscheinen
const csv = 'Auftragskonto;Buchungstag;Verwendungszweck;Beguenstigter/Zahlungspflichtiger;Kontonummer/IBAN;Betrag;Waehrung;Info\nDE02200505500000000000;01.12.26;Einkauf anders;REWE;DE11;-10,50;EUR;Umsatz gebucht\n';
const laden = async (files) => { await p.setInputFiles('input[type=file]', files); await p.getByRole('heading', { name: 'Gefunden' }).waitFor(); };
await laden([{ name: 'haspa.zip', mimeType: 'application/zip', buffer: z }, { name: 'haspa.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) }, { name: 'quatsch.csv', mimeType: 'text/csv', buffer: Buffer.from('a;b\n1;2') }]);
const d = await p.getByRole('dialog').innerText();
assert.match(d, /3 neue Buchungen/); assert.match(d, /0 neue Buchungen, 1 schon vorhanden/); assert.match(d, /Kopfzeile nicht erkannt/);
await p.screenshot({ path: `${out}/import.png` });
await p.getByRole('button', { name: 'Übernehmen' }).click();
await p.locator('.stand').waitFor();
assert.match(await p.locator('.stand').innerText(), /2\.976,51/);
assert.equal(await p.locator('img').count(), 0, 'Text aus Dateien wird nicht als HTML gelesen');
await breite(p, 'eigene Daten');

// Kategorie ändern, dann sperren und wieder öffnen
await reiter(p, 'Ausgaben'); await ansicht(p, 'Buchungen');
await p.locator('button.zeile', { hasText: 'Firma' }).click(); await p.locator('select[name=k]').selectOption('einnahme'); await p.getByRole('button', { name: 'Speichern' }).click();
await p.waitForTimeout(300);
const roh = await p.evaluate(() => new Promise((ok) => { const r = indexedDB.open('finanz-dashboard'); r.onsuccess = () => { const q = r.result.transaction('tresor').objectStore('tresor').get('block'); q.onsuccess = () => ok(JSON.stringify(q.result)); }; }));
assert.ok(!/rewe|spotify|gehalt|DE0220/i.test(roh), 'Im Speicher steht nichts lesbar');
await reiter(p, 'Einstellungen'); await ansicht(p, 'Sicherheit');
const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Sicherung herunterladen' }).click()]);
const sich = `${out}/sicherung.json`; await dl.saveAs(sich); assert.ok(!/rewe|spotify/i.test(fs.readFileSync(sich, 'utf8')));
await p.reload();
await p.locator('.tor input[name=pw]').fill('falsches passwort'); await p.getByRole('button', { name: 'Öffnen' }).click();
await p.getByText('Das Passwort stimmt nicht.').waitFor();
await p.locator('.tor input[name=pw]').fill(PW); await p.getByRole('button', { name: 'Öffnen' }).click();
assert.match(await p.locator('.stand').innerText(), /2\.976,51/);

// 3. Kein Upload möglich: gezählt wird, was beim Server wirklich ankommt
const vorher = angekommen.length;
await p.evaluate(async (u) => {
  await fetch(u + 'fetch').catch(() => {});
  try { navigator.sendBeacon(u + 'beacon', 'x'); } catch {}
  try { const x = new XMLHttpRequest(); x.open('POST', u + 'xhr'); x.send('x'); } catch {}
  await new Promise((r) => { const i = new Image(); i.onload = i.onerror = r; i.src = u.replace('localhost', '127.0.0.1') + 'bild'; });
  const f = document.createElement('form'); f.method = 'post'; f.action = u + 'formular'; document.body.append(f); f.submit();
  await new Promise((r) => setTimeout(r, 500));
}, url + 'geheim-');
assert.deepEqual(angekommen.slice(vorher), [], 'Nichts darf ankommen');
assert.ok(angekommen.every((u) => /^\/($|js\/|css\/|fonts\/|icon|manifest)/.test(u)), 'nur eigene Programmdateien geladen');
assert.deepEqual([...new Set(anfragen.filter((u) => !/^(blob|data):/.test(u) && !u.includes('geheim')).map((u) => new URL(u).origin))], [new URL(url).origin]);

// 4. Zweites Gerät: Sicherung laden
const q = await seite({ viewport: { width: 1280, height: 900 } });
await q.setInputFiles('input[type=file]', sich);
await q.getByLabel('Passwort der Sicherung').fill(PW); await q.getByRole('button', { name: 'Laden', exact: true }).click();
await q.locator('.stand').waitFor(); assert.match(await q.locator('.stand').innerText(), /2\.976,51/);
await reiter(q, 'Einstellungen'); await ansicht(q, 'Sicherheit'); await q.getByRole('button', { name: 'Passwort ändern' }).click();
await q.getByLabel('Bisheriges Passwort').fill(PW); await q.locator('dialog input[name=pw]').fill(PW + '2'); await q.locator('dialog input[name=pw2]').fill(PW + '2');
await q.getByRole('dialog').getByRole('button', { name: 'Passwort ändern' }).click(); await q.getByText('Passwort geändert').waitFor();
await q.reload(); await q.locator('.tor input[name=pw]').fill(PW + '2'); await q.getByRole('button', { name: 'Öffnen' }).click(); await q.locator('.stand').waitFor();

const echt = probleme.filter((x) => !/Content Security Policy|violates the following/i.test(x));
assert.deepEqual(echt, []);
console.log('Browserprüfung bestanden. Bilder:', out);
await b.close(); srv.close();
