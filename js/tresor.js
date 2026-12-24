/* Tresor: Alle Daten liegen verschlüsselt (AES-256-GCM) im Speicher dieses Browsers.
   Der Schlüssel entsteht aus dem Passwort (PBKDF2, 600.000 Runden) und wird nie gespeichert.
   Es gibt keine Netzwerkverbindung. Die Sicherungsdatei ist genau dieser verschlüsselte Block. */
(function (g) {
  'use strict';
  const FD = (g.FD = g.FD || {});
  const RUNDEN = 600000, ART = 'finanz-dashboard-tresor';

  const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); };
  const un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  /* ---------- Speicher (IndexedDB) ---------- */
  const open = () => new Promise((ok, no) => {
    const r = indexedDB.open('finanz-dashboard', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('tresor');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
    r.onblocked = () => no(new Error('blockiert'));
  });
  const db = async (mode, f) => {
    const d = await open();
    try {
      return await new Promise((ok, no) => {
        const t = d.transaction('tresor', mode), r = f(t.objectStore('tresor'));
        t.oncomplete = () => ok(r.result);
        t.onerror = t.onabort = () => no(t.error);
      });
    } finally { d.close(); }
  };

  /* ---------- Verschlüsselung ---------- */
  async function ableiten(pw, salt, runden) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: runden }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function zu(schluessel, kopf, daten) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, schluessel, new TextEncoder().encode(JSON.stringify(daten)));
    return Object.assign({ art: ART, v: 1 }, kopf, { stand: new Date().toISOString(), iv: b64(iv), daten: b64(new Uint8Array(c)) });
  }
  async function auf(schluessel, block) {
    const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(block.iv) }, schluessel, un64(block.daten));
    return JSON.parse(new TextDecoder().decode(p));
  }

  let key = null, kopf = null, reihe = Promise.resolve();

  const T = (FD.tresor = {
    /* Kann dieser Browser hier verschlüsselt speichern? */
    async bereit() {
      if (!g.crypto || !crypto.subtle || !g.indexedDB) return false;
      try { await db('readonly', (s) => s.get('block')); return true; } catch { return false; }
    },
    vorhanden: () => db('readonly', (s) => s.get('block')),

    async anlegen(pw, daten) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const k = await ableiten(pw, salt, RUNDEN), kp = { runden: RUNDEN, salt: b64(salt) };
      const block = await zu(k, kp, daten);
      await db('readwrite', (s) => s.put(block, 'block'));
      key = k; kopf = kp;
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    },

    /* Wirft bei falschem Passwort. */
    async oeffnen(pw, block) {
      const k = await ableiten(pw, un64(block.salt), block.runden);
      const daten = await auf(k, block);
      key = k; kopf = { runden: block.runden, salt: block.salt };
      return daten;
    },

    speichern(daten) {
      const k = key, kp = kopf;
      if (!k) return Promise.resolve();
      const foto = JSON.parse(JSON.stringify(daten));
      reihe = reihe.catch(() => {}).then(async () => { const block = await zu(k, kp, foto); await db('readwrite', (s) => s.put(block, 'block')); });
      return reihe;
    },

    uebernehmen: (block) => db('readwrite', (s) => s.put(block, 'block')),
    sperren() { key = null; kopf = null; },
    offen: () => !!key,
    async loeschen() { await reihe.catch(() => {}); T.sperren(); await db('readwrite', (s) => s.delete('block')); },
    async sicherung() { await reihe; return JSON.stringify(await T.vorhanden()); },

    lesen(text) {
      let b;
      try { b = JSON.parse(text); } catch { b = null; }
      const ok = b && b.art === ART && b.v === 1 && [b.salt, b.iv, b.daten].every((x) => typeof x === 'string') && b.runden >= 100000 && b.runden <= 5000000;
      if (!ok) throw new Error('Das ist keine Sicherungsdatei dieser App.');
      return b;
    },
  });
})(globalThis);
