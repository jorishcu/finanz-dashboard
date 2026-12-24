/* Symbole und Zeichnungen, alle selbst als SVG gezeichnet. */
(function (g) {
  'use strict';
  const FD = (g.FD = g.FD || {});
  const h = FD.h;

  const P = {
    // Kategorien
    wohnen: 'M4 11l8-7 8 7v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19zM10 20.5v-6h4v6',
    lebensmittel: 'M4 9h16l-1.6 9.500a2 2 0 0 1-2 1.500H7.600a2 2 0 0 1-2-1.500zM8.5 9l3-5M15.5 9l-3-5M10 13v3.500M14 13v3.5',
    essen: 'M6 3v6.500a2.5 2.5 0 0 0 5 0V3M8.5 3v18M17.5 21V3c-2 1.5-3 4-3 7.500V14h3',
    mobil: 'M6.5 4h11A2.5 2.5 0 0 1 20 6.500V15a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6.500A2.5 2.5 0 0 1 6.5 4zM4 11h16M8 14.200h.01M16 14.200h.01M7.5 17L6 20.500M16.5 17l1.5 3.5',
    eroller: 'M13 4.5h3.2L18 15.8M8.2 18h5.3c.6-2.400 2.300-3.600 4.200-3.500M6 15.800a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400zM18 15.800a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400z',
    einkauf: 'M5.5 8h13l1 10.500a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2zM9 10.500V7a3 3 0 0 1 6 0v3.5',
    abos: 'M5.5 5h13A1.5 1.5 0 0 1 20 6.500V15a1.5 1.5 0 0 1-1.5 1.500h-13A1.5 1.5 0 0 1 4 15V6.500A1.5 1.5 0 0 1 5.5 5zM10.5 8.300v4.900l4-2.450zM8.5 20h7',
    netz: 'M4 9.800a11.5 11.5 0 0 1 16 0M7.5 13.600a6.5 6.5 0 0 1 9 0M12 17.600h.01',
    versicherung: 'M12 3.500a8.5 8.5 0 0 1 8.5 8.500h-17A8.5 8.5 0 0 1 12 3.500zM12 12v6.500a2 2 0 0 1-4 0',
    gesundheit: 'M12 20s-7.5-4.6-7.5-10.200A4.3 4.3 0 0 1 12 7.200a4.3 4.3 0 0 1 7.5 2.600C19.5 15.4 12 20 12 20z',
    freizeit: 'M4 8.500A1.5 1.5 0 0 1 5.5 7h13A1.5 1.5 0 0 1 20 8.500v1.700a1.9 1.9 0 0 0 0 3.600v1.700a1.5 1.5 0 0 1-1.5 1.500h-13A1.5 1.5 0 0 1 4 15.500v-1.700a1.9 1.9 0 0 0 0-3.600zM14 10v4',
    reisen: 'M6.5 8h11A1.5 1.5 0 0 1 19 9.500v8a1.5 1.5 0 0 1-1.5 1.500h-11A1.5 1.5 0 0 1 5 17.500v-8A1.5 1.5 0 0 1 6.5 8zM9 8V5.500h6V8M9 12v3.500M15 12v3.5',
    bargeld: 'M5 7h14a1.5 1.5 0 0 1 1.5 1.500v7A1.5 1.5 0 0 1 19 17H5a1.5 1.5 0 0 1-1.5-1.500v-7A1.5 1.5 0 0 1 5 7zM12 9.600a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.800zM6.8 12h.01M17.2 12h.01',
    abgaben: 'M7.5 3.500H15L18.5 7v12a1.5 1.5 0 0 1-1.5 1.500H7.500A1.5 1.5 0 0 1 6 19V5a1.5 1.5 0 0 1 1.5-1.500zM9.7 15.300l4.8-4.800M10 11h.01M14.3 15h.01',
    sonstiges: 'M6.5 12h.01M12 12h.01M17.5 12h.01',
    gehalt: 'M5.5 8h13A1.5 1.5 0 0 1 20 9.500v8a1.5 1.5 0 0 1-1.5 1.500h-13A1.5 1.5 0 0 1 4 17.500v-8A1.5 1.5 0 0 1 5.5 8zM9 8V5h6v3M4 13h16',
    kapital: 'M4 17l5.5-5.5 3.5 3.500L20 8M15.5 8H20v4.5',
    einnahme: 'M12 4v11M7.5 11l4.5 4.5 4.5-4.500M5.5 20h13',
    umbuchung: 'M4 9h14M14.5 5.500L18 9l-3.5 3.500M20 15H6M9.5 11.500L6 15l3.5 3.5',
    wertpapier: 'M7 4v3M7 14v4.500M5.5 7h3a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-.5.5h-3a.5.5 0 0 1-.5-.5v-6a.5.5 0 0 1 .5-.5zM17 5.500V9M17 16v4M15.5 9h3a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-.5.5h-3a.5.5 0 0 1-.5-.5v-6a.5.5 0 0 1 .5-.5z',
    // Konten
    haspa: 'M4 10l8-5.500L20 10zM6.5 10v6.500M10.2 10v6.500M13.8 10v6.500M17.5 10v6.500M4 20h16',
    paypal: 'M6 5.500h10.500v2.500M4 7.500A2 2 0 0 1 6 5.500M4 7.500a.5.5 0 0 0 .5.5H18a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM16 13.500h.01',
    tr: 'M5 6h14a1.5 1.5 0 0 1 1.5 1.500v9A1.5 1.5 0 0 1 19 18H5a1.5 1.5 0 0 1-1.5-1.500v-9A1.5 1.5 0 0 1 5 6zM3.5 10h17M7 14.500h4',
    // Bedienung
    start: 'M4 15.500h16l-1.8 3.200a2 2 0 0 1-1.7 1h-9a2 2 0 0 1-1.7-1zM11.5 15.500V3.500c4 2 6 5 6.5 8.500h-6.500M8.5 12V8',
    ausgaben: 'M11 4.200A8 8 0 1 0 19.8 13H11zM14.5 3.700a8 8 0 0 1 5.8 5.800h-5.800z',
    einstellungen: 'M4 7.500h8M18 7.500h2M4 16.500h2M12 16.500h8M15 5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM9 14a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
    plus: 'M12 5v14M5 12h14',
    schloss: 'M7.5 11h9a1.5 1.5 0 0 1 1.5 1.500V18a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-5.500A1.5 1.5 0 0 1 7.5 11zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
    datei: 'M7.5 3.500H14L18.5 8v11a1.5 1.5 0 0 1-1.5 1.500H7.500A1.5 1.5 0 0 1 6 19V5a1.5 1.5 0 0 1 1.5-1.500zM14 3.500V8h4.500M12 17v-5M9.8 14L12 11.8 14.2 14',
    kurs: 'M4 12a8 8 0 0 1 14-5.300L20 9M20 4.500V9h-4.500M20 12a8 8 0 0 1-14 5.300L4 15M4 19.500V15h4.5',
  };
  P.vermoegen = P.kapital; P.depot = P.wertpapier; P.bar = P.bargeld;
  FD.icon = (n) => h('svg', { class: 'icon', viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d: P[n.startsWith('haspa') ? 'haspa' : n] || P.sonstiges }));

  // Rundes Symbol mit Farbe der Kategorie oder des Kontos
  FD.rund = (n, farbe) => h('span', { class: 'rund', css: { '--k': farbe } }, FD.icon(n));

  /* Segelboot, Ursprung liegt auf der Wasserlinie */
  FD.boot = () => h('g', { class: 'boot' }, h('g', { class: 'boot-innen' },
    h('path', { class: 'b-mast', d: 'M0-4V-36' }),
    h('path', { class: 'b-segel', d: 'M2-35C13-28 18-18 18-9H2z' }),
    h('path', { class: 'b-segel2', d: 'M-2-30C-9-24-13-17-14-9H-2z' }),
    h('path', { class: 'b-rumpf', d: 'M-19-5H20C18 3 13 7 7 7H-7C-13 7-17 3-19-5z' })));

  const wolke = (x, y, s) => h('path', { class: 'wolke', transform: `translate(${x} ${y}) scale(${s})`, d: 'M8 24a11 11 0 0 1 1-22 14 14 0 0 1 26 1 10.5 10.5 0 0 1 4 21z' });

  /* Kleine Szene für Anmeldung und leere Seiten */
  const wellen = (y, a, tief) => { let d = `M-510 ${y}`; for (let i = 0; i < 16; i++) d += `c28 ${i % 2 ? a : -a} 57 ${i % 2 ? a : -a} 85 0`; return d + `V${tief}H-510z`; };
  FD.szene = () => h('svg', { class: 'szene', viewBox: '0 0 340 170', 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMax meet' },
    h('circle', { class: 'sonne', cx: 262, cy: 52, r: 24 }), wolke(40, 34, 1), wolke(196, 22, 0.7), wolke(-190, 40, 0.9), wolke(470, 30, 1.1),
    h('path', { class: 'welle-h', d: wellen(112, 12, 172) }),
    h('g', { transform: 'translate(150 116) scale(1.5)' }, FD.boot()),
    h('path', { class: 'welle-v', d: wellen(128, -12, 172) }));
  FD.wolke = wolke;
})(globalThis);
