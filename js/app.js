/* Oberfläche: Anmeldung, Navigation und alle Seiten. */
(function (g) {
  'use strict';
  const FD = g.FD, h = FD.h, T = FD.tresor, K = FD.KAT;
  const app = document.getElementById('app');

  /* ---------- Zustand ---------- */
  const A = { s: null, r: null, demo: false, fluechtig: false, seite: 'uebersicht', ym: null, spanne: 12, filter: {}, mehr: 100 };
  const FARBE = { depot: 'var(--c-depot)', tr: 'var(--c-tr)', paypal: 'var(--c-paypal)', bar: 'var(--c-bar)' };
  const farbe = (id) => {
    if (FARBE[id]) return FARBE[id];
    const hs = A.r.konten.filter((k) => k.src === 'haspa').map((k) => k.id);
    return hs.indexOf(id) > 0 ? 'var(--c-haspa2)' : 'var(--c-haspa)';
  };
  const punkt = (id) => h('i', { class: 'farbe', css: { '--c': farbe(id) } });
  const kontoName = (id) => { const k = A.r.konten.find((x) => x.id === id); return k ? k.name : id; };

  function neu() {
    A.r = FD.rechne(A.s);
    const ms = [...A.r.monate.keys()];
    if (!ms.includes(A.ym)) A.ym = ms[ms.length - 1] || FD.today().slice(0, 7);
  }
  async function aendern(f, meldung) {
    f(A.s);
    neu(); zeichne();
    if (!A.demo && !A.fluechtig) {
      try { await T.speichern(A.s); } catch { return toast('Speichern hat nicht geklappt. Lade zur Sicherheit unter Einstellungen eine Sicherung herunter.'); }
    }
    if (meldung) toast(meldung);
  }

  let tt;
  function toast(text) {
    document.querySelectorAll('.toast').forEach((x) => x.remove());
    const el = h('div', { class: 'toast', role: 'status' }, text);
    document.body.append(el);
    clearTimeout(tt); tt = setTimeout(() => el.remove(), 5000);
  }

  /* Dialog. felder: Inhalt. ok(form) darf einen Fehlertext liefern, dann bleibt er offen. */
  function dialog(titel, inhalt, okText, ok, gefahr) {
    const fehler = h('p', { class: 'warn', role: 'alert', hidden: true });
    const okBtn = okText && h('button', { class: 'knopf ' + (gefahr ? 'gefahr' : 'haupt'), type: 'submit' }, okText);
    const form = h('form', { onsubmit: async (e) => {
      e.preventDefault();
      if (okBtn) okBtn.disabled = true;
      const f = ok ? await ok(form) : null;
      if (okBtn) okBtn.disabled = false;
      if (typeof f === 'string') { fehler.textContent = f; fehler.hidden = false; } else d.close();
    } }, h('h2', null, titel), inhalt, fehler, h('div', { class: 'reihe' }, okBtn, h('button', { class: 'knopf', type: 'button', onclick: () => d.close() }, okText ? 'Abbrechen' : 'Schließen')));
    const d = h('dialog', { onclose: () => d.remove() }, form);
    document.body.append(d);
    d.showModal();
    return d;
  }

  const ICON = {
    uebersicht: 'M3 14c2 0 2-2 4.500-2s2.500 2 4.500 2 2-2 4.500-2 2.500 2 4.500 2M3 19c2 0 2-2 4.500-2s2.500 2 4.500 2 2-2 4.500-2 2.500 2 4.500 2M12 8V3M9 5h6',
    ausgaben: 'M5 20V10M12 20V4M19 20v-7',
    vermoegen: 'M3 20h18M3 16l6-6 4 4 8-9',
    depot: 'M4 7h16v12H4zM9 7V4h6v3M4 12h16',
    buchungen: 'M4 6h16M4 12h16M4 18h10',
    laden: 'M12 16V4M7 9l5-5 5 5M4 20h16',
    einstellungen: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5',
    sperren: 'M6 11h12v9H6zM9 11V7a3 3 0 0 1 6 0v4',
  };
  const icon = (n) => h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d: ICON[n] }));

  /* ---------- Anmeldung ---------- */
  const pwFeld = (name, label, neuesPw, hilfe) => h('label', { class: 'feld-l' }, label, h('input', { type: 'password', name, autocomplete: neuesPw ? 'new-password' : 'current-password', required: true, minlength: neuesPw ? 12 : null }), hilfe && h('small', null, hilfe));
  const tor = (...inhalt) => app.replaceChildren(h('main', { class: 'tor' }, h('div', { class: 'tor-blatt' }, ...inhalt)));

  function formular(felder, knopf, ok) {
    const fehler = h('p', { class: 'warn', role: 'alert', hidden: true }), btn = h('button', { class: 'knopf haupt', type: 'submit' }, knopf);
    const f = h('form', { onsubmit: async (e) => {
      e.preventDefault();
      btn.disabled = true; btn.textContent = 'Einen Moment …'; fehler.hidden = true;
      const m = await ok(f).catch((x) => x.message || 'Das hat nicht geklappt.');
      btn.disabled = false; btn.textContent = knopf;
      if (m) { fehler.textContent = m; fehler.hidden = false; }
    } }, felder, fehler, btn);
    return f;
  }
  const pwPruefen = (f) => (f.pw.value.length < 12 ? 'Nimm mindestens 12 Zeichen, zum Beispiel vier zufällige Wörter.' : f.pw.value !== f.pw2.value ? 'Die beiden Passwörter sind verschieden.' : null);

  async function start(hinweis) {
    A.s = A.r = null; A.demo = A.fluechtig = false;
    const kann = await T.bereit(), block = kann ? await T.vorhanden() : null;
    const demoBtn = h('button', { class: 'link', type: 'button', onclick: demo }, 'Erst mit Beispieldaten ansehen');
    const wahl = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => wahl.files[0] && ausSicherung(wahl.files[0], !!block) });
    const sicher = h('button', { class: 'link', type: 'button', onclick: () => wahl.click() }, 'Sicherung von einem anderen Gerät laden');
    const kopf = [h('h1', null, 'Finanz Dashboard'), hinweis && h('p', { class: 'hinweis' }, hinweis)];
    if (!kann) {
      return tor(kopf, h('p', null, 'In dieser Ansicht kann der Browser nichts dauerhaft speichern. Du kannst alles ausprobieren, auch mit eigenen Dateien. Beim Schließen ist es wieder weg.'),
        h('button', { class: 'knopf haupt', onclick: demo }, 'Mit Beispieldaten ansehen'),
        h('button', { class: 'knopf', onclick: () => { A.fluechtig = true; rein(FD.leererBestand(), 'dateien'); } }, 'Leer starten, ohne zu speichern'));
    }
    if (block) {
      tor(kopf, formular([pwFeld('pw', 'Passwort')], 'Öffnen', async (f) => {
        let daten;
        try { daten = await T.oeffnen(f.pw.value, await T.vorhanden()); } catch { return 'Das Passwort stimmt nicht.'; }
        rein(daten);
      }), h('div', { class: 'trenner' }, sicher, demoBtn, wahl));
      app.querySelector('input[type=password]').focus();
      return;
    }
    tor(kopf, h('p', null, 'Lege ein Passwort fest. Damit werden deine Daten auf diesem Gerät verschlüsselt.'),
      formular([pwFeld('pw', 'Passwort', true, 'Mindestens 12 Zeichen'), pwFeld('pw2', 'Passwort wiederholen', true)], 'Tresor anlegen', async (f) => {
        const m = pwPruefen(f);
        if (m) return m;
        const leer = FD.leererBestand();
        await T.anlegen(f.pw.value, leer);
        rein(leer, 'dateien');
      }),
      h('p', { class: 'klein leise' }, 'Schreib dir das Passwort auf. Ohne das Passwort kommt niemand an die Daten, auch du nicht.'),
      h('div', { class: 'trenner' }, demoBtn, sicher, wahl));
  }

  async function ausSicherung(datei, ersetzt) {
    let block;
    try { block = T.lesen(await datei.text()); } catch (e) { return toast(e.message); }
    dialog('Sicherung laden', [
      h('p', null, `Stand der Sicherung: ${new Date(block.stand).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })} Uhr.`),
      ersetzt && h('p', { class: 'hinweis' }, 'Die Daten auf diesem Gerät werden durch die Sicherung ersetzt.'),
      pwFeld('pw', 'Passwort der Sicherung'),
    ], ersetzt ? 'Ersetzen' : 'Laden', async (f) => {
      let daten;
      try { daten = await T.oeffnen(f.pw.value, block); } catch { return 'Das Passwort passt nicht zu dieser Sicherung.'; }
      await T.uebernehmen(block);
      rein(daten);
    }, ersetzt);
  }

  async function demo() {
    A.demo = true;
    rein(await FD.demoBestand(FD.today()));
  }
  function rein(daten, seite) {
    A.s = Object.assign(FD.leererBestand(), daten);
    A.ym = null; A.filter = {}; A.seite = seite || (A.s.tx.length ? 'uebersicht' : 'dateien');
    if (T.offen() && kanal) kanal.postMessage('offen');
    neu(); zeichne();
  }
  async function sperren(hinweis) {
    document.querySelectorAll('dialog').forEach((d) => d.close());
    T.sperren();
    await start(hinweis);
  }

  // Nur ein Fenster darf offen sein, sonst überschreiben sie sich gegenseitig.
  const kanal = g.BroadcastChannel ? new BroadcastChannel('finanz-dashboard') : null;
  if (kanal) kanal.onmessage = () => { if (T.offen() && A.s && !A.demo) sperren('Das Dashboard ist in einem anderen Fenster offen. Dieses hier wurde gesperrt.'); };

  // Nach 15 Minuten ohne Eingabe sperren
  let zuletzt = Date.now();
  for (const e of ['pointerdown', 'keydown', 'scroll']) addEventListener(e, () => { zuletzt = Date.now(); }, { passive: true, capture: true });
  const ruhe = () => { if (T.offen() && A.s && !A.demo && Date.now() - zuletzt > 15 * 60e3) sperren('Nach 15 Minuten Pause automatisch gesperrt.'); };
  setInterval(ruhe, 20e3);
  document.addEventListener('visibilitychange', ruhe);

  /* ---------- Rahmen ---------- */
  const SEITEN = [['uebersicht', 'Übersicht'], ['ausgaben', 'Ausgaben'], ['vermoegen', 'Vermögen'], ['depot', 'Depot'], ['buchungen', 'Buchungen']];
  function geh(seite, filter) {
    A.seite = seite; A.mehr = 100;
    if (seite === 'buchungen') A.filter = filter || {};
    zeichne();
    scrollTo(0, 0);
    app.querySelector('main').focus({ preventScroll: true });
  }
  function zeichne() {
    // Tastaturfokus über das Neuzeichnen retten
    const f = document.activeElement, merk = f && app.contains(f) && /^(BUTTON|g)$/.test(f.tagName) ? [f.tagName, f.getAttribute('aria-label') || f.textContent] : null;
    const leer = !A.r.tx.length && !A.r.konten.length;
    const seite = leer && !['dateien', 'einstellungen'].includes(A.seite) ? leerSeite() : S[A.seite]();
    app.replaceChildren(
      ...[A.demo && h('div', { class: 'demo' }, h('span', null, 'Das sind erfundene Beispieldaten.'), h('button', { onclick: () => start() }, 'Eigene Daten verwenden')),
        A.fluechtig && h('div', { class: 'demo' }, 'Nichts wird gespeichert. Beim Schließen ist alles weg.')].filter(Boolean),
      h('header', { class: 'kopf' },
        h('span', { class: 'marke' }, 'Finanz Dashboard'),
        h('nav', { class: 'nav', 'aria-label': 'Bereiche' }, SEITEN.map(([id, name]) => h('button', { 'aria-current': A.seite === id ? 'page' : null, onclick: () => geh(id) }, icon(id), name))),
        h('button', { class: 'knopf', 'aria-current': A.seite === 'dateien' ? 'page' : null, onclick: () => geh('dateien') }, icon('laden'), 'Dateien'),
        h('button', { class: 'knopf icon', title: 'Einstellungen', 'aria-label': 'Einstellungen', onclick: () => geh('einstellungen') }, icon('einstellungen')),
        !A.demo && !A.fluechtig && h('button', { class: 'knopf icon', title: 'Sperren', 'aria-label': 'Sperren', onclick: () => sperren() }, icon('sperren'))),
      h('main', { tabindex: -1 }, seite));
    if (merk) { const x = [...app.querySelectorAll(merk[0])].find((e) => (e.getAttribute('aria-label') || e.textContent) === merk[1] && !e.disabled); if (x) x.focus({ preventScroll: true }); }
  }
  const leerSeite = () => h('div', { class: 'innen' }, h('section', { class: 'blatt' }, h('h1', null, 'Hier erscheint gleich deine Übersicht'), h('p', null, 'Lade zuerst einen Export von Haspa, PayPal oder Trade Republic.'), h('div', null, h('button', { class: 'knopf haupt', onclick: () => geh('dateien') }, 'Dateien laden'))));

  /* ---------- Bausteine ---------- */
  const zeile = (t, mitDatum) => h('li', null, h('button', { class: 'zeile', onclick: () => detail(t) },
    punkt(t.acc), h('span', { class: 'haupttext' }, t.name),
    h('span', { class: 'geld rechts' + (t.art === 'ein' || (t.cents > 0 && t.art !== 'neutral') ? ' plus' : t.art === 'neutral' ? ' leise' : '') }, FD.eurSign(t.cents)),
    h('span', { class: 'unter klein leise' }, [mitDatum && FD.dShort(t.date), K[t.kat].name, t.bank && 'über PayPal'].filter(Boolean).join(', '))));

  function monatswahl(titelTag) {
    const ms = [...A.r.monate.keys()], i = ms.indexOf(A.ym);
    const b = (d, txt, label) => h('button', { class: 'knopf', 'aria-label': label, disabled: !ms[i + d], onclick: () => { A.ym = ms[i + d]; zeichne(); } }, txt);
    return h('div', { class: 'monatswahl' }, b(-1, '‹', 'Voriger Monat'), h(titelTag || 'h1', { 'aria-live': 'polite' }, FD.dMonth(A.ym)), b(1, '›', 'Nächster Monat'));
  }

  function kategorien(m, max) {
    const l = Object.entries(m.kat).filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1]);
    if (!l.length) return h('p', { class: 'leise' }, 'In diesem Monat gibt es keine Ausgaben.');
    const vor = A.r.monate.get(FD.addMonths(m.ym, -1)), gr = l[0][1];
    return h('ul', { class: 'zeilen' }, l.slice(0, max || 99).map(([k, c]) => {
      const d = vor ? c - (vor.kat[k] || 0) : null;
      return h('li', null, h('button', { class: 'kat', onclick: () => geh('buchungen', { kat: k, ym: m.ym }) },
        h('span', null, K[k].name), h('span', { class: 'geld' }, FD.eur(c)),
        h('span', { class: 'bahn' }, h('i', { class: 'balken', css: { '--c': 'var(--aus)', '--w': (c / gr) * 100 } })),
        !max && d !== null && h('span', { class: 'klein leise bahn' }, Math.abs(d) < 100 ? 'wie im Vormonat' : `${FD.eur0(Math.abs(d))} ${d > 0 ? 'mehr' : 'weniger'} als im Vormonat`)));
    }));
  }

  function fragenBlock() {
    const n = A.r.fragen.length;
    if (!n) return null;
    return h('section', { class: 'hinweis' },
      h('h2', null, n === 1 ? 'Gehören diese Buchungen zusammen?' : `${n} Buchungspaare: Gehören sie zusammen?`),
      h('p', null, 'Betrag und Zeitraum passen, sicher ist es nicht. Bis du antwortest, zählt jedes Paar als eine Buchung.'),
      A.r.fragen.slice(0, 5).map((f) => h('div', { class: 'paar' },
        [f.a, (f.b.kind === 'bank' && f.b.rel && A.r.tx.find((x) => x.code === f.b.rel)) || f.b].map((t) => h('div', { class: 'paar-zeile' }, h('span', null, punkt(t.acc), ` ${kontoName(t.acc)}, ${FD.dDate(t.date)}: ${t.name}`), h('span', { class: 'geld' }, FD.eurSign(t.cents)))),
        h('div', { class: 'reihe' },
          h('button', { class: 'knopf', onclick: () => aendern((s) => { s.pairs[f.key] = 'gleich'; }) }, 'Gehört zusammen'),
          h('button', { class: 'knopf', onclick: () => aendern((s) => { s.pairs[f.key] = 'anders'; }) }, 'Sind zwei verschiedene')))));
  }

  const standHinweis = () => {
    const o = A.r.konten.filter((k) => k.offen);
    if (!o.length) return null;
    return h('section', { class: 'hinweis' }, h('h2', null, 'Kontostand fehlt'),
      h('p', null, 'Die Datei enthält nur Buchungen, keinen Kontostand. Trag ihn einmal ein, dann stimmen Vermögen und Verlauf.'),
      h('div', { class: 'reihe' }, o.map((k) => h('button', { class: 'knopf', onclick: () => standDialog(k) }, `Stand für ${k.name} eintragen`))));
  };

  function standDialog(k) {
    dialog(`Kontostand ${k.name}`, [
      h('p', { class: 'leise' }, `Die letzte bekannte Buchung ist vom ${FD.dDate(k.letzte)}. Nimm am besten den Kontostand von diesem Tag, nach allen Buchungen.`),
      h('label', { class: 'feld-l' }, 'Datum', h('input', { type: 'date', name: 'd', required: true, value: k.letzte, max: FD.today() })),
      h('label', { class: 'feld-l' }, 'Kontostand in Euro', h('input', { name: 'b', inputmode: 'text', required: true, placeholder: '1.234,56', autocomplete: 'off' })),
    ], 'Speichern', (f) => {
      const n = FD.parseNum(f.b.value), d = FD.parseDate(f.d.value);
      if (n === null) return 'Der Betrag ist nicht lesbar. Beispiel: 1.234,56';
      if (!d) return 'Wähle ein Datum.';
      aendern((s) => FD.setAnchor(s, k.id, d, FD.cent(n), false), 'Kontostand gespeichert');
    });
  }

  function detail(t) {
    const gleich = A.r.tx.filter((x) => FD.payeeKey(x.name) === FD.payeeKey(t.name)).length;
    const sel = h('select', { name: 'k' }, Object.entries(K).map(([k, v]) => h('option', { value: k, selected: k === t.kat }, v.name)));
    const paar = t.bank || t.mit || t.fuer;
    dialog(t.name, [
      h('p', { class: 'stand geld' }, h('strong', null, FD.eurSign(t.cents)), ` am ${FD.dDate(t.date)}, ${kontoName(t.acc)}`),
      t.text && h('p', { class: 'klein leise', css: { 'overflow-wrap': 'anywhere' } }, t.text),
      paar && h('p', { class: 'klein' }, t.bank ? `Abgebucht am ${FD.dDate(t.bank.date)} bei ${kontoName(t.bank.acc)}. Zählt nur einmal.` : `Gehört zu ${kontoName(paar.acc)}, ${FD.dDate(paar.date)}.`),
      h('label', { class: 'feld-l' }, 'Kategorie', sel),
      gleich > 1 && !t.intern && h('label', { class: 'haken' }, h('input', { type: 'checkbox', name: 'alle' }), `Für alle ${gleich} Buchungen von diesem Empfänger, auch künftige`),
    ], 'Speichern', (f) => {
      const k = f.k.value, alle = f.alle && f.alle.checked;
      if (k === t.kat && !alle) return;
      aendern((s) => {
        if (!alle) { s.cats[t.id] = k; return; }
        const key = FD.payeeKey(t.name);
        s.rules[key] = k;
        // Einzelne Zuordnungen desselben Empfängers weichen der neuen Regel; feste Arten direkt setzen
        for (const x of A.r.tx) if (FD.payeeKey(x.name) === key && !x.intern) { if (['kapital', 'abgaben', 'trade', 'corp'].includes(x.kind)) s.cats[x.id] = k; else delete s.cats[x.id]; }
      }, 'Kategorie gespeichert');
    });
  }

  /* ---------- Seiten ---------- */
  const S = {};

  S.uebersicht = () => {
    const r = A.r, m = r.monat(A.ym), heute = FD.day(FD.today());
    const von = A.spanne ? FD.day(FD.addMonths(FD.today().slice(0, 7), -A.spanne) + '-01') + new Date().getDate() - 1 : r.ersterTag;
    const v = r.verlauf(von, heute), d = v.summe[v.summe.length - 1] - v.summe[0];
    const rest = m.ein - m.aus, gr = Math.max(m.ein, m.aus, 1);
    return [
      h('section', { class: 'pegel' }, h('div', { class: 'pegel-innen' },
        h('h1', null, 'Gesamtvermögen'),
        h('p', { class: 'stand' }, FD.eur(r.vermoegen)),
        h('p', { class: 'delta' }, h('b', null, FD.eurSign(d)), ` seit ${FD.dDate(FD.iso(v.days[0]))}`),
        h('div', { class: 'spanne', role: 'group', 'aria-label': 'Zeitraum' }, [[3, '3 Monate'], [6, '6 Monate'], [12, '1 Jahr'], [0, 'Alles']].map(([n, t]) => h('button', { 'aria-pressed': String(A.spanne === n), onclick: () => { A.spanne = n; zeichne(); } }, t))),
        FD.pegel(v))),
      h('div', { class: 'innen zwei' },
        [fragenBlock(), standHinweis()].filter(Boolean).map((x) => { x.classList.add('breit'); return x; }),
        h('section', { class: 'blatt' },
          monatswahl('h2'),
          h('p', null, rest >= 0 ? (A.ym === FD.today().slice(0, 7) ? 'Bisher übrig: ' : 'Übrig geblieben: ') : 'Mehr ausgegeben als eingenommen: ', h('strong', { class: 'geld' }, FD.eur(Math.abs(rest)))),
          h('div', { class: 'fluss' }, [['Einnahmen', m.ein, 'var(--ein)'], ['Ausgaben', m.aus, 'var(--aus)']].map(([n, c, f]) => h('div', null, h('span', null, n), h('i', { class: 'balken', css: { '--c': f, '--w': Math.max(0, (c / gr) * 100) } }), h('span', { class: 'geld' }, FD.eur(c))))),
          h('h3', null, 'Größte Ausgaben'), kategorien(m, 5),
          h('div', null, h('button', { class: 'link', onclick: () => geh('ausgaben') }, 'Alle Ausgaben ansehen'))),
        h('div', { class: 'stapel-sp' },
          h('section', { class: 'blatt' }, h('h2', null, 'Konten'), kontenListe()),
          h('section', { class: 'blatt' }, h('h2', null, 'Letzte Buchungen'),
            h('ul', { class: 'zeilen' }, r.tx.filter((t) => !t.gekoppelt).slice(-6).reverse().map((t) => zeile(t, true))),
            h('div', null, h('button', { class: 'link', onclick: () => geh('buchungen') }, 'Alle Buchungen ansehen'))))),
    ];
  };

  function kontenListe() {
    const r = A.r;
    return h('ul', { class: 'zeilen' },
      r.depot.pos.length > 0 && h('li', null, h('button', { class: 'zeile', onclick: () => geh('depot') }, punkt('depot'), h('span', null, 'Depot'), h('span', { class: 'geld' }, FD.eur(r.depot.wert)), h('span', { class: 'unter klein leise' }, `Kurse vom ${FD.dDate(r.depot.stand)}`))),
      r.konten.slice().reverse().map((k) => h('li', null, h('button', { class: 'zeile', onclick: () => standDialog(k), title: 'Kontostand eintragen' }, punkt(k.id), h('span', null, k.src === 'tr' ? 'Trade Republic Guthaben' : k.name), h('span', { class: 'geld' }, FD.eur(k.stand)), h('span', { class: 'unter klein leise' }, k.offen ? 'Kontostand fehlt noch' : `Stand ${FD.dDate(k.letzte)}`)))),
      h('li', null, h('button', { class: 'zeile', onclick: bargeld }, punkt('bar'), h('span', null, 'Bargeld'), h('span', { class: 'geld' }, FD.eur(r.bar)), h('span', { class: 'unter klein leise' }, r.barTag ? `Eingetragen am ${FD.dDate(r.barTag)}` : 'Noch nicht eingetragen'))),
      h('li', { class: 'summe' }, h('div', { class: 'zeile' }, h('span'), h('span', null, 'Gesamt'), h('span', { class: 'geld' }, FD.eur(r.vermoegen)))));
  }
  function bargeld() {
    dialog('Bargeld eintragen', h('label', { class: 'feld-l' }, 'Aktuelles Bargeld in Euro', h('input', { name: 'b', inputmode: 'decimal', required: true, autocomplete: 'off' })), 'Speichern', (f) => {
      const n = FD.parseNum(f.b.value);
      if (n === null || n < 0) return 'Der Betrag ist nicht lesbar. Beispiel: 80,00';
      const d = FD.today();
      aendern((s) => { s.cash = s.cash.filter((c) => c.date !== d).concat({ date: d, cents: FD.cent(n) }); }, 'Bargeld gespeichert');
    });
  }

  S.ausgaben = () => {
    const r = A.r, m = r.monat(A.ym), alle = [...r.monate.values()], fix = r.fix.reduce((s, f) => s + f.monat, 0);
    const vorher = alle.filter((x) => x.ym < A.ym).slice(-6), mittel = vorher.length ? Math.round(vorher.reduce((s, x) => s + x.aus, 0) / vorher.length) : null;
    return h('div', { class: 'innen zwei' },
      h('div', { class: 'breit' }, monatswahl()),
      h('section', { class: 'blatt breit' },
        h('dl', { class: 'kennzahlen' }, [['Ausgaben', FD.eur(m.aus)], ['Einnahmen', FD.eur(m.ein)], [m.ein >= m.aus ? 'Übrig' : 'Fehlbetrag', FD.eur(Math.abs(m.ein - m.aus))], mittel !== null && [vorher.length === 1 ? 'Ausgaben im Monat davor' : `Schnitt der ${vorher.length} Monate davor`, FD.eur(mittel)]].filter(Boolean).map(([a, b]) => h('div', null, h('dt', null, a), h('dd', null, b)))),
        h('div', { class: 'legende' }, h('span', null, h('i', { class: 'farbe', css: { '--c': 'var(--ein)' } }), 'Einnahmen'), h('span', null, h('i', { class: 'farbe', css: { '--c': 'var(--aus)' } }), 'Ausgaben')),
        FD.saeulen(alle, A.ym, (ym) => { A.ym = ym; zeichne(); }),
        tabelle(['Monat', 'Einnahmen', 'Ausgaben', 'Übrig'], alle.slice().reverse().map((x) => [FD.dMonth(x.ym), FD.eur(x.ein), FD.eur(x.aus), FD.eur(x.ein - x.aus)]))),
      h('section', { class: 'blatt' }, h('h2', null, 'Wofür'), kategorien(m)),
      h('section', { class: 'blatt' }, h('h2', null, 'Fixkosten'),
        r.fix.length ? [h('p', null, h('strong', { class: 'geld' }, FD.eur(fix)), ' im Monat, automatisch erkannt'),
          h('ul', { class: 'zeilen' }, r.fix.map((f) => h('li', null, h('button', { class: 'zeile', onclick: () => geh('buchungen', { q: f.name }) }, h('span'), h('span', { class: 'haupttext' }, f.name), h('span', { class: 'geld' }, FD.eur(f.cents)), h('span', { class: 'unter klein leise' }, `${f.takt}, wieder um den ${FD.dShort(f.naechste)}`)))))]
          : h('p', { class: 'leise' }, 'Noch nichts erkannt. Dafür braucht die App Buchungen aus mindestens drei Monaten.')));
  };

  const tabelle = (kopf, zeilen) => h('details', null, h('summary', null, 'Als Tabelle anzeigen'), h('div', { class: 'scroll' }, h('table', null, h('thead', null, h('tr', null, kopf.map((k) => h('th', { scope: 'col' }, k)))), h('tbody', null, zeilen.map((z) => h('tr', null, z.map((c) => h('td', null, c))))))));

  S.vermoegen = () => {
    const r = A.r, v = r.verlauf(r.ersterTag, FD.day(FD.today()));
    const enden = [...r.monate.keys()].map((ym) => Math.min(FD.day(FD.monthEnd(ym)), FD.day(FD.today())));
    const idx = enden.map((d) => { let i = 0; while (i < v.days.length - 1 && v.days[i + 1] <= d) i++; return i; });
    return h('div', { class: 'innen zwei' },
      h('section', { class: 'blatt breit' }, h('h1', null, 'Vermögen'), standHinweis(),
        h('div', { class: 'legende' }, v.teile.slice().reverse().map((t) => h('span', null, punkt(t.id), t.name))),
        FD.schichten(v, farbe),
        r.depot.pos.length > 0 && h('p', { class: 'klein leise' }, 'Der Depotwert in der Vergangenheit ist geschätzt: Es gilt jeweils der letzte bekannte Kurs aus deinen Käufen und eingetragenen Kursen.'),
        tabelle(['Stand etwa', ...v.teile.map((t) => t.name), 'Gesamt'], idx.map((i) => [FD.dDate(FD.iso(v.days[i])), ...v.teile.map((t) => FD.eur0(t.werte[i])), FD.eur0(v.summe[i])]).reverse())),
      h('section', { class: 'blatt breit' }, h('h2', null, 'Zusammensetzung heute'), h('p', { class: 'klein leise' }, 'Tippe auf ein Konto, um den Stand einzutragen oder zu korrigieren.'), kontenListe()));
  };

  S.depot = () => {
    const d = A.r.depot;
    if (!d.pos.length) return h('div', { class: 'innen' }, h('section', { class: 'blatt' }, h('h1', null, 'Depot'), h('p', null, 'Noch keine Wertpapiere. Sie kommen automatisch aus dem Transaktionsexport von Trade Republic.'), h('div', null, h('button', { class: 'knopf haupt', onclick: () => geh('dateien') }, 'Dateien laden'))));
    const gv = d.wert - d.cost, art = new Map();
    for (const p of d.pos) art.set(FD.assetName(p.asset), (art.get(FD.assetName(p.asset)) || 0) + p.wert);
    const F = { 'Fonds & ETFs': 'var(--c-depot)', Aktien: 'var(--c-tr)', Krypto: 'var(--c-paypal)', Anleihen: 'var(--c-haspa)', Derivate: 'var(--c-haspa2)', Andere: 'var(--c-bar)' };
    const arten = Object.keys(F).filter((k) => art.has(k)).map((k) => [k, art.get(k)]), gvK = (c) => (c > 0 ? 'plus' : c < 0 ? 'warn' : '');
    return h('div', { class: 'innen' },
      h('section', { class: 'blatt' },
        h('div', { class: 'reihe zwischen' }, h('h1', null, 'Depot'), h('button', { class: 'knopf haupt', onclick: kurseDialog }, 'Kurse aktualisieren')),
        h('dl', { class: 'kennzahlen' }, [['Wert', FD.eur(d.wert)], ['Einstand mit Gebühren', FD.eur(d.cost)], ['Gewinn oder Verlust', FD.eurSign(gv), gvK(gv)], ['Durch Verkäufe', FD.eurSign(d.real), gvK(d.real)], ['Zinsen und Dividenden', FD.eurSign(d.ertrag), gvK(d.ertrag)]].map(([a, b, c]) => h('div', null, h('dt', null, a), h('dd', { class: c || null }, b)))),
        h('p', { class: 'klein leise' }, `Ältester verwendeter Kurs: ${FD.dDate(d.stand)}. Kurse trägst du von Hand oder per Kursliste ein.`),
        h('h2', null, 'Aufteilung'),
        h('div', { class: 'teilung', role: 'img', 'aria-label': arten.map(([k, c]) => `${k} ${Math.round((c / d.wert) * 100)} Prozent`).join(', ') }, arten.map(([k, c]) => h('i', { title: `${k}: ${FD.eur(c)}`, css: { '--c': F[k], '--w': Math.max(c, 1) } }))),
        h('div', { class: 'legende' }, arten.map(([k, c]) => h('span', null, h('i', { class: 'farbe', css: { '--c': F[k] } }), `${k} ${Math.round((c / d.wert) * 100)} %`)))),
      h('section', { class: 'blatt' }, h('h2', null, 'Positionen'),
        h('ul', { class: 'zeilen' }, d.pos.map((p) => { const g1 = p.wert - p.cost; return h('li', null, h('button', { class: 'zeile', onclick: () => geh('buchungen', { q: p.name }) },
          h('i', { class: 'farbe', css: { '--c': F[FD.assetName(p.asset)] } }), h('span', { class: 'haupttext' }, p.name), h('strong', { class: 'geld rechts' }, FD.eur(p.wert)),
          h('span', { class: 'unter klein leise' }, `${FD.num(p.n, 4)} Stück zu ${p.kurs ? FD.num(p.kurs, 2) + ' €' : 'unbekanntem Kurs'}`),
          h('span', { class: 'klein geld rechts ' + gvK(g1) }, FD.eurSign(g1) + (p.cost ? ` (${FD.pct(g1 / p.cost)})` : '')))); }))));
  };

  function kurseDialog() {
    const pos = A.r.depot.pos;
    dialog('Kurse aktualisieren', [
      h('p', { class: 'leise' }, 'Kurs je Stück in Euro. Leere Felder bleiben, wie sie sind.'),
      h('label', { class: 'feld-l' }, 'Datum der Kurse', h('input', { type: 'date', name: 'd', required: true, value: FD.today(), max: FD.today() })),
      pos.map((p, i) => h('label', { class: 'feld-l' }, p.name, h('input', { name: 'k' + i, inputmode: 'decimal', autocomplete: 'off', placeholder: p.kurs ? FD.num(p.kurs, 4) : '' }))),
    ], 'Kurse speichern', (f) => {
      const neuK = [], d = FD.parseDate(f.d.value);
      if (!d) return 'Wähle ein Datum.';
      for (let i = 0; i < pos.length; i++) {
        const x = f['k' + i].value.trim();
        if (!x) continue;
        const n = FD.parseNum(x);
        if (!n || n < 0) return `Der Kurs für ${pos[i].name} ist nicht lesbar.`;
        neuK.push([pos[i].isin, n]);
      }
      if (!neuK.length) return 'Trag mindestens einen Kurs ein.';
      aendern((s) => neuK.forEach(([isin, n]) => FD.setPrice(s, isin, d, n)), 'Kurse gespeichert');
    });
  }

  S.buchungen = () => {
    const F = A.filter, r = A.r, box = h('div');
    const liste = () => {
      const q = FD.norm(F.q || '');
      const l = r.tx.filter((t) => !t.gekoppelt && (!F.ym || t.date.startsWith(F.ym)) && (!F.acc || t.acc === F.acc || (t.bank && t.bank.acc === F.acc)) && (!F.kat || t.kat === F.kat) && (!q || FD.norm(t.name + ' ' + t.payee + ' ' + t.text + ' ' + FD.num(Math.abs(t.cents) / 100)).includes(q))).reverse();
      if (!l.length) return box.replaceChildren(h('p', { class: 'leise' }, 'Keine Buchung passt zu dieser Auswahl.'));
      const summe = l.filter((t) => t.art !== 'neutral').reduce((s, t) => s + t.cents, 0), out = [];
      let tag = '', ul;
      for (const t of l.slice(0, A.mehr)) {
        if (t.date !== tag) { tag = t.date; ul = h('ul', { class: 'zeilen' }); out.push(h('h3', { class: 'tag' }, FD.dLong(tag) + (tag.slice(0, 4) !== FD.today().slice(0, 4) ? ' ' + tag.slice(0, 4) : '')), ul); }
        ul.append(zeile(t));
      }
      box.replaceChildren(h('p', { class: 'reihe zwischen klein leise' }, h('span', null, l.length === 1 ? '1 Buchung' : `${FD.num(l.length)} Buchungen`), h('span', { class: 'geld' }, `Summe ohne Umbuchungen ${FD.eur(summe)}`)), ...out,
        ...(l.length > A.mehr ? [h('button', { class: 'knopf', onclick: () => { A.mehr += 200; liste(); } }, 'Mehr anzeigen')] : []));
    };
    const wahl = (name, label, opt) => h('select', { 'aria-label': label, onchange: (e) => { F[name] = e.target.value; A.mehr = 100; liste(); } }, h('option', { value: '' }, label), opt.map(([v, n]) => h('option', { value: v, selected: F[name] === v }, n)));
    liste();
    return h('div', { class: 'innen' }, h('section', { class: 'blatt' }, h('h1', null, 'Buchungen'),
      h('div', { class: 'filter' },
        h('input', { type: 'search', placeholder: 'Suchen', 'aria-label': 'Buchungen durchsuchen', value: F.q || '', oninput: (e) => { F.q = e.target.value; A.mehr = 100; liste(); } }),
        wahl('ym', 'Alle Monate', [...r.monate.keys()].reverse().map((m) => [m, FD.dMonth(m)])),
        wahl('acc', 'Alle Konten', r.konten.map((k) => [k.id, k.name])),
        wahl('kat', 'Alle Kategorien', Object.entries(K).map(([k, v]) => [k, v.name]))),
      box));
  };

  /* ---------- Dateien ---------- */
  const ANLEITUNG = [
    ['Haspa', 'Im Online-Banking die Umsätze öffnen und als CSV-CAMT oder CAMT exportieren. ZIP-Dateien kannst du direkt laden.'],
    ['PayPal', 'Im Browser unter Aktivitäten den Bericht als CSV herunterladen, auf Deutsch und mit allen Transaktionen.'],
    ['Trade Republic', 'In der App unter Profil, Kontoauszüge, Transaktionsexport als CSV. Wähle den Zeitraum seit Kontoeröffnung.'],
    ['Kurse (optional)', 'Eine CSV mit den Spalten ISIN, Kurs und Datum.'],
  ];
  S.dateien = () => {
    const eingabe = h('input', { type: 'file', multiple: true, accept: '.csv,.xml,.zip,.txt,text/csv,text/xml,application/xml,application/zip', hidden: true, onchange: () => { lies([...eingabe.files]); eingabe.value = ''; } });
    const ablage = h('div', { class: 'ablage',
      ondragover: (e) => { e.preventDefault(); ablage.classList.add('drueber'); }, ondragleave: () => ablage.classList.remove('drueber'),
      ondrop: (e) => { e.preventDefault(); ablage.classList.remove('drueber'); lies([...e.dataTransfer.files]); } },
      h('h1', null, 'Dateien laden'), h('p', null, 'Haspa, PayPal und Trade Republic, auch mehrere auf einmal.'),
      h('button', { class: 'knopf haupt', onclick: () => eingabe.click() }, 'Dateien auswählen'), eingabe,
      h('p', { class: 'klein leise' }, 'Die Dateien werden nur auf diesem Gerät gelesen. Es wird nichts hochgeladen.'));
    return h('div', { class: 'innen zwei' },
      [standHinweis(), fragenBlock()].filter(Boolean).map((x) => { x.classList.add('breit'); return x; }),
      h('section', { class: 'blatt breit' }, ablage),
      h('section', { class: 'blatt' }, h('h2', null, 'So kommst du an die Dateien'), h('div', null, ANLEITUNG.map(([a, b]) => h('div', { class: 'anleitung' }, h('h3', null, a), h('p', { class: 'klein' }, b))))),
      h('section', { class: 'blatt' }, h('h2', null, 'Bisher geladen'),
        A.s.imports.length ? h('ul', { class: 'zeilen' }, A.s.imports.slice().reverse().slice(0, 20).map((i) => h('li', null, h('div', { class: 'zeile' }, h('span'), h('span', { class: 'haupttext' }, i.name), h('span', { class: 'klein' }, `${FD.num(i.neu)} neu`), h('span', { class: 'unter klein leise' }, FD.dDate(i.am))))))
          : h('p', { class: 'leise' }, 'Noch keine Dateien.')));
  };

  async function lies(dateien) {
    if (!dateien.length) return;
    if (A.demo) return toast('Das sind Beispieldaten. Wähle oben „Eigene Daten verwenden“, dann kannst du Dateien laden.');
    const probe = JSON.parse(JSON.stringify(A.s)), erg = [];
    for (const f of dateien) {
      try { const o = await FD.readFile(await f.arrayBuffer()); erg.push({ name: f.name, o, n: FD.merge(probe, o) }); }
      catch (e) { erg.push({ name: f.name, fehler: e instanceof FD.ImportFehler ? e.message : 'Die Datei konnte nicht gelesen werden.' }); }
    }
    const gut = erg.filter((e) => e.o && (e.o.tx.length || e.o.prices.length));
    dialog('Gefunden', erg.map((e) => {
      if (e.fehler) return h('div', { class: 'anleitung' }, h('h3', null, e.name), h('p', { class: 'warn' }, e.fehler));
      const t = e.o.tx.map((x) => x.date).sort();
      return h('div', { class: 'anleitung' }, h('h3', null, e.name),
        h('p', null, e.o.label + (t.length ? `, ${FD.dDate(t[0])} bis ${FD.dDate(t[t.length - 1])}` : '')),
        e.o.prices.length ? h('p', null, `${e.o.prices.length} Kurse`) : h('p', null, `${FD.num(e.n.neu)} neue Buchungen` + (e.n.bekannt ? `, ${FD.num(e.n.bekannt)} schon vorhanden` : '')),
        Object.entries(e.o.skipped).map(([g1, n]) => h('p', { class: 'klein leise' }, `${n} übersprungen: ${g1}`)),
        [...new Set(e.o.warn)].slice(0, 5).map((w) => h('p', { class: 'klein warn' }, w)));
    }), gut.length ? 'Übernehmen' : null, () => {
      A.ym = null;
      aendern((s) => { for (const e of gut) { const r = FD.merge(s, e.o); s.imports.push({ name: e.name, src: e.o.src, am: FD.today(), neu: r.neu || e.o.prices.length }); } }, 'Übernommen');
      if (!A.r.konten.some((k) => k.offen)) geh('uebersicht'); else scrollTo(0, 0);
    });
  }

  /* ---------- Einstellungen ---------- */
  S.einstellungen = () => {
    if (A.demo || A.fluechtig) return h('div', { class: 'innen' }, h('section', { class: 'blatt' }, h('h1', null, 'Einstellungen'), h('p', null, 'Sicherung und Passwort gibt es, sobald du einen eigenen Tresor angelegt hast.'), h('div', null, h('button', { class: 'knopf haupt', onclick: () => start() }, 'Zur Anmeldung'))));
    const wahl = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => { if (wahl.files[0]) ausSicherung(wahl.files[0], true); wahl.value = ''; } });
    return h('div', { class: 'innen zwei' },
      h('section', { class: 'blatt' }, h('h1', null, 'Sicherung'),
        h('p', null, 'Die Sicherung ist mit deinem Passwort verschlüsselt. Mit ihr nimmst du deine Daten auf ein anderes Gerät mit.'),
        h('p', { class: 'leise' }, A.s.gesichert ? `Letzte Sicherung: ${FD.dDate(A.s.gesichert)}` : 'Du hast noch keine Sicherung.'),
        h('div', { class: 'reihe' }, h('button', { class: 'knopf haupt', onclick: sichern }, 'Sicherung herunterladen'), h('button', { class: 'knopf', onclick: () => wahl.click() }, 'Sicherung laden'), wahl),
        h('p', { class: 'klein leise' }, 'Safari kann Daten von Webseiten löschen, die du länger nicht öffnest. Auf dem iPhone hilft es, die App zum Home-Bildschirm hinzuzufügen.')),
      h('section', { class: 'blatt' }, h('h2', null, 'Sicherheit'),
        h('p', null, 'Nach 15 Minuten Pause sperrt sich die App von selbst.'),
        h('div', { class: 'reihe' }, h('button', { class: 'knopf', onclick: passwort }, 'Passwort ändern'), h('button', { class: 'knopf gefahr', onclick: alles }, 'Alle Daten löschen'))));
  };
  async function sichern() {
    A.s.gesichert = FD.today();
    await T.speichern(A.s);
    const url = URL.createObjectURL(new Blob([await T.sicherung()], { type: 'application/json' }));
    const a = h('a', { href: url, download: `Finanz-Sicherung-${FD.today()}.json` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30e3);
    zeichne(); toast('Sicherung heruntergeladen');
  }
  function passwort() {
    dialog('Passwort ändern', [pwFeld('alt', 'Bisheriges Passwort'), pwFeld('pw', 'Neues Passwort', true, 'Mindestens 12 Zeichen'), pwFeld('pw2', 'Neues Passwort wiederholen', true), h('p', { class: 'klein leise' }, 'Ältere Sicherungen öffnen sich weiter nur mit dem bisherigen Passwort.')], 'Passwort ändern', async (f) => {
      const m = pwPruefen(f);
      if (m) return m;
      try { await T.oeffnen(f.alt.value, await T.vorhanden()); } catch { return 'Das bisherige Passwort stimmt nicht.'; }
      await T.anlegen(f.pw.value, A.s);
      toast('Passwort geändert');
    });
  }
  function alles() {
    dialog('Alle Daten auf diesem Gerät löschen?', [h('p', null, 'Buchungen, Kurse und Einstellungen werden endgültig gelöscht. Nur mit einer Sicherungsdatei kommst du wieder daran.'), h('label', { class: 'feld-l' }, 'Tippe zur Bestätigung: löschen', h('input', { name: 'x', autocomplete: 'off' }))], 'Endgültig löschen', async (f) => {
      if (f.x.value.trim().toLowerCase() !== 'löschen') return 'Tippe das Wort löschen in das Feld.';
      await T.loeschen();
      start('Alle Daten auf diesem Gerät sind gelöscht.');
    }, true);
  }

  // Dateien, die daneben fallen, soll der Browser nicht öffnen
  for (const e of ['dragover', 'drop']) addEventListener(e, (x) => x.preventDefault());

  start();
})(globalThis);
