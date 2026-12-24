/* Oberfläche: Anmeldung, Navigation und alle Seiten. */
(function (g) {
  'use strict';
  const FD = g.FD, h = FD.h, T = FD.tresor, K = FD.KAT;
  const app = document.getElementById('app');

  /* ---------- Zustand ---------- */
  const A = { s: null, r: null, demo: false, fluechtig: false, tab: 'start', sub: {}, ym: null, spanne: 12, filter: {}, mehr: 100, dir: 0 };
  const FARBE = { depot: 'var(--c-depot)', tr: 'var(--c-tr)', paypal: 'var(--c-paypal)', bar: 'var(--c-bar)' };
  const farbe = (id) => {
    if (FARBE[id]) return FARBE[id];
    const hs = A.r.konten.filter((k) => k.src === 'haspa').map((k) => k.id);
    return hs.indexOf(id) > 0 ? 'var(--c-haspa2)' : 'var(--c-haspa)';
  };
  const punkt = (id) => h('i', { class: 'farbe', css: { '--c': farbe(id) } });
  const kontoBild = (id) => FD.rund(id, farbe(id));
  const katBild = (k) => FD.rund(k, K[k].farbe);
  // Große Zahl mit kleinen Nachkommastellen
  const gross = (cent) => { const t = FD.eur(cent), i = t.lastIndexOf(','); return [t.slice(0, i), h('small', null, t.slice(i))]; };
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
  function dialog(titel, inhalt, okText, ok, gefahr, bild) {
    const fehler = h('p', { class: 'warn', role: 'alert', hidden: true });
    const okBtn = okText && h('button', { class: 'knopf ' + (gefahr ? 'gefahr' : 'haupt'), type: 'submit' }, okText);
    const form = h('form', { onsubmit: async (e) => {
      e.preventDefault();
      if (okBtn) okBtn.disabled = true;
      const f = ok ? await ok(form) : null;
      if (okBtn) okBtn.disabled = false;
      if (typeof f === 'string') { fehler.textContent = f; fehler.hidden = false; } else d.close();
    } }, h('div', { class: 'griff', 'aria-hidden': 'true' }), h('div', { class: 'dlg-kopf' }, bild, h('h2', null, titel)), inhalt, fehler, h('div', { class: 'reihe' }, okBtn, h('button', { class: 'knopf', type: 'button', onclick: () => d.close() }, okText ? 'Abbrechen' : 'Schließen')));
    const d = h('dialog', { onclose: () => d.remove(), onclick: (e) => { if (e.target === d) d.close(); } }, form);
    // Am Griff nach unten ziehen schließt das Blatt
    let y0 = null;
    const griff = form.querySelector('.griff');
    griff.addEventListener('pointerdown', (e) => { y0 = e.clientY; griff.setPointerCapture(e.pointerId); });
    griff.addEventListener('pointermove', (e) => { if (y0 !== null) d.style.setProperty('transform', `translateY(${Math.max(0, e.clientY - y0)}px)`); });
    const los = (e) => { if (y0 === null) return; const weg = e.clientY - y0 > 90; y0 = null; if (weg) d.close(); else d.style.removeProperty('transform'); };
    griff.addEventListener('pointerup', los); griff.addEventListener('pointercancel', los);
    document.body.append(d);
    d.showModal();
    return d;
  }

  /* ---------- Anmeldung ---------- */
  const pwFeld = (name, label, neuesPw, hilfe) => h('label', { class: 'feld-l' }, label, h('input', { type: 'password', name, autocomplete: neuesPw ? 'new-password' : 'current-password', required: true, minlength: neuesPw ? 12 : null }), hilfe && h('small', null, hilfe));
  const tor = (...inhalt) => app.replaceChildren(h('main', { class: 'tor' }, h('div', { class: 'tor-blatt' }, FD.szene(), h('div', { class: 'tor-innen' }, ...inhalt))));

  function formular(felder, knopf, ok) {
    const fehler = h('p', { class: 'warn', role: 'alert', hidden: true }), btn = h('button', { class: 'knopf haupt breit-k', type: 'submit' }, knopf);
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
    A.s = A.r = R = null; A.demo = A.fluechtig = false;
    const kann = await T.bereit(), block = kann ? await T.vorhanden() : null;
    const demoBtn = h('button', { class: 'link', type: 'button', onclick: demo }, 'Erst mit Beispieldaten ansehen');
    const wahl = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => wahl.files[0] && ausSicherung(wahl.files[0], !!block) });
    const sicher = h('button', { class: 'link', type: 'button', onclick: () => wahl.click() }, 'Sicherung von einem anderen Gerät laden');
    const kopf = [h('h1', null, 'Finanz Dashboard'), hinweis && h('p', { class: 'hinweis' }, hinweis)];
    if (!kann) {
      return tor(kopf, h('p', null, 'In dieser Ansicht kann der Browser nichts dauerhaft speichern. Du kannst alles ausprobieren, auch mit eigenen Dateien. Beim Schließen ist es wieder weg.'),
        h('button', { class: 'knopf haupt', onclick: demo }, 'Mit Beispieldaten ansehen'),
        h('button', { class: 'knopf', onclick: () => { A.fluechtig = true; rein(FD.leererBestand()); } }, 'Leer starten, ohne zu speichern'));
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
        rein(leer);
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
  function rein(daten) {
    A.s = Object.assign(FD.leererBestand(), { punktGeprueft: false }, daten);
    const repariert = A.demo ? 0 : FD.repariere(A.s);
    A.ym = null; A.filter = {}; A.sub = {};
    A.tab = A.s.tx.length ? 'start' : 'einstellungen';
    if (T.offen() && kanal) kanal.postMessage('offen');
    neu(); rahmen(); zeichne();
    if (repariert) aendern(() => {}, `${FD.num(repariert)} Haspa-Beträge korrigiert. Bitte prüfe kurz ein paar Buchungen.`);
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
  const TABS = [['start', 'Übersicht'], ['ausgaben', 'Ausgaben'], ['vermoegen', 'Vermögen'], ['einstellungen', 'Einstellungen']];
  const UNTER = {
    ausgaben: [['monat', 'Monat'], ['fix', 'Fixkosten'], ['buchungen', 'Buchungen']],
    vermoegen: [['verlauf', 'Verlauf'], ['depot', 'Depot']],
    einstellungen: [['dateien', 'Dateien'], ['sicherheit', 'Sicherheit']],
  };
  const sub = () => A.sub[A.tab] || (UNTER[A.tab] ? UNTER[A.tab][0][0] : '');
  let R = null; // feste Teile der Seite

  function rahmen() {
    const main = h('main', { tabindex: -1 }), oben = h('div');
    const nav = h('nav', { class: 'nav', 'aria-label': 'Bereiche' }, h('i', { class: 'blase' }), TABS.map(([id, name]) => h('button', { 'data-tab': id, 'aria-label': name, onclick: () => geh(id) }, FD.icon(id), h('span', null, name))));
    R = { main, oben, nav };
    app.replaceChildren(h('div', { class: 'huelle' }, oben, main), nav);
    wischen(main);
  }

  function geh(tab, unter, filter) {
    const vor = TABS.findIndex((t) => t[0] === A.tab), nach = TABS.findIndex((t) => t[0] === tab);
    A.dir = Math.sign(nach - vor);
    A.tab = tab; A.mehr = 100;
    if (unter) A.sub[tab] = unter;
    if (unter === 'buchungen') A.filter = filter || {};
    klein(false); zeichne();
    scrollTo(0, 0);
    R.main.focus({ preventScroll: true });
  }

  function zeichne() {
    // Tastaturfokus und seitliche Leisten über das Neuzeichnen retten
    const f = document.activeElement, merk = f && R.main.contains(f) && /^(BUTTON|g)$/.test(f.tagName) ? [f.tagName, f.getAttribute('aria-label') || f.textContent] : null;
    const rollen = [...R.main.querySelectorAll('.streifen')].map((x) => x.scrollLeft);
    const leer = !A.r.tx.length && !A.r.konten.length;
    R.oben.replaceChildren(...[A.demo && h('div', { class: 'demo' }, h('span', null, 'Erfundene Beispieldaten'), h('button', { onclick: () => start() }, 'Eigene Daten verwenden')),
      A.fluechtig && h('div', { class: 'demo' }, 'Nichts wird gespeichert. Beim Schließen ist alles weg.')].filter(Boolean));
    R.main.replaceChildren(...[A.tab !== 'start' && kopf(), leer && A.tab !== 'einstellungen' ? leerSeite() : S[A.tab]()].flat().filter(Boolean));
    R.main.classList.remove('von-l', 'von-r');
    if (A.dir) { void R.main.offsetWidth; R.main.classList.add(A.dir > 0 ? 'von-r' : 'von-l'); }
    else R.main.querySelectorAll('.streifen').forEach((x, i) => { x.scrollLeft = rollen[i] || 0; });
    A.dir = 0;
    R.nav.style.setProperty('--i', TABS.findIndex((t) => t[0] === A.tab));
    R.nav.querySelectorAll('button').forEach((b) => (b.dataset.tab === A.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
    // Gewählten Monat in die Mitte rücken, ohne die Seite zu verschieben
    const an = R.main.querySelector('.monate [aria-pressed=true]');
    if (an) { const s = an.parentElement; s.scrollLeft = an.offsetLeft - s.offsetLeft - (s.clientWidth - an.offsetWidth) / 2; }
    if (merk) { const x = [...R.main.querySelectorAll(merk[0])].find((e) => (e.getAttribute('aria-label') || e.textContent) === merk[1] && !e.disabled); if (x) x.focus({ preventScroll: true }); }
  }

  const runde = (bild, label, f) => h('button', { class: 'kreis', 'aria-label': label, title: label, onclick: f }, FD.icon(bild));
  const knoepfe = () => [A.tab !== 'einstellungen' && runde('plus', 'Dateien laden', () => geh('einstellungen', 'dateien')), !A.demo && !A.fluechtig && runde('schloss', 'Sperren', () => sperren())];
  const kopf = () => [
    h('div', { class: 'wrap kopf kopf-fest' }, h('h1', null, TABS.find((t) => t[0] === A.tab)[1]), knoepfe()),
    h('div', { class: 'wrap', css: { 'padding-bottom': '14px' } }, h('div', { class: 'seg voll', role: 'group', 'aria-label': 'Ansicht' }, UNTER[A.tab].map(([id, name]) => h('button', { 'aria-pressed': String(sub() === id), onclick: () => { A.sub[A.tab] = id; if (id === 'buchungen') A.filter = {}; zeichne(); scrollTo(0, 0); } }, name)))),
  ];
  const leerSeite = () => h('div', { class: 'innen' }, A.tab === 'start' && h('div', { class: 'kopf kopf-fest' }, h('span', { class: 'marke' }, 'Finanzen'), knoepfe()),
    h('section', { class: 'ablage' }, FD.szene(), h('div', { class: 'ablage-text' }, h('h2', null, 'Hier erscheint gleich deine Übersicht'), h('p', { class: 'leise' }, 'Lade zuerst einen Export von Haspa, PayPal oder Trade Republic.'), h('button', { class: 'knopf haupt', onclick: () => geh('einstellungen', 'dateien') }, 'Dateien laden'))));

  /* Wischen wechselt den Reiter. Die Seite folgt dem Finger. Diagramme, Leisten und Felder sind ausgenommen. */
  function wischen(main) {
    let s = null;
    const zurueck = () => { main.classList.add('zurueck'); main.style.removeProperty('transform'); setTimeout(() => main.classList.remove('zurueck'), 240); };
    main.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      s = e.touches.length === 1 && !e.target.closest('svg.zieh, .chart, .streifen, .scroll, .seg, input, select') && t.clientX > 24 && t.clientX < innerWidth - 24 ? { x: t.clientX, y: t.clientY, at: Date.now(), quer: null } : null;
    }, { passive: true });
    main.addEventListener('touchmove', (e) => {
      if (!s) return;
      const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y;
      if (s.quer === null && Math.hypot(dx, dy) > 10) s.quer = Math.abs(dx) > 1.4 * Math.abs(dy);
      if (!s.quer) return;
      const i = TABS.findIndex((t) => t[0] === A.tab) + (dx < 0 ? 1 : -1);
      main.style.setProperty('transform', `translateX(${TABS[i] ? dx : dx * 0.22}px)`);
    }, { passive: true });
    main.addEventListener('touchend', (e) => {
      if (!s) return;
      const dx = e.changedTouches[0].clientX - s.x, quer = s.quer, schnell = Date.now() - s.at < 350;
      s = null;
      if (!quer) return;
      const ziel = TABS[TABS.findIndex((t) => t[0] === A.tab) + (dx < 0 ? 1 : -1)];
      if (ziel && (Math.abs(dx) > innerWidth * 0.28 || (schnell && Math.abs(dx) > 45))) { main.style.removeProperty('transform'); geh(ziel[0]); } else zurueck();
    }, { passive: true });
    main.addEventListener('touchcancel', () => { if (s && s.quer) zurueck(); s = null; }, { passive: true });
  }

  // Beim Runterscrollen schrumpft die Leiste auf die Symbole
  let letztY = 0;
  const klein = (an) => R && R.nav.classList.toggle('mini', an);
  addEventListener('scroll', () => {
    const y = Math.max(0, scrollY);
    if (Math.abs(y - letztY) < 8) return;
    klein(y > letztY && y > 80 && innerHeight + y < document.documentElement.scrollHeight - 40);
    letztY = y;
  }, { passive: true });

  /* ---------- Bausteine ---------- */
  const zeile = (t, mitDatum) => h('li', null, h('button', { class: 'zeile', onclick: () => detail(t) }, katBild(t.kat),
    h('span', null, h('span', { class: 'haupttext' }, t.name), h('span', { class: 'klein leise' }, [mitDatum && FD.dShort(t.date), K[t.kat].name, t.bank ? 'PayPal über ' + kontoName(t.bank.acc) : kontoName(t.acc)].filter(Boolean).join(', '))),
    h('span', { class: 'geld rechts' + (t.art === 'neutral' ? ' leise' : t.cents > 0 ? ' plus' : '') }, FD.eurSign(t.cents))));

  const monatsleiste = () => h('div', { class: 'streifen monate', role: 'group', 'aria-label': 'Monat wählen' }, [...A.r.monate.keys()].map((ym) => h('button', { class: 'chip', 'aria-pressed': String(ym === A.ym), onclick: () => { A.ym = ym; zeichne(); } }, ym.slice(0, 4) === FD.today().slice(0, 4) ? FD.dMonthOnly(ym) : FD.dMonYear(ym))));

  function kategorien(m, max) {
    const l = Object.entries(m.kat).filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1]);
    if (!l.length) return h('p', { class: 'leise' }, 'In diesem Monat gibt es keine Ausgaben.');
    const vor = A.r.monate.get(FD.addMonths(m.ym, -1)), gr = l[0][1];
    return h('ul', null, l.slice(0, max || 99).map(([k, c]) => {
      const d = vor ? c - (vor.kat[k] || 0) : null;
      return h('li', null, h('button', { class: 'zeile', onclick: () => geh('ausgaben', 'buchungen', { kat: k, ym: m.ym }) }, katBild(k),
        h('span', null, h('span', { class: 'haupttext' }, K[k].name),
          !max && d !== null ? h('span', { class: 'klein leise' }, Math.abs(d) < 100 ? 'wie im Vormonat' : `${FD.eur0(Math.abs(d))} ${d > 0 ? 'mehr' : 'weniger'} als im Vormonat`)
            : h('span', { class: 'anteil' }, h('i', { css: { '--k': K[k].farbe, '--w': (c / gr) * 100 } }))),
        h('span', { class: 'geld rechts' }, FD.eur(c))));
    }));
  }

  function fragenBlock() {
    const n = A.r.fragen.length;
    if (!n) return null;
    return h('section', { class: 'hinweis breit' },
      h('h2', null, n === 1 ? 'Gehören diese Buchungen zusammen?' : `${n} Paare: Gehören sie zusammen?`),
      h('p', { class: 'klein' }, 'Betrag und Zeitraum passen, sicher ist es nicht. Bis du antwortest, zählt jedes Paar als eine Buchung.'),
      A.r.fragen.slice(0, 5).map((f) => h('div', { class: 'paar' },
        [f.a, (f.b.kind === 'bank' && f.b.rel && A.r.tx.find((x) => x.code === f.b.rel)) || f.b].map((t) => h('div', { class: 'paar-zeile' }, h('span', null, punkt(t.acc), ` ${kontoName(t.acc)}, ${FD.dShort(t.date)}: ${t.name}`), h('span', { class: 'geld' }, FD.eurSign(t.cents)))),
        h('div', { class: 'reihe' },
          h('button', { class: 'knopf haupt', onclick: () => aendern((s) => { s.pairs[f.key] = 'gleich'; }) }, 'Ja, zusammen'),
          h('button', { class: 'knopf', onclick: () => aendern((s) => { s.pairs[f.key] = 'anders'; }) }, 'Nein, zwei')))));
  }

  const standHinweis = () => {
    const o = A.r.konten.filter((k) => k.offen);
    if (!o.length) return null;
    return h('section', { class: 'hinweis breit' }, h('h2', null, 'Kontostand fehlt'),
      h('p', { class: 'klein' }, 'Die Datei enthält nur Buchungen, keinen Kontostand. Trag ihn einmal ein, dann stimmen Vermögen und Verlauf.'),
      h('div', { class: 'reihe' }, o.map((k) => h('button', { class: 'knopf haupt', onclick: () => standDialog(k) }, `Stand für ${k.name} eintragen`))));
  };

  function standDialog(k) {
    dialog(`Kontostand ${k.name}`, [
      h('p', { class: 'leise' }, `Die letzte bekannte Buchung ist vom ${FD.dDate(k.letzte)}. Nimm am besten den Kontostand von diesem Tag, nach allen Buchungen.`),
      h('label', { class: 'feld-l' }, 'Datum', h('input', { type: 'date', name: 'd', required: true, value: k.letzte, max: FD.today() })),
      h('label', { class: 'feld-l' }, 'Kontostand in Euro', h('input', { name: 'b', inputmode: 'text', required: true, placeholder: '1.234,56', autocomplete: 'off' })),
    ], 'Speichern', (f) => {
      const n = FD.parseEingabe(f.b.value), d = FD.parseDate(f.d.value);
      if (n === null) return 'Der Betrag ist nicht lesbar. Beispiel: 1.234,56';
      if (!d) return 'Wähle ein Datum.';
      aendern((s) => FD.setAnchor(s, k.id, d, FD.cent(n), false), 'Kontostand gespeichert');
    }, false, kontoBild(k.id));
  }

  function detail(t) {
    const gleich = A.r.tx.filter((x) => FD.payeeKey(x.name) === FD.payeeKey(t.name)).length;
    const paar = t.bank || t.mit || t.fuer;
    dialog(t.name, [
      h('div', null, h('p', { class: 'gross' }, gross(t.cents)), h('p', { class: 'leise' }, `${FD.dDate(t.date)}, ${kontoName(t.acc)}`)),
      t.text && h('p', { class: 'klein leise', css: { 'overflow-wrap': 'anywhere' } }, t.text),
      paar && h('p', { class: 'klein' }, t.bank ? `Abgebucht am ${FD.dDate(t.bank.date)} bei ${kontoName(t.bank.acc)}. Zählt nur einmal.` : `Gehört zu ${kontoName(paar.acc)}, ${FD.dDate(paar.date)}.`),
      h('label', { class: 'feld-l' }, 'Kategorie', h('select', { name: 'k' }, Object.entries(K).map(([k, v]) => h('option', { value: k, selected: k === t.kat }, v.name)))),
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
    }, false, katBild(t.kat));
  }

  function bargeld() {
    dialog('Bargeld eintragen', h('label', { class: 'feld-l' }, 'Aktuelles Bargeld in Euro', h('input', { name: 'b', inputmode: 'decimal', required: true, autocomplete: 'off' })), 'Speichern', (f) => {
      const n = FD.parseEingabe(f.b.value);
      if (n === null || n < 0) return 'Der Betrag ist nicht lesbar. Beispiel: 80,00';
      const d = FD.today();
      aendern((s) => { s.cash = s.cash.filter((c) => c.date !== d).concat({ date: d, cents: FD.cent(n) }); }, 'Bargeld gespeichert');
    }, false, kontoBild('bar'));
  }

  // Alle Konten in einer Form: [id, Name, Betrag, Hinweis, Aktion]
  const kontenDaten = () => [
    A.r.depot.pos.length > 0 && ['depot', 'Depot', A.r.depot.wert, `Kurse vom ${FD.dDate(A.r.depot.stand)}`, () => geh('vermoegen', 'depot')],
    ...A.r.konten.map((k) => [k.id, k.src === 'tr' ? 'Trade Republic' : k.name, k.stand, k.offen ? 'Stand fehlt noch' : `Stand ${FD.dDate(k.letzte)}`, () => standDialog(k)]),
    ['bar', 'Bargeld', A.r.bar, A.r.barTag ? `Stand ${FD.dDate(A.r.barTag)}` : 'Tippen zum Eintragen', bargeld],
  ].filter(Boolean);

  const tabelle = (kopfz, zeilen) => h('details', null, h('summary', null, 'Als Tabelle anzeigen'), h('div', { class: 'scroll' }, h('table', null, h('thead', null, h('tr', null, kopfz.map((k) => h('th', { scope: 'col' }, k)))), h('tbody', null, zeilen.map((z) => h('tr', null, z.map((c) => h('td', null, c))))))));

  /* ---------- Übersicht ---------- */
  const S = {};
  const himmelDeko = () => h('svg', { class: 'deko', viewBox: '0 0 400 230', preserveAspectRatio: 'xMaxYMin meet', 'aria-hidden': 'true' },
    h('circle', { class: 'sonne', cx: 336, cy: 104, r: 26 }), h('path', { class: 'mond', d: 'M344 80a25 25 0 1 0 17 34 20 20 0 0 1-17-34z' }),
    [[150, 60], [120, 84], [170, 26], [226, 70], [278, 40], [380, 60], [300, 150], [140, 150]].map(([x, y], i) => h('circle', { class: 'stern', cx: x, cy: y, r: i % 3 ? 1.1 : 1.7 })), FD.wolke(292, 116, .9));

  S.start = () => {
    const r = A.r, m = r.monat(A.ym), heute = FD.day(FD.today());
    const von = A.spanne ? Math.min(heute - 1, FD.day(FD.addMonths(FD.today().slice(0, 7), -A.spanne) + '-01') + new Date().getDate() - 1) : r.ersterTag;
    const v = r.verlauf(von, heute, 30), d = v.summe[v.summe.length - 1] - v.summe[0];
    const zahlEl = h('p', { class: 'stand' }), deltaEl = h('p', { class: 'delta' });
    const zeig = (i) => {
      zahlEl.replaceChildren(...gross(i === null ? r.vermoegen : v.summe[i]));
      deltaEl.replaceChildren(...(i === null ? [h('strong', null, FD.eurSign(d)), ` seit ${FD.dDate(FD.iso(v.days[0]))}`] : [`am ${FD.dDate(FD.iso(v.days[i]))}`]));
    };
    zeig(null);
    const rest = m.ein - m.aus, jetzt = A.ym === FD.today().slice(0, 7), anteil = m.ein > 0 ? m.aus / m.ein : null;
    return [
      h('section', { class: 'himmel' }, himmelDeko(),
        h('div', { class: 'wrap' }, h('div', { class: 'kopf' }, h('span', { class: 'marke' }, 'Finanzen'), knoepfe()),
          h('div', { class: 'stand-kopf' }, h('h1', null, 'Gesamtvermögen'), zahlEl, deltaEl)),
        FD.see(v, zeig)),
      h('div', { class: 'spanne-w' }, h('div', { class: 'seg', role: 'group', 'aria-label': 'Zeitraum' }, [[3, '3 Mon.'], [6, '6 Mon.'], [12, '1 Jahr'], [0, 'Alles']].map(([n, t]) => h('button', { 'aria-pressed': String(A.spanne === n), onclick: () => { A.spanne = n; zeichne(); } }, t)))),
      h('div', { class: 'innen zwei' },
        standHinweis(),
        h('div', { class: 'streifen konten breit' }, kontenDaten().map(([id, name, c, , f]) => h('button', { class: 'konto', onclick: f }, kontoBild(id), h('span', null, h('span', { class: 'klein leise' }, name), h('b', { class: 'geld' }, FD.eur(c)))))),
        fragenBlock(),
        h('section', { class: 'karte' }, h('h2', null, FD.dMonth(A.ym)),
          h('div', { class: 'monatskarte' },
            FD.ring([{ name: 'Ausgegeben', wert: m.aus, farbe: 'var(--aus)' }], Math.max(m.ein, m.aus), 132, 16, anteil === null ? [h('b', null, FD.eur0(m.aus)), h('span', { class: 'klein leise' }, 'ausgegeben')] : [h('b', null, `${Math.round(anteil * 100)} %`), h('span', { class: 'klein leise' }, 'ausgegeben')]),
            h('dl', { class: 'werte' }, [['Einnahmen', m.ein], ['Ausgaben', m.aus, 'var(--aus)'], [rest < 0 ? 'Mehr ausgegeben' : jetzt ? 'Bisher übrig' : 'Übrig', Math.abs(rest)]].map(([n, c, f]) => h('div', null, h('dt', null, f && h('i', { class: 'farbe', css: { '--c': f } }), n), h('dd', { class: 'geld' }, FD.eur(c))))))),
        h('section', { class: 'karte' }, h('div', { class: 'reihe zwischen' }, h('h2', null, 'Größte Ausgaben'), h('button', { class: 'link', onclick: () => geh('ausgaben', 'monat') }, 'Alle')), kategorien(m, 4)),
        h('section', { class: 'karte breit' }, h('div', { class: 'reihe zwischen' }, h('h2', null, 'Letzte Buchungen'), h('button', { class: 'link', onclick: () => geh('ausgaben', 'buchungen') }, 'Alle')),
          h('ul', null, r.tx.filter((t) => !t.gekoppelt).slice(-6).reverse().map((t) => zeile(t, true))))),
    ];
  };

  /* ---------- Ausgaben ---------- */
  S.ausgaben = () => ({ monat: monatSeite, fix: fixSeite, buchungen: buchungenSeite })[sub()]();

  function monatSeite() {
    const r = A.r, m = r.monat(A.ym), alle = [...r.monate.values()];
    const vorher = alle.filter((x) => x.ym < A.ym).slice(-6), mittel = vorher.length ? Math.round(vorher.reduce((s, x) => s + x.aus, 0) / vorher.length) : null;
    const l = Object.entries(m.kat).filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1]), teile = l.slice(0, 5).map(([k, c]) => ({ k, name: K[k].name, wert: c, farbe: K[k].farbe }));
    const rest = l.slice(5).reduce((s, x) => s + x[1], 0);
    if (rest) teile.push({ name: 'Rest', wert: rest, farbe: 'var(--line2)' });
    const mitte = h('div'), gesamt = () => mitte.replaceChildren(h('b', null, FD.eur0(m.aus)), h('div', { class: 'klein leise' }, 'ausgegeben'));
    let gewaehlt = null;
    gesamt();
    const ring = FD.ring(teile, teile.reduce((s, t) => s + t.wert, 0), 232, 24, mitte, (t) => { gewaehlt = gewaehlt === t ? null : t; if (gewaehlt) mitte.replaceChildren(h('b', null, FD.eur0(t.wert)), h('div', { class: 'klein leise' }, t.name)); else gesamt(); });
    ring.querySelectorAll('.ring-stueck').forEach((x) => x.setAttribute('data-wahl', ''));
    return h('div', { class: 'innen zwei' },
      h('div', { class: 'breit' }, monatsleiste()),
      h('section', { class: 'karte' }, h('h2', null, FD.dMonth(A.ym)), ring,
        h('dl', { class: 'kennzahlen' }, [['Einnahmen', FD.eur(m.ein)], [m.ein >= m.aus ? 'Übrig' : 'Mehr ausgegeben', FD.eur(Math.abs(m.ein - m.aus))], mittel !== null && [vorher.length === 1 ? 'Ausgaben im Monat davor' : `Schnitt der ${vorher.length} Monate davor`, FD.eur(mittel)]].filter(Boolean).map(([a, b]) => h('div', null, h('dt', null, a), h('dd', { class: 'geld' }, b))))),
      h('section', { class: 'karte' }, h('h2', null, 'Wofür'), kategorien(m)),
      h('section', { class: 'karte breit' }, h('h2', null, 'Monate im Vergleich'),
        h('div', { class: 'legende' }, h('span', null, h('i', { class: 'farbe', css: { '--c': 'var(--ein)' } }), 'Einnahmen'), h('span', null, h('i', { class: 'farbe', css: { '--c': 'var(--aus)' } }), 'Ausgaben')),
        FD.saeulen(alle, A.ym, (ym) => { A.ym = ym; zeichne(); }),
        tabelle(['Monat', 'Einnahmen', 'Ausgaben', 'Übrig'], alle.slice().reverse().map((x) => [FD.dMonth(x.ym), FD.eur(x.ein), FD.eur(x.aus), FD.eur(x.ein - x.aus)]))));
  }

  function fixSeite() {
    const l = A.r.fix, summe = l.reduce((s, f) => s + f.monat, 0);
    if (!l.length) return h('div', { class: 'innen' }, h('section', { class: 'karte' }, h('h2', null, 'Noch keine Fixkosten erkannt'), h('p', { class: 'leise' }, 'Dafür braucht die App Buchungen aus mindestens drei Monaten.')));
    return h('div', { class: 'innen' },
      h('section', { class: 'karte' }, h('div', null, h('p', { class: 'leise' }, 'Fixkosten im Monat'), h('p', { class: 'gross' }, gross(summe)), h('p', { class: 'klein leise' }, 'Automatisch erkannt, seltenere Zahlungen sind umgerechnet.'))),
      h('section', { class: 'karte' }, h('ul', null, l.map((f) => h('li', null, h('button', { class: 'zeile', onclick: () => geh('ausgaben', 'buchungen', { q: f.name }) }, katBild(f.kat), h('span', null, h('span', { class: 'haupttext' }, f.name), h('span', { class: 'klein leise' }, `${f.takt}, ca. ${FD.dShort(f.naechste)}`)), h('span', { class: 'geld rechts' }, FD.eur(f.cents))))))));
  }

  function buchungenSeite() {
    const F = A.filter, r = A.r, box = h('div');
    const liste = () => {
      const q = FD.norm(F.q || '');
      const l = r.tx.filter((t) => !t.gekoppelt && (!F.ym || t.date.startsWith(F.ym)) && (!F.acc || t.acc === F.acc || (t.bank && t.bank.acc === F.acc)) && (!F.kat || t.kat === F.kat) && (!q || FD.norm(t.name + ' ' + t.payee + ' ' + t.text + ' ' + FD.num(Math.abs(t.cents) / 100)).includes(q))).reverse();
      if (!l.length) return box.replaceChildren(h('p', { class: 'leise' }, 'Keine Buchung passt zu dieser Auswahl.'));
      const summe = l.filter((t) => t.art !== 'neutral').reduce((s, t) => s + t.cents, 0), out = [];
      let tag = '', ul;
      for (const t of l.slice(0, A.mehr)) {
        if (t.date !== tag) { tag = t.date; ul = h('ul'); out.push(h('h3', { class: 'tag' }, FD.dLong(tag) + (tag.slice(0, 4) !== FD.today().slice(0, 4) ? ' ' + tag.slice(0, 4) : '')), ul); }
        ul.append(zeile(t));
      }
      box.replaceChildren(h('p', { class: 'klein leise' }, `${l.length === 1 ? '1 Buchung' : FD.num(l.length) + ' Buchungen'}, Summe ohne Umbuchungen ${FD.eur(summe)}`), ...out,
        ...(l.length > A.mehr ? [h('button', { class: 'knopf breit-k', onclick: () => { A.mehr += 200; liste(); } }, 'Mehr anzeigen')] : []));
    };
    const wahl = (name, label, opt) => h('select', { 'aria-label': label, onchange: (e) => { F[name] = e.target.value; A.mehr = 100; liste(); } }, h('option', { value: '' }, label), opt.map(([v, n]) => h('option', { value: v, selected: F[name] === v }, n)));
    liste();
    return h('div', { class: 'innen' }, h('section', { class: 'karte' },
      h('div', { class: 'filter' },
        h('input', { type: 'search', placeholder: 'Suchen', 'aria-label': 'Buchungen durchsuchen', value: F.q || '', oninput: (e) => { F.q = e.target.value; A.mehr = 100; liste(); } }),
        wahl('ym', 'Alle Monate', [...r.monate.keys()].reverse().map((m) => [m, FD.dMonth(m)])),
        wahl('acc', 'Alle Konten', r.konten.map((k) => [k.id, k.name])),
        wahl('kat', 'Alle Kategorien', Object.entries(K).map(([k, v]) => [k, v.name]))),
      box));
  }

  /* ---------- Vermögen ---------- */
  S.vermoegen = () => ({ verlauf: verlaufSeite, depot: depotSeite })[sub()]();

  function verlaufSeite() {
    const r = A.r, v = r.verlauf(r.ersterTag, FD.day(FD.today()));
    const enden = [...r.monate.keys()].map((ym) => Math.min(FD.day(FD.monthEnd(ym)), FD.day(FD.today())));
    const idx = enden.map((d) => { let i = 0; while (i < v.days.length - 1 && v.days[i + 1] <= d) i++; return i; });
    return h('div', { class: 'innen zwei' }, standHinweis(),
      h('section', { class: 'karte breit' }, h('div', null, h('p', { class: 'leise' }, 'Gesamt'), h('p', { class: 'gross' }, gross(r.vermoegen))),
        FD.schichten(v, farbe),
        h('div', { class: 'legende' }, v.teile.slice().reverse().map((t) => h('span', null, punkt(t.id), t.name))),
        r.depot.pos.length > 0 && h('p', { class: 'klein leise' }, 'Frühere Depotwerte sind geschätzt. Es gilt jeweils der letzte bekannte Kurs.'),
        tabelle(['Stand etwa', ...v.teile.map((t) => t.name), 'Gesamt'], idx.map((i) => [FD.dDate(FD.iso(v.days[i])), ...v.teile.map((t) => FD.eur0(t.werte[i])), FD.eur0(v.summe[i])]).reverse())),
      h('section', { class: 'karte breit' }, h('h2', null, 'Konten'), h('p', { class: 'klein leise' }, 'Tippe ein Konto an, um den Stand einzutragen.'),
        h('ul', null, kontenDaten().map(([id, name, c, info, f]) => h('li', null, h('button', { class: 'zeile', onclick: f }, kontoBild(id), h('span', null, h('span', { class: 'haupttext' }, name), h('span', { class: 'klein leise' }, info)), h('span', { class: 'geld rechts' }, FD.eur(c)))))),
        h('div', { class: 'gesamt' }, h('span', null, 'Gesamt'), h('span', { class: 'geld' }, FD.eur(r.vermoegen)))));
  }

  function depotSeite() {
    const d = A.r.depot;
    if (!d.pos.length) return h('div', { class: 'innen' }, h('section', { class: 'ablage' }, FD.szene(), h('div', { class: 'ablage-text' }, h('h2', null, 'Noch keine Wertpapiere'), h('p', { class: 'leise' }, 'Sie kommen automatisch aus dem Transaktionsexport von Trade Republic.'), h('button', { class: 'knopf haupt', onclick: () => geh('einstellungen', 'dateien') }, 'Dateien laden'))));
    const gv = d.wert - d.cost, art = new Map();
    for (const p of d.pos) art.set(FD.assetName(p.asset), (art.get(FD.assetName(p.asset)) || 0) + p.wert);
    const F = { 'Fonds & ETFs': 'var(--c-depot)', Aktien: 'var(--c-tr)', Krypto: 'var(--c-paypal)', Anleihen: 'var(--c-haspa)', Derivate: 'var(--c-haspa2)', Andere: 'var(--c-bar)' };
    const arten = Object.keys(F).filter((k) => art.has(k)).map((k) => [k, art.get(k)]), gvK = (c) => (c > 0 ? ' plus' : c < 0 ? ' warn' : '');
    return h('div', { class: 'innen zwei' },
      h('section', { class: 'karte' },
        h('div', null, h('p', { class: 'leise' }, 'Depotwert'), h('p', { class: 'gross' }, gross(d.wert)), h('p', { class: gvK(gv).trim() || null }, `${FD.eurSign(gv)}${d.cost ? ` (${FD.pct(gv / d.cost)})` : ''}`)),
        h('div', { class: 'teilung', role: 'img', 'aria-label': arten.map(([k, c]) => `${k} ${Math.round((c / d.wert) * 100)} Prozent`).join(', ') }, arten.map(([k, c]) => h('i', { title: `${k}: ${FD.eur(c)}`, css: { '--c': F[k], '--w': Math.max(c, 1) } }))),
        h('div', { class: 'legende' }, arten.map(([k, c]) => h('span', null, h('i', { class: 'farbe', css: { '--c': F[k] } }), `${k} ${Math.round((c / d.wert) * 100)} %`))),
        h('dl', { class: 'kennzahlen' }, [['Einstand mit Gebühren', FD.eur(d.cost), ''], ['Aus Verkäufen', FD.eurSign(d.real), gvK(d.real)], ['Zinsen, Dividenden', FD.eurSign(d.ertrag), gvK(d.ertrag)]].map(([a, b, c]) => h('div', null, h('dt', null, a), h('dd', { class: 'geld' + c }, b)))),
        h('button', { class: 'knopf haupt breit-k', onclick: kurseDialog }, FD.icon('kurs'), 'Kurse aktualisieren'),
        h('p', { class: 'klein leise' }, `Ältester verwendeter Kurs: ${FD.dDate(d.stand)}`)),
      h('section', { class: 'karte' }, h('h2', null, 'Positionen'),
        h('ul', null, d.pos.map((p) => { const g1 = p.wert - p.cost; return h('li', null, h('button', { class: 'zeile', onclick: () => geh('ausgaben', 'buchungen', { q: p.name }) },
          FD.rund('wertpapier', F[FD.assetName(p.asset)]), h('span', null, h('span', { class: 'haupttext' }, p.name), h('span', { class: 'klein leise' }, `${FD.num(p.n, 4)} Stück zu ${p.kurs ? FD.num(p.kurs, 2) + ' €' : 'unbekanntem Kurs'}`)),
          h('span', { class: 'geld rechts' }, FD.eur(p.wert), h('span', { class: 'klein' + gvK(g1) }, p.cost ? FD.pct(g1 / p.cost) : FD.eurSign(g1))))); }))));
  }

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
        const n = FD.parseEingabe(x);
        if (!n || n < 0) return `Der Kurs für ${pos[i].name} ist nicht lesbar.`;
        neuK.push([pos[i].isin, n]);
      }
      if (!neuK.length) return 'Trag mindestens einen Kurs ein.';
      aendern((s) => neuK.forEach(([isin, n]) => FD.setPrice(s, isin, d, n)), 'Kurse gespeichert');
    });
  }

  S.einstellungen = () => ({ dateien: dateienSeite, sicherheit: sicherheitSeite })[sub()]();

  /* ---------- Dateien ---------- */
  const ANLEITUNG = [
    ['haspa', 'Haspa', 'Im Online-Banking die Umsätze öffnen und als CSV-CAMT oder CAMT exportieren. ZIP-Dateien kannst du direkt laden.', 'var(--c-haspa)'],
    ['paypal', 'PayPal', 'Im Browser unter Aktivitäten den Bericht als CSV herunterladen, auf Deutsch und mit allen Transaktionen.', 'var(--c-paypal)'],
    ['tr', 'Trade Republic', 'In der App unter Profil, Kontoauszüge, Transaktionsexport als CSV. Wähle den Zeitraum seit Kontoeröffnung.', 'var(--c-tr)'],
    ['kurs', 'Kurse, wenn du magst', 'Eine CSV mit den Spalten ISIN, Kurs und Datum.', 'var(--c-depot)'],
  ];
  function dateienSeite() {
    const eingabe = h('input', { type: 'file', multiple: true, accept: '.csv,.xml,.zip,.txt,text/csv,text/xml,application/xml,application/zip', hidden: true, onchange: () => { lies([...eingabe.files]); eingabe.value = ''; } });
    const ablage = h('section', { class: 'ablage breit',
      ondragover: (e) => { e.preventDefault(); ablage.classList.add('drueber'); }, ondragleave: () => ablage.classList.remove('drueber'),
      ondrop: (e) => { e.preventDefault(); ablage.classList.remove('drueber'); lies([...e.dataTransfer.files]); } },
      FD.szene(), h('div', { class: 'ablage-text' }, h('h2', null, 'Dateien laden'), h('p', { class: 'leise' }, 'Haspa, PayPal und Trade Republic, auch mehrere auf einmal.'),
        h('button', { class: 'knopf haupt', onclick: () => eingabe.click() }, FD.icon('datei'), 'Dateien auswählen'), eingabe,
        h('p', { class: 'klein leise' }, 'Gelesen wird nur auf diesem Gerät. Es wird nichts hochgeladen.')));
    return h('div', { class: 'innen zwei' }, standHinweis(), fragenBlock(), ablage,
      h('section', { class: 'karte' }, h('h2', null, 'So kommst du an die Dateien'), h('div', null, ANLEITUNG.map(([b, a, t, f]) => h('div', { class: 'eintrag' }, FD.rund(b, f), h('h3', null, a), h('p', { class: 'klein leise' }, t))))),
      h('section', { class: 'karte' }, h('h2', null, 'Bisher geladen'),
        A.s.imports.length ? h('ul', null, A.s.imports.slice().reverse().slice(0, 20).map((i) => h('li', null, h('div', { class: 'zeile' }, FD.rund(i.src === 'kurse' ? 'kurs' : i.src, `var(--c-${i.src === 'kurse' ? 'depot' : i.src})`), h('span', null, h('span', { class: 'haupttext' }, i.name), h('span', { class: 'klein leise' }, FD.dDate(i.am))), h('span', { class: 'klein rechts' }, `${FD.num(i.neu)} neu`)))))
          : h('p', { class: 'leise' }, 'Noch keine Dateien.')));
  }

  // Zwei Buchungen mit krummem Betrag zeigen, damit ein falsch gelesenes Format sofort auffällt
  const beispiele = (tx) => { const k = tx.filter((t) => t.cents % 100), l = k.length ? k : tx; return l.slice(-2).map((t) => `${t.payee} ${FD.eur(t.cents)}`).join(', '); };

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
      if (e.fehler) return h('div', { class: 'eintrag' }, FD.rund('sonstiges', 'var(--warn)'), h('h3', null, e.name), h('p', { class: 'warn' }, e.fehler));
      const t = e.o.tx.map((x) => x.date).sort();
      return h('div', { class: 'eintrag' }, FD.rund(e.o.src === 'kurse' ? 'kurs' : e.o.src, `var(--c-${e.o.src === 'kurse' ? 'depot' : e.o.src})`), h('h3', null, e.name),
        h('p', null, e.o.label + (t.length ? `, ${FD.dDate(t[0])} bis ${FD.dDate(t[t.length - 1])}` : '')),
        e.o.prices.length ? h('p', null, `${e.o.prices.length} Kurse`) : h('p', null, `${FD.num(e.n.neu)} neue Buchungen` + (e.n.korrigiert ? `, ${FD.num(e.n.korrigiert)} korrigiert` : '') + (e.n.bekannt ? `, ${FD.num(e.n.bekannt)} schon vorhanden` : '')),
        t.length > 0 && h('p', { class: 'klein leise' }, 'Stimmt das? ' + beispiele(e.o.tx)),
        Object.entries(e.o.skipped).map(([g1, n]) => h('p', { class: 'klein leise' }, `${n} übersprungen: ${g1}`)),
        [...new Set(e.o.warn)].slice(0, 5).map((w) => h('p', { class: 'klein warn' }, w)));
    }), gut.length ? 'Übernehmen' : null, () => {
      A.ym = null;
      aendern((s) => { for (const e of gut) { const r = FD.merge(s, e.o); s.imports.push({ name: e.name, src: e.o.src, am: FD.today(), neu: r.neu || e.o.prices.length }); } }, 'Übernommen');
      if (!A.r.konten.some((k) => k.offen)) geh('start'); else scrollTo(0, 0);
    });
  }

  /* ---------- Einstellungen ---------- */
  function sicherheitSeite() {
    if (A.demo || A.fluechtig) return h('div', { class: 'innen' }, h('section', { class: 'karte' }, h('h2', null, 'Noch kein eigener Tresor'), h('p', { class: 'leise' }, 'Sicherung und Passwort gibt es, sobald du einen Tresor angelegt hast.'), h('button', { class: 'knopf haupt', onclick: () => start() }, 'Zur Anmeldung')));
    const wahl = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => { if (wahl.files[0]) ausSicherung(wahl.files[0], true); wahl.value = ''; } });
    return h('div', { class: 'innen zwei' },
      h('section', { class: 'karte' }, h('h2', null, 'Sicherung'),
        h('p', null, 'Mit der Sicherung nimmst du deine Daten auf ein anderes Gerät mit. Sie ist mit deinem Passwort verschlüsselt.'),
        h('p', { class: 'leise' }, A.s.gesichert ? `Letzte Sicherung: ${FD.dDate(A.s.gesichert)}` : 'Du hast noch keine Sicherung.'),
        h('div', { class: 'reihe' }, h('button', { class: 'knopf haupt', onclick: sichern }, 'Sicherung herunterladen'), h('button', { class: 'knopf', onclick: () => wahl.click() }, 'Sicherung laden'), wahl),
        h('p', { class: 'klein leise' }, 'Safari kann Daten von Webseiten löschen, die du länger nicht öffnest. Auf dem iPhone hilft es, die App zum Home-Bildschirm hinzuzufügen.')),
      h('section', { class: 'karte' }, h('h2', null, 'Zugang'),
        h('p', null, 'Nach 15 Minuten Pause sperrt sich die App von selbst.'),
        h('div', { class: 'reihe' }, h('button', { class: 'knopf', onclick: passwort }, 'Passwort ändern'), h('button', { class: 'knopf gefahr', onclick: alles }, 'Alle Daten löschen'))));
  }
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
