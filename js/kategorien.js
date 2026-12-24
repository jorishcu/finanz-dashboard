/* Kategorien und die Regeln, nach denen Buchungen automatisch einsortiert werden.
   Reihenfolge zählt: Die erste passende Regel gewinnt. Eigene Regeln gehen immer vor. */
(function (g) {
  'use strict';
  const FD = (g.FD = g.FD || {});

  // art: 'aus' = Ausgabe, 'ein' = Einnahme, 'neutral' = zählt weder noch
  FD.KAT = {
    wohnen: { name: 'Wohnen', art: 'aus', farbe: '#257de0' },
    lebensmittel: { name: 'Lebensmittel', art: 'aus', farbe: '#3f9b46' },
    essen: { name: 'Essen gehen', art: 'aus', farbe: '#f07f2e' },
    mobil: { name: 'Mobilität', art: 'aus', farbe: '#6a4ce2' },
    eroller: { name: 'E-Roller', art: 'aus', farbe: '#76a800' },
    einkauf: { name: 'Einkaufen', art: 'aus', farbe: '#e0559a' },
    abos: { name: 'Abos', art: 'aus', farbe: '#e04a4b' },
    netz: { name: 'Handy & Internet', art: 'aus', farbe: '#1d9fb5' },
    versicherung: { name: 'Versicherungen', art: 'aus', farbe: '#4a6fa5' },
    gesundheit: { name: 'Gesundheit & Sport', art: 'aus', farbe: '#d9486e' },
    freizeit: { name: 'Freizeit', art: 'aus', farbe: '#c99700' },
    reisen: { name: 'Reisen', art: 'aus', farbe: '#0f9d84' },
    bargeld: { name: 'Bargeld abgehoben', art: 'aus', farbe: '#7a8a55' },
    abgaben: { name: 'Steuern & Gebühren', art: 'aus', farbe: '#8a6a4f' },
    sonstiges: { name: 'Sonstiges', art: 'aus', farbe: '#7d8791' },
    gehalt: { name: 'Gehalt', art: 'ein', farbe: '#0b8f86' },
    kapital: { name: 'Zinsen & Dividenden', art: 'ein', farbe: '#0b8f86' },
    einnahme: { name: 'Sonstige Einnahmen', art: 'ein', farbe: '#0b8f86' },
    umbuchung: { name: 'Umbuchung', art: 'neutral', farbe: '#7d8791' },
    wertpapier: { name: 'Wertpapiere', art: 'neutral', farbe: '#0b8f86' },
  };

  // Verglichen wird mit FD.norm(Name + Text): klein, ohne Umlaute, nur Buchstaben und Ziffern.
  const R = [
    ['gehalt', /\b(lohn|gehalt|bezuege|entgeltabrechnung|verguetung)\b|lohn gehalt/],
    ['bargeld', /bargeldauszahlung|geldautomat|bargeldabhebung|\bga nr\b|\batm\b/],
    // Neutron Holdings ist Lime, emTransit ist Dott, Tier gehört zu Dott
    ['eroller', /\bvoi\b|voi (technology|scooters?)|voiscooters|\blime\b|li me\b|neutron holdings|\bdott\b|ridedott|emtransit|\bryde\b|\btier\b( mobility)?|\be ?scooter|\be ?roller/],
    ['wohnen', /\bmiete\b|kaltmiete|warmmiete|hausverwaltung|wohnungsbau|\bsaga\b|vonovia|nebenkosten|\bstrom\b|vattenfall|stadtwerke|hamburg energie|hamburger energiewerke|e ?on\b|lichtblick|naturstrom|octopus energy|\bgas\b.*abschlag|rundfunk ard|beitragsservice|\bikea\b/],
    ['versicherung', /versicherung|allianz|\bhuk\b|\bergo\b|\bdevk\b|cosmosdirekt|\baxa\b|hanse ?merkur|getsafe|\blvm\b|signal iduna/],
    ['netz', /telekom|vodafone|telefonica|\bo2\b|\b1 ?1 telecom|1und1|congstar|winsim|drillisch|simon mobile|pyur|willy tel|freenet|aldi talk/],
    ['abos', /spotify|netflix|disney ?plus|disney\b|amazon prime|prime video|youtube|apple com bill|itunes|icloud|audible|\bdazn\b|\bwow\b|sky deutschland|patreon|google (one|storage|play)|openai|chatgpt|anthropic|claude ai|adobe|microsoft|playstation plus|xbox game|nintendo.*online|dropbox|github|\bzeit abo\b|spiegel plus/],
    ['lebensmittel', /\brewe\b|edeka|\baldi\b|\blidl\b|\bpenny\b|\bnetto\b|kaufland|\bbudni\b|budnikowsky|rossmann|\bdm drogerie|\bdm\b.*markt|alnatura|denn ?s bio|\bflink\b|gorillas|picnic|supermarkt|baeckerei|backhaus|\bnahkauf\b|\bspar\b|wochenmarkt|getraenke/],
    ['essen', /lieferando|uber ?eats|wolt|restaurant|pizz|burger|mcdonald|\bkfc\b|subway|starbucks|\bcafe\b|\bcoffee\b|balzac|sushi|doener|kebab|imbiss|bistro|\bbar\b|kneipe|vapiano|gastro|kantine|eisdiele/],
    ['mobil', /\bhvv\b|hochbahn|deutsche bahn|\bdb vertrieb|\bbahn\b|deutschlandticket|\bshell\b|\baral\b|\besso\b|\bjet\b tank|\bjet\b|\btotal ?energies\b|\bstar tank|tankstelle|\bmiles\b|share ?now|free ?now|sixt|\buber\b|\bbolt\b|stadtrad|nextbike|\bmoia\b|\badac\b|parkhaus|parken|easypark|flixbus|flixtrain|swapfiets|kfz steuer/],
    ['reisen', /booking com|airbnb|hotel|hostel|lufthansa|eurowings|ryanair|easyjet|condor|expedia|\btui\b|trainline|fluege|check24 reise/],
    ['gesundheit', /apotheke|\barzt|zahnarzt|praxis\b|klinik|physio|fitness|mcfit|urban sports|\bgym\b|fitx|john reed|optiker|fielmann|shop apotheke|docmorris|sportverein/],
    ['freizeit', /kino|cinemaxx|\buci\b|theater|elbphilharmonie|eventim|ticketmaster|konzert|museum|steam|valve|playstation|nintendo|\bxbox\b|epic games|thalia|hugendubel|buecher|schwimmbad|baederland|spende/],
    ['einkauf', /amazon|\bamzn\b|ebay|kleinanzeigen|zalando|\babout you\b|\botto\b|media ?markt|saturn|\bh m\b|\bzara\b|uniqlo|decathlon|\bobi\b|bauhaus|hornbach|\btoom\b|etsy|vinted|asos|\bnike\b|adidas|apple store|cyberport|notebooksbilliger|galaxus|temu|shein|aliexpress|\btchibo\b|\btk ?maxx\b|\bkik\b|\baction\b|klarna/],
    ['abgaben', /finanzamt|steuerkasse|bundeskasse|kontofuehrung|entgeltabschluss|\bentgelt\b|abrechnung .*anlage|rundfunkbeitrag|landeshauptkasse|gebuehr/],
    ['kapital', /\bzinsen\b|dividende|ausschuettung/],
  ];

  // Branchencodes der Kartenzahlungen (Spalte mcc_code bei Trade Republic)
  const mcc = (c) => {
    c = +c;
    if (!c) return null;
    if ([5411, 5422, 5441, 5451, 5462, 5499, 5912, 5921].includes(c)) return c === 5912 ? 'gesundheit' : 'lebensmittel';
    if (c >= 5811 && c <= 5814) return 'essen';
    if ((c >= 3000 && c <= 3350) || (c >= 3501 && c <= 3999) || [4511, 4722, 7011].includes(c)) return 'reisen';
    if ([4111, 4112, 4121, 4131, 4784, 5541, 5542, 7512, 7523, 5552].includes(c)) return 'mobil';
    if (c === 6011 || c === 6010) return 'bargeld';
    if ([4812, 4814, 4816].includes(c)) return 'netz';
    if ([4899, 5815, 5816, 5817, 5818, 5968].includes(c)) return 'abos';
    if (c === 4900) return 'wohnen';
    if ([5960, 6300].includes(c)) return 'versicherung';
    if ((c >= 8011 && c <= 8099) || [7997, 5122, 7298].includes(c)) return 'gesundheit';
    if ((c >= 7800 && c <= 7999) || [5942, 5945, 5946].includes(c)) return 'freizeit';
    if (c === 9311 || c === 9399) return 'abgaben';
    if ((c >= 5200 && c <= 5399) || (c >= 5600 && c <= 5799) || (c >= 5900 && c <= 5999)) return 'einkauf';
    return null;
  };

  FD.payeeKey = (p) => FD.norm(p).replace(/\b(gmbh|ag|kg|co|se|ohg|e ?k|mbh|inc|ltd|sarl|s a r l|sagt danke|filiale)\b/g, ' ').replace(/\b\d+\b/g, ' ').replace(/\s+/g, ' ').trim();

  /* Liefert eine Kategorie oder null, wenn keine Regel passt. */
  FD.guess = function (t, name) {
    // Erst der Name allein, damit Wörter aus dem Verwendungszweck nichts verdrehen.
    const n = FD.norm(name || t.payee), all = FD.norm((name || t.payee) + ' ' + t.text);
    for (const s of [n, null, all]) {
      if (s === null) { const m = mcc(t.mcc); if (m) return m; continue; }
      for (const [k, re] of R) if (re.test(s)) return k;
    }
    return null;
  };
})(globalThis);
