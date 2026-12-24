// Packt die ganze App in eine einzige HTML-Datei. Start: node tools/einzeldatei.mjs Ziel.html
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
const root = path.resolve(import.meta.dirname, '..'), lies = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const b64 = (f) => fs.readFileSync(path.join(root, f)).toString('base64');
const hash = (s) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`;
const css = '\n' + lies('css/app.css').replace(/url\('\.\.\/(fonts\/[^']+)'\)/g, (_, f) => `url('data:font/woff;base64,${b64(f)}')`);
const hs = [];
let html = lies('index.html')
  .replace(/<link rel="(icon|apple-touch-icon)" href="icon.png">/g, (_, r) => `<link rel="${r}" href="data:image/png;base64,${b64('icon.png')}">`)
  .replace('<link rel="manifest" href="manifest.webmanifest">\n', '')
  .replace(/<link rel="stylesheet" href="css\/app\.css[^"]*">/, () => `<style>${css}</style>`)
  .replace(/<script src="([^"]+)"><\/script>/g, (_, f) => { const s = '\n' + lies(f.split('?')[0]); if (/<\/script/i.test(s)) throw new Error(f); hs.push(hash(s)); return `<script>${s}</script>`; });
html = html.replace("script-src 'self'", () => `script-src ${hs.join(' ')}`).replace("style-src 'self'", () => `style-src ${hash(css)}`).replace("font-src 'self'", 'font-src data:').replace("img-src 'self'", 'img-src data:');
fs.writeFileSync(process.argv[2] || 'Finanz-Dashboard.html', html);
